// ==UserScript==
// @name         Instagram – kopiuj link / pobierz zdjęcia i wideo
// @namespace    jakubjakubiak.instagram-media
// @version      1.6.0
// @description  Pasek czasu z przewijaniem na filmach. Czyści linki z igsh (śladu Twojego konta). Pasek na zdjęciach i filmach Instagrama: kopiuj link, otwórz w pełnej rozdzielczości, pobierz. Karuzele: pobierz wszystko. Przywraca też prawy klik na zdjęciach.
// @author       Jakub Jakubiak
// @license      MIT
// @match        https://www.instagram.com/*
// @grant        GM_xmlhttpRequest
// @grant        GM_setClipboard
// @grant        GM_addStyle
// @grant        unsafeWindow
// @connect      cdninstagram.com
// @connect      fbcdn.net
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
    #igm-seek{position:fixed;z-index:2147483646;display:none;align-items:center;gap:8px;padding:14px 10px 8px;box-sizing:border-box;background:linear-gradient(transparent,#000a);font:600 12px/1 system-ui,sans-serif;color:#fff;user-select:none;touch-action:none}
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

  /* ---------- pasek czasu na filmach ---------- */
  const seek = document.createElement('div');
  seek.id = 'igm-seek';
  seek.innerHTML = '<span class="t cur">0:00</span><div class="track"><div class="buf"></div><div class="fill"></div><div class="knob"></div><div class="tip"></div></div><span class="t dur">0:00</span>';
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
    seek.style.top = (bottom - seek.offsetHeight) + 'px';
    return true;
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
  for (const ev of ['click', 'dblclick', 'mousedown', 'mouseup', 'pointerup', 'touchstart', 'touchend']) {
    seek.addEventListener(ev, e => { e.stopPropagation(); if (ev === 'click' || ev === 'dblclick') e.preventDefault(); }, true);
  }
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
    if (!seekVideo) return;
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
    bar.querySelector('[data-act="embed"]').style.display = hasPost;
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
      if (act === 'post' || act === 'embed') {
        const ref = postRef(current);
        if (!ref) return toast('Nie znalazłem posta');
        let url = cleanIgUrl(ref.code ? `https://www.instagram.com/p/${ref.code}/` : location.href, act === 'embed');
        if (act === 'embed' && ref.code) {
          // serwis embed daje film tylko dla /reel/ – Instagram w feedzie podaje /p/ także dla filmów
          let video = current.tagName === 'VIDEO', idx = 0;
          try {
            const post = await fetchPost(ref);
            const vi = post.list.findIndex(m => m.type === 'video');
            if (vi >= 0) { video = true; if (post.list.length > 1) idx = vi + 1; }
          } catch { /* brak API – zostaje wykrycie po <video> */ }
          if (video) url = `https://${EMBED_DOMAIN}/${idx ? 'p' : 'reel'}/${ref.code}/${idx ? '?img_index=' + idx : ''}`;
        }
        GM_setClipboard(url, 'text');
        toast(act === 'embed' ? 'Skopiowano link na Discorda ✔' : 'Skopiowano czysty link do posta ✔');
        return;
      }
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
