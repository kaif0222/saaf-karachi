import { Link } from "react-router-dom";
import { buildActivity } from "../lib/activity";
import { timeAgo } from "../lib/geo";
import type { WastePile } from "../types";
import { Icon } from "./Icon";

const STYLE = {
  reported: { icon: "add_a_photo", cls: "bg-open-red-soft text-open-red-dark", verb: "reported" },
  claimed: { icon: "volunteer_activism", cls: "bg-sun-yellow-soft text-on-sun-yellow-soft", verb: "claimed" },
  cleaned: { icon: "check_circle", cls: "bg-primary-container text-primary", verb: "cleaned" },
  escalated: { icon: "north", cls: "bg-navy-container text-on-navy-container", verb: "escalated" },
} as const;

/** Live feed of what's happening across the city. */
export function ActivityFeed({ piles, limit = 8, title = "Live activity" }: { piles: WastePile[]; limit?: number; title?: string }) {
  const events = buildActivity(piles, limit);
  return (
    <section className="rounded-3xl bg-surface border border-outline-variant p-5">
      <div className="flex items-center justify-between">
        <h2 className="font-headline font-semibold text-title-lg text-navy">{title}</h2>
        <span className="inline-flex items-center gap-1.5 font-label text-label-sm text-primary"><span className="w-2 h-2 rounded-full bg-primary animate-pulse" />Live</span>
      </div>
      <ol className="mt-3 flex flex-col">
        {events.map((e) => {
          const s = STYLE[e.kind];
          return (
            <li key={e.id}>
              <Link to={`/pile/${e.pileId}`} className="flex items-start gap-3 py-2.5 px-1 rounded-xl hover:bg-surface-variant">
                <span className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${s.cls}`}><Icon name={s.icon} className="text-[18px]" /></span>
                <span className="min-w-0 flex-1 font-body text-body-md text-navy">
                  <b className="font-semibold">{e.who}</b> {s.verb} <span className="font-semibold">{e.place}</span>
                  <span className="block font-label text-label-sm text-on-surface-variant">{e.town ? `${e.town} · ` : ""}{timeAgo(e.at)}</span>
                </span>
              </Link>
            </li>
          );
        })}
        {events.length === 0 && <li className="font-body text-body-md text-on-surface-variant">Nothing yet today.</li>}
      </ol>
    </section>
  );
}
