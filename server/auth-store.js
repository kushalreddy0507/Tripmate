'use strict';

const {
    createHash,
    randomBytes,
    scrypt,
    timingSafeEqual
} = require('node:crypto');
const { promisify } = require('node:util');

const scryptAsync = promisify(scrypt);
const KEY_PREFIX = 'tripmate:auth:v1:';
const SESSION_COOKIE = 'tm_session';
const SESSION_SECONDS = 30 * 60;
const PASSWORD_HASH_LENGTH = 64;

class AuthError extends Error {
    constructor(status, code, message) {
        super(message);
        this.status = status;
        this.code = code;
    }
}

function hasAuthStoreConfig() {
    const { url, token } = getRedisConfig();
    return Boolean(url && token);
}

function getRedisConfig() {
    return {
        url: process.env.UPSTASH_REDIS_REST_URL
            || process.env.UPSTASH_REDIS_REST_KV_REST_API_URL,
        token: process.env.UPSTASH_REDIS_REST_TOKEN
            || process.env.UPSTASH_REDIS_REST_KV_REST_API_TOKEN
    };
}

async function redis(command) {
    const { url, token } = getRedisConfig();
    const baseUrl = url?.replace(/\/$/, '');
    if (!baseUrl || !token) {
        throw new AuthError(503, 'AUTH_NOT_CONFIGURED', 'Authentication storage is not configured yet.');
    }

    const response = await fetch(baseUrl, {
        method: 'POST',
        headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json'
        },
        body: JSON.stringify(command)
    });

    let payload;
    try {
        payload = await response.json();
    } catch {
        throw new Error('Authentication storage returned an invalid response.');
    }

    if (!response.ok || payload.error) {
        throw new Error('Authentication storage request failed.');
    }
    return payload.result;
}

function digest(value) {
    return createHash('sha256').update(String(value)).digest('hex');
}

function userKey(userId) {
    return `${KEY_PREFIX}user:${userId}`;
}

function emailLookupKey(email) {
    return `${KEY_PREFIX}email:${digest(email)}`;
}

function phoneLookupKey(phone) {
    return `${KEY_PREFIX}phone:${digest(phone)}`;
}

function sessionKey(token) {
    return `${KEY_PREFIX}session:${digest(token)}`;
}

function rateLimitKey(purpose, value) {
    return `${KEY_PREFIX}limit:${purpose}:${digest(value)}`;
}

async function incrementWithExpiry(key, seconds) {
    const script = [
        'local count = redis.call("INCR", KEYS[1])',
        'if count == 1 then redis.call("EXPIRE", KEYS[1], ARGV[1]) end',
        'return count'
    ].join('\n');
    return Number(await redis(['EVAL', script, 1, key, seconds]));
}

async function hashPassword(password) {
    const salt = randomBytes(16);
    const key = await scryptAsync(password, salt, PASSWORD_HASH_LENGTH, {
        N: 16384,
        r: 8,
        p: 1,
        maxmem: 64 * 1024 * 1024
    });
    return `scrypt$16384$8$1$${salt.toString('base64url')}$${Buffer.from(key).toString('base64url')}`;
}

async function verifyPassword(password, encoded) {
    const [algorithm, nValue, rValue, pValue, saltValue, hashValue] = String(encoded || '').split('$');
    if (algorithm !== 'scrypt' || nValue !== '16384' || rValue !== '8' || pValue !== '1' || !saltValue || !hashValue) {
        return false;
    }

    const salt = Buffer.from(saltValue, 'base64url');
    const expected = Buffer.from(hashValue, 'base64url');
    if (salt.length !== 16 || expected.length !== PASSWORD_HASH_LENGTH) return false;

    const actual = Buffer.from(await scryptAsync(password, salt, PASSWORD_HASH_LENGTH, {
        N: 16384,
        r: 8,
        p: 1,
        maxmem: 64 * 1024 * 1024
    }));
    return timingSafeEqual(actual, expected);
}

const dummyPasswordHash = hashPassword('tripmate-invalid-account-password');

function publicUser(user) {
    if (!user) return null;
    const { passwordHash, ...profile } = user;
    return profile;
}

