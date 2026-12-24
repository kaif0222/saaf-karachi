import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { doc, onSnapshot, updateDoc } from "firebase/firestore";
import { db } from "../lib/firebase";
import { useAuth, type UserProfile } from "../lib/auth";
import { useApp } from "../lib/appContext";
import { ROLE_FEATURES, ROLE_LABEL } from "../lib/roles";
import { TOWNS } from "../data/karachi";
import { Avatar } from "../components/Avatar";
import { Icon } from "../components/Icon";
import { SafeImage } from "../components/SafeImage";
import { PageSpinner } from "../components/PageSpinner";
import { NotFoundPage } from "./NotFoundPage";
import type { WastePile } from "../types";

interface Badge {
  icon: string;
  name: string;
  hint: string;
  earned: boolean;
}

export default function ProfilePage() {
  const params = useParams();
  const { user, profile: me, signOut } = useAuth();
  const { piles, drives, notify } = useApp();
  const navigate = useNavigate();
  const uid = params.uid || user?.uid;
  const isMe = !!user && uid === user.uid;
  const [p, setP] = useState<UserProfile | null | undefined>(undefined);
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState("");
  const [town, setTown] = useState("");

  useEffect(() => {
    if (!uid) return;
    return onSnapshot(doc(db, "users", uid), (s) => setP(s.exists() ? ({ ...(s.data() as UserProfile), uid }) : null));
  }, [uid]);

  if (p === undefined) return <PageSpinner />;
  if (p === null) return <NotFoundPage />;

  const reported = piles.filter((x) => x.reporterUid === uid);
  const cleaned = piles.filter((x) => x.claimedByUid === uid && x.status === "cleaned");
  const active = piles.filter((x) => x.claimedByUid === uid && x.status === "claimed");
  const kg = p.kgRemoved ?? cleaned.reduce((s, x) => s + (x.estimatedKg || 0), 0);
  const cleanups = Math.max(p.cleanups || 0, cleaned.length);
  const organised = drives.filter((d) => d.organizerUid === uid).length;

  const badges: Badge[] = [
    { icon: "photo_camera", name: "First Report", hint: "Report a pile", earned: reported.length > 0 || (p.reports || 0) > 0 },
    { icon: "cleaning_services", name: "First Clean-up", hint: "Finish a clean-up", earned: cleanups >= 1 },
    { icon: "local_fire_department", name: "Heat Hero", hint: "Finish 3 clean-ups", earned: cleanups >= 3 },
    { icon: "scale", name: "50 kg Club", hint: "Remove 50 kg", earned: kg >= 50 },
    { icon: "groups", name: "Drive Leader", hint: "Organise a drive", earned: organised > 0 },
    { icon: "military_tech", name: "Town Champion", hint: "Finish 10 clean-ups", earned: cleanups >= 10 },
  ];

  const save = async () => {
    await updateDoc(doc(db, "users", uid!), { name: name.trim() || p.name, town, area: town });
    setEditing(false);
    notify("Profile updated.", "success");
  };

  return (
    <div className="flex flex-col gap-5">
      {/* Header card */}
      <section className="rounded-3xl overflow-hidden bg-surface border border-outline-variant shadow-[0_6px_24px_rgba(20,33,90,0.06)]">
        <div className="h-28 bg-gradient-to-r from-[#06331A] via-primary to-[#22318A]" />
        <div className="px-5 pb-5 -mt-12 flex flex-col md:flex-row md:items-end gap-4">
          <Avatar name={p.name || "?"} size={96} ring />
          <div className="flex-1 min-w-0 md:pt-14">
            <h1 className="font-display font-bold text-[1.7rem] text-navy leading-tight truncate">{p.name}</h1>
            <div className="mt-1 flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-navy text-on-navy font-label font-semibold text-label-sm">
                <Icon name="verified_user" className="text-[14px]" /> {ROLE_LABEL[p.role] || "Volunteer"}
              </span>
              {p.town && <span className="px-2.5 py-1 rounded-full bg-primary-container text-primary font-label font-semibold text-label-sm">{p.town} Town</span>}
              {p.uc && <span className="px-2.5 py-1 rounded-full bg-surface-variant text-navy font-label font-semibold text-label-sm">UC {p.uc}</span>}
              {p.isGuest && <span className="px-2.5 py-1 rounded-full bg-sun-yellow-soft text-on-sun-yellow-soft font-label font-semibold text-label-sm">Guest</span>}
            </div>
          </div>
          {isMe && (
            <div className="flex gap-2 md:pb-1">
              {p.isGuest ? (
                <Link to="/signup" className="px-4 py-2.5 rounded-xl bg-primary text-on-primary font-label font-semibold text-label-md">Save my account</Link>
              ) : (
                <button type="button" onClick={() => { setName(p.name); setTown(p.town || "Gulshan-e-Iqbal"); setEditing(true); }} className="px-4 py-2.5 rounded-xl border border-outline-variant font-label font-semibold text-label-md text-navy hover:bg-surface-variant">
                  Edit profile
                </button>
              )}
              <button type="button" onClick={async () => { await signOut(); navigate("/"); }} className="px-4 py-2.5 rounded-xl border border-outline-variant font-label font-semibold text-label-md text-open-red-dark hover:bg-open-red-soft">
                Log out
              </button>
            </div>
          )}
        </div>
        {editing && (
          <div className="px-5 pb-5 grid md:grid-cols-3 gap-3 items-end">
            <label className="flex flex-col gap-1"><span className="font-label font-semibold text-label-md text-navy">Name</span>
              <input value={name} onChange={(e) => setName(e.target.value)} className="min-h-[46px] px-3 rounded-xl border border-outline-variant" /></label>
            <label className="flex flex-col gap-1"><span className="font-label font-semibold text-label-md text-navy">Town</span>
              <select value={town} onChange={(e) => setTown(e.target.value)} className="min-h-[46px] px-3 rounded-xl border border-outline-variant">
                {TOWNS.map((t) => <option key={t.name}>{t.name}</option>)}
              </select></label>
            <div className="flex gap-2">
              <button type="button" onClick={save} className="flex-1 min-h-[46px] rounded-xl bg-primary text-on-primary font-label font-semibold">Save</button>
              <button type="button" onClick={() => setEditing(false)} className="min-h-[46px] px-4 rounded-xl border border-outline-variant font-label font-semibold">Cancel</button>
            </div>
          </div>
        )}
      </section>

      {/* Stats */}
      <section className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <StatCard icon="cleaning_services" value={cleanups} label="Clean-ups" />
        <StatCard icon="scale" value={`${kg} kg`} label="Waste removed" />
        <StatCard icon="photo_camera" value={Math.max(p.reports || 0, reported.length)} label="Reports" />
        <StatCard icon="pending_actions" value={active.length} label="Active claims" />
      </section>

      <div className="grid lg:grid-cols-12 gap-5">
        <section className="lg:col-span-5 rounded-3xl bg-surface border border-outline-variant p-5">
          <h2 className="font-headline font-semibold text-title-lg text-navy">Badges</h2>
          <div className="mt-4 grid grid-cols-3 gap-3">
            {badges.map((b) => (
              <div key={b.name} title={b.hint} className={`rounded-2xl p-3 text-center border ${b.earned ? "border-sun-yellow bg-sun-yellow-soft" : "border-outline-variant bg-background opacity-60"}`}>
                <Icon name={b.icon} filled={b.earned} className={`text-[28px] ${b.earned ? "text-on-sun-yellow-soft" : "text-on-surface-variant"}`} />
                <p className="mt-1 font-label font-semibold text-label-sm text-navy leading-tight">{b.name}</p>
                {!b.earned && <p className="font-label text-[10px] text-on-surface-variant">{b.hint}</p>}
              </div>
            ))}
          </div>
          {me && isMe && (
            <div className="mt-5">
              <h3 className="font-label font-semibold text-label-md text-navy">What you can do as {ROLE_LABEL[me.role]}</h3>
              <ul className="mt-2 flex flex-col gap-1.5">
                {ROLE_FEATURES[me.role].map((f) => (
                  <li key={f} className="flex items-start gap-2 font-body text-body-md text-on-surface-variant"><Icon name="check" className="text-primary text-[18px]" />{f}</li>
                ))}
              </ul>
            </div>
          )}
        </section>

        <section className="lg:col-span-7 flex flex-col gap-5">
          <PileList title={isMe ? "My active clean-ups" : "Active clean-ups"} items={active} empty="No active claims." />
          <PileList title="Cleaned" items={cleaned} empty="No clean-ups yet." />
          <PileList title="Reported" items={reported} empty="No reports yet." />
        </section>
      </div>
    </div>
  );
}

