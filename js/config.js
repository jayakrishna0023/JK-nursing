/*
 * Jknursinggard — runtime configuration
 * ------------------------------------------------------------
 * Leave SUPABASE_URL / SUPABASE_ANON_KEY empty to run in DEMO mode
 * (data lives in this browser's localStorage, sign-in code is 123456).
 *
 * Fill them in to switch the whole site to your Supabase project:
 *   Supabase dashboard → Project Settings → API
 *   - Project URL         → SUPABASE_URL
 *   - anon / public key   → SUPABASE_ANON_KEY   (safe to ship to browsers; RLS protects data)
 * NEVER put the service_role key in this file.
 */
window.VERDANA_CONFIG = {
  // Company name shown across the site (logo, titles, emails in copy, footer)
  BRAND_NAME: 'Jknursinggard',
  ORDER_PREFIX: 'JK-',            // keep in sync with orders.code default in schema.sql

  SUPABASE_URL: '',
  SUPABASE_ANON_KEY: '',

  // Supabase Storage bucket for product photos (created by supabase/schema.sql)
  STORAGE_BUCKET: 'product-images',

  // Commerce rules (keep in sync with public.place_order in schema.sql)
  FREE_SHIPPING_MIN: 499,
  SHIPPING_FEE: 79,

  // Location services (all free, no key):
  //  1. OpenStreetMap Nominatim: street-level reverse geocoding (best Indian pincodes)
  //  2. BigDataCloud: fallback reverse geocoder
  //  3. India Post: verifies a pincode and lists its post offices / district / state
  // For heavy traffic, swap NOMINATIM_URL for your own instance or a paid provider.
  NOMINATIM_URL: 'https://nominatim.openstreetmap.org/reverse',
  GEOCODER_URL: 'https://api.bigdatacloud.net/data/reverse-geocode-client',
  PINCODE_URL: 'https://api.postalpincode.in/pincode'
};
