// ==UserScript==
// @name         Video Speed – prędkość wideo ze skrótów (zamiennik Video Speed Controller)
// @namespace    jakubjakubiak.video-speed
// @version      1.1.0
// @description  Domyślnie tylko Instagram – strony wybierasz w menu Tampermonkey. S/D wolniej/szybciej, R reset, G ulubiona prędkość, Z/X ±10 s, V wskaźnik. Działa też na Instagramie (pilnuje, żeby strona nie resetowała prędkości).
// @author       Jakub Jakubiak
// @license      MIT
// @match        *://*/*
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_registerMenuCommand
// @run-at       document-start
// @homepageURL  https://github.com/JakubJakubiak/userscripts-tampermonkey
// @supportURL   https://github.com/JakubJakubiak/userscripts-tampermonkey/issues
// @updateURL    https://raw.githubusercontent.com/JakubJakubiak/userscripts-tampermonkey/main/video-speed.user.js
// @downloadURL  https://raw.githubusercontent.com/JakubJakubiak/userscripts-tampermonkey/main/video-speed.user.js
// ==/UserScript==

(function () {
  'use strict';

  /* ===================== USTAWIENIA ===================== */
  const CFG = {
    step: 0.1,          // S / D
    bigStep: 0.5,       // Shift+S / Shift+D
    seek: 10,           // Z / X (sekundy)
    preferred: 1.8,     // G
    min: 0.07,
    max: 16,
    rememberPerSite: true, // zapamiętuj prędkość osobno dla każdej strony
    keys: {             // e.code – niezależne od układu klawiatury
      slower: 'KeyS', faster: 'KeyD', reset: 'KeyR', preferred: 'KeyG',
      rewind: 'KeyZ', advance: 'KeyX', badge: 'KeyV',
    },
  };
  /* ====================================================== */

  /* ---------- na jakich stronach działa ----------
     Ustawiasz w menu Tampermonkey (ikona → ten skrypt). Zapisuje się osobno, więc aktualizacja skryptu tego nie kasuje.
     tryb 'list' = tylko strony z listy, 'all' = wszystkie strony */
  const DEFAULT_SITES = ['instagram.com'];
  const host = location.hostname.replace(/^www\./, '').toLowerCase();
  const siteMode = GM_getValue('siteMode', 'list');
  const sites = (GM_getValue('sites', DEFAULT_SITES) || []).map(x => String(x).trim().toLowerCase().replace(/^www\./, '')).filter(Boolean);
  const onList = sites.some(h => host === h || host.endsWith('.' + h));
  const enabled = siteMode === 'all' || onList;

  if (window.top === window) { // menu tylko w głównej ramce
    const reload = () => location.reload();
    if (siteMode === 'all') {
      GM_registerMenuCommand('🌍 Tryb: WSZYSTKIE strony → przełącz na „tylko wybrane”', () => { GM_setValue('siteMode', 'list'); reload(); });
    } else {
      GM_registerMenuCommand(onList ? `✅ Włączony na ${host} → wyłącz tutaj` : `⛔ Wyłączony na ${host} → włącz tutaj`, () => {
        const next = onList ? sites.filter(h => !(host === h || host.endsWith('.' + h))) : [...sites, host];
        GM_setValue('sites', next);
        reload();
      });
      GM_registerMenuCommand('🌍 Tryb: tylko wybrane → przełącz na WSZYSTKIE strony', () => { GM_setValue('siteMode', 'all'); reload(); });
    }
    GM_registerMenuCommand(`📋 Lista stron (${sites.length})…`, () => {
      const v = prompt('Strony, na których działa Video Speed (oddziel przecinkami).\nDomena obejmuje też subdomeny, np. instagram.com, youtube.com', sites.join(', '));
      if (v === null) return;
      GM_setValue('sites', v.split(',').map(x => x.trim().toLowerCase().replace(/^https?:\/\//, '').replace(/^www\./, '').replace(/\/.*$/, '')).filter(Boolean));
      reload();
    });
  }
  if (!enabled) return;

  const KEY = 'rate:' + location.hostname;
  // Prędkości poniżej tej wartości ustawiane przez stronę to sztuczki (np. 0 = pauza podczas przewijania) – nie przejmujemy ich
  const ADOPT_MIN = 0.25;
  let rate = CFG.rememberPerSite ? Number(GM_getValue(KEY, 1)) || 1 : 1;
  if (rate < ADOPT_MIN) { rate = 1; if (CFG.rememberPerSite) GM_setValue(KEY, 1); } // naprawa zapisanego 0.07× z wersji 1.0.0
  let lastRate = rate !== 1 ? rate : CFG.preferred; // do przełączania R
  let badgeOn = false;

  const clamp = v => Math.min(CFG.max, Math.max(CFG.min, Math.round(v * 100) / 100));
  const save = () => { if (CFG.rememberPerSite) GM_setValue(KEY, rate); };

  /* ---------- ustawianie prędkości ---------- */
  function apply(v) {
    if (Math.abs(v.playbackRate - rate) > 0.001) {
      v.__vsOwn = true;
      try { v.playbackRate = rate; } catch { /* np. live bez buforowania */ }
    }
  }
  const applyAll = () => document.querySelectorAll('video, audio').forEach(apply);

  function setRate(r) {
    rate = clamp(r);
    if (rate !== 1) lastRate = rate;
    save();
    applyAll();
    show();
  }

  // Strona (np. Instagram) resetuje prędkość przy każdym nowym filmie → przywracamy naszą.
  // Jeśli strona ustawi inną wartość niż 1× (np. menu YouTube), przyjmujemy ją jako nową.
  document.addEventListener('ratechange', e => {
    const v = e.target;
    if (!(v instanceof HTMLMediaElement)) return;
    if (v.__vsOwn) { v.__vsOwn = false; return; }
    const r = v.playbackRate;
    if (Math.abs(r - rate) < 0.001) return;
    // 0 / bardzo niska wartość = strona wstrzymuje film (przewijanie, buforowanie) – nie ruszamy,
    // strona sama przywróci prędkość, a wtedy wrócimy do naszej
    if (r < ADOPT_MIN) return;
    if (Math.abs(r - 1) < 0.001 && rate !== 1) apply(v);   // reset strony – przywróć naszą
    else if (r <= CFG.max) { rate = clamp(r); if (rate !== 1) lastRate = rate; save(); applyAll(); } // wybór z menu strony
  }, true);

  // nowe filmy (feed, rolki) – zdarzenia łapane w fazie capture działają dla wszystkich <video>
  for (const ev of ['loadedmetadata', 'loadeddata', 'play', 'playing', 'seeked']) {
    document.addEventListener(ev, e => { if (e.target instanceof HTMLMediaElement) apply(e.target); }, true);
  }

  /* ---------- który film jest "aktywny" ---------- */
  function activeVideo() {
    let best = null, score = 0;
    for (const v of document.querySelectorAll('video')) {
      const r = v.getBoundingClientRect();
      const w = Math.max(0, Math.min(r.right, innerWidth) - Math.max(r.left, 0));
      const h = Math.max(0, Math.min(r.bottom, innerHeight) - Math.max(r.top, 0));
      const s = w * h * (v.paused ? 1 : 4);
      if (s > score) { score = s; best = v; }
    }
    return best;
  }

  /* ---------- wskaźnik ---------- */
  let badge, hideT, followT;
  function ensureBadge() {
    if (badge || !document.body) return;
    badge = document.createElement('div');
    badge.style.cssText = 'position:fixed;z-index:2147483647;pointer-events:none;background:#000c;color:#fff;font:700 13px/1 system-ui,sans-serif;padding:6px 9px;border-radius:7px;opacity:0;transition:opacity .2s;top:0;left:0';
    document.body.appendChild(badge);
  }
  function position() {
    const v = activeVideo();
    if (!badge || !v) return false;
    const r = v.getBoundingClientRect();
    badge.style.top = Math.max(r.top + 10, 6) + 'px';
    badge.style.left = Math.max(r.left + 10, 6) + 'px';
    return true;
  }
  function show(text) {
    ensureBadge();
    if (!badge) return;
    badge.textContent = text || rate.toFixed(2) + '×';
    if (!position()) return;
    badge.style.opacity = '1';
    clearTimeout(hideT);
    if (!badgeOn) hideT = setTimeout(() => { badge.style.opacity = '0'; }, 1200);
  }
  function toggleBadge() {
    badgeOn = !badgeOn;
    clearInterval(followT);
    if (badgeOn) followT = setInterval(() => { if (badge) { badge.textContent = rate.toFixed(2) + '×'; badge.style.opacity = position() ? '1' : '0'; } }, 300);
    show(badgeOn ? 'Wskaźnik: stały' : 'Wskaźnik: chwilowy');
  }

  /* ---------- klawisze ---------- */
  function typing(e) {
    const t = e.composedPath ? e.composedPath()[0] : e.target;
    if (!t || !t.tagName) return false;
    return t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName);
  }

  window.addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey || typing(e)) return;
    if (!document.querySelector('video')) return; // bez filmów nie zabieramy klawiszy stronie
    const k = CFG.keys, s = e.shiftKey ? CFG.bigStep : CFG.step;
    const v = activeVideo();
    let handled = true;
    switch (e.code) {
      case k.slower: setRate(rate - s); break;
      case k.faster: setRate(rate + s); break;
      case k.reset: setRate(rate === 1 ? lastRate : 1); break;
      case k.preferred: setRate(rate === CFG.preferred ? 1 : CFG.preferred); break;
      case k.rewind: if (v) { v.currentTime = Math.max(0, v.currentTime - CFG.seek); show('−' + CFG.seek + ' s'); } break;
      case k.advance: if (v) { v.currentTime = Math.min(v.duration || Infinity, v.currentTime + CFG.seek); show('+' + CFG.seek + ' s'); } break;
      case k.badge: toggleBadge(); break;
      default: handled = false;
    }
    if (handled) { e.preventDefault(); e.stopImmediatePropagation(); }
  }, true);
})();
