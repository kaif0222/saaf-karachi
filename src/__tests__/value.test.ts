import { describe, expect, it } from "vitest";
import { cleanlinessScore, co2SavedKg, scrapValuePkr } from "../lib/value";
import type { WastePile } from "../types";

const pile = (status: WastePile["status"], priorityScore = 5): WastePile =>
  ({ status, priorityScore } as WastePile);

describe("scrapValuePkr", () => {
  it("values known materials at Karachi scrap rates", () => {
    expect(
      scrapValuePkr([
        { label: "PET bottles", count: 10 },
        { label: "Aluminium cans", count: 4 },
      ])
    ).toBe(80 + 100);
  });
  it("falls back for unknown items", () => {
    expect(scrapValuePkr([{ label: "Mystery item", count: 2 }])).toBe(10);
  });
});

describe("cleanlinessScore", () => {
  it("is 100 with no reports and drops with urgent open piles", () => {
    expect(cleanlinessScore([])).toBe(100);
    expect(cleanlinessScore([pile("cleaned"), pile("cleaned")])).toBe(100);
    expect(cleanlinessScore([pile("open", 9), pile("cleaned")])).toBe(48);
  });
});

describe("co2SavedKg", () => {
  it("estimates avoided emissions", () => {
    expect(co2SavedKg(100)).toBe(150);
  });
});
