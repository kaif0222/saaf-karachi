import { useRef, useState, type ChangeEvent, type PointerEvent } from "react";
import { KARACHI_REPORT_SPOTS, STITCH_IMAGES } from "../data/seedData";
import type { PileSize } from "../types";
import { Icon } from "../components/Icon";
import { SafeImage } from "../components/SafeImage";

export interface ReportDraft {
  photoUrl: string;
  size: PileSize;
  note: string;
  spotLabel: string;
  neighborhood: string;
  pinLabel: string;
  mapX: number;
  mapY: number;
}

interface ReportPileScreenProps {
  onSubmit: (draft: ReportDraft) => Promise<void>;
  isSubmitting: boolean;
  errorMessage: string | null;
  onClearError: () => void;
  onNotify: (text: string, tone?: "info" | "success" | "error") => void;
}

const PILE_SIZES: PileSize[] = ["Small", "Medium", "Large"];

export function ReportPileScreen({
  onSubmit,
  isSubmitting,
  errorMessage,
  onClearError,
  onNotify,
}: ReportPileScreenProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const mapRef = useRef<HTMLDivElement | null>(null);
  const draggingRef = useRef(false);

  const [photoUrl, setPhotoUrl] = useState(STITCH_IMAGES.gulshanPile);
  const [size, setSize] = useState<PileSize>("Medium");
  const [note, setNote] = useState("");
  const [spotIndex, setSpotIndex] = useState(0);
  const [pinPos, setPinPos] = useState({ x: 50, y: 50 });

  const activeSpot = KARACHI_REPORT_SPOTS[spotIndex];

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
        setPhotoUrl(reader.result);
        onClearError();
      }
    };
    reader.readAsDataURL(file);
  };

  const updatePinFromPointer = (e: PointerEvent<HTMLDivElement>) => {
    const el = mapRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const x = Math.min(90, Math.max(10, ((e.clientX - rect.left) / rect.width) * 100));
    const y = Math.min(86, Math.max(14, ((e.clientY - rect.top) / rect.height) * 100));
    setPinPos({ x, y });
  };

  const handlePointerDown = (e: PointerEvent<HTMLDivElement>) => {
    draggingRef.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);
    updatePinFromPointer(e);
  };

  const handlePointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current) return;
    updatePinFromPointer(e);
  };

  const handlePointerUp = () => {
    draggingRef.current = false;
  };

  const handleSubmit = async () => {
    onClearError();
    await onSubmit({
      photoUrl,
      size,
      note: note.trim(),
      spotLabel: activeSpot.label,
      neighborhood: activeSpot.neighborhood,
      pinLabel: activeSpot.pinLabel,
      mapX: Math.round(18 + (pinPos.x / 100) * 64),
      mapY: Math.round(24 + (pinPos.y / 100) * 52),
    });
  };

  return (
    <div className="flex flex-col gap-4 max-w-[520px] lg:max-w-none mx-auto w-full">
      <div className="flex items-center justify-between">
        <h2 className="font-headline font-semibold text-headline-md text-navy">Report Pile</h2>
        <span className="font-label font-medium text-label-sm text-primary bg-primary-container px-2.5 py-1 rounded-full">
          Step 1 of 1
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Left Column: Photo + Draggable Map Preview */}
        <div className="lg:col-span-6 flex flex-col gap-4">
          <div className="relative rounded-2xl overflow-hidden border border-outline-variant shadow-[0_4px_16px_rgba(20,33,90,0.06)] bg-surface">
            <SafeImage
              src={photoUrl}
              alt="Photo of roadside garbage pile in Karachi"
              fallbackIcon="photo_camera"
              fallbackLabel="Garbage pile photo"
              className="w-full h-48 lg:h-64 object-cover"
            />
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              onChange={handleFileChange}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-surface text-navy border border-outline-variant font-label font-semibold text-label-md shadow-md hover:bg-surface-variant transition-colors"
            >
              <Icon name="refresh" className="text-[18px]" />
              <span>Retake</span>
            </button>
          </div>

          <article className="bg-surface text-on-surface rounded-2xl overflow-hidden border border-outline-variant shadow-[0_4px_16px_rgba(20,33,90,0.06)] flex flex-col">
            <div
              ref={mapRef}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              role="application"
              aria-label="Drag pin to adjust location"
              className="relative h-28 lg:h-40 w-full overflow-hidden touch-none select-none cursor-crosshair bg-surface-variant"
            >
              <SafeImage
                src={STITCH_IMAGES.map}
                alt={`Map preview showing ${activeSpot.label}`}
                fallbackIcon="map"
                className="w-full h-full object-cover pointer-events-none"
              />
              <div
                style={{ top: `${pinPos.y}%`, left: `${pinPos.x}%` }}
                className="absolute -translate-x-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-open-red border-2 border-surface shadow-md flex items-center justify-center text-on-open-red-dark pointer-events-none"
              >
                <Icon name="location_on" className="text-[18px]" />
              </div>
              <span className="absolute top-2 right-2 px-2.5 py-1 rounded-full bg-surface/95 text-navy font-label font-medium text-label-sm border border-outline-variant shadow-sm pointer-events-none">
                Drag pin
              </span>
            </div>

            <div className="p-3.5 flex items-center justify-between gap-2.5">
              <div className="flex items-center gap-2.5 min-w-0">
                <Icon name="my_location" className="text-primary text-[20px] shrink-0" />
                <p className="font-title font-semibold text-title-md text-navy truncate">
                  {activeSpot.label} - Location detected
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSpotIndex((prev) => (prev + 1) % KARACHI_REPORT_SPOTS.length)}
                className="font-label font-semibold text-label-sm text-primary hover:underline shrink-0"
              >
                Change
              </button>
            </div>
          </article>
        </div>

        {/* Right Column: Size, Note & Submit */}
        <div className="lg:col-span-6 flex flex-col gap-4 bg-surface/0 lg:bg-surface lg:p-5 lg:rounded-2xl lg:border lg:border-outline-variant lg:shadow-[0_4px_16px_rgba(20,33,90,0.06)]">
          <section className="flex flex-col gap-2">
            <label className="font-title font-semibold text-title-md text-navy">Pile size</label>
            <div className="grid grid-cols-3 gap-2.5" role="group" aria-label="Select pile size">
              {PILE_SIZES.map((option) => {
                const active = size === option;
                return (
                  <button
                    key={option}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setSize(option)}
                    className={`py-3 px-3 rounded-xl font-label font-semibold text-label-md text-center border transition-colors ${
                      active
                        ? "bg-navy text-on-navy border-navy shadow-sm"
                        : "bg-surface text-navy border-outline-variant hover:bg-surface-variant"
                    }`}
                  >
                    {option}
                  </button>
                );
              })}
            </div>
          </section>

          <section className="flex flex-col gap-2">
            <label htmlFor="pile-note" className="font-title font-semibold text-title-md text-navy">
              Volunteer note (optional)
            </label>
            <textarea
              id="pile-note"
              rows={3}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Anything volunteers should know?"
              className="w-full rounded-xl bg-surface border border-outline-variant px-4 py-3 font-body text-body-md text-navy placeholder:text-on-surface-variant focus:outline-none focus:ring-2 focus:ring-primary focus:border-primary resize-none"
            />
          </section>

          {errorMessage && (
            <div
              role="alert"
              className="rounded-xl p-3.5 bg-open-red-soft border border-open-red text-on-open-red-soft flex items-start gap-2.5"
            >
              <Icon name="warning" className="text-[20px] shrink-0 mt-0.5" />
              <p className="font-body text-body-md flex-1">{errorMessage}</p>
            </div>
          )}

          <div className="flex flex-col items-center gap-2 pt-1">
            <button
              type="button"
              onClick={handleSubmit}
              disabled={isSubmitting}
              className="w-full inline-flex items-center justify-center gap-2 min-h-[56px] px-6 rounded-2xl bg-primary text-on-primary font-label font-semibold text-label-lg shadow-sm hover:opacity-95 active:scale-[0.99] transition-transform disabled:opacity-70 disabled:cursor-wait"
            >
              {isSubmitting ? (
                <>
                  <Icon name="progress_activity" className="text-[22px] animate-spin" />
                  <span>Scanning with Gemini...</span>
                </>
              ) : (
                <span>Submit Report</span>
              )}
            </button>
            <p className="font-body text-body-md text-on-surface-variant text-center">
              Takes 10 seconds. No sign-up needed.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
