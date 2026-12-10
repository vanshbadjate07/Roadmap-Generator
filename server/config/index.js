require('dotenv').config();

const list = (value) => (value || '').split(',').map((s) => s.trim()).filter(Boolean);
const int = (value, fallback) => {
    const n = Number.parseInt(value, 10);
    return Number.isFinite(n) && n >= 0 ? n : fallback;
};

// GEMINI_API_KEY (single) and GEMINI_API_KEYS (comma list) are merged into one failover pool.
const geminiKeys = [...new Set([...list(process.env.GEMINI_API_KEYS), ...list(process.env.GEMINI_API_KEY)])];

module.exports = {
    port: int(process.env.PORT, 5001),
    appSecret: process.env.APP_SECRET || '',
    geminiKeys,
    geminiModels: list(process.env.GEMINI_MODELS || 'gemini-3.5-flash-lite,gemini-3-flash-preview,gemini-2.5-flash'),
    // Gemini 3+ thinking level (minimal | low | medium | high). Higher is slower; preview models can stall on long outputs.
    geminiThinkingLevel: process.env.GEMINI_THINKING_LEVEL || 'minimal',
    // A model that stops sending output for GEMINI_STALL_TIMEOUT_MS is abandoned for the next one.
    geminiStallTimeoutMs: int(process.env.GEMINI_STALL_TIMEOUT_MS, 20000),
    geminiAttemptTimeoutMs: int(process.env.GEMINI_ATTEMPT_TIMEOUT_MS, 90000),
    geminiTotalTimeoutMs: int(process.env.GEMINI_TOTAL_TIMEOUT_MS, 120000),
    allowedOrigins: list(process.env.ALLOWED_ORIGINS),
    trustProxyHops: int(process.env.TRUST_PROXY_HOPS, 1),
    generationsPerHour: int(process.env.GENERATIONS_PER_HOUR, 10),
    publicCacheSeconds: int(process.env.PUBLIC_CACHE_SECONDS, 60),
    linkCheckTimeoutMs: int(process.env.LINK_CHECK_TIMEOUT_MS, 6000),
    draftTtlHours: int(process.env.DRAFT_TTL_HOURS, 24),
};