function StatCard({ icon, value, label }: { icon: string; value: number | string; label: string }) {
  return (
    <div className="rounded-2xl bg-surface border border-outline-variant p-4">
      <Icon name={icon} className="text-primary text-[22px]" />
      <p className="mt-1 font-display font-bold text-[1.6rem] text-navy tabular-nums leading-tight">{value}</p>
      <p className="font-label text-label-sm text-on-surface-variant">{label}</p>
    </div>
  );
}

function PileList({ title, items, empty }: { title: string; items: WastePile[]; empty: string }) {
  return (
    <div className="rounded-3xl bg-surface border border-outline-variant p-5">
      <h2 className="font-headline font-semibold text-title-lg text-navy">{title} <span className="text-on-surface-variant font-normal">({items.length})</span></h2>
      {items.length === 0 ? (
        <p className="mt-2 font-body text-body-md text-on-surface-variant">{empty}</p>
      ) : (
        <ul className="mt-3 flex flex-col gap-2">
          {items.slice(0, 6).map((x) => (
            <li key={x.id}>
              <Link to={`/pile/${x.id}`} className="flex items-center gap-3 p-2 rounded-2xl hover:bg-surface-variant">
                <SafeImage src={x.afterPhotoUrl || x.photoUrl} alt={x.title} className="w-14 h-14 rounded-xl object-cover" />
                <div className="min-w-0 flex-1">
                  <p className="font-title font-semibold text-title-md text-navy truncate">{x.title}</p>
                  <p className="font-body text-body-md text-on-surface-variant">{x.town} · {x.size} · ~{x.estimatedKg} kg</p>
                </div>
                <Icon name="chevron_right" className="text-on-surface-variant" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
