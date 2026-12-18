/* Jknursinggard — storefront, customer account and admin console */
(() => {
'use strict';
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const API = window.VerdanaAPI, C = window.VERDANA_CONFIG || {};
const BRAND = C.BRAND_NAME || 'Jknursinggard', WORDMARK = BRAND.toLowerCase(), PREFIX = C.ORDER_PREFIX || 'JK-';
/* No animation library: motion is CSS transitions triggered by an IntersectionObserver (see reveal()).
   `anim` stays false so the old GSAP-only branches are skipped if gsap is ever absent. */
const hasG = !!window.gsap, reduce = matchMedia('(prefers-reduced-motion: reduce)').matches, anim = hasG && !reduce;
/* Leaflet (map pin) is only downloaded when the address dialog actually opens a map */
let leafletP = null;
const loadLeaflet = () => leafletP || (leafletP = new Promise((ok, no) => {
  if (window.L) return ok();
  const c = document.createElement('link'); c.rel = 'stylesheet'; c.href = 'https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.css'; document.head.appendChild(c);
  const s = document.createElement('script'); s.src = 'https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.js'; s.onload = ok; s.onerror = () => { leafletP = null; no(); }; document.head.appendChild(s);
}));
if (window.ScrollTrigger) ScrollTrigger.config({ ignoreMobileResize: true });
if (!anim || !window.ScrollTrigger) document.documentElement.classList.add('no-anim');
const EASE = 'expo.out';

/* ------------------------------------------------------------ utils */
const inr = n => '₹' + Math.round(n || 0).toLocaleString('en-IN');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const css = v => getComputedStyle(document.documentElement).getPropertyValue(v).trim();
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } } };
const fmtDate = d => new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
const ago = d => { const s = (Date.now() - new Date(d)) / 1e3; return s < 60 ? 'just now' : s < 3600 ? Math.floor(s / 60) + ' min ago' : s < 86400 ? Math.floor(s / 3600) + ' h ago' : fmtDate(d); };
const SIZES = [{ n: 'Small', d: 'Ø 12 cm pot', x: 0 }, { n: 'Medium', d: 'Ø 18 cm pot', x: 300 }, { n: 'Large', d: 'Ø 25 cm pot', x: 900 }];
const POTS = [{ n: 'Grow pot', c: '#2b2b2b', x: 0 }, { n: 'Terracotta', c: '#B86E45', x: 199 }, { n: 'Ceramic white', c: '#ECEBE6', x: 399 }, { n: 'Sage stone', c: '#8FA892', x: 349 }];
const LIGHT = ['Low light', 'Medium light', 'Bright light'], CARE = ['Easy', 'Moderate', 'Attentive'];
const STATUSES = ['Processing', 'Packed', 'Shipped', 'Delivered', 'Cancelled'];
const CATS = ['Foliage', 'Air purifying', 'Succulents', 'Flowering', 'Trailing', 'Bonsai', 'Outdoor'];
const FREE_MIN = C.FREE_SHIPPING_MIN ?? 499, FEE = C.SHIPPING_FEE ?? 79;
const icon = {
  heart: on => `<svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.5s-7.5-4.4-9.3-9.2C1.4 7.6 3.9 4.5 7.2 4.5c2 0 3.6 1.1 4.8 2.8 1.2-1.7 2.8-2.8 4.8-2.8 3.3 0 5.8 3.1 4.5 6.8-1.8 4.8-9.3 9.2-9.3 9.2Z" fill="${on ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>`,
  check: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><path d="m5 12 5 5 9-10"/></svg>',
  pin: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 22s7-6.2 7-12a7 7 0 1 0-14 0c0 5.8 7 12 7 12Z"/><circle cx="12" cy="10" r="2.5"/></svg>',
  x: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 6l12 12M18 6 6 18"/></svg>'
};

/* ------------------------------------------------------------ state */
const S = { user: null, profile: null, products: [], wish: new Set(), cart: store.get('vg_cart', []), loc: store.get('vg_loc', null), charts: [], splits: [], hk: [], unsub: null, after: null, first: true, route: [] };
const P = id => S.products.find(p => p.id == id);
const img = p => p?.image_url || 'img/p1.jpg', img2 = p => (p?.gallery && p.gallery[0]) || img(p);
const staffSite = document.body.classList.contains("staff-site");
const isAdmin = () => S.profile?.role === 'admin';
const unit = c => { const p = P(c.pid); return p ? p.price + SIZES[c.size].x + POTS[c.pot].x : 0; };
const saveCart = () => { store.set('vg_cart', S.cart); badges(); };
const firstName = () => { const n = (S.profile?.full_name || '').trim().split(/\s+/)[0]; if (n) return n; const e = (S.user?.email || '').split('@')[0].split(/[._-]/)[0].replace(/\d+$/, ''); return e ? e[0].toUpperCase() + e.slice(1) : ''; };
const eta = pin => { if (!/^\d{6}$/.test(pin || '')) return null; const d = new Date(); d.setDate(d.getDate() + 2 + (+pin[0] % 4)); return d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' }); };

/* ------------------------------------------------------------ toast / layers */
let toastT;
function toast(t, im) { const e = $('#toast'); e.innerHTML = `<span class="tdot">${im ? `<img src="${esc(im)}" alt="">` : icon.check}</span><span>${t}</span>`; e.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => e.classList.remove('on'), 2800); }
const lock = on => document.documentElement.classList.toggle('lock', on);
function modal(html, wide) { const m = $('#modal'); m.className = 'modal' + (wide ? ' wide' : ''); m.innerHTML = `<button class="x" aria-label="Close" data-x>${icon.x}</button>` + html; m.setAttribute('aria-hidden', 'false'); requestAnimationFrame(() => { m.classList.add('on'); $('#veil').classList.add('on'); }); lock(true); m.querySelector('[data-x]').onclick = closeAll; setTimeout(() => m.querySelector('input,button.btn')?.focus(), 350); }
function drawer(html) { const d = $('#drawer'); d.innerHTML = html; d.classList.add('on'); d.setAttribute('aria-hidden', 'false'); $('#veil').classList.add('on'); lock(true); }
function closeAll() { $('#modal').classList.remove('on'); $('#drawer').classList.remove('on'); $('#veil').classList.remove('on'); $('#modal').setAttribute('aria-hidden', 'true'); $('#drawer').setAttribute('aria-hidden', 'true'); lock(false); }
function ovOpen(id) { const o = $('#' + id); o.classList.add('on'); o.setAttribute('aria-hidden', 'false'); lock(true); stagger(o.querySelectorAll('.mnav a,.sbox,.chipsr'), { opacity: 0, transform: 'translateY(30px)' }, 60, 700); if (id === 'search') { searchRun(); setTimeout(() => $('#sq').focus(), 300); } }
function ovClose(id) { const o = $('#' + id); if (!o.classList.contains('on')) return; o.classList.remove('on'); o.setAttribute('aria-hidden', 'true'); lock(false); }
const busy = (b, on, label) => { if (!b) return; if (on) { b.dataset.l = b.innerHTML; b.classList.add('busy'); b.innerHTML = `<span class="spin"></span>${label || ''}`; } else { b.classList.remove('busy'); if (b.dataset.l) b.innerHTML = b.dataset.l; } };

/* ------------------------------------------------------------ header */
function badges() { $('#cb').textContent = S.cart.reduce((a, c) => a + c.qty, 0); $('#wb').textContent = S.wish.size; }
function header() {
  badges();
  const ini = (S.profile?.full_name || firstName()).trim().split(/\s+/).map(w => w[0]).join('').slice(0, 2).toUpperCase() || 'U';
  $('#acctT').innerHTML = S.user ? `<span class="avatar">${esc(ini)}</span><span class="tx">${esc(firstName())}</span><svg class="chev" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="m6 9 6 6 6-6"/></svg>` : 'Sign in';
  $('#acctB').setAttribute('aria-haspopup', S.user ? 'menu' : 'dialog');
  $('#amenu').innerHTML = S.user ? `<div class="am-head"><span class="avatar lg">${esc(ini)}</span><div><b>${esc(S.profile?.full_name || firstName())}</b><span class="mono">${esc(S.user.email)}</span></div></div>
    ${isAdmin() ? '<a href="admin.html" role="menuitem">Admin console <span class="st admin">staff</span></a>' : ''}
    <a href="#account" role="menuitem">Overview</a><a href="#account-orders" role="menuitem">Orders</a><a href="#account-saved" role="menuitem">Saved plants <span class="mono">${S.wish.size}</span></a><a href="#account-profile" role="menuitem">Profile &amp; location</a>
    <button role="menuitem" data-signout>Sign out</button>` : '';
  $('#amenu [data-signout]')?.addEventListener('click', signOut);
  $$('#amenu a').forEach(a => a.addEventListener('click', () => amenu(false)));
  $('#navAdmin').hidden = $('#mAdmin').hidden = !isAdmin();
  $('#locT').innerHTML = S.loc?.pincode ? `<span class="ar">${esc(S.loc.area || S.loc.city)}</span><b>${esc(S.loc.pincode)}</b>` : 'Set location';
  $('#locB').title = S.loc?.pincode ? `Delivering to ${[S.loc.area, S.loc.city, S.loc.pincode].filter(Boolean).join(', ')}. Change location` : 'Set delivery location';
  $('#mUser').innerHTML = S.user ? `Signed in as ${esc(S.user.email)} · <button class="linkish" onclick="VG.signOut()">Sign out</button>` : `<button class="btn l sm" onclick="VG.signIn()">Sign in with email</button>`;
  $('#modeBadge').hidden = API.mode !== 'demo';
}

/* ------------------------------------------------------------ auth */
async function setUser(u) {
  S.user = u; S.profile = null; S.wish = new Set();
  if (u) {
    try { S.profile = await API.getProfile(u.id); } catch (e) { console.warn(e); }
    try { S.wish = new Set(await API.listWish(u.id)); } catch (e) { console.warn(e); }
    const pr = S.profile;
    // the account's saved address wins when it is complete; otherwise push this browser's address up
    if (pr && addrDone(pr) && !addrDone(S.loc)) { S.loc = { ...addrOf(pr), line: pr.address_line || '', accuracy: null, src: pr.lat != null ? 'pin' : null }; store.set('vg_loc', S.loc); }
    else if (pr && addrDone(S.loc) && !addrDone(pr)) API.updateProfile(u.id, { house: S.loc.house, street: S.loc.street, landmark: S.loc.landmark, area: S.loc.area, city: S.loc.city, region: S.loc.region, pincode: S.loc.pincode, address_line: S.loc.line, lat: S.loc.lat, lng: S.loc.lng }).then(p => S.profile = p).catch(() => { });
    else if (pr?.pincode && !S.loc) { S.loc = { ...addrOf(pr), accuracy: null, src: null }; store.set('vg_loc', S.loc); }
  }
  header();
}
function signIn(after) {
  S.after = after || null;
  modal(`<div class="lab">Sign in or create an account</div><h3 class="mh">Welcome to ${esc(BRAND)}</h3><p class="muted">We email you a 6-digit code. No password to remember.</p>
   <form id="af1" novalidate><label for="ae">Email</label><input id="ae" type="email" autocomplete="email" placeholder="you@company.com" required><button class="btn p wide" style="margin-top:16px">Email me a code</button></form>
   <form id="af2" hidden novalidate><p class="muted" style="margin-top:14px">Enter the code we sent to <b id="aem"></b>. It expires in 1 hour.</p><div class="otp">${Array.from({ length: 6 }, (_, i) => `<input id="otp${i}" inputmode="numeric" autocomplete="${i ? 'off' : 'one-time-code'}" maxlength="1" aria-label="Digit ${i + 1}">`).join('')}</div>
    <button class="btn p wide">Verify and sign in</button><div style="display:flex;justify-content:space-between;margin-top:14px;font-size:13px"><button type="button" class="linkish" id="aback">Use another email</button><button type="button" class="linkish" id="aresend" disabled>Resend code</button></div></form>
   <p class="err" id="aerr" role="alert"></p>
   ${API.mode === 'demo' ? '<p class="note"><b>Demo mode.</b> Any email works and the code is <b>123456</b>. An email that starts with <b>admin</b> opens the admin console.</p>' : ''}`);
  const err = t => $('#aerr').textContent = t || '';
  let email = '', resendT;
  const startResend = () => { let n = 30; const b = $('#aresend'); b.disabled = true; clearInterval(resendT); resendT = setInterval(() => { b.textContent = n > 0 ? `Resend in ${n--}s` : 'Resend code'; if (n < 0) { b.disabled = false; clearInterval(resendT); } }, 1000); };
  $('#af1').onsubmit = async e => { e.preventDefault(); err(); const b = e.submitter || $('#af1 .btn'); busy(b, 1, 'Sending'); try { email = $('#ae').value; await API.sendCode(email); $('#aem').textContent = email.trim(); $('#af1').hidden = true; $('#af2').hidden = false; startResend(); $('#otp0').focus(); stagger([$('#af2')], { opacity: 0, transform: 'translateY(16px)' }, 0, 600); } catch (x) { err(x.message); } busy(b, 0); };
  const boxes = $$('.otp input');
  boxes.forEach((b, i) => {
    b.oninput = () => { b.value = b.value.replace(/\D/g, '').slice(-1); if (b.value && i < 5) boxes[i + 1].focus(); if (boxes.every(x => x.value)) $('#af2').requestSubmit(); };
    b.onkeydown = e => { if (e.key === 'Backspace' && !b.value && i) boxes[i - 1].focus(); };
    b.onpaste = e => { const t = (e.clipboardData.getData('text') || '').replace(/\D/g, '').slice(0, 6); if (t.length) { e.preventDefault(); t.split('').forEach((c, k) => boxes[k] && (boxes[k].value = c)); boxes[Math.min(5, t.length)].focus(); if (t.length === 6) $('#af2').requestSubmit(); } };
  });
  $('#af2').onsubmit = async e => { e.preventDefault(); err(); const b = $('#af2 .btn'); busy(b, 1, 'Verifying'); try { const u = await API.verifyCode(email, boxes.map(x => x.value).join('')); clearInterval(resendT); await setUser(u); closeAll(); toast(`Signed in as ${esc(u.email)}`); const a = S.after; S.after = null; a ? a() : route(); } catch (x) { err(x.message); boxes.forEach(x => x.value = ''); boxes[0].focus(); if (MO) $('.otp')?.animate([{ translate: '0' }, { translate: '-8px' }, { translate: '7px' }, { translate: '-4px' }, { translate: '2px' }, { translate: '0' }], { duration: 440 }); } busy(b, 0); };
  $('#aback').onclick = () => { $('#af2').hidden = true; $('#af1').hidden = false; err(); };
  $('#aresend').onclick = async () => { try { await API.sendCode(email); toast('New code sent'); startResend(); } catch (x) { err(x.message); } };
}
async function signOut() { await API.signOut(); await setUser(null); closeAll(); ovClose('mmenu'); toast('Signed out'); go(staffSite ? '#admin-orders' : '#home'); }

/* ------------------------------------------------------------ location */
/* Courier-grade delivery address in three steps:
   1 detect (GPS → street, area, pincode), 2 the customer adds what GPS cannot know
   (house / flat number, landmark), 3 they drag the pin onto their door and confirm.
   House, street, area, city and pincode are required; nothing is saved until confirmed. */
