import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { LiveMap, type MapMarker } from "../components/LiveMap";
import { PlannerSheet } from "../components/PlannerSheet";
import { useApp } from "../lib/appContext";
import type { RoutePlan } from "../lib/planner";

/** Full-page clean-up route planner. */
export default function PlanPage() {
  const { piles, coolingPoints, heat, userLoc, claimRoute } = useApp();
  const navigate = useNavigate();
  const [plan, setPlan] = useState<RoutePlan | null>(null);

  const markers = useMemo<MapMarker[]>(() => {
    const order = new Map(plan?.stops.filter((s) => s.kind === "pile").map((s, i) => [s.id, i + 1]) || []);
    return [
      ...coolingPoints.filter((c) => c.type === "water").map((c) => ({
        id: c.id, lat: c.lat, lng: c.lng, size: 26, icon: "water_drop", colorClass: "bg-water-blue text-white",
      })),
      ...piles.filter((p) => p.status === "open").map((p) => ({
        id: p.id,
        lat: p.lat,
        lng: p.lng,
        size: order.has(p.id) ? 38 : 28,
        icon: order.has(p.id) ? "flag" : "delete",
        label: order.has(p.id) ? `Stop ${order.get(p.id)}` : undefined,
        highlight: order.has(p.id),
        colorClass: order.has(p.id) ? "bg-open-red text-white" : "bg-open-red/60 text-white",
        onClick: () => navigate(`/pile/${p.id}`),
      })),
    ];
  }, [piles, coolingPoints, plan, navigate]);

  return (
    <div className="flex flex-col lg:grid lg:grid-cols-12 gap-0 lg:gap-5 flex-1">
      <div className="lg:col-span-7 h-[46vh] lg:h-[calc(100vh-140px)] lg:rounded-3xl overflow-hidden border-b lg:border border-outline-variant">
        <LiveMap center={userLoc} user={userLoc} markers={markers} route={plan?.path} zoom={13} className="w-full h-full" />
      </div>
      <div className="lg:col-span-5 p-4 lg:p-0 lg:max-h-[calc(100vh-140px)] lg:overflow-y-auto">
        <PlannerSheet start={userLoc} piles={piles} points={coolingPoints} heat={heat} onPlan={setPlan} onClose={() => navigate("/map")} onClaimAll={claimRoute} />
      </div>
    </div>
  );
}
