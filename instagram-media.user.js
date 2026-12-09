// ==UserScript==
// @name         Instagram – kopiuj link / pobierz zdjęcia i wideo
// @namespace    jakubjakubiak.instagram-media
// @version      1.12.0
// @description  Pasek czasu z przewijaniem na filmach. Czyści linki z igsh (śladu Twojego konta). Pasek na zdjęciach i filmach Instagrama: kopiuj link, otwórz w pełnej rozdzielczości, pobierz. Karuzele: pobierz wszystko. Przywraca też prawy klik na zdjęciach.
// @author       Jakub Jakubiak
// @license      MIT
// @match        https://www.instagram.com/*
// @grant        GM_xmlhttpRequest
// @grant        GM_setClipboard
// @grant        GM_addStyle
// @grant        unsafeWindow
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_registerMenuCommand
// @connect      cdninstagram.com
// @connect      fbcdn.net
// @connect      *
// @run-at       document-idle
// @homepageURL  https://github.com/JakubJakubiak/userscripts-tampermonkey
// @supportURL   https://github.com/JakubJakubiak/userscripts-tampermonkey/issues
// @updateURL    https://raw.githubusercontent.com/JakubJakubiak/userscripts-tampermonkey/main/instagram-media.user.js
// @downloadURL  https://raw.githubusercontent.com/JakubJakubiak/userscripts-tampermonkey/main/instagram-media.user.js
// ==/UserScript==

