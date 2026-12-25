import { describe, expect, it } from "vitest";
import { distanceMeters, formatDistance, timeAgo } from "../lib/geo";
import { townFor, TOWNS } from "../data/karachi";

describe("geo", () => {
  it("measures real distances (Nagan Chowrangi to Saddar is ~14 km)", () => {
    const d = distanceMeters({ lat: 24.9636, lng: 67.0647 }, { lat: 24.8605, lng: 67.0283 });
    expect(d).toBeGreaterThan(11_000);
    expect(d).toBeLessThan(14_000);
  });
  it("is zero for the same point", () => {
    expect(distanceMeters({ lat: 24.9, lng: 67 }, { lat: 24.9, lng: 67 })).toBe(0);
  });
  it("formats metres and kilometres", () => {
    expect(formatDistance(180)).toMatch(/m$/);
    expect(formatDistance(2400)).toMatch(/km$/);
  });
  it("says just now / hours ago / Yesterday", () => {
    expect(timeAgo(Date.now())).toBe("just now");
    expect(timeAgo(Date.now() - 3 * 3600_000)).toBe("3 hours ago");
    expect(timeAgo(Date.now() - 30 * 3600_000)).toBe("Yesterday");
  });
});

describe("karachi towns", () => {
  it("has all 25 towns and 246 union councils", () => {
    expect(TOWNS).toHaveLength(25);
    expect(TOWNS.reduce((s, t) => s + t.ucs, 0)).toBe(246);
  });
  it("maps points to their town by real boundary polygon", () => {
    expect(townFor({ lat: 24.8605, lng: 67.0283 })).toBe("Saddar");
    // Nagan Chowrangi: nearest-centre said New Karachi, the OSM boundary says North Nazimabad.
    expect(townFor({ lat: 24.9636, lng: 67.0647 })).toBe("North Nazimabad");
    expect(townFor({ lat: 24.8312, lng: 67.1288 })).toBe("Korangi");
  });
});
