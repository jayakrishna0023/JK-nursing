/*
 * Jknursinggard data layer.
 * One API, two back ends:
 *   - Supabase (when js/config.js has URL + anon key)
 *   - Demo (localStorage, seeded with sample data) for previews and local work
 * The UI only ever talks to window.VerdanaAPI.
 */
(function () {
  const C = window.VERDANA_CONFIG || {};
  const LIVE = !!(C.SUPABASE_URL && C.SUPABASE_ANON_KEY);
  const sb = LIVE && window.supabase
    ? window.supabase.createClient(C.SUPABASE_URL, C.SUPABASE_ANON_KEY, {
        auth: { flowType: 'pkce', persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
      })
    : null;

  const PREFIX = C.ORDER_PREFIX || 'JK-';
  const SIZE_X = [0, 300, 900];
  const POT_X = [0, 199, 399, 349];
  const FREE_MIN = C.FREE_SHIPPING_MIN ?? 499;
  const FEE = C.SHIPPING_FEE ?? 79;

  const must = ({ data, error }) => { if (error) throw new Error(error.message); return data; };
  const wait = (ms = 220) => new Promise(r => setTimeout(r, ms));

  /* ------------------------------------------------------------------ demo store */
  const SEED_PRODUCTS = [
    { id: 1, name: 'Monstera', latin: 'Monstera deliciosa', category: 'Foliage', price: 899, mrp: 1299, stock: 84, rating: 4.8, tag: 'Bestseller', image_url: 'img/p1.jpg', gallery: ['img/p9.jpg', 'img/p29.jpg'], lux: '2,000–8,000', water_ml: 400, pet_safe: false, care_level: 1, light_level: 2, description: 'Split, glossy leaves that open wider with every new frond. Grows into a statement piece in a bright living room.' },
    { id: 2, name: 'Snake Plant', latin: 'Dracaena trifasciata', category: 'Air purifying', price: 549, mrp: 749, stock: 120, rating: 4.9, tag: 'Low care', image_url: 'img/p36.jpg', gallery: ['img/p12.jpg', 'img/p35.jpg'], lux: '500–6,000', water_ml: 150, pet_safe: false, care_level: 0, light_level: 0, description: 'Upright, banded blades that keep exchanging CO₂ at night. Tolerates low light and missed waterings.' },
    { id: 3, name: 'Fiddle Leaf Fig', latin: 'Ficus lyrata', category: 'Foliage', price: 1299, mrp: 1699, stock: 22, rating: 4.5, tag: 'Premium', image_url: 'img/p23.jpg', gallery: ['img/p28.jpg', 'img/p30.jpg'], lux: '5,000–12,000', water_ml: 500, pet_safe: false, care_level: 2, light_level: 2, description: 'Violin-shaped leaves on a slender trunk. Wants a bright corner and a steady routine.' },
    { id: 4, name: 'Spider Plant', latin: 'Chlorophytum comosum', category: 'Air purifying', price: 349, mrp: 499, stock: 9, rating: 4.7, tag: 'Low stock', image_url: 'img/p13.jpg', gallery: ['img/p28.jpg'], lux: '1,000–5,000', water_ml: 200, pet_safe: true, care_level: 0, light_level: 1, description: 'Arching striped foliage with baby plantlets. Pet-safe and happy on a shelf.' },
    { id: 5, name: 'Calathea Orbifolia', latin: 'Goeppertia orbifolia', category: 'Foliage', price: 799, mrp: 1049, stock: 31, rating: 4.4, tag: 'New', image_url: 'img/p22.jpg', gallery: ['img/p29.jpg'], lux: '1,000–4,000', water_ml: 300, pet_safe: true, care_level: 2, light_level: 1, description: 'Broad round leaves painted with silver stripes. Loves humidity and filtered light.' },
    { id: 6, name: 'Zebra Haworthia', latin: 'Haworthiopsis attenuata', category: 'Succulents', price: 299, mrp: 399, stock: 64, rating: 4.6, tag: '', image_url: 'img/p2.jpg', gallery: ['img/p6.jpg'], lux: '3,000–10,000', water_ml: 60, pet_safe: true, care_level: 0, light_level: 2, description: 'Compact striped rosette in a mint ceramic pot. A good first plant for a sunny desk.' },
    { id: 7, name: 'Moth Orchid', latin: 'Phalaenopsis hybrid', category: 'Flowering', price: 1099, mrp: 1399, stock: 40, rating: 4.7, tag: 'Gift pick', image_url: 'img/p26.jpg', gallery: ['img/p28.jpg'], lux: '1,500–5,000', water_ml: 100, pet_safe: true, care_level: 1, light_level: 1, description: 'Arching sprays of magenta blooms that last eight to twelve weeks.' },
    { id: 8, name: 'Ginseng Bonsai', latin: 'Ficus microcarpa', category: 'Bonsai', price: 1199, mrp: 1599, stock: 27, rating: 4.7, tag: '', image_url: 'img/p10.jpg', gallery: ['img/p15.jpg'], lux: '3,000–10,000', water_ml: 250, pet_safe: false, care_level: 2, light_level: 2, description: 'Sculpted root base and a tight canopy. A living object for a calm desk.' },
    { id: 9, name: 'Heartleaf Philodendron', latin: 'Philodendron hederaceum', category: 'Trailing', price: 449, mrp: 599, stock: 88, rating: 4.8, tag: '', image_url: 'img/p31.jpg', gallery: ['img/p29.jpg'], lux: '800–5,000', water_ml: 200, pet_safe: false, care_level: 0, light_level: 1, description: 'Heart-shaped leaves on trailing vines. Ships in a ready-to-hang planter.' },
    { id: 10, name: 'Rubber Plant', latin: 'Ficus elastica', category: 'Foliage', price: 649, mrp: 899, stock: 46, rating: 4.6, tag: '', image_url: 'img/p7.jpg', gallery: ['img/p28.jpg'], lux: '2,000–8,000', water_ml: 350, pet_safe: false, care_level: 1, light_level: 2, description: 'Thick, glossy, deep-green leaves on an upright stem. Grows into an indoor tree.' },
    { id: 11, name: 'Pincushion Cactus', latin: 'Mammillaria spinosissima', category: 'Succulents', price: 399, mrp: 549, stock: 52, rating: 4.6, tag: 'In bloom', image_url: 'img/p24.jpg', gallery: ['img/p4.jpg'], lux: '10,000+', water_ml: 50, pet_safe: false, care_level: 0, light_level: 2, description: 'Dense spines and a crown of magenta flowers in a white matte pot.' },
    { id: 12, name: 'Topiary Boxwood', latin: 'Buxus sempervirens', category: 'Outdoor', price: 1499, mrp: 1999, stock: 18, rating: 4.5, tag: '', image_url: 'img/p8.jpg', gallery: ['img/p16.jpg'], lux: 'Full sun', water_ml: 600, pet_safe: false, care_level: 1, light_level: 2, description: 'Hand-clipped ball on a natural trunk, for entrances and balconies.' }
  ].map(p => ({ ...p, active: true, created_at: '2026-01-01T00:00:00Z' }));

  const SAMPLE_CUSTOMERS = [
    ['Ananya Rao', 'Bengaluru', 'Karnataka', '560001'], ['Karthik Menon', 'Chennai', 'Tamil Nadu', '600001'],
    ['Priya Shah', 'Mumbai', 'Maharashtra', '400001'], ['Meera Kulkarni', 'Pune', 'Maharashtra', '411001'],
    ['Arjun Verma', 'Delhi', 'Delhi', '110001'], ['Sana Iqbal', 'Hyderabad', 'Telangana', '500001'],
    ['Rohan Nair', 'Kochi', 'Kerala', '682001'], ['Isha Jain', 'Jaipur', 'Rajasthan', '302001'],
    ['Dev Malhotra', 'Mumbai', 'Maharashtra', '400050'], ['Kavya Reddy', 'Bengaluru', 'Karnataka', '560034']
  ];

  function rng(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

  function seed() {
    const r = rng(42);
    const profiles = SAMPLE_CUSTOMERS.map(([n, city, region, pin], i) => ({
      id: 'demo-c' + i, email: n.split(' ')[0].toLowerCase() + '@example.com', full_name: n, phone: '',
      role: 'customer', city, region, pincode: pin, lat: null, lng: null, points: 0,
      created_at: new Date(Date.now() - (300 - i * 25) * 864e5).toISOString()
    }));
    const orders = [];
    let code = 10200;
    const now = Date.now();
    for (let d = 360; d >= 0; d -= 1) {
      const growth = 0.25 + (360 - d) / 360 * 0.9;
      if (r() > growth * 0.55) continue;
      const c = profiles[Math.floor(r() * profiles.length)];
      const n = 1 + Math.floor(r() * 3);
      const items = [];
      for (let k = 0; k < n; k++) {
        const p = SEED_PRODUCTS[Math.floor(r() * SEED_PRODUCTS.length)];
        const size = r() > .7 ? 1 : 0, pot = Math.floor(r() * 4) % 4;
        items.push({ id: code * 10 + k, product_id: p.id, label: p.name, size, pot, unit_price: p.price + SIZE_X[size] + POT_X[pot], qty: 1 + (r() > .85 ? 1 : 0), category: p.category, image_url: p.image_url });
      }
      const sub = items.reduce((a, i) => a + i.unit_price * i.qty, 0), ship = sub >= FREE_MIN ? 0 : FEE;
      const at = new Date(now - d * 864e5 - Math.floor(r() * 8e7));
      const status = d > 9 ? (r() < .05 ? 'Cancelled' : 'Delivered') : ['Processing', 'Packed', 'Shipped', 'Shipped', 'Delivered'][Math.min(4, Math.floor(d / 2))];
      orders.push({ id: 'demo-o' + code, code: PREFIX + code++, user_id: c.id, status, subtotal: sub, shipping: ship, total: sub + ship, ship_name: c.full_name, ship_phone: '', address: '—', city: c.city, pincode: c.pincode, created_at: at.toISOString(), items });
      c.points += Math.floor(sub / 100);
    }
    return { products: SEED_PRODUCTS, profiles, orders: orders.reverse(), wish: {}, session: null, seq: code };
  }

  const KEY = 'jk_demo_v1';
  let mem = null;
  const db = () => { if (!mem) { try { mem = JSON.parse(localStorage.getItem(KEY)); } catch (e) { } if (!mem) mem = seed(); } return mem; };
  const persist = () => { try { localStorage.setItem(KEY, JSON.stringify(mem)); } catch (e) { } };
  const authListeners = new Set(), orderListeners = new Set();
  if (!LIVE) window.addEventListener('storage', async event => {
    if (event.key !== KEY) return;
    mem = null;
    const user = await API.getSession();
    authListeners.forEach(listener => listener(user));
    orderListeners.forEach(listener => listener({eventType: 'SYNC', new: {}}));
  });
  const clone = o => JSON.parse(JSON.stringify(o));

  /* ------------------------------------------------------------------ helpers */
  const normalizeOrder = o => ({
    ...o,
    items: (o.order_items || o.items || []).map(i => ({ ...i, category: i.products?.category ?? i.category, image_url: i.products?.image_url ?? i.image_url })),
    customer: o.profiles?.full_name || o.profiles?.email || o.ship_name || '—',
    customer_email: o.profiles?.email || ''
  });

  const API = {
    mode: LIVE ? 'supabase' : 'demo',
    client: sb,

    /* ---------------- auth: passwordless email code ---------------- */
    async getSession() {
      if (LIVE) { const { data } = await sb.auth.getSession(); const u = data.session?.user; return u ? { id: u.id, email: u.email } : null; }
      const s = db().session; const p = s && db().profiles.find(x => x.id === s.uid); return p ? { id: p.id, email: p.email } : null;
    },
    onAuth(cb) {
      if (LIVE) { const { data } = sb.auth.onAuthStateChange((_e, s) => cb(s?.user ? { id: s.user.id, email: s.user.email } : null)); return () => data.subscription.unsubscribe(); }
      authListeners.add(cb); return () => authListeners.delete(cb);
    },
    async sendCode(email) {
      email = email.trim().toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('Enter a valid email address, like name@company.com.');
      if (LIVE) { must(await sb.auth.signInWithOtp({ email, options: { shouldCreateUser: true, emailRedirectTo: location.origin + location.pathname } })); return; }
      await wait(500);
    },
    async verifyCode(email, token) {
      email = email.trim().toLowerCase();
      if (!/^\d{6}$/.test(token)) throw new Error('Enter all 6 digits of the code.');
      if (LIVE) { const d = must(await sb.auth.verifyOtp({ email, token, type: 'email' })); return { id: d.user.id, email: d.user.email }; }
      await wait(400);
      if (token !== '123456') throw new Error('That code is not right. In demo mode the code is 123456.');
      const s = db();
      let p = s.profiles.find(x => x.email === email);
      if (!p) { p = { id: 'demo-u' + Date.now(), email, full_name: '', phone: '', role: email.startsWith('admin') ? 'admin' : 'customer', city: '', region: '', pincode: '', lat: null, lng: null, points: 0, created_at: new Date().toISOString() }; s.profiles.push(p); }
      s.session = { uid: p.id }; persist();
      const u = { id: p.id, email }; authListeners.forEach(f => f(u)); return u;
    },
    async signOut() {
      if (LIVE) { must(await sb.auth.signOut()); return; }
      db().session = null; persist(); authListeners.forEach(f => f(null));
    },

    /* ---------------- profiles ---------------- */
    async getProfile(uid) {
      if (LIVE) return must(await sb.from('profiles').select('*').eq('id', uid).maybeSingle());
      return clone(db().profiles.find(p => p.id === uid) || null);
    },
    async updateProfile(uid, patch) {
      const allowed = ['full_name', 'phone', 'city', 'region', 'pincode', 'lat', 'lng', 'area', 'address_line', 'house', 'street', 'landmark'];
      const clean = Object.fromEntries(Object.entries(patch).filter(([k]) => allowed.includes(k)));
      if (LIVE) return must(await sb.from('profiles').update(clean).eq('id', uid).select().single());
      const p = db().profiles.find(x => x.id === uid); Object.assign(p, clean); persist(); return clone(p);
    },
    async listCustomers() {
      if (LIVE) return must(await sb.from('profiles').select('*').order('created_at', { ascending: false }));
      await wait(); return clone(db().profiles).sort((a, b) => b.created_at.localeCompare(a.created_at));
    },
    async setRole(uid, role) {
      if (LIVE) return must(await sb.from('profiles').update({ role }).eq('id', uid).select().single());
      const p = db().profiles.find(x => x.id === uid); p.role = role; persist(); return clone(p);
    },

    /* ---------------- catalogue ---------------- */
    async listProducts(includeArchived = false) {
      if (LIVE) { let q = sb.from('products').select('*').order('id'); if (!includeArchived) q = q.eq('active', true); return must(await q); }
      await wait(120); return clone(db().products.filter(p => includeArchived || p.active));
    },
    async saveProduct(p) {
      const fields = ['name', 'latin', 'category', 'price', 'mrp', 'stock', 'tag', 'image_url', 'gallery', 'lux', 'water_ml', 'pet_safe', 'care_level', 'light_level', 'description', 'active'];
      const row = Object.fromEntries(fields.filter(f => p[f] !== undefined).map(f => [f, p[f]]));
      if (LIVE) return p.id ? must(await sb.from('products').update(row).eq('id', p.id).select().single()) : must(await sb.from('products').insert(row).select().single());
      const s = db();
      if (p.id) { const x = s.products.find(q => q.id === p.id); Object.assign(x, row); persist(); return clone(x); }
      const n = { rating: 4.5, gallery: [], active: true, ...row, id: Math.max(0, ...s.products.map(q => q.id)) + 1, created_at: new Date().toISOString() };
      s.products.push(n); persist(); return clone(n);
    },
    async uploadImage(file) {
      if (!/^image\//.test(file.type)) throw new Error('Choose an image file (JPG, PNG or WebP).');
      if (file.size > 5 * 1024 * 1024) throw new Error('Images must be 5 MB or smaller.');
      if (LIVE) {
        const path = `products/${Date.now()}-${file.name.replace(/[^\w.-]/g, '_')}`;
        must(await sb.storage.from(C.STORAGE_BUCKET).upload(path, file, { cacheControl: '31536000', upsert: false }));
        return sb.storage.from(C.STORAGE_BUCKET).getPublicUrl(path).data.publicUrl;
      }
      if (file.size > 1.5 * 1024 * 1024) throw new Error('In demo mode images must be 1.5 MB or smaller.');
      return await new Promise((res, rej) => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.onerror = () => rej(new Error('Could not read that file.')); fr.readAsDataURL(file); });
    },

    /* ---------------- orders ---------------- */
    async listOrders({ uid } = {}) {
      if (LIVE) {
        let q = sb.from('orders').select('*, order_items(*, products(category,image_url)), profiles(full_name,email)').order('created_at', { ascending: false });
        if (uid) q = q.eq('user_id', uid);
        return must(await q).map(normalizeOrder);
      }
      await wait();
      const s = db();
      return clone(s.orders.filter(o => !uid || o.user_id === uid)).map(o => { const p = s.profiles.find(x => x.id === o.user_id); return normalizeOrder({ ...o, profiles: p && { full_name: p.full_name, email: p.email } }); });
    },
    /* Courier-grade address check. Mirrors the checks in place_order() on the server.
     * Returns { field, message } for the first problem, or null. */
    checkAddress(a, { needContact = false } = {}) {
      const t = k => String(a[k] ?? '').trim();
      if (needContact && t('name').length < 2) return { field: 'name', message: 'Add the name the courier should ask for.' };
      if (needContact && !/^\+?[0-9][0-9 -]{7,}$/.test(t('phone'))) return { field: 'phone', message: 'Add a phone number the courier can call, for example 98450 12345.' };
      if (!t('house')) return { field: 'house', message: 'Add your house, flat or building number. The courier needs it to find your door.' };
      if (t('street').length < 3) return { field: 'street', message: 'Add your street or road name.' };
      if (t('area').length < 2) return { field: 'area', message: 'Add your area or locality.' };
      if (t('city').length < 2) return { field: 'city', message: 'Add your city.' };
      if (!/^[1-9]\d{5}$/.test(t('pincode'))) return { field: 'pincode', message: 'Add a valid 6-digit pincode.' };
      if ((a.lat == null) !== (a.lng == null)) return { field: 'pin', message: 'The map pin is incomplete. Detect your location again.' };
      return null;
    },
    formatAddress(a) {
      const t = k => String(a[k] ?? '').trim();
      return [t('house'), t('street'), t('landmark') && 'near ' + t('landmark'), t('area'), t('city'), t('region')].filter(Boolean).join(', ') + (t('pincode') ? ' ' + t('pincode') : '');
    },

    async placeOrder(uid, cart, addr) {
      if (!cart.length) throw new Error('Your cart is empty.');
      const bad = API.checkAddress(addr, { needContact: true }); if (bad) throw new Error(bad.message);
      const items = cart.map(c => ({ product_id: c.pid, qty: c.qty, size: c.size, pot: c.pot }));
      if (LIVE) return must(await sb.rpc('place_order', { p_items: items, p_name: addr.name, p_phone: addr.phone, p_house: addr.house, p_street: addr.street, p_landmark: addr.landmark || '', p_area: addr.area, p_city: addr.city, p_region: addr.region || '', p_pincode: addr.pincode, p_lat: addr.lat ?? null, p_lng: addr.lng ?? null }));
      await wait(700);
      const s = db(); const lines = [];
      for (const it of items) {
        const p = s.products.find(x => x.id === it.product_id && x.active);
        if (!p) throw new Error('One of the plants in your cart is no longer available.');
        if (p.stock < it.qty) throw new Error(`${p.name} has only ${p.stock} left.`);
        lines.push({ p, it });
      }
      const code = PREFIX + s.seq++;
      const T = k => String(addr[k] ?? '').trim();
      const o = { id: 'demo-o' + Date.now(), code, user_id: uid, status: 'Processing', ship_name: T('name'), ship_phone: T('phone'), house: T('house'), street: T('street'), landmark: T('landmark'), area: T('area'), city: T('city'), region: T('region'), pincode: T('pincode'), lat: addr.lat ?? null, lng: addr.lng ?? null, address: API.formatAddress(addr), created_at: new Date().toISOString(), items: [] };
      lines.forEach(({ p, it }, k) => { p.stock -= it.qty; o.items.push({ id: Date.now() + k, product_id: p.id, label: p.name, size: it.size, pot: it.pot, unit_price: p.price + SIZE_X[it.size] + POT_X[it.pot], qty: it.qty, category: p.category, image_url: p.image_url }); });
      o.subtotal = o.items.reduce((a, i) => a + i.unit_price * i.qty, 0); o.shipping = o.subtotal >= FREE_MIN ? 0 : FEE; o.total = o.subtotal + o.shipping;
      s.orders.unshift(o);
      const prof = s.profiles.find(x => x.id === uid); if (prof) prof.points += Math.floor(o.subtotal / 100);
      persist(); orderListeners.forEach(f => f({ eventType: 'INSERT', new: clone(o) }));
      return code;
    },
    async setOrderStatus(id, status) {
      if (LIVE) return must(await sb.from('orders').update({ status }).eq('id', id).select().single());
      const o = db().orders.find(x => x.id === id); o.status = status; persist(); orderListeners.forEach(f => f({ eventType: 'UPDATE', new: clone(o) })); return clone(o);
    },
    subscribeOrders(cb) {
      if (LIVE) { const ch = sb.channel('orders-feed').on('postgres_changes', { event: '*', schema: 'public', table: 'orders' }, cb).subscribe(); return () => sb.removeChannel(ch); }
      orderListeners.add(cb); return () => orderListeners.delete(cb);
    },

    /* ---------------- wishlist ---------------- */
    async listWish(uid) {
      if (LIVE) return must(await sb.from('wishlists').select('product_id').eq('user_id', uid)).map(r => r.product_id);
      return [...(db().wish[uid] || [])];
    },
    async setWish(uid, pid, on) {
      if (LIVE) { on ? must(await sb.from('wishlists').upsert({ user_id: uid, product_id: pid })) : must(await sb.from('wishlists').delete().eq('user_id', uid).eq('product_id', pid)); return; }
      const s = db(); const w = new Set(s.wish[uid] || []); on ? w.add(pid) : w.delete(pid); s.wish[uid] = [...w]; persist();
    },

    /* ---------------- location ----------------
     * locate(onFix): watches GPS for up to 15 s, keeping the most accurate fix and
     * stopping early once it is within 30 m. onFix(accuracyMetres) reports progress.
     * Then reverse-geocodes and cross-checks the pincode with India Post.
     */
    locate(onFix) {
      return new Promise((resolve, reject) => {
        if (!('geolocation' in navigator)) return reject(new Error('This browser cannot share location. Enter your pincode instead.'));
        if (!window.isSecureContext) return reject(new Error('Location only works on a secure (https) page. Enter your pincode instead.'));
        let best = null, done = false, lastErr = null, wid = null, timer = null;
        const mapErr = e => new Error(e.code === 1 ? 'Location access is blocked. Allow it for this site in your browser settings, then try again, or enter your pincode.'
          : e.code === 3 ? 'Getting a GPS fix took too long. Move near a window and try again, or enter your pincode.'
          : 'Your device could not determine a location. Turn on location services, or enter your pincode.');
        const stop = () => { done = true; if (wid !== null) navigator.geolocation.clearWatch(wid); clearTimeout(timer); };
        const finish = async () => {
          if (done) return; stop();
          if (!best) return reject(lastErr || new Error('No location fix was found. Enter your pincode instead.'));
          try { resolve(await API.reverseGeocode(best.latitude, best.longitude, best.accuracy)); } catch (e) { reject(e); }
        };
        wid = navigator.geolocation.watchPosition(pos => {
          if (done) return;
          const c = pos.coords;
          if (!best || c.accuracy < best.accuracy) { best = { latitude: c.latitude, longitude: c.longitude, accuracy: c.accuracy }; onFix && onFix(Math.round(c.accuracy)); }
          if (c.accuracy <= 30) finish();
        }, err => { lastErr = mapErr(err); if (err.code === 1) { stop(); reject(lastErr); } }, { enableHighAccuracy: true, maximumAge: 0, timeout: 15000 });
        timer = setTimeout(finish, 15000);
      });
    },

    async reverseGeocode(lat, lng, accuracy) {
      const out = { lat: +lat.toFixed(6), lng: +lng.toFixed(6), accuracy: Math.round(accuracy || 0), line: '', house: '', street: '', landmark: '', area: '', city: '', district: '', region: '', pincode: '', country: '', offices: [], verified: false, source: '' };
      const getJSON = async (u, opt) => { const r = await fetch(u, opt); if (!r.ok) throw new Error(r.status); return r.json(); };
      // 1. OpenStreetMap Nominatim (street level)
      try {
        const j = await getJSON(`${C.NOMINATIM_URL}?format=jsonv2&lat=${lat}&lon=${lng}&zoom=18&addressdetails=1&accept-language=en`, { headers: { Accept: 'application/json' } });
        const a = j.address || {};
        // GPS cannot see flat numbers; house_number is only present where OSM has it mapped
        // a nearby named place (café, shop, building) is offered as the landmark, never as the house
        out.house = a.house_number || '';
        out.landmark = a.amenity || a.shop || a.building || a.tourism || a.office || '';
        out.street = a.road || a.pedestrian || a.footway || a.residential || '';
        out.line = [out.house, out.street].filter(Boolean).join(', ');
        out.area = a.neighbourhood || a.suburb || a.quarter || a.residential || a.village || a.hamlet || '';
        out.city = a.city || a.town || a.municipality || a.county || a.state_district || '';
        out.district = a.state_district || a.county || '';
        out.region = a.state || ''; out.country = a.country || '';
        out.pincode = (a.postcode || '').replace(/\D/g, '').slice(0, 6);
        out.source = 'OpenStreetMap';
      } catch (e) { /* fall through */ }
      // 2. BigDataCloud fallback for anything still missing
      if (!out.city || !/^\d{6}$/.test(out.pincode)) {
        try {
          const j = await getJSON(`${C.GEOCODER_URL}?latitude=${lat}&longitude=${lng}&localityLanguage=en`);
          out.city = out.city || j.city || j.locality || '';
          out.area = out.area || (j.city && j.locality !== j.city ? j.locality : '') || '';
          out.region = out.region || j.principalSubdivision || '';
          out.country = out.country || j.countryName || '';
          const pc = (j.postcode || '').replace(/\D/g, '');
          if (!/^\d{6}$/.test(out.pincode) && /^\d{6}$/.test(pc)) out.pincode = pc;
          out.source = out.source || 'BigDataCloud';
        } catch (e) { }
      }
      // 3. Verify the pincode with India Post
      if (/^\d{6}$/.test(out.pincode)) {
        try {
          const p = await API.lookupPincode(out.pincode);
          out.verified = true; out.offices = p.offices;
          out.district = out.district || p.district; out.region = out.region || p.state; out.city = out.city || p.district;
        } catch (e) { }
      }
      if (!out.city && !out.pincode) throw new Error('We found your position but could not look up the address. Enter your pincode below.');
      return out;
    },

    /* Address → map point, most precise query first. Used when GPS is unavailable;
     * the customer then drags the pin onto their door. Nominatim allows ~1 request/s. */
    async geocodeAddress(a) {
      const t = k => String(a[k] ?? '').trim();
      const url = C.NOMINATIM_URL.replace('/reverse', '/search');
      const tries = [
        [{ street: [t('house').match(/^\d+[A-Za-z]?$/) ? t('house') : '', t('street')].filter(Boolean).join(' '), city: t('city'), postalcode: t('pincode') }, 60],
        [{ q: [t('street'), t('area'), t('city'), t('pincode')].filter(Boolean).join(', ') }, 150],
        [{ q: [t('area'), t('city'), t('pincode')].filter(Boolean).join(', ') }, 800],
        [{ postalcode: t('pincode') }, 2500]
      ];
      let called = false;
      for (const [p, acc] of tries) {
        const params = Object.fromEntries(Object.entries(p).filter(([, v]) => v));
        if (p.street !== undefined && !p.street) continue;
        if (!Object.keys(params).length) continue;
        if (called) await wait(1100);
        called = true;
        let j;
        try { const r = await fetch(`${url}?${new URLSearchParams({ ...params, countrycodes: 'in', format: 'jsonv2', limit: '1' })}`, { headers: { Accept: 'application/json' } }); if (!r.ok) throw 0; j = await r.json(); }
        catch (e) { throw new Error('The map service is unreachable. Check your connection, or use Detect my location.'); }
        if (j[0]) return { lat: +j[0].lat, lng: +j[0].lon, accuracy: acc };
      }
      throw new Error('We could not find that address on the map. Use Detect my location, or check the street and pincode.');
    },

    /* India Post is the authority on pincodes, but its API is not always reachable
     * (its certificate has lapsed before). If it fails, fall back to OpenStreetMap.
     * Only India Post can say a pincode does not exist; an OSM miss is a soft warning. */
    async lookupPincode(pin) {
      if (!/^[1-9]\d{5}$/.test(pin)) throw new Error(/^\d{6}$/.test(pin) ? 'Indian pincodes do not start with 0.' : 'A pincode has 6 digits.');
      const timed = (u, ms, opt = {}) => { const c = new AbortController(), t = setTimeout(() => c.abort(), ms); return fetch(u, { ...opt, signal: c.signal }).finally(() => clearTimeout(t)); };
      let j = null;
      try { const r = await timed(`${C.PINCODE_URL}/${pin}`, 6000); if (r.ok) j = await r.json(); } catch (e) { }
      const d = Array.isArray(j) ? j[0] : null;
      if (d && d.Status === 'Success' && d.PostOffice && d.PostOffice.length) {
        const po = d.PostOffice;
        return { pincode: pin, district: po[0].District, state: po[0].State, offices: [...new Set(po.map(p => p.Name))], delivery: po.some(p => p.DeliveryStatus === 'Delivery'), source: 'India Post' };
      }
      if (d && d.Status === 'Error') throw new Error(`Pincode ${pin} does not exist. Check the number.`);
      // India Post unreachable: try OpenStreetMap
      try {
        const r = await timed(`${C.NOMINATIM_URL.replace('/reverse', '/search')}?postalcode=${pin}&countrycodes=in&format=jsonv2&addressdetails=1&limit=10&accept-language=en`, 8000, { headers: { Accept: 'application/json' } });
        if (!r.ok) throw new Error(r.status);
        const rows = await r.json();
        if (rows.length) {
          const a = rows[0].address || {};
          const areas = [...new Set(rows.map(x => { const b = x.address || {}; return b.suburb || b.neighbourhood || b.village || b.town || ''; }).filter(Boolean))];
          return { pincode: pin, district: a.state_district || a.county || a.city || '', state: a.state || '', city: a.city || a.town || a.state_district || '', offices: areas, delivery: true, source: 'OpenStreetMap' };
        }
        const err = new Error(`We could not find ${pin} in map data. Double-check it; you can still save it.`); err.offline = true; throw err;
      } catch (e) { if (e.offline) throw e; const err = new Error('Pincode check is unavailable right now. You can still save it.'); err.offline = true; throw err; }
    },

    async resetDemo() { if (!LIVE) { mem = seed(); persist(); } }
  };

  window.VerdanaAPI = API;
})();