const LOCF = ['house', 'street', 'landmark', 'area', 'city', 'region', 'pincode'];
const addrOf = l => ({ ...Object.fromEntries(LOCF.map(k => [k, l?.[k] ?? ''])), lat: l?.lat ?? null, lng: l?.lng ?? null });
const addrDone = l => !!l && !API.checkAddress(addrOf(l));
const mapsUrl = (lat, lng) => `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;
const PIN_SVG = '<svg viewBox="0 0 36 46" width="36" height="46" aria-hidden="true"><path d="M18 44.5S33 31.4 33 18.6A15 15 0 0 0 3 18.6C3 31.4 18 44.5 18 44.5Z" fill="var(--bloom)" stroke="#fff" stroke-width="2.2"/><circle cx="18" cy="18.5" r="5.6" fill="#fff"/></svg>';

function locModal(then, why) {
  const l = S.loc || {};
  modal(`<div class="lab">Delivery address</div><h3 class="mh">Where should the courier come?</h3>
   <p class="muted">${why ? esc(why) : 'Detect your location, add your house or flat number, then drag the pin onto your door.'}${S.user ? '' : ' Sign in to keep it on your account.'}</p>
   <ol class="lsteps mono" aria-label="Steps"><li data-s="1">Detect</li><li data-s="2">Complete</li><li data-s="3">Pin &amp; confirm</li></ol>
   <button class="btn p wide" id="lgeo" type="button">${icon.pin} Detect my location</button>
   <div id="lstat" class="locstat" hidden aria-live="polite"></div>
   <form id="lform" novalidate>
    <div class="g2"><div><label for="lhouse">House / flat / floor <i class="req" aria-hidden="true">*</i></label><input id="lhouse" required autocomplete="address-line1" placeholder="Flat 4B, 2nd floor"></div>
     <div><label for="lstreet">Street / road <i class="req" aria-hidden="true">*</i></label><input id="lstreet" required autocomplete="address-line2" placeholder="80 Feet Road"></div></div>
    <label for="lland">Landmark <span class="hint">helps the courier find you</span></label><input id="lland" placeholder="Opposite Forum Mall">
    <div class="g2"><div><label for="lpin">Pincode <i class="req" aria-hidden="true">*</i></label><input id="lpin" required inputmode="numeric" maxlength="6" autocomplete="postal-code" placeholder="560034"><div class="pinok" id="lpinok" aria-live="polite"></div></div>
     <div><label for="larea">Area / locality <i class="req" aria-hidden="true">*</i></label><input id="larea" required list="lpos" autocomplete="address-level3" placeholder="Pick or type"><datalist id="lpos"></datalist></div></div>
    <div class="g2"><div><label for="lcity">City <i class="req" aria-hidden="true">*</i></label><input id="lcity" required autocomplete="address-level2"></div><div><label for="lstate">State</label><input id="lstate" autocomplete="address-level1"></div></div>
    <div class="lmapw" id="lmapw" hidden><div class="lmap" id="lmap" role="application" aria-label="Map. Drag the pin onto your door, or click where your door is."></div><div class="lcap mono" id="lcap"></div></div>
    <button type="button" class="linkish" id="lpinB" style="margin-top:12px;font-size:13px">Place the pin from this address</button>
    <p class="err" id="lerr" role="alert"></p>
    <button class="btn p wide" id="lsave">Confirm delivery address</button>
   </form>`, true);
  const f = { house: $('#lhouse'), street: $('#lstreet'), landmark: $('#lland'), pincode: $('#lpin'), area: $('#larea'), city: $('#lcity'), region: $('#lstate') };
  let geo = { lat: l.lat ?? null, lng: l.lng ?? null, accuracy: l.accuracy ?? null, src: l.src || (l.lat != null ? 'gps' : null) };
  let geoPin = l.pincode || '', pinState = null, pt, map = null, mk = null, circ = null, warnedNoPin = false;
  const err = t => { $('#lerr').textContent = t || ''; };
  const val = () => Object.fromEntries(Object.entries(f).map(([k, e]) => [k, e.value.trim()]));
  const fill = r => Object.entries(f).forEach(([k, e]) => { if (r[k]) e.value = r[k]; });
  const mark = (k, bad, msg) => {
    const e = f[k]; if (!e) return;
    e.classList.toggle('bad', !!bad); e.setAttribute('aria-invalid', bad ? 'true' : 'false');
    let m = $(`.ferr[data-for="${e.id}"]`);
    if (bad && msg) { if (!m) { m = document.createElement('div'); m.className = 'ferr'; m.dataset.for = e.id; m.id = e.id + '-err'; e.after(m); e.setAttribute('aria-describedby', m.id); } m.textContent = msg; }
    else if (!bad && m) { m.remove(); e.removeAttribute('aria-describedby'); }
  };
  const step = n => $$('.lsteps li').forEach(s => { s.classList.toggle('done', +s.dataset.s < n); s.classList.toggle('on', +s.dataset.s === n); });
  const progress = () => { const v = val(); step(geo.lat != null && !API.checkAddress({ ...v, lat: geo.lat, lng: geo.lng }) ? 3 : v.pincode || v.street ? 2 : 1); };
  Object.entries(f).forEach(([k, e]) => e.addEventListener('input', () => { mark(k, 0); err(); warnedNoPin = false; progress(); }));
  fill(l);

  const cap = () => {
    if (geo.lat == null) return;
    const how = geo.src === 'pin' ? '<b class="okc">Pinned by you</b>' : geo.src === 'gps' ? `GPS ±${(geo.accuracy || 0).toLocaleString('en-IN')} m · drag to your door` : 'Approximate, from the address · drag to your door';
    $('#lcap').innerHTML = `${how} · ${geo.lat}, ${geo.lng} · <a class="linkish" target="_blank" rel="noopener" href="${mapsUrl(geo.lat, geo.lng)}">Google Maps ↗</a>`;
  };
  const setGeo = (lat, lng, src, acc) => { geo = { lat: +(+lat).toFixed(6), lng: +(+lng).toFixed(6), accuracy: acc ?? (src === 'pin' ? 5 : null), src }; geoPin = f.pincode.value.trim(); warnedNoPin = false; cap(); progress(); };
  const showMap = () => {
    if (geo.lat == null) return;
    $('#lmapw').hidden = false; $('#lpinB').textContent = 'Move the pin back to this address'; cap();
    if (!window.L) {
      $('#lmap').innerHTML = '<div class="nomap">Loading map…</div>';
      loadLeaflet().then(() => { $('#lmap').innerHTML = ''; showMap(); }, () => { $('#lmap').innerHTML = '<div class="nomap">The map could not load here. The coordinates below still go to the courier.</div>'; });
      return;
    }
    const ll = [geo.lat, geo.lng], z = geo.accuracy > 800 ? 15 : geo.accuracy > 150 ? 17 : 18;
    if (!map) {
      map = L.map('lmap', { scrollWheelZoom: false, attributionControl: true }).setView(ll, z);
      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© OpenStreetMap' }).addTo(map);
      mk = L.marker(ll, { draggable: true, autoPan: true, keyboard: true, title: 'Your door', icon: L.divIcon({ className: 'mpin', html: PIN_SVG, iconSize: [36, 46], iconAnchor: [18, 44] }) }).addTo(map);
      const moved = p => { if (circ) { circ.remove(); circ = null; } setGeo(p.lat, p.lng, 'pin'); };
      mk.on('dragend', () => moved(mk.getLatLng()));
      map.on('click', e => { mk.setLatLng(e.latlng); moved(e.latlng); });
    } else { map.setView(ll, z); mk.setLatLng(ll); }
    if (circ) { circ.remove(); circ = null; }
    if (geo.src === 'gps' && geo.accuracy > 15) circ = L.circle(ll, { radius: geo.accuracy, color: css('--leaf'), weight: 1, fillOpacity: .08, interactive: false }).addTo(map);
    [80, 420].forEach(ms => setTimeout(() => map && map.invalidateSize(), ms));
    if (MO) $('#lmapw')?.animate([{ clipPath: 'inset(0 0 100% 0 round 16px)' }, { clipPath: 'inset(0 0 0% 0 round 16px)' }], { duration: 800, easing: EZ });
  };

  const checkPin = async () => {
    const v = f.pincode.value.trim(), ok = $('#lpinok');
    if (!/^\d{6}$/.test(v)) { pinState = null; ok.className = 'pinok'; ok.textContent = v ? `${6 - v.length} more digit${v.length === 5 ? '' : 's'}` : ''; return; }
    ok.className = 'pinok'; ok.textContent = 'Checking pincode…';
    try {
      const p = await API.lookupPincode(v); if (f.pincode.value.trim() !== v) return;
      pinState = 'ok'; ok.className = 'pinok ok'; ok.textContent = `✓ ${[p.district, p.state].filter(Boolean).join(', ')} · ${p.source}${p.delivery ? '' : ' · no doorstep delivery post office'}`;
      $('#lpos').innerHTML = p.offices.map(o => `<option value="${esc(o)}"></option>`).join('');
      if (!f.city.value.trim()) f.city.value = p.city || p.district;
      if (p.state && f.region.value.trim() !== p.state) f.region.value = p.state;
      if (!f.area.value.trim() && p.offices.length === 1) f.area.value = p.offices[0];
      progress();
    } catch (x) { pinState = x.offline ? 'unknown' : 'bad'; ok.className = 'pinok' + (x.offline ? '' : ' bad'); ok.textContent = x.message; }
  };
  f.pincode.oninput = () => {
    f.pincode.value = f.pincode.value.replace(/\D/g, ''); clearTimeout(pt); pt = setTimeout(checkPin, 250);
    const v = f.pincode.value;
    if (v.length === 6 && geo.lat != null && v !== geoPin) { geo = { lat: null, lng: null, accuracy: null, src: null }; $('#lmapw').hidden = true; $('#lpinB').textContent = 'Place the pin from this address'; const st = $('#lstat'); st.hidden = false; st.className = 'locstat fair'; st.innerHTML = '<b>Pincode changed</b><span>The old map pin was removed. Place the pin again for the new address.</span>'; }
  };
  if (f.pincode.value) checkPin();
  if (geo.lat != null) showMap();
  progress();

  $('#lgeo').onclick = async e => {
    const b = e.currentTarget, st = $('#lstat'); busy(b, 1, 'Getting a GPS fix'); err();
    st.hidden = false; st.className = 'locstat'; st.innerHTML = '<b><span class="dot"></span>Waiting for your permission…</b><span>Your browser will ask to share your location.</span>';
    try {
      const r = await API.locate(acc => { st.innerHTML = `<b><span class="dot"></span>Improving accuracy · ±${acc} m</b><span>Stops at ±30 m or after 15 seconds.</span>`; });
      if (r.pincode && r.pincode !== f.pincode.value.trim()) ['house', 'street', 'landmark', 'area'].forEach(k => f[k].value = '');
      fill(r); setGeo(r.lat, r.lng, 'gps', r.accuracy);
      const q = r.accuracy <= 100 ? ['good', 'Precise'] : r.accuracy <= 1000 ? ['fair', 'Approximate'] : ['poor', 'Rough'];
      st.className = 'locstat ' + q[0];
      st.innerHTML = `<b>${q[1]} location · ±${r.accuracy.toLocaleString('en-IN')} m</b>
        <span>${esc([r.street, r.area, r.city].filter(Boolean).join(', ') || 'Street not found')}${r.pincode ? ' · ' + esc(r.pincode) : ''}</span>
        <span>${f.house.value.trim() ? 'Check the house number, then drag the pin onto your door.' : '<b>Add your house or flat number above.</b> GPS cannot see it.'}${q[0] === 'good' ? '' : ' Your device gave a wide estimate, which is common on laptops, so drag the pin to the right spot.'}</span>`;
      showMap(); checkPin();
      if (MO) $$('#lform input').forEach((x, i) => x.animate([{ boxShadow: `0 0 0 3px ${css('--leaf')}55` }, { boxShadow: '0 0 0 0px transparent' }], { duration: 1400, delay: i * 50, easing: 'ease-out' }));
      (f.house.value.trim() ? f.street.value.trim() ? null : f.street : f.house)?.focus();
    } catch (x) { st.hidden = true; err(x.message); f.house.focus(); }
    busy(b, 0);
  };
  $('#lpinB').onclick = async e => {
    const v = val(), b = e.currentTarget; err();
    if (!/^\d{6}$/.test(v.pincode) && !v.city) { mark('pincode', 1); f.pincode.focus(); return err('Add the pincode or city first, so we know where to put the pin.'); }
    b.disabled = true; const t = b.textContent; b.textContent = 'Finding it on the map…';
    try { const r = await API.geocodeAddress(v); setGeo(r.lat, r.lng, 'address', r.accuracy); showMap(); }
    catch (x) { err(x.message); }
    b.disabled = false; if (b.textContent === 'Finding it on the map…') b.textContent = t;
  };
  $('#lform').onsubmit = async e => {
    e.preventDefault(); const v = val();
    if (pinState === 'bad') { mark('pincode', 1); f.pincode.focus(); return err(`Pincode ${v.pincode} does not exist. Check the number.`); }
    const keep = v.pincode === geoPin && geo.lat != null ? geo : { lat: null, lng: null, accuracy: null, src: null };
    const bad = API.checkAddress({ ...v, lat: keep.lat, lng: keep.lng });
    if (bad) { if (f[bad.field]) { mark(bad.field, 1, bad.message); f[bad.field].focus(); f[bad.field].scrollIntoView({ block: 'center', behavior: MO ? 'smooth' : 'auto' }); if (MO) f[bad.field].animate([{ translate: '0' }, { translate: '-7px' }, { translate: '6px' }, { translate: '-4px' }, { translate: '2px' }, { translate: '0' }], { duration: 420 }); } return err(bad.message); }
    if (keep.lat == null && !warnedNoPin) { warnedNoPin = true; $('#lsave').textContent = 'Save without a map pin'; return err('There is no map pin yet. Use Detect my location or Place the pin, so the courier can find your door. Or save without one.'); }
    const b = $('#lsave'); busy(b, 1, 'Saving');
    await setLoc({ ...v, ...keep });
    busy(b, 0); closeAll(); toast(`Delivering to ${esc(v.house)}, ${esc(v.street)}`); then?.();
  };
}
async function setLoc(l) {
  const T = k => String(l[k] ?? '').trim();
  S.loc = { ...Object.fromEntries(LOCF.map(k => [k, T(k)])), lat: l.lat ?? null, lng: l.lng ?? null, accuracy: l.accuracy ?? null, src: l.src || null };
  S.loc.line = [S.loc.house, S.loc.street].filter(Boolean).join(', ');
  store.set('vg_loc', S.loc); header();
  if (S.user) try { S.profile = await API.updateProfile(S.user.id, { house: S.loc.house, street: S.loc.street, landmark: S.loc.landmark, area: S.loc.area, city: S.loc.city, region: S.loc.region, pincode: S.loc.pincode, address_line: S.loc.line, lat: S.loc.lat, lng: S.loc.lng }); } catch (e) { console.warn(e); }
  const h = location.hash; if (h.startsWith('#product') || h === '' || h === '#home' || h.startsWith('#account')) route(true);
}

/* ------------------------------------------------------------ cart */
function add(pid, size = 0, pot = 0, qty = 1, from) {
  const p = P(pid); if (!p) return;
  const inCart = S.cart.filter(c => c.pid === pid).reduce((a, c) => a + c.qty, 0);
  if (inCart + qty > p.stock) { toast(`Only ${p.stock} ${esc(p.name)} in stock`); return; }
  const ex = S.cart.find(c => c.pid === pid && c.size === size && c.pot === pot);
  ex ? ex.qty += qty : S.cart.push({ pid, size, pot, qty }); saveCart();
  if (from && MO) {
    const r = from.getBoundingClientRect(), t = $('#cartB').getBoundingClientRect(), f = document.createElement('div');
    f.className = 'fly'; f.innerHTML = `<img src="${esc(img(p))}" alt="">`; f.style.left = f.style.top = '0px'; document.body.append(f);
    const x0 = r.left + r.width / 2 - 36, y0 = r.top + r.height / 2 - 45, x1 = t.left + t.width / 2 - 36, y1 = t.top + t.height / 2 - 45;
    f.animate([
      { transform: `translate(${x0}px,${y0}px) scale(1.35)`, opacity: 0 },
      { transform: `translate(${x0}px,${y0 - 20}px) scale(1)`, opacity: 1, offset: .18 },
      { transform: `translate(${(x0 + x1) / 2}px,${Math.min(y0, y1) - 140}px) scale(.62) rotate(-10deg)`, opacity: 1, offset: .6 },
      { transform: `translate(${x1}px,${y1}px) scale(.16) rotate(4deg)`, opacity: .5 }
    ], { duration: 950, easing: 'cubic-bezier(.45,0,.25,1)' }).finished.then(() => { f.remove(); pop($('#cb'), 1.7); pop($('#cartB'), 1.1); });
  }
  toast(`${esc(p.name)} added to cart`, img(p));
}
function cartOpen() {
  const sub = S.cart.reduce((a, c) => a + unit(c) * c.qty, 0), ship = sub >= FREE_MIN || !sub ? 0 : FEE;
  drawer(`<div class="ph-row"><h2>Cart <sup class="mono muted" style="font-size:13px">${S.cart.reduce((a, c) => a + c.qty, 0)}</sup></h2><button class="mono" data-x>CLOSE ✕</button></div>
   <div class="mono muted" style="margin-top:12px">${sub >= FREE_MIN ? 'Free delivery unlocked' : sub ? `Add ${inr(FREE_MIN - sub)} more for free delivery` : 'Free delivery on orders over ' + inr(FREE_MIN)}</div><div class="gauge"><i style="width:${Math.min(100, sub / FREE_MIN * 100)}%"></i></div>
   <div style="flex:1;overflow:auto;margin-top:6px" id="cl">${S.cart.length ? S.cart.map((c, i) => { const p = P(c.pid); if (!p) return ''; return `<div class="ci"><div class="thumb"><img src="${esc(img(p))}" alt=""></div><div style="flex:1;min-width:0"><b style="font-size:14px">${esc(p.name)}</b><div class="mono muted" style="margin:3px 0 8px">${SIZES[c.size].n} · ${POTS[c.pot].n} · ${inr(unit(c))}</div><div class="qty" style="height:34px"><button style="width:32px" aria-label="Fewer" onclick="VG.cq(${i},-1)">−</button><span>${c.qty}</span><button style="width:32px" aria-label="More" onclick="VG.cq(${i},1)">+</button></div></div><b class="num">${inr(unit(c) * c.qty)}</b></div>`; }).join('') : '<div class="empty">Your cart is empty.<br><br><a class="btn s sm" href="#shop">Browse plants</a></div>'}</div>
   <div style="border-top:1px solid var(--line);padding-top:16px;display:grid;gap:6px"><div class="sumrow"><span>Subtotal</span><span class="num">${inr(sub)}</span></div><div class="sumrow"><span>Delivery</span><span>${ship ? inr(ship) : 'Free'}</span></div><div class="sumrow" style="font:600 26px var(--f-display);margin-top:6px"><span>Total</span><span class="num">${inr(sub + ship)}</span></div></div>
   <button class="btn p wide" style="margin-top:16px" ${S.cart.length ? '' : 'disabled'} onclick="VG.checkout()">Checkout <span class="ar">→</span></button>`);
  $('#drawer [data-x]').onclick = closeAll; $$('#drawer a').forEach(a => a.addEventListener('click', closeAll));
  stagger($$('#cl .ci'), { opacity: 0, transform: 'translateX(36px)' }, 60, 600);
}
function cq(i, d) { const c = S.cart[i], p = P(c.pid); if (d > 0 && S.cart.filter(x => x.pid === c.pid).reduce((a, x) => a + x.qty, 0) >= p.stock) { toast(`Only ${p.stock} in stock`); return; } c.qty += d; if (c.qty < 1) S.cart.splice(i, 1); saveCart(); cartOpen(); }
function checkout() {
  if (!S.user) { closeAll(); toast('Sign in to check out'); setTimeout(() => signIn(checkout), 300); return; }
  const pr = S.profile || {}, l = S.loc || {}, ready = addrDone(l);
  const sub = S.cart.reduce((a, c) => a + unit(c) * c.qty, 0), ship = sub >= FREE_MIN ? 0 : FEE;
  drawer(`<div class="ph-row"><h2>Delivery</h2><button class="mono" data-x>CLOSE ✕</button></div>
   <form id="cf" novalidate style="flex:1;overflow:auto;margin-top:6px">
    <div class="lab" style="margin:14px 0 10px">Deliver to</div>
    ${ready ? `<div class="addr"><span class="apin">${icon.pin}</span><div style="min-width:0"><b>${esc(l.house)}, ${esc(l.street)}</b><div class="muted">${esc([l.landmark && 'Near ' + l.landmark, l.area, l.city, l.region].filter(Boolean).join(', '))} · ${esc(l.pincode)}</div>
        <div class="mono ${l.lat != null ? 'okc' : 'warnc'}" style="margin-top:6px">${l.lat != null ? `Map pin set · ${l.lat}, ${l.lng}` : 'No map pin · the courier will use the written address'}</div></div><button type="button" class="linkish" id="cgeo">Change</button></div>`
      : `<div class="addr empty"><span class="apin">${icon.pin}</span><div><b>${l.pincode ? 'Your address is missing details' : 'Add a delivery address'}</b><div class="muted">House or flat number, street, area and pincode are needed so the courier can reach your door.</div></div></div>
        <button type="button" class="btn s wide" id="cgeo" style="margin-top:10px">${l.pincode ? 'Complete the address' : 'Add delivery address'}</button>`}
    <div class="g2" style="margin-top:8px"><div><label for="cn">Name for the courier <i class="req" aria-hidden="true">*</i></label><input id="cn" autocomplete="name" value="${esc(pr.full_name || '')}" required></div><div><label for="cp">Phone <i class="req" aria-hidden="true">*</i></label><input id="cp" type="tel" autocomplete="tel" value="${esc(pr.phone || '')}" placeholder="98450 12345" required></div></div>
    <div class="note" id="ceta">${ready && eta(l.pincode) ? `Estimated delivery <b>${eta(l.pincode)}</b> · Cash on delivery available` : 'Add your address to see the delivery date.'}</div>
    <p class="err" id="cerr" role="alert"></p>
   </form>
   <div style="border-top:1px solid var(--line);padding-top:14px;display:grid;gap:6px"><div class="sumrow"><span>${S.cart.reduce((a, c) => a + c.qty, 0)} items</span><span class="num">${inr(sub)}</span></div><div class="sumrow"><span>Delivery</span><span>${ship ? inr(ship) : 'Free'}</span></div></div>
   <div style="display:flex;gap:10px;margin-top:14px"><button class="btn s" onclick="VG.cart()">Back</button><button class="btn p" style="flex:1" form="cf">Place order · ${inr(sub + ship)}</button></div>`);
  $('#drawer [data-x]').onclick = closeAll;
  const toLoc = why => { closeAll(); setTimeout(() => locModal(checkout, why), 300); };
  $('#cgeo').onclick = () => toLoc();
  $$('#cn,#cp').forEach(i => i.addEventListener('input', () => i.classList.remove('bad')));
  $('#cf').onsubmit = async e => {
    e.preventDefault(); const err = t => $('#cerr').textContent = t;
    if (!addrDone(S.loc)) return toLoc('Add your house or flat number and street so the courier can reach your door.');
    const a = { name: $('#cn').value.trim(), phone: $('#cp').value.trim(), ...addrOf(S.loc) };
    const bad = API.checkAddress(a, { needContact: true });
    if (bad) { const el = { name: $('#cn'), phone: $('#cp') }[bad.field]; if (el) { el.classList.add('bad'); el.focus(); return err(bad.message); } return toLoc(bad.message); }
    const b = $('button[form="cf"]'); busy(b, 1, 'Placing order');
    try {
      const code = await API.placeOrder(S.user.id, S.cart, a);
      if (!S.profile?.full_name || !S.profile?.phone) API.updateProfile(S.user.id, { full_name: a.name, phone: a.phone }).then(p => { S.profile = p; header(); }).catch(() => { });
      S.cart = []; saveCart(); S.products = await API.listProducts(); closeAll();
      setTimeout(() => {
        modal(`<div style="text-align:center;display:grid;gap:10px;justify-items:center"><svg viewBox="0 0 80 80" width="84" aria-hidden="true"><circle cx="40" cy="40" r="36" fill="none" stroke="var(--leaf)" stroke-width="3" pathLength="1" class="ck" style="stroke-dasharray:1;stroke-dashoffset:${MO ? 1 : 0}"/><path d="M24 41l11 11 21-23" fill="none" stroke="var(--leaf)" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" pathLength="1" class="ck" style="stroke-dasharray:1;stroke-dashoffset:${MO ? 1 : 0}"/></svg>
         <h3 class="mh">Order placed</h3><p class="muted"><span class="mono">${esc(code)}</span> · ${inr(sub + ship)}<br>Arriving around ${eta(a.pincode)}. We'll email updates to ${esc(S.user.email)}.</p><button class="btn p" onclick="VG.go('#account-orders')">Track order <span class="ar">→</span></button></div>`);
        if (MO) $$('.ck').forEach((c, i) => c.animate([{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], { duration: 800, delay: 200 + i * 300, easing: 'cubic-bezier(.65,0,.35,1)', fill: 'forwards' }));
      }, 450);
    } catch (x) { err(x.message); }
    busy(b, 0);
  };
}

