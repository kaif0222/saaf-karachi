export type Role = "mayor" | "town_chairman" | "uc_chairman" | "volunteer" | "citizen";

export const ROLE_LABEL: Record<Role, string> = {
  mayor: "Mayor of Karachi",
  town_chairman: "Town Chairman",
  uc_chairman: "UC Chairman",
  volunteer: "Volunteer",
  citizen: "Citizen",
};

/** Higher number = more authority. Each level inherits everything below it. */
export const ROLE_RANK: Record<Role, number> = {
  citizen: 1,
  volunteer: 2,
  uc_chairman: 3,
  town_chairman: 4,
  mayor: 5,
};

export const atLeast = (role: Role | undefined, min: Role) => (role ? ROLE_RANK[role] >= ROLE_RANK[min] : false);
export const isOfficial = (role?: Role) => atLeast(role, "uc_chairman");

/** Which role a person may appoint: the mayor appoints town chairmen, a town chairman appoints UC chairmen. */
export function canAppoint(by: Role | undefined): Role[] {
  if (by === "mayor") return ["town_chairman", "uc_chairman", "volunteer", "citizen"];
  if (by === "town_chairman") return ["uc_chairman", "volunteer", "citizen"];
  return [];
}

/** What each level can do (shown on the landing page and in each dashboard). */
export const ROLE_FEATURES: Record<Role, string[]> = {
  citizen: ["Report a garbage pile with photo + GPS", "Gemini recycling scan", "Heat warning, water and shade near you", "Track your reports"],
  volunteer: ["Everything a citizen can do", "Claim a clean-up (24-hour lock)", "Mark done with Gemini before/after check", "Plan a clean-up route with water stops", "Add water and shade points", "Leaderboard points"],
  uc_chairman: ["UC dashboard: every pile in your union council", "Approve or reopen flagged clean-ups", "Escalate big piles to the Town (needs a truck)", "Keep water points working"],
  town_chairman: ["Town dashboard with KPIs and UC ranking", "Dispatch trucks for escalated piles", "Mark escalations cleared", "Appoint UC Chairmen", "Escalate to the Mayor"],
  mayor: ["City dashboard: all 25 towns ranked", "City-wide heat alert broadcast to every user", "Resolve escalations from any town", "Appoint Town Chairmen", "AI hotspot forecast for planning"],
};
