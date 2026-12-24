import type { WastePile } from "../types";

export interface ActivityEvent {
  id: string;
  at: number;
  kind: "reported" | "claimed" | "cleaned" | "escalated";
  who: string;
  pileId: string;
  place: string;
  town?: string;
}

/** Builds a time-ordered event feed from pile timestamps (no extra writes needed). */
export function buildActivity(piles: WastePile[], limit = 20): ActivityEvent[] {
  const out: ActivityEvent[] = [];
  for (const p of piles) {
    const place = p.title.split(",")[0];
    if (p.createdAt) out.push({ id: `${p.id}-r`, at: p.createdAt, kind: "reported", who: p.reporterName || "A citizen", pileId: p.id, place, town: p.town });
    if (p.claimedAt && p.claimedBy) out.push({ id: `${p.id}-c`, at: p.claimedAt, kind: "claimed", who: p.claimedBy, pileId: p.id, place, town: p.town });
    if (p.doneAt && p.status === "cleaned") out.push({ id: `${p.id}-d`, at: p.doneAt, kind: "cleaned", who: p.claimedBy || "A volunteer", pileId: p.id, place, town: p.town });
    if (p.escalation) out.push({ id: `${p.id}-e`, at: p.escalation.at, kind: "escalated", who: p.escalation.by, pileId: p.id, place, town: p.town });
  }
  return out.sort((a, b) => b.at - a.at).slice(0, limit);
}

/** Totals of every recyclable Gemini counted, merged by material. */
export function recyclableTotals(piles: WastePile[]) {
  const groups: Record<string, number> = {};
  const norm = (label: string) => {
    const l = label.toLowerCase();
    if (/bottle|pet/.test(l)) return "Plastic bottles";
    if (/bag|wrapper|packag|plastic/.test(l)) return "Plastic bags & wrappers";
    if (/can|alumin|metal|tin/.test(l)) return "Metal & cans";
    if (/card|paper|box/.test(l)) return "Paper & cardboard";
    if (/glass/.test(l)) return "Glass";
    return "Other";
  };
  for (const p of piles) for (const r of p.recyclables || []) groups[norm(r.label)] = (groups[norm(r.label)] || 0) + (Number(r.count) || 0);
  return Object.entries(groups)
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count);
}

/** Reports and clean-ups per day for the last `days` days. */
export function dailySeries(piles: WastePile[], days = 14, now = Date.now()) {
  const DAY = 86_400_000;
  const start = new Date(now - (days - 1) * DAY);
  start.setHours(0, 0, 0, 0);
  const rows = Array.from({ length: days }, (_, i) => {
    const d = new Date(start.getTime() + i * DAY);
    return { key: d.toDateString(), day: d.toLocaleDateString("en-GB", { day: "numeric", month: "short" }), reported: 0, cleaned: 0 };
  });
  const idx = new Map(rows.map((r, i) => [r.key, i]));
  for (const p of piles) {
    if (p.createdAt) {
      const i = idx.get(new Date(p.createdAt).toDateString());
      if (i !== undefined) rows[i].reported++;
    }
    if (p.doneAt && p.status === "cleaned") {
      const i = idx.get(new Date(p.doneAt).toDateString());
      if (i !== undefined) rows[i].cleaned++;
    }
  }
  return rows.map(({ key: _k, ...r }) => r);
}