/* ------------------------------------------------------------ wishlist */
async function wish(pid, el) {
  if (!S.user) { toast('Sign in to save plants'); signIn(() => wish(pid)); return; }
  const on = !S.wish.has(pid); on ? S.wish.add(pid) : S.wish.delete(pid); badges();
  $$(`.hrt[data-p="${pid}"]`).forEach(h => { h.classList.toggle('on', on); h.innerHTML = icon.heart(on); if (on) pop(h, .5); });
  try { await API.setWish(S.user.id, pid, on); toast(on ? 'Saved to your plants' : 'Removed from saved', img(P(pid))); }
  catch (x) { on ? S.wish.delete(pid) : S.wish.add(pid); badges(); toast('Could not update saved plants. ' + esc(x.message)); }
}

/* ------------------------------------------------------------ shared fragments */
const ICO = {
  home: '<path d="M4 20h16M6 20V9l6-5 6 5v11M10 20v-5h4v5"/>',
  truck: '<path d="M3 7h11v9H3zM14 10h4l3 3v3h-7"/><circle cx="7" cy="18" r="2"/><circle cx="17" cy="18" r="2"/>',
  shield: '<path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6l-8-3Z"/><path d="m9 12 2 2 4-4"/>',
  cash: '<rect x="3" y="6" width="18" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  drop: '<path d="M12 3s6 6.4 6 11a6 6 0 0 1-12 0c0-4.6 6-11 6-11Z"/>',
  paw: '<circle cx="7" cy="9" r="1.8"/><circle cx="12" cy="6.5" r="1.8"/><circle cx="17" cy="9" r="1.8"/><path d="M12 12c-3 0-5.5 3.2-5.5 5.3 0 1.6 1.3 2.2 2.6 2.2 1.2 0 1.8-.7 2.9-.7s1.7.7 2.9.7c1.3 0 2.6-.6 2.6-2.2C17.5 15.2 15 12 12 12Z"/>',
  hand: '<path d="M7 11V6a2 2 0 0 1 4 0v4M11 9V4.5a2 2 0 0 1 4 0V10M15 8.5a2 2 0 0 1 4 0V14a7 7 0 0 1-7 7h-1a6 6 0 0 1-5-2.7L3.4 15a2 2 0 0 1 3.2-2.4L8 14"/>',
  box: '<path d="M3 7.5 12 3l9 4.5v9L12 21l-9-4.5v-9Z"/><path d="M3 7.5 12 12l9-4.5M12 12v9"/>'
};
const ic = (k, s = 20) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICO[k]}</svg>`;
const off = p => p.mrp > p.price ? Math.round((1 - p.price / p.mrp) * 100) : 0;
const stars = r => `<span class="stars" style="--r:${(+r / 5 * 100).toFixed(0)}%" aria-label="Rated ${r} out of 5"></span>`;
const card = p => `<article class="card" tabindex="0" onclick="VG.go('#product-${p.id}')" onkeydown="if(event.key==='Enter')VG.go('#product-${p.id}')">
 <div class="ph">${p.stock < 1 ? '<span class="tg out">Sold out</span>' : off(p) ? `<span class="tg">${off(p)}% off</span>` : p.tag ? `<span class="tg soft">${esc(p.tag)}</span>` : ''}
 <button class="hrt ${S.wish.has(p.id) ? 'on' : ''}" data-p="${p.id}" aria-label="Save ${esc(p.name)}" onclick="event.stopPropagation();VG.wish(${p.id},this)">${icon.heart(S.wish.has(p.id))}</button>
 <img class="b1" src="${esc(img(p))}" alt="${esc(p.name)}" loading="lazy"><img class="b2" src="${esc(img2(p))}" alt="" loading="lazy">
 <button class="qa" ${p.stock < 1 ? 'disabled' : ''} onclick="event.stopPropagation();VG.add(${p.id},0,0,1,this.parentNode)">${p.stock < 1 ? 'Sold out' : 'Add to cart'}</button></div>
 <div class="cb"><div class="rt">${stars(p.rating)}<span>${p.rating}</span><span class="dot">·</span><span>${LIGHT[p.light_level]}</span></div>
 <h3>${esc(p.name)}</h3><div class="latin">${esc(p.latin)}</div>
 <div class="pr"><b class="num">${inr(p.price)}</b>${p.mrp > p.price ? `<s class="num">${inr(p.mrp)}</s>` : ''}${p.pet_safe ? '<span class="pet">' + ic('paw', 14) + 'Pet safe</span>' : ''}</div></div></article>`;
const skCards = n => Array.from({ length: n }, () => '<div><div class="sk" style="aspect-ratio:4/5"></div><div class="sk" style="height:16px;margin-top:14px;width:70%"></div><div class="sk" style="height:16px;margin-top:8px;width:40%"></div></div>').join('');
const TRUST = [['home', 'Grown 8 weeks in our greenhouse', 'Rooted and hardened before it ships'], ['truck', 'Dispatched within 24 hours', 'Ventilated, plastic-free crate'], ['shield', '15-day replacement guarantee', 'Arrives damaged? We replace it'], ['cash', 'Cash on delivery', 'Pay when the courier arrives']];
const foot = () => `<footer><div class="wrap">
 <div class="ftop"><div class="fnl"><h4>Care notes, once a month</h4><p>Seasonal watering, repotting and pest advice from our growers. No offers in between.</p><form class="nl" onsubmit="event.preventDefault();this.reset();VG.toast('Subscribed. The first note arrives on the 1st.')"><input id="nl-e" type="email" required placeholder="Your email address" aria-label="Email"><button class="btn l sm">Subscribe</button></form></div>
 <div class="cols"><div><h4>Shop</h4><a href="#shop">All plants</a>${CATS.slice(0, 4).map(c => `<a href="#shop" onclick="VG.shopCat('${esc(c)}');return false">${esc(c)}</a>`).join('')}</div><div><h4>Help</h4><a href="#finder">Plant finder</a><a href="#home">Delivery and returns</a><a href="#home">15-day guarantee</a><a href="#home">Plant care</a></div><div><h4>Account</h4><a href="#account-orders">Orders</a><a href="#account-saved">Saved plants</a><a href="#account-profile">Address and profile</a></div></div></div>
 <div class="fbot"><a class="flogo" href="#home">${MARK(30, 'fmg')}<span><b>${esc(BRAND)}</b>Plant nursery · India</span></a><span>Cash on delivery · UPI · Cards</span><span>© ${new Date().getFullYear()} ${esc(BRAND)} · Photography from Unsplash</span></div></div></footer>`;

/* ------------------------------------------------------------ views: storefront */
/* brand mark: a leaf whose midrib is the shared stem of J and K; the side veins are the K's arms */
const MARK = s => `<svg class="mk" viewBox="0 0 48 48" ${s ? `width="${s}" height="${s}"` : ''} aria-hidden="true"><rect class="mk-bg" width="48" height="48" rx="14"/><path class="mk-st" pathLength="1" d="M25 19.9v12.6a6.6 6.6 0 0 1-13.2 0"/><path class="mk-l mk-lr" d="M25 19.9C25 11.5 30.4 7.3 38.2 7.3 38.2 15.1 33.4 19.9 25 19.9Z"/><path class="mk-l mk-ll" d="M25 18.1C24.4 12.7 20.8 9.7 14.8 9.7 14.8 15.1 18.4 18.1 25 18.1Z"/></svg>`;
const featured = () => [...S.products].filter(p => p.stock > 0 && p.image_url).sort((a, b) => b.rating - a.rating || b.stock - a.stock).slice(0, 4);
const TABS = [
  ['best', 'Bestsellers', l => [...l].sort((a, b) => b.rating - a.rating || b.stock - a.stock)],
  ['new', 'New arrivals', l => [...l].sort((a, b) => b.id - a.id)],
  ['pet', 'Pet safe', l => l.filter(p => p.pet_safe)],
  ['easy', 'Easy care', l => l.filter(p => p.care_level === 0)]
];
const tabGrid = k => (TABS.find(t => t[0] === k) || TABS[0])[2](S.products).slice(0, 4).map(card).join('') || '<div class="empty">Nothing here yet.</div>';
const roomScenes = [
  { image: 'img/p29.jpg', name: 'Living room', light: 2, caption: 'Plants for bright rooms' },
  { image: 'img/p30.jpg', name: 'Bedroom', light: 0, caption: 'Plants for softer light' },
  { image: 'img/p28.jpg', name: 'Home office', light: 1, caption: 'Plants for indirect light' }
];
function heroHTML() {
  const l = S.loc, when = eta(l?.pincode), n = S.products.filter(p => p.stock > 0).length;
  return `<section class="ed" id="hx">
   <div class="ed-copy"><div class="ed-in">
    <p class="ed-k">${ic('home', 16)}Greenhouse-grown in India</p>
    <h1 class="ed-h">From our greenhouse to your home.</h1>
    <p class="ed-p">Every plant spends eight weeks in our greenhouse before it ships, so it arrives rooted and ready for your home.</p>
    <div class="ed-cta"><a class="btn a" href="#shop">Shop all ${n} plants <span class="ar">→</span></a><a class="btn o" href="#finder">Find a plant for my space</a></div>
    <dl class="ed-facts"><div><dt><span data-n="8">8</span> weeks</dt><dd>grown under glass</dd></div><div><dt><span data-n="15">15</span> days</dt><dd>replacement guarantee</dd></div><div><dt><span data-n="24">24</span> h</dt><dd>to dispatch</dd></div></dl>
    <button class="ed-loc" onclick="VG.loc()">${icon.pin}<span>${l?.pincode ? `Delivering to <b>${esc(l.area || l.city || '')} ${esc(l.pincode)}</b>${when ? ' · arrives ' + when : ''}` : 'Add your pincode to see your delivery date'}</span><u>${l?.pincode ? 'Change' : 'Add'}</u></button>
   </div></div>
   <figure class="ed-ph room-preview">
     <img id="scenePhoto" src="${roomScenes[0].image}" alt="Living room with plants" fetchpriority="high">
     <figcaption><div class="scene-tabs" role="group" aria-label="Preview a room">${roomScenes.map((scene,i) => `<button type="button" data-room="${i}" aria-pressed="${i === 0}">${scene.name}</button>`).join('')}</div>
     <a id="sceneShop" href="#shop">${roomScenes[0].caption} &rarr;</a></figcaption>
   </figure>
  </section>`;
}
function heroInit() {
  const t = $('#htabs'); if (!t) return;
  splitWords($('.ed-h'));
  let sceneIndex = 0;
  let pendingScene = 0;
  const sceneLink = $('#sceneShop');
  sceneLink.onclick = event => {
    event.preventDefault();
    VG.shopLight(roomScenes[sceneIndex].light);
  };
  $$('.scene-tabs button').forEach(button => button.onclick = async () => {
    const index = Number(button.dataset.room);
    const request = ++pendingScene;
    if (index === sceneIndex) return;
    const scene = roomScenes[index];
    const next = new Image();
    next.src = scene.image;
    try { await next.decode(); } catch { return; }
    if (request !== pendingScene || !button.isConnected) return;
    const photo = $('#scenePhoto');
    photo.src = scene.image;
    photo.alt = scene.name + ' with plants';
    sceneIndex = index;
    sceneLink.textContent = scene.caption + ' \u2192';
    $$('.scene-tabs button').forEach(item => item.setAttribute('aria-pressed', item === button));
    if (MO) photo.animate([{ opacity: .55, transform: 'scale(1.035)' }, { opacity: 1, transform: 'scale(1)' }], { duration: 420, easing: EZ });
  });
  // sliding pill behind the active tab
  const ind = document.createElement('i'); ind.className = 'ind'; t.prepend(ind); t.classList.add('js');
  const place = b => { ind.style.width = b.offsetWidth + 'px'; ind.style.transform = `translateX(${b.offsetLeft - 4}px)`; };
  const again = () => { const on = $('#htabs button.on'); if (on && on.isConnected) place(on); };
  requestAnimationFrame(again); document.fonts?.ready.then(again); if (S.tabRz) removeEventListener('resize', S.tabRz); S.tabRz = again; addEventListener('resize', again, { passive: true });
  t.onclick = e => { const b = e.target.closest('button'); if (!b || b.classList.contains('on')) return; $$('#htabs button').forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-selected', x === b); }); place(b); const g = $('#hgrid'); g.innerHTML = tabGrid(b.dataset.t); stagger(g.children, { opacity: 0, transform: 'translateY(26px) scale(.97)' }, 70, 620); };
}
function home() {
  const byLight = i => S.products.filter(p => p.light_level === i).length;
  const cats = CATS.map(c => [c, S.products.filter(p => p.category === c)]).filter(x => x[1].length);
  return `${heroHTML()}
  <section class="trust" aria-label="Why ${esc(BRAND)}"><div class="wrap trust-in">${TRUST.map(([k, t, s]) => `<div><span class="ic">${ic(k, 22)}</span><p><b>${t}</b><span>${s}</span></p></div>`).join('')}</div></section>

  <section class="sec"><div class="wrap"><div class="sh"><div><h2 data-split>Shop by category</h2><p class="muted">${S.products.length} plants across ${cats.length} categories, all in stock at our greenhouse.</p></div><a class="lnk" href="#shop">View all plants →</a></div>
   <div class="cats" data-stagger>${cats.map(([c, l]) => `<button class="cat" onclick="VG.shopCat('${esc(c)}')"><span class="ci"><img src="${esc(img(l[0]))}" alt="" loading="lazy"></span><b>${esc(c)}</b><span>${l.length} plant${l.length > 1 ? 's' : ''}</span></button>`).join('')}</div></div></section>

  <section class="sec tint"><div class="wrap"><div class="sh"><h2 data-split>Popular right now</h2><div class="tabs" role="tablist" id="htabs">${TABS.map(([k, t], i) => `<button role="tab" data-t="${k}" class="${i ? '' : 'on'}" aria-selected="${!i}">${t}</button>`).join('')}</div></div>
   <div class="grid g4" id="hgrid">${tabGrid('best')}</div></div></section>

  <section class="sec"><div class="wrap"><div class="sh"><div><h2 data-split>Shop by room</h2><p class="muted">Each set is matched to the light that room usually gets.</p></div></div>
   <div class="rooms" data-stagger>${[[29, 'Living room', 'Bright, 2,000–8,000 lux', 2], [30, 'Bedroom', 'Low, 500–3,000 lux', 0], [28, 'Home office', 'Medium, 1,000–5,000 lux', 1]].map(([im, n, l, lv]) => `<button class="room" onclick="VG.shopLight(${lv})"><img src="img/p${im}.jpg" alt="${n} with plants" loading="lazy"><div><div><span>${l}</span><h3>${n}</h3></div><span class="rc">${byLight(lv)} plants →</span></div></button>`).join('')}</div></div></section>

  <section class="sec" id="finderSec" style="padding-top:0"><div class="wrap"><div class="finder">
   <div class="q"><p class="kick">Plant finder</p><h2>Tell us about your space and we'll pick the plant.</h2>
    <div><p class="ql">${ic('sun', 16)}Light near the spot</p><div class="seg" data-k="light">${LIGHT.map((t, i) => `<button class="${i == FQ.light ? 'on' : ''}" data-v="${i}">${t}</button>`).join('')}</div></div>
    <div><p class="ql">${ic('paw', 16)}Pets at home</p><div class="seg" data-k="pet"><button data-v="0" class="${FQ.pet ? '' : 'on'}">No pets</button><button data-v="1" class="${FQ.pet ? 'on' : ''}">Cats or dogs</button></div></div>
    <div><p class="ql">${ic('drop', 16)}Time for care</p><div class="seg" data-k="care">${['Forgetful', 'Weekly routine', 'Plant parent'].map((t, i) => `<button data-v="${i}" class="${i == FQ.care ? 'on' : ''}">${t}</button>`).join('')}</div></div>
    <p class="muted" style="font-size:14px" id="fwhy"></p></div>
   <div class="res" id="fres"></div></div></div></section>

  <section class="sec" style="padding-top:0"><div class="wrap"><div class="sh"><h2 data-split>From our greenhouse to your door</h2></div>
   <div class="steps" data-stagger>${[[15, 'home', 'Grown under glass', 'Eight weeks at 24–28 °C and 70% humidity, so roots fill the pot before it moves.'], [5, 'box', 'Packed to travel', 'Soil is wrapped and the pot is braced in a ventilated, plastic-free crate. Dispatched within 24 hours.'], [28, 'shield', 'Guaranteed for 15 days', 'If it arrives damaged or starts to decline, send us a photo and we send a replacement.']].map(([im, k, t, d]) => `<div class="step"><div class="ph"><img src="img/p${im}.jpg" alt="" loading="lazy"></div><div><span class="ic">${ic(k, 20)}</span><h3>${t}</h3><p class="muted">${d}</p></div></div>`).join('')}</div></div></section>

  <section class="biz"><div class="biz-ph"><img src="img/p28.jpg" alt="Plants in an office" loading="lazy"></div><div class="biz-tx"><p class="kick">${esc(BRAND)} for business</p><h2>Plants for offices, maintained by our team.</h2><p>Plant design, installation and monthly care visits for teams of 20 to 2,000 people. We swap any plant that stops looking its best.</p><button class="btn l" onclick="VG.biz()">Request a proposal <span class="ar">→</span></button></div></section>
  ${foot()}`;
}
const FQ = { light: 1, pet: 0, care: 0 };
function finder() {
  const r = $('#fres'); if (!r || !S.products.length) return;
  const sc = S.products.filter(p => p.stock > 0).map(p => { let s = p.light_level == FQ.light ? 3 : Math.abs(p.light_level - FQ.light) == 1 ? 1 : -1; if (FQ.pet && !p.pet_safe) s -= 10; s += p.care_level <= FQ.care ? 2 : -2; return { p, s }; }).sort((a, b) => b.s - a.s || b.p.rating - a.p.rating);
  const top = sc[0].p, pct = Math.max(55, Math.min(98, 68 + sc[0].s * 5));
  $('#fwhy').textContent = `Also suits you: ${sc.slice(1, 3).map(x => x.p.name).join(' and ')}.`;
  r.classList.add('swap');
  setTimeout(() => { r.innerHTML = `<img src="${esc(img(top))}" alt="${esc(top.name)}"><div class="lbl"><div><div class="match">${pct}% match · ${top.pet_safe ? 'pet safe' : 'keep away from pets'}</div><h3>${esc(top.name)}</h3><div class="latin">${esc(top.latin)} · ${esc(top.lux)} lux · ${top.water_ml} ml a week</div></div><a class="btn p sm" href="#product-${top.id}">View plant →</a></div>`; r.classList.remove('swap'); }, r.innerHTML ? 160 : 0);
}
const F = { q: '', c: 'All', light: -1, max: 1500, sort: 'pop', pet: false, stock: false };
function shop() {
  const cats = ['All', ...new Set(S.products.map(p => p.category))];
  const first = c => S.products.find(p => p.category === c);
  return `<div class="plp">
   <div class="wrap plp-head"><nav class="crumb" aria-label="Breadcrumb"><a href="#home">Home</a><span>/</span><span>Shop</span></nav>
    <div class="plp-t"><div><h1 id="ptitle">${F.c === 'All' ? 'All plants' : esc(F.c)}</h1><p class="muted">Greenhouse-grown and ready to ship. Free delivery over ${inr(FREE_MIN)}.</p></div>
     <label class="sbar"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg><input id="fq" type="search" placeholder="Search plants by name or Latin name" value="${esc(F.q)}" aria-label="Search plants" autocomplete="off"></label></div>
    <div class="ctabs" id="fcat">${cats.map(c => `<button class="fc ${F.c == c ? 'on' : ''}" data-c="${esc(c)}"><span class="ci">${c === 'All' ? MARK(26, 'cm') : `<img src="${esc(img(first(c)))}" alt="" loading="lazy">`}</span><span>${esc(c)}</span></button>`).join('')}</div></div>
   <div class="wrap shop"><aside class="filters" aria-label="Filters"><div class="fh"><b>Filters</b><button class="lnk" id="fclr">Clear all</button></div>
    <fieldset><legend>Light</legend><div class="fl" id="flight">${['Any light', ...LIGHT].map((t, i) => `<button class="fc ${F.light == i - 1 ? 'on' : ''}" data-l="${i - 1}"><span>${t}</span></button>`).join('')}</div></fieldset>
    <fieldset><legend>Price</legend><div class="rng"><span>Up to</span><b id="mx" class="num">${inr(F.max)}</b></div><input id="fmx" type="range" min="200" max="1500" step="50" value="${F.max}" aria-label="Maximum price"></fieldset>
    <fieldset><legend>Show only</legend><label class="check"><input type="checkbox" id="fpet" ${F.pet ? 'checked' : ''}> Pet safe</label><label class="check"><input type="checkbox" id="fstock" ${F.stock ? 'checked' : ''}> In stock</label></fieldset>
   </aside><div style="min-width:0"><div class="tbar"><span id="cnt" class="muted"></span><label class="srt">Sort by <select id="fs">${[['pop', 'Most popular'], ['lo', 'Price: low to high'], ['hi', 'Price: high to low'], ['r', 'Top rated'], ['new', 'Newest']].map(([v, t]) => `<option value="${v}" ${F.sort == v ? 'selected' : ''}>${t}</option>`).join('')}</select></label></div><div class="grid" id="list">${skCards(6)}</div></div></div></div>${foot()}`;
}
function list(first) {
  const el = $('#list'); if (!el) return;
  const q = F.q.toLowerCase();
  const l = S.products.filter(p => (p.name + ' ' + p.latin + ' ' + p.category).toLowerCase().includes(q) && (F.c == 'All' || p.category == F.c) && (F.light < 0 || p.light_level == F.light) && p.price <= F.max && (!F.pet || p.pet_safe) && (!F.stock || p.stock > 0));
  l.sort((a, b) => F.sort == 'lo' ? a.price - b.price : F.sort == 'hi' ? b.price - a.price : F.sort == 'r' ? b.rating - a.rating : F.sort == 'new' ? b.id - a.id : (b.stock > 0) - (a.stock > 0) || b.rating * 100 + b.stock - (a.rating * 100 + a.stock));
  const render = () => {
  el.innerHTML = l.length ? l.map(card).join('') : '<div class="empty"><b>No plants match these filters.</b><br>Try a higher price limit, another category or <button class="lnk" onclick="document.getElementById(\'fclr\').click()">clear all filters</button>.</div>';
  [...el.children].forEach(c => { const id = c.querySelector('.hrt')?.dataset.p; if (id) c.style.viewTransitionName = 'c' + id; });
  $('#cnt').textContent = `Showing ${l.length} of ${S.products.length} plants`;
  if ($('#ptitle')) $('#ptitle').textContent = F.c === 'All' ? 'All plants' : F.c;
  };
  if (first) { render(); stagger(el.children, { opacity: 0, transform: 'translateY(30px)' }, 45, 650); } else glide(render);
}
let O = {};
function product(id) {
  const p = P(id);
  if (!p) return `<div class="gate"><div><p class="kick">Not found</p><h1>That plant isn't in the shop.</h1><p class="muted">It may have been archived or the link is wrong.</p><a class="btn p" href="#shop">Browse plants</a></div></div>`;
  const al = [img(p), ...(p.gallery || [])].filter((v, i, a) => v && a.indexOf(v) == i).slice(0, 4);
  O = { pid: p.id, size: 0, pot: 0, qty: 1, al };
  const related = [...S.products.filter(x => x.id != p.id && x.category == p.category), ...S.products.filter(x => x.id != p.id && x.category != p.category)].slice(0, 4);
  const st = p.stock < 1 ? ['bad', 'Sold out'] : p.stock < 20 ? ['warn', `Only ${p.stock} left`] : ['ok', 'In stock, ships in 24 hours'];
  const when = eta(S.loc?.pincode);
  return `<div class="pdp"><div class="wrap">
   <nav class="crumb" aria-label="Breadcrumb"><a href="#home">Home</a><span>/</span><a href="#shop">Shop</a><span>/</span><a href="#shop" onclick="VG.shopCat('${esc(p.category)}');return false">${esc(p.category)}</a><span>/</span><span>${esc(p.name)}</span></nav>
   <div class="pd">
    <div class="gal">${al.length > 1 ? `<div class="thumbs">${al.map((u, i) => `<button class="${i ? '' : 'on'}" aria-label="Photo ${i + 1}" data-i="${i}"><img src="${esc(u)}" alt=""></button>`).join('')}</div>` : '<div></div>'}
     <div class="main-ph" id="mph">${off(p) ? `<span class="tg">${off(p)}% off</span>` : ''}<img id="mimg" src="${esc(al[0])}" alt="${esc(p.name)}"></div></div>
    <div class="buy">
     ${p.tag ? `<span class="tg soft">${esc(p.tag)}</span>` : ''}
     <h1 data-split>${esc(p.name)}</h1>
     <div class="latin">${esc(p.latin)} · ${esc(p.category)}</div>
     <div class="rrow">${stars(p.rating)}<b>${p.rating}</b><span class="dot">·</span><span class="${st[0]}c">● ${st[1]}</span></div>
     <div class="price"><b id="pp" class="num">${inr(p.price)}</b><s id="pm" class="num">${inr(p.mrp)}</s><span class="off" id="po"></span></div>
     <p class="tax">Inclusive of all taxes. ${p.price >= FREE_MIN ? 'Free delivery.' : `Free delivery over ${inr(FREE_MIN)}.`}</p>
     <p class="desc">${esc(p.description)}</p>
     <div class="opt"><p class="ol">Size</p><div class="chips" id="sz"></div></div>
     <div class="opt"><p class="ol">Planter: <b id="pn"></b></p><div class="pots" id="pt"></div></div>
     <div class="addrow"><div class="qty"><button aria-label="Fewer" id="qm">−</button><span id="q">1</span><button aria-label="More" id="qp">+</button></div>
      <button class="btn a" id="addB" ${p.stock < 1 ? 'disabled' : ''}>${p.stock < 1 ? 'Sold out' : 'Add to cart'}</button>
      <button class="btn s hrt ${S.wish.has(p.id) ? 'on' : ''}" data-p="${p.id}" aria-label="Save ${esc(p.name)}" onclick="VG.wish(${p.id},this)">${icon.heart(S.wish.has(p.id))}</button></div>
     <div class="dbox"><span class="pin">${ic('truck', 20)}</span><div>${S.loc?.pincode && when ? `Delivering to <b>${esc(S.loc.area || S.loc.city || '')} ${esc(S.loc.pincode)}</b><br><span class="muted">Arrives by <b>${when}</b> · cash on delivery available</span>` : '<b>Check delivery date</b><br><span class="muted">Add your pincode and exact address for the courier.</span>'}</div><button class="lnk" onclick="VG.loc()">${S.loc?.pincode ? 'Change' : 'Add pincode'}</button></div>
     <ul class="perks">${[['shield', '15-day replacement guarantee'], ['cash', 'Cash on delivery'], ['box', 'Plastic-free packaging']].map(([k, t]) => `<li>${ic(k, 18)}${t}</li>`).join('')}</ul>
    </div>
   </div>

   <section class="pcare"><div class="pcare-g">
    <div><h2 data-split>Care at a glance</h2><div class="meters">${[['sun', 'Light', `${LIGHT[p.light_level]} · ${p.lux} lux`, [33, 66, 100][p.light_level]], ['drop', 'Water', `${p.water_ml} ml a week`, Math.min(100, Math.round(p.water_ml / 6))], ['hand', 'Care level', CARE[p.care_level], [33, 66, 100][p.care_level]], ['paw', 'Pets', p.pet_safe ? 'Safe for cats and dogs' : 'Keep out of reach of pets', p.pet_safe ? 100 : 15]].map(([k, a, t, w]) => `<div class="mt"><span class="ic">${ic(k, 18)}</span><div><p><b>${a}</b><span>${esc(t)}</span></p><div class="gauge"><i data-w="${w}%"></i></div></div></div>`).join('')}</div></div>
    <div class="acc"><details open><summary>In the box</summary><p>One ${esc(p.name)} in your chosen size and planter, potted in organic coco-peat mix, plus a printed care card.</p></details><details><summary>Delivery and returns</summary><p>Dispatched within 24 hours in a ventilated, plastic-free crate. Arrives in 3–7 days. If it arrives damaged, send a photo within 15 days for a free replacement.</p></details><details><summary>Care guide</summary><p>Water ${p.water_ml} ml when the top 3 cm of soil is dry. Keep it in ${esc(p.lux)} lux, roughly ${['a few metres from a window', 'near a bright window with filtered sun', 'beside a south or west window'][p.light_level]}. Feed every six weeks from March to September.</p></details></div>
   </div></section>
   <section class="rel"><div class="sh"><h2 data-split>You may also like</h2><a class="lnk" href="#shop">View all →</a></div><div class="grid g4">${related.map(card).join('')}</div></section></div>
   <div class="buybar" id="buybar" aria-hidden="true"><div><span>${esc(p.name)}</span><b id="bbp" class="num">${inr(p.price)}</b></div><button class="btn a" id="bbAdd" ${p.stock < 1 ? 'disabled' : ''}>${p.stock < 1 ? 'Sold out' : 'Add to cart'}</button></div>
  </div>${foot()}`;
}
function opt() {
  const p = P(O.pid); if (!p) return;
  const x = SIZES[O.size].x + POTS[O.pot].x, pr = p.price + x, m = p.mrp + x;
  $('#sz').innerHTML = SIZES.map((s, i) => `<button class="chip ${i == O.size ? 'on' : ''}" data-i="${i}">${s.n}<small>${s.d}${s.x ? ' · +' + inr(s.x) : ''}</small></button>`).join('');
  $('#pt').innerHTML = POTS.map((t, i) => `<button class="pot ${i == O.pot ? 'on' : ''}" style="background:${t.c}" title="${t.n}" aria-label="${t.n}" data-i="${i}"></button>`).join('');
  $('#pn').textContent = POTS[O.pot].n + (POTS[O.pot].x ? ' (+' + inr(POTS[O.pot].x) + ')' : '');
  tween($('#pp'), pr); $('#pm').textContent = inr(m); $('#po').textContent = 'Save ' + Math.round((1 - pr / m) * 100) + '%'; $('#q').textContent = O.qty;
  if ($('#bbp')) $('#bbp').textContent = inr(pr);
  $$('#sz .chip').forEach(b => b.onclick = () => { O.size = +b.dataset.i; opt(); });
  $$('#pt .pot').forEach(b => b.onclick = () => { O.pot = +b.dataset.i; opt(); });
}
function tween(el, to) { if (!el) return; const from = +(el.dataset.v || to); el.dataset.v = to; if (!MO || from === to) { el.textContent = inr(to); return; } const t0 = performance.now(), f = t => { const k = Math.min(1, (t - t0) / 650); el.textContent = inr(from + (to - from) * (1 - (1 - k) ** 3)); if (k < 1) requestAnimationFrame(f); }; requestAnimationFrame(f); pop(el, 1.06); }

