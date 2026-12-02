'use strict';

const { randomUUID } = require('node:crypto');
const store = require('./auth-store');

const REGISTER_USER_SCRIPT = [
    'if redis.call("EXISTS", KEYS[1]) == 1 or redis.call("EXISTS", KEYS[2]) == 1 then return 0 end',
    'redis.call("SET", KEYS[1], ARGV[1])',
    'redis.call("SET", KEYS[2], ARGV[1])',
    'redis.call("SET", KEYS[3], ARGV[2])',
    'return 1'
].join('\n');

function reply(res, status, body) {
    store.publicResponse(res, status, body);
}

function setupError(res) {
    reply(res, 503, {
        error: 'AUTH_NOT_CONFIGURED',
        message: 'Secure sign-in is not configured yet. Add the database settings in Vercel, then try again.'
    });
}

function handleError(res, error) {
    if (error instanceof store.AuthError) {
        reply(res, error.status, { error: error.code, message: error.message });
        return;
    }
    console.error('TripMate authentication request failed.');
    reply(res, 503, {
        error: 'AUTH_SERVICE_UNAVAILABLE',
        message: 'Sign-in is temporarily unavailable. Please try again shortly.'
    });
}

async function invoke(req, res, allowedMethods, callback, options = {}) {
    store.applySecurityHeaders(res);
    try {
        store.requireMethod(req, allowedMethods);
        if (options.origin && !store.sameOrigin(req)) {
            throw new store.AuthError(403, 'INVALID_ORIGIN', 'This sign-in request could not be verified. Refresh the page and try again.');
        }
        if (!store.hasAuthStoreConfig()) {
            setupError(res);
            return;
        }
        await callback();
    } catch (error) {
        handleError(res, error);
    }
}

async function signup(req, res) {
    return invoke(req, res, ['POST'], async () => {
        const input = store.bodyOf(req);
        const password = input.password;
        store.validatePassword(password);

        const profile = store.validateProfile(input);
        const method = input.method;
        if (!['email', 'phone'].includes(method)) {
            throw new store.AuthError(400, 'INVALID_METHOD', 'Choose email or phone for your account.');
        }
        if (method === 'email' && store.normalizeEmail(input.identifier) !== profile.email) {
            throw new store.AuthError(400, 'INVALID_PROFILE', 'Use the same email address in both account steps.');
        }
        if (method === 'phone' && store.normalizePhone(input.identifier) !== profile.phone) {
            throw new store.AuthError(400, 'INVALID_PROFILE', 'Use the same phone number in both account steps.');
        }

        const clientIp = store.getClientIp(req);
        const signupCount = await store.incrementWithExpiry(store.rateLimitKey('signup-ip', clientIp), 3600);
        if (signupCount > 12) {
            throw new store.AuthError(429, 'TOO_MANY_SIGNUPS', 'Too many accounts were created from this network. Please try again later.');
        }

        const user = {
            id: randomUUID(),
            ...profile,
            city: '',
            state: '',
            createdAt: new Date().toISOString()
        };
        user.passwordHash = await store.hashPassword(password);

        const result = await store.redis([
            'EVAL',
            REGISTER_USER_SCRIPT,
            3,
            store.emailLookupKey(user.email),
            store.phoneLookupKey(user.phone),
            store.userKey(user.id),
            user.id,
            JSON.stringify(user)
        ]);
        if (Number(result) !== 1) {
            throw new store.AuthError(409, 'ACCOUNT_EXISTS', 'That email address or phone number already has an account. Please log in.');
        }

        const expiresAt = await store.createSession(req, res, user);
        reply(res, 201, { user: store.makePublicUser(user), expiresAt });
    }, { origin: true });
}

async function login(req, res) {
    return invoke(req, res, ['POST'], async () => {
        const input = store.bodyOf(req);
        const identifier = String(input.identifier || '').trim();
        const password = input.password;
        store.validatePassword(password);

        if (!identifier || identifier.length > 254) {
            throw new store.AuthError(400, 'INVALID_IDENTIFIER', 'Enter your registered phone number or email.');
        }

        const ip = store.getClientIp(req);
        const normalizedIdentifier = identifier.includes('@')
            ? store.normalizeEmail(identifier)
            : store.normalizePhone(identifier);
        const attemptKey = store.rateLimitKey('login', `${ip}|${normalizedIdentifier}`);
        const attempts = await store.incrementWithExpiry(attemptKey, 900);
        if (attempts > 10) {
            throw new store.AuthError(429, 'TOO_MANY_ATTEMPTS', 'Too many sign-in attempts. Please wait 15 minutes and try again.');
        }

        const user = await store.findUserByIdentifier(identifier);
        const valid = user
            ? await store.verifyPassword(password, user.passwordHash)
            : await store.verifyPassword(password, await store.dummyPasswordHash);

        if (!user || !valid) {
            throw new store.AuthError(401, 'INVALID_CREDENTIALS', 'Phone/email or password is incorrect.');
        }

        await store.redis(['DEL', attemptKey]);
        const expiresAt = await store.createSession(req, res, user);
        reply(res, 200, { user: store.makePublicUser(user), expiresAt });
    }, { origin: true });
}

async function me(req, res) {
    return invoke(req, res, ['GET'], async () => {
        const session = await store.sessionUser(req, res);
        reply(res, 200, session
            ? { user: store.makePublicUser(session.user), expiresAt: session.expiresAt }
            : { user: null, expiresAt: null });
    });
}

async function logout(req, res) {
    return invoke(req, res, ['POST'], async () => {
        const token = store.cookieToken(req);
        if (token) await store.redis(['DEL', store.sessionKey(token)]);
        store.clearSessionCookie(req, res);
        reply(res, 200, { ok: true });
    }, { origin: true });
}

async function profile(req, res) {
    return invoke(req, res, ['PATCH'], async () => {
        const session = await store.sessionUser(req, res);
        if (!session) {
            throw new store.AuthError(401, 'SESSION_EXPIRED', 'Your session expired. Please log in again.');
        }

        const input = store.bodyOf(req);
        const state = String(input.state || '').trim();
        const city = String(input.city || '').trim();
        if (!state || !city || state.length > 80 || city.length > 80 || /[\u0000-\u001f<>]/.test(state + city)) {
            throw new store.AuthError(400, 'INVALID_LOCATION', 'Choose a valid state and city.');
        }

        const user = { ...session.user, state, city };
        await store.redis(['SET', store.userKey(user.id), JSON.stringify(user)]);
        reply(res, 200, { user: store.makePublicUser(user) });
    }, { origin: true });
}

module.exports = { signup, login, me, logout, profile };
