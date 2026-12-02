# 🧭 TripMate — Plan Your Next Adventure

> **Discover India with Live Transit, Dynamic Budget Adjuster, Nightlife Hubs & Stays.**
> Verified database of 900+ Sightseeing Attractions, 940+ Nightclubs & Pubs, and 1,400+ Accommodations across all 218 cities in 35 States & UTs.

---

## ✨ Features

- **🌆 All-India City Coverage**: Explore 218 cities across 35 States & Union Territories.
- **🏛️ 900+ Sightseeing Spots**: Verified timings, entry fees, Google review ratings, DSLR & airport accessibility.
- **🎉 940+ Party & Nightlife Venues**: Nightclubs, rooftop lounges, beach shacks, and craft microbreweries with cover charges, music genres, and vibes.
- **🏨 1,400+ Stays & Accommodations**: Filter by type — *Airbnbs, Solo Backpacker Rooms, Luxury Villas with Private Pools, Homestays, and 5-Star Resorts*.
- **🎚️ Dynamic Budget Adjuster**: Real-time slider (₹500 to ₹25,000+) that filters attractions, cover charges, and stay prices simultaneously.
- **🚗 Live Transit & Cost Engine**: Haversine distance calculations across Car, Bike, Bus, Train, and Flight with estimated hours and travel costs.
- **🔐 Secure account sign-in**: Vercel API endpoints, Upstash Redis account storage, scrypt password hashes, HTTP-only session cookies, login throttling, and 30-minute sessions.
- **🌓 Dual Theme Engine**: Sunset Horizon (warm daylight) and Midnight Luxury (dark mode).

---

## 🔐 Backend Authentication Setup

Authentication runs in Vercel Functions and stores account/session records in Upstash Redis. Before sign-in can work on a deployment:

1. Create a Redis database in [Upstash](https://upstash.com/).
2. In its REST API section, copy the HTTPS REST URL and read/write token.
3. In Vercel, open **Project Settings → Environment Variables** and add these variables for Production (and Preview if needed):
   - `UPSTASH_REDIS_REST_URL`
   - `UPSTASH_REDIS_REST_TOKEN`
4. Redeploy the project after saving the variables.

For local development, copy `.env.example` to `.env.local`, fill in the same values, then run the project with `vercel dev` so `/api` requests reach the server functions. Never commit `.env.local` or the Redis token.

Passwords are hashed on the server and browser sessions use an HTTP-only cookie. The current version verifies the password only; email and phone ownership checks, password reset, and real email/SMS one-time codes require a configured delivery provider and are not enabled yet.

## 🗺️ Free place discovery

The trip planner keeps TripMate's bundled places and budget estimates, and adds live suggestions from OpenStreetMap for sightseeing, accommodation, and nightlife in a selected Indian city. Where map contributors have provided them, results include an address, opening hours, phone number, and website. Live results do not provide consistent star ratings, prices, or availability, so budget planning continues to use TripMate's saved estimates.

This integration uses the public Overpass map-data service and needs no Google API key or new billing account. It uses the existing Upstash Redis connection for authentication, per-user rate limits, and a six-hour result cache. Requests are capped to protect the shared public service. Community data can be incomplete, and the public service can be temporarily busy. OpenStreetMap data is provided under the [Open Database License](https://www.openstreetmap.org/copyright); the page displays the required contributor attribution.

---

## 🚀 Instant Deployment (Free Online URL)

### Option 1: GitHub Pages (Automatic updates on `git push`)
1. Create a new repository on [GitHub](https://github.com/new) named `tripmate`.
2. Push your code:
   ```bash
   git init
   git add .
   git commit -m "feat: initial commit of TripMate"
   git branch -M main
   git remote add origin https://github.com/YOUR_USERNAME/tripmate.git
   git push -u origin main
   ```
3. Go to **Settings > Pages > Branch: main** and click **Save**.
4. Your site is live at: `https://YOUR_USERNAME.github.io/tripmate/`

### Option 2: Vercel (Fastest 1-Click Deployment)
1. Sign in at [Vercel](https://vercel.com) with GitHub.
2. Click **Add New > Project**, select your `tripmate` repo, and click **Deploy**.
3. Live instantly at: `https://tripmate-india.vercel.app` (updates automatically on every commit!).

### Option 3: Netlify
1. Sign in at [Netlify](https://www.netlify.com).
2. Drag & drop the project folder or connect your GitHub repository.
3. Live instantly at: `https://tripmate.netlify.app`.
