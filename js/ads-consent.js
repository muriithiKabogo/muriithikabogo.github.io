/*
 * Africa Data School: advert consent notice and "Privacy choices" (see /privacy).
 *
 * MODE SWITCH, for the site owner. Every page sets window.ADS_CONSENT_MODE in a short script
 * at the top of <head> ("Consent defaults"). Two modes:
 *
 *   'optout' (default) Meta Pixel 819297872219382 and Google tags run as before for visitors
 *            who have not chosen. A small bottom bar says we measure visits and adverts, with
 *            "OK" and "No thanks". "No thanks" (and a browser's Global Privacy Control or Do Not
 *            Track signal) is saved as ads_consent.ads = false: the pixel is not started on
 *            later pages, Google consent is updated to denied, and the visit counter stops using
 *            a browser id (it counts anonymously).
 *   'optin'  Google consent defaults to denied and the pixel starts only after "Allow"
 *            (Kenya Data Protection Act s.37 and Meta's terms read strictly). The bar asks
 *            "Can Meta and Google also measure our adverts?" with "Allow" and "No thanks".
 *
 * To change mode, replace ||'optout' with ||'optin' in the "Consent defaults" script of every
 * page (one find-and-replace across *.html), then update the "Why" and "Your choices" lines
 * of privacy.html, which describe the opt-out default. In opt-in mode also remove the
 * <noscript> pixel images, which cannot ask first.
 * Tags inside Google Tag Manager that do not read Google consent (the second Meta pixel,
 * LinkedIn, Woopra, Intercom) need consent checks in GTM itself.
 *
 * Stores localStorage ads_consent = {"ads":true|false,"v":"2027-01","at":ms}; asks again when
 * v changes or after 13 months. Links with data-ads-privacy-choices open the choices sheet.
 * ES5, no dependencies, never throws.
 */
