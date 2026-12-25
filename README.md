<div align="center">

# Community Platform

### The self-managed digital home for associations, communities and institutions

<img src="https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=white&labelColor=0f172a" alt="React 19" />
<img src="https://img.shields.io/badge/TypeScript-5%20strict-3178C6?logo=typescript&logoColor=white&labelColor=0f172a" alt="TypeScript 5" />
<img src="https://img.shields.io/badge/Vite-8%20(Rolldown)-646CFF?logo=vite&logoColor=white&labelColor=0f172a" alt="Vite 8" />
<img src="https://img.shields.io/badge/Convex-realtime-EE342F?labelColor=0f172a" alt="Convex" />
<img src="https://img.shields.io/badge/Tailwind_CSS-4.3-06B6D4?logo=tailwindcss&logoColor=white&labelColor=0f172a" alt="Tailwind CSS" />
<img src="https://img.shields.io/badge/Gemini_AI-multi--provider-4285F4?logo=google&logoColor=white&labelColor=0f172a" alt="Gemini AI" />
<img src="https://img.shields.io/badge/license-MIT-7fc528?labelColor=0f172a" alt="MIT" />
<a href="https://github.com/brunobola-portfolio/community-platform/actions/workflows/ci.yml"><img src="https://github.com/brunobola-portfolio/community-platform/actions/workflows/ci.yml/badge.svg" alt="CI" /></a>

A white-label community platform for associations, clubs, parish councils, non-profits and
local institutions: realtime serverless backend, an AI assistant that answers from the
organisation's own published content (RAG), and a complete backoffice so the board runs
everything — events, news, members, dues, galleries — without a developer.

