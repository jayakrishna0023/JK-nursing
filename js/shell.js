// Shared navigation, overlays and application mount point.
document.currentScript.insertAdjacentHTML("beforebegin", `<div id="splash" aria-hidden="true"><div class="sp-in"><svg class="mk" viewBox="0 0 48 48" aria-hidden="true"><rect class="mk-bg" width="48" height="48" rx="14"/><path class="mk-st" pathLength="1" d="M25 19.9v12.6a6.6 6.6 0 0 1-13.2 0"/><path class="mk-l mk-lr" d="M25 19.9C25 11.5 30.4 7.3 38.2 7.3 38.2 15.1 33.4 19.9 25 19.9Z"/><path class="mk-l mk-ll" d="M25 18.1C24.4 12.7 20.8 9.7 14.8 9.7 14.8 15.1 18.4 18.1 25 18.1Z"/></svg><div class="sp-wm"><b><span class="wj">Jk</span>nursinggard</b><small>Plant nursery · India</small></div><i class="sp-bar"><i></i></i></div></div>
<div class="prog" aria-hidden="true"></div>
<header class="top" id="hdr"><div class="wrap nav">
  <a class="logo" href="#home" aria-label="Jknursinggard home"><svg class="mk" viewBox="0 0 48 48" aria-hidden="true"><rect class="mk-bg" width="48" height="48" rx="14"/><path class="mk-st" pathLength="1" d="M25 19.9v12.6a6.6 6.6 0 0 1-13.2 0"/><path class="mk-l mk-lr" d="M25 19.9C25 11.5 30.4 7.3 38.2 7.3 38.2 15.1 33.4 19.9 25 19.9Z"/><path class="mk-l mk-ll" d="M25 18.1C24.4 12.7 20.8 9.7 14.8 9.7 14.8 15.1 18.4 18.1 25 18.1Z"/></svg><span class="wm"><b><span class="wj">Jk</span>nursinggard</b><small>Plant nursery · India</small></span></a>
  <nav class="menu" id="menu" aria-label="Main">
    <a href="#shop" data-m="shop">Shop</a><a href="#finder" data-m="finder">Plant finder</a><a href="#account" data-m="account">Account</a><a href="admin.html" data-m="admin" id="navAdmin" hidden>Admin</a>
  </nav>
  <a class="staff-store" href="index.html">View storefront &nearr;</a>
  <div class="right">
    <span class="mode" id="modeBadge" hidden>DEMO</span>
    <button class="ib loc-chip" id="locB" title="Delivery location"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 22s7-6.2 7-12a7 7 0 1 0-14 0c0 5.8 7 12 7 12Z"/><circle cx="12" cy="10" r="2.5"/></svg><span class="tx" id="locT">Set location</span></button>
    <button class="ib" id="searchB" aria-label="Search (press /)"><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg></button>
    <button class="ib" id="themeB" aria-label="Switch light or dark theme"><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M12 3v18a9 9 0 0 0 0-18Z" fill="currentColor"/></svg></button>
    <a class="ib" href="#account-saved" aria-label="Saved plants"><span class="tx">Saved</span><span class="cnt" id="wb">0</span></a>
    <button class="ib" id="cartB" aria-label="Cart"><span class="tx">Cart</span><span class="cnt" id="cb">0</span></button>
    <div class="acct"><button class="ib" id="acctB" aria-expanded="false"><span id="acctT">Sign in</span></button><div class="amenu" id="amenu" role="menu" hidden></div></div>
    <button class="burger" id="burgerB" aria-label="Open menu"><span></span></button>
  </div>
</div></header>

<main id="app" tabindex="-1"></main>

<div class="veil" id="veil"></div>
<aside class="drawer" id="drawer" aria-label="Cart" aria-hidden="true"></aside>
<div class="modal" id="modal" role="dialog" aria-modal="true" aria-hidden="true"></div>
<div class="toast" id="toast" role="status" aria-live="polite"></div>

<div class="ov" id="mmenu" aria-hidden="true">
  <button class="x" data-close="mmenu">CLOSE ✕</button>
  <nav class="mnav"><a href="#home"><span>Home</span></a><a href="#shop"><span>Shop</span></a><a href="#finder"><span>Plant finder</span></a><a href="#account"><span>Account</span></a><a href="#account-saved"><span>Saved plants</span></a><a href="admin.html" id="mAdmin" hidden><span>Admin</span></a></nav>
  <button class="btn l sm" style="align-self:flex-start;margin-top:24px" onclick="document.getElementById('themeB').click()">Switch light / dark</button>
  <div class="mono" style="margin-top:auto;padding-top:30px;opacity:.65" id="mUser"></div>
</div>
<div class="ov" id="search" aria-hidden="true">
  <button class="x" data-close="search">CLOSE ✕</button>
  <div class="wrap" style="width:100%;padding:0">
    <div class="lab light">Search plants · press / anywhere</div>
    <label class="sbox" style="margin-bottom:0"><input id="sq" placeholder="Try “pet safe” or “ficus”" autocomplete="off" aria-label="Search plants"></label>
    <div class="chipsr" id="schips"></div>
    <div class="sres" id="sres"></div>
  </div>
</div>

`);
