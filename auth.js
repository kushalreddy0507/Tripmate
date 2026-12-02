/* ==========================================================================
   TRIPMATE - Auth System (auth.js)
   Backend-backed authentication with HTTP-only sessions
   Includes account validation, server-side password checks & profile sync
   ========================================================================== */

// --- CONSTANTS & LIMITS ---
const TM_USER_KEY         = 'tm_user';
const TM_HERO_WALLPAPER_KEY = 'tm_hero_wallpaper_index';

const HERO_WALLPAPERS = [
    { src: '/wallpapers/paris-sunset.jpg', label: 'Paris at sunset', icon: '🌇', position: 'center 52%' },
    { src: '/wallpapers/edinburgh.jpg', label: 'Edinburgh skyline', icon: '🏙️', position: 'center 55%' },
    { src: '/wallpapers/garden-path.webp', label: 'Garden walkway at dusk', icon: '🌿', position: 'center 68%' },
    { src: '/wallpapers/enchanted-garden.jpg', label: 'Enchanted garden at dusk', icon: '🌳', position: 'center 62%' }
];

// Validation Limits
const LIMITS = {
    PHONE_LENGTH: 10,
    MIN_PASSWORD_LENGTH: 8,
    MAX_PASSWORD_LENGTH: 64,
    MIN_AGE: 13,
    MAX_AGE: 100,
    MIN_NAME_LENGTH: 2,
    MAX_NAME_LENGTH: 50
};

// --- BACKEND AUTHENTICATION STATE ---
let currentUser = null;
let currentSessionExpiresAt = 0;
let pendingSignupCredentials = null;

function setAuthenticatedUser(user, expiresAt, { shuffleWallpaper = false } = {}) {
    currentUser = user || null;
    currentSessionExpiresAt = Number(expiresAt) || 0;
    if (currentUser && shuffleWallpaper) applyHeroWallpaper({ shuffle: true, animate: true });
}

function isLoggedIn() {
    return Boolean(currentUser && currentSessionExpiresAt && Date.now() < currentSessionExpiresAt);
}

function loadUser() {
    return isLoggedIn() ? currentUser : null;
}

function clearLegacyAuthData() {
    localStorage.removeItem(TM_USER_KEY);
    localStorage.removeItem('tm_session');
    ['tm_signup_pass', 'tm_otp', 'tm_otp_target', 'tm_otp_timestamp', 'tm_otp_attempts']
        .forEach(key => sessionStorage.removeItem(key));
}

async function authRequest(path, { method = 'GET', body } = {}) {
    let response;
    try {
        response = await fetch(path, {
            method,
            credentials: 'same-origin',
            cache: 'no-store',
            headers: body === undefined ? {} : { 'Content-Type': 'application/json' },
            body: body === undefined ? undefined : JSON.stringify(body)
        });
    } catch {
        const error = new Error('Could not connect to secure sign-in. Check your connection and try again.');
        error.code = 'NETWORK_ERROR';
        throw error;
    }

    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
        const error = new Error(data.message || 'Sign-in could not be completed. Please try again.');
        error.status = response.status;
        error.code = data.error || 'AUTH_REQUEST_FAILED';
        throw error;
    }
    return data;
}

async function saveUser(profileObj) {
    const data = await authRequest('/api/auth/profile', {
        method: 'PATCH',
        body: { city: profileObj.city, state: profileObj.state }
    });
    currentUser = data.user;
    return currentUser;
}

async function logout() {
    try {
        await authRequest('/api/auth/logout', { method: 'POST', body: {} });
        setAuthenticatedUser(null, 0);
        clearLegacyAuthData();
        updateNavAuth();
        openAuthModal('login');
        showToast('👋 You have been logged out.', 'info');
    } catch (error) {
        showToast(error.message || 'Could not log out. Please try again.', 'error');
    }
}

function checkSessionExpiry() {
    if (!currentUser || !currentSessionExpiresAt || Date.now() < currentSessionExpiresAt) return;
    setAuthenticatedUser(null, 0);
    updateNavAuth();
    openAuthModal('login');
    showToast('Your 30-minute session has expired. Please log in again.', 'info');
}

async function restoreAuthSession() {
    const submitButtons = [
        document.getElementById('login-proceed-btn'),
        document.getElementById('signup-proceed-btn'),
        document.getElementById('signup-complete-btn')
    ].filter(Boolean);
    submitButtons.forEach(button => { button.disabled = true; });

    try {
        const data = await authRequest('/api/auth/me');
        setAuthenticatedUser(data.user, data.expiresAt);
        if (data.user) {
            clearLegacyAuthData();
            updateNavAuth();
            syncPlannerStartLocation(data.user.state, data.user.city);
            closeAuthModal();
            return;
        }
        updateNavAuth();
        if (authModal()?.classList.contains('hidden')) openAuthModal('login');
    } catch (error) {
        updateNavAuth();
        if (authModal()?.classList.contains('hidden')) openAuthModal('login');
        if (error.status === 503) showError('login-creds-error', error.message);
    } finally {
        submitButtons.forEach(button => { button.disabled = false; });
    }
}

