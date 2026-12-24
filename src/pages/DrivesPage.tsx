import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { useApp } from "../lib/appContext";
import { useAuth } from "../lib/auth";
import { createDrive, toggleJoinDrive } from "../lib/db";
import { TOWNS, townFor } from "../data/karachi";
import { atLeast } from "../lib/roles";
import { directionsUrl } from "../lib/geo";
import { Icon } from "../components/Icon";
import { Avatar } from "../components/Avatar";

/** Community clean-up drives: create, join, share. */
export default function DrivesPage() {
  const { drives, drivesReady, userLoc, notify, heat } = useApp();
  const { user, profile } = useAuth();
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("Saturday morning clean-up");
  const [meet, setMeet] = useState("");
  const [town, setTown] = useState(profile?.town || townFor(userLoc));
  const [when, setWhen] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + ((6 - d.getDay() + 7) % 7 || 7));
    d.setHours(7, 0, 0, 0);
    return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
  });
  const canCreate = atLeast(profile?.role, "volunteer");
  const upcoming = drives.filter((d) => d.startsAt > Date.now() - 3 * 3600_000);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!user || !profile) return;
    try {
      await createDrive({
        title: title.trim(),
        town,
        meetPoint: meet.trim() || "Pinned on map",
        lat: userLoc.lat,
        lng: userLoc.lng,
        startsAt: new Date(when).getTime(),
        organizer: profile.name,
        organizerUid: user.uid,
        attendees: [user.uid],
        attendeeNames: [profile.name],
      });
      setOpen(false);
      notify("Drive created. Share it with your mohalla!", "success");
    } catch {
      notify("Couldn't create the drive. Try again.", "error");
    }
  };

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-3">
        <div>
          <h1 className="font-display font-bold text-[1.9rem] text-navy leading-tight">Clean-up drives</h1>
          <p className="font-body text-body-lg text-on-surface-variant">Team up with neighbours. Morning drives beat the heat: safest window today {heat.bestCleanTime}.</p>
        </div>
        {user ? (
          (canCreate || !profile) && (
            <button type="button" onClick={() => setOpen((v) => !v)} className="inline-flex items-center gap-2 px-5 py-3 rounded-2xl bg-primary text-on-primary font-label font-semibold text-label-lg">
              <Icon name="add" className="text-[20px]" /> Organise a drive
            </button>
          )
        ) : (
          <Link to="/login?next=/drives" className="px-5 py-3 rounded-2xl bg-primary text-on-primary font-label font-semibold text-label-lg">Log in to organise</Link>
        )}
      </div>

      {open && (
        <form onSubmit={submit} className="rounded-3xl bg-surface border border-outline-variant p-5 grid md:grid-cols-2 gap-4">
          <label className="flex flex-col gap-1 md:col-span-2"><span className="font-label font-semibold text-label-md text-navy">Title</span>
            <input required value={title} onChange={(e) => setTitle(e.target.value)} className="min-h-[48px] px-4 rounded-2xl border border-outline-variant" /></label>
          <label className="flex flex-col gap-1"><span className="font-label font-semibold text-label-md text-navy">Meeting point</span>
            <input value={meet} onChange={(e) => setMeet(e.target.value)} placeholder="e.g. Nagan Chowrangi bus stop" className="min-h-[48px] px-4 rounded-2xl border border-outline-variant" /></label>
          <label className="flex flex-col gap-1"><span className="font-label font-semibold text-label-md text-navy">When</span>
            <input required type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} className="min-h-[48px] px-4 rounded-2xl border border-outline-variant" /></label>
          <label className="flex flex-col gap-1"><span className="font-label font-semibold text-label-md text-navy">Town</span>
            <select value={town} onChange={(e) => setTown(e.target.value)} className="min-h-[48px] px-4 rounded-2xl border border-outline-variant">
              {TOWNS.map((t) => <option key={t.name}>{t.name}</option>)}
            </select></label>
          <p className="font-body text-body-md text-on-surface-variant self-end">The map pin uses your current location.</p>
          <button type="submit" className="md:col-span-2 min-h-[50px] rounded-2xl bg-primary text-on-primary font-label font-bold text-label-lg">Create drive</button>
        </form>
      )}

      {!drivesReady ? (
        <div className="grid md:grid-cols-2 gap-4">
          {[0, 1].map((i) => <div key={i} className="h-56 rounded-3xl bg-surface-variant animate-pulse" />)}
        </div>
      ) : upcoming.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-outline-variant p-10 text-center">
          <Icon name="groups" className="text-[40px] text-on-surface-variant" />
          <p className="mt-2 font-title font-semibold text-title-lg text-navy">No drives yet</p>
          <p className="font-body text-body-md text-on-surface-variant">Be the first to organise one in your area.</p>
        </div>
      ) : (
        <div className="grid md:grid-cols-2 gap-4">
          {upcoming.map((d) => {
            const joined = !!user && d.attendees.includes(user.uid);
            const date = new Date(d.startsAt);
            return (
              <article key={d.id} className="rounded-3xl bg-surface border border-outline-variant p-5 flex flex-col gap-3 shadow-[0_6px_24px_rgba(20,33,90,0.05)]">
                <div className="flex items-start gap-4">
                  <div className="w-16 shrink-0 rounded-2xl bg-primary text-on-primary text-center py-2">
                    <p className="font-label text-label-sm uppercase">{date.toLocaleDateString("en-GB", { month: "short" })}</p>
                    <p className="font-display font-bold text-[1.6rem] leading-none">{date.getDate()}</p>
                  </div>
                  <div className="min-w-0">
                    <h2 className="font-headline font-semibold text-title-lg text-navy">{d.title}</h2>
                    <p className="font-body text-body-md text-on-surface-variant">
                      {date.toLocaleString("en-GB", { weekday: "short", hour: "numeric", minute: "2-digit" })} · {d.meetPoint} · {d.town}
                    </p>
                    <p className="font-label text-label-sm text-on-surface-variant mt-0.5">Organised by {d.organizer}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <div className="flex -space-x-2">
                    {d.attendeeNames.slice(0, 5).map((n) => <Avatar key={n} name={n} size={30} ring />)}
                  </div>
                  <span className="font-label font-semibold text-label-md text-navy">{d.attendees.length} going</span>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      if (!user || !profile) return notify("Log in to join drives.", "info");
                      toggleJoinDrive(d, user.uid, profile.name).then(() => notify(joined ? "You left the drive." : "You're in! See you there.", "success"));
                    }}
                    className={`flex-1 min-h-[46px] rounded-xl font-label font-semibold text-label-md ${joined ? "bg-primary-container text-primary" : "bg-primary text-on-primary"}`}
                  >
                    {joined ? "Going ✓" : "Join"}
                  </button>
                  <a href={directionsUrl(d)} target="_blank" rel="noopener" className="px-4 min-h-[46px] inline-flex items-center rounded-xl border border-outline-variant font-label font-semibold text-label-md text-navy">Directions</a>
                  <a
                    href={`https://wa.me/?text=${encodeURIComponent(`Join our Saaf Karachi clean-up: ${d.title}, ${date.toLocaleString("en-GB")}, ${d.meetPoint}. ${window.location.origin}/drives`)}`}
                    target="_blank"
                    rel="noopener"
                    className="px-4 min-h-[46px] inline-flex items-center rounded-xl border border-outline-variant font-label font-semibold text-label-md text-navy"
                  >
                    Share
                  </a>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
