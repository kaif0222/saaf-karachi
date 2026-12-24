import { useMemo, useState, type FormEvent } from "react";
import type { CoolingPoint, HeatFilter } from "../types";
import { Icon } from "../components/Icon";
import { LiveMap, type MapMarker } from "../components/LiveMap";
import { directionsUrl, type LatLng } from "../lib/geo";
import { setHeatSimulated, type HeatInfo } from "../lib/heat";
import { setCoolingPointStatus } from "../lib/db";

interface HeatModeScreenProps {
  coolingPoints: CoolingPoint[];
  onAddCoolingPoint: (point: Omit<CoolingPoint, "id">) => void;
  onNotify: (text: string, tone?: "info" | "success" | "error") => void;
  userLocation: LatLng;
  heat: HeatInfo;
}

export function HeatModeScreen({
  coolingPoints,
  onAddCoolingPoint,
  onNotify,
  userLocation,
  heat,
}: HeatModeScreenProps) {
  const [filter, setFilter] = useState<HeatFilter>("both");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [showAddForm, setShowAddForm] = useState(false);

  const [newName, setNewName] = useState("");
  const [newType, setNewType] = useState<"water" | "shade">("water");
  const [newDistance, setNewDistance] = useState("400 m");
  const [newNote, setNewNote] = useState("");

  const visiblePoints =
    filter === "both" ? coolingPoints : coolingPoints.filter((p) => p.type === filter);

  const markers = useMemo<MapMarker[]>(
    () =>
      visiblePoints.map((pt) => ({
        id: pt.id,
        lat: pt.lat,
        lng: pt.lng,
        size: 34,
        icon: pt.icon,
        highlight: selectedId === pt.id,
        colorClass: pt.type === "water" ? "bg-water-blue text-white" : "bg-shade-green text-navy",
        onClick: () => setSelectedId((cur) => (cur === pt.id ? null : pt.id)),
      })),
    [visiblePoints, selectedId]
  );

  const bannerGradient =
    heat.level === "normal"
      ? "from-shade-green to-primary"
      : heat.level === "caution"
        ? "from-sun-yellow to-heat-orange"
        : "from-heat-orange to-open-red";

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = newName.trim();
    if (!trimmed) {
      onNotify("Please enter a spot name.", "error");
      return;
    }

    onAddCoolingPoint({
      name: trimmed,
      type: newType,
      icon: newType === "water" ? "water_drop" : "park",
      distanceLabel: "",
      status: newType === "water" ? "Working" : undefined,
      lat: userLocation.lat,
      lng: userLocation.lng,
      mapX: 0,
      mapY: 0,
      directionsNote:
        newNote.trim() ||
        (newType === "water"
          ? "Community-verified public drinking water point."
          : "Shaded resting spot reported by local volunteers."),
    });

    setNewName("");
    setNewNote("");
    setNewDistance("400 m");
    setShowAddForm(false);
    setFilter("both");
    onNotify("Cooling point added to the map.", "success");
  };

  return (
    <div className="flex flex-col gap-4 max-w-[520px] md:max-w-none mx-auto w-full">
      {/* Extreme Heat Gradient Banner */}
      <section className={`rounded-2xl p-4 bg-gradient-to-r ${bannerGradient} shadow-[0_4px_16px_rgba(20,33,90,0.1)]`}>
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-full bg-surface text-open-red-dark flex items-center justify-center shrink-0 shadow-sm">
            <Icon name="thermostat" className="text-[28px]" />
          </div>
          <div className="bg-surface/95 rounded-xl px-3.5 py-2.5 flex-1">
            <p className="font-headline font-semibold text-title-lg text-open-red-dark tabular-nums">
              Feels like {heat.feelsLike} °C - {heat.headline}
            </p>
            <p className="font-body text-body-md text-navy">
              {heat.advice} Safest clean-up time: {heat.bestCleanTime}.
            </p>
          </div>
        </div>
        <label className="mt-3 flex items-center justify-end gap-2 text-white font-label font-semibold text-label-sm cursor-pointer select-none">
          <input
            type="checkbox"
            checked={heat.simulated}
            onChange={(e) => setHeatSimulated(e.target.checked)}
            className="w-4 h-4 accent-navy"
          />
          Simulate heatwave (demo)
        </label>
      </section>

      {/* Filter Toggle Chips */}
      <div className="flex items-center gap-2" role="group" aria-label="Filter cooling points">
        <button
          type="button"
          aria-pressed={filter === "water"}
          onClick={() => setFilter("water")}
          className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full font-label font-semibold text-label-md transition-colors ${
            filter === "water"
              ? "bg-navy text-on-navy shadow-sm"
              : "bg-surface text-navy border border-outline-variant hover:bg-surface-variant"
          }`}
        >
          <Icon
            name="water_drop"
            className={`text-[16px] ${filter === "water" ? "text-water-blue" : "text-water-blue"}`}
          />
          <span>Water</span>
        </button>

        <button
          type="button"
          aria-pressed={filter === "shade"}
          onClick={() => setFilter("shade")}
          className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full font-label font-semibold text-label-md transition-colors ${
            filter === "shade"
              ? "bg-navy text-on-navy shadow-sm"
              : "bg-surface text-navy border border-outline-variant hover:bg-surface-variant"
          }`}
        >
          <Icon
            name="park"
            className={`text-[16px] ${filter === "shade" ? "text-shade-green" : "text-primary"}`}
          />
          <span>Shade</span>
        </button>

        <button
          type="button"
          aria-pressed={filter === "both"}
          onClick={() => setFilter("both")}
          className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full font-label font-semibold text-label-md transition-colors ${
            filter === "both"
              ? "bg-navy text-on-navy shadow-sm"
              : "bg-surface text-navy border border-outline-variant hover:bg-surface-variant"
          }`}
        >
          <span>Both</span>
        </button>
      </div>

      {/* Responsive Split on Desktop: Map + Cooling Points List */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        <div className="lg:col-span-6 relative h-52 lg:h-[420px] rounded-2xl overflow-hidden border border-outline-variant shadow-[0_4px_16px_rgba(20,33,90,0.06)] bg-surface-variant">
          <LiveMap
            center={userLocation}
            user={userLocation}
            markers={markers}
            zoom={13}
            className="w-full h-full"
          />
        </div>

        <div className="lg:col-span-6 flex flex-col gap-3">
          <section className="flex flex-col gap-3" aria-label="Nearby water and shade points">
            {visiblePoints.map((pt) => {
              const isSelected = selectedId === pt.id;
              return (
                <article
                  key={pt.id}
                  onClick={() => setSelectedId(isSelected ? null : pt.id)}
                  className={`bg-surface text-on-surface rounded-2xl p-4 border shadow-[0_4px_16px_rgba(20,33,90,0.06)] transition-colors cursor-pointer ${
                    isSelected ? "border-primary" : "border-outline-variant hover:border-outline"
                  }`}
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${
                          pt.type === "water"
                            ? "bg-water-soft text-on-water-soft"
                            : "bg-shade-soft text-on-shade-soft"
                        }`}
                      >
                        <Icon name={pt.icon} className="text-[20px]" />
                      </div>
                      <div className="min-w-0">
                        <h3 className="font-title font-semibold text-title-md text-navy truncate">
                          {pt.name}
                        </h3>
                        <p className="font-body text-body-md text-on-surface-variant tabular-nums">
                          {pt.distanceLabel}
                          {pt.status && (
                            <>
                              {" · "}
                              <span className={pt.status === "Empty" ? "text-open-red-dark font-semibold" : "text-primary font-semibold"}>{pt.status}</span>
                            </>
                          )}
                        </p>
                      </div>
                    </div>

                    {pt.status !== "Empty" ? (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          window.open(directionsUrl(pt), "_blank", "noopener");
                        }}
                        className="inline-flex items-center gap-1 px-3.5 py-2 rounded-full bg-water-soft text-on-water-soft font-label font-semibold text-label-md shrink-0 hover:opacity-90"
                      >
                        <Icon name="directions" className="text-[16px]" />
                        <span>Directions</span>
                      </button>
                    ) : (
                      <Icon
                        name={isSelected ? "expand_less" : "chevron_right"}
                        className="text-on-surface-variant text-[20px] shrink-0"
                      />
                    )}
                  </div>

                  {isSelected && (
                    <div className="mt-3 pt-3 border-t border-outline-variant text-body-md text-on-surface-variant flex items-start gap-2">
                      <Icon name="directions_walk" className="text-[18px] text-primary shrink-0 mt-0.5" />
                      <span className="flex-1">{pt.directionsNote}</span>
                      {pt.type === "water" && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            const next = pt.status === "Empty" ? "Working" : "Empty";
                            setCoolingPointStatus(pt.id, next)
                              .then(() => onNotify(`Marked ${next.toLowerCase()}. Thanks!`, "success"))
                              .catch(() => onNotify("Could not update right now.", "error"));
                          }}
                          className="shrink-0 px-3 py-1.5 rounded-full border border-outline-variant font-label font-semibold text-label-sm text-navy hover:bg-surface-variant"
                        >
                          {pt.status === "Empty" ? "Mark working" : "Mark empty"}
                        </button>
                      )}
                    </div>
                  )}
                </article>
              );
            })}
          </section>

          {!showAddForm ? (
            <button
              type="button"
              onClick={() => setShowAddForm(true)}
              className="w-full inline-flex items-center justify-center gap-2 min-h-[56px] px-6 rounded-2xl bg-surface text-navy border border-outline-variant font-label font-semibold text-label-lg hover:bg-surface-variant transition-colors"
            >
              <span>+ Add water or shade point</span>
            </button>
          ) : (
            <form
              onSubmit={handleSubmit}
              className="bg-surface rounded-2xl p-4 border border-outline-variant shadow-[0_4px_16px_rgba(20,33,90,0.06)] flex flex-col gap-3"
            >
              <div className="flex items-center justify-between">
                <h3 className="font-title font-semibold text-title-md text-navy">
                  Add cooling point
                </h3>
                <button
                  type="button"
                  onClick={() => setShowAddForm(false)}
                  aria-label="Cancel adding point"
                  className="p-1 rounded-full text-on-surface-variant hover:bg-surface-variant"
                >
                  <Icon name="close" className="text-[20px]" />
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setNewType("water")}
                  className={`py-2.5 px-3 rounded-xl font-label font-semibold text-label-md border flex items-center justify-center gap-1.5 ${
                    newType === "water"
                      ? "bg-water-soft text-on-water-soft border-water-blue"
                      : "bg-surface text-navy border-outline-variant"
                  }`}
                >
                  <Icon name="water_drop" className="text-[18px]" />
                  <span>Water</span>
                </button>
                <button
                  type="button"
                  onClick={() => setNewType("shade")}
                  className={`py-2.5 px-3 rounded-xl font-label font-semibold text-label-md border flex items-center justify-center gap-1.5 ${
                    newType === "shade"
                      ? "bg-shade-soft text-on-shade-soft border-primary"
                      : "bg-surface text-navy border-outline-variant"
                  }`}
                >
                  <Icon name="park" className="text-[18px]" />
                  <span>Shade</span>
                </button>
              </div>

              <input
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="e.g., Sabeel outside Jamia Mosque"
                className="w-full rounded-xl bg-surface border border-outline-variant px-3.5 py-2.5 font-body text-body-md text-navy placeholder:text-on-surface-variant focus:outline-none focus:ring-2 focus:ring-primary focus:border-primary"
              />

              <div className="grid grid-cols-3 gap-2">
                <input
                  type="text"
                  value="At my location"
                  readOnly
                  aria-label="Point is saved at your current location"
                  className="col-span-1 rounded-xl bg-surface border border-outline-variant px-3 py-2.5 font-body text-body-md text-navy placeholder:text-on-surface-variant focus:outline-none focus:ring-2 focus:ring-primary"
                />
                <input
                  type="text"
                  value={newNote}
                  onChange={(e) => setNewNote(e.target.value)}
                  placeholder="Quick landmark note"
                  className="col-span-2 rounded-xl bg-surface border border-outline-variant px-3 py-2.5 font-body text-body-md text-navy placeholder:text-on-surface-variant focus:outline-none focus:ring-2 focus:ring-primary"
                />
              </div>

              <button
                type="submit"
                className="w-full min-h-[48px] rounded-xl bg-primary text-on-primary font-label font-semibold text-label-lg hover:opacity-95 transition-opacity"
              >
                Save cooling point
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