// --- TIME-BASED GREETING & SAFE FORMATTING ---
function getTimeGreeting(date = new Date()) {
    const hour = date.getHours();
    if (hour < 12) {
        return { greeting: 'Good Morning', emoji: '☀️', period: 'morning' };
    }
    if (hour < 17) {
        return { greeting: 'Good Afternoon', emoji: '🌤️', period: 'afternoon' };
    }
    return { greeting: 'Good Evening', emoji: '🌙', period: 'evening' };
}

function getFormattedTime(date = new Date()) {
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function escapeHTML(str) {
    return String(str ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function getUserInitials(name) {
    const parts = (name || 'U').trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) return 'U';
    return (parts[0][0] + (parts[1] ? parts[1][0] : '')).toUpperCase();
}

function getFirstName(name) {
    const parts = (name || 'Traveller').trim().split(/\s+/).filter(Boolean);
    return parts[0] || 'Traveller';
}

// --- TOAST NOTIFICATION ---
function showToast(msg, type = 'success') {
    let toast = document.getElementById('tm-toast');
    if (!toast) {
        toast = document.createElement('div');
        toast.id = 'tm-toast';
        document.body.appendChild(toast);
    }
    toast.className = `tm-toast tm-toast--${type} show`;
    toast.textContent = msg;
    clearTimeout(toast._timer);
    toast._timer = setTimeout(() => toast.classList.remove('show'), 4000);
}

// --- PHOTO WALLPAPER ---
function applyHeroWallpaper({ shuffle = false, animate = false } = {}) {
    const wallpaperLayer = document.getElementById('hero-live-wallpaper');
    const savedIndex = Number.parseInt(localStorage.getItem(TM_HERO_WALLPAPER_KEY) || '', 10);
    const hasSavedWallpaper = Number.isInteger(savedIndex) && savedIndex >= 0 && savedIndex < HERO_WALLPAPERS.length;
    let index = hasSavedWallpaper ? savedIndex : Math.floor(Math.random() * HERO_WALLPAPERS.length);

    if (shuffle && hasSavedWallpaper && HERO_WALLPAPERS.length > 1) {
        index = (savedIndex + 1 + Math.floor(Math.random() * (HERO_WALLPAPERS.length - 1))) % HERO_WALLPAPERS.length;
    }

    localStorage.setItem(TM_HERO_WALLPAPER_KEY, String(index));
    const wallpaper = HERO_WALLPAPERS[index];

    if (wallpaperLayer) {
        wallpaperLayer.style.setProperty('--hero-wallpaper-image', `url("${wallpaper.src}")`);
        wallpaperLayer.style.setProperty('--hero-wallpaper-position', wallpaper.position);

        if (animate) {
            wallpaperLayer.classList.remove('wallpaper-fade-in');
            void wallpaperLayer.offsetWidth;
            wallpaperLayer.classList.add('wallpaper-fade-in');
            window.setTimeout(() => wallpaperLayer.classList.remove('wallpaper-fade-in'), 950);
        }
    }

    return wallpaper;
}

// --- NAVBAR & TOP-LEFT GREETING / AUTH DISPLAY ---
function updateNavAuth() {
    const loggedIn = isLoggedIn();
    const user = loadUser();
    const loggedOutArea = document.getElementById('auth-logged-out');
    const loggedInArea  = document.getElementById('auth-logged-in');
    const userDisplayName = document.getElementById('user-display-name');
    const userInitials = document.getElementById('user-initials');
    const profileTrigger = document.getElementById('user-profile-trigger');

    const cornerGreetingTitle = document.getElementById('corner-greeting-title');
    const cornerGreetingSub = document.getElementById('corner-greeting-sub');
    const cornerGreetingIcon = document.getElementById('corner-greeting-icon');
    const heroUserStatus = document.getElementById('hero-user-status');
    const heroLocationBadge = document.getElementById('hero-location-badge');

    const now = new Date();
    const { greeting, emoji } = getTimeGreeting(now);
    const timeStr = getFormattedTime(now);
    const wallpaper = applyHeroWallpaper();

    if (cornerGreetingIcon) cornerGreetingIcon.textContent = wallpaper.icon;

    if (loggedIn && user) {
        const firstName = getFirstName(user.name);
        const hasLocation = Boolean(user.city && user.state);
        const locationText = hasLocation ? `${user.city}, ${user.state} • ` : '';

        if (loggedOutArea) loggedOutArea.classList.add('hidden');
        if (loggedInArea)  loggedInArea.classList.remove('hidden');
        if (userDisplayName) userDisplayName.textContent = `${greeting}, ${firstName}`;
        if (userInitials) userInitials.textContent = getUserInitials(user.name);
        if (profileTrigger) {
            profileTrigger.title = `${greeting}, ${user.name || firstName} • ${locationText}${timeStr} — Click to view profile`;
        }

        if (cornerGreetingTitle) cornerGreetingTitle.textContent = `${greeting}, ${firstName}!`;
        if (cornerGreetingSub) cornerGreetingSub.textContent = `${timeStr} • ${wallpaper.label}`;
        if (heroUserStatus) heroUserStatus.classList.remove('hidden');
        if (heroLocationBadge) {
            heroLocationBadge.innerHTML = hasLocation
                ? `<i class="fa-solid fa-location-dot"></i> ${escapeHTML(user.city)}, ${escapeHTML(user.state)}`
                : `<i class="fa-solid fa-compass"></i> Ready to plan your next trip`;
        }
        document.getElementById('hero-change-location-btn')?.classList.toggle('hidden', !hasLocation);
    } else {
        if (loggedOutArea) loggedOutArea.classList.remove('hidden');
        if (loggedInArea)  loggedInArea.classList.add('hidden');

        if (cornerGreetingTitle) cornerGreetingTitle.textContent = `${emoji} ${greeting}`;
        if (cornerGreetingSub) cornerGreetingSub.textContent = `${timeStr} • ${wallpaper.label}`;
        if (heroUserStatus) heroUserStatus.classList.add('hidden');
    }

    // Keep profile modal greeting synced if open
    const profileModal = document.getElementById('profile-location-modal');
    if (loggedIn && user && profileModal && !profileModal.classList.contains('hidden')) {
        const modalGreeting = document.getElementById('profile-modal-greeting');
        if (modalGreeting) {
            modalGreeting.textContent = `${emoji} ${greeting}, ${getFirstName(user.name)}!`;
        }
    }
}

// --- MODAL CONTROLS ---
const authModal = () => document.getElementById('auth-modal');

function openAuthModal(initialTab = 'login') {
    const modal = authModal();
    if (!modal) return;
    modal.classList.remove('hidden');
    document.body.style.overflow = 'hidden';
    resetAuthModal();
    switchAuthTab(initialTab);
}

function closeAuthModal() {
    const modal = authModal();
    if (!modal) return;
    if (!isLoggedIn()) {
        modal.classList.remove('hidden');
        document.body.style.overflow = 'hidden';
        return;
    }
    modal.classList.add('hidden');
    document.body.style.overflow = '';
    resetAuthModal();
}

function setSignupProgress(currentStep) {
    const progress = document.getElementById('signup-progress');
    if (!progress) return;
    if (currentStep > 2) {
        progress.classList.add('hidden');
        return;
    }
    progress.classList.remove('hidden');
    progress.querySelectorAll('.signup-progress-step').forEach(el => {
        const step = parseInt(el.dataset.step || '0', 10);
        el.classList.toggle('active', step === currentStep);
        el.classList.toggle('done', step < currentStep);
    });
}

function resetStepPanels() {
    // Hide non-initial steps
    document.querySelectorAll('#login-success-step, #signup-profile-step, #signup-success-step')
        .forEach(s => s.classList.remove('active'));
    // Activate credential steps
    document.getElementById('login-creds-step')?.classList.add('active');
    document.getElementById('signup-creds-step')?.classList.add('active');
    setSignupProgress(1);
}

function resetAuthModal() {
    // Clear form inputs
    document.querySelectorAll('#auth-modal input:not([readonly])').forEach(inp => {
        if (inp.type !== 'radio') inp.value = '';
    });
    // Clear select dropdowns
    document.querySelectorAll('#auth-modal select').forEach(sel => sel.selectedIndex = 0);
    // Hide error messages
    document.querySelectorAll('.auth-error').forEach(el => el.textContent = '');
    // Reset step panels
    resetStepPanels();
    // Reset payment selection
    document.querySelectorAll('.payment-option').forEach(el => el.classList.remove('selected'));
    // Reset contact radio
    const phoneRadio = document.querySelector('input[name="contact-method"][value="phone"]');
    if (phoneRadio) phoneRadio.checked = true;
    toggleContactFields();
    pendingSignupCredentials = null;
}

function switchAuthTab(tab) {
    document.querySelectorAll('.auth-tab-btn').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.tab === tab);
    });
    document.querySelectorAll('.auth-tab-panel').forEach(panel => {
        panel.classList.toggle('active', panel.dataset.tabPanel === tab);
    });
    resetStepPanels();
}

