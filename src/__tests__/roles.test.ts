import { describe, expect, it } from "vitest";
import { atLeast, canAppoint, isOfficial, ROLE_FEATURES } from "../lib/roles";

describe("chain of command", () => {
  it("ranks Mayor > Town > UC > Volunteer > Citizen", () => {
    expect(atLeast("mayor", "town_chairman")).toBe(true);
    expect(atLeast("town_chairman", "uc_chairman")).toBe(true);
    expect(atLeast("uc_chairman", "volunteer")).toBe(true);
    expect(atLeast("citizen", "volunteer")).toBe(false);
    expect(atLeast(undefined, "citizen")).toBe(false);
  });
  it("only officials get dashboards", () => {
    expect(isOfficial("uc_chairman")).toBe(true);
    expect(isOfficial("volunteer")).toBe(false);
  });
  it("officials can only appoint below themselves", () => {
    expect(canAppoint("mayor")).toContain("town_chairman");
    expect(canAppoint("mayor")).not.toContain("mayor");
    expect(canAppoint("town_chairman")).toContain("uc_chairman");
    expect(canAppoint("town_chairman")).not.toContain("town_chairman");
    expect(canAppoint("uc_chairman")).toEqual([]);
    expect(canAppoint("volunteer")).toEqual([]);
  });
  it("every role has a feature list", () => {
    for (const list of Object.values(ROLE_FEATURES)) expect(list.length).toBeGreaterThan(2);
  });
});
