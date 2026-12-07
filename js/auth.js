// Clair — js/auth.js: Authentication (Google OAuth + Email/Password via Supabase Auth)
// & Cloud Sync Engine (Local-First SQLite <-> Supabase PostgreSQL).
// Loaded before boot.js by index.html.

const ClairAuth = (() => {
  const SESSION_KEY = 'clair_auth_session';
  const GUEST_KEY = 'clair_auth_guest';
  const GUEST_BANNER_DISMISSED_KEY = 'clair_guest_banner_dismissed';
  const OVERRIDE_CFG_KEY = 'clair_supabase_override';
  const OWNER_KEY = 'clair_active_owner_id';

  let session = null;   // { access_token, refresh_token, expires_at, user, provider }
  let profile = null;   // row from public.profiles
  let guestMode = false;
  let bannerDismissed = false;
  let authScreenMode = 'signin'; // 'signin' | 'signup' | 'forgot' | 'preparing'
  let authBusy = false;
  let authError = '';
  let authNotice = '';
  let prepStep = 1; // 1: verified, 2: syncing, 3: building dashboard
  let prepDetail = 'Connecting to your Supabase workspace…';
  let prepPct = 20;
  let dropdownOpen = false;
  let refreshPromise = null;
  let initPromise = null;

  // ── Storage abstraction (chrome.storage.local with localStorage fallback) ──
  const hasChromeStorage = () => typeof chrome !== 'undefined' && !!(chrome.storage && chrome.storage.local);

  const kvGet = async (keys) => {
    if (hasChromeStorage()) return await chrome.storage.local.get(keys);
    const out = {};
    (Array.isArray(keys) ? keys : [keys]).forEach(k => {
      try {
        const raw = localStorage.getItem(k);
        if (raw !== null) out[k] = JSON.parse(raw);
      } catch (e) { /* ignore */ }
    });
    return out;
  };

  const kvSet = async (obj) => {
    if (hasChromeStorage()) { await chrome.storage.local.set(obj); return; }
    Object.entries(obj).forEach(([k, v]) => {
      try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* ignore */ }
    });
  };

  const kvRemove = async (keys) => {
    if (hasChromeStorage()) { await chrome.storage.local.remove(keys); return; }
    (Array.isArray(keys) ? keys : [keys]).forEach(k => {
      try { localStorage.removeItem(k); } catch (e) { /* ignore */ }
    });
  };

  // ── Supabase Config Resolution ──
  let cachedOverride = null;
  const loadOverrideCfg = async () => {
    const res = await kvGet([OVERRIDE_CFG_KEY]);
    cachedOverride = res[OVERRIDE_CFG_KEY] || null;
    return cachedOverride;
  };

  const getConfig = () => {
    const fileCfg = (typeof CLAIR_SUPABASE_CONFIG !== 'undefined' && CLAIR_SUPABASE_CONFIG) ? CLAIR_SUPABASE_CONFIG : {};
    const url = String(fileCfg.url || (cachedOverride && cachedOverride.url) || '').trim().replace(/\/+$/, '');
    const anonKey = String(fileCfg.anonKey || (cachedOverride && cachedOverride.anonKey) || '').trim();
    return { url, anonKey, fromFile: Boolean(fileCfg.url && fileCfg.anonKey) };
  };

  const isConfigured = () => {
    const { url, anonKey } = getConfig();
    return /^https?:\/\//i.test(url) && anonKey.length > 10;
  };

  const saveOverrideConfig = async (url, anonKey) => {
    const cleanUrl = String(url || '').trim().replace(/\/+$/, '');
    const cleanKey = String(anonKey || '').trim();
    if (!cleanUrl || !cleanKey) {
      cachedOverride = null;
      await kvRemove([OVERRIDE_CFG_KEY]);
      return;
    }
    cachedOverride = { url: cleanUrl, anonKey: cleanKey };
    await kvSet({ [OVERRIDE_CFG_KEY]: cachedOverride });
  };

  const getExtensionRedirectUrl = () => {
    if (typeof chrome !== 'undefined' && chrome.identity && typeof chrome.identity.getRedirectURL === 'function') {
      return chrome.identity.getRedirectURL('supabase');
    }
    return `${window.location.origin}/auth-callback`;
  };

  // ── PKCE Utilities ──
  const base64Url = (bytes) => {
    let str = '';
    bytes.forEach(b => { str += String.fromCharCode(b); });
    return btoa(str).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  };

  const generatePkcePair = async () => {
    const rand = new Uint8Array(48);
    crypto.getRandomValues(rand);
    const verifier = base64Url(rand);
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier));
    const challenge = base64Url(new Uint8Array(digest));
    return { verifier, challenge };
  };

  // ── Session & Profile Persistence ──
  const normalizeSession = (raw, providerHint = '') => {
    if (!raw || !raw.access_token) return null;
    const expiresAt = raw.expires_at
      ? Number(raw.expires_at)
      : Math.floor(Date.now() / 1000) + Number(raw.expires_in || 3600);
    const u = raw.user || {};
    const provider = providerHint ||
      (u.app_metadata && u.app_metadata.provider) ||
      (raw.provider) ||
      'email';
    return {
      access_token: raw.access_token,
      refresh_token: raw.refresh_token || '',
      expires_at: expiresAt,
      provider,
      user: u
    };
  };

  const persistSession = async (nextSession) => {
    session = nextSession;
    if (nextSession) {
      guestMode = false;
      await kvSet({ [SESSION_KEY]: nextSession, [GUEST_KEY]: false });
    } else {
      await kvRemove([SESSION_KEY]);
    }
  };

  // ── HTTP Helpers ──
  const parseErrorMsg = (payload, fallback = 'Authentication request failed') => {
    if (!payload) return fallback;
    if (typeof payload === 'string') return payload;
    return payload.error_description || payload.msg || payload.message || payload.error || fallback;
  };

  const fetchWithTimeout = async (url, options = {}, timeoutMs = 25000) => {
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;
    try {
      return await fetch(url, controller ? { ...options, signal: controller.signal } : options);
    } catch (e) {
      if (e && e.name === 'AbortError') {
        throw new Error('Request timed out connecting to Supabase.');
      }
      throw e;
    } finally {
      if (timer) clearTimeout(timer);
    }
  };

  const authFetch = async (path, { method = 'GET', body = null, token = '' } = {}) => {
    const { url, anonKey } = getConfig();
    if (!url || !anonKey) throw new Error('Supabase is not configured. Add your Project URL and Anon Key in supabase-config.js.');
    const headers = { apikey: anonKey, 'Content-Type': 'application/json' };
    if (token) headers.Authorization = `Bearer ${token}`;
    const res = await fetchWithTimeout(`${url}${path}`, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined
    });
    let data = null;
    try { data = await res.json(); } catch (e) { /* empty body */ }
    if (!res.ok) {
      const err = new Error(parseErrorMsg(data, `Request failed (${res.status})`));
      err.status = res.status;
      err.data = data;
      throw err;
    }
    return data;
  };

  const refreshSession = async () => {
    if (refreshPromise) return refreshPromise;
    refreshPromise = (async () => {
      if (!session || !session.refresh_token || !isConfigured()) return null;
      try {
        const data = await authFetch('/auth/v1/token?grant_type=refresh_token', {
          method: 'POST',
          body: { refresh_token: session.refresh_token }
        });
        const next = normalizeSession(data, session.provider);
        await persistSession(next);
        return next;
      } catch (e) {
        console.warn('ClairAuth refresh failed:', e);
        if (e.status === 400 || e.status === 401) {
          // Refresh token expired or revoked -> clear session safely without deleting local SQLite data
          await persistSession(null);
          profile = null;
          renderTopbarAccount();
          renderGuestBanner();
        }
        return null;
      } finally {
        refreshPromise = null;
      }
    })();
    return refreshPromise;
  };

  const getValidAccessToken = async () => {
    if (!session || !session.access_token) return null;
    const nowSec = Math.floor(Date.now() / 1000);
    if (session.expires_at && session.expires_at - nowSec < 90) {
      const refreshed = await refreshSession();
      return refreshed ? refreshed.access_token : null;
    }
    return session.access_token;
  };

  const restFetch = async (path, { method = 'GET', body = null, headers = {}, retryAuth = true, timeoutMs = 25000 } = {}) => {
    const { url, anonKey } = getConfig();
    const token = await getValidAccessToken();
    if (!url || !anonKey || !token) {
      const err = new Error('Not signed in');
      err.status = 401;
      throw err;
    }
    const res = await fetchWithTimeout(`${url}/rest/v1${path}`, {
      method,
      headers: {
        apikey: anonKey,
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
        ...headers
      },
      body: body != null ? JSON.stringify(body) : undefined
    }, timeoutMs);
    if (res.status === 401 && retryAuth) {
      const refreshed = await refreshSession();
      if (refreshed) return restFetch(path, { method, body, headers, retryAuth: false });
    }
    let data = null;
    const text = await res.text();
    if (text) {
      try { data = JSON.parse(text); } catch (e) { data = text; }
    }
    if (!res.ok) {
      const err = new Error(parseErrorMsg(data, `Database request failed (${res.status})`));
      err.status = res.status;
      throw err;
    }
    return data;
  };

  // ── Fetch / Ensure User Profile Row ──
  const fetchOrCreateProfile = async () => {
    if (!session || !session.user || !session.user.id || !isConfigured()) return null;
    try {
      const rows = await restFetch(`/profiles?id=eq.${encodeURIComponent(session.user.id)}&select=*`);
      if (Array.isArray(rows) && rows.length) {
        profile = rows[0];
        return profile;
      }
      // Fallback insert if trigger didn't run
      const u = session.user;
      const meta = u.user_metadata || {};
      const row = {
        id: u.id,
        email: u.email || '',
        full_name: meta.full_name || meta.name || (u.email ? u.email.split('@')[0] : 'Clair User'),
        avatar_url: meta.avatar_url || meta.picture || null
      };
      const inserted = await restFetch('/profiles', {
        method: 'POST',
        headers: { Prefer: 'resolution=merge-duplicates,return=representation' },
        body: row
      });
      profile = Array.isArray(inserted) && inserted[0] ? inserted[0] : row;
      return profile;
    } catch (e) {
      console.warn('Could not load profile row:', e);
      return null;
    }
  };

  const ensureOwnerIsolation = async (newUserId) => {
    if (!newUserId) return;
    const stored = await kvGet([OWNER_KEY]);
    const prevOwner = stored[OWNER_KEY] || '';
    if (prevOwner && prevOwner !== newUserId && typeof ClairSync !== 'undefined' && typeof ClairSync.clearLocalWorkspace === 'function') {
      await ClairSync.clearLocalWorkspace();
    }
    await kvSet({ [OWNER_KEY]: newUserId });
  };

  // ── Sign In Flows ──
  const finishLogin = async (rawSession, providerHint) => {
    const next = normalizeSession(rawSession, providerHint);
    if (!next) throw new Error('Authentication did not return a valid session token.');
    await persistSession(next);
    await ensureOwnerIsolation(next.user && next.user.id);

    // Immediately show animated workspace preparation view so user never sees an empty dashboard flash
    showAuthScreen('preparing');
    setPrepProgress('Loading your profile…', 25, 1);

    await fetchOrCreateProfile();
    renderTopbarAccount();
    renderGuestBanner();
    setPrepProgress('Downloading your projects, tasks & test cases…', 45, 2);

    let syncedOk = true;
    if (typeof ClairSync !== 'undefined') {
      syncedOk = await ClairSync.onLogin();
    }

    setPrepProgress('Building your local dashboard…', 90, 3);
    if (typeof applyModuleVisibility === 'function') applyModuleVisibility();
    const targetView = (state.defaultView && document.querySelector(`.nav-item[data-view="${state.defaultView}"]`))
      ? state.defaultView
      : (state.view || 'dashboard');
    if (typeof setView === 'function') {
      setView(targetView);
    } else if (typeof render === 'function') {
      render();
    }

    setPrepProgress(syncedOk ? 'Dashboard ready!' : 'Opened local workspace', 100, 3);
    await new Promise(r => setTimeout(r, 220));
    hideAuthScreen();
    showToast(`Signed in as ${getDisplayName()}`, 'success');
    if (typeof ClairTour !== 'undefined') ClairTour.maybeStartFirstTime();
  };

  const signInWithGoogle = async () => {
    if (!isConfigured()) throw new Error('Supabase is not configured yet. Add your Project URL & Anon Key in supabase-config.js.');
    if (typeof chrome === 'undefined' || !chrome.identity || typeof chrome.identity.launchWebAuthFlow !== 'function') {
      throw new Error('Google Sign-In requires Chrome Extension identity permission. Reload the extension in chrome://extensions and try again.');
    }

    const { url } = getConfig();
    const redirectUrl = getExtensionRedirectUrl();
    const { verifier, challenge } = await generatePkcePair();
    const authUrl = `${url}/auth/v1/authorize?provider=google` +
      `&redirect_to=${encodeURIComponent(redirectUrl)}` +
      `&code_challenge=${encodeURIComponent(challenge)}` +
      `&code_challenge_method=s256` +
      `&prompt=select_account`;

    const callbackUrl = await new Promise((resolve, reject) => {
      chrome.identity.launchWebAuthFlow({ url: authUrl, interactive: true }, (respUrl) => {
        if (chrome.runtime.lastError) {
          return reject(new Error(chrome.runtime.lastError.message || 'Google sign-in was cancelled.'));
        }
        if (!respUrl) return reject(new Error('Google sign-in was cancelled.'));
        resolve(respUrl);
      });
    });

    const parsed = new URL(callbackUrl);
    const errParam = parsed.searchParams.get('error_description') || parsed.searchParams.get('error');
    if (errParam) throw new Error(decodeURIComponent(errParam));

    const code = parsed.searchParams.get('code');
    if (code) {
      const tokenResp = await authFetch('/auth/v1/token?grant_type=pkce', {
        method: 'POST',
        body: { auth_code: code, code_verifier: verifier }
      });
      await finishLogin(tokenResp, 'google');
      return;
    }

    // Fallback: Implicit fragment (#access_token=...&refresh_token=...)
    const hashParams = new URLSearchParams((parsed.hash || '').replace(/^#/, ''));
    const hashErr = hashParams.get('error_description') || hashParams.get('error');
    if (hashErr) throw new Error(decodeURIComponent(hashErr));
    const accessToken = hashParams.get('access_token');
    if (!accessToken) throw new Error('No authorization code or token received from Google.');
    const user = await authFetch('/auth/v1/user', { token: accessToken });
    await finishLogin({
      access_token: accessToken,
      refresh_token: hashParams.get('refresh_token') || '',
      expires_in: Number(hashParams.get('expires_in') || 3600),
      user
    }, 'google');
  };

  const signInWithEmail = async (email, password) => {
    if (!isConfigured()) throw new Error('Supabase is not configured yet. Add your credentials in supabase-config.js.');
    const data = await authFetch('/auth/v1/token?grant_type=password', {
      method: 'POST',
      body: { email: String(email || '').trim(), password }
    });
    await finishLogin(data, 'email');
  };

  const signUpWithEmail = async ({ email, password, fullName }) => {
    if (!isConfigured()) throw new Error('Supabase is not configured yet. Add your credentials in supabase-config.js.');
    const cleanEmail = String(email || '').trim();
    const cleanName = String(fullName || '').trim();
    const data = await authFetch('/auth/v1/signup', {
      method: 'POST',
      body: {
        email: cleanEmail,
        password,
        data: cleanName ? { full_name: cleanName } : {}
      }
    });
    if (data && data.access_token) {
      await finishLogin(data, 'email');
      return { confirmed: true };
    }
    return { confirmed: false, email: cleanEmail };
  };

  const sendPasswordReset = async (email) => {
    if (!isConfigured()) throw new Error('Supabase is not configured yet.');
    await authFetch('/auth/v1/recover', {
      method: 'POST',
      body: { email: String(email || '').trim() }
    });
  };

  const continueAsGuest = async () => {
    guestMode = true;
    await kvSet({ [GUEST_KEY]: true });
    hideAuthScreen();
    renderTopbarAccount();
    renderGuestBanner();
    if (typeof ClairTour !== 'undefined') ClairTour.maybeStartFirstTime();
  };

  const signOut = async () => {
    const oldToken = session && session.access_token;
    dropdownOpen = false;
    await persistSession(null);
    profile = null;
    await kvRemove([OWNER_KEY]);
    guestMode = false;
    await kvSet({ [GUEST_KEY]: false });
    if (typeof ClairSync !== 'undefined') {
      ClairSync.resetStateOnSignOut();
    }
    renderTopbarAccount();
    renderGuestBanner();
    showAuthScreen('signin');

    if (typeof ClairSync !== 'undefined' && typeof ClairSync.clearLocalWorkspace === 'function') {
      await ClairSync.clearLocalWorkspace();
    }
    if (typeof render === 'function') render();
    showToast('Signed out. Local workspace cleared for account privacy.');

    if (oldToken && isConfigured()) {
      authFetch('/auth/v1/logout', { method: 'POST', token: oldToken }).catch(() => {});
    }
  };

  // ── Getters ──
  const isSignedIn = () => !!(session && session.access_token && session.user);
  const getUser = () => (session && session.user) || null;
  const getProfile = () => profile;
  const getDisplayName = () => {
    const u = getUser();
    if (!u) return 'Guest';
    const meta = u.user_metadata || {};
    return (profile && profile.full_name) || meta.full_name || meta.name || (u.email ? u.email.split('@')[0] : 'User');
  };
  const getEmail = () => (getUser() && getUser().email) || (profile && profile.email) || '';
  const getAvatarUrl = () => {
    const u = getUser();
    const meta = (u && u.user_metadata) || {};
    return (profile && profile.avatar_url) || meta.avatar_url || meta.picture || '';
  };
  const getPlan = () => (profile && profile.plan) || 'free';
  const getProvider = () => (session && session.provider) || 'email';

  // ── Auth Screen UI ──
  const showAuthScreen = (mode = 'signin') => {
    authScreenMode = mode || 'signin';
    authBusy = false;
    authError = '';
    authNotice = '';
    dropdownOpen = false;
    if (authScreenMode === 'preparing') {
      prepStep = 1;
      prepDetail = 'Connecting to your Supabase workspace…';
      prepPct = 20;
    }
    let el = document.getElementById('authScreen');
    if (!el) {
      el = document.createElement('div');
      el.id = 'authScreen';
      el.className = 'auth-overlay';
      document.body.appendChild(el);
    }
    el.classList.remove('leaving');
    renderAuthScreen();
    el.classList.add('show');
  };

  const setPrepProgress = (detail, pct = null, step = null) => {
    if (detail) prepDetail = detail;
    if (typeof pct === 'number') prepPct = Math.max(5, Math.min(100, pct));
    if (typeof step === 'number') prepStep = step;
    if (authScreenMode !== 'preparing') return;
    const detEl = document.getElementById('authPrepDetail');
    const fillEl = document.getElementById('authPrepFill');
    const pctEl = document.getElementById('authPrepPct');
    if (detEl) detEl.textContent = prepDetail;
    if (fillEl) fillEl.style.width = `${prepPct}%`;
    if (pctEl) pctEl.textContent = `${Math.round(prepPct)}%`;
    for (let s = 1; s <= 3; s++) {
      const stepEl = document.getElementById(`authPrepStep${s}`);
      if (!stepEl) continue;
      stepEl.classList.toggle('done', s < prepStep || prepPct >= 100);
      stepEl.classList.toggle('active', s === prepStep && prepPct < 100);
    }
  };

  const hideAuthScreen = () => {
    const el = document.getElementById('authScreen');
    if (!el) return;
    el.classList.remove('show', 'leaving');
    if (authScreenMode === 'preparing') authScreenMode = 'signin';
  };

  const renderAuthScreen = () => {
    const el = document.getElementById('authScreen');
    if (!el) return;
    if (authScreenMode === 'preparing') {
      const name = getDisplayName();
      const avatar = getAvatarUrl();
      const initials = name.split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0].toUpperCase()).join('') || 'U';
      const stepClass = (n) => (n < prepStep || prepPct >= 100) ? 'done' : (n === prepStep ? 'active' : '');
      el.innerHTML = `
        <div class="auth-prep-shell" role="status" aria-live="polite" aria-label="Preparing your dashboard">
          <div class="auth-prep-visual" aria-hidden="true">
            <div class="auth-prep-orbit"></div>
            <div class="auth-prep-ring"></div>
            <div class="auth-prep-core">
              <svg viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path d="M20.5 10.7A7.5 7.5 0 1 0 20.5 21.3" stroke="#ffffff" stroke-width="3.2" stroke-linecap="round"/>
                <path d="M22.2 12.1Q22.2 16 26.1 16Q22.2 16 22.2 19.9Q22.2 16 18.3 16Q22.2 16 22.2 12.1Z" fill="#ffffff"/>
              </svg>
            </div>
          </div>

          <div class="auth-prep-user">
            ${avatar
              ? `<img class="auth-prep-avatar" src="${escapeHtml(avatar)}" alt="${escapeHtml(name)}" referrerpolicy="no-referrer" />`
              : `<span class="auth-prep-initials">${escapeHtml(initials)}</span>`}
            <span>Welcome back, <strong>${escapeHtml(name)}</strong></span>
          </div>

          <h2 class="auth-prep-title">Preparing your dashboard…</h2>
          <p class="auth-prep-sub" id="authPrepDetail">${escapeHtml(prepDetail)}</p>

          <div class="auth-prep-bar-wrap">
            <div class="auth-prep-bar">
              <div class="auth-prep-fill" id="authPrepFill" style="width:${Math.round(prepPct)}%;"></div>
            </div>
            <span class="auth-prep-pct" id="authPrepPct">${Math.round(prepPct)}%</span>
          </div>

          <div class="auth-prep-steps">
            <div class="auth-prep-step ${stepClass(1)}" id="authPrepStep1">
              <span class="aps-dot"></span>
              <span>Account authenticated &amp; profile loaded</span>
            </div>
            <div class="auth-prep-step ${stepClass(2)}" id="authPrepStep2">
              <span class="aps-dot"></span>
              <span>Syncing projects, tasks, releases &amp; test cases</span>
            </div>
            <div class="auth-prep-step ${stepClass(3)}" id="authPrepStep3">
              <span class="aps-dot"></span>
              <span>Finalizing SQLite database &amp; dashboard view</span>
            </div>
          </div>
        </div>`;
      return;
    }

    const configured = isConfigured();
    const isSignup = authScreenMode === 'signup';
    const isForgot = authScreenMode === 'forgot';

    el.innerHTML = `
      <div class="auth-shell" role="dialog" aria-modal="true" aria-label="Sign in to Clair">
        <div class="auth-brand-pane">
          <div class="auth-brand-top">
            <div class="auth-brand-logo">
              <div class="logo-mark" aria-hidden="true">
                <svg viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg">
                  <path d="M20.5 10.7A7.5 7.5 0 1 0 20.5 21.3" stroke="#ffffff" stroke-width="3.2" stroke-linecap="round"/>
                  <path d="M22.2 12.1Q22.2 16 26.1 16Q22.2 16 22.2 19.9Q22.2 16 18.3 16Q22.2 16 22.2 12.1Z" fill="#ffffff"/>
                </svg>
              </div>
              <span class="auth-brand-name">Clair</span>
            </div>
            <h1 class="auth-brand-headline">Your local-first engineering &amp; release command center.</h1>
            <p class="auth-brand-sub">Keep blazing-fast 0ms browser speed while safely syncing projects, tasks, release checklists, and Jira workflows across all your devices.</p>
          </div>
          <div class="auth-highlights">
            <div class="auth-hl-item">
              <span class="auth-hl-ico"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="20 6 9 17 4 12"/></svg></span>
              <div><strong>Instant Multi-Device Sync</strong><span>Sign in on any Chrome browser to keep your projects &amp; releases backed up.</span></div>
            </div>
            <div class="auth-hl-item">
              <span class="auth-hl-ico"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2L2 12l10 10 10-10L12 2z"/></svg></span>
              <div><strong>Jira QA &amp; Release Sync</strong><span>Auto-synced Work Items, Ready-for-QA checklists, and 30s live updates.</span></div>
            </div>
            <div class="auth-hl-item">
              <span class="auth-hl-ico"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0110 0v4"/></svg></span>
              <div><strong>Offline-First Privacy</strong><span>Works 100% offline with local SQLite; syncs automatically when connected.</span></div>
            </div>
          </div>
        </div>

        <div class="auth-form-pane">
          <div class="auth-card-head">
            <h2>${isForgot ? 'Reset your password' : isSignup ? 'Create your Clair account' : 'Welcome back'}</h2>
            <p>${isForgot ? 'Enter your email to receive a password recovery link.' : isSignup ? 'Back up your workspace and sync across machines.' : 'Sign in to access your synced projects &amp; releases.'}</p>
          </div>

          ${!configured ? `
            <div class="auth-alert warn">
              <strong>Supabase setup required:</strong> Paste your Project URL and Anon Key into <code>supabase-config.js</code> (or open Settings → Account) to enable sign-in, or continue as Guest below.
            </div>
          ` : ''}

          ${authError ? `<div class="auth-alert error">${escapeHtml(authError)}</div>` : ''}
          ${authNotice ? `<div class="auth-alert success">${escapeHtml(authNotice)}</div>` : ''}

          ${!isForgot ? `
            <button type="button" class="auth-google-btn" id="authGoogleBtn" ${authBusy ? 'disabled' : ''}>
              <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
                <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"/>
                <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"/>
                <path fill="#FBBC05" d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"/>
                <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"/>
              </svg>
              <span>${authBusy ? 'Connecting to Google…' : 'Continue with Google'}</span>
            </button>
            <div class="auth-divider"><span>or use email</span></div>
          ` : ''}

          <form id="authForm" class="auth-form">
            ${isSignup ? `
              <div class="auth-field">
                <label for="authFullName">Full Name</label>
                <input type="text" id="authFullName" placeholder="e.g. Dwip Pandya" autocomplete="name" ${authBusy ? 'disabled' : ''} />
              </div>
            ` : ''}
            <div class="auth-field">
              <label for="authEmail">Work or Personal Email</label>
              <input type="email" id="authEmail" placeholder="you@company.com" autocomplete="email" required ${authBusy ? 'disabled' : ''} />
            </div>
            ${!isForgot ? `
              <div class="auth-field">
                <div class="auth-label-row">
                  <label for="authPassword">Password</label>
                  ${!isSignup ? `<button type="button" class="auth-link-btn" data-auth-mode="forgot">Forgot password?</button>` : ''}
                </div>
                <input type="password" id="authPassword" placeholder="${isSignup ? 'Minimum 6 characters' : 'Enter your password'}" autocomplete="${isSignup ? 'new-password' : 'current-password'}" minlength="6" required ${authBusy ? 'disabled' : ''} />
              </div>
            ` : ''}
            <button type="submit" class="btn-primary auth-submit-btn" ${authBusy ? 'disabled' : ''}>
              ${authBusy ? 'Please wait…' : isForgot ? 'Send Reset Link' : isSignup ? 'Create Account' : 'Sign In'}
            </button>
          </form>

          <div class="auth-switch-row">
            ${isForgot
              ? `<button type="button" class="auth-link-btn" data-auth-mode="signin">← Back to Sign In</button>`
              : isSignup
                ? `Already have an account? <button type="button" class="auth-link-btn" data-auth-mode="signin">Sign in</button>`
                : `New to Clair? <button type="button" class="auth-link-btn" data-auth-mode="signup">Create an account</button>`}
          </div>

          <div class="auth-guest-row">
            <button type="button" class="btn-ghost auth-guest-btn" id="authGuestBtn" ${authBusy ? 'disabled' : ''}>
              Continue as Guest (Local-Only)
            </button>
            <span class="auth-guest-hint">Your local SQLite data stays on this browser. You can sign in anytime later.</span>
          </div>
        </div>
      </div>
    `;

    el.querySelector('#authGoogleBtn')?.addEventListener('click', async () => {
      authBusy = true; authError = ''; authNotice = ''; renderAuthScreen();
      try {
        await signInWithGoogle();
      } catch (e) {
        authError = e.message || 'Google sign-in failed.';
      } finally {
        authBusy = false;
        if (document.getElementById('authScreen')?.classList.contains('show')) renderAuthScreen();
      }
    });

    el.querySelectorAll('[data-auth-mode]').forEach(btn => {
      btn.addEventListener('click', () => {
        authScreenMode = btn.dataset.authMode;
        authError = ''; authNotice = '';
        renderAuthScreen();
      });
    });

    el.querySelector('#authGuestBtn')?.addEventListener('click', () => continueAsGuest());

    el.querySelector('#authForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const email = (el.querySelector('#authEmail')?.value || '').trim();
      const password = el.querySelector('#authPassword')?.value || '';
      const fullName = (el.querySelector('#authFullName')?.value || '').trim();
      authBusy = true; authError = ''; authNotice = ''; renderAuthScreen();
      try {
        if (authScreenMode === 'forgot') {
          await sendPasswordReset(email);
          authNotice = `Password reset email sent to ${email}. Check your inbox.`;
          authScreenMode = 'signin';
        } else if (authScreenMode === 'signup') {
          const r = await signUpWithEmail({ email, password, fullName });
          if (!r.confirmed) {
            authNotice = `Verification link sent to ${r.email}. Confirm your email, then sign in!`;
            authScreenMode = 'signin';
          }
        } else {
          await signInWithEmail(email, password);
        }
      } catch (err) {
        authError = err.message || 'Authentication failed.';
      } finally {
        authBusy = false;
        if (document.getElementById('authScreen')?.classList.contains('show')) {
          renderAuthScreen();
          const emailInp = document.getElementById('authEmail');
          if (emailInp && email) emailInp.value = email;
        }
      }
    });
  };

  // ── Topbar Account Pill & Dropdown ──
  const renderTopbarAccount = () => {
    const slot = document.getElementById('topbarAccountArea');
    if (!slot) return;

    if (!isSignedIn()) {
      slot.innerHTML = `
        <button type="button" class="topbar-btn topbar-signin-btn" id="topbarSignInBtn" title="Sign in with Google or Email to sync & back up">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M15 3h4a2 2 0 012 2v14a2 2 0 01-2 2h-4"/><polyline points="10 17 15 12 10 7"/><line x1="15" y1="12" x2="3" y2="12"/></svg>
          <span>Sign In</span>
        </button>`;
      slot.querySelector('#topbarSignInBtn')?.addEventListener('click', () => showAuthScreen('signin'));
      return;
    }

    const name = getDisplayName();
    const email = getEmail();
    const avatar = getAvatarUrl();
    const plan = getPlan();
    const initials = name.split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0].toUpperCase()).join('') || 'U';
    const syncStatus = typeof ClairSync !== 'undefined' ? ClairSync.getStatus() : { state: 'idle', label: 'Ready' };

    slot.innerHTML = `
      <div class="topbar-acct-wrap">
        <button type="button" class="topbar-acct-btn" id="topbarAcctBtn" aria-expanded="${dropdownOpen}" title="${escapeHtml(email || name)}">
          ${avatar
            ? `<img class="topbar-acct-avatar" src="${escapeHtml(avatar)}" alt="${escapeHtml(name)}" referrerpolicy="no-referrer" />`
            : `<span class="topbar-acct-initials">${escapeHtml(initials)}</span>`}
          <span class="topbar-acct-name">${escapeHtml(name)}</span>
          <span class="topbar-plan-pill ${plan}">${escapeHtml(plan)}</span>
          <span class="topbar-sync-dot ${syncStatus.state}" title="Cloud sync: ${escapeHtml(syncStatus.label)}"></span>
        </button>
        ${dropdownOpen ? `
          <div class="topbar-acct-menu" role="menu">
            <div class="tam-head">
              <strong>${escapeHtml(name)}</strong>
              <span>${escapeHtml(email)}</span>
              <div class="tam-sync-row">
                <span class="topbar-sync-dot ${syncStatus.state}"></span>
                <span>${escapeHtml(syncStatus.label)}</span>
              </div>
            </div>
            <button type="button" class="tam-item" id="tamSyncNowBtn">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M23 4v6h-6M1 20v-6h6"/><path d="M3.51 9a9 9 0 0114.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0020.49 15"/></svg>
              <span>Sync Now</span>
            </button>
            <button type="button" class="tam-item" id="tamAccountSettingsBtn">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="8" r="4"/><path d="M4 20c0-4 3.6-7 8-7s8 3 8 7"/></svg>
              <span>Account &amp; Cloud Sync</span>
            </button>
            <div class="tam-sep"></div>
            <button type="button" class="tam-item danger" id="tamSignOutBtn">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>
              <span>Sign Out</span>
            </button>
          </div>
        ` : ''}
      </div>`;

    slot.querySelector('#topbarAcctBtn')?.addEventListener('click', (e) => {
      e.stopPropagation();
      dropdownOpen = !dropdownOpen;
      renderTopbarAccount();
    });
    slot.querySelector('#tamSyncNowBtn')?.addEventListener('click', async () => {
      dropdownOpen = false;
      renderTopbarAccount();
      if (typeof ClairSync !== 'undefined') await ClairSync.syncAll({ manual: true });
    });
    slot.querySelector('#tamAccountSettingsBtn')?.addEventListener('click', () => {
      dropdownOpen = false;
      renderTopbarAccount();
      state.settingsSection = 'account';
      if (typeof setView === 'function') setView('settings');
    });
    slot.querySelector('#tamSignOutBtn')?.addEventListener('click', () => signOut());
  };

  const renderGuestBanner = () => {
    const bar = document.getElementById('guestSyncBanner');
    if (!bar) return;
    if (isSignedIn() || bannerDismissed || !isConfigured()) {
      bar.style.display = 'none';
      bar.innerHTML = '';
      return;
    }
    bar.style.display = 'flex';
    bar.innerHTML = `
      <div class="guest-banner-text">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 10h-1.26A8 8 0 109 20h9a5 5 0 000-10z"/></svg>
        <span><strong>Guest Mode:</strong> Your workspace is saved locally on this browser only. Sign in to enable cloud backup &amp; sync.</span>
      </div>
      <div class="guest-banner-actions">
        <button type="button" class="btn-primary guest-banner-signin" id="guestBannerSignIn">Sign In with Google / Email</button>
        <button type="button" class="icon-btn guest-banner-close" id="guestBannerDismiss" title="Dismiss" aria-label="Dismiss banner">✕</button>
      </div>`;
    bar.querySelector('#guestBannerSignIn')?.addEventListener('click', () => showAuthScreen('signin'));
    bar.querySelector('#guestBannerDismiss')?.addEventListener('click', async () => {
      bannerDismissed = true;
      await kvSet({ [GUEST_BANNER_DISMISSED_KEY]: true });
      renderGuestBanner();
    });
  };

  document.addEventListener('click', (e) => {
    if (dropdownOpen && !e.target.closest('#topbarAccountArea')) {
      dropdownOpen = false;
      renderTopbarAccount();
    }
  });

  // ── Init on App Boot ──
  const init = async () => {
    if (initPromise) return initPromise;
    initPromise = (async () => {
      try {
        await loadOverrideCfg();
        const stored = await kvGet([SESSION_KEY, GUEST_KEY, GUEST_BANNER_DISMISSED_KEY]);
        session = normalizeSession(stored[SESSION_KEY]);
        guestMode = Boolean(stored[GUEST_KEY]);
        bannerDismissed = Boolean(stored[GUEST_BANNER_DISMISSED_KEY]);

        if (session && isConfigured()) {
          await ensureOwnerIsolation(session.user && session.user.id);
        } else if (!session && !guestMode) {
          // First visit or signed out: show Sign In / Onboarding page
          showAuthScreen('signin');
        }

        // Render account UI immediately before background network checks
        renderTopbarAccount();
        renderGuestBanner();

        if (session && isConfigured() && navigator.onLine) {
          Promise.resolve().then(async () => {
            try {
              const valid = await getValidAccessToken();
              if (valid) {
                await fetchOrCreateProfile();
                renderTopbarAccount();
              }
            } catch (e) { /* keep cached session offline/on slow network */ }
          });
        }
      } catch (e) {
        console.error('ClairAuth.init failed:', e);
        renderTopbarAccount();
        renderGuestBanner();
      }
      return { signedIn: isSignedIn(), guestMode };
    })();
    return initPromise;
  };

  return {
    init,
    isConfigured,
    getConfig,
    saveOverrideConfig,
    getExtensionRedirectUrl,
    isSignedIn,
    getUser,
    getProfile,
    getDisplayName,
    getEmail,
    getAvatarUrl,
    getPlan,
    getProvider,
    getValidAccessToken,
    ensureOwnerIsolation,
    restFetch,
    signInWithGoogle,
    signInWithEmail,
    signUpWithEmail,
    sendPasswordReset,
    continueAsGuest,
    signOut,
    showAuthScreen,
    setPrepProgress,
    hideAuthScreen,
    renderTopbarAccount,
    renderGuestBanner
  };
})();

