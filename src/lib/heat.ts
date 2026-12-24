import { useEffect, useState } from "react";
import type { LatLng } from "./geo";

export type HeatLevel = "normal" | "caution" | "danger" | "extreme";

export interface HeatInfo {
  feelsLike: number;
  temperature: number;
  level: HeatLevel;
  headline: string;
  advice: string;
  bestCleanTime: string;
  simulated: boolean;
  loaded: boolean;
}

const SIM_KEY = "saaf_simulate_heat";

export function heatLevel(feelsLike: number): HeatLevel {
  if (feelsLike >= 45) return "extreme";
  if (feelsLike >= 40) return "danger";
  if (feelsLike >= 35) return "caution";
  return "normal";
}

export function heatCopy(level: HeatLevel): { headline: string; advice: string } {
  switch (level) {
    case "extreme":
      return { headline: "Extreme heat", advice: "Get to shade now and drink water." };
    case "danger":
      return { headline: "Heat warning", advice: "Avoid the sun, carry water, rest in shade." };
    case "caution":
      return { headline: "Hot day", advice: "Carry water and take shade breaks." };
    default:
      return { headline: "Comfortable", advice: "Good conditions for a clean-up." };
  }
}

export function isHeatSimulated(): boolean {
  return localStorage.getItem(SIM_KEY) === "1";
}

export function setHeatSimulated(on: boolean) {
  localStorage.setItem(SIM_KEY, on ? "1" : "0");
  window.dispatchEvent(new Event("saaf-heat-sim"));
}

/** Simple heatwave curve for the demo switch (Karachi pre-monsoon heatwave pattern). */
function simulatedHourly(): { hour: number; feels: number }[] {
  return Array.from({ length: 24 }, (_, h) => ({
    hour: h,
    feels: Math.round(31 + 13 * Math.max(0, Math.sin(((h - 6) / 14) * Math.PI))),
  }));
}

function pickBestWindow(hourly: { time: Date; feels: number }[]): string {
  const now = Date.now();
  const upcoming = hourly.filter((h) => h.time.getTime() >= now - 3600_000).slice(0, 24);
  if (upcoming.length < 2) return "early morning";
  let best = 0;
  let bestScore = Infinity;
  for (let i = 0; i < upcoming.length - 1; i++) {
    const hr = upcoming[i].time.getHours();
    if (hr < 6 || hr > 19) continue; // daylight only, for safety
    const score = upcoming[i].feels + upcoming[i + 1].feels;
    if (score < bestScore) {
      bestScore = score;
      best = i;
    }
  }
  const start = upcoming[best].time;
  const end = new Date(start.getTime() + 2 * 3600_000);
  const fmt = (d: Date) => d.toLocaleTimeString("en-US", { hour: "numeric", hour12: true }).replace(" ", " ").toLowerCase();
  return `${fmt(start)}-${fmt(end)} (${Math.round(upcoming[best].feels)} °C)`;
}

/** Live "feels like" temperature from Open-Meteo (free, no API key) with a demo heatwave switch. */
export function useHeat(location: LatLng): HeatInfo {
  const [simulated, setSimulated] = useState(isHeatSimulated());
  const [live, setLive] = useState<{ feels: number; temp: number; best: string } | null>(null);

  useEffect(() => {
    const onChange = () => setSimulated(isHeatSimulated());
    window.addEventListener("saaf-heat-sim", onChange);
    return () => window.removeEventListener("saaf-heat-sim", onChange);
  }, []);

  const latKey = location.lat.toFixed(2);
  const lngKey = location.lng.toFixed(2);

  useEffect(() => {
    let cancelled = false;
    const url =
      `https://api.open-meteo.com/v1/forecast?latitude=${latKey}&longitude=${lngKey}` +
      `&current=temperature_2m,apparent_temperature&hourly=apparent_temperature` +
      `&timezone=auto&forecast_days=2`;
    fetch(url)
      .then((r) => r.json())
      .then((data) => {
        if (cancelled) return;
        const hourly = (data.hourly?.time || []).map((t: string, i: number) => ({
          time: new Date(t),
          feels: data.hourly.apparent_temperature[i] as number,
        }));
        setLive({
          feels: Math.round(data.current?.apparent_temperature ?? 30),
          temp: Math.round(data.current?.temperature_2m ?? 30),
          best: pickBestWindow(hourly),
        });
      })
      .catch(() => !cancelled && setLive({ feels: 30, temp: 29, best: "early morning" }));
    return () => {
      cancelled = true;
    };
  }, [latKey, lngKey]);

  if (simulated) {
    const hour = new Date().getHours();
    const curve = simulatedHourly();
    const feels = Math.max(44, curve[hour].feels);
    const level = heatLevel(feels);
    return {
      feelsLike: feels,
      temperature: feels - 5,
      level,
      ...heatCopy(level),
      bestCleanTime: "6-8 am (31 °C)",
      simulated: true,
      loaded: true,
    };
  }

  const feels = live?.feels ?? 30;
  const level = heatLevel(feels);
  return {
    feelsLike: feels,
    temperature: live?.temp ?? 29,
    level,
    ...heatCopy(level),
    bestCleanTime: live?.best ?? "early morning",
    simulated: false,
    loaded: Boolean(live),
  };
}
