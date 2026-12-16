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
if (hasG) gsap.registerPlugin(...[window.ScrollTrigger, window.SplitText, window.Flip].filter(Boolean));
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
function ovOpen(id) { const o = $('#' + id); o.classList.add('on'); o.setAttribute('aria-hidden', 'false'); lock(true); if (anim) gsap.fromTo(o.querySelectorAll('.mnav a span,.sbox,.lab,.chipsr'), { yPercent: 100, opacity: 0 }, { yPercent: 0, opacity: 1, duration: .9, stagger: .05, ease: EASE, delay: .3 }); if (id === 'search') { searchRun(); setTimeout(() => $('#sq').focus(), 300); } }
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
    ${isAdmin() ? '<a href="#admin" role="menuitem">Admin console <span class="st admin">staff</span></a>' : ''}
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
  $('#af1').onsubmit = async e => { e.preventDefault(); err(); const b = e.submitter || $('#af1 .btn'); busy(b, 1, 'Sending'); try { email = $('#ae').value; await API.sendCode(email); $('#aem').textContent = email.trim(); $('#af1').hidden = true; $('#af2').hidden = false; startResend(); $('#otp0').focus(); if (anim) gsap.from('#af2', { y: 16, opacity: 0, duration: .6, ease: EASE }); } catch (x) { err(x.message); } busy(b, 0); };
  const boxes = $$('.otp input');
  boxes.forEach((b, i) => {
    b.oninput = () => { b.value = b.value.replace(/\D/g, '').slice(-1); if (b.value && i < 5) boxes[i + 1].focus(); if (boxes.every(x => x.value)) $('#af2').requestSubmit(); };
    b.onkeydown = e => { if (e.key === 'Backspace' && !b.value && i) boxes[i - 1].focus(); };
    b.onpaste = e => { const t = (e.clipboardData.getData('text') || '').replace(/\D/g, '').slice(0, 6); if (t.length) { e.preventDefault(); t.split('').forEach((c, k) => boxes[k] && (boxes[k].value = c)); boxes[Math.min(5, t.length)].focus(); if (t.length === 6) $('#af2').requestSubmit(); } };
  });
  $('#af2').onsubmit = async e => { e.preventDefault(); err(); const b = $('#af2 .btn'); busy(b, 1, 'Verifying'); try { const u = await API.verifyCode(email, boxes.map(x => x.value).join('')); clearInterval(resendT); await setUser(u); closeAll(); toast(`Signed in as ${esc(u.email)}`); const a = S.after; S.after = null; a ? a() : route(); } catch (x) { err(x.message); boxes.forEach(x => x.value = ''); boxes[0].focus(); if (anim) gsap.fromTo('.otp', { x: -8 }, { x: 0, duration: .5, ease: 'elastic.out(1,.3)' }); } busy(b, 0); };
  $('#aback').onclick = () => { $('#af2').hidden = true; $('#af1').hidden = false; err(); };
  $('#aresend').onclick = async () => { try { await API.sendCode(email); toast('New code sent'); startResend(); } catch (x) { err(x.message); } };
}
async function signOut() { await API.signOut(); await setUser(null); closeAll(); ovClose('mmenu'); toast('Signed out'); go('#home'); }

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
    if (anim) gsap.fromTo('#lmapw', { clipPath: 'inset(0 0 100% 0 round 16px)' }, { clipPath: 'inset(0 0 0% 0 round 16px)', duration: .8, ease: EASE, clearProps: 'clipPath' });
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
      if (anim) gsap.fromTo('#lform input', { boxShadow: `0 0 0 3px ${css('--leaf')}55` }, { boxShadow: '0 0 0 0px transparent', duration: 1.4, stagger: .05, ease: 'power2.out' });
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
    if (bad) { if (f[bad.field]) { mark(bad.field, 1, bad.message); f[bad.field].focus(); f[bad.field].scrollIntoView({ block: 'center', behavior: anim ? 'smooth' : 'auto' }); if (anim) gsap.fromTo(f[bad.field], { x: -6 }, { x: 0, duration: .5, ease: 'elastic.out(1,.3)' }); } return err(bad.message); }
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
  if (from && anim) {
    const r = from.getBoundingClientRect(), t = $('#cartB').getBoundingClientRect(), f = document.createElement('div');
    f.className = 'fly'; f.innerHTML = `<img src="${esc(img(p))}" alt="">`; document.body.append(f);
    gsap.set(f, { left: r.left + r.width / 2 - 36, top: r.top + r.height / 2 - 45, opacity: 0, scale: 1.4 });
    gsap.timeline({ onComplete: () => { f.remove(); gsap.fromTo('#cb', { scale: 1.5 }, { scale: 1, duration: .6, ease: 'back.out(3)' }); } })
      .to(f, { opacity: 1, scale: 1, duration: .3, ease: 'power2.out' })
      .to(f, { left: t.left + t.width / 2 - 36, top: t.top + t.height / 2 - 45, scale: .2, opacity: .3, duration: .8, ease: 'power3.inOut' });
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
  if (anim) gsap.from('#cl .ci', { x: 30, opacity: 0, stagger: .05, duration: .7, delay: .2, ease: EASE });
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
        modal(`<div style="text-align:center;display:grid;gap:10px;justify-items:center"><svg viewBox="0 0 80 80" width="84" aria-hidden="true"><circle cx="40" cy="40" r="36" fill="none" stroke="var(--leaf)" stroke-width="3" pathLength="1" class="ck" style="stroke-dasharray:1;stroke-dashoffset:${anim ? 1 : 0}"/><path d="M24 41l11 11 21-23" fill="none" stroke="var(--leaf)" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" pathLength="1" class="ck" style="stroke-dasharray:1;stroke-dashoffset:${anim ? 1 : 0}"/></svg>
         <h3 class="mh">Order placed</h3><p class="muted"><span class="mono">${esc(code)}</span> · ${inr(sub + ship)}<br>Arriving around ${eta(a.pincode)}. We'll email updates to ${esc(S.user.email)}.</p><button class="btn p" onclick="VG.go('#account-orders')">Track order <span class="ar">→</span></button></div>`);
        if (anim) gsap.to('.ck', { strokeDashoffset: 0, duration: .8, stagger: .3, ease: 'power2.inOut', delay: .2 });
      }, 450);
    } catch (x) { err(x.message); }
    busy(b, 0);
  };
}

/* ------------------------------------------------------------ wishlist */
async function wish(pid, el) {
  if (!S.user) { toast('Sign in to save plants'); signIn(() => wish(pid)); return; }
  const on = !S.wish.has(pid); on ? S.wish.add(pid) : S.wish.delete(pid); badges();
  $$(`.hrt[data-p="${pid}"]`).forEach(h => { h.classList.toggle('on', on); h.innerHTML = icon.heart(on); if (anim && on) gsap.fromTo(h, { scale: .6 }, { scale: 1, duration: .5, ease: 'back.out(3)' }); });
  try { await API.setWish(S.user.id, pid, on); toast(on ? 'Saved to your plants' : 'Removed from saved', img(P(pid))); }
  catch (x) { on ? S.wish.delete(pid) : S.wish.add(pid); badges(); toast('Could not update saved plants. ' + esc(x.message)); }
}