**Reference client and partner:** [arcva.pt](https://arcva.pt), the portal of ARCVA, a
Portuguese cultural and recreational association, runs its own instance of this platform.
**Product page:** [bolalabs.pt/en/community-platform](https://bolalabs.pt/en/community-platform).

[Features](#features) · [Getting Started](#getting-started) · [Architecture](#architecture) · [AI Assistant](#ai-assistant) · [White-Label](#launching-your-own-portal) · [Deploy](#deploying-to-production)

**English** · [Português](README.pt.md)

</div>

---

### Ways to run it

This is not a SaaS: there is no sign-up, no tenant and no subscription plan. You either run
the platform yourself, or you ask BolaLabs to run it for you.

| Option | What it means |
| --- | --- |
| **Self-host** | Clone the repository, deploy it on your own Convex project and your own server. Free and MIT-licensed, no contract with anyone. |
| **Hosted and operated by BolaLabs** | On request, [BolaLabs](https://bolalabs.pt) sets up, hosts and operates your instance — deploys, updates and backups included. |
| **Custom work** | Features, integrations or design specific to your organisation, built on top of the same codebase. |

### Who should read what

| If you are… | Start here |
| --- | --- |
| Anyone — technical or not | This page, top to bottom (~5 minutes) |
| A developer setting up locally | [Getting Started](#getting-started) → [Commands](#commands) |
| Launching a portal for another organisation | [White-Label](#launching-your-own-portal) → **[docs/WHITE-LABEL.md](docs/WHITE-LABEL.md)** |
| Running instances for clients (private repo + automated deploy) | **[docs/INSTANCE-REPO.md](docs/INSTANCE-REPO.md)** + [templates/instance/](templates/instance/) |
| Releasing or deploying | [Deploy](#deploying-to-production) → **[DEPLOY.md](DEPLOY.md)** (IIS) / **[DEPLOY-VPS.md](DEPLOY-VPS.md)** (nginx) |
| Changing the UI / visual design | **[docs/DESIGN-SYSTEM.md](docs/DESIGN-SYSTEM.md)** |
| An AI coding agent | **[AGENTS.md](AGENTS.md)** (canonical guide) + [CLAUDE.md](CLAUDE.md) |

## Watch: a tournament from the event to the podium

[![Community Platform: watch the film, from the event to the podium](media/poster.png)](https://youtu.be/A_gjFSsVBX4)

[Watch the film on YouTube](https://youtu.be/A_gjFSsVBX4) (2 minutes, with sound, in Portuguese; or
[download the MP4](media/community-platform-film.mp4)). One
tournament, start to finish: the board creates the event and the news, a guest signs up a pair on a
phone, the board confirms, adds a pair that phoned in and ticks who paid, picks the format, draws,
prints the round sheets, types the results, and the venue TV and every phone follow the table to the
podium. Every frame is the real platform running the fictitious demo association; the music is
synthesized from scratch. Regenerate it with the scripts in [`media/src`](media/src/README.md).

### The life of a petanca club

[![Community Platform: a petanca club, from training to the podium](media/petanca-poster.png)](media/community-platform-petanca.mp4)

[Download the second film](media/community-platform-petanca.mp4) (78 seconds, in Portuguese): the club
page, access for the person who runs it, a petanca tournament, posters for social networks, results
in two taps, the venue TV, the prize draw and the season ranking.

### Everyone plays until the end

[![Community Platform: main bracket, consolation and complementary](media/consolacao-poster.png)](media/community-platform-consolacao.mp4)

[Download the third film](media/community-platform-consolacao.mp4) (72 seconds, in Portuguese): what
happens to the teams that lose. Sixteen boules on the gravel become the main bracket, the
**consolação** and the **complementar**; then the platform runs all three, on the phone, on the venue
TV and on the diplomas. The petanca scenes are 3D, rendered from code; the screens are the real platform.

## Screenshots

Every screen below is the demo association that ships with the repository (`npx convex run
seed:seed`), captured with no client branding. The one-minute tour lives on the
[product page](https://bolalabs.pt/en/community-platform).

| Public portal (dark) | Events with registrations |
|:---:|:---:|
| ![Home, dark theme](docs/assets/home-dark.png) | ![Events page](docs/assets/events.png) |

| Registration without an account | Registrations: confirm, door list, Excel |
|:---:|:---:|
| ![Registration form](docs/assets/event-registration.png) | ![Registrations tab](docs/assets/admin-registrations.png) |

| AI assistant grounded in the portal's content | Member area: digital card and dues |
|:---:|:---:|
| ![AI assistant](docs/assets/ai-assistant.png) | ![Member area](docs/assets/member-area.png) |

| Backoffice dashboard | Events list: search, filters, sort |
|:---:|:---:|
| ![Admin dashboard](docs/assets/admin-dashboard.png) | ![Admin events](docs/assets/admin-events.png) |

| AI studio: one sentence becomes an event with its poster | Built-in help: guides, videos, "Como funciona" |
|:---:|:---:|
| ![AI studio](docs/assets/ai-studio.png) | ![Help center](docs/assets/admin-help.png) |

## About

Cultural and recreational associations, sports clubs, parish councils, non-profits and
other local institutions usually depend on a volunteer with technical skills — and stall
when that person leaves. This platform removes the dependency: after the initial deploy,
**everything is managed from the admin panel**. Events with dynamic registration forms,
news with a rich text editor, team pages, photo galleries, member dues, documents,
notifications, site settings, and the AI assistant itself — all database-first, all
editable by the board.

**Nothing in this repository names a real organisation.** The demo seed is a fictitious
club; a real instance lives in three private layers that never reach git — the database
(admin panel), a gitignored `.env.production` for build-time meta tags, and a gitignored
`.brand/` overlay for logos, photos and the OG image. A fresh deployment becomes *your*
organisation by filling in the admin settings, not by forking the code. See
[docs/WHITE-LABEL.md](docs/WHITE-LABEL.md).

### Born from a real need

The platform started as the new portal of **ARCVA** — a cultural and recreational
association in Portugal — built by [BolaLabs](https://bolalabs.pt) to replace a static
site nobody could update. It grew into a generic product for any community organisation,
and ARCVA remains its **founding partner and reference client**: every feature here runs
in production for a real community first.

## Features

### Public portal

| Page | Highlights |
|------|-----------|
| **Home** | Animated hero, realtime stats, action areas, news bento grid, events carousel, partners marquee |
| **History** | Editable vertical timeline (admin-managed milestones), historical photo gallery, founding members |
| **About** | AI geo-assistant, interactive map, values pillars, contact form |
| **Team** | Governing bodies by tabs, photos, hierarchy |
| **Events** | A page per event with its full poster; registration **without an account**, per person or **per team**, with places, price, deadline and the event's own questions; confirmation **by email**; WhatsApp/Facebook sharing with the poster in the preview; calendar export (Google + ICS); a **live tournament page** (table, rounds, bracket, podium) with a big-screen mode for the venue TV and a **QR code** on the TV and on the printed sheets that opens it on any phone |
| **Clubs** | A page per club or section (petanca, theatre, futsal…): training hours, venue, contacts, rules, its events and tournaments, and an optional **season ranking** of players |
| **Prize draws** | Prizes, numbers left and the result of each draw; buyers' names never leave the backoffice |
| **Blog** | Featured article, category filters with counts, search |
| **Post** | Immersive reading, "Listen to article" TTS, tags, author bio, recommendations |
| **Gallery** | Albums with lightbox, arrow/keyboard navigation |
| **Member area** | 3D digital membership card, dues status, payment instructions (MB WAY/IBAN/Multibanco), **my registrations** (state, "I can't go"), private documents, notifications |
| **404** | Styled page with return navigation |

### AI assistant

- **Answers appear as they are written**, usually within a second, with stop, retry and follow-up suggestions
- **Looks things up**: the model asks the server for the agenda, one event, a tournament's results,
  clubs, news or the help guides, so an answer uses what is published now, not a fixed summary
- **Three choices instead of a list of models**: Rápido, Equilibrado and Qualidade, each with its
  cost per thousand questions and a **Testar** button that works before saving. The options were
  picked by measuring models with `scripts/ai-bench.mjs`
- Stays on the association's subjects: a filter stops attempts to change its rules, and the
  model refuses the rest; links in answers only lead to pages of the site
- Portuguese TTS (Gemini TTS); subjects, extra instructions and models set by the board
- **Identity is dynamic**: the assistant introduces itself with the site name from settings

### Admin panel — 22 management tabs, named the way a board speaks

Every list has search (`/`), filter chips with live counts, sort and a result counter.

Início (what needs attention) · Página inicial · Eventos (visual editor, poster optimised in the
browser, registrations per person or team, deadline, tournaments) · **Inscrições** (confirm all
pending at once, add phone-ins, open or close registrations, a list for the door to print, Excel
export with the teams and the event's own questions, copy every email, correct a registration) ·
**Clubes** (page, calendar, contacts, season ranking) ·
**Torneios** (Sueca, futsal, chinquilho, petanca, snooker, matraquilhos or any game: league,
groups and knockout, straight knockout; for petanca also rounds with a final stage, pools with a
decider, Swiss, and brackets for the teams that lose: consolation and complementary, each with its
own 3rd place; partners drawn on the day for people who come alone; the rules of the last
tournament again in one tap; teams from confirmed registrations in one click, payments, a fair
draw, calling matches to courts with a clock, results in two taps, postponements, withdrawals,
tie-breaks in the order the board wants, round sheets, certificates and a live table) ·
**Sorteios** (numbers sold on the phone, who owes what, accounts per seller, printed tickets, the
draw shown on the TV) · Notícias · Membros ·
Parceiros · Galeria (drag-and-drop multi-upload, captions, ordering, cover pick, bulk delete) ·
História · Mensagens recebidas (reply by email) · Sócios & Quotas · Documentos · Avisos aos
sócios · Categorias · Níveis de Parceria · Acessos (access by profile, optionally limited to some clubs; invitation by WhatsApp; activity log) ·
**Email** (service, sender, what is sent, live test, delivery log) · Assistente virtual
(one key, three options, costs, a live test chat) · Definições (identity, brand, home
photo, contacts, dues, About page, social links)

**Give the right access in a minute.** Administrador, Direção, Eventos e torneios, Comunicação and
Tesouraria each open only their own tabs; whoever runs the petanca club can be limited to that
club. The temporary password must be changed before the backoffice opens.

**Divulgar**: from any event or tournament, an A4 poster, images sized for Instagram, Facebook and
WhatsApp and ready-to-paste texts, in the association's colours and with a QR code. Nothing is
published on its own: the board downloads, copies or shares.

Built for volunteers: a privacy notice at `/privacidade` written from the settings, guest data
deleted 90 days after the event, and WCAG AA contrast in both themes, checked with axe.

### Email — confirmations and alerts, from the backoffice

The board picks the service in **Email** and pastes a key; nothing to deploy. **Brevo**, **Resend**
and **Postmark** go through their HTTP APIs, **Microsoft 365** through Microsoft Graph (an Entra
app with `Mail.Send`, sending from the association's own Exchange mailbox, nothing kept in Sent
Items), and **SMTP** (Gmail, Outlook.com, the hosting provider's mailbox) through Nodemailer in a
Node action. What gets sent: *registration received*,
*confirmed* and *cancelled* to the participant (with a calendar link), alerts to the board for a
new registration, a member dropping out, a contact message or a sponsorship request, and replies
to contact messages written in the backoffice.

- Branded HTML (the site's colour and logo) with a plain-text part; everything a visitor typed
  is escaped, and only http(s) links reach a message
- Queued from the mutation that causes it, delivered in the background: a provider outage never
  fails a registration. Passing failures are retried twice (1 min, 10 min); the rest are named
  in Portuguese ("the key was refused", "verify the sender's domain")
- Every template can be previewed with the site's identity before it is switched on, at desktop
  and phone width; a live test email reports "sent" or the provider's reason
- Delivery log with status, reason, preview of the exact email and "resend"; kept 90 days.
  Visitors can trigger at most 150 emails an hour; the board's own sends are never held back.
  A send that dies mid-way is picked up again within 15 minutes
- Keys are write-only (the backoffice shows "Guardada", never the value) and can live on the
  deployment instead (`RESEND_API_KEY`, `BREVO_API_KEY`, `POSTMARK_SERVER_TOKEN`, `MS_GRAPH_*`, `SMTP_*`)

### Help center — nobody has to call the developer

An **Ajuda** tab in the backoffice with step-by-step guides for every task (search, "Comece por
aqui", screenshots and short silent videos, an "Ir para" button that opens the right tab), a
**Como funciona** button on every tab that opens its guides in a dialog, and a public `/ajuda`
page for members and visitors (registering for an event, member area, dues, password). Guides
are typed data in `content/help/` and name the association from the settings.

The same guides feed **printable manuals** (`npm run manual`): A4 documents with cover,
contents, chapters, checklists and a pocket card, rendered with each instance's brand (logo,
colours, fonts) and the screenshots of that instance. Four come with the platform: the
**tournament manual** for the board, from the event to the podium, including what the venue TV
and the phones show at each moment; the **petanca club manual**, from giving access to the season
ranking and the prize draw; the **petanca task sheets**, one page per job to hand to whoever helps
(sign-ups, draws, courts, TV, prizes); and the **player's guide**, short enough to send to a WhatsApp group — see [docs/MANUALS.md](docs/MANUALS.md).

### Media Studio

Image generation (Gemini image models, 1K–4K), tone-aware text enhancement, TTS narration —
uploads go to Convex storage, never base64.

## Tech Stack

| Layer | Technology | Version |
|-------|-----------|---------|
| Frontend | React + TypeScript | 19.3 + 5.9 |
| Build | Vite (Rolldown) | 8.3 |
| Styling | Tailwind CSS (CSS-first, `@tailwindcss/vite`) + clsx + tailwind-merge | 4.3 |
| Backend | Convex (serverless, realtime) | 1.47 |
| Auth | @convex-dev/auth (password) | 0.0.101 |
| AI | Google Gemini (@google/genai), multi-provider layer | 1.52 |
| Sanitization | DOMPurify (client) + server-side | 3.4 |

## Architecture

```
Browser (React 19 + Vite)
    │
    ├── React Context (DataContext)    ← global state + Convex→frontend mapping
    ├── Convex Client (WebSocket)      ← realtime sync, reactive queries
    │
    └── Convex Backend (cloud)
         ├── Queries (public)          ← list, getById, getPublic
         ├── Mutations (auth guards)   ← requireArea / requireAdmin / requireAuth
         ├── Actions (server-side AI)  ← GEMINI_API_KEY never leaves the server
         │    ├── tts · geoQuery · generateImage · enhanceText
         ├── HTTP route                ← /assistant/chat: streamed answers with lookups
         └── Crons                     ← cleanupRateLimits (hourly), cleanupOldLogs (daily)
```

### Security patterns

- **Auth guards**: `requireArea(ctx, area)` first line of every backoffice mutation (`requireAdmin(ctx)` for keys, access and settings), `requireAuth(ctx)` for user mutations; the table of profiles is one tested file, `convex/lib/permissions.ts`
- **Soft auth**: `getAccess(ctx, area)` in queries that return `[]` for people without that area (no throw)
- **Rate limiting**: token bucket per action and per user
- **Sanitization**: server-side + DOMPurify client-side; restrictive CSP generated at build
  time (`vite.config.ts`), injected into the built HTML and mirrored as a response header in
  `public/web.config`
- **Write-only secrets**: provider API keys accepted by `settings.update`, never echoed back (`has*ApiKey` flags)
- **`GEMINI_API_KEY`**: Convex environment variable only — never in code, `.env` files, or the bundle

### Knowing which version an instance runs

Every deployment is a private repository with its own brand, so the running version is not
obvious from the outside. Each build publishes it from `package.json`, in two places:

```bash
curl -s https://example.org/version.json
# {"platform":"community-platform","version":"2.9.0","builtAt":"..."}

curl -s https://example.org/ | grep generator
# <meta name="generator" content="Community Platform 2.9.0">
```

`version.json` is the one to script against when checking several instances at once; the
meta tag is there for anyone who just opens the page. In the portal footer, the
"Community Platform by BolaLabs" line carries the same version as its tooltip.

### Sharing

Every event has its own address and a share bar (WhatsApp, Facebook, copy link). Link
previews can carry each event's own poster; that needs one web-server rule, covered in
[docs/SHARING.md](docs/SHARING.md).

### Error monitoring

Optional and per instance. Set `VITE_SENTRY_DSN` in the build environment and the portal
reports uncaught errors to that Sentry project; leave it empty and the SDK is never
downloaded — the public demo and any instance without monitoring send nothing anywhere.

- The Sentry release is the platform version, so an error is attributed to the build that
  produced it, and `VITE_SENTRY_ENVIRONMENT` separates staging from production
- The DSN origin is added to `connect-src` in the generated CSP automatically; every other
  instance keeps the tighter policy
- No personal data leaves the browser: `sendDefaultPii` is off, the user object is dropped
  and query strings are stripped, because an association portal carries member names
- `VITE_SENTRY_TRACES_SAMPLE_RATE` defaults to `0`; performance tracing is billed and a
  community portal rarely needs it
- Server-side exceptions are a Convex feature, not a build one: Deployment Settings →
  Integrations → Exception Reporting takes the same DSN (Convex Professional)

The admin dashboard shows whether monitoring is on, alongside the version this browser is
running and the one the server is serving.

### Configuration hierarchy

```
Database (admin panel)  →  process.env (server)  →  VITE_* (build)  →  hardcoded defaults
```

AI model defaults have a single source of truth: [convex/lib/aiDefaults.ts](convex/lib/aiDefaults.ts) —
the frontend and the server actions both import from it.

## Getting Started

### Prerequisites

- Node.js ^20.19 or >= 22.12 (Vite 8 requirement), npm >= 9
- A free [Convex](https://convex.dev) account
- A free [Google Gemini API key](https://aistudio.google.com/apikey)

### Quick setup

> Automated alternative: `bash scripts/setup.sh` (Linux/macOS) or
> `powershell -ExecutionPolicy Bypass -File scripts/setup.ps1` (Windows) runs steps 1–3.

```bash
# 1. Clone and install
git clone https://github.com/brunobola-portfolio/community-platform.git
cd community-platform
npm install

# 2. Configure Convex (creates the project and sets VITE_CONVEX_URL)
cp .env.example .env.local
npx convex dev --once

# 3. Gemini API key (server-side only)
npx convex env set GEMINI_API_KEY "AIza..."

# 4. Authentication (generates SITE_URL, JWT_PRIVATE_KEY, JWKS)
npx @convex-dev/auth --web-server-url http://localhost:3000 \
    --skip-git-check

# 5. Seed the database with demo data
npx convex run seed:seed

# 6. Run (2 terminals)
npx convex dev          # Terminal 1 — backend
npm run dev             # Terminal 2 — frontend (http://localhost:3000)
```

### Create the admin account

No commands needed. While the database has no admin, every visit redirects to the
**`/setup` wizard**: create email + password (10+ characters, with an uppercase letter, a
lowercase letter and a digit) and you land in `/admin`.

> Reset (rare): delete the user's `role` field in the Convex Dashboard, or use the CLI
> fallback `npx convex run access:grantFromCli '{"email":"...","role":"admin"}'`.

## Commands

| Command | Description |
|---------|-------------|
| `npm run dev` | Frontend at http://localhost:3000 (detects a busy port and asks) |
| `npm run dev:kill` | Same, but kills whatever holds the port without asking |
| `npx convex dev` | Convex backend (separate terminal) — regenerates `convex/_generated` |
| `npm run build` | Production build (`tsc && vite build`) |
| `npm run dist` | Build + validation + deploy-ready zip |
| `npm run type-check` | TypeScript check |
| `npm run lint` | ESLint (zero warnings) |
| `npm run preview` | Preview the local build |
| `npm test` | Vitest: the subtle pure logic (rate limit, CSP, tournament draws and tables, manuals) |
| `npm run manual` | Printable manuals with an instance's brand ([docs/MANUALS.md](docs/MANUALS.md)) |

`type-check` + `lint` + `test` (+ `build`) are the verification gates.

## AI Assistant

### Multi-provider

Chat and text enhancement can run on any OpenAI-compatible
provider, configured in **Admin > Assistente virtual** (keys are write-only — stored server-side,
never returned to the browser):

| Provider | Configuration | Notes |
|----------|--------------|-------|
| `gemini` (default) | `GEMINI_API_KEY` | The only one with grounding (search/maps) |
| `openrouter` (recommended) | One key + Rápido, Equilibrado or Qualidade | If a model fails, another one answers |
| `custom` | Base URL + model (e.g. `https://ai.example.org/v1` + `llama3.1`) | Ollama, LM Studio, vLLM; `https` required, `http` only on `localhost` |

**TTS, image generation and geo queries always use Gemini**, regardless of the chat provider.

The **Testar** button asks a real question with what is on screen, before saving. A stored key is
only ever sent to the address it was saved for. **Avançado** keeps the live model catalogue for
anyone who wants a specific model.

### Default models

All configurable per-instance in Admin > Assistente virtual; defaults live in
[convex/lib/aiDefaults.ts](convex/lib/aiDefaults.ts):

| Function | Default model | Fallback |
|----------|--------------|----------|
| Chat | `gemini-3.5-flash` | `gemini-3.5-flash-lite` |
| TTS | `gemini-2.5-flash-preview-tts` | — |
| Image | `gemini-3.1-flash-image` | Unsplash placeholder |

### Rate limits (token bucket)

| Action | Max tokens | Refill/min |
|--------|-----------|------------|
| ai:chat / ai:geoQuery / ai:enhanceText | 10 | 10 |
| ai:tts | 5 | 5 |
| ai:generateImage | 3 | 3 |
| content:create / content:update | 20 / 30 | 10 / 15 |
| registration:create | 5 | 5 |
| contact:create / sponsorship:create (per email) | 3 | 1 |
| contact:create:global / sponsorship:create:global | 30 / 20 | 10 / 5 |
| ai:chat:anonymous / ai:tts:anonymous / ai:geoQuery:anonymous (global) | 120 / 30 / 60 | 60 / 15 / 30 |

### Graceful degradation

Without an API key, AI features show unavailability messages; the portal works fully without AI.

## Launching Your Own Portal

The short version — full checklist in **[docs/WHITE-LABEL.md](docs/WHITE-LABEL.md)**:

1. Deploy backend + frontend (below) with your own Convex project
2. Open `/setup`, create the admin account
3. Fill in **Admin > Settings**: name, contacts, address, coordinates, socials, dues
4. Replace the static branding: `index.html` meta tags, `public/` logos and OG image,
   (the brand colour and fonts are set in **Admin > Settings > Brand**)
5. Replace the demo content (events, history milestones, team) from the admin panel

## Deploying to Production

Step-by-step guides: **[DEPLOY.md](DEPLOY.md)** (IIS/Windows) and
**[DEPLOY-VPS.md](DEPLOY-VPS.md)** (Linux VPS + nginx).

```bash
# Backend
npx convex deploy
npx convex env set GEMINI_API_KEY "AIza..." --prod
npx @convex-dev/auth --prod --web-server-url https://your-domain.example \
    --skip-git-check

# Frontend (validates .env.production, builds, zips)
cp .env.production.example .env.production
npm run dist
```

The output is a static folder — any web server with SPA fallback works. The reference
client's instance runs on IIS with a <60s rollback path (swap the site's Physical Path back).

## Design System

Full reference in [docs/DESIGN-SYSTEM.md](docs/DESIGN-SYSTEM.md).

| Property | Value |
|----------|-------|
| Theme | Light + dark (`darkMode: 'class'`, dark default), glassmorphism |
| Brand color | Per instance, from Admin > Settings > Brand (default indigo #4f46e5); `brand-50…950` derived at runtime with AA contrast kept |
| Accent | Gold #fbbf24 · Neutrals: slate (dark bg #020617, surface #0f172a) |
| Fonts | Per instance from a curated Google Fonts list (default Geist + Playfair Display) |
| Radius | `rounded-xl` 12px · `rounded-2xl` 16px · `rounded-3xl` 24px |

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). Highlights: function components only, strict
TypeScript (no `any`), Tailwind exclusively, `requireArea(ctx, area)` first line of backoffice
mutations, files < 300 lines.

Security reports: see [SECURITY.md](SECURITY.md). Release history: [CHANGELOG.md](CHANGELOG.md). Planned work: [ROADMAP.md](ROADMAP.md).

## Support the project

The platform is free and MIT-licensed. If it saves your organisation a developer, you can
keep it moving:

[![Ko-fi](https://img.shields.io/badge/Ko--fi-brunobola-FF5E5B?logo=ko-fi&logoColor=white&labelColor=0f172a)](https://ko-fi.com/brunobola)
[![Buy Me a Coffee](https://img.shields.io/badge/Buy_Me_a_Coffee-brunobola-FFDD00?logo=buymeacoffee&logoColor=black&labelColor=0f172a)](https://buymeacoffee.com/brunobola)

Hosted and operated instances, consulting and custom work for associations, communities and
institutions: [bolalabs.pt](https://bolalabs.pt).

## License

Code is MIT — see [LICENSE](LICENSE).

**Brand assets are not covered by the MIT license.** The repository ships no real
organisation's name, logo or photographs; a client's instance keeps them in a private
overlay (see [docs/WHITE-LABEL.md](docs/WHITE-LABEL.md)). The code belongs to BolaLabs; ARCVA
is a partner, not a copyright holder, and its name and logo belong to the association.
Third-party material used by the platform:

- Demo seed images are hosted on [Unsplash](https://unsplash.com/license) (Unsplash License)
- Typefaces Geist and Playfair Display are served from Google Fonts (SIL Open Font License)
- Icons from [Lucide](https://lucide.dev) (ISC); all npm dependencies are MIT/Apache-2.0/ISC
- Google Gemini and OpenRouter are used under their own terms of service; the platform
  never ships an API key

Contributor guidelines: [CONTRIBUTING.md](CONTRIBUTING.md) · [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md).

## Contact

- **Platform, new instances and partnerships**: [bruno@bolalabs.pt](mailto:bruno@bolalabs.pt) · [bolalabs.pt](https://bolalabs.pt)
- Each association answers for its own instance through the contacts on its own site.

---

<div align="center">

Built by **[BolaLabs](https://bolalabs.pt)** · In production since 2026 at [arcva.pt](https://arcva.pt), our reference client

</div>
