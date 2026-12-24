import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import type { WastePile } from "../types";
import { Icon } from "./Icon";
import { LiveMap } from "./LiveMap";
import { useApp } from "../lib/appContext";
import { useAuth } from "../lib/auth";
import { useConfirm } from "../lib/dialog";
import { atLeast, ROLE_LABEL } from "../lib/roles";
import { clearByMunicipality, dispatchTruck, escalatePile, reviewCleanup, toggleUpvote } from "../lib/db";
import { walkingRoute } from "../lib/routing";
import { directionsUrl, type LatLng } from "../lib/geo";

/** Community + chain-of-command actions under every pile page. */
export function PileExtras({ pile }: { pile: WastePile }) {
  const { userLoc, notify } = useApp();
  const { user, profile } = useAuth();
  const confirm = useConfirm();
  const [route, setRoute] = useState<{ path: LatLng[]; minutes: number; meters: number } | null>(null);
  const role = profile?.role;
  const upvoted = !!user && (pile.upvoters || []).includes(user.uid);
  const inMyTown = !profile?.town || profile.town === pile.town || role === "mayor";
  const flagged = pile.verification?.summary?.includes("flagged") && pile.reviewed !== "approved";

  useEffect(() => {
    let off = false;
    walkingRoute([userLoc, pile]).then((r) => !off && setRoute(r));
    return () => {
      off = true;
    };
  }, [pile.id, userLoc.lat.toFixed(3), userLoc.lng.toFixed(3)]);

  const act = async (fn: () => Promise<unknown>, ok: string) => {
    try {
      await fn();
      notify(ok, "success");
    } catch {
      notify("That didn't go through. Try again.", "error");
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 max-w-[520px] lg:max-w-none mx-auto w-full">
      <section className="lg:col-span-7 rounded-2xl overflow-hidden border border-outline-variant bg-surface shadow-[0_4px_16px_rgba(20,33,90,0.06)]">
        <div className="h-56 relative">
          <LiveMap
            center={pile}
            user={userLoc}
            zoom={15}
            route={route?.path}
            className="w-full h-full"
            markers={[
              {
                id: pile.id,
                lat: pile.lat,
                lng: pile.lng,
                icon: "delete",
                colorClass: pile.status === "open" ? "bg-open-red text-white" : pile.status === "claimed" ? "bg-sun-yellow text-navy" : "bg-primary text-white",
              },
            ]}
          />
        </div>
        <div className="p-4 flex items-center justify-between gap-3">
          <div>
            <p className="font-title font-semibold text-title-md text-navy">
              {route ? `${route.minutes} min walk · ${(route.meters / 1000).toFixed(1)} km` : "Walking route"}
            </p>
            <p className="font-body text-body-md text-on-surface-variant">
              {pile.town} Town{pile.uc ? ` · ${pile.uc}` : ""}
            </p>
          </div>
          <a href={directionsUrl(pile)} target="_blank" rel="noopener" className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-navy text-on-navy font-label font-semibold text-label-md">
            <Icon name="directions_walk" className="text-[18px]" /> Directions
          </a>
        </div>
      </section>

      <section className="lg:col-span-5 flex flex-col gap-3">
        <div className="rounded-2xl border border-outline-variant bg-surface p-4 flex items-center justify-between gap-3">
          <div>
            <p className="font-title font-semibold text-title-md text-navy">{pile.upvotes || 0} people see this too</p>
            <p className="font-body text-body-md text-on-surface-variant">
              Reported by{" "}
              {pile.reporterUid ? (
                <Link to={`/u/${pile.reporterUid}`} className="text-primary font-semibold hover:underline">{pile.reporterName || "a citizen"}</Link>
              ) : (
                pile.reporterName || "a citizen"
              )}
            </p>
          </div>
          <button
            type="button"
            disabled={pile.status === "cleaned"}
            onClick={() => {
              if (!user) return notify("Log in to confirm reports.", "info");
              act(() => toggleUpvote(pile, user.uid), upvoted ? "Removed your confirmation." : "Thanks! Priority goes up with every confirmation.");
            }}
            aria-pressed={upvoted}
            className={`shrink-0 inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl font-label font-semibold text-label-md border disabled:opacity-50 ${
              upvoted ? "bg-primary text-on-primary border-primary" : "bg-surface text-navy border-outline-variant hover:bg-surface-variant"
            }`}
          >
            <Icon name="visibility" className="text-[18px]" /> {upvoted ? "Confirmed" : "I see it too"}
          </button>
        </div>

        {(pile.escalation || pile.truck) && (
          <div className="rounded-2xl border border-heat-orange bg-heat-soft p-4 flex items-start gap-3">
            <Icon name="local_shipping" className="text-on-heat-soft text-[22px] mt-0.5" />
            <div className="font-body text-body-md text-on-heat-soft">
              {pile.truck === "dispatched"
                ? "Municipal truck dispatched."
                : pile.escalation
                  ? `Escalated to the ${pile.escalation.level === "city" ? "Mayor's office" : "Town Chairman"} by ${pile.escalation.by}.`
                  : "Cleared by the municipal team."}
            </div>
          </div>
        )}

        {atLeast(role, "uc_chairman") && inMyTown && (
          <div className="rounded-2xl border border-navy/20 bg-navy-container p-4 flex flex-col gap-2.5">
            <p className="font-label font-semibold text-label-md text-on-navy-container flex items-center gap-1.5">
              <Icon name="verified_user" className="text-[18px]" /> {ROLE_LABEL[role!]} actions
            </p>
            <div className="flex flex-wrap gap-2">
              {flagged && (
                <>
                  <OfficialBtn icon="task_alt" label="Approve clean-up" onClick={() => act(() => reviewCleanup(pile.id, "approved"), "Clean-up approved.")} />
                  <OfficialBtn icon="restart_alt" label="Reopen" onClick={async () => {
                    if (await confirm({ title: "Reopen this pile?", message: "The clean-up will be rejected and the pile goes back on the map.", confirmLabel: "Reopen", tone: "danger", icon: "restart_alt" }))
                      act(() => reviewCleanup(pile.id, "reopened"), "Pile reopened.");
                  }} />
                </>
              )}
              {pile.status !== "cleaned" && role === "uc_chairman" && pile.escalation?.level !== "town" && (
                <OfficialBtn icon="north" label="Escalate to Town" onClick={() => act(() => escalatePile(pile.id, "town", profile!.name, "Too big for volunteers"), "Sent to the Town Chairman.")} />
              )}
              {pile.status !== "cleaned" && atLeast(role, "town_chairman") && pile.truck !== "dispatched" && (
                <OfficialBtn icon="local_shipping" label="Dispatch truck" onClick={() => act(() => dispatchTruck(pile.id), "Truck dispatched.")} />
              )}
              {pile.status !== "cleaned" && role === "town_chairman" && pile.escalation?.level !== "city" && (
                <OfficialBtn icon="account_balance" label="Escalate to Mayor" onClick={() => act(() => escalatePile(pile.id, "city", profile!.name), "Sent to the Mayor's office.")} />
              )}
              {pile.status !== "cleaned" && atLeast(role, "town_chairman") && (
                <OfficialBtn icon="cleaning_services" label="Mark cleared" onClick={async () => {
                  if (await confirm({ title: "Mark as cleared?", message: "Use this when a municipal team cleaned the spot.", confirmLabel: "Mark cleared", icon: "cleaning_services" }))
                    act(() => clearByMunicipality(pile.id, profile!.name), "Marked cleared.");
                }} />
              )}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}

function OfficialBtn({ icon, label, onClick }: { icon: string; label: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-surface text-navy border border-outline-variant font-label font-semibold text-label-md hover:bg-surface-variant">
      <Icon name={icon} className="text-[18px]" /> {label}
    </button>
  );
}
