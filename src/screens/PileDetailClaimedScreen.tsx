import { useRef, useState, type ChangeEvent } from "react";
import { STITCH_IMAGES } from "../data/seedData";
import type { WastePile } from "../types";
import { Icon } from "../components/Icon";
import { SafeImage } from "../components/SafeImage";

interface PileDetailClaimedScreenProps {
  pile: WastePile;
  isVerifying: boolean;
  errorMessage: string | null;
  onClearError: () => void;
  onMarkDone: (afterPhotoUrl: string) => Promise<void>;
  onReleaseClaim: () => void;
  onBack: () => void;
  onNotify: (text: string, tone?: "info" | "success" | "error") => void;
}

export function PileDetailClaimedScreen({
  pile,
  isVerifying,
  errorMessage,
  onClearError,
  onMarkDone,
  onReleaseClaim,
  onBack,
  onNotify,
}: PileDetailClaimedScreenProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [afterPhotoUrl, setAfterPhotoUrl] = useState<string>(pile.afterPhotoUrl || "");

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      onNotify("Please choose an image file.", "error");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setAfterPhotoUrl(reader.result);
        onClearError();
      }
    };
    reader.readAsDataURL(file);
  };

  const handleDoneClick = async () => {
    onClearError();
    const chosenPhoto = afterPhotoUrl || STITCH_IMAGES.cleanedAfter;
    if (!afterPhotoUrl) {
      setAfterPhotoUrl(chosenPhoto);
    }
    await onMarkDone(chosenPhoto);
  };

  return (
    <div className="flex flex-col gap-5 max-w-[520px] mx-auto w-full">
      <button
        type="button"
        onClick={onBack}
        className="self-start inline-flex items-center gap-1 font-label font-semibold text-label-md text-on-surface-variant hover:text-navy"
      >
        <Icon name="arrow_back" className="text-[18px]" />
        <span>Back to map</span>
      </button>

      {/* Yellow Badge + Title */}
      <div className="flex flex-col items-start gap-2.5">
        <span
          role="status"
          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-sun-yellow text-on-sun-yellow font-label font-semibold text-label-sm shadow-sm tabular-nums"
        >
          <Icon name="cleaning_services" className="text-[16px]" />
          <span>
            CLAIMED by {pile.claimedBy || "Ali"} - {pile.claimedAgo || "just now"}
          </span>
        </span>
        <h2 className="font-headline font-semibold text-headline-md text-navy">{pile.title}</h2>
      </div>

      {/* Progress Steps */}
      <article className="bg-surface text-on-surface rounded-2xl p-4 border border-outline-variant shadow-[0_4px_16px_rgba(20,33,90,0.06)]">
        <div className="grid grid-cols-3 items-center gap-2">
          <div className="flex flex-col items-center gap-1.5 text-center">
            <div className="w-8 h-8 rounded-full bg-primary text-on-primary flex items-center justify-center">
              <Icon name="check" className="text-[18px]" />
            </div>
            <span className="font-label font-medium text-label-sm text-primary">Reported</span>
          </div>

          <div className="flex flex-col items-center gap-1.5 text-center">
            <div className="w-8 h-8 rounded-full bg-sun-yellow text-on-sun-yellow ring-4 ring-sun-yellow-soft flex items-center justify-center">
              <Icon name="pending" className="text-[18px]" />
            </div>
            <span className="font-label font-medium text-label-sm text-navy">Claimed</span>
          </div>

          <div className="flex flex-col items-center gap-1.5 text-center">
            <div className="w-8 h-8 rounded-full bg-surface-variant text-on-surface-variant border border-outline-variant flex items-center justify-center">
              <Icon name="verified" className="text-[18px]" />
            </div>
            <span className="font-label font-medium text-label-sm text-on-surface-variant">
              Cleaned
            </span>
          </div>
        </div>
      </article>

      {/* Before / After Upload Proof */}
      <section className="flex flex-col gap-2">
        <div className="flex items-center justify-between">
          <h3 className="font-title font-semibold text-title-md text-navy">Clean-up proof</h3>
          {!afterPhotoUrl && (
            <button
              type="button"
              onClick={() => setAfterPhotoUrl(STITCH_IMAGES.cleanedAfter)}
              className="font-label font-medium text-label-sm text-primary hover:underline"
            >
              Use sample photo
            </button>
          )}
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          onChange={handleFileChange}
          className="hidden"
        />

        <div className="grid grid-cols-2 gap-3 items-stretch">
          <div className="rounded-2xl overflow-hidden border border-outline-variant bg-surface flex flex-col">
            <div className="relative flex-1 min-h-[160px]">
              <SafeImage
                src={pile.photoUrl}
                alt={`Before photo of garbage pile at ${pile.title}`}
                fallbackIcon="delete"
                className="w-full h-full object-cover"
              />
              <span className="absolute top-2 left-2 px-2 py-0.5 rounded-full bg-navy text-on-navy font-label font-medium text-label-sm">
                Before
              </span>
            </div>
          </div>

          {afterPhotoUrl ? (
            <div className="relative rounded-2xl overflow-hidden border border-primary bg-surface min-h-[160px]">
              <SafeImage
                src={afterPhotoUrl}
                alt="Uploaded after clean-up photo"
                fallbackIcon="photo_camera"
                className="w-full h-full object-cover"
              />
              <span className="absolute top-2 left-2 px-2 py-0.5 rounded-full bg-primary-container text-on-primary-container font-label font-medium text-label-sm">
                After
              </span>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="absolute bottom-2 right-2 px-2.5 py-1 rounded-full bg-surface/95 text-navy border border-outline-variant font-label font-semibold text-label-sm shadow-sm hover:bg-surface-variant"
              >
                Change
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="min-h-[160px] rounded-2xl border-2 border-dashed border-primary bg-primary-container/40 p-3 flex flex-col items-center justify-center gap-2 text-center hover:bg-primary-container/70 transition-colors"
            >
              <div className="w-11 h-11 rounded-full bg-surface text-primary flex items-center justify-center shadow-sm">
                <Icon name="photo_camera" className="text-[24px]" />
              </div>
              <span className="font-label font-semibold text-label-md text-navy">
                Upload after-photo
              </span>
            </button>
          )}
        </div>
      </section>

      {/* Safety Reminder */}
      <div className="rounded-2xl p-3.5 bg-surface border border-outline-variant flex items-center gap-3">
        <Icon name="water_drop" className="text-water-blue text-[22px] shrink-0" />
        <p className="font-body text-body-md text-on-surface-variant tabular-nums text-balance">
          Stay hydrated: {pile.nearestWaterName} is {pile.nearestWaterDist} away.
        </p>
      </div>

      {errorMessage && (
        <div
          role="alert"
          className="rounded-xl p-3.5 bg-open-red-soft border border-open-red text-on-open-red-soft flex items-start gap-2.5"
        >
          <Icon name="warning" className="text-[20px] shrink-0 mt-0.5" />
          <p className="font-body text-body-md flex-1">{errorMessage}</p>
        </div>
      )}

      {/* Actions */}
      <div className="flex flex-col items-center gap-3 pt-1">
        <button
          type="button"
          onClick={handleDoneClick}
          disabled={isVerifying}
          className="w-full inline-flex items-center justify-center gap-2 min-h-[56px] px-6 rounded-2xl bg-primary text-on-primary font-label font-semibold text-label-lg shadow-sm hover:opacity-95 active:scale-[0.99] transition-transform disabled:opacity-70 disabled:cursor-wait"
        >
          {isVerifying ? (
            <>
              <Icon name="progress_activity" className="text-[22px] animate-spin" />
              <span>Verifying with Gemini...</span>
            </>
          ) : (
            <>
              <Icon name="check_circle" className="text-[20px]" />
              <span>Mark as Done</span>
            </>
          )}
        </button>

        <button
          type="button"
          onClick={onReleaseClaim}
          disabled={isVerifying}
          className="font-label font-semibold text-label-md text-on-surface-variant underline hover:text-navy py-1"
        >
          Release claim
        </button>
      </div>
    </div>
  );
}
