# Jknursinggard

Plant storefront with a customer account area and an admin console.
It uses plain HTML, CSS and JS with no build step. The site runs on **Supabase** once you add your keys, and in **demo mode** until then.

```
index.html          page shell
css/app.css         design system (light + dark)
js/config.js        ← put your Supabase URL + anon key here
js/api.js           data layer (Supabase or demo, same API)
js/app.js           storefront, account, admin, motion
img/                product + lifestyle photos
supabase/schema.sql tables, security rules, checkout function, storage
supabase/seed.sql   starter catalogue (12 plants)
```

## Run it locally

Any static server works. For example:

```
npx serve .
```

Then open the URL it prints. Opening `index.html` directly from disk works in demo mode, but email sign-in links need a real `http://` URL.

**Demo mode:** any email signs in with code `123456`. An email that starts with `admin` (for example `admin@shop.in`) opens the admin console. Demo data lives in your browser. The admin sidebar has a reset button.

## Connect Supabase

1. Create a project at supabase.com.
2. **SQL Editor:** run `supabase/schema.sql`, then `supabase/seed.sql`.
3. **Project Settings → API:** copy the *Project URL* and the *anon public* key into `js/config.js`.
   Never put the `service_role` key in the browser.
4. **Authentication → Providers → Email:** keep it enabled.
5. **Authentication → Email Templates → Magic Link:** add the code to the email so customers can type it:
   ```
   <h2>Your Jknursinggard sign-in code</h2>
   <p>Enter this code: <strong>{{ .Token }}</strong></p>
   <p>Or <a href="{{ .ConfirmationURL }}">sign in with one click</a>.</p>
   ```
6. **Authentication → URL Configuration:** set *Site URL* to your deployed address and add it, plus `http://localhost:3000`, to *Redirect URLs*.
7. For production email volume, set up custom SMTP under *Authentication → SMTP Settings*. The built-in sender is rate-limited.
8. Sign in on the site once with your email, then make yourself an admin in the SQL Editor:
   ```sql
   update public.profiles set role = 'admin' where email = 'you@yourcompany.com';
   ```
   Reload the site. The **Admin** link appears in the header.

## What the server enforces

These rules are set by row-level security in `schema.sql`:

- Customers can read only their own profile, orders and wishlist. They cannot change their role or loyalty points.
- Anyone can read live products. Only admins can create, edit or archive them, or upload photos to the `product-images` bucket.
- Orders are created only through `place_order()`. That function:
  - looks up prices and option surcharges on the server,
  - locks and decrements stock,
  - computes delivery, and
  - awards points.

  Prices sent from the browser are ignored.
- Admins can read every order and customer and change order status.
- The admin dashboard's live activity feed uses Supabase Realtime on `orders`.

## Delivery address (courier-grade)

Every order needs an address a courier can find without calling. The delivery-address dialog has three steps:

1. **Detect.** The browser watches GPS with high accuracy for up to 15 seconds and keeps the best reading, stopping early at ±30 m. OpenStreetMap Nominatim (`NOMINATIM_URL`) turns it into street, area, city, state and pincode, and BigDataCloud (`GEOCODER_URL`) fills gaps. A nearby named place (a café, shop or building) is offered as the **landmark**, never as the house number.
2. **Complete.** The customer fills in what GPS cannot know. These fields are **required**:
   - house / flat / floor
   - street / road
   - area / locality
   - city
   - pincode

   The landmark and state are optional. The pincode is checked as they type, with India Post (`PINCODE_URL`) first and an OpenStreetMap fallback (India Post's certificate was expired in December 2026).
3. **Pin & confirm.** A map (Leaflet + OpenStreetMap tiles) shows a draggable pin. The customer drags it onto their door or clicks the right spot. Without GPS, **Place the pin from this address** geocodes the typed address first. Changing the pincode removes the old pin. Saving without a pin needs a second, deliberate press.

The same rules are enforced in three places:

- the dialog and checkout (`API.checkAddress` in `js/api.js`)
- demo-mode `placeOrder`
- `place_order()` in `schema.sql`, which rejects a missing house, street, area, city or pincode, or an invalid pin, even if someone bypasses the browser

Saved on the profile: `house`, `street`, `landmark`, `area`, `city`, `region`, `pincode`, `lat`, `lng`, `address_line`.

Saved on each order: the same fields, plus a formatted `address` line.

In the admin console, open any order and press **Copy courier slip**. It copies the name, phone, full address, a Google Maps link to the pin, the items and the amount to collect. The CSV export includes the address and the map link.

Browsers allow location only on `https://` pages or `localhost`. Nominatim's public server allows about one request per second; for heavy traffic, point `NOMINATIM_URL` at your own instance or a paid provider.

**Upgrading:** run `schema.sql` again. It adds the new columns, replaces `place_order()` with the version that takes house/street/landmark/area/region/lat/lng, and switches order codes to `JK-`.

## Brand

`img/logo-mark.svg` is the mark: a green leaf whose midrib is the shared stem of the J and the K, with the K's arms drawn as the leaf's side veins. `img/logo.svg` is the full lockup (mark, wordmark and "Plant nursery · India"). The mark is also the favicon. The same mark is built in code by `MARK()` in `js/app.js` (header, footer and the rotating seal), so change all three together. The site name comes from `BRAND_NAME` in `js/config.js`.

The home hero, the shop banner and the top of each product page share one dark "greenhouse" style: a darkened photo with a glow, arched photo frames and frosted-glass cards. On the shop banner and the product stage the colour tokens (`--ink`, `--line`, `--surface` and so on) are re-pointed in the `.xb, .px` rule in `css/app.css`, so the regular inputs, chips and buttons render correctly on the dark background.

## Deploy

The site is static, so you can deploy the folder as-is to Vercel, Netlify, Cloudflare Pages or Supabase Storage hosting. Then add the deployed URL to Supabase's redirect URLs (step 6).

## Changing business rules

The free-delivery threshold (₹499) and fee (₹79) appear in both `js/config.js` and `place_order()` in `schema.sql`. Size and planter surcharges appear in `js/app.js` (`SIZES`, `POTS`) and in `place_order()`. Keep each pair in sync.

# JK-nursing