// --- CONTACT METHOD TOGGLE ---
function toggleContactFields() {
    const method = document.querySelector('input[name="contact-method"]:checked')?.value || 'phone';
    const phoneWrap = document.getElementById('signup-phone-wrap');
    const emailWrap = document.getElementById('signup-email-wrap');
    if (phoneWrap) phoneWrap.style.display = method === 'phone' ? 'block' : 'none';
    if (emailWrap) emailWrap.style.display = method === 'email' ? 'block' : 'none';
}

// --- VALIDATION HELPERS & LIMIT CHECKS ---
function isValidPhone(p) {
    const clean = p.replace(/\s+/g, '');
    return /^[6-9]\d{9}$/.test(clean);
}

function isValidEmail(e) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e.trim());
}

function showError(id, msg) {
    const el = document.getElementById(id);
    if (el) el.textContent = msg;
}

function clearError(id) {
    const el = document.getElementById(id);
    if (el) el.textContent = '';
}

// =============================================================================
// --- SIGNUP FLOW ---
function handleSignupProceed() {
    clearError('signup-creds-error');
    const method = document.querySelector('input[name="contact-method"]:checked')?.value || 'phone';
    const phone = document.getElementById('signup-phone')?.value.trim() || '';
    const email = document.getElementById('signup-email')?.value.trim() || '';
    const password = document.getElementById('signup-password')?.value || '';
    const confirmPassword = document.getElementById('signup-confirm-password')?.value || '';

    if (method === 'phone' && !isValidPhone(phone)) {
        return showError('signup-creds-error', '❌ Enter a valid 10-digit Indian mobile number.');
    }
    if (method === 'email' && !isValidEmail(email)) {
        return showError('signup-creds-error', '❌ Enter a valid email address.');
    }
    if (password.length < LIMITS.MIN_PASSWORD_LENGTH || password.length > LIMITS.MAX_PASSWORD_LENGTH) {
        return showError('signup-creds-error', '❌ Password must be between ' + LIMITS.MIN_PASSWORD_LENGTH + ' and ' + LIMITS.MAX_PASSWORD_LENGTH + ' characters.');
    }
    if (password !== confirmPassword) {
        return showError('signup-creds-error', '❌ Passwords do not match. Please retype to confirm.');
    }

    pendingSignupCredentials = {
        method,
        identifier: method === 'phone' ? phone : email,
        password
    };
    document.getElementById('signup-password').value = '';
    document.getElementById('signup-confirm-password').value = '';

    const panel = document.querySelector('[data-tab-panel="signup"]');
    panel?.querySelectorAll('.auth-step').forEach(step => step.classList.remove('active'));
    document.getElementById('signup-profile-step')?.classList.add('active');
    setSignupProgress(2);
    document.getElementById('profile-phone').value = phone;
    document.getElementById('profile-email').value = email;
}

