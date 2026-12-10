const { admin, db } = require('../config/firebase');
const { encrypt, decrypt } = require('../lib/secrets');

const { FieldValue } = admin.firestore;
const users = db.collection('users');

/** Returns the user's own Gemini key, or null. Keys stored in plain text by older versions are encrypted on first read. */
const getUserApiKey = async (uid) => {
    const doc = await users.doc(uid).get();
    if (!doc.exists) return null;
    const data = doc.data();

    if (data.geminiApiKeyEnc) {
        try {
            return decrypt(data.geminiApiKeyEnc);
        } catch {
            console.warn('[keys] stored key could not be decrypted (was APP_SECRET changed?)');
            return null;
        }
    }
    if (typeof data.geminiApiKey === 'string' && data.geminiApiKey) {
        await users.doc(uid).update({ geminiApiKeyEnc: encrypt(data.geminiApiKey), geminiApiKey: FieldValue.delete() });
        return data.geminiApiKey;
    }
    return null;
};

const setUserApiKey = (uid, key) =>
    users.doc(uid).set(
        { geminiApiKeyEnc: encrypt(key), geminiApiKey: FieldValue.delete(), updatedAt: FieldValue.serverTimestamp() },
        { merge: true },
    );

const deleteUserApiKey = (uid) =>
    users.doc(uid).set({ geminiApiKeyEnc: FieldValue.delete(), geminiApiKey: FieldValue.delete() }, { merge: true });

module.exports = { getUserApiKey, setUserApiKey, deleteUserApiKey };
