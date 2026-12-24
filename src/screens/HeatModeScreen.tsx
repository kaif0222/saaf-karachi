import { useState, type FormEvent } from "react";
import { STITCH_IMAGES } from "../data/seedData";
import type { CoolingPoint, HeatFilter } from "../types";
import { Icon } from "../components/Icon";
import { SafeImage } from "../components/SafeImage";

interface HeatModeScreenProps {
  coolingPoints: CoolingPoint[];
  onAddCoolingPoint: (point: Omit<CoolingPoint, "id">) => void;
  onNotify: (text: string, tone?: "info" | "success" | "error") => void;
}

export function HeatModeScreen({
  coolingPoints,
  onAddCoolingPoint,
  onNotify,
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
      distanceLabel: newDistance.trim() || "400 m",
      status: newType === "water" ? "Working" : undefined,
      mapX: 30 + Math.floor(Math.random() * 44),
      mapY: 22 + Math.floor(Math.random() * 52),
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
      <section className="rounded-2xl p-4 bg-gradient-to-r from-heat-orange to-open-red shadow-[0_4px_16px_rgba(20,33,90,0.1)]">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-full bg-surface text-open-red-dark flex items-center justify-center shrink-0 shadow-sm">
            <Icon name="thermostat" className="text-[28px]" />
          </div>
          <div className="bg-surface/95 rounded-xl px-3.5 py-2.5 flex-1">
            <p className="font-headline font-semibold text-title-lg text-open-red-dark tabular-nums">
              Feels like 44 °C - Extreme heat
            </p>
            <p className="font-body text-body-md text-navy">Get to shade and drink water.</p>
          </div>
        </div>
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
          <SafeImage
            src={STITCH_IMAGES.map}
            alt="Karachi map showing nearby water and shade points"
            fallbackIcon="map"
            fallbackLabel="Cooling map"
            className="w-full h-full object-cover"
          />

          {/* User Blue Location Dot */}
          <div
            className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 flex items-center justify-center pointer-events-none"
            aria-label="Your location"
          >
            <span className="w-8 h-8 rounded-full bg-water-soft opacity-80" />
            <span className="absolute w-3.5 h-3.5 rounded-full bg-water-blue border-2 border-surface shadow-sm" />
          </div>

          {visiblePoints.map((pt) => {
            const isSelected = selectedId === pt.id;
            return (
              <button
                key={pt.id}
                type="button"
                onClick={() => setSelectedId(isSelected ? null : pt.id)}
                style={{ top: `${pt.mapY}%`, left: `${pt.mapX}%` }}
                aria-label={pt.name}
                className={`absolute -translate-x-1/2 -translate-y-1/2 w-9 h-9 rounded-full border-2 border-surface shadow-md flex items-center justify-center transition-transform ${
                  pt.type === "water"
                    ? "bg-water-blue text-on-primary"
                    : "bg-shade-green text-navy"
                } ${isSelected ? "scale-125 ring-4 ring-navy/25" : "hover:scale-110"}`}
              >
                <Icon name={pt.icon} className="text-[18px]" />
              </button>
            );
          })}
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
                              <span className="text-primary font-semibold">{pt.status}</span>
                            </>
                          )}
                        </p>
                      </div>
                    </div>

                    {pt.type === "water" && pt.status === "Working" ? (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedId(isSelected ? null : pt.id);
                          onNotify(`Walking route to ${pt.name} (${pt.distanceLabel})`, "info");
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
                      <span>{pt.directionsNote}</span>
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
                  value={newDistance}
                  onChange={(e) => setNewDistance(e.target.value)}
                  placeholder="400 m"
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