(function (w, d) {
  'use strict';
  try {
    var V = '2027-01';
    var TTL = 395 * 864e5;
    var PIXEL = '819297872219382';
    var mode = w.ADS_CONSENT_MODE === 'optin' ? 'optin' : 'optout';
    var nav = w.navigator || {};
    var TEXT = mode === 'optin'
      ? ['We count visits ourselves to improve this site. Can Meta and Google also measure our adverts?', 'Allow']
      : ['We use cookies and similar tools to measure visits and our adverts.', 'OK'];

    var now = function () { return new Date().getTime(); };
    var signal = function () { return nav.globalPrivacyControl === true || nav.doNotTrack === '1' || w.doNotTrack === '1'; };
    var raw = function () { try { return JSON.parse(w.localStorage.getItem('ads_consent') || 'null'); } catch (e) { return null; } };
    var read = function () {
      var c = raw();
      return c && typeof c.ads === 'boolean' && c.v === V && now() - c.at < TTL ? c : null;
    };
    var store = function (ads, src) {
      var c = { ads: !!ads, v: V, at: now() };
      if (src) { c.src = src; }
      try { w.localStorage.setItem('ads_consent', JSON.stringify(c)); } catch (e) { /* storage blocked */ }
    };
    var adsOn = function () {
      var c = read();
      if (signal()) { return false; }
      return c ? c.ads : mode === 'optout';
    };
    var gtagConsent = function (ok) {
      var s = ok ? 'granted' : 'denied';
      w.dataLayer = w.dataLayer || [];
      var g = function () { w.dataLayer.push(arguments); };
      g('consent', 'update', { ad_storage: s, ad_user_data: s, ad_personalization: s, analytics_storage: s });
    };
    var loadPixel = function () {
      if (w.ADS_PIXEL_ON && w.fbq) { try { w.fbq('consent', 'grant'); } catch (e) { /* ignore */ } return; }
      // Opt-out mode keeps today's pages: the pixel only runs where the page itself carries it.
      if (mode === 'optout' && !w.ADS_PIXEL_PAGE) { return; }
      w.ADS_PIXEL_ON = 1;
      /* eslint-disable */
      !function (f, b, e, v, n, t, s) {
        if (f.fbq) { return; } n = f.fbq = function () { n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments); };
        if (!f._fbq) { f._fbq = n; } n.push = n; n.loaded = !0; n.version = '2.0'; n.queue = []; t = b.createElement(e); t.async = !0;
        t.src = v; s = b.getElementsByTagName(e)[0]; s.parentNode.insertBefore(t, s);
      }(w, d, 'script', 'https://connect.facebook.net/en_US/fbevents.js');
      /* eslint-enable */
      w.fbq('consent', 'grant');
      w.fbq('init', PIXEL);
      w.fbq('track', 'PageView');
      if (w.ADS_LEAD_PAGE) { w.fbq('track', 'Lead', typeof w.ADS_LEAD_PAGE === 'object' ? w.ADS_LEAD_PAGE : { currency: 'USD', value: 3 }); }
    };

    var css = '.adsc-bar,.adsc-sheet{font-family:inherit;-webkit-font-smoothing:antialiased;box-sizing:border-box}' +
      '.adsc-bar *,.adsc-sheet *{font-family:inherit;box-sizing:border-box}' +
      '.adsc-bar{position:fixed;left:0;right:0;bottom:0;z-index:2147483000;background:#0b0d10;color:rgba(255,255,255,.86);' +
      'border-top:1px solid rgba(255,255,255,.08);box-shadow:0 -10px 30px rgba(0,0,0,.16);transform:translateY(100%);transition:transform .24s ease}' +
      '.adsc-bar.adsc-on{transform:none}' +
      '.adsc-in{max-width:1140px;margin:0 auto;padding:10px 16px;display:flex;align-items:center;gap:16px;min-height:56px}' +
      '.adsc-t{flex:1 1 auto;margin:0;padding:0;font-size:13.5px;line-height:1.45;color:inherit}' +
      '.adsc-t a{color:#fff;text-decoration:underline;text-underline-offset:2px;white-space:nowrap}' +
      '.adsc-b{display:flex;gap:8px;flex:0 0 auto;margin:0}' +
      '.adsc-btn{-webkit-appearance:none;appearance:none;margin:0;font-size:13px;font-weight:600;line-height:1;padding:10px 18px;min-width:96px;' +
      'border-radius:999px;border:1.5px solid rgba(255,255,255,.72);background:transparent;color:#fff;cursor:pointer;transition:background .15s,color .15s}' +
      '.adsc-btn:hover{background:#fff;color:#0b0d10}' +
      '.adsc-btn:focus-visible,.adsc-sw:focus-visible,.adsc-done:focus-visible{outline:2px solid #06AEF4;outline-offset:2px}' +
      '.adsc-sheet{position:fixed;right:20px;bottom:20px;z-index:2147483001;width:380px;max-width:calc(100vw - 32px);background:#fff;color:#111;' +
      'border-radius:18px;box-shadow:0 24px 64px rgba(0,0,0,.24),0 0 0 1px rgba(0,0,0,.06);padding:22px 22px 18px;text-align:left}' +
      '.adsc-h{font-size:17px;font-weight:600;line-height:1.3;margin:0 0 6px;color:#111}' +
      '.adsc-row{display:flex;align-items:center;justify-content:space-between;gap:18px;padding:14px 0;border-top:1px solid #eef0f2}' +
      '.adsc-l{font-size:14px;line-height:1.35;margin:0;color:#111}' +
      '.adsc-l small{display:block;color:#6b7280;font-size:12px;margin-top:3px}' +
      '.adsc-sw{-webkit-appearance:none;appearance:none;flex:0 0 auto;width:46px;height:28px;border-radius:999px;border:0;background:#d4d8dd;' +
      'position:relative;cursor:pointer;padding:0;margin:0;transition:background .18s}' +
      '.adsc-sw:after{content:"";position:absolute;top:3px;left:3px;width:22px;height:22px;border-radius:50%;background:#fff;' +
      'box-shadow:0 1px 3px rgba(0,0,0,.25);transition:transform .18s}' +
      '.adsc-sw[aria-checked="true"]{background:#06AEF4}.adsc-sw[aria-checked="true"]:after{transform:translateX(18px)}' +
      '.adsc-sw:disabled{opacity:.45;cursor:not-allowed}' +
      '.adsc-note{font-size:12.5px;line-height:1.45;color:#4b5563;background:#f3f5f7;border-radius:10px;padding:10px 12px;margin:10px 0 2px}' +
      '.adsc-f{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-top:12px}' +
      '.adsc-f a{font-size:13px;color:#111;text-decoration:underline;text-underline-offset:2px}' +
      '.adsc-done{-webkit-appearance:none;appearance:none;margin:0;font-size:13px;font-weight:600;line-height:1;padding:11px 22px;border-radius:999px;' +
      'border:0;background:#0b0d10;color:#fff;cursor:pointer}' +
      '@media (max-width:575px){.adsc-in{gap:10px;padding:10px 12px}.adsc-t{font-size:12.5px}.adsc-btn{padding:10px 13px;min-width:0}' +
      '.adsc-sheet{left:0;right:0;bottom:0;width:auto;max-width:none;border-radius:18px 18px 0 0;padding:22px 18px 18px}}' +
      '@media (prefers-reduced-motion:reduce){.adsc-bar,.adsc-sw,.adsc-sw:after,.adsc-btn{transition:none}}';

    var el = function (tag, cls, html) {
      var n = d.createElement(tag);
      if (cls) { n.className = cls; }
      if (html) { n.innerHTML = html; }
      return n;
    };
    var styled = false;
    var style = function () {
      if (styled) { return; }
      styled = true;
      var s = el('style');
      s.appendChild(d.createTextNode(css));
      (d.head || d.documentElement).appendChild(s);
    };

    // Bottom bar
    var bar = null, padBase = null;
    var pad = function () {
      if (!bar || !d.body) { return; }
      if (padBase === null) {
        padBase = d.body.style.paddingBottom || '';
        var cs = w.getComputedStyle ? w.getComputedStyle(d.body) : null;
        bar.setAttribute('data-pad', cs ? (parseFloat(cs.paddingBottom) || 0) : 0);
      }
      d.body.style.paddingBottom = (Number(bar.getAttribute('data-pad')) + bar.offsetHeight) + 'px';
    };
    var hideBar = function () {
      if (!bar) { return; }
      if (bar.parentNode) { bar.parentNode.removeChild(bar); }
      bar = null;
      if (d.body && padBase !== null) { d.body.style.paddingBottom = padBase; }
      padBase = null;
    };
    var showBar = function () {
      if (bar || !d.body) { return; }
      style();
      bar = el('div', 'adsc-bar');
      bar.setAttribute('role', 'region');
      bar.setAttribute('aria-label', 'Cookie notice');
      bar.innerHTML = '<div class="adsc-in"><p class="adsc-t">' + TEXT[0] + ' <a href="/privacy">Privacy</a></p>' +
        '<div class="adsc-b"><button type="button" class="adsc-btn" data-adsc="1">' + TEXT[1] + '</button>' +
        '<button type="button" class="adsc-btn" data-adsc="0">No thanks</button></div></div>';
      d.body.appendChild(bar);
      pad();
      setTimeout(function () { if (bar) { bar.className = 'adsc-bar adsc-on'; } }, 30);
    };

    var choose = function (ok, src) {
      store(ok, src);
      gtagConsent(ok);
      if (ok) {
        loadPixel();
      } else if (w.fbq) {
        try { w.fbq('consent', 'revoke'); } catch (e) { /* ignore */ }
      }
      hideBar();
    };

    // Privacy choices sheet
    var sheet = null, opener = null;
    var counting = function () {
      try { return w.adsInsights ? !w.adsInsights.isOptedOut() : w.localStorage.getItem('ads_optout') !== '1'; } catch (e) { return true; }
    };
    var setCounting = function (on) {
      try {
        if (w.adsInsights) { w.adsInsights.setOptOut(!on); } else if (on) { w.localStorage.removeItem('ads_optout'); } else { w.localStorage.setItem('ads_optout', '1'); }
      } catch (e) { /* ignore */ }
    };
    var closeSheet = function () {
      if (!sheet) { return; }
      if (sheet.parentNode) { sheet.parentNode.removeChild(sheet); }
      sheet = null;
      try { if (opener && opener.focus) { opener.focus(); } } catch (e) { /* ignore */ }
      opener = null;
    };
    var sync = function () {
      if (!sheet) { return; }
      var sws = sheet.getElementsByTagName('button');
      for (var i = 0; i < sws.length; i++) {
        var k = sws[i].getAttribute('data-sw');
        if (k === 'count') { sws[i].setAttribute('aria-checked', counting() ? 'true' : 'false'); }
        if (k === 'ads') { sws[i].setAttribute('aria-checked', adsOn() ? 'true' : 'false'); sws[i].disabled = signal(); }
      }
    };
    var openSheet = function (from) {
      if (sheet) { return; }
      style();
      opener = from || null;
      sheet = el('div', 'adsc-sheet');
      sheet.setAttribute('role', 'dialog');
      sheet.setAttribute('aria-modal', 'false');
      sheet.setAttribute('aria-labelledby', 'adsc-h');
      sheet.innerHTML = '<p class="adsc-h" id="adsc-h">Privacy choices</p>' +
        (signal() ? '<p class="adsc-note">Your browser asked us not to track you. We follow it: no advert measurement and no browser id.</p>' : '') +
        '<div class="adsc-row"><p class="adsc-l" id="adsc-l1">Count my visits<small>On our own servers, no names</small></p>' +
        '<button type="button" class="adsc-sw" role="switch" data-sw="count" aria-labelledby="adsc-l1"></button></div>' +
        '<div class="adsc-row"><p class="adsc-l" id="adsc-l2">Let Meta and Google measure our adverts</p>' +
        '<button type="button" class="adsc-sw" role="switch" data-sw="ads" aria-labelledby="adsc-l2"></button></div>' +
        '<div class="adsc-f"><a href="/privacy">Privacy notice</a><button type="button" class="adsc-done" data-adsc="done">Done</button></div>';
      d.body.appendChild(sheet);
      sync();
      try { sheet.getElementsByTagName('button')[0].focus(); } catch (e) { /* ignore */ }
    };

    var closestAttr = function (n, attr) {
      while (n && n.nodeType === 1) {
        if (n.hasAttribute && n.hasAttribute(attr)) { return n; }
        n = n.parentNode;
      }
      return null;
    };
    var onClick = function (ev) {
      try {
        var t = ev.target, b;
        if ((b = closestAttr(t, 'data-ads-privacy-choices'))) {
          if (ev.preventDefault) { ev.preventDefault(); }
          openSheet(b);
          return;
        }
        if ((b = closestAttr(t, 'data-adsc'))) {
          var a = b.getAttribute('data-adsc');
          if (a === 'done') { closeSheet(); } else { choose(a === '1'); }
          return;
        }
        if ((b = closestAttr(t, 'data-sw'))) {
          if (b.disabled) { return; }
          var on = b.getAttribute('aria-checked') !== 'true';
          if (b.getAttribute('data-sw') === 'count') { setCounting(on); } else { choose(on); }
          sync();
          return;
        }
        if (sheet) {
          var n = t;
          while (n && n !== sheet) { n = n.parentNode; }
          if (!n) { closeSheet(); }
        }
      } catch (e) { /* never throw */ }
    };

    w.adsConsent = {
      mode: mode,
      choice: function () { var c = read(); return c ? c.ads : null; },
      open: function () { try { openSheet(null); } catch (e) { /* ignore */ } },
      set: function (ok) { try { choose(!!ok); } catch (e) { /* ignore */ } }
    };

    var start = function () {
      try {
        if (signal()) {
          var c = raw();
          if (!c || c.ads !== false) { store(false, 'gpc'); }
          return;
        }
        var c0 = read();
        if (!c0) { showBar(); } else if (c0.ads && mode === 'optin') { loadPixel(); }
      } catch (e) { /* never throw */ }
    };

    if (d.addEventListener) {
      d.addEventListener('click', onClick, false);
      d.addEventListener('keydown', function (e) { try { if (sheet && (e.key === 'Escape' || e.keyCode === 27)) { closeSheet(); } } catch (x) { /* ignore */ } }, false);
      w.addEventListener('resize', function () { try { pad(); } catch (e) { /* ignore */ } }, false);
    }
    if (d.readyState === 'loading') { d.addEventListener('DOMContentLoaded', start); } else { start(); }
  } catch (e) { /* never throw */ }
})(window, document);
