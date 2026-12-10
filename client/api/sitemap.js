import { apiBase, escapeHtml, fetchJson, siteOrigin } from './_shared.js';

// Serves /sitemap.xml: the main pages plus every published roadmap.

const STATIC_PAGES = [
    { path: '/', priority: '1.0' },
    { path: '/browse', priority: '0.8' },
    { path: '/create', priority: '0.8' },
    { path: '/privacy', priority: '0.2' },
];

export default async function handler(req, res) {
    const origin = siteOrigin(req);
    const entries = STATIC_PAGES.map((page) => ({ loc: `${origin}${page.path}`, priority: page.priority }));

    const api = apiBase();
    const result = api ? await fetchJson(`${api}/api/public`, 8000) : null;
    const roadmaps = result?.status === 200 && Array.isArray(result.data) ? result.data : null;
    for (const r of roadmaps || []) {
        entries.push({
            loc: `${origin}/roadmap/${encodeURIComponent(r.id)}`,
            lastmod: r.createdAt ? r.createdAt.slice(0, 10) : undefined,
            priority: '0.6',
        });
    }

    const xml = [
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
        ...entries.map((e) =>
            `  <url><loc>${escapeHtml(e.loc)}</loc>${e.lastmod ? `<lastmod>${e.lastmod}</lastmod>` : ''}<priority>${e.priority}</priority></url>`),
        '</urlset>',
        '',
    ].join('\n');

    res.setHeader('Content-Type', 'application/xml; charset=utf-8');
    // A sitemap missing the roadmaps (backend asleep) is only cached briefly.
    res.setHeader('Cache-Control', roadmaps ? 'public, max-age=0, s-maxage=3600, stale-while-revalidate=86400' : 'public, max-age=0, s-maxage=60');
    res.status(200).send(xml);
}
