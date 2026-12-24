import type { WastePile } from "../types";
import { Icon } from "../components/Icon";
import { SafeImage } from "../components/SafeImage";

interface PileDetailOpenScreenProps {
  pile: WastePile;
  onClaim: () => void;
  onShare: (pile: WastePile) => void;
  onBack: () => void;
}

export function PileDetailOpenScreen({
  pile,
  onClaim,
  onShare,
  onBack,
}: PileDetailOpenScreenProps) {
  return (
    <div className="flex flex-col gap-4 max-w-[520px] lg:max-w-none mx-auto w-full">
      <button
        type="button"
        onClick={onBack}
        className="self-start inline-flex items-center gap-1 font-label font-semibold text-label-md text-on-surface-variant hover:text-navy"
      >
        <Icon name="arrow_back" className="text-[18px]" />
        <span>Back to map</span>
      </button>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        {/* Photo & Badge */}
        <div className="lg:col-span-6 relative rounded-2xl overflow-hidden border border-outline-variant shadow-[0_4px_16px_rgba(20,33,90,0.06)] bg-surface min-h-[210px] lg:min-h-[380px]">
          <SafeImage
            src={pile.photoUrl}
            alt={`Open garbage pile at ${pile.title}`}
            fallbackIcon="delete"
            fallbackLabel={pile.title}
            className="w-full h-52 lg:h-full object-cover"
          />
          <span
            role="status"
            className="absolute top-3 left-3 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-open-red-dark text-on-open-red-dark font-label font-semibold text-label-sm shadow-md tabular-nums"
          >
            OPEN - reported {pile.reportedAgo}
          </span>
        </div>

        {/* Details & Actions */}
        <div className="lg:col-span-6 flex flex-col gap-4">
          <section className="flex flex-col gap-2.5">
            <div className="flex items-start gap-2">
              <Icon name="location_on" className="text-open-red text-[22px] shrink-0 mt-0.5" />
              <h2 className="font-headline font-semibold text-headline-md text-navy tabular-nums text-balance">
                {pile.title} - {pile.distanceLabel}
              </h2>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-surface border border-outline-variant text-navy font-label font-semibold text-label-md">
                {pile.size}
              </span>
              <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-open-red-soft text-on-open-red-soft font-label font-semibold text-label-md tabular-nums">
                Priority {pile.priorityScore}/10
              </span>
            </div>
          </section>

          <article className="bg-surface text-on-surface rounded-2xl p-4 border border-outline-variant shadow-[0_4px_16px_rgba(20,33,90,0.06)] flex flex-col gap-3">
            <header className="flex items-center justify-between">
              <h3 className="font-title font-semibold text-title-md text-navy">
                Recyclables detected
              </h3>
              <Icon name="auto_awesome" className="text-primary text-[20px]" />
            </header>
            <div className="flex flex-wrap gap-2">
              {pile.recyclables.map((item, idx) => (
                <span
                  key={`${item.label}-${idx}`}
                  className="inline-flex items-center px-3 py-1.5 rounded-full bg-primary-container text-on-primary-container font-label font-semibold text-label-md tabular-nums"
                >
                  {item.label} x{item.count}
                </span>
              ))}
              {pile.hazards.map((hazard, idx) => (
                <span
                  key={`${hazard}-${idx}`}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-open-red-soft text-on-open-red-soft font-label font-semibold text-label-md"
                >
                  <Icon name="warning" className="text-[15px]" />
                  <span>{hazard}</span>
                </span>
              ))}
            </div>
          </article>

          <article className="rounded-2xl p-4 bg-heat-soft border border-heat-orange flex items-start gap-3">
            <Icon name="wb_sunny" className="text-on-heat-soft text-[24px] shrink-0 mt-0.5" />
            <div className="flex flex-col gap-1">
              <h3 className="font-title font-semibold text-title-md text-on-heat-soft">
                Heat-safe timing
              </h3>
              <p className="font-body text-body-md text-on-heat-soft tabular-nums">
                Feels like {pile.heatFeelsLike} °C now. Best time to clean: {pile.bestCleanTime}.
                Water point {pile.nearestWaterDist} from this spot.
              </p>
            </div>
          </article>

          <div className="flex flex-col items-center gap-2.5 pt-1 mt-auto">
            <button
              type="button"
              onClick={onClaim}
              className="w-full inline-flex items-center justify-center gap-2 min-h-[56px] px-6 rounded-2xl bg-sun-yellow text-on-sun-yellow font-label font-semibold text-label-lg shadow-sm hover:opacity-95 active:scale-[0.99] transition-transform"
            >
              <Icon name="volunteer_activism" className="text-[20px]" />
              <span>Claim this Clean-up</span>
            </button>
            <p className="font-label font-medium text-label-sm text-on-surface-variant tabular-nums">
              You&apos;ll have 24 hours to finish
            </p>
            <button
              type="button"
              onClick={() => onShare(pile)}
              className="w-full inline-flex items-center justify-center gap-2 min-h-[56px] px-6 rounded-2xl bg-surface text-navy border border-outline-variant font-label font-semibold text-label-lg hover:bg-surface-variant transition-colors"
            >
              <Icon name="share" className="text-[20px]" />
              <span>Share to WhatsApp</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
