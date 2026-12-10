// Helpers for the Vercel functions that serve search-friendly pages.
// Files starting with "_" are not deployed as functions themselves.

export const SITE_NAME = 'Roadmap.Gen';

const trimSlash = (url) => (url || '').replace(/\/+$/, '');

export const apiBase = () => trimSlash(process.env.VITE_API_URL);

// The address the page is served from (used to load this deployment's own index.html).
export const requestOrigin = (req) => `https://${req.headers['x-forwarded-host'] || req.headers.host}`;

// The public address used in canonical links and the sitemap.
export const siteOrigin = (req) => {
    if (process.env.SITE_URL) return trimSlash(process.env.SITE_URL);
    if (process.env.VERCEL_ENV === 'production' && process.env.VERCEL_PROJECT_PRODUCTION_URL) {
        return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
    }
    return requestOrigin(req);
};

export const escapeHtml = (value) =>
    String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

// JSON placed inside a <script> tag must not be able to close it.
export const safeJson = (value) => JSON.stringify(value).replace(/</g, '\\u003c');

export const shorten = (text, max) => {
    const clean = String(text || '').replace(/\s+/g, ' ').trim();
    if (clean.length <= max) return clean;
    const cut = clean.slice(0, max - 1);
    return `${cut.slice(0, cut.lastIndexOf(' ') > max * 0.6 ? cut.lastIndexOf(' ') : cut.length)}…`;
};

/** GET JSON with a time limit. Returns { status, data } or null when the backend did not answer in time. */
export const fetchJson = async (url, timeoutMs) => {
    try {
        const res = await fetch(url, { signal: AbortSignal.timeout(timeoutMs), headers: { Accept: 'application/json' } });
        const data = res.ok ? await res.json() : null;
        return { status: res.status, data };
    } catch {
        return null;
    }
};

let shellCache = null;

/** The built index.html of this deployment. Cached for the life of the function instance. */
export const loadShell = async (req) => {
    if (shellCache) return shellCache;
    const res = await fetch(`${requestOrigin(req)}/index.html`, {
        // Preview deployments can be password protected; pass the visitor's cookie along.
        headers: req.headers.cookie ? { cookie: req.headers.cookie } : {},
        signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) throw new Error(`index.html returned ${res.status}`);
    shellCache = await res.text();
    return shellCache;
};
