import { useMemo, useState } from "react";
import type { CoolingPoint, MapFilter, WastePile } from "../types";
import { Icon } from "../components/Icon";
import { SafeImage } from "../components/SafeImage";
import { LiveMap, type MapMarker } from "../components/LiveMap";
import type { LatLng } from "../lib/geo";
import type { HeatInfo } from "../lib/heat";
import { predictHotspots } from "../lib/planner";
import { TOWNS } from "../data/karachi";
import { TOWN_BOUNDARIES } from "../data/townBoundaries";

interface HomeMapScreenProps {
  piles: WastePile[];
  coolingPoints: CoolingPoint[];
  onSelectPile: (pile: WastePile) => void;
  onOpenReport: () => void;
  onOpenHeat: () => void;
  userLocation: LatLng;
  heat: HeatInfo;
  onOpenPlan: () => void;
}

const FILTER_OPTIONS: { id: MapFilter; label: string; dotClass?: string }[] = [
  { id: "all", label: "All" },
  { id: "open", label: "Open", dotClass: "bg-open-red" },
  { id: "claimed", label: "Claimed", dotClass: "bg-sun-yellow" },
  { id: "cleaned", label: "Cleaned", dotClass: "bg-primary" },
];

export function HomeMapScreen({
  piles,
  coolingPoints,
  onSelectPile,
  onOpenReport,
  onOpenHeat,
  userLocation,
  heat,
  onOpenPlan,
}: HomeMapScreenProps) {
  const [activeFilter, onFilterChange] = useState<MapFilter>("all");
  const [satellite, setSatellite] = useState(false);
  const [showHotspots, setShowHotspots] = useState(false);
  const [town, setTown] = useState("All towns");
  const [showBoundaries, setShowBoundaries] = useState(false);
  const hotspots = useMemo(() => predictHotspots(piles), [piles]);
  const townPiles = town === "All towns" ? piles : piles.filter((p) => p.town === town);
  const visiblePiles =
    activeFilter === "all" ? townPiles : townPiles.filter((p) => p.status === activeFilter);

  const openCount = piles.filter((p) => p.status === "open").length;
  const claimedCount = piles.filter((p) => p.status === "claimed").length;
  const cleanedCount = piles.filter((p) => p.status === "cleaned").length;

  const nearestWater = coolingPoints.find((c) => c.type === "water" && c.status !== "Empty");

  const markers = useMemo<MapMarker[]>(
    () => [
      ...coolingPoints.map((c) => ({
        id: c.id,
        lat: c.lat,
        lng: c.lng,
        size: 24,
        icon: c.icon,
        colorClass: c.type === "water" ? "bg-water-blue text-white" : "bg-shade-green text-navy",
        onClick: onOpenHeat,
      })),
      ...visiblePiles.map((pile) => ({
        id: pile.id,
        lat: pile.lat,
        lng: pile.lng,
        size: 34,
        icon: pile.status === "open" ? "delete" : pile.status === "claimed" ? "cleaning_services" : "check_circle",
        colorClass:
          pile.status === "open"
            ? "bg-open-red text-white"
            : pile.status === "claimed"
              ? "bg-sun-yellow text-navy"
              : "bg-primary text-white",
        onClick: () => onSelectPile(pile),
      })),
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [visiblePiles, coolingPoints]
  );

  const bannerTone =
    heat.level === "extreme" ? "bg-open-red text-white" : heat.level === "normal" ? "bg-primary-container text-navy" : "bg-heat-orange text-navy";

  return (
    <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-0 lg:gap-5 items-stretch">
      {/* Main Interactive Map Canvas */}
      <section className="lg:col-span-8 relative flex flex-col min-h-[calc(100vh-128px)] md:min-h-[640px] w-full overflow-hidden md:rounded-2xl md:border md:border-outline-variant md:shadow-[0_4px_16px_rgba(20,33,90,0.06)] bg-surface-variant">
        <LiveMap
          center={userLocation}
          user={userLocation}
          markers={markers}
          satellite={satellite}
          fitToMarkers
          zoom={12}
          zones={showHotspots ? hotspots : undefined}
          boundaries={
            showBoundaries
              ? Object.entries(TOWN_BOUNDARIES)
                  .filter(([name]) => town === "All towns" || name === town)
                  .map(([name, rings]) => ({ name, rings }))
              : undefined
          }
          className="absolute inset-0 w-full h-full"
        />

        {/* Subtle top gradient for legibility */}
        <div
          className="pointer-events-none absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-black/15 to-transparent z-[400]"
          aria-hidden="true"
        />

        {/* Top Overlay: Slim Orange Heat Banner + Filter Chips */}
        <div className="relative z-[500] p-3 md:p-4 flex flex-col gap-2.5 pointer-events-none [&>*]:pointer-events-auto">
          <button
            type="button"
            onClick={onOpenHeat}
            className={`w-full flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-2xl ${bannerTone} shadow-[0_4px_16px_rgba(20,33,90,0.12)] hover:brightness-[0.98] active:scale-[0.99] transition-transform text-left`}
          >
            <div className="flex items-center gap-2 min-w-0">
              <Icon name="thermostat" className="text-[20px] shrink-0" />
              <span className="font-label font-semibold text-label-md tabular-nums">
                Feels like {heat.feelsLike} °C - {heat.headline}
                {nearestWater ? `. Nearest water ${nearestWater.distanceLabel}` : ""}
                {heat.simulated ? " (demo)" : ""}
              </span>
            </div>
            <span className="font-label font-semibold text-label-md underline shrink-0">View</span>
          </button>

          <div
            className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1"
            role="group"
            aria-label="Filter map pins"
          >
            {FILTER_OPTIONS.map((opt) => {
              const active = activeFilter === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onFilterChange(opt.id)}
                  className={`inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-full font-label font-semibold text-label-md shadow-sm transition-colors duration-150 shrink-0 whitespace-nowrap ${
                    active
                      ? "bg-navy text-on-navy"
                      : "bg-surface text-on-surface border border-outline-variant hover:bg-surface-variant"
                  }`}
                >
                  {opt.dotClass && (
                    <span className={`w-2.5 h-2.5 rounded-full ${opt.dotClass}`} aria-hidden="true" />
                  )}
                  <span>{opt.label}</span>
                  <span className={`rounded-full px-1.5 text-[11px] font-bold tabular-nums ${active ? "bg-white/20" : "bg-surface-variant"}`}>
                    {opt.id === "all" ? piles.length : opt.id === "open" ? openCount : opt.id === "claimed" ? claimedCount : cleanedCount}
                  </span>
                </button>
              );
            })}
            <label className="sr-only" htmlFor="town-filter">Filter by town</label>
            <select
              id="town-filter"
              value={town}
              onChange={(e) => setTown(e.target.value)}
              className="shrink-0 rounded-full border border-outline-variant bg-surface px-3 py-2 font-label font-semibold text-label-md text-navy shadow-sm"
            >
              <option>All towns</option>
              {TOWNS.map((t) => (
                <option key={t.name}>{t.name}</option>
              ))}
            </select>
            <button
              type="button"
              aria-pressed={showBoundaries}
              onClick={() => setShowBoundaries((v) => !v)}
              className={`shrink-0 inline-flex items-center gap-1.5 rounded-full border px-3 py-2 font-label font-semibold text-label-md shadow-sm ${
                showBoundaries ? "bg-navy text-on-navy border-navy" : "bg-surface text-navy border-outline-variant"
              }`}
            >
              <Icon name="map" className="text-[17px]" /> Town boundaries
            </button>
          </div>
        </div>

        {visiblePiles.length === 0 && (
          <div className="absolute inset-x-4 top-1/3 z-[500] mx-auto max-w-sm rounded-3xl bg-surface/95 backdrop-blur border border-outline-variant p-5 text-center shadow-[0_10px_32px_rgba(20,33,90,0.16)]">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-primary-container text-primary">
              <Icon name="eco" className="text-[26px]" />
            </div>
            <p className="font-headline font-semibold text-title-lg text-navy">
              {piles.length === 0 ? "No piles reported yet" : "Nothing under this filter"}
            </p>
            <p className="mt-1 font-body text-body-md text-on-surface-variant">
              {piles.length === 0
                ? "See garbage on your street? Be the first to pin it."
                : "Try the All filter to see every spot."}
            </p>
            {piles.length === 0 && (
              <button
                type="button"
                onClick={onOpenReport}
                className="mt-4 inline-flex min-h-[48px] items-center gap-2 rounded-full bg-primary px-5 font-label font-bold text-label-md text-on-primary"
              >
                <Icon name="add_a_photo" className="text-[20px]" /> Report the first pile
              </button>
            )}
          </div>
        )}

        {/* Map tools (right side) */}
        <div className="absolute right-3 top-[124px] md:top-[132px] z-[500] flex flex-col gap-2">
          <MapTool icon="satellite_alt" label="Satellite view" active={satellite} onClick={() => setSatellite((v) => !v)} />
          <MapTool icon="auto_awesome" label="AI hotspot forecast" active={showHotspots} onClick={() => setShowHotspots((v) => !v)} tone="red" />
          <MapTool icon="thermostat" label="Heat, water and shade" onClick={onOpenHeat} />
        </div>

        {/* Bottom Overlay: Small Legend Card + Floating Report Pile Button */}
        <div className="absolute bottom-4 left-3 right-14 md:left-4 md:right-16 z-[500] flex items-end justify-between gap-3 pointer-events-none [&>*]:pointer-events-auto">
          <div className="bg-surface/95 rounded-2xl p-3 border border-outline-variant shadow-[0_4px_16px_rgba(20,33,90,0.1)] flex flex-col gap-1.5">
            <div className="flex items-center gap-2">
              <span className="w-3 h-3 rounded-full bg-open-red shrink-0" aria-hidden="true" />
              <span className="font-label font-medium text-label-sm text-navy">Open pile</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-3 h-3 rounded-full bg-sun-yellow shrink-0" aria-hidden="true" />
              <span className="font-label font-medium text-label-sm text-navy">Claimed</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-3 h-3 rounded-full bg-primary shrink-0" aria-hidden="true" />
              <span className="font-label font-medium text-label-sm text-navy">Cleaned</span>
            </div>
          </div>

          <div className="flex flex-col items-end gap-2">
          <button
            type="button"
            onClick={onOpenPlan}
            className="inline-flex items-center justify-center gap-2 min-h-[48px] px-4 rounded-full bg-navy text-on-navy font-label font-semibold text-label-md shadow-[0_6px_20px_rgba(20,33,90,0.3)] whitespace-nowrap"
          >
            <Icon name="route" className="text-[20px]" />
            <span>Plan clean-up</span>
          </button>
          <button
            type="button"
            onClick={onOpenReport}
            className="inline-flex items-center justify-center gap-2 min-h-[56px] px-5 rounded-full bg-primary text-on-primary font-label font-semibold text-label-lg shadow-[0_6px_20px_rgba(14,124,58,0.35)] hover:opacity-95 active:scale-[0.98] transition-transform whitespace-nowrap"
          >
            <Icon name="photo_camera" className="text-[22px]" />
            <span>Report Pile</span>
          </button>
          </div>
        </div>

      </section>

      {/* Desktop Side Panel: Live Pile List & Summary */}
      <aside className="hidden lg:flex lg:col-span-4 flex-col gap-4">
        <div className="bg-surface rounded-2xl p-4 border border-outline-variant shadow-[0_4px_16px_rgba(20,33,90,0.06)]">
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-headline font-semibold text-title-lg text-navy">Karachi spots</h2>
            <span className="font-label text-label-sm text-on-surface-variant tabular-nums">
              {visiblePiles.length} shown
            </span>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <div className="rounded-xl bg-open-red-soft px-3 py-2 text-center">
              <p className="font-headline font-bold text-title-lg text-on-open-red-soft tabular-nums">
                {openCount}
              </p>
              <p className="font-label text-label-sm text-on-open-red-soft">Open</p>
            </div>
            <div className="rounded-xl bg-sun-yellow-soft px-3 py-2 text-center">
              <p className="font-headline font-bold text-title-lg text-on-sun-yellow-soft tabular-nums">
                {claimedCount}
              </p>
              <p className="font-label text-label-sm text-on-sun-yellow-soft">Claimed</p>
            </div>
            <div className="rounded-xl bg-primary-container px-3 py-2 text-center">
              <p className="font-headline font-bold text-title-lg text-primary tabular-nums">
                {cleanedCount}
              </p>
              <p className="font-label text-label-sm text-on-primary-container">Cleaned</p>
            </div>
          </div>
        </div>

        {hotspots.length > 0 && (
          <div className="bg-surface rounded-2xl p-4 border border-outline-variant shadow-[0_4px_16px_rgba(20,33,90,0.06)]">
            <div className="flex items-center gap-2 mb-2">
              <Icon name="auto_awesome" className="text-open-red text-[20px]" />
              <h2 className="font-headline font-semibold text-title-md text-navy">AI hotspot forecast</h2>
            </div>
            <ul className="flex flex-col gap-2">
              {hotspots.slice(0, 3).map((h) => (
                <li key={h.id} className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-title font-semibold text-title-md text-navy truncate">{h.area}</p>
                    <p className="font-body text-body-md text-on-surface-variant">
                      {h.reports} reports · {h.open} open · {h.label}
                    </p>
                  </div>
                  <span
                    className={`shrink-0 px-2.5 py-1 rounded-full font-label font-semibold text-label-sm tabular-nums ${
                      h.risk >= 60 ? "bg-open-red-soft text-on-open-red-soft" : "bg-heat-soft text-on-heat-soft"
                    }`}
                  >
                    {h.risk}%
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="flex flex-col gap-2.5 overflow-y-auto max-h-[500px] pr-0.5">
          {visiblePiles.map((pile) => {
            const statusStyle =
              pile.status === "open"
                ? "text-open-red-dark"
                : pile.status === "claimed"
                  ? "text-on-sun-yellow-soft"
                  : "text-primary";
            const statusLabel =
              pile.status === "open"
                ? `Open · Priority ${pile.priorityScore}/10`
                : pile.status === "claimed"
                  ? `Claimed by ${pile.claimedBy || "You"}`
                  : "Cleaned";

            return (
              <button
                key={pile.id}
                type="button"
                onClick={() => onSelectPile(pile)}
                className="w-full text-left bg-surface rounded-2xl p-3 border border-outline-variant shadow-[0_4px_16px_rgba(20,33,90,0.06)] flex items-center gap-3 hover:border-primary transition-colors"
              >
                <SafeImage
                  src={pile.photoUrl}
                  alt={pile.title}
                  fallbackIcon="delete"
                  className="w-16 h-16 rounded-xl object-cover shrink-0"
                />
                <div className="min-w-0 flex-1">
                  <p className="font-title font-semibold text-title-md text-navy truncate">
                    {pile.title}
                  </p>
                  <p className={`font-label font-medium text-label-sm mt-0.5 tabular-nums ${statusStyle}`}>
                    {statusLabel}
                  </p>
                  <p className="font-body text-body-md text-on-surface-variant tabular-nums">
                    {pile.size} · {pile.distanceLabel}
                  </p>
                </div>
                <Icon name="chevron_right" className="text-on-surface-variant text-[20px] shrink-0" />
              </button>
            );
          })}
          {visiblePiles.length === 0 && (
            <div className="bg-surface rounded-2xl p-6 border border-outline-variant text-center">
              <p className="font-title font-semibold text-title-md text-navy">No spots match</p>
              <p className="font-body text-body-md text-on-surface-variant mt-1">
                Try switching back to All pins.
              </p>
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}

function MapTool({ icon, label, active, onClick, tone }: { icon: string; label: string; active?: boolean; onClick: () => void; tone?: "red" }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      aria-label={label}
      title={label}
      className={`w-11 h-11 rounded-2xl flex items-center justify-center shadow-[0_4px_14px_rgba(20,33,90,0.18)] border transition-colors ${
        active ? (tone === "red" ? "bg-open-red text-white border-open-red" : "bg-navy text-on-navy border-navy") : "bg-surface text-navy border-outline-variant hover:bg-surface-variant"
      }`}
    >
      <Icon name={icon} className="text-[22px]" />
    </button>
  );
}
