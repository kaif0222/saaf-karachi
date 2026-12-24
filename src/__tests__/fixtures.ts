import type { WastePile } from "../types";

let n = 0;
/** Minimal pile for tests; override what each test cares about. */
export function pile(over: Partial<WastePile> = {}): WastePile {
  n++;
  return {
    id: `t-${n}`,
    lat: 24.9636,
    lng: 67.0647,
    title: `Test spot ${n}, Karachi`,
    neighborhood: "Nagan Chowrangi",
    pinLabel: "Test",
    distanceLabel: "",
    reportedAgo: "",
    size: "Medium",
    priorityScore: 5,
    estimatedKg: 10,
    status: "open",
    mapX: 0,
    mapY: 0,
    photoUrl: "/seed/pile-street.jpg",
    recyclables: [],
    hazards: [],
    tip: "",
    heatFeelsLike: 30,
    bestCleanTime: "6 am-8 am",
    nearestWaterDist: "",
    nearestWaterName: "",
    createdAt: Date.now() - 3600_000,
    ...over,
  } as WastePile;
}