/* ------------------------------------------------------------ views: account */
const track = st => { if (st === 'Cancelled') return '<div class="note" style="margin-top:14px">This order was cancelled. Any payment is refunded within 5–7 working days.</div>'; const s = { Processing: 1, Packed: 2, Shipped: 3, Delivered: 4 }[st] || 1; return `<div class="timeline"><div class="fill" data-w="${(s - 1) / 3 * 75}%"></div>${['Ordered', 'Packed', 'Shipped', 'Delivered'].map((t, i) => `<div class="tl ${i < s ? 'on' : ''} ${i == s - 1 && s < 4 ? 'cur' : ''}"><i>${i < s ? '✓' : i + 1}</i>${t}</div>`).join('')}</div>`; };
const dash = (base, nav, tab, extra = '') => `<div class="dash"><aside class="side"><div class="lab">${base == 'admin' ? 'Admin console' : 'My account'}</div>${nav.map(([k, t, n]) => `<a href="#${base}-${k}" class="${k == tab ? 'on' : ''}"><span>${t}</span>${n != null ? `<span class="mono" data-n="${k}">${n}</span>` : ''}</a>`).join('')}<div class="foot">${extra}<button onclick="VG.signOut()"><span>Sign out</span><span class="mono">${esc(S.user?.email || '')}</span></button></div></aside><div class="main" id="dbody">${'<div class="sk" style="height:200px"></div><div class="kpis">' + '<div class="sk" style="height:110px"></div>'.repeat(4) + '</div><div class="sk" style="height:320px"></div>'}</div></div>`;
const gate = what => `<div class="gate"><div><div class="lab">${what === 'admin' ? 'Admin console' : 'My account'}</div><h1>${what === 'admin' ? 'Staff sign-in' : 'Sign in to continue.'}</h1><p class="muted">${what === 'admin' ? 'The admin console is open to staff accounts only.' : 'See your orders, saved plants and delivery details.'}</p><button class="btn p" onclick="VG.signIn()">Sign in with email</button></div></div>`;
const denied = () => `<div class="gate"><div><div class="lab">Restricted</div><h1>This area is for staff.</h1><p class="muted">You're signed in as ${esc(S.user.email)}, which is a customer account. Ask an administrator to grant access.</p><a class="btn s" href="#account">Go to my account</a></div></div>`;
function account(tab) {
  tab = ['overview', 'orders', 'saved', 'profile'].includes(tab) ? tab : 'overview';
  return dash('account', [['overview', 'Overview'], ['orders', 'Orders', '…'], ['saved', 'Saved plants', S.wish.size], ['profile', 'Profile & location']], tab);
}
async function mountAccount(tab) {
  tab = ['overview', 'orders', 'saved', 'profile'].includes(tab) ? tab : 'overview';
  let orders = [];
  try { orders = await API.listOrders({ uid: S.user.id }); } catch (x) { $('#dbody').innerHTML = `<div class="panel">Could not load your orders. ${esc(x.message)}</div>`; return; }
  const n = $('[data-n="orders"]'); if (n) n.textContent = orders.length;
  const pr = S.profile || {}, active = orders.find(o => !['Delivered', 'Cancelled'].includes(o.status));
  const spent = orders.filter(o => o.status !== 'Cancelled').reduce((a, o) => a + o.total, 0);
  const lvl = Math.floor((pr.points || 0) / 500) + 1, toNext = 500 - (pr.points || 0) % 500;
  const oRow = o => `<div class="panel" style="display:flex;gap:20px;flex-wrap:wrap"><div class="thumb" style="width:84px;height:104px"><img src="${esc(o.items[0]?.image_url || 'img/p1.jpg')}" alt=""></div><div style="flex:1;min-width:240px"><div class="ph-row"><b class="mono" style="font-size:13px">${esc(o.code)} · ${fmtDate(o.created_at)}</b><span class="st ${o.status}">${o.status}</span></div><div class="muted" style="font-size:14px;margin-top:4px">${o.items.map(i => esc(i.label) + (i.qty > 1 ? ' ×' + i.qty : '')).join(', ')} · <span class="num">${inr(o.total)}</span></div>${track(o.status)}</div></div>`;
  const body = {
    overview: `<div class="hello"><img src="img/p30.jpg" alt=""><div class="lab light">Level ${lvl} · ${pr.points || 0} green points</div><h1 data-split>Welcome back${firstName() ? ', ' + esc(firstName()) : ''}.</h1><div class="mono" style="max-width:340px;opacity:.85">${toNext} points to level ${lvl + 1} · 1 point per ₹100<div class="gauge" style="background:rgba(233,239,234,.25)"><i data-w="${100 - toNext / 5}%" style="background:var(--on-deep)"></i></div></div></div>
     <div class="kpis">${[['Orders', orders.length], ['Total spent', inr(spent)], ['Saved plants', S.wish.size], ['Delivering to', S.loc?.city || '—']].map(([a, b]) => `<div class="kpi"><div class="lab">${a}</div><b class="num">${esc(b)}</b></div>`).join('')}</div>
     ${active ? `<div><div class="lab" style="margin-bottom:10px">On its way</div>${oRow(active)}</div>` : `<div class="panel"><h3>No active orders</h3><p class="muted" style="margin-top:6px">When you order, you can follow it here from packing to delivery.</p><a class="btn s sm" style="margin-top:14px" href="#shop">Browse plants</a></div>`}`,
    orders: `<h1 data-split>Your orders</h1>${orders.length ? orders.map(oRow).join('') : '<div class="panel"><p class="muted">You have not ordered yet.</p></div>'}`,
    saved: `<h1 data-split>Saved plants</h1>${S.wish.size ? `<div class="grid" data-stagger>${[...S.wish].map(P).filter(Boolean).map(card).join('')}</div>` : '<div class="panel"><p class="muted">Tap the heart on any plant to keep it here.</p></div>'}`,
    profile: `<h1 data-split>Profile & location</h1><div class="two"><form class="panel" id="pf" novalidate><h3>Your details</h3>
       <label for="pf-e">Email</label><input id="pf-e" value="${esc(S.user.email)}" disabled>
       <div class="g2"><div><label for="pf-n">Full name</label><input id="pf-n" autocomplete="name" value="${esc(pr.full_name || '')}"></div><div><label for="pf-p">Phone</label><input id="pf-p" type="tel" autocomplete="tel" value="${esc(pr.phone || '')}"></div></div>
       <p class="mono muted" style="margin-top:10px">The courier calls this number on delivery day.</p>
       <p class="err" id="pferr" role="alert"></p><button class="btn p">Save changes</button></form>
      <div class="panel"><h3>Delivery address</h3><div class="locmap" style="margin-top:14px"><span class="pin">${icon.pin}</span><div>${addrDone(S.loc) ? `<b>${esc(S.loc.house)}, ${esc(S.loc.street)}</b><div class="muted" style="font-size:14px">${esc([S.loc.landmark && 'Near ' + S.loc.landmark, S.loc.area, S.loc.city, S.loc.region].filter(Boolean).join(', '))} · ${esc(S.loc.pincode)}</div>${S.loc.lat != null ? `<div class="mono okc" style="margin-top:6px">Map pin set · ${S.loc.lat}, ${S.loc.lng} · <a class="linkish" target="_blank" rel="noopener" href="${mapsUrl(S.loc.lat, S.loc.lng)}">Google Maps ↗</a></div>` : '<div class="mono warnc" style="margin-top:6px">No map pin yet</div>'}` : S.loc?.pincode ? `<b>${esc([S.loc.area, S.loc.city].filter(Boolean).join(', '))} ${esc(S.loc.pincode)}</b><div class="mono warnc" style="margin-top:6px">House number and street missing</div>` : '<span class="muted">Not set yet</span>'}</div></div>
       <button class="btn ${addrDone(S.loc) ? 's' : 'p'} wide" style="margin-top:18px" onclick="VG.loc()">${addrDone(S.loc) ? 'Edit address' : 'Complete address'}</button><p class="mono muted" style="margin-top:12px">Used by the courier, for delivery dates and to fill in checkout.</p></div></div>`
  }[tab];
  $('#dbody').innerHTML = body;
  if (tab === 'profile') $('#pf').onsubmit = async e => { e.preventDefault(); const ph = $('#pf-p').value.trim(); if (ph && !/^\+?[0-9][0-9 -]{7,}$/.test(ph)) { $('#pferr').textContent = 'Enter a phone number the courier can call, for example 98450 12345.'; return; } const b = $('#pf .btn'); busy(b, 1, 'Saving'); try { S.profile = await API.updateProfile(S.user.id, { full_name: $('#pf-n').value.trim(), phone: ph }); header(); toast('Profile saved'); } catch (x) { $('#pferr').textContent = x.message; } busy(b, 0); };
}

