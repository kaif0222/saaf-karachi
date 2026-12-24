import { STITCH_IMAGES } from "../data/seedData";
import type { WastePile } from "../types";
import { Icon } from "../components/Icon";
import { SafeImage } from "../components/SafeImage";

interface CleanupDoneScreenProps {
  pile: WastePile;
  userRank: number;
  onShare: (pile: WastePile) => void;
  onFindNext: () => void;
}

export function CleanupDoneScreen({
  pile,
  userRank,
  onShare,
  onFindNext,
}: CleanupDoneScreenProps) {
  const volunteerName = pile.claimedBy || "Ali";
  const verificationSummary = pile.verification?.summary || "Looks clean - 92% confident";
  const verificationDetail = pile.verification?.detail || "Verified by photo comparison";
  const isClean = pile.verification?.looksClean ?? true;

  return (
    <div className="flex flex-col gap-4 max-w-[480px] mx-auto w-full relative overflow-hidden">
      {/* Confetti & Green Check Hero */}
      <section className="relative flex flex-col items-center text-center gap-2 pt-3 pb-1">
        <span
          className="absolute top-2 left-8 w-2.5 h-2.5 rounded-full bg-sun-yellow"
          aria-hidden="true"
        />
        <span
          className="absolute top-6 right-10 w-2 h-2 rounded-full bg-water-blue"
          aria-hidden="true"
        />
        <span
          className="absolute top-1 right-20 w-3 h-1.5 rounded-full bg-primary rotate-45"
          aria-hidden="true"
        />
        <span
          className="absolute top-12 left-14 w-2 h-2 rounded-full bg-heat-orange"
          aria-hidden="true"
        />
        <span
          className="absolute top-10 right-6 w-2.5 h-1.5 rounded-full bg-sun-yellow -rotate-12"
          aria-hidden="true"
        />

        <div className="w-16 h-16 rounded-full bg-primary text-on-primary flex items-center justify-center shadow-md">
          <Icon name="check_circle" filled className="text-[36px]" />
        </div>
        <h2 className="font-headline font-bold text-headline-lg text-navy text-balance">
          Spot cleaned! Shukriya, {volunteerName}
        </h2>
      </section>

      {/* Before and After Photos Side by Side */}
      <div className="grid grid-cols-2 gap-3">
        <div className="relative rounded-2xl overflow-hidden border border-outline-variant bg-surface">
          <SafeImage
            src={pile.photoUrl}
            alt="Before clean-up photo"
            fallbackIcon="delete"
            className="w-full h-36 sm:h-44 object-cover"
          />
          <span className="absolute bottom-2 left-2 px-2.5 py-0.5 rounded-full bg-navy text-on-navy font-label font-medium text-label-sm">
            Before
          </span>
        </div>
        <div className="relative rounded-2xl overflow-hidden border border-primary bg-surface">
          <SafeImage
            src={pile.afterPhotoUrl || STITCH_IMAGES.cleanedAfter}
            alt="After clean-up photo showing clean street"
            fallbackIcon="check_circle"
            className="w-full h-36 sm:h-44 object-cover"
          />
          <span className="absolute bottom-2 left-2 px-2.5 py-0.5 rounded-full bg-primary-container text-on-primary-container font-label font-medium text-label-sm">
            After
          </span>
        </div>
      </div>

      {/* Gemini Check Card */}
      <article className="bg-surface text-on-surface rounded-2xl p-4 border border-outline-variant shadow-[0_4px_16px_rgba(20,33,90,0.06)] flex items-center gap-3">
        <div
          className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${
            isClean
              ? "bg-primary-container text-primary"
              : "bg-sun-yellow-soft text-on-sun-yellow-soft"
          }`}
        >
          <Icon name="auto_awesome" className="text-[22px]" />
        </div>
        <div className="min-w-0">
          <h3 className="font-title font-semibold text-title-md text-navy tabular-nums">
            Gemini check: {verificationSummary}
          </h3>
          <p className="font-body text-body-md text-on-surface-variant">{verificationDetail}</p>
        </div>
      </article>

      {/* Stats Row */}
      <div className="grid grid-cols-3 gap-2.5 items-stretch">
        <div className="bg-surface rounded-2xl p-3 border border-outline-variant shadow-[0_4px_16px_rgba(20,33,90,0.06)] flex flex-col items-center justify-center text-center gap-1">
          <span className="font-title font-semibold text-title-md text-primary tabular-nums">
            +1 clean-up
          </span>
          <span className="font-label font-medium text-label-sm text-on-surface-variant">
            Completed
          </span>
        </div>
        <div className="bg-surface rounded-2xl p-3 border border-outline-variant shadow-[0_4px_16px_rgba(20,33,90,0.06)] flex flex-col items-center justify-center text-center gap-1">
          <span className="font-title font-semibold text-title-md text-navy tabular-nums">
            ~{pile.estimatedKg} kg
          </span>
          <span className="font-label font-medium text-label-sm text-on-surface-variant">
            removed
          </span>
        </div>
        <div className="bg-surface rounded-2xl p-3 border border-outline-variant shadow-[0_4px_16px_rgba(20,33,90,0.06)] flex flex-col items-center justify-center text-center gap-1">
          <span className="font-title font-semibold text-title-md text-navy tabular-nums">
            Rank #{userRank}
          </span>
          <span className="font-label font-medium text-label-sm text-on-surface-variant">
            this week
          </span>
        </div>
      </div>

      {/* Action Buttons */}
      <div className="flex flex-col gap-3 pt-1">
        <button
          type="button"
          onClick={() => onShare(pile)}
          className="w-full inline-flex items-center justify-center gap-2 min-h-[56px] px-6 rounded-2xl bg-surface text-navy border border-outline-variant font-label font-semibold text-label-lg hover:bg-surface-variant transition-colors"
        >
          <Icon name="share" className="text-[20px]" />
          <span>Share</span>
        </button>
        <button
          type="button"
          onClick={onFindNext}
          className="w-full inline-flex items-center justify-center gap-2 min-h-[56px] px-6 rounded-2xl bg-primary text-on-primary font-label font-semibold text-label-lg shadow-sm hover:opacity-95 active:scale-[0.99] transition-transform"
        >
          <Icon name="explore" className="text-[20px]" />
          <span>Find next pile nearby</span>
        </button>
      </div>
    </div>
  );
}
