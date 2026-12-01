// ==UserScript==
// @name         Audioteka – suwak prędkości do 3.0×
// @namespace    jakubjakubiak.audioteka-speed
// @version      1.2.0
// @description  Wbudowuje w menu prędkości Audioteki suwak 0.5–3.0× (strona pozwala tylko do 2×). Zapamiętuje ustawienie.
// @author       Jakub Jakubiak
// @license      MIT
// @match        https://audioteka.com/*
// @match        https://*.audioteka.com/*
// @grant        unsafeWindow
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_addStyle
// @run-at       document-start
// @homepageURL  https://github.com/JakubJakubiak/userscripts-tampermonkey
// @supportURL   https://github.com/JakubJakubiak/userscripts-tampermonkey/issues
// @updateURL    https://raw.githubusercontent.com/JakubJakubiak/userscripts-tampermonkey/main/audioteka-speed.user.js
// @downloadURL  https://raw.githubusercontent.com/JakubJakubiak/userscripts-tampermonkey/main/audioteka-speed.user.js
// ==/UserScript==

(function () {
  'use strict';

  /* ===================== USTAWIENIA ===================== */
  const CFG = {
    min: 0.5,
    max: 3.0,     // możesz podnieść np. do 4.0
    step: 0.05,
    presets: [1, 1.5, 2, 2.25, 2.5, 2.7, 2.8, 3],
  };
  /* ====================================================== */

  let rate = Number(GM_getValue('rate', 1)) || 1;
  const clamp = v => Math.min(CFG.max, Math.max(CFG.min, Math.round(v * 100) / 100));

  /* ---------- przechwytywanie odtwarzacza ---------- */
  // Odtwarzacz może trzymać <audio> poza stroną (new Audio()), więc łapiemy każde wywołanie play().
  const media = new Set();

  function apply(el) {
    try { el.preservesPitch = true; } catch { /* stare przeglądarki */ }
    if (Math.abs(el.playbackRate - rate) > 0.001) {
      el.__atOwn = true;
      try { el.playbackRate = rate; } catch { /* zbyt wysoka wartość dla danego formatu */ }
    }
  }

  function track(el) {
    if (!el || media.has(el)) return;
    media.add(el);
    // Strona przy zmianie rozdziału resetuje prędkość (max 2×) – zawsze wracamy do wartości z suwaka
    el.addEventListener('ratechange', () => {
      if (el.__atOwn) { el.__atOwn = false; return; }
      if (Math.abs(el.playbackRate - rate) > 0.001) apply(el);
    });
    for (const ev of ['loadedmetadata', 'play', 'playing']) el.addEventListener(ev, () => apply(el));
    apply(el);
  }

  try {
    const W = typeof unsafeWindow !== 'undefined' ? unsafeWindow : window;
    const proto = W.HTMLMediaElement.prototype;
    const origPlay = proto.play;
    const hooked = function () {
      try { track(this); } catch { /* nie blokuj odtwarzania */ }
      return origPlay.apply(this, arguments);
    };
    proto.play = typeof exportFunction === 'function' ? exportFunction(hooked, W) : hooked;
  } catch { /* zostaje skanowanie strony poniżej */ }

  document.addEventListener('play', e => { if (e.target instanceof HTMLMediaElement) track(e.target); }, true);
  setInterval(() => {
    document.querySelectorAll('audio, video').forEach(track);
    media.forEach(el => { if (!el.paused) apply(el); });
  }, 1000);

  function setRate(v) {
    rate = clamp(v);
    GM_setValue('rate', rate);
    media.forEach(apply);
    document.querySelectorAll('audio, video').forEach(apply);
    refresh();
  }

  /* ---------- suwak wbudowany w menu „Ustaw prędkość odtwarzania” ---------- */
  const SPEED_RE = /^\s*(\d+(?:[.,]\d+)?)\s*x\s*$/i;
  const fmt = v => v.toFixed(2) + 'x';

  GM_addStyle(`
    .at-inmenu{--at:#5b2bd1;padding:10px 16px 12px;border-bottom:1px solid rgba(0,0,0,.12);color:inherit;font:inherit;text-align:center;user-select:none}
    .at-inmenu .at-top{display:flex;align-items:center;gap:10px}
    .at-inmenu input{flex:1;accent-color:var(--at);cursor:pointer;margin:0}
    .at-inmenu .at-val{min-width:52px;font-weight:600;color:var(--at)}
    .at-inmenu .at-chips{display:flex;flex-wrap:wrap;gap:6px;justify-content:center;margin-top:9px}
    .at-inmenu button{all:unset;cursor:pointer;font:inherit;font-size:.9em;color:var(--at);padding:3px 9px;border-radius:8px;border:1px solid color-mix(in srgb,var(--at) 35%,transparent)}
    .at-inmenu button:hover{background:color-mix(in srgb,var(--at) 12%,transparent)}
    .at-inmenu button.on{background:var(--at);color:#fff;border-color:var(--at)}
  `);

  const blocks = new Set();
  function makeBlock(accent) {
    const b = document.createElement('div');
    b.className = 'at-inmenu';
    if (accent) b.style.setProperty('--at', accent);
    b.innerHTML = `
      <div class="at-top">
        <input type="range" min="${CFG.min}" max="${CFG.max}" step="${CFG.step}" list="at-ticks">
        <span class="at-val"></span>
      </div>
      <datalist id="at-ticks">${CFG.presets.map(p => `<option value="${p}"></option>`).join('')}</datalist>
      <div class="at-chips">${CFG.presets.filter(p => p > 2).map(p => `<button data-p="${p}">${p}x</button>`).join('')}</div>`;
    const range = b.querySelector('input');
    range.addEventListener('input', () => setRate(Number(range.value)));
    b.querySelectorAll('[data-p]').forEach(x => x.addEventListener('click', () => setRate(Number(x.dataset.p))));
    b.addEventListener('wheel', e => { e.preventDefault(); setRate(rate + (e.deltaY < 0 ? CFG.step : -CFG.step)); }, { passive: false });
    // kliknięcia w nasz blok nie mogą zamknąć menu ani wybrać opcji strony
    for (const ev of ['click', 'mousedown', 'mouseup', 'pointerdown', 'pointerup', 'touchstart']) {
      b.addEventListener(ev, e => e.stopPropagation());
    }
    blocks.add(b);
    return b;
  }

  function textNodes(root, test) {
    const out = [];
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, { acceptNode: n => test(n.nodeValue) ? 1 : 3 });
    while (w.nextNode()) out.push(w.currentNode);
    return out;
  }

  // Znajdź menu po nagłówku i wstaw suwak zaraz pod nim
  function injectIntoMenu() {
    for (const t of textNodes(document.body, v => /ustaw prędkość odtwarzania/i.test(v))) {
      const header = t.parentElement;
      if (!header || header.closest('.at-inmenu')) continue;
      // kontener menu = najbliższy przodek zawierający opcje typu „0.75x”
      let menu = header.parentElement, opts = [];
      while (menu && menu !== document.body) {
        opts = [...menu.querySelectorAll('*')].filter(e => !e.children.length && SPEED_RE.test(e.textContent));
        if (opts.length >= 2) break;
        menu = menu.parentElement;
      }
      if (!menu || menu === document.body || menu.querySelector(':scope .at-inmenu')) continue;
      let anchor = header;
      while (anchor.parentElement && anchor.parentElement !== menu) anchor = anchor.parentElement;
      const accent = getComputedStyle(opts[0]).color; // kolor jak w opcjach strony
      menu.insertBefore(makeBlock(accent), anchor.nextSibling);
      menu.dataset.atMenu = '1';
    }
  }

  // czy napis jest jedną z wielu opcji (lista prędkości) – takich nie ruszamy
  function inList(el) {
    let p = el;
    for (let i = 0; i < 4 && p.parentElement; i++) {
      p = p.parentElement;
      const n = [...p.querySelectorAll('*')].filter(e => !e.children.length && SPEED_RE.test(e.textContent)).length;
      if (n >= 2) return true;
    }
    return false;
  }

  // Napisy strony („Obecna prędkość: 2.00x”, przycisk „2.00x” w pasku) pokazują naszą prędkość
  function fixLabels() {
    for (const t of textNodes(document.body, v => /obecna prędkość/i.test(v) || SPEED_RE.test(v))) {
      const el = t.parentElement;
      if (!el || el.closest('.at-inmenu')) continue;
      if (/obecna prędkość/i.test(t.nodeValue)) {
        const nv = t.nodeValue.replace(/(\d+(?:[.,]\d+)?)\s*x/i, fmt(rate));
        if (nv !== t.nodeValue) t.nodeValue = nv;
      } else if (!el.closest('[data-at-menu]') && el.closest('button,[role="button"]') && !inList(el)) {
        if (t.nodeValue.trim() !== fmt(rate)) t.nodeValue = fmt(rate);
      }
    }
  }

  function refresh() {
    for (const b of blocks) {
      if (!b.isConnected) { blocks.delete(b); continue; }
      const r = b.querySelector('input');
      if (Number(r.value) !== rate) r.value = rate;
      b.querySelector('.at-val').textContent = fmt(rate);
      b.querySelectorAll('[data-p]').forEach(x => x.classList.toggle('on', Number(x.dataset.p) === rate));
    }
    fixLabels();
  }

  // Wybranie opcji z oryginalnej listy (0.75x … 2x) też ustawia naszą prędkość
  document.addEventListener('click', e => {
    const el = e.target instanceof Element ? e.target : null;
    if (!el || el.closest('.at-inmenu') || !el.closest('[data-at-menu]')) return;
    let n = el;
    while (n && !SPEED_RE.test(n.textContent || '') && n !== document.body) n = n.parentElement;
    const m = n && (n.textContent || '').match(SPEED_RE);
    if (m) setTimeout(() => setRate(parseFloat(m[1].replace(',', '.'))), 0);
  }, true);

  let pending = false;
  const tick = () => { pending = false; injectIntoMenu(); refresh(); };
  function startObserver() {
    new MutationObserver(() => { if (!pending) { pending = true; requestAnimationFrame(tick); } })
      .observe(document.body, { childList: true, subtree: true, characterData: true });
    tick();
  }

  if (document.body) startObserver();
  else document.addEventListener('DOMContentLoaded', startObserver);
})();
