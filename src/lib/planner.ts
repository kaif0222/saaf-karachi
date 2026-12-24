import type { CoolingPoint, WastePile } from "../types";
import { distanceMeters, type LatLng } from "./geo";

/* ------------------------------------------------------------------ */
/*  1. Hotspot prediction                                              */
/*  Groups every report (open + cleaned) into ~700 m clusters, then    */
/*  scores how likely each area is to pile up again: repeat reports,   */
/*  re-dumping after a clean-up, open priority and recency.            */
/* ------------------------------------------------------------------ */

export interface Hotspot {
  id: string;
  lat: number;
  lng: number;
  radius: number;
  reports: number;
  open: number;
  risk: number; // 0-100
  label: string;
  area: string;
}

const CLUSTER_M = 700;

export function predictHotspots(piles: WastePile[]): Hotspot[] {
  const clusters: { members: WastePile[]; lat: number; lng: number }[] = [];
  for (const p of piles) {
    const c = clusters.find((cl) => distanceMeters(cl, p) < CLUSTER_M);
    if (c) {
      c.members.push(p);
      c.lat = c.members.reduce((s, m) => s + m.lat, 0) / c.members.length;
      c.lng = c.members.reduce((s, m) => s + m.lng, 0) / c.members.length;
    } else {
      clusters.push({ members: [p], lat: p.lat, lng: p.lng });
    }
  }

  const now = Date.now();
  return clusters
    .map((c, i) => {
      const open = c.members.filter((m) => m.status !== "cleaned");
      const cleaned = c.members.filter((m) => m.status === "cleaned");
      // A spot that was cleaned and then reported again is the strongest signal.
      const redumped = cleaned.some((cm) =>
        open.some((om) => (om.createdAt || 0) > (cm.doneAt || 0))
      );
      const recent = c.members.filter((m) => now - (m.createdAt || 0) < 7 * 86400_000).length;
      const avgPriority = open.length ? open.reduce((s, m) => s + m.priorityScore, 0) / open.length : 0;
      const raw =
        c.members.length * 14 + open.length * 10 + recent * 6 + avgPriority * 3 + (redumped ? 25 : 0);
      const risk = Math.min(100, Math.round(raw));
      const area = c.members[0].neighborhood || c.members[0].title;
      const spread = Math.max(...c.members.map((m) => distanceMeters(c, m)), 0);
      return {
        id: `hot-${i}`,
        lat: c.lat,
        lng: c.lng,
        radius: Math.max(250, spread + 200),
        reports: c.members.length,
        open: open.length,
        risk,
        area,
        label:
          risk >= 60
            ? `High risk: likely to pile up again this week`
            : risk >= 35
              ? `Watch: repeat dumping spot`
              : `Low risk`,
      };
    })
    .filter((h) => h.reports >= 2 || h.risk >= 35)
    .sort((a, b) => b.risk - a.risk)
    .slice(0, 5);
}

/* ------------------------------------------------------------------ */
/*  2. Clean-up route planner                                          */
/*  Picks the best open piles that fit the volunteer's time, orders    */
/*  them into a short walking route (greedy nearest-best insertion),   */
/*  and adds a water stop on long legs during hot weather.             */
/* ------------------------------------------------------------------ */

export interface RouteStop {
  kind: "pile" | "water";
  id: string;
  name: string;
  lat: number;
  lng: number;
  walkMin: number;
  workMin: number;
  pile?: WastePile;
}

export interface RoutePlan {
  stops: RouteStop[];
  totalKm: number;
  totalMin: number;
  kit: string[];
  path: LatLng[];
}

const WALK_M_PER_MIN = 75; // ~4.5 km/h
const WORK_MIN: Record<string, number> = { Small: 15, Medium: 30, Large: 50 };

function pileScore(p: WastePile): number {
  const ageH = (Date.now() - (p.createdAt || Date.now())) / 3600_000;
  return p.priorityScore * 10 + Math.min(ageH, 72) / 2 + (p.hazards.length ? 5 : 0);
}

export function planRoute(
  start: LatLng,
  piles: WastePile[],
  points: CoolingPoint[],
  opts: { minutes: number; people: number; hot: boolean; maxKm?: number }
): RoutePlan {
  const maxM = (opts.maxKm ?? 8) * 1000;
  let candidates = piles.filter((p) => p.status === "open" && distanceMeters(start, p) <= maxM);
  const stops: RouteStop[] = [];
  let here: LatLng = start;
  let used = 0;
  let walkedM = 0;

  while (candidates.length) {
    // Best value per minute: priority-weighted score vs. walking time to reach it.
    const ranked = candidates
      .map((p) => {
        const d = distanceMeters(here, p);
        const walk = d / WALK_M_PER_MIN;
        const work = (WORK_MIN[p.size] ?? 30) / Math.max(1, opts.people);
        return { p, d, walk, work, value: pileScore(p) / (walk + work + 5) };
      })
      .sort((a, b) => b.value - a.value);
    const next = ranked.find((r) => used + r.walk + r.work <= opts.minutes);
    if (!next) break;

    // Water break on long hot legs: detour to the water point nearest the midpoint.
    if (opts.hot && next.walk > 15) {
      const mid = { lat: (here.lat + next.p.lat) / 2, lng: (here.lng + next.p.lng) / 2 };
      const water = points
        .filter((c) => c.type === "water" && c.status !== "Empty")
        .map((c) => ({ c, d: distanceMeters(mid, c) }))
        .sort((a, b) => a.d - b.d)[0];
      if (water && water.d < 800 && !stops.some((s) => s.id === water.c.id)) {
        const toWater = distanceMeters(here, water.c) / WALK_M_PER_MIN;
        stops.push({ kind: "water", id: water.c.id, name: water.c.name, lat: water.c.lat, lng: water.c.lng, walkMin: Math.round(toWater), workMin: 5 });
        used += toWater + 5;
        walkedM += distanceMeters(here, water.c);
        here = water.c;
      }
    }

    const d = distanceMeters(here, next.p);
    const walk = d / WALK_M_PER_MIN;
    if (used + walk + next.work > opts.minutes) break;
    stops.push({
      kind: "pile",
      id: next.p.id,
      name: next.p.title,
      lat: next.p.lat,
      lng: next.p.lng,
      walkMin: Math.round(walk),
      workMin: Math.round(next.work),
      pile: next.p,
    });
    used += walk + next.work;
    walkedM += d;
    here = next.p;
    candidates = candidates.filter((c) => c.id !== next.p.id);
  }

  const pileStops = stops.filter((s) => s.kind === "pile");
  const totalKg = pileStops.reduce((s, x) => s + (x.pile?.estimatedKg || 10), 0);
  const hazards = new Set(pileStops.flatMap((s) => s.pile?.hazards || []));
  const kit = [
    `${Math.max(2, Math.ceil(totalKg / 8))} large garbage bags`,
    `${Math.max(1, Math.ceil(pileStops.length / 2))} extra bag for recyclables`,
    `Gloves for ${opts.people} ${opts.people === 1 ? "person" : "people"}`,
    ...(totalKg > 30 ? ["Rake or shovel"] : []),
    ...([...hazards].some((h) => /glass|sharp|metal|medical/i.test(h)) ? ["Thick gloves + sharps box"] : []),
    ...(opts.hot ? [`${opts.people * 2} L of water`, "Caps / wet cloth for heat"] : ["1 L water each"]),
  ];

  return {
    stops,
    totalKm: Math.round((walkedM / 1000) * 10) / 10,
    totalMin: Math.round(used),
    kit,
    path: [start, ...stops.map((s) => ({ lat: s.lat, lng: s.lng }))],
  };
}
