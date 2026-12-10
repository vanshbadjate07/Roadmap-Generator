import { SITE_NAME, apiBase, escapeHtml, fetchJson, loadShell, safeJson, shorten, siteOrigin } from './_shared.js';

// Serves /roadmap/:id. Public roadmaps get their own title, description, share preview and
// structured data, plus the roadmap itself embedded so the page renders without another request.
// Anything else gets the normal app shell, so the app behaves exactly as before.

const ID = /^[A-Za-z0-9_-]{1,64}$/;

const hours = (value) => {
    const n = Number(value);
    return Number.isFinite(n) && n > 0 ? `PT${Math.round(n * 60)}M` : undefined;
};

const structuredData = (roadmap, url, origin) => ({
    '@context': 'https://schema.org',
    '@type': 'LearningResource',
    name: roadmap.title,
    description: shorten(roadmap.description, 300),
    url,
    inLanguage: 'en',
    isAccessibleForFree: true,
    learningResourceType: 'Learning roadmap',
    educationalLevel: roadmap.level || undefined,
    teaches: roadmap.topic || undefined,
    timeRequired: hours(roadmap.totalHours),
    datePublished: roadmap.createdAt || undefined,
    publisher: { '@type': 'Organization', name: SITE_NAME, url: origin },
    hasPart: (roadmap.steps || []).slice(0, 40).map((step) => ({
        '@type': 'LearningResource',
        name: step.title,
        description: shorten(step.description, 200) || undefined,
        timeRequired: hours(step.estimated_hours),
    })),
});

const replaceTag = (html, pattern, replacement) => (pattern.test(html) ? html.replace(pattern, replacement) : html);

const render = (shell, roadmap, url, origin) => {
    const title = `${roadmap.title} · ${SITE_NAME}`;
    const stepCount = (roadmap.steps || []).length;
    const facts = [roadmap.level, roadmap.totalHours ? `${roadmap.totalHours} hours` : roadmap.estimated_total_time, `${stepCount} steps`]
        .filter(Boolean)
        .join(' · ');
    const description = shorten(`${facts}. ${roadmap.description || ''}`, 160);

    let html = shell;
    html = replaceTag(html, /<title>[\s\S]*?<\/title>/, `<title>${escapeHtml(title)}</title>`);
    html = replaceTag(html, /<meta name="description"[^>]*>/, `<meta name="description" content="${escapeHtml(description)}" />`);
    html = replaceTag(html, /<meta property="og:title"[^>]*>/, `<meta property="og:title" content="${escapeHtml(roadmap.title)}" />`);
    html = replaceTag(html, /<meta property="og:description"[^>]*>/, `<meta property="og:description" content="${escapeHtml(description)}" />`);
    html = replaceTag(html, /<meta property="og:type"[^>]*>/, '<meta property="og:type" content="article" />');

    const head = [
        `<link rel="canonical" href="${escapeHtml(url)}" />`,
        `<meta property="og:url" content="${escapeHtml(url)}" />`,
        `<script type="application/ld+json">${safeJson(structuredData(roadmap, url, origin))}</script>`,
        `<script id="roadmap-seed" type="application/json">${safeJson(roadmap)}</script>`,
    ].join('\n    ');
    return html.replace('</head>', `    ${head}\n</head>`);
};

const send = (res, html, cacheControl) => {
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Cache-Control', cacheControl);
    res.status(200).send(html);
};

export default async function handler(req, res) {
    let shell;
    try {
        shell = await loadShell(req);
    } catch (err) {
        console.error('[roadmap page] could not load index.html:', err.message);
        res.status(503).send('Temporarily unavailable. Please refresh in a moment.');
        return;
    }

    const id = String(req.query.id || '');
    const api = apiBase();
    if (!ID.test(id) || id === 'preview' || !api) {
        send(res, shell, 'public, max-age=0, must-revalidate');
        return;
    }

    // The free backend can be asleep; don't make visitors wait for it here. The app loads it itself.
    const result = await fetchJson(`${api}/api/roadmaps/${encodeURIComponent(id)}`, 3500);

    if (result?.status === 200 && result.data?.isPublic) {
        const origin = siteOrigin(req);
        const url = `${origin}/roadmap/${encodeURIComponent(id)}`;
        // Viewer-specific fields are not part of a shared page.
        const { isOwner, likedByMe, savedByMe, completed, ...roadmap } = result.data;
        send(res, render(shell, roadmap, url, origin), 'public, max-age=0, s-maxage=300, stale-while-revalidate=600');
        return;
    }

    if (result?.status === 404) {
        // Deleted or private: keep it out of search results. The owner still sees it after signing in.
        send(res, shell.replace('</head>', '    <meta name="robots" content="noindex" />\n</head>'), 'public, max-age=0, s-maxage=60');
        return;
    }

    send(res, shell, 'public, max-age=0, must-revalidate');
}
