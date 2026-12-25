import { distanceMeters, type LatLng } from "../lib/geo";
import { TOWN_BOUNDARIES } from "./townBoundaries";

/** Karachi's 25 towns (Sindh Local Government Act 2021, 2023 elections), with approximate centres. */
export interface Town {
  name: string;
  district: string;
  ucs: number;
  lat: number;
  lng: number;
}

export const TOWNS: Town[] = [
  { name: "Saddar", district: "South", ucs: 13, lat: 24.857, lng: 67.025 },
  { name: "Lyari", district: "South", ucs: 13, lat: 24.866, lng: 66.998 },
  { name: "Gulshan-e-Iqbal", district: "East", ucs: 8, lat: 24.921, lng: 67.094 },
  { name: "Jamshed", district: "East", ucs: 11, lat: 24.876, lng: 67.06 },
  { name: "Safoora", district: "East", ucs: 8, lat: 24.94, lng: 67.15 },
  { name: "Sohrab Goth", district: "East", ucs: 8, lat: 24.95, lng: 67.105 },
  { name: "Chanesar", district: "East", ucs: 8, lat: 24.875, lng: 67.09 },
  { name: "Nazimabad", district: "Central", ucs: 7, lat: 24.91, lng: 67.03 },
  { name: "North Nazimabad", district: "Central", ucs: 10, lat: 24.94, lng: 67.04 },
  { name: "Gulberg", district: "Central", ucs: 8, lat: 24.93, lng: 67.075 },
  { name: "Liaquatabad", district: "Central", ucs: 7, lat: 24.905, lng: 67.045 },
  { name: "New Karachi", district: "Central", ucs: 13, lat: 24.975, lng: 67.065 },
  { name: "Malir", district: "Malir", ucs: 10, lat: 24.895, lng: 67.2 },
  { name: "Gadap", district: "Malir", ucs: 9, lat: 25.05, lng: 67.2 },
  { name: "Ibrahim Hyderi", district: "Malir", ucs: 11, lat: 24.81, lng: 67.2 },
  { name: "Model Colony", district: "Korangi", ucs: 8, lat: 24.885, lng: 67.18 },
  { name: "Shah Faisal", district: "Korangi", ucs: 8, lat: 24.88, lng: 67.15 },
  { name: "Korangi", district: "Korangi", ucs: 11, lat: 24.835, lng: 67.125 },
  { name: "Landhi", district: "Korangi", ucs: 10, lat: 24.85, lng: 67.2 },
  { name: "Orangi", district: "West", ucs: 8, lat: 24.95, lng: 66.99 },
  { name: "Mominabad", district: "West", ucs: 9, lat: 24.965, lng: 67.01 },
  { name: "Manghopir", district: "West", ucs: 16, lat: 24.99, lng: 66.99 },
  { name: "Baldia", district: "Keamari", ucs: 13, lat: 24.93, lng: 66.96 },
  { name: "Mauripur", district: "Keamari", ucs: 11, lat: 24.88, lng: 66.94 },
  { name: "Moriro Mirbahar", district: "Keamari", ucs: 8, lat: 24.82, lng: 66.9 },
];

/** Ray-casting point-in-polygon over [lat, lng] rings. */
export function pointInRings(p: LatLng, rings: [number, number][][]): boolean {
  return rings.some((ring) => {
    let inside = false;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [latI, lngI] = ring[i];
      const [latJ, lngJ] = ring[j];
      if (
        lngI > p.lng !== lngJ > p.lng &&
        p.lat < ((latJ - latI) * (p.lng - lngI)) / (lngJ - lngI) + latI
      ) {
        inside = !inside;
      }
    }
    return inside;
  });
}

function nearestTown(p: LatLng): { town: Town; dist: number } {
  let best = TOWNS[0];
  let bestD = Infinity;
  for (const t of TOWNS) {
    const d = distanceMeters(p, t);
    if (d < bestD) {
      bestD = d;
      best = t;
    }
  }
  return { town: best, dist: bestD };
}

/**
 * Which town a point belongs to. Real OpenStreetMap boundary polygons decide
 * for the 18 towns that have them; the 7 newer split towns have no polygon
 * yet, so when the nearest centre is one of those and clearly closer than the
 * polygon town's centre, the split town wins. Outside every polygon (sea,
 * outskirts) falls back to the nearest centre.
 */
export function townFor(p: LatLng): string {
  const nearest = nearestTown(p);
  for (const [name, rings] of Object.entries(TOWN_BOUNDARIES)) {
    if (!pointInRings(p, rings)) continue;
    if (!(nearest.town.name in TOWN_BOUNDARIES)) {
      const polyTown = TOWNS.find((t) => t.name === name);
      if (polyTown && nearest.dist < distanceMeters(p, polyTown) * 0.6) {
        return nearest.town.name;
      }
    }
    return name;
  }
  return nearest.town.name;
}
