# Saaf Karachi 🧹🌡️

**Keep neighbourhoods clean and cool.** Built for **CodeStorm Karachi Hack Day 2026**, Track 4: *Saaf Karachi – Clean and Cool*.

Garbage piles up on Karachi's streets and extreme heat puts families at risk. Saaf Karachi lets anyone report a garbage pile in seconds, lets volunteers claim and finish clean-ups with photo proof, and warns people about dangerous heat while pointing them to the nearest water and shade.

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

## Tech stack
| Layer | Tech |
|---|---|
| Frontend | React 19, TypeScript, Vite, Tailwind CSS 4 (designed in Google Stitch, scaffolded in Google AI Studio) |
| Maps | Leaflet + OpenStreetMap tiles, Esri World Imagery (satellite), Nominatim reverse geocoding |
| Backend | Node.js + Express (`server.ts`) – keeps the Gemini key server-side |
| Database | Cloud Firestore (real-time) |
| Auth | Firebase Anonymous Auth (no sign-up needed) |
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
| Muhammad Kaif | _fill in_ |
| _Teammate_ | _fill in_ |

---
Seed data (demo piles and cooling points) uses approximate Karachi locations. Demo photos in `public/seed` are from Wikimedia Commons; `pile-street-cleaned.jpg` is an AI-edited "after" photo for testing the clean-up check.