/* ------------------------------------------------------------ views: admin */
function admin(tab) {
  tab = ['dashboard', 'orders', 'products', 'customers'].includes(tab) ? tab : 'dashboard';
  return dash('admin', [['dashboard', 'Dashboard'], ['orders', 'Orders', '…'], ['products', 'Products', S.products.length], ['customers', 'Customers', '…']], tab, API.mode === 'demo' ? `<button onclick="VG.resetDemo()"><span>Reset demo data</span></button>` : '');
}
let A = { orders: [], customers: [], products: [], ofilter: 'All', oq: '', orderSort: 'recent' };
async function mountAdmin(tab) {
  tab = ['dashboard', 'orders', 'products', 'customers'].includes(tab) ? tab : 'dashboard';
  const panel = $('#dbody');
  try {
    const data = await Promise.all([API.listOrders(), API.listCustomers(), API.listProducts(true)]);
    if (!panel.isConnected) return;
    [A.orders, A.customers, A.products] = data;
  } catch (x) { if (!panel.isConnected) return; panel.innerHTML = `<div class="panel"><h3>Could not load admin data</h3><p class="muted" style="margin-top:6px">${esc(x.message)}. Check that your account has the admin role and that schema.sql ran.</p></div>`; return; }
  const set = (k, v) => { const n = $(`[data-n="${k}"]`); if (n) n.textContent = v; };
  set('orders', A.orders.filter(o => o.status === 'Processing').length + ' new'); set('customers', A.customers.length); set('products', A.products.length);
  ({ dashboard: adDash, orders: adOrders, products: adProducts, customers: adCustomers })[tab]();
  S.unsub = API.subscribeOrders(ev => onOrderEvent(ev, tab));
}
async function onOrderEvent(ev, tab) {
  const o = ev.new || ev.old; if (!o) return;
  if (ev.eventType === 'SYNC') { if (tab === 'orders') await refreshOrders(); return; }
  if (ev.eventType === 'INSERT') toast(`New order ${esc(o.code)} · ${inr(o.total)}`);
  const f = $('#feed'); if (f) { f.querySelector('.muted.empty')?.remove(); const d = document.createElement('div'); d.innerHTML = `<span>${ev.eventType === 'INSERT' ? 'New order' : 'Updated'} <b class="mono">${esc(o.code)}</b> · ${esc(o.city || '')} · ${esc(o.status)}</span><span class="mono muted">now</span>`; f.prepend(d); stagger([d], { opacity: 0, transform: 'translateY(-10px)' }, 0, 600); while (f.children.length > 6) f.lastChild.remove(); }
  if (tab === 'orders') await refreshOrders(o.id);
}
function monthKey(d) { const x = new Date(d); return x.getFullYear() * 12 + x.getMonth(); }
function adDash() {
  const now = new Date(), cur = monthKey(now), valid = A.orders.filter(o => o.status !== 'Cancelled');
  const inM = k => valid.filter(o => monthKey(o.created_at) === cur - k);
  const rev = k => inM(k).reduce((a, o) => a + o.total, 0);
  const r0 = rev(0), r1 = rev(1), c0 = inM(0).length, c1 = inM(1).length, a0 = c0 ? r0 / c0 : 0, a1 = c1 ? r1 / c1 : 0;
  const cu0 = new Set(inM(0).map(o => o.user_id)).size, cu1 = new Set(inM(1).map(o => o.user_id)).size;
  const lastM = new Date(now.getFullYear(), now.getMonth() - 1, 1).toLocaleDateString('en-IN', { month: 'short' });
  const dl = (a, b) => { if (!b) return '<span class="d">No data last month</span>'; const p = (a - b) / b * 100; return `<span class="d ${p >= 0 ? 'up' : 'dn'}">${p >= 0 ? '▲' : '▼'} ${Math.abs(p).toFixed(1)}% vs ${lastM}</span>`; };
  const low = A.products.filter(p => p.active && p.stock < 20).sort((a, b) => a.stock - b.stock);
  const greet = now.getHours() < 12 ? 'Good morning' : now.getHours() < 17 ? 'Good afternoon' : 'Good evening';
  $('#dbody').innerHTML = `<div class="ph-row" style="align-items:end"><div><div class="lab">${now.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })} · <span style="color:var(--ok)">● ${API.mode === 'demo' ? 'demo data' : 'live'}</span></div><h1 style="font-size:clamp(34px,4vw,54px);font-weight:600;margin-top:8px" data-split>${greet}.</h1></div><button class="btn s sm" onclick="VG.copyCSV()">Copy orders as CSV</button></div>
   <div class="kpis">${[['Revenue this month', r0, dl(r0, r1), 1], ['Orders this month', c0, dl(c0, c1)], ['Average order', a0, dl(a0, a1), 1], ['Customers who ordered', cu0, dl(cu0, cu1)]].map(([a, b, d, money]) => `<div class="kpi"><div class="lab">${a}</div><b class="num" data-count="${Math.round(b)}" ${money ? 'data-inr' : ''}>${money ? inr(b) : b}</b>${d}</div>`).join('')}</div>
   <div class="two"><div class="panel"><div class="ph-row"><h3>Revenue, last 12 months</h3><span class="mono muted">₹, excluding cancelled</span></div><div class="chartbox"><div id="chRev" class="svgc"></div></div></div>
   <div class="panel"><h3>Revenue by category</h3><div class="chartbox"><div id="chCat" class="svgc"></div></div></div></div>
   <div class="two"><div class="panel"><div class="ph-row"><h3>Recent orders</h3><a href="#admin-orders" class="linkish" style="font-size:14px">All orders →</a></div><div class="tw">${otable(A.orders.slice(0, 6), false)}</div></div>
   <div class="panel"><h3>Needs restock</h3>${low.length ? low.slice(0, 6).map(p => `<div style="display:flex;gap:12px;align-items:center;padding-block:9px;border-bottom:1px solid var(--line)"><div class="thumb" style="width:36px;height:44px"><img src="${esc(img(p))}" alt=""></div><span style="flex:1;font-size:14px">${esc(p.name)}</span><b class="mono" style="color:${p.stock < 10 ? 'var(--bad)' : 'var(--warn)'}">${p.stock} left</b></div>`).join('') : '<p class="muted" style="margin-top:8px">Every active plant has 20 or more in stock.</p>'}
    <h3 style="margin-top:24px">Live activity</h3><div class="feed" id="feed"><p class="muted empty" style="font-size:13px;margin-top:8px">New and updated orders appear here as they happen.</p></div></div></div>
   <div class="panel"><div class="ph-row"><h3>Orders by city</h3><span class="mono muted">last 30 days vs previous 30</span></div><div class="chartbox"><div id="chCity" class="svgc"></div></div></div>`;
  drawCharts();
}
/* admin charts drawn as plain SVG (no chart library) */
const kfmt = v => '₹' + (v >= 1e5 ? (v / 1e5).toFixed(1) + 'L' : v >= 1e3 ? Math.round(v / 1e3) + 'k' : Math.round(v));
const niceMax = v => { if (v <= 0) return 1; const p = 10 ** Math.floor(Math.log10(v)), n = v / p; return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * p; };
function svgLine(el, labels, vals) {
  const W = Math.max(420, el.clientWidth || 640), H = 260, L = 52, R = 12, T = 14, B = 28, mx = niceMax(Math.max(...vals)), x = i => L + i * (W - L - R) / (vals.length - 1), y = v => T + (1 - v / mx) * (H - T - B);
  const pts = vals.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`), last = vals.length - 1;
  el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Monthly revenue"><defs><linearGradient id="grev" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--leaf)" stop-opacity=".3"/><stop offset="1" stop-color="var(--leaf)" stop-opacity="0"/></linearGradient></defs>
   ${[0, .25, .5, .75, 1].map(f => `<line x1="${L}" x2="${W - R}" y1="${y(mx * f)}" y2="${y(mx * f)}" class="cg"/><text x="${L - 8}" y="${y(mx * f) + 4}" text-anchor="end" class="ct">${kfmt(mx * f)}</text>`).join('')}
   ${labels.map((t, i) => `<text x="${x(i)}" y="${H - 8}" text-anchor="middle" class="ct">${t}</text>`).join('')}
   <path d="M${pts[0]} L${pts.join(' L')} L${x(last)},${y(0)} L${x(0)},${y(0)}Z" fill="url(#grev)"/><polyline points="${pts.join(' ')}" fill="none" stroke="var(--leaf)" stroke-width="2.5" stroke-linejoin="round" class="cdraw"/>
   ${vals.map((v, i) => `<circle cx="${x(i)}" cy="${y(v)}" r="${i === last ? 5 : 3}" fill="var(--leaf)" ${i === last ? '' : 'opacity=".0"'} class="cpt"><title>${labels[i]}: ${inr(v)}</title></circle>`).join('')}</svg>`;
}
function svgDonut(el, rows, pal) {
  const tot = rows.reduce((a, r) => a + r[1], 0) || 1, R = 70, C = 2 * Math.PI * R; let off = 0;
  el.innerHTML = `<div class="donut"><svg viewBox="0 0 180 180" role="img" aria-label="Revenue by category"><circle cx="90" cy="90" r="${R}" fill="none" stroke="var(--line)" stroke-width="22"/>
   ${rows.map((r, i) => { const len = r[1] / tot * C, s = `<circle cx="90" cy="90" r="${R}" fill="none" stroke="${pal[i % pal.length]}" stroke-width="22" stroke-dasharray="${Math.max(0, len - 2)} ${C}" stroke-dashoffset="${-off}" transform="rotate(-90 90 90)"><title>${esc(r[0])}: ${inr(r[1])}</title></circle>`; off += len; return s; }).join('')}
   <text x="90" y="86" text-anchor="middle" class="ct">Total</text><text x="90" y="106" text-anchor="middle" class="cv">${kfmt(tot)}</text></svg>
   <ul>${rows.map((r, i) => `<li><i style="background:${pal[i % pal.length]}"></i>${esc(r[0])}<b>${Math.round(r[1] / tot * 100)}%</b></li>`).join('')}</ul></div>`;
}
function svgBars(el, rows) {
  if (!rows.length) { el.innerHTML = '<p class="muted" style="padding:20px 0">No orders in the last 60 days.</p>'; return; }
  const W = Math.max(420, el.clientWidth || 640), H = 240, L = 32, T = 10, B = 28, mx = niceMax(Math.max(...rows.flatMap(r => r[1]))), gw = (W - L) / rows.length, bw = Math.min(26, gw * .32), y = v => T + (1 - v / mx) * (H - T - B);
  el.innerHTML = `<div class="clegend"><span><i style="background:var(--leaf)"></i>Last 30 days</span><span><i style="background:var(--line)"></i>Previous 30 days</span></div><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Orders by city">
   ${[0, .5, 1].map(f => `<line x1="${L}" x2="${W}" y1="${y(mx * f)}" y2="${y(mx * f)}" class="cg"/><text x="${L - 8}" y="${y(mx * f) + 4}" text-anchor="end" class="ct">${Math.round(mx * f)}</text>`).join('')}
   ${rows.map(([c, [a, b]], i) => { const cx = L + gw * i + gw / 2; return `<rect x="${cx - bw - 2}" y="${y(a)}" width="${bw}" height="${y(0) - y(a)}" rx="5" fill="var(--leaf)"><title>${esc(c)}: ${a} (last 30 days)</title></rect><rect x="${cx + 2}" y="${y(b)}" width="${bw}" height="${y(0) - y(b)}" rx="5" fill="var(--line)"><title>${esc(c)}: ${b} (previous 30 days)</title></rect><text x="${cx}" y="${H - 8}" text-anchor="middle" class="ct">${esc(c.length > 11 ? c.slice(0, 10) + '…' : c)}</text>`; }).join('')}</svg>`;
}
function drawCharts() {
  const valid = A.orders.filter(o => o.status !== 'Cancelled'), cur = monthKey(new Date());
  const months = Array.from({ length: 12 }, (_, i) => cur - 11 + i);
  const labels = months.map(m => new Date(Math.floor(m / 12), m % 12, 1).toLocaleDateString('en-IN', { month: 'short' }));
  const revs = months.map(m => valid.filter(o => monthKey(o.created_at) === m).reduce((a, o) => a + o.total, 0));
  if ($('#chRev')) svgLine($('#chRev'), labels, revs);
  const cats = {}; valid.forEach(o => o.items.forEach(i => { const k = i.category || 'Other'; cats[k] = (cats[k] || 0) + i.unit_price * i.qty; }));
  const ce = Object.entries(cats).sort((a, b) => b[1] - a[1]), pal = ['var(--leaf)', 'var(--bloom)', 'var(--warn)', 'var(--info)', '#8FA892', '#B86E45', 'var(--muted)'];
  if ($('#chCat')) svgDonut($('#chCat'), ce, pal);
  const d30 = Date.now() - 30 * 864e5, d60 = Date.now() - 60 * 864e5, cities = {};
  valid.forEach(o => { const t = +new Date(o.created_at); if (t < d60 || !o.city) return; cities[o.city] = cities[o.city] || [0, 0]; cities[o.city][t >= d30 ? 0 : 1]++; });
  if ($('#chCity')) svgBars($('#chCity'), Object.entries(cities).sort((a, b) => b[1][0] - a[1][0]).slice(0, 8));
}
const otable = (l, edit) => `<table><thead><tr><th>Order</th><th>Customer</th>${edit ? '<th>City</th>' : ''}<th>Date</th><th>Total</th><th>Status</th></tr></thead><tbody>${l.length ? l.map(o => `<tr class="click" data-o="${esc(o.id)}"><td><b class="mono">${esc(o.code)}</b></td><td>${esc(o.customer)}</td>${edit ? `<td>${esc(o.city)}</td>` : ''}<td class="mono">${fmtDate(o.created_at)}</td><td>${inr(o.total)}</td><td>${edit ? `<select class="stsel" aria-label="Status for ${esc(o.code)}" data-s="${esc(o.id)}">${STATUSES.map(s => `<option ${s == o.status ? 'selected' : ''}>${s}</option>`).join('')}</select>` : `<span class="st ${o.status}">${o.status}</span>`}</td></tr>`).join('') : `<tr><td colspan="6" class="muted" style="text-align:center;padding:30px">No orders match.</td></tr>`}</tbody></table>`;
let orderRequest = 0;
async function refreshOrders(flashId) {
  const panel = $('#ot'), request = ++orderRequest;
  if (!panel) return;
  const status = $('#orderSync');
  status.textContent = 'Updating orders...';
  try {
    const orders = await API.listOrders();
    if (!panel.isConnected || request !== orderRequest) return;
    A.orders = orders;
    renderOrders(flashId);
    status.textContent = 'Updated ' + new Date().toLocaleTimeString([], {hour:'2-digit', minute:'2-digit'});
  } catch (error) {
    if (panel.isConnected && request === orderRequest) status.textContent = 'Refresh failed: ' + error.message;
  }
}
function adOrders() {
  $('#dbody').innerHTML = `<div class="ph-row"><div><div class="lab">Fulfilment</div><h1>Order monitor</h1></div><div class="queue-actions"><small id="orderSync" role="status"></small><button class="btn s sm" id="refreshOrders">Refresh</button><button class="btn s sm" onclick="VG.copyCSV()">Copy CSV</button></div></div>
   <div class="panel"><div class="filterbar"><div class="seg" id="ofil">${['All', ...STATUSES].map(s => `<button class="${A.ofilter == s ? 'on' : ''}" data-s="${s}">${s} <span class="mono">${s == 'All' ? A.orders.length : A.orders.filter(o => o.status == s).length}</span></button>`).join('')}</div><select id="orderSort" aria-label="Order sequence" style="width:auto"><option value="recent">Newest first</option><option value="oldest">Oldest first</option><option value="value">Highest total</option></select><input id="oq" aria-label="Search orders" placeholder="Search order, customer or city" style="max-width:280px;margin-left:auto" value="${esc(A.oq)}"></div><div class="tw" id="ot" style="margin-top:16px"></div></div>`;
  $$('#ofil button').forEach(b => b.onclick = () => { A.ofilter = b.dataset.s; $$('#ofil button').forEach(x => x.classList.toggle('on', x == b)); renderOrders(); });
  $('#orderSort').value = A.orderSort;
  $('#orderSort').onchange = event => { A.orderSort = event.target.value; renderOrders(); };
  $('#refreshOrders').onclick = () => refreshOrders();
  $('#oq').oninput = e => { A.oq = e.target.value; renderOrders(); };
  renderOrders();
}
function renderOrders(flashId) {
  $$('#ofil button').forEach(button => {
    const status = button.dataset.s;
    button.querySelector('span').textContent = status === 'All' ? A.orders.length : A.orders.filter(o => o.status === status).length;
    button.setAttribute('aria-pressed', status === A.ofilter);
  });
  const badge = $('[data-n="orders"]');
  if (badge) badge.textContent = A.orders.filter(o => o.status === 'Processing').length + ' new';
  const q = A.oq.toLowerCase(), l = A.orders.filter(o => (A.ofilter == 'All' || o.status == A.ofilter) && (o.code + ' ' + o.customer + ' ' + o.city).toLowerCase().includes(q));
  if (A.orderSort === 'oldest') l.sort((a,b) => Date.parse(a.created_at) - Date.parse(b.created_at));
  if (A.orderSort === 'value') l.sort((a,b) => b.total - a.total);
  const t = $('#ot'); if (!t) return; t.innerHTML = otable(l.slice(0, 200), true) + (l.length > 200 ? `<p class="mono muted" style="margin-top:10px">Showing 200 of ${l.length}. Narrow the search to see more.</p>` : '');
  if (flashId) t.querySelector(`tr[data-o="${flashId}"]`)?.classList.add('flash');
  $$('#ot select').forEach(s => { s.onclick = e => e.stopPropagation(); s.onchange = async () => { const o = A.orders.find(x => x.id == s.dataset.s), prev = o.status; s.disabled = true; try { await API.setOrderStatus(o.id, s.value); o.status = s.value; renderOrders(); toast(`${esc(o.code)} marked ${s.value}`); } catch (x) { s.disabled = false; s.value = prev; toast('Could not update: ' + esc(x.message)); } }; });
  $$('#ot tr[data-o]').forEach(r => r.onclick = () => orderDetail(r.dataset.o));
}
function orderDetail(id) {
  const o = A.orders.find(x => x.id == id) || {}; if (!o.code) return;
  modal(`<div class="lab">${fmtDate(o.created_at)} · ${ago(o.created_at)}</div><h3 class="mh">${esc(o.code)}</h3><span class="st ${o.status}">${o.status}</span>
   <div class="g2" style="margin-top:18px"><div class="panel"><div class="lab">Customer</div><b style="display:block;margin-top:6px">${esc(o.ship_name || o.customer)}</b><div class="mono muted">${esc(o.customer_email)}<br>${esc(o.ship_phone || '')}</div></div><div class="panel"><div class="lab">Deliver to</div><div style="margin-top:6px;font-size:14px">${o.house ? `<b>${esc(o.house)}, ${esc(o.street)}</b><br>${esc([o.landmark && 'Near ' + o.landmark, o.area, o.city, o.region].filter(Boolean).join(', '))} · ${esc(o.pincode)}` : `${esc(o.address)}<br>${esc(o.city)} ${esc(o.pincode)}`}</div>
     <div class="mono" style="margin-top:8px">${o.lat != null ? `<a class="linkish okc" target="_blank" rel="noopener" href="${mapsUrl(o.lat, o.lng)}">Map pin · ${o.lat}, ${o.lng} ↗</a>` : '<span class="warnc">No map pin</span>'}</div></div></div>
   <button class="btn s sm" style="margin-top:12px" id="courierB">Copy courier slip</button>
   <div style="margin-top:14px">${o.items.map(i => `<div class="ci"><div class="thumb"><img src="${esc(i.image_url || 'img/p1.jpg')}" alt=""></div><div style="flex:1"><b style="font-size:14px">${esc(i.label)}</b><div class="mono muted">${SIZES[i.size || 0].n} · ${POTS[i.pot || 0].n} · ${inr(i.unit_price)} × ${i.qty}</div></div><b class="num">${inr(i.unit_price * i.qty)}</b></div>`).join('')}</div>
   <div style="display:grid;gap:4px;margin-top:14px"><div class="sumrow"><span>Subtotal</span><span>${inr(o.subtotal)}</span></div><div class="sumrow"><span>Delivery</span><span>${o.shipping ? inr(o.shipping) : 'Free'}</span></div><div class="sumrow" style="font:600 22px var(--f-display)"><span>Total</span><span>${inr(o.total)}</span></div></div>`, true);
  $('#courierB').onclick = async () => {
    const slip = [`${BRAND} · ${o.code}`, `To: ${o.ship_name || o.customer}`, `Phone: ${o.ship_phone || '—'}`, `Address: ${o.house ? API.formatAddress(o) : `${o.address}, ${o.city} ${o.pincode}`}`, o.lat != null ? `Pin: ${mapsUrl(o.lat, o.lng)}` : 'Pin: not set', `Items: ${o.items.map(i => i.label + ' x' + i.qty).join(', ')}`, `Collect: ${inr(o.total)} (if cash on delivery)`].join('\n');
    try { await navigator.clipboard.writeText(slip); toast('Courier slip copied'); } catch (e) { modal(`<h3 class="mh">Courier slip</h3><textarea rows="8" readonly style="font:13px var(--f-mono)">${esc(slip)}</textarea>`); }
  };
}
function adProducts() {
  $('#dbody').innerHTML = `<div class="ph-row"><h1 data-split>Products</h1><button class="btn p sm" onclick="VG.pform()">Add product</button></div>
   <div class="panel"><div class="tw"><table><thead><tr><th></th><th>Plant</th><th>Category</th><th>Price</th><th>Stock</th><th>Status</th><th></th></tr></thead><tbody>${A.products.map(p => `<tr style="${p.active ? '' : 'opacity:.55'}"><td style="width:60px"><div class="thumb"><img src="${esc(img(p))}" alt="" loading="lazy"></div></td><td><b>${esc(p.name)}</b><div class="latin" style="font-size:13px">${esc(p.latin)}</div></td><td>${esc(p.category)}</td><td>${inr(p.price)}<div class="mono muted"><s>${inr(p.mrp)}</s></div></td><td><div style="display:flex;align-items:center;gap:10px"><div class="gauge" style="width:80px;margin:0"><i data-w="${Math.min(100, p.stock / 1.2)}%" style="${p.stock < 10 ? 'background:var(--bad)' : p.stock < 20 ? 'background:var(--warn)' : ''}"></i></div><span class="mono">${p.stock}</span></div></td><td><span class="st ${p.active ? 'Delivered' : 'off'}">${p.active ? 'Live' : 'Archived'}</span></td><td style="white-space:nowrap;text-align:right"><button class="btn s sm" onclick="VG.pform(${p.id})">Edit</button> <button class="btn sm" style="color:${p.active ? 'var(--bad)' : 'var(--ok)'}" onclick="VG.archive(${p.id},${!p.active})">${p.active ? 'Archive' : 'Restore'}</button></td></tr>`).join('')}</tbody></table></div></div>`;
}
function pform(id) {
  const p = id ? A.products.find(x => x.id == id) : { name: '', latin: '', category: 'Foliage', price: 499, mrp: 699, stock: 50, tag: '', image_url: '', gallery: [], lux: '1,000–5,000', water_ml: 250, pet_safe: false, care_level: 1, light_level: 1, description: '', active: true };
  modal(`<div class="lab">${id ? 'Edit product' : 'New product'}</div><h3 class="mh">${id ? esc(p.name) : 'Add a plant'}</h3>
   <form id="pfm" novalidate><div style="display:grid;grid-template-columns:120px 1fr;gap:16px;align-items:start;margin-top:10px">
    <div><div class="thumb" style="width:120px;height:150px;border-radius:14px" id="pimg">${p.image_url ? `<img src="${esc(p.image_url)}" alt="">` : ''}</div><label class="btn s sm" style="margin-top:8px;width:120px;text-transform:none;letter-spacing:0;font:600 13px var(--f-body);color:var(--ink)">Upload photo<input type="file" id="pfile" accept="image/*" hidden></label></div>
    <div><label for="p-n" style="margin-top:0">Common name</label><input id="p-n" value="${esc(p.name)}" required><label for="p-l">Latin name</label><input id="p-l" value="${esc(p.latin)}"><label for="p-u">Photo URL</label><input id="p-u" value="${esc(p.image_url)}" placeholder="Filled when you upload, or paste a URL"></div></div>
    <div class="g3"><div><label for="p-c">Category</label><select id="p-c">${CATS.map(c => `<option ${c == p.category ? 'selected' : ''}>${c}</option>`).join('')}</select></div><div><label for="p-t">Badge</label><input id="p-t" value="${esc(p.tag)}" placeholder="New, Bestseller…"></div><div><label for="p-s">Stock</label><input id="p-s" type="number" min="0" value="${p.stock}"></div></div>
    <div class="g3"><div><label for="p-p">Price (₹)</label><input id="p-p" type="number" min="0" value="${p.price}"></div><div><label for="p-m">MRP (₹)</label><input id="p-m" type="number" min="0" value="${p.mrp}"></div><div><label for="p-w">Water ml / week</label><input id="p-w" type="number" min="0" value="${p.water_ml}"></div></div>
    <div class="g3"><div><label for="p-li">Light</label><select id="p-li">${LIGHT.map((t, i) => `<option value="${i}" ${i == p.light_level ? 'selected' : ''}>${t}</option>`).join('')}</select></div><div><label for="p-x">Lux range</label><input id="p-x" value="${esc(p.lux)}"></div><div><label for="p-ca">Care</label><select id="p-ca">${CARE.map((t, i) => `<option value="${i}" ${i == p.care_level ? 'selected' : ''}>${t}</option>`).join('')}</select></div></div>
    <label for="p-d">Description</label><textarea id="p-d" rows="3">${esc(p.description)}</textarea>
    <label class="check" style="margin-top:14px"><input type="checkbox" id="p-pet" ${p.pet_safe ? 'checked' : ''}>Safe for cats and dogs</label>
    <p class="err" id="perr" role="alert"></p>
    <div style="display:flex;gap:10px;margin-top:8px"><button class="btn p">Save product</button><button type="button" class="btn s" data-cancel>Cancel</button></div></form>`, true);
  $('[data-cancel]').onclick = closeAll;
  $('#pfile').onchange = async e => { const f = e.target.files[0]; if (!f) return; $('#perr').textContent = ''; $('#pimg').innerHTML = '<div class="sk" style="width:100%;height:100%"></div>'; try { const u = await API.uploadImage(f); $('#p-u').value = u; $('#pimg').innerHTML = `<img src="${esc(u)}" alt="">`; } catch (x) { $('#perr').textContent = x.message; $('#pimg').innerHTML = ''; } };
  $('#p-u').oninput = e => $('#pimg').innerHTML = e.target.value ? `<img src="${esc(e.target.value)}" alt="">` : '';
  $('#pfm').onsubmit = async e => {
    e.preventDefault(); const v = id => $(id).value.trim(), err = t => $('#perr').textContent = t;
    const row = { id: id || undefined, name: v('#p-n'), latin: v('#p-l'), category: v('#p-c'), tag: v('#p-t'), image_url: v('#p-u'), stock: +v('#p-s'), price: +v('#p-p'), mrp: +v('#p-m'), water_ml: +v('#p-w'), light_level: +v('#p-li'), lux: v('#p-x'), care_level: +v('#p-ca'), description: v('#p-d'), pet_safe: $('#p-pet').checked };
    if (!row.name) return err('Give the plant a name.');
    if (!(row.price > 0) || !(row.mrp >= row.price)) return err('Price must be above 0 and MRP must be at least the price.');
    if (!(row.stock >= 0)) return err('Stock cannot be negative.');
    const b = $('#pfm .btn.p'); busy(b, 1, 'Saving');
    try { await API.saveProduct(row); A.products = await API.listProducts(true); S.products = await API.listProducts(); closeAll(); adProducts(); motion('admin'); toast(id ? 'Product updated' : 'Product added to the shop'); }
    catch (x) { err(x.message); } busy(b, 0);
  };
}
async function archive(id, active) {
  try { await API.saveProduct({ id, active }); A.products = await API.listProducts(true); S.products = await API.listProducts(); adProducts(); motion('admin'); toast(active ? 'Product restored to the shop' : 'Product archived. It is hidden from customers.'); }
  catch (x) { toast('Could not update: ' + esc(x.message)); }
}
function adCustomers() {
  const stats = {}; A.orders.forEach(o => { if (o.status === 'Cancelled') return; const s = stats[o.user_id] = stats[o.user_id] || { n: 0, v: 0, last: null }; s.n++; s.v += o.total; if (!s.last || o.created_at > s.last) s.last = o.created_at; });
  $('#dbody').innerHTML = `<h1 data-split>Customers</h1><div class="panel"><div class="ph-row"><input id="cq2" placeholder="Search name, email or city" style="max-width:320px"><span class="mono muted">${A.customers.length} accounts</span></div><div class="tw" style="margin-top:16px"><table><thead><tr><th>Name</th><th>Location</th><th>Orders</th><th>Lifetime value</th><th>Last order</th><th>Role</th></tr></thead><tbody id="ctb">${A.customers.map(c => { const s = stats[c.id] || { n: 0, v: 0 }; return `<tr data-t="${esc((c.full_name + ' ' + c.email + ' ' + c.city).toLowerCase())}"><td><b>${esc(c.full_name || '—')}</b><div class="mono muted">${esc(c.email)}</div></td><td>${esc(c.city || '—')}${c.pincode ? ` <span class="mono muted">${esc(c.pincode)}</span>` : ''}${c.lat ? `<div class="mono muted">${c.lat}, ${c.lng}</div>` : ''}</td><td>${s.n}</td><td>${inr(s.v)}</td><td class="mono">${s.last ? fmtDate(s.last) : '—'}</td><td><span class="st ${c.role}">${c.role}</span></td></tr>`; }).join('')}</tbody></table></div></div>`;
  $('#cq2').oninput = e => { const q = e.target.value.toLowerCase(); $$('#ctb tr').forEach(r => r.hidden = !r.dataset.t.includes(q)); };
}
function copyCSV() {
  const rows = [['Order', 'Date', 'Customer', 'Email', 'Phone', 'Address', 'City', 'Pincode', 'Map pin', 'Items', 'Subtotal', 'Delivery', 'Total', 'Status'], ...A.orders.map(o => [o.code, o.created_at.slice(0, 10), o.ship_name || o.customer, o.customer_email, o.ship_phone, o.house ? API.formatAddress(o) : o.address, o.city, o.pincode, o.lat != null ? mapsUrl(o.lat, o.lng) : '', o.items.map(i => i.label + ' x' + i.qty).join('; '), o.subtotal, o.shipping, o.total, o.status])];
  const csv = rows.map(r => r.map(v => `"${String(v ?? '').replace(/"/g, '""')}"`).join(',')).join('\n');
  const fallback = () => { modal(`<h3 class="mh">Orders CSV</h3><p class="muted">Select all and copy, then paste into a spreadsheet.</p><textarea id="csv" rows="10" style="font:12px var(--f-mono);margin-top:12px">${esc(csv)}</textarea>`); setTimeout(() => $('#csv').select(), 300); };
  navigator.clipboard?.writeText(csv).then(() => toast(`${A.orders.length} orders copied as CSV`), fallback) ?? fallback();
}