function handleAuthError(error, targetId) {
    showError(targetId, '❌ ' + (error.message || 'Sign-in could not be completed. Please try again.'));
}

function showSignupSuccess(user) {
    const firstName = getFirstName(user.name);
    const greetingParts = getTimeGreeting();
    const timeStr = getFormattedTime();
    const panel = document.querySelector('[data-tab-panel="signup"]');
    panel?.querySelectorAll('.auth-step').forEach(step => step.classList.remove('active'));
    setSignupProgress(3);

    const successStep = document.getElementById('signup-success-step');
    if (successStep) {
        successStep.classList.add('active');
        const avatarEl = successStep.querySelector('.success-avatar');
        if (avatarEl) avatarEl.textContent = getUserInitials(user.name);
        const headingEl = document.getElementById('signup-success-heading');
        if (headingEl) headingEl.innerHTML = greetingParts.greeting + ', <span class="success-name">' + escapeHTML(firstName) + '</span>! 🎉';
        const metaEl = document.getElementById('signup-success-meta');
        if (metaEl) metaEl.textContent = greetingParts.emoji + ' Account created at ' + timeStr + '. Start planning your next adventure!';
        const badgesEl = document.getElementById('signup-success-badges');
        if (badgesEl) {
            badgesEl.innerHTML = '<span><i class="fa-solid fa-shield-halved"></i> Password secured</span>' +
                '<span><i class="fa-solid fa-user-check"></i> Profile complete</span>';
        }
    }

    updateNavAuth();
    syncPlannerStartLocation(user.state, user.city);
    showToast(greetingParts.emoji + ' ' + greetingParts.greeting + ', ' + firstName + '! Welcome to TripMate.', 'success');
}

