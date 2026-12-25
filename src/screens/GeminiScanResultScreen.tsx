import type { WastePile } from "../types";
import { Icon } from "../components/Icon";
import { scrapValuePkr } from "../lib/value";

interface GeminiScanResultScreenProps {
  pile: WastePile;
  onViewOnMap: () => void;
  onReportAnother: () => void;
}

export function GeminiScanResultScreen({
  pile,
  onViewOnMap,
  onReportAnother,
}: GeminiScanResultScreenProps) {
  return (
    <div className="flex flex-col gap-4 max-w-[460px] mx-auto w-full pt-2">
      {/* Success Check Header */}
      <section className="flex flex-col items-center text-center gap-2">
        <div className="w-16 h-16 rounded-full bg-primary-container text-primary flex items-center justify-center">
          <Icon name="check_circle" filled className="text-[36px]" />
        </div>
        <h2 className="font-headline font-bold text-headline-lg text-navy">Report submitted!</h2>
        <p className="font-body text-body-md text-on-surface-variant text-balance">
          Pinned to {pile.title} for nearby volunteers.
        </p>
      </section>

      {/* Gemini Found Recyclables Card */}
      <article className="bg-surface text-on-surface rounded-2xl p-4 border border-outline-variant shadow-[0_4px_16px_rgba(20,33,90,0.06)] flex flex-col gap-4">
        <header className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Icon name="auto_awesome" className="text-primary text-[22px]" />
            <h3 className="font-title font-semibold text-title-lg text-navy">
              Gemini found recyclables
            </h3>
          </div>
        </header>

        <div className="flex flex-wrap gap-2">
          {pile.recyclables.map((item, idx) => (
            <span
              key={`${item.label}-${idx}`}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-primary-container text-on-primary-container font-label font-semibold text-label-md tabular-nums"
            >
              {item.label} x{item.count}
            </span>
          ))}
          {pile.hazards.map((hazard, idx) => (
            <span
              key={`${hazard}-${idx}`}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-open-red-soft text-on-open-red-soft font-label font-semibold text-label-md"
            >
              <Icon name="warning" className="text-[16px]" />
              <span>{hazard}</span>
            </span>
          ))}
        </div>

        <div className="flex items-center justify-between p-3 rounded-xl bg-surface-variant">
          <span className="font-body text-body-md text-on-surface-variant">
            Priority and size
          </span>
          <span className="font-title font-semibold text-title-md text-primary tabular-nums">
            {pile.priorityScore}/10 · ~{pile.estimatedKg} kg
          </span>
        </div>
        <div className="flex items-center justify-between p-3 rounded-xl bg-primary-container">
          <span className="font-body text-body-md text-on-primary-container">Recyclables scrap value (est.)</span>
          <span className="font-title font-bold text-title-md text-primary tabular-nums">Rs {scrapValuePkr(pile.recyclables)}</span>
        </div>
      </article>

      {/* Yellow Tip Box */}
      <div className="rounded-2xl p-4 bg-sun-yellow-soft border border-sun-yellow flex items-start gap-3">
        <Icon name="lightbulb" className="text-on-sun-yellow-soft text-[22px] shrink-0 mt-0.5" />
        <p className="font-body text-body-md text-on-sun-yellow-soft">{pile.tip}</p>
      </div>

      {/* Action Buttons */}
      <div className="flex flex-col gap-3 pt-1">
        <button
          type="button"
          onClick={onViewOnMap}
          className="w-full inline-flex items-center justify-center gap-2 min-h-[56px] px-6 rounded-2xl bg-primary text-on-primary font-label font-semibold text-label-lg shadow-sm hover:opacity-95 active:scale-[0.99] transition-transform"
        >
          <Icon name="map" className="text-[20px]" />
          <span>View on Map</span>
        </button>
        <button
          type="button"
          onClick={onReportAnother}
          className="w-full inline-flex items-center justify-center gap-2 min-h-[56px] px-6 rounded-2xl bg-surface text-navy border border-outline-variant font-label font-semibold text-label-lg hover:bg-surface-variant transition-colors"
        >
          <Icon name="photo_camera" className="text-[20px]" />
          <span>Report Another</span>
        </button>
      </div>
    </div>
  );
}
