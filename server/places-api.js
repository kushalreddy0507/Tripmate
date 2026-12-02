'use strict';

const store = require('./auth-store');

const MAX_RESULTS = 60;
const SEARCH_RADIUS_METERS = 12000;
const GLOBAL_DAILY_LIMIT = 60;
const USER_WINDOW_SECONDS = 900;
const USER_WINDOW_LIMIT = 10;
const CACHE_TTL_SECONDS = 21600;
const OVERPASS_URL = process.env.OVERPASS_API_URL || 'https://overpass-api.de/api/interpreter';

const CATEGORY_SELECTORS = {
    sightseeing: [
        '["tourism"~"^(attraction|museum|gallery|viewpoint|zoo|theme_park|aquarium|artwork)$"]',
        '["historic"]',
        '["leisure"~"^(park|garden)$"]'
    ],
    accommodation: [
        '["tourism"~"^(hotel|hostel|guest_house|motel|apartment|chalet|camp_site|caravan_site)$"]'
    ],
    nightlife: [
        '["amenity"~"^(bar|pub|nightclub|biergarten|music_venue)$"]'
    ]
};

const CATEGORY_LABELS = {
    attraction: 'Tourist attraction',
    museum: 'Museum',
    gallery: 'Gallery',
    viewpoint: 'Viewpoint',
    zoo: 'Zoo',
    theme_park: 'Theme park',
    aquarium: 'Aquarium',
    artwork: 'Artwork',
    park: 'Park',
    garden: 'Garden',
    hotel: 'Hotel',
    hostel: 'Hostel',
    guest_house: 'Guest house',
    motel: 'Motel',
    apartment: 'Apartment stay',
    chalet: 'Chalet',
    camp_site: 'Camp site',
    caravan_site: 'Caravan site',
    bar: 'Bar',
    pub: 'Pub',
    nightclub: 'Nightclub',
    biergarten: 'Beer garden',
    music_venue: 'Live music venue'
};

function reply(res, status, body) {
    store.publicResponse(res, status, body);
}

function cleanText(value, maxLength = 500) {
    return typeof value === 'string' ? value.replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, maxLength) : '';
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

function queryFor(category, lat, lon) {
    const selectors = CATEGORY_SELECTORS[category]
        .map(selector => `  nwr(around:${SEARCH_RADIUS_METERS},${lat},${lon})${selector};`)
        .join('\n');
    return `[out:json][timeout:8];\n(\n${selectors}\n);\nout center tags ${MAX_RESULTS};`;
}

function labelFor(tags) {
    const value = tags.tourism || tags.amenity || tags.historic || tags.leisure || 'place';
    return CATEGORY_LABELS[value] || value.split('_').map(word => word.charAt(0).toUpperCase() + word.slice(1)).join(' ');
}

function addressFor(tags, city, state) {
    const street = [tags['addr:housenumber'], tags['addr:street']].filter(Boolean).join(' ');
    const parts = [
        street,
        tags['addr:suburb'] || tags['addr:neighbourhood'],
        tags['addr:city'] || tags['addr:town'] || city,
        tags['addr:state'] || state,
        tags['addr:postcode']
    ].map(value => cleanText(value, 100)).filter(Boolean);
    return [...new Set(parts)].join(', ') || `${city}, ${state}, India`;
}

function cleanElement(element, city, state) {
    if (!element || typeof element !== 'object' || !['node', 'way', 'relation'].includes(element.type)) return null;
    const tags = element.tags && typeof element.tags === 'object' ? element.tags : {};
    const name = cleanText(tags['name:en'] || tags.name || tags.brand || '', 200);
    const id = Number(element.id);
    if (!name || !Number.isSafeInteger(id) || id <= 0) return null;

    const lat = Number(element.lat ?? element.center?.lat);
    const lon = Number(element.lon ?? element.center?.lon);
    const locationUrl = `https://www.openstreetmap.org/${element.type}/${id}`;
    const openingHours = cleanText(tags.opening_hours || tags['service_times'] || '', 240);
    const phone = cleanText(tags['contact:phone'] || tags.phone || '', 80);
    const website = safeHttpsUrl(tags['contact:website'] || tags.website || tags.url || '');
    const weekdayDescriptions = openingHours ? [`Listed hours: ${openingHours}`] : [];

    return {
        id: `osm-${element.type}-${id}`,
        name,
        address: addressFor(tags, city, state),
        category: labelFor(tags),
        rating: null,
        priceLevel: '',
        currentHours: null,
        regularHours: weekdayDescriptions.length ? { weekdayDescriptions } : null,
        phone,
        website,
        mapsUrl: locationUrl,
        lat: Number.isFinite(lat) ? lat : null,
        lon: Number.isFinite(lon) ? lon : null
    };
}