(function () {
  'use strict';

  const IG_APP_ID = '936619743392459'; // publiczny identyfikator webowej aplikacji Instagrama
  const MIN_SIZE = 150;               // minimalny rozmiar zdjęcia/filmu, nad którym pokazuje się pasek
  // Zwykłe kopiowanie daje czysty link instagram.com (normalnie się otwiera).
  // Przycisk „💬 Na Discorda” daje link przez serwis embed – na Discordzie/Telegramie pokaże się film,
  // ale w przeglądarce ta strona tylko odsyła do aplikacji.
  const EMBED_DOMAIN = 'instagramfix.com'; // sprawdzone: działa z filmami na Discordzie

  GM_addStyle(`
    /* przezroczysta "zasłona" nad zdjęciami – po wyłączeniu działa prawy klik → Kopiuj adres obrazu */
    ._aagw{pointer-events:none!important}

    #igm-bar{position:fixed;z-index:2147483646;display:none;gap:4px;padding:4px;background:#000c;border-radius:10px;backdrop-filter:blur(6px);box-shadow:0 2px 10px #0006}
    #igm-bar button,#igm-panel button{all:unset;cursor:pointer;color:#fff;font:600 12px/1 system-ui,sans-serif;padding:6px 9px;border-radius:7px;background:#ffffff1f;white-space:nowrap}
    #igm-bar button:hover,#igm-panel button:hover{background:#ffffff45}
    #igm-seek{position:fixed;z-index:2147483646;display:none;align-items:center;gap:8px;padding:14px 10px 8px;box-sizing:border-box;pointer-events:none;background:linear-gradient(transparent,#000a);font:600 12px/1 system-ui,sans-serif;color:#fff;user-select:none;touch-action:none}
    #igm-seek>*{pointer-events:auto}
    #igm-seek .volw{display:flex;align-items:center;gap:2px}
    #igm-seek .volr{width:0;opacity:0;margin:0;accent-color:#fff;cursor:pointer;transition:width .15s,opacity .15s}
    #igm-seek .volw:hover .volr,#igm-seek .volr:focus{width:64px;opacity:1}
    #igm-seek .sb{all:unset;display:flex;align-items:center;justify-content:center;width:30px;height:30px;border-radius:50%;cursor:pointer;color:#fff;filter:drop-shadow(0 1px 2px #000a);transition:background .15s,transform .1s}
    #igm-seek .sb:hover{background:#ffffff2e}
    #igm-seek .sb:active{transform:scale(.88)}
    #igm-seek .t{min-width:34px;text-align:center;text-shadow:0 1px 3px #000;font-variant-numeric:tabular-nums}
    #igm-seek .track{position:relative;flex:1;height:4px;background:#ffffff40;border-radius:3px;cursor:pointer;transition:height .1s}
    #igm-seek:hover .track,#igm-seek.drag .track{height:7px}
    #igm-seek .buf,#igm-seek .fill{position:absolute;left:0;top:0;bottom:0;border-radius:3px;pointer-events:none}
    #igm-seek .buf{background:#ffffff66}
    #igm-seek .fill{background:#fff}
    #igm-seek .knob{position:absolute;top:50%;width:13px;height:13px;margin:-6.5px 0 0 -6.5px;border-radius:50%;background:#fff;box-shadow:0 0 4px #0008;opacity:0;pointer-events:none;transition:opacity .1s}
    #igm-seek:hover .knob,#igm-seek.drag .knob{opacity:1}
    #igm-seek .tip{position:absolute;bottom:14px;transform:translateX(-50%);background:#000d;padding:3px 6px;border-radius:5px;display:none;white-space:nowrap;pointer-events:none}
    #igm-toast{position:fixed;left:50%;bottom:40px;transform:translateX(-50%);z-index:2147483647;background:#000d;color:#fff;font:600 13px system-ui,sans-serif;padding:9px 14px;border-radius:9px;pointer-events:none;opacity:0;transition:opacity .2s}
    #igm-toast.on{opacity:1}
    #igm-panel{position:fixed;inset:0;z-index:2147483647;background:#000b;display:flex;align-items:center;justify-content:center}
    #igm-panel .box{background:#1c1c1e;color:#fff;border-radius:14px;padding:14px;max-width:min(92vw,760px);max-height:86vh;overflow:auto;font:13px system-ui,sans-serif}
    #igm-panel .top{display:flex;align-items:center;gap:8px;margin-bottom:10px}
    #igm-panel .top b{flex:1}
    #igm-panel .grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(160px,1fr));gap:10px}
    #igm-panel .item{background:#2c2c2e;border-radius:10px;overflow:hidden}
    #igm-panel .item img{display:block;width:100%;aspect-ratio:1;object-fit:cover}
    #igm-panel .item .row{display:flex;gap:4px;padding:6px;flex-wrap:wrap}
    #igm-panel .tag{position:relative}
    #igm-panel .tag span{position:absolute;left:6px;top:6px;background:#000b;padding:2px 6px;border-radius:5px;font-size:11px}
  `);

  /* ---------- czyszczenie linków z danych o Twoim koncie ---------- */
  // Instagram dokleja do udostępnianych linków ?igsh=… / ?igshid=… (identyfikator udostępnienia
  // powiązany z Twoim kontem) oraz utm_*. Zostawiamy tylko img_index (numer zdjęcia w karuzeli).
  function cleanIgUrl(u, embed) {
    try {
      const x = new URL(u);
      if (!/(^|\.)instagram\.com$/i.test(x.hostname)) return u;
      const idx = x.searchParams.get('img_index');
      x.search = '';
      x.hash = '';
      if (idx) x.searchParams.set('img_index', idx);
      // posty i rolki → kkinstagram (profile, relacje itd. zostają na instagram.com)
      const m = x.pathname.match(/^\/(?:[\w.]+\/)?(p|reels?|tv)\/([\w-]+)/);
      if (m) {
        x.hostname = embed ? EMBED_DOMAIN : 'www.instagram.com';
        x.pathname = `/${m[1] === 'p' || m[1] === 'tv' ? 'p' : 'reel'}/${m[2]}/`;
      }
      return x.href;
    } catch { return u; }
  }
  const cleanText = t => String(t).replace(/https?:\/\/(?:www\.)?instagram\.com\/[^\s"'<>]+/gi, u => cleanIgUrl(u));

  // 1) przycisk Instagrama „Kopiuj link” (navigator.clipboard.writeText)
  try {
    const W = typeof unsafeWindow !== 'undefined' ? unsafeWindow : window;
    const cb = W.navigator.clipboard;
    if (cb && cb.writeText) {
      const orig = cb.writeText.bind(cb);
      const patched = t => orig(cleanText(t));
      cb.writeText = typeof exportFunction === 'function' ? exportFunction(patched, W) : patched;
    }
  } catch { /* brak dostępu – zostaje obsługa Ctrl+C poniżej */ }

  // 2) zwykłe kopiowanie zaznaczonego tekstu (Ctrl+C)
  document.addEventListener('copy', e => {
    const sel = String(getSelection());
    const c = cleanText(sel);
    if (c !== sel && e.clipboardData) { e.clipboardData.setData('text/plain', c); e.preventDefault(); }
  }, true);

  /* ---------- UI ---------- */
  const bar = document.createElement('div');
  bar.id = 'igm-bar';
  bar.innerHTML = `
    <button data-act="copy" title="Kopiuj link do pliku">🔗 Kopiuj</button>
    <button data-act="open" title="Otwórz w pełnej rozdzielczości">↗ Otwórz</button>
    <button data-act="download" title="Pobierz">⬇ Pobierz</button>
    <button data-act="all" title="Wszystkie zdjęcia/filmy z posta">📚 Wszystkie</button>
    <button data-act="post" title="Czysty link do posta (bez śladu Twojego konta)">📋 Link do posta</button>
    <button data-act="embed" title="Link z podglądem filmu na Discordzie/Telegramie">💬 Na Discorda</button>`;
  document.body.appendChild(bar);

  const toastEl = document.createElement('div');
  toastEl.id = 'igm-toast';
  document.body.appendChild(toastEl);

  /* ---------- zapamiętany dźwięk ----------
     Instagram i przeglądarka startują filmy wyciszone. Gdy raz włączysz dźwięk (naszym 🔊 albo przyciskiem
     Instagrama), skrypt zapamięta to razem z głośnością i ustawi tak każdy kolejny film – także po odświeżeniu. */
  const SOUND_KEY = 'igSound';
  let soundPref = GM_getValue(SOUND_KEY, null); // { muted, volume } albo null = zachowanie Instagrama
  let lastUserInput = 0;
  const markUser = () => { lastUserInput = performance.now(); };
  for (const ev of ['pointerdown', 'keydown']) document.addEventListener(ev, markUser, true);

  function applySound(v) {
    if (!soundPref || !v) return;
    // przeglądarka pozwala włączyć dźwięk dopiero po pierwszym kliknięciu na stronie
    if (navigator.userActivation && !navigator.userActivation.hasBeenActive && !soundPref.muted) return;
    v.__igmSoundUntil = performance.now() + 80;
    if (Math.abs(v.volume - soundPref.volume) > 0.001) v.volume = soundPref.volume;
    if (v.muted !== soundPref.muted) v.muted = soundPref.muted;
  }
  for (const ev of ['play', 'playing', 'loadeddata']) {
    document.addEventListener(ev, e => { if (e.target && e.target.tagName === 'VIDEO') applySound(e.target); }, true);
  }
  document.addEventListener('volumechange', e => {
    const v = e.target;
    if (!v || v.tagName !== 'VIDEO') return;
    if (performance.now() < (v.__igmSoundUntil || 0)) return;      // nasza własna zmiana
    if (performance.now() - lastUserInput < 1000) {                 // zmiana przez Ciebie → zapamiętaj
      soundPref = { muted: v.muted, volume: v.volume };
      GM_setValue(SOUND_KEY, soundPref);
    } else {
      applySound(v);                                                // Instagram sam wyciszył nowy film → przywróć
    }
  }, true);
  // pierwsze kliknięcie na stronie odblokowuje dźwięk – ustaw go od razu na grającym filmie
  document.addEventListener('pointerdown', () => {
    if (soundPref && !soundPref.muted) document.querySelectorAll('video').forEach(v => { if (!v.paused) applySound(v); });
  }, { capture: true, once: true });
  GM_registerMenuCommand('🔇 Dźwięk: zapomnij ustawienie (wróć do wyciszania jak na Instagramie)', () => {
    GM_setValue(SOUND_KEY, null); soundPref = null; toast('Zapomniano ustawienie dźwięku');
  });

  /* ---------- pasek czasu na filmach ---------- */
  const seek = document.createElement('div');
  seek.id = 'igm-seek';
  const SKIP = 10; // sekundy dla przycisków ⏪ / ⏩
  const ICO = {
    back: `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3.5 12a8.5 8.5 0 1 0 2.5-6"/><path d="M3.5 3.5V8H8"/><text x="12.3" y="15.6" text-anchor="middle" font-size="7.5" font-weight="800" font-family="system-ui,sans-serif" fill="currentColor" stroke="none">${SKIP}</text></svg>`,
    fwd: `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20.5 12a8.5 8.5 0 1 1-2.5-6"/><path d="M20.5 3.5V8H16"/><text x="11.7" y="15.6" text-anchor="middle" font-size="7.5" font-weight="800" font-family="system-ui,sans-serif" fill="currentColor" stroke="none">${SKIP}</text></svg>`,
    play: '<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor"><path d="M7 4.5v15l12.5-7.5z"/></svg>',
    vol: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" fill="currentColor"/><path d="M15.5 9a4 4 0 0 1 0 6"/><path d="M18.2 6.5a7.5 7.5 0 0 1 0 11"/></svg>',
    volLow: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" fill="currentColor"/><path d="M15.5 9a4 4 0 0 1 0 6"/></svg>',
    mute: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" fill="currentColor"/><path d="M16 9.5l5 5M21 9.5l-5 5"/></svg>',
    pause: '<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor"><rect x="6" y="4.5" width="4" height="15" rx="1"/><rect x="14" y="4.5" width="4" height="15" rx="1"/></svg>',
  };
  seek.innerHTML = `<button class="sb back" title="Cofnij ${SKIP} s (←)">${ICO.back}</button><button class="sb pp" title="Pauza / odtwarzaj">${ICO.pause}</button><button class="sb fwd" title="Do przodu ${SKIP} s (→)">${ICO.fwd}</button>` +
    '<span class="t cur">0:00</span><div class="track"><div class="buf"></div><div class="fill"></div><div class="knob"></div><div class="tip"></div></div><span class="t dur">0:00</span>' +
    '<div class="volw"><input class="volr" type="range" min="0" max="1" step="0.05" title="Głośność"><button class="sb vol" title="Wycisz / włącz dźwięk (kółko myszy = głośność)"></button></div>';
  document.body.appendChild(seek);
  const track = seek.querySelector('.track');
  const $ = c => seek.querySelector(c);
  let seekVideo = null, dragging = false, seekRaf = 0;

  const fmtT = t => {
    if (!isFinite(t) || t < 0) t = 0;
    t = Math.floor(t);
    const h = Math.floor(t / 3600), m = Math.floor(t / 60) % 60, sec = String(t % 60).padStart(2, '0');
    return h ? `${h}:${String(m).padStart(2, '0')}:${sec}` : `${m}:${sec}`;
  };

  function placeSeek() {
    const v = seekVideo;
    if (!v || !v.isConnected || !(v.duration > 0) || !isFinite(v.duration)) { seek.style.display = 'none'; return false; }
    const r = v.getBoundingClientRect();
    const top = Math.max(0, r.top), bottom = Math.min(innerHeight, r.bottom);
    if (bottom - top < 60) { seek.style.display = 'none'; return false; }
    seek.style.display = 'flex';
    seek.style.left = r.left + 'px';
    seek.style.width = r.width + 'px';
    // nie zasłaniaj przycisków Instagrama na dole filmu (dźwięk, oznaczenia itp.) – stań nad nimi
    const lift = igControlsTop(v, r, bottom);
    seek.style.top = (Math.min(bottom, lift) - seek.offsetHeight) + 'px';
    return true;
  }

  // Najwyższy górny brzeg przycisków Instagrama w dolnym pasie filmu (odświeżane co 400 ms)
  let ctrlCache = { v: null, t: 0, top: Infinity };
  function igControlsTop(v, r, bottom) {
    const now = performance.now();
    if (ctrlCache.v === v && now - ctrlCache.t < 400) return ctrlCache.top;
    let top = Infinity;
    const band = 110; // jak wysoko nad dolną krawędzią szukać
    const root = postContainerOf(v) || v.parentElement;
    if (root) {
      for (const el of root.querySelectorAll('button, [role="button"], svg[aria-label]')) {
        if (seek.contains(el) || el.closest('.igm-dc, #igm-bar')) continue;
        const b = el.getBoundingClientRect();
        if (!b.width || !b.height || b.width > r.width * 0.6) continue;           // pomiń duże nakładki
        if (b.left >= r.right || b.right <= r.left) continue;                      // poza filmem w poziomie
        if (b.bottom > bottom + 2 || b.top < bottom - band) continue;              // tylko dolny pas filmu
        if (b.top < top) top = b.top;
      }
    }
    ctrlCache = { v, t: now, top: isFinite(top) ? top - 4 : Infinity };
    return ctrlCache.top;
  }

  function renderSeek() {
    seekRaf = 0;
    const v = seekVideo;
    if (!v || !placeSeek()) return;
    const d = v.duration, p = Math.min(1, v.currentTime / d) * 100;
    $('.fill').style.width = p + '%';
    $('.knob').style.left = p + '%';
    let b = 0;
    for (let i = 0; i < v.buffered.length; i++) if (v.buffered.start(i) <= v.currentTime) b = Math.max(b, v.buffered.end(i));
    $('.buf').style.width = Math.min(100, b / d * 100) + '%';
    $('.cur').textContent = fmtT(v.currentTime);
    const pp = $('.pp'), want = v.paused ? 'play' : 'pause';
    if (pp.dataset.s !== want) { pp.dataset.s = want; pp.innerHTML = ICO[want]; }
    const vs = v.muted || v.volume === 0 ? 'mute' : v.volume < 0.5 ? 'volLow' : 'vol';
    if (volBtn.dataset.s !== vs) { volBtn.dataset.s = vs; volBtn.innerHTML = ICO[vs]; }
    if (document.activeElement !== volR) volR.value = v.muted ? 0 : v.volume;
    $('.dur').textContent = fmtT(d);
    seekRaf = requestAnimationFrame(renderSeek);
  }

  function showSeek(v) {
    if (seekVideo !== v) seekVideo = v;
    if (!seekRaf) seekRaf = requestAnimationFrame(renderSeek);
  }
  function hideSeek() {
    if (dragging) return;
    seekVideo = null;
    seek.style.display = 'none';
    cancelAnimationFrame(seekRaf);
    seekRaf = 0;
  }

  const posToTime = clientX => {
    const r = track.getBoundingClientRect();
    return Math.min(1, Math.max(0, (clientX - r.left) / r.width)) * (seekVideo?.duration || 0);
  };
  function seekTo(clientX) {
    if (!seekVideo) return;
    seekVideo.currentTime = posToTime(clientX);
  }

  // kliknięcia w pasek nie mogą dojść do Instagrama (pauza, polubienie, przejście dalej)
  // (faza bąbelkowa – najpierw obsługują je nasze przyciski, potem zatrzymujemy)
  for (const ev of ['click', 'dblclick', 'pointerdown', 'mousedown', 'mouseup', 'pointerup', 'touchstart', 'touchend']) {
    seek.addEventListener(ev, e => { e.stopPropagation(); if (ev === 'click' || ev === 'dblclick') e.preventDefault(); });
  }
  function skip(sec) {
    const v = seekVideo;
    if (!v || !(v.duration > 0)) return;
    v.currentTime = Math.max(0, Math.min(v.duration - 0.05, v.currentTime + sec));
    toast((sec > 0 ? '⏩ +' : '⏪ −') + Math.abs(sec) + ' s');
  }
  seek.querySelector('.back').addEventListener('click', () => skip(-SKIP));
  seek.querySelector('.fwd').addEventListener('click', () => skip(SKIP));
  const volBtn = seek.querySelector('.vol'), volR = seek.querySelector('.volr');
  volBtn.addEventListener('click', () => {
    const v = seekVideo;
    if (!v) return;
    if (v.muted || v.volume === 0) { v.muted = false; if (v.volume === 0) v.volume = 0.5; }
    else v.muted = true;
  });
  volR.addEventListener('input', () => {
    const v = seekVideo;
    if (!v) return;
    v.volume = Number(volR.value);
    v.muted = v.volume === 0;
  });
  seek.querySelector('.volw').addEventListener('wheel', e => {
    const v = seekVideo;
    if (!v) return;
    e.preventDefault(); e.stopPropagation();
    markUser();
    v.volume = Math.max(0, Math.min(1, Math.round((v.volume + (e.deltaY < 0 ? 0.05 : -0.05)) * 100) / 100));
    v.muted = v.volume === 0;
    toast('🔊 ' + Math.round(v.volume * 100) + '%');
  }, { passive: false });
  seek.querySelector('.pp').addEventListener('click', () => {
    const v = seekVideo;
    if (!v) return;
    if (v.paused) v.play().catch(() => {}); else v.pause();
  });
  // strzałki ← / → gdy kursor jest nad filmem (Shift = 30 s)
  window.addEventListener('keydown', e => {
    if (!seekVideo || seek.style.display === 'none' || e.ctrlKey || e.metaKey || e.altKey) return;
    const t = e.target;
    if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault(); e.stopImmediatePropagation();
    skip((e.key === 'ArrowRight' ? 1 : -1) * (e.shiftKey ? 30 : SKIP / 2));
  }, true);
  track.addEventListener('pointerdown', e => {
    e.preventDefault(); e.stopPropagation();
    dragging = true;
    seek.classList.add('drag');
    track.setPointerCapture(e.pointerId);
    seekTo(e.clientX);
  });
  track.addEventListener('pointermove', e => {
    const tip = $('.tip');
    const r = track.getBoundingClientRect();
    tip.style.display = 'block';
    tip.style.left = Math.min(r.width, Math.max(0, e.clientX - r.left)) + 'px';
    tip.textContent = fmtT(posToTime(e.clientX));
    if (dragging) seekTo(e.clientX);
  });
  track.addEventListener('pointerleave', () => { if (!dragging) $('.tip').style.display = 'none'; });
  const endDrag = e => {
    if (!dragging) return;
    dragging = false;
    seek.classList.remove('drag');
    $('.tip').style.display = 'none';
    try { track.releasePointerCapture(e.pointerId); } catch { /* już zwolnione */ }
  };
  track.addEventListener('pointerup', endDrag);
  track.addEventListener('pointercancel', endDrag);
  // kółko myszy nad paskiem = ±5 s
  seek.addEventListener('wheel', e => {
    if (!seekVideo || e.target.closest('.volw')) return;
    e.preventDefault(); e.stopPropagation();
    seekVideo.currentTime = Math.max(0, Math.min(seekVideo.duration, seekVideo.currentTime + (e.deltaY < 0 ? 5 : -5)));
  }, { passive: false });
  let toastT;
  function toast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add('on');
    clearTimeout(toastT);
    toastT = setTimeout(() => toastEl.classList.remove('on'), 1800);
  }

  /* ---------- wykrywanie mediów pod kursorem ---------- */
  let current = null;   // aktualne <img>/<video>
  let mouse = { x: 0, y: 0 };
  let hideT;

  function mediaAt(x, y) {
    for (const el of document.elementsFromPoint(x, y)) {
      if (el === bar || bar.contains(el) || el === seek || seek.contains(el)) return 'bar';
      if (el.tagName === 'IMG' || el.tagName === 'VIDEO') {
        const r = el.getBoundingClientRect();
        if (r.width >= MIN_SIZE && r.height >= MIN_SIZE) return el;
      }
    }
    return null;
  }

  function placeBar() {
    if (!current || !current.isConnected) { bar.style.display = 'none'; return; }
    const r = current.getBoundingClientRect();
    bar.style.display = 'flex';
    bar.style.top = Math.max(r.top + 8, 8) + 'px';
    bar.style.left = Math.max(r.right - bar.offsetWidth - 8, r.left + 8) + 'px';
    // "Wszystkie" tylko gdy znamy post
    const hasPost = postRef(current) ? '' : 'none';
    bar.querySelector('[data-act="all"]').style.display = hasPost;
    bar.querySelector('[data-act="post"]').style.display = hasPost;
    // gdy post ma już ikony w kolumnie, nie dublujemy ich na pasku
    const pc = postContainerOf(current);
    const side = !!(pc && pc.querySelector('[data-igm-side]'));
    bar.querySelector('[data-act="embed"]').style.display = hasPost || side ? 'none' : '';
    bar.querySelector('[data-act="post"]').style.display = hasPost || side ? 'none' : '';
    bar.querySelector('[data-act="download"]').style.display = side ? 'none' : '';
  }

  let raf = 0;
  function update() {
    raf = 0;
    const m = mediaAt(mouse.x, mouse.y);
    if (m === 'bar' || dragging) { clearTimeout(hideT); return; }
    if (m) {
      clearTimeout(hideT);
      if (m !== current) current = m;
      placeBar();
      if (m.tagName === 'VIDEO') showSeek(m); else hideSeek();
    } else if (current) {
      clearTimeout(hideT);
      hideT = setTimeout(() => { current = null; bar.style.display = 'none'; hideSeek(); }, 400);
    }
  }
  const schedule = () => { if (!raf) raf = requestAnimationFrame(update); };
  document.addEventListener('mousemove', e => { mouse = { x: e.clientX, y: e.clientY }; schedule(); }, { passive: true });
  window.addEventListener('scroll', schedule, { passive: true, capture: true });

  /* ---------- adresy plików ---------- */
  function bestImgUrl(img) {
    let best = img.currentSrc || img.src, bestW = 0;
    for (const part of (img.srcset || '').split(',')) {
      const [u, w] = part.trim().split(/\s+/);
      const n = parseInt(w, 10) || 0;
      if (u && n > bestW) { bestW = n; best = u; }
    }
    return best;
  }

  // Skąd wziąć post: link w <article>, adres strony (/p/, /reel/) albo relacja (/stories/user/ID)
  function postRef(media) {
    const re = /\/(?:p|reel|reels|tv)\/([\w-]+)/;
    const art = media.closest('article');
    if (art) {
      for (const a of art.querySelectorAll('a[href]')) {
        const m = a.getAttribute('href').match(re);
        if (m) return { code: m[1] };
      }
    }
    const story = location.pathname.match(/\/stories\/[^/]+\/(\d+)/);
    if (story) return { id: story[1] };
    const m = location.pathname.match(re);
    if (m) return { code: m[1] };
    // okno posta otwarte nad feedem (modal) – link w oknie dialogowym
    const dlg = media.closest('[role="dialog"]');
    if (dlg) {
      for (const a of dlg.querySelectorAll('a[href]')) {
        const mm = a.getAttribute('href').match(re);
        if (mm) return { code: mm[1] };
      }
    }
    return null;
  }

  function codeToId(code) {
    const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
    let id = 0n;
    for (const c of code.slice(0, 11)) id = id * 64n + BigInt(A.indexOf(c));
    return id.toString();
  }

  const infoCache = new Map();
  async function fetchPost(ref) {
    const id = ref.id || codeToId(ref.code);
    if (!infoCache.has(id)) {
      infoCache.set(id, (async () => {
        const r = await fetch(`/api/v1/media/${id}/info/`, {
          credentials: 'include',
          headers: { 'x-ig-app-id': IG_APP_ID, 'x-requested-with': 'XMLHttpRequest' },
        });
        if (!r.ok) throw new Error('HTTP ' + r.status);
        const j = await r.json();
        const it = j.items && j.items[0];
        if (!it) throw new Error('brak danych');
        const user = it.user?.username || 'instagram';
        const list = (it.carousel_media || [it]).map((m, i) => {
          const imgs = (m.image_versions2?.candidates || []).slice().sort((a, b) => b.width - a.width);
          const vids = (m.video_versions || []).slice().sort((a, b) => (b.width || 0) - (a.width || 0));
          return {
            type: vids.length ? 'video' : 'image',
            url: vids.length ? vids[0].url : imgs[0]?.url,
            thumb: imgs[imgs.length > 2 ? imgs.length - 2 : 0]?.url || imgs[0]?.url,
            name: `${user}_${ref.code || id}_${i + 1}`,
          };
        });
        return { user, list };
      })().catch(e => { infoCache.delete(id); throw e; }));
    }
    return infoCache.get(id);
  }

  // Zwraca { url, name } dla konkretnego zdjęcia/filmu
  async function resolve(media) {
    if (media.tagName === 'IMG') {
      const url = bestImgUrl(media);
      if (url && !url.startsWith('blob:')) return { url, name: 'instagram_' + Date.now() };
    }
    // filmy są jako blob: – prawdziwy adres trzeba wziąć z API
    const ref = postRef(media);
    if (!ref) throw new Error('Nie znalazłem posta dla tego filmu');
    const post = await fetchPost(ref);
    const vids = post.list.filter(m => m.type === 'video');
    if (post.list.length === 1) return post.list[0];
    if (vids.length === 1 && media.tagName === 'VIDEO') return vids[0];
    return { multi: post };
  }

  /* ---------- akcje ---------- */
  function extOf(url, type) {
    const m = (new URL(url)).pathname.match(/\.(\w{3,4})$/);
    return m ? m[1] : (type === 'video' ? 'mp4' : 'jpg');
  }

  function download(url, name, type) {
    toast('Pobieranie…');
    GM_xmlhttpRequest({
      method: 'GET', url, responseType: 'blob', anonymous: true,
      onload: r => {
        if (r.status < 200 || r.status >= 300) return toast('Błąd pobierania (' + r.status + ')');
        const a = document.createElement('a');
        a.href = URL.createObjectURL(r.response);
        a.download = `${name}.${extOf(url, type)}`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(a.href), 30000);
        toast('Pobrano ✔');
      },
      onerror: () => toast('Błąd pobierania'),
    });
  }

  function doAction(act, item) {
    if (act === 'copy') { GM_setClipboard(item.url, 'text'); toast('Skopiowano link ✔'); }
    else if (act === 'open') window.open(item.url, '_blank', 'noopener');
    else if (act === 'download') download(item.url, item.name, item.type);
  }

  function showPanel(post) {
    document.getElementById('igm-panel')?.remove();
    const p = document.createElement('div');
    p.id = 'igm-panel';
    p.innerHTML = `<div class="box"><div class="top"><b>@${post.user} – ${post.list.length} plików</b>
      <button data-all>⬇ Pobierz wszystkie</button><button data-close>✕</button></div><div class="grid"></div></div>`;
    const grid = p.querySelector('.grid');
    post.list.forEach((m, i) => {
      const it = document.createElement('div');
      it.className = 'item';
      it.innerHTML = `<div class="tag"><img referrerpolicy="no-referrer"><span>${i + 1} · ${m.type === 'video' ? '🎬 wideo' : '🖼 zdjęcie'}</span></div>
        <div class="row"><button data-a="copy">🔗</button><button data-a="open">↗</button><button data-a="download">⬇</button></div>`;
      it.querySelector('img').src = m.thumb || '';
      it.querySelectorAll('button').forEach(b => b.onclick = () => doAction(b.dataset.a, m));
      grid.appendChild(it);
    });
    p.querySelector('[data-close]').onclick = () => p.remove();
    p.querySelector('[data-all]').onclick = () => post.list.forEach((m, i) => setTimeout(() => download(m.url, m.name, m.type), i * 400));
    p.addEventListener('click', e => { if (e.target === p) p.remove(); });
    document.addEventListener('keydown', function esc(e) { if (e.key === 'Escape') { p.remove(); document.removeEventListener('keydown', esc); } });
    document.body.appendChild(p);
  }

  /* ---------- link na Discorda ---------- */
  async function embedUrl(media, ref) {
    let url = cleanIgUrl(ref.code ? `https://www.instagram.com/p/${ref.code}/` : location.href, true);
    if (ref.code) {
      // serwis embed daje film tylko dla /reel/ – Instagram w feedzie podaje /p/ także dla filmów
      let video = !!media && media.tagName === 'VIDEO', idx = 0;
      try {
        const post = await fetchPost(ref);
        const vi = post.list.findIndex(m => m.type === 'video');
        if (vi >= 0) { video = true; if (post.list.length > 1) idx = vi + 1; }
      } catch { /* brak API – zostaje wykrycie po <video> */ }
      if (video) url = `https://${EMBED_DOMAIN}/${idx ? 'p' : 'reel'}/${ref.code}/${idx ? '?img_index=' + idx : ''}`;
    }
    return url;
  }
  async function copyEmbed(media, ref) {
    ref = ref || (media && postRef(media));
    if (!ref) { toast('Nie znalazłem posta'); return false; }
    GM_setClipboard(await embedUrl(media, ref), 'text');
    toast('Skopiowano link na Discorda ✔');
    return true;
  }

  /* ---------- ikona „Discord” nad sercem (styl Instagrama) ---------- */
  const LIKE_RE = /^(like|unlike|lubię to!?|nie lubię( tego)?|anuluj polubienie|cofnij polubienie|polub)$/i;
  const SHARE_RE = /^(share|share post|udostępnij|udostępnij post|wyślij)$/i;
  // własna ikona: dymek czatu z napisem DC (obrys 2px, 24×24 jak ikony Instagrama)
  const DC_SVG = '<svg aria-label="Kopiuj link na Discorda" fill="none" height="24" width="24" viewBox="0 0 24 24" role="img"><path d="M4.5 3.5h15a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2h-8.2L6.5 21v-3.5h-2a2 2 0 0 1-2-2v-10a2 2 0 0 1 2-2z" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><text x="12" y="13.9" text-anchor="middle" font-family="system-ui,Segoe UI,Arial,sans-serif" font-size="7.6" font-weight="800" fill="currentColor" letter-spacing="-.2">DC</text></svg>';
  const OK_SVG = '<svg fill="none" height="24" width="24" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';

  GM_addStyle(`
    .igm-dc{display:flex;flex-direction:column;align-items:center;justify-content:center;cursor:pointer;color:inherit;background:none;border:0;padding:8px;gap:4px;font:600 12px/1 system-ui,sans-serif;-webkit-tap-highlight-color:transparent}
    .igm-dc svg,.igm-dc .igm-ico{display:block;transition:opacity .15s,transform .15s}
    .igm-dc .igm-ico{width:24px;height:24px;object-fit:contain;filter:var(--igm-ico-filter,brightness(0))}
    .igm-dc:hover svg,.igm-dc:hover .igm-ico{opacity:.6}
    .igm-dc:active svg,.igm-dc:active .igm-ico{transform:scale(.88)}
    .igm-dc.row{flex-direction:row;padding:8px}
    .igm-dc.row span{display:none}
  `);

  // kontener posta, do którego należy kolumna/pasek ikon
  function postContainerOf(node) {
    let p = node;
    for (let i = 0; i < 25 && p && p !== document.body; i++, p = p.parentElement) {
      if (p.tagName === 'ARTICLE') return p;
      if (p.querySelector('video') || [...p.querySelectorAll('img')].some(im => im.getBoundingClientRect().width >= MIN_SIZE)) return p;
    }
    return null;
  }
  function mediaIn(container) {
    if (!container) return null;
    const v = container.querySelector('video');
    if (v) return v;
    let best = null, area = 0;
    for (const im of container.querySelectorAll('img')) {
      const r = im.getBoundingClientRect(), a = r.width * r.height;
      if (a > area && r.width >= MIN_SIZE) { area = a; best = im; }
    }
    return best;
  }

  const DL_SVG = '<svg aria-label="Pobierz" fill="none" height="24" width="24" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" role="img"><path d="M12 3.5v11.5"/><path d="M7 10.5l5 5 5-5"/><path d="M4 17.5v1.5a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-1.5"/></svg>';
  const LINK_SVG = '<svg aria-label="Kopiuj link" fill="none" height="24" width="24" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" role="img"><path d="M9.5 14.5l5-5"/><path d="M11 6.5l1.2-1.2a4.2 4.2 0 0 1 6 6L17 12.5"/><path d="M13 17.5l-1.2 1.2a4.2 4.2 0 0 1-6-6L7 11.5"/></svg>';

  /* ---------- własna ikona DC (menu Tampermonkey) ----------
     Obrazek zapisuje się jako data: w pamięci skryptu – działa mimo blokad Instagrama i przetrwa aktualizacje. */
  const customDc = GM_getValue('dcIcon', '');
  const toDataUrl = blob => new Promise((ok, err) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = err; r.readAsDataURL(blob); });
  function saveIcon(dataUrl) { GM_setValue('dcIcon', dataUrl); toast('Zapisano ikonę DC – odświeżam…'); setTimeout(() => location.reload(), 700); }
  GM_registerMenuCommand('🖼 Ikona DC: wybierz plik z dysku…', () => {
    const inp = document.createElement('input');
    inp.type = 'file';
    inp.accept = 'image/png,image/svg+xml,image/webp,image/jpeg,image/gif';
    inp.onchange = async () => { const f = inp.files && inp.files[0]; if (f) saveIcon(await toDataUrl(f)); };
    inp.click();
  });
  GM_registerMenuCommand('📋 Ikona DC: wklej kod SVG albo adres obrazka…', () => {
    const u = (prompt('Wklej kod <svg>…</svg> albo adres obrazka (PNG/SVG):') || '').trim();
    if (!u) return;
    if (u.startsWith('data:image/')) return saveIcon(u);
    if (/^<\?xml|^<svg[\s>]/i.test(u)) {
      if (!/<\/svg>\s*$/i.test(u)) return toast('To nie wygląda na pełny kod SVG');
      // bez skryptów i zdarzeń – zostaje sam rysunek
      const clean = u.replace(/<script[\s\S]*?<\/script>/gi, '').replace(/\son\w+\s*=\s*("[^"]*"|'[^']*')/gi, '');
      return saveIcon('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(clean));
    }
    GM_xmlhttpRequest({
      method: 'GET', url: u, responseType: 'blob', anonymous: true,
      onload: async r => (r.status >= 200 && r.status < 300 && r.response) ? saveIcon(await toDataUrl(r.response)) : toast('Nie udało się pobrać obrazka (' + r.status + ')'),
      onerror: () => toast('Nie udało się pobrać obrazka'),
    });
  });
  if (customDc) GM_registerMenuCommand('↩ Ikona DC: przywróć domyślną', () => { GM_setValue('dcIcon', ''); location.reload(); });
  const DC_ICON = customDc
    ? `<img class="igm-ico" alt="DC" width="24" height="24" src="${customDc.replace(/"/g, '%22')}">`
    : DC_SVG;

  // akcje ikon w kolumnie: kolejność = kolejność nad sercem
  const SIDE = [
    { key: 'dl', svg: DL_SVG, label: 'Pobierz', title: 'Pobierz zdjęcie / film' },
    { key: 'link', svg: LINK_SVG, label: 'Link', title: 'Kopiuj czysty link do posta (bez śladu Twojego konta)' },
    { key: 'dc', svg: DC_ICON, label: 'DC', title: 'Kopiuj link na Discorda (podgląd z filmem)' },
  ];

  async function sideAction(key, media, ref) {
    if (key === 'dc') return copyEmbed(media, ref);
    if (key === 'link') {
      if (!ref) { toast('Nie znalazłem posta'); return false; }
      GM_setClipboard(cleanIgUrl(ref.code ? `https://www.instagram.com/p/${ref.code}/` : location.href), 'text');
      toast('Skopiowano czysty link do posta ✔');
      return true;
    }
    if (key === 'dl') {
      try {
        let res;
        if (media) res = await resolve(media);
        else if (ref) { const post = await fetchPost(ref); res = post.list.length === 1 ? post.list[0] : { multi: post }; }
        else { toast('Nie znalazłem posta'); return false; }
        if (res.multi) showPanel(res.multi); else download(res.url, res.name, res.type);
        return true;
      } catch (err) {
        toast('Nie udało się: ' + (err.message || err) + ' (zaloguj się na Instagram)');
        return false;
      }
    }
    return false;
  }

  function makeSideButton(def, vertical, container) {
    const b = document.createElement('div');
    b.className = 'igm-dc' + (vertical ? '' : ' row');
    b.setAttribute('role', 'button');
    b.tabIndex = 0;
    b.title = def.title;
    b.dataset.igmSide = def.key;
    if (def.key === 'dc') b.dataset.igmDc = '1';
    b.innerHTML = def.svg + `<span>${def.label}</span>`;
    for (const ev of ['pointerdown', 'mousedown', 'mouseup', 'dblclick']) b.addEventListener(ev, e => e.stopPropagation(), true);
    b.addEventListener('click', async e => {
      e.preventDefault(); e.stopPropagation();
      const media = mediaIn(container) || mediaIn(postContainerOf(b));
      const ref = (media && postRef(media)) || (container && postRef(container));
      if (await sideAction(def.key, media, ref) && def.key !== 'dl') {
        b.firstElementChild.outerHTML = OK_SVG;
        setTimeout(() => { b.firstElementChild.outerHTML = def.svg; }, 1500);
      }
    }, true);
    return b;
  }

  function injectDcButtons() {
    for (const svg of document.querySelectorAll('svg[aria-label]')) {
      if (!LIKE_RE.test(svg.getAttribute('aria-label').trim())) continue;
      const btn = svg.closest('[role="button"], button');
      if (!btn || btn.dataset.igmDcDone) continue;
      // grupa ikon = najbliższy przodek z ≥3 dziećmi zawierającymi ikonę
      let item = btn, group = btn.parentElement;
      while (group && group !== document.body) {
        const kids = [...group.children].filter(k => k.querySelector('svg[aria-label]'));
        if (kids.length >= 3) break;
        item = group; group = group.parentElement;
      }
      if (!group || group === document.body) continue;
      btn.dataset.igmDcDone = '1';
      if (group.querySelector(':scope > [data-igm-side], :scope > * > [data-igm-side]')) continue;
      const kids = [...group.children];
      const r0 = kids[0].getBoundingClientRect(), r1 = (kids[1] || kids[0]).getBoundingClientRect();
      const vertical = Math.abs(r1.top - r0.top) > Math.abs(r1.left - r0.left);
      const container = postContainerOf(group);
      const frag = document.createDocumentFragment();
      for (const def of SIDE) frag.appendChild(makeSideButton(def, vertical, container));
      const added = [...frag.children];
      if (vertical) {
        group.insertBefore(frag, item); // rolki: nad sercem
      } else {
        // feed: tuż za ikoną „Udostępnij” (samolocik), inaczej za sercem
        const share = kids.find(k => [...k.querySelectorAll('svg[aria-label]')].some(x => SHARE_RE.test(x.getAttribute('aria-label').trim())));
        group.insertBefore(frag, (share || item).nextSibling);
      }
      // własny obrazek w kolorze ikon Instagrama: biały w ciemnym motywie, czarny w jasnym
      for (const b of added) {
        const m = getComputedStyle(b).color.match(/\d+/g) || [0, 0, 0];
        const light = (0.299 * m[0] + 0.587 * m[1] + 0.114 * m[2]) / 255 > 0.5;
        b.style.setProperty('--igm-ico-filter', light ? 'brightness(0) invert(1)' : 'brightness(0)');
      }
    }
  }
  let dcPending = false;
  new MutationObserver(() => {
    if (dcPending) return;
    dcPending = true;
    requestAnimationFrame(() => { dcPending = false; injectDcButtons(); });
  }).observe(document.body, { childList: true, subtree: true });
  injectDcButtons();

  // Kliknięcia w pasek nie mogą dojść do Instagrama (otworzyłby post / zatrzymał film)
  for (const ev of ['pointerdown', 'mousedown', 'mouseup', 'dblclick']) {
    bar.addEventListener(ev, e => { e.stopPropagation(); }, true);
  }
  bar.addEventListener('click', async e => {
    e.preventDefault(); e.stopPropagation();
    const btn = e.target.closest('button');
    if (!btn || !current) return;
    const act = btn.dataset.act;
    try {
      if (act === 'post') {
        const ref = postRef(current);
        if (!ref) return toast('Nie znalazłem posta');
        GM_setClipboard(cleanIgUrl(ref.code ? `https://www.instagram.com/p/${ref.code}/` : location.href), 'text');
        toast('Skopiowano czysty link do posta ✔');
        return;
      }
      if (act === 'embed') return copyEmbed(current);
      if (act === 'all') {
        const ref = postRef(current);
        if (!ref) return toast('Nie znalazłem posta');
        toast('Wczytywanie posta…');
        showPanel(await fetchPost(ref));
        return;
      }
      const res = await resolve(current);
      if (res.multi) return showPanel(res.multi);
      doAction(act, res);
    } catch (err) {
      toast('Nie udało się: ' + (err.message || err) + ' (zaloguj się na Instagram)');
    }
  }, true);
})();
