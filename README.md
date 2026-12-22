# Cardopt — Platinum Credit Card

An interactive, scroll-driven concept landing page for **Cardopt**, a platinum credit card experience built with pure HTML, CSS, and JavaScript (no build step or bundler required).

**Live Demo:** https://cardopt.vercel.app

## Features

- **Opening Dragon Intro** — Fire reveal transition leading into the main showcase.
- **Scroll-Choreographed Hero** — Live vault dial canvas, drifting embers, monumental typography, 3D card flip between dual edition faces, and cursor-tracking molten eyes.
- **Security Wallet** (`#security`) — Scroll-driven alligator cardholder fanning five metal cards into view.
- **Money Talks** (`#money-talks`) — Interactive canvas fire reveal: click and drag to burn away the dark cover and expose the gold `$100` note (double-click to trigger a full burn or reset).
- **Engineering & Controls** (`#anatomy`, `#controls`, `#global`) — Exploded X-ray card anatomy, interactive spend controls with live rotating CVV, and global contactless tap animation.
- **Tear Cash & Card Modes** (`#tiers`) — Interactive paper-tear animation and horizontal card modes gallery.
- **Custom Dragon Cursor** — Animated mini dragon cursor overlay with click-to-spit flame effects.
- **Fullscreen Shortcut** — Press `F` to toggle fullscreen mode.

## Project Structure

- `index.html` — Page markup and inline SVG masks/gradients.
- `styles.css` — Layout, responsive rules, typography, and motion styling.
- `main.js` — Canvas animations, scroll choreography, pointer tracking, burn physics, and interactive controls.
- `*.png` / `*.jpg` — 18 artwork and card layer assets rendered by the page.

## Local Preview

```sh
python3 -m http.server 8741 --bind 127.0.0.1
```

Then open `http://127.0.0.1:8741/` in a browser.

## Deployment

Deployed directly as a static site on [Vercel](https://cardopt.vercel.app) with no build command or environment variables required.