/* ------------------------------------------------------------ shared fragments */
const card = p => `<article class="card" data-flip-id="p${p.id}" tabindex="0" onclick="VG.go('#product-${p.id}')" onkeydown="if(event.key==='Enter')VG.go('#product-${p.id}')">
 <div class="ph">${p.stock < 1 ? '<span class="tg">Sold out</span>' : p.tag ? `<span class="tg">${esc(p.tag)}</span>` : ''}
 <button class="hrt ${S.wish.has(p.id) ? 'on' : ''}" data-p="${p.id}" aria-label="Save ${esc(p.name)}" onclick="event.stopPropagation();VG.wish(${p.id},this)">${icon.heart(S.wish.has(p.id))}</button>
 <img class="b1" src="${esc(img(p))}" alt="${esc(p.name)}" loading="lazy"><img class="b2" src="${esc(img2(p))}" alt="" loading="lazy">
 <button class="qa" ${p.stock < 1 ? 'disabled' : ''} onclick="event.stopPropagation();VG.add(${p.id},0,0,1,this.parentNode)">${p.stock < 1 ? 'Sold out' : 'Quick add · ' + inr(p.price)}</button></div>
 <div class="r"><h3>${esc(p.name)}</h3><span class="num">${inr(p.price)}</span></div><div class="latin">${esc(p.latin)}</div></article>`;
const skCards = n => Array.from({ length: n }, () => '<div><div class="sk" style="aspect-ratio:4/5"></div><div class="sk" style="height:18px;margin-top:14px;width:70%"></div></div>').join('');
const foot = () => `<footer><div class="wrap"><div class="cols"><div><h4 style="font:300 34px/1.05 var(--f-display);letter-spacing:-.03em">Monthly care notes from the greenhouse.</h4><form class="nl" onsubmit="event.preventDefault();this.reset();VG.toast('Subscribed. The first note arrives on the 1st.')"><input id="nl-e" type="email" required placeholder="Your email" aria-label="Email"><button>Subscribe →</button></form></div>
 <div><h4>Shop</h4><a href="#shop">All plants</a><a href="#finder">Plant finder</a></div><div><h4>Account</h4><a href="#account-orders">Orders</a><a href="#account-saved">Saved plants</a><a href="#account-profile">Profile</a></div><div><h4>Help</h4><a href="#home">Delivery & returns</a><a href="#home">Plant care</a></div></div>
 <div class="big">${MARK(0, 'fmg')}<span>${esc(BRAND)}</span></div><div class="mono" style="margin-top:20px;opacity:.55">© ${new Date().getFullYear()} ${esc(BRAND)} · Photography from Unsplash</div></div></footer>`;

