/*
 * Africa Data School: first-party visit counter (see /privacy).
 * Counts page views, time on page and clicks on Apply, contact and outside links, and sends
 * them in small batches to our own server. No names, emails, phones, typed text or full URLs.
 * Off when "Count my visits" is switched off (ads_optout) or on staff devices (?ads_internal=1).
 * Global Privacy Control / Do Not Track, or "No thanks" while the consent notice runs in
 * opt-out mode, make the count anonymous (no browser id).
 * ES5, no dependencies, never throws.
 *
 * This is the readable source. Pages load the minified copy, js/ads-insights.js (kept under
 * 4 kB gzipped). After a change here, rebuild it with an ES5-safe minifier, for example:
 *   npx terser js/src/ads-insights.js -c -m --ecma 5 -o js/ads-insights.js
 */
(function (w, d) {
  'use strict';
  try {
    var ENDPOINT = w.ADS_INSIGHTS_ENDPOINT || 'https://dexvirtual-16-58-225-60.sslip.io/api/public/journey';
    var DAY = 864e5;
    var Q_MAX = 100;
    var nav = w.navigator || {};
    var loc = w.location;
    var UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
    var OWN = /(^|\.)africadataschool\.com$|^africadataschool\.netlify\.app$|^dexvirtual-zoom\.vercel\.app$|^dexvirtual-16-58-225-60\.sslip\.io$/;
    var BAD = /[^\s@]+@[^\s@]+\.[^\s@]+|(\+?254|0)[17]\d{8}|\d{9,}|eyJ[\w-]*\.[\w-]+\.[\w-]+/;
    var NAMES = { page_view: 1, engaged: 1, apply_click: 1, contact_click: 1, outbound_click: 1 };
    // slug, words of the label, normalised www paths (docs: course map)
    var COURSES = [
      ['data-science-in-person', 'data science in person', '/data-science-in-person'],
      ['data-science', 'data science', '/datascience /data-science-course-kenya /datascience-curriculum /zw /coursesgh'],
      ['data-analysis', 'data analysis', '/dataanalysis'],
      ['power-bi', 'power bi', '/dataanalysispowerbi'],
      ['web-development', 'web development', '/web-development'],
      ['mobile-development', 'mobile development', '/mobile-development'],
      ['digital-marketing', 'digital marketing', '/digital-marketing'],
      ['graphic-design', 'graphic design', '/graphic-desgign'],
      ['blockchain', 'blockchain', '/blockchain']
    ];

    var ls = null;
    try { ls = w.localStorage; ls.setItem('ads_t', '1'); ls.removeItem('ads_t'); } catch (e) { ls = null; }
    var get = function (k) { try { return ls ? ls.getItem(k) : null; } catch (e) { return null; } };
    var set = function (k, v) { try { if (ls) { ls.setItem(k, v); } } catch (e) { /* full or blocked */ } };
    var del = function (k) { try { if (ls) { ls.removeItem(k); } } catch (e) { /* blocked */ } };
    var now = function () { return new Date().getTime(); };
    var has = function (o, k) { return Object.prototype.hasOwnProperty.call(o, k); };

    var dec = function (v) { try { return decodeURIComponent(v.replace(/\+/g, ' ')); } catch (e) { return v; } };
    var query = function (s) {
      var o = {}, a = String(s || '').replace(/^\?/, '').split('&'), i, e, k;
      for (i = 0; i < a.length; i++) {
        if (!a[i]) { continue; }
        e = a[i].indexOf('=');
        k = dec(e < 0 ? a[i] : a[i].slice(0, e));
        if (!has(o, k)) { o[k] = e < 0 ? '' : dec(a[i].slice(e + 1)); }
      }
      return o;
    };

    var m = /[?&]ads_internal=([01])/.exec(loc.search);
    if (m) { if (m[1] === '1') { set('ads_internal', '1'); } else { del('ads_internal'); } }

    var signal = function () { return nav.globalPrivacyControl === true || nav.doNotTrack === '1' || w.doNotTrack === '1'; };
    var optedOut = function () { return get('ads_optout') === '1'; };
    var blocked = function () { return optedOut() || get('ads_internal') === '1'; };
    var anon = function () {
      if (signal()) { return true; }
      if (w.ADS_CONSENT_MODE === 'optin') { return false; }
      try { var c = JSON.parse(get('ads_consent') || 'null'); return !!c && c.ads === false; } catch (e) { return false; }
    };

    var uuid = function () {
      var c = w.crypto, b = [], i, h = '';
      if (c && c.randomUUID) { return c.randomUUID(); }
      if (c && c.getRandomValues) { b = c.getRandomValues(new Uint8Array(16)); } else { for (i = 0; i < 16; i++) { b[i] = Math.floor(Math.random() * 256); } }
      b[6] = (b[6] & 15) | 64;
      b[8] = (b[8] & 63) | 128;
      for (i = 0; i < 16; i++) { h += (b[i] + 256).toString(16).slice(1) + (i === 3 || i === 5 || i === 7 || i === 9 ? '-' : ''); }
      return h;
    };

    // Browser id: {id, at}; a new one after 395 days, never extended.
    var vid = function () {
      if (optedOut()) { return null; }
      if (anon()) { del('ads_vid'); return null; }
      if (!ls) { return null; }
      var v = null;
      try { v = JSON.parse(get('ads_vid') || 'null'); } catch (e) { v = null; }
      if (v && UUID.test(v.id) && typeof v.at === 'number' && now() - v.at < 395 * DAY && v.at < now() + DAY) { return v.id; }
      v = { id: String(uuid()).toLowerCase(), at: now() };
      set('ads_vid', JSON.stringify(v));
      return get('ads_vid') ? v.id : null;
    };

    var path = function () {
      var p = String(loc.pathname || '/').toLowerCase();
      if (p.length > 1) { p = p.replace(/\/+$/, ''); }
      p = p.replace(/\.html?$/, '').replace(/\/index$/, '') || '/';
      return p.slice(0, 200);
    };
    var words = function (s) { return ' ' + String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ') + ' '; };
    var pageCourse = function () {
      for (var i = 0; i < COURSES.length; i++) { if ((' ' + COURSES[i][2] + ' ').indexOf(' ' + path() + ' ') > -1) { return COURSES[i][0]; } }
      return '';
    };
    var textCourse = function (t) {
      t = words(t);
      for (var i = 0; i < COURSES.length; i++) { if (t.indexOf(' ' + COURSES[i][1] + ' ') > -1) { return COURSES[i][0]; } }
      return '';
    };
    var hostOf = function (u) {
      var r = /^[a-z][a-z0-9+.\-]*:\/\/([^\/?#:]+)/i.exec(u || '');
      return r ? r[1].toLowerCase().replace(/^www\./, '') : '';
    };
    var own = function (h) {
      return h === String(loc.hostname).toLowerCase().replace(/^www\./, '') || (OWN.test(h) && h !== 'blog.africadataschool.com');
    };

    var clean = function (v, n, lower) {
      v = String(v).replace(/^\s+|\s+$/g, '');
      if (BAD.test(v)) { return '[redacted]'; }
      v = v.slice(0, n);
      return lower ? v.toLowerCase() : v;
    };
    // Campaign keys, click-id letters and the referrer host of the landing URL.
    var landing = function () {
      var q = query(loc.search), x = {}, i, j, c = '', h;
      var U = [['utm_source', 100, 1], ['utm_medium', 50, 1], ['utm_campaign', 150], ['utm_term', 100], ['utm_content', 100]];
      var L = [['g', 'gclid gbraid wbraid'], ['f', 'fbclid'], ['m', 'msclkid'], ['t', 'ttclid'], ['l', 'li_fat_id'], ['x', 'twclid']];
      for (i = 0; i < U.length; i++) { if (q[U[i][0]] && clean(q[U[i][0]], 1)) { x[U[i][0]] = clean(q[U[i][0]], U[i][1], U[i][2]); } }
      for (i = 0; i < L.length; i++) {
        var keys = L[i][1].split(' ');
        for (j = 0; j < keys.length; j++) { if (has(q, keys[j])) { c += L[i][0]; break; } }
      }
      if (c) { x.click = c; }
      var r = String(d.referrer || '');
      if (/^android-app:\/\//i.test(r)) { x.ref = r.replace(/^(android-app:\/\/[^\/?#]+).*$/i, '$1').slice(0, 100); } else {
        h = hostOf(r);
        if (h && !own(h)) { x.ref = h.slice(0, 100); }
      }
      return x;
    };

    var ctx = function () {
      var tz = '', vw = w.innerWidth || (d.documentElement && d.documentElement.clientWidth) || 0;
      try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (e) { tz = ''; }
      return { tz: String(tz).slice(0, 40), lang: String(nav.language || '').slice(0, 8), wd: nav.webdriver === true ? 1 : 0, vw: vw < 576 ? 's' : (vw < 992 ? 'm' : 'l') };
    };

    // Queue: memory, mirrored to localStorage (100 events, 24 hours).
    var q = [], timer = null, retryAt = 0, backoff = 0;
    try {
      var saved = JSON.parse(get('ads_q') || '[]'), t0 = now();
      for (var s = 0; s < saved.length; s++) { if (saved[s] && UUID.test(saved[s].id) && t0 - saved[s].t < DAY) { q.push(saved[s]); } }
      q = q.slice(-Q_MAX);
    } catch (e) { q = []; }
    var saveQ = function () { if (q.length) { set('ads_q', JSON.stringify(q)); } else { del('ads_q'); } };
    var later = function (ms) { if (!timer) { timer = setTimeout(function () { timer = null; flush(); }, ms); } };

    var KEEP = false;
    try { KEEP = !!w.fetch && typeof w.Request === 'function' && 'keepalive' in w.Request.prototype; } catch (e) { KEEP = false; }

    var retry = function (batch) {
      q = batch.concat(q).slice(-Q_MAX);
      saveQ();
      backoff = Math.min(backoff ? backoff * 2 : 5000, 60000);
      retryAt = now() + backoff;
      later(backoff);
    };
    var send = function (batch) {
      var body = JSON.stringify({ v: 1, s: 'www', vid: vid(), sent: now(), ctx: ctx(), e: batch });
      if (KEEP) {
        w.fetch(ENDPOINT, { method: 'POST', keepalive: true, mode: 'cors', credentials: 'omit', headers: { 'Content-Type': 'text/plain;charset=UTF-8' }, body: body })
          .then(function (r) { if (r.status === 429 || r.status >= 500) { retry(batch); } else { backoff = 0; } }, function () { retry(batch); });
        return;
      }
      try { if (nav.sendBeacon && nav.sendBeacon(ENDPOINT, new Blob([body], { type: 'text/plain' }))) { return; } } catch (e) { /* fall through */ }
      if (nav.sendBeacon) { retry(batch); }
    };
    var flush = function (leaving) {
      try {
        if (timer) { clearTimeout(timer); timer = null; }
        if (blocked()) { q = []; saveQ(); return; }
        if (!q.length || (!leaving && now() < retryAt)) { return; }
        for (var n = 0; q.length && n < 3; n++) {
          var batch = [], size = 0, one;
          while (q.length && batch.length < 25) {
            one = JSON.stringify(q[0]).length;
            if (batch.length && size + one > 14000) { break; }
            batch.push(q.shift());
            size += one;
          }
          send(batch);
        }
        saveQ();
        if (q.length) { later(5000); }
      } catch (e) { /* never throw */ }
    };
    var push = function (n, x, now_) {
      if (blocked()) { return; }
      q.push({ id: String(uuid()).toLowerCase(), n: n, t: now(), p: path(), x: x || {} });
      q = q.slice(-Q_MAX);
      saveQ();
      if (now_ || q.length >= 10) { flush(); } else { later(5000); }
    };

    // engaged: visible time since the last engaged send, at least 1 second.
    var visMs = 0, visFrom = d.visibilityState === 'hidden' || d.prerendering ? 0 : now();
    var engaged = function () {
      if (visFrom) { visMs += now() - visFrom; visFrom = 0; }
      if (visMs >= 1000) { push('engaged', { ms: Math.min(Math.round(visMs), 1800000) }); visMs = 0; }
    };

    var first = true;
    var pageView = function (restored) {
      var x = restored ? { restored: 1 } : (first ? landing() : {});
      first = false;
      push('page_view', x);
    };

    var posOf = function (a) {
      var p = a.getAttribute('data-pos'), n = a.parentNode, sec = '', t;
      if (p) { return p.slice(0, 40); }
      while (n && n.nodeType === 1) {
        t = n.nodeName.toLowerCase();
        if (t === 'nav' || t === 'header' || t === 'footer') { return t; }
        if (!sec && t === 'section' && n.id) { sec = n.id; }
        n = n.parentNode;
      }
      return (sec || 'body').slice(0, 40);
    };
    var lastHref = '', lastAt = 0;
    var onClick = function (ev) {
      try {
        var a = ev.target;
        while (a && a.nodeName !== 'A') { a = a.parentNode; }
        if (!a || !a.getAttribute) { return; }
        var href = a.getAttribute('href') || '';
        if (!href || href.charAt(0) === '#' || /^javascript:/i.test(href)) { return; }
        if (href === lastHref && now() - lastAt < 1000) { return; }
        lastHref = href;
        lastAt = now();
        var abs = a.href || href, pos = posOf(a), h, dest;
        if (href.indexOf('/apply') > -1) {
          push('apply_click', { course: (query((href.split('#')[0].split('?')[1]) || '').course || '').slice(0, 40), pos: pos }, 1);
        } else if (/^(https?:\/\/(wa\.me|api\.whatsapp\.com)\/|tel:|mailto:)/i.test(abs)) {
          var ch = /^tel:/i.test(abs) ? 'phone' : (/^mailto:/i.test(abs) ? 'email' : 'whatsapp');
          var c = ch === 'whatsapp' ? textCourse(query(abs.split('#')[0].split('?')[1]).text) : '';
          push('contact_click', { ch: ch, course: c || pageCourse(), pos: pos }, 1);
        } else if ((h = hostOf(abs)) && !own(h)) {
          dest = /(^|\.)dropbox\.com$/.test(h) ? 'syllabus' : /(^|\.)jotform\.com$/.test(h) ? 'jotform' : /(^|\.)learnlyafrica\.com$/.test(h) ? 'learnly' :
            /(^|\.)meetup\.com$/.test(h) ? 'meetup' : (h === 'blog.africadataschool.com' || /\.beehiiv\.com$/.test(h)) ? 'blog' : 'other';
          push('outbound_click', { dest: dest, host: h.slice(0, 60), pos: pos }, 1);
        }
      } catch (e) { /* never block navigation */ }
    };

    w.adsInsights = {
      vid: function () { try { return vid(); } catch (e) { return null; } },
      track: function (n, x) { try { if (has(NAMES, n)) { push(n, x && typeof x === 'object' ? x : {}); } } catch (e) { /* ignore */ } },
      setOptOut: function (on) {
        try {
          if (on) {
            set('ads_optout', '1');
            del('ads_vid');
            del('ads_q');
            q = [];
            if (w.adsAttribution && w.adsAttribution.clear) { w.adsAttribution.clear(); }
          } else {
            del('ads_optout');
          }
        } catch (e) { /* ignore */ }
      },
      isOptedOut: function () { try { return optedOut(); } catch (e) { return false; } }
    };

    var on = function (t, ev, fn) { if (t.addEventListener) { t.addEventListener(ev, function (e) { try { fn(e); } catch (x) { /* never throw */ } }, true); } };
    on(d, 'click', onClick);
    on(d, 'visibilitychange', function () {
      if (d.visibilityState === 'hidden') { engaged(); flush(true); } else if (!visFrom) { visFrom = now(); }
    });
    on(w, 'pagehide', function () { engaged(); flush(true); });
    on(w, 'pageshow', function (e) {
      if (e.persisted) { visMs = 0; visFrom = now(); pageView(true); }
    });

    var started = false;
    var start = function () { if (!started) { started = true; pageView(false); } };
    if (d.prerendering) {
      on(d, 'prerenderingchange', function () { visFrom = now(); start(); });
    } else if (d.readyState === 'loading') {
      on(d, 'DOMContentLoaded', start);
    } else {
      start();
    }
  } catch (e) { /* never throw */ }
})(window, document);
