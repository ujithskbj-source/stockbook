/* Stockbook - personal CSE portfolio tracker.
   Everything runs in the browser; data is kept in this browser's localStorage
   under the key below. Use Settings > Download backup to keep a copy. */
'use strict';

const BASE_KEY = 'stockbook.v1', USERS_KEY = 'stockbook.users', THEME_KEY = 'stockbook.theme';
const NAME_ACRONYMS = new Set(['PLC', 'HNB', 'DFCC', 'NDB', 'NTB', 'CIC', 'ACL', 'LOLC', 'IOC', 'HDFC', 'CDB', 'JKH', 'SLT', 'CSE', 'LTD', 'BPPL', 'MTD', 'UK', 'USA', 'II', 'III', 'IV', 'HHL', 'RIL', 'PGP']);
const NAME_SMALL = new Set(['of', 'and', 'the', 'for', 'in', 'on', 'at', 'to', 'by', '&']);
const SECTORS = ['Banks', 'Diversified', 'Telecom', 'Manufacturing', 'Consumer', 'Beverage & Food', 'Capital Goods',
  'Energy', 'Materials', 'Insurance', 'Finance', 'Hotels & Travel', 'Healthcare', 'Real Estate', 'Plantations', 'Utilities', 'Other'];
const PALETTE = ['#0F766E', '#5EEAD4', '#1E3A8A', '#93C5FD', '#D97706', '#FCD34D', '#7C3AED', '#C4B5FD', '#BE185D', '#94A3B8'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const TYPES = { BUY: 'Buy', SELL: 'Sell', DIV: 'Dividend', DEP: 'Deposit', WDL: 'Withdrawal' };

function blankState() {
  return {
    version: 1,
    settings: { feeRate: 1.12, wht: 15, sectorLimit: 35 },
    stocks: {},      // sym -> { name, sector }
    prices: {},      // sym -> { ltp, prev, date }
    txns: [],        // { id, type, date, sym, qty, price, fee, wht, amount, note, created }
    watch: [],       // { sym, target, lo52, hi52, note }
    alerts: [],      // { id, kind, sym, value, on }
    upcoming: [],    // { id, sym, label, xd, pay, dps }
    snapshots: [],   // { date, total, deposits }
    sample: false
  };
}

/* ---------- users: each user has their own portfolio on this device ---------- */
// The first user ('main') keeps the original storage key, so data from before users existed stays where it was.
function loadUsers() {
  let u = null;
  try { u = JSON.parse(localStorage.getItem(USERS_KEY) || 'null'); } catch (e) { /* ignore */ }
  if (!u || !Array.isArray(u.list) || !u.list.length) u = { list: [{ id: 'main', name: 'My portfolio', created: todayISO() }], current: 'main' };
  if (!u.list.some((x) => x.id === u.current)) u.current = u.list[0].id;
  return u;
}
let USERS = loadUsers();
function keyFor(id) { return id === 'main' ? BASE_KEY : BASE_KEY + '.u.' + id; }
function KEY() { return keyFor(USERS.current); }
function curUser() { return USERS.list.find((x) => x.id === USERS.current); }
function saveUsers() { try { localStorage.setItem(USERS_KEY, JSON.stringify(USERS)); } catch (e) { /* ignore */ } }

/* ---------- sign-in: username + password for each user; the first user ('main') is the admin ---------- */
// Passwords are never stored: only a salted, repeatedly hashed (SHA-256) fingerprint of them is kept on this device.
const SESSION_KEY = 'stockbook.session', IDLE_MS = 30 * 60 * 1000, PW_ITER = 8000;
USERS.list.forEach((u) => { if (!u.role) u.role = u.id === 'main' ? 'admin' : 'user'; });
if (!USERS.list.some((u) => u.role === 'admin')) USERS.list[0].role = 'admin';
function sha256(msg) {
  const K = [0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da, 0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2];
  const b = Array.from(new TextEncoder().encode(msg)), l = b.length * 8;
  b.push(0x80); while (b.length % 64 !== 56) b.push(0);
  for (let i = 7; i >= 0; i--) b.push(i > 3 ? 0 : (l >>> (i * 8)) & 255);
  const H = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19], w = new Array(64);
  const r = (x, n) => (x >>> n) | (x << (32 - n));
  for (let o = 0; o < b.length; o += 64) {
    for (let i = 0; i < 16; i++) w[i] = (b[o + i * 4] << 24) | (b[o + i * 4 + 1] << 16) | (b[o + i * 4 + 2] << 8) | b[o + i * 4 + 3];
    for (let i = 16; i < 64; i++) { const s0 = r(w[i - 15], 7) ^ r(w[i - 15], 18) ^ (w[i - 15] >>> 3), s1 = r(w[i - 2], 17) ^ r(w[i - 2], 19) ^ (w[i - 2] >>> 10); w[i] = (w[i - 16] + s0 + w[i - 7] + s1) | 0; }
    let [a, bb, c, d, e, f, g, h] = H;
    for (let i = 0; i < 64; i++) {
      const t1 = (h + (r(e, 6) ^ r(e, 11) ^ r(e, 25)) + ((e & f) ^ (~e & g)) + K[i] + w[i]) | 0, t2 = ((r(a, 2) ^ r(a, 13) ^ r(a, 22)) + ((a & bb) ^ (a & c) ^ (bb & c))) | 0;
      h = g; g = f; f = e; e = (d + t1) | 0; d = c; c = bb; bb = a; a = (t1 + t2) | 0;
    }
    H[0] = (H[0] + a) | 0; H[1] = (H[1] + bb) | 0; H[2] = (H[2] + c) | 0; H[3] = (H[3] + d) | 0; H[4] = (H[4] + e) | 0; H[5] = (H[5] + f) | 0; H[6] = (H[6] + g) | 0; H[7] = (H[7] + h) | 0;
  }
  return H.map((x) => (x >>> 0).toString(16).padStart(8, '0')).join('');
}
function randHex(n) { const a = new Uint8Array(n); crypto.getRandomValues(a); return Array.from(a, (x) => x.toString(16).padStart(2, '0')).join(''); }
function pwHash(pw, salt, iter) { let h = sha256(salt + ':' + pw); for (let i = 1; i < iter; i++) h = sha256(h + salt); return h; }
function makePw(pw) { const salt = randHex(16); return { salt, iter: PW_ITER, hash: pwHash(pw, salt, PW_ITER) }; }
function checkPw(rec, pw) { return !!(rec && rec.hash && pwHash(pw, rec.salt, rec.iter || PW_ITER) === rec.hash); }
function normUser(v) { return String(v || '').trim().toLowerCase(); }
function badUsername(v, except) {
  const n = normUser(v);
  if (!/^[a-z0-9._-]{3,20}$/.test(n)) return 'A username needs 3 to 20 letters or numbers (dots, dashes and underscores are fine, no spaces).';
  if (USERS.list.some((u) => u !== except && normUser(u.username) === n)) return `The username "${n}" is already taken.`;
  return '';
}
function badPassword(p, p2) {
  if (String(p || '').length < 6) return 'Use a password of at least 6 characters.';
  if (p2 !== undefined && p !== p2) return "The two passwords don't match.";
  return '';
}
let SESSION = null; // id of the signed-in user
const AUTH = { view: 'login', error: '', info: '', code: '' };
function me() { return USERS.list.find((u) => u.id === SESSION) || null; }
function isAdmin() { const m = me(); return !!m && m.role === 'admin'; }
function authed() { return !!me(); }
function needsSetup() { return !USERS.list.some((u) => u.role === 'admin' && u.pw && u.username); }
function touchSession() { if (!SESSION) return; try { sessionStorage.setItem(SESSION_KEY, JSON.stringify({ uid: SESSION, t: Date.now() })); } catch (e) { /* ignore */ } }
function startSession(uid, msg) {
  SESSION = uid; touchSession(); AUTH.error = ''; AUTH.info = '';
  USERS.current = uid; saveUsers(); S = load();
  Object.assign(U, { hFilter: 'All', txType: 'BUY', txDraft: {}, editId: null, txFilter: 'ALL', txSearch: '', divYear: null, yoa: null, pasteOpen: false, hView: 'hand', soldYear: 'ALL', soldSym: 'ALL' });
  if (S.txns.length && !S.snapshots.some((s) => s.date === todayISO())) save();
  if (applyFeed()) save();
  location.hash = '#/overview'; render(); window.scrollTo(0, 0);
  if (msg) toast(msg);
  refreshFeed();
}
function logout(msg) {
  SESSION = null; try { sessionStorage.removeItem(SESSION_KEY); } catch (e) { /* ignore */ }
  S = blankState(); AUTH.view = 'login'; AUTH.error = ''; AUTH.info = msg || 'You have signed out.';
  render(); window.scrollTo(0, 0);
}
// Resume the session after a page reload in the same tab (closing the tab or browser signs you out).
(() => { try { const s = JSON.parse(sessionStorage.getItem(SESSION_KEY) || 'null');
  if (s && USERS.list.some((u) => u.id === s.uid && u.pw) && Date.now() - s.t < IDLE_MS) SESSION = s.uid;
  else sessionStorage.removeItem(SESSION_KEY); } catch (e) { /* ignore */ } })();
if (SESSION && me().role !== 'admin') USERS.current = SESSION;
// Too many wrong passwords: make the next try wait a little.
function lockWait() { try { const l = JSON.parse(localStorage.getItem('stockbook.lockout') || '{}'); return l.until && l.until > Date.now() ? Math.ceil((l.until - Date.now()) / 1000) : 0; } catch (e) { return 0; } }
function noteFail() { try { const l = JSON.parse(localStorage.getItem('stockbook.lockout') || '{}'); l.n = (l.n || 0) + 1;
  if (l.n >= 5) { l.until = Date.now() + 30000 * Math.pow(2, Math.min(l.n - 5, 5)); } localStorage.setItem('stockbook.lockout', JSON.stringify(l)); } catch (e) { /* ignore */ } }
