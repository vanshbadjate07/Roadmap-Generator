const express = require('express');
const { rateLimit } = require('express-rate-limit');
const config = require('../config');
const roadmaps = require('../controllers/roadmapController');
const users = require('../controllers/userController');
const { verifyToken, optionalAuth } = require('../middleware/authMiddleware');

const router = express.Router();

const perUserLimit = (limit, windowMs, message) =>
    rateLimit({
        windowMs,
        limit,
        standardHeaders: 'draft-7',
        legacyHeaders: false,
        keyGenerator: (req) => req.user.uid,
        message: { error: message },
    });

const generationLimit = perUserLimit(
    config.generationsPerHour,
    60 * 60 * 1000,
    `You can generate up to ${config.generationsPerHour} roadmaps an hour. Please try again a little later.`,
);
const keyCheckLimit = perUserLimit(10, 60 * 60 * 1000, 'Too many key checks. Please try again in an hour.');

router.param('id', (req, res, next, id) =>
    /^[A-Za-z0-9_-]{1,64}$/.test(id) ? next() : res.status(404).json({ error: 'Roadmap not found.' }));

// Generation and saving
router.post('/generate', verifyToken, generationLimit, roadmaps.generate);
router.post('/save', verifyToken, roadmaps.save);

// Reading
router.get('/public', roadmaps.listPublic);
router.get('/library', verifyToken, roadmaps.library);
router.get('/roadmaps/:id', optionalAuth, roadmaps.getOne);

// Interactions
router.post('/roadmaps/:id/publish', verifyToken, roadmaps.setVisibility);
router.post('/roadmaps/:id/like', verifyToken, roadmaps.toggleLike);
router.post('/roadmaps/:id/bookmark', verifyToken, roadmaps.toggleBookmark);
router.post('/roadmaps/:id/view', roadmaps.addView);
router.post('/roadmaps/:id/clone', verifyToken, roadmaps.clone);
router.put('/roadmaps/:id/progress', verifyToken, roadmaps.saveProgress);
router.delete('/roadmaps/:id', verifyToken, roadmaps.remove);

// The user's own Gemini key (optional)
router.get('/user/key', verifyToken, users.getKeyStatus);
router.put('/user/key', verifyToken, keyCheckLimit, users.saveKey);
router.delete('/user/key', verifyToken, users.deleteKey);

module.exports = router;