function readCookie(req, name) {
    if (req.cookies && typeof req.cookies[name] === 'string') return req.cookies[name];
    const cookieHeader = req.headers.cookie || '';
    for (const part of cookieHeader.split(';')) {
        const separator = part.indexOf('=');
        if (separator < 0) continue;
        if (part.slice(0, separator).trim() === name) {
            try {
                return decodeURIComponent(part.slice(separator + 1).trim());
            } catch {
                return '';
            }
        }
    }
    return '';
}

function cookieOptions(req, maxAge) {
    const host = String(req.headers.host || '').split(':')[0].toLowerCase();
    const localHost = host === 'localhost' || host === '127.0.0.1';
    const forwardedProtocol = String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim();
    const secure = forwardedProtocol === 'https' || (!localHost && forwardedProtocol !== 'http');
    return `Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure ? '; Secure' : ''}`;
}

function setSessionCookie(req, res, token, maxAge = SESSION_SECONDS) {
    res.setHeader('Set-Cookie', `${SESSION_COOKIE}=${token}; ${cookieOptions(req, maxAge)}`);
}

function clearSessionCookie(req, res) {
    res.setHeader('Set-Cookie', `${SESSION_COOKIE}=; ${cookieOptions(req, 0)}; Expires=Thu, 01 Jan 1970 00:00:00 GMT`);
}

function publicResponse(res, status, value) {
    res.status(status).json(value);
}

function applySecurityHeaders(res) {
    res.setHeader('Cache-Control', 'no-store, max-age=0');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('X-Content-Type-Options', 'nosniff');
}

function sameOrigin(req) {
    const origin = req.headers.origin;
    if (!origin) return true;
    try {
        return new URL(origin).host.toLowerCase() === String(req.headers.host || '').toLowerCase();
    } catch {
        return false;
    }
}

function bodyOf(req) {
    try {
        const body = req.body;
        if (body && typeof body === 'object' && !Buffer.isBuffer(body)) return body;
        if (Buffer.isBuffer(body)) return JSON.parse(body.toString('utf8'));
        if (typeof body === 'string') return JSON.parse(body);
        return {};
    } catch {
        throw new AuthError(400, 'INVALID_JSON', 'Please submit valid form data.');
    }
}

function requireMethod(req, allowed) {
    if (!allowed.includes(req.method)) {
        throw new AuthError(405, 'METHOD_NOT_ALLOWED', 'This request method is not supported.');
    }
}

function validatePassword(password) {
    if (typeof password !== 'string' || password.length < 8 || password.length > 64) {
        throw new AuthError(400, 'INVALID_PASSWORD', 'Password must be between 8 and 64 characters.');
    }
}

function normalizeEmail(value) {
    return String(value || '').trim().toLowerCase();
}

function normalizePhone(value) {
    let phone = String(value || '').replace(/\D/g, '');
    if (phone.length === 12 && phone.startsWith('91')) phone = phone.slice(2);
    return phone;
}

function validEmail(value) {
    return value.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value);
}

function validPhone(value) {
    return /^[6-9]\d{9}$/.test(value);
}

function validateProfile(input) {
    const name = String(input.name || '').trim();
    const age = Number(input.age);
    const phone = normalizePhone(input.phone);
    const email = normalizeEmail(input.email);
    const paymentMethod = String(input.paymentMethod || '').trim();
    const allowedPaymentMethods = ['UPI', 'Credit Card', 'Debit Card', 'Net Banking'];

    if (name.length < 2 || name.length > 50) {
        throw new AuthError(400, 'INVALID_PROFILE', 'Enter a name between 2 and 50 characters.');
    }
    if (!Number.isInteger(age) || age < 13 || age > 100) {
        throw new AuthError(400, 'INVALID_PROFILE', 'Age must be between 13 and 100.');
    }
    if (!validPhone(phone)) {
        throw new AuthError(400, 'INVALID_PROFILE', 'Enter a valid 10-digit Indian mobile number.');
    }
    if (!validEmail(email)) {
        throw new AuthError(400, 'INVALID_PROFILE', 'Enter a valid email address.');
    }
    if (!allowedPaymentMethods.includes(paymentMethod)) {
        throw new AuthError(400, 'INVALID_PROFILE', 'Choose a preferred payment method.');
    }

    return {
        name,
        age,
        phone,
        email,
        country: 'India',
        paymentMethod
    };
}