// ─── Cloud Sync Engine (Local SQLite <-> Supabase PostgreSQL) ───
const ClairSync = (() => {
  const META_KEY = 'clair_sync_meta';
  const asStr = (v, fallback = null) => {
    if (v == null || v === '') return fallback;
    return typeof v === 'string' ? v : JSON.stringify(v);
  };
  const SYNC_TABLES = [
    { local: 'projects', remote: 'projects', extract: r => ({ name: asStr(r.name, ''), client_name: asStr(r.clientName), project_type: asStr(r.projectType, 'web'), overall_status: asStr(r.overallProjectStatus), jira_project_key: asStr(r.jira && r.jira.projectKey) }) },
    { local: 'developers', remote: 'developers', extract: r => ({ name: asStr(r.name, '') }) },
    { local: 'tasks', remote: 'tasks', extract: r => ({ title: asStr(r.title, ''), status: asStr(r.status, 'To-Do'), priority: asStr(r.priority, 'Medium'), start_date: asStr(r.startDate), end_date: asStr(r.endDate), completed_date: asStr(r.completedDate), is_auto_qa: !!r.autoQa }) },
    { local: 'tests', remote: 'insights', extract: r => ({ project_id: asStr(r.projectId), title: asStr(r.title, ''), type: asStr(r.type), status: asStr(r.status), assigned_status: asStr(r.assignedStatus) }) },
    { local: 'releases', remote: 'releases', extract: r => ({ name: asStr(r.name, ''), status: asStr(r.status, 'Draft'), release_date: asStr(r.releaseDate), manager_name: asStr(r.managerName), work_items: asStr(r.workItems) }) },
    { local: 'releasePoints', remote: 'release_points', extract: r => ({ title: asStr(r.title, ''), release_id: asStr(r.releaseId), release_type: asStr(r.releaseType, 'upcoming'), is_completed: !!r.isCompleted }) },
    { local: 'modules', remote: 'test_modules', extract: r => ({ project_id: asStr(r.projectId), name: asStr(r.name, '') }) },
    { local: 'testCases', remote: 'test_cases', extract: r => ({ project_id: asStr(r.projectId), module_id: asStr(r.moduleId), title: asStr(r.title || r.scenario), status: asStr(r.status, 'Untested'), priority: asStr(r.priority, 'Medium'), severity: asStr(r.severity), defect_id: asStr(r.defectId) }) },
    { local: 'noteFolders', remote: 'note_folders', extract: r => ({ project_id: asStr(r.projectId), parent_id: asStr(r.parentId), name: asStr(r.name, '') }) },
    { local: 'notes', remote: 'notes', extract: r => ({ project_id: asStr(r.projectId), folder_id: asStr(r.folderId), title: asStr(r.title, '') }) },
    { local: 'activity', remote: 'activity_logs', extract: r => ({ text: asStr(r.text), kind: asStr(r.kind) }) },
    { local: 'jiraQa', remote: 'jira_qa_state', extract: r => ({ kind: asStr(r.kind) }) }
  ];

  let autoSyncEnabled = true;
  let syncState = 'idle'; // 'idle' | 'syncing' | 'synced' | 'offline' | 'error'
  let syncProgress = '';
  let lastSyncAt = '';
  let lastError = '';
  let pushTimer = null;
  let syncInFlight = null;
  let syncEpoch = 0;
  let suppressingTrack = false;
  let meta = { lastSyncAt: '', syncedIdsByTable: {}, syncedHashesByTable: {}, pendingDeletes: {}, userId: '' };

  const hashRecord = (rec) => {
    const str = JSON.stringify(rec) || '';
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return `${str.length}:${(h >>> 0).toString(36)}`;
  };

  const loadMeta = async () => {
    const uid = (ClairAuth.getUser() || {}).id || '';
    const emptyMeta = () => ({ lastSyncAt: '', syncedIdsByTable: {}, syncedHashesByTable: {}, pendingDeletes: {}, userId: uid });
    if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
      const res = await chrome.storage.local.get(META_KEY);
      meta = res[META_KEY] || emptyMeta();
    } else {
      try { meta = JSON.parse(localStorage.getItem(META_KEY) || 'null') || emptyMeta(); }
      catch (e) { meta = emptyMeta(); }
    }
    if (!meta.syncedIdsByTable) meta.syncedIdsByTable = {};
    if (!meta.syncedHashesByTable) meta.syncedHashesByTable = {};
    if (!meta.pendingDeletes) meta.pendingDeletes = {};
    if (uid && meta.userId && meta.userId !== uid) {
      meta = emptyMeta();
    } else if (uid) {
      meta.userId = uid;
    }
    lastSyncAt = meta.lastSyncAt || '';
    return meta;
  };

  const saveMeta = async () => {
    if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
      await chrome.storage.local.set({ [META_KEY]: meta });
    } else {
      try { localStorage.setItem(META_KEY, JSON.stringify(meta)); } catch (e) { /* ignore */ }
    }
  };

  const setStatus = (st, detail = '') => {
    syncState = st;
    if (st === 'syncing') {
      syncProgress = detail || 'Syncing with cloud…';
      lastError = '';
      if (typeof ClairAuth.setPrepProgress === 'function') {
        ClairAuth.setPrepProgress(syncProgress);
      }
    } else if (st === 'error') {
      syncProgress = '';
      lastError = detail || 'Sync error';
    } else {
      syncProgress = '';
      lastError = '';
      if (st === 'synced') {
        lastSyncAt = new Date().toISOString();
        meta.lastSyncAt = lastSyncAt;
      }
    }
    ClairAuth.renderTopbarAccount();
    if (state.view === 'settings' && state.settingsSection === 'account') {
      const box = document.getElementById('accountSyncStatusBox');
      if (box) box.outerHTML = renderAccountSyncStatusCard();
    }
  };

  const getStatus = () => {
    if (!ClairAuth.isSignedIn()) return { state: 'idle', label: 'Local only' };
    if (typeof navigator !== 'undefined' && !navigator.onLine) return { state: 'offline', label: 'Offline (saved locally)' };
    if (syncState === 'syncing') return { state: 'syncing', label: syncProgress || 'Syncing with cloud…' };
    if (syncState === 'error') return { state: 'error', label: lastError || 'Sync paused (will retry)' };
    if (lastSyncAt) return { state: 'synced', label: `Synced ${typeof timeAgo === 'function' ? timeAgo(lastSyncAt) : 'recently'}` };
    return { state: 'idle', label: 'Connected to Supabase' };
  };

  const tsOf = (rec) => {
    const raw = (rec && (rec.updatedAt || rec.createdAt || rec.timestamp || rec.at)) || 0;
    const ms = typeof raw === 'number' ? raw : Date.parse(raw);
    return isNaN(ms) ? 0 : ms;
  };

  const isMockSeedOnly = () => {
    const ids = (state.projects || []).map(p => p.id);
    return ids.length === 0 || (ids.every(id => id === 'proj-clair' || id === 'proj-mobile') && (state.tasks || []).length === 0 && (state.releases || []).length === 0);
  };

  const clearLocalWorkspace = async () => {
    suppressingTrack = true;
    try {
      state.projects = [];
      state.tasks = [];
      state.tests = [];
      state.activity = [];
      state.developers = [];
      state.releases = [];
      state.testCases = [];
      state.modules = [];
      state.releasePoints = [];
      state.noteFolders = [];
      state.notes = [];
      state.jiraSync = [];
      state.jiraPending = [];
      state.jiraQa = [];
      state.overviewProjectId = null;
      state.activeNoteProjectId = null;
      state.activeNoteFolderId = null;
      state.activeNoteId = null;
      state.selectedTaskIds = new Set();

      meta = { lastSyncAt: '', syncedIdsByTable: {}, syncedHashesByTable: {}, pendingDeletes: {}, userId: '' };
      lastSyncAt = '';
      await saveMeta();

      if (typeof ClairDB !== 'undefined') {
        await ClairDB.setPref('db_initialized', 'true');
        await ClairDB.save({
          projects: [], tasks: [], tests: [], activity: [],
          developers: [], releases: [], testCases: [],
          modules: [], releasePoints: [], noteFolders: [], notes: [],
          jiraSync: [], jiraPending: [], jiraQa: []
        });
      }
      if (typeof updateStorageInfo === 'function') updateStorageInfo();
    } finally {
      suppressingTrack = false;
    }
  };

  const updateSyncedIdSnapshot = () => {
    if (!meta.syncedHashesByTable) meta.syncedHashesByTable = {};
    SYNC_TABLES.forEach(({ local }) => {
      const ids = [];
      const hashes = {};
      (state[local] || []).forEach((r, i) => {
        const id = String(r && r.id != null ? r.id : `${local}_${i}`);
        ids.push(id);
        hashes[id] = hashRecord(r);
      });
      meta.syncedIdsByTable[local] = ids;
      meta.syncedHashesByTable[local] = hashes;
    });
  };

  // Detect any locally deleted items compared to last-synced ID set
  const trackDeletionsAndSchedulePush = async () => {
    if (suppressingTrack || !ClairAuth.isSignedIn() || !ClairAuth.isConfigured()) return;
    await loadMeta();
    const nowIso = new Date().toISOString();
    SYNC_TABLES.forEach(({ local }) => {
      const curIds = new Set((state[local] || []).map((r, i) => String(r && r.id != null ? r.id : `${local}_${i}`)));
      const prevIds = meta.syncedIdsByTable[local] || [];
      if (!meta.pendingDeletes[local]) meta.pendingDeletes[local] = {};
      prevIds.forEach(oldId => {
        if (!curIds.has(oldId)) {
          meta.pendingDeletes[local][oldId] = nowIso;
        } else {
          delete meta.pendingDeletes[local][oldId];
        }
      });
    });
    await saveMeta();
    if (autoSyncEnabled) {
      clearTimeout(pushTimer);
      pushTimer = setTimeout(() => { syncAll({ mode: 'push' }); }, 1500);
    }
  };

  const pushPrefs = async (userId) => {
    const prefs = [
      { key: 'theme', value: state.theme || 'light' },
      { key: 'default_view', value: state.defaultView || 'dashboard' },
      { key: 'hidden_modules', value: state.hiddenModules || [] },
      { key: 'projects_view_mode', value: state.projectsViewMode || 'list' }
    ];
    if (typeof state.qaTemplates !== 'undefined') prefs.push({ key: 'qa_templates', value: state.qaTemplates });
    if (typeof state.notifySettings !== 'undefined') prefs.push({ key: 'notify_settings', value: state.notifySettings });

    const payload = prefs.map(p => ({ user_id: userId, key: p.key, value: p.value }));
    await ClairAuth.restFetch('/user_preferences?on_conflict=user_id,key', {
      method: 'POST',
      headers: { Prefer: 'resolution=merge-duplicates' },
      body: payload
    });
  };

  const pullAndApplyPrefs = async (userId) => {
    const rows = await ClairAuth.restFetch(`/user_preferences?user_id=eq.${encodeURIComponent(userId)}&select=key,value`);
    if (!Array.isArray(rows) || !rows.length) return;
    const map = Object.fromEntries(rows.map(r => [r.key, r.value]));
    if (map.theme) { state.theme = map.theme; applyTheme(map.theme); await ClairDB.setPref('theme', map.theme); }
    if (map.default_view) { state.defaultView = map.default_view; await ClairDB.setPref('default_view', map.default_view); }
    if (Array.isArray(map.hidden_modules)) { state.hiddenModules = map.hidden_modules; await ClairDB.setPref('hidden_modules', JSON.stringify(map.hidden_modules)); if (typeof applyModuleVisibility === 'function') applyModuleVisibility(); }
    if (map.projects_view_mode) { state.projectsViewMode = map.projects_view_mode; await ClairDB.setPref('projects_view_mode', map.projects_view_mode); }
  };

  const fetchAllRemoteRows = async (userId, remote) => {
    const PAGE = 1000;
    const all = [];
    for (let offset = 0; offset < 50000; offset += PAGE) {
      const page = await ClairAuth.restFetch(
        `/${remote}?user_id=eq.${encodeURIComponent(userId)}&order=seq.asc&select=id,seq,data,deleted_at,updated_at&limit=${PAGE}&offset=${offset}`
      );
      if (!Array.isArray(page) || !page.length) break;
      all.push(...page);
      if (page.length < PAGE) break;
    }
    return all;
  };

  const pushTable = async (userId, tblSpec, { remoteById = null, onlyChanged = false } = {}) => {
    const { local, remote, extract } = tblSpec;
    const arr = state[local] || [];
    const prevHashes = (meta.syncedHashesByTable && meta.syncedHashesByTable[local]) || {};

    // Deduplicate by ID so PostgreSQL ON CONFLICT (user_id, id) never fails on duplicate IDs in one batch
    const dedupMap = new Map();
    arr.forEach((rec, seq) => {
      const id = String(rec && rec.id != null ? rec.id : `${local}_${seq}`);
      dedupMap.set(id, { id, seq, rec, hash: hashRecord(rec) });
    });

    const dirtyEntries = [];
    for (const entry of dedupMap.values()) {
      if (remoteById) {
        const rr = remoteById.get(entry.id);
        const seqChanged = local === 'projects' && rr && Number(rr.seq) !== entry.seq;
        if (rr && !rr.deleted_at && rr.data && hashRecord(rr.data) === entry.hash && !seqChanged) {
          continue; // Remote Supabase row already matches byte-for-byte
        }
      } else if (onlyChanged && prevHashes[entry.id] === entry.hash) {
        continue; // Unchanged since last confirmed sync
      }
      dirtyEntries.push(entry);
    }

    const rows = dirtyEntries.map(({ id, seq, rec }) => ({
      user_id: userId,
      id,
      seq,
      ...(extract ? extract(rec) : {}),
      data: rec,
      deleted_at: null
    }));

    // Build byte-budgeted chunks (<= 240 KB per POST, max 40 rows) so large tasks/screenshots never hit payload limits or time out
    const MAX_CHUNK_BYTES = 240 * 1024;
    const MAX_CHUNK_ROWS = 40;
    let chunk = [];
    let chunkBytes = 0;
    let uploaded = 0;

    const flushChunk = async () => {
      if (!chunk.length || !ClairAuth.isSignedIn()) return;
      if (uploaded === 0) {
        setStatus('syncing', rows.length > MAX_CHUNK_ROWS ? `Uploading ${local} (0/${rows.length})…` : `Uploading ${local}…`);
      }
      await ClairAuth.restFetch(`/${remote}?on_conflict=user_id,id`, {
        method: 'POST',
        headers: { Prefer: 'resolution=merge-duplicates' },
        body: chunk,
        timeoutMs: 45000
      });
      uploaded += chunk.length;
      if (rows.length > MAX_CHUNK_ROWS) {
        setStatus('syncing', `Uploading ${local} (${uploaded}/${rows.length})…`);
      }
      chunk = [];
      chunkBytes = 0;
    };

    for (const row of rows) {
      if (!ClairAuth.isSignedIn()) return uploaded;
      const approxBytes = JSON.stringify(row).length + 4;
      if (chunk.length >= MAX_CHUNK_ROWS || (chunk.length > 0 && chunkBytes + approxBytes > MAX_CHUNK_BYTES)) {
        await flushChunk();
      }
      chunk.push(row);
      chunkBytes += approxBytes;
    }
    await flushChunk();

    // Push pending soft-deletes
    const delMap = (meta.pendingDeletes && meta.pendingDeletes[local]) || {};
    const delEntries = Object.entries(delMap);
    let deletedCount = 0;
    if (delEntries.length && ClairAuth.isSignedIn()) {
      const delPayload = delEntries.map(([id, deletedAt]) => ({
        user_id: userId,
        id,
        deleted_at: deletedAt || new Date().toISOString()
      }));
      for (let i = 0; i < delPayload.length; i += 100) {
        if (!ClairAuth.isSignedIn()) return uploaded + deletedCount;
        await ClairAuth.restFetch(`/${remote}?on_conflict=user_id,id`, {
          method: 'POST',
          headers: { Prefer: 'resolution=merge-duplicates' },
          body: delPayload.slice(i, i + 100)
        });
      }
      deletedCount = delEntries.length;
      meta.pendingDeletes[local] = {};
    }

    return uploaded + deletedCount;
  };

  const syncAll = async ({ mode = 'merge', manual = false, notifyOnError = true } = {}) => {
    if (!ClairAuth.isSignedIn() || !ClairAuth.isConfigured()) return false;
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      setStatus('offline');
      return false;
    }
    if (syncInFlight) return syncInFlight;

    const myEpoch = syncEpoch;
    const isAborted = () => myEpoch !== syncEpoch || !ClairAuth.isSignedIn();

    syncInFlight = (async () => {
      setStatus('syncing', 'Checking sync status…');
      await loadMeta();
      if (isAborted()) { setStatus('idle'); return false; }
      const user = ClairAuth.getUser();
      const userId = user && user.id;
      if (!userId) { setStatus('idle'); return false; }

      if (typeof ClairAuth.ensureOwnerIsolation === 'function') {
        await ClairAuth.ensureOwnerIsolation(userId);
      }
      if (isAborted()) { setStatus('idle'); return false; }

      try {
        if (mode === 'push') {
          let totalPushed = 0;
          const hasBaseline = meta.syncedHashesByTable && Object.keys(meta.syncedHashesByTable).length > 0;
          for (const t of SYNC_TABLES) {
            if (isAborted()) { setStatus('idle'); return false; }
            totalPushed += await pushTable(userId, t, { onlyChanged: hasBaseline });
          }
          if (isAborted()) { setStatus('idle'); return false; }
          if (totalPushed > 0 || manual) {
            await pushPrefs(userId);
            await ClairAuth.restFetch(`/profiles?id=eq.${encodeURIComponent(userId)}`, {
              method: 'PATCH',
              body: { last_synced_at: new Date().toISOString() }
            });
          }
          updateSyncedIdSnapshot();
          setStatus('synced');
          await saveMeta();
          if (manual) showToast('Workspace synced to cloud!', 'success');
          return true;
        }

        // Full Merge / Pull (fetch paginated remote tables in parallel batches of 4)
        setStatus('syncing', 'Downloading your cloud workspace…');
        if (typeof ClairAuth.setPrepProgress === 'function') ClairAuth.setPrepProgress('Fetching projects, tasks & test cases…', 45, 2);
        const remoteByTable = {};
        const remoteMapByTable = {};
        let remoteLiveCount = 0;
        let remoteRawCount = 0;
        for (let i = 0; i < SYNC_TABLES.length; i += 4) {
          if (isAborted()) { setStatus('idle'); return false; }
          const batch = SYNC_TABLES.slice(i, i + 4);
          await Promise.all(batch.map(async (t) => {
            const list = await fetchAllRemoteRows(userId, t.remote);
            remoteByTable[t.local] = list;
            remoteMapByTable[t.local] = new Map(list.map(r => [String(r.id), r]));
            remoteRawCount += list.length;
            remoteLiveCount += list.filter(r => !r.deleted_at).length;
          }));
          if (isAborted()) { setStatus('idle'); return false; }
          if (typeof ClairAuth.setPrepProgress === 'function') {
            const batchPct = 45 + Math.round(((i + batch.length) / SYNC_TABLES.length) * 35);
            ClairAuth.setPrepProgress(`Synced ${Math.min(i + batch.length, SYNC_TABLES.length)} of ${SYNC_TABLES.length} modules…`, batchPct, 2);
          }
        }

        const replaceWithCloud = isMockSeedOnly() && remoteLiveCount > 0;
        let localChanged = false;

        for (const t of SYNC_TABLES) {
          const remoteRows = remoteByTable[t.local];
          const localArr = state[t.local] || [];
          const delMap = (meta.pendingDeletes && meta.pendingDeletes[t.local]) || {};

          if (replaceWithCloud) {
            state[t.local] = remoteRows.filter(r => !r.deleted_at).map(r => r.data).filter(Boolean);
            if (t.local === 'projects' && typeof sortProjectsByIndex === 'function') {
              state.projects = sortProjectsByIndex(state.projects);
            }
            localChanged = true;
            continue;
          }

          if (remoteRawCount === 0) {
            continue;
          }

          // Smart merge by record ID + timestamp
          const mergedMap = new Map();
          localArr.forEach((rec, i) => {
            const id = String(rec && rec.id != null ? rec.id : `${t.local}_${i}`);
            if (!delMap[id]) mergedMap.set(id, rec);
          });

          remoteRows.forEach(rr => {
            const id = String(rr.id);
            const rMs = Date.parse(rr.updated_at || '') || 0;
            if (delMap[id]) {
              const dMs = Date.parse(delMap[id]) || 0;
              if (rMs > dMs && !rr.deleted_at) {
                delete delMap[id];
                mergedMap.set(id, rr.data);
                localChanged = true;
              }
              return;
            }
            if (rr.deleted_at) {
              const delMs = Date.parse(rr.deleted_at) || rMs;
              const loc = mergedMap.get(id);
              if (loc && delMs >= tsOf(loc)) {
                mergedMap.delete(id);
                localChanged = true;
              }
              return;
            }
            const loc = mergedMap.get(id);
            if (!loc) {
              if (rr.data) { mergedMap.set(id, rr.data); localChanged = true; }
            } else {
              const locMs = tsOf(loc);
              const remoteDataMs = tsOf(rr.data) || rMs;
              if (remoteDataMs > locMs && rr.data) {
                mergedMap.set(id, rr.data);
                localChanged = true;
              }
            }
          });

          state[t.local] = Array.from(mergedMap.values());
          if (t.local === 'projects' && typeof sortProjectsByIndex === 'function') {
            state.projects = sortProjectsByIndex(state.projects);
          }
        }

        if (localChanged) {
          state.tasks = typeof migrateTasks === 'function' ? migrateTasks(state.tasks) : state.tasks;
          if (typeof syncProjectReleaseDates === 'function') syncProjectReleaseDates();
          if (typeof syncReleaseWorkItems === 'function') syncReleaseWorkItems();
          await pullAndApplyPrefs(userId);
          await ClairDB.setPref('db_initialized', 'true');

          suppressingTrack = true;
          try {
            await ClairDB.save({
              projects: state.projects, tasks: state.tasks, tests: state.tests, activity: state.activity,
              developers: state.developers, releases: state.releases, testCases: state.testCases,
              modules: state.modules, releasePoints: state.releasePoints || [],
              noteFolders: state.noteFolders || [], notes: state.notes || [],
              jiraSync: state.jiraSync || [], jiraPending: state.jiraPending || [], jiraQa: state.jiraQa || []
            });
          } finally {
            suppressingTrack = false;
          }
          if (typeof render === 'function') render();
          if (typeof updateStorageInfo === 'function') updateStorageInfo();
        }

        // Only push records that are missing in Supabase or locally newer/modified (0 POSTs if already in sync!)
        let uploadedChanges = 0;
        for (const t of SYNC_TABLES) {
          if (isAborted()) { setStatus('idle'); return false; }
          uploadedChanges += await pushTable(userId, t, { remoteById: remoteMapByTable[t.local] });
        }
        if (isAborted()) { setStatus('idle'); return false; }
        if (uploadedChanges > 0 || remoteRawCount === 0 || manual) {
          setStatus('syncing', 'Saving preferences…');
          await pushPrefs(userId);
          await ClairAuth.restFetch(`/profiles?id=eq.${encodeURIComponent(userId)}`, {
            method: 'PATCH',
            body: { last_synced_at: new Date().toISOString() }
          });
        }

        if (isAborted()) { setStatus('idle'); return false; }
        updateSyncedIdSnapshot();
        setStatus('synced');
        await saveMeta();
        if (manual || (remoteRawCount === 0 && uploadedChanges > 0)) {
          showToast('Workspace synced with Supabase!', 'success');
        }
        return true;
      } catch (e) {
        if (isAborted() || (e && (e.status === 401 || e.message === 'Not signed in'))) {
          console.warn('ClairSync halted (session inactive):', (e && e.message) || e);
          setStatus('idle');
          return false;
        }
        console.warn('ClairSync failed:', e);
        const msg = (e && e.message) || 'Unknown sync error';
        setStatus('error', msg);
        if (manual || notifyOnError) showToast(`Cloud sync error: ${msg}`, 'error');
        return false;
      } finally {
        if (myEpoch === syncEpoch) syncInFlight = null;
      }
    })();

    return syncInFlight;
  };

  const onLogin = async () => {
    await loadMeta();
    return syncAll({ mode: 'merge', notifyOnError: true });
  };

  const pushNow = async () => {
    if (!ClairAuth.isSignedIn() || !ClairAuth.isConfigured()) return false;
    clearTimeout(pushTimer);
    if (syncInFlight) {
      try { await syncInFlight; } catch (e) { /* ignore */ }
    }
    return syncAll({ mode: 'push', manual: false, notifyOnError: true });
  };

  const resetStateOnSignOut = () => {
    syncEpoch++;
    clearTimeout(pushTimer);
    syncInFlight = null;
    syncProgress = '';
    syncState = 'idle';
    lastError = '';
  };

  if (typeof window !== 'undefined') {
    window.addEventListener('online', () => {
      if (ClairAuth.isSignedIn() && autoSyncEnabled) syncAll({ mode: 'merge' });
    });
    window.addEventListener('offline', () => {
      if (ClairAuth.isSignedIn()) setStatus('offline');
    });
  }

  return {
    onLogin,
    syncAll,
    pushNow,
    trackDeletionsAndSchedulePush,
    clearLocalWorkspace,
    resetStateOnSignOut,
    getStatus,
    getLastSyncAt: () => lastSyncAt,
    isAutoSyncEnabled: () => autoSyncEnabled,
    setAutoSyncEnabled: (v) => { autoSyncEnabled = !!v; }
  };
})();

