# Image & media slots

This file lists every image/video slot the site can show, what it needs, and
the ideal dimensions. Everything here is wired through **one config file**,
[`src/config/site.ts`](../../src/config/site.ts). Set a slot to `null` there and
the site shows a tasteful placeholder instead of a broken image.

The site ships looking finished **without** any of these, so fill them in as you
get them.

---

## Already generated (don't edit by hand)

These are produced by scripts and committed to the repo:

| File(s) | Made by | Source |
| --- | --- | --- |
| `public/og-image.jpg` (1200×630) | `npm run assets` | NH mark + tagline |
| `public/favicon.svg`, `favicon-32.png`, `apple-touch-icon.png` | `npm run assets` | NH mark |
| `public/videos/send-0{1,2,3}.mp4` + posters + loops | `npm run media` | `videos/*.mp4` |

To refresh the share card after changing the tagline/wordmark: `npm run assets`.
To re-process the climbing footage: `npm run media`.

---

## Climbing footage (the proof asset)

- **Originals** live in `/videos` (raw vertical phone clips, 720×1280, H.264).
  They are the source of truth and are **never shipped**. Only `/public/videos`
  is deployed.
- Optimized outputs in `/public/videos`:
  - `send-0N.mp4`: full clip, 720×1280, 30 fps, click-to-play (poster-first).
  - `send-0N-poster.jpg` / `.webp`: the still shown before play (frame at ~60%).
  - `send-0N-loop.mp4`: optional muted 8 s ambient loop, 540×960 (unused by
    default; available if you want a background loop later).
- **Pick the hero still / trim points:** candidate frames are exported to
  `/videos/_candidates` (`send-0N_p020/040/060/080.jpg` = 20/40/60/80 % through).
  Choose your favourite, then in `site.ts` set `MEDIA.heroClipId` and, if you
  want a different still, re-run `npm run media` after editing the poster
  timestamp / trim points in `scripts/process-media.ps1`.

---

## Photo slots still to fill (optional)

| Slot in `site.ts` | Drop file at | Ideal size | Notes |
| --- | --- | --- | --- |
| `MEDIA.coachingAction.src` | `public/images/coaching-action.jpg` | ~1600×1000 (landscape, 16:10) | Nigel coaching a climber at the gym. Shows in "How a session works". Until set, a placeholder card shows. |

### Tips when you shoot photos
- Landscape for the coaching photo; the climbing clips are portrait by design.
- Warm, natural gym light suits the granite/chalk palette.
- Export JPG (or WebP) at ~80% quality, max ~1600px on the long edge.
