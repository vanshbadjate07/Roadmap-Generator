const dns = require('dns').promises;
const net = require('net');
const config = require('../config');

const CONCURRENCY = 12;
const MAX_REDIRECTS = 5;
const MAX_HTML_BYTES = 100 * 1024;
const OK_TTL_MS = 12 * 60 * 60 * 1000;
const FAIL_TTL_MS = 30 * 60 * 1000;
const CACHE_LIMIT = 5000;

const REQUEST_HEADERS = {
    'User-Agent': 'Mozilla/5.0 (compatible; RoadmapGenLinkCheck/1.0)',
    Accept: 'text/html,application/xhtml+xml,*/*;q=0.8',
    'Accept-Language': 'en-US,en;q=0.9',
};

const YOUTUBE_HOSTS = new Set(['youtube.com', 'www.youtube.com', 'm.youtube.com', 'youtu.be']);

const cache = new Map(); // href -> { result, expires }

const isPrivateAddress = (ip) => {
    if (net.isIPv4(ip)) {
        const [a, b] = ip.split('.').map(Number);
        return a === 0 || a === 10 || a === 127 || a >= 224 ||
            (a === 100 && b >= 64 && b <= 127) ||
            (a === 169 && b === 254) ||
            (a === 172 && b >= 16 && b <= 31) ||
            (a === 192 && b === 168);
    }
    const v = ip.toLowerCase();
    if (v.startsWith('::ffff:')) return isPrivateAddress(v.slice(7));
    return v === '::' || v === '::1' || v.startsWith('fc') || v.startsWith('fd') || v.startsWith('fe80');
};

// The URLs come from model output, so never let them reach internal hosts.
const isPublicHttpUrl = async (url) => {
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return false;
    if (url.username || url.password) return false;
    const host = url.hostname.replace(/^\[|\]$/g, '');
    if (net.isIP(host) || !host.includes('.') || /\.(local|internal|localhost)$/i.test(host)) return false;
    try {
        const addresses = await dns.lookup(host, { all: true });
        return addresses.length > 0 && !addresses.some((a) => isPrivateAddress(a.address));
    } catch {
        return false;
    }
};

const readStart = async (res, maxBytes) => {
    const reader = res.body?.getReader();
    if (!reader) return '';
    const chunks = [];
    let size = 0;
    try {
        while (size < maxBytes) {
            const { done, value } = await reader.read();
            if (done) break;
            chunks.push(value);
            size += value.length;
        }
    } finally {
        reader.cancel().catch(() => {});
    }
    return Buffer.concat(chunks).toString('utf8');
};

const looksLikeMissingPage = (html) => {
    const title = (html.match(/<title[^>]*>([^<]*)<\/title>/i) || [])[1] || '';
    return /^\s*(404|not found)\b/i.test(title) ||
        /(page not found|404 not found|error 404|page (does not|doesn't|doesn’t) exist|no longer exists)/i.test(title);
};

const checkYouTube = async (url) => {
    const res = await fetch(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(url.href)}`, {
        signal: AbortSignal.timeout(config.linkCheckTimeoutMs),
    });
    if (!res.ok) return { ok: false };
    const data = await res.json();
    return { ok: true, title: data.title, author: data.author_name };
};

const checkPage = async (startUrl) => {
    const deadline = Date.now() + config.linkCheckTimeoutMs;
    let url = startUrl;

    for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
        if (!(await isPublicHttpUrl(url))) return { ok: false };
        const res = await fetch(url, {
            redirect: 'manual',
            headers: REQUEST_HEADERS,
            signal: AbortSignal.timeout(Math.max(1000, deadline - Date.now())),
        });

        const location = res.headers.get('location');
        if (res.status >= 300 && res.status < 400 && location) {
            res.body?.cancel().catch(() => {});
            url = new URL(location, url);
            continue;
        }
        if (res.status < 200 || res.status >= 300) {
            res.body?.cancel().catch(() => {});
            return { ok: false };
        }
        // A deep link that lands on the site's home page means the original page is gone.
        if (startUrl.pathname.length > 1 && url.pathname === '/' && !url.search) {
            res.body?.cancel().catch(() => {});
            return { ok: false };
        }
        if ((res.headers.get('content-type') || '').includes('text/html')) {
            const html = await readStart(res, MAX_HTML_BYTES);
            if (looksLikeMissingPage(html)) return { ok: false };
        } else {
            res.body?.cancel().catch(() => {});
        }
        // Keep the redirect target when it stays on the same site, so moved pages keep working.
        const sameSite = url.hostname.replace(/^www\./, '') === startUrl.hostname.replace(/^www\./, '');
        return { ok: true, finalUrl: sameSite && url.protocol === 'https:' ? url.href : undefined };
    }
    return { ok: false };
};

const checkUrl = async (href) => {
    const cached = cache.get(href);
    if (cached && cached.expires > Date.now()) return cached.result;

    let result;
    try {
        const url = new URL(href);
        const isYouTubeContent = YOUTUBE_HOSTS.has(url.hostname) &&
            (url.hostname === 'youtu.be' || /^\/(watch|playlist|shorts\/|embed\/|live\/)/.test(url.pathname));
        result = isYouTubeContent ? await checkYouTube(url) : await checkPage(url);
    } catch {
        result = { ok: false };
    }

    if (cache.size >= CACHE_LIMIT) cache.delete(cache.keys().next().value);
    cache.set(href, { result, expires: Date.now() + (result.ok ? OK_TTL_MS : FAIL_TTL_MS) });
    return result;
};

const mapWithLimit = async (items, limit, fn) => {
    const results = new Array(items.length);
    let next = 0;
    const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
        while (next < items.length) {
            const i = next++;
            results[i] = await fn(items[i]);
        }
    });
    await Promise.all(workers);
    return results;
};

const sourceOf = (href) => new URL(href).hostname.replace(/^www\./, '');

const searchFallbacks = (topic, stepTitle) => {
    const query = `${topic} ${stepTitle}`;
    return [
        {
            title: `Search the web for "${stepTitle}"`,
            url: `https://www.google.com/search?q=${encodeURIComponent(query)}`,
            type: 'search',
            source: 'google.com',
            verified: false,
        },
        {
            title: `Search YouTube for "${stepTitle}"`,
            url: `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`,
            type: 'search',
            source: 'youtube.com',
            verified: false,
        },
    ];
};

/**
 * Checks every resource link in a roadmap. Dead or unreachable links are removed, YouTube links get
 * their real title and channel, and a step left with no working link gets plain search links instead.
 */
const verifyRoadmapLinks = async (roadmap) => {
    const unique = [...new Set(roadmap.steps.flatMap((step) => step.resources.map((r) => r.url)))];
    const results = await mapWithLimit(unique, CONCURRENCY, checkUrl);
    const byUrl = new Map(unique.map((url, i) => [url, results[i]]));

    let removed = 0;
    for (const step of roadmap.steps) {
        const working = [];
        for (const resource of step.resources) {
            const result = byUrl.get(resource.url);
            if (!result?.ok) {
                removed++;
                continue;
            }
            working.push({
                ...resource,
                url: result.finalUrl || resource.url,
                title: result.title || resource.title,
                type: result.title ? 'video' : resource.type,
                source: result.author ? `YouTube · ${result.author}` : sourceOf(resource.url),
                verified: true,
            });
        }
        step.resources = working.length ? working : searchFallbacks(roadmap.topic, step.title);
    }

    roadmap.linksCheckedAt = new Date().toISOString();
    return { checked: unique.length, removed };
};

module.exports = { verifyRoadmapLinks };
