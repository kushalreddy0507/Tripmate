'use strict';

const store = require('./auth-store');

const MAX_RESULTS = 20;
// City coordinates are representative points, so include useful places across
// the selected city rather than searching only its downtown area.
const SEARCH_RADIUS_METERS = 25000;
const DAILY_CREDIT_LIMIT = 2700;
const USER_WINDOW_SECONDS = 900;
const USER_SEARCH_WINDOW_LIMIT = 25;
const USER_DETAILS_WINDOW_LIMIT = 40;
const CACHE_TTL_SECONDS = 900;
const DETAILS_CACHE_TTL_SECONDS = 86400;
const GEOAPIFY_API_BASE = 'https://api.geoapify.com/v2';

const CATEGORY_KEYS = {
    sightseeing: [
        'tourism.attraction',
        'tourism.sights',
        'entertainment.museum',
        'entertainment.aquarium',
        'entertainment.zoo',
        'entertainment.theme_park',
        'entertainment.culture.gallery',
        'leisure.park',
        'natural.mountain'
    ],
    accommodation: ['accommodation'],
    nightlife: ['catering.bar', 'catering.pub', 'catering.biergarten', 'adult.nightclub']
};

const CATEGORY_LABELS = {
    'tourism.attraction': 'Tourist attraction',
    'tourism.sights': 'Sightseeing',
    'entertainment.museum': 'Museum',
    'entertainment.aquarium': 'Aquarium',
    'entertainment.zoo': 'Zoo',
    'entertainment.theme_park': 'Theme park',
    'entertainment.culture.gallery': 'Gallery',
    'leisure.park': 'Park or garden',
    'natural.mountain': 'Mountain or viewpoint',
    'accommodation': 'Accommodation',
    'catering.bar': 'Bar',
    'catering.pub': 'Pub',
    'catering.biergarten': 'Beer garden',
    'adult.nightclub': 'Nightclub'
};

function reply(res, status, body) {
    store.publicResponse(res, status, body);
}

function cleanText(value, maxLength = 500) {
    return typeof value === 'string'
        ? value.replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, maxLength)
        : '';
}

function safeHttpsUrl(value) {
    if (typeof value !== 'string' || value.length > 2048) return '';
    try {
        const url = new URL(value);
        return url.protocol === 'https:' ? url.toString() : '';
    } catch {
        return '';
    }
}

function inputText(value, field) {
    if (typeof value !== 'string') {
        throw new store.AuthError(400, 'INVALID_SEARCH', `Choose a destination ${field}.`);
    }
    const clean = cleanText(value, 100);
    if (!clean) {
        throw new store.AuthError(400, 'INVALID_SEARCH', `Choose a valid destination ${field}.`);
    }
    return clean;
}

function coordinatesOf(input) {
    const lat = Number(input.lat);
    const lon = Number(input.lon);
    if (!Number.isFinite(lat) || !Number.isFinite(lon) || lat < 6 || lat > 38 || lon < 68 || lon > 98) {
        throw new store.AuthError(400, 'INVALID_LOCATION', 'Choose a destination with a valid India map location.');
    }
    return { lat, lon };
}

function safePlaceId(value) {
    if (typeof value !== 'string') {
        throw new store.AuthError(400, 'INVALID_PLACE', 'Choose a place to view its details.');
    }
    const id = cleanText(value, 2048);
    if (!id || /[\u0000-\u001f]/.test(id)) {
        throw new store.AuthError(400, 'INVALID_PLACE', 'Choose a valid place to view its details.');
    }
    return id;
}

function categoryLabel(categories) {
    const keys = Array.isArray(categories) ? categories : [];
    const match = keys.find(key => CATEGORY_LABELS[key]) || keys[0] || '';
    if (CATEGORY_LABELS[match]) return CATEGORY_LABELS[match];
    return String(match).split('.').pop().split('_').map(word => word.charAt(0).toUpperCase() + word.slice(1)).join(' ') || 'Place';
}

