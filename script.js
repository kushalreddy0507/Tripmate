// ==========================================================================
// TRIPMATE - Frontend Logic, Dataset Explorer & Live Transit Calculator
// ==========================================================================

document.addEventListener('DOMContentLoaded', () => {
    // --------------------------------------------------------------------------
    // 1. Theme Switcher (Sunset Horizon vs Midnight Luxury)
    // --------------------------------------------------------------------------
    const themeButtons = document.querySelectorAll('.theme-toggle-btn');
    const savedTheme = localStorage.getItem('tripmate_theme') || 'sunset';

    function applyTheme(theme) {
        document.documentElement.setAttribute('data-theme', theme);
        localStorage.setItem('tripmate_theme', theme);

        themeButtons.forEach(btn => {
            if (btn.getAttribute('data-set-theme') === theme) {
                btn.classList.add('active');
            } else {
                btn.classList.remove('active');
            }
        });
    }

    applyTheme(savedTheme);

    themeButtons.forEach(btn => {
        btn.addEventListener('click', () => {
            const chosenTheme = btn.getAttribute('data-set-theme');
            applyTheme(chosenTheme);
        });
    });

    // --------------------------------------------------------------------------
    // 2. Dataset Management & Dynamic Rendering (Kaggle 335 Places)
    // --------------------------------------------------------------------------
    const dataset = typeof PLACES_DATA !== 'undefined' ? PLACES_DATA : [];
    const locationsData = typeof INDIAN_LOCATIONS !== 'undefined' ? INDIAN_LOCATIONS : {};
    
    // ==========================================================================
    // 2. EXPLORE DESTINATIONS, PARTY SPOTS & ACCOMMODATIONS ENGINE
    // ==========================================================================

    // UI Elements for Explore
    const grid = document.getElementById('destinations-grid');
    const zoneFilter = document.getElementById('zone-filter');
    const citySelect = document.getElementById('explore-city-select');
    const searchInput = document.getElementById('city-search-input');
    const resultsCount = document.getElementById('results-count');
    const resetBtn = document.getElementById('reset-filters-btn');
    const loadMoreBtn = document.getElementById('load-more-btn');

    // Experience Tabs
    const expTabBtns = document.querySelectorAll('.exp-tab-btn');
    const sightseeingPillsGroup = document.getElementById('sightseeing-pills');
    const staysPillsGroup = document.getElementById('stays-pills');
    const sightseeingPills = document.querySelectorAll('#sightseeing-pills .pill-btn');
    const stayPills = document.querySelectorAll('#stays-pills .pill-stay-btn');

    // Budget Controller Elements
    const budgetSlider = document.getElementById('explore-budget-slider');
    const budgetValDisplay = document.getElementById('budget-value-display');
    const resetBudgetBtn = document.getElementById('reset-budget-btn');
    const budgetPills = document.querySelectorAll('.budget-pill');

    // Filter State
    let activeFilters = {
        zone: 'all',
        state: 'all',
        city: 'all',
        experience: 'all',   // 'all' | 'sightseeing' | 'party' | 'stays'
        category: 'all',     // heritage, spiritual, mountains, beaches, nature
        staySubType: 'all',  // all, airbnb, single_room, villa, homestay, resort, house
        maxBudget: Infinity, // Infinity or number (e.g. 1000, 3000, 6000) or 'luxury'
        query: ''
    };
    
    const BATCH_SIZE = 18;
    let visibleCount = BATCH_SIZE;
    let currentRenderItems = []; // Flat list or categorized

    // Populate Explore City Selector
    function initializeExploreCityDropdown() {
        if (!dataset.length || !citySelect) return;

        const cityMap = {};
        dataset.forEach(p => {
            if (!cityMap[p.city]) {
                cityMap[p.city] = { count: 0, state: p.state };
            }
            cityMap[p.city].count++;
        });

        const sortedCities = Object.keys(cityMap).sort();
        const totalStates = Object.keys(locationsData).length || 36;
        citySelect.innerHTML = `<option value="all">🌟 All Cities Across India (${sortedCities.length} Cities • ${totalStates} States &amp; UTs)</option>`;
        sortedCities.forEach(city => {
            const opt = document.createElement('option');
            opt.value = city;
            opt.textContent = `${city} (${cityMap[city].count} attractions • ${cityMap[city].state})`;
            citySelect.appendChild(opt);
        });
    }

    // Update Subfilter Visibility depending on Experience Tab
    function updateSubfilterVisibility() {
        if (!sightseeingPillsGroup || !staysPillsGroup) return;
        if (activeFilters.experience === 'all') {
            sightseeingPillsGroup.style.display = 'flex';
            staysPillsGroup.style.display = 'flex';
        } else if (activeFilters.experience === 'sightseeing') {
            sightseeingPillsGroup.style.display = 'flex';
            staysPillsGroup.style.display = 'none';
        } else if (activeFilters.experience === 'stays') {
            sightseeingPillsGroup.style.display = 'none';
            staysPillsGroup.style.display = 'flex';
        } else if (activeFilters.experience === 'party') {
            sightseeingPillsGroup.style.display = 'none';
            staysPillsGroup.style.display = 'none';
        }
    }

    const ZONE_STATES_MAP = {
        'Northern': ['Delhi (NCT)', 'Delhi', 'Himachal Pradesh', 'Jammu and Kashmir', 'Ladakh', 'Punjab', 'Rajasthan', 'Haryana', 'Chandigarh'],
        'Southern': ['Goa', 'Karnataka', 'Kerala', 'Tamil Nadu', 'Telangana', 'Andhra Pradesh', 'Puducherry', 'Lakshadweep'],
        'Western': ['Maharashtra', 'Gujarat', 'Daman and Diu', 'Dadra and Nagar Haveli and Daman and Diu'],
        'Central': ['Uttar Pradesh', 'Madhya Pradesh', 'Chhattisgarh', 'Uttarakhand'],
        'Eastern': ['West Bengal', 'Odisha', 'Bihar', 'Jharkhand', 'Sikkim', 'Andaman and Nicobar Islands'],
        'North Eastern': ['Assam', 'Meghalaya', 'Arunachal Pradesh', 'Manipur', 'Mizoram', 'Nagaland', 'Tripura']
    };

    function stateMatchesZone(stateName, zone) {
        if (!zone || zone === 'all') return true;
        const validStates = ZONE_STATES_MAP[zone] || [];
        return validStates.some(s => s.toLowerCase() === (stateName || '').toLowerCase());
    }

    function stateMatchesFilter(itemState, filterState) {
        if (!filterState || filterState === 'all') return true;
        const a = (itemState || '').toLowerCase();
        const b = filterState.toLowerCase();
        if (a === b) return true;
        if ((a === 'delhi' && b === 'delhi (nct)') || (a === 'delhi (nct)' && b === 'delhi')) return true;
        if ((a === 'daman and diu' && b === 'dadra and nagar haveli and daman and diu')
            || (b === 'daman and diu' && a === 'dadra and nagar haveli and daman and diu')
            || a.includes(b) || b.includes(a)) return true;
        return false;
    }

    // Helper: matches budget
    function matchesBudgetFilter(itemCost) {
        if (activeFilters.maxBudget === Infinity || activeFilters.maxBudget === 'all') return true;
        if (activeFilters.maxBudget === 'luxury') return itemCost >= 10000;
        return (itemCost || 0) <= activeFilters.maxBudget;
    }

    // Helper: matches text search
    function matchesQuery(item) {
        if (!activeFilters.query) return true;
        const q = activeFilters.query.toLowerCase();
        const nameMatch = (item.name || '').toLowerCase().includes(q);
        const cityMatch = (item.city || '').toLowerCase().includes(q);
        const stateMatch = (item.state || '').toLowerCase().includes(q);
        const typeMatch = (item.type || item.sub_type_label || '').toLowerCase().includes(q);
        const vibeMatch = (item.vibe || item.room_info || '').toLowerCase().includes(q);
        return nameMatch || cityMatch || stateMatch || typeMatch || vibeMatch;
    }

    // Main Filtering Function
    function applyFiltering() {
        const isCitySpecific = activeFilters.city !== 'all';
        const cityName = activeFilters.city;

        // 1. Filter Places with alias resilience
        let filteredPlaces = dataset.filter(place => {
            if (activeFilters.zone !== 'all' && place.zone !== activeFilters.zone) return false;
            if (!stateMatchesFilter(place.state, activeFilters.state)) return false;
            if (isCitySpecific) {
                const cLower = cityName.toLowerCase();
                const pCity = place.city.toLowerCase();
                const matchCity = pCity === cLower || pCity.includes(cLower) || cLower.includes(pCity) ||
                    (cLower === 'alleppey' && pCity === 'alappuzha') || (cLower === 'alappuzha' && pCity === 'alleppey') ||
                    (cLower === 'bengaluru' && pCity === 'bangalore') || (cLower === 'bangalore' && pCity === 'bengaluru') ||
                    (cLower === 'mysuru' && pCity === 'mysore') || (cLower === 'mysore' && pCity === 'mysuru') ||
                    (cLower === 'panaji' && pCity === 'goa') || (cLower === 'goa' && pCity === 'panaji') ||
                    (cLower === 'new delhi' && pCity === 'delhi') || (cLower === 'delhi' && pCity.includes('delhi')) ||
                    (cLower === 'kochi' && pCity === 'cochin') || (cLower === 'cochin' && pCity === 'kochi') ||
                    (cLower === 'varanasi' && (pCity === 'banaras' || pCity === 'kashi')) ||
                    (cLower === 'mumbai' && pCity === 'bombay') ||
                    (cLower === 'kolkata' && pCity === 'calcutta') ||
                    (cLower === 'chennai' && pCity === 'madras');
                if (!matchCity) return false;
            }
            if (activeFilters.category !== 'all' && place.category !== activeFilters.category) return false;
            if (!matchesBudgetFilter(place.fee_raw || 0)) return false;
            return matchesQuery(place);
        });

        // 2. Fetch Party & Stays via city-experiences-data.js
        let rawParty = [];
        let rawStays = [];

        if (typeof generateExperiencesForCity === 'function') {
            if (isCitySpecific) {
                const exp = generateExperiencesForCity(cityName);
                rawParty = exp.party || [];
                rawStays = exp.accommodations || [];
            } else {
                if (typeof CITY_EXPERIENCES !== 'undefined') {
                    Object.keys(CITY_EXPERIENCES).forEach(c => {
                        rawParty.push(...(CITY_EXPERIENCES[c].party || []));
                        rawStays.push(...(CITY_EXPERIENCES[c].accommodations || []));
                    });
                }
            }
        }

        // Filter Party spots
        let filteredParty = rawParty.filter(pt => {
            if (activeFilters.zone !== 'all' && !stateMatchesZone(pt.state, activeFilters.zone)) return false;
            if (!stateMatchesFilter(pt.state, activeFilters.state)) return false;
            if (!matchesBudgetFilter(pt.cost_raw || 0)) return false;
            return matchesQuery(pt);
        });

        // Filter Stays
        let filteredStays = rawStays.filter(st => {
            if (activeFilters.zone !== 'all' && !stateMatchesZone(st.state, activeFilters.zone)) return false;
            if (!stateMatchesFilter(st.state, activeFilters.state)) return false;
            if (!matchesBudgetFilter(st.price_raw || 0)) return false;
            if (activeFilters.staySubType !== 'all' && st.sub_type !== activeFilters.staySubType) return false;
            return matchesQuery(st);
        });

        visibleCount = BATCH_SIZE;
        renderUnifiedView(filteredPlaces, filteredParty, filteredStays);
    }

    // Render HTML card for Sightseeing Place
    function createPlaceCardHTML(place) {
        return `
            <div class="destination-card" data-exp-type="place" data-id="${place.id}">
                <div class="card-img-wrapper">
                    <img src="${place.image}" alt="${place.name}" loading="lazy">
                    <span class="card-badge badge-sightseeing"><i class="fa-solid fa-landmark"></i> ${place.type}</span>
                </div>
                <div class="card-body">
                    <div class="card-meta-row">
                        <span class="rating-badge"><i class="fa-solid fa-star"></i> ${place.rating}</span>
                        <span class="fee-badge" style="background: rgba(16, 185, 129, 0.15); color: #10b981; font-weight: 700; border: 1px solid rgba(16, 185, 129, 0.3); border-radius: 6px; padding: 0.2rem 0.5rem; font-size: 0.78rem;">
                            <i class="fa-solid fa-ticket"></i> ${place.fee}
                        </span>
                    </div>
                    <h3>${place.name}</h3>
                    <p><i class="fa-solid fa-location-dot" style="color: var(--primary-color);"></i> ${place.city}, ${place.state}</p>
                    <div class="card-specs">
                        <span><i class="fa-regular fa-clock"></i> ${place.time}</span>
                        <span><i class="fa-solid fa-sun"></i> ${place.best_time}</span>
                        <span><i class="fa-solid fa-calendar-check"></i> ${place.weekly_off}</span>
                    </div>
                    <button class="card-btn-view" data-action="view-place" data-id="${place.id}">
                        <span>View Details & Timings</span>
                        <i class="fa-solid fa-arrow-right"></i>
                    </button>
                </div>
            </div>
        `;
    }

    // Render HTML card for Party / Nightlife Spot
    function createPartyCardHTML(pt) {
        return `
            <div class="destination-card" data-exp-type="party" data-id="${pt.id}">
                <div class="card-img-wrapper">
                    <img src="${pt.image}" alt="${pt.name}" loading="lazy">
                    <span class="card-badge badge-party"><i class="fa-solid fa-martini-glass-citrus"></i> ${pt.type}</span>
                </div>
                <div class="card-body">
                    <div class="card-meta-row">
                        <span class="rating-badge" style="background: rgba(168, 85, 247, 0.15); color: #a855f7;"><i class="fa-solid fa-star"></i> ${pt.rating}</span>
                        <span class="fee-badge" style="background: rgba(236, 72, 153, 0.15); color: #ec4899; font-weight: 700; border: 1px solid rgba(236, 72, 153, 0.3); border-radius: 6px; padding: 0.2rem 0.5rem; font-size: 0.78rem;">
                            <i class="fa-solid fa-champagne-glasses"></i> ${pt.cost}
                        </span>
                    </div>
                    <h3>${pt.name}</h3>
                    <p><i class="fa-solid fa-map-pin" style="color: #ec4899;"></i> ${pt.location}</p>
                    <p style="font-size: 0.8rem; color: var(--text-muted); line-height: 1.4; margin: 0.4rem 0;">
                        <i class="fa-solid fa-music" style="color: #a855f7;"></i> ${pt.vibe}
                    </p>
                    <div class="card-specs">
                        <span><i class="fa-regular fa-clock"></i> ${pt.timing}</span>
                        <span><i class="fa-solid fa-users"></i> ${pt.stags_allowed}</span>
                    </div>
                    <button class="card-btn-view" data-action="view-party" data-id="${pt.id}" style="background: linear-gradient(135deg, #a855f7, #ec4899); color: #fff;">
                        <span>View Vibe & Entry Info</span>
                        <i class="fa-solid fa-arrow-right"></i>
                    </button>
                </div>
            </div>
        `;
    }

    // Render HTML card for Accommodation / Stay
    function createStayCardHTML(st) {
        const amenityTagsHTML = (st.amenities || []).slice(0, 3)
            .map(a => `<span class="amenity-tag">${a}</span>`).join('');

        return `
            <div class="destination-card" data-exp-type="stay" data-id="${st.id}">
                <div class="card-img-wrapper">
                    <img src="${st.image}" alt="${st.name}" loading="lazy">
                    <span class="card-badge badge-stay">${st.sub_type_label}</span>
                </div>
                <div class="card-body">
                    <div class="card-meta-row">
                        <span class="rating-badge" style="background: rgba(2, 132, 199, 0.15); color: #0284c7;"><i class="fa-solid fa-star"></i> ${st.rating}</span>
                        <span class="fee-badge" style="background: rgba(14, 165, 233, 0.15); color: #0284c7; font-weight: 800; border: 1px solid rgba(14, 165, 233, 0.3); border-radius: 6px; padding: 0.2rem 0.5rem; font-size: 0.82rem;">
                            <i class="fa-solid fa-tag"></i> ${st.price}
                        </span>
                    </div>
                    <h3>${st.name}</h3>
                    <p><i class="fa-solid fa-location-dot" style="color: #0284c7;"></i> ${st.location}</p>
                    <p style="font-size: 0.8rem; font-weight: 600; color: var(--text-main); margin: 0.3rem 0;">
                        <i class="fa-solid fa-bed" style="color: #0284c7;"></i> ${st.room_info}
                    </p>
                    <div class="card-amenities-tags">
                        ${amenityTagsHTML}
                    </div>
                    <button class="card-btn-view" data-action="view-stay" data-id="${st.id}" style="background: linear-gradient(135deg, #0284c7, #0d9488); color: #fff;">
                        <span>View Stay & Amenities</span>
                        <i class="fa-solid fa-arrow-right"></i>
                    </button>
                </div>
            </div>
        `;
    }

    // Render Unified Grid / Multi-Section View
    function renderUnifiedView(places, party, stays) {
        if (!grid) return;
        grid.innerHTML = '';

        const isCitySpecific = activeFilters.city !== 'all';
        const cityName = activeFilters.city;
        const totalItemsCount = places.length + party.length + stays.length;

        // Handle completely empty results
        if (totalItemsCount === 0) {
            grid.innerHTML = `
                <div style="grid-column: 1 / -1; text-align: center; padding: 4rem 1.5rem; background: var(--bg-card); border-radius: 16px; border: 1px dashed var(--border-color);">
                    <i class="fa-solid fa-filter-circle-xmark" style="font-size: 3rem; color: var(--text-muted); margin-bottom: 1rem;"></i>
                    <h3 style="color: var(--secondary-color); margin-bottom: 0.5rem;">No places, party spots, or stays found within this budget</h3>
                    <p style="color: var(--text-muted); margin-bottom: 1.5rem;">Try sliding the budget limit higher, resetting your filters, or picking another city.</p>
                    <button id="empty-reset-btn" class="btn btn-primary"><i class="fa-solid fa-rotate-left"></i> Reset All Filters</button>
                </div>
            `;
            const emptyReset = document.getElementById('empty-reset-btn');
            if (emptyReset) emptyReset.addEventListener('click', resetAllFilters);
            if (resultsCount) resultsCount.innerHTML = `<i class="fa-solid fa-compass"></i> Showing 0 results within budget.`;
            if (loadMoreBtn) loadMoreBtn.style.display = 'none';
            return;
        }

        // SCENARIO 1: Specific City Selected & "All Highlights" Tab Active
        // Renders distinct sections: 1. Places to Visit -> 2. Party & Nightlife -> 3. Accommodations & Stays
        if (isCitySpecific && activeFilters.experience === 'all') {
            let htmlBuffer = '';

            // Section 1: Places to Visit
            if (places.length > 0) {
                htmlBuffer += `
                    <div class="multi-section-header">
                        <h3 class="multi-section-title"><i class="fa-solid fa-landmark" style="color: var(--primary-color);"></i> 1. Top Places to Visit in ${cityName}</h3>
                        <span class="multi-section-count">${places.length} Attractions</span>
                    </div>
                `;
                htmlBuffer += places.map(p => createPlaceCardHTML(p)).join('');
            }

            // Section 2: Party & Nightlife
            if (party.length > 0) {
                htmlBuffer += `
                    <div class="multi-section-header">
                        <h3 class="multi-section-title"><i class="fa-solid fa-martini-glass-citrus" style="color: #ec4899;"></i> 2. Party & Nightlife in ${cityName}</h3>
                        <span class="multi-section-count" style="background: rgba(236, 72, 153, 0.15); color: #ec4899;">${party.length} Clubs & Pubs</span>
                    </div>
                `;
                htmlBuffer += party.map(pt => createPartyCardHTML(pt)).join('');
            }

            // Section 3: Accommodations & Stays
            if (stays.length > 0) {
                htmlBuffer += `
                    <div class="multi-section-header">
                        <h3 class="multi-section-title"><i class="fa-solid fa-bed" style="color: #0284c7;"></i> 3. Accommodations & Stays in ${cityName}</h3>
                        <span class="multi-section-count" style="background: rgba(2, 132, 199, 0.15); color: #0284c7;">${stays.length} Stays & Villas</span>
                    </div>
                `;
                htmlBuffer += stays.map(st => createStayCardHTML(st)).join('');
            }

            grid.innerHTML = htmlBuffer;
            if (resultsCount) {
                const budgetText = activeFilters.maxBudget === Infinity ? 'Any Budget' : `Max ₹${Number(activeFilters.maxBudget).toLocaleString('en-IN')}`;
                resultsCount.innerHTML = `<i class="fa-solid fa-compass"></i> Showing <strong>${totalItemsCount}</strong> total spots in <strong>${cityName}</strong> (${places.length} Places • ${party.length} Party • ${stays.length} Stays) • Budget: <strong>${budgetText}</strong>`;
            }
            if (loadMoreBtn) loadMoreBtn.style.display = 'none';
            return;
        }

        // SCENARIO 2: Dedicated Experience Tab is selected
        let cardsToRender = [];
        if (activeFilters.experience === 'sightseeing') {
            cardsToRender = places.map(p => createPlaceCardHTML(p));
        } else if (activeFilters.experience === 'party') {
            cardsToRender = party.map(pt => createPartyCardHTML(pt));
        } else if (activeFilters.experience === 'stays') {
            cardsToRender = stays.map(st => createStayCardHTML(st));
        } else {
            // All cities feed
            cardsToRender = [
                ...places.slice(0, 12).map(p => createPlaceCardHTML(p)),
                ...party.slice(0, 4).map(pt => createPartyCardHTML(pt)),
                ...stays.slice(0, 6).map(st => createStayCardHTML(st))
            ];
        }

        const toDisplay = cardsToRender.slice(0, visibleCount);
        grid.innerHTML = toDisplay.join('');

        if (resultsCount) {
            const budgetText = activeFilters.maxBudget === Infinity ? 'All Budgets' : `Max ₹${Number(activeFilters.maxBudget).toLocaleString('en-IN')}`;
            resultsCount.innerHTML = `<i class="fa-solid fa-compass"></i> Showing <strong>${toDisplay.length}</strong> of <strong>${cardsToRender.length}</strong> items • Budget: <strong>${budgetText}</strong>`;
        }

        if (loadMoreBtn) {
            loadMoreBtn.style.display = (visibleCount >= cardsToRender.length) ? 'none' : 'inline-flex';
        }
    }

    // Reset All Filters
    function resetAllFilters() {
        activeFilters = {
            zone: 'all',
            state: 'all',
            city: 'all',
            experience: 'all',
            category: 'all',
            staySubType: 'all',
            maxBudget: Infinity,
            query: ''
        };

        if (zoneFilter) zoneFilter.value = 'all';
        if (citySelect) citySelect.value = 'all';
        if (searchInput) searchInput.value = '';
        if (budgetSlider) budgetSlider.value = 25000;
        if (budgetValDisplay) budgetValDisplay.textContent = 'All Budgets (No Limit)';
        document.getElementById('explore-search-suggestions')?.classList.add('hidden');

        expTabBtns.forEach(b => b.classList.toggle('active', b.getAttribute('data-exp') === 'all'));
        sightseeingPills.forEach(b => b.classList.toggle('active', b.getAttribute('data-filter') === 'all'));
        stayPills.forEach(b => b.classList.toggle('active', b.getAttribute('data-stay') === 'all'));
        budgetPills.forEach(b => b.classList.toggle('active', b.getAttribute('data-budget') === 'all'));

        updateSubfilterVisibility();
        applyFiltering();
    }

    // Smart Search Engine for Relatable Cities & States (36 States/UTs, 349 Cities)
    function findRelatableLocations(rawQuery) {
        const q = (rawQuery || '').trim().toLowerCase();
        if (!q || !locationsData) return { states: [], cities: [], relatable: [] };

        const allStates = Object.keys(locationsData).sort();
        const matchingStates = allStates
            .filter(st => st.toLowerCase().includes(q))
            .slice(0, 5)
            .map(st => ({ state: st, cities: (locationsData[st] || []).map(c => c.name) }));

        const matchingCities = [];
        allStates.forEach(st => {
            (locationsData[st] || []).forEach(c => {
                const cname = c.name;
                const lower = cname.toLowerCase();
                if (lower.includes(q) || st.toLowerCase().includes(q)) {
                    matchingCities.push({ city: cname, state: st, startsWith: lower.startsWith(q) });
                }
            });
        });
        matchingCities.sort((a, b) => Number(b.startsWith) - Number(a.startsWith) || a.city.localeCompare(b.city));

        const primaryState = matchingStates[0]?.state || matchingCities[0]?.state || '';
        const matchedCitySet = new Set(matchingCities.slice(0, 8).map(x => `${x.city}|${x.state}`));
        const relatable = [];
        if (primaryState && locationsData[primaryState]) {
            locationsData[primaryState].forEach(c => {
                if (!matchedCitySet.has(`${c.name}|${primaryState}`) || matchingStates.length > 0) {
                    relatable.push({ city: c.name, state: primaryState });
                }
            });
        }
        return {
            states: matchingStates,
            cities: matchingCities.slice(0, 8),
            relatable: relatable.slice(0, 10),
            primaryState
        };
    }

    // Event Listeners for Filters
    if (zoneFilter) zoneFilter.addEventListener('change', (e) => { activeFilters.zone = e.target.value; applyFiltering(); });
    if (citySelect) citySelect.addEventListener('change', (e) => {
        activeFilters.city = e.target.value;
        if (e.target.value !== 'all') activeFilters.state = 'all';
        applyFiltering();
    });

    // Explore Live Search + Relatable Cities & States Suggestions
    const exploreSuggestions = document.getElementById('explore-search-suggestions');
    function renderExploreSuggestions(query) {
        if (!exploreSuggestions) return;
        const q = (query || '').trim();
        if (!q) {
            exploreSuggestions.classList.add('hidden');
            exploreSuggestions.innerHTML = '';
            return;
        }
        const { states, cities, relatable, primaryState } = findRelatableLocations(q);
        if (!states.length && !cities.length) {
            exploreSuggestions.classList.add('hidden');
            exploreSuggestions.innerHTML = '';
            return;
        }

        let html = '';
        if (states.length) {
            html += `<div class="search-sugg-group">Matching States &amp; UTs</div>`;
            html += states.map(s => `
                <button type="button" class="search-sugg-item" data-pick-state="${s.state.replace(/"/g, '&quot;')}">
                    <span><i class="fa-solid fa-map" style="color:var(--primary-color);margin-right:0.4rem;"></i><strong>${s.state}</strong></span>
                    <span class="search-sugg-sub">${s.cities.length} cities</span>
                </button>
            `).join('');
        }
        if (cities.length) {
            html += `<div class="search-sugg-group">Matching Cities</div>`;
            html += cities.map(c => `
                <button type="button" class="search-sugg-item" data-pick-city="${c.city.replace(/"/g, '&quot;')}" data-pick-state-for-city="${c.state.replace(/"/g, '&quot;')}">
                    <span><i class="fa-solid fa-location-dot" style="color:var(--primary-color);margin-right:0.4rem;"></i><strong>${c.city}</strong></span>
                    <span class="search-sugg-sub">${c.state}</span>
                </button>
            `).join('');
        }
        if (relatable.length && primaryState) {
            html += `<div class="search-sugg-group">Relatable Cities in ${primaryState}</div>`;
            html += `<div class="search-sugg-chips">` + relatable.map(r => `
                <button type="button" class="search-sugg-chip" data-pick-city="${r.city.replace(/"/g, '&quot;')}">${r.city}</button>
            `).join('') + `</div>`;
        }
        exploreSuggestions.innerHTML = html;
        exploreSuggestions.classList.remove('hidden');
    }

    if (searchInput) {
        let debounceTimer;
        searchInput.addEventListener('input', (e) => {
            const val = e.target.value;
            renderExploreSuggestions(val);
            clearTimeout(debounceTimer);
            debounceTimer = setTimeout(() => {
                activeFilters.state = 'all';
                activeFilters.query = val.trim();
                applyFiltering();
            }, 200);
        });
        searchInput.addEventListener('focus', () => {
            if (searchInput.value.trim()) renderExploreSuggestions(searchInput.value);
        });
    }

    if (exploreSuggestions) {
        exploreSuggestions.addEventListener('click', (e) => {
            const stateBtn = e.target.closest('[data-pick-state]');
            const cityBtn = e.target.closest('[data-pick-city]');
            if (stateBtn) {
                const st = stateBtn.getAttribute('data-pick-state');
                activeFilters.state = st;
                activeFilters.city = 'all';
                activeFilters.query = '';
                if (citySelect) citySelect.value = 'all';
                if (searchInput) searchInput.value = st;
                exploreSuggestions.classList.add('hidden');
                applyFiltering();
            } else if (cityBtn) {
                const ct = cityBtn.getAttribute('data-pick-city');
                activeFilters.state = 'all';
                activeFilters.city = ct;
                activeFilters.query = '';
                if (citySelect) {
                    const hasOpt = Array.from(citySelect.options).some(o => o.value.toLowerCase() === ct.toLowerCase());
                    if (hasOpt) citySelect.value = Array.from(citySelect.options).find(o => o.value.toLowerCase() === ct.toLowerCase()).value;
                }
                if (searchInput) searchInput.value = ct;
                exploreSuggestions.classList.add('hidden');
                applyFiltering();
            }
        });
    }

    // Planner Quick City/State Search Bar
    const plannerSearchInput = document.getElementById('planner-location-search');
    const plannerSuggestions = document.getElementById('planner-search-suggestions');

    function applyLocationToPlanner(targetType, stateName, cityName) {
        const stateEl = targetType === 'origin' ? startStateSelect : destStateSelect;
        const cityEl = targetType === 'origin' ? startCitySelect : destCitySelect;
        if (!stateEl || !cityEl || !stateName) return;
        stateEl.value = stateName;
        stateEl.dispatchEvent(new Event('change'));
        if (cityName) {
            const matchOpt = Array.from(cityEl.options).find(o => o.value.toLowerCase() === cityName.toLowerCase());
            if (matchOpt) {
                cityEl.value = matchOpt.value;
                cityEl.dispatchEvent(new Event('change'));
            }
        }
    }

    function renderPlannerSuggestions(query) {
        if (!plannerSuggestions) return;
        const q = (query || '').trim();
        if (!q) {
            plannerSuggestions.classList.add('hidden');
            plannerSuggestions.innerHTML = '';
            return;
        }
        const { states, cities, relatable, primaryState } = findRelatableLocations(q);
        if (!states.length && !cities.length) {
            plannerSuggestions.classList.add('hidden');
            plannerSuggestions.innerHTML = '';
            return;
        }

        let html = '';
        if (states.length) {
            html += `<div class="search-sugg-group">Matching States &amp; UTs</div>`;
            html += states.map(s => `
                <div class="search-sugg-item">
                    <span><i class="fa-solid fa-map" style="color:var(--primary-color);margin-right:0.4rem;"></i><strong>${s.state}</strong> <span class="search-sugg-sub">(${s.cities.length} cities)</span></span>
                    <div class="search-sugg-actions">
                        <button type="button" class="search-sugg-btn" data-planner-target="origin" data-planner-state="${s.state.replace(/"/g, '&quot;')}" data-planner-city="${(s.cities[0] || '').replace(/"/g, '&quot;')}">Set Origin</button>
                        <button type="button" class="search-sugg-btn" data-planner-target="dest" data-planner-state="${s.state.replace(/"/g, '&quot;')}" data-planner-city="${(s.cities[0] || '').replace(/"/g, '&quot;')}">Set Destination</button>
                    </div>
                </div>
            `).join('');
        }
        if (cities.length) {
            html += `<div class="search-sugg-group">Matching Cities</div>`;
            html += cities.map(c => `
                <div class="search-sugg-item">
                    <span><i class="fa-solid fa-location-dot" style="color:var(--primary-color);margin-right:0.4rem;"></i><strong>${c.city}</strong> <span class="search-sugg-sub">· ${c.state}</span></span>
                    <div class="search-sugg-actions">
                        <button type="button" class="search-sugg-btn" data-planner-target="origin" data-planner-state="${c.state.replace(/"/g, '&quot;')}" data-planner-city="${c.city.replace(/"/g, '&quot;')}">Origin</button>
                        <button type="button" class="search-sugg-btn" data-planner-target="dest" data-planner-state="${c.state.replace(/"/g, '&quot;')}" data-planner-city="${c.city.replace(/"/g, '&quot;')}">Destination</button>
                    </div>
                </div>
            `).join('');
        }
        if (relatable.length && primaryState) {
            html += `<div class="search-sugg-group">Relatable Cities in ${primaryState} (click to set Destination)</div>`;
            html += `<div class="search-sugg-chips">` + relatable.map(r => `
                <button type="button" class="search-sugg-chip" data-planner-target="dest" data-planner-state="${r.state.replace(/"/g, '&quot;')}" data-planner-city="${r.city.replace(/"/g, '&quot;')}">${r.city}</button>
            `).join('') + `</div>`;
        }
        plannerSuggestions.innerHTML = html;
        plannerSuggestions.classList.remove('hidden');
    }

    if (plannerSearchInput) {
        plannerSearchInput.addEventListener('input', (e) => renderPlannerSuggestions(e.target.value));
        plannerSearchInput.addEventListener('focus', () => {
            if (plannerSearchInput.value.trim()) renderPlannerSuggestions(plannerSearchInput.value);
        });
    }

    if (plannerSuggestions) {
        plannerSuggestions.addEventListener('click', (e) => {
            const btn = e.target.closest('[data-planner-target]');
            if (!btn) return;
            const target = btn.getAttribute('data-planner-target');
            const st = btn.getAttribute('data-planner-state');
            const ct = btn.getAttribute('data-planner-city');
            applyLocationToPlanner(target, st, ct);
            if (plannerSearchInput) plannerSearchInput.value = ct ? `${ct}, ${st}` : st;
            plannerSuggestions.classList.add('hidden');
        });
    }

    document.addEventListener('click', (e) => {
        if (!e.target.closest('.search-autocomplete-wrap')) {
            exploreSuggestions?.classList.add('hidden');
            plannerSuggestions?.classList.add('hidden');
        }
    });

    // Experience Tabs Click
    expTabBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            expTabBtns.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            activeFilters.experience = btn.getAttribute('data-exp');
            updateSubfilterVisibility();
            applyFiltering();
        });
    });

    // Sightseeing Category Pills Click
    sightseeingPills.forEach(pill => {
        pill.addEventListener('click', () => {
            sightseeingPills.forEach(b => b.classList.remove('active'));
            pill.classList.add('active');
            activeFilters.category = pill.getAttribute('data-filter');
            applyFiltering();
        });
    });

    // Stay Sub-type Pills Click
    stayPills.forEach(pill => {
        pill.addEventListener('click', () => {
            stayPills.forEach(b => b.classList.remove('active'));
            pill.classList.add('active');
            activeFilters.staySubType = pill.getAttribute('data-stay');
            applyFiltering();
        });
    });

    // Dynamic Budget Slider Input
    if (budgetSlider) {
        budgetSlider.addEventListener('input', (e) => {
            const val = parseInt(e.target.value, 10);
            budgetPills.forEach(b => b.classList.remove('active'));
            if (val >= 25000) {
                activeFilters.maxBudget = Infinity;
                if (budgetValDisplay) budgetValDisplay.textContent = 'All Budgets (No Limit)';
                const allPill = document.querySelector('.budget-pill[data-budget="all"]');
                if (allPill) allPill.classList.add('active');
            } else {
                activeFilters.maxBudget = val;
                if (budgetValDisplay) budgetValDisplay.textContent = `Max: ₹${val.toLocaleString('en-IN')}`;
            }
            applyFiltering();
        });
    }

    // Quick Budget Preset Pills
    budgetPills.forEach(pill => {
        pill.addEventListener('click', () => {
            budgetPills.forEach(b => b.classList.remove('active'));
            pill.classList.add('active');
            const bVal = pill.getAttribute('data-budget');
            if (bVal === 'all') {
                activeFilters.maxBudget = Infinity;
                if (budgetSlider) budgetSlider.value = 25000;
                if (budgetValDisplay) budgetValDisplay.textContent = 'All Budgets (No Limit)';
            } else if (bVal === 'luxury') {
                activeFilters.maxBudget = 'luxury';
                if (budgetSlider) budgetSlider.value = 25000;
                if (budgetValDisplay) budgetValDisplay.textContent = 'Luxury Tiers (₹15,000+)';
            } else {
                const numeric = parseInt(bVal, 10);
                activeFilters.maxBudget = numeric;
                if (budgetSlider) budgetSlider.value = numeric;
                if (budgetValDisplay) budgetValDisplay.textContent = `Max: ₹${numeric.toLocaleString('en-IN')}`;
            }
            applyFiltering();
        });
    });

    // Clear Budget Filter Button
    if (resetBudgetBtn) {
        resetBudgetBtn.addEventListener('click', () => {
            activeFilters.maxBudget = Infinity;
            if (budgetSlider) budgetSlider.value = 25000;
            if (budgetValDisplay) budgetValDisplay.textContent = 'All Budgets (No Limit)';
            budgetPills.forEach(b => b.classList.toggle('active', b.getAttribute('data-budget') === 'all'));
            applyFiltering();
        });
    }

    if (resetBtn) resetBtn.addEventListener('click', resetAllFilters);
    if (loadMoreBtn) loadMoreBtn.addEventListener('click', () => { visibleCount += BATCH_SIZE; applyFiltering(); });

    // --------------------------------------------------------------------------
    // 3. UNIVERSAL DETAIL MODAL (Places, Party Spots & Stays)
    // --------------------------------------------------------------------------
    const modal = document.getElementById('place-modal');
    const closeModalBtn = document.getElementById('close-modal-btn');
    const modalPlanTripBtn = document.getElementById('modal-plan-trip-btn');
    let currentSelectedItem = null;

    function openItemModal(item, expType) {
        if (!modal || !item) return;
        currentSelectedItem = item;

        const imgEl = document.getElementById('modal-img');
        const badgeEl = document.getElementById('modal-badge');
        const zoneEl = document.getElementById('modal-zone');
        const titleEl = document.getElementById('modal-title');
        const locEl = document.getElementById('modal-location');
        const ratingEl = document.getElementById('modal-rating');
        const reviewsEl = document.getElementById('modal-reviews');
        const feeEl = document.getElementById('modal-fee');
        const timeEl = document.getElementById('modal-time');
        const bestTimeEl = document.getElementById('modal-best-time');
        const typeSigEl = document.getElementById('modal-type-sig');
        const weeklyOffEl = document.getElementById('modal-weekly-off');
        const airportEl = document.getElementById('modal-airport');
        const dslrEl = document.getElementById('modal-dslr');

        imgEl.src = item.image;
        imgEl.alt = item.name;
        titleEl.textContent = item.name;
        ratingEl.textContent = `${item.rating} / 5.0`;
        reviewsEl.textContent = `${item.reviews || '4.5+'} verified reviews`;

        if (expType === 'party') {
            badgeEl.className = 'card-badge badge-party';
            badgeEl.innerHTML = `<i class="fa-solid fa-martini-glass-citrus"></i> ${item.type}`;
            zoneEl.textContent = `Party & Nightlife • ${item.city}`;
            locEl.innerHTML = `<i class="fa-solid fa-location-dot" style="color: #ec4899;"></i> ${item.location || item.city + ', ' + item.state}`;
            
            feeEl.textContent = item.cost;
            timeEl.textContent = item.timing || '8 PM – 3 AM';
            bestTimeEl.textContent = item.music || 'EDM & Commercial';

            typeSigEl.textContent = item.vibe || 'Party Vibe';
            weeklyOffEl.textContent = item.stags_allowed || 'Allowed';
            airportEl.textContent = 'Yes (Party City Hub)';
            dslrEl.textContent = 'Smartphones Allowed';

            if (modalPlanTripBtn) {
                modalPlanTripBtn.innerHTML = `<i class="fa-solid fa-champagne-glasses"></i> Add to Party Itinerary`;
                modalPlanTripBtn.style.background = 'linear-gradient(135deg, #a855f7, #ec4899)';
            }
        } else if (expType === 'stay') {
            badgeEl.className = 'card-badge badge-stay';
            badgeEl.innerHTML = item.sub_type_label;
            zoneEl.textContent = `Accommodation & Stay • ${item.city}`;
            locEl.innerHTML = `<i class="fa-solid fa-location-dot" style="color: #0284c7;"></i> ${item.location || item.city + ', ' + item.state}`;

            feeEl.textContent = item.price;
            timeEl.textContent = item.room_info || '1-2 Guests';
            bestTimeEl.textContent = '2:00 PM Check-In';

            typeSigEl.textContent = (item.amenities || []).join(' • ');
            weeklyOffEl.textContent = 'Open 365 Days';
            airportEl.textContent = 'Airport Pickup Available';
            dslrEl.textContent = 'Allowed';

            if (modalPlanTripBtn) {
                modalPlanTripBtn.innerHTML = `<i class="fa-solid fa-bed"></i> Book / Reserve This Stay`;
                modalPlanTripBtn.style.background = 'linear-gradient(135deg, #0284c7, #0d9488)';
            }
        } else {
            // Standard Sightseeing Place
            badgeEl.className = 'card-badge badge-sightseeing';
            badgeEl.textContent = item.type;
            zoneEl.textContent = `${item.zone || 'Verified'} Zone • Built ${item.year || 'Historic'}`;
            locEl.innerHTML = `<i class="fa-solid fa-location-dot" style="color: var(--primary-color);"></i> ${item.city}, ${item.state}, India`;

            feeEl.textContent = item.fee;
            timeEl.textContent = item.time;
            bestTimeEl.textContent = item.best_time;

            typeSigEl.textContent = `${item.type} (${item.significance || 'Cultural'})`;
            weeklyOffEl.textContent = item.weekly_off || 'Open All Days';
            airportEl.textContent = item.airport === 'Yes' ? 'Yes (Within 50km)' : 'No (Requires transit)';
            dslrEl.textContent = item.dslr === 'Yes' ? 'Allowed' : 'Not Allowed / Restricted';

            if (modalPlanTripBtn) {
                modalPlanTripBtn.innerHTML = `<i class="fa-solid fa-paper-plane"></i> Plan Trip To This City`;
                modalPlanTripBtn.style.background = 'var(--primary-color)';
            }
        }

        modal.classList.remove('hidden');
        document.body.style.overflow = 'hidden';
    }

    function closePlaceModal() {
        if (!modal) return;
        modal.classList.add('hidden');
        document.body.style.overflow = '';
    }

    if (closeModalBtn) closeModalBtn.addEventListener('click', closePlaceModal);
    if (modal) modal.addEventListener('click', (e) => { if (e.target === modal) closePlaceModal(); });
    window.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && modal && !modal.classList.contains('hidden')) closePlaceModal();
    });

    // Card Click Delegator
    if (grid) {
        grid.addEventListener('click', (e) => {
            const btn = e.target.closest('[data-action]');
            const card = e.target.closest('.destination-card');
            if (btn || card) {
                const targetCard = card || btn.closest('.destination-card');
                const id = targetCard.getAttribute('data-id');
                const expType = targetCard.getAttribute('data-exp-type');

                if (expType === 'place') {
                    const place = dataset.find(p => String(p.id) === String(id));
                    if (place) openItemModal(place, 'place');
                } else if (expType === 'party') {
                    let partyItem = null;
                    if (typeof CITY_EXPERIENCES !== 'undefined') {
                        Object.values(CITY_EXPERIENCES).forEach(c => {
                            const found = (c.party || []).find(pt => pt.id === id);
                            if (found) partyItem = found;
                        });
                    }
                    if (!partyItem && typeof generateExperiencesForCity === 'function') {
                        const cityName = targetCard.querySelector('p')?.textContent || '';
                        const exp = generateExperiencesForCity(cityName);
                        partyItem = (exp.party || []).find(pt => pt.id === id);
                    }
                    if (partyItem) openItemModal(partyItem, 'party');
                } else if (expType === 'stay') {
                    let stayItem = null;
                    if (typeof CITY_EXPERIENCES !== 'undefined') {
                        Object.values(CITY_EXPERIENCES).forEach(c => {
                            const found = (c.accommodations || []).find(st => st.id === id);
                            if (found) stayItem = found;
                        });
                    }
                    if (!stayItem && typeof generateExperiencesForCity === 'function') {
                        const cityName = targetCard.querySelector('p')?.textContent || '';
                        const exp = generateExperiencesForCity(cityName);
                        stayItem = (exp.accommodations || []).find(st => st.id === id);
                    }
                    if (stayItem) openItemModal(stayItem, 'stay');
                }
            }
        });
    }

    // Modal action button click handler
    if (modalPlanTripBtn) {
        modalPlanTripBtn.addEventListener('click', () => {
            if (!currentSelectedItem) return;
            closePlaceModal();

            if (currentSelectedItem.category === 'party') {
                if (typeof showToast === 'function') {
                    showToast(`🍸 Added ${currentSelectedItem.name} to your Nightlife Plan!`, 'success');
                }
            } else if (currentSelectedItem.category === 'accommodation') {
                if (typeof showToast === 'function') {
                    showToast(`🏨 Reserved ${currentSelectedItem.name} (${currentSelectedItem.price})! Added to budget.`, 'success');
                }
                const budgetInput = document.getElementById('trip-budget');
                if (budgetInput && currentSelectedItem.price_raw) {
                    const currentVal = parseInt(budgetInput.value || '0', 10);
                    budgetInput.value = currentVal + currentSelectedItem.price_raw;
                }
            } else {
                // Sightseeing place
                const plannerSection = document.getElementById('planner');
                if (plannerSection) plannerSection.scrollIntoView({ behavior: 'smooth' });
                if (destStateSelect) {
                    destStateSelect.value = currentSelectedItem.state;
                    destStateSelect.dispatchEvent(new Event('change'));
                    setTimeout(() => {
                        if (destCitySelect) {
                            destCitySelect.value = currentSelectedItem.city;
                            destCitySelect.dispatchEvent(new Event('change'));
                        }
                    }, 100);
                }
            }
        });
    }

    // --------------------------------------------------------------------------
    // 4. Hierarchical Location Selectors & Live Transit Engine
    // --------------------------------------------------------------------------
    const startStateSelect = document.getElementById('start-state');
    const startCitySelect = document.getElementById('start-city');
    const destStateSelect = document.getElementById('dest-state');
    const destCitySelect = document.getElementById('dest-city');
    const exploreLiveStateSelect = document.getElementById('explore-live-state');
    const exploreLiveCitySelect = document.getElementById('explore-live-city');
    const transportBtns = document.querySelectorAll('.transport-btn');
    const hiddenTransport = document.getElementById('selected-transport');
    const applyBudgetBtn = document.getElementById('apply-budget-btn');

    // Live Route Display Elements
    const routeFrom = document.getElementById('route-from');
    const routeTo = document.getElementById('route-to');
    const routeModeBadge = document.getElementById('route-mode-badge');
    const liveDistance = document.getElementById('live-distance');
    const liveDuration = document.getElementById('live-duration');
    const liveTransportCost = document.getElementById('live-transport-cost');
    const durationDetail = document.getElementById('duration-detail');
    const costDetail = document.getElementById('cost-detail');

    let currentCalculatedCost = 0;

    function getTripDurationDays() {
        const dep = document.getElementById('departure')?.value || '';
        const ret = document.getElementById('return')?.value || '';
        if (!dep || !ret) return 1;
        const start = new Date(`${dep}T00:00:00`);
        const end = new Date(`${ret}T00:00:00`);
        const nights = Math.max(0, Math.round((end - start) / 86400000));
        return Math.max(1, nights + 1);
    }

    function getTransportUnitCount(travellerCount, mode = hiddenTransport?.value || 'car') {
        if (mode === 'bus' || mode === 'train' || mode === 'flight') return travellerCount;
        const capacity = mode === 'bike' ? 2 : mode === 'cab' ? 4 : 5;
        return Math.max(1, Math.ceil(travellerCount / capacity));
    }

    function getLocalCabBudget(travellerCount, tripDays = getTripDurationDays()) {
        const cabs = getTransportUnitCount(travellerCount, 'cab');
        const perDayRate = tripDays > 1 ? 1200 : 600;
        return Math.round(tripDays * perDayRate * cabs);
    }

    function getRoundTripTransportCost(travellerCount, tripDays = getTripDurationDays()) {
        const mode = hiddenTransport ? hiddenTransport.value : 'car';
        const intercity = Math.round(currentCalculatedCost * getTransportUnitCount(travellerCount, mode) * 2);
        return mode === 'cab' ? intercity + getLocalCabBudget(travellerCount, tripDays) : intercity;
    }

    // Populate State Dropdowns
    function populateStateDropdowns() {
        const states = Object.keys(locationsData).sort();
        
        if (startStateSelect) {
            startStateSelect.innerHTML = '<option value="">Select Origin State / UT</option>';
            states.forEach(state => {
                const opt = document.createElement('option');
                opt.value = state;
                opt.textContent = state;
                startStateSelect.appendChild(opt);
            });
        }

        if (destStateSelect) {
            destStateSelect.innerHTML = '<option value="">Select Destination State / UT</option>';
            states.forEach(state => {
                const opt = document.createElement('option');
                opt.value = state;
                opt.textContent = state;
                destStateSelect.appendChild(opt);
            });
        }

        if (exploreLiveStateSelect) {
            exploreLiveStateSelect.innerHTML = '<option value="">Choose a state or UT</option>';
            states.forEach(state => {
                const opt = document.createElement('option');
                opt.value = state;
                opt.textContent = state;
                exploreLiveStateSelect.appendChild(opt);
            });
        }
    }

    // Populate City Dropdown for a given State
    function populateCitySelect(stateSelect, citySelectElement, promptText) {
        const selectedState = stateSelect.value;
        citySelectElement.innerHTML = `<option value="">${promptText}</option>`;

        if (!selectedState || !locationsData[selectedState]) {
            citySelectElement.disabled = true;
            return;
        }

        citySelectElement.disabled = false;
        const cities = locationsData[selectedState];
        cities.forEach(c => {
            const opt = document.createElement('option');
            opt.value = c.name;
            opt.textContent = c.name;
            opt.dataset.lat = c.lat;
            opt.dataset.lon = c.lon;
            citySelectElement.appendChild(opt);
        });
    }

    // State change event listeners
    if (startStateSelect && startCitySelect) {
        startStateSelect.addEventListener('change', () => {
            populateCitySelect(startStateSelect, startCitySelect, 'Choose Starting City / District');
            calculateLiveTransit();
        });
        startCitySelect.addEventListener('change', calculateLiveTransit);
    }

    if (destStateSelect && destCitySelect) {
        destStateSelect.addEventListener('change', () => {
            populateCitySelect(destStateSelect, destCitySelect, 'Choose Destination City / District');
            calculateLiveTransit();
        });
        destCitySelect.addEventListener('change', calculateLiveTransit);
    }

    if (exploreLiveStateSelect && exploreLiveCitySelect) {
        exploreLiveStateSelect.addEventListener('change', () => {
            populateCitySelect(exploreLiveStateSelect, exploreLiveCitySelect, 'Choose a city or destination');
        });
    }

    // Vehicle Ownership Toggle & Mode of Transport Buttons
    const ownershipBtns = document.querySelectorAll('.ownership-btn');
    const ownVehiclePills = document.getElementById('own-vehicle-pills');
    const rentedTransitPills = document.getElementById('rented-transit-pills');

    function activateTransportMode(mode) {
        transportBtns.forEach(b => b.classList.toggle('active', b.getAttribute('data-mode') === mode));
        if (hiddenTransport) hiddenTransport.value = mode;

        const modeIcons = {
            car: '🚗 Car (Own Vehicle)',
            bike: '🏍️ Bike (Own Vehicle)',
            cab: '🚕 Rented Cab',
            bus: '🚌 Intercity Bus',
            train: '🚆 Express Train',
            flight: '✈️ Air Flight'
        };
        if (routeModeBadge) routeModeBadge.textContent = modeIcons[mode] || mode;
        calculateLiveTransit();
    }

    if (ownershipBtns.length > 0) {
        ownershipBtns.forEach(btn => {
            btn.addEventListener('click', () => {
                const ownership = btn.getAttribute('data-ownership');
                ownershipBtns.forEach(b => b.classList.toggle('active', b === btn));
                const currentMode = hiddenTransport?.value || 'car';

                if (ownership === 'own') {
                    ownVehiclePills?.classList.remove('hidden');
                    rentedTransitPills?.classList.add('hidden');
                    if (currentMode !== 'car' && currentMode !== 'bike') {
                        activateTransportMode('car');
                    }
                } else {
                    ownVehiclePills?.classList.add('hidden');
                    rentedTransitPills?.classList.remove('hidden');
                    if (currentMode === 'car' || currentMode === 'bike') {
                        activateTransportMode('cab');
                    }
                }
            });
        });
    }

    if (transportBtns.length > 0) {
        transportBtns.forEach(btn => {
            btn.addEventListener('click', () => {
                const mode = btn.getAttribute('data-mode');
                activateTransportMode(mode);
            });
        });
    }

    // Haversine formula for exact distance between coordinates
    function getCrowDistanceKm(lat1, lon1, lat2, lon2) {
        const R = 6371; // Earth's radius in km
        const dLat = (lat2 - lat1) * Math.PI / 180;
        const dLon = (lon2 - lon1) * Math.PI / 180;
        const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
                  Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
                  Math.sin(dLon / 2) * Math.sin(dLon / 2);
        const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
        return R * c;
    }

    // Find city coordinates in INDIAN_LOCATIONS
    function findCityCoords(stateName, cityName) {
        if (!stateName || !cityName || !locationsData[stateName]) return null;
        const match = locationsData[stateName].find(c => c.name.toLowerCase() === cityName.toLowerCase());
        return match ? { lat: match.lat, lon: match.lon } : null;
    }

    // Format hours & mins
    function formatHoursMins(totalHours) {
        const hrs = Math.floor(totalHours);
        const mins = Math.round((totalHours - hrs) * 60);
        if (hrs === 0) return `${mins} mins`;
        if (mins === 0) return `${hrs} hrs`;
        return `${hrs} hrs ${mins} mins`;
    }

    // Live Transit Calculator
    function calculateLiveTransit() {
        const startState = startStateSelect ? startStateSelect.value : '';
        const startCity = startCitySelect ? startCitySelect.value : '';
        const destState = destStateSelect ? destStateSelect.value : '';
        const destCity = destCitySelect ? destCitySelect.value : '';
        const mode = hiddenTransport ? hiddenTransport.value : 'car';

        // Update header route indicators
        if (routeFrom) {
            routeFrom.innerHTML = startCity ? 
                `<i class="fa-solid fa-circle-dot" style="color: #10b981;"></i> ${startCity} (${startState})` : 
                `<i class="fa-solid fa-circle-dot" style="color: #10b981;"></i> Select Starting Point`;
        }

        if (routeTo) {
            routeTo.innerHTML = destCity ? 
                `<i class="fa-solid fa-location-dot" style="color: #ef4444;"></i> ${destCity} (${destState})` : 
                `<i class="fa-solid fa-location-dot" style="color: #ef4444;"></i> Select Destination`;
        }

        if (!startState || !startCity || !destState || !destCity) {
            if (liveDistance) liveDistance.textContent = '-- km';
            if (liveDuration) liveDuration.textContent = '-- hrs -- mins';
            if (liveTransportCost) liveTransportCost.textContent = '₹0';
            if (durationDetail) durationDetail.textContent = 'Select start and destination';
            currentCalculatedCost = 0;
            return;
        }

        // If same city
        if (startCity.toLowerCase() === destCity.toLowerCase()) {
            const localEstimate = mode === 'cab' ? 400 : 150;
            const liveTravellers = Math.max(1, parseInt(document.getElementById('travellers')?.value || '1', 10) || 1);
            const liveUnits = getTransportUnitCount(liveTravellers, mode);
            currentCalculatedCost = localEstimate;
            const plannedReturnTotal = getRoundTripTransportCost(liveTravellers);
            if (liveDistance) liveDistance.textContent = '0 km';
            if (liveDuration) liveDuration.textContent = 'Local Trip (< 30 mins)';
            if (liveTransportCost) liveTransportCost.textContent = `₹${(localEstimate * liveUnits).toLocaleString('en-IN')}`;
            if (durationDetail) durationDetail.textContent = 'Within same city / district';
            if (costDetail) {
                costDetail.textContent = mode === 'cab'
                    ? `Local cab estimate (${liveUnits} cab${liveUnits === 1 ? '' : 's'}); full-day cab plan: ₹${plannedReturnTotal.toLocaleString('en-IN')}`
                    : `Estimated one-way local travel; round trip planned: ₹${plannedReturnTotal.toLocaleString('en-IN')}`;
            }
            return;
        }

        const startCoords = findCityCoords(startState, startCity);
        const destCoords = findCityCoords(destState, destCity);

        if (!startCoords || !destCoords) {
            if (liveDistance) liveDistance.textContent = 'Coords N/A';
            if (liveDuration) liveDuration.textContent = 'Unavailable';
            if (liveTransportCost) liveTransportCost.textContent = '₹0';
            if (durationDetail) durationDetail.textContent = 'Route coordinates are unavailable';
            currentCalculatedCost = 0;
            return;
        }

        // Great circle distance & realistic Indian road factor (x1.25)
        const crowKm = getCrowDistanceKm(startCoords.lat, startCoords.lon, destCoords.lat, destCoords.lon);
        const roadKm = Math.round(crowKm * 1.25);

        let durationHours = 0;
        let estimatedCost = 0;
        let detailText = '';

        if (mode === 'car') {
            // Avg speed 65 km/h + 30 min break every 250 km
            const breaks = Math.floor(roadKm / 250) * 0.5;
            durationHours = (roadKm / 65) + breaks;
            // Fuel estimate: ~14 km/L, petrol ₹100/L (~₹7.2/km) + ₹350 toll per 300km
            const fuel = roadKm * 7.2;
            const toll = Math.floor(roadKm / 300) * 350;
            estimatedCost = Math.round(fuel + toll);
            detailText = `Avg ~65 km/h highway speed incl. fuel/tolls`;
            if (costDetail) costDetail.textContent = 'One-way fuel and toll estimate';
            if (liveDistance) liveDistance.textContent = `${roadKm} km (Road)`;
        } else if (mode === 'bike') {
            // Avg speed 50 km/h + rest break every 150 km
            const breaks = Math.floor(roadKm / 150) * 0.5;
            durationHours = (roadKm / 50) + breaks;
            // Fuel estimate: ~38 km/L (~₹2.8/km)
            estimatedCost = Math.round(roadKm * 2.8);
            detailText = `Scenic motorcycle ride, ~50 km/h avg pace`;
            if (costDetail) costDetail.textContent = 'One-way fuel estimate';
            if (liveDistance) liveDistance.textContent = `${roadKm} km (Road)`;
        } else if (mode === 'cab') {
            durationHours = (roadKm / 45) + 0.5;
            estimatedCost = Math.round(Math.max(350, roadKm * 19));
            detailText = 'Estimated rented cab route time';
            if (costDetail) costDetail.textContent = 'One-way cab fare estimate; group size may need more than one cab';
            if (liveDistance) liveDistance.textContent = `${roadKm} km (Road)`;
        } else if (mode === 'bus') {
            // Intercity bus ~48 km/h + 1 hr bus station/boarding buffer
            durationHours = (roadKm / 48) + 1.0;
            // Bus ticket ~₹1.7 per km (AC Sleeper / Semi-sleeper)
            estimatedCost = Math.round(Math.max(250, roadKm * 1.75));
            detailText = `Intercity AC bus fare & depot transit`;
            if (costDetail) costDetail.textContent = 'One-way fare per traveller';
            if (liveDistance) liveDistance.textContent = `${roadKm} km (Highway)`;
        } else if (mode === 'train') {
            // Express / Vande Bharat ~75 km/h + 45 min station buffer
            durationHours = (roadKm / 75) + 0.75;
            // Train fare ~₹1.35 per km (3AC / Chair Car avg)
            estimatedCost = Math.round(Math.max(180, roadKm * 1.35));
            detailText = `Indian Railways Express/Superfast route`;
            if (costDetail) costDetail.textContent = 'One-way fare per traveller';
            if (liveDistance) liveDistance.textContent = `${roadKm} km (Rail track)`;
        } else if (mode === 'flight') {
            if (crowKm < 140) {
                // Short distance
                durationHours = (roadKm / 65) + 0.5;
                estimatedCost = Math.round(roadKm * 7);
                detailText = `Flight not practical (<150km); Road is faster`;
                if (costDetail) costDetail.textContent = 'One-way road estimate per traveller';
                if (liveDistance) liveDistance.textContent = `${roadKm} km (Road)`;
            } else {
                // 700 km/h flight speed + 2.25 hrs (airport security, check-in, boarding)
                const airHours = (crowKm / 700);
                durationHours = airHours + 2.25;
                estimatedCost = Math.round(Math.max(2800, crowKm * 4.8));
                detailText = `Air travel (~${formatHoursMins(airHours)} in air + airport transit)`;
                if (costDetail) costDetail.textContent = 'One-way airfare estimate per traveller';
                if (liveDistance) liveDistance.textContent = `${Math.round(crowKm)} km (Air direct)`;
            }
        }

        currentCalculatedCost = estimatedCost;

        const liveTravellers = Math.max(1, parseInt(document.getElementById('travellers')?.value || '1', 10) || 1);
        const liveUnits = getTransportUnitCount(liveTravellers, mode);
        const liveGroupOneWay = estimatedCost * liveUnits;
        const plannedReturnTotal = getRoundTripTransportCost(liveTravellers);

        if (liveDuration) liveDuration.textContent = formatHoursMins(durationHours);
        if (liveTransportCost) liveTransportCost.textContent = `₹${liveGroupOneWay.toLocaleString('en-IN')}`;
        if (durationDetail) durationDetail.textContent = detailText;
        if (costDetail && estimatedCost > 0) {
            const unitLabel = mode === 'car' ? (liveUnits === 1 ? 'car' : 'cars')
                : mode === 'bike' ? (liveUnits === 1 ? 'bike' : 'bikes')
                : mode === 'cab' ? (liveUnits === 1 ? 'cab' : 'cabs')
                : `${liveTravellers} traveller${liveTravellers === 1 ? '' : 's'}`;
            costDetail.textContent = mode === 'cab'
                ? `One-way (${unitLabel}); round trip + local cab planned: ₹${plannedReturnTotal.toLocaleString('en-IN')}`
                : `One-way (${unitLabel}); round trip planned: ₹${plannedReturnTotal.toLocaleString('en-IN')}`;
        }
    }

    document.getElementById('travellers')?.addEventListener('input', calculateLiveTransit);
    document.getElementById('travellers')?.addEventListener('change', calculateLiveTransit);
    document.getElementById('departure')?.addEventListener('change', calculateLiveTransit);
    document.getElementById('return')?.addEventListener('change', calculateLiveTransit);

    // Auto-apply transit cost into Total Budget
    if (applyBudgetBtn) {
        applyBudgetBtn.addEventListener('click', () => {
            const budgetInput = document.getElementById('trip-budget');
            const travellersInput = document.getElementById('travellers');
            const numTravellers = travellersInput ? (parseInt(travellersInput.value) || 1) : 1;
            const tripDays = getTripDurationDays();

            if (budgetInput && currentCalculatedCost > 0) {
                const returnTransit = getRoundTripTransportCost(numTravellers, tripDays);
                const recommendedTotal = returnTransit + (numTravellers * 3500 * Math.max(1, tripDays - 0.5));
                budgetInput.value = Math.round(recommendedTotal);
                const msg = `✨ Suggested total budget: ₹${Math.round(recommendedTotal).toLocaleString('en-IN')} (includes ₹${returnTransit.toLocaleString('en-IN')} estimated travel for ${numTravellers} traveller(s)).`;
                if (typeof showToast === 'function') showToast(msg, 'info');
                else alert(msg);
            } else {
                const msg = 'Please select both a Starting Point and Destination first to calculate transit costs.';
                if (typeof showToast === 'function') showToast(msg, 'info');
                else alert(msg);
            }
        });
    }

    // Modal "Plan Trip To This City" Action — Auto-selects Destination
    if (modalPlanTripBtn) {
        modalPlanTripBtn.addEventListener('click', () => {
            if (!currentSelectedPlace) return;
            const targetCity = currentSelectedPlace.city;
            const targetState = currentSelectedPlace.state;
            closePlaceModal();

            // Set destination state
            if (destStateSelect) {
                for (let i = 0; i < destStateSelect.options.length; i++) {
                    if (destStateSelect.options[i].value.toLowerCase() === targetState.toLowerCase()) {
                        destStateSelect.selectedIndex = i;
                        populateCitySelect(destStateSelect, destCitySelect, 'Choose Destination City');
                        break;
                    }
                }
            }

            // Set destination city
            if (destCitySelect) {
                setTimeout(() => {
                    for (let j = 0; j < destCitySelect.options.length; j++) {
                        if (destCitySelect.options[j].value.toLowerCase().includes(targetCity.toLowerCase())) {
                            destCitySelect.selectedIndex = j;
                            destCitySelect.dispatchEvent(new Event('change', { bubbles: true }));
                            break;
                        }
                    }
                }, 50);
            }

            window.location.hash = '#planner';
        });
    }

    // Initialize Dropdowns
    populateStateDropdowns();
    initializeExploreCityDropdown();
    applyFiltering();

    // --------------------------------------------------------------------------
    // 5. Dynamic Spotlight Section
    // --------------------------------------------------------------------------
    const spotlightContainer = document.getElementById('destination-spotlight-container');
    if (spotlightContainer && dataset.length > 0) {
        const spotlightPlaces = dataset.filter(p => ["Taj Mahal", "Pangong Lake", "India Gate"].includes(p.name));
        const spotsToRender = spotlightPlaces.length === 3 ? spotlightPlaces : dataset.slice(0, 3);

        spotlightContainer.innerHTML = spotsToRender.map(place => `
            <article class="detail-card">
                <div class="detail-img">
                    <img src="${place.image}" alt="${place.name}">
                </div>
                <div class="detail-content">
                    <span class="card-badge" style="position: static; width: fit-content; margin-bottom: 0.75rem; background: var(--primary-color);">${place.type} • ${place.zone} Zone</span>
                    <h3>${place.name} (${place.city}, ${place.state})</h3>
                    <p>Celebrated ${place.significance.toLowerCase()} landmark established around ${place.year}. Rated ${place.rating} ⭐ based on ${place.reviews} reviews.</p>
                    <h4><i class="fa-solid fa-circle-info"></i> Visitor Essentials</h4>
                    <ul class="attractions-list">
                        <li><i class="fa-solid fa-clock"></i> Visit Time: ${place.time}</li>
                        <li><i class="fa-solid fa-ticket"></i> Entry Fee: ${place.fee}</li>
                        <li><i class="fa-solid fa-sun"></i> Best Hour: ${place.best_time}</li>
                        <li><i class="fa-solid fa-calendar-xmark"></i> Weekly Off: ${place.weekly_off}</li>
                    </ul>
                </div>
            </article>
        `).join('');
    }

    // --------------------------------------------------------------------------
    // 6. Minimum Date Validation
    // --------------------------------------------------------------------------
    const departureInput = document.getElementById('departure');
    const returnInput = document.getElementById('return');
    const today = new Date().toISOString().split('T')[0];

    if (departureInput) departureInput.min = today;
    if (returnInput) returnInput.min = today;

    if (departureInput && returnInput) {
        departureInput.addEventListener('change', () => {
            returnInput.min = departureInput.value;
            if (returnInput.value && returnInput.value < departureInput.value) {
                returnInput.value = departureInput.value;
            }
        });
    }

    // --------------------------------------------------------------------------
    // 7. Active Nav Link on Scroll
    // --------------------------------------------------------------------------
    const sections = document.querySelectorAll('section[id]');
    const navLinks = document.querySelectorAll('.navbar a');

    window.addEventListener('scroll', () => {
        let currentSection = '';
        sections.forEach(section => {
            const sectionTop = section.offsetTop - 120;
            const sectionHeight = section.offsetHeight;
            if (window.scrollY >= sectionTop && window.scrollY < sectionTop + sectionHeight) {
                currentSection = section.getAttribute('id');
            }
        });

        navLinks.forEach(link => {
            link.classList.remove('active');
            if (link.getAttribute('href') === `#${currentSection}`) {
                link.classList.add('active');
            }
        });
    });

    // --------------------------------------------------------------------------
    // 8. Handle Trip Planner Form Submission
    // --------------------------------------------------------------------------
    const tripForm = document.getElementById('trip-form');
    const upcomingTripsList = document.getElementById('upcoming-trips-list');
    const summaryTotal = document.getElementById('summary-total');
    const summaryExpenses = document.getElementById('summary-expenses');
    const summaryBalance = document.getElementById('summary-balance');
    const budgetCatTransport = document.getElementById('budget-cat-transport');
    const budgetCatStay = document.getElementById('budget-cat-stay');
    const budgetCatFood = document.getElementById('budget-cat-food');
    const budgetCatActivities = document.getElementById('budget-cat-activities');
    const budgetCatShopping = document.getElementById('budget-cat-shopping');
    const tripPlanSummary = document.getElementById('trip-plan-summary');
    const tripItineraryGrid = document.getElementById('trip-itinerary-grid');
    const tripPlanEmpty = document.getElementById('trip-plan-empty');
    const tripFormFeedback = document.getElementById('trip-form-feedback');
    const tripAllocationPreview = document.getElementById('trip-allocation-preview');
    const planEverything = document.getElementById('plan-everything');
    const planCategories = {
        sightseeing: document.getElementById('plan-sightseeing'),
        accommodation: document.getElementById('plan-accommodation'),
        nightlife: document.getElementById('plan-nightlife')
    };
    const CATEGORY_WEIGHTS = { accommodation: 0.45, sightseeing: 0.4, nightlife: 0.15 };
    const CATEGORY_LABELS = { accommodation: 'Accommodation', sightseeing: 'Sightseeing', nightlife: 'Nightlife' };

    function updateAllocationPreview() {
        if (!tripAllocationPreview) return;
        const selectedKeys = Object.entries(planCategories)
            .filter(([, input]) => Boolean(input?.checked))
            .map(([key]) => key);

        if (selectedKeys.length === 0) {
            tripAllocationPreview.innerHTML = '<i class="fa-solid fa-circle-info"></i> Select at least one option above (Sightseeing, Accommodation, Nightlife, or Everything).';
            return;
        }
        if (selectedKeys.length === 1) {
            const label = CATEGORY_LABELS[selectedKeys[0]];
            tripAllocationPreview.innerHTML = `<i class="fa-solid fa-chart-pie"></i> <strong>100%</strong> of your post-travel budget will go toward selecting top-rated <strong>${label}</strong> within your budget.`;
            return;
        }
        const totalWeight = selectedKeys.reduce((sum, key) => sum + CATEGORY_WEIGHTS[key], 0);
        const splitText = selectedKeys
            .map(key => `${Math.round((CATEGORY_WEIGHTS[key] / totalWeight) * 100)}% ${CATEGORY_LABELS[key]}`)
            .join(' · ');
        tripAllocationPreview.innerHTML = `<i class="fa-solid fa-chart-pie"></i> Budget division after travel: <strong>${splitText}</strong> (unused budget automatically boosts remaining picks).`;
    }

    function syncEverythingCheckbox() {
        if (!planEverything) return;
        planEverything.checked = Object.values(planCategories).every(input => input?.checked);
    }

    planEverything?.addEventListener('change', () => {
        Object.values(planCategories).forEach(input => {
            if (input) input.checked = planEverything.checked;
        });
        setPlannerFeedback('');
        updateAllocationPreview();
    });
    Object.values(planCategories).forEach(input => input?.addEventListener('change', () => {
        syncEverythingCheckbox();
        setPlannerFeedback('');
        updateAllocationPreview();
    }));
    updateAllocationPreview();

    function setPlannerFeedback(message, isError = false) {
        if (!tripFormFeedback) return;
        tripFormFeedback.textContent = message;
        tripFormFeedback.classList.toggle('is-error', isError);
    }

    function formatTripCurrency(amount) {
        return `₹${Math.max(0, Math.round(amount)).toLocaleString('en-IN')}`;
    }

    function escapeTripHTML(value) {
        return String(value ?? '').replace(/[&<>"']/g, char => ({
            '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
        })[char]);
    }

    function getTripNights(departureDate, returnDate) {
        const start = new Date(`${departureDate}T00:00:00`);
        const end = new Date(`${returnDate}T00:00:00`);
        return Math.max(0, Math.round((end - start) / 86400000));
    }

    const CITY_NAME_ALIASES = {
        'new delhi': ['delhi'],
        'delhi': ['new delhi'],
        'bengaluru': ['bangalore'],
        'bangalore': ['bengaluru'],
        'mysuru': ['mysore'],
        'mysore': ['mysuru'],
        'alappuzha': ['alleppey'],
        'alleppey': ['alappuzha'],
        'kochi': ['cochin'],
        'cochin': ['kochi'],
        'varanasi': ['banaras', 'kashi'],
        'mumbai': ['bombay'],
        'kolkata': ['calcutta'],
        'chennai': ['madras'],
        'panaji': ['goa'],
        'puducherry (pondicherry)': ['pondicherry', 'puducherry'],
        'aurangabad (chhatrapati sambhaji nagar)': ['aurangabad']
    };

    function matchesDestinationPlace(place, destCity, destState) {
        const pCity = (place.city || '').toLowerCase();
        const cLower = (destCity || '').toLowerCase();
        const aliases = CITY_NAME_ALIASES[cLower] || [];
        const cityMatch = pCity === cLower
            || aliases.includes(pCity)
            || pCity.includes(cLower)
            || (cLower.includes(pCity) && pCity.length >= 4);
        if (!cityMatch) return false;

        if (!place.state || !destState) return true;
        const pState = place.state.toLowerCase();
        const sLower = destState.toLowerCase();
        return pState === sLower || pState.includes(sLower) || sLower.includes(pState);
    }

    const livePlacePanels = [...document.querySelectorAll('[data-live-place-discovery]')];

    function setLivePlaceStatus(panel, message, isError = false) {
        const status = panel.querySelector('[data-live-place-status]');
        if (!status) return;
        status.textContent = message;
        status.classList.toggle('is-error', isError);
    }

    function safeLivePlaceUrl(value) {
        if (typeof value !== 'string') return '';
        try {
            const url = new URL(value);
            return url.protocol === 'https:' ? url.toString() : '';
        } catch {
            return '';
        }
    }

    function detailsMarkup(place) {
        const details = place.details;
        if (!details) return '';
        const lines = [];
        if (details.description) lines.push(`<p>${escapeTripHTML(details.description)}</p>`);
        if (details.openingHours) lines.push(`<p><i class="fa-regular fa-clock"></i> ${escapeTripHTML(details.openingHours)}</p>`);
        if (details.phone) {
            const tel = String(details.phone).replace(/[^+\d]/g, '');
            if (tel) lines.push(`<p><i class="fa-solid fa-phone"></i> <a href="tel:${encodeURIComponent(tel)}">${escapeTripHTML(details.phone)}</a></p>`);
        }
        if (details.email) lines.push(`<p><i class="fa-regular fa-envelope"></i> <a href="mailto:${escapeTripHTML(details.email)}">${escapeTripHTML(details.email)}</a></p>`);
        const website = safeLivePlaceUrl(details.website);
        if (website) lines.push(`<p><i class="fa-solid fa-arrow-up-right-from-square"></i> <a href="${escapeTripHTML(website)}" target="_blank" rel="noopener noreferrer">Official website</a></p>`);
        if (details.accommodationStars) {
            lines.push(`<p><i class="fa-solid fa-hotel"></i> ${escapeTripHTML(details.accommodationStars)}-star accommodation classification <span class="live-place-detail-note">(not a guest review rating)</span></p>`);
        }
        if (details.rooms) lines.push(`<p><i class="fa-solid fa-door-open"></i> ${escapeTripHTML(details.rooms)} rooms</p>`);
        if (details.beds) lines.push(`<p><i class="fa-solid fa-bed"></i> ${escapeTripHTML(details.beds)} beds</p>`);
        return lines.length ? lines.join('') : '<p>There are no extra contact or opening-hour details listed for this place.</p>';
    }

    function renderLivePlacePanel(panel, state) {
        const resultsEl = panel.querySelector('[data-live-place-results]');
        const moreButton = panel.querySelector('[data-live-place-more]');
        if (!resultsEl) return;

        resultsEl.innerHTML = state.items.map(place => {
            const name = escapeTripHTML(place.name || 'Place');
            const address = escapeTripHTML(place.address || 'Address not listed');
            const type = escapeTripHTML(place.category || 'Place');
            const distance = Number.isFinite(Number(place.distanceKm))
                ? `<span class="live-place-distance"><i class="fa-solid fa-location-arrow"></i> ${Number(place.distanceKm).toFixed(1)} km away</span>`
                : '';
            const mapsUrl = safeLivePlaceUrl(place.mapsUrl);
            const mapsLink = mapsUrl
                ? `<a href="${escapeTripHTML(mapsUrl)}" target="_blank" rel="noopener noreferrer"><i class="fa-solid fa-map-location-dot"></i> Map</a>`
                : '';
            const hasPlaceId = typeof place.placeId === 'string' && place.placeId.length > 0;
            const detailButton = hasPlaceId
                ? `<button type="button" class="live-place-detail-toggle" data-place-details="${escapeTripHTML(place.placeId)}" aria-expanded="${place.detailsOpen ? 'true' : 'false'}">${place.detailsLoading ? '<i class="fa-solid fa-spinner fa-spin"></i> Loading details' : place.detailsOpen ? 'Hide details' : 'View place details'}</button>`
                : '';
            const detailsPanel = hasPlaceId
                ? `<div class="live-place-details ${place.detailsOpen ? '' : 'hidden'}" data-place-details-for="${escapeTripHTML(place.placeId)}">${place.detailsLoading ? '<p>Loading details…</p>' : detailsMarkup(place)}</div>`
                : '';

            return `
                <article class="live-place-card">
                    <div class="live-place-card-topline"><span class="live-place-category-label">${type}</span>${distance}</div>
                    <h4>${name}</h4>
                    <p><i class="fa-solid fa-location-dot"></i> ${address}</p>
                    ${detailsPanel}
                    <div class="live-place-actions">${detailButton}${mapsLink}</div>
                </article>`;
        }).join('');

        if (moreButton) {
            moreButton.classList.toggle('hidden', !state.hasMore);
            moreButton.disabled = state.loading;
        }
        if (state.items.length) {
            const city = state.city || 'this city';
            setLivePlaceStatus(panel, `Showing ${state.items.length} live suggestions near ${city}. Open a listing for any available hours and contact details.`);
        } else if (state.searchComplete) {
            setLivePlaceStatus(panel, 'No places were found in this area for this category. Try another category or city.');
        }
    }

    function livePlaceControls(panel) {
        if (panel.dataset.livePlaceScope === 'planner') {
            return { stateSelect: destStateSelect, citySelect: destCitySelect };
        }
        return {
            stateSelect: panel.querySelector('[data-live-place-state]'),
            citySelect: panel.querySelector('[data-live-place-city]')
        };
    }

    async function fetchLivePlaceDetails(panel, state, place) {
        if (!place || place.detailsLoading) return;
        place.detailsOpen = !place.detailsOpen;
        if (place.details) {
            renderLivePlacePanel(panel, state);
            return;
        }
        place.detailsLoading = true;
        renderLivePlacePanel(panel, state);
        try {
            const response = await fetch('/api/places/search', {
                method: 'POST',
                credentials: 'same-origin',
                cache: 'no-store',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ action: 'details', placeId: place.placeId })
            });
            const data = await response.json().catch(() => ({}));
            if (!response.ok) throw new Error(data.message || 'Place details are temporarily unavailable.');
            place.details = data.details || {};
        } catch (error) {
            place.detailsError = error.message || 'Place details are temporarily unavailable.';
        } finally {
            place.detailsLoading = false;
            renderLivePlacePanel(panel, state);
            if (place.detailsError) setLivePlaceStatus(panel, place.detailsError, true);
        }
    }

    async function searchLivePlacePanel(panel, state, { append = false } = {}) {
        const { stateSelect, citySelect } = livePlaceControls(panel);
        const city = citySelect?.value || '';
        const region = stateSelect?.value || '';
        const searchButton = panel.querySelector('[data-live-place-search]');
        if (!city || !region) {
            setLivePlaceStatus(panel, 'Choose a state and city to see live local suggestions.');
            return;
        }
        const coords = findCityCoords(region, city);
        if (!coords || !Number.isFinite(Number(coords.lat)) || !Number.isFinite(Number(coords.lon))) {
            setLivePlaceStatus(panel, 'Map coordinates are not available for this city yet.', true);
            return;
        }

        if (!append) {
            state.items = [];
            state.offset = 0;
            state.hasMore = false;
            state.city = city;
            state.state = region;
            state.searchComplete = false;
            panel.querySelector('[data-live-place-results]')?.replaceChildren();
        }
        const requestVersion = ++state.requestVersion;
        state.loading = true;
        if (searchButton) searchButton.disabled = true;
        setLivePlaceStatus(panel, `${append ? 'Loading more' : 'Finding'} ${state.category} around ${city}…`);
        renderLivePlacePanel(panel, state);

        try {
            const response = await fetch('/api/places/search', {
                method: 'POST',
                credentials: 'same-origin',
                cache: 'no-store',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    city,
                    state: region,
                    category: state.category,
                    lat: coords.lat,
                    lon: coords.lon,
                    offset: append ? state.offset : 0
                })
            });
            const data = await response.json().catch(() => ({}));
            if (requestVersion !== state.requestVersion) return;
            if (!response.ok) {
                setLivePlaceStatus(panel, data.message || 'Live suggestions are temporarily unavailable. Please try again.', true);
                return;
            }
            const incoming = Array.isArray(data.places) ? data.places : [];
            if (append) {
                const seen = new Set(state.items.map(place => place.placeId));
                state.items.push(...incoming.filter(place => !seen.has(place.placeId)));
            } else {
                state.items = incoming;
            }
            state.offset = Number.isInteger(data.nextOffset) ? data.nextOffset : state.items.length;
            state.hasMore = data.hasMore === true;
            state.searchComplete = true;
            renderLivePlacePanel(panel, state);
        } catch {
            if (requestVersion === state.requestVersion) {
                setLivePlaceStatus(panel, 'Could not reach the live place service. Check your connection and try again.', true);
            }
        } finally {
            if (requestVersion === state.requestVersion) {
                state.loading = false;
                if (searchButton) searchButton.disabled = false;
                renderLivePlacePanel(panel, state);
            }
        }
    }

    livePlacePanels.forEach(panel => {
        const controls = livePlaceControls(panel);
        const searchButton = panel.querySelector('[data-live-place-search]');
        const cityLabel = panel.querySelector('[data-live-place-city-label]');
        const status = panel.querySelector('[data-live-place-status]');
        const state = {
            category: 'sightseeing',
            items: [],
            offset: 0,
            hasMore: false,
            loading: false,
            searchComplete: false,
            requestVersion: 0,
            city: '',
            state: ''
        };
        if (status) status.dataset.searchComplete = 'false';
        if (searchButton) searchButton.disabled = true;

        controls.stateSelect?.addEventListener('change', () => {
            state.requestVersion += 1;
            state.loading = false;
            state.items = [];
            state.offset = 0;
            state.hasMore = false;
            state.searchComplete = false;
            state.city = '';
            state.state = '';
            if (cityLabel) cityLabel.textContent = 'your chosen city';
            panel.querySelector('[data-live-place-results]')?.replaceChildren();
            panel.querySelector('[data-live-place-more]')?.classList.add('hidden');
            if (searchButton) searchButton.disabled = true;
            setLivePlaceStatus(panel, 'Choose a city to see live local suggestions.');
        });

        controls.citySelect?.addEventListener('change', () => {
            const city = controls.citySelect.value || '';
            if (cityLabel) cityLabel.textContent = city || 'your chosen city';
            if (searchButton) searchButton.disabled = !city || !controls.stateSelect?.value;
            if (city && controls.stateSelect?.value) searchLivePlacePanel(panel, state);
            else {
                state.requestVersion += 1;
                state.loading = false;
                state.items = [];
                state.offset = 0;
                state.hasMore = false;
                state.searchComplete = false;
                state.city = '';
                state.state = '';
                panel.querySelector('[data-live-place-results]')?.replaceChildren();
                panel.querySelector('[data-live-place-more]')?.classList.add('hidden');
                setLivePlaceStatus(panel, 'Choose a city to see live local suggestions.');
            }
        });

        panel.querySelectorAll('[data-live-place-category]').forEach(button => {
            button.addEventListener('click', () => {
                state.category = button.dataset.livePlaceCategory || 'sightseeing';
                panel.querySelectorAll('[data-live-place-category]').forEach(tab => {
                    const active = tab === button;
                    tab.classList.toggle('active', active);
                    tab.setAttribute('aria-pressed', active ? 'true' : 'false');
                });
                if (controls.citySelect?.value && controls.stateSelect?.value) searchLivePlacePanel(panel, state);
            });
        });

        searchButton?.addEventListener('click', () => searchLivePlacePanel(panel, state));
        panel.querySelector('[data-live-place-more]')?.addEventListener('click', () => searchLivePlacePanel(panel, state, { append: true }));
        panel.querySelector('[data-live-place-results]')?.addEventListener('click', event => {
            const button = event.target.closest('[data-place-details]');
            if (!button) return;
            const place = state.items.find(item => item.placeId === button.dataset.placeDetails);
            if (place) fetchLivePlaceDetails(panel, state, place);
        });
    });

    if (tripForm) {
        tripForm.addEventListener('submit', (e) => {
            e.preventDefault();
            calculateLiveTransit();

            const startCity = startCitySelect?.value || '';
            const startState = startStateSelect?.value || '';
            const destCity = destCitySelect?.value || '';
            const destState = destStateSelect?.value || '';
            const departureDate = document.getElementById('departure').value;
            const returnDate = document.getElementById('return').value;
            const travellers = Math.max(1, parseInt(document.getElementById('travellers').value, 10) || 1);
            const budget = Number(document.getElementById('trip-budget').value);
            const mode = hiddenTransport?.value || 'car';
            const selected = Object.fromEntries(Object.entries(planCategories).map(([key, input]) => [key, Boolean(input?.checked)]));
            const selectedNames = Object.entries(selected).filter(([, isSelected]) => isSelected).map(([key]) => key);

            setPlannerFeedback('');
            if (selectedNames.length === 0) {
                setPlannerFeedback('Choose at least one: sightseeing, accommodation, or nightlife.', true);
                return;
            }
            if (!startCity || !destCity || !departureDate || !returnDate || !Number.isFinite(budget) || budget <= 0) {
                setPlannerFeedback('Complete the route, dates, traveller count, and total budget to build your plan.', true);
                return;
            }
            if (returnDate < departureDate) {
                setPlannerFeedback('The return date must be the same as or later than the departure date.', true);
                return;
            }
            if (currentCalculatedCost <= 0) {
                setPlannerFeedback('A travel estimate is unavailable for this route. Please choose another starting point or destination.', true);
                return;
            }

            const tripNights = getTripNights(departureDate, returnDate);
            const tripDays = Math.max(1, tripNights + 1);
            const tripTravelCost = getRoundTripTransportCost(travellers, tripDays);
            const localCabSpend = mode === 'cab' ? getLocalCabBudget(travellers, tripDays) : 0;
            const remainingAfterTravel = Math.max(0, budget - tripTravelCost);
            const experienceData = typeof generateExperiencesForCity === 'function'
                ? generateExperiencesForCity(destCity, destState)
                : { party: [], accommodations: [] };

            const placeCandidates = dataset
                .filter(place => matchesDestinationPlace(place, destCity, destState))
                .map(place => ({
                    item: place,
                    rating: Number(place.rating) || 0,
                    cost: Math.max(0, Number(place.fee_raw) || 0) * travellers
                }))
                .sort((a, b) => b.rating - a.rating || a.cost - b.cost);

            const partyCandidates = (experienceData.party || [])
                .map(place => ({
                    item: place,
                    rating: Number(place.rating) || 0,
                    cost: Math.max(0, Number(place.cost_raw) || 0) * Math.ceil(travellers / 2)
                }))
                .sort((a, b) => b.rating - a.rating || a.cost - b.cost);

            const stayCandidates = (experienceData.accommodations || [])
                .map(stay => {
                    const capacityMatch = String(stay.room_info || '').match(/(?:up to|sleeps|for)\s+(\d+)\s*(?:guests|people|persons)?/i);
                    const capacity = Math.max(1, parseInt(capacityMatch?.[1] || '2', 10));
                    const rooms = Math.ceil(travellers / capacity);
                    return {
                        item: stay,
                        rating: Number(stay.rating) || 0,
                        cost: Math.max(0, Number(stay.price_raw) || 0) * tripNights * rooms,
                        rooms
                    };
                })
                .sort((a, b) => b.rating - a.rating || a.cost - b.cost);

            const selectedBudgetCategories = selectedNames.filter(category =>
                category !== 'accommodation' || tripNights > 0
            );
            const selectedWeightTotal = selectedBudgetCategories.reduce((sum, category) => sum + CATEGORY_WEIGHTS[category], 0);
            const stayBudget = selected.accommodation && tripNights > 0 && selectedWeightTotal > 0
                ? remainingAfterTravel * CATEGORY_WEIGHTS.accommodation / selectedWeightTotal
                : 0;

            let pickedStay = null;
            let remainingBudget = remainingAfterTravel;
            if (selected.accommodation && tripNights > 0 && stayCandidates.length > 0) {
                const hasOtherCandidates = (selected.sightseeing && placeCandidates.length > 0)
                    || (selected.nightlife && partyCandidates.length > 0);
                const stayFallbackLimit = hasOtherCandidates ? remainingBudget * 0.65 : remainingBudget;
                const cheapestFittingStay = [...stayCandidates]
                    .sort((a, b) => a.cost - b.cost || b.rating - a.rating)
                    .find(stay => stay.cost <= remainingBudget);
                pickedStay = stayCandidates.find(stay => stay.cost <= stayBudget)
                    || stayCandidates.find(stay => stay.cost <= stayFallbackLimit)
                    || cheapestFittingStay
                    || null;
                if (pickedStay) remainingBudget -= pickedStay.cost;
            }

            const activityCategories = selectedNames.filter(category =>
                category !== 'accommodation'
                    && (category === 'sightseeing' ? placeCandidates.length > 0 : partyCandidates.length > 0)
            );
            const activityWeightTotal = activityCategories.reduce((sum, category) => sum + CATEGORY_WEIGHTS[category], 0);
            const sightseeingBudget = selected.sightseeing && activityWeightTotal > 0
                ? remainingBudget * CATEGORY_WEIGHTS.sightseeing / activityWeightTotal
                : 0;
            const nightlifeBudget = selected.nightlife && activityWeightTotal > 0
                ? remainingBudget * CATEGORY_WEIGHTS.nightlife / activityWeightTotal
                : 0;
            const sightseeingOnly = selected.sightseeing && !selected.accommodation && !selected.nightlife;
            const nightlifeOnly = selected.nightlife && !selected.accommodation && !selected.sightseeing;
            const sightseeingLimit = sightseeingOnly ? Math.max(3, tripDays * 3) : tripDays * 2;
            const nightlifeLimit = nightlifeOnly ? Math.max(2, tripDays * 2) : Math.max(1, tripNights);

            function chooseWithinBudget(candidates, limit, categoryBudget) {
                const chosen = [];
                let spend = 0;
                for (const candidate of candidates) {
                    if (chosen.length >= limit) break;
                    if (candidate.cost <= categoryBudget - spend) {
                        chosen.push(candidate);
                        spend += candidate.cost;
                    }
                }
                return { chosen, spend };
            }

            const sightseeingChoice = selected.sightseeing
                ? chooseWithinBudget(placeCandidates, sightseeingLimit, sightseeingBudget)
                : { chosen: [], spend: 0 };
            const nightlifeChoice = selected.nightlife
                ? chooseWithinBudget(partyCandidates, nightlifeLimit, nightlifeBudget)
                : { chosen: [], spend: 0 };

            let leftoverForActivities = Math.max(0, remainingBudget - sightseeingChoice.spend - nightlifeChoice.spend);
            const selectedPlaces = new Set(sightseeingChoice.chosen.map(candidate => candidate.item.id));
            const selectedParty = new Set(nightlifeChoice.chosen.map(candidate => candidate.item.id));
            const overflowCandidates = [
                ...placeCandidates.filter(candidate => !selectedPlaces.has(candidate.item.id) && selected.sightseeing && sightseeingChoice.chosen.length < sightseeingLimit)
                    .map(candidate => ({ ...candidate, category: 'sightseeing' })),
                ...partyCandidates.filter(candidate => !selectedParty.has(candidate.item.id) && selected.nightlife && nightlifeChoice.chosen.length < nightlifeLimit)
                    .map(candidate => ({ ...candidate, category: 'nightlife' }))
            ].sort((a, b) => b.rating - a.rating || a.cost - b.cost);

            overflowCandidates.forEach(candidate => {
                if (candidate.cost > leftoverForActivities) return;
                if (candidate.category === 'sightseeing' && sightseeingChoice.chosen.length < sightseeingLimit) {
                    sightseeingChoice.chosen.push(candidate);
                    sightseeingChoice.spend += candidate.cost;
                    leftoverForActivities -= candidate.cost;
                } else if (candidate.category === 'nightlife' && nightlifeChoice.chosen.length < nightlifeLimit) {
                    nightlifeChoice.chosen.push(candidate);
                    nightlifeChoice.spend += candidate.cost;
                    leftoverForActivities -= candidate.cost;
                }
            });

            const staySpend = pickedStay?.cost || 0;
            const estimatedTotal = tripTravelCost + staySpend + sightseeingChoice.spend + nightlifeChoice.spend;
            const budgetRemaining = budget - estimatedTotal;
            const modeLabels = {
                car: 'own car', bike: 'own bike', cab: 'rented cab',
                bus: 'bus', train: 'train', flight: 'flight'
            };
            const distText = liveDistance?.textContent || '-- km';
            const durText = liveDuration?.textContent || '--';
            const formatDate = value => new Date(`${value}T00:00:00`).toLocaleDateString('en-IN', {
                day: 'numeric', month: 'short', year: 'numeric'
            });

            const notices = [];
            if (tripTravelCost > budget) {
                notices.push(`Estimated travel alone is ${formatTripCurrency(tripTravelCost - budget)} over your budget. Try a closer destination or a lower-cost travel mode.`);
            }
            if (selected.accommodation && tripNights === 0) {
                notices.push('This is a same-day trip, so an overnight stay was not added.');
            } else if (selected.accommodation && !stayCandidates.length) {
                notices.push(`No accommodation listings are available for ${destCity} in the current dataset.`);
            } else if (selected.accommodation && !pickedStay) {
                const cheapestStay = [...stayCandidates].sort((a, b) => a.cost - b.cost)[0];
                const extraInfo = cheapestStay ? ` Lowest listed stay for ${tripNights} night(s) is ${cheapestStay.item.name} (${formatTripCurrency(cheapestStay.cost)}).` : '';
                notices.push(`No listed stay fits the remaining budget for this group and trip length.${extraInfo}`);
            }
            if (selected.sightseeing && !placeCandidates.length) {
                notices.push(`No sightseeing listings are available for ${destCity} in the current dataset.`);
            } else if (selected.sightseeing && !sightseeingChoice.chosen.length) {
                notices.push('No sightseeing entry fees fit the remaining budget.');
            }
            if (selected.nightlife && !partyCandidates.length) {
                notices.push(`No nightlife listings are available for ${destCity} in the current dataset.`);
            } else if (selected.nightlife && !nightlifeChoice.chosen.length) {
                const cheapestNightlife = [...partyCandidates].sort((a, b) => a.cost - b.cost)[0];
                const extraInfo = cheapestNightlife ? ` Lowest listed venue is ${cheapestNightlife.item.name} (${formatTripCurrency(cheapestNightlife.cost)}).` : '';
                notices.push(`No nightlife options fit the remaining budget.${extraInfo}`);
            }

            if (tripPlanSummary) {
                const travelLabel = mode === 'cab'
                    ? `Rented cab (incl. ${formatTripCurrency(localCabSpend)} local)`
                    : mode === 'car'
                        ? 'Own car (round-trip fuel/tolls)'
                        : mode === 'bike'
                            ? 'Own bike (round-trip fuel)'
                            : 'Return travel';
                const budgetRows = [
                    [travelLabel, tripTravelCost],
                    ...(selected.accommodation && tripNights > 0 ? [['Accommodation', staySpend]] : []),
                    ...(selected.sightseeing ? [['Sightseeing', sightseeingChoice.spend]] : []),
                    ...(selected.nightlife ? [['Nightlife', nightlifeChoice.spend]] : [])
                ];

                const pickedCards = [
                    ...(pickedStay ? [{
                        tag: 'Stay',
                        rating: pickedStay.rating.toFixed(1),
                        name: pickedStay.item.name,
                        meta: `${pickedStay.item.type || 'Stay'} · ${pickedStay.rooms} room${pickedStay.rooms === 1 ? '' : 's'} × ${tripNights} night${tripNights === 1 ? '' : 's'}`,
                        cost: formatTripCurrency(staySpend)
                    }] : []),
                    ...sightseeingChoice.chosen.map(c => ({
                        tag: 'Sightseeing',
                        rating: c.rating.toFixed(1),
                        name: c.item.name,
                        meta: `${c.item.type || 'Attraction'} · ${c.item.time || 'Explore'}`,
                        cost: c.cost === 0 ? 'Free Entry' : formatTripCurrency(c.cost)
                    })),
                    ...nightlifeChoice.chosen.map(c => ({
                        tag: 'Nightlife',
                        rating: c.rating.toFixed(1),
                        name: c.item.name,
                        meta: `${c.item.type || 'Nightlife'} · ${c.item.vibe || 'Evening venue'}`,
                        cost: c.cost === 0 ? 'Free Entry' : formatTripCurrency(c.cost)
                    }))
                ];

                const pickedSectionHTML = pickedCards.length ? `
                    <div class="trip-picked-section">
                        <h4 class="trip-picked-title"><i class="fa-solid fa-star"></i> Best Picks Selected Within Your Budget (${pickedCards.length})</h4>
                        <div class="trip-picked-grid">
                            ${pickedCards.map(card => `
                                <div class="trip-picked-card">
                                    <div class="trip-picked-top">
                                        <span class="trip-picked-tag">${escapeTripHTML(card.tag)}</span>
                                        <span class="trip-picked-rating">★ ${escapeTripHTML(card.rating)}</span>
                                    </div>
                                    <div class="trip-picked-name">${escapeTripHTML(card.name)}</div>
                                    <div class="trip-picked-meta">${escapeTripHTML(card.meta)}</div>
                                    <div class="trip-picked-cost">${escapeTripHTML(card.cost)}</div>
                                </div>
                            `).join('')}
                        </div>
                    </div>
                ` : '';

                tripPlanSummary.innerHTML = `
                    <div class="trip-plan-overview">
                        <div class="trip-plan-heading">
                            <span class="trip-plan-eyebrow"><i class="fa-solid fa-wand-magic-sparkles"></i> Budget-matched suggestion</span>
                            <h3>${escapeTripHTML(destCity)} trip plan</h3>
                            <p>${escapeTripHTML(startCity)}, ${escapeTripHTML(startState)} → ${escapeTripHTML(destCity)}, ${escapeTripHTML(destState)} · ${travellers} traveller${travellers === 1 ? '' : 's'} · ${tripDays} day${tripDays === 1 ? '' : 's'} · ${escapeTripHTML(modeLabels[mode] || mode)}</p>
                        </div>
                        <div class="trip-budget-breakdown">
                            ${budgetRows.map(([label, amount]) => `<div class="trip-budget-line"><span>${escapeTripHTML(label)}</span><strong>${formatTripCurrency(amount)}</strong></div>`).join('')}
                            <div class="trip-budget-line trip-budget-line--total"><span>Estimated total</span><strong>${formatTripCurrency(estimatedTotal)}</strong></div>
                            <div class="trip-budget-line trip-budget-line--balance"><span>${budgetRemaining >= 0 ? 'Budget left' : 'Over budget'}</span><strong>${formatTripCurrency(Math.abs(budgetRemaining))}</strong></div>
                        </div>
                        <p class="trip-plan-estimate-note">Place, stay, and travel costs are estimates for the full group. Travel includes a return journey; own vehicles and rented cabs are scaled for group size (and rented cabs include local sightseeing).</p>
                        ${notices.length ? `<ul class="trip-plan-notices">${notices.map(note => `<li>${escapeTripHTML(note)}</li>`).join('')}</ul>` : ''}
                        ${pickedSectionHTML}
                    </div>
                `;
                tripPlanSummary.classList.remove('hidden');
            }

            if (tripItineraryGrid) {
                const dayPlans = Array.from({ length: tripDays }, () => []);
                const addEvent = (day, icon, text) => dayPlans[Math.min(day, tripDays - 1)].push({ icon, text });
                const travelSuffix = mode === 'cab' ? ` (includes ${formatTripCurrency(localCabSpend)} local cab budget)` : '';
                addEvent(0, 'fa-route', `Travel from ${startCity} to ${destCity} by ${modeLabels[mode] || mode} · ${distText} · about ${durText} one way${travelSuffix}.`);

                if (pickedStay) {
                    addEvent(0, 'fa-bed', `Check in at ${pickedStay.item.name}. Estimated ${tripNights}-night group cost (${pickedStay.rooms} room${pickedStay.rooms === 1 ? '' : 's'}): ${formatTripCurrency(staySpend)}.`);
                }

                const perDaySightseeing = Math.max(1, Math.ceil(sightseeingChoice.chosen.length / tripDays));
                sightseeingChoice.chosen.forEach((candidate, index) => {
                    const day = Math.min(Math.floor(index / perDaySightseeing), tripDays - 1);
                    const place = candidate.item;
                    const feeText = candidate.cost === 0 ? 'free entry' : `${formatTripCurrency(candidate.cost)} estimated entry for the group`;
                    addEvent(day, 'fa-landmark', `Visit ${place.name} · ${place.type || 'attraction'} · ${feeText} · ${place.time || 'allow time to explore'} · ${candidate.rating.toFixed(1)}★.`);
                });

                nightlifeChoice.chosen.forEach((candidate, index) => {
                    const day = Math.min(index, Math.max(0, tripDays - 1));
                    const venue = candidate.item;
                    addEvent(day, 'fa-martini-glass-citrus', `Evening at ${venue.name} · ${venue.type || 'nightlife'} · ${formatTripCurrency(candidate.cost)} estimated spend for the group · ${candidate.rating.toFixed(1)}★.`);
                });

                if (tripNights > 0) {
                    addEvent(tripDays - 1, 'fa-suitcase-rolling', `Check out and return to ${startCity} by ${modeLabels[mode] || mode}.`);
                } else {
                    addEvent(0, 'fa-suitcase-rolling', `Return to ${startCity} the same day by ${modeLabels[mode] || mode}.`);
                }

                const datesStart = new Date(`${departureDate}T00:00:00`);
                tripItineraryGrid.innerHTML = dayPlans.map((events, index) => {
                    const date = new Date(datesStart);
                    date.setDate(date.getDate() + index);
                    const dateLabel = date.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
                    const eventList = events.map(event => `<li><i class="fa-solid ${event.icon}"></i> ${escapeTripHTML(event.text)}</li>`).join('');
                    return `
                        <article class="itinerary-card">
                            <div class="day-badge">Day ${index + 1}</div>
                            <div class="itinerary-body">
                                <h3>${escapeTripHTML(dateLabel)}</h3>
                                <ul class="timeline-list">${eventList}</ul>
                            </div>
                        </article>
                    `;
                }).join('');
                tripItineraryGrid.classList.remove('hidden');
            }

            tripPlanEmpty?.classList.add('hidden');

            // Sync Travel Budget Tracker (#budget)
            if (budgetCatTransport) budgetCatTransport.textContent = formatTripCurrency(tripTravelCost);
            if (budgetCatStay) budgetCatStay.textContent = formatTripCurrency(staySpend);
            if (budgetCatFood) budgetCatFood.textContent = formatTripCurrency(0);
            if (budgetCatActivities) budgetCatActivities.textContent = formatTripCurrency(sightseeingChoice.spend + nightlifeChoice.spend);
            if (budgetCatShopping) budgetCatShopping.textContent = formatTripCurrency(0);
            if (summaryTotal) summaryTotal.textContent = formatTripCurrency(budget);
            if (summaryExpenses) summaryExpenses.textContent = formatTripCurrency(estimatedTotal);
            if (summaryBalance) {
                summaryBalance.textContent = budgetRemaining >= 0
                    ? formatTripCurrency(budgetRemaining)
                    : `-${formatTripCurrency(Math.abs(budgetRemaining))}`;
            }

            if (upcomingTripsList) {
                const tripCard = document.createElement('div');
                const included = selectedNames.map(category => CATEGORY_LABELS[category]).join(', ');
                tripCard.className = 'saved-trip-item';
                tripCard.innerHTML = `
                    <div class="saved-trip-info">
                        <h4><i class="fa-solid fa-location-dot" style="color: var(--primary-color);"></i> ${escapeTripHTML(destCity)}, ${escapeTripHTML(destState)}</h4>
                        <span>${escapeTripHTML(startCity)} (${escapeTripHTML(startState)}) → ${escapeTripHTML(destCity)} · ${travellers} traveller${travellers === 1 ? '' : 's'} via <strong>${escapeTripHTML(modeLabels[mode] || mode)}</strong></span><br>
                        <small style="color: var(--text-muted);"><i class="fa-regular fa-calendar"></i> ${formatDate(departureDate)} to ${formatDate(returnDate)} · ${distText} (${durText} one way) · Budget ${formatTripCurrency(budget)} · Plan estimate ${formatTripCurrency(estimatedTotal)}</small><br>
                        <small style="color: var(--text-muted);">Includes: ${escapeTripHTML(included)}</small>
                    </div>
                    <span class="card-badge" style="position: static; background: var(--primary-color);">Planned</span>
                `;

                if (upcomingTripsList.classList.contains('trip-empty-state')) {
                    upcomingTripsList.classList.remove('trip-empty-state');
                    upcomingTripsList.innerHTML = '';
                    upcomingTripsList.style.border = 'none';
                    upcomingTripsList.style.padding = '0';
                }
                upcomingTripsList.prepend(tripCard);
            }

            setPlannerFeedback(`Plan created for ${destCity}. Review the budget breakdown and day-by-day suggestions below.`);
            window.location.hash = '#itinerary';
            tripPlanSummary?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        });
    }
});
