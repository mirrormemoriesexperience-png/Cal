# CREATIVEFYLMS — site

A single-page "interactive film" for CREATIVEFYLMS (Calvin Villamonte, Vancouver BC).
Plain HTML/CSS/JS — no build step. GSAP + Lenis load from CDN with graceful fallbacks.

## Run it

Any static server works:

```
npx serve site -l 4173
```

Or open `site/index.html` directly (smooth-scroll libraries need internet on first load).

## Structure

- `index.html` — all content and copy
- `css/main.css` — design system (colors/type tokens at the top under `:root`)
- `js/main.js` — preloader, timeline nav, filmstrip, screening room, cursor
- `media/preview/*.mp4` — muted 8s loops (~0.6 MB each) used everywhere on the page
- `media/full/*.mp4` — full films with audio, loaded only in the screening room
- `media/poster/*.jpg` — poster frames
- `media/clickbrand-logo.png` / `clickbrand-mark.png` — Clickbrand brand assets
  (pulled from their site) used in the Scene 07 partnership section

## ⚠ Placeholders to verify before launch

1. **Film titles** — invented working titles ("Q60 Red Sport", "Halloumi Nights",
   "Quiet Flight", "First Pour", "Fresh Daily", "Off-Grid", "Not What You Think",
   "Proudly Local"). Edit them in `index.html` (each `<article class="film">`)
   and in the `ARCHIVE` array at the top of `js/main.js`.
2. **Years** on each film — best guesses.
3. **Stats in "The Receipts"** (20+ brands, 150+ deliverables, 40M+ views, 90% return)
   — replace with real numbers in `index.html` (`data-count` attributes).
4. **Director bio** copy in Scene 06.
5. **Director still** — currently a stand-in clip (`vonns.mp4`); swap for a real
   portrait/BTS clip when available.
6. **Clickbrand services list** (Scene 07 chips) — taken from their site; confirm
   which services the partnership actually covers, and confirm the exact terms of
   the preferred-pricing perk before launch.

7. **"Big Brands Trust Us" logo wall** (after The Reel) — now uses real logo
   files in `media/logos/` (sourced from Wikimedia Commons, worldvectorlogo,
   and the brands' own sites). Notes:
   - `whitespot.png` is the official "Legendary White Spot Restaurant" roundel
     (sourced from an archived copy of whitespot.ca's own site).
   - `ecoflow.png` is EcoFlow's social-media avatar (black square wordmark);
     swap for their official horizontal wordmark if you can get the file.
   - Keys2Camp is typeset (forest green) — swap in a logo file when one exists.
   - YVR and AriZona were removed from the wall per Calvin.
   - Standard client-logo-wall usage, but confirm each brand is OK being shown.

## Re-encoding videos

Source films live one folder up. The ffmpeg recipe used:

- preview: `-ss <offset> -t 8 -vf "scale=-2:960,fps=24" -an -crf 28 -preset veryfast -movflags +faststart`
- full: `-vf "scale=-2:'min(1920,ih)'" -crf 23 -preset fast -c:a aac -b:a 160k -movflags +faststart`
