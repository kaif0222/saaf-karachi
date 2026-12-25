import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { STITCH_IMAGES } from "../data/seedData";
import type { PileSize } from "../types";
import { Icon } from "../components/Icon";
import { SafeImage } from "../components/SafeImage";
import { LiveMap } from "../components/LiveMap";
import { distanceMeters, formatDistance, reverseGeocode, type LatLng } from "../lib/geo";
import { useApp } from "../lib/appContext";
import { Link } from "react-router-dom";

export interface ReportDraft {
  photoUrl: string;
  size: PileSize;
  note: string;
  spotLabel: string;
  neighborhood: string;
  pinLabel: string;
  lat: number;
  lng: number;
}

interface ReportPileScreenProps {
  onSubmit: (draft: ReportDraft) => Promise<void>;
  isSubmitting: boolean;
  errorMessage: string | null;
  onClearError: () => void;
  onNotify: (text: string, tone?: "info" | "success" | "error") => void;
  userLocation: LatLng;
  hasGps: boolean;
}

const PILE_SIZES: PileSize[] = ["Small", "Medium", "Large"];

export function ReportPileScreen({
  onSubmit,
  isSubmitting,
  errorMessage,
  onClearError,
  onNotify,
  userLocation,
  hasGps,
}: ReportPileScreenProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [photoUrl, setPhotoUrl] = useState("");
  const [size, setSize] = useState<PileSize>("Medium");
  const [note, setNote] = useState("");
  const [pos, setPos] = useState<LatLng>(userLocation);
  const [movedByUser, setMovedByUser] = useState(false);
  const [place, setPlace] = useState({ label: "Finding location...", neighborhood: "Karachi" });
  const [listening, setListening] = useState(false);
  const { piles } = useApp();
  // Smart duplicate check: an open pile within 150 m is probably the same spot.
  const nearby = piles
    .filter((p) => p.status !== "cleaned")
    .map((p) => ({ p, d: distanceMeters(pos, p) }))
    .filter((x) => x.d < 150)
    .sort((a, b) => a.d - b.d)[0];

  const dictate = () => {
    const SR = (window as unknown as { webkitSpeechRecognition?: new () => {
      lang: string; interimResults: boolean;
      onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
      onend: (() => void) | null; onerror: (() => void) | null; start: () => void;
    } }).webkitSpeechRecognition;
    if (!SR) {
      onNotify("Voice notes need Chrome. Type the note instead.", "error");
      return;
    }
    const rec = new SR();
    rec.lang = "ur-PK";
    rec.interimResults = false;
    rec.onresult = (e) => {
      const text = e.results[0]?.[0]?.transcript || "";
      if (text) setNote((n) => (n ? `${n} ${text}` : text));
    };
    rec.onend = () => setListening(false);
    rec.onerror = () => setListening(false);
    setListening(true);
    rec.start();
  };

  // Follow the GPS fix until the reporter drags the pin themselves.
  useEffect(() => {
    if (!movedByUser) setPos(userLocation);
  }, [userLocation.lat, userLocation.lng, movedByUser]);

  useEffect(() => {
    let cancelled = false;
    const t = setTimeout(() => {
      reverseGeocode(pos).then((r) => !cancelled && setPlace(r));
    }, 400);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [pos.lat, pos.lng]);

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

  const handleSubmit = async () => {
    onClearError();
    if (!photoUrl) {
      onNotify("Add a photo of the pile first.", "error");
      fileInputRef.current?.click();
      return;
    }
    await onSubmit({
      photoUrl,
      size,
      note: note.trim(),
      spotLabel: place.label,
      neighborhood: place.neighborhood,
      pinLabel: place.label.split(",")[0].slice(0, 18),
      lat: pos.lat,
      lng: pos.lng,
    });
  };

  return (
    <div className="flex flex-col gap-4 max-w-[520px] lg:max-w-none mx-auto w-full">
      <div className="flex items-center justify-between">
        <h2 className="font-headline font-semibold text-headline-md text-navy">Report Pile</h2>
        <span className="font-label font-medium text-label-sm text-primary bg-primary-container px-2.5 py-1 rounded-full">
          {photoUrl ? "Photo ready · Gemini scan next" : "Photo · Location · Gemini scan"}
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Left Column: Photo + Draggable Map Preview */}
        <div className="lg:col-span-6 flex flex-col gap-4">
          <div className="relative rounded-2xl overflow-hidden border border-outline-variant shadow-[0_4px_16px_rgba(20,33,90,0.06)] bg-surface">
            {!photoUrl ? (
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="w-full h-48 lg:h-64 flex flex-col items-center justify-center gap-2 border-2 border-dashed border-primary/40 rounded-2xl bg-primary-container/40 text-primary hover:bg-primary-container/70 transition-colors"
              >
                <Icon name="add_a_photo" className="text-[44px]" />
                <span className="font-label font-bold text-label-lg">Take or upload a photo</span>
                <span className="font-body text-body-md text-on-surface-variant">Gemini will check it and list the recyclables</span>
              </button>
            ) : (
            <SafeImage
              src={photoUrl}
              alt="Photo of roadside garbage pile in Karachi"
              fallbackIcon="photo_camera"
              fallbackLabel="Garbage pile photo"
              className="w-full h-48 lg:h-64 object-cover"
            />
            )}
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              onChange={handleFileChange}
              className="hidden"
              data-testid="photo-input"
            />
            {!photoUrl && (
              <button
                type="button"
                onClick={() => { setPhotoUrl("/seed/pile-street.jpg"); onClearError(); }}
                className="absolute bottom-3 left-1/2 -translate-x-1/2 inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-navy text-on-navy font-label font-semibold text-label-md shadow-md whitespace-nowrap"
              >
                <Icon name="auto_awesome" className="text-[18px]" />
                No pile nearby? Try a sample photo
              </button>
            )}
            {photoUrl && <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-surface text-navy border border-outline-variant font-label font-semibold text-label-md shadow-md hover:bg-surface-variant transition-colors"
            >
              <Icon name="refresh" className="text-[18px]" />
              <span>Retake</span>
            </button>}
          </div>

          <article className="bg-surface text-on-surface rounded-2xl overflow-hidden border border-outline-variant shadow-[0_4px_16px_rgba(20,33,90,0.06)] flex flex-col">
            <div className="relative h-40 lg:h-56 w-full overflow-hidden bg-surface-variant">
              <LiveMap
                center={pos}
                markers={[]}
                zoom={16}
                className="w-full h-full"
                draggable={{
                  position: pos,
                  onMove: (p) => {
                    setMovedByUser(true);
                    setPos(p);
                  },
                }}
              />
              <span className="absolute top-2 right-2 z-[500] px-2.5 py-1 rounded-full bg-surface/95 text-navy font-label font-medium text-label-sm border border-outline-variant shadow-sm pointer-events-none">
                Drag pin or tap map
              </span>
            </div>

            <div className="p-3.5 flex items-center justify-between gap-2.5">
              <div className="flex items-center gap-2.5 min-w-0">
                <Icon name="my_location" className="text-primary text-[20px] shrink-0" />
                <p className="font-title font-semibold text-title-md text-navy truncate">
                  {place.label} - {hasGps ? "Location detected" : "Set pin on map"}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setMovedByUser(false);
                  setPos(userLocation);
                }}
                className="font-label font-semibold text-label-sm text-primary hover:underline shrink-0"
              >
                My location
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

          {nearby && (
            <div role="alert" className="rounded-xl p-3.5 bg-sun-yellow-soft border border-sun-yellow text-on-sun-yellow-soft flex items-start gap-2.5">
              <Icon name="info" className="text-[20px] shrink-0 mt-0.5" />
              <p className="font-body text-body-md flex-1">
                This spot may already be reported: <strong>{nearby.p.title}</strong> is {formatDistance(nearby.d)} away and still {nearby.p.status}.{" "}
                <Link to={`/pile/${nearby.p.id}`} className="font-semibold underline">Open it and tap "I see it too"</Link>{" "}
                instead of reporting twice - or submit anyway if it is a different pile.
              </p>
            </div>
          )}

          <section className="flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <label htmlFor="pile-note" className="font-title font-semibold text-title-md text-navy">
                Volunteer note (optional)
              </label>
              <button
                type="button"
                onClick={dictate}
                aria-pressed={listening}
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 font-label font-semibold text-label-md ${listening ? "bg-open-red text-white" : "bg-primary-container text-primary"}`}
              >
                <Icon name="mic" className="text-[17px]" /> {listening ? "Sun raha hoon..." : "Bol kar likho"}
              </button>
            </div>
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
              Gemini scans the photo, then your pin goes live on the map for everyone.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
