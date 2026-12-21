/* Turtlas accounts: Google + email sign-in, cloud save, friends.
   Free Firebase Spark plan. The SDK is loaded only when needed (sign-in, or a returning signed-in user). */
(function () {
  'use strict';
  const V = '10.14.1', CDN = 'https://www.gstatic.com/firebasejs/' + V + '/';
  const FBCFG = {
    apiKey: 'AIzaSyCGXNWJSUiu9VEKDwqpdCssW_aCoEHkkl0',
    authDomain: 'turtlas-d00d3.firebaseapp.com',
    projectId: 'turtlas-d00d3',
    storageBucket: 'turtlas-d00d3.firebasestorage.app',
    messagingSenderId: '388893729709',
    appId: '1:388893729709:web:43c68d9bc3757d2be4b724'
  };
  const D = document, $ = (s, r) => (r || D).querySelector(s), $$ = (s, r) => [...(r || D).querySelectorAll(s)];
  const esc = s => String(s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
  const FLAG = 'tlb-acct', PEND = 'tlb-pend', UN = /^[a-z0-9_]{3,20}$/;
  const RESERVED = ['admin', 'administrator', 'turtlas', 'support', 'help', 'root', 'null', 'undefined', 'moderator', 'staff', 'team', 'official'];
  const B = () => window.BETA;

  let M = null, loading = null, auth = null, db = null, user = null, profile = null, authReady = false, pLoaded = false;
  const subs = new Set(); const emit = () => subs.forEach(f => { try { f(); } catch (e) {} });
  const S = {busy: false, at: 0, err: ''};
  let pushT = null, dismissedName = false;

  /* ---------- SDK ---------- */
  function load() {
    if (loading) return loading;
    loading = (async () => {
      const [a, au, fs] = await Promise.all([import(CDN + 'firebase-app.js'), import(CDN + 'firebase-auth.js'), import(CDN + 'firebase-firestore.js')]);
      const app = a.initializeApp(FBCFG); auth = au.getAuth(app); db = fs.getFirestore(app); M = {a, au, fs};
      await new Promise(res => { let first = true; au.onAuthStateChanged(auth, u => { const was = authReady; authReady = true; if (first) { first = false; res(); } onAuth(u, was); }); });
      return M;
    })();
    loading.catch(() => { loading = null; });
    return loading;
  }
  const flagged = () => { try { return localStorage.getItem(FLAG) === '1'; } catch (e) { return false; } };
  const setFlag = on => { try { on ? localStorage.setItem(FLAG, '1') : localStorage.removeItem(FLAG); } catch (e) {} };

  /* ---------- merging progress: keep the furthest, never take back a golden shell ---------- */
  /* a section holds the silver state at the top, plus b (bronze) and g (gold) */
  function mergeCont(x, y) {
    x = x || {}; y = y || {};
    const o = mergeBase(x, y), bd = Math.max((x.b && x.b.done) || 0, (y.b && y.b.done) || 0);
    if (bd) o.b = {done: bd}; else delete o.b;
    if (x.g || y.g) o.g = mergeBase(x.g, y.g); else delete o.g;
    return o;
  }
  function mergeBase(x, y) {
    x = x || {}; y = y || {};
    const dx = x.done || 0, dy = y.done || 0;
    if (dx || dy) { const base = dx >= dy ? x : y; return Object.assign({}, base, {done: Math.max(dx, dy), left: [], round: 1, tests: Math.max(x.tests || 0, y.tests || 0), lg: Math.max(x.lg || 0, y.lg || 0)}); }
    const lx = (x.left || []).length, ly = (y.left || []).length;
    const pick = lx && ly ? (lx <= ly ? x : y) : lx ? x : ly ? y : ((x.tests || 0) >= (y.tests || 0) ? x : y);
    return Object.assign({}, pick, {tests: Math.max(x.tests || 0, y.tests || 0), lg: Math.max(x.lg || 0, y.lg || 0)});
  }
  function mergeP(a, b) {
    a = a || {}; b = b || {};
    const out = {t: {}, gold: {}, last: a.last || b.last || null};
    if (a.intro || b.intro) out.intro = 1;
    const ta = a.t || {}, tb = b.t || {};
    new Set([...Object.keys(ta), ...Object.keys(tb)]).forEach(tid => {
      const ca = ta[tid] || {}, cb = tb[tid] || {}; out.t[tid] = {};
      new Set([...Object.keys(ca), ...Object.keys(cb)]).forEach(c => { out.t[tid][c] = mergeCont(ca[c], cb[c]); });
    });
    const ga = a.gold || {}, gb = b.gold || {};
    new Set([...Object.keys(ga), ...Object.keys(gb)]).forEach(k => { out.gold[k] = Math.max(ga[k] || 0, gb[k] || 0); });
    return out;
  }

  /* ---------- cloud sync ---------- */
  const uref = () => M.fs.doc(db, 'users', user.uid);
  async function pushMerge() {
    if (!user) return;
    S.busy = true; S.err = ''; emit();
    try {
      const snap = await M.fs.getDoc(uref());
      let remote = null; if (snap.exists()) { try { remote = JSON.parse(snap.data().p); } catch (e) {} }
      const local = B().getP(), merged = remote ? mergeP(local, remote) : local;
      if (JSON.stringify(merged) !== JSON.stringify(local)) { B().setP(merged); refreshView(); }
      await M.fs.setDoc(uref(), {p: JSON.stringify(merged), updatedAt: Date.now()});
      await pushProfileStats();
      S.at = Date.now();
    } catch (e) { S.err = 'Could not sync. We will try again.'; }
    S.busy = false; emit();
  }
  async function pushProfileStats() {
    if (!user || !profile) return;
    const st = B().stats();
    if (st.golden === profile.golden && st.sections === profile.sections) return;
    profile = Object.assign({}, profile, {golden: st.golden, sections: st.sections, updatedAt: Date.now()});
    await M.fs.setDoc(M.fs.doc(db, 'profiles', user.uid), profile);
  }
  function touch() { if (!user) return; clearTimeout(pushT); pushT = setTimeout(() => { pushT = null; pushMerge(); }, 2500); }
  D.addEventListener('visibilitychange', () => { if (D.visibilityState === 'hidden' && pushT) { clearTimeout(pushT); pushT = null; pushMerge(); } });
  const refreshView = () => { if (/^#?(home|you)?$/.test(location.hash)) window.dispatchEvent(new Event('hashchange')); };

  async function loadProfile() {
    if (!user) { profile = null; return; }
    try { const s = await M.fs.getDoc(M.fs.doc(db, 'profiles', user.uid)); profile = s.exists() ? s.data() : null; } catch (e) { profile = null; }
  }
  async function onAuth(u, was) {
    user = u; profile = null; pLoaded = !u;
    if (!u) { emit(); return; }
    setFlag(true); emit();
    await pushMerge(); await loadProfile(); pLoaded = true; emit();
    if (u.emailVerified && !profile && !dismissedName && was === true) openNameSheet();
    processPending();
  }

  /* ---------- auth actions ---------- */
  const ERR = {
    'auth/popup-blocked': 'Your browser blocked the sign-in window. Allow pop-ups for turtlas.com and try again.',
    'auth/invalid-credential': 'That email and password do not match.', 'auth/wrong-password': 'That email and password do not match.', 'auth/user-not-found': 'That email and password do not match.',
    'auth/email-already-in-use': 'That email already has an account. Try signing in instead.',
    'auth/weak-password': 'Use at least 8 characters.', 'auth/invalid-email': 'That email address does not look right.',
    'auth/too-many-requests': 'Too many tries. Wait a minute and try again.', 'auth/network-request-failed': 'No connection. Check your internet and try again.',
    'auth/account-exists-with-different-credential': 'That email is already registered another way. Try the other sign-in option.',
    'auth/operation-not-allowed': 'This sign-in method is not turned on yet.', 'auth/unauthorized-domain': 'This address is not allowed to sign in yet.',
    'auth/requires-recent-login': 'For safety, sign out, sign in again, then retry.'
  };
  const quiet = e => e && (e.code === 'auth/popup-closed-by-user' || e.code === 'auth/cancelled-popup-request');
  const fe = e => ERR[e && e.code] || 'Something went wrong. Please try again.';

  function google() { if (!M) return load().then(google); return M.au.signInWithPopup(auth, new M.au.GoogleAuthProvider()); }
  async function emailUp(em, pw) { await load(); const c = await M.au.createUserWithEmailAndPassword(auth, em, pw); try { await M.au.sendEmailVerification(c.user); } catch (e) {} return c; }
  async function emailIn(em, pw) { await load(); return M.au.signInWithEmailAndPassword(auth, em, pw); }
  async function reset(em) { await load(); return M.au.sendPasswordResetEmail(auth, em); }
  async function resend() { if (user) await M.au.sendEmailVerification(user); }
  async function recheck() { if (!user) return false; await user.reload(); user = auth.currentUser; await user.getIdToken(true); emit(); return !!user.emailVerified; }
  async function signOutNow() {
    if (pushT) { clearTimeout(pushT); pushT = null; }
    await pushMerge();
    if (S.err && !confirm('We could not sync your latest progress. Sign out anyway? Anything not synced will be lost on this device.')) return false;
    await M.au.signOut(auth);
    setFlag(false); try { localStorage.removeItem('tlb1'); } catch (e) {}
    location.hash = '#home'; setTimeout(() => location.reload(), 60); return true;
  }

  /* ---------- usernames and profile ---------- */
  async function nameState(n) {
    if (!UN.test(n)) return 'bad'; if (RESERVED.includes(n)) return 'reserved';
    try { const s = await M.fs.getDoc(M.fs.doc(db, 'usernames', n)); return s.exists() ? 'taken' : 'ok'; } catch (e) { return 'err'; }
  }
  async function claim(n, display) {
    const st = B().stats(), b = M.fs.writeBatch(db), p = {username: n, displayName: display, golden: st.golden, sections: st.sections, updatedAt: Date.now()};
    b.set(M.fs.doc(db, 'usernames', n), {uid: user.uid}); b.set(M.fs.doc(db, 'profiles', user.uid), p);
    await b.commit(); profile = p; emit();
  }
  const defName = () => { const n = (user && (user.displayName || (user.email || '').split('@')[0])) || 'Diver'; return n.trim().split(/\s+/)[0].replace(/[^\p{L}\p{N} _.-]/gu, '').slice(0, 24) || 'Diver'; };

  /* ---------- friends ---------- */
  async function friendIds() { const s = await M.fs.getDocs(M.fs.collection(db, 'users', user.uid, 'friends')); return s.docs.map(d => d.id); }
  async function friendCards() {
    const ids = await friendIds();
    const cards = await Promise.all(ids.map(async id => { try { const s = await M.fs.getDoc(M.fs.doc(db, 'profiles', id)); return s.exists() ? Object.assign({uid: id}, s.data()) : null; } catch (e) { return null; } }));
    return cards.filter(Boolean);
  }
  async function lookup(raw) {
    const n = String(raw || '').trim().replace(/^@/, '').toLowerCase();
    if (!UN.test(n)) throw 'bad';
    const s = await M.fs.getDoc(M.fs.doc(db, 'usernames', n)); if (!s.exists()) throw 'none';
    const uid = s.data().uid, ps = await M.fs.getDoc(M.fs.doc(db, 'profiles', uid));
    return Object.assign({uid, username: n}, ps.exists() ? ps.data() : {});
  }
  async function addFriend(raw) {
    const p = await lookup(raw); if (p.uid === user.uid) throw 'self';
    await M.fs.setDoc(M.fs.doc(db, 'users', user.uid, 'friends', p.uid), {addedAt: Date.now()}); return p;
  }
  const removeFriend = id => M.fs.deleteDoc(M.fs.doc(db, 'users', user.uid, 'friends', id));

  async function wipeCloud() {
    if (!user) return;
    try { await M.fs.setDoc(uref(), {p: JSON.stringify({t: {}, gold: {}, last: null}), updatedAt: Date.now()}); if (profile) { profile = Object.assign({}, profile, {golden: 0, sections: 0, updatedAt: Date.now()}); await M.fs.setDoc(M.fs.doc(db, 'profiles', user.uid), profile); } } catch (e) {}
  }
  async function deleteAccount() {
    const uid = user.uid; let ids = []; try { ids = await friendIds(); } catch (e) {}
    await Promise.all(ids.map(id => M.fs.deleteDoc(M.fs.doc(db, 'users', uid, 'friends', id))));
    if (profile) { try { await M.fs.deleteDoc(M.fs.doc(db, 'profiles', uid)); } catch (e) {} try { await M.fs.deleteDoc(M.fs.doc(db, 'usernames', profile.username)); } catch (e) {} }
    try { await M.fs.deleteDoc(uref()); } catch (e) {}
    await M.au.deleteUser(user);
    setFlag(false); try { localStorage.removeItem('tlb1'); } catch (e) {}
    location.hash = '#home'; setTimeout(() => location.reload(), 60);
  }

  /* ---------- sheets ---------- */
  let SW = null;
  function sheet(html, onClose) {
    closeSheet();
    const el = D.createElement('div'); el.className = 'dv-sw ac-sw'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true');
    el.innerHTML = `<div class="dv-bd" data-close></div><div class="dv-sheet ac-sheet"><div class="dv-grab"><i></i></div><button class="dv-x" data-close aria-label="Close">✕</button>${html}</div>`;
    D.body.appendChild(el); SW = {el, onClose};
    requestAnimationFrame(() => el.classList.add('open'));
    el.addEventListener('click', e => { if (e.target.closest('[data-close]')) closeSheet(true); });
    el.addEventListener('keydown', e => {
      if (e.key === 'Escape') { e.preventDefault(); closeSheet(true); return; }
      if (e.key !== 'Tab') return;
      const f = $$('a[href],button:not([disabled]),input', el).filter(n => n.offsetParent !== null); if (!f.length) return;
      const a0 = f[0], z = f[f.length - 1];
      if (e.shiftKey && D.activeElement === a0) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && D.activeElement === z) { e.preventDefault(); a0.focus(); }
    });
    return el;
  }
  function closeIf(el) { if (SW && SW.el === el) closeSheet(); }
  function closeSheet(user) { if (!SW) return; const {el, onClose} = SW; SW = null; el.classList.remove('open'); setTimeout(() => el.remove(), 200); if (user && onClose) onClose(); }

  const GSVG = '<svg viewBox="0 0 48 48" width="20" height="20" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg>';

  function openSignIn(mode) {
    mode = mode || 'in';
    load().catch(() => {});
    const el = sheet('');
    const draw = (m, note) => {
      const up = m === 'up';
      $('.ac-sheet', el).innerHTML = `<div class="dv-grab"><i></i></div><button class="dv-x" data-close aria-label="Close">✕</button>
        <div class="ac-top"><div class="ac-ic">🐢</div><h2 id="acT">${up ? 'Create your account' : 'Save your shells'}</h2><p>${up ? 'Free forever. Keep your progress on every device and add friends.' : 'Sign in to keep your progress on every device and add friends. Free, no ads.'}</p></div>
        <button class="ac-g" id="acG" type="button">${GSVG}<span>Continue with Google</span></button>
        <div class="ac-or"><span>or with email</span></div>
        <form id="acF" novalidate><label>Email<input id="acE" type="email" autocomplete="email" inputmode="email" autocapitalize="off" required></label>
        <label>Password<input id="acP" type="password" autocomplete="${up ? 'new-password' : 'current-password'}" ${up ? 'minlength="8"' : ''} required></label>
        <div class="ac-err" id="acErr" role="alert">${note || ''}</div>
        <button class="btn primary big" id="acGo" type="submit">${up ? 'Create account' : 'Sign in'}</button></form>
        <p class="ac-links">${up ? 'Already have an account? <a href="#" id="acSw">Sign in</a>' : 'New here? <a href="#" id="acSw">Create an account</a> · <a href="#" id="acFg">Forgot password?</a>'}</p>
        <p class="fine ac-fine">We store only your email, name and progress. Turtlas stays free, with no paywall for learning.</p>`;
      const err = t => { $('#acErr', el).textContent = t; };
      const busy = (b, lab) => { const g = $('#acGo', el); g.disabled = b; $('#acG', el).disabled = b; if (lab) g.textContent = b ? 'One moment…' : lab; };
      $('#acG', el).onclick = async () => { err(''); busy(true); try { await google(); closeIf(el); } catch (e) { if (!quiet(e)) err(fe(e)); busy(false, up ? 'Create account' : 'Sign in'); } };
      $('#acSw', el).onclick = e => { e.preventDefault(); draw(up ? 'in' : 'up'); };
      if (!up) $('#acFg', el).onclick = async e => {
        e.preventDefault(); const em = $('#acE', el).value.trim(); if (!em) { err('Type your email above first, then tap Forgot password.'); $('#acE', el).focus(); return; }
        try { await reset(em); err(''); draw('in', 'If that email has an account, a reset link is on its way. Check your inbox and spam.'); $('#acE', el).value = em; } catch (er) { err(fe(er)); }
      };
      $('#acF', el).onsubmit = async e => {
        e.preventDefault(); const em = $('#acE', el).value.trim(), pw = $('#acP', el).value;
        if (!em || !pw) { err('Enter your email and a password.'); return; }
        if (up && pw.length < 8) { err('Use at least 8 characters.'); return; }
        err(''); busy(true);
        try { if (up) { const c = await emailUp(em, pw); verifyScreen(c.user.email); } else { await emailIn(em, pw); closeIf(el); } }
        catch (er) { err(fe(er)); busy(false, up ? 'Create account' : 'Sign in'); }
      };
      setTimeout(() => $('#acE', el) && $('#acE', el).focus({preventScroll: true}), 60);
    };
    const verifyScreen = addr => {
      $('.ac-sheet', el).innerHTML = `<div class="dv-grab"><i></i></div><button class="dv-x" data-close aria-label="Close">✕</button>
        <div class="ac-top"><div class="ac-ic">✉️</div><h2>Check your inbox</h2><p>We sent a link to <b>${esc(addr || 'your email')}</b>. Tap it, then come back here. Your progress is already saved either way.</p></div>
        <div class="ac-err" id="acErr" role="status"></div>
        <button class="btn primary big" id="acOk">I have verified</button><button class="btn big" id="acRe" style="margin-top:8px">Send the email again</button>
        <p class="fine ac-fine">Not there? Look in spam. You only need to verify to pick a username and add friends.</p>`;
      const msg = t => { $('#acErr', el).textContent = t; };
      $('#acOk', el).onclick = async () => { try { if (await recheck()) { closeSheet(); if (!profile) openNameSheet(); } else msg('Not verified yet. Tap the link in the email first.'); } catch (e) { msg(fe(e)); } };
      $('#acRe', el).onclick = async () => { try { await resend(); msg('Sent again. Check your inbox and spam.'); } catch (e) { msg(fe(e)); } };
    };
    draw(mode);
  }

  function openNameSheet() {
    if (!user || profile) return;
    if (!user.emailVerified) { openVerifyNeeded(); return; }
    const el = sheet('', () => { dismissedName = true; });
    const dn = defName();
    $('.ac-sheet', el).innerHTML = `<div class="dv-grab"><i></i></div><button class="dv-x" data-close aria-label="Close">✕</button>
      <div class="ac-top"><div class="ac-ic">@</div><h2>Choose your username</h2><p>Friends find you by @username. Letters, numbers and underscores, 3 to 20. You cannot change it later.</p></div>
      <label class="ac-l">Username<div class="ac-un"><span>@</span><input id="uN" maxlength="20" autocapitalize="off" autocomplete="off" autocorrect="off" spellcheck="false" placeholder="yourname"></div></label>
      <div class="ac-st" id="uS" role="status">&nbsp;</div>
      <label class="ac-l">Display name<input id="uD" maxlength="24" value="${esc(dn)}" autocomplete="off"></label>
      <button class="btn primary big" id="uGo" disabled>Save</button><button class="btn big" id="uLater" style="margin-top:8px" data-close>Do this later</button>`;
    const inp = $('#uN', el), st = $('#uS', el), go = $('#uGo', el); let tmr = null, okName = '';
    const MSG = {bad: 'Use 3 to 20 letters, numbers or underscores.', taken: 'That one is taken. Try another.', reserved: 'That name is reserved.', err: 'Could not check right now. Try again.'};
    inp.addEventListener('input', () => {
      inp.value = inp.value.toLowerCase().replace(/[^a-z0-9_]/g, ''); okName = ''; go.disabled = true; clearTimeout(tmr);
      const n = inp.value; if (!n) { st.className = 'ac-st'; st.innerHTML = '&nbsp;'; return; }
      st.className = 'ac-st'; st.textContent = 'Checking…';
      tmr = setTimeout(async () => { const r = await nameState(n); if (inp.value !== n) return; if (r === 'ok') { okName = n; go.disabled = false; st.className = 'ac-st ok'; st.textContent = '@' + n + ' is yours to take'; } else { st.className = 'ac-st bad'; st.textContent = MSG[r]; } }, 350);
    });
    go.onclick = async () => {
      const dn2 = $('#uD', el).value.trim().replace(/\s+/g, ' ').slice(0, 24); if (!okName) return; if (!dn2) { st.className = 'ac-st bad'; st.textContent = 'Add a display name.'; return; }
      go.disabled = true; go.textContent = 'Saving…';
      try { await claim(okName, dn2); closeSheet(); processPending(); } catch (e) { st.className = 'ac-st bad'; st.textContent = 'Could not save that. It may have just been taken. Try another.'; go.textContent = 'Save'; go.disabled = false; }
    };
    setTimeout(() => inp.focus({preventScroll: true}), 80);
  }
  function openVerifyNeeded() {
    const el = sheet('');
    $('.ac-sheet', el).innerHTML = `<div class="dv-grab"><i></i></div><button class="dv-x" data-close aria-label="Close">✕</button>
      <div class="ac-top"><div class="ac-ic">✉️</div><h2>Verify your email first</h2><p>We sent a link to <b>${esc(user.email || '')}</b>. Tap it, then press the button below. This keeps usernames safe.</p></div>
      <div class="ac-err" id="acErr" role="status"></div><button class="btn primary big" id="acOk">I have verified</button><button class="btn big" id="acRe" style="margin-top:8px">Send the email again</button>`;
    const msg = t => { $('#acErr', el).textContent = t; };
    $('#acOk', el).onclick = async () => { try { if (await recheck()) { closeSheet(); openNameSheet(); } else msg('Not verified yet. Tap the link in the email first.'); } catch (e) { msg(fe(e)); } };
    $('#acRe', el).onclick = async () => { try { await resend(); msg('Sent again. Check your inbox and spam.'); } catch (e) { msg(fe(e)); } };
  }

  /* ---------- invite links: #add-username ---------- */
  function processPending() {
    let p = null; try { p = sessionStorage.getItem(PEND); } catch (e) {}
    if (p && user && profile) { try { sessionStorage.removeItem(PEND); } catch (e) {} if (location.hash !== '#add-' + p) location.hash = '#add-' + p; }
  }
  async function pageAdd(app, name) {
    app.innerHTML = ''; const w = D.createElement('div'); w.className = 'wrap ac-add'; app.appendChild(w); app.scrollTop = 0;
    document.title = 'Add a friend: Turtlas';
    const draw = async () => {
      if (!authReady) { w.innerHTML = '<p class="lead">One moment…</p>'; try { await load(); } catch (e) { w.innerHTML = '<p class="lead">Could not reach sign-in. Check your connection.</p>'; return; } }
      if (user && !pLoaded) { w.innerHTML = '<p class="lead">One moment…</p>'; return; }
      if (!user) {
        try { sessionStorage.setItem(PEND, name); } catch (e) {}
        w.innerHTML = `<div class="page-h"><div><div class="eyebrow">Friend invite</div><h1>@${esc(name)} invited you</h1></div></div><p class="lead">Sign in or create a free account to add them and compare shells.</p><button class="btn primary big" id="adS">Sign in to add @${esc(name)}</button><p style="margin-top:16px"><a href="#home">Not now, back to the dive</a></p>`;
        $('#adS', w).onclick = () => openSignIn('up'); return;
      }
      if (!profile) { w.innerHTML = `<div class="page-h"><div><div class="eyebrow">Almost there</div><h1>Pick a username first</h1></div></div><p class="lead">Friends need a username to find each other.</p><button class="btn primary big" id="adU">Choose a username</button>`; try { sessionStorage.setItem(PEND, name); } catch (e) {} $('#adU', w).onclick = () => { dismissedName = false; openNameSheet(); }; return; }
      let p; try { p = await lookup(name); } catch (e) { w.innerHTML = `<div class="page-h"><div><div class="eyebrow">Friend invite</div><h1>Nobody called @${esc(name)}</h1></div></div><p class="lead">Check the link, or ask them to send it again.</p><a class="btn" href="#you">Back to You</a>`; return; }
      if (p.uid === user.uid) { w.innerHTML = '<div class="page-h"><div><div class="eyebrow">Friend invite</div><h1>That is your own link</h1></div></div><p class="lead">Send it to a friend so they can add you.</p><a class="btn" href="#you">Back to You</a>'; return; }
      w.innerHTML = `<div class="page-h"><div><div class="eyebrow">Friend invite</div><h1>Add ${esc(p.displayName || '@' + name)}?</h1></div></div><div class="ac-fr one">${avatar(p.displayName || name)}<div><b>${esc(p.displayName || name)}</b><small>@${esc(name)}</small></div><span class="ac-stat">★ ${p.golden || 0}/6 · ${p.sections || 0} sections</span></div><div class="ac-act"><button class="btn primary big" id="adGo">Add as a friend</button><a class="btn" href="#home">Not now</a></div><p class="ac-err" id="adE" role="alert"></p>`;
      $('#adGo', w).onclick = async () => { try { await addFriend(name); location.hash = '#you'; } catch (e) { $('#adE', w).textContent = 'Could not add them. Try again.'; } };
    };
    const un = () => { if (!w.isConnected) subs.delete(un); else if (authReady) draw(); };
    subs.add(un); draw();
    return () => subs.delete(un);
  }

  /* ---------- the account area on the You page ---------- */
  const avatar = n => `<span class="ac-av" aria-hidden="true">${esc(String(n || '?').trim().charAt(0).toUpperCase() || '?')}</span>`;
  const ago = t => { const s = Math.round((Date.now() - t) / 1000); return s < 10 ? 'just now' : s < 60 ? s + 's ago' : s < 3600 ? Math.round(s / 60) + ' min ago' : 'a while ago'; };
  function mountYou(root) {
    const box = $('#acctBox', root), fbox = $('#friendsBox', root); if (!box) return () => {};
    let cards = null, loadingF = false, fmsg = '';
    const total = () => B().stats();
    async function getCards() { if (loadingF || !user || !profile) return; loadingF = true; try { cards = await friendCards(); } catch (e) { cards = []; fmsg = 'Could not load friends. Try again later.'; } loadingF = false; drawF(); }
    function bindReset() {
      const r = $('#acRst', box); if (!r) return; let armed = false;
      r.onclick = async () => {
        if (!armed) { armed = true; r.textContent = 'Tap again to erase everything'; return; }
        r.disabled = true; r.textContent = 'Clearing…';
        if (user) { try { await wipeCloud(); } catch (e) {} }
        try { localStorage.removeItem('tlb1'); } catch (e) {}
        location.hash = '#home'; setTimeout(() => location.reload(), 150);
      };
    }
    function drawA() {
      if (!authReady && flagged()) { box.innerHTML = '<div class="ac-card"><div class="ac-ld">Checking your account…</div></div>'; return; }
      if (!user) {
        box.innerHTML = `<div class="ac-card"><div class="ac-ctop"><span class="ac-ic sm">🐢</span><div><b>Save your shells and add friends</b><p>Sign in to keep your progress on every device. Free, no ads, no paywall.</p></div></div><div class="ac-row"><button class="btn primary" id="acIn">Sign in or create account</button></div><details class="ac-del"><summary>Reset my progress</summary><p>Clears every shell on this device. Your account and friends stay.</p><button class="btn" id="acRst">Reset my progress</button></details></div>`;
        $('#acIn', box).onclick = () => openSignIn('in'); bindReset(); return;
      }
      const nm = (profile && profile.displayName) || user.displayName || (user.email || '').split('@')[0];
      const sync = S.busy ? 'Syncing…' : S.err ? S.err : S.at ? '✓ Synced ' + ago(S.at) : '✓ Signed in';
      box.innerHTML = `<div class="ac-card"><div class="ac-ctop">${avatar(nm)}<div><b>${esc(nm)}</b><p>${profile ? '@' + esc(profile.username) + ' · ' : ''}${esc(user.email || '')}</p></div></div>
        ${!user.emailVerified ? '<div class="ac-note">Verify your email to choose a username and add friends. <button class="lnk" id="acV">I verified it</button> · <button class="lnk" id="acR">Resend</button></div>' : (!profile && pLoaded) ? '<div class="ac-note">Choose a username so friends can find you. <button class="lnk" id="acN">Choose now</button></div>' : ''}
        <div class="ac-row"><span class="ac-sync" role="status">${esc(sync)}</span><button class="lnk" id="acSy">Sync now</button><button class="btn" id="acOut">Sign out</button></div>
        <details class="ac-del"><summary>Reset my progress</summary><p>Clears every shell on this device and the progress saved in your account. Your account and friends stay.</p><button class="btn" id="acRst">Reset my progress</button></details><details class="ac-del"><summary>Delete my account</summary><p>This permanently deletes your account, username, friends and saved progress from our servers. Progress on this device is cleared too.</p><button class="btn" id="acDel">Delete everything</button></details></div>`;
      bindReset();
      const v = $('#acV', box); if (v) v.onclick = async () => { try { if (await recheck()) { openNameSheet(); } else v.textContent = 'Not yet. Tap the link first'; } catch (e) {} };
      const r = $('#acR', box); if (r) r.onclick = async () => { try { await resend(); r.textContent = 'Sent'; } catch (e) { r.textContent = 'Try later'; } };
      const n = $('#acN', box); if (n) n.onclick = () => { dismissedName = false; openNameSheet(); };
      $('#acSy', box).onclick = () => pushMerge();
      $('#acOut', box).onclick = async e => { e.target.disabled = true; e.target.textContent = 'Signing out…'; const ok = await signOutNow(); if (!ok) { e.target.disabled = false; e.target.textContent = 'Sign out'; } };
      let armed = false; $('#acDel', box).onclick = async e => { if (!armed) { armed = true; e.target.textContent = 'Tap again to delete for good'; return; } e.target.disabled = true; try { await deleteAccount(); } catch (er) { e.target.disabled = false; armed = false; e.target.textContent = 'Delete everything'; alert(fe(er)); } };
    }
    function drawF() {
      if (!user || !profile) { fbox.innerHTML = ''; return; }
      
      const me = Object.assign({self: true}, profile, total() && {golden: total().golden, sections: total().sections});
      const all = [me].concat(cards || []).sort((a, b) => (b.golden - a.golden) || (b.sections - a.sections) || String(a.username).localeCompare(b.username));
      const tot = total().total;
      fbox.innerHTML = `<h2 class="sh2">Friends</h2><div class="ac-card"><div class="ac-fl">${all.map((f, i) => `<div class="ac-fr ${f.self ? 'me' : ''}"><span class="ac-rk">${i + 1}</span>${avatar(f.displayName)}<div><b>${esc(f.displayName || f.username)}${f.self ? ' <em>you</em>' : ''}</b><small>@${esc(f.username)}</small></div><span class="ac-stat">★ ${f.golden || 0}/6 · ${f.sections || 0}/${tot}</span>${f.self ? '' : `<button class="ac-x" data-rm="${esc(f.uid)}" aria-label="Remove ${esc(f.displayName || f.username)}">✕</button>`}</div>`).join('')}</div>
        ${cards && !cards.length ? '<p class="ac-empty">No friends yet. Add someone by username, or share your invite link.</p>' : ''}
        <form class="ac-add" id="fAdd"><div class="ac-un"><span>@</span><input id="fN" maxlength="21" autocapitalize="off" autocomplete="off" autocorrect="off" spellcheck="false" placeholder="friend's username" aria-label="Friend's username"></div><button class="btn primary" type="submit">Add</button></form>
        <div class="ac-err" id="fM" role="status">${esc(fmsg)}</div>
        <div class="ac-row"><button class="btn" id="fInv">Copy my invite link</button></div></div>`;
      $('#fAdd', fbox).onsubmit = async e => {
        e.preventDefault(); const v = $('#fN', fbox).value; const m = $('#fM', fbox); m.textContent = '';
        try { const p = await addFriend(v); fmsg = 'Added ' + (p.displayName || '@' + p.username) + '.'; cards = null; await getCards(); } catch (er) { m.textContent = er === 'bad' ? 'Use 3 to 20 letters, numbers or underscores.' : er === 'none' ? 'Nobody has that username.' : er === 'self' ? 'That is you!' : 'Could not add them. Try again.'; }
      };
      $$('[data-rm]', fbox).forEach(b => b.onclick = async () => { try { await removeFriend(b.dataset.rm); cards = cards.filter(c => c.uid !== b.dataset.rm); fmsg = ''; drawF(); } catch (e) { $('#fM', fbox).textContent = 'Could not remove. Try again.'; } });
      $('#fInv', fbox).onclick = e => { const url = location.origin + location.pathname + '#add-' + profile.username; (navigator.clipboard ? navigator.clipboard.writeText(url) : Promise.reject()).then(() => { e.target.textContent = 'Link copied'; }, () => prompt('Copy your invite link', url)); };
    }
    const render = () => { if (!root.isConnected) { subs.delete(render); return; } drawA(); drawF(); if (user && profile && cards === null) getCards(); };
    subs.add(render); render();
    if (!authReady && flagged()) load().catch(() => { box.innerHTML = '<div class="ac-card"><div class="ac-ld">Could not reach your account. Check your connection.</div></div>'; });
    return () => subs.delete(render);
  }

  /* ---------- public API ---------- */
  window.ACCT = {
    touch, mountYou, pageAdd, mergeP, openSignIn, wipeCloud,
    signedIn: () => !!user, usernameFree: nameState,
    _state: () => ({user, profile, authReady})
  };
  /* returning users: connect quietly after the page has settled */
  if (flagged()) setTimeout(() => { load().catch(() => {}); }, 1200);
})();