/* ------------------------------------------------------------ search */
function searchRun() {
  const q = $('#sq').value.trim().toLowerCase();
  const k = !q ? [...S.products].sort((a, b) => b.rating - a.rating) : q.includes('pet') ? S.products.filter(p => p.pet_safe) : q.includes('low care') || q.includes('easy') ? S.products.filter(p => p.care_level == 0) : S.products.filter(p => (p.name + ' ' + p.latin + ' ' + p.category).toLowerCase().includes(q));
  $('#sres').innerHTML = k.length ? k.slice(0, 10).map(p => `<a href="#product-${p.id}"><div class="ph"><img src="${esc(img(p))}" alt="" loading="lazy"></div><b>${esc(p.name)}</b><small class="latin" style="color:rgba(233,239,234,.6)">${esc(p.latin)} · ${inr(p.price)}</small></a>`).join('') : `<p class="mono" style="opacity:.6">No plant matches “${esc(q)}”. Try a Latin name or a category like succulents.</p>`;
  stagger($$('#sres>*'), { opacity: 0, transform: 'translateY(20px)' }, 30, 520);
}

/* ------------------------------------------------------------ motion */
function killMotion() {
  if (window.ScrollTrigger) ScrollTrigger.getAll().forEach(t => t.kill());
  S.splits.forEach(s => s.revert()); S.splits = [];
  S.hk.forEach(k => k.kill()); S.hk = [];
  S.charts.forEach(c => c.destroy()); S.charts = [];
  if (S.unsub) { S.unsub(); S.unsub = null; }
}
/* ------------------------------------------------------------ motion (native browser APIs, no libraries)
   - View Transitions: page changes, the card photo that grows into the product photo, and cards that glide when filters change
   - CSS scroll-driven animations (animation-timeline): reveals, parallax, header and progress bar; IntersectionObserver fallback
   - Web Animations API: fly-to-cart, counters, staggers, pops
   Everything is skipped under prefers-reduced-motion. */
