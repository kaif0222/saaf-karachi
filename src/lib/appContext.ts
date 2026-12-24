import { createContext, useContext } from "react";
import type { AreaEntry, CityAlert, CleanupDrive, CoolingPoint, VolunteerEntry, WastePile } from "../types";
import type { LatLng } from "./geo";
import type { HeatInfo } from "./heat";

export interface AppData {
  piles: WastePile[];
  coolingPoints: CoolingPoint[];
  volunteers: VolunteerEntry[];
  areas: AreaEntry[];
  drives: CleanupDrive[];
  drivesReady: boolean;
  alert: CityAlert | null;
  userLoc: LatLng;
  hasGps: boolean;
  heat: HeatInfo;
  notify: (text: string, tone?: "info" | "success" | "error") => void;
  claimRoute: (ids: string[]) => Promise<void>;
  share: (pile: WastePile) => void;
}

export const AppDataContext = createContext<AppData | null>(null);

export function useApp() {
  const v = useContext(AppDataContext);
  if (!v) throw new Error("useApp outside provider");
  return v;
}
