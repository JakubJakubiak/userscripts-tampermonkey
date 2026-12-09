# Userscripts

🇵🇱 [Polski](README.md) · 🇬🇧 **English**

Userscripts for **Tampermonkey** / **Violentmonkey**. Click "Install" next to a script and your userscript manager will offer to install it. Updates are installed automatically.

> **Chrome:** open `chrome://extensions` → Tampermonkey → Details → enable **"Allow User Scripts"**.

| Script | Site | Install |
|---|---|---|
| Twitch Chat – images, X, Instagram, YouTube | twitch.tv | [➡️ Install](https://raw.githubusercontent.com/JakubJakubiak/userscripts-tampermonkey/main/twitch-chat-embeds.user.js) |
| Instagram – downloads & clean links | instagram.com | [➡️ Install](https://raw.githubusercontent.com/JakubJakubiak/userscripts-tampermonkey/main/instagram-media.user.js) |
| Video Speed – keyboard speed control | all sites | [➡️ Install](https://raw.githubusercontent.com/JakubJakubiak/userscripts-tampermonkey/main/video-speed.user.js) |
| Audioteka – speed up to 3.0× | audioteka.com | [➡️ Install](https://raw.githubusercontent.com/JakubJakubiak/userscripts-tampermonkey/main/audioteka-speed.user.js) |
| X / Twitter Video Downloader | x.com | [➡️ Install](https://raw.githubusercontent.com/JakubJakubiak/userscripts-tampermonkey/main/x-video-downloader.user.js) |

> The scripts' interface (buttons, messages) is in Polish.

---

## 💬 Twitch Chat – images, X posts, Instagram, YouTube

Works only inside the chat (live, VODs, 7TV) – the rest of the page is left untouched.

- **X / Twitter** – card with text, photos, video, quoted post and stats; links are rewritten to `fixupx.com`
- **Instagram** – video/photo preview (via instagramfix.com); the link is rewritten to a clean `instagram.com` URL without `igsh`
- **YouTube** – thumbnail, title, channel; click to play right in the chat (`youtu.be`, Shorts, `/live/`, `t=` start time)
- **Images & video** – `.png .jpg .gif .webp .mp4 .webm`, click to enlarge
- **Link previews** – title, description and thumbnail of any page

On the first preview Tampermonkey asks for access to the domain – choose **"Always allow all domains"**, or add `*` to the script's XHR whitelist in its settings. Requests are sent **without your cookies**.

## 📷 Instagram – downloads & clean links

Hover over a photo or video to show a toolbar:

- **🔗 Copy** / **↗ Open** / **⬇ Download** – the full-resolution file (videos too)
- **📚 All** – every file from a carousel + "Download all"
- **📋 Post link** – a clean `instagram.com/reel/CODE/`
- **Icons above the heart** (reels) / next to the paper plane (feed), Instagram-style:
  - **Pobierz** (download) – photo/video (carousel → picker)
  - **Link** – clean `instagram.com/reel/CODE/`
  - **DC** – `instagramfix.com/…` link that shows the video on Discord/Telegram. Set your own icon (file, URL or pasted SVG code) in the Tampermonkey menu → "Ikona DC"
- **Seek bar on videos** – ⏪ 10 s · ⏯ · ⏩ 10 s, click or drag to scrub, time preview under the cursor, mouse wheel = ±5 s, ←/→ arrows = ±5 s (Shift = 30 s), 🔊 mute / volume slider (mouse wheel = ±5%); the bar moves above Instagram's own buttons (e.g. sound) so they stay clickable
- **Remembered sound** – unmute once and the next videos play with sound at your volume (also after a reload); reset in the Tampermonkey menu

Every copied link (including Instagram's own "Copy link" button and Ctrl+C) is stripped of `igsh` / `igshid` / `utm_*`, so nobody can trace it back to your account. Right-click on photos works again. Downloading videos requires being logged in.

## ⏩ Video Speed – Video Speed Controller replacement

| Key | Action |
|---|---|
| **S** / **D** | slower / faster by 0.1 (with **Shift** by 0.5) |
| **R** | toggle 1.0× ↔ last speed |
| **G** | preferred speed (1.8×) |
| **Z** / **X** | −10 s / +10 s |
| **V** | speed indicator: always on / brief |

Also works on Instagram, which resets the speed for every video. Remembers the speed per site. Don't use it together with the Video Speed Controller extension.

**Which sites:** by default only Instagram. Change it in the Tampermonkey menu (icon → Video Speed): enable/disable on the current site, switch to "all sites", or edit the site list. Settings survive updates.

## 🎧 Audioteka – speed up to 3.0×

Adds a 0.5–3.0× slider and 2.25× · 2.5× · 2.7× · 2.8× · 3× buttons to Audioteka's "playback speed" menu (the site itself only goes up to 2×). Remembers your setting and keeps it when the chapter changes.

## 🐦 X / Twitter Video Downloader

- **⬇ under a post** – downloads the video in the best quality (MP4), including from a quoted post
- **🔗 under a post** – copies a `fixupx.com/…` link that shows the video on Discord
- X's built-in **"Copy link"** also gives a fixupx link, and **"Download video"** downloads instead of showing the subscription popup
- Opening a direct `video.twimg.com/….mp4` link downloads the file right away

---

## Settings

Each script has a `CFG` object (or constants) at the top – change shortcuts, limits, domains etc. there.

## License

MIT
