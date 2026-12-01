// ==UserScript==
// @name         Twitch Chat – obrazki + posty z X (fixupx)
// @namespace    jakubjakubiak.twitch-chat-embeds
// @version      1.5.0
// @description  Pokazuje obrazki/wideo z linków w czacie Twitcha, renderuje podgląd postów z X i Instagrama i zamienia linki x.com/twitter.com na fixupx.com
// @match        https://www.twitch.tv/*
// @match        https://dashboard.twitch.tv/*
// @grant        GM_xmlhttpRequest
// @grant        GM_addStyle
// @connect      api.fxtwitter.com
// @connect      pbs.twimg.com
// @connect      video.twimg.com
// @connect      www.youtube.com
// @connect      i.ytimg.com
// @connect      instagramfix.com
// @connect      cdninstagram.com
// @connect      fbcdn.net
// @connect      *
// @run-at       document-idle
// @author       Jakub Jakubiak
// @license      MIT
// @homepageURL  https://github.com/JakubJakubiak/userscripts-tampermonkey
// @supportURL   https://github.com/JakubJakubiak/userscripts-tampermonkey/issues
// @updateURL    https://raw.githubusercontent.com/JakubJakubiak/userscripts-tampermonkey/main/twitch-chat-embeds.user.js
// @downloadURL  https://raw.githubusercontent.com/JakubJakubiak/userscripts-tampermonkey/main/twitch-chat-embeds.user.js
// ==/UserScript==

