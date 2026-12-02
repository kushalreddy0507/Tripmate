/* ==========================================================================
   TRIPMATE - Auth System (auth.js)
   Frontend-only: localStorage-based auth + simulated OTP bot
   Includes validation limits, OTP expiry, retry rate limits & state-city sync
   ========================================================================== */

// --- CONSTANTS & LIMITS ---
const TM_USER_KEY         = 'tm_user';
const TM_SESSION_KEY      = 'tm_session';
const TM_SESSION_DURATION_MS = 30 * 60 * 1000;
const TM_OTP_KEY          = 'tm_otp';
const TM_OTP_TARGET       = 'tm_otp_target';
const TM_OTP_TIMESTAMP    = 'tm_otp_timestamp';
const TM_OTP_ATTEMPTS_KEY = 'tm_otp_attempts';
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
    MAX_NAME_LENGTH: 50,
    MAX_OTP_ATTEMPTS: 3,
    OTP_EXPIRY_MS: 5 * 60 * 1000, // 5 minutes
    RESEND_COOLDOWN_SEC: 30
};

let resendTimerInterval = null;

// --- OTP UTILITIES ---
function generateOTP() {
    return String(Math.floor(100000 + Math.random() * 900000));
}

function saveOTP(otp, target) {
    sessionStorage.setItem(TM_OTP_KEY, otp);
    sessionStorage.setItem(TM_OTP_TARGET, target);
    sessionStorage.setItem(TM_OTP_TIMESTAMP, String(Date.now()));
    sessionStorage.setItem(TM_OTP_ATTEMPTS_KEY, '0');
}

function validateOTP(entered) {
    const storedOtp = sessionStorage.getItem(TM_OTP_KEY);
    const storedTimestamp = parseInt(sessionStorage.getItem(TM_OTP_TIMESTAMP) || '0', 10);
    const attempts = parseInt(sessionStorage.getItem(TM_OTP_ATTEMPTS_KEY) || '0', 10);

    // 1. Check if OTP is expired (5 min limit)
    if (!storedTimestamp || (Date.now() - storedTimestamp > LIMITS.OTP_EXPIRY_MS)) {
        return { valid: false, error: '⏳ OTP has expired (5 minute limit). Please resend a new OTP.' };
    }

    // 2. Check maximum retry attempts limit (3 attempts)
    if (attempts >= LIMITS.MAX_OTP_ATTEMPTS) {
        return { valid: false, error: '⛔ Maximum attempts exceeded. Please click Resend OTP for a new code.' };
    }

    // 3. Match check
    if (entered.trim() === storedOtp) {
        return { valid: true };
    } else {
        const nextAttempts = attempts + 1;
        sessionStorage.setItem(TM_OTP_ATTEMPTS_KEY, String(nextAttempts));
        const remaining = LIMITS.MAX_OTP_ATTEMPTS - nextAttempts;
        const msg = remaining > 0 
            ? `❌ Incorrect OTP. ${remaining} attempt${remaining === 1 ? '' : 's'} remaining.`
            : '⛔ Maximum attempts exceeded. Please request a new OTP.';
        return { valid: false, error: msg };
    }
}

// --- USER PERSISTENCE ---
function saveUser(profileObj) {
    localStorage.setItem(TM_USER_KEY, JSON.stringify(profileObj));
}

function loadUser() {
    const raw = localStorage.getItem(TM_USER_KEY);
    return raw ? JSON.parse(raw) : null;
}

function isLoggedIn() {
    const raw = localStorage.getItem(TM_SESSION_KEY);
    if (!raw) return false;

    try {
        const session = JSON.parse(raw);
        const loginAt = Number(session.loginAt);
        if (session.active !== true || !Number.isFinite(loginAt) || Date.now() - loginAt >= TM_SESSION_DURATION_MS) {
            localStorage.removeItem(TM_SESSION_KEY);
            return false;
        }
        return true;
    } catch {
        localStorage.removeItem(TM_SESSION_KEY);
        return false;
    }
}

function startSession() {
    localStorage.setItem(TM_SESSION_KEY, JSON.stringify({ active: true, loginAt: Date.now() }));
    applyHeroWallpaper({ shuffle: true, animate: true });
}