// ─── Settings → Account & Cloud Sync UI Helpers ───
const renderAccountSyncStatusCard = () => {
  const st = ClairSync.getStatus();
  const last = ClairSync.getLastSyncAt();
  return `
    <div class="st-list" id="accountSyncStatusBox">
      <div class="st-row">
        <div class="st-row-text">
          <span class="st-row-label">Sync Status</span>
          <span class="st-row-desc">${escapeHtml(st.label)}${last ? ` · Last sync: ${fmtDate(last)}, ${fmtTime(last)}` : ''}</span>
        </div>
        <div class="st-row-control">
          <button type="button" class="btn-primary st-btn" data-action="acct-sync-now" ${st.state === 'syncing' ? 'disabled' : ''}>
            ${st.state === 'syncing' ? 'Syncing…' : 'Sync Now'}
          </button>
        </div>
      </div>
      <div class="st-row">
        <div class="st-row-text">
          <span class="st-row-label">Automatic Cloud Sync</span>
          <span class="st-row-desc">Automatically push edits to your Supabase database in the background.</span>
        </div>
        <div class="st-row-control">
          <label class="switch-toggle">
            <input type="checkbox" id="acctAutoSyncToggle" ${ClairSync.isAutoSyncEnabled() ? 'checked' : ''} />
            <span class="switch-slider"></span>
          </label>
        </div>
      </div>
    </div>`;
};

