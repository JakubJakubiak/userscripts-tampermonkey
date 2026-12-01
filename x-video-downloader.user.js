// ==UserScript==
// @name         X / Twitter Video Downloader
// @namespace    jakubjakubiak.x-video-downloader
// @version      2026-12-01.1
// @description  Ikona pobierania pod postem pobiera film z X w najlepszej jakości; ikona ogniwa i "Kopiuj link" kopiują link fixupx.com na Discorda.
// @author       Jakub Jakubiak
// @license      MIT
// @match        https://x.com/*
// @match        https://twitter.com/*
// @match        https://mobile.x.com/*
// @match        https://video.twimg.com/*
// @icon         https://www.google.com/s2/favicons?sz=64&domain=x.com
// @grant        GM_xmlhttpRequest
// @grant        GM_setClipboard
// @connect      cdn.syndication.twimg.com
// @connect      video.twimg.com
// @run-at       document-idle
// @homepageURL  https://github.com/JakubJakubiak/userscripts-tampermonkey
// @supportURL   https://github.com/JakubJakubiak/userscripts-tampermonkey/issues
// @updateURL    https://raw.githubusercontent.com/JakubJakubiak/userscripts-tampermonkey/main/x-video-downloader.user.js
// @downloadURL  https://raw.githubusercontent.com/JakubJakubiak/userscripts-tampermonkey/main/x-video-downloader.user.js
// ==/UserScript==