async function handleSignupComplete() {
    clearError('signup-profile-error');
    const name = document.getElementById('profile-name')?.value.trim() || '';
    const age = parseInt(document.getElementById('profile-age')?.value || '0', 10);
    const phone = document.getElementById('profile-phone')?.value.trim() || '';
    const email = document.getElementById('profile-email')?.value.trim() || '';
    const selectedPayment = document.querySelector('.payment-option.selected');

    if (name.length < LIMITS.MIN_NAME_LENGTH || name.length > LIMITS.MAX_NAME_LENGTH) {
        return showError('signup-profile-error', '❌ Full name must be between ' + LIMITS.MIN_NAME_LENGTH + ' and ' + LIMITS.MAX_NAME_LENGTH + ' characters.');
    }
    if (!Number.isInteger(age) || age < LIMITS.MIN_AGE || age > LIMITS.MAX_AGE) {
        return showError('signup-profile-error', '❌ Age must be between ' + LIMITS.MIN_AGE + ' and ' + LIMITS.MAX_AGE + '.');
    }
    if (!isValidPhone(phone)) return showError('signup-profile-error', '❌ Enter a valid 10-digit Indian mobile number.');
    if (!isValidEmail(email)) return showError('signup-profile-error', '❌ Enter a valid email address.');
    if (!selectedPayment) return showError('signup-profile-error', '❌ Please select your preferred payment method.');
    if (!pendingSignupCredentials) return showError('signup-profile-error', 'Your account details expired. Please restart sign-up.');

    const submitButton = document.getElementById('signup-complete-btn');
    if (submitButton) submitButton.disabled = true;
    try {
        const result = await authRequest('/api/auth/signup', {
            method: 'POST',
            body: {
                method: pendingSignupCredentials.method,
                identifier: pendingSignupCredentials.identifier,
                password: pendingSignupCredentials.password,
                name,
                age,
                phone,
                email,
                paymentMethod: selectedPayment.dataset.method
            }
        });
        setAuthenticatedUser(result.user, result.expiresAt, { shuffleWallpaper: true });
        clearLegacyAuthData();
        pendingSignupCredentials = null;
        showSignupSuccess(result.user);
    } catch (error) {
        handleAuthError(error, 'signup-profile-error');
    } finally {
        if (submitButton) submitButton.disabled = false;
    }
}

function legacyAccountForLogin(identifier, password) {
    try {
        const account = JSON.parse(localStorage.getItem(TM_USER_KEY) || 'null');
        if (!account || account.password !== password) return null;
        const phoneMatch = isValidPhone(identifier) && account.phone === identifier;
        const emailMatch = isValidEmail(identifier) && String(account.email || '').toLowerCase() === identifier.toLowerCase();
        return phoneMatch || emailMatch ? account : null;
    } catch {
        return null;
    }
}

async function upgradeLegacyAccount(identifier, password, account) {
    const method = isValidEmail(identifier) ? 'email' : 'phone';
    const result = await authRequest('/api/auth/signup', {
        method: 'POST',
        body: {
            method,
            identifier,
            password,
            name: account.name,
            age: account.age,
            phone: account.phone,
            email: account.email,
            paymentMethod: account.paymentMethod
        }
    });

    if (account.city && account.state) {
        try {
            const profile = await authRequest('/api/auth/profile', {
                method: 'PATCH',
                body: { city: account.city, state: account.state }
            });
            result.user = profile.user;
        } catch {
            // Keep the account even if its optional saved location cannot be restored.
        }
    }
    return result;
}

function showLoginSuccess(user, upgraded) {
    const firstName = getFirstName(user.name);
    const greetingParts = getTimeGreeting();
    const timeStr = getFormattedTime();
    const panel = document.querySelector('[data-tab-panel="login"]');
    panel?.querySelectorAll('.auth-step').forEach(step => step.classList.remove('active'));

    const successStep = document.getElementById('login-success-step');
    if (successStep) {
        successStep.classList.add('active');
        const avatarEl = successStep.querySelector('.success-avatar');
        if (avatarEl) avatarEl.textContent = getUserInitials(user.name);
        const headingEl = document.getElementById('login-success-heading');
        if (headingEl) headingEl.innerHTML = greetingParts.greeting + ', <span class="success-name">' + escapeHTML(firstName) + '</span>! 🎉';
        const metaEl = document.getElementById('login-success-meta');
        if (metaEl) metaEl.textContent = greetingParts.emoji + ' Signed in at ' + timeStr + '. You are ready to plan your next adventure.';
        const badgesEl = document.getElementById('login-success-badges');
        if (badgesEl) badgesEl.innerHTML = '<span><i class="fa-solid fa-clock"></i> ' + escapeHTML(timeStr) + '</span>';
    }

    updateNavAuth();
    syncPlannerStartLocation(user.state, user.city);
    showToast(upgraded ? 'Your saved account is now using secure sign-in.' : greetingParts.emoji + ' ' + greetingParts.greeting + ', ' + firstName + '!', 'success');
}

