import { describe, expect, it } from "vitest";
import { planRoute, predictHotspots } from "../lib/planner";
import { pile } from "./fixtures";
import type { CoolingPoint } from "../types";

const start = { lat: 24.9636, lng: 67.0647 };
const water = { id: "w1", type: "water", name: "Sabeel", lat: 24.964, lng: 67.065, status: "Working", icon: "water_drop" } as unknown as CoolingPoint;

describe("route planner", () => {
  it("only plans open piles", () => {
    const piles = [pile(), pile({ status: "claimed" }), pile({ status: "cleaned" })];
    const plan = planRoute(start, piles, [water], { minutes: 120, people: 2, hot: false });
    const ids = plan.stops.filter((s) => s.kind === "pile").map((s) => s.id);
    expect(ids).toEqual([piles[0].id]);
  });
  it("fits the time budget", () => {
    const piles = Array.from({ length: 10 }, (_, i) => pile({ size: "Large", lat: 24.96 + i * 0.002 }));
    const plan = planRoute(start, piles, [water], { minutes: 60, people: 1, hot: false });
    expect(plan.totalMin).toBeLessThanOrEqual(60);
    expect(plan.stops.filter((s) => s.kind === "pile").length).toBeLessThan(10);
  });
  it("ignores piles beyond the distance limit", () => {
    const far = pile({ lat: 24.86, lng: 67.03 }); // Saddar, ~12 km away
    const plan = planRoute(start, [far], [water], { minutes: 180, people: 3, hot: false, maxKm: 5 });
    expect(plan.stops.length).toBe(0);
  });
  it("prefers higher-priority piles first", () => {
    const low = pile({ priorityScore: 2, lat: 24.9637 });
    const high = pile({ priorityScore: 10, lat: 24.9639 });
    const plan = planRoute(start, [low, high], [water], { minutes: 60, people: 1, hot: false });
    expect(plan.stops.find((s) => s.kind === "pile")?.id).toBe(high.id);
  });
});

describe("hotspot forecast", () => {
  it("clusters nearby reports into one hotspot and ranks repeat dumping higher", () => {
    const piles = [pile(), pile({ lat: 24.9638 }), pile({ status: "cleaned", lat: 24.9634 }), pile({ lat: 24.86, lng: 67.03 })];
    const spots = predictHotspots(piles);
    expect(spots.length).toBeGreaterThanOrEqual(1);
    expect(spots[0].reports).toBeGreaterThanOrEqual(3);
  });
});
