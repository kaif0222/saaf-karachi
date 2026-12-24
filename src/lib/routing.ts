import type { LatLng } from "./geo";

/** Real walking route along streets (OpenStreetMap / OSRM foot profile, free, no key). Falls back to straight lines. */
export async function walkingRoute(points: LatLng[]): Promise<{ path: LatLng[]; meters: number; minutes: number } | null> {
  if (points.length < 2) return null;
  const coords = points.map((p) => `${p.lng.toFixed(6)},${p.lat.toFixed(6)}`).join(";");
  try {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 8000);
    const resp = await fetch(
      `https://routing.openstreetmap.de/routed-foot/route/v1/foot/${coords}?overview=full&geometries=geojson`,
      { signal: ctrl.signal }
    );
    clearTimeout(t);
    const data = await resp.json();
    const route = data.routes?.[0];
    if (!route) return null;
    return {
      path: route.geometry.coordinates.map(([lng, lat]: [number, number]) => ({ lat, lng })),
      meters: route.distance,
      minutes: Math.round(route.duration / 60),
    };
  } catch {
    return null;
  }
}