(function () {
    'use strict';
    const DEBUG = false; // ustaw true, żeby widzieć wpisy [XDL] w konsoli
    const log = (...a) => { if (DEBUG) console.log('%c[XDL]', 'color:#1d9bf0;font-weight:bold', ...a); };

    // ── Bezpośredni link video.twimg.com/...mp4 → pobierz od razu ──
    if (location.hostname === 'video.twimg.com') {
        if (/\.mp4(\?|$)/.test(location.href)) {
            get(location.href, 'blob').then(b => saveBlob(b, location.pathname.split('/').pop()));
        }
        return;
    }


    // ── Ikony (SVG w stylu X) ──
    const SVG = {
        dl: '<svg viewBox="0 0 24 24" width="18.75" height="18.75" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12"/><path d="M7 10l5 5 5-5"/><path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"/></svg>',
        spin: '<svg viewBox="0 0 24 24" width="18.75" height="18.75" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 3a9 9 0 1 0 9 9"><animateTransform attributeName="transform" type="rotate" from="0 12 12" to="360 12 12" dur="0.8s" repeatCount="indefinite"/></path></svg>',
        ok: '<svg viewBox="0 0 24 24" width="18.75" height="18.75" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
        link: '<svg viewBox="0 0 24 24" width="18.75" height="18.75" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 15l6-6"/><path d="M11 6l.46-.54a5 5 0 0 1 7.07 7.07L18 13"/><path d="M13 18l-.4.53a5.07 5.07 0 0 1-7.12 0 4.97 4.97 0 0 1 0-7.07L6 11"/></svg>',
        err: '<svg viewBox="0 0 24 24" width="18.75" height="18.75" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>'
    };
    function setState(btn, state) {
        if (!btn || !btn.dataset) return;
        btn.innerHTML = SVG[state];
        btn.dataset.xdlState = state;
        if (btn.dataset.xdlBtn) btn.style.color = state === 'ok' ? '#00ba7c' : state === 'err' ? '#f4212e' : state === 'spin' ? '#1d9bf0' : 'rgb(113,118,123)';
        if (state === 'ok' || state === 'err') setTimeout(() => setState(btn, 'dl'), 2500);
    }

    // ── Pomocnicze ──
    function get(url, type) {
        return new Promise((resolve, reject) => {
            GM_xmlhttpRequest({
                method: 'GET', url, responseType: type,
                onload: r => (r.status >= 200 && r.status < 300 ? resolve(r.response) : reject(new Error('HTTP ' + r.status))),
                onerror: reject, ontimeout: reject
            });
        });
    }

    function saveBlob(blob, name) {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = name;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 15000);
    }

    function bestMp4(variants) {
        const v = (variants || [])
            .filter(x => (x.content_type || x.type) === 'video/mp4' && (x.url || x.src))
            .sort((a, b) => (b.bitrate || 0) - (a.bitrate || 0))[0];
        return v ? (v.url || v.src) : null;
    }

    // Link posta → linki MP4 (to samo, co robią strony typu twittervideodownloader)
    async function videoUrls(id) {
        const token = ((Number(id) / 1e15) * Math.PI).toString(36).replace(/(0+|\.)/g, '');
        const raw = await get(`https://cdn.syndication.twimg.com/tweet-result?id=${id}&token=${token}&lang=en`, 'text');
        const j = JSON.parse(raw);
        const media = [...(j.mediaDetails || []), ...((j.quoted_tweet && j.quoted_tweet.mediaDetails) || [])];
        const urls = media.map(m => m.video_info && bestMp4(m.video_info.variants)).filter(Boolean);
        if (!urls.length && j.video) { const u = bestMp4(j.video.variants); if (u) urls.push(u); }
        return { urls, user: (j.user && j.user.screen_name) || 'x' };
    }

    function tweetIds(article) {
        const ids = [];
        article.querySelectorAll('a[href*="/status/"]').forEach(a => {
            const m = (a.getAttribute('href') || '').match(/\/status\/(\d+)/);
            if (m && !ids.includes(m[1])) ids.push(m[1]);
        });
        const u = location.pathname.match(/\/status\/(\d+)/);
        if (u && !ids.includes(u[1])) ids.push(u[1]);
        return ids;
    }

    async function download(article, btn) {
        setState(btn, 'spin');
        const ids = tweetIds(article);
        log('tweet ids', ids);
        for (const id of ids) {
            let res;
            try { res = await videoUrls(id); } catch (e) { log('API błąd', id, e); continue; }
            if (!res.urls.length) continue;
            for (let i = 0; i < res.urls.length; i++) {
                const name = `x_${res.user}_${id}${res.urls.length > 1 ? '_' + (i + 1) : ''}.mp4`;
                log('pobieram', res.urls[i]);
                try {
                    saveBlob(await get(res.urls[i], 'blob'), name);
                } catch (e) {
                    log('blob nie wyszedł, otwieram kartę', e);
                    window.open(res.urls[i], '_blank');
                }
            }
            setState(btn, 'ok');
            return;
        }
        setState(btn, 'err');
        alert('Nie udało się znaleźć filmu w tym poście (może być prywatny albo z ograniczeniem wiekowym).');
    }

    // ── Przycisk ⬇ ──
    const VIDEO_SEL = 'video, [data-testid="videoPlayer"], [data-testid="videoComponent"], [data-testid="playButton"], ' +
        'img[src*="video_thumb"], img[src*="amplify_video"], img[src*="ext_tw_video"]';
    const hasVideo = a => !!a.querySelector(VIDEO_SEL);
    function addButton(article) {
        if (article.querySelector('[data-xdl-btn]')) return;
        if (!hasVideo(article)) return;
        const anchor = article.querySelector('[data-testid="reply"], [data-testid="like"], [data-testid="unlike"], [data-testid="bookmark"], [data-testid="removeBookmark"]');
        const groups = article.querySelectorAll('[role="group"]');
        const bar = (anchor && anchor.closest('[role="group"]')) || groups[groups.length - 1] || null;
        if (!bar) return;

        const btn = document.createElement('div');
        btn.dataset.xdlBtn = '1';
        btn.title = 'Pobierz film';
        btn.style.cssText = 'cursor:pointer;display:flex;align-items:center;justify-content:center;' +
            'width:34px;height:34px;border-radius:999px;color:rgb(113,118,123);transition:all .15s;';
        btn.onmouseenter = () => { btn.style.background = 'rgba(29,155,240,.1)'; if (btn.dataset.xdlState === 'dl') btn.style.color = '#1d9bf0'; };
        btn.onmouseleave = () => { btn.style.background = 'transparent'; if (btn.dataset.xdlState === 'dl') btn.style.color = 'rgb(113,118,123)'; };
        setState(btn, 'dl');
        btn.addEventListener('click', e => {
            e.preventDefault();
            e.stopPropagation();
            download(article, btn);
        }, true);
        bar.appendChild(btn);
    }

    // ── Przycisk 🔗 – kopiuj link fixupx.com (Discord) ──
    function permalink(article) {
        const RE = /\/([A-Za-z0-9_]{1,30})\/status\/(\d+)/;
        const SKIP = /^(i|search|home|explore|notifications|messages|settings)$/;
        const parse = href => {
            const m = (href || '').match(RE);
            return m && !SKIP.test(m[1]) ? { user: m[1], id: m[2] } : null;
        };
        let hit = null;
        // 1) link z godziną (permalink posta)
        const t = article.querySelector('time');
        if (t && t.closest('a')) hit = parse(t.closest('a').getAttribute('href') || t.closest('a').href);
        // 2) jakikolwiek link /status/ w poście
        if (!hit) for (const a of article.querySelectorAll('a[href*="/status/"]')) { hit = parse(a.getAttribute('href') || a.href); if (hit) break; }
        // 3) adres strony (otwarty post)
        if (!hit) hit = parse(location.pathname);
        // 4) samo ID → /i/status/ID
        if (!hit) {
            const id = tweetIds(article)[0];
            if (id) hit = { user: 'i', id };
        }
        log('permalink', hit);
        return hit ? `https://fixupx.com/${hit.user}/status/${hit.id}` : null;
    }

    // Kopiowanie: 1) zdarzenie "copy" (nie zależy od zaznaczenia), 2) Clipboard API, 3) GM_setClipboard
    function copyViaEvent(text) {
        let done = false;
        const h = e => {
            e.clipboardData.setData('text/plain', text);
            e.preventDefault();
            e.stopImmediatePropagation();
            done = true;
        };
        document.addEventListener('copy', h, true);
        try { document.execCommand('copy'); } catch (_) {}
        document.removeEventListener('copy', h, true);
        return done;
    }

    // Robimy WSZYSTKIE metody naraz – każda może po cichu zawieść w Tampermonkey
    function copyText(text) {
        let any = false;
        try { if (copyViaEvent(text)) { any = true; log('kopia: copy-event'); } } catch (e) { log('copy-event błąd', e); }
        try {
            navigator.clipboard.writeText(text).then(() => log('kopia: clipboard API'), e => log('clipboard API błąd', e));
            any = true;
        } catch (e) { log('clipboard API błąd', e); }
        try {
            if (typeof GM_setClipboard === 'function') { GM_setClipboard(text, 'text'); any = true; log('kopia: GM_setClipboard'); }
        } catch (e) { log('GM_setClipboard błąd', e); }
        return any;
    }

    // Okienko z linkiem (podgląd + ręczne kopiowanie, gdyby schowek zawiódł)
    function toast(text, ok) {
        let t = document.getElementById('xdl-toast');
        if (!t) {
            t = document.createElement('div');
            t.id = 'xdl-toast';
            t.style.cssText = 'position:fixed;left:50%;bottom:24px;transform:translateX(-50%);z-index:99999;' +
                'background:#1d9bf0;color:#fff;font:14px -apple-system,Segoe UI,sans-serif;padding:10px 14px;' +
                'border-radius:10px;box-shadow:0 4px 14px rgba(0,0,0,.5);display:flex;gap:10px;align-items:center;max-width:90vw;';
            document.body.appendChild(t);
        }
        t.style.background = ok ? '#1d9bf0' : '#f4212e';
        t.innerHTML = '';
        const label = document.createElement('span');
        label.textContent = ok ? 'Skopiowano:' : 'Skopiuj ręcznie (Ctrl+C):';
        const inp = document.createElement('input');
        inp.value = text;
        inp.readOnly = true;
        inp.style.cssText = 'background:rgba(255,255,255,.15);color:#fff;border:0;border-radius:6px;padding:4px 8px;width:340px;font:13px monospace;';
        inp.onclick = () => inp.select();
        t.append(label, inp);
        if (!ok) setTimeout(() => { inp.focus(); inp.select(); }, 0);
        clearTimeout(t._h);
        t._h = setTimeout(() => t.remove(), ok ? 3000 : 10000);
    }

    function addFixButton(article) {
        if (article.querySelector('[data-xdl-fix]')) return;
        const anchor = article.querySelector('[data-testid="reply"], [data-testid="like"], [data-testid="unlike"], [data-testid="bookmark"], [data-testid="removeBookmark"]');
        const groups = article.querySelectorAll('[role="group"]');
        const bar = (anchor && anchor.closest('[role="group"]')) || groups[groups.length - 1] || null;
        if (!bar) return;
        const b = document.createElement('div');
        b.dataset.xdlFix = '1';
        b.title = 'Kopiuj link fixupx.com (Discord)';
        b.style.cssText = 'cursor:pointer;display:flex;align-items:center;justify-content:center;' +
            'width:34px;height:34px;border-radius:999px;color:rgb(113,118,123);transition:all .15s;';
        const GRAY = 'rgb(113,118,123)';
        let busy = false;
        const show = (icon, color) => { b.innerHTML = SVG[icon]; b.style.color = color; };
        show('link', GRAY);
        b.onmouseenter = () => { b.style.background = 'rgba(29,155,240,.1)'; if (!busy) b.style.color = '#1d9bf0'; };
        b.onmouseleave = () => { b.style.background = 'transparent'; if (!busy) b.style.color = GRAY; };
        const stopAll = e => { e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation(); };
        ['pointerdown', 'mousedown', 'mouseup'].forEach(ev => b.addEventListener(ev, e => e.stopPropagation(), true));
        b.addEventListener('click', async e => {
            stopAll(e);
            const link = permalink(article);
            busy = true;
            log('link do skopiowania:', link);
            if (!link) {
                log('nie znaleziono adresu posta; linki w poście:', [...article.querySelectorAll('a')].map(a => a.getAttribute('href')));
                show('err', '#f4212e'); setTimeout(() => { busy = false; show('link', GRAY); }, 1500); return;
            }
            const ok = copyText(link);
            toast(link, ok);
            if (ok) {
                log('skopiowano', link);
                b.title = 'Skopiowano: ' + link;
                show('ok', '#00ba7c');
            } else {
                show('err', '#f4212e');
            }
            setTimeout(() => { busy = false; b.title = 'Kopiuj link fixupx.com (Discord)'; show('link', GRAY); }, 1500);
        }, true);
        bar.appendChild(b);
    }

    // Wbudowane "Pobierz film" z menu X → nasze pobieranie zamiast okna subskrypcji
    let lastArticle = null;
    document.addEventListener('pointerdown', e => {
        const art = e.target && e.target.closest && e.target.closest('article');
        if (art) lastArticle = art;
    }, true);
    document.addEventListener('click', e => {
        const t = e.target;
        if (!t || !t.closest) return;
        const art = t.closest('article');
        if (art) lastArticle = art;
        const item = t.closest('[role="menuitem"]');
        // Wbudowane "Kopiuj link" → kopiuje link fixupx.com zamiast x.com
        if (item && lastArticle && /Kopiuj link|Copy link/i.test(item.textContent || '')) {
            const link = permalink(lastArticle);
            if (link) {
                e.preventDefault();
                e.stopImmediatePropagation();
                const ok = copyText(link);
                log('Kopiuj link → fixupx', link, ok);
                toast(link, ok);
                document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', keyCode: 27, bubbles: true }));
                document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', keyCode: 27, bubbles: true }));
                return;
            }
        }
        if (item && lastArticle && /Pobierz film|Download video/i.test(item.textContent || '')) {
            e.preventDefault();
            e.stopImmediatePropagation();
            document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
            download(lastArticle, lastArticle.querySelector('[data-xdl-btn]') || document.createElement('div'));
        }
    }, true);

    const run = () => {
        document.querySelectorAll('article').forEach(a => { addButton(a); addFixButton(a); });
    };
    new MutationObserver(run).observe(document.body, { childList: true, subtree: true });
    setInterval(run, 1500);
    run();
})();
