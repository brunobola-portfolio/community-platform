# Media sources

Scripts that produce the three product films and their posters. Every frame of the UI is the real platform
running on the **demo association** that ships with the repository (the fictitious "ACR Vila Nova",
`npx convex run seed:seed`). No client, no real people. The look and the pipeline follow the
BolaLabs theme film: real captures, composited in HTML, music synthesized from scratch.

| Film | Command name | Output | Story |
| --- | --- | --- | --- |
| Tournaments (116 s) | none, or `torneios` | `../community-platform-film.mp4`, `../poster.png` | A Sueca tournament from the event to the podium |
| Petanca club (78 s) | `petanca` | `../community-platform-petanca.mp4`, `../petanca-poster.png` | Club page, access, tournament, poster, registration, courts, TV, podium, prize draw, season ranking |
| Consolation (72 s) | `consolacao` | `../community-platform-consolacao.mp4`, `../consolacao-poster.png` | What happens to the teams that lose: petanca in 3D, then the three brackets on the platform |

`capture.mjs`, `audio.mjs`, `film.mjs` and `stills.mjs` take the film's name as first argument. Without it
they work on the tournaments film. Captures go to `out/` and `out/<film>/`.

| File | What it does |
| --- | --- |
| `capture.mjs` | Drives the demo site with Playwright through a whole tournament and saves stills and frame sequences to `out/`. Run all stages or name some: `node capture.mjs draw tv`. |
| `stages.mjs` | The story, one stage per moment: create the event, the news, a guest signs up on a phone, the board confirms and adds a pair by phone, payments, rules, draw, printed sheets, results, the venue TV, the phones, the podium, access. |
| `films.mjs` | The list of films: where each one keeps its page, timeline, stages, captures and output. |
| `shared/` | `draw.mjs` (background, framed shots, phone, TV, titles, transitions) and `film.css`, used by every film; `stage.mjs` (open a tournament in the backoffice, zoom, lift a card or a printed sheet), used by the two petanca films. |
| `petanca/` | The second film: `stages.mjs` (what is captured), `demo.mjs` (its records on the demo instance), `timeline.mjs`, `film.html` and `artwork.html` (the drawn picture of the tournament, instead of a stock photo). |
| `consolacao/` | The third film. `world.mjs` (the court, the light and the lens, in three.js), `textures.mjs` (gravel, steel and sky, drawn by code), `shots.mjs` (how the boules and the camera move), and the usual `stages.mjs`, `demo.mjs`, `timeline.mjs` and `film.html`. No stock footage, no generated video. |
| `lib.mjs` | Browser, demo login, and `convex()`, which runs a Convex function on the demo deployment as the demo admin, signed in with `CP_PASSWORD` (reset and bulk data). |
| `timeline.mjs` | Scene timing shared by the picture and the music. |
| `audio.mjs` | Synthesizes the soundtrack (pad, arpeggio, bass, soft drums, UI sound effects) into `out/soundtrack.wav`. |
| `film.html` | The tournaments film's compositor: draws the captures, titles, phone and TV frames and transitions for any time `t`, plus the poster. |
| `film.mjs` | Renders `film.html` frame by frame into `../community-platform-film.mp4` (1080p30, H.264 + AAC). `JOBS` browsers work at the same time (3 by default) on short pieces that ffmpeg joins at the end. `--stills 8,30,80` previews single moments. |
| `stills.mjs` | Writes `../poster.png` and `../social-preview-full.png`. |
| `square.mjs` | Cuts `../community-platform-square.mp4` (1080x1080, ~36 s) from the finished film for social feeds: seven moments with short fades, framed by the bands in `square.html`. `node square.mjs petanca` cuts `../community-platform-petanca-square.mp4` (~37 s) from the two petanca films. |

## Requirements

- Node 20+, ffmpeg on `PATH`, a Chromium from Playwright's cache (`%LOCALAPPDATA%\ms-playwright`) or `CHROME_PATH`.
- `npm install` here (installs `playwright-core`, and `three` for the third film).
- A demo instance: a checkout of this repository with its own **dev** Convex deployment, seeded with
  `npx convex run seed:seed`, and an admin account. Never point these scripts at a real instance: the
  first stage deletes the film's event and news, and the rest writes registrations and results.

## Render

```sh
# terminal 1, in the demo checkout: the site, also answering to the film's neutral host name
set __VITE_ADDITIONAL_SERVER_ALLOWED_HOSTS=vilanova.example
npx vite --port 3007 --strictPort

# terminal 2, here
npm install
set CP_PASSWORD=<demo admin password>
set CP_CONVEX_DIR=<path of the demo checkout>
set CP_FORBIDDEN=<words that must never be on screen, comma-separated>
npm run capture      # ~3 minutes
npm run audio
npm run film         # ~10 minutes
node stills.mjs
npm run square       # the square social clip, from the finished film
```

The browser sends `vilanova.example` to `127.0.0.1:3007` (`CP_HOST_MAP`), so the TV, the QR codes and
the printed sheets show a neutral address instead of `localhost`. Change the story in `stages.mjs`,
the timing in `timeline.mjs` and the titles in `film.html`.

### The petanca film

```sh
set CP_CONVEX_URL=https://<demo deployment>.convex.cloud
node capture.mjs petanca     # ~5 minutes; also by stage: node capture.mjs petanca promo signUp
node audio.mjs petanca
node film.mjs petanca
node stills.mjs petanca
```

- It needs a published club with the slug `clube-de-petanca`, with finished tournaments, for the ranking.
- `reset` deletes only the film's own records: the event `torneio-de-petanca-dos-reis`, the prize draw
  "Cabaz dos Reis" and the access account of Helena Dias. `cleanup`, the last stage, removes that account.
- The stages follow one day, so rerun them from `reset` when a later one needs an earlier state (once the
  tournament is drawn, `draw` cannot be captured again).
- `demo.mjs` signs in with the `convex` package, so run it from a checkout with the root `npm install` done.
- Desktop and TV captures use a 1280x720 window at 1.5x, so the interface stays legible inside the frame.
- The temporary password is replaced by dots before the frame is saved.

### The consolation film

```sh
node capture.mjs consolacao       # ~2 minutes, same variables as the petanca film
node audio.mjs consolacao
set JOBS=4
node film.mjs consolacao          # ~5 minutes with a graphics card, much longer without one
node stills.mjs consolacao
```

- The first stage deletes and recreates the film's own events, "Torneio Aberto de Petanca" and
  "Petanca de Domingo", with sixteen fictitious teams.
- Each 3D frame is the average of 48 pictures taken from slightly different points of the lens and of
  the shutter, which gives the depth of field and the motion blur. Look at single moments with
  `--stills 4.5,9` before a full render.
- Render one film at a time: two renders of the same film write over each other's pieces.

## Privacy

`capture.mjs` refuses to save a frame when any word in `CP_FORBIDDEN` appears on screen (use it for
the names of real clients and `localhost`). That is a safety net, not a review: watch the film
before committing it.