async function handleLoginProceed() {
    clearError('login-creds-error');
    const identifier = document.getElementById('login-identifier')?.value.trim() || '';
    const passwordInput = document.getElementById('login-password');
    const password = passwordInput?.value || '';
    const submitButton = document.getElementById('login-proceed-btn');

    if (!identifier) return showError('login-creds-error', '❌ Enter your phone number or email.');
    if (!password) return showError('login-creds-error', '❌ Password is required.');
    if (submitButton) submitButton.disabled = true;

    try {
        let result;
        let upgraded = false;
        try {
            result = await authRequest('/api/auth/login', {
                method: 'POST',
                body: { identifier, password }
            });
        } catch (error) {
            const oldAccount = error.status === 401 ? legacyAccountForLogin(identifier, password) : null;
            if (!oldAccount) throw error;
            result = await upgradeLegacyAccount(identifier, password, oldAccount);
            upgraded = true;
        }

        setAuthenticatedUser(result.user, result.expiresAt, { shuffleWallpaper: true });
        clearLegacyAuthData();
        showLoginSuccess(result.user, upgraded);
    } catch (error) {
        handleAuthError(error, 'login-creds-error');
    } finally {
        if (passwordInput) passwordInput.value = '';
        if (submitButton) submitButton.disabled = false;
    }
}
// =============================================================================
// --- STATE & CITY DATASET INTEGRATION (INDIAN_LOCATIONS) ---
// =============================================================================
function getLocationsDB() {
    return typeof INDIAN_LOCATIONS !== 'undefined' && INDIAN_LOCATIONS ? INDIAN_LOCATIONS : {};
}

function getCityName(entry) {
    return typeof entry === 'string' ? entry : (entry?.name || '');
}

function getDatabaseStats(db = getLocationsDB()) {
    const states = Object.keys(db);
    const cityCount = states.reduce((sum, st) => sum + (Array.isArray(db[st]) ? db[st].length : 0), 0);
    return { stateCount: states.length, cityCount };
}

function updateLocationHint(hintId, state, city) {
    const hintEl = document.getElementById(hintId);
    if (!hintEl) return;
    const db = getLocationsDB();
    const { stateCount, cityCount } = getDatabaseStats(db);

    if (stateCount === 0) {
        hintEl.classList.remove('auth-db-hint--ready');
        hintEl.innerHTML = '<i class="fa-solid fa-triangle-exclamation"></i> State &amp; City database could not be loaded.';
        return;
    }

    if (!state || !db[state]) {
        hintEl.classList.remove('auth-db-hint--ready');
        hintEl.innerHTML = `<i class="fa-solid fa-database"></i> Database loaded: <strong>${stateCount} States/UTs</strong> &amp; <strong>${cityCount} Cities</strong> — select a State first to see its cities.`;
        return;
    }

    const cityNames = db[state].map(getCityName).filter(Boolean).sort();
    if (city && cityNames.includes(city)) {
        hintEl.classList.add('auth-db-hint--ready');
        hintEl.innerHTML = `<i class="fa-solid fa-circle-check"></i> Selected from database: <strong>${escapeHTML(city)}, ${escapeHTML(state)}</strong>.`;
        return;
    }

    hintEl.classList.remove('auth-db-hint--ready');
    const preview = cityNames.slice(0, 10).map(escapeHTML).join(', ');
    const moreText = cityNames.length > 10 ? ` +${cityNames.length - 10} more` : '';
    hintEl.innerHTML = `<i class="fa-solid fa-map-pin"></i> <strong>${escapeHTML(state)}</strong> (${cityNames.length} ${cityNames.length === 1 ? 'city' : 'cities'} in database): ${preview}${moreText}.`;
}

function populateStateDropdown(stateSelectId) {
    const stateSelect = document.getElementById(stateSelectId);
    const db = getLocationsDB();
    if (!stateSelect) return;

    stateSelect.innerHTML = '<option value="">— Select State / UT —</option>';
    Object.keys(db).sort().forEach(state => {
        const opt = document.createElement('option');
        opt.value = state;
        opt.textContent = `${state} (${db[state].length})`;
        stateSelect.appendChild(opt);
    });
}

