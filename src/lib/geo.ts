import { useEffect, useState } from "react";

export interface LatLng {
  lat: number;
  lng: number;
}

/** Karachi city centre, used when GPS is unavailable or denied. */
export const KARACHI_CENTER: LatLng = { lat: 24.93, lng: 67.08 };

export function distanceMeters(a: LatLng, b: LatLng): number {
  const R = 6371000;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

export function formatDistance(m: number): string {
  if (!Number.isFinite(m)) return "";
  if (m < 1000) return `${Math.max(10, Math.round(m / 10) * 10)} m`;
  return `${(m / 1000).toFixed(1)} km`;
}

export function timeAgo(ms?: number): string {
  if (!ms) return "just now";
  const s = Math.max(0, (Date.now() - ms) / 1000);
  if (s < 60) return "just now";
  const m = Math.floor(s / 60);
  if (m < 60) return `${m} min ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h} hour${h > 1 ? "s" : ""} ago`;
  const d = Math.floor(h / 24);
  return d === 1 ? "Yesterday" : `${d} days ago`;
}

export function directionsUrl(p: LatLng): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${p.lat},${p.lng}&travelmode=walking`;
}

/** Live GPS position. Falls back to Karachi centre so the app always works (e.g. on desktop). */
export function useUserLocation() {
  const [location, setLocation] = useState<LatLng>(KARACHI_CENTER);
  const [isReal, setIsReal] = useState(false);

  useEffect(() => {
    if (!("geolocation" in navigator)) return;
    const id = navigator.geolocation.watchPosition(
      (pos) => {
        setLocation({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setIsReal(true);
      },
      () => setIsReal(false),
      { enableHighAccuracy: true, maximumAge: 30000, timeout: 15000 }
    );
    return () => navigator.geolocation.clearWatch(id);
  }, []);

  return { location, isReal };
}

/** Turns coordinates into a short place label using OpenStreetMap (free, no key). */
export async function reverseGeocode(p: LatLng): Promise<{ label: string; neighborhood: string }> {
  try {
    const resp = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=17&lat=${p.lat}&lon=${p.lng}`,
      { headers: { "Accept-Language": "en" } }
    );
    const data = await resp.json();
    const a = data.address || {};
    const neighborhood =
      a.suburb || a.neighbourhood || a.city_district || a.town || a.city || "Karachi";
    let street = a.road || a.neighbourhood || a.quarter || "";
    if (street === neighborhood) street = a.road || "";
    const label = [street, neighborhood].filter(Boolean).join(", ") || "Pinned location, Karachi";
    return { label, neighborhood };
  } catch {
    return { label: "Pinned location, Karachi", neighborhood: "Karachi" };
  }
}

/** Shrinks a photo in the browser so uploads and Gemini scans stay fast on mobile data. */
export function compressImage(dataUrl: string, maxSide = 1280, quality = 0.72): Promise<string> {
  if (!dataUrl.startsWith("data:")) return Promise.resolve(dataUrl);
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      const ctx = canvas.getContext("2d");
      if (!ctx) return resolve(dataUrl);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      resolve(canvas.toDataURL("image/jpeg", quality));
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
}