/* ------------------------------------------------------------ views: storefront */
/* brand mark: a leaf whose midrib is the shared stem of J and K; the side veins are the K's arms */
const MARK = (s, id) => `<svg class="mk" viewBox="0 0 48 48" ${s ? `width="${s}" height="${s}"` : ''} aria-hidden="true"><defs><linearGradient id="${id}" x1=".85" y1="0" x2=".2" y2="1"><stop offset="0" stop-color="#7FCB93"/><stop offset=".45" stop-color="#2E8656"/><stop offset="1" stop-color="#0E3D27"/></linearGradient></defs><g class="mk-leaf"><path d="M28.5 2C39.5 9.5 44 21.5 40 32.5 37.3 40 31.2 45 24 45 16.6 45 10.4 40.2 8.3 32.4 5.2 20.6 13 8.2 28.5 2Z" fill="url(#${id})"/><path d="M28.5 2C13 8.2 5.2 20.6 8.3 32.4 10.4 40.2 16.6 45 24 45Z" fill="#fff" opacity=".09"/><g fill="none" stroke="#F4F8EF" stroke-width="2.9" stroke-linecap="round" stroke-linejoin="round"><path d="M27 8.5C25 14.5 24 20 24 26.5v3.8c0 3.6-2.4 5.9-5.6 5.9-3 0-5-2-5-4.9"/><path d="M24.4 25.2 33.4 15.6"/><path d="M28.3 21.6 35 31.2"/></g></g></svg>`;
const ROT = ['low-light bedrooms', 'sunny balconies', 'busy work desks', 'homes with pets', 'first-time plant parents'];
const SEAL = id => `<svg class="seal" viewBox="0 0 120 120" aria-hidden="true" data-depth="22"><defs><path id="${id}" d="M60 60m-45 0a45 45 0 1 1 90 0a45 45 0 1 1-90 0"/></defs><circle cx="60" cy="60" r="58"/><g class="ring"><text><textPath href="#${id}" textLength="276" lengthAdjust="spacing">GREENHOUSE-GROWN · HAND-PACKED · INDIA · </textPath></text></g><g transform="translate(40 40)">${MARK(40, id + 'g')}</g></svg>`;
/* soft light motes drifting up through the greenhouse air */
const MOTES = n => Array.from({ length: n }, (_, k) => `<i class="mote" style="--x:${(k * 37 + 11) % 100}%;--d:${9 + (k * 7) % 9}s;--dl:-${(k * 13) % 17}s;--s:${2 + (k * 5) % 4}px"></i>`).join('');
const featured = () => [...S.products].filter(p => p.stock > 0 && p.image_url).sort((a, b) => b.rating - a.rating || b.stock - a.stock).slice(0, 4);
const pcInner = p => `<span class="pc-im"><img src="${esc(img(p))}" alt=""></span><span class="pc-tx"><span class="lab">${esc(p.tag || 'Top rated')} · ★ ${p.rating}</span><b>${esc(p.name)}</b><span class="latin">${esc(p.latin)}</span><span class="pc-pr"><b class="num">${inr(p.price)}</b>${p.mrp > p.price ? `<s>${inr(p.mrp)}</s><em>−${Math.round((1 - p.price / p.mrp) * 100)}%</em>` : ''}</span></span>`;
function heroHTML() {
  const l = S.loc, when = eta(l?.pincode), n = S.products.filter(p => p.stock > 0).length;
  return `<section class="ed" id="hx">
   <img class="ed-bg" src="img/p29.jpg" alt="A bright living room filled with potted plants" fetchpriority="high">
   <div class="wrap ed-in">
    <p class="ed-k">Plant nursery · Delivering across India</p>
    <h1 class="ed-h">Healthy plants, grown by us and delivered to your door.</h1>
    <p class="ed-p">Every plant spends eight weeks in our greenhouse before it ships, and each one comes with a 15-day replacement guarantee.</p>
    <div class="ed-cta"><a class="btn l" href="#shop">Shop all ${n} plants <span class="ar">→</span></a><a class="ed-link" href="#finder">Not sure what to pick? Try the plant finder</a></div>
    <button class="ed-loc" onclick="VG.loc()">${icon.pin}<span>${l?.pincode ? `Delivering to <b>${esc(l.area || l.city || '')} ${esc(l.pincode)}</b>${when ? ' · arrives ' + when : ''}` : 'Add your pincode to see the delivery date'}</span><u>${l?.pincode ? 'Change' : 'Add'}</u></button>
   </div>
  </section>`;
}
function heroInit() {}
function home() {
  const bench = [...S.products].sort((a, b) => b.rating - a.rating || b.stock - a.stock).slice(0, 7);
  const byLight = i => S.products.filter(p => p.light_level === i).length;
  return `${heroHTML()}

  <section class="vals" aria-label="Why ${esc(BRAND)}"><div class="wrap vals-in" data-stagger>${[
    ['<path d="M4 20h16M6 20V9l6-5 6 5v11M10 20v-5h4v5"/>', 'Grown 8 weeks under glass', 'Rooted and hardened before it ships'],
    ['<path d="M3 7h11v9H3zM14 10h4l3 3v3h-7"/><circle cx="7" cy="18" r="2"/><circle cx="17" cy="18" r="2"/>', 'Dispatched within 24 hours', 'Ventilated, plastic-free crate'],
    ['<path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6l-8-3Z"/><path d="m9 12 2 2 4-4"/>', '15-day plant guarantee', 'Damaged or declining? We replace it'],
    ['<rect x="3" y="6" width="18" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/><path d="M6 9v.01M18 15v.01"/>', 'Cash on delivery', 'Pay when the courier arrives']
  ].map(([d, t, s]) => `<div class="val"><span class="ic"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg></span><div><b>${t}</b><span>${s}</span></div></div>`).join('')}</div></section>

  <section class="sec" id="introSec"><div class="wrap"><div class="lab" style="margin-bottom:28px">Our practice</div>
   <p class="intro" id="intro">${'Every plant spends at least eight weeks acclimatising in our greenhouse before it ships, so it arrives rooted, hardened to indoor light and ready to put out new leaves in your home.'.split(' ').map(w => `<span class="w">${w}</span>`).join(' ')}</p></div></section>

  <div class="marq" aria-hidden="true"><div class="t">${[0, 1].map(() => `<span>Monstera <img src="img/p1.jpg" alt=""> <i>Calathea</i> <img src="img/p22.jpg" alt=""> Orchids <img src="img/p26.jpg" alt=""> <i>Succulents</i> <img src="img/p25.jpg" alt=""></span>`).join('')}</div></div>

  <section class="sec"><div class="wrap"><div class="sh"><h2 data-split>Shop by room</h2><p class="muted" style="max-width:340px">Each set is matched to the light that room usually gets.</p></div>
   <div class="rooms" data-stagger>${[[29, 'Living room', '2,000–8,000 lux', 2], [30, 'Bedroom', '500–3,000 lux', 0], [28, 'Home office', '1,000–5,000 lux', 1]].map(([im, n, l, lv]) => `<button class="room" onclick="VG.shopLight(${lv})"><img src="img/p${im}.jpg" alt="${n} with plants" loading="lazy"><div><div><div class="mono" style="opacity:.75">${l}</div><h3>${n}</h3></div><span class="mono">${byLight(lv)} plants →</span></div></button>`).join('')}</div></div></section>

  <section class="hz" id="hz"><div class="track" id="track"><div class="head"><div class="lab light">On the bench this week</div><h2 style="margin:20px 0">Top <b>rated</b></h2><p style="opacity:.65;max-width:340px">The plants with the highest ratings and steady stock. Keep scrolling to move along the bench.</p></div>
   ${bench.map(p => `<button class="slide" onclick="VG.go('#product-${p.id}')"><div class="ph"><img src="${esc(img(p))}" alt="${esc(p.name)}" loading="lazy"></div><div class="r"><h3>${esc(p.name)}</h3><span class="mono num">${inr(p.price)}</span></div><div class="latin">${esc(p.latin)} · ★ ${p.rating}</div></button>`).join('')}
   <div class="head"><a class="btn l" href="#shop">See all ${S.products.length} plants <span class="ar">→</span></a></div></div></section>

  <section class="sec"><div class="wrap"><div class="sh"><h2 data-split>How it reaches you</h2></div>
   <div class="steps" data-stagger>${[[15, '01', 'Grown under glass', 'Eight weeks in our greenhouse at 24–28 °C, so roots fill the pot before it moves.'], [5, '02', 'Packed to travel', 'Ventilated, plastic-free crate. Dispatched within 24 hours of your order.'], [28, '03', 'Guaranteed for 15 days', 'If it arrives damaged or declines, send a photo and we replace it.']].map(([im, n, t, d]) => `<div class="step"><div class="ph"><img src="img/p${im}.jpg" alt="" loading="lazy"></div><div><div class="lab">Step ${n}</div><h3>${t}</h3><p class="muted">${d}</p></div></div>`).join('')}</div></div></section>

  <section class="sec" id="finderSec" style="padding-top:0"><div class="wrap"><div class="finder" data-reveal-box>
   <div class="q"><div class="lab">Plant finder</div><h2>Tell us about your space.</h2>
    <div><div class="lab" style="margin-bottom:10px">Light near the spot</div><div class="seg" data-k="light">${LIGHT.map((t, i) => `<button class="${i == FQ.light ? 'on' : ''}" data-v="${i}">${t}</button>`).join('')}</div></div>
    <div><div class="lab" style="margin-bottom:10px">Pets at home</div><div class="seg" data-k="pet"><button data-v="0" class="${FQ.pet ? '' : 'on'}">No pets</button><button data-v="1" class="${FQ.pet ? 'on' : ''}">Cats or dogs</button></div></div>
    <div><div class="lab" style="margin-bottom:10px">Time for care</div><div class="seg" data-k="care">${['Forgetful', 'Weekly routine', 'Plant parent'].map((t, i) => `<button data-v="${i}" class="${i == FQ.care ? 'on' : ''}">${t}</button>`).join('')}</div></div>
    <p class="muted" style="font-size:14px" id="fwhy"></p></div>
   <div class="res" id="fres"></div></div></div></section>

  <section class="sec" style="padding-top:0"><div class="wrap"><div class="sh"><h2 data-split>New on the shelf</h2><a class="btn s sm" href="#shop">Shop all <span class="ar">→</span></a></div>
   <div class="grid" data-stagger>${[...S.products].sort((a, b) => b.id - a.id).slice(0, 4).map(card).join('')}</div></div></section>

  <section style="position:relative;height:min(80vh,760px);min-height:520px;overflow:hidden;color:var(--on-deep);background:var(--deep)" id="cta"><div style="position:absolute;inset:-12% 0" id="ctabg"><img src="img/p29.jpg" alt="" style="filter:brightness(.36)" loading="lazy"></div>
   <div class="wrap" style="position:relative;height:100%;display:flex;flex-direction:column;justify-content:center;gap:26px">
   <div class="lab light">${esc(BRAND)} for business</div><h2 style="font-size:clamp(46px,8vw,124px);font-weight:300;max-width:1000px" data-split>Offices that <b style="font-weight:700">breathe.</b></h2>
   <p style="max-width:480px;opacity:.8">Plant design, installation and monthly care visits for teams of 20 to 2,000 people.</p>
   <div><button class="btn l" onclick="VG.biz()">Request a proposal <span class="ar">→</span></button></div></div></section>
  ${foot()}`;
}
const FQ = { light: 1, pet: 0, care: 0 };
function finder() {
  const r = $('#fres'); if (!r || !S.products.length) return;
  const sc = S.products.filter(p => p.stock > 0).map(p => { let s = p.light_level == FQ.light ? 3 : Math.abs(p.light_level - FQ.light) == 1 ? 1 : -1; if (FQ.pet && !p.pet_safe) s -= 10; s += p.care_level <= FQ.care ? 2 : -2; return { p, s }; }).sort((a, b) => b.s - a.s || b.p.rating - a.p.rating);
  const top = sc[0].p, pct = Math.max(55, Math.min(98, 68 + sc[0].s * 5));
  $('#fwhy').textContent = `Also suits you: ${sc.slice(1, 3).map(x => x.p.name).join(' and ')}.`;
  const html = `<img src="${esc(img(top))}" alt="${esc(top.name)}"><div class="lbl"><div><div class="match">${pct}% match · ${top.pet_safe ? 'pet safe' : 'keep from pets'}</div><h3 style="font-size:28px;font-weight:600">${esc(top.name)}</h3><div class="latin">${esc(top.latin)} · ${esc(top.lux)} lux · ${top.water_ml} ml/week</div></div><a class="btn p sm" href="#product-${top.id}">View plant →</a></div>`;
  if (anim && r.innerHTML) gsap.to(r.children, { opacity: 0, duration: .25, onComplete: () => { r.innerHTML = html; gsap.from(r.querySelector('img'), { scale: 1.08, opacity: 0, duration: .9, ease: EASE }); gsap.from(r.querySelector('.lbl'), { y: 24, opacity: 0, duration: .7, delay: .1, ease: EASE }); } });
  else r.innerHTML = html;
}
const F = { q: '', c: 'All', light: -1, max: 1500, sort: 'pop' };
function shop() {
  const cats = ['All', ...new Set(S.products.map(p => p.category))];
  const ready = S.products.filter(p => p.stock > 0).length, trio = featured().slice(0, 3);
  return `<section class="xb" id="xb">
   <div class="hx-bg" id="xbg"><img src="img/p16.jpg" alt="" fetchpriority="high"><i class="hx-glow"></i><i class="hx-grid"></i><span class="motes" aria-hidden="true">${MOTES(10)}</span></div>
   <div class="wrap xb-in">
    <div class="xb-copy">
     <div class="hx-eye" data-fade><span class="live"></span>${ready} plants ready to ship · Dispatched in 24h</div>
     <h1 class="xb-h" data-split>The greenhouse <em>shop.</em></h1>
     <p class="hx-p" data-fade>Every plant here has spent eight weeks under glass. Filter by light, pets or price, and see your delivery date before you buy.</p>
     <label class="xb-search" data-fade><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg><input id="fq" type="search" placeholder="Search by name or Latin name" value="${esc(F.q)}" aria-label="Search plants" autocomplete="off"></label>
    </div>
    ${trio.length ? `<div class="xb-trio" aria-label="Top rated plants">${trio.map((p, k) => `<a class="xb-a" href="#product-${p.id}" style="--k:${k}"><span class="xb-ph"><img src="${esc(img(p))}" alt="${esc(p.name)}"><span class="arch-frame" aria-hidden="true"></span></span><span class="xb-tag"><b>${esc(p.name)}</b><span class="mono">${inr(p.price)} · ★ ${p.rating}</span></span></a>`).join('')}</div>` : ''}
   </div>
   <div class="wrap hx-rail"><span class="lab light">Category</span><div class="hx-cats" id="fcat">${cats.map(c => `<button class="fc ${F.c == c ? 'on' : ''}" data-c="${esc(c)}"><span>${esc(c)}</span><sup>${c == 'All' ? S.products.length : S.products.filter(p => p.category == c).length}</sup></button>`).join('')}</div><span class="mono xb-free">Free delivery over ${inr(FREE_MIN)}</span></div>
  </section>
  <div class="wrap shop"><aside class="filters"><div class="lab" style="color:var(--ink)">Refine</div>
   <h4 class="lab">Light</h4><div class="fl" id="flight">${['Any', ...LIGHT].map((t, i) => `<button class="fc ${F.light == i - 1 ? 'on' : ''}" data-l="${i - 1}"><span>${t}</span></button>`).join('')}</div>
   <h4 class="lab">Max price · <span id="mx" class="num">${inr(F.max)}</span></h4><input id="fmx" type="range" min="200" max="1500" step="50" value="${F.max}" aria-label="Maximum price">
   <h4 class="lab">Sort</h4><select id="fs">${[['pop', 'Most popular'], ['lo', 'Price: low to high'], ['hi', 'Price: high to low'], ['r', 'Top rated'], ['new', 'Newest']].map(([v, t]) => `<option value="${v}" ${F.sort == v ? 'selected' : ''}>${t}</option>`).join('')}</select>
  </aside><div style="min-width:0"><div class="ph-row mono muted" style="margin-bottom:24px"><span id="cnt"></span><button class="linkish" onclick="document.getElementById('xb').scrollIntoView({behavior:'smooth'})">Back to search</button></div><div class="grid" id="list">${skCards(6)}</div></div></div>${foot()}`;
}
function list(first) {
  const el = $('#list'); if (!el) return;
  const q = F.q.toLowerCase();
  let l = S.products.filter(p => (p.name + ' ' + p.latin + ' ' + p.category).toLowerCase().includes(q) && (F.c == 'All' || p.category == F.c) && (F.light < 0 || p.light_level == F.light) && p.price <= F.max);
  l.sort((a, b) => F.sort == 'lo' ? a.price - b.price : F.sort == 'hi' ? b.price - a.price : F.sort == 'r' ? b.rating - a.rating : F.sort == 'new' ? b.id - a.id : (b.stock > 0) - (a.stock > 0) || b.rating * 100 + b.stock - (a.rating * 100 + a.stock));
  const state = !first && anim && window.Flip && el.querySelector('.card') ? Flip.getState('#list .card') : null;
  el.innerHTML = l.length ? l.map(card).join('') : '<div class="empty">No plants match these filters. Try a higher price limit or another category.</div>';
  $('#cnt').textContent = `${l.length} of ${S.products.length} plants`;
  if (state) Flip.from(state, { targets: '#list .card', duration: .7, ease: 'power3.inOut', stagger: .02, absolute: true, onEnter: e => gsap.fromTo(e, { opacity: 0, y: 30 }, { opacity: 1, y: 0, duration: .7, ease: EASE }), onLeave: e => gsap.to(e, { opacity: 0, duration: .3 }) });
  else if (anim) gsap.from(el.children, { y: 40, opacity: 0, duration: .9, stagger: .05, ease: EASE });
}
let O = {};
function product(id) {
  const p = P(id);
  if (!p) return `<div class="gate"><div><div class="lab">Not found</div><h1>That plant isn't in the shop.</h1><p class="muted">It may have been archived or the link is wrong.</p><a class="btn p" href="#shop">Browse plants</a></div></div>`;
  const al = [img(p), ...(p.gallery || [])].filter((v, i, a) => v && a.indexOf(v) == i).slice(0, 4);
  O = { pid: p.id, size: 0, pot: 0, qty: 1, al };
  const related = [...S.products.filter(x => x.id != p.id && x.category == p.category), ...S.products.filter(x => x.id != p.id && x.category != p.category)].slice(0, 4);
  return `<section class="px" id="px">
  <div class="hx-bg" id="pxbg"><img src="img/p21.jpg" alt=""><i class="hx-glow"></i><i class="hx-grid"></i><span class="motes" aria-hidden="true">${MOTES(10)}</span></div>
  <div class="wrap"><div class="pd">
   <div class="px-stage" id="pstage"><div class="gal">${al.length > 1 ? `<div class="thumbs">${al.map((u, i) => `<button class="${i ? '' : 'on'}" aria-label="Photo ${i + 1}" data-i="${i}"><img src="${esc(u)}" alt=""></button>`).join('')}</div>` : '<div></div>'}
    <div class="px-arch" id="mph"><img id="mimg" src="${esc(al[0])}" alt="${esc(p.name)}"><span class="arch-frame thin" aria-hidden="true"></span><span class="arch-shine"></span></div></div>
    ${SEAL('psealp')}
    <div class="hfc px-c1"><span class="lab">${esc(p.tag || 'Customer rating')}</span><b>★ ${p.rating}</b><span class="mono">${p.pet_safe ? 'Pet safe' : 'Keep from pets'} · ${CARE[p.care_level]} care</span></div>
    <div class="hfc px-c2"><span class="apin"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6l-8-3Z"/><path d="m9 12 2 2 4-4"/></svg></span><span><span class="lab">15-day guarantee</span><b>Grown 8 weeks under glass</b></span></div>
   </div>
   <div style="min-width:0" class="px-info"><div class="lab" data-fade><a href="#shop">Shop</a> / ${esc(p.category)} / SKU ${PREFIX}${String(p.id).padStart(4, '0')}</div>
   <h1 style="margin-top:16px" data-split>${esc(p.name)}</h1>
   <div class="latin" style="font-size:22px;margin-top:6px" data-fade>${esc(p.latin)}</div>
   <div data-fade style="margin-top:14px;font-size:14px;display:flex;gap:14px;flex-wrap:wrap"><span><span style="color:var(--bloom)">★</span> ${p.rating} rating</span><span class="mono" style="color:${p.stock < 1 ? 'var(--bad)' : p.stock < 20 ? 'var(--warn)' : 'var(--ok)'}">● ${p.stock < 1 ? 'Sold out' : p.stock < 20 ? 'Only ' + p.stock + ' left' : 'In stock · ships in 24h'}</span></div>
   <div class="price" data-fade><b id="pp" class="num">${inr(p.price)}</b><s id="pm" class="num">${inr(p.mrp)}</s><span class="off" id="po"></span></div>
   <p class="muted" style="max-width:56ch" data-fade>${esc(p.description)}</p>
   <div class="opt" data-fade><div class="lab">Size</div><div class="chips" id="sz"></div></div>
   <div class="opt" data-fade><div class="lab">Planter · <span id="pn" style="color:var(--ink);letter-spacing:0;text-transform:none;font-family:var(--f-body);font-size:14px"></span></div><div style="display:flex;gap:12px" id="pt"></div></div>
   <div style="display:flex;gap:10px;margin-top:28px;flex-wrap:wrap" data-fade><div class="qty"><button aria-label="Fewer" id="qm">−</button><span id="q">1</span><button aria-label="More" id="qp">+</button></div>
    <button class="btn p" style="flex:1;min-width:200px" id="addB" ${p.stock < 1 ? 'disabled' : ''}>${p.stock < 1 ? 'Sold out' : 'Add to cart <span class="ar">→</span>'}</button>
    <button class="btn s hrt ${S.wish.has(p.id) ? 'on' : ''}" data-p="${p.id}" style="width:50px;padding:0" aria-label="Save" onclick="VG.wish(${p.id},this)">${icon.heart(S.wish.has(p.id))}</button></div>
   <div class="note locmap" data-fade><span class="pin">${icon.pin}</span><div style="flex:1">${S.loc?.pincode && eta(S.loc.pincode) ? `Delivering to <b>${esc(S.loc.city || S.loc.pincode)} ${esc(S.loc.pincode)}</b> · arrives by <b>${eta(S.loc.pincode)}</b>` : 'Set your location to see the delivery date.'}</div><button class="linkish" onclick="VG.loc()">${S.loc ? 'Change' : 'Set location'}</button></div>
  </div></div></div></section>
  <div class="wrap"><section class="pcare"><div class="sh"><h2 data-split>Care profile</h2><p class="muted" style="max-width:360px">What ${esc(p.name)} needs to keep growing after it reaches you.</p></div><div class="pcare-g">
   <div class="specs" data-stagger>${[['Light', p.lux + ' lux', [30, 60, 90][p.light_level]], ['Water', p.water_ml + ' ml / wk', Math.min(95, p.water_ml / 6)], ['Care', CARE[p.care_level], [30, 60, 90][p.care_level]], ['Pets', p.pet_safe ? 'Pet safe' : 'Keep away', p.pet_safe ? 95 : 20]].map(([a, t, w]) => `<div><div class="lab">${a}</div><b>${esc(t)}</b><div class="gauge"><i data-w="${w}%"></i></div></div>`).join('')}</div>
   <div class="acc"><details open><summary>In the box</summary><p>One ${esc(p.name)} in your chosen size and planter, potted in organic coco-peat mix, plus a printed care card.</p></details><details><summary>Delivery and returns</summary><p>Dispatched within 24 hours in a ventilated, plastic-free crate. Arrives in 3–7 days. If it arrives damaged, send a photo within 15 days for a free replacement.</p></details><details><summary>Care guide</summary><p>Water ${p.water_ml} ml when the top 3 cm of soil is dry. Keep it in ${esc(p.lux)} lux, roughly ${['a few metres from a window', 'near a bright window with filtered sun', 'beside a south or west window'][p.light_level]}. Feed every six weeks from March to September.</p></details></div>
  </div></section>
  <section style="padding-block:30px 120px"><div class="sh"><h2 data-split>Pairs well with</h2></div><div class="grid" data-stagger>${related.map(card).join('')}</div></section></div>${foot()}`;
}
function opt() {
  const p = P(O.pid); if (!p) return;
  const x = SIZES[O.size].x + POTS[O.pot].x, pr = p.price + x, m = p.mrp + x;
  $('#sz').innerHTML = SIZES.map((s, i) => `<button class="chip ${i == O.size ? 'on' : ''}" data-i="${i}">${s.n}<small>${s.d}${s.x ? ' · +' + inr(s.x) : ''}</small></button>`).join('');
  $('#pt').innerHTML = POTS.map((t, i) => `<button class="pot ${i == O.pot ? 'on' : ''}" style="background:${t.c}" title="${t.n}" aria-label="${t.n}" data-i="${i}"></button>`).join('');
  $('#pn').textContent = POTS[O.pot].n + (POTS[O.pot].x ? ' (+' + inr(POTS[O.pot].x) + ')' : '');
  tween($('#pp'), pr); $('#pm').textContent = inr(m); $('#po').textContent = Math.round((1 - pr / m) * 100) + '% OFF'; $('#q').textContent = O.qty;
  $$('#sz .chip').forEach(b => b.onclick = () => { O.size = +b.dataset.i; opt(); });
  $$('#pt .pot').forEach(b => b.onclick = () => { O.pot = +b.dataset.i; opt(); });
}
function tween(el, to) { if (!el) return; const from = +(el.dataset.v || to); el.dataset.v = to; if (!anim || from === to) { el.textContent = inr(to); return; } const o = { v: from }; gsap.to(o, { v: to, duration: .7, ease: 'power3.out', onUpdate: () => el.textContent = inr(o.v) }); }

