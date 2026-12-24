# Saaf Karachi – Architecture

## 1. Overview

```mermaid
flowchart LR
  subgraph Browser["Phone / laptop (React PWA)"]
    UI[React 19 + Router pages]
    Map[Leaflet map + Esri tiles]
  end
  subgraph CloudRun["Google Cloud Run"]
    API[Express server.ts]
  end
  subgraph Firebase
    Auth[Firebase Auth\nemail · Google · guest]
    FS[(Cloud Firestore\nreal-time)]
    ST[(Cloud Storage\nphotos)]
  end
  Gemini[[Gemini 3.5 Flash\n+ fallback models]]
  Meteo[[Open-Meteo\nlive heat]]
  OSRM[[OSRM foot routing]]
  Nom[[Nominatim\nreverse geocode]]

  UI -- sign in --> Auth
  UI -- live listeners / transactions --> FS
  UI -- upload compressed photo --> ST
  UI -- /api/scan-pile, /api/verify-cleanup --> API
  API -- key stays on server --> Gemini
  API -- fetch before photo --> ST
  UI --> Meteo
  UI --> OSRM
  UI --> Nom
  Map --> UI
```

## 2. Request flows

### Report a pile
1. Photo is resized in the browser (max 1280 px, JPEG 72%) to keep uploads small on mobile data.
2. In parallel: upload to Cloud Storage **and** `POST /api/scan-pile`.
3. The server asks Gemini for strict JSON (recyclables, hazards, priority 1–10, kg estimate, tip). Non-garbage photos are rejected with HTTP 422.
4. The report is written to Firestore with GPS, town (nearest of 25 town centres) and union council (reverse geocode). Every open map updates instantly.

### Claim
Firestore **transaction**: only succeeds if the pile is still open (or its claim is older than 24 h). Two volunteers can never claim the same pile.

### Mark done
1. Phone GPS must be within 200 m (soft check, user can override).
2. `POST /api/verify-cleanup` sends before + after photos to Gemini: *does it look clean?* and *is it the same place?*
3. Not clean → rejected. Different place → accepted but **flagged** for the UC Chairman.
4. A batched write updates the pile, the volunteer's profile, the leaderboard and the area totals atomically.

### Escalation chain
`Citizen/Volunteer → UC Chairman → Town Chairman → Mayor`
UC escalates to Town ("needs a truck"), Town dispatches a truck or escalates to the Mayor, the Mayor can broadcast a city-wide heat alert that every client shows as a banner (`config/alert`).

## 3. Data model (Firestore)

| Collection | Key fields |
|---|---|
| `users/{uid}` | name, email, role, town, uc, cleanups, kgRemoved, reports, isGuest |
| `reports/{id}` | lat, lng, town, uc, photoUrl, afterPhotoUrl, status, size, priorityScore, estimatedKg, recyclables[], hazards[], reporterUid, claimedByUid, claimedAt, doneAt, verification, upvotes, upvoters[], escalation, truck, reviewed |
| `points/{id}` | water/shade point, lat, lng, status (Working/Empty) |
| `drives/{id}` | title, town, meetPoint, startsAt, organizer, attendees[] |
| `volunteers/{uid}` | leaderboard entry |
| `areas/{id}` | area clean-up counts |
| `config/alert` | Mayor's city-wide alert |

## 4. Security
- **Gemini key never reaches the browser**; it lives in Cloud Run env vars.
- **Server image fetch allowlist**: only Firebase Storage and bundled `/seed/*` photos; redirects refused; downloads streamed with a 5 MB cap; 8 MB body limit; JPEG/PNG/WebP only.
- **Gemini endpoints need auth**: Firebase ID tokens are verified server-side (RS256 against Google's certs, issuer/audience/expiry checked) and calls are rate-limited per user and per IP.
- **Field-level Firestore rules**: each action (claim, complete, upvote, escalate, review, counters) may only change its own fields, so direct Firestore calls cannot rewrite other people's data. Storage rules limit uploads to the owner's folder, images only, 5 MB max.
- **Firestore rules** (`firestore.rules`): public read; writes need sign-in; new users can only be citizen/volunteer; nobody can promote themselves; officials appoint strictly below their own rank; only the Mayor writes `config/alert`; a report's reporter can't be changed.
- **Gemini resilience**: if the main model is busy (503/429/404) the server retries on fallback models automatically.

## 5. Front-end structure

```
src/
  App.tsx              routes + live data provider + core actions
  lib/                 auth, db (Firestore), roles, planner (AI route + hotspots),
                       heat (Open-Meteo), geo, routing (OSRM), activity, dialog
  pages/               Landing, Auth, Dashboard, Plan, Profile, Drives, Impact, 404
  screens/             Map, Report, Scan result, Pile detail, Clean-up done, Heat, Leaderboard
  components/          AppShell, LiveMap, PlannerSheet, PileExtras, ActivityFeed, Avatar, ...
  __tests__/           vitest unit tests
```

Heavy pages (Dashboard, Plan, Profile, Drives, Impact) are lazy-loaded, and React/Firebase/Leaflet ship as separate vendor chunks so repeat visits reuse the cache. Firestore listeners are bounded (latest 300 reports, top 100 volunteers) instead of streaming whole collections. The app installs as a PWA with an offline shell (`public/sw.js`).

## 6. Algorithms

- **Route planner**: greedy best value per minute (priority × age × hazard score ÷ walk + work time), constrained by time budget, team size and an 8 km radius; inserts water stops when it's hot; then snaps to real streets with OSRM.
- **Hotspot forecast**: clusters reports within 700 m and scores repeat dumping (cleaned-then-reported-again), open priority and recency into a risk %.
- **Heat**: Open-Meteo apparent temperature → levels (caution ≥ 35 °C, danger ≥ 40 °C, extreme ≥ 45 °C) and the coolest 2-hour window for clean-ups.