function cleanPlace(feature, city, state) {
    const properties = feature?.properties && typeof feature.properties === 'object' ? feature.properties : {};
    const placeId = cleanText(properties.place_id, 2048);
    const name = cleanText(properties.name || properties.address_line1 || '', 200);
    const lat = Number(properties.lat ?? feature?.geometry?.coordinates?.[1]);
    const lon = Number(properties.lon ?? feature?.geometry?.coordinates?.[0]);
    if (!placeId || !name || !Number.isFinite(lat) || !Number.isFinite(lon)) return null;

    const address = cleanText(properties.formatted, 400)
        || [properties.address_line1, properties.address_line2, properties.city || city, properties.state || state]
            .map(part => cleanText(part, 120)).filter(Boolean).join(', ');
    const mapUrl = `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lon}#map=17/${lat}/${lon}`;

    return {
        id: `geo-${placeId}`,
        placeId,
        name,
        address: address || `${city}, ${state}, India`,
        category: categoryLabel(properties.categories),
        categories: Array.isArray(properties.categories) ? properties.categories.filter(value => typeof value === 'string').slice(0, 8) : [],
        distanceKm: Number.isFinite(Number(properties.distance)) ? Math.round(Number(properties.distance) / 100) / 10 : null,
        rating: null,
        priceLevel: '',
        lat,
        lon,
        mapsUrl: mapUrl
    };
}

function cleanDetails(properties) {
    if (!properties || typeof properties !== 'object') return null;
    const contact = properties.contact && typeof properties.contact === 'object' ? properties.contact : {};
    const accommodation = properties.accommodation && typeof properties.accommodation === 'object'
        ? properties.accommodation
        : {};
    const stars = cleanText(accommodation.stars || properties.stars || '', 10);
    const validStars = /^(?:[1-7](?:\.5)?|[1-5]S)$/.test(stars) ? stars : '';

    return {
        description: cleanText(properties.description || '', 700),
        website: safeHttpsUrl(properties.website || ''),
        openingHours: cleanText(properties.opening_hours || '', 240),
        phone: cleanText(contact.phone || '', 80),
        email: cleanText(contact.email || '', 160),
        accommodationStars: validStars,
        rooms: cleanText(accommodation.rooms || '', 20),
        beds: cleanText(accommodation.beds || '', 20)
    };
}

async function authenticate(req, res) {
    store.requireMethod(req, ['POST']);
    if (!store.sameOrigin(req)) {
        throw new store.AuthError(403, 'INVALID_ORIGIN', 'This place search could not be verified. Refresh the page and try again.');
    }
    if (!store.hasAuthStoreConfig()) {
        throw new store.AuthError(503, 'AUTH_NOT_CONFIGURED', 'Sign in to use live place search.');
    }
    const session = await store.sessionUser(req, res);
    if (!session?.user?.id) {
        throw new store.AuthError(401, 'UNAUTHENTICATED', 'Sign in again to search for places.');
    }
    if (!process.env.GEOAPIFY_API_KEY) {
        throw new store.AuthError(503, 'GEOAPIFY_NOT_CONFIGURED', 'Live place search is not connected yet. Add the Geoapify key to the server settings.');
    }
    return session.user;
}

async function consumeDailyCredit() {
    const count = await store.incrementWithExpiry(
        store.rateLimitKey('geoapify-daily-credits', 'tripmate'),
        86400
    );
    if (count > DAILY_CREDIT_LIMIT) {
        throw new store.AuthError(429, 'GEOAPIFY_DAILY_LIMIT', 'TripMate has reached its protected daily place-search allowance. Please try again later.');
    }
}

async function requestGeoapify(path, params) {
    const url = new URL(`${GEOAPIFY_API_BASE}/${path}`);
    for (const [key, value] of Object.entries(params)) {
        if (value !== undefined && value !== null && value !== '') url.searchParams.set(key, String(value));
    }
    url.searchParams.set('apiKey', process.env.GEOAPIFY_API_KEY);

    const response = await fetch(url, {
        method: 'GET',
        headers: { 'Accept': 'application/json' },
        signal: AbortSignal.timeout(9000)
    });
    if (!response.ok) {
        if (response.status === 429) {
            throw new store.AuthError(503, 'GEOAPIFY_BUSY', 'The free place-search service is busy. Please try again shortly.');
        }
        console.warn(`Geoapify place request returned HTTP ${response.status}.`);
        throw new store.AuthError(502, 'GEOAPIFY_UNAVAILABLE', 'Live place suggestions are temporarily unavailable. Please try again later.');
    }
    return response.json();
}

