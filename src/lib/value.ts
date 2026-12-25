import type { RecyclableItem, WastePile } from "../types";

/**
 * Rough Karachi scrap-market rates (PKR per item) so a clean-up shows its
 * economic value, not just its weight. Estimates only - labelled as such in UI.
 */
const RATE_PKR: { match: RegExp; pkr: number }[] = [
  { match: /pet|plastic bottle/i, pkr: 8 },
  { match: /aluminium|aluminum|can/i, pkr: 25 },
  { match: /glass/i, pkr: 10 },
  { match: /cardboard|carton/i, pkr: 15 },
  { match: /paper|newspaper/i, pkr: 6 },
  { match: /plastic bag|polythene/i, pkr: 2 },
  { match: /metal|iron|steel/i, pkr: 40 },
  { match: /copper/i, pkr: 120 },
];

export function scrapValuePkr(items: RecyclableItem[]): number {
  return items.reduce((sum, item) => {
    const rate = RATE_PKR.find((r) => r.match.test(item.label))?.pkr ?? 5;
    return sum + rate * Math.max(0, item.count || 0);
  }, 0);
}

/** ~1.5 kg CO2e avoided per kg of mixed waste diverted from open dumping/burning. */
export function co2SavedKg(wasteKg: number): number {
  return Math.round(wasteKg * 1.5);
}

/**
 * Karachi Cleanliness Score, 0-100: share of reported piles verified cleaned,
 * dragged down by high-priority piles still open. Live from real reports.
 */
export function cleanlinessScore(piles: WastePile[]): number {
  if (!piles.length) return 100;
  const cleaned = piles.filter((p) => p.status === "cleaned").length;
  const claimed = piles.filter((p) => p.status === "claimed").length;
  const openUrgent = piles.filter((p) => p.status === "open" && p.priorityScore >= 8).length;
  const base = ((cleaned + claimed * 0.5) / piles.length) * 100;
  return Math.max(0, Math.min(100, Math.round(base - openUrgent * 2)));
}
