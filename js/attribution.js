/*
 * Africa Data School: campaign attribution for Apply links (v2).
 *
 * 1. Saves the campaign keys of the landing URL (utm_*, click ids, ssn, placement), the
 *    external referrer host and the landing path as a first touch (ft, kept) and a last
 *    touch (lt, replaced) in sessionStorage and a 90-day first-party cookie (ads_attr).
 *    Nothing is invented: a visit without campaign keys or an outside referrer changes nothing.
 * 2. Adds the last touch, ref, lp, cta (data-pos), cp (this page), ft and aid (the visit
 *    counter's browser id, when there is one) to every Apply link, without overwriting values
 *    the link already has. Runs on load and again just before the click navigates.
 * 3. Pushes {event: 'apply_click', course, page} to the GTM dataLayer on click.
 * With "Count my visits" off it stores nothing and adds only the link's own parameters.
 *
 * No dependencies, ES5 only, and it never throws.
 */
(function (w, d) {
  'use strict';

  var KEYS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'gclid', 'fbclid', 'gbraid', 'wbraid',
    'msclkid', 'ttclid', 'li_fat_id', 'twclid', 'ssn', 'placement'];
  var STORE = 'ads_attr';
  var COOKIE_DAYS = 90;
  var MAXV = 150;
  var OWN = /(^|\.)africadataschool\.com$|^africadataschool\.netlify\.app$|^dexvirtual-zoom\.vercel\.app$|^dexvirtual-16-58-225-60\.sslip\.io$/;
  var APPLY_HOSTS = /(^|\.)africadataschool\.com$|^africadataschool\.netlify\.app$|^dexvirtual-zoom\.vercel\.app$/;
  var BAD = /[^\s@]+@[^\s@]+\.[^\s@]+|(\+?254|0)[17]\d{8}|\d{9,}|eyJ[\w-]*\.[\w-]+\.[\w-]+/;
  var loc = w.location;

  function now() { return new Date().getTime(); }

  function safeDecode(v) {
    try { return decodeURIComponent(String(v).replace(/\+/g, ' ')); } catch (e) { return String(v); }
  }

  function parseQuery(search) {
    var out = {};
    if (!search) { return out; }
    var q = search.charAt(0) === '?' ? search.substring(1) : search;
    var parts = q.split('&');
    for (var i = 0; i < parts.length; i++) {
      if (!parts[i]) { continue; }
      var eq = parts[i].indexOf('=');
      var k = safeDecode(eq === -1 ? parts[i] : parts[i].substring(0, eq));
      var v = eq === -1 ? '' : safeDecode(parts[i].substring(eq + 1));
      if (!Object.prototype.hasOwnProperty.call(out, k)) { out[k] = v; }
    }
    return out;
  }

  function optedOut() {
    try {
      if (w.adsInsights && w.adsInsights.isOptedOut) { return !!w.adsInsights.isOptedOut(); }
      return w.localStorage.getItem('ads_optout') === '1';
    } catch (e) { return false; }
  }

  function readCookie(name) {
    try {
      var all = d.cookie ? d.cookie.split('; ') : [];
      for (var i = 0; i < all.length; i++) {
        var eq = all[i].indexOf('=');
        if (eq > 0 && all[i].substring(0, eq) === name) { return safeDecode(all[i].substring(eq + 1)); }
      }
    } catch (e) { /* ignore */ }
    return null;
  }

  function writeCookie(value, days) {
    try {
      var secure = loc.protocol === 'https:' ? '; Secure' : '';
      d.cookie = STORE + '=' + encodeURIComponent(value) + '; Max-Age=' + (days * 86400) + '; Path=/; SameSite=Lax' + secure;
    } catch (e) { /* cookies blocked */ }
  }

  function save(data) {
    var json = JSON.stringify(data);
    try { w.sessionStorage.setItem(STORE, json); } catch (e) { /* storage blocked */ }
    writeCookie(json, COOKIE_DAYS);
  }

  function clear() {
    try { w.sessionStorage.removeItem(STORE); } catch (e) { /* ignore */ }
    writeCookie('', 0);
  }

  // v2 {ft, lt}; v1 {params, lp} is read as both.
  function load() {
    var raw = null;
    try { raw = w.sessionStorage.getItem(STORE); } catch (e) { /* ignore */ }
    if (!raw) { raw = readCookie(STORE); }
    if (!raw) { return null; }
    try {
      var data = JSON.parse(raw);
      if (data && typeof data === 'object') {
        if (data.lt && typeof data.lt === 'object') { return { ft: data.ft || data.lt, lt: data.lt }; }
        if (data.params && typeof data.params === 'object') { return { ft: data, lt: data }; }
      }
    } catch (e) { /* bad value */ }
    return null;
  }

  function hostOf(url) {
    var m = /^[a-z][a-z0-9+.\-]*:\/\/([^\/?#:]+)/i.exec(url || '');
    return m ? m[1].toLowerCase().replace(/^www\./, '') : '';
  }

  function externalRef() {
    var h = hostOf(d.referrer);
    if (!h || h === String(loc.hostname).toLowerCase().replace(/^www\./, '')) { return ''; }
    if (OWN.test(h) && h !== 'blog.africadataschool.com') { return ''; }
    return h.slice(0, 100);
  }

  function pageSlug() {
    var path = (loc.pathname || '/').replace(/\/+$/, '');
    var last = path.substring(path.lastIndexOf('/') + 1).replace(/\.html?$/i, '');
    if (!last || last === 'index') { return 'home'; }
    return last.toLowerCase().replace(/[^a-z0-9\-]+/g, '-');
  }

  function capture() {
    var query = parseQuery(loc.search);
    var params = {};
    var found = false;
    for (var i = 0; i < KEYS.length; i++) {
      var k = KEYS[i], v = query[k];
      if (!v) { continue; }
      v = String(v).replace(/^\s+|\s+$/g, '');
      if (k.indexOf('utm_') === 0 && BAD.test(v)) { v = '[redacted]'; }
      if (v) { params[k] = v.slice(0, MAXV); found = true; }
    }
    var ref = externalRef();
    var stored = load();
    if (found || ref) {
      var touch = { params: params, lp: loc.pathname, at: now() };
      if (ref) { touch.ref = ref; }
      var data = { ft: stored && stored.ft ? stored.ft : touch, lt: touch };
      save(data);
      return data;
    }
    if (stored) {
      // Keep the session copy in step with the cookie.
      try { if (!w.sessionStorage.getItem(STORE)) { w.sessionStorage.setItem(STORE, JSON.stringify(stored)); } } catch (e) { /* ignore */ }
      return stored;
    }
    var direct = { params: {}, lp: loc.pathname, at: now() };
    var first = { ft: direct, lt: direct };
    save(first);
    return first;
  }

  function ftValue(ft) {
    if (!ft || !ft.at) { return ''; }
    var p = ft.params || {};
    var parts = [p.utm_source, p.utm_medium, p.utm_campaign, ft.ref, ft.lp, Math.floor(ft.at / 1000)];
    for (var i = 0; i < parts.length; i++) { parts[i] = String(parts[i] === undefined || parts[i] === null ? '' : parts[i]).replace(/\|/g, ' '); }
    return parts.join('|').slice(0, 300);
  }

  function isApply(link) {
    var href = link.getAttribute('href') || '';
    if (href.indexOf('/apply') === -1) { return false; }
    var host = String(link.hostname || '').toLowerCase().replace(/^www\./, '');
    return !host || host === String(loc.hostname).toLowerCase().replace(/^www\./, '') || APPLY_HOSTS.test(host);
  }

  function visitorId() {
    try { return w.adsInsights && w.adsInsights.vid ? w.adsInsights.vid() : null; } catch (e) { return null; }
  }

  // Rebuilds the link from its original address each time, so aid and opt-out stay current.
  function decorate(link, data, out) {
    var original = link.getAttribute('data-ads-href');
    if (original === null) {
      original = link.getAttribute('href') || '';
      link.setAttribute('data-ads-href', original);
    }
    var href = original;
    var hash = '';
    var hashAt = href.indexOf('#');
    if (hashAt !== -1) { hash = href.substring(hashAt); href = href.substring(0, hashAt); }
    var qAt = href.indexOf('?');
    var existing = parseQuery(qAt === -1 ? '' : href.substring(qAt));
    var add = [];
    var has = function (k) { return Object.prototype.hasOwnProperty.call(existing, k) && existing[k] !== ''; };
    var put = function (k, v) {
      if (v === undefined || v === null || v === '' || has(k)) { return; }
      existing[k] = v;
      add.push(encodeURIComponent(k) + '=' + encodeURIComponent(v));
    };
    if (!out && data) {
      var lt = data.lt || {};
      var params = lt.params || {};
      for (var i = 0; i < KEYS.length; i++) { put(KEYS[i], params[KEYS[i]]); }
      put('ref', lt.ref);
      put('lp', lt.lp);
      put('cta', link.getAttribute('data-pos'));
      put('cp', pageSlug());
      put('ft', ftValue(data.ft));
      put('aid', visitorId());
    }
    var sep = qAt === -1 ? '?' : (/[?&]$/.test(href) ? '' : '&');
    var next = add.length ? href + sep + add.join('&') + hash : original;
    if (link.getAttribute('href') !== next) { link.setAttribute('href', next); }
  }

  var state = null;

  function decorateAll() {
    var out = optedOut();
    var links = d.querySelectorAll('a[href*="/apply"]');
    for (var i = 0; i < links.length; i++) {
      try { if (isApply(links[i])) { decorate(links[i], state, out); } } catch (e) { /* skip this link */ }
    }
  }

  function onClick(event) {
    try {
      var el = event.target;
      while (el && el.nodeType === 1 && el.tagName !== 'A') { el = el.parentNode; }
      if (!el || el.nodeType !== 1 || !isApply(el)) { return; }
      var out = optedOut();
      if (out) { clear(); }
      decorate(el, state, out);
      if (out) { return; }
      var href = el.getAttribute('href') || '';
      var qAt = href.indexOf('?');
      var q = parseQuery(qAt === -1 ? '' : href.substring(qAt).split('#')[0]);
      w.dataLayer = w.dataLayer || [];
      w.dataLayer.push({ event: 'apply_click', course: q.course || '', page: loc.pathname });
    } catch (e) { /* never block navigation */ }
  }

  function run() {
    try {
      if (optedOut()) { clear(); state = null; } else { state = capture(); }
    } catch (e) { state = null; }
    try { decorateAll(); } catch (e) { /* ignore */ }
  }

  w.adsAttribution = {
    clear: function () { try { clear(); state = null; decorateAll(); } catch (e) { /* ignore */ } }
  };

  try {
    if (d.addEventListener) { d.addEventListener('click', onClick, true); }
    if (d.readyState === 'loading') {
      d.addEventListener('DOMContentLoaded', run);
    } else {
      run();
    }
  } catch (e) { /* never throw */ }
})(window, document);
