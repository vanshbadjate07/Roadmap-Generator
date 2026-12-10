const { admin } = require('../config/firebase');

const readToken = (req) => {
    const header = req.headers.authorization || '';
    return header.startsWith('Bearer ') ? header.slice(7) : null;
};

const verifyToken = async (req, res, next) => {
    const token = readToken(req);
    if (!token) {
        return res.status(401).json({ error: 'Please sign in to continue.' });
    }
    try {
        req.user = await admin.auth().verifyIdToken(token);
        next();
    } catch (error) {
        console.warn('[auth] rejected token:', error.code || error.message);
        return res.status(401).json({ error: 'Your session has expired. Please sign in again.' });
    }
};

// For routes anyone can read: attaches req.user when a valid token is sent, never blocks.
const optionalAuth = async (req, res, next) => {
    const token = readToken(req);
    if (token) {
        try {
            req.user = await admin.auth().verifyIdToken(token);
        } catch {
            req.user = undefined;
        }
    }
    next();
};

module.exports = { verifyToken, optionalAuth };