const MO = !reduce;
const SDA = MO && !!(window.CSS && CSS.supports('animation-timeline: view()'));
document.documentElement.classList.toggle('sda', SDA);
const EZ = 'cubic-bezier(.2,.8,.2,1)';
const canVT = () => MO && !!document.startViewTransition;
let lastCardImg = null, vtList = 0;
document.addEventListener('pointerdown', e => { lastCardImg = e.target.closest?.('.card')?.querySelector('.b1') || null; }, true);
if (MO) document.addEventListener('pointermove', e => { const b = e.target.closest?.('.btn'); if (!b) return; const r = b.getBoundingClientRect(); b.style.setProperty('--mx', e.clientX - r.left + 'px'); b.style.setProperty('--my', e.clientY - r.top + 'px'); }, { passive: true });
document.addEventListener('keydown', e => { if (e.key === 'Enter') lastCardImg = e.target.closest?.('.card')?.querySelector('.b1') || null; }, true);
function countUp(el) {
  const to = +el.dataset.n, money = el.hasAttribute('data-inr'), fmt = v => money ? inr(v) : Math.round(v).toLocaleString('en-IN');
  if (!MO) { el.textContent = fmt(to); return; }
  const t0 = performance.now(), d = 1400, f = t => { const k = Math.min(1, (t - t0) / d); el.textContent = fmt(to * (1 - (1 - k) ** 4)); if (k < 1) requestAnimationFrame(f); };
  requestAnimationFrame(f);
}
function splitWords(h) { if (!MO || !h || h.dataset.sw) return; h.dataset.sw = 1; h.innerHTML = h.textContent.trim().split(/\s+/).map((w, i) => `<span class="sw"><span style="--i:${i}">${esc(w)}</span></span>`).join(' '); }
function stagger(els, from = { opacity: 0, transform: 'translateY(18px)' }, gap = 55, dur = 560) { if (!MO) return; [...els].forEach((el, i) => el.animate([from, { opacity: 1, transform: 'none' }], { duration: dur, delay: i * gap, easing: EZ, fill: 'backwards' })); }
function pop(el, s = 1.35) { if (MO && el) el.animate([{ transform: `scale(${s})` }, { transform: 'scale(.94)', offset: .6 }, { transform: 'scale(1)' }], { duration: 520, easing: EZ }); }
function glide(render) { // re-render a card grid; each card keeps its view-transition-name so it slides to its new place
  if (!canVT()) { render(); return; }
  vtList++; document.documentElement.classList.add('vt-list');
  document.startViewTransition(render).finished.finally(() => { if (--vtList === 0) document.documentElement.classList.remove('vt-list'); });
}
/* opening screen: the mark draws itself, then the curtain lifts and the mark glides into the header */
const booted = () => !document.documentElement.classList.contains('booting');
const afterBoot = fn => booted() ? fn() : addEventListener('jk:ready', fn, { once: true });
async function splashOut() {
  const root = document.documentElement, sp = $('#splash');
  const finish = () => { if (booted()) return; root.classList.remove('booting'); dispatchEvent(new Event('jk:ready')); };
  if (!sp) return finish();
  let returning = false;
  try { returning = sessionStorage.getItem('nursery-intro') === 'seen'; sessionStorage.setItem('nursery-intro', 'seen'); } catch {}
  if (!MO || returning || staffSite) { sp.remove(); return finish(); }
  // wait for the mark to finish drawing itself (fonts can delay the first frame), then hold a beat; never more than 3.5 s
  const drawn = Promise.all(sp.getAnimations({ subtree: true }).filter(a => a.animationName !== 'sp-safe' && a.effect?.getComputedTiming().iterations !== Infinity).map(a => a.finished.catch(() => {})));
  await Promise.race([drawn.then(() => new Promise(r => setTimeout(r, 280))), new Promise(r => setTimeout(r, Math.max(0, 900 - performance.now())))]);
  const hdr = $('#hdr'), mk = $('.logo .mk'), wm = $('.logo .wm b'), smk = sp.querySelector('.mk'), swm = sp.querySelector('.sp-wm b');
  if (canVT() && mk && getComputedStyle(mk).display !== 'none') {
    hdr.style.viewTransitionName = 'none'; smk.style.viewTransitionName = 'brand'; swm.style.viewTransitionName = 'brandwm';
    root.classList.add('vt-splash');
    const vt = document.startViewTransition(() => { sp.remove(); mk.style.viewTransitionName = 'brand'; if (wm) wm.style.viewTransitionName = 'brandwm'; finish(); });
    await vt.finished.catch(() => {});
    root.classList.remove('vt-splash'); hdr.style.viewTransitionName = mk.style.viewTransitionName = ''; if (wm) wm.style.viewTransitionName = '';
    logoPlay($('.logo'), true);
  } else { sp.classList.add('out'); finish(); setTimeout(() => sp.remove(), 700); }
}
/* logo click: the badge squeezes, a ring ripples out, the J redraws and both leaves unfold again */
function logoPlay(a, quiet) {
  if (!MO || !a) return;
  a.classList.remove('play', 'quiet'); void a.offsetWidth; a.classList.add('play'); if (quiet) a.classList.add('quiet');
  clearTimeout(a._pt); a._pt = setTimeout(() => a.classList.remove('play', 'quiet'), 1400);
}
document.addEventListener('click', e => {
  const l = e.target.closest?.('.logo,.flogo'); if (!l) return;
  logoPlay(l);
  if ((location.hash || '#home') === '#home') { e.preventDefault(); scrollTo({ top: 0, behavior: MO ? 'smooth' : 'auto' }); }
});

