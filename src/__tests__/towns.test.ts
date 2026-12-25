import { describe, expect, it } from "vitest";
import { townFor } from "../data/karachi";

describe("townFor with real OSM boundaries", () => {
  it("places known points in their towns", () => {
    expect(townFor({ lat: 24.857, lng: 67.025 })).toBe("Saddar");
    expect(townFor({ lat: 24.866, lng: 66.998 })).toBe("Lyari");
    expect(townFor({ lat: 24.835, lng: 67.125 })).toBe("Korangi");
    expect(townFor({ lat: 24.975, lng: 67.065 })).toBe("New Karachi");
    expect(townFor({ lat: 24.921, lng: 67.094 })).toBe("Gulshan-e-Iqbal");
  });

  it("still resolves the 7 split towns without polygons", () => {
    expect(townFor({ lat: 24.94, lng: 67.15 })).toBe("Safoora");
    expect(townFor({ lat: 24.885, lng: 67.18 })).toBe("Model Colony");
  });

  it("falls back to nearest centre outside every polygon", () => {
    expect(townFor({ lat: 24.75, lng: 66.95 })).toBeTruthy();
  });
});