function getClientIp(req) {
    const realIp = req.headers['x-real-ip'];
    if (realIp) return String(realIp).trim().slice(0, 100);
    const forwarded = String(req.headers['x-forwarded-for'] || '').split(',').map(value => value.trim()).filter(Boolean);
    return (forwarded[forwarded.length - 1] || 'unknown').slice(0, 100);
}

async function findUserByIdentifier(identifier) {
    const value = String(identifier || '').trim();
    if (!value || value.length > 254) return null;

    let lookupKey;
    if (value.includes('@')) {
        const email = normalizeEmail(value);
        if (!validEmail(email)) return null;
        lookupKey = emailLookupKey(email);
    } else {
        const phone = normalizePhone(value);
        if (!validPhone(phone)) return null;
        lookupKey = phoneLookupKey(phone);
    }

    const id = await redis(['GET', lookupKey]);
    if (typeof id !== 'string') return null;
    const rawUser = await redis(['GET', userKey(id)]);
    if (typeof rawUser !== 'string') return null;
    try {
        return JSON.parse(rawUser);
    } catch {
        throw new Error('Authentication record could not be read.');
    }
}

async function createSession(req, res, user) {
    const token = randomBytes(32).toString('base64url');
    const expiresAt = Date.now() + SESSION_SECONDS * 1000;
    await redis(['SET', sessionKey(token), JSON.stringify({ userId: user.id, expiresAt }), 'EX', SESSION_SECONDS]);
    setSessionCookie(req, res, token);
    return expiresAt;
}

async function sessionUser(req, res) {
    const token = readCookie(req, SESSION_COOKIE);
    if (!/^[A-Za-z0-9_-]{40,60}$/.test(token)) return null;

    const rawSession = await redis(['GET', sessionKey(token)]);
    if (typeof rawSession !== 'string') {
        clearSessionCookie(req, res);
        return null;
    }

    let session;
    try {
        session = JSON.parse(rawSession);
    } catch {
        await redis(['DEL', sessionKey(token)]);
        clearSessionCookie(req, res);
        return null;
    }

    if (!session.userId || !Number.isFinite(Number(session.expiresAt)) || Date.now() >= Number(session.expiresAt)) {
        await redis(['DEL', sessionKey(token)]);
        clearSessionCookie(req, res);
        return null;
    }

    const rawUser = await redis(['GET', userKey(session.userId)]);
    if (typeof rawUser !== 'string') {
        await redis(['DEL', sessionKey(token)]);
        clearSessionCookie(req, res);
        return null;
    }

    try {
        return { user: JSON.parse(rawUser), expiresAt: Number(session.expiresAt) };
    } catch {
        await redis(['DEL', sessionKey(token)]);
        clearSessionCookie(req, res);
        return null;
    }
}

function cookieToken(req) {
    const token = readCookie(req, SESSION_COOKIE);
    return /^[A-Za-z0-9_-]{40,60}$/.test(token) ? token : '';
}

function makePublicUser(user) {
    return publicUser(user);
}

module.exports = {
    AuthError,
    SESSION_SECONDS,
    KEY_PREFIX,
    applySecurityHeaders,
    bodyOf,
    clearSessionCookie,
    cookieToken,
    createHash,
    createSession,
    digest,
    emailLookupKey,
    findUserByIdentifier,
    getClientIp,
    hasAuthStoreConfig,
    hashPassword,
    incrementWithExpiry,
    makePublicUser,
    normalizeEmail,
    normalizePhone,
    phoneLookupKey,
    publicResponse,
    rateLimitKey,
    redis,
    requireMethod,
    sameOrigin,
    sessionKey,
    sessionUser,
    userKey,
    validatePassword,
    validateProfile,
    verifyPassword,
    dummyPasswordHash
};