let io = null;
function reveal(ws) {
  io?.disconnect();
  if (!MO || !('IntersectionObserver' in window)) { ws.forEach(e => e.style.width = e.dataset.w); return; }
  const items = SDA ? [] : [...$$('[data-split],[data-fade]'), ...$$('[data-stagger]').flatMap(g => [...g.children].map((c, k) => (c.style.setProperty('--d', Math.min(k, 8) * 70 + 'ms'), c)))];
  items.forEach(el => el.classList.add('rv'));
  ws.forEach(e => e.classList.add('rvw'));
  io = new IntersectionObserver(es => es.forEach(e => { if (!e.isIntersecting) return; const t = e.target; t.classList.add('in'); if (t.dataset.w) t.style.width = t.dataset.w; io.unobserve(t); }), { rootMargin: '0px 0px -8% 0px' });
  [...items, ...ws].forEach(el => io.observe(el));
}
function motion() {
  reveal($$('[data-w]'));
  afterBoot(() => {
    $$('[data-count]').forEach(e => { e.dataset.n = e.dataset.count; countUp(e); });
    $$('[data-n]').forEach(e => { if (!e.dataset.count && Number.isFinite(Number(e.dataset.n))) countUp(e); });
  });
  if ($('#dbody')) stagger($$('#dbody > *'), undefined, 45, 600);
}

/* ------------------------------------------------------------ router */
const go = h => { if (location.hash === h) route(); else location.hash = h; };
async function route(soft) {
  const [a, b] = (location.hash.slice(1) || (staffSite ? 'admin-orders' : 'home')).split('-');
  if (a === 'admin' && !staffSite) { location.replace('admin.html' + location.hash); return; }
  if (a !== 'admin' && staffSite) { location.replace('index.html' + location.hash); return; }
  closeAll(); ovClose('mmenu'); ovClose('search');
  const keepY = soft ? scrollY : 0;
  killMotion();
  let html, mount = null;
  if (a === 'account') { if (!S.user) html = gate('account'); else { html = account(b); mount = () => mountAccount(b); } }
  else if (a === 'admin') { if (!S.user) html = gate('admin'); else if (!isAdmin()) html = denied(); else { html = admin(b); mount = () => mountAdmin(b); } }
  else html = a === 'shop' ? shop() : a === 'product' ? product(b) : home();
  const names = { shop: 'Shop', product: P(b)?.name || 'Plant', account: 'My account', admin: 'Admin' };
  const swap = () => {
    $('#app').innerHTML = html;
    $$('#menu a').forEach(x => x.classList.toggle('on', x.dataset.m === a));
    $('#hdr').classList.toggle('over', !!$('#app').firstElementChild?.matches('.ed'));
    document.title = (names[a] ? names[a] + ' · ' : '') + BRAND;
    scrollTo(0, keepY);
  };
  // shared element: the photo on the card you tapped grows into the product page photo
  $$('#list .card').forEach(c => c.style.viewTransitionName = '');
  if (a === 'product' && lastCardImg?.isConnected) { const m = $('#mimg'); if (m) m.style.viewTransitionName = 'none'; lastCardImg.style.viewTransitionName = 'pimg'; }
  lastCardImg = null;
  if (!S.first && !soft && canVT()) await document.startViewTransition(swap).updateCallbackDone.catch(() => {});
  else swap();
  $('#app').style.opacity = 1;
  wire(a, b);
  if (mount) await mount();
  motion(a);
  if (a === 'finder') requestAnimationFrame(() => $('#finderSec')?.scrollIntoView());
  S.first = false;
}
let bbObs = null;
function wire(a) {
  heroInit();
  if ($('#fres')) { finder(); $$('.finder .seg').forEach(sg => sg.onclick = e => { const b = e.target.closest('button'); if (!b) return; sg.querySelectorAll('button').forEach(x => x.classList.toggle('on', x == b)); FQ[sg.dataset.k] = +b.dataset.v; finder(); }); }
  if ($('#list')) {
    list(true);
    let t; $('#fq').oninput = e => { F.q = e.target.value; clearTimeout(t); t = setTimeout(list, 150); };
    $$('#fcat .fc').forEach(b => b.onclick = () => { F.c = b.dataset.c; $$('#fcat .fc').forEach(x => x.classList.toggle('on', x == b)); list(); });
    $$('#flight .fc').forEach(b => b.onclick = () => { F.light = +b.dataset.l; $$('#flight .fc').forEach(x => x.classList.toggle('on', x == b)); list(); });
    $('#fmx').oninput = e => { F.max = +e.target.value; $('#mx').textContent = inr(F.max); clearTimeout(t); t = setTimeout(list, 120); };
    $('#fs').onchange = e => { F.sort = e.target.value; list(); };
    $('#fpet').onchange = e => { F.pet = e.target.checked; list(); };
    $('#fstock').onchange = e => { F.stock = e.target.checked; list(); };
    $('#fclr').onclick = () => { Object.assign(F, { q: '', c: 'All', light: -1, max: 1500, sort: 'pop', pet: false, stock: false }); route(true); };
  }
  // product page: a compact buy bar appears on phones once the main Add to cart button scrolls away
  bbObs?.disconnect(); bbObs = null;
  if ($('#buybar')) {
    $('#bbAdd').onclick = () => $('#addB').click();
    if ('IntersectionObserver' in window) { bbObs = new IntersectionObserver(([e]) => { const on = !e.isIntersecting && e.boundingClientRect.top < 0; $('#buybar').classList.toggle('on', on); $('#buybar').setAttribute('aria-hidden', !on); }); bbObs.observe($('#addB')); }
  }
  if ($('#sz')) {
    opt();
    $('#qm').onclick = () => { O.qty = Math.max(1, O.qty - 1); $('#q').textContent = O.qty; };
    $('#qp').onclick = () => { O.qty = Math.min(P(O.pid).stock, O.qty + 1, 10); $('#q').textContent = O.qty; };
    $('#addB').onclick = () => add(O.pid, O.size, O.pot, O.qty, $('#mph'));
    $$('.thumbs button').forEach(button => button.onclick = () => {
      $$('.thumbs button').forEach(item => item.classList.toggle('on', item === button));
      const photo = $('#mimg');
      photo.src = O.al[Number(button.dataset.i)];
      photo.getAnimations().forEach(animation => animation.cancel());
      if (MO) photo.animate([{ opacity: .5, scale: '1.025' }, { opacity: 1, scale: '1' }], { duration: 280, easing: EZ });
    });
    const m = $('#mph'), im = $('#mimg');
    if (MO && matchMedia('(hover:hover) and (pointer:fine)').matches) { m.onmousemove = e => { const r = m.getBoundingClientRect(); im.style.transformOrigin = `${(e.clientX - r.left) / r.width * 100}% ${(e.clientY - r.top) / r.height * 100}%`; im.style.transform = 'scale(1.8)'; }; m.onmouseleave = () => im.style.transform = ''; }
  }
}

/* ------------------------------------------------------------ global events */
let lastY = 0;
addEventListener('scroll', () => { const y = scrollY, h = $('#hdr'); h.classList.toggle('solid', y > 40); h.classList.toggle('hide', y > lastY && y > 400); lastY = y; }, { passive: true });
addEventListener('hashchange', () => route());
let rz; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => window.ScrollTrigger && ScrollTrigger.refresh(), 200); });
$('#veil').onclick = closeAll;
$('#cartB').onclick = cartOpen;
$('#locB').onclick = () => locModal();
function amenu(open) {
  const m = $('#amenu'); open = open ?? m.hidden; m.hidden = !open; $('#acctB').setAttribute('aria-expanded', open);
  if (open && MO) m.animate([{ opacity: 0, transform: 'translateY(-8px) scale(.97)' }, { opacity: 1, transform: 'none' }], { duration: 320, easing: EZ });
}
$('#acctB').onclick = e => { e.stopPropagation(); S.user ? amenu() : signIn(); };
document.addEventListener('click', e => { if (!e.target.closest('#amenu')) amenu(false); });
$('#burgerB').onclick = () => ovOpen('mmenu');
$('#searchB').onclick = () => ovOpen('search');
$$('[data-close]').forEach(b => b.onclick = () => ovClose(b.dataset.close));
$$('.ov a').forEach(a => a.addEventListener('click', () => { ovClose('mmenu'); ovClose('search'); }));
let sT; $('#sq').oninput = () => { clearTimeout(sT); sT = setTimeout(searchRun, 120); };
$('#schips').innerHTML = ['pet safe', 'low care', 'succulents', 'ficus', 'orchid'].map(t => `<button data-q="${t}">${t}</button>`).join('');
$$('#schips button').forEach(b => b.onclick = () => { $('#sq').value = b.dataset.q; searchRun(); });
addEventListener('keydown', e => {
  if (e.key === 'Escape') { closeAll(); ovClose('mmenu'); ovClose('search'); amenu(false); }
  if (e.key === '/' && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) { e.preventDefault(); ovOpen('search'); }
});
$('#themeB').onclick = () => {
  const r = document.documentElement, dark = r.dataset.theme ? r.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
  r.dataset.theme = dark ? 'light' : 'dark'; store.set('vg_theme', r.dataset.theme); if ($('#chRev')) drawCharts();
};
{ const t = store.get('vg_theme', null); if (t) document.documentElement.dataset.theme = t; }

/* ------------------------------------------------------------ public handlers for inline markup */
window.VG = {
  go, toast, add, wish, cq, checkout, cart: cartOpen, loc: () => locModal(), signIn: a => signIn(a), signOut, pform, archive, copyCSV,
  shopLight: l => { F.light = l; F.c = 'All'; go('#shop'); },
  shopCat: c => { F.c = c; F.light = -1; go('#shop'); },
  biz: () => modal(`<div class="lab">${esc(BRAND)} for business</div><h3 class="mh">Request a proposal</h3><form id="bz" novalidate><label for="bz-c">Company</label><input id="bz-c" required><div class="g2"><div><label for="bz-e">Work email</label><input id="bz-e" type="email" value="${esc(S.user?.email || '')}" required></div><div><label for="bz-s">Team size</label><select id="bz-s"><option>20–50</option><option>50–200</option><option>200–1,000</option><option>1,000+</option></select></div></div><p class="err" id="bzerr"></p><button class="btn p wide" style="margin-top:10px">Send request</button></form>`) || ($('#bz').onsubmit = e => { e.preventDefault(); if (!$('#bz-c').value.trim() || !/\S+@\S+\.\S+/.test($('#bz-e').value)) { $('#bzerr').textContent = 'Add your company name and a work email.'; return; } closeAll(); toast('Request received. We reply within one working day.'); }),
  resetDemo: async () => { modal(`<h3 class="mh">Reset demo data?</h3><p class="muted">Products, orders and accounts go back to the sample data. Your cart is cleared.</p><div style="display:flex;gap:10px;margin-top:20px"><button class="btn d" id="rok">Reset</button><button class="btn s" data-cancel>Cancel</button></div>`); $('[data-cancel]').onclick = closeAll; $('#rok').onclick = async () => { await API.resetDemo(); S.cart = []; saveCart(); S.products = await API.listProducts(); await setUser(await API.getSession()); closeAll(); route(); toast('Demo data reset'); }; }
};

/* ------------------------------------------------------------ boot */
(async function boot() {
  header();
  $('#app').innerHTML = `<div class="wrap" style="padding-block:140px 60px"><div class="sk" style="height:60px;width:50%"></div><div class="grid" style="margin-top:40px">${skCards(4)}</div></div>`;
  try {
    if (API.mode === 'supabase' && !API.client) throw new Error('The Supabase library could not load');
    S.products = await API.listProducts();
  }
  catch (x) { splashOut(); $('#app').innerHTML = `<div class="gate"><div><div class="lab">Connection problem</div><h1>The shop couldn't load.</h1><p class="muted">${esc(x.message)}. Check SUPABASE_URL and SUPABASE_ANON_KEY in js/config.js, and that supabase/schema.sql has run.</p><button class="btn p" onclick="location.reload()">Try again</button></div></div>`; return; }
  S.cart = S.cart.filter(c => P(c.pid)); saveCart();
  try { await setUser(await API.getSession()); } catch (e) { console.warn(e); }
  API.onAuth(u => setTimeout(async () => { if ((u?.id || null) !== (S.user?.id || null)) { await setUser(u); route(true); } }, 0));
  try { await route(); } finally { splashOut(); }
})();
})();
