import { describe, expect, it } from "vitest";
import { buildActivity, dailySeries, recyclableTotals } from "../lib/activity";
import { pile } from "./fixtures";

describe("activity feed", () => {
  it("lists newest events first", () => {
    const now = Date.now();
    const a = pile({ createdAt: now - 5000, reporterName: "Ali" });
    const b = pile({ createdAt: now - 1000, reporterName: "Sana", status: "cleaned", claimedBy: "Bilal", claimedAt: now - 800, doneAt: now - 100 });
    const ev = buildActivity([a, b]);
    expect(ev[0].kind).toBe("cleaned");
    expect(ev[0].who).toBe("Bilal");
    expect(ev.at(-1)?.who).toBe("Ali");
  });
});

describe("recyclable totals", () => {
  it("groups Gemini labels by material", () => {
    const t = recyclableTotals([
      pile({ recyclables: [{ label: "PET bottles", count: 4 }, { label: "Plastic bags", count: 10 }] }),
      pile({ recyclables: [{ label: "Water bottles", count: 2 }, { label: "Aluminium cans", count: 3 }] }),
    ]);
    expect(t.find((r) => r.name === "Plastic bottles")?.count).toBe(6);
    expect(t.find((r) => r.name === "Metal & cans")?.count).toBe(3);
    expect(t[0].name).toBe("Plastic bags & wrappers");
  });
});

describe("daily series", () => {
  it("counts reports and clean-ups per day", () => {
    const now = Date.now();
    const s = dailySeries([pile({ createdAt: now }), pile({ createdAt: now, status: "cleaned", doneAt: now })], 7, now);
    expect(s).toHaveLength(7);
    expect(s.at(-1)).toMatchObject({ reported: 2, cleaned: 1 });
  });
});