function populateCityDropdown(stateSelectId, citySelectId, hintId, selectedCity = '') {
    const stateSelect = document.getElementById(stateSelectId);
    const citySelect = document.getElementById(citySelectId);
    const db = getLocationsDB();
    if (!stateSelect || !citySelect) return;

    const selectedState = stateSelect.value;
    if (!selectedState || !db[selectedState]) {
        citySelect.innerHTML = '<option value="">— First select a state —</option>';
        citySelect.disabled = true;
        updateLocationHint(hintId, '', '');
        return;
    }

    const cities = db[selectedState].map(getCityName).filter(Boolean).sort();
    citySelect.innerHTML = `<option value="">— Select City (${cities.length} available) —</option>`;
    cities.forEach(cityName => {
        const opt = document.createElement('option');
        opt.value = cityName;
        opt.textContent = cityName;
        citySelect.appendChild(opt);
    });
    citySelect.disabled = false;

    if (selectedCity) {
        const match = cities.find(c => c.toLowerCase() === selectedCity.trim().toLowerCase());
        if (match) citySelect.value = match;
    }

    updateLocationHint(hintId, selectedState, citySelect.value);
}

function bindStateCitySelectors(stateSelectId, citySelectId, hintId) {
    populateStateDropdown(stateSelectId);
    populateCityDropdown(stateSelectId, citySelectId, hintId);

    const stateSelect = document.getElementById(stateSelectId);
    const citySelect = document.getElementById(citySelectId);

    if (stateSelect && !stateSelect.dataset.dbBound) {
        stateSelect.dataset.dbBound = '1';
        stateSelect.addEventListener('change', () => {
            populateCityDropdown(stateSelectId, citySelectId, hintId);
        });
    }
    if (citySelect && !citySelect.dataset.dbBound) {
        citySelect.dataset.dbBound = '1';
        citySelect.addEventListener('change', () => {
            updateLocationHint(hintId, stateSelect?.value || '', citySelect.value);
        });
    }
}

function syncPlannerStartLocation(state, city, force = false) {
    if (!state || !city) return;
    const startState = document.getElementById('start-state');
    const startCity = document.getElementById('start-city');
    if (!startState || !startCity) return;
    if (!force && startState.value) return;

    const hasStateOption = Array.from(startState.options).some(opt => opt.value === state);
    if (!hasStateOption) return;

    startState.value = state;
    startState.dispatchEvent(new Event('change'));

    const matchedCity = Array.from(startCity.options).find(
        opt => opt.value.toLowerCase() === city.toLowerCase()
    );
    if (matchedCity) {
        startCity.value = matchedCity.value;
        startCity.dispatchEvent(new Event('change'));
    }
}

// =============================================================================
// --- LOGGED-IN PROFILE & LOCATION MODAL ---
// =============================================================================
function openProfileLocationModal() {
    if (!isLoggedIn()) return;
    const user = loadUser();
    if (!user) return;
    const modal = document.getElementById('profile-location-modal');
    if (!modal) return;

    clearError('profile-location-error');
    const { greeting, emoji } = getTimeGreeting();
    const timeStr = getFormattedTime();

    const initialsEl = document.getElementById('profile-modal-initials');
    const greetingEl = document.getElementById('profile-modal-greeting');
    const subEl = document.getElementById('profile-modal-sub');
    if (initialsEl) initialsEl.textContent = getUserInitials(user.name);
    if (greetingEl) greetingEl.textContent = `${emoji} ${greeting}, ${getFirstName(user.name)}!`;
    if (subEl) subEl.textContent = `Current time: ${timeStr} • Select your State & City from the database`;

    const stateSelect = document.getElementById('edit-profile-state');
    const db = getLocationsDB();
    populateStateDropdown('edit-profile-state');
    if (stateSelect && user.state) {
        const matchedState = Object.keys(db).find(s => s.toLowerCase() === user.state.trim().toLowerCase());
        if (matchedState) stateSelect.value = matchedState;
    }
    populateCityDropdown('edit-profile-state', 'edit-profile-city', 'edit-location-hint', user.city || '');

    modal.classList.remove('hidden');
    document.body.style.overflow = 'hidden';
}

function closeProfileLocationModal() {
    const modal = document.getElementById('profile-location-modal');
    if (!modal) return;
    modal.classList.add('hidden');
    document.body.style.overflow = '';
    clearError('profile-location-error');
}

async function handleSaveProfileLocation() {
    clearError('profile-location-error');
    const user = loadUser();
    if (!user) return closeProfileLocationModal();

    const db = getLocationsDB();
    const state = document.getElementById('edit-profile-state')?.value || '';
    const city = document.getElementById('edit-profile-city')?.value || '';

    if (!state || !db[state]) {
        return showError('profile-location-error', '❌ Please select a valid State / UT from the database.');
    }
    const validCity = db[state].some(c => getCityName(c) === city);
    if (!city || !validCity) {
        return showError('profile-location-error', `❌ Please select a City in ${state} from the database.`);
    }

    user.state = state;
    user.city = city;
    const saveButton = document.getElementById('save-profile-location-btn');
    if (saveButton) saveButton.disabled = true;
    try {
        await saveUser(user);
        updateNavAuth();
        syncPlannerStartLocation(state, city, true);
        closeProfileLocationModal();
        showToast(`📍 Location updated to ${city}, ${state}!`, 'success');
    } catch (error) {
        handleAuthError(error, 'profile-location-error');
    } finally {
        if (saveButton) saveButton.disabled = false;
    }
}

