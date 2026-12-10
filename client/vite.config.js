import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

// The public site address: SITE_URL if set, otherwise the production domain Vercel provides at build time.
const siteUrlFrom = (env) => {
    const explicit = env.SITE_URL || env.VITE_SITE_URL;
    if (explicit) return explicit.replace(/\/+$/, '');
    if (env.VERCEL_PROJECT_PRODUCTION_URL) return `https://${env.VERCEL_PROJECT_PRODUCTION_URL}`;
    return '';
};

// Adds the share image and search verification tags to index.html and writes robots.txt.
const seoFiles = (env) => {
    const siteUrl = siteUrlFrom(env);
    return {
        name: 'seo-files',
        transformIndexHtml(html) {
            const tags = [];
            if (siteUrl) {
                tags.push(`<meta property="og:image" content="${siteUrl}/og.png" />`);
                tags.push('<meta property="og:image:width" content="1200" />');
                tags.push('<meta property="og:image:height" content="630" />');
                tags.push(`<meta name="twitter:image" content="${siteUrl}/og.png" />`);
            }
            if (env.VITE_GOOGLE_SITE_VERIFICATION) {
                tags.push(`<meta name="google-site-verification" content="${env.VITE_GOOGLE_SITE_VERIFICATION}" />`);
            }
            return tags.length ? html.replace('</head>', `    ${tags.join('\n    ')}\n</head>`) : html;
        },
        generateBundle() {
            const lines = ['User-agent: *', 'Allow: /', 'Disallow: /api/', 'Disallow: /profile', 'Disallow: /login', 'Disallow: /roadmap/preview$'];
            if (siteUrl) lines.push('', `Sitemap: ${siteUrl}/sitemap.xml`);
            this.emitFile({ type: 'asset', fileName: 'robots.txt', source: `${lines.join('\n')}\n` });
        },
    };
};

export default defineConfig(({ mode }) => {
    const env = { ...loadEnv(mode, process.cwd(), ''), ...process.env };
    return {
        plugins: [react(), seoFiles(env)],
        server: {
            proxy: {
                '/api': {
                    target: 'http://localhost:5001',
                    changeOrigin: true,
                },
            },
        },
    };
});