function clearFails() { try { localStorage.removeItem('stockbook.lockout'); } catch (e) { /* ignore */ } }
function recoveryCode() { const c = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', a = new Uint8Array(12); crypto.getRandomValues(a); const s = Array.from(a, (x) => c[x % c.length]).join(''); return s.slice(0, 4) + '-' + s.slice(4, 8) + '-' + s.slice(8); }
function normCode(v) { return String(v || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); }

function authShell(inner) {
  return `<div class="auth-wrap"><div class="auth-card card stack">
    <div class="auth-brand"><svg width="34" height="34" viewBox="0 0 28 28" aria-hidden="true"><rect width="28" height="28" rx="7" fill="#0F766E"/><path d="M7 19l5-5 4 3 6-7" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>Stockbook</div>
    ${AUTH.error ? `<div class="auth-msg err" role="alert">${esc(AUTH.error)}</div>` : ''}${AUTH.info ? `<div class="auth-msg" role="status">${esc(AUTH.info)}</div>` : ''}
    ${inner}</div></div>`;
}
function authPage() {
  if (AUTH.view === 'code') return authShell(`<h1>Save your recovery code</h1>
    <p class="muted">If you ever forget the admin password, this code lets you set a new one. Write it down and keep it somewhere safe. It is shown only now.</p>
    <div class="recovery-code" aria-label="Recovery code">${esc(AUTH.code)}</div>
    <button class="btn primary" data-action="auth-continue">I've saved it, continue</button>`);
  if (needsSetup()) {
    const m = USERS.list.find((u) => u.role === 'admin');
    return authShell(`<h1>Create your admin account</h1>
    <p class="muted">Stockbook now asks for a username and password. You are the <b>admin</b>: you can open every user's portfolio, create users and set their passwords, and change anything. Your existing data stays as it is.</p>
    <form data-submit="setup" class="stack" autocomplete="off">
      <label class="field">Your name<input name="name" maxlength="40" value="${esc(m.name === 'My portfolio' ? '' : m.name)}" placeholder="e.g. Ujith" required></label>
      <label class="field">Username<input name="username" maxlength="20" autocapitalize="none" autocomplete="username" spellcheck="false" placeholder="e.g. ujith" required></label>
      <label class="field">Password<input name="pw" type="password" autocomplete="new-password" required minlength="6"><small>At least 6 characters.</small></label>
      <label class="field">Type the password again<input name="pw2" type="password" autocomplete="new-password" required></label>
      <button class="btn primary" type="submit">Create admin account</button>
    </form>`);
  }
  if (AUTH.view === 'recover') return authShell(`<h1>Reset the admin password</h1>
    <p class="muted">Enter the recovery code you saved when the admin account was created. Other users who forget their password: ask the admin to set a new one.</p>
    <form data-submit="recover" class="stack" autocomplete="off">
      <label class="field">Recovery code<input name="code" autocapitalize="characters" spellcheck="false" placeholder="XXXX-XXXX-XXXX" required></label>
      <label class="field">New admin password<input name="pw" type="password" autocomplete="new-password" required minlength="6"></label>
      <label class="field">Type it again<input name="pw2" type="password" autocomplete="new-password" required></label>
      <button class="btn primary" type="submit">Set new password</button>
      <button type="button" class="link-btn" data-action="auth-view" data-v="login">Back to sign in</button>
    </form>`);
  const wait = lockWait(); if (wait) { clearTimeout(AUTH.timer); AUTH.timer = setTimeout(() => { if (!authed()) render(); }, wait * 1000 + 200); }
  return authShell(`<h1>Sign in</h1>
    <form data-submit="login" class="stack">
      <label class="field">Username<input name="username" maxlength="20" autocapitalize="none" autocomplete="username" spellcheck="false" required autofocus></label>
      <label class="field">Password<input name="pw" type="password" autocomplete="current-password" required></label>
      <button class="btn primary" type="submit" ${wait ? 'disabled' : ''}>${wait ? `Too many tries · wait ${wait}s` : 'Sign in'}</button>
      <button type="button" class="link-btn" data-action="auth-view" data-v="recover">Forgot the admin password?</button>
    </form>
    <p class="muted" style="font-size:12px;margin:0">Forgot your password? Ask the admin to set a new one.</p>`);
}
const AUTH_SUBMITS = {
  setup: (f) => { const d = Object.fromEntries(new FormData(f)), m = USERS.list.find((u) => u.role === 'admin');
    const err = (!cleanName(d.name) && 'Type your name.') || badUsername(d.username, m) || badPassword(d.pw, d.pw2);
    if (err) { AUTH.error = err; return render(); }
    m.name = cleanName(d.name); m.username = normUser(d.username); m.pw = makePw(d.pw);
    const code = recoveryCode(); USERS.recovery = makePw(normCode(code)); saveUsers();
    AUTH.error = ''; AUTH.info = ''; AUTH.code = code; AUTH.view = 'code'; AUTH.pending = m.id; render(); },
  login: (f) => { if (lockWait()) return render(); const d = Object.fromEntries(new FormData(f));
    const u = USERS.list.find((x) => x.username && normUser(x.username) === normUser(d.username));
    if (u && !u.pw) { AUTH.error = `${u.name} has no password yet. Ask the admin to set one.`; return render(); }
    if (!u || !checkPw(u.pw, d.pw)) { noteFail(); AUTH.error = 'Wrong username or password.'; AUTH.info = ''; render(); const i = document.querySelector('[name=username]'); if (i) i.value = d.username || ''; return; }
    clearFails(); startSession(u.id, `Welcome, ${u.name}`); },
  recover: (f) => { if (lockWait()) { AUTH.error = `Too many tries. Wait ${lockWait()} seconds.`; return render(); }
    const d = Object.fromEntries(new FormData(f)), m = USERS.list.find((u) => u.role === 'admin');
    if (!USERS.recovery || !checkPw(USERS.recovery, normCode(d.code))) { noteFail(); AUTH.error = "That recovery code isn't right."; return render(); }
    const err = badPassword(d.pw, d.pw2); if (err) { AUTH.error = err; return render(); }
    clearFails(); m.pw = makePw(d.pw); saveUsers(); startSession(m.id, 'Admin password changed'); }
};
const AUTH_ACTIONS = {
  'auth-view': (el) => { AUTH.view = el.dataset.v; AUTH.error = ''; AUTH.info = ''; render(); },
  'auth-continue': () => { const id = AUTH.pending; AUTH.code = ''; AUTH.view = 'login'; AUTH.pending = null; startSession(id, 'Admin account created'); }
};
// Sign out automatically after 30 minutes without use.
let lastTouch = 0;
['click', 'keydown', 'touchstart'].forEach((ev) => document.addEventListener(ev, () => { if (SESSION && Date.now() - lastTouch > 15000) { lastTouch = Date.now(); touchSession(); } }, { passive: true }));
function idleCheck() { if (!SESSION) return; try { const s = JSON.parse(sessionStorage.getItem(SESSION_KEY) || 'null'); if (s && Date.now() - s.t > IDLE_MS) logout('Signed out after 30 minutes without use.'); } catch (e) { /* ignore */ } }
setInterval(idleCheck, 60000);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') idleCheck(); });

/* ---------- appearance ---------- */
function getTheme() { try { return localStorage.getItem(THEME_KEY) === 'dark' ? 'dark' : 'light'; } catch (e) { return 'light'; } }
function applyTheme(t) { if (t === 'dark') document.documentElement.dataset.theme = 'dark'; else delete document.documentElement.dataset.theme; }

let S = load();
const U = { // screen state that is not saved
  hFilter: 'All', hSort: 'value', txType: 'BUY', txDraft: {}, txFilter: 'ALL', txSearch: '',
  divYear: null, yoa: null, chartRange: 'ALL', pasteOpen: false, hView: 'hand', soldYear: 'ALL', soldSym: 'ALL'
};

/* ---------- storage ---------- */
function load() {
  const base = blankState();
  try {
    const raw = localStorage.getItem(KEY());
    if (raw) {
      const d = JSON.parse(raw);
      return tidyNames(Object.assign(base, d, { settings: Object.assign(base.settings, d.settings || {}) }));
    }
  } catch (e) { /* storage blocked: start empty */ }
  return base;
}
function save(msg) {
  recordSnapshot();
  try { localStorage.setItem(KEY(), JSON.stringify(S)); }
  catch (e) { toast('Could not save. Browser storage is blocked or full - download a backup now.'); return; }
  if (msg) toast(msg);
}

/* ---------- helpers ---------- */
const $ = (sel) => document.querySelector(sel);
function esc(v) { return String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
function num(v) { const n = parseFloat(String(v == null ? '' : v).replace(/,/g, '')); return isFinite(n) ? n : 0; }
function fmt(v, d) { d = d || 0; return (Math.round(v * Math.pow(10, d)) / Math.pow(10, d)).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d }); }
function sg(v, d) { return (v < 0 ? '−' : '+') + fmt(Math.abs(v), d); }
function pct(v, d) { return sg(v, d == null ? 1 : d) + '%'; }
function cls(v) { return v > 0 ? 'gain' : v < 0 ? 'loss' : 'muted'; }
function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
function todayISO() { const d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); }
function dLabel(iso) { if (!iso) return '—'; const [y, m, d] = iso.split('-'); return `${+d} ${MONTHS[+m - 1]} ${y}`; }
function normSym(s) { s = String(s || '').trim().toUpperCase().replace(/\s+/g, ''); if (s && s.indexOf('.') < 0) s += '.N0000'; return s; }
function short(sym) { return String(sym).split('.')[0]; }
// Company names are shown the way the CSE writes them: "Capital Alliance PLC" - capitalised words (not ALL CAPS or all
// lowercase), short words like "of"/"and" in lowercase, known abbreviations kept upper case, and "PLC" at the end.
function formatName(raw) {
  let s = String(raw == null ? '' : raw).replace(/\s+/g, ' ').trim();
  if (!s) return '';
  let tail = '';
  const m = s.match(/\s*(\((?:non[\s-]*voting|voting)\))\s*$/i);
  if (m) { tail = ' (' + (/non/i.test(m[1]) ? 'Non-Voting' : 'Voting') + ')'; s = s.slice(0, m.index).trim(); }
  s = s.replace(/[\s,]*\b(p\.?\s*l\.?\s*c\.?|public\s+limited\s+company)\s*$/i, '').trim(); // drop any PLC; added back once below
  const shouting = s === s.toUpperCase(); // ALL CAPS input: re-case every word; otherwise keep short all-caps words the user typed on purpose
  const word = (w, i) => {
    if (!shouting && /^[A-Z]{2,5}$/.test(w.replace(/[^A-Za-z]/g, "")) && w === w.toUpperCase()) return w;
    if (NAME_ACRONYMS.has(w.replace(/[^A-Za-z]/g, '').toUpperCase()) && /^[^A-Za-z]*[A-Za-z]+[^A-Za-z]*$/.test(w)) return w.toUpperCase();
    if (/[a-z]/.test(w) && /[A-Z]/.test(w.slice(1))) return w;            // deliberate mixed case, e.g. "McLarens", "SriLankan"
    const lw = w.toLowerCase();
    if (i > 0 && NAME_SMALL.has(lw)) return lw;
    return lw.replace(/(^|[(\-/.'’])([a-z])/g, (all, p, c) => (p === "'" || p === '’' ? p + c : p + c.toUpperCase())); // "people's", "(ceylon)", "co-op"
  };
  s = s.split(' ').map(word).join(' ');
  return s ? s + ' PLC' + tail : '';
}
function nameOf(sym) { return formatName(S.stocks[sym] && S.stocks[sym].name) || (CSE_MAP.get(sym) || {}).name || (FEED ? feedName(sym) : '') || ''; }
function tidyNames(state) { Object.keys(state.stocks || {}).forEach((k) => { const x = state.stocks[k]; if (x && x.name) x.name = formatName(x.name); }); return state; }
function symCell(sym) { const n = nameOf(sym); return `<div class="sym">${esc(sym)}</div>${n ? `<div class="sub-line">${esc(n)}</div>` : ''}`; }
function sectorOf(sym) { const own = S.stocks[sym] && S.stocks[sym].sector; return (own && own !== 'Other' ? own : (CSE_MAP.get(sym) || {}).sector) || own || 'Other'; }
function yoaStart(iso) { const y = +iso.slice(0, 4), m = +iso.slice(5, 7); return m >= 4 ? y : y - 1; }
function yoaLabel(y) { return `${y}/${String((y + 1) % 100).padStart(2, '0')}`; }
function knownSyms() {
  const set = new Set(Object.keys(S.stocks));
  S.txns.forEach((t) => t.sym && set.add(t.sym));
  S.watch.forEach((w) => set.add(w.sym));
  return [...set].sort();
}

/* ---------- symbol suggestions & auto-fill ---------- */
// Directory = built-in CSE list (cse-companies.js) + every stock this user has added (theirs win).
const CSE_MAP = new Map((window.CSE_COMPANIES || []).map((r) => [r[0], { sym: r[0], name: formatName(r[1]), sector: r[2] }]));

/* ---------- automatic CSE closing prices ---------- */
// A daily job on GitHub (.github/workflows/prices.yml) saves the CSE's closing prices to prices.json next to the app.
// The app reads it (from the same site, or from the live site when opened as a file) and fills in prices for your stocks.
const FEED_REMOTE = 'https://ujithskbj-source.github.io/stockbook/prices.json';
const FEED_KEY = 'stockbook.feed';
let FEED = (() => { try { const f = JSON.parse(localStorage.getItem(FEED_KEY) || 'null'); return f && f.stocks ? f : null; } catch (e) { return null; } })();
const FEEDST = { loading: false, error: '', checked: 0 };
function feedName(sym) { const f = FEED && FEED.stocks[sym]; return f ? formatName(f.n) : ''; }
// Put the feed's closing prices on every stock this user has (unless they typed a price for a later day).
function applyFeed() {
  if (!FEED || !FEED.stocks) return 0;
  const d = FEED.tradeDate; let n = 0;
  new Set(knownSyms().concat(compute().holdings.map((h) => h.sym))).forEach((sym) => {
    const f = FEED.stocks[sym]; if (!f) return;
    const ex = S.prices[sym];
    if (ex && !ex.auto && ex.date && ex.date > d) return;
    if (ex && ex.auto && ex.date === d && ex.ltp === f.c && ex.prev === f.p) return;
    S.prices[sym] = { ltp: f.c, prev: f.p, date: d, auto: true }; n++;
  });
  return n;
}
async function refreshFeed(force) {
  if (!authed()) return;
  if (FEEDST.loading || (!force && Date.now() - FEEDST.checked < 15 * 60 * 1000)) return;
  FEEDST.loading = true; FEEDST.error = ''; if (force) render(true);
  const urls = /^https?:$/.test(location.protocol) ? ['prices.json', FEED_REMOTE] : [FEED_REMOTE];
  let got = null;
  for (const u of urls) {
    try { const r = await fetch(u + '?t=' + Date.now(), { cache: 'no-store' }); if (!r.ok) continue;
      const d = await r.json(); if (d && d.stocks && d.tradeDate) { got = d; break; } } catch (e) { /* try the next one */ }
  }
  FEEDST.loading = false; FEEDST.checked = Date.now();
  if (got) { FEED = got; try { localStorage.setItem(FEED_KEY, JSON.stringify(got)); } catch (e) { /* ignore */ } }
  else FEEDST.error = navigator.onLine === false ? 'You are offline.' : "Couldn't reach the price file.";
  const n = applyFeed(); if (n) save();
  if (force) toast(got ? (n ? `Updated ${n} price${n === 1 ? '' : 's'} to the CSE close of ${dLabel(got.tradeDate)}` : `Prices are already up to date (CSE close of ${dLabel(got.tradeDate)})`) : FEEDST.error + ' Showing the last prices saved.');
  const a = document.activeElement, typing = a && /INPUT|TEXTAREA|SELECT/.test(a.tagName) && a.closest('#app');
  if (!typing && ['overview', 'holdings', 'watchlist', 'dividends'].includes(route())) render(true);
}
function feedStatus() {
  if (FEEDST.loading) return '<span class="spin" aria-hidden="true"></span> Checking for the latest CSE prices…';
  if (!FEED) return `Automatic prices aren't available yet${FEEDST.error ? ' (' + esc(FEEDST.error) + ')' : ''}. You can type prices in below.`;
  const age = Math.round((new Date(todayISO()) - new Date(FEED.tradeDate)) / 864e5);
  return `<b>CSE closing prices for ${new Date(FEED.tradeDate + 'T00:00').toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}</b> · updated automatically after the market closes (2:30 pm)${age > 4 ? ` · <span style="color:var(--warn-ink)">${age} days old</span>` : ''}${FEEDST.error ? ` · <span class="muted">${esc(FEEDST.error)}</span>` : ''}`;
}
function directory() {
  const m = new Map(CSE_MAP);
  if (FEED) Object.keys(FEED.stocks).forEach((s) => { if (!m.has(s)) m.set(s, { sym: s, name: feedName(s), sector: "Other" }); });
  knownSyms().forEach((s) => { const b = CSE_MAP.get(s) || {}, x = S.stocks[s] || {};
    m.set(s, { sym: s, name: formatName(x.name) || b.name || '', sector: (x.sector && x.sector !== 'Other' ? x.sector : b.sector) || x.sector || 'Other', mine: true }); });
  return m;
}
function lookupSym(raw) {
  const q = String(raw || '').trim().toUpperCase().replace(/\s+/g, ''); if (!q) return null;
  const d = directory(); return d.get(q) || d.get(normSym(q)) || null;
}
function suggestList(q, mode) {
  q = String(q || '').trim().toUpperCase(); if (!q) return [];
  const c = mode === 'sell' ? compute() : null;
  const held = c ? new Set(c.holdings.map((h) => h.sym)) : null;
  const out = [];
  directory().forEach((x) => {
    if (held && !held.has(x.sym)) return;
    const s = short(x.sym), n = x.name.toUpperCase();
    let score = -1;
    if (s === q || x.sym === q) score = 0; else if (s.startsWith(q)) score = 1; else if (n.startsWith(q)) score = 2;
    else if (n.split(/[\s(&]+/).some((w) => w.startsWith(q))) score = 3; else if (s.includes(q)) score = 4; else if (n.includes(q)) score = 5;
    if (score >= 0) out.push({ x, score: score - (x.mine ? 0.5 : 0) });
  });
  return out.sort((a, b) => a.score - b.score || a.x.sym.localeCompare(b.x.sym)).slice(0, 8).map((o) => o.x);
}
function hl(text, q) {
  const i = text.toUpperCase().indexOf(q.toUpperCase());
  return i < 0 || !q ? esc(text) : esc(text.slice(0, i)) + '<mark>' + esc(text.slice(i, i + q.length)) + '</mark>' + esc(text.slice(i + q.length));
}
const AC = { el: null, items: [], idx: -1 };
function acBox(el) { return el.parentElement.querySelector('.ac-list'); }
function acOpen(el) {
  const box = acBox(el); if (!box) return;
  const q = el.value.trim(); AC.el = el; AC.items = suggestList(q, el.dataset.suggest); AC.idx = AC.items.length ? 0 : -1;
  const c = el.dataset.suggest === 'sell' || AC.items.some((x) => x.mine) ? compute() : null;
  if (!q || !AC.items.length) {
    box.innerHTML = q ? `<div class="ac-empty">${el.dataset.suggest === 'sell' ? "You don't hold a stock matching" : 'No match in the list for'} "${esc(q)}".${el.dataset.suggest === 'sell' ? '' : ' You can still type the full symbol, e.g. ABCD.N0000.'}</div>` : '';
    box.hidden = !q; el.setAttribute('aria-expanded', String(!!q)); return;
  }
  box.innerHTML = AC.items.map((x, i) => { const p = c && c.pos[x.sym];
    return `<div class="ac-item" role="option" id="ac-opt-${i}" data-i="${i}" aria-selected="${i === AC.idx}">
      <span class="ac-sym">${hl(short(x.sym), q)}<small>.${esc(x.sym.split('.')[1] || '')}</small></span>
      <span class="ac-name"><span class="ac-n">${hl(x.name || '(no name)', q)}</span><small>${esc(x.sector)}${p && p.qty ? ` · you hold ${fmt(p.qty)}` : x.mine ? ' · yours' : ''}</small></span></div>`; }).join('');
  box.hidden = false; el.setAttribute('aria-expanded', 'true'); el.setAttribute('aria-activedescendant', 'ac-opt-0');
}
function acClose() { if (!AC.el) return; const box = acBox(AC.el); if (box) box.hidden = true; AC.el.setAttribute('aria-expanded', 'false'); AC.el.removeAttribute('aria-activedescendant'); AC.el = null; AC.items = []; AC.idx = -1; }
function acMove(d) {
  if (!AC.items.length) return; AC.idx = (AC.idx + d + AC.items.length) % AC.items.length;
  acBox(AC.el).querySelectorAll('.ac-item').forEach((n, i) => { n.setAttribute('aria-selected', String(i === AC.idx)); if (i === AC.idx) n.scrollIntoView({ block: 'nearest' }); });
  AC.el.setAttribute('aria-activedescendant', 'ac-opt-' + AC.idx);
}
function acPick(i) {
  const el = AC.el, x = AC.items[i]; if (!el || !x) return;
  el.value = x.sym; acClose(); fillFromSym(el, true);
  const next = el.form && (el.form.elements.qty || el.form.elements.target || el.form.elements.label || el.form.elements.value); if (next) next.focus();
}
// Fill company name / sector (only fields that are empty or were filled automatically) and show what was found.
function fillFromSym(el, picked) {
  const f = el.form, info = el.closest('.field').querySelector('.ac-info'), raw = el.value.trim();
  const hit = lookupSym(raw);
  if (hit) el.value = hit.sym;
  const setIf = (name, v) => { const inp = f && f.elements[name]; if (!inp || inp.type === 'hidden') return;
    if (!inp.value.trim() || inp.dataset.auto === '1') { inp.value = v || ''; inp.dataset.auto = v ? '1' : ''; } };
  if (hit) { setIf('name', hit.name); if (f && f.elements.sector && f.elements.sector.tagName === 'INPUT') setIf('sector', hit.sector); }
  else { ['name', 'sector'].forEach((n) => { const inp = f && f.elements[n]; if (inp && inp.dataset.auto === '1') { inp.value = ''; inp.dataset.auto = ''; } }); }
  if (info) info.innerHTML = !raw ? '' : hit ? `<span class="gain">✓</span> ${esc(hit.name || hit.sym)} · ${esc(hit.sector)}${S.stocks[hit.sym] ? '' : el.dataset.suggest === 'tx' && U.txType === 'BUY' ? ' · <span class="muted">new to your portfolio</span>' : ''}`
    : `Not in Stockbook's list${f && f.elements.name ? ': fill in the company name' + (f.elements.sector ? ' and sector' : '') + ' below' : ''}. Check the symbol on the CSE website.`;
  if (f && f.id === 'tx-form') updateTxSummary(true);
  if (picked && f && f.id === 'tx-form') U.txDraft = Object.assign(U.txDraft || {}, readTxForm() || {});
}
document.addEventListener('input', (e) => { const el = e.target.closest('[data-suggest]'); if (el) { acOpen(el); const info = el.closest('.field').querySelector('.ac-info'); if (info) info.innerHTML = ''; } });
document.addEventListener('focusin', (e) => { const el = e.target.closest('[data-suggest]'); if (el && el.value.trim() && !lookupSym(el.value)) acOpen(el); });
document.addEventListener('keydown', (e) => {
  const el = e.target.closest('[data-suggest]'); if (!el || AC.el !== el) return;
  if (e.key === 'ArrowDown') { e.preventDefault(); acMove(1); }
  else if (e.key === 'ArrowUp') { e.preventDefault(); acMove(-1); }
  else if (e.key === 'Enter' && AC.idx >= 0) { e.preventDefault(); acPick(AC.idx); }
  else if (e.key === 'Escape' || e.key === 'Tab') { if (e.key === 'Tab' && AC.idx >= 0 && el.value.trim() && !lookupSym(el.value)) acPick(AC.idx); else acClose(); }
});
document.addEventListener('pointerdown', (e) => {
  const it = e.target.closest('.ac-item'); if (it) { e.preventDefault(); acPick(+it.dataset.i); return; }
  if (AC.el && !e.target.closest('.ac')) acClose();
});
document.addEventListener('focusout', (e) => { const el = e.target.closest('[data-suggest]'); if (!el) return;
  setTimeout(() => { if (document.activeElement !== el) { if (AC.el === el) acClose(); fillFromSym(el); } }, 120); });
function symField(label, mode, value, placeholder, extra) {
  return `<label class="field">${label}<div class="ac"><input name="sym" ${extra || ''} value="${esc(value || '')}" placeholder="${placeholder}" data-suggest="${mode}" role="combobox" aria-autocomplete="list" aria-expanded="false" autocomplete="off" autocapitalize="characters" spellcheck="false"><div class="ac-list" role="listbox" hidden></div></div><small class="ac-info"></small></label>`;
}
let toastTimer;
function toast(msg) {
  const t = $('#toast'); t.textContent = msg; t.classList.remove('hidden');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.add('hidden'), 3200);
}
function download(name, text, type) {
  const blob = new Blob([text], { type: type || 'text/plain' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
}
function csv(rows) { return rows.map((r) => r.map((c) => { const s = String(c == null ? '' : c); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }).join(',')).join('\r\n'); }

/* ---------- the calculation engine ---------- */
function compute() {
  const txns = S.txns.slice().sort((a, b) => a.date.localeCompare(b.date) || a.created - b.created);
  const pos = {}; let cash = 0, deposits = 0;
  const realised = [], divs = [];
  for (const t of txns) {
    if (t.type === 'DEP') { cash += t.amount; deposits += t.amount; }
    else if (t.type === 'WDL') { cash -= t.amount; deposits -= t.amount; }
    else if (t.type === 'BUY') {
      const p = pos[t.sym] || (pos[t.sym] = { qty: 0, cost: 0, first: null, bought: 0 });
      if (p.qty <= 1e-9) p.first = t.date; // a new position starts
      p.bought += t.qty;
      const gross = t.qty * t.price;
      p.qty += t.qty; p.cost += gross + t.fee; cash -= gross + t.fee;
    } else if (t.type === 'SELL') {
      const p = pos[t.sym] || (pos[t.sym] = { qty: 0, cost: 0, first: t.date, bought: 0 });
      const opened = p.first, before = p.qty;
      const avg = p.qty > 0 ? p.cost / p.qty : 0;
      const costOut = avg * t.qty, proceeds = t.qty * t.price - t.fee;
      p.qty -= t.qty; p.cost -= costOut; if (p.qty <= 1e-9) { p.qty = 0; p.cost = 0; p.first = null; }
      cash += proceeds;
      const days = opened ? Math.round((new Date(t.date) - new Date(opened)) / 864e5) : 0;
      realised.push({ t, avg, cost: costOut, proceeds, gross: t.qty * t.price, fee: t.fee, gain: proceeds - costOut, pct: costOut ? (proceeds - costOut) / costOut * 100 : 0, opened, days, heldBefore: before, left: p.qty });
    } else if (t.type === 'DIV') {
      const gross = t.qty * t.price, net = gross - t.wht;
      cash += net; divs.push({ t, gross, wht: t.wht, net });
    }
  }
  const holdings = [];
  let invested = 0, value = 0, day = 0, prevValue = 0;
  for (const sym of Object.keys(pos)) {
    const p = pos[sym]; if (p.qty <= 0) continue;
    const pr = S.prices[sym] || {};
    const avg = p.cost / p.qty;
    const ltp = pr.ltp || avg, prev = pr.prev || ltp;
    const v = p.qty * ltp;
    holdings.push({ sym, name: nameOf(sym), sector: sectorOf(sym), qty: p.qty, avg, cost: p.cost, ltp, prev, priced: !!pr.ltp, pdate: pr.date || '', auto: !!pr.auto, since: p.first,
      value: v, pl: v - p.cost, plPct: p.cost ? (v - p.cost) / p.cost * 100 : 0, day: (ltp - prev) * p.qty, dayPct: prev ? (ltp / prev - 1) * 100 : 0 });
    invested += p.cost; value += v; day += (ltp - prev) * p.qty; prevValue += prev * p.qty;
  }
  const total = value + cash;
  holdings.forEach((h) => { h.weight = total ? h.value / total * 100 : 0; });
  const sectors = {};
  holdings.forEach((h) => { sectors[h.sector] = (sectors[h.sector] || 0) + h.value; });
  return { holdings, realised, divs, cash, deposits, invested, value, total, day, dayPct: prevValue ? day / prevValue * 100 : 0, sectors, pos };
}
function recordSnapshot() {
  if (!S.txns.length) return;
  const c = compute(), d = todayISO();
  const snap = { date: d, total: Math.round(c.total), deposits: Math.round(c.deposits) };
  const i = S.snapshots.findIndex((s) => s.date === d);
  if (i >= 0) S.snapshots[i] = snap; else S.snapshots.push(snap);
  S.snapshots.sort((a, b) => a.date.localeCompare(b.date));
}
function alertStatus(a, c) {
  const h = c.holdings.find((x) => x.sym === a.sym);
  const pr = S.prices[a.sym] || {};
  const ltp = pr.ltp, prev = pr.prev;
  switch (a.kind) {
    case 'above': return { text: `${short(a.sym)} at or above ${fmt(a.value, 2)}`, hit: ltp != null && ltp >= a.value, tag: 'Price' };
    case 'below': return { text: `${short(a.sym)} at or below ${fmt(a.value, 2)}`, hit: ltp != null && ltp <= a.value, tag: 'Price' };
    case 'day': return { text: `${short(a.sym)} moves ${fmt(a.value, 1)}% in a day`, hit: !!(ltp && prev) && Math.abs(ltp / prev - 1) * 100 >= a.value, tag: 'Move' };
    case 'cost': return { text: `${short(a.sym)} ${fmt(a.value, 1)}% below my cost`, hit: !!h && h.ltp <= h.avg * (1 - a.value / 100), tag: 'Cost' };
    case 'sector': { const sp = c.total ? (c.sectors[a.sym] || 0) / c.total * 100 : 0;
      return { text: `${a.sym} above ${fmt(a.value, 1)}% of portfolio`, hit: sp > a.value, tag: 'Sector', now: `Now ${fmt(sp, 1)}%` }; }
    case 'portfolio': return { text: `Portfolio moves ${fmt(a.value, 1)}% in a day`, hit: Math.abs(c.dayPct) >= a.value, tag: 'Portfolio' };
  }
  return { text: '?', hit: false, tag: '' };
}

/* ---------- small chart builders ---------- */
function lineChart(points) {
  if (points.length < 2) return '<div class="empty">The chart fills in as you use Stockbook. Each day you update prices, today\'s value is recorded.</div>';
  const vals = points.flatMap((p) => [p.total, p.deposits]);
  let min = Math.min(...vals), max = Math.max(...vals); if (max === min) { max += 1; min -= 1; }
  const pad = (max - min) * 0.08; min -= pad; max += pad;
  const x = (i) => (i * 800 / (points.length - 1)).toFixed(1);
  const y = (v) => (10 + (1 - (v - min) / (max - min)) * 200).toFixed(1);
  const pl = points.map((p, i) => `${x(i)},${y(p.total)}`).join(' ');
  const dl = points.map((p, i) => `${x(i)},${y(p.deposits)}`).join(' ');
  const mid = points[Math.floor((points.length - 1) / 2)];
  return `<svg viewBox="0 0 800 220" preserveAspectRatio="none" role="img" aria-label="Portfolio value over time" style="width:100%;height:240px;display:block">
    ${[10, 76, 143].map((yy) => `<line x1="0" y1="${yy}" x2="800" y2="${yy}" style="stroke:var(--grid)" vector-effect="non-scaling-stroke"/>`).join('')}
    <line x1="0" y1="210" x2="800" y2="210" style="stroke:var(--border)" vector-effect="non-scaling-stroke"/>
    <polygon points="${pl} 800,210 0,210" fill="#0F766E" fill-opacity=".08"/>
    <polyline points="${dl}" fill="none" stroke="#94A3B8" stroke-width="2" stroke-dasharray="5 4" vector-effect="non-scaling-stroke"/>
    <polyline points="${pl}" fill="none" stroke="#0F766E" stroke-width="2.5" vector-effect="non-scaling-stroke"/>
  </svg>
  <div class="num" style="display:flex;justify-content:space-between;font-size:12px;color:var(--muted);margin-top:4px">
    <span>${dLabel(points[0].date)}</span><span>${dLabel(mid.date)}</span><span>${dLabel(points[points.length - 1].date)}</span></div>`;
}
function donut(segs, centre, sub) {
  let off = 0;
  const circles = segs.map((s) => { const c = `<circle cx="75" cy="75" r="58" pathLength="100" style="stroke:${s.color}" stroke-dasharray="${s.pct.toFixed(2)} ${(100 - s.pct).toFixed(2)}" stroke-dashoffset="${(-off).toFixed(2)}"/>`; off += s.pct; return c; }).join('');
  return `<svg width="150" height="150" viewBox="0 0 150 150" role="img" aria-label="Allocation chart" style="flex-shrink:0">
    <circle cx="75" cy="75" r="58" fill="none" style="stroke:var(--track)" stroke-width="22"/>
    <g transform="rotate(-90 75 75)" fill="none" stroke-width="22">${circles}</g>
    <text x="75" y="73" text-anchor="middle" font-family="Space Grotesk,Segoe UI,sans-serif" font-size="20" font-weight="700" style="fill:var(--ink)">${esc(centre)}</text>
    <text x="75" y="91" text-anchor="middle" font-size="11" style="fill:var(--muted)">${esc(sub)}</text></svg>`;
}

/* ---------- pages ---------- */
function head(eyebrow, title, right) {
  return `<header class="page-head"><div><div class="eyebrow">${eyebrow}</div><h1>${title}</h1></div><div class="row no-print" style="gap:8px;align-items:center">${right || ''}</div></header>`;
}
const addBtn = '<a class="btn primary" href="#/transactions">+ Add transaction</a>';

function pageWelcome() {
  return `<div class="wrap">${head('Your CSE portfolio, kept on this device', 'Welcome to Stockbook')}
  <section class="welcome">
    <h2>Get started</h2>
    <ol>
      <li>Add a <b>Deposit</b> for the cash you put into your CDS / broker account.</li>
      <li>Add each <b>Buy</b> from your broker's contract notes (date, quantity, price, fees).</li>
      <li>Prices update <b>automatically</b> from the CSE after each trading day. Open <b>Holdings</b> to see your shares at today's and yesterday's close.</li>
      <li>Go to <b>Settings &amp; backup</b> and download a backup now and then.</li>
    </ol>
    <div class="row" style="gap:8px">
      <a class="btn primary" href="#/transactions">Add my first transaction</a>
      <button class="btn" data-action="load-sample">Try it with sample data</button>
      <button class="btn" data-action="restore">Restore a backup</button>
    </div>
    <div class="muted" style="font-size:13px">Your data never leaves this device. It is saved in this browser (or the installed app), so always open Stockbook the same way.</div>
  </section></div>`;
}

function pageOverview() {
  if (!S.txns.length) return pageWelcome();
  const c = compute(), yr = todayISO().slice(0, 4);
  const divYr = c.divs.filter((d) => d.t.date.startsWith(yr)).reduce((a, d) => a + d.net, 0);
  const realYr = c.realised.filter((r) => r.t.date.startsWith(yr)).reduce((a, r) => a + r.gain, 0);
  const unreal = c.value - c.invested;
  const realAll = c.realised.reduce((a, r) => a + r.gain, 0), divAll = c.divs.reduce((a, d) => a + d.net, 0);
  const current = c.total - c.deposits; // = unrealised + realised + dividends received
  // chart
  let pts = S.snapshots.slice();
  const cut = { '1M': 31, '3M': 92, '6M': 183, '1Y': 366 }[U.chartRange];
  if (cut) { const d = new Date(); d.setDate(d.getDate() - cut); const iso = d.toISOString().slice(0, 10); pts = pts.filter((p) => p.date >= iso); }
  const growth = pts.length > 1 ? (pts[pts.length - 1].total - pts[0].total) : 0;
  const flow = pts.length > 1 ? (pts[pts.length - 1].deposits - pts[0].deposits) : 0;
  // sectors
  const secs = Object.entries(c.sectors).sort((a, b) => b[1] - a[1]);
  const segs = secs.map(([k, v], i) => ({ label: k, pct: c.total ? v / c.total * 100 : 0, color: PALETTE[i % (PALETTE.length - 1)] }));
  if (c.cash > 0 && c.total) segs.push({ label: 'Cash', pct: c.cash / c.total * 100, color: 'var(--cash-seg)' });
  const over = segs.filter((s) => s.label !== 'Cash' && s.pct > S.settings.sectorLimit);
  const top = c.holdings.slice().sort((a, b) => b.value - a.value).slice(0, 5);
  const recent = S.txns.slice().sort((a, b) => b.date.localeCompare(a.date) || b.created - a.created).slice(0, 5);
  const hits = S.alerts.filter((a) => a.on).map((a) => ({ a, s: alertStatus(a, c) })).filter((x) => x.s.hit);
  const soon = S.upcoming.filter((u) => u.xd && u.xd >= todayISO()).sort((a, b) => a.xd.localeCompare(b.xd)).slice(0, 3);
  const unpriced = c.holdings.filter((h) => !h.priced).length;

  return `<div class="wrap">
  ${head(`As of ${dLabel(todayISO())} · All values in LKR${S.sample ? ' · <b>Sample data</b>' : ''}`, 'Portfolio overview',
    `<button class="btn" data-action="export-holdings">Export CSV</button>${addBtn}`)}
  ${unpriced ? `<div class="note no-print">${unpriced} holding${unpriced > 1 ? 's have' : ' has'} no price yet, so ${unpriced > 1 ? 'they are' : 'it is'} valued at cost. <a href="#/holdings">Enter prices</a>.</div>` : ''}
  <section class="kpis" aria-label="Summary">
    <div class="card kpi big"><div class="label">Total portfolio value</div><div class="value">LKR ${fmt(c.total)}</div>
      <div class="sub ${cls(c.day)}" style="font-weight:600">${c.day >= 0 ? '▲' : '▼'} ${fmt(Math.abs(c.day))} (${pct(c.dayPct, 2)}) today</div></div>
    <div class="card kpi big"><div class="label">Current gain / loss</div>
      <div class="value ${cls(current)}">${current >= 0 ? '▲' : '▼'} LKR ${fmt(Math.abs(current))} <span style="font-size:18px">${c.deposits > 0 ? pct(current / c.deposits * 100) : ''}</span></div>
      <div class="sub">vs LKR ${fmt(c.deposits)} you put in · unrealised <b class="${cls(unreal)}">${sg(unreal)}</b> · sold <b class="${cls(realAll)}">${sg(realAll)}</b> · dividends <b class="${cls(divAll)}">${sg(divAll)}</b></div></div>
    <div class="card kpi"><div class="label">Invested (cost basis)</div><div class="value">${fmt(c.invested)}</div><div class="sub">+ ${fmt(c.cash)} cash</div></div>
    <div class="card kpi"><div class="label">Unrealised gain</div><div class="value ${cls(unreal)}">${sg(unreal)}</div><div class="sub ${cls(unreal)}" style="font-weight:600">${c.invested ? pct(unreal / c.invested * 100) : '—'} on cost</div></div>
    <div class="card kpi"><div class="label">Dividends ${yr}</div><div class="value">${fmt(divYr)}</div><div class="sub">Realised P/L ${sg(realYr)}</div></div>
  </section>
  <div class="row">
    <section class="card grow2 stack" aria-labelledby="perf-h">
      <div class="card-head" style="margin:0"><div><h2 id="perf-h">Value over time</h2>
        <div class="eyebrow num">${pts.length > 1 ? `Change <b class="${cls(growth)}">${sg(growth)}</b>, of which <b>${sg(flow)}</b> was money you added or took out` : 'Recorded each day you use Stockbook'}</div></div>
        <div class="seg" role="group" aria-label="Time range">${['1M', '3M', '6M', '1Y', 'ALL'].map((r) => `<button type="button" data-action="range" data-v="${r}" aria-pressed="${U.chartRange === r}">${r === 'ALL' ? 'All' : r}</button>`).join('')}</div></div>
      ${lineChart(pts)}
      <div class="legend"><span><i style="background:#0F766E"></i>Portfolio value</span><span><i style="background:none;border-top:2px dashed #94A3B8;height:0"></i>Money put in (net deposits)</span></div>
    </section>
    <section class="card grow1 stack" aria-labelledby="alloc-h">
      <h2 id="alloc-h">Allocation by sector</h2>
      <div class="row" style="align-items:center;gap:20px">${donut(segs, c.holdings.length, c.holdings.length === 1 ? 'stock' : 'stocks')}
        <div class="stack num" style="flex:1 1 140px;gap:8px;font-size:13px">${segs.map((s) => `<div style="display:flex;gap:8px;align-items:center"><span style="width:10px;height:10px;border-radius:3px;background:${s.color}"></span><span style="flex:1">${esc(s.label)}</span><b>${fmt(s.pct, 1)}%</b></div>`).join('')}</div></div>
      ${over.map((o) => `<div class="note">${esc(o.label)} is above your ${fmt(S.settings.sectorLimit)}% sector limit.</div>`).join('')}
    </section>
  </div>
  <div class="row">
    <section class="card grow2" aria-labelledby="top-h">
      <div class="card-head"><h2 id="top-h">Top holdings</h2><a href="#/holdings" style="font-weight:600;font-size:13px">View all ${c.holdings.length} →</a></div>
      <div class="table-box"><table style="min-width:520px"><thead><tr><th class="l">Stock</th><th>LTP</th><th>Value</th><th>P/L</th><th>Weight</th></tr></thead><tbody>
      ${top.map((h) => `<tr><td class="l"><div class="sym">${esc(h.sym)}</div><div class="sub-line">${esc(h.name)}</div></td><td>${fmt(h.ltp, 2)}</td><td><b>${fmt(h.value)}</b></td><td class="${cls(h.pl)}" style="font-weight:600">${sg(h.pl)} (${pct(h.plPct)})</td><td>${fmt(h.weight, 1)}%</td></tr>`).join('') || '<tr><td colspan="5" class="empty">No holdings yet.</td></tr>'}
      </tbody></table></div>
    </section>
    <div class="grow1 stack" style="gap:16px">
      <section class="card" aria-labelledby="tx-h">
        <div class="card-head" style="margin-bottom:4px"><h2 id="tx-h">Recent activity</h2><a href="#/transactions" style="font-weight:600;font-size:13px">All →</a></div>
        ${recent.map(activityRow).join('')}
      </section>
      <section class="card" aria-labelledby="al-h">
        <div class="card-head" style="margin-bottom:4px"><h2 id="al-h">Alerts</h2><a href="#/watchlist" style="font-weight:600;font-size:13px">Manage →</a></div>
        ${hits.map((x) => `<div class="list-row"><span class="grow">${esc(x.s.text)}</span><span class="badge b-warn">${esc(x.s.now || 'Triggered')}</span></div>`).join('')}
        ${soon.map((u) => `<div class="list-row"><span class="grow">${esc(short(u.sym))} XD date · ${dLabel(u.xd)}</span><span class="badge b-div">Dividend</span></div>`).join('')}
        ${!hits.length && !soon.length ? '<div class="muted" style="font-size:13px">Nothing needs your attention.</div>' : ''}
      </section>
    </div>
  </div></div>`;
}
function activityRow(t) {
  const b = { BUY: 'b-buy', SELL: 'b-sell', DIV: 'b-div', DEP: 'b-cash', WDL: 'b-cash' }[t.type];
  const tag = { BUY: 'BUY', SELL: 'SELL', DIV: 'DIV', DEP: 'DEP', WDL: 'WDL' }[t.type];
  const title = t.sym || (t.type === 'DEP' ? 'Cash deposit' : 'Cash withdrawal');
  const detail = t.type === 'BUY' || t.type === 'SELL' ? `${fmt(t.qty)} @ ${fmt(t.price, 2)}` : t.type === 'DIV' ? `${fmt(t.price, 2)} per share` : (t.note || 'Cash');
  const amt = txAmount(t);
  return `<div class="list-row num"><span class="badge ${b}" style="width:48px;text-align:center">${tag}</span><div class="grow"><div class="sym">${esc(title)}${t.sym && nameOf(t.sym) ? ` <span class="sub-line" style="font-weight:400">${esc(nameOf(t.sym))}</span>` : ''}</div><div class="sub-line">${esc(detail)} · ${dLabel(t.date)}</div></div><b>${fmt(Math.abs(amt))}</b></div>`;
}
function txAmount(t) {
  if (t.type === 'BUY') return -(t.qty * t.price + t.fee);
  if (t.type === 'SELL') return t.qty * t.price - t.fee;
  if (t.type === 'DIV') return t.qty * t.price - t.wht;
  if (t.type === 'DEP') return t.amount;
  return -t.amount;
}

function pageHoldings() {
  const c = compute();
  const tabs = `<div class="seg no-print view-tabs" role="tablist" aria-label="Holdings view">
    <button type="button" role="tab" data-action="hview" data-v="hand" aria-pressed="${U.hView !== 'sold'}" aria-selected="${U.hView !== 'sold'}">In my hand · ${c.holdings.length}</button>
    <button type="button" role="tab" data-action="hview" data-v="sold" aria-pressed="${U.hView === 'sold'}" aria-selected="${U.hView === 'sold'}">Sold · ${c.realised.length}</button></div>`;
  return U.hView === 'sold' ? pageSold(c, tabs) : pageInHand(c, tabs);
}
function priceNote(h) {
  if (!h.priced) return '<div class="sub-line" style="color:var(--warn-ink)">no price yet</div>';
  if (FEED && h.auto && h.pdate === FEED.tradeDate) return '';
  return `<div class="sub-line">${h.auto ? 'CSE' : 'typed'} · ${esc(dLabel(h.pdate))}</div>`;
}
function pageInHand(c, tabs) {
  const sectors = ['All', ...new Set(c.holdings.map((h) => h.sector))];
  if (sectors.indexOf(U.hFilter) < 0) U.hFilter = 'All';
  let rows = c.holdings.filter((h) => U.hFilter === 'All' || h.sector === U.hFilter);
  const sorts = { value: (a, b) => b.value - a.value, gain: (a, b) => b.plPct - a.plPct, day: (a, b) => b.dayPct - a.dayPct, sym: (a, b) => a.sym.localeCompare(b.sym) };
  rows.sort(sorts[U.hSort]);
  const tv = rows.reduce((a, r) => a + r.value, 0), tp = rows.reduce((a, r) => a + r.pl, 0), tc = tv - tp, td = rows.reduce((a, r) => a + r.day, 0);
  const best = c.holdings.slice().sort((a, b) => b.plPct - a.plPct)[0], worst = c.holdings.slice().sort((a, b) => a.plPct - b.plPct)[0];
  return `<div class="wrap">
  ${head(`${c.holdings.length} stocks in your hand · cost basis uses weighted average price`, 'Holdings', `<button class="btn" data-action="toggle-paste">Paste prices</button>${addBtn}`)}
  ${tabs}
  <div class="price-bar no-print"><span>${feedStatus()}</span><button class="btn sm" data-action="refresh-prices" ${FEEDST.loading ? 'disabled' : ''}>Check now</button></div>
  <section class="card stack no-print ${U.pasteOpen ? '' : 'hidden'}" aria-labelledby="paste-h">
    <h2 id="paste-h">Paste today's prices</h2>
    <div class="muted" style="font-size:13px">One stock per line: symbol, last price, and optionally the previous close. For example <code>JKH 21.40 21.10</code> or <code>COMB.N0000, 128.00</code>. Prices you type are kept until a newer CSE close arrives.</div>
    <textarea id="paste-box" rows="6" aria-label="Prices to paste"></textarea>
    <div class="row" style="gap:8px"><button class="btn primary" data-action="apply-paste">Update prices</button><button class="btn" data-action="toggle-paste">Cancel</button></div>
  </section>
  ${c.holdings.length ? `<div class="kpis">
    <div class="card kpi"><div class="label">Market value (today's close)</div><div class="value">LKR ${fmt(c.value)}</div><div class="sub">${fmt(c.holdings.length)} stocks · cost LKR ${fmt(c.invested)}</div></div>
    <div class="card kpi"><div class="label">Unrealised profit / loss</div><div class="value ${cls(c.value - c.invested)}">${sg(c.value - c.invested)}</div><div class="sub ${cls(c.value - c.invested)}">${c.invested ? pct((c.value - c.invested) / c.invested * 100) : ''} on cost</div></div>
    <div class="card kpi"><div class="label">Change since yesterday's close</div><div class="value ${cls(c.day)}">${sg(c.day)}</div><div class="sub ${cls(c.day)}">${c.holdings.length ? pct(c.dayPct, 2) : ''}</div></div>
    <div class="card kpi"><div class="label">Cash in CDS / broker account</div><div class="value">LKR ${fmt(c.cash)}</div></div></div>` : ''}
  <div class="row no-print" style="justify-content:space-between;align-items:center;gap:12px">
    <div class="chips" role="group" aria-label="Filter by sector">${sectors.map((s) => `<button type="button" data-action="hfilter" data-v="${esc(s)}" aria-pressed="${U.hFilter === s}">${esc(s)}</button>`).join('')}</div>
    <label class="check" style="font-size:13px;color:var(--muted)">Sort by
      <select data-change="hsort" style="height:36px"><option value="value">Market value</option><option value="gain">Return %</option><option value="day">Today's change</option><option value="sym">Symbol</option></select></label>
  </div>
  <section class="card" style="padding-top:4px" aria-label="Shares in your hand">
    <div class="table-box"><table style="min-width:940px"><thead><tr>
      <th class="l">Stock</th><th>Qty</th><th>Avg cost<div class="sub-line">total cost</div></th><th>Today's close</th><th>Yesterday's close</th><th>Change</th><th>Market value</th><th>Unrealised P/L</th><th style="width:100px">Weight</th></tr></thead><tbody>
    ${rows.map((h) => `<tr><td class="l"><div class="sym">${esc(h.sym)}</div><div class="sub-line">${h.name ? esc(h.name) + ' ' : ''}<button class="link-btn no-print" data-action="edit-stock" data-sym="${esc(h.sym)}">${h.name ? 'Edit' : '+ Add company name'}</button></div><div class="sub-line">${esc(h.sector)}${h.since ? ` · since ${dLabel(h.since)}` : ''}</div></td>
      <td>${fmt(h.qty)}</td><td>${fmt(h.avg, 2)}<div class="sub-line">${fmt(h.cost)}</div></td>
      <td><label class="sr" for="p-${esc(h.sym)}">Today's close for ${esc(h.sym)}</label><input class="cell" id="p-${esc(h.sym)}" type="number" step="0.01" min="0" value="${h.priced ? h.ltp.toFixed(2) : ''}" placeholder="${h.priced ? '' : 'enter'}" data-change="price" data-sym="${esc(h.sym)}">${priceNote(h)}</td>
      <td>${h.priced ? fmt(h.prev, 2) : '—'}</td>
      <td class="${cls(h.ltp - h.prev)}" style="font-weight:600;white-space:nowrap">${h.priced ? `${h.ltp - h.prev ? (h.ltp > h.prev ? '▲ ' : '▼ ') : ''}${fmt(Math.abs(h.ltp - h.prev), 2)}<div style="font-size:12px">${pct(h.dayPct, 2)}</div>` : '—'}</td>
      <td><b>${fmt(h.value)}</b></td><td class="${cls(h.pl)}"><div style="font-weight:600">${sg(h.pl)}</div><div style="font-size:12px">${pct(h.plPct)}</div></td>
      <td>${fmt(h.weight, 1)}%<div class="bar"><span style="width:${Math.min(100, h.weight * 5)}%"></span></div></td></tr>`).join('') || '<tr><td colspan="10" class="empty">No shares in your hand. Add a buy on the Transactions page.</td></tr>'}
    </tbody>${rows.length ? `<tfoot><tr><td class="l" colspan="2">Total · ${rows.length} stocks</td><td>${fmt(tc)}</td><td colspan="2"></td><td class="${cls(td)}">${sg(td)}</td><td>${fmt(tv)}</td><td class="${cls(tp)}">${sg(tp)} (${tc ? pct(tp / tc * 100) : '—'})</td><td>${c.total ? fmt(tv / c.total * 100, 1) : 0}%</td></tr></tfoot>` : ''}</table></div>
  </section>
  ${c.holdings.length > 1 ? `<div class="kpis">
    <div class="card kpi"><div class="label">Best performer</div><div class="value">${esc(short(best.sym))} <span class="${cls(best.plPct)}" style="font-size:16px">${pct(best.plPct)}</span></div><div class="sub">${esc(best.name)}</div></div>
    <div class="card kpi"><div class="label">Weakest performer</div><div class="value">${esc(short(worst.sym))} <span class="${cls(worst.plPct)}" style="font-size:16px">${pct(worst.plPct)}</span></div><div class="sub">${esc(worst.name)}</div></div></div>` : ''}
  </div>`;
}
function pageSold(c, tabs) {
  const years = [...new Set(c.realised.map((r) => yoaStart(r.t.date)))].sort((a, b) => b - a);
  if (U.soldYear !== 'ALL' && !years.includes(+U.soldYear)) U.soldYear = 'ALL';
  const syms = [...new Set(c.realised.map((r) => r.t.sym))].sort();
  if (U.soldSym !== 'ALL' && !syms.includes(U.soldSym)) U.soldSym = 'ALL';
  const inYear = (r) => U.soldYear === 'ALL' || yoaStart(r.t.date) === +U.soldYear;
  const list = c.realised.filter((r) => inYear(r) && (U.soldSym === 'ALL' || r.t.sym === U.soldSym)).sort((a, b) => b.t.date.localeCompare(a.t.date) || b.t.created - a.t.created);
  const sum = (f) => list.reduce((a, r) => a + f(r), 0);
  const cost = sum((r) => r.cost), net = sum((r) => r.proceeds), gross = sum((r) => r.gross), fees = sum((r) => r.fee), gain = net - cost;
  const wins = list.filter((r) => r.gain > 0).length, losses = list.filter((r) => r.gain < 0).length;
  const best = list.slice().sort((a, b) => b.gain - a.gain)[0], worst = list.slice().sort((a, b) => a.gain - b.gain)[0];
  const by = {};
  list.forEach((r) => { const o = by[r.t.sym] || (by[r.t.sym] = { n: 0, q: 0, cost: 0, net: 0, fee: 0 }); o.n++; o.q += r.t.qty; o.cost += r.cost; o.net += r.proceeds; o.fee += r.fee; });
  const stillHeld = (s) => (c.pos[s] || {}).qty || 0;
  const scope = U.soldYear === 'ALL' ? 'all time' : 'tax year ' + yoaLabel(+U.soldYear);
  return `<div class="wrap">
  ${head(`Every sale, with what it cost you and what you made · ${scope}`, 'Holdings', `<button class="btn" data-action="report" data-v="sold">Export CSV</button>${addBtn}`)}
  ${tabs}
  ${c.realised.length ? `
  <div class="row no-print" style="justify-content:space-between;align-items:center;gap:12px">
    <div class="chips" role="group" aria-label="Tax year"><button type="button" data-action="soldyear" data-v="ALL" aria-pressed="${U.soldYear === 'ALL'}">All time</button>${years.map((y) => `<button type="button" data-action="soldyear" data-v="${y}" aria-pressed="${String(U.soldYear) === String(y)}">${yoaLabel(y)}</button>`).join('')}</div>
    <label class="check" style="font-size:13px;color:var(--muted)">Stock
      <select data-change="soldsym" style="height:36px"><option value="ALL">All stocks</option>${syms.map((s) => `<option value="${esc(s)}" ${U.soldSym === s ? 'selected' : ''}>${esc(short(s))} · ${esc(nameOf(s))}</option>`).join('')}</select></label>
  </div>
  <div class="kpis">
    <div class="card kpi big"><div class="label">Realised profit / loss</div><div class="value ${cls(gain)}">${gain >= 0 ? '▲' : '▼'} LKR ${fmt(Math.abs(gain))} <span style="font-size:18px">${cost ? pct(gain / cost * 100) : ''}</span></div><div class="sub">You received LKR ${fmt(net)} (after LKR ${fmt(fees)} fees) for shares that cost LKR ${fmt(cost)}</div></div>
    <div class="card kpi"><div class="label">Sales</div><div class="value">${list.length}</div><div class="sub"><span class="gain">${wins} at a profit</span> · <span class="loss">${losses} at a loss</span></div></div>
    <div class="card kpi"><div class="label">Best sale</div><div class="value ${cls(best ? best.gain : 0)}">${best ? sg(best.gain) : '—'}</div><div class="sub">${best ? `${esc(short(best.t.sym))} · ${dLabel(best.t.date)}` : ''}</div></div>
    <div class="card kpi"><div class="label">Worst sale</div><div class="value ${cls(worst ? worst.gain : 0)}">${worst ? sg(worst.gain) : '—'}</div><div class="sub">${worst ? `${esc(short(worst.t.sym))} · ${dLabel(worst.t.date)}` : ''}</div></div>
  </div>
  <section class="card" style="padding-top:4px" aria-labelledby="sold-h">
    <div class="card-head" style="margin-top:12px"><h2 id="sold-h">Each sale · ${list.length}</h2><span class="eyebrow">Cost = weighted average buy price incl. buy fees × shares sold</span></div>
    <div class="table-box"><table style="min-width:1320px"><thead><tr>
      <th class="l">Sold on</th><th class="l">Stock</th><th>Qty sold</th><th class="l">Bought from</th><th>Held</th><th>Avg buy cost</th><th>Total cost</th><th>Sell price</th><th>Sale value</th><th>Sell fees</th><th>Net received</th><th>Profit / loss</th><th>Return</th><th>Shares left</th></tr></thead><tbody>
    ${list.map((r) => `<tr><td class="l">${dLabel(r.t.date)}</td><td class="l">${symCell(r.t.sym)}${r.t.note ? `<div class="sub-line">${esc(r.t.note)}</div>` : ''}</td>
      <td>${fmt(r.t.qty)}</td><td class="l muted">${r.opened ? dLabel(r.opened) : '—'}</td><td class="muted">${r.opened ? heldFor(r.days) : '—'}</td>
      <td>${fmt(r.avg, 2)}</td><td>${fmt(r.cost, 2)}</td><td>${fmt(r.t.price, 2)}</td><td>${fmt(r.gross, 2)}</td><td>${fmt(r.fee, 2)}</td><td><b>${fmt(r.proceeds, 2)}</b></td>
      <td class="${cls(r.gain)}" style="font-weight:700">${sg(r.gain, 2)}</td><td class="${cls(r.gain)}">${pct(r.pct)}</td><td>${r.left ? fmt(r.left) : '<span class="muted">sold all</span>'}</td></tr>`).join('') || '<tr><td colspan="14" class="empty">No sales match these filters.</td></tr>'}
    </tbody>${list.length ? `<tfoot><tr><td class="l" colspan="2">Total · ${list.length} sales</td><td>${fmt(sum((r) => r.t.qty))}</td><td colspan="3"></td><td>${fmt(cost, 2)}</td><td></td><td>${fmt(gross, 2)}</td><td>${fmt(fees, 2)}</td><td>${fmt(net, 2)}</td><td class="${cls(gain)}">${sg(gain, 2)}</td><td class="${cls(gain)}">${cost ? pct(gain / cost * 100) : ''}</td><td></td></tr></tfoot>` : ''}</table></div>
  </section>
  <section class="card" style="padding-top:4px" aria-labelledby="soldby-h">
    <div class="card-head" style="margin-top:12px"><h2 id="soldby-h">By stock</h2><span class="eyebrow">All sales of each stock added together</span></div>
    <div class="table-box"><table style="min-width:860px"><thead><tr><th class="l">Stock</th><th>Sales</th><th>Shares sold</th><th>Total cost</th><th>Fees</th><th>Net received</th><th>Profit / loss</th><th>Return</th><th>Still holding</th></tr></thead><tbody>
    ${Object.keys(by).sort((a, b) => (by[b].net - by[b].cost) - (by[a].net - by[a].cost)).map((s) => { const o = by[s], g = o.net - o.cost;
      return `<tr><td class="l">${symCell(s)}</td><td>${o.n}</td><td>${fmt(o.q)}</td><td>${fmt(o.cost)}</td><td>${fmt(o.fee)}</td><td>${fmt(o.net)}</td><td class="${cls(g)}" style="font-weight:700">${sg(g)}</td><td class="${cls(g)}">${o.cost ? pct(g / o.cost * 100) : ''}</td><td>${stillHeld(s) ? fmt(stillHeld(s)) : '<span class="muted">none</span>'}</td></tr>`; }).join('')}
    </tbody></table></div>
  </section>` : '<section class="card"><div class="empty">You haven\'t sold any shares yet. When you record a sale on the Transactions page, its full details and profit or loss appear here.</div></section>'}
  </div>`;
}
function heldFor(days) { if (days < 1) return 'same day'; if (days < 45) return days + (days === 1 ? ' day' : ' days'); const m = Math.round(days / 30.44); return m < 24 ? m + ' months' : (days / 365.25).toFixed(1) + ' years'; }

function pageTransactions() {
  const T = U.txType, d = U.txDraft, c = compute();
  const isTrade = T === 'BUY' || T === 'SELL', isCash = T === 'DEP' || T === 'WDL';
  const syms = T === 'SELL' ? c.holdings.map((h) => h.sym) : knownSyms();
  let list = S.txns.slice().sort((a, b) => b.date.localeCompare(a.date) || b.created - a.created);
  if (U.txFilter !== 'ALL') list = list.filter((t) => t.type === U.txFilter);
  if (U.txSearch) { const q = U.txSearch.toUpperCase(); list = list.filter((t) => (t.sym || '').includes(q) || (t.note || '').toUpperCase().includes(q)); }
  return `<div class="wrap">
  ${head('Record buys, sells, dividends and cash from your contract notes', 'Transactions')}
  <div class="row">
    <form class="card stack grow2${U.editId ? ' editing' : ''}" style="flex:3 1 480px;gap:18px" data-submit="tx" id="tx-form" autocomplete="off">
      ${U.editId ? `<div class="edit-bar"><span>${pencilIcon} <b>Editing</b> a ${TYPES[T].toLowerCase()} from ${dLabel(d.date)}. Change what you need, then <b>Save changes</b>.</span><button type="button" class="btn sm" data-action="cancel-edit">Cancel edit</button></div>` : ''}
      <div class="seg type-seg" role="group" aria-label="Transaction type" style="display:grid;grid-template-columns:repeat(5,minmax(0,1fr))">${Object.keys(TYPES).map((k) => `<button type="button" data-action="txtype" data-v="${k}" aria-pressed="${T === k}">${TYPES[k]}</button>`).join('')}</div>
      <div class="form-grid">
        ${isCash ? '' : symField('Stock symbol', T === 'SELL' ? 'sell' : 'tx', d.sym, T === 'SELL' ? 'Start typing a stock you hold' : 'Type a symbol or company, e.g. JKH or Keells', 'required data-input="txcalc"')}
        <label class="field">Date<input name="date" type="date" required value="${esc(d.date || todayISO())}" max="${todayISO()}"></label>
        ${isTrade ? `<label class="field">Quantity (shares)<input name="qty" type="number" min="1" step="1" required value="${esc(d.qty || '')}" data-input="txcalc"></label>
        <label class="field">Price per share (LKR)<input name="price" type="number" min="0" step="0.01" required value="${esc(d.price || '')}" data-input="txcalc"></label>
        <label class="field">Fees (LKR)<input name="fee" type="number" min="0" step="0.01" value="${esc(d.fee || '')}" data-input="txfee"${U.editId ? ' data-touched="1"' : ''}><small>Filled in at ${fmt(S.settings.feeRate, 2)}% — overwrite with the figure on your contract note.</small></label>` : ''}
        ${T === 'DIV' ? `<label class="field">Shares held on XD date<input name="qty" type="number" min="1" step="1" required value="${esc(d.qty || '')}" data-input="txcalc"></label>
        <label class="field">Dividend per share (LKR)<input name="price" type="number" min="0" step="0.0001" required value="${esc(d.price || '')}" data-input="txcalc"></label>
        <label class="field">Withholding tax (LKR)<input name="wht" type="number" min="0" step="0.01" value="${esc(d.wht || '')}" data-input="txfee"${U.editId ? ' data-touched="1"' : ''}><small>Filled in at ${fmt(S.settings.wht, 1)}% — use the amount on your WHT certificate.</small></label>` : ''}
        ${isCash ? `<label class="field">Amount (LKR)<input name="amount" type="number" min="0" step="0.01" required value="${esc(d.amount || '')}" data-input="txcalc"></label>` : ''}
      </div>
      <div class="form-grid ${T === 'BUY' ? '' : 'hidden'}" id="new-stock">
        <label class="field">Company name<input name="name" value="${esc(d.name || '')}" placeholder="e.g. John Keells Holdings"></label>
        <label class="field">Sector<input name="sector" list="sector-list" value="${esc(d.sector || '')}" placeholder="e.g. Banks"><datalist id="sector-list">${SECTORS.map((s) => `<option value="${esc(s)}">`).join('')}</datalist><small>Only needed the first time you buy a stock.</small></label>
      </div>
      <label class="field">Notes<textarea name="note" rows="2" placeholder="Optional">${esc(d.note || '')}</textarea></label>
      <div class="row" style="justify-content:flex-end;gap:8px">${U.editId ? '<button type="button" class="btn" data-action="cancel-edit">Cancel</button>' : '<button type="reset" class="btn" data-action="txreset">Clear</button>'}<button type="submit" class="btn primary">${U.editId ? 'Save changes' : 'Save ' + TYPES[T].toLowerCase()}</button></div>
    </form>
    <aside class="summary num grow1" aria-label="Summary" id="tx-summary" style="flex:2 1 300px"></aside>
  </div>
  <section class="card" aria-labelledby="hist-h">
    <div class="card-head"><h2 id="hist-h">Transaction history · ${list.length}</h2>
      <div class="row no-print" style="gap:8px;align-items:center">
        <input type="search" placeholder="Search symbol or note" aria-label="Search transactions" value="${esc(U.txSearch)}" data-change="txsearch" style="height:36px;width:200px">
        <select data-change="txfilter" aria-label="Filter by type" style="height:36px"><option value="ALL">All types</option>${Object.keys(TYPES).map((k) => `<option value="${k}" ${U.txFilter === k ? 'selected' : ''}>${TYPES[k]}</option>`).join('')}</select>
        <button class="btn sm" data-action="export-ledger">Export CSV</button></div></div>
    <div class="table-box"><table style="min-width:760px"><thead><tr><th class="l">Date</th><th class="l">Type</th><th class="l">Stock</th><th>Qty</th><th>Price</th><th>Fees / WHT</th><th>Net amount</th><th class="l">Note</th><th class="no-print act">Actions</th></tr></thead><tbody>
    ${list.map((t) => `<tr class="${t.id === U.editId ? 'row-editing' : ''}${t.locked ? ' row-locked' : ''}"><td class="l muted">${dLabel(t.date)}</td><td class="l"><b>${TYPES[t.type]}</b></td><td class="l">${t.sym ? symCell(t.sym) : '—'}</td>
      <td>${t.qty ? fmt(t.qty) : '—'}</td><td>${t.price ? fmt(t.price, 2) : '—'}</td><td>${t.fee ? fmt(t.fee, 2) : t.wht ? fmt(t.wht, 2) : '—'}</td>
      <td class="${cls(txAmount(t))}" style="font-weight:600">${sg(txAmount(t), 2)}</td><td class="l muted" style="max-width:200px">${esc(t.note || '')}</td>
      <td class="no-print act">${txActions(t)}</td></tr>`).join('') || '<tr><td colspan="9" class="empty">No transactions yet.</td></tr>'}
    </tbody></table></div>
  </section></div>`;
}
const pencilIcon = '<svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true"><path d="M9.5 2.5l2 2L5 11H3V9z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/></svg>';
const lockIcon = '<svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true"><rect x="2.5" y="6" width="9" height="6.5" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M4.5 6V4.5a2.5 2.5 0 015 0V6" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>';
function txActions(t) {
  const what = `${TYPES[t.type].toLowerCase()}${t.sym ? ' of ' + short(t.sym) : ''} on ${dLabel(t.date)}`;
  if (t.locked) return `<div class="tx-actions"><span class="lock-tag" title="Locked${t.lockedAt ? ' on ' + dLabel(t.lockedAt) : ''}: can't be edited or deleted">${lockIcon} Locked</span>${isAdmin() ? `<button class="btn sm" data-action="unlock-tx" data-id="${t.id}" aria-label="Unlock this ${what}" title="Admin: unlock so it can be changed">Unlock</button>` : ''}</div>`;
  return `<div class="tx-actions">
    <button class="icon-btn act-edit" data-action="edit-tx" data-id="${t.id}" aria-label="Edit this ${what}" title="Edit">${pencilIcon}</button>
    <button class="icon-btn act-lock" data-action="lock-tx" data-id="${t.id}" aria-label="Lock this ${what}" title="Lock (permanent)">${lockIcon}</button>
    <button class="icon-btn" data-action="del-tx" data-id="${t.id}" aria-label="Delete this ${what}" title="Delete">${xIcon}</button></div>`;
}
// Replays transactions in date order; returns the first sale that sells more shares than were held then, or null.
function oversold(txns) {
  const q = {};
  for (const t of txns.slice().sort((a, b) => a.date.localeCompare(b.date) || a.created - b.created)) {
    if (t.type === 'BUY') q[t.sym] = (q[t.sym] || 0) + t.qty;
    else if (t.type === 'SELL') { q[t.sym] = (q[t.sym] || 0) - t.qty; if (q[t.sym] < -1e-9) return t; }
  }
  return null;
}
const xIcon = '<svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true"><path d="M3 3l8 8M11 3l-8 8" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>';

function readTxForm() {
  const f = $('#tx-form'); if (!f) return null;
  const o = {}; new FormData(f).forEach((v, k) => { o[k] = v; }); return o;
}
function updateTxSummary(autoFee) {
  const box = $('#tx-summary'); if (!box) return;
  const f = readTxForm(), T = U.txType;
  const c = (() => { if (!U.editId) return compute(); const keep = S.txns; S.txns = keep.filter((x) => x.id !== U.editId); const r = compute(); S.txns = keep; return r; })(); // leave out the one being edited
  const sym = f.sym ? normSym(f.sym) : '';
  const q = num(f.qty), p = num(f.price), gross = q * p;
  const form = $('#tx-form');
  if (autoFee && (T === 'BUY' || T === 'SELL') && form.fee && !form.fee.dataset.touched) form.fee.value = gross ? (gross * S.settings.feeRate / 100).toFixed(2) : '';
  if (autoFee && T === 'DIV' && form.wht && !form.wht.dataset.touched) form.wht.value = gross ? (gross * S.settings.wht / 100).toFixed(2) : '';
  const fee = num(form.fee ? form.fee.value : 0), wht = num(form.wht ? form.wht.value : 0);
  const known = !!S.stocks[sym];
  const ns = $('#new-stock'); if (ns) ns.classList.toggle('hidden', !(T === 'BUY' && sym && (!known || !S.stocks[sym].name)));
  const pos = c.pos[sym] || { qty: 0, cost: 0 };
  const avg = pos.qty ? pos.cost / pos.qty : 0;
  let lines = '', after = '';
  if (T === 'BUY') {
    const nq = pos.qty + q, navg = nq ? (pos.cost + gross + fee) / nq : 0;
    lines = `<div class="line"><span>Gross amount</span><span>${fmt(gross, 2)}</span></div><div class="line"><span>Fees</span><span>${fmt(fee, 2)}</span></div><div class="line total"><span>Total to pay</span><span>LKR ${fmt(gross + fee, 2)}</span></div>`;
    after = `<div class="line"><span>Shares</span><span>${fmt(nq)}</span></div><div class="line"><span>Average cost</span><span>${fmt(navg, 2)}</span></div>${pos.qty ? `<div class="line"><span>Avg cost change</span><span style="color:#5EEAD4">${sg(navg - avg, 2)}</span></div>` : ''}`;
    if (gross + fee > c.cash) after += `<div style="color:#FCD34D">This is more than your recorded cash (${fmt(c.cash)}). Add a deposit if you put more money in.</div>`;
  } else if (T === 'SELL') {
    const r = gross - fee - avg * q;
    lines = `<div class="line"><span>Gross amount</span><span>${fmt(gross, 2)}</span></div><div class="line"><span>Fees</span><span>${fmt(fee, 2)}</span></div><div class="line total"><span>You receive</span><span>LKR ${fmt(gross - fee, 2)}</span></div>`;
    after = `<div class="line"><span>Shares left</span><span>${fmt(Math.max(pos.qty - q, 0))}</span></div><div class="line"><span>Average cost</span><span>${fmt(avg, 2)}</span></div><div class="line"><span>Realised P/L</span><span style="color:${r >= 0 ? '#5EEAD4' : '#FCA5A5'}">${sg(r)}</span></div>`;
    if (q > pos.qty) after += `<div style="color:#FCD34D">You only hold ${fmt(pos.qty)} shares of this stock.</div>`;
  } else if (T === 'DIV') {
    lines = `<div class="line"><span>Gross dividend</span><span>${fmt(gross, 2)}</span></div><div class="line"><span>Withholding tax</span><span>${fmt(wht, 2)}</span></div><div class="line total"><span>Received</span><span>LKR ${fmt(gross - wht, 2)}</span></div>`;
    after = pos.qty ? `<div class="line"><span>Yield on cost</span><span>${fmt(p / avg * 100, 2)}%</span></div><div class="line"><span>Shares you hold now</span><span>${fmt(pos.qty)}</span></div>` : '';
  } else {
    const a = num(f.amount);
    lines = `<div class="line total"><span>${T === 'DEP' ? 'Cash added' : 'Cash taken out'}</span><span>LKR ${fmt(a, 2)}</span></div>`;
    after = `<div class="line"><span>Cash after</span><span>${fmt(c.cash + (T === 'DEP' ? a : -a), 2)}</span></div>`;
  }
  box.innerHTML = `<div class="display" style="font-size:18px;font-weight:700;color:#fff">Summary</div>${lines}
    ${after ? `<div class="box"><div style="color:#94A3B8;font-weight:600;font-size:12px;text-transform:uppercase;letter-spacing:.06em">After this transaction</div>${after}</div>` : ''}
    <div style="font-size:12px;color:#94A3B8">Cash available: LKR ${fmt(c.cash)}</div>`;
}

function pageDividends() {
  const c = compute(), wht = S.settings.wht / 100;
  const years = [...new Set(c.divs.map((d) => d.t.date.slice(0, 4)).concat([todayISO().slice(0, 4)]))].sort();
  if (!U.divYear || years.indexOf(U.divYear) < 0) U.divYear = years[years.length - 1];
  const yr = U.divYear, inYr = c.divs.filter((d) => d.t.date.startsWith(yr));
  const prevYr = c.divs.filter((d) => d.t.date.startsWith(String(+yr - 1))).reduce((a, d) => a + d.net, 0);
  const total = inYr.reduce((a, d) => a + d.net, 0);
  const months = MONTHS.map((m, i) => inYr.filter((d) => +d.t.date.slice(5, 7) === i + 1).reduce((a, d) => a + d.net, 0));
  const max = Math.max(1, ...months);
  const yAgo = new Date(); yAgo.setFullYear(yAgo.getFullYear() - 1); const yAgoISO = yAgo.toISOString().slice(0, 10);
  const ttm = c.divs.filter((d) => d.t.date > yAgoISO).reduce((a, d) => a + d.gross, 0);
  const bySym = {}; inYr.forEach((d) => { bySym[d.t.sym] = (bySym[d.t.sym] || 0) + d.net; });
  const bs = Object.entries(bySym).sort((a, b) => b[1] - a[1]);
  const bmax = bs.length ? bs[0][1] : 1;
  const up = S.upcoming.slice().sort((a, b) => (a.xd || '').localeCompare(b.xd || ''));
  let ug = 0, un = 0;
  const upRows = up.map((u) => { const held = (c.pos[u.sym] || {}).qty || 0, g = held * u.dps; ug += g; un += g * (1 - wht);
    return `<tr><td class="l"><div class="sym">${esc(u.sym)}</div><div class="sub-line">${esc([nameOf(u.sym), u.label || 'Dividend'].filter(Boolean).join(' · '))}</div></td><td class="l">${dLabel(u.xd)}</td><td class="l muted">${dLabel(u.pay)}</td><td>${fmt(u.dps, 2)}</td><td>${fmt(held)}</td><td>${fmt(g)}</td><td><b>${fmt(g * (1 - wht))}</b></td>
    <td class="no-print" style="white-space:nowrap"><button class="btn sm" data-action="up-received" data-id="${u.id}">Mark received</button> <button class="icon-btn" data-action="del-up" data-id="${u.id}" aria-label="Remove ${esc(u.sym)} upcoming dividend">${xIcon}</button></td></tr>`; }).join('');
  return `<div class="wrap">
  ${head('Amounts received are net of withholding tax · LKR', 'Dividends', `<button class="btn primary" data-action="go-div">+ Record dividend</button>`)}
  <section class="kpis">
    <div class="card kpi"><div class="label">Received in ${yr}</div><div class="value">${fmt(total)}</div><div class="sub ${cls(total - prevYr)}">${prevYr ? `${pct((total - prevYr) / prevYr * 100)} vs ${+yr - 1}` : 'No earlier year to compare'}</div></div>
    <div class="card kpi"><div class="label">Last 12 months (gross)</div><div class="value">${fmt(ttm)}</div><div class="sub">Before withholding tax</div></div>
    <div class="card kpi"><div class="label">Portfolio yield</div><div class="value">${c.value ? fmt(ttm / c.value * 100, 1) : '0.0'}%</div><div class="sub">Last 12 months on market value</div></div>
    <div class="card kpi"><div class="label">Yield on cost</div><div class="value">${c.invested ? fmt(ttm / c.invested * 100, 1) : '0.0'}%</div><div class="sub">On LKR ${fmt(c.invested)} invested</div></div>
  </section>
  <div class="row">
    <section class="card grow2 stack" aria-labelledby="mo-h">
      <div class="card-head" style="margin:0"><div><h2 id="mo-h">Income by month</h2><div class="eyebrow num">${yr} total <b style="color:var(--ink)">LKR ${fmt(total)}</b></div></div>
        <div class="seg" role="group" aria-label="Year">${years.map((y) => `<button type="button" data-action="divyear" data-v="${y}" aria-pressed="${y === yr}">${y}</button>`).join('')}</div></div>
      <div role="img" aria-label="Dividend income per month" class="num" style="display:grid;grid-template-columns:repeat(12,minmax(0,1fr));gap:8px;align-items:end;height:220px;border-bottom:1px solid var(--border)">
        ${months.map((v) => `<div style="display:flex;flex-direction:column;align-items:center;justify-content:flex-end;gap:4px;height:100%"><span style="font-size:11px;color:var(--muted)">${v ? fmt(v / 1000, 1) + 'k' : '–'}</span><div style="width:100%;max-width:36px;height:${v ? Math.max(2, v / max * 85) : 0}%;background:var(--accent);border-radius:4px 4px 0 0"></div></div>`).join('')}</div>
      <div style="display:grid;grid-template-columns:repeat(12,minmax(0,1fr));gap:8px;font-size:12px;color:var(--muted);text-align:center;margin-top:-6px">${MONTHS.map((m) => `<span>${m}</span>`).join('')}</div>
    </section>
    <section class="card grow1 stack" aria-labelledby="bs-h">
      <h2 id="bs-h">By stock · ${yr}</h2>
      <div class="stack num" style="gap:10px;font-size:13px">${bs.map(([s, v]) => { const p = c.pos[s]; const yoc = p && p.cost ? v / p.cost * 100 : 0;
        return `<div><div style="display:flex;justify-content:space-between;gap:8px"><span><span class="sym">${esc(short(s))}</span> <span class="muted">${esc(nameOf(s))}</span></span><span style="white-space:nowrap"><b>${fmt(v)}</b>${yoc ? ` <span class="muted">· ${fmt(yoc, 1)}% YoC</span>` : ''}</span></div><div class="bar"><span style="width:${v / bmax * 100}%;background:#1E3A8A"></span></div></div>`; }).join('') || '<div class="muted">No dividends recorded in this year.</div>'}</div>
    </section>
  </div>
  <section class="card" aria-labelledby="up-h">
    <div class="card-head"><h2 id="up-h">Upcoming dividends</h2><span class="eyebrow">Add announcements from CSE disclosures. Hold the shares before the XD date to qualify.</span></div>
    <form class="form-grid no-print" data-submit="upcoming" style="grid-template-columns:repeat(auto-fit,minmax(150px,1fr));align-items:end;margin-bottom:12px" autocomplete="off">
      ${symField('Stock', 'any', '', 'e.g. SAMP or Sampath', 'required')}
      <label class="field">Type<input name="label" placeholder="Interim / Final"></label>
      <label class="field">XD date<input name="xd" type="date" required></label>
      <label class="field">Pay date<input name="pay" type="date"></label>
      <label class="field">Per share (LKR)<input name="dps" type="number" min="0" step="0.0001" required></label>
      <button class="btn primary" type="submit">Add</button>
    </form>
    <div class="table-box"><table style="min-width:820px"><thead><tr><th class="l">Stock</th><th class="l">XD date</th><th class="l">Pay date</th><th>DPS</th><th>Shares held</th><th>Gross</th><th>Net (after WHT)</th><th class="no-print"><span class="sr">Actions</span></th></tr></thead>
    <tbody>${upRows || '<tr><td colspan="8" class="empty">No upcoming dividends added.</td></tr>'}</tbody>
    ${up.length ? `<tfoot><tr><td class="l" colspan="5">Total upcoming</td><td>${fmt(ug)}</td><td>${fmt(un)}</td><td class="no-print"></td></tr></tfoot>` : ''}</table></div>
    <div class="muted" style="font-size:12px;margin-top:8px">Net amounts assume ${fmt(S.settings.wht, 1)}% withholding tax (change it in Settings).</div>
  </section></div>`;
}

function pageWatchlist() {
  const c = compute();
  const rows = S.watch.map((w) => {
    const pr = S.prices[w.sym] || {}, ltp = pr.ltp, prev = pr.prev;
    const span = (w.hi52 || 0) - (w.lo52 || 0);
    const pos = (v) => span > 0 ? Math.max(0, Math.min(100, (v - w.lo52) / span * 100)) : null;
    return { w, ltp, day: ltp && prev ? (ltp / prev - 1) * 100 : 0, inZone: ltp != null && w.target && ltp <= w.target,
      dist: ltp && w.target ? (ltp - w.target) / w.target * 100 : null, p: ltp != null ? pos(ltp) : null, t: w.target ? pos(w.target) : null };
  });
  const alerts = S.alerts.map((a) => ({ a, s: alertStatus(a, c) }));
  const kinds = [['above', 'Price rises to or above', 'Price (LKR)'], ['below', 'Price falls to or below', 'Price (LKR)'], ['day', 'Moves in a day by', 'Change (%)'],
    ['cost', 'Falls below my cost by', 'Drop (%)'], ['sector', 'A sector goes above', 'Share of portfolio (%)'], ['portfolio', 'Whole portfolio moves in a day by', 'Change (%)']];
  const sectors = [...new Set(Object.keys(c.sectors).concat(SECTORS))];
  return `<div class="wrap">
  ${head("Stocks you're tracking, and the alerts you've set", 'Watchlist &amp; alerts')}
  <section class="card" aria-labelledby="wl-h">
    <div class="card-head"><h2 id="wl-h">Watchlist · ${S.watch.length}</h2><span class="eyebrow">Buy zone = price at or below your target. Prices are shared with Holdings.</span></div>
    <form class="form-grid no-print" data-submit="watch" style="grid-template-columns:repeat(auto-fit,minmax(130px,1fr));align-items:end;margin-bottom:12px" autocomplete="off">
      ${symField('Symbol', 'any', '', 'e.g. CARG or Cargills', 'required')}
      <label class="field">Company<input name="name" placeholder="Optional"></label>
      <label class="field">Target buy<input name="target" type="number" min="0" step="0.01"></label>
      <label class="field">52-wk low<input name="lo52" type="number" min="0" step="0.01"></label>
      <label class="field">52-wk high<input name="hi52" type="number" min="0" step="0.01"></label>
      <label class="field">Note<input name="note" placeholder="Why you're watching"></label>
      <button class="btn primary" type="submit">+ Add stock</button>
    </form>
    <div class="table-box"><table style="min-width:980px"><thead><tr><th class="l">Stock</th><th>Last price (edit)</th><th>Today</th><th>Target</th><th>To target</th><th class="l" style="width:170px">52-week range</th><th class="l">Note</th><th><span class="sr">Remove</span></th></tr></thead><tbody>
    ${rows.map((r) => `<tr><td class="l"><div class="sym">${esc(r.w.sym)}</div><div class="sub-line">${esc(nameOf(r.w.sym))}</div></td>
      <td><label class="sr" for="wp-${esc(r.w.sym)}">Last price for ${esc(r.w.sym)}</label><input class="cell" id="wp-${esc(r.w.sym)}" type="number" step="0.01" min="0" value="${r.ltp != null ? r.ltp.toFixed(2) : ''}" placeholder="enter" data-change="price" data-sym="${esc(r.w.sym)}"></td>
      <td class="${cls(r.day)}" style="font-weight:600">${r.day ? (r.day > 0 ? '▲ ' : '▼ ') + fmt(Math.abs(r.day), 1) + '%' : '—'}</td>
      <td>${r.w.target ? fmt(r.w.target, 2) : '—'}</td>
      <td>${r.inZone ? '<span class="badge b-buy">In buy zone</span>' : r.dist != null ? `<span class="muted">${fmt(r.dist, 1)}% away</span>` : '—'}</td>
      <td class="l">${r.p != null || r.t != null ? `<div class="range">${r.t != null ? `<div class="t" style="left:${r.t}%"></div>` : ''}${r.p != null ? `<div class="p" style="left:${r.p}%"></div>` : ''}</div><div class="num" style="display:flex;justify-content:space-between;font-size:11px;color:var(--muted);margin-top:6px"><span>${fmt(r.w.lo52, 2)}</span><span>${fmt(r.w.hi52, 2)}</span></div>` : '<span class="muted">Add 52-wk low/high</span>'}</td>
      <td class="l" style="color:var(--note-ink)">${esc(r.w.note || '')}</td>
      <td><button class="icon-btn" data-action="del-watch" data-sym="${esc(r.w.sym)}" aria-label="Remove ${esc(r.w.sym)} from watchlist">${xIcon}</button></td></tr>`).join('') || '<tr><td colspan="8" class="empty">Your watchlist is empty. Add a stock above.</td></tr>'}
    </tbody></table></div>
    <div class="legend" style="margin-top:10px"><span><i style="width:10px;height:10px;border-radius:50%;background:var(--ink)"></i>Last price</span><span><i style="width:2px;height:12px;background:#D97706"></i>Your target</span></div>
  </section>
  <div class="row">
    <section class="card grow2" aria-labelledby="al-h" style="flex:2 1 520px">
      <div class="card-head" style="margin-bottom:4px"><h2 id="al-h">Alerts</h2><span class="eyebrow num">${alerts.filter((x) => x.a.on && x.s.hit).length} triggered · ${alerts.filter((x) => x.a.on).length} on</span></div>
      ${alerts.map((x) => `<div class="list-row"><span style="width:72px;flex-shrink:0;font-size:11px;font-weight:700;color:var(--muted);text-transform:uppercase;letter-spacing:.04em">${esc(x.s.tag)}</span>
        <div class="grow"><div class="sym">${esc(x.s.text)}</div></div>
        ${x.a.on && x.s.hit ? `<span class="badge b-warn">${esc(x.s.now || 'Triggered')}</span>` : ''}
        <button type="button" class="switch" role="switch" aria-checked="${x.a.on}" aria-label="Alert on or off: ${esc(x.s.text)}" data-action="toggle-alert" data-id="${x.a.id}"><span></span></button>
        <button class="icon-btn" data-action="del-alert" data-id="${x.a.id}" aria-label="Delete alert: ${esc(x.s.text)}">${xIcon}</button></div>`).join('') || '<div class="empty">No alerts yet. Create one on the right.</div>'}
      <div class="muted" style="font-size:12px;margin-top:8px">Alerts are checked against the prices you enter, and show on the Overview when triggered.</div>
    </section>
    <form class="card stack grow1" data-submit="alert" aria-labelledby="new-h" autocomplete="off">
      <h2 id="new-h">New alert</h2>
      <label class="field">When<select name="kind" data-change="alertkind">${kinds.map((k) => `<option value="${k[0]}">${k[1]}</option>`).join('')}</select></label>
      <div id="alert-sym-wrap">${symField('Stock', 'any', '', 'e.g. COMB or Commercial', '')}</div>
      <label class="field hidden" id="alert-sector-wrap">Sector<select name="sector">${sectors.map((s) => `<option>${esc(s)}</option>`).join('')}</select></label>
      <label class="field"><span id="alert-val-label">Price (LKR)</span><input name="value" type="number" min="0" step="0.01" required></label>
      <button type="submit" class="btn primary">Create alert</button>
    </form>
  </div></div>`;
}

function pageReports() {
  const c = compute();
  const yoas = [...new Set(S.txns.map((t) => yoaStart(t.date)).concat([yoaStart(todayISO())]))].sort((a, b) => b - a);
  if (U.yoa == null || yoas.indexOf(U.yoa) < 0) U.yoa = yoas[0];
  const y = U.yoa, from = `${y}-04-01`, to = `${y + 1}-03-31`;
  const inY = (d) => d >= from && d <= to;
  const sales = c.realised.filter((r) => inY(r.t.date));
  const divs = c.divs.filter((d) => inY(d.t.date));
  const tc = sales.reduce((a, r) => a + r.cost, 0), tp = sales.reduce((a, r) => a + r.proceeds, 0);
  const fees = S.txns.filter((t) => (t.type === 'BUY' || t.type === 'SELL') && inY(t.date)).reduce((a, t) => a + t.fee, 0);
  const dg = divs.reduce((a, d) => a + d.gross, 0), dw = divs.reduce((a, d) => a + d.wht, 0);
  const byCo = {}; divs.forEach((d) => { const o = byCo[d.t.sym] || (byCo[d.t.sym] = { g: 0, w: 0, n: 0, k: 0 }); o.g += d.gross; o.w += d.wht; o.n += d.net; o.k++; });
  const current = y === yoaStart(todayISO());
  return `<div class="wrap">
  ${head(`Year of assessment ${yoaLabel(y)} (1 Apr ${y} to ${current ? 'date' : '31 Mar ' + (y + 1)}) · LKR`, 'Reports &amp; tax',
    `<div class="seg" role="group" aria-label="Year of assessment">${yoas.map((v) => `<button type="button" data-action="yoa" data-v="${v}" aria-pressed="${v === y}">${yoaLabel(v)}</button>`).join('')}</div>`)}
  <section class="kpis">
    <div class="card kpi"><div class="label">Net realised gain</div><div class="value ${cls(tp - tc)}">${sg(tp - tc)}</div><div class="sub">${sales.length} sale${sales.length === 1 ? '' : 's'} · after fees</div></div>
    <div class="card kpi"><div class="label">Dividend income (gross)</div><div class="value">${fmt(dg)}</div><div class="sub">${fmt(dg - dw)} received</div></div>
    <div class="card kpi"><div class="label">Withholding tax deducted</div><div class="value">${fmt(dw)}</div><div class="sub">Keep the WHT certificates</div></div>
    <div class="card kpi"><div class="label">Fees paid</div><div class="value">${fmt(fees)}</div><div class="sub">On buys and sells this year</div></div>
  </section>
  <section class="card" aria-labelledby="rg-h">
    <div class="card-head"><h2 id="rg-h">Realised gains and losses</h2><span class="eyebrow">Cost = average cost incl. buy fees · proceeds after sell fees</span></div>
    <div class="table-box"><table style="min-width:820px"><thead><tr><th class="l">Stock</th><th class="l">Sold</th><th>Qty</th><th>Sell price</th><th>Avg cost</th><th>Cost</th><th>Proceeds</th><th>Gain / loss</th></tr></thead><tbody>
    ${sales.map((r) => `<tr><td class="l">${symCell(r.t.sym)}</td><td class="l">${dLabel(r.t.date)}</td><td>${fmt(r.t.qty)}</td><td>${fmt(r.t.price, 2)}</td><td>${fmt(r.avg, 2)}</td><td>${fmt(r.cost)}</td><td>${fmt(r.proceeds)}</td><td class="${cls(r.gain)}" style="font-weight:600">${sg(r.gain)}</td></tr>`).join('') || '<tr><td colspan="8" class="empty">No sales in this year.</td></tr>'}
    </tbody>${sales.length ? `<tfoot><tr><td class="l" colspan="5">Total</td><td>${fmt(tc)}</td><td>${fmt(tp)}</td><td>${sg(tp - tc)}</td></tr></tfoot>` : ''}</table></div>
  </section>
  <section class="card" aria-labelledby="dc-h">
    <div class="card-head"><h2 id="dc-h">Dividend income by company</h2></div>
    <div class="table-box"><table style="min-width:600px"><thead><tr><th class="l">Company</th><th>Payments</th><th>Gross</th><th>WHT</th><th>Net received</th></tr></thead><tbody>
    ${Object.entries(byCo).sort((a, b) => b[1].g - a[1].g).map(([s, o]) => `<tr><td class="l"><div class="sym">${esc(s)}</div><div class="sub-line">${esc(nameOf(s))}</div></td><td>${o.k}</td><td>${fmt(o.g, 2)}</td><td>${fmt(o.w, 2)}</td><td><b>${fmt(o.n, 2)}</b></td></tr>`).join('') || '<tr><td colspan="5" class="empty">No dividends in this year.</td></tr>'}
    </tbody>${divs.length ? `<tfoot><tr><td class="l" colspan="2">Total</td><td>${fmt(dg, 2)}</td><td>${fmt(dw, 2)}</td><td>${fmt(dg - dw, 2)}</td></tr></tfoot>` : ''}</table></div>
  </section>
  <div class="row">
    <section class="card grow2 no-print" aria-labelledby="dl-h" style="flex:3 1 520px">
      <h2 id="dl-h" style="margin-bottom:4px">Download reports</h2><div class="eyebrow" style="margin-bottom:8px">CSV files open in Excel. "Print / PDF" prints this page; choose "Save as PDF" as the printer.</div>
      ${[['cg', 'Capital gains statement', 'Every sale this year with cost, proceeds and gain'], ['div', 'Dividend income statement', 'Gross, WHT and net for each payment this year'],
        ['ledger', 'Transaction ledger', 'All buys, sells, dividends and cash this year'], ['holdings', 'Holdings statement', 'Your positions and values today']].map((r) => `
        <div class="list-row" style="flex-wrap:wrap"><div class="grow" style="flex:1 1 240px"><div class="sym">${r[1]}</div><div class="sub-line">${r[2]}</div></div>
        <button class="btn sm" data-action="report" data-v="${r[0]}">CSV</button></div>`).join('')}
      <div class="list-row"><div class="grow"><div class="sym">This tax-year summary</div><div class="sub-line">Everything on this page</div></div><button class="btn sm" data-action="print">Print / PDF</button></div>
    </section>
    <aside class="card grow1 stack" style="background:var(--warn-bg);border-color:var(--warn-bd);color:var(--warn-ink2);font-size:13px;gap:10px" aria-labelledby="tn-h">
      <h2 id="tn-h" style="color:var(--warn-ink2)">Before you file</h2>
      <p style="margin:0">Sri Lanka's year of assessment runs from 1 April to 31 March.</p>
      <p style="margin:0">Match the dividend totals against the WHT certificates from each company or your broker.</p>
      <p style="margin:0">Whether gains on CSE-listed shares are taxable depends on the current Inland Revenue rules. Confirm with a tax adviser before you file.</p>
      <p style="margin:0;font-weight:600">These reports are records, not tax advice.</p>
    </aside>
  </div></div>`;
}

function pageSettings() {
  const st = S.settings, theme = getTheme(), me = curUser();
  const last = (() => { try { return localStorage.getItem(KEY() + '.lastBackup'); } catch (e) { return null; } })();
  const acct = USERS.list.find((u) => u.id === SESSION), admin = isAdmin(); // (`me` here is the portfolio being viewed)
  const userRows = USERS.list.map((u) => {
    const cur = u.id === USERS.current, self = u.id === acct.id;
    return `<div class="list-row" style="flex-wrap:wrap">
      <span class="avatar" aria-hidden="true">${esc(initials(u.name))}</span>
      <div class="grow" style="flex:1 1 200px"><div class="sym">${esc(u.name)} ${u.role === 'admin' ? '<span class="badge b-admin">Admin</span>' : ''}${cur ? ' <span class="badge b-buy">Viewing now</span>' : ''}</div>
        <div class="sub-line">${u.username ? 'Username <b>' + esc(u.username) + '</b>' : '<span style="color:var(--warn-ink)">No username yet</span>'} · ${u.pw ? 'password set' : '<span style="color:var(--warn-ink)">no password, can\'t sign in</span>'} · created ${u.created ? dLabel(u.created) : '-'}</div></div>
      <div class="row" style="gap:8px;flex-wrap:wrap">${cur ? '' : `<button class="btn sm primary" data-action="switch-user" data-id="${esc(u.id)}">Open portfolio</button>`}
        <button class="btn sm" data-action="rename-user" data-id="${esc(u.id)}">Rename</button>
        <button class="btn sm" data-action="set-username" data-id="${esc(u.id)}">Username</button>
        ${self ? '' : `<button class="btn sm" data-action="pw-form" data-id="${esc(u.id)}">${u.pw ? 'Reset password' : 'Set password'}</button>`}
        ${self || cur ? '' : `<button class="btn sm danger" data-action="del-user" data-id="${esc(u.id)}">Delete</button>`}</div>
      ${U.pwFor === u.id ? `<form data-submit="setpw" class="row pw-row" autocomplete="off" aria-label="New password for ${esc(u.name)}"><input type="hidden" name="id" value="${esc(u.id)}">
        <label class="field" style="flex:1 1 160px">New password for ${esc(u.name)}<input name="pw" type="password" autocomplete="new-password" minlength="6" required></label>
        <label class="field" style="flex:1 1 160px">Type it again<input name="pw2" type="password" autocomplete="new-password" required></label>
        <button class="btn primary" type="submit">Save password</button><button class="btn" type="button" data-action="pw-form" data-id="">Cancel</button></form>` : ''}</div>`;
  }).join('');
  const myAccount = `<section class="card stack" style="max-width:760px" aria-labelledby="ac-h">
    <h2 id="ac-h">My account</h2>
    <div class="list-row"><span class="avatar" aria-hidden="true">${esc(initials(acct.name))}</span><div class="grow"><div class="sym">${esc(acct.name)} ${admin ? '<span class="badge b-admin">Admin</span>' : ''}</div><div class="sub-line">Signed in as <b>${esc(acct.username)}</b>${admin ? ' · full access to every user and setting' : ''}</div></div>
      <button class="btn" data-action="logout">Sign out</button></div>
    <form data-submit="mypw" class="row" style="gap:8px;align-items:flex-end;flex-wrap:wrap" autocomplete="off" aria-label="Change my password">
      <label class="field" style="flex:1 1 150px">Current password<input name="old" type="password" autocomplete="current-password" required></label>
      <label class="field" style="flex:1 1 150px">New password<input name="pw" type="password" autocomplete="new-password" minlength="6" required></label>
      <label class="field" style="flex:1 1 150px">Type it again<input name="pw2" type="password" autocomplete="new-password" required></label>
      <button class="btn primary" type="submit">Change password</button>
    </form>
    ${admin ? `<div class="row" style="gap:8px;align-items:center;flex-wrap:wrap"><span class="muted" style="font-size:13px;flex:1 1 260px">Lost your recovery code? Make a new one (the old one stops working).</span><button class="btn sm" data-action="new-recovery">New recovery code</button></div>` : ''}
    <div class="muted" style="font-size:12px">Stockbook signs you out when you close the browser or after 30 minutes without use. Passwords keep other people using this device out of your portfolio. They don't encrypt the data, so a technically skilled person with access to this computer could still read it.</div>
  </section>`;
  return `<div class="wrap">
  ${head('Defaults, users, appearance and backups', 'Settings &amp; backup')}
  <section class="card stack" style="max-width:760px" aria-labelledby="ap-h">
    <h2 id="ap-h">Appearance</h2>
    <div class="seg" role="group" aria-label="Appearance" style="align-self:flex-start">
      <button data-action="theme" data-v="light" aria-pressed="${theme === 'light'}">☀ Light</button>
      <button data-action="theme" data-v="dark" aria-pressed="${theme === 'dark'}">☾ Dark</button>
    </div>
    <div class="muted" style="font-size:13px">Applies on this device, for every user. Gains stay green and losses red in both.</div>
  </section>
  ${myAccount}
  ${admin ? `<section class="card stack" style="max-width:760px" aria-labelledby="us-h">
    <h2 id="us-h">Users <span class="muted" style="font-size:13px;font-weight:500">· admin only</span></h2>
    <div class="muted" style="font-size:13px">Each user has a separate portfolio and signs in with their own username and password. They see only their own portfolio. As admin you can open any user's portfolio and change anything in it, and you can rename users, set their usernames, reset their passwords and delete them.</div>
    <div>${userRows}</div>
    <form data-submit="newuser" class="stack" autocomplete="off" aria-label="Create a user">
      <h3 style="margin:8px 0 0;font-size:15px">Create a new user</h3>
      <div class="form-grid">
        <label class="field">Name<input name="name" maxlength="40" placeholder="e.g. Amma, Joint account" required></label>
        <label class="field">Username<input name="username" maxlength="20" autocapitalize="none" spellcheck="false" placeholder="e.g. amma" required></label>
        <label class="field">Password<input name="pw" type="password" autocomplete="new-password" minlength="6" required><small>At least 6 characters. Tell it to the user.</small></label>
      </div>
      <div><button class="btn primary" type="submit">Create user</button></div>
    </form>
  </section>` : ''}
  <form class="card stack" data-submit="settings" style="max-width:760px" aria-labelledby="def-h">
    <h2 id="def-h">Defaults <span class="muted" style="font-size:13px;font-weight:500">· ${esc(me.name)}</span></h2>
    <div class="form-grid">
      <label class="field">Trading fees (% of trade)<input name="feeRate" type="number" min="0" step="0.01" value="${st.feeRate}"><small>Brokerage plus CSE, SEC and CDS levies. Use your broker's rate.</small></label>
      <label class="field">Dividend withholding tax (%)<input name="wht" type="number" min="0" step="0.1" value="${st.wht}"><small>Check the current rate with your broker.</small></label>
      <label class="field">Sector limit (% of portfolio)<input name="sectorLimit" type="number" min="0" max="100" step="1" value="${st.sectorLimit}"><small>The Overview warns when a sector goes over this.</small></label>
    </div>
    <div><button class="btn primary" type="submit">Save defaults</button></div>
  </form>
  <section class="card stack" style="max-width:760px" aria-labelledby="bk-h">
    <h2 id="bk-h">Backup <span class="muted" style="font-size:13px;font-weight:500">· ${esc(me.name)}</span></h2>
    <div class="muted" style="font-size:13px">Your data is stored only in this browser on this device (your laptop and phone each keep their own copy). If you clear your browsing data or change browsers, it's gone, so download a backup regularly and keep it somewhere safe (e.g. a USB drive or cloud folder). Each user is backed up separately: a backup holds only the user you are using now, and restoring replaces only that user.</div>
    <div class="muted" style="font-size:13px">Last backup: <b>${last ? dLabel(last) : 'never'}</b></div>
    <div class="row" style="gap:8px"><button class="btn primary" data-action="backup">Download backup</button><button class="btn" data-action="restore">Restore from backup</button></div>
  </section>
  <section class="card stack" style="max-width:760px" aria-labelledby="dz-h">
    <h2 id="dz-h">Data for ${esc(me.name)}</h2>
    <div class="muted" style="font-size:13px">${S.txns.length} transactions · ${Object.keys(S.stocks).length} stocks · ${S.watch.length} on watchlist · ${S.alerts.length} alerts${S.sample ? ' · <b>currently sample data</b>' : ''}</div>
    <div class="row" style="gap:8px"><button class="btn" data-action="load-sample">Load sample data</button><button class="btn danger" data-action="wipe">Delete this user's data</button></div>
  </section></div>`;
}
function initials(n) { const p = String(n || '?').trim().split(/\s+/); return ((p[0] || '?')[0] + (p.length > 1 ? p[p.length - 1][0] : '')).toUpperCase(); }

/* ---------- sample data ---------- */
function sampleState() {
  const s = blankState(); s.sample = true;
  const st = (sym, name, sector) => { s.stocks[sym] = { name, sector }; };
  st('COMB.N0000', 'Commercial Bank of Ceylon', 'Banks'); st('HNB.N0000', 'Hatton National Bank', 'Banks'); st('SAMP.N0000', 'Sampath Bank', 'Banks');
  st('JKH.N0000', 'John Keells Holdings', 'Diversified'); st('HAYL.N0000', 'Hayleys', 'Diversified'); st('LOLC.N0000', 'LOLC Holdings', 'Diversified');
  st('DIAL.N0000', 'Dialog Axiata', 'Telecom'); st('TKYO.X0000', 'Tokyo Cement (non-voting)', 'Manufacturing'); st('CTC.N0000', 'Ceylon Tobacco Company', 'Consumer');
  st('DIST.N0000', 'Distilleries Company of Sri Lanka', 'Beverage & Food'); st('CARG.N0000', 'Cargills (Ceylon)', 'Consumer'); st('SLTL.N0000', 'Sri Lanka Telecom', 'Telecom');
  st('ACL.N0000', 'ACL Cables', 'Capital Goods'); st('LIOC.N0000', 'Lanka IOC', 'Energy');
  let n = 0; const fr = s.settings.feeRate / 100;
  const add = (type, date, sym, qty, price, extra) => { const t = Object.assign({ id: uid() + (n++), type, date, sym, qty, price, fee: 0, wht: 0, amount: 0, note: '', created: n }, extra || {});
    if (type === 'BUY' || type === 'SELL') t.fee = Math.round(qty * price * fr * 100) / 100;
    if (type === 'DIV') t.wht = Math.round(qty * price * 0.15 * 100) / 100;
    s.txns.push(t); };
  add('DEP', '2025-01-02', '', 0, 0, { amount: 3000000, note: 'Initial deposit' });
  add('BUY', '2025-01-06', 'COMB.N0000', 6000, 98.5); add('BUY', '2025-01-08', 'JKH.N0000', 30000, 19.2); add('BUY', '2025-02-03', 'DIAL.N0000', 30000, 11.7);
  add('BUY', '2025-02-14', 'HNB.N0000', 2000, 192); add('BUY', '2025-03-12', 'DIST.N0000', 2000, 33.5); add('BUY', '2025-04-10', 'SAMP.N0000', 3000, 82);
  add('DIV', '2025-04-22', 'COMB.N0000', 6000, 4.5, { note: 'Final dividend' });
  add('DEP', '2025-06-02', '', 0, 0, { amount: 1000000 });
  add('BUY', '2025-06-05', 'HAYL.N0000', 4000, 98); add('BUY', '2025-07-01', 'TKYO.X0000', 6000, 51.2); add('BUY', '2025-08-11', 'CTC.N0000', 250, 1240);
  add('DIV', '2025-09-15', 'HNB.N0000', 2000, 8.5); add('BUY', '2025-10-02', 'LOLC.N0000', 600, 520);
  add('DIV', '2025-11-20', 'JKH.N0000', 30000, 0.15); add('DIV', '2026-02-18', 'DIAL.N0000', 30000, 0.28); add('DIV', '2026-03-10', 'CTC.N0000', 250, 57.5);
  add('DIV', '2026-03-24', 'COMB.N0000', 6000, 2); add('DIV', '2026-05-08', 'HNB.N0000', 2000, 7.5); add('DIV', '2026-06-12', 'SAMP.N0000', 3000, 3);
  add('BUY', '2026-10-21', 'DIAL.N0000', 10000, 12.1); add('BUY', '2026-11-03', 'TKYO.X0000', 2000, 55.8);
  add('DEP', '2026-11-15', '', 0, 0, { amount: 200000 });
  add('SELL', '2026-11-20', 'DIST.N0000', 2000, 41.2); add('DIV', '2026-11-28', 'COMB.N0000', 6000, 3, { note: 'Final dividend' });
  add('BUY', '2026-12-05', 'HNB.N0000', 500, 279);
  const P = { 'COMB.N0000': [128, 126.5], 'HNB.N0000': [285.5, 283], 'JKH.N0000': [21.4, 21.3], 'DIAL.N0000': [12.9, 13], 'TKYO.X0000': [61.1, 60.2], 'HAYL.N0000': [112.25, 112],
    'SAMP.N0000': [104.6, 104], 'CTC.N0000': [1195, 1200], 'LOLC.N0000': [468, 473.2], 'DIST.N0000': [40.8, 41], 'CARG.N0000': [395, 391.9], 'SLTL.N0000': [98.4, 96.4],
    'ACL.N0000': [112.5, 113.9], 'LIOC.N0000': [138, 137.6] };
  const d = todayISO(); Object.keys(P).forEach((k) => { s.prices[k] = { ltp: P[k][0], prev: P[k][1], date: d }; });
  s.watch = [['DIST.N0000', 36, 30.1, 46.5, 'Re-buy after November sale'], ['CARG.N0000', 360, 310, 420, 'Wait for a pullback'], ['SLTL.N0000', 90, 62, 104, 'Adds telecom exposure'],
    ['ACL.N0000', 115, 78, 130, 'Under target: review'], ['LIOC.N0000', 125, 104, 152, 'Dividend income idea']].map((w) => ({ sym: w[0], target: w[1], lo52: w[2], hi52: w[3], note: w[4] }));
  s.alerts = [['below', 'ACL.N0000', 115, true], ['above', 'JKH.N0000', 21, true], ['cost', 'LOLC.N0000', 10, true], ['sector', 'Banks', 35, true], ['above', 'COMB.N0000', 140, true], ['portfolio', '', 3, false]]
    .map((a) => ({ id: uid() + a[1] + a[0], kind: a[0], sym: a[1], value: a[2], on: a[3] }));
  const nd = (days) => { const x = new Date(); x.setDate(x.getDate() + days); return x.toISOString().slice(0, 10); };
  s.upcoming = [{ id: uid() + 'u1', sym: 'SAMP.N0000', label: 'Interim dividend', xd: nd(7), pay: nd(20), dps: 2.5 }, { id: uid() + 'u2', sym: 'HAYL.N0000', label: 'Interim dividend', xd: nd(10), pay: nd(30), dps: 1.5 }];
  // synthetic history so the chart has something to show (sample only)
  S = s; const c = compute(); const base = c.total, dep = c.deposits;
  for (let i = 23; i >= 1; i--) { const x = new Date(); x.setDate(x.getDate() - i * 16); const f = 1 - i * 0.012 + Math.sin(i) * 0.012;
    s.snapshots.push({ date: x.toISOString().slice(0, 10), total: Math.round(base * f), deposits: i > 2 ? dep - 200000 : dep }); }
  return s;
}

/* ---------- routing & render ---------- */
const PAGES = { overview: pageOverview, holdings: pageHoldings, transactions: pageTransactions, dividends: pageDividends, watchlist: pageWatchlist, reports: pageReports, settings: pageSettings };
function route() { const r = (location.hash.replace(/^#\/?/, '') || 'overview').split('?')[0]; return PAGES[r] ? r : 'overview'; }
function render(keepScroll) {
  document.body.classList.toggle('signed-out', !authed());
  if (!authed()) { $('#app').innerHTML = authPage(); document.title = 'Sign in · Stockbook'; const a = document.querySelector('.auth-card input'); if (a && !('ontouchstart' in window)) a.focus(); return; }
  const r = route(), y = window.scrollY;
  $('#app').innerHTML = PAGES[r]();
  document.querySelectorAll('.nav-links a').forEach((a) => a.classList.toggle('active', a.dataset.route === r));
  document.title = { overview: 'Overview', holdings: 'Holdings', transactions: 'Transactions', dividends: 'Dividends', watchlist: 'Watchlist & alerts', reports: 'Reports & tax', settings: 'Settings' }[r] + ' · Stockbook';
  const sortSel = document.querySelector('[data-change="hsort"]'); if (sortSel) sortSel.value = U.hSort;
  if (r === 'transactions') updateTxSummary(false);
  $('#nav-status').textContent = S.sample ? 'Showing sample data' : FEED ? 'CSE close · ' + dLabel(FEED.tradeDate) : 'Prices you enter';
  const us = $('#user-switch');
  if (us) {
    const list = isAdmin() ? USERS.list : USERS.list.filter((u) => u.id === SESSION);
    us.innerHTML = list.map((u) => `<option value="${esc(u.id)}"${u.id === USERS.current ? ' selected' : ''}>${esc(u.name)}${u.role === 'admin' ? ' (admin)' : ''}</option>`).join('') + (isAdmin() ? '<option value="__new">+ New user…</option>' : '');
    us.disabled = !isAdmin(); us.title = isAdmin() ? 'Open a user\'s portfolio' : 'Signed in as ' + me().username;
  }
  if (keepScroll) window.scrollTo(0, y);
}
function switchUser(id, msg) {
  if (!USERS.list.some((u) => u.id === id)) return;
  USERS.current = id; saveUsers(); S = load();
  Object.assign(U, { hFilter: 'All', txType: 'BUY', txDraft: {}, editId: null, txFilter: 'ALL', txSearch: '', divYear: null, yoa: null, pasteOpen: false });
  if (S.txns.length && !S.snapshots.some((s) => s.date === todayISO())) save();
  toast(msg || `Switched to ${curUser().name}`);
  if (route() !== 'settings') location.hash = '#/overview';
  render(); window.scrollTo(0, 0);
}
function cleanName(v) { return String(v || '').replace(/\s+/g, ' ').trim().slice(0, 40); }
function createUser(name, username, pw) {
  name = cleanName(name); if (!name) { toast('Type a name for the new user.'); return false; }
  if (USERS.list.some((u) => u.name.toLowerCase() === name.toLowerCase())) { toast(`There is already a user called ${name}.`); return false; }
  const err = badUsername(username) || badPassword(pw); if (err) { toast(err); return false; }
  const u = { id: uid(), name, username: normUser(username), pw: makePw(pw), role: 'user', created: todayISO() }; USERS.list.push(u); saveUsers();
  render(true); toast(`User ${name} created. They sign in with the username "${u.username}".`); return true;
}
window.addEventListener('hashchange', () => { render(); window.scrollTo(0, 0); if (['overview', 'holdings'].includes(route())) refreshFeed(); });

/* ---------- actions ---------- */
function setPrice(sym, v) {
  const d = todayISO(), old = S.prices[sym];
  if (!v) { delete S.prices[sym]; return; }
  if (old && old.date !== d) S.prices[sym] = { ltp: v, prev: old.ltp, date: d };
  else S.prices[sym] = { ltp: v, prev: old ? old.prev : v, date: d };
}
const ACTIONS = {
  range: (el) => { U.chartRange = el.dataset.v; render(true); },
  hfilter: (el) => { U.hFilter = el.dataset.v; render(true); },
  divyear: (el) => { U.divYear = el.dataset.v; render(true); },
  yoa: (el) => { U.yoa = +el.dataset.v; render(true); },
  txtype: (el) => { U.txDraft = Object.assign(readTxForm() || {}, { fee: '', wht: '' }); U.txType = el.dataset.v; render(true); },
  txreset: () => { U.txDraft = {}; setTimeout(() => render(true), 0); },
  'go-div': () => { U.txType = 'DIV'; U.txDraft = {}; location.hash = '#/transactions'; },
  'toggle-paste': () => { U.pasteOpen = !U.pasteOpen; render(true); if (U.pasteOpen) $('#paste-box').focus(); },
  'apply-paste': () => {
    const lines = $('#paste-box').value.split(/\r?\n/); let ok = 0; const bad = [];
    const syms = knownSyms();
    lines.forEach((ln) => { ln = ln.trim(); if (!ln) return;
      const parts = ln.split(/[\s,;\t]+/).filter(Boolean); const raw = (parts[0] || '').toUpperCase();
      const sym = syms.find((s) => s === raw || short(s) === raw) || normSym(raw);
      const ltp = num(parts[1]), prev = num(parts[2]);
      if (!ltp) { bad.push(ln); return; }
      setPrice(sym, ltp); if (prev) S.prices[sym].prev = prev; ok++; });
    U.pasteOpen = false; save(`Updated ${ok} price${ok === 1 ? '' : 's'}${bad.length ? `. Skipped ${bad.length} line(s) I couldn't read.` : ''}`); render(true);
  },
  'del-tx': (el) => { const t = S.txns.find((x) => x.id === el.dataset.id); if (!t) return;
    if (t.locked) return toast('This transaction is locked, so it can’t be deleted.');
    const rest = S.txns.filter((x) => x.id !== t.id), before = oversold(S.txns); let bad = oversold(rest);
    if (bad && before && bad.id === before.id) bad = null;
    if (bad) return toast(`Can't delete: your sale of ${fmt(bad.qty)} ${short(bad.sym)} on ${dLabel(bad.date)} would then be more shares than you held. Delete or edit that sale first.`);
    if (!confirm(`Delete this ${TYPES[t.type].toLowerCase()}${t.sym ? ' of ' + t.sym : ''} on ${dLabel(t.date)}? This can't be undone.`)) return;
    if (U.editId === t.id) { U.editId = null; U.txDraft = {}; }
    S.txns = rest; save('Transaction deleted'); render(true); },
  'edit-tx': (el) => { const t = S.txns.find((x) => x.id === el.dataset.id); if (!t) return;
    if (t.locked) return toast('This transaction is locked, so it can’t be edited.');
    U.editId = t.id; U.txType = t.type;
    U.txDraft = { sym: t.sym, date: t.date, qty: t.qty || '', price: t.price || '', fee: t.type === 'BUY' || t.type === 'SELL' ? t.fee : '', wht: t.type === 'DIV' ? t.wht : '', amount: t.amount || '', note: t.note || '' };
    render(true); const f = $('#tx-form'); if (f) { f.scrollIntoView({ behavior: 'smooth', block: 'start' }); } },
  'cancel-edit': () => { U.editId = null; U.txDraft = {}; render(true); toast('Edit cancelled. Nothing was changed.'); },
  'lock-tx': (el) => { const t = S.txns.find((x) => x.id === el.dataset.id); if (!t || t.locked) return;
    if (!confirm(`Lock this ${TYPES[t.type].toLowerCase()}${t.sym ? ' of ' + t.sym : ''} on ${dLabel(t.date)}?\n\nOnce locked it can't be edited or deleted. Only the admin can unlock it. Check the figures first.`)) return;
    t.locked = true; t.lockedAt = todayISO(); if (U.editId === t.id) { U.editId = null; U.txDraft = {}; }
    save('Transaction locked'); render(true); },
  'del-watch': (el) => { S.watch = S.watch.filter((w) => w.sym !== el.dataset.sym); save('Removed from watchlist'); render(true); },
  'toggle-alert': (el) => { const a = S.alerts.find((x) => x.id === el.dataset.id); if (a) { a.on = !a.on; save(); render(true); } },
  'del-alert': (el) => { S.alerts = S.alerts.filter((x) => x.id !== el.dataset.id); save('Alert deleted'); render(true); },
  'del-up': (el) => { S.upcoming = S.upcoming.filter((x) => x.id !== el.dataset.id); save(); render(true); },
  'up-received': (el) => { const u = S.upcoming.find((x) => x.id === el.dataset.id); if (!u) return; const c = compute();
    U.txType = 'DIV'; U.txDraft = { sym: u.sym, qty: (c.pos[u.sym] || {}).qty || '', price: u.dps, date: u.pay && u.pay <= todayISO() ? u.pay : todayISO(), note: u.label || '', _fromUp: u.id };
    location.hash = '#/transactions'; setTimeout(() => updateTxSummary(true), 0); },
  print: () => window.print(),
  report: (el) => exportReport(el.dataset.v),
  'export-holdings': () => exportReport('holdings'),
  'export-ledger': () => exportReport('ledger-all'),
  backup: () => { download(`stockbook-backup-${curUser().name.replace(/[^A-Za-z0-9]+/g, "-").replace(/^-|-$/g, "") || "user"}-${todayISO()}.json`, JSON.stringify(S, null, 2), 'application/json');
    try { localStorage.setItem(KEY() + '.lastBackup', todayISO()); } catch (e) { /* ignore */ } toast('Backup downloaded. Keep it somewhere safe.'); render(true); },
  restore: () => $('#restore-file').click(),
  'load-sample': () => { if (S.txns.length && !confirm('Replace everything in Stockbook with sample data? Download a backup first if you want to keep your data.')) return;
    S = sampleState(); save('Sample data loaded'); location.hash = '#/overview'; render(); },
  theme: (el) => { const t = el.dataset.v === 'dark' ? 'dark' : 'light'; try { localStorage.setItem(THEME_KEY, t); } catch (e) { /* ignore */ }
    applyTheme(t); render(true); toast(t === 'dark' ? 'Dark appearance on' : 'Light appearance on'); },
  'edit-stock': (el) => { const sym = el.dataset.sym, cur = S.stocks[sym] || {}, b = CSE_MAP.get(sym) || {};
    const n = prompt('Company name for ' + sym + ':', cur.name || b.name || ''); if (n === null) return;
    const s = prompt('Sector for ' + sym + ' (e.g. ' + SECTORS.slice(0, 4).join(', ') + '):', cur.sector && cur.sector !== 'Other' ? cur.sector : b.sector || cur.sector || 'Other'); if (s === null) return;
    const sec = SECTORS.find((x) => x.toLowerCase() === s.trim().toLowerCase()) || s.trim() || 'Other';
    S.stocks[sym] = { name: formatName(n), sector: sec }; save('Saved ' + short(sym) + ' details'); render(true); },
  'refresh-prices': () => refreshFeed(true),
  hview: (el) => { U.hView = el.dataset.v; render(true); },
  soldyear: (el) => { U.soldYear = el.dataset.v; render(true); },
  'switch-user': (el) => switchUser(el.dataset.id),
  'rename-user': (el) => { const u = USERS.list.find((x) => x.id === el.dataset.id); if (!u) return;
    const n = cleanName(prompt('New name for this user:', u.name)); if (!n || n === u.name) return;
    if (USERS.list.some((x) => x !== u && x.name.toLowerCase() === n.toLowerCase())) return toast(`There is already a user called ${n}.`);
    u.name = n; saveUsers(); render(true); toast('User renamed'); },
  'set-username': (el) => { const u = USERS.list.find((x) => x.id === el.dataset.id); if (!u) return;
    const n = prompt(`Username for ${u.name} (3 to 20 letters or numbers, no spaces):`, u.username || ''); if (n === null || normUser(n) === u.username) return;
    const err = badUsername(n, u); if (err) return toast(err);
    u.username = normUser(n); saveUsers(); render(true); toast(`${u.name} now signs in as "${u.username}"`); },
  'pw-form': (el) => { U.pwFor = el.dataset.id || null; render(true); const i = document.querySelector('.pw-row input[name=pw]'); if (i) i.focus(); },
  'unlock-tx': (el) => { const t = S.txns.find((x) => x.id === el.dataset.id); if (!t || !t.locked) return;
    if (!confirm(`Unlock this ${TYPES[t.type].toLowerCase()}${t.sym ? ' of ' + t.sym : ''} on ${dLabel(t.date)}?\n\nIt can then be edited or deleted again. (Admin only.)`)) return;
    delete t.locked; delete t.lockedAt; save('Transaction unlocked'); render(true); },
  'new-recovery': () => { if (!confirm('Make a new recovery code? The old code will stop working.')) return;
    const code = recoveryCode(); USERS.recovery = makePw(normCode(code)); saveUsers();
    alert(`Your new recovery code is:\n\n${code}\n\nWrite it down and keep it somewhere safe. It lets you reset the admin password if you forget it, and it won't be shown again.`); },
  logout: () => logout(),
  'del-user': (el) => { const u = USERS.list.find((x) => x.id === el.dataset.id); if (!u || u.id === USERS.current || u.id === SESSION || u.role === 'admin') return;
    if (!confirm(`Delete the user "${u.name}" and ALL of their portfolio data from this device? This cannot be undone unless you have a backup of that user.`)) return;
    try { localStorage.removeItem(keyFor(u.id)); localStorage.removeItem(keyFor(u.id) + '.lastBackup'); } catch (e) { /* ignore */ }
    USERS.list = USERS.list.filter((x) => x.id !== u.id); saveUsers(); render(true); toast(`User ${u.name} deleted`); },
  wipe: () => { if (!confirm(`Delete ALL of ${curUser().name}'s Stockbook data from this browser? Other users are not affected. This cannot be undone unless you have a backup.`)) return;
    S = blankState(); save('All data deleted'); location.hash = '#/overview'; render(); }
};
const ADMIN_ONLY = new Set(['switch-user', 'rename-user', 'del-user', 'set-username', 'pw-form', 'unlock-tx', 'new-recovery', 'submit:newuser', 'submit:setpw']);
document.addEventListener('click', (e) => { const el = e.target.closest('[data-action]'); if (!el) return;
  if (!authed() || AUTH_ACTIONS[el.dataset.action]) { if (AUTH_ACTIONS[el.dataset.action]) { e.preventDefault(); AUTH_ACTIONS[el.dataset.action](el, e); } return; }
  if (ADMIN_ONLY.has(el.dataset.action) && !isAdmin()) return toast('Only the admin can do that.');
  if (ACTIONS[el.dataset.action]) { if (el.tagName === 'BUTTON' && el.type !== 'submit') e.preventDefault(); ACTIONS[el.dataset.action](el, e); } });

const CHANGES = {
  user: (el) => { if (!isAdmin()) { el.value = USERS.current; return; }
    if (el.value === '__new') { el.value = USERS.current; location.hash = '#/settings'; setTimeout(() => { const f = document.querySelector('form[data-submit=newuser]'); if (f) { f.scrollIntoView({ block: 'center' }); f.elements.name.focus(); } }, 50); return; }
    if (el.value !== USERS.current) switchUser(el.value); },
  hsort: (el) => { U.hSort = el.value; render(true); },
  soldsym: (el) => { U.soldSym = el.value; render(true); },
  price: (el) => { setPrice(el.dataset.sym, num(el.value)); save(`Price saved for ${short(el.dataset.sym)}`); render(true); },
  txfilter: (el) => { U.txFilter = el.value; render(true); },
  txsearch: (el) => { U.txSearch = el.value.trim(); render(true); },
  alertkind: (el) => { const k = el.value; const f = el.form;
    $('#alert-sym-wrap').classList.toggle('hidden', k === 'sector' || k === 'portfolio'); $('#alert-sector-wrap').classList.toggle('hidden', k !== 'sector');
    $('#alert-val-label').textContent = { above: 'Price (LKR)', below: 'Price (LKR)', day: 'Change (%)', cost: 'Drop (%)', sector: 'Share of portfolio (%)', portfolio: 'Change (%)' }[k];
    f.elements.value.step = k === 'above' || k === 'below' ? '0.01' : '0.1'; }
};
document.addEventListener('change', (e) => { const el = e.target.closest('[data-change]'); if (authed() && el && CHANGES[el.dataset.change]) CHANGES[el.dataset.change](el, e); });
document.addEventListener('input', (e) => { const el = e.target.closest('[data-input]'); if (!el) return;
  if (el.dataset.input === 'txfee') el.dataset.touched = el.value ? '1' : '';
  updateTxSummary(el.dataset.input === 'txcalc'); });

const SUBMITS = {
  tx: (f) => {
    const d = {}; new FormData(f).forEach((v, k) => { d[k] = v; });
    const T = U.txType, orig = U.editId ? S.txns.find((x) => x.id === U.editId) : null;
    if (U.editId && !orig) { U.editId = null; return toast('That transaction no longer exists.'); }
    if (orig && orig.locked) { U.editId = null; render(true); return toast('This transaction is locked, so it can’t be changed.'); }
    const others = orig ? S.txns.filter((x) => x.id !== orig.id) : S.txns;
    const c = (() => { const keep = S.txns; S.txns = others; const r = compute(); S.txns = keep; return r; })(); // positions/cash without the one being edited
    const t = { id: orig ? orig.id : uid(), type: T, date: d.date, sym: '', qty: 0, price: 0, fee: 0, wht: 0, amount: 0, note: (d.note || '').trim(), created: orig ? orig.created : Date.now() };
    if (T === 'DEP' || T === 'WDL') {
      t.amount = num(d.amount); if (t.amount <= 0) return toast('Enter an amount above zero.');
      if (T === 'WDL' && t.amount > c.cash + 0.005 && !confirm('This is more than your recorded cash. Save anyway?')) return;
    } else {
      t.sym = normSym(d.sym); t.qty = num(d.qty); t.price = num(d.price);
      if (!t.sym || t.qty <= 0 || t.price <= 0) return toast('Fill in the stock, quantity and price.');
      if (T === 'BUY' || T === 'SELL') t.fee = d.fee === '' ? Math.round(t.qty * t.price * S.settings.feeRate) / 100 : num(d.fee);
      if (T === 'DIV') t.wht = d.wht === '' ? Math.round(t.qty * t.price * S.settings.wht) / 100 : num(d.wht);
      if (T === 'SELL') { const held = (c.pos[t.sym] || {}).qty || 0; if (t.qty > held) return toast(`You only hold ${fmt(held)} shares of ${t.sym}.`); }
    }
    const next = others.concat([t]), before = oversold(S.txns); let bad = oversold(next);
    if (bad && before && bad.id === before.id && bad.id !== t.id) bad = null; // problem was already there; don't block unrelated changes
    if (bad) return toast(bad.id === t.id ? `On ${dLabel(t.date)} you held fewer than ${fmt(t.qty)} shares of ${short(t.sym)}. Check the date and quantity.`
      : `This would make your sale of ${fmt(bad.qty)} ${short(bad.sym)} on ${dLabel(bad.date)} more shares than you held. Edit that sale first.`);
    if (!orig && S.sample && !confirm('You are adding to sample data. Keep going? (Choose Cancel to start fresh: Settings > Delete this user\'s data.)')) return;
    if (T === 'BUY' && (!S.stocks[t.sym] || !S.stocks[t.sym].name)) { const b = CSE_MAP.get(t.sym) || {}; S.stocks[t.sym] = { name: formatName(d.name) || b.name || '', sector: (d.sector || '').trim() || b.sector || 'Other' }; }
    if (orig) { S.txns = S.txns.map((x) => (x.id === orig.id ? t : x)); U.editId = null; U.txDraft = {}; save(`${TYPES[T]} updated`); render(true); return; }
    S.txns.push(t);
    if (U.txDraft._fromUp) S.upcoming = S.upcoming.filter((u) => u.id !== U.txDraft._fromUp);
    U.txDraft = { date: d.date };
    save(`${TYPES[T]} saved`); render(true);
  },
  upcoming: (f) => { const d = Object.fromEntries(new FormData(f));
    S.upcoming.push({ id: uid(), sym: normSym(d.sym), label: d.label.trim(), xd: d.xd, pay: d.pay, dps: num(d.dps) }); save('Upcoming dividend added'); render(true); },
  watch: (f) => { const d = Object.fromEntries(new FormData(f)); const sym = normSym(d.sym);
    if (S.watch.some((w) => w.sym === sym)) return toast(`${sym} is already on your watchlist.`);
    if (!S.stocks[sym]) { const b = CSE_MAP.get(sym) || {}; if (d.name.trim() || b.name) S.stocks[sym] = { name: formatName(d.name) || b.name, sector: b.sector || 'Other' }; }
    S.watch.push({ sym, target: num(d.target), lo52: num(d.lo52), hi52: num(d.hi52), note: d.note.trim() }); save(`${short(sym)} added to watchlist`); render(true); },
  alert: (f) => { const d = Object.fromEntries(new FormData(f));
    let sym = d.kind === 'sector' ? d.sector : d.kind === 'portfolio' ? '' : normSym(d.sym);
    if (!sym && d.kind !== 'portfolio') return toast('Choose a stock for this alert.');
    S.alerts.unshift({ id: uid(), kind: d.kind, sym, value: num(d.value), on: true }); save('Alert created'); render(true); },
  newuser: (f) => { const d = Object.fromEntries(new FormData(f)); createUser(d.name, d.username, d.pw); },
  setpw: (f) => { const d = Object.fromEntries(new FormData(f)), u = USERS.list.find((x) => x.id === d.id); if (!u || u.id === SESSION) return;
    const err = badPassword(d.pw, d.pw2); if (err) return toast(err);
    u.pw = makePw(d.pw); saveUsers(); U.pwFor = null; render(true); toast(`New password saved for ${u.name}. Tell them what it is.`); },
  mypw: (f) => { const d = Object.fromEntries(new FormData(f)), u = me();
    if (!checkPw(u.pw, d.old)) return toast('Your current password is not right.');
    const err = badPassword(d.pw, d.pw2); if (err) return toast(err);
    u.pw = makePw(d.pw); saveUsers(); f.reset(); toast('Password changed'); },
  settings: (f) => { const d = Object.fromEntries(new FormData(f));
    S.settings = { feeRate: num(d.feeRate), wht: num(d.wht), sectorLimit: num(d.sectorLimit) }; save('Defaults saved'); render(true); }
};
document.addEventListener('submit', (e) => { const f = e.target.closest('form[data-submit]'); if (!f) return; e.preventDefault();
  if (AUTH_SUBMITS[f.dataset.submit]) return AUTH_SUBMITS[f.dataset.submit](f);
  if (!authed()) return;
  if (ADMIN_ONLY.has('submit:' + f.dataset.submit) && !isAdmin()) return toast('Only the admin can do that.');
  SUBMITS[f.dataset.submit](f); });

$('#restore-file').addEventListener('change', (e) => {
  const file = e.target.files[0]; if (!file) return;
  const rd = new FileReader();
  rd.onload = () => {
    try {
      const d = JSON.parse(rd.result);
      if (!d || !Array.isArray(d.txns) || typeof d.settings !== 'object') throw new Error('bad');
      if (!confirm(`Restore this backup (${d.txns.length} transactions)? It replaces what's in Stockbook now.`)) return;
      const base = blankState(); S = tidyNames(Object.assign(base, d, { settings: Object.assign(base.settings, d.settings) }));
      save('Backup restored'); location.hash = '#/overview'; render();
    } catch (err) { toast("That file isn't a Stockbook backup."); }
    e.target.value = '';
  };
  rd.readAsText(file);
});

/* ---------- CSV exports ---------- */
function exportReport(kind) {
  const c = compute(), y = U.yoa != null ? U.yoa : yoaStart(todayISO());
  const from = `${y}-04-01`, to = `${y + 1}-03-31`, inY = (d) => d >= from && d <= to, tag = yoaLabel(y).replace('/', '-');
  if (kind === 'holdings') {
    const rows = [['Symbol', 'Company', 'Sector', 'Quantity', 'Average cost', 'Last price', 'Cost', 'Market value', 'Unrealised P/L', 'Return %', 'Weight %']];
    c.holdings.forEach((h) => rows.push([h.sym, h.name, h.sector, h.qty, h.avg.toFixed(4), h.ltp.toFixed(2), h.cost.toFixed(2), h.value.toFixed(2), h.pl.toFixed(2), h.plPct.toFixed(2), h.weight.toFixed(2)]));
    rows.push(['Cash', '', '', '', '', '', '', c.cash.toFixed(2)]);
    rows.push(['Total', '', '', '', '', '', c.invested.toFixed(2), c.total.toFixed(2), (c.value - c.invested).toFixed(2)]);
    return download(`stockbook-holdings-${todayISO()}.csv`, csv(rows), 'text/csv');
  }
  if (kind === 'sold') {
    const rows = [['Sold on', 'Symbol', 'Company', 'Qty sold', 'Position opened', 'Days held', 'Avg buy cost per share', 'Total cost', 'Sell price', 'Sale value', 'Sell fees', 'Net received', 'Profit / loss', 'Return %', 'Shares left', 'Note']];
    c.realised.filter((r) => (U.soldYear === 'ALL' || yoaStart(r.t.date) === +U.soldYear) && (U.soldSym === 'ALL' || r.t.sym === U.soldSym)).sort((a, b) => a.t.date.localeCompare(b.t.date))
      .forEach((r) => rows.push([r.t.date, r.t.sym, nameOf(r.t.sym), r.t.qty, r.opened || '', r.opened ? r.days : '', r.avg.toFixed(4), r.cost.toFixed(2), r.t.price, r.gross.toFixed(2), r.fee.toFixed(2), r.proceeds.toFixed(2), r.gain.toFixed(2), r.pct.toFixed(2), r.left, r.t.note]));
    return download(`stockbook-sold-shares-${U.soldYear === 'ALL' ? 'all' : yoaLabel(+U.soldYear).replace('/', '-')}.csv`, csv(rows), 'text/csv');
  }
  if (kind === 'cg') {
    const rows = [['Sell date', 'Symbol', 'Quantity', 'Sell price', 'Sell fees', 'Average cost per share', 'Cost', 'Proceeds', 'Gain / loss']];
    c.realised.filter((r) => inY(r.t.date)).forEach((r) => rows.push([r.t.date, r.t.sym, r.t.qty, r.t.price, r.fee.toFixed(2), r.avg.toFixed(4), r.cost.toFixed(2), r.proceeds.toFixed(2), r.gain.toFixed(2)]));
    return download(`stockbook-capital-gains-${tag}.csv`, csv(rows), 'text/csv');
  }
  if (kind === 'div') {
    const rows = [['Date', 'Symbol', 'Company', 'Shares', 'Dividend per share', 'Gross', 'WHT', 'Net', 'Note']];
    c.divs.filter((d) => inY(d.t.date)).forEach((d) => rows.push([d.t.date, d.t.sym, nameOf(d.t.sym), d.t.qty, d.t.price, d.gross.toFixed(2), d.wht.toFixed(2), d.net.toFixed(2), d.t.note]));
    return download(`stockbook-dividends-${tag}.csv`, csv(rows), 'text/csv');
  }
  const all = kind === 'ledger-all';
  const rows = [['Date', 'Type', 'Symbol', 'Quantity', 'Price', 'Fees', 'WHT', 'Amount', 'Net cash effect', 'Note']];
  S.txns.slice().sort((a, b) => a.date.localeCompare(b.date)).filter((t) => all || inY(t.date))
    .forEach((t) => rows.push([t.date, TYPES[t.type], t.sym, t.qty || '', t.price || '', t.fee || '', t.wht || '', t.amount || '', txAmount(t).toFixed(2), t.note]));
  download(all ? `stockbook-transactions-${todayISO()}.csv` : `stockbook-ledger-${tag}.csv`, csv(rows), 'text/csv');
}

applyTheme(getTheme());
if (authed() && S.txns.length && !S.snapshots.some((s) => s.date === todayISO())) save();
if (authed() && applyFeed()) save(); // use the last downloaded prices straight away
render();
if (authed()) refreshFeed(); // then check for newer ones
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && authed()) refreshFeed(); });

// Offline support + "install on phone". Only works when served over https (or localhost), not from a file.
if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
  navigator.serviceWorker.register('sw.js').catch(() => { /* not critical */ });
}
