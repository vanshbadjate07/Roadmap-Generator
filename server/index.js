const express = require('express');
const cors = require('cors');
const compression = require('compression');
const { rateLimit } = require('express-rate-limit');
const config = require('./config');
const HttpError = require('./lib/httpError');

if (config.appSecret.length < 32) {
    console.error('APP_SECRET is missing or too short (min 32 characters). Create one with:');
    console.error('  node -e "console.log(require(\'crypto\').randomBytes(32).toString(\'hex\'))"');
    process.exit(1);
}
if (!config.geminiKeys.length) {
    console.warn('No GEMINI_API_KEY or GEMINI_API_KEYS set: only users with their own key can generate roadmaps.');
}

const roadmapRoutes = require('./routes/roadmapRoutes');

const app = express();

// Behind Render/Vercel proxies the client IP comes from X-Forwarded-For; without this every user shares one rate limit.
app.set('trust proxy', config.trustProxyHops);
app.disable('x-powered-by');

app.use(compression());
app.use(cors(config.allowedOrigins.length ? { origin: config.allowedOrigins } : undefined));
app.use(express.json({ limit: '300kb' }));
app.use('/api', rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 300,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: { error: 'Too many requests. Please wait a moment and try again.' },
}));

app.get('/', (req, res) => res.send('Roadmap Generator API is running'));
app.get('/api/health', (req, res) => res.json({ ok: true }));
app.use('/api', roadmapRoutes);
app.use('/api', (req, res) => res.status(404).json({ error: 'Not found.' }));

// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
    if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Invalid request body.' });
    if (err.type === 'entity.too.large') return res.status(413).json({ error: 'Request is too large.' });

    const known = err instanceof HttpError;
    const status = known ? err.status : 500;
    if (!known) console.error(`[error] ${req.method} ${req.originalUrl}`, err);
    res.status(status).json({
        error: known ? err.message : 'Something went wrong on our side. Please try again.',
        ...(err.code && known ? { code: err.code } : {}),
    });
});

app.listen(config.port, () => {
    console.log(`Server running on port ${config.port}`);
});
