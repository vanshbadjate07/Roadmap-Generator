const crypto = require('crypto');
const { appSecret } = require('../config');

// Two independent keys derived from APP_SECRET: one encrypts stored API keys, one signs drafts.
const encryptionKey = crypto.createHash('sha256').update(`encrypt:${appSecret}`).digest();
const signingKey = crypto.createHash('sha256').update(`sign:${appSecret}`).digest();

const encrypt = (plainText) => {
    const iv = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv('aes-256-gcm', encryptionKey, iv);
    const encrypted = Buffer.concat([cipher.update(plainText, 'utf8'), cipher.final()]);
    return [iv, cipher.getAuthTag(), encrypted].map((b) => b.toString('base64url')).join('.');
};

const decrypt = (payload) => {
    const [iv, tag, encrypted] = payload.split('.').map((part) => Buffer.from(part, 'base64url'));
    const decipher = crypto.createDecipheriv('aes-256-gcm', encryptionKey, iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(encrypted), decipher.final()]).toString('utf8');
};

const sign = (data) => crypto.createHmac('sha256', signingKey).update(data).digest('base64url');

const verifySignature = (data, signature) => {
    if (typeof signature !== 'string') return false;
    const expected = Buffer.from(sign(data));
    const given = Buffer.from(signature);
    return expected.length === given.length && crypto.timingSafeEqual(expected, given);
};

module.exports = { encrypt, decrypt, sign, verifySignature };
