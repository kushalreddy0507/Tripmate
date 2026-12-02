'use strict';

const store = require('./auth-store');

const MAX_RESULTS = 20;
const GOOGLE_FIELD_MASK = [
    'places.id',
    'places.displayName',
    'places.formattedAddress',
    'places.googleMapsUri',
    'places.primaryTypeDisplayName',
    'places.types',
    'places.rating',
    'places.priceLevel',
    'places.currentOpeningHours',
    'places.regularOpeningHours',
    'places.nationalPhoneNumber',
    'places.internationalPhoneNumber',
    'places.websiteUri',
    'nextPageToken'
].join(',');

const CATEGORY_QUERY = {
    sightseeing: city => `best tourist attractions, historic sites, museums and places to visit in ${city}`,
    accommodation: city => `hotels, hostels, guest houses and resorts in ${city}`,
    nightlife: city => `nightclubs, bars, pubs and live music venues in ${city}`
};

function reply(res, status, body) {
    store.publicResponse(res, status, body);
}

function cleanText(value, maxLength = 500) {
    return typeof value === 'string' ? value.trim().slice(0, maxLength) : '';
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

function cleanHours(value) {
    if (!value || typeof value !== 'object') return null;
    return {
        openNow: typeof value.openNow === 'boolean' ? value.openNow : null,
        weekdayDescriptions: Array.isArray(value.weekdayDescriptions)
            ? value.weekdayDescriptions.filter(line => typeof line === 'string').slice(0, 7).map(line => line.slice(0, 160))
            : []
    };
}

function cleanPlace(place) {
    if (!place || typeof place !== 'object') return null;
    const rating = typeof place.rating === 'number' ? place.rating : Number.NaN;
    const priceLevels = new Set([
        'PRICE_LEVEL_FREE',
        'PRICE_LEVEL_INEXPENSIVE',
        'PRICE_LEVEL_MODERATE',
        'PRICE_LEVEL_EXPENSIVE',
        'PRICE_LEVEL_VERY_EXPENSIVE'
    ]);
    const level = priceLevels.has(place.priceLevel) ? place.priceLevel : '';

    return {
        id: cleanText(place.id, 200),
        name: cleanText(place.displayName?.text, 200) || 'Unnamed place',
        address: cleanText(place.formattedAddress, 400),
        category: cleanText(place.primaryTypeDisplayName?.text, 100),
        types: Array.isArray(place.types) ? place.types.filter(type => typeof type === 'string').slice(0, 20) : [],
        rating: Number.isFinite(rating) && rating >= 0 && rating <= 5 ? rating : null,
        priceLevel: level,
        currentHours: cleanHours(place.currentOpeningHours),
        regularHours: cleanHours(place.regularOpeningHours),
        phone: cleanText(place.nationalPhoneNumber || place.internationalPhoneNumber, 80),
        website: safeHttpsUrl(place.websiteUri),
        mapsUrl: safeHttpsUrl(place.googleMapsUri)
    };
}

function inputText(value, field) {
    if (typeof value !== 'string') {
        throw new store.AuthError(400, 'INVALID_SEARCH', `Choose a destination ${field}.`);
    }
    const clean = value.trim();
    if (!clean || clean.length > 100 || /[\u0000-\u001f]/.test(clean)) {
        throw new store.AuthError(400, 'INVALID_SEARCH', `Choose a valid destination ${field}.`);
    }
    return clean;
}

async function search(req, res) {
    store.applySecurityHeaders(res);
    try {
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

        const input = store.bodyOf(req);
        const city = inputText(input.city, 'city');
        const state = inputText(input.state, 'state');
        const category = input.category;
        if (!Object.hasOwn(CATEGORY_QUERY, category)) {
            throw new store.AuthError(400, 'INVALID_CATEGORY', 'Choose sightseeing, accommodation, or nightlife.');
        }

        const apiKey = process.env.GOOGLE_MAPS_API_KEY;
        if (!apiKey) {
            throw new store.AuthError(503, 'PLACES_NOT_CONFIGURED', 'Live Google suggestions are not set up yet. TripMate’s saved place data remains available to the trip planner.');
        }

        const clientId = `${store.getClientIp(req)}|${session.user.id}`;
        const searchCount = await store.incrementWithExpiry(store.rateLimitKey('places-search', clientId), 900);
        if (searchCount > 30) {
            throw new store.AuthError(429, 'PLACES_RATE_LIMITED', 'You have made several place searches. Please wait a few minutes and try again.');
        }

        const pageToken = input.pageToken == null ? '' : String(input.pageToken).trim();
        if (pageToken.length > 1024 || /[\u0000-\u001f]/.test(pageToken)) {
            throw new store.AuthError(400, 'INVALID_PAGE_TOKEN', 'Refresh the place search and try again.');
        }

        const response = await fetch('https://places.googleapis.com/v1/places:searchText', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'X-Goog-Api-Key': apiKey,
                'X-Goog-FieldMask': GOOGLE_FIELD_MASK
            },
            body: JSON.stringify({
                textQuery: `${CATEGORY_QUERY[category](city)}, ${state}, India`,
                languageCode: 'en',
                regionCode: 'IN',
                pageSize: MAX_RESULTS,
                ...(pageToken ? { pageToken } : {})
            }),
            signal: AbortSignal.timeout(10000)
        });

        if (!response.ok) {
            if (response.status === 429) {
                throw new store.AuthError(429, 'GOOGLE_PLACES_QUOTA', 'Google Places search is temporarily rate-limited. Please try again later.');
            }
            console.warn(`Google Places search returned HTTP ${response.status}.`);
            throw new store.AuthError(502, 'GOOGLE_PLACES_UNAVAILABLE', 'Live suggestions are temporarily unavailable. Check that Places API (New) and billing are enabled for the Google key.');
        }

        const data = await response.json();
        const places = Array.isArray(data.places) ? data.places.map(cleanPlace).filter(Boolean) : [];
        reply(res, 200, {
            category,
            places,
            nextPageToken: cleanText(data.nextPageToken, 1024)
        });
    } catch (error) {
        if (error instanceof store.AuthError) {
            reply(res, error.status, { error: error.code, message: error.message });
            return;
        }
        const status = error?.name === 'TimeoutError' || error?.name === 'AbortError' ? 504 : 502;
        console.error('TripMate live place search failed.');
        reply(res, status, {
            error: status === 504 ? 'GOOGLE_PLACES_TIMEOUT' : 'GOOGLE_PLACES_UNAVAILABLE',
            message: status === 504
                ? 'Live suggestions took too long to load. Please try again.'
                : 'Live suggestions are temporarily unavailable. Please try again.'
        });
    }
}

module.exports = { search };
