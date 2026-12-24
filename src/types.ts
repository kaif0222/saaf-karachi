export type AppScreen =
  | "map"
  | "report"
  | "scan-result"
  | "pile-open"
  | "pile-claimed"
  | "cleanup-done"
  | "heat"
  | "leaderboard";

export type PileStatus = "open" | "claimed" | "cleaned";

export type PileSize = "Small" | "Medium" | "Large";

export type MapFilter = "all" | "open" | "claimed" | "cleaned";

export type HeatFilter = "water" | "shade" | "both";

export interface RecyclableItem {
  label: string;
  count: number;
}

export interface ScanAnalysis {
  recyclables: RecyclableItem[];
  hazards: string[];
  scrapValuePkr?: number;
  tip: string;
  priorityScore: number;
  estimatedKg: number;
  source: "gemini" | "sample";
}

export interface CleanupVerification {
  looksClean: boolean;
  confidence: number;
  summary: string;
  detail: string;
  source: "gemini" | "sample";
}

export interface WastePile {
  id: string;
  lat: number;
  lng: number;
  createdAt?: number;
  claimedAt?: number;
  doneAt?: number;
  claimedByUid?: string;
  reporterUid?: string;
  reporterName?: string;
  town?: string;
  uc?: string;
  upvotes?: number;
  upvoters?: string[];
  escalation?: { level: "town" | "city"; by: string; at: number; note?: string } | null;
  truck?: "dispatched" | "cleared" | null;
  reviewed?: "approved" | "reopened" | null;
  pinLabel: string;
  title: string;
  neighborhood: string;
  distanceLabel: string;
  reportedAgo: string;
  claimedBy?: string;
  claimedAgo?: string;
  size: PileSize;
  priorityScore: number;
  estimatedKg: number;
  status: PileStatus;
  mapX: number;
  mapY: number;
  photoUrl: string;
  afterPhotoUrl?: string;
  note?: string;
  recyclables: RecyclableItem[];
  hazards: string[];
  scrapValuePkr?: number;
  tip: string;
  heatFeelsLike: number;
  bestCleanTime: string;
  nearestWaterDist: string;
  nearestWaterName: string;
  verification?: CleanupVerification;
}

export interface CoolingPoint {
  id: string;
  lat: number;
  lng: number;
  updatedAt?: number;
  type: "water" | "shade";
  icon: "water_drop" | "park" | "directions_bus";
  name: string;
  distanceLabel: string;
  status?: string;
  mapX: number;
  mapY: number;
  directionsNote: string;
}

export interface VolunteerEntry {
  id: string;
  uid?: string;
  name: string;
  shortName: string;
  area: string;
  cleanups: number;
  avatarUrl?: string;
  isCurrentUser?: boolean;
}

export interface AreaEntry {
  id: string;
  name: string;
  subtitle: string;
  cleanups: number;
}


export interface CleanupDrive {
  id: string;
  title: string;
  town: string;
  meetPoint: string;
  lat: number;
  lng: number;
  startsAt: number;
  organizer: string;
  organizerUid: string;
  attendees: string[];
  attendeeNames: string[];
}

export interface CityAlert {
  active: boolean;
  message: string;
  level: "heat" | "info";
  by: string;
  at: number;
}
