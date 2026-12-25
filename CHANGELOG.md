# Changelog

## v9 – 25 Dec 2026
- Demo people cards on the landing page too, each showing email and the shared demo password, one-tap login into that person's dashboard

## v8 – 25 Dec 2026
- Demo accounts: one visible person card per role on the login page (Mayor, Town Chairman, UC Chairman, Volunteer, Citizen) with what to try and one-tap login - all five verified working

## v7 – 25 Dec 2026
- Real town boundaries: OpenStreetMap polygons for 18 of Karachi's 25 towns decide which town a report belongs to (point-in-polygon), with nearest-centre fallback for the 7 newer split towns that have no OSM polygon yet
- Map: "Town boundaries" overlay toggle drawing the polygons with town name tooltips

## v6 – 25 Dec 2026
- Live Gemini try-scan on the landing page (sample pile, no sign-up) with scrap value in PKR
- Karachi Cleanliness Score (0-100) on landing and Impact, CO2e avoided and total scrap value KPIs
- Interactive before/after drag slider
- Smart duplicate warning when reporting near an existing open pile; voice dictation for the volunteer note (Urdu)

## v5 – 25 Dec 2026
- Judges' live-try section on the landing page (Mayor demo, sample-photo Gemini scan, heatwave simulation)
- Report page: sample photo button so anyone can test the Gemini scan in 10 seconds
- Map: filter piles by any of Karachi's 25 towns; Impact page WhatsApp share
- PWA install prompt, skip-to-content link, social share preview image

## v4 – 25 Dec 2026
- Security hardening: field-level Firestore rules, storage rules + firebase.json, Firebase ID-token verification and rate limiting on Gemini endpoints, input sanitising and output clamping, bounded Firestore listeners
- Clean-up completion and upvotes are now transactions (no double points, no count drift); photos upload only after Gemini accepts them
- UI polish: before/after proof strip and Urdu tagline on the landing page, raised Report action in mobile navigation, counts on map filter chips, empty states, focus rings and reduced-motion support
- TypeScript strict mode on, vendor code-splitting (main bundle 1.16 MB -> 174 KB), service-worker cache cleanup

## v3 – 25 Dec 2026
- Accounts (email, Google, guest), separate pages with real URLs
- Chain of command: Mayor, Town Chairman, UC Chairman, Volunteer, Citizen with scoped dashboards
- Escalations, truck dispatch, flagged clean-up review, city-wide heat alert, appointments
- Public profiles with badges, "I see it too" confirmations, clean-up drives
- Impact page with charts and a live activity feed
- Real street walking routes, cleaner map, PWA, role-based Firestore rules, unit tests and CI

## v2 – 25 Dec 2026
- Firebase backend, live map, Gemini scan and before/after verification
- Live heat warnings with water and shade points
- AI hotspot forecast and clean-up route planner

## v1 – 24 Dec 2026
- Screens designed in Google Stitch and scaffolded in Google AI Studio
