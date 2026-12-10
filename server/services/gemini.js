const config = require('../config');
const HttpError = require('../lib/httpError');

const API_BASE = 'https://generativelanguage.googleapis.com/v1beta';

const QUOTA_COOLDOWN_MS = 60 * 1000;
const BAD_KEY_COOLDOWN_MS = 30 * 60 * 1000;
const MODEL_UNAVAILABLE_MS = 6 * 60 * 60 * 1000;
// "High demand" and stalls are usually over within seconds, so every model gets a few rounds.
const RETRY_PAUSES_MS = [2000, 5000];
const TRANSIENT = new Set(['overloaded', 'timeout', 'network', 'bad_output']);

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Failover state for the server key pool. Keys are referred to by index so they never reach logs.
const keyCooldownUntil = new Map(); // keyIndex -> timestamp
const modelBlockedUntil = new Map(); // `${keyIndex}:${model}` -> timestamp
let rotation = 0;

class GeminiError extends Error {
    // kind: key | quota | model | overloaded | timeout | network | bad_output | other
    constructor(kind, message) {
        super(message);
        this.kind = kind;
    }
}

const classify = (status, body) => {
    const apiStatus = body?.error?.status;
    const message = body?.error?.message || '';
    if (status === 429 || apiStatus === 'RESOURCE_EXHAUSTED') return 'quota';
    if (status === 404 || apiStatus === 'NOT_FOUND') return 'model';
    if (status === 400 && /api key/i.test(message)) return 'key';
    if (status === 401 || status === 403 || apiStatus === 'PERMISSION_DENIED' || apiStatus === 'UNAUTHENTICATED') return 'key';
    if (status >= 500) return 'overloaded';
    return 'other';
};

// Gemini 2.x takes a token budget for thinking; Gemini 3+ takes a level.
const thinkingConfigFor = (model) =>
    /^gemini-2\./.test(model) ? { thinkingBudget: 1024 } : { thinkingLevel: config.geminiThinkingLevel };

/**
 * Streams the answer so a stalled model is noticed after GEMINI_STALL_TIMEOUT_MS of silence,
 * instead of waiting out the whole attempt timeout.
 */
const callModel = async ({ apiKey, model, body, timeoutMs }) => {
    const controller = new AbortController();
    const abortWith = (message) => controller.abort(new GeminiError('timeout', message));
    const hardTimer = setTimeout(() => abortWith(`No complete answer within ${timeoutMs} ms`), timeoutMs);
    let stallTimer;
    const resetStallTimer = () => {
        clearTimeout(stallTimer);
        stallTimer = setTimeout(() => abortWith(`No output for ${config.geminiStallTimeoutMs} ms`), config.geminiStallTimeoutMs);
    };

    try {
        resetStallTimer();
        const res = await fetch(`${API_BASE}/models/${encodeURIComponent(model)}:streamGenerateContent?alt=sse`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
            body: JSON.stringify(body),
            signal: controller.signal,
        });
        if (!res.ok) {
            const json = await res.json().catch(() => ({}));
            throw new GeminiError(classify(res.status, json), json?.error?.message || `HTTP ${res.status}`);
        }

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';
        let text = '';
        let finishReason = null;
        let blockReason = null;

        for (;;) {
            const { done, value } = await reader.read();
            if (done) break;
            resetStallTimer();
            buffer += decoder.decode(value, { stream: true });

            let newline;
            while ((newline = buffer.indexOf('\n')) >= 0) {
                const line = buffer.slice(0, newline).trim();
                buffer = buffer.slice(newline + 1);
                if (!line.startsWith('data:')) continue;

                let chunk;
                try {
                    chunk = JSON.parse(line.slice(5));
                } catch {
                    throw new GeminiError('bad_output', 'Malformed stream chunk');
                }
                if (chunk.error) throw new GeminiError(classify(chunk.error.code, chunk), chunk.error.message || 'Stream error');

                const candidate = chunk.candidates?.[0];
                text += (candidate?.content?.parts || []).filter((p) => !p.thought).map((p) => p.text || '').join('');
                finishReason = candidate?.finishReason || finishReason;
                blockReason = chunk.promptFeedback?.blockReason || blockReason;
            }
        }

        if (!text) throw new GeminiError('bad_output', `Empty response (${finishReason || blockReason || 'unknown'})`);
        if (finishReason && finishReason !== 'STOP') throw new GeminiError('bad_output', `Stopped early (${finishReason})`);
        return text;
    } catch (err) {
        if (err instanceof GeminiError) throw err;
        if (controller.signal.reason instanceof GeminiError) throw controller.signal.reason;
        throw new GeminiError('network', err.message);
    } finally {
        clearTimeout(hardTimer);
        clearTimeout(stallTimer);
    }
};

const rotatedPool = () => {
    const keys = config.geminiKeys.map((key, index) => ({ key, index }));
    const start = rotation++ % Math.max(keys.length, 1);
    return [...keys.slice(start), ...keys.slice(0, start)];
};

const isBlocked = (index, model) => {
    const now = Date.now();
    return (keyCooldownUntil.get(index) || 0) > now || (modelBlockedUntil.get(`${index}:${model}`) || 0) > now;
};

