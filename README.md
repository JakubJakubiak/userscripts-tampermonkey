# Userscripts

🇵🇱 **Polski** · 🇬🇧 [English](README.en.md)

Skrypty do **Tampermonkey** / **Violentmonkey**. Kliknij „Zainstaluj” przy skrypcie – menedżer sam zaproponuje instalację. Aktualizacje instalują się automatycznie.

> **Chrome:** `chrome://extensions` → Tampermonkey → Szczegóły → włącz **„Zezwalaj na skrypty użytkownika”**.

| Skrypt | Strona | Instalacja |
|---|---|---|
| Twitch Chat – obrazki, X, Instagram, YouTube | twitch.tv | [➡️ Zainstaluj](https://raw.githubusercontent.com/JakubJakubiak/userscripts-tampermonkey/main/twitch-chat-embeds.user.js) |
| Instagram – pobieranie i czyste linki | instagram.com | [➡️ Zainstaluj](https://raw.githubusercontent.com/JakubJakubiak/userscripts-tampermonkey/main/instagram-media.user.js) |
| Video Speed – prędkość wideo ze skrótów | wszystkie strony | [➡️ Zainstaluj](https://raw.githubusercontent.com/JakubJakubiak/userscripts-tampermonkey/main/video-speed.user.js) |
| Audioteka – prędkość do 3.0× | audioteka.com | [➡️ Zainstaluj](https://raw.githubusercontent.com/JakubJakubiak/userscripts-tampermonkey/main/audioteka-speed.user.js) |
| X / Twitter Video Downloader | x.com | [➡️ Zainstaluj](https://raw.githubusercontent.com/JakubJakubiak/userscripts-tampermonkey/main/x-video-downloader.user.js) |

---

## 💬 Twitch Chat – obrazki, posty z X, Instagram, YouTube

Działa tylko w czacie (live, VOD, 7TV) – nie zmienia reszty strony.

- **X / Twitter** – karta z treścią, zdjęciami, wideo, cytatem i statystykami; linki zamieniane na `fixupx.com`
- **Instagram** – podgląd filmu/zdjęcia (przez instagramfix.com), link zamieniany na czysty `instagram.com` bez `igsh`
- **YouTube** – miniaturka, tytuł, kanał; klik odtwarza w czacie (`youtu.be`, Shorts, `/live/`, czas `t=`)
- **Obrazki i wideo** – `.png .jpg .gif .webp .mp4 .webm`, klik = powiększenie
- **Podgląd linków** – tytuł, opis i miniaturka dowolnej strony

Przy pierwszym podglądzie Tampermonkey zapyta o dostęp do domeny – wybierz **„Zawsze zezwalaj wszystkim domenom”** albo w ustawieniach skryptu dodaj `*` do białej listy XHR. Zapytania idą **bez Twoich ciasteczek**.

## 📷 Instagram – pobieranie i czyste linki

Najedź na zdjęcie lub film – pojawi się pasek:

- **🔗 Kopiuj** / **↗ Otwórz** / **⬇ Pobierz** – plik w pełnej rozdzielczości (filmy też)
- **📚 Wszystkie** – wszystkie pliki z karuzeli + „Pobierz wszystkie”
- **📋 Link do posta** – czysty `instagram.com/reel/KOD/`
- **Ikony nad sercem** (rolki) / obok samolocika (feed), w stylu Instagrama:
  - **Pobierz** – zdjęcie/film (karuzela → okno z wyborem)
  - **Link** – czysty `instagram.com/reel/KOD/`
  - **DC** – link `instagramfix.com/…`, na Discordzie/Telegramie pokazuje film. Własną ikonę (plik, adres albo wklejony kod SVG) ustawisz w menu Tampermonkey → „Ikona DC”
- **Pasek czasu na filmach** – ⏪ 10 s · ⏯ · ⏩ 10 s, klik lub przeciągnięcie przewija, podgląd czasu pod kursorem, kółko myszy = ±5 s, strzałki ←/→ = ±5 s (Shift = 30 s), 🔊 wycisz / suwak głośności (kółko myszy = ±5%); pasek sam staje nad przyciskami Instagrama (np. dźwięk), żeby ich nie zasłaniać
- **Zapamiętany dźwięk** – raz włączysz dźwięk, a kolejne filmy grają z dźwiękiem i Twoją głośnością (także po odświeżeniu); reset w menu Tampermonkey

Każdy skopiowany link (także przycisk „Kopiuj link” Instagrama i Ctrl+C) jest czyszczony z `igsh` / `igshid` / `utm_*` – nikt nie trafi po nim na Twoje konto. Przywraca też prawy klik na zdjęciach. Pobieranie filmów wymaga zalogowania.

## ⏩ Video Speed – zamiennik Video Speed Controller

| Klawisz | Działanie |
|---|---|
| **S** / **D** | wolniej / szybciej o 0.1 (z **Shift** o 0.5) |
| **R** | 1.0× ↔ ostatnia prędkość |
| **G** | ulubiona prędkość (1.8×) |
| **Z** / **X** | −10 s / +10 s |
| **V** | wskaźnik stały / chwilowy |

Działa też na Instagramie, który resetuje prędkość przy każdym filmie. Zapamiętuje prędkość osobno dla każdej strony. Nie łącz z rozszerzeniem Video Speed Controller.

**Na jakich stronach działa:** domyślnie tylko Instagram. Zmienisz to w menu Tampermonkey (ikona → Video Speed): włącz/wyłącz na bieżącej stronie, tryb „wszystkie strony” albo edycja listy stron. Ustawienia nie giną przy aktualizacji.

## 🎧 Audioteka – prędkość do 3.0×

Dodaje do menu „Ustaw prędkość odtwarzania” suwak 0.5–3.0× oraz przyciski 2.25× · 2.5× · 2.7× · 2.8× · 3×. Strona sama pozwala tylko do 2×. Zapamiętuje ustawienie i nie daje go zresetować przy zmianie rozdziału.

## 🐦 X / Twitter Video Downloader

- **⬇ przy poście** – pobiera film w najlepszej jakości (MP4), także z cytowanego posta
- **🔗 przy poście** – kopiuje link `fixupx.com/…` – na Discordzie pokazuje film
- Wbudowane w X **„Kopiuj link”** też daje link fixupx, a **„Pobierz film”** pobiera zamiast okna subskrypcji
- Otwarcie bezpośredniego linku `video.twimg.com/….mp4` od razu pobiera plik

---

## Ustawienia

Każdy skrypt ma na górze obiekt `CFG` (lub stałe) – tam zmienisz skróty, limity, domeny itd.

## Licencja

MIT
