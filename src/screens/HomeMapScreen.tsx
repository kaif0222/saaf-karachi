import { STITCH_IMAGES } from "../data/seedData";
import type { CoolingPoint, MapFilter, WastePile } from "../types";
import { Icon } from "../components/Icon";
import { SafeImage } from "../components/SafeImage";

interface HomeMapScreenProps {
  piles: WastePile[];
  coolingPoints: CoolingPoint[];
  activeFilter: MapFilter;
  onFilterChange: (filter: MapFilter) => void;
  onSelectPile: (pile: WastePile) => void;
  onOpenReport: () => void;
  onOpenHeat: () => void;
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
  activeFilter,
  onFilterChange,
  onSelectPile,
  onOpenReport,
  onOpenHeat,
}: HomeMapScreenProps) {
  const visiblePiles =
    activeFilter === "all" ? piles : piles.filter((p) => p.status === activeFilter);

  const openCount = piles.filter((p) => p.status === "open").length;
  const claimedCount = piles.filter((p) => p.status === "claimed").length;
  const cleanedCount = piles.filter((p) => p.status === "cleaned").length;

  const waterPin = coolingPoints.find((c) => c.type === "water");
  const shadePin = coolingPoints.find((c) => c.type === "shade");

  return (
    <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-0 lg:gap-5 items-stretch">
      {/* Main Interactive Map Canvas */}
      <section className="lg:col-span-8 relative flex flex-col min-h-[calc(100vh-128px)] md:min-h-[640px] w-full overflow-hidden md:rounded-2xl md:border md:border-outline-variant md:shadow-[0_4px_16px_rgba(20,33,90,0.06)] bg-surface-variant">
        <SafeImage
          src={STITCH_IMAGES.map}
          alt="Karachi street map showing community waste and heat pins"
          fallbackIcon="map"
          fallbackLabel="Karachi street map"
          className="absolute inset-0 w-full h-full object-cover"
        />

        {/* Subtle top gradient for legibility */}
        <div
          className="pointer-events-none absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-black/15 to-transparent"
          aria-hidden="true"
        />

        {/* Top Overlay: Slim Orange Heat Banner + Filter Chips */}
        <div className="relative z-20 p-3 md:p-4 flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onOpenHeat}
            className="w-full flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-2xl bg-heat-orange text-navy shadow-[0_4px_16px_rgba(20,33,90,0.12)] hover:brightness-[0.98] active:scale-[0.99] transition-transform text-left"
          >
            <div className="flex items-center gap-2 min-w-0">
              <Icon name="thermostat" className="text-[20px] shrink-0" />
              <span className="font-label font-semibold text-label-md tabular-nums">
                Feels like 41 °C - Heat warning. Nearest water 300 m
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
                </button>
              );
            })}
          </div>
        </div>

        {/* Map Pins Layer */}
        <div className="absolute inset-0 z-10 pointer-events-none">
          {visiblePiles.map((pile) => {
            const pinColor =
              pile.status === "open"
                ? "bg-open-red text-on-open-red-dark"
                : pile.status === "claimed"
                  ? "bg-sun-yellow text-on-sun-yellow"
                  : "bg-primary text-on-primary";
            const pinIcon =
              pile.status === "open"
                ? "delete"
                : pile.status === "claimed"
                  ? "cleaning_services"
                  : "check_circle";

            return (
              <button
                key={pile.id}
                type="button"
                onClick={() => onSelectPile(pile)}
                style={{ top: `${pile.mapY}%`, left: `${pile.mapX}%` }}
                aria-label={`${pile.status} garbage pile at ${pile.title}`}
                className="pointer-events-auto absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center group focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy rounded-full"
              >
                <div
                  className={`w-10 h-10 rounded-full border-2 border-surface shadow-md flex items-center justify-center transition-transform duration-150 group-hover:scale-110 group-active:scale-95 ${pinColor}`}
                >
                  <Icon name={pinIcon} className="text-[20px]" />
                </div>
                <span className="mt-1 px-2 py-0.5 rounded-full bg-surface text-navy font-label font-medium text-label-sm shadow-sm border border-outline-variant whitespace-nowrap">
                  {pile.pinLabel}
                </span>
              </button>
            );
          })}

          {waterPin && (
            <button
              type="button"
              onClick={onOpenHeat}
              style={{ top: "29%", left: "76%" }}
              aria-label={`Water point ${waterPin.name}`}
              className="pointer-events-auto absolute -translate-x-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-water-blue border-2 border-surface shadow-md flex items-center justify-center text-on-primary hover:scale-110 transition-transform"
            >
              <Icon name="water_drop" className="text-[18px]" />
            </button>
          )}

          {shadePin && (
            <button
              type="button"
              onClick={onOpenHeat}
              style={{ top: "69%", left: "74%" }}
              aria-label={`Shade point ${shadePin.name}`}
              className="pointer-events-auto absolute -translate-x-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-shade-green border-2 border-surface shadow-md flex items-center justify-center text-navy hover:scale-110 transition-transform"
            >
              <Icon name="park" className="text-[18px]" />
            </button>
          )}
        </div>

        {/* Bottom Overlay: Small Legend Card + Floating Report Pile Button */}
        <div className="absolute bottom-4 left-3 right-3 md:left-4 md:right-4 z-20 flex items-end justify-between gap-3">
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

          <button
            type="button"
            onClick={onOpenReport}
            className="inline-flex items-center justify-center gap-2 min-h-[56px] px-5 rounded-full bg-primary text-on-primary font-label font-semibold text-label-lg shadow-[0_6px_20px_rgba(14,124,58,0.35)] hover:opacity-95 active:scale-[0.98] transition-transform whitespace-nowrap"
          >
            <Icon name="photo_camera" className="text-[22px]" />
            <span>Report Pile</span>
          </button>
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