function distanceKm(aLat, aLon, bLat, bLon) {
    const toRadians = value => value * Math.PI / 180;
    const dLat = toRadians(bLat - aLat);
    const dLon = toRadians(bLon - aLon);
    const h = Math.sin(dLat / 2) ** 2
        + Math.cos(toRadians(aLat)) * Math.cos(toRadians(bLat)) * Math.sin(dLon / 2) ** 2;
    return 6371 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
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
        if (!Object.hasOwn(CATEGORY_SELECTORS, category)) {
            throw new store.AuthError(400, 'INVALID_CATEGORY', 'Choose sightseeing, accommodation, or nightlife.');
        }
        const { lat, lon } = coordinatesOf(input);

        const clientId = `${store.getClientIp(req)}|${session.user.id}`;
        const userCount = await store.incrementWithExpiry(store.rateLimitKey('osm-places-user', clientId), USER_WINDOW_SECONDS);
        if (userCount > USER_WINDOW_LIMIT) {
            throw new store.AuthError(429, 'PLACES_RATE_LIMITED', 'Please wait a few minutes before searching for more places.');
        }

        const cacheKey = store.rateLimitKey('osm-places-cache', `${lat.toFixed(2)}|${lon.toFixed(2)}|${category}`);
        const cached = await store.redis(['GET', cacheKey]);
        if (typeof cached === 'string') {
            try {
                const body = JSON.parse(cached);
                reply(res, 200, body);
                return;
            } catch {
                // Ignore stale or malformed cache values and refresh from OpenStreetMap.
            }
        }

        const dailyCount = await store.incrementWithExpiry(store.rateLimitKey('osm-places-global-daily', 'tripmate'), 86400);
        if (dailyCount > GLOBAL_DAILY_LIMIT) {
            throw new store.AuthError(429, 'PLACES_DAILY_LIMIT', 'TripMate has reached its free community search limit for now. Please try again later.');
        }

        const response = await fetch(OVERPASS_URL, {
            method: 'POST',
            headers: {
                'Content-Type': 'text/plain; charset=utf-8',
                'Accept': 'application/json',
                'User-Agent': 'TripMate/1.0 (+https://tripmate-gamma-seven.vercel.app)'
            },
            body: queryFor(category, lat, lon),
            signal: AbortSignal.timeout(9000)
        });

        if (!response.ok) {
            if (response.status === 429) {
                throw new store.AuthError(503, 'OPENSTREETMAP_BUSY', 'OpenStreetMap’s free search service is busy. Please try again later; TripMate’s saved places remain available.');
            }
            console.warn(`OpenStreetMap search returned HTTP ${response.status}.`);
            throw new store.AuthError(502, 'OPENSTREETMAP_UNAVAILABLE', 'Free place suggestions are temporarily unavailable. Please try again later.');
        }

        const data = await response.json();
        const elements = Array.isArray(data.elements) ? data.elements : [];
        const unique = new Map();
        for (const element of elements) {
            const place = cleanElement(element, city, state);
            if (place) unique.set(place.id, place);
        }
        const places = [...unique.values()]
            .sort((a, b) => {
                if (Number.isFinite(a.lat) && Number.isFinite(a.lon) && Number.isFinite(b.lat) && Number.isFinite(b.lon)) {
                    return distanceKm(lat, lon, a.lat, a.lon) - distanceKm(lat, lon, b.lat, b.lon);
                }
                return a.name.localeCompare(b.name);
            })
            .slice(0, MAX_RESULTS);

        const body = { category, provider: 'openstreetmap', places, nextPageToken: '' };
        await store.redis(['SET', cacheKey, JSON.stringify(body), 'EX', CACHE_TTL_SECONDS]);
        reply(res, 200, body);
    } catch (error) {
        if (error instanceof store.AuthError) {
            reply(res, error.status, { error: error.code, message: error.message });
            return;
        }
        const status = error?.name === 'TimeoutError' || error?.name === 'AbortError' ? 504 : 502;
        console.error('TripMate OpenStreetMap place search failed.');
        reply(res, status, {
            error: status === 504 ? 'OPENSTREETMAP_TIMEOUT' : 'OPENSTREETMAP_UNAVAILABLE',
            message: status === 504
                ? 'The free place search took too long. Please try again later.'
                : 'Free place suggestions are temporarily unavailable. Please try again later.'
        });
    }
}

module.exports = { search };