const toHttpError = (err, usingUserKey) => {
    const kind = err?.kind;
    if (usingUserKey && kind === 'key') {
        return new HttpError(400, 'Google rejected your saved Gemini API key. Update or remove it in Settings.', 'USER_KEY_INVALID');
    }
    if (usingUserKey && kind === 'quota') {
        return new HttpError(429, 'Your Gemini API key has run out of quota. Try again later, or remove it in Settings to use the shared key.', 'USER_KEY_QUOTA');
    }
    if (kind === 'quota' || kind === 'key') {
        return new HttpError(503, 'The generator is at capacity right now. Please try again in a minute.', 'BUSY');
    }
    if (kind === 'overloaded' || kind === 'timeout') {
        return new HttpError(503, "Google's AI models are overloaded right now. Please try again in a minute.", 'BUSY');
    }
    return new HttpError(502, "We couldn't generate this roadmap right now. Please try again.", 'GENERATION_FAILED');
};

/**
 * Runs a structured-output request with failover. Models are tried in GEMINI_MODELS order; for each
 * model the server key pool is rotated, skipping keys that recently hit quota or were rejected.
 * A user-supplied key is used on its own. If every model fails for a temporary reason (overloaded,
 * stalled, cut-off output), the whole list is tried again after a short pause, within the total timeout.
 */
const generateJson = async ({ systemInstruction, prompt, schema, userApiKey }) => {
    const candidates = userApiKey ? [{ key: userApiKey, index: 'user' }] : rotatedPool();
    if (!candidates.length) {
        throw new HttpError(503, 'Roadmap generation is not configured on this server.', 'NOT_CONFIGURED');
    }

    const deadline = Date.now() + config.geminiTotalTimeoutMs;
    let lastError;

    for (let round = 0; round <= RETRY_PAUSES_MS.length; round += 1) {
        if (round > 0) {
            if (!TRANSIENT.has(lastError?.kind)) break;
            const pause = RETRY_PAUSES_MS[round - 1];
            if (deadline - Date.now() < pause + 10000) break;
            await sleep(pause);
        }

        for (const model of config.geminiModels) {
            for (const { key, index } of candidates) {
                const remaining = deadline - Date.now();
                if (remaining < 5000) throw toHttpError(lastError, !!userApiKey);
                if (!userApiKey && isBlocked(index, model)) continue;

                const body = {
                    systemInstruction: { parts: [{ text: systemInstruction }] },
                    contents: [{ role: 'user', parts: [{ text: prompt }] }],
                    generationConfig: {
                        responseMimeType: 'application/json',
                        responseSchema: schema,
                        temperature: 0.4,
                        maxOutputTokens: 16384,
                        thinkingConfig: thinkingConfigFor(model),
                    },
                };

                try {
                    const timeoutMs = Math.min(remaining, config.geminiAttemptTimeoutMs);
                    const text = await callModel({ apiKey: key, model, body, timeoutMs });
                    try {
                        return { data: JSON.parse(text), model };
                    } catch {
                        throw new GeminiError('bad_output', 'Response was not valid JSON');
                    }
                } catch (err) {
                    if (!(err instanceof GeminiError)) throw err;
                    lastError = err;
                    console.warn(`[gemini] round=${round + 1} model=${model} key=${index} failed: ${err.kind}: ${err.message.slice(0, 120)}`);

                    if (userApiKey) {
                        if (err.kind === 'key' || err.kind === 'quota') throw toHttpError(err, true);
                        break; // try the next model with the same user key
                    }
                    if (err.kind === 'quota') keyCooldownUntil.set(index, Date.now() + QUOTA_COOLDOWN_MS);
                    else if (err.kind === 'key') keyCooldownUntil.set(index, Date.now() + BAD_KEY_COOLDOWN_MS);
                    else if (err.kind === 'model') modelBlockedUntil.set(`${index}:${model}`, Date.now() + MODEL_UNAVAILABLE_MS);
                    else break; // overloaded, timeout or bad output: move on to the next model
                }
            }
        }
    }

    // No attempt at all means every pool key is cooling down after quota or rejection.
    throw toHttpError(lastError || new GeminiError('quota', 'All keys are cooling down'), !!userApiKey);
};

/** Checks that a user's key can actually generate content (listing models alone is not enough). */
const validateApiKey = async (apiKey) => {
    for (const model of config.geminiModels) {
        try {
            await callModel({
                apiKey,
                model,
                timeoutMs: 20000,
                body: {
                    contents: [{ role: 'user', parts: [{ text: 'Reply with: ok' }] }],
                    generationConfig: { maxOutputTokens: 64, thinkingConfig: thinkingConfigFor(model) },
                },
            });
            return { ok: true };
        } catch (err) {
            if (err.kind === 'model' || err.kind === 'overloaded' || err.kind === 'timeout') continue;
            if (err.kind === 'bad_output') return { ok: true }; // the key worked; the tiny reply was just empty
            return { ok: false, reason: err.kind };
        }
    }
    return { ok: false, reason: 'model' };
};

module.exports = { generateJson, validateApiKey };
