import { useEffect, useMemo, useState } from "react";
import type { CoolingPoint, WastePile } from "../types";
import type { LatLng } from "../lib/geo";
import type { HeatInfo } from "../lib/heat";
import { planRoute, type RoutePlan } from "../lib/planner";
import { walkingRoute } from "../lib/routing";
import { Icon } from "./Icon";

interface PlannerSheetProps {
  start: LatLng;
  piles: WastePile[];
  points: CoolingPoint[];
  heat: HeatInfo;
  onClose: () => void;
  onPlan: (plan: RoutePlan | null) => void;
  onClaimAll: (pileIds: string[]) => Promise<void>;
}

const TIME_OPTIONS = [
  { label: "1 hour", min: 60 },
  { label: "2 hours", min: 120 },
  { label: "3 hours", min: 180 },
];

/** "Plan my clean-up": picks the best open piles for the time you have and orders a safe walking route. */
export function PlannerSheet({ start, piles, points, heat, onClose, onPlan, onClaimAll }: PlannerSheetProps) {
  const [minutes, setMinutes] = useState(120);
  const [people, setPeople] = useState(2);
  const [claiming, setClaiming] = useState(false);

  const plan = useMemo(
    () => planRoute(start, piles, points, { minutes, people, hot: heat.feelsLike >= 35 }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [start.lat, start.lng, piles, points, minutes, people, heat.feelsLike]
  );

  const [street, setStreet] = useState<{ meters: number; minutes: number } | null>(null);

  // Draw the straight plan at once, then swap in the real street route when it arrives.
  useEffect(() => {
    let off = false;
    setStreet(null);
    onPlan(plan.stops.length ? plan : null);
    if (plan.stops.length) {
      walkingRoute(plan.path).then((r) => {
        if (off || !r) return;
        setStreet({ meters: r.meters, minutes: r.minutes });
        onPlan({ ...plan, path: r.path });
      });
    }
    return () => {
      off = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [plan]);

  const pileStops = plan.stops.filter((s) => s.kind === "pile");

  return (
    <div className="bg-surface rounded-2xl border border-outline-variant shadow-[0_8px_28px_rgba(20,33,90,0.12)] p-4 flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Icon name="route" className="text-primary text-[22px]" />
          <h3 className="font-headline font-semibold text-title-lg text-navy">Plan my clean-up</h3>
        </div>
        <button
          type="button"
          onClick={() => {
            onPlan(null);
            onClose();
          }}
          aria-label="Close planner"
          className="p-1 rounded-full text-on-surface-variant hover:bg-surface-variant"
        >
          <Icon name="close" className="text-[20px]" />
        </button>
      </div>

      <div className="grid grid-cols-3 gap-2" role="group" aria-label="Time available">
        {TIME_OPTIONS.map((t) => (
          <button
            key={t.min}
            type="button"
            aria-pressed={minutes === t.min}
            onClick={() => setMinutes(t.min)}
            className={`py-2 rounded-xl font-label font-semibold text-label-md border ${
              minutes === t.min ? "bg-navy text-on-navy border-navy" : "bg-surface text-navy border-outline-variant"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="flex items-center justify-between rounded-xl bg-surface-variant px-3 py-2">
        <span className="font-label font-semibold text-label-md text-navy">Volunteers</span>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setPeople((p) => Math.max(1, p - 1))}
            className="w-8 h-8 rounded-full bg-surface border border-outline-variant text-navy font-semibold"
            aria-label="Fewer volunteers"
          >
            -
          </button>
          <span className="font-title font-semibold text-title-md text-navy tabular-nums w-4 text-center">{people}</span>
          <button
            type="button"
            onClick={() => setPeople((p) => Math.min(10, p + 1))}
            className="w-8 h-8 rounded-full bg-surface border border-outline-variant text-navy font-semibold"
            aria-label="More volunteers"
          >
            +
          </button>
        </div>
      </div>

      <div
        className={`rounded-xl px-3 py-2 flex items-start gap-2 ${
          heat.level === "normal" ? "bg-primary-container text-on-primary-container" : "bg-heat-soft text-on-heat-soft"
        }`}
      >
        <Icon name="thermostat" className="text-[18px] mt-0.5 shrink-0" />
        <p className="font-body text-body-md">
          Feels like {heat.feelsLike} °C. Safest window: <b>{heat.bestCleanTime}</b>
          {heat.feelsLike >= 35 ? ". Water stops added on long walks." : "."}
        </p>
      </div>

      {pileStops.length === 0 ? (
        <p className="font-body text-body-md text-on-surface-variant text-center py-3">
          No open piles within 8 km fit this time. Try more time or more volunteers.
        </p>
      ) : (
        <>
          <p className="font-label font-semibold text-label-md text-navy">
            {pileStops.length} pile{pileStops.length > 1 ? "s" : ""} · {street ? (street.meters / 1000).toFixed(1) : plan.totalKm} km on foot · about{" "}
            {plan.totalMin + (street ? Math.max(0, street.minutes - Math.round((plan.totalKm * 1000) / 75)) : 0)} min total
            {street && <span className="ml-1 text-primary">· street route</span>}
          </p>
          <ol className="flex flex-col gap-2">
            {plan.stops.map((s, i) => (
              <li key={`${s.id}-${i}`} className="flex items-start gap-3">
                <span
                  className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 font-label font-semibold text-label-sm ${
                    s.kind === "water" ? "bg-water-blue text-white" : "bg-open-red text-white"
                  }`}
                >
                  {s.kind === "water" ? <Icon name="water_drop" className="text-[16px]" /> : plan.stops.slice(0, i + 1).filter((x) => x.kind === "pile").length}
                </span>
                <div className="min-w-0">
                  <p className="font-title font-semibold text-title-md text-navy truncate">
                    {s.kind === "water" ? `Water break: ${s.name}` : s.name}
                  </p>
                  <p className="font-body text-body-md text-on-surface-variant">
                    {s.walkMin} min walk{s.kind === "pile" ? ` · ~${s.workMin} min clean-up · Priority ${s.pile?.priorityScore}/10` : ""}
                  </p>
                </div>
              </li>
            ))}
          </ol>

          <div className="rounded-xl bg-sun-yellow-soft px-3 py-2">
            <p className="font-label font-semibold text-label-md text-on-sun-yellow-soft mb-1">Bring</p>
            <p className="font-body text-body-md text-on-sun-yellow-soft">{plan.kit.join(" · ")}</p>
          </div>

          <button
            type="button"
            disabled={claiming}
            onClick={async () => {
              setClaiming(true);
              await onClaimAll(pileStops.map((s) => s.id));
              setClaiming(false);
            }}
            className="w-full min-h-[52px] rounded-2xl bg-primary text-on-primary font-label font-semibold text-label-lg disabled:opacity-70"
          >
            {claiming ? "Claiming..." : `Claim all ${pileStops.length} and start`}
          </button>
        </>
      )}
    </div>
  );
}
