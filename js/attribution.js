/*
 * Africa Data School: campaign attribution for Apply links.
 *
 * 1. Saves utm_* / gclid / fbclid from the landing URL (plus the landing path)
 *    in sessionStorage and a 30-day first-party cookie.
 * 2. With no campaign in the URL and nothing saved yet, works out the source
 *    from document.referrer (search engine, social network, other site, direct).
 * 3. Adds the saved values, the landing path (lp) and a default
 *    utm_campaign=site-<page> to every link to the application form
 *    (a[href*="/apply/"]) without overwriting values the link already has.
 *    A data-pos attribute on a link becomes utm_content.
 * 4. Pushes {event: 'apply_click', course, page} to the GTM dataLayer on click.
 *
 * No dependencies, ES5 only, and it never throws.
 */
(function () {
  'use strict';

  var KEYS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'gclid', 'fbclid'];
  var STORE = 'ads_attr';
  var COOKIE_DAYS = 30;
  var OWN_HOSTS = /(^|\.)africadataschool\.com$|(^|\.)africadataschool\.netlify\.app$/i;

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
      if (!(k in out)) { out[k] = v; }
    }
    return out;
  }

  function readCookie(name) {
    try {
      var all = document.cookie ? document.cookie.split('; ') : [];
      for (var i = 0; i < all.length; i++) {
        var eq = all[i].indexOf('=');
        if (eq > 0 && all[i].substring(0, eq) === name) { return safeDecode(all[i].substring(eq + 1)); }
      }
    } catch (e) { /* ignore */ }
    return null;
  }

  function save(data) {
    var json = JSON.stringify(data);
    try { window.sessionStorage.setItem(STORE, json); } catch (e) { /* storage blocked */ }
    try {
      var secure = location.protocol === 'https:' ? '; Secure' : '';
      document.cookie = STORE + '=' + encodeURIComponent(json) + '; Max-Age=' + (COOKIE_DAYS * 86400) +
        '; Path=/; SameSite=Lax' + secure;
    } catch (e) { /* cookies blocked */ }
  }

  function load() {
    var raw = null;
    try { raw = window.sessionStorage.getItem(STORE); } catch (e) { /* ignore */ }
    if (!raw) { raw = readCookie(STORE); }
    if (!raw) { return null; }
    try {
      var data = JSON.parse(raw);
      if (data && typeof data === 'object' && data.params && typeof data.params === 'object') { return data; }
    } catch (e) { /* bad value */ }
    return null;
  }

  function hostOf(url) {
    var m = /^[a-z][a-z0-9+.\-]*:\/\/([^\/?#:]+)/i.exec(url || '');
    return m ? m[1].toLowerCase() : '';
  }

  function fromReferrer(ref) {
    var host = hostOf(ref);
    if (!host || host === location.hostname.toLowerCase() || OWN_HOSTS.test(host)) {
      return { utm_source: 'direct', utm_medium: 'site' };
    }
    var h = host.replace(/^www\./, '');
    if (/(^|\.)google\.[a-z.]+$/.test(h)) { return { utm_source: 'google', utm_medium: 'organic' }; }
    if (/(^|\.)bing\.com$/.test(h)) { return { utm_source: 'bing', utm_medium: 'organic' }; }
    if (/(^|\.)duckduckgo\.com$/.test(h)) { return { utm_source: 'duckduckgo', utm_medium: 'organic' }; }
    if (/(^|\.)yahoo\.[a-z.]+$/.test(h)) { return { utm_source: 'yahoo', utm_medium: 'organic' }; }
    if (/(^|\.)facebook\.com$/.test(h) || h === 'fb.me') { return { utm_source: 'facebook', utm_medium: 'social' }; }
    if (/(^|\.)instagram\.com$/.test(h)) { return { utm_source: 'instagram', utm_medium: 'social' }; }
    if (/(^|\.)linkedin\.com$/.test(h) || h === 'lnkd.in') { return { utm_source: 'linkedin', utm_medium: 'social' }; }
    if (h === 't.co' || /(^|\.)(twitter|x)\.com$/.test(h)) { return { utm_source: 'twitter', utm_medium: 'social' }; }
    return { utm_source: h, utm_medium: 'referral' };
  }

  function pageSlug() {
    var path = (location.pathname || '/').replace(/\/+$/, '');
    var last = path.substring(path.lastIndexOf('/') + 1).replace(/\.html?$/i, '');
    if (!last || last === 'index') { return 'home'; }
    return last.toLowerCase().replace(/[^a-z0-9\-]+/g, '-');
  }

  function capture() {
    var query = parseQuery(location.search);
    var params = {};
    var found = false;
    for (var i = 0; i < KEYS.length; i++) {
      if (query[KEYS[i]]) { params[KEYS[i]] = query[KEYS[i]]; found = true; }
    }
    if (found) {
      var data = { params: params, lp: location.pathname };
      save(data);
      return data;
    }
    var stored = load();
    if (stored) {
      // Keep the session copy in step with the cookie.
      try { if (!window.sessionStorage.getItem(STORE)) { window.sessionStorage.setItem(STORE, JSON.stringify(stored)); } } catch (e) { /* ignore */ }
      return stored;
    }
    var derived = { params: fromReferrer(document.referrer), lp: location.pathname };
    save(derived);
    return derived;
  }

  function decorate(link, data) {
    var href = link.getAttribute('href');
    if (!href || href.indexOf('/apply/') === -1) { return; }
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
    var params = (data && data.params) || {};
    for (var i = 0; i < KEYS.length; i++) { put(KEYS[i], params[KEYS[i]]); }
    put('utm_campaign', 'site-' + pageSlug());
    var pos = link.getAttribute('data-pos');
    if (pos) { put('utm_content', pos); }
    put('lp', (data && data.lp) || location.pathname);
    if (!add.length) { return; }
    var sep = qAt === -1 ? '?' : (/[?&]$/.test(href) ? '' : '&');
    link.setAttribute('href', href + sep + add.join('&') + hash);
  }

  function decorateAll(data) {
    var links = document.querySelectorAll('a[href*="/apply/"]');
    for (var i = 0; i < links.length; i++) {
      try { decorate(links[i], data); } catch (e) { /* skip this link */ }
    }
  }

  function onClick(event) {
    try {
      var el = event.target;
      while (el && el.nodeType === 1 && el.tagName !== 'A') { el = el.parentNode; }
      if (!el || el.nodeType !== 1) { return; }
      var href = el.getAttribute('href') || '';
      if (href.indexOf('/apply/') === -1) { return; }
      var qAt = href.indexOf('?');
      var q = parseQuery(qAt === -1 ? '' : href.substring(qAt).split('#')[0]);
      window.dataLayer = window.dataLayer || [];
      window.dataLayer.push({ event: 'apply_click', course: q.course || '', page: location.pathname });
    } catch (e) { /* never block navigation */ }
  }

  function run() {
    var data = null;
    try { data = capture(); } catch (e) { data = null; }
    try { decorateAll(data); } catch (e) { /* ignore */ }
  }

  try {
    if (document.addEventListener) { document.addEventListener('click', onClick, true); }
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', run);
    } else {
      run();
    }
  } catch (e) { /* never throw */ }
})();
