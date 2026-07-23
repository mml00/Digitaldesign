# WHITE NOISE — album onepager

Production implementation of the Claude Design prototype in `../project/`
(see `../chats/` for the full design history and intent).

A single-page React site: Hero (blurred video background) → Album Trailer
(full-screen video, sound gated to visibility) → Physical Editions
(vinyl/CD switcher with 3D pull-out choreography) → Posters & Billboards
(parallax grid, cycling digital billboard, full-screen gallery) → Ten
Tracks (real audio for tracks 1–2, simulated placeholders for 3–10) →
Footer. Between sections: scroll-scrubbed "signal-lock" interludes and a
site-wide meandering waveform canvas that dims behind content.

## Stack

- Vite + React 18 (`npm run dev` / `npm run build` / `npm run preview`)
- No other runtime dependencies. `src/lib/motion.js` and `src/lib/wave.js`
  are dependency-free vanilla controllers imported for side effects.
- Fonts: Archivo, Space Mono, Syne via Google Fonts (linked in `index.html`).

## Layout

- `public/posters/` — hardbaked artwork (covers, disc faces, posters,
  billboards, digital-billboard frames)
- `public/media/` — hero + trailer videos (H.264 MP4), tracks 1–2 MP3s
- `src/components/` — sections, interludes, tracklist, gallery, DigiBoard
- `src/styles/` — base styles, interlude/reveal system, motion layer

## Baked design decisions (formerly the prototype's Tweaks panel)

Warm-paper "bleach" theme, signal-red accent (`oklch(0.62 0.21 25)`),
film grain 0.07 / background noise 0.55, display weight 850, "Resolve"
reveal at 0.7 intensity, billboard "Slices" transition with glitch-tick
idle at a 4 s hold. All set in `src/styles/*.css` and `DigiBoard.jsx`.

## Placeholders still to swap

- Track titles/audio 3–10 (`src/components/Tracks.jsx`)
- Footer streaming/social link URLs (`href="#"` in `Tracks.jsx`)
- Nav catalog line `ARTIST · LP01` (`sections.jsx`)