const renderAccountSettings = () => {
  const cfg = ClairAuth.getConfig();
  const configured = ClairAuth.isConfigured();
  const signedIn = ClairAuth.isSignedIn();
  const redirectUrl = ClairAuth.getExtensionRedirectUrl();

  let profileCard = '';
  if (signedIn) {
    const name = ClairAuth.getDisplayName();
    const email = ClairAuth.getEmail();
    const avatar = ClairAuth.getAvatarUrl();
    const plan = ClairAuth.getPlan();
    const provider = ClairAuth.getProvider();
    const initials = name.split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0].toUpperCase()).join('') || 'U';

    profileCard = `
      <div class="st-acct-card">
        <div class="st-acct-id">
          ${avatar
            ? `<img class="st-acct-avatar" src="${escapeHtml(avatar)}" alt="${escapeHtml(name)}" referrerpolicy="no-referrer" />`
            : `<span class="st-acct-initials">${escapeHtml(initials)}</span>`}
          <div>
            <div class="st-acct-name">${escapeHtml(name)} <span class="topbar-plan-pill ${plan}">${escapeHtml(plan)}</span></div>
            <div class="st-acct-email">${escapeHtml(email)} · Signed in via ${provider === 'google' ? 'Google' : 'Email'}</div>
          </div>
        </div>
        <button type="button" class="btn-ghost st-btn" data-action="acct-sign-out">Sign Out</button>
      </div>`;
  } else {
    profileCard = `
      <div class="st-acct-card guest">
        <div>
          <div class="st-acct-name">Guest Mode (Local-Only)</div>
          <div class="st-acct-email">Your projects, tasks, and releases are stored only on this browser until you sign in.</div>
        </div>
        <button type="button" class="btn-primary st-btn" data-action="acct-open-login">Sign In / Create Account</button>
      </div>`;
  }

  const syncSection = signedIn
    ? `<section class="st-section"><h3>Cloud Backup &amp; Sync</h3><p class="st-section-desc">Synchronize your local SQLite workspace across devices via Supabase PostgreSQL.</p>${renderAccountSyncStatusCard()}</section>`
    : '';

  const setupSection = `
    <section class="st-section">
      <h3>Supabase Connection &amp; Google OAuth Setup</h3>
      <p class="st-section-desc">Paste your Project URL &amp; Anon Key permanently in <code>supabase-config.js</code>, or override temporarily below for testing.</p>
      <div class="st-list">
        <div class="st-row">
          <div class="st-row-text">
            <span class="st-row-label">Config Status</span>
            <span class="st-row-desc">${configured ? (cfg.fromFile ? 'Configured in supabase-config.js' : 'Configured via local override') : 'Not configured yet — add credentials in supabase-config.js'}</span>
          </div>
          <span class="st-badge">${configured ? 'Ready' : 'Pending'}</span>
        </div>
        <div class="st-row">
          <div class="st-row-text">
            <span class="st-row-label">Chrome Extension Google OAuth Redirect URL</span>
            <span class="st-row-desc">Add this exact URL in <strong>Supabase Dashboard → Authentication → URL Configuration → Redirect URLs</strong>:<br/><code>${escapeHtml(redirectUrl)}</code></span>
          </div>
          <button type="button" class="btn-ghost st-btn" data-action="acct-copy-redirect" data-url="${escapeHtml(redirectUrl)}">Copy URI</button>
        </div>
        ${!cfg.fromFile ? `
          <div class="st-row st-supa-form">
            <div style="display:flex;flex-direction:column;gap:8px;width:100%;">
              <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
                <input type="url" id="supaUrlInput" placeholder="https://yourproject.supabase.co" value="${escapeHtml(cfg.url)}" />
                <input type="text" id="supaKeyInput" placeholder="eyJ... (Supabase anon public key)" value="${escapeHtml(cfg.anonKey)}" />
              </div>
              <div style="display:flex;justify-content:flex-end;gap:8px;">
                <button type="button" class="btn-primary st-btn" data-action="acct-save-supa">Save Test Credentials</button>
              </div>
            </div>
          </div>
        ` : ''}
      </div>
    </section>`;

  return `
    <section class="st-section">
      <h3>Clair Account</h3>
      <p class="st-section-desc">Manage your signed-in identity and subscription plan.</p>
      ${profileCard}
    </section>
    ${syncSection}
    ${setupSection}
  `;
};