(function () {
  'use strict';

  /* ===================== USTAWIENIA ===================== */
  const CFG = {
    fixDomain: 'fixupx.com',  // na co zamieniać linki do X
    rewriteLinks: true,       // zamieniaj x.com / twitter.com na fixDomain
    showImages: true,         // obrazki z bezpośrednich linków
    showVideos: true,         // .mp4 / .webm z bezpośrednich linków
    showTweets: true,         // karta z postem z X
    showYouTube: true,        // karta YouTube z odtwarzaczem po kliknięciu
    showInstagram: true,      // karta Instagram (film/zdjęcie) przez kkinstagram
    // linki do Instagrama w czacie: czyste https://www.instagram.com/… (bez igsh – śladu konta).
    // Podgląd filmu pobierany w tle z serwisów "embed" (jak fixupx dla X):
    igPreviewHosts: ['instagramfix.com'], // sprawdzone; można dopisać zapasowe
    showPreviews: true,       // podgląd pozostałych linków (tytuł, opis, miniaturka)
    skipPreviewHosts: ['twitch.tv'], // domeny bez podglądu (dopisz kolejne)
    maxImgHeight: 220,        // px
    maxCardWidth: 340,        // px
  };
  /* ====================================================== */

  const X_HOSTS = new Set([
    'x.com', 'twitter.com', 'fixupx.com', 'fxtwitter.com',
    'vxtwitter.com', 'fixvx.com', 'twittpr.com',
  ]);
  const IMG_RE = /\.(png|jpe?g|gif|webp|avif|bmp)$/i;
  const VID_RE = /\.(mp4|webm|mov)$/i;
  const CHAT_SEL = [
    '.chat-line__message',
    '[data-a-target="chat-line-message"]',
    '.vod-message',
    '.seventv-message',
    '.seventv-chat-message-container',
  ].join(',');
  // Kontenery czatu (live, VOD, 7TV) – poza nimi skrypt nic nie robi
  const CHAT_ROOT_SEL = [
    '[data-test-selector="chat-scrollable-area__message-container"]',
    '.chat-scrollable-area__message-container',
    '.video-chat__message-list-wrapper',
    '.seventv-chat-list',
  ].join(',');

  /* ---------- style ---------- */
  GM_addStyle(`
    .tce-box{display:block;margin:4px 0 2px;max-width:${CFG.maxCardWidth}px}
    .tce-img{display:block;max-width:100%;max-height:${CFG.maxImgHeight}px;border-radius:6px;cursor:zoom-in;object-fit:contain;background:#0006}
    .tce-vid{display:block;max-width:100%;max-height:${CFG.maxImgHeight}px;border-radius:6px;background:#000}
    .tce-card{display:block;border:1px solid #ffffff26;border-radius:10px;padding:8px 10px;background:#18181b;color:#efeff1;font-size:12.5px;line-height:1.4;text-decoration:none!important}
    .tce-card:hover{border-color:#ffffff4d}
    .tce-head{display:flex;align-items:center;gap:6px;margin-bottom:4px;min-width:0}
    .tce-ava{width:22px;height:22px;border-radius:50%;flex:none}
    .tce-name{font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .tce-handle{opacity:.6;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .tce-x{margin-left:auto;opacity:.5;font-weight:700;flex:none}
    .tce-text{white-space:pre-wrap;word-break:break-word;margin-bottom:4px}
    .tce-media{display:grid;gap:3px;grid-template-columns:repeat(auto-fit,minmax(120px,1fr));margin-top:4px}
    .tce-media .tce-img{width:100%;max-height:${CFG.maxImgHeight}px;object-fit:cover}
    .tce-play{position:relative;cursor:pointer}
    .tce-play::after{content:"▶";position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-size:30px;color:#fff;text-shadow:0 0 8px #000;pointer-events:none}
    .tce-quote{margin-top:6px;border:1px solid #ffffff1f;border-radius:8px;padding:6px 8px;background:#0e0e10}
    .tce-foot{display:flex;gap:10px;opacity:.6;font-size:11.5px;margin-top:4px}
    .tce-err{opacity:.6;font-style:italic}
    .tce-thumb{display:block;width:100%;max-height:${CFG.maxImgHeight}px;object-fit:cover;border-radius:6px;margin-bottom:6px;background:#0006}
    .tce-site{display:flex;align-items:center;gap:5px;opacity:.6;font-size:11px;margin-bottom:2px}
    .tce-site img{width:14px;height:14px;border-radius:3px}
    .tce-title{font-weight:700;margin-bottom:2px;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
    .tce-yt-frame{display:block;width:100%;aspect-ratio:16/9;border:0;border-radius:6px;margin-bottom:6px;background:#000}
    .tce-yt-thumb{position:relative;display:block;margin-bottom:6px}
    .tce-yt-thumb .tce-thumb{margin:0;aspect-ratio:16/9}
    .tce-yt-thumb::after{content:"";position:absolute;left:50%;top:50%;width:48px;height:34px;transform:translate(-50%,-50%);border-radius:9px;background:#f00 url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath d='M8 5v14l11-7z' fill='white'/%3E%3C/svg%3E") center/22px no-repeat;pointer-events:none;box-shadow:0 0 10px #0008}
    .tce-yt-thumb:hover::after{background-color:#c00}
    .tce-yt-badge{position:absolute;right:6px;bottom:6px;background:#000c;color:#fff;font-size:11px;padding:1px 5px;border-radius:4px;pointer-events:none}
    .tce-desc{opacity:.8;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}
    .tce-lightbox{position:fixed;inset:0;z-index:99999;background:#000d;display:flex;align-items:center;justify-content:center;cursor:zoom-out}
    .tce-lightbox img,.tce-lightbox video{max-width:95vw;max-height:95vh;border-radius:6px}
  `);

  /* ---------- helpery ---------- */
  function gmGet(url, responseType = 'json') {
    return new Promise((resolve, reject) => {
      GM_xmlhttpRequest({
        method: 'GET', url, responseType, timeout: 15000, anonymous: true,
        onload: r => (r.status >= 200 && r.status < 300) ? resolve(r.response) : reject(new Error('HTTP ' + r.status)),
        onerror: reject, ontimeout: reject,
      });
    });
  }

  function el(tag, cls, props) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (props) Object.assign(e, props);
    return e;
  }

  function scrollerOf(node) {
    let p = node.parentElement;
    while (p && p !== document.body) {
      const oy = getComputedStyle(p).overflowY;
      if ((oy === 'auto' || oy === 'scroll') && p.scrollHeight > p.clientHeight) return p;
      p = p.parentElement;
    }
    return null;
  }

  // Utrzymuje czat przyklejony do dołu, gdy obrazek się doładuje
  function stickToBottom(anchorNode, mediaEl) {
    const sc = scrollerOf(anchorNode);
    if (!sc) return;
    const wasBottom = sc.scrollHeight - sc.scrollTop - sc.clientHeight < 80;
    if (!wasBottom) return;
    const fix = () => { sc.scrollTop = sc.scrollHeight; };
    mediaEl.addEventListener('load', fix, { once: true });
    mediaEl.addEventListener('loadedmetadata', fix, { once: true });
    requestAnimationFrame(fix);
  }

  // Ładuje obrazek; jeśli CSP/hotlink zablokuje – pobiera przez GM jako blob
  function loadImg(img, url) {
    img.referrerPolicy = 'no-referrer';
    img.loading = 'lazy';
    img.onerror = async () => {
      img.onerror = null;
      try {
        const blob = await gmGet(url, 'blob');
        img.src = URL.createObjectURL(blob);
      } catch {
        img.remove();
      }
    };
    img.src = url;
  }

  function lightbox(src, isVideo) {
    const lb = el('div', 'tce-lightbox');
    const m = isVideo
      ? el('video', '', { src, controls: true, autoplay: true })
      : el('img', '', { src });
    m.addEventListener('click', e => isVideo && e.stopPropagation());
    lb.appendChild(m);
    const close = () => { lb.remove(); document.removeEventListener('keydown', onKey); };
    const onKey = e => { if (e.key === 'Escape') close(); };
    lb.addEventListener('click', close);
    document.addEventListener('keydown', onKey);
    document.body.appendChild(lb);
  }

  function fmtNum(n) {
    if (n == null) return '';
    if (n >= 1e6) return (n / 1e6).toFixed(1).replace(/\.0$/, '') + 'M';
    if (n >= 1e3) return (n / 1e3).toFixed(1).replace(/\.0$/, '') + 'K';
    return String(n);
  }

  function parseX(href) {
    let u;
    try { u = new URL(href); } catch { return null; }
    const host = u.hostname.replace(/^(www|mobile)\./, '').toLowerCase();
    if (!X_HOSTS.has(host)) return null;
    const m = u.pathname.match(/^\/([^/]+)\/status(?:es)?\/(\d+)/);
    if (!m) return { url: u, id: null };
    return { url: u, user: m[1], id: m[2] };
  }

  function toFixUrl(u) {
    const f = new URL(u.href);
    f.hostname = CFG.fixDomain;
    f.search = ''; // wywal ?s=20&t=... trackery
    return f.href;
  }

  function mediaType(href) {
    let u;
    try { u = new URL(href); } catch { return null; }
    const p = u.pathname;
    if (IMG_RE.test(p)) return 'img';
    if (VID_RE.test(p)) return 'vid';
    if (u.hostname === 'pbs.twimg.com' && p.startsWith('/media/')) return 'img';
    return null;
  }

  /* ---------- karta posta z X ---------- */
  const tweetCache = new Map();
  function getTweet(id) {
    if (!tweetCache.has(id)) {
      tweetCache.set(id, gmGet(`https://api.fxtwitter.com/status/${id}`).then(r => {
        const d = typeof r === 'string' ? JSON.parse(r) : r;
        if (!d || !d.tweet) throw new Error('brak danych');
        return d.tweet;
      }).catch(e => { tweetCache.delete(id); throw e; }));
    }
    return tweetCache.get(id);
  }

  function renderMedia(t, anchor) {
    const media = t.media || {};
    const items = media.all || [...(media.photos || []), ...(media.videos || [])];
    if (!items.length) return null;
    const wrap = el('div', 'tce-media');
    for (const m of items.slice(0, 4)) {
      if (m.type === 'photo') {
        const img = el('img', 'tce-img');
        loadImg(img, m.url);
        img.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); lightbox(img.src); });
        stickToBottom(anchor, img);
        wrap.appendChild(img);
      } else { // video / gif
        const box = el('div', 'tce-play');
        const th = el('img', 'tce-img');
        loadImg(th, m.thumbnail_url || '');
        stickToBottom(anchor, th);
        box.appendChild(th);
        box.addEventListener('click', e => {
          e.preventDefault(); e.stopPropagation();
          const v = el('video', 'tce-vid', { src: m.url, controls: true, autoplay: true, loop: m.type === 'gif', muted: m.type === 'gif' });
          v.onerror = () => window.open(m.url, '_blank', 'noopener');
          box.replaceWith(v);
        });
        wrap.appendChild(box);
      }
    }
    return wrap;
  }

  function renderTweetBody(t, anchor, isQuote) {
    const frag = el('div', isQuote ? 'tce-quote' : '');
    const head = el('div', 'tce-head');
    if (t.author?.avatar_url) {
      const ava = el('img', 'tce-ava');
      loadImg(ava, t.author.avatar_url);
      head.appendChild(ava);
    }
    head.appendChild(el('span', 'tce-name', { textContent: t.author?.name || '' }));
    head.appendChild(el('span', 'tce-handle', { textContent: '@' + (t.author?.screen_name || '') }));
    if (!isQuote) head.appendChild(el('span', 'tce-x', { textContent: '𝕏' }));
    frag.appendChild(head);
    if (t.text) frag.appendChild(el('div', 'tce-text', { textContent: t.text }));
    const media = renderMedia(t, anchor);
    if (media) frag.appendChild(media);
    if (t.quote) frag.appendChild(renderTweetBody(t.quote, anchor, true));
    return frag;
  }

  async function embedTweet(anchor, info, container) {
    const card = el('a', 'tce-card', { href: toFixUrl(info.url), target: '_blank', rel: 'noopener noreferrer' });
    card.dataset.tceDone = '1';
    card.appendChild(el('div', 'tce-err', { textContent: 'Ładowanie posta z X…' }));
    container.appendChild(card);
    try {
      const t = await getTweet(info.id);
      card.textContent = '';
      card.appendChild(renderTweetBody(t, anchor, false));
      const foot = el('div', 'tce-foot');
      foot.append(
        el('span', '', { textContent: '💬 ' + fmtNum(t.replies) }),
        el('span', '', { textContent: '🔁 ' + fmtNum(t.retweets) }),
        el('span', '', { textContent: '❤ ' + fmtNum(t.likes) }),
      );
      if (t.created_timestamp) {
        foot.appendChild(el('span', '', { textContent: new Date(t.created_timestamp * 1000).toLocaleDateString() }));
      }
      card.appendChild(foot);
      stickToBottom(anchor, card);
    } catch {
      card.textContent = '';
      card.appendChild(el('div', 'tce-err', { textContent: 'Nie udało się wczytać posta – kliknij, żeby otworzyć.' }));
    }
  }

  /* ---------- Instagram (przez kkinstagram – działa bez logowania) ---------- */
  const IG_HOSTS = /^(?:www\.|m\.|d\.)?(?:instagram|ddinstagram|kkinstagram|instagramez|uuinstagram|eeinstagram|vxinstagram|kkclip|fxstagram|instagramfix|kirkstagram)\.com$/i;
  function parseIG(href) {
    let u;
    try { u = new URL(href); } catch { return null; }
    if (!IG_HOSTS.test(u.hostname)) return null;
    const m = u.pathname.match(/^\/(?:[\w.]+\/)?(p|reels?|tv)\/([\w-]+)/);
    if (!m) return null;
    const kind = m[1] === 'p' || m[1] === 'tv' ? 'p' : 'reel';
    const idx = u.searchParams.get('img_index');
    const path = `/${kind}/${m[2]}/${idx ? '?img_index=' + idx : ''}`;
    // czysty link: bez igsh/igshid/utm (ślad konta udostępniającego), klikalny – otwiera normalny Instagram
    return {
      code: m[2], kind,
      url: 'https://www.instagram.com' + path,
      fetchUrls: CFG.igPreviewHosts.map(h => `https://${h}${path}`),
      // /p/ bywa też filmem – serwisy embed dają wideo dopiero pod /reel/
      reelUrls: kind === 'p' && !idx ? CFG.igPreviewHosts.map(h => `https://${h}/reel/${m[2]}/`) : [],
    };
  }

  const igCache = new Map();
  function fetchIGMeta(url) {
    return new Promise((resolve, reject) => {
      GM_xmlhttpRequest({
        method: 'GET', url, timeout: 15000, anonymous: true,
        // serwisy embed oddają podgląd z filmem tylko robotom czatów (Discord itp.)
        headers: { 'User-Agent': 'Mozilla/5.0 (compatible; Discordbot/2.0; +https://discordapp.com)' },
        onload: r => {
          if (r.status < 200 || r.status >= 400) return reject(new Error('HTTP ' + r.status));
          const doc = new DOMParser().parseFromString((r.responseText || '').slice(0, 300000), 'text/html');
          const meta = (...sels) => {
            for (const s of sels) { const v = doc.querySelector(s)?.getAttribute('content'); if (v && v.trim()) return v.trim(); }
            return '';
          };
          const abs = v => { try { return v ? new URL(v, r.finalUrl || url).href : ''; } catch { return ''; } };
          const data = {
            video: abs(meta('meta[property="og:video:secure_url"]', 'meta[property="og:video"]', 'meta[property="og:video:url"]', 'meta[name="twitter:player:stream"]')),
            image: abs(meta('meta[property="og:image"]', 'meta[name="twitter:image"]')),
            title: meta('meta[property="og:title"]', 'meta[name="twitter:title"]'),
            desc: meta('meta[property="og:description"]', 'meta[name="twitter:description"]'),
          };
          if (!data.video && !data.image) return reject(new Error('brak mediów'));
          resolve(data);
        },
        onerror: reject, ontimeout: reject,
      });
    });
  }
  function getIG(info) {
    if (!igCache.has(info.code)) {
      igCache.set(info.code, (async () => {
        let err, imageOnly = null;
        for (const u of [...info.fetchUrls, ...info.reelUrls]) {
          try {
            const d = await fetchIGMeta(u);
            if (d.video) return d;
            imageOnly = imageOnly || d;
            if (!info.reelUrls.length) return d;
          } catch (e) { err = e; }
        }
        if (imageOnly) return imageOnly;
        throw err || new Error('brak podglądu');
      })().catch(e => { igCache.delete(info.code); throw e; }));
    }
    return igCache.get(info.code);
  }

  // <video> z adresu; gdy Twitch/serwer zablokuje – pobierz przez GM jako blob
  function playVideo(src, poster) {
    const v = el('video', 'tce-vid', { controls: true, autoplay: true, playsInline: true });
    if (poster) v.poster = poster;
    v.onerror = () => {
      v.onerror = null;
      gmGet(src, 'blob').then(b => { v.src = URL.createObjectURL(b); v.play().catch(() => {}); })
        .catch(() => window.open(src, '_blank', 'noopener'));
    };
    v.src = src;
    v.addEventListener('click', e => e.stopPropagation());
    return v;
  }

  async function embedInstagram(info, container) {
    const card = el('a', 'tce-card', { href: info.url, target: '_blank', rel: 'noopener noreferrer' });
    card.dataset.tceDone = '1';
    card.appendChild(el('div', 'tce-err', { textContent: 'Ładowanie z Instagrama…' }));
    container.appendChild(card);
    try {
      const d = await getIG(info);
      card.textContent = '';
      const head = el('div', 'tce-head');
      head.appendChild(el('span', 'tce-name', { textContent: d.title || 'Instagram' }));
      head.appendChild(el('span', 'tce-x', { textContent: info.kind === 'reel' ? '🎬 IG' : '📷 IG' }));
      card.appendChild(head);
      if (d.desc) card.appendChild(el('div', 'tce-text', { textContent: d.desc.length > 280 ? d.desc.slice(0, 280) + '…' : d.desc }));
      if (d.video) {
        const box = el('div', 'tce-play');
        const th = el('img', 'tce-img');
        if (d.image) loadImg(th, d.image); else th.style.minHeight = '120px';
        box.appendChild(th);
        box.addEventListener('click', e => {
          e.preventDefault(); e.stopPropagation();
          box.replaceWith(playVideo(d.video, th.src));
        });
        card.appendChild(box);
      } else {
        const img = el('img', 'tce-img');
        loadImg(img, d.image);
        img.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); lightbox(img.src); });
        card.appendChild(img);
      }
    } catch {
      card.textContent = '';
      card.appendChild(el('div', 'tce-err', { textContent: 'Nie udało się wczytać podglądu – kliknij, żeby otworzyć.' }));
    }
  }

  /* ---------- podgląd zwykłych linków (Open Graph) ---------- */
  const pageCache = new Map();
  function fetchPage(url) {
    if (!pageCache.has(url)) {
      pageCache.set(url, new Promise((resolve, reject) => {
        GM_xmlhttpRequest({
          method: 'GET', url, timeout: 12000, responseType: 'text', anonymous: true,
          headers: { Accept: 'text/html,application/xhtml+xml,image/*;q=0.8,*/*;q=0.5' },
          onload: r => {
            if (r.status < 200 || r.status >= 400) return reject(new Error('HTTP ' + r.status));
            const ct = (r.responseHeaders.match(/content-type:\s*([^\r\n;]+)/i) || [])[1] || '';
            resolve({ ct: ct.toLowerCase(), text: r.responseText || '', finalUrl: r.finalUrl || url });
          },
          onerror: reject, ontimeout: reject,
        });
      }).catch(e => { pageCache.delete(url); throw e; }));
    }
    return pageCache.get(url);
  }

  function parseMeta(html, base) {
    const doc = new DOMParser().parseFromString(html.slice(0, 400000), 'text/html'); // dokument "martwy" – nic się nie wykonuje ani nie ładuje
    const meta = (...sels) => {
      for (const s of sels) {
        const v = doc.querySelector(s)?.getAttribute('content');
        if (v && v.trim()) return v.trim();
      }
      return '';
    };
    const abs = u => { try { return u ? new URL(u, base).href : ''; } catch { return ''; } };
    const icon = doc.querySelector('link[rel~="icon"], link[rel="shortcut icon"], link[rel="apple-touch-icon"]')?.getAttribute('href');
    return {
      title: meta('meta[property="og:title"]', 'meta[name="twitter:title"]') || doc.title?.trim() || '',
      desc: meta('meta[property="og:description"]', 'meta[name="twitter:description"]', 'meta[name="description"]'),
      image: abs(meta('meta[property="og:image"]', 'meta[property="og:image:url"]', 'meta[name="twitter:image"]', 'meta[name="twitter:image:src"]')),
      site: meta('meta[property="og:site_name"]') || new URL(base).hostname.replace(/^www\./, ''),
      icon: abs(icon || '/favicon.ico'),
    };
  }

  async function embedPreview(anchor, href, container) {
    const card = el('a', 'tce-card', { href, target: '_blank', rel: 'noopener noreferrer' });
    card.dataset.tceDone = '1';
    card.appendChild(el('div', 'tce-err', { textContent: 'Ładowanie podglądu…' }));
    container.appendChild(card);
    try {
      const page = await fetchPage(href);
      // link bez rozszerzenia, ale to obrazek / wideo
      if (page.ct.startsWith('image/')) {
        const img = el('img', 'tce-img');
        loadImg(img, href);
        img.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); lightbox(img.src); });
        card.replaceWith(img);
        return;
      }
      if (page.ct.startsWith('video/')) {
        card.replaceWith(el('video', 'tce-vid', { src: href, controls: true, muted: true, preload: 'metadata' }));
        return;
      }
      if (!page.ct.includes('html')) { container.remove(); return; }

      const m = parseMeta(page.text, page.finalUrl);
      if (!m.title && !m.desc && !m.image) { container.remove(); return; }
      card.textContent = '';
      if (m.image) {
        const th = el('img', 'tce-thumb');
        loadImg(th, m.image);
        th.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); lightbox(th.src); });
        card.appendChild(th);
      }
      const site = el('div', 'tce-site');
      if (m.icon) { const ic = el('img'); loadImg(ic, m.icon); site.appendChild(ic); }
      site.appendChild(el('span', '', { textContent: m.site }));
      card.appendChild(site);
      if (m.title) card.appendChild(el('div', 'tce-title', { textContent: m.title }));
      if (m.desc) card.appendChild(el('div', 'tce-desc', { textContent: m.desc }));
    } catch {
      container.remove(); // strona nie pozwala się podejrzeć – zostaje sam link
    }
  }

  /* ---------- YouTube ---------- */
  function parseYT(href) {
    let u;
    try { u = new URL(href); } catch { return null; }
    const host = u.hostname.replace(/^(www|m|music)\./, '').toLowerCase();
    let id = null, kind = 'video';
    if (host === 'youtu.be') id = u.pathname.slice(1).split('/')[0];
    else if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
      if (u.pathname === '/watch') id = u.searchParams.get('v');
      else {
        const m = u.pathname.match(/^\/(shorts|live|embed|v)\/([\w-]{11})/);
        if (m) { id = m[2]; if (m[1] === 'shorts') kind = 'short'; if (m[1] === 'live') kind = 'live'; }
      }
    } else return null;
    if (!id || !/^[\w-]{11}$/.test(id)) return null;
    // czas startu: t=90, t=1m30s, start=90
    const t = u.searchParams.get('t') || u.searchParams.get('start') || '';
    let start = 0;
    if (/^\d+$/.test(t)) start = +t;
    else { const tm = t.match(/(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?/); if (tm) start = (+tm[1] || 0) * 3600 + (+tm[2] || 0) * 60 + (+tm[3] || 0); }
    return { id, kind, start, url: `https://www.youtube.com/watch?v=${id}${start ? '&t=' + start + 's' : ''}` };
  }

  const ytCache = new Map();
  function getYTInfo(url) {
    if (!ytCache.has(url)) {
      ytCache.set(url, gmGet('https://www.youtube.com/oembed?format=json&url=' + encodeURIComponent(url))
        .then(r => (typeof r === 'string' ? JSON.parse(r) : r))
        .catch(e => { ytCache.delete(url); throw e; }));
    }
    return ytCache.get(url);
  }

  function embedYouTube(yt, container) {
    const card = el('a', 'tce-card', { href: yt.url, target: '_blank', rel: 'noopener noreferrer' });
    card.dataset.tceDone = '1';

    const thumbWrap = el('div', 'tce-yt-thumb');
    const th = el('img', 'tce-thumb');
    th.onerror = () => { th.onerror = null; th.src = `https://i.ytimg.com/vi/${yt.id}/hqdefault.jpg`; };
    th.src = `https://i.ytimg.com/vi/${yt.id}/maxresdefault.jpg`;
    th.addEventListener('load', () => { // maxres nie istnieje -> YouTube zwraca szary obrazek 120x90
      if (th.naturalWidth <= 120 && !th.src.includes('hqdefault')) th.src = `https://i.ytimg.com/vi/${yt.id}/hqdefault.jpg`;
    });
    thumbWrap.appendChild(th);
    if (yt.kind !== 'video') thumbWrap.appendChild(el('span', 'tce-yt-badge', { textContent: yt.kind === 'short' ? 'Shorts' : 'LIVE' }));
    card.appendChild(thumbWrap);

    // klik w miniaturkę = odtwarzacz w czacie; klik w resztę karty = otwórz YouTube
    thumbWrap.addEventListener('click', e => {
      e.preventDefault(); e.stopPropagation();
      const frame = el('iframe', 'tce-yt-frame', {
        src: `https://www.youtube-nocookie.com/embed/${yt.id}?autoplay=1&rel=0${yt.start ? '&start=' + yt.start : ''}`,
        allow: 'autoplay; encrypted-media; picture-in-picture; fullscreen',
        allowFullscreen: true,
        referrerPolicy: 'strict-origin-when-cross-origin',
      });
      frame.addEventListener('click', ev => ev.stopPropagation());
      thumbWrap.replaceWith(frame);
    });

    const site = el('div', 'tce-site');
    site.appendChild(el('span', '', { textContent: '▶ YouTube' }));
    card.appendChild(site);
    const title = el('div', 'tce-title', { textContent: 'YouTube' });
    const author = el('div', 'tce-desc');
    card.append(title, author);
    container.appendChild(card);

    getYTInfo(yt.url).then(info => {
      if (info?.title) title.textContent = info.title;
      if (info?.author_name) author.textContent = info.author_name;
    }).catch(() => { /* film prywatny/usunięty – zostaje miniaturka */ });
  }

  // Trzyma czat na dole, dopóki karta rośnie (doładowanie danych/obrazków)
  function keepBottomWhileGrowing(line, box) {
    const sc = scrollerOf(line);
    if (!sc) return;
    const atBottom = () => sc.scrollHeight - sc.scrollTop - sc.clientHeight < 120;
    if (!atBottom()) return;
    let lastH = sc.scrollHeight;
    const ro = new ResizeObserver(() => {
      // przewijaj tylko, jeśli user sam nie przewinął w górę
      if (sc.scrollHeight - sc.scrollTop - sc.clientHeight - (sc.scrollHeight - lastH) < 120) sc.scrollTop = sc.scrollHeight;
      lastH = sc.scrollHeight;
    });
    ro.observe(box);
    setTimeout(() => ro.disconnect(), 15000);
  }

  /* ---------- obróbka linku ---------- */
  function processLink(a) {
    if (a.dataset.tceDone) return;
    a.dataset.tceDone = '1';
    if (a.closest('.tce-box, .tce-lightbox')) return; // nasze własne karty – nie ruszać
    // tylko linki wklejone w treść wiadomości w czacie
    if (!a.closest(CHAT_ROOT_SEL)) return;
    const line = a.closest(CHAT_SEL);
    if (!line) return;
    const txt = (a.textContent || '').trim();
    if (!/^(https?:\/\/|www\.)|^[\w-]+(\.[\w-]+)+(\/|$)/i.test(txt)) return; // nick, odznaka itp. – pomiń
    const href = a.href;
    if (!/^https?:/i.test(href)) return;

    const box = el('div', 'tce-box');

    const ig = parseIG(href);
    if (ig) {
      {
        const oldText = a.textContent;
        a.href = ig.url;
        a.title = ig.url;
        if (/instagram\.com/i.test(oldText)) a.textContent = ig.url;
      }
      if (CFG.showInstagram) {
        line.appendChild(box);
        embedInstagram(ig, box);
        keepBottomWhileGrowing(line, box);
      }
      return;
    }

    const xi = parseX(href);

    if (xi) {
      if (CFG.rewriteLinks) {
        const fixed = toFixUrl(xi.url);
        const oldText = a.textContent;
        a.href = fixed;
        if (/(x|twitter|fixupx|fxtwitter|vxtwitter|fixvx)\.com/i.test(oldText)) a.textContent = fixed;
        a.title = fixed;
      }
      if (CFG.showTweets && xi.id) {
        line.appendChild(box);
        embedTweet(a, xi, box);
        keepBottomWhileGrowing(line, box);
      }
      return;
    }

    const yt = CFG.showYouTube ? parseYT(href) : null;
    if (yt) {
      line.appendChild(box);
      embedYouTube(yt, box);
      keepBottomWhileGrowing(line, box);
      return;
    }

    const type = mediaType(href);
    if (type === 'img' && CFG.showImages) {
      const img = el('img', 'tce-img');
      stickToBottom(a, img);
      loadImg(img, href);
      img.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); lightbox(img.src); });
      box.appendChild(img);
      line.appendChild(box);
    } else if (type === 'vid' && CFG.showVideos) {
      const v = el('video', 'tce-vid', { src: href, controls: true, muted: true, preload: 'metadata' });
      stickToBottom(a, v);
      v.onerror = () => box.remove();
      box.appendChild(v);
      line.appendChild(box);
    } else if (!type && CFG.showPreviews && /^https?:/i.test(href)) {
      const host = new URL(href).hostname.replace(/^www\./, '');
      if (CFG.skipPreviewHosts.some(h => host === h || host.endsWith('.' + h))) return;
      line.appendChild(box);
      embedPreview(a, href, box);
    }
    if (box.isConnected) keepBottomWhileGrowing(line, box);
  }

  function scan(root) {
    if (!(root instanceof Element)) return;
    if (root.classList.contains('tce-box') || root.closest('.tce-box, .tce-lightbox')) return;
    if (root.matches('a[href]')) processLink(root);
    else if (root.firstElementChild) root.querySelectorAll('a[href]:not([data-tce-done])').forEach(processLink);
  }

  // Zbieramy nowe węzły i przetwarzamy je raz na klatkę, zamiast przy każdej mutacji
  let queue = [];
  let scheduled = false;
  function flush() {
    scheduled = false;
    const batch = queue;
    queue = [];
    for (const n of batch) if (n.isConnected) scan(n);
  }

  // Obserwujemy tylko kontener czatu (a body tylko do momentu, aż czat się pojawi / zmieni kanał)
  const chatObserver = new MutationObserver(muts => {
    for (const m of muts) for (const n of m.addedNodes) if (n.nodeType === 1) queue.push(n);
    if (queue.length && !scheduled) { scheduled = true; requestAnimationFrame(flush); }
  });
  const watched = new WeakSet();
  function attachChat() {
    document.querySelectorAll(CHAT_ROOT_SEL).forEach(root => {
      if (watched.has(root)) return;
      watched.add(root);
      chatObserver.observe(root, { childList: true, subtree: true });
      scan(root);
    });
  }
  attachChat();
  // lekki "watchdog" – szuka kontenera czatu po zmianie strony/kanału
  setInterval(attachChat, 1500);
})();
