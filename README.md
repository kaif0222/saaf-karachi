# Saaf Karachi 🧹🌡️

**Keep neighbourhoods clean and cool.** Built for **CodeStorm Karachi Hack Day 2026**, Track 4: *Saaf Karachi – Clean and Cool*.

Garbage piles up on Karachi's streets and extreme heat puts families at risk. Saaf Karachi lets anyone report a garbage pile in seconds, lets volunteers claim and finish clean-ups with photo proof, and warns people about dangerous heat while pointing them to the nearest water and shade.

**Live demo:** [Saaf Karachi](https://saaf-karachi123.vercel.app/) (Vercel frontend; Gemini API proxied to Google Cloud Run, asia-south1 - see `vercel.json`). Direct Cloud Run URL: https://saaf-karachi-218471525481.asia-south1.run.app

## Features

### Must-haves
1. **Report a garbage pile with a photo and location** – camera upload, live GPS, draggable pin on a real map, place name via OpenStreetMap, size and note. Every report appears instantly on every phone (Firestore real-time).
2. **Volunteers claim a clean-up and mark it done** – one-tap claim (Firestore transaction, so two people can't claim the same pile), claims expire after 24 h, after-photo upload, GPS proof-of-presence check, pins turn red → yellow → green, volunteer and area leaderboards.
3. **Heat warning with nearby water and shade points** – live "feels like" temperature from Open-Meteo, 4 warning levels, nearest water/shade points sorted by real distance, Google Maps walking directions, community can add points and mark water coolers working/empty. Includes a **Simulate heatwave** switch for demos.

### Bonus: Gemini AI
- **Recycling scan** – Gemini 3.5 Flash looks at the report photo and lists recyclable items with counts, safety hazards, a sorting tip, a priority score and estimated weight. Non-garbage photos are rejected.
- **Clean-up verification** – Gemini compares the before and after photos, only marks a spot cleaned when it looks clean, and flags after-photos taken at a different place.

### AI planning
- **AI hotspot forecast** – clusters every report and scores which areas are likely to pile up again (repeat dumping after a clean-up, open priority, recency). Toggle **AI hotspots** on the map.
- **Plan my clean-up** – choose your time and team size; the app picks the most urgent open piles that fit, orders a walking route, adds water breaks on hot days, lists the kit to bring, and lets you claim the whole route in one tap.

### Extras
- **Heat-safe clean-ups** – each pile shows the coolest upcoming time window to clean (from the hourly forecast) and the nearest water point *to the pile*; claiming during extreme heat asks for confirmation.
- **WhatsApp share** – rally your mohalla group with the pile's location and a direct claim link.
- **Satellite view** toggle on the map.

## Accounts and roles (Karachi's chain of command)

Sign up with email + password or Google, or continue as a guest (a guest can upgrade later and keeps their points). Officials are appointed from inside the app.

| Level | Role | What they can do |
|---|---|---|
| 5 | **Mayor of Karachi** | City dashboard (all 25 towns ranked), city-wide heat alert banner, resolve escalations, appoint Town Chairmen |
| 4 | **Town Chairman** | Town dashboard with KPIs and union-council ranking, dispatch trucks, mark escalations cleared, escalate to the Mayor, appoint UC Chairmen |
| 3 | **UC Chairman** | Union-council dashboard, approve or reopen flagged clean-ups, escalate big piles to the Town |
| 2 | **Volunteer** | Claim clean-ups, mark done with Gemini check, plan routes, organise and join drives, add water and shade points |
| 1 | **Citizen** | Report piles, confirm reports ("I see it too"), heat warning and nearby water/shade |

### Demo logins (password `SaafKarachi2026`)
`mayor@saafkarachi.app` · `town@saafkarachi.app` (New Karachi) · `uc@saafkarachi.app` (Nagan Chowrangi) · `volunteer@saafkarachi.app` · `citizen@saafkarachi.app`
One-tap buttons are on the Log in page under "Demo accounts for judges".

## Pages

| URL | Page |
|---|---|
| `/` | Landing page with live city stats |
| `/signup`, `/login` | Accounts (email, Google, guest, forgot password) |
| `/map` | Live map, filters, satellite, AI hotspots, pile list |
| `/report` → `/report/:id/result` | Photo + GPS report, Gemini scan result |
| `/pile/:id` | Pile detail: claim, after-photo, Gemini verify, walking route, confirmations, official actions |
| `/plan` | Clean-up route planner on real streets (OSRM) |
| `/drives` | Community clean-up drives |
| `/heat` | Heat warning, water and shade points |
| `/leaderboard` | Volunteers and areas |
| `/profile`, `/u/:uid` | Profiles with stats, badges, reports and clean-ups |
| `/dashboard` | Role-scoped dashboard for UC, Town and Mayor |

## Security
- Gemini key stays on the server (`server.ts`); the browser never sees it.
- Gemini endpoints require a Firebase ID token (verified server-side against Google's signing certs) and are rate-limited per user and per IP, so the quota cannot be burned by strangers.
- `firestore.rules`: public read for the map; every write is limited to the exact fields that action may change (claim, release, complete, upvote, escalate, review), counters only move by bounded increments, nobody can promote themselves, officials appoint strictly below their rank, only the Mayor broadcasts city alerts, and listing all users (emails) is officials-only.
- `storage.rules`: photos are public to read, but only the signed-in owner can upload into their own folder, images only, 5 MB max.
- Claims and clean-up completion use Firestore transactions (no double claims, no double points) with 24-hour claim expiry.
- Deploy the rules after any change: `firebase deploy --only firestore:rules,storage` (config in `firebase.json`).
- Demo accounts above are for hackathon judges. Rotate or disable them before any real public launch - the Mayor demo account can broadcast alerts and delete reports.

## Architecture
Full diagrams, data flows, data model and security model: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)

Quality: TypeScript strict mode type check, 18 unit tests (vitest), `npm run check` (typecheck + tests + production build) and a GitHub Actions CI on every push.

## Tech stack
| Layer | Tech |
|---|---|
| Frontend | React 19, TypeScript, Vite, Tailwind CSS 4, React Router 7, installable PWA (designed in Google Stitch, scaffolded in Google AI Studio) |
| Maps | Leaflet + Esri street tiles + OSRM walking routes + OpenStreetMap tiles, Esri World Imagery (satellite), Nominatim reverse geocoding |
| Backend | Node.js + Express (`server.ts`) – keeps the Gemini key server-side |
| Database | Cloud Firestore (real-time) |
| Auth | Firebase Auth: email/password, Google, guest (anonymous) with upgrade |
| Photos | Cloud Storage for Firebase |
| AI | Google Gemini 3.5 Flash via `@google/genai` (vision, JSON schema output) |
| Weather | Open-Meteo API (current + hourly apparent temperature) |
| Hosting | Google Cloud Run |

## How AI is used
| Where | Model | What it does |
|---|---|---|
| `POST /api/scan-pile` | Gemini 3.5 Flash (vision, auto-fallback to Flash Lite when busy) | Detects recyclables + counts, hazards, tip, priority, kg; rejects non-garbage photos |
| `POST /api/verify-cleanup` | Gemini 3.5 Flash (vision, 2 images) | Compares before/after photos, returns clean / not clean with confidence |

Both use structured JSON output (`responseJsonSchema`) so the app never has to parse free text.

## Run locally
```bash
npm install
cp .env.example .env      # then paste your GEMINI_API_KEY
npm run dev               # http://localhost:3000
```
Allow location access in the browser. On desktop without GPS the map centres on Karachi.

## Deploy to Google Cloud Run
In Google Cloud Shell (project `gdp-event-rh62pg`):
```bash
git clone https://github.com/kaif0222/saaf-karachi.git && cd saaf-karachi
gcloud config set project gdp-event-rh62pg
gcloud run deploy saaf-karachi --source . --region asia-south1 \
  --allow-unauthenticated --set-env-vars GEMINI_API_KEY=YOUR_KEY
```

## Data model (Firestore)
- `reports` – photo, after photo, lat/lng, area, size, note, status (open / claimed / cleaned), claimedBy, timestamps, recyclables, hazards, tip, priority, verification
- `points` – type (water / shade), name, lat/lng, status (Working / Empty)
- `volunteers` – name, area, clean-ups count
- `areas` – neighbourhood clean-up counts

## Team
| Member | Contribution |
|---|---|
| Muhammad Kaif | Product, full-stack build, Gemini integration, deployment |

---
Seed data (demo piles and cooling points) uses approximate Karachi locations. Demo photos in `public/seed` are from Wikimedia Commons; `pile-street-cleaned.jpg` is an AI-edited "after" photo for testing the clean-up check.