/* ------------------------------------------------------------ views: account */
const track = st => { if (st === 'Cancelled') return '<div class="note" style="margin-top:14px">This order was cancelled. Any payment is refunded within 5–7 working days.</div>'; const s = { Processing: 1, Packed: 2, Shipped: 3, Delivered: 4 }[st] || 1; return `<div class="timeline"><div class="fill" data-w="${(s - 1) / 3 * 75}%"></div>${['Ordered', 'Packed', 'Shipped', 'Delivered'].map((t, i) => `<div class="tl ${i < s ? 'on' : ''} ${i == s - 1 && s < 4 ? 'cur' : ''}"><i>${i < s ? '✓' : i + 1}</i>${t}</div>`).join('')}</div>`; };
const dash = (base, nav, tab, extra = '') => `<div class="dash"><aside class="side"><div class="lab">${base == 'admin' ? 'Admin console' : 'My account'}</div>${nav.map(([k, t, n]) => `<a href="#${base}-${k}" class="${k == tab ? 'on' : ''}"><span>${t}</span>${n != null ? `<span class="mono" data-n="${k}">${n}</span>` : ''}</a>`).join('')}<div class="foot">${extra}<button onclick="VG.signOut()"><span>Sign out</span><span class="mono">${esc(S.user?.email || '')}</span></button></div></aside><div class="main" id="dbody">${'<div class="sk" style="height:200px"></div><div class="kpis">' + '<div class="sk" style="height:110px"></div>'.repeat(4) + '</div><div class="sk" style="height:320px"></div>'}</div></div>`;
const gate = what => `<div class="gate"><div><div class="lab">${what === 'admin' ? 'Admin console' : 'My account'}</div><h1>Sign in to continue.</h1><p class="muted">${what === 'admin' ? 'The admin console is open to staff accounts only.' : 'See your orders, saved plants and delivery details.'}</p><button class="btn p" onclick="VG.signIn()">Sign in with email</button></div></div>`;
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
let A = { orders: [], customers: [], products: [], ofilter: 'All', oq: '' };
async function mountAdmin(tab) {
  tab = ['dashboard', 'orders', 'products', 'customers'].includes(tab) ? tab : 'dashboard';
  try {
    [A.orders, A.customers, A.products] = await Promise.all([API.listOrders(), API.listCustomers(), API.listProducts(true)]);
  } catch (x) { $('#dbody').innerHTML = `<div class="panel"><h3>Could not load admin data</h3><p class="muted" style="margin-top:6px">${esc(x.message)}. Check that your account has the admin role and that schema.sql ran.</p></div>`; return; }
  const set = (k, v) => { const n = $(`[data-n="${k}"]`); if (n) n.textContent = v; };
  set('orders', A.orders.filter(o => o.status === 'Processing').length + ' new'); set('customers', A.customers.length); set('products', A.products.length);
  ({ dashboard: adDash, orders: adOrders, products: adProducts, customers: adCustomers })[tab]();
  S.unsub = API.subscribeOrders(ev => onOrderEvent(ev, tab));
}
async function onOrderEvent(ev, tab) {
  const o = ev.new; if (!o) return;
  if (ev.eventType === 'INSERT') toast(`New order ${esc(o.code)} · ${inr(o.total)}`);
  const f = $('#feed'); if (f) { f.querySelector('.muted.empty')?.remove(); const d = document.createElement('div'); d.innerHTML = `<span>${ev.eventType === 'INSERT' ? 'New order' : 'Updated'} <b class="mono">${esc(o.code)}</b> · ${esc(o.city || '')} · ${esc(o.status)}</span><span class="mono muted">now</span>`; f.prepend(d); if (anim) gsap.from(d, { height: 0, opacity: 0, paddingBlock: 0, duration: .6, ease: EASE }); while (f.children.length > 6) f.lastChild.remove(); }
  if (tab === 'orders' && ev.eventType === 'INSERT') { A.orders = await API.listOrders(); renderOrders(o.id); }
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
function adOrders() {
  $('#dbody').innerHTML = `<div class="ph-row"><h1 data-split>Orders</h1><button class="btn s sm" onclick="VG.copyCSV()">Copy as CSV</button></div>
   <div class="panel"><div class="filterbar"><div class="seg" id="ofil">${['All', ...STATUSES].map(s => `<button class="${A.ofilter == s ? 'on' : ''}" data-s="${s}">${s} <span class="mono">${s == 'All' ? A.orders.length : A.orders.filter(o => o.status == s).length}</span></button>`).join('')}</div><input id="oq" placeholder="Search order, customer or city" style="max-width:280px;margin-left:auto" value="${esc(A.oq)}"></div><div class="tw" id="ot" style="margin-top:16px"></div></div>`;
  $$('#ofil button').forEach(b => b.onclick = () => { A.ofilter = b.dataset.s; $$('#ofil button').forEach(x => x.classList.toggle('on', x == b)); renderOrders(); });
  $('#oq').oninput = e => { A.oq = e.target.value; renderOrders(); };
  renderOrders();
}
function renderOrders(flashId) {
  const q = A.oq.toLowerCase(), l = A.orders.filter(o => (A.ofilter == 'All' || o.status == A.ofilter) && (o.code + ' ' + o.customer + ' ' + o.city).toLowerCase().includes(q));
  const t = $('#ot'); if (!t) return; t.innerHTML = otable(l.slice(0, 200), true) + (l.length > 200 ? `<p class="mono muted" style="margin-top:10px">Showing 200 of ${l.length}. Narrow the search to see more.</p>` : '');
  if (flashId) t.querySelector(`tr[data-o="${flashId}"]`)?.classList.add('flash');
  $$('#ot select').forEach(s => { s.onclick = e => e.stopPropagation(); s.onchange = async () => { const o = A.orders.find(x => x.id == s.dataset.s), prev = o.status; o.status = s.value; try { await API.setOrderStatus(o.id, s.value); toast(`${esc(o.code)} marked ${s.value}`); } catch (x) { o.status = prev; s.value = prev; toast('Could not update: ' + esc(x.message)); } }; });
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
  if (anim) gsap.from('#sres>*', { y: 24, opacity: 0, stagger: .03, duration: .6, ease: EASE });
}

/* ------------------------------------------------------------ motion */
function killMotion() {
  if (window.ScrollTrigger) ScrollTrigger.getAll().forEach(t => t.kill());
  S.splits.forEach(s => s.revert()); S.splits = [];
  S.hk.forEach(k => k.kill()); S.hk = [];
  S.charts.forEach(c => c.destroy()); S.charts = [];
  if (S.unsub) { S.unsub(); S.unsub = null; }
}
/* library-free motion: elements fade/slide in once, when they scroll into view */
let io = null;
function reveal(ws) {
  io?.disconnect();
  const items = [...$$('[data-split],[data-fade]'), ...$$('[data-stagger]').flatMap(g => [...g.children].map((c, k) => (c.style.setProperty('--d', Math.min(k, 8) * 70 + 'ms'), c)))];
  if (reduce || !('IntersectionObserver' in window)) { ws.forEach(e => e.style.width = e.dataset.w); return; }
  items.forEach(el => el.classList.add('rv'));
  ws.forEach(e => e.classList.add('rvw'));
  io = new IntersectionObserver(es => es.forEach(e => { if (!e.isIntersecting) return; const t = e.target; t.classList.add('in'); if (t.dataset.w) t.style.width = t.dataset.w; io.unobserve(t); }), { rootMargin: '0px 0px -8% 0px' });
  [...items, ...ws].forEach(el => io.observe(el));
}
function motion(a) {
  const ws = $$('[data-w]');
  if (!anim) { $$('#intro .w').forEach(w => w.style.color = 'var(--ink)'); reveal(ws); return; }
  const ST = (trigger, o = {}) => ({ trigger, start: 'top 90%', ...o });
  $$('[data-split]').forEach(h => {
    if (h.dataset.done) return; h.dataset.done = 1;
    const inHero = !!h.closest('.hero,.hx,.xb,.px');
    if (window.SplitText) { const s = SplitText.create(h, { type: 'lines', mask: 'lines', linesClass: 'sl' }); S.splits.push(s); gsap.from(s.lines, { yPercent: 105, duration: 1.1, stagger: .08, ease: EASE, delay: inHero ? .2 : 0, scrollTrigger: inHero ? undefined : ST(h, { start: 'top 94%' }) }); }
    else gsap.from(h, { y: 30, opacity: 0, duration: 1, ease: EASE, scrollTrigger: inHero ? undefined : ST(h) });
  });
  const fades = $$('[data-fade]'); if (fades.length) gsap.from(fades, { y: 18, opacity: 0, duration: .8, stagger: .05, ease: 'power3.out', delay: .25 });
  $$('[data-stagger]').forEach(g => gsap.from(g.children, { y: 40, opacity: 0, duration: .9, stagger: .07, ease: 'power3.out', scrollTrigger: ST(g) }));
  ws.forEach(e => gsap.to(e, { width: e.dataset.w, duration: 1.4, ease: EASE, scrollTrigger: ST(e, { start: 'top 98%' }) }));
  $$('[data-count]').forEach(e => { const to = +e.dataset.count, money = e.hasAttribute('data-inr'), o = { v: 0 }; gsap.to(o, { v: to, duration: 1.4, ease: 'power3.out', onUpdate: () => e.textContent = money ? inr(o.v) : Math.round(o.v).toLocaleString('en-IN') }); });
  if ($('#dbody')) gsap.from('#dbody > *', { y: 20, opacity: 0, duration: .7, stagger: .05, ease: 'power3.out' });
  // shop banner and product stage share the hero's greenhouse language
  const band = $('#xb,#px');
  if (band) {
    const bg = band.querySelector('.hx-bg');
    gsap.fromTo(bg.querySelector('img'), { scale: 1.2 }, { scale: 1.04, duration: 2.4, ease: EASE });
    gsap.to(bg, { yPercent: 12, ease: 'none', scrollTrigger: { trigger: band, start: 'top top', end: 'bottom top', scrub: true } });
  }
  if ($('.xb-trio')) {
    gsap.from('.xb-a', { yPercent: 18, opacity: 0, duration: 1.3, stagger: .12, ease: 'expo.out', delay: .2 });
    gsap.fromTo('.xb-ph', { clipPath: 'inset(100% 0% 0% 0% round 999px 999px 22px 22px)' }, { clipPath: 'inset(0% 0% 0% 0% round 999px 999px 22px 22px)', duration: 1.4, stagger: .12, ease: 'expo.inOut', delay: .15, clearProps: 'clipPath' });
    $$('.xb-a').forEach((c, k) => S.hk.push(gsap.to(c, { y: k % 2 ? 10 : -10, duration: 3.4 + k * .6, ease: 'sine.inOut', repeat: -1, yoyo: true, delay: 1.6 })));
  }
  if ($('#xb')) gsap.from('#fcat .fc', { y: 14, opacity: 0, stagger: .035, duration: .6, ease: 'power3.out', delay: .5 });
  if ($('#pstage')) {
    gsap.timeline({ delay: .15 })
      .fromTo('.px-arch', { clipPath: 'inset(100% 0% 0% 0% round 999px 999px 28px 28px)' }, { clipPath: 'inset(0% 0% 0% 0% round 999px 999px 28px 28px)', duration: 1.5, ease: 'expo.inOut', clearProps: 'clipPath' })
      .fromTo('#mimg', { scale: 1.3 }, { scale: 1, duration: 1.8, ease: EASE, clearProps: 'scale' }, '<.2')
      .from('#pstage .seal', { scale: 0, rotate: -120, transformOrigin: '50% 50%', duration: 1.1, ease: 'back.out(1.6)' }, '-=1.2')
      .from('#pstage .hfc', { y: 40, opacity: 0, duration: .9, stagger: .12, ease: EASE }, '-=.9')
      .from('#pstage .thumbs button', { x: -16, opacity: 0, duration: .6, stagger: .06, ease: 'power3.out' }, '-=.8');
    $$('#pstage .hfc').forEach((c, k) => S.hk.push(gsap.to(c, { yPercent: k ? 7 : -7, duration: 3.4 + k * .8, ease: 'sine.inOut', repeat: -1, yoyo: true, delay: 2 })));
  }
  if (a === 'home' || a === 'finder') {
    if ($('#hx')) {
      gsap.fromTo('#hbg img', { scale: 1.2 }, { scale: 1.04, duration: 2.6, ease: EASE });
      gsap.to('#hbg', { yPercent: 12, ease: 'none', scrollTrigger: { trigger: '#hx', start: 'top top', end: 'bottom top', scrub: true } });
      if ($('#hstage')) {
        gsap.timeline({ delay: .25 })
          .fromTo('.arch', { clipPath: 'inset(100% 0% 0% 0% round 999px 999px 32px 32px)' }, { clipPath: 'inset(0% 0% 0% 0% round 999px 999px 32px 32px)', duration: 1.6, ease: 'expo.inOut', clearProps: 'clipPath' })
          .fromTo('.arch img.on', { scale: 1.35 }, { scale: 1, duration: 2, ease: EASE }, '<.2')
          .from('.seal', { scale: 0, rotate: -120, transformOrigin: '50% 50%', duration: 1.2, ease: 'back.out(1.6)' }, '-=1.3')
          .from('.hx-stage .hfc', { y: 50, opacity: 0, duration: 1, stagger: .12, ease: EASE }, '-=1')
          .from('.hx-nav', { opacity: 0, y: 12, duration: .6 }, '-=.6');
        $$('.hx-stage .hfc').forEach((c, k) => S.hk.push(gsap.to(c, { yPercent: k % 2 ? 6 : -6, duration: 3.2 + k * .7, ease: 'sine.inOut', repeat: -1, yoyo: true, delay: 1.8 })));
        gsap.to('#hstage', { yPercent: -10, ease: 'none', scrollTrigger: { trigger: '#hx', start: 'top top', end: 'bottom top', scrub: true } });
      }
      gsap.from('.hx-cats button', { y: 14, opacity: 0, stagger: .04, duration: .6, ease: 'power3.out', delay: 1 });
      gsap.to('.hx-copy', { yPercent: -6, opacity: .25, ease: 'none', scrollTrigger: { trigger: '#hx', start: '30% top', end: 'bottom top', scrub: true } });
    }
    gsap.to('#intro .w', { color: css('--ink'), stagger: .05, ease: 'none', scrollTrigger: { trigger: '#intro', start: 'top 82%', end: 'bottom 55%', scrub: true } });
    $$('.room img').forEach(i => gsap.fromTo(i, { yPercent: -5, scale: 1.12 }, { yPercent: 5, scale: 1.12, ease: 'none', scrollTrigger: { trigger: i.parentNode, start: 'top bottom', end: 'bottom top', scrub: true } }));
    gsap.fromTo('#ctabg', { yPercent: -8 }, { yPercent: 8, ease: 'none', scrollTrigger: { trigger: '#cta', start: 'top bottom', end: 'bottom top', scrub: true } });
    gsap.from('.finder', { clipPath: 'inset(8% 4% 8% 4% round 28px)', duration: 1.4, ease: EASE, scrollTrigger: ST('.finder') });
    ScrollTrigger.matchMedia({ '(min-width:1001px)': () => {
      const tr = $('#track'); if (!tr) return; const dist = () => Math.max(0, tr.scrollWidth - innerWidth);
      const tw = gsap.to(tr, { x: () => -dist(), ease: 'none', scrollTrigger: { trigger: '#hz', pin: true, scrub: .5, anticipatePin: 1, end: () => '+=' + dist(), invalidateOnRefresh: true } });
      $$('.slide').forEach(sl => gsap.fromTo(sl.querySelector('img'), { scale: 1.2 }, { scale: 1, ease: 'none', scrollTrigger: { trigger: sl, containerAnimation: tw, start: 'left right', end: 'center center', scrub: true } }));
    } });
  }
  requestAnimationFrame(() => ScrollTrigger.refresh());
}

/* ------------------------------------------------------------ router */
const go = h => { if (location.hash === h) route(); else location.hash = h; };
async function route(soft) {
  const [a = 'home', b] = (location.hash.slice(1) || 'home').split('-');
  closeAll(); ovClose('mmenu'); ovClose('search');
  const keepY = soft ? scrollY : 0;
  if (anim && !S.first && !soft) await new Promise(r => gsap.to('#app', { opacity: 0, y: -8, duration: .22, ease: 'power2.in', onComplete: r }));
  killMotion();
  let html, mount = null;
  if (a === 'account') { if (!S.user) html = gate('account'); else { html = account(b); mount = () => mountAccount(b); } }
  else if (a === 'admin') { if (!S.user) html = gate('admin'); else if (!isAdmin()) html = denied(); else { html = admin(b); mount = () => mountAdmin(b); } }
  else html = a === 'shop' ? shop() : a === 'product' ? product(b) : home();
  $('#app').innerHTML = html;
  $$('#menu a').forEach(x => x.classList.toggle('on', x.dataset.m === a));
  $('#hdr').classList.toggle('over', !!$('#app').firstElementChild?.matches('.ed,.hx,.xb,.px'));
  document.title = ({ shop: 'Shop', product: P(b)?.name || 'Plant', account: 'My account', admin: 'Admin' }[a] ? ({ shop: 'Shop', product: P(b)?.name || 'Plant', account: 'My account', admin: 'Admin' }[a] + ' · ') : '') + BRAND;
  scrollTo(0, keepY);
  if (anim) gsap.fromTo('#app', { opacity: 0, y: 10 }, { opacity: 1, y: 0, duration: .5, ease: 'power3.out', clearProps: 'transform' }); else $('#app').style.opacity = 1;
  wire(a, b);
  if (mount) await mount();
  motion(a);
  if (a === 'finder') requestAnimationFrame(() => $('#finderSec')?.scrollIntoView());
  S.first = false;
}
function wire(a) {
  if ($('#hx')) heroInit();
  if ($('#fres')) { finder(); $$('.finder .seg').forEach(sg => sg.onclick = e => { const b = e.target.closest('button'); if (!b) return; sg.querySelectorAll('button').forEach(x => x.classList.toggle('on', x == b)); FQ[sg.dataset.k] = +b.dataset.v; finder(); }); }
  if ($('#list')) {
    list(true);
    let t; $('#fq').oninput = e => { F.q = e.target.value; clearTimeout(t); t = setTimeout(list, 150); };
    $$('#fcat .fc').forEach(b => b.onclick = () => { F.c = b.dataset.c; $$('#fcat .fc').forEach(x => x.classList.toggle('on', x == b)); list(); });
    $$('#flight .fc').forEach(b => b.onclick = () => { F.light = +b.dataset.l; $$('#flight .fc').forEach(x => x.classList.toggle('on', x == b)); list(); });
    $('#fmx').oninput = e => { F.max = +e.target.value; $('#mx').textContent = inr(F.max); clearTimeout(t); t = setTimeout(list, 120); };
    $('#fs').onchange = e => { F.sort = e.target.value; list(); };
  }
  if ($('#sz')) {
    opt();
    $('#qm').onclick = () => { O.qty = Math.max(1, O.qty - 1); $('#q').textContent = O.qty; };
    $('#qp').onclick = () => { O.qty = Math.min(P(O.pid).stock, O.qty + 1, 10); $('#q').textContent = O.qty; };
    $('#addB').onclick = () => add(O.pid, O.size, O.pot, O.qty, $('#mph'));
    $$('.thumbs button').forEach(b => b.onclick = () => { $$('.thumbs button').forEach(x => x.classList.toggle('on', x == b)); const im = $('#mimg'), u = O.al[+b.dataset.i]; if (anim) gsap.timeline().to(im, { opacity: 0, duration: .2 }).add(() => im.src = u).to(im, { opacity: 1, duration: .5 }); else im.src = u; });
    const m = $('#mph'), im = $('#mimg');
    if (matchMedia('(hover:hover)').matches) { m.onmousemove = e => { const r = m.getBoundingClientRect(); im.style.transformOrigin = `${(e.clientX - r.left) / r.width * 100}% ${(e.clientY - r.top) / r.height * 100}%`; im.style.transform = 'scale(1.8)'; }; m.onmouseleave = () => im.style.transform = ''; }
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
  if (open && anim) gsap.fromTo(m, { opacity: 0, y: -6, scale: .98 }, { opacity: 1, y: 0, scale: 1, duration: .35, ease: 'power3.out' });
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
  if (anim) gsap.timeline({ delay: .15 })
    .from('.logo .mk-leaf', { scale: 0, rotate: -35, svgOrigin: '24 45', duration: 1, ease: 'back.out(1.7)', clearProps: 'transform' })
    .fromTo('.logo .mk-s', { strokeDasharray: 1, strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: .9, stagger: .14, ease: 'power3.inOut' }, '-=.55')
    .from('.logo .wm > *', { yPercent: 60, opacity: 0, duration: .7, stagger: .08, ease: EASE }, '-=.9');
  $('#app').innerHTML = `<div class="wrap" style="padding-block:140px 60px"><div class="sk" style="height:60px;width:50%"></div><div class="grid" style="margin-top:40px">${skCards(4)}</div></div>`;
  try { S.products = await API.listProducts(); }
  catch (x) { $('#app').innerHTML = `<div class="gate"><div><div class="lab">Connection problem</div><h1>The shop couldn't load.</h1><p class="muted">${esc(x.message)}. Check SUPABASE_URL and SUPABASE_ANON_KEY in js/config.js, and that supabase/schema.sql has run.</p><button class="btn p" onclick="location.reload()">Try again</button></div></div>`; return; }
  S.cart = S.cart.filter(c => P(c.pid)); saveCart();
  try { await setUser(await API.getSession()); } catch (e) { console.warn(e); }
  API.onAuth(async u => { if ((u?.id || null) !== (S.user?.id || null)) { await setUser(u); route(true); } });
  route();
})();
})();