// =============================================================================
// --- EVENT LISTENERS & INITIALIZATION ---
// =============================================================================
document.addEventListener('DOMContentLoaded', () => {
    // 1. Navbar buttons
    document.getElementById('nav-login-btn')?.addEventListener('click', () => openAuthModal('login'));
    document.getElementById('nav-signup-btn')?.addEventListener('click', () => openAuthModal('signup'));
    document.getElementById('nav-logout-btn')?.addEventListener('click', logout);
    document.getElementById('user-profile-trigger')?.addEventListener('click', openProfileLocationModal);
    document.getElementById('hero-change-location-btn')?.addEventListener('click', openProfileLocationModal);

    // 2. Modal close
    document.getElementById('auth-modal-close')?.addEventListener('click', closeAuthModal);
    document.getElementById('auth-modal')?.addEventListener('click', e => {
        if (e.target.id === 'auth-modal') closeAuthModal();
    });
    document.getElementById('profile-modal-close')?.addEventListener('click', closeProfileLocationModal);
    document.getElementById('profile-location-modal')?.addEventListener('click', e => {
        if (e.target.id === 'profile-location-modal') closeProfileLocationModal();
    });
    document.getElementById('save-profile-location-btn')?.addEventListener('click', handleSaveProfileLocation);

    // 3. Tab switching
    document.querySelectorAll('.auth-tab-btn').forEach(btn => {
        btn.addEventListener('click', () => switchAuthTab(btn.dataset.tab));
    });

    // 4. Contact method radio toggle
    document.querySelectorAll('input[name="contact-method"]').forEach(radio => {
        radio.addEventListener('change', toggleContactFields);
    });
    toggleContactFields();

    // 5. Password toggle show/hide buttons
    document.querySelectorAll('.toggle-pw-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const targetId = btn.getAttribute('data-target');
            const input = document.getElementById(targetId);
            if (!input) return;
            const icon = btn.querySelector('i');
            if (input.type === 'password') {
                input.type = 'text';
                if (icon) { icon.classList.remove('fa-eye'); icon.classList.add('fa-eye-slash'); }
            } else {
                input.type = 'password';
                if (icon) { icon.classList.remove('fa-eye-slash'); icon.classList.add('fa-eye'); }
            }
        });
    });

    // 6. Signup flow triggers
    document.getElementById('signup-proceed-btn')?.addEventListener('click', handleSignupProceed);
    document.getElementById('signup-complete-btn')?.addEventListener('click', handleSignupComplete);
    document.getElementById('signup-done-btn')?.addEventListener('click', closeAuthModal);

    // 7. Login flow triggers
    document.getElementById('login-proceed-btn')?.addEventListener('click', handleLoginProceed);
    document.getElementById('login-done-btn')?.addEventListener('click', closeAuthModal);

    // 8. Payment method options
    document.querySelectorAll('.payment-option').forEach(opt => {
        opt.addEventListener('click', () => {
            document.querySelectorAll('.payment-option').forEach(o => o.classList.remove('selected'));
            opt.classList.add('selected');
        });
    });

    // 9. State & City database selectors (Logged-in Profile modal)
    bindStateCitySelectors('edit-profile-state', 'edit-profile-city', 'edit-location-hint');

    // 12. Enter key & Escape shortcuts
    document.getElementById('auth-modal')?.addEventListener('keydown', e => {
        if (e.key === 'Escape') closeAuthModal();
        if (e.key === 'Enter') {
            const activePanel = document.querySelector('.auth-tab-panel.active');
            const activeStep  = activePanel?.querySelector('.auth-step.active');
            if (!activeStep) return;
            if (activeStep.id === 'signup-creds-step') document.getElementById('signup-proceed-btn')?.click();
            if (activeStep.id === 'signup-profile-step') document.getElementById('signup-complete-btn')?.click();
            if (activeStep.id === 'login-creds-step')  document.getElementById('login-proceed-btn')?.click();
        }
    });
    document.getElementById('profile-location-modal')?.addEventListener('keydown', e => {
        if (e.key === 'Escape') closeProfileLocationModal();
    });

    // 11. Restore the secure server session and require login when there is none
    updateNavAuth();
    openAuthModal('login');
    restoreAuthSession();

    // Keep time-based greeting & clock live while page stays open
    setInterval(updateNavAuth, 30000);
    setInterval(checkSessionExpiry, 1000);
});