async function searchPlaces(req, res, input, user) {
    const city = inputText(input.city, 'city');
    const state = inputText(input.state, 'state');
    const category = input.category;
    if (!Object.hasOwn(CATEGORY_KEYS, category)) {
        throw new store.AuthError(400, 'INVALID_CATEGORY', 'Choose sightseeing, accommodation, or nightlife.');
    }
    const { lat, lon } = coordinatesOf(input);
    const offset = Number(input.offset ?? 0);
    if (!Number.isInteger(offset) || offset < 0 || offset > 200) {
        throw new store.AuthError(400, 'INVALID_OFFSET', 'Refresh the place search and try again.');
    }

    const clientId = `${store.getClientIp(req)}|${user.id}`;
    const userCount = await store.incrementWithExpiry(
        store.rateLimitKey('geoapify-search-user', clientId),
        USER_WINDOW_SECONDS
    );
    if (userCount > USER_SEARCH_WINDOW_LIMIT) {
        throw new store.AuthError(429, 'PLACES_RATE_LIMITED', 'Please wait a few minutes before searching for more places.');
    }

    const cacheKey = store.rateLimitKey('geoapify-search-cache', `${lat.toFixed(2)}|${lon.toFixed(2)}|${category}|${offset}`);
    const cached = await store.redis(['GET', cacheKey]);
    if (typeof cached === 'string') {
        try {
            reply(res, 200, JSON.parse(cached));
            return;
        } catch {
            // Refresh malformed cached values from the API.
        }
    }

    await consumeDailyCredit();
    const data = await requestGeoapify('places', {
        categories: CATEGORY_KEYS[category].join(','),
        filter: `circle:${lon},${lat},${SEARCH_RADIUS_METERS}`,
        bias: `proximity:${lon},${lat}`,
        limit: MAX_RESULTS,
        offset,
        lang: 'en'
    });

    const features = Array.isArray(data.features) ? data.features : [];
    const places = features.map(feature => cleanPlace(feature, city, state)).filter(Boolean);
    const body = {
        category,
        provider: 'geoapify',
        places,
        nextOffset: offset + places.length,
        hasMore: places.length === MAX_RESULTS
    };
    await store.redis(['SET', cacheKey, JSON.stringify(body), 'EX', CACHE_TTL_SECONDS]);
    reply(res, 200, body);
}

async function placeDetails(req, res, input, user) {
    const placeId = safePlaceId(input.placeId);
    const clientId = `${store.getClientIp(req)}|${user.id}`;
    const userCount = await store.incrementWithExpiry(
        store.rateLimitKey('geoapify-details-user', clientId),
        USER_WINDOW_SECONDS
    );
    if (userCount > USER_DETAILS_WINDOW_LIMIT) {
        throw new store.AuthError(429, 'PLACE_DETAILS_RATE_LIMITED', 'Please wait a few minutes before opening more place details.');
    }

    const cacheKey = store.rateLimitKey('geoapify-details-cache', placeId);
    const cached = await store.redis(['GET', cacheKey]);
    if (typeof cached === 'string') {
        try {
            reply(res, 200, JSON.parse(cached));
            return;
        } catch {
            // Refresh malformed cached values from the API.
        }
    }

    await consumeDailyCredit();
    const data = await requestGeoapify('place-details', { id: placeId, features: 'details', lang: 'en' });
    const feature = Array.isArray(data.features)
        ? data.features.find(item => item?.properties?.feature_type === 'details') || data.features[0]
        : null;
    const body = { details: cleanDetails(feature?.properties) };
    await store.redis(['SET', cacheKey, JSON.stringify(body), 'EX', DETAILS_CACHE_TTL_SECONDS]);
    reply(res, 200, body);
}

async function search(req, res) {
    store.applySecurityHeaders(res);
    try {
        const user = await authenticate(req, res);
        const input = store.bodyOf(req);
        if (input.action === 'details') {
            await placeDetails(req, res, input, user);
            return;
        }
        await searchPlaces(req, res, input, user);
    } catch (error) {
        if (error instanceof store.AuthError) {
            reply(res, error.status, { error: error.code, message: error.message });
            return;
        }
        const status = error?.name === 'TimeoutError' || error?.name === 'AbortError' ? 504 : 502;
        console.error('TripMate Geoapify place search failed.');
        reply(res, status, {
            error: status === 504 ? 'GEOAPIFY_TIMEOUT' : 'GEOAPIFY_UNAVAILABLE',
            message: status === 504
                ? 'The live place search took too long. Please try again later.'
                : 'Live place suggestions are temporarily unavailable. Please try again later.'
        });
    }
}

module.exports = { search };