function logout() {
    localStorage.removeItem(TM_SESSION_KEY);
    updateNavAuth();
    openAuthModal('login');
    showToast('👋 You have been logged out.', 'info');
}

function checkSessionExpiry() {
    if (!localStorage.getItem(TM_SESSION_KEY) || isLoggedIn()) return;
    updateNavAuth();
    openAuthModal('login');
    showToast('Your 30-minute session has expired. Please log in again.', 'info');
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
    if (currentStep > 3) {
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
    document.querySelectorAll('#login-otp-step, #login-success-step, #signup-otp-step, #signup-profile-step, #signup-success-step')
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
    // Reset OTP boxes
    document.querySelectorAll('.otp-digit').forEach(inp => inp.value = '');
    // Reset step panels
    resetStepPanels();
    // Reset payment selection
    document.querySelectorAll('.payment-option').forEach(el => el.classList.remove('selected'));
    // Reset contact radio
    const phoneRadio = document.querySelector('input[name="contact-method"][value="phone"]');
    if (phoneRadio) phoneRadio.checked = true;
    toggleContactFields();
    // Clear temporary OTP state
    sessionStorage.removeItem(TM_OTP_KEY);
    sessionStorage.removeItem(TM_OTP_TARGET);
    sessionStorage.removeItem(TM_OTP_TIMESTAMP);
    sessionStorage.removeItem(TM_OTP_ATTEMPTS_KEY);
    // Hide bot bubbles
    document.querySelectorAll('.otp-bot-bubble').forEach(b => b.style.display = 'none');
    // Clear resend countdown
    if (resendTimerInterval) clearInterval(resendTimerInterval);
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

// --- OTP BOT BUBBLE RENDERER ---
function renderOTPBubble(channel, target, otp, panelType = 'signup') {
    const bubbleId = panelType === 'login' ? 'login-otp-bubble' : 'signup-otp-bubble';
    const bubble = document.getElementById(bubbleId);
    if (!bubble) return;
    const channelIcon = channel === 'email' ? '📧' : '📱';
    const channelLabel = channel === 'email' ? 'email' : 'phone number';

    bubble.style.display = 'block';
    bubble.innerHTML = `
        <div class="otp-bot-avatar"><i class="fa-solid fa-robot"></i></div>
        <div class="otp-bot-msg">
            <div class="otp-bot-sender">TripMate Bot <span class="otp-bot-badge">AI BOT</span></div>
            <div class="otp-bot-text">
                Hi there! ${channelIcon} I've sent a <strong>6-digit OTP verification code</strong> to your ${channelLabel} 
                <strong>${target}</strong>.<br><br>
                🔐 Your verification code is:
            </div>
            <div class="otp-code-display">${otp}</div>
            <div class="otp-bot-note">⏱️ Expires in <strong>5 minutes</strong>. Max <strong>3 attempts</strong> allowed.</div>
        </div>
    `;
    // Animate in
    bubble.style.opacity = '0';
    bubble.style.transform = 'translateY(10px)';
    setTimeout(() => {
        bubble.style.transition = 'opacity 0.4s ease, transform 0.4s ease';
        bubble.style.opacity = '1';
        bubble.style.transform = 'translateY(0)';
    }, 50);

    // Start 30s resend cooldown timer
    startResendCooldown();
}

function startResendCooldown() {
    const btns = document.querySelectorAll('.resend-otp-btn');
    let timeLeft = LIMITS.RESEND_COOLDOWN_SEC;
    btns.forEach(btn => {
        btn.disabled = true;
        btn.style.opacity = '0.5';
        btn.textContent = `Resend in ${timeLeft}s`;
    });

    if (resendTimerInterval) clearInterval(resendTimerInterval);
    resendTimerInterval = setInterval(() => {
        timeLeft--;
        if (timeLeft <= 0) {
            clearInterval(resendTimerInterval);
            btns.forEach(btn => {
                btn.disabled = false;
                btn.style.opacity = '1';
                btn.textContent = 'Resend OTP';
            });
        } else {
            btns.forEach(btn => {
                btn.textContent = `Resend in ${timeLeft}s`;
            });
        }
    }, 1000);
}

// --- OTP DIGIT INPUT NAVIGATION ---
function initOTPInputs() {
    const panels = ['login-otp-step', 'signup-otp-step'];
    panels.forEach(stepId => {
        const step = document.getElementById(stepId);
        if (!step) return;
        const digits = step.querySelectorAll('.otp-digit');
        digits.forEach((inp, i) => {
            inp.addEventListener('input', () => {
                inp.value = inp.value.replace(/\D/g, '').slice(-1);
                if (inp.value && i < digits.length - 1) digits[i + 1].focus();
            });
            inp.addEventListener('keydown', e => {
                if (e.key === 'Backspace' && !inp.value && i > 0) digits[i - 1].focus();
            });
            inp.addEventListener('paste', e => {
                e.preventDefault();
                const text = (e.clipboardData || window.clipboardData).getData('text').replace(/\D/g, '').slice(0, 6);
                digits.forEach((d, idx) => { d.value = text[idx] || ''; });
                if (digits[text.length - 1]) digits[text.length - 1].focus();
            });
        });
    });
}

function getEnteredOTP(panelId) {
    const container = document.getElementById(panelId);
    if (!container) return '';
    return Array.from(container.querySelectorAll('.otp-digit')).map(d => d.value).join('');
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
// =============================================================================
function handleSignupProceed() {
    clearError('signup-creds-error');
    const method = document.querySelector('input[name="contact-method"]:checked')?.value || 'phone';
    const phoneVal = document.getElementById('signup-phone')?.value.trim() || '';
    const emailVal = document.getElementById('signup-email')?.value.trim() || '';
    const pass = document.getElementById('signup-password')?.value || '';
    const pass2 = document.getElementById('signup-confirm-password')?.value || '';

    // Contact Limits
    if (method === 'phone') {
        if (!phoneVal) return showError('signup-creds-error', '❌ Please enter your mobile number.');
        if (!isValidPhone(phoneVal)) return showError('signup-creds-error', `❌ Phone must be exactly 10 digits starting with 6, 7, 8, or 9.`);
    }
    if (method === 'email') {
        if (!emailVal) return showError('signup-creds-error', '❌ Please enter your email address.');
        if (!isValidEmail(emailVal)) return showError('signup-creds-error', '❌ Please enter a valid email address (e.g. name@domain.com).');
    }

    // Password Limits
    if (pass.length < LIMITS.MIN_PASSWORD_LENGTH) {
        return showError('signup-creds-error', `❌ Password must be at least ${LIMITS.MIN_PASSWORD_LENGTH} characters.`);
    }
    if (pass.length > LIMITS.MAX_PASSWORD_LENGTH) {
        return showError('signup-creds-error', `❌ Password cannot exceed ${LIMITS.MAX_PASSWORD_LENGTH} characters.`);
    }
    if (pass !== pass2) {
        return showError('signup-creds-error', '❌ Passwords do not match. Please retype to confirm.');
    }

    // Check duplicate user
    const existing = loadUser();
    if (existing) {
        if (method === 'phone' && existing.phone === phoneVal) {
            return showError('signup-creds-error', '❌ This phone number is already registered. Please Login.');
        }
        if (method === 'email' && existing.email === emailVal) {
            return showError('signup-creds-error', '❌ This email is already registered. Please Login.');
        }
    }

    // Save temporary signup state
    const target = method === 'phone' ? phoneVal : emailVal;
    const otp = generateOTP();
    saveOTP(otp, target);
    sessionStorage.setItem('tm_signup_method', method);
    sessionStorage.setItem('tm_signup_phone', phoneVal);
    sessionStorage.setItem('tm_signup_email', emailVal);
    sessionStorage.setItem('tm_signup_pass', pass);

    // Transition to OTP step
    const panel = document.querySelector('[data-tab-panel="signup"]');
    if (!panel) return;
    panel.querySelectorAll('.auth-step').forEach(s => s.classList.remove('active'));
    const otpStep = document.getElementById('signup-otp-step');
    if (otpStep) otpStep.classList.add('active');
    setSignupProgress(2);

    // Render bot bubble
    renderOTPBubble(method, target, otp, 'signup');
    setTimeout(() => {
        const first = otpStep?.querySelector('.otp-digit');
        if (first) first.focus();
    }, 400);
}

function handleSignupVerifyOTP() {
    clearError('signup-otp-error');
    const entered = getEnteredOTP('signup-otp-step');
    if (entered.length < 6) return showError('signup-otp-error', '❌ Please enter all 6 digits of the OTP.');

    const res = validateOTP(entered);
    if (!res.valid) {
        document.querySelectorAll('#signup-otp-step .otp-digit').forEach(d => {
            d.value = '';
            d.classList.add('shake');
            setTimeout(() => d.classList.remove('shake'), 500);
        });
        return showError('signup-otp-error', res.error);
    }

    // Move to Profile step
    const panel = document.querySelector('[data-tab-panel="signup"]');
    panel?.querySelectorAll('.auth-step').forEach(s => s.classList.remove('active'));
    const profileStep = document.getElementById('signup-profile-step');
    if (profileStep) profileStep.classList.add('active');
    setSignupProgress(3);

    // Pre-populate known contact info
    const method = sessionStorage.getItem('tm_signup_method');
    if (method === 'phone') {
        const pfPhone = document.getElementById('profile-phone');
        if (pfPhone) pfPhone.value = sessionStorage.getItem('tm_signup_phone') || '';
    } else {
        const pfEmail = document.getElementById('profile-email');
        if (pfEmail) pfEmail.value = sessionStorage.getItem('tm_signup_email') || '';
    }
}

function handleSignupComplete() {
    clearError('signup-profile-error');
    const name   = document.getElementById('profile-name')?.value.trim() || '';
    const age    = parseInt(document.getElementById('profile-age')?.value || '0', 10);
    const phone  = document.getElementById('profile-phone')?.value.trim() || '';
    const email  = document.getElementById('profile-email')?.value.trim() || '';
    const selectedPayment = document.querySelector('.payment-option.selected');

    // Validation with limits
    if (!name || name.length < LIMITS.MIN_NAME_LENGTH) {
        return showError('signup-profile-error', `❌ Full name must be at least ${LIMITS.MIN_NAME_LENGTH} characters.`);
    }
    if (name.length > LIMITS.MAX_NAME_LENGTH) {
        return showError('signup-profile-error', `❌ Name cannot exceed ${LIMITS.MAX_NAME_LENGTH} characters.`);
    }
    if (isNaN(age) || age < LIMITS.MIN_AGE || age > LIMITS.MAX_AGE) {
        return showError('signup-profile-error', `❌ Age limit: must be between ${LIMITS.MIN_AGE} and ${LIMITS.MAX_AGE} years.`);
    }
    if (!isValidPhone(phone)) {
        return showError('signup-profile-error', '❌ Enter a valid 10-digit Indian mobile number.');
    }
    if (!isValidEmail(email)) {
        return showError('signup-profile-error', '❌ Enter a valid email address.');
    }
    if (!selectedPayment) {
        return showError('signup-profile-error', '❌ Please select your preferred payment method.');
    }

    const user = {
        name,
        age,
        phone,
        email,
        country: 'India',
        password: sessionStorage.getItem('tm_signup_pass'),
        paymentMethod: selectedPayment.dataset.method,
        createdAt: new Date().toISOString()
    };

    saveUser(user);
    startSession();

    const firstName = getFirstName(name);
    const { greeting, emoji } = getTimeGreeting();
    const timeStr = getFormattedTime();

    // Success Screen
    const panel = document.querySelector('[data-tab-panel="signup"]');
    panel?.querySelectorAll('.auth-step').forEach(s => s.classList.remove('active'));
    setSignupProgress(4);
    const successStep = document.getElementById('signup-success-step');
    if (successStep) {
        successStep.classList.add('active');
        const avatarEl = successStep.querySelector('.success-avatar');
        if (avatarEl) avatarEl.textContent = getUserInitials(name);
        const headingEl = document.getElementById('signup-success-heading');
        if (headingEl) {
            headingEl.innerHTML = `${escapeHTML(greeting)}, <span class="success-name">${escapeHTML(firstName)}</span>! 🎉`;
        }
        const metaEl = document.getElementById('signup-success-meta');
        if (metaEl) {
            metaEl.textContent = `${emoji} Account created at ${timeStr}. Start planning your next adventure!`;
        }
        const badgesEl = document.getElementById('signup-success-badges');
        if (badgesEl) {
            badgesEl.innerHTML = `
                <span><i class="fa-solid fa-shield-halved"></i> Verified</span>
                <span><i class="fa-solid fa-user-check"></i> Profile complete</span>
            `;
        }
    }

    updateNavAuth();
    showToast(`${emoji} ${greeting}, ${firstName}! Welcome to TripMate.`, 'success');

    // Cleanup session temporary data
    ['tm_signup_method', 'tm_signup_phone', 'tm_signup_email', 'tm_signup_pass', TM_OTP_KEY, TM_OTP_TARGET, TM_OTP_TIMESTAMP, TM_OTP_ATTEMPTS_KEY]
        .forEach(k => sessionStorage.removeItem(k));
}

// =============================================================================
// --- LOGIN FLOW ---
// =============================================================================
function handleLoginProceed() {
    clearError('login-creds-error');
    const identifier = document.getElementById('login-identifier')?.value.trim() || '';
    const pass = document.getElementById('login-password')?.value || '';

    if (!identifier) return showError('login-creds-error', '❌ Enter your phone number or email.');
    if (!pass) return showError('login-creds-error', '❌ Password is required.');

    const user = loadUser();
    if (!user) return showError('login-creds-error', '❌ No account found on this browser. Please Sign Up first.');

    const matchPhone = isValidPhone(identifier) && user.phone === identifier;
    const matchEmail = isValidEmail(identifier) && user.email.toLowerCase() === identifier.toLowerCase();

    if (!matchPhone && !matchEmail) {
        return showError('login-creds-error', '❌ Phone or email does not match any registered account.');
    }
    if (user.password !== pass) {
        return showError('login-creds-error', '❌ Incorrect password.');
    }

    // Generate & save OTP
    const target = matchPhone ? user.phone : user.email;
    const channel = matchPhone ? 'phone' : 'email';
    const otp = generateOTP();
    saveOTP(otp, target);

    // Transition to OTP step
    const panel = document.querySelector('[data-tab-panel="login"]');
    panel?.querySelectorAll('.auth-step').forEach(s => s.classList.remove('active'));
    const otpStep = document.getElementById('login-otp-step');
    if (otpStep) otpStep.classList.add('active');

    // Render bot bubble
    renderOTPBubble(channel, target, otp, 'login');
    setTimeout(() => {
        const first = otpStep?.querySelector('.otp-digit');
        if (first) first.focus();
    }, 400);
}

function handleLoginVerifyOTP() {
    clearError('login-otp-error');
    const entered = getEnteredOTP('login-otp-step');
    if (entered.length < 6) return showError('login-otp-error', '❌ Please enter all 6 digits.');

    const res = validateOTP(entered);
    if (!res.valid) {
        document.querySelectorAll('#login-otp-step .otp-digit').forEach(d => {
            d.value = '';
            d.classList.add('shake');
            setTimeout(() => d.classList.remove('shake'), 500);
        });
        return showError('login-otp-error', res.error);
    }

    startSession();
    const user = loadUser();
    const firstName = getFirstName(user?.name);
    const { greeting, emoji } = getTimeGreeting();
    const timeStr = getFormattedTime();

    // Success Screen
    const panel = document.querySelector('[data-tab-panel="login"]');
    panel?.querySelectorAll('.auth-step').forEach(s => s.classList.remove('active'));
    const successStep = document.getElementById('login-success-step');
    if (successStep) {
        successStep.classList.add('active');
        const avatarEl = successStep.querySelector('.success-avatar');
        if (avatarEl) avatarEl.textContent = getUserInitials(user?.name);
        const headingEl = document.getElementById('login-success-heading');
        if (headingEl) {
            headingEl.innerHTML = `${escapeHTML(greeting)}, <span class="success-name">${escapeHTML(firstName)}</span>! 🎉`;
        }
        const metaEl = document.getElementById('login-success-meta');
        if (metaEl) {
            metaEl.textContent = `${emoji} Signed in at ${timeStr}. You're all set to plan your next adventure.`;
        }
        const badgesEl = document.getElementById('login-success-badges');
        if (badgesEl) {
            badgesEl.innerHTML = `<span><i class="fa-solid fa-clock"></i> ${escapeHTML(timeStr)}</span>`;
        }
    }

    updateNavAuth();
    syncPlannerStartLocation(user?.state, user?.city);
    showToast(`${emoji} ${greeting}, ${firstName}!`, 'success');

    sessionStorage.removeItem(TM_OTP_KEY);
    sessionStorage.removeItem(TM_OTP_TARGET);
    sessionStorage.removeItem(TM_OTP_TIMESTAMP);
    sessionStorage.removeItem(TM_OTP_ATTEMPTS_KEY);
}

// --- RESEND OTP HANDLER ---
function handleResendOTP() {
    const target = sessionStorage.getItem(TM_OTP_TARGET);
    if (!target) {
        showToast('⚠️ Session expired. Please restart login/signup.', 'info');
        return;
    }
    const otp = generateOTP();
    saveOTP(otp, target);
    const channel = isValidEmail(target) ? 'email' : 'phone';

    const activePanel = document.querySelector('.auth-tab-panel.active')?.dataset.tabPanel || 'signup';
    renderOTPBubble(channel, target, otp, activePanel);

    // Clear digit inputs
    document.querySelectorAll('.otp-digit').forEach(d => d.value = '');
    clearError('login-otp-error');
    clearError('signup-otp-error');
    showToast('🔁 New OTP generated by TripMate Bot!', 'info');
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

function handleSaveProfileLocation() {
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
    saveUser(user);
    updateNavAuth();
    syncPlannerStartLocation(state, city, true);
    closeProfileLocationModal();
    showToast(`📍 Location updated to ${city}, ${state}!`, 'success');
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
    document.getElementById('signup-verify-otp-btn')?.addEventListener('click', handleSignupVerifyOTP);
    document.getElementById('signup-complete-btn')?.addEventListener('click', handleSignupComplete);
    document.getElementById('signup-done-btn')?.addEventListener('click', closeAuthModal);

    // 7. Login flow triggers
    document.getElementById('login-proceed-btn')?.addEventListener('click', handleLoginProceed);
    document.getElementById('login-verify-otp-btn')?.addEventListener('click', handleLoginVerifyOTP);
    document.getElementById('login-done-btn')?.addEventListener('click', closeAuthModal);

    // 8. Resend OTP buttons
    document.querySelectorAll('.resend-otp-btn').forEach(btn => {
        btn.addEventListener('click', handleResendOTP);
    });

    // 9. Payment method options
    document.querySelectorAll('.payment-option').forEach(opt => {
        opt.addEventListener('click', () => {
            document.querySelectorAll('.payment-option').forEach(o => o.classList.remove('selected'));
            opt.classList.add('selected');
        });
    });

    // 10. OTP 6-box input handling
    initOTPInputs();

    // 11. State & City database selectors (Logged-in Profile modal)
    bindStateCitySelectors('edit-profile-state', 'edit-profile-city', 'edit-location-hint');

    // 12. Enter key & Escape shortcuts
    document.getElementById('auth-modal')?.addEventListener('keydown', e => {
        if (e.key === 'Escape') closeAuthModal();
        if (e.key === 'Enter') {
            const activePanel = document.querySelector('.auth-tab-panel.active');
            const activeStep  = activePanel?.querySelector('.auth-step.active');
            if (!activeStep) return;
            if (activeStep.id === 'signup-creds-step') document.getElementById('signup-proceed-btn')?.click();
            if (activeStep.id === 'signup-otp-step')   document.getElementById('signup-verify-otp-btn')?.click();
            if (activeStep.id === 'signup-profile-step') document.getElementById('signup-complete-btn')?.click();
            if (activeStep.id === 'login-creds-step')  document.getElementById('login-proceed-btn')?.click();
            if (activeStep.id === 'login-otp-step')    document.getElementById('login-verify-otp-btn')?.click();
        }
    });
    document.getElementById('profile-location-modal')?.addEventListener('keydown', e => {
        if (e.key === 'Escape') closeProfileLocationModal();
    });

    // 13. Sync Navbar, Hero Greeting & Planner start location on startup
    updateNavAuth();
    if (isLoggedIn()) {
        const user = loadUser();
        syncPlannerStartLocation(user?.state, user?.city);
    } else {
        openAuthModal('login');
    }

    // Keep time-based greeting & clock live while page stays open
    setInterval(updateNavAuth, 30000);
    setInterval(checkSessionExpiry, 1000);
});
