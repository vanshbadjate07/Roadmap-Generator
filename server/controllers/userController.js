const asyncHandler = require('../lib/asyncHandler');
const HttpError = require('../lib/httpError');
const { validateApiKey } = require('../services/gemini');
const { getUserApiKey, setUserApiKey, deleteUserApiKey } = require('../services/userKeys');

// The raw key never goes back to the browser; only whether one is saved and its last 4 characters.
const keyStatus = (key) => (key ? { hasKey: true, last4: key.slice(-4) } : { hasKey: false });

const getKeyStatus = asyncHandler(async (req, res) => {
    res.json(keyStatus(await getUserApiKey(req.user.uid)));
});

const saveKey = asyncHandler(async (req, res) => {
    const key = typeof req.body?.key === 'string' ? req.body.key.trim() : '';
    if (key.length < 20 || key.length > 200 || /\s/.test(key)) {
        throw new HttpError(400, "That doesn't look like a Gemini API key.");
    }
    const check = await validateApiKey(key);
    if (!check.ok) {
        throw new HttpError(400, check.reason === 'quota'
            ? 'That key is valid but has no quota left right now. Try again later.'
            : 'Google rejected that key. Make sure it is a Gemini API key from Google AI Studio.');
    }
    await setUserApiKey(req.user.uid, key);
    res.json(keyStatus(key));
});

const deleteKey = asyncHandler(async (req, res) => {
    await deleteUserApiKey(req.user.uid);
    res.json(keyStatus(null));
});

module.exports = { getKeyStatus, saveKey, deleteKey };
