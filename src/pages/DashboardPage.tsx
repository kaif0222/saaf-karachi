import { useMemo, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useApp } from "../lib/appContext";
import { useAuth } from "../lib/auth";
import { ROLE_FEATURES, ROLE_LABEL, canAppoint, isOfficial, type Role } from "../lib/roles";
import { appointByEmail, setCityAlert } from "../lib/db";
import { predictHotspots } from "../lib/planner";
import { TOWNS } from "../data/karachi";
import { LiveMap, type MapMarker } from "../components/LiveMap";
import { Icon } from "../components/Icon";
import { SafeImage } from "../components/SafeImage";
import type { WastePile } from "../types";

/** One dashboard, scoped by rank: Mayor = city, Town Chairman = town, UC Chairman = union council. */
export default function DashboardPage() {
  const { profile } = useAuth();
  const { piles, alert, notify, heat, userLoc } = useApp();
  const navigate = useNavigate();
  const role = profile?.role;

  const scoped = useMemo(() => {
    if (!profile) return [];
    if (role === "mayor") return piles;
    if (role === "town_chairman") return piles.filter((p) => p.town === profile.town);
    return piles.filter((p) => p.town === profile.town && (!profile.uc || (p.uc || p.neighborhood || "").toLowerCase().includes(profile.uc.toLowerCase())));
  }, [piles, profile, role]);

  if (!profile) return null;
  if (!isOfficial(role)) {
    return (
      <div className="max-w-xl mx-auto text-center py-16">
        <Icon name="lock" className="text-[40px] text-on-surface-variant" />
        <h1 className="mt-2 font-display font-bold text-[1.6rem] text-navy">Officials only</h1>
        <p className="font-body text-body-lg text-on-surface-variant">Dashboards are for UC Chairmen, Town Chairmen and the Mayor. Your role: {ROLE_LABEL[role!]}.</p>
        <Link to="/map" className="inline-block mt-4 px-5 py-3 rounded-2xl bg-primary text-on-primary font-label font-semibold">Back to map</Link>
      </div>
    );
  }

  const scopeName = role === "mayor" ? "Karachi (all 25 towns)" : role === "town_chairman" ? `${profile.town} Town` : `UC ${profile.uc || "-"}, ${profile.town} Town`;
  const open = scoped.filter((p) => p.status === "open");
  const claimed = scoped.filter((p) => p.status === "claimed");
  const cleaned = scoped.filter((p) => p.status === "cleaned");
  const kg = cleaned.reduce((s, p) => s + (p.estimatedKg || 0), 0);
  const times = cleaned.filter((p) => p.doneAt && p.createdAt).map((p) => (p.doneAt! - p.createdAt!) / 3600_000);
  const avgHours = times.length ? Math.round(times.reduce((a, b) => a + b, 0) / times.length) : 0;
  const flagged = scoped.filter((p) => p.verification?.summary?.includes("flagged") && p.reviewed !== "approved");
  const myEscalations = scoped.filter(
    (p) => p.status !== "cleaned" && p.escalation && ((role === "mayor" && p.escalation.level === "city") || (role === "town_chairman" && p.escalation.level === "town"))
  );
  const urgent = [...open].sort((a, b) => b.priorityScore - a.priorityScore || (a.createdAt || 0) - (b.createdAt || 0)).slice(0, 6);
  const hotspots = predictHotspots(scoped);

  // Breakdown table: towns for the Mayor, union councils for a Town Chairman.
  const groups = new Map<string, WastePile[]>();
  if (role !== "uc_chairman") {
    for (const p of scoped) {
      const key = role === "mayor" ? p.town || "Unknown" : p.uc || p.neighborhood || "Unknown";
      groups.set(key, [...(groups.get(key) || []), p]);
    }
  }
  const rows = [...groups.entries()]
    .map(([name, list]) => {
      const c = list.filter((p) => p.status === "cleaned").length;
      return { name, total: list.length, open: list.filter((p) => p.status === "open").length, cleaned: c, rate: Math.round((c / list.length) * 100) };
    })
    .sort((a, b) => b.open - a.open || a.rate - b.rate);

  const markers: MapMarker[] = scoped.map((p) => ({
    id: p.id,
    lat: p.lat,
    lng: p.lng,
    size: 28,
    icon: p.status === "cleaned" ? "check" : p.escalation ? "priority_high" : "delete",
    colorClass: p.status === "open" ? "bg-open-red text-white" : p.status === "claimed" ? "bg-sun-yellow text-navy" : "bg-primary text-white",
    onClick: () => navigate(`/pile/${p.id}`),
  }));

  return (
    <div className="flex flex-col gap-5">
      <header className="rounded-3xl bg-gradient-to-r from-navy to-[#22318A] text-white p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <p className="font-label font-semibold text-label-md text-white/70 uppercase tracking-wider">{ROLE_LABEL[role!]} dashboard</p>
          <h1 className="font-display font-bold text-[1.8rem] leading-tight">{scopeName}</h1>
          <p className="text-white/75 mt-1">Welcome, {profile.name}. Feels like {heat.feelsLike} °C right now.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {ROLE_FEATURES[role!].slice(0, 3).map((f) => (
            <span key={f} className="px-3 py-1.5 rounded-full bg-white/10 border border-white/20 font-label text-label-sm">{f}</span>
          ))}
        </div>
      </header>

      <section className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
        <Kpi icon="report" label="Open" value={open.length} tone="red" />
        <Kpi icon="pending_actions" label="Being cleaned" value={claimed.length} tone="yellow" />
        <Kpi icon="check_circle" label="Cleaned" value={cleaned.length} tone="green" />
        <Kpi icon="scale" label="Kg removed" value={kg} />
        <Kpi icon="schedule" label="Avg hours to clean" value={avgHours || "-"} />
        <Kpi icon="flag" label="Need review" value={flagged.length + myEscalations.length} tone="red" />
      </section>

      <div className="grid lg:grid-cols-12 gap-5">
        <section className="lg:col-span-7 rounded-3xl overflow-hidden border border-outline-variant bg-surface flex flex-col">
          <div className="p-4 flex items-center justify-between">
            <h2 className="font-headline font-semibold text-title-lg text-navy">Live map · AI hotspots</h2>
            <span className="font-label text-label-sm text-on-surface-variant">{hotspots.length} risk zones</span>
          </div>
          <div className="flex-1 min-h-[360px]">
            <LiveMap center={scoped[0] || userLoc} markers={markers} zones={hotspots} fitToMarkers zoom={12} className="w-full h-full" />
          </div>
        </section>

        <section className="lg:col-span-5 flex flex-col gap-4">
          <Queue title={role === "mayor" ? "Escalated to the Mayor" : role === "town_chairman" ? "Escalated by UC Chairmen" : "Flagged clean-ups to review"} items={role === "uc_chairman" ? flagged : myEscalations} empty="Nothing waiting. Nice." />
          {role !== "uc_chairman" && flagged.length > 0 && <Queue title="Flagged clean-ups" items={flagged} empty="" />}
          <Queue title="Most urgent open piles" items={urgent} empty="No open piles in your area." />
        </section>
      </div>

      {rows.length > 0 && (
        <section className="rounded-3xl bg-surface border border-outline-variant p-5 overflow-x-auto">
          <h2 className="font-headline font-semibold text-title-lg text-navy">{role === "mayor" ? "Towns ranked by need" : "Union councils ranked by need"}</h2>
          <table className="mt-3 w-full text-left min-w-[520px]">
            <thead>
              <tr className="font-label text-label-sm text-on-surface-variant uppercase">
                <th className="py-2">{role === "mayor" ? "Town" : "UC / area"}</th><th>Reports</th><th>Open</th><th>Cleaned</th><th>Clean rate</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.name} className="border-t border-outline-variant font-body text-body-md text-navy">
                  <td className="py-2.5 font-semibold">{r.name}</td>
                  <td>{r.total}</td>
                  <td className="text-open-red-dark font-semibold">{r.open}</td>
                  <td>{r.cleaned}</td>
                  <td>
                    <div className="flex items-center gap-2">
                      <div className="h-2 w-24 rounded-full bg-surface-variant overflow-hidden"><div className="h-full bg-primary" style={{ width: `${r.rate}%` }} /></div>
                      {r.rate}%
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      <div className="grid lg:grid-cols-2 gap-5">
        {role === "mayor" && <AlertCard current={alert} by={profile.name} onDone={(t) => notify(t, "success")} />}
        {canAppoint(role).length > 0 && <AppointCard role={role!} myTown={profile.town} onDone={(t, tone) => notify(t, tone)} />}
      </div>
    </div>
  );
}

function Kpi({ icon, label, value, tone }: { icon: string; label: string; value: number | string; tone?: "red" | "yellow" | "green" }) {
  const c = tone === "red" ? "text-open-red-dark bg-open-red-soft" : tone === "yellow" ? "text-on-sun-yellow-soft bg-sun-yellow-soft" : tone === "green" ? "text-primary bg-primary-container" : "text-navy bg-surface-variant";
  return (
    <div className="rounded-2xl bg-surface border border-outline-variant p-4">
      <span className={`inline-flex w-9 h-9 rounded-xl items-center justify-center ${c}`}><Icon name={icon} className="text-[20px]" /></span>
      <p className="mt-2 font-display font-bold text-[1.6rem] text-navy leading-none tabular-nums">{value}</p>
      <p className="mt-1 font-label text-label-sm text-on-surface-variant">{label}</p>
    </div>
  );
}

function Queue({ title, items, empty }: { title: string; items: WastePile[]; empty: string }) {
  return (
    <div className="rounded-3xl bg-surface border border-outline-variant p-4">
      <h2 className="font-headline font-semibold text-title-md text-navy">{title} <span className="text-on-surface-variant font-normal">({items.length})</span></h2>
      {items.length === 0 ? (
        <p className="mt-1 font-body text-body-md text-on-surface-variant">{empty}</p>
      ) : (
        <ul className="mt-2 flex flex-col gap-1">
          {items.slice(0, 5).map((p) => (
            <li key={p.id}>
              <Link to={`/pile/${p.id}`} className="flex items-center gap-3 p-2 rounded-xl hover:bg-surface-variant">
                <SafeImage src={p.photoUrl} alt={p.title} className="w-11 h-11 rounded-lg object-cover" />
                <div className="min-w-0 flex-1">
                  <p className="font-title font-semibold text-title-md text-navy truncate">{p.title}</p>
                  <p className="font-label text-label-sm text-on-surface-variant">{p.town} · P{p.priorityScore}/10 · {p.reportedAgo}{p.upvotes ? ` · ${p.upvotes} confirm` : ""}</p>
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

function AlertCard({ current, by, onDone }: { current: { active: boolean; message: string } | null; by: string; onDone: (t: string) => void }) {
  const [msg, setMsg] = useState(current?.message || "Heatwave warning: avoid the sun 12-4 pm, drink water, use public sabeels and shade points.");
  return (
    <section className="rounded-3xl bg-surface border border-outline-variant p-5">
      <h2 className="font-headline font-semibold text-title-lg text-navy flex items-center gap-2"><Icon name="emergency_heat" className="text-open-red-dark" /> City-wide heat alert</h2>
      <p className="font-body text-body-md text-on-surface-variant mt-1">Shows as a banner to every user in Karachi.</p>
      <textarea value={msg} onChange={(e) => setMsg(e.target.value)} rows={3} className="mt-3 w-full p-3 rounded-2xl border border-outline-variant font-body text-body-md" />
      <div className="mt-3 flex gap-2">
        <button type="button" onClick={() => setCityAlert({ active: true, message: msg, level: "heat", by: `Mayor ${by}`, at: Date.now() }).then(() => onDone("Alert broadcast to the whole city."))} className="flex-1 min-h-[48px] rounded-2xl bg-open-red-dark text-white font-label font-semibold">
          {current?.active ? "Update alert" : "Broadcast alert"}
        </button>
        {current?.active && (
          <button type="button" onClick={() => setCityAlert({ active: false, message: "", level: "heat", by, at: Date.now() }).then(() => onDone("Alert turned off."))} className="px-4 min-h-[48px] rounded-2xl border border-outline-variant font-label font-semibold">
            Turn off
          </button>
        )}
      </div>
    </section>
  );
}

function AppointCard({ role, myTown, onDone }: { role: Role; myTown?: string; onDone: (t: string, tone: "success" | "error") => void }) {
  const options = canAppoint(role);
  const [email, setEmail] = useState("");
  const [newRole, setNewRole] = useState<Role>(options[0]);
  const [town, setTown] = useState(myTown || "Gulshan-e-Iqbal");
  const [uc, setUc] = useState("");
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    try {
      const name = await appointByEmail(email, newRole, role === "mayor" ? town : myTown, newRole === "uc_chairman" ? uc : undefined);
      onDone(`${name} is now ${ROLE_LABEL[newRole]}.`, "success");
      setEmail("");
    } catch (err) {
      onDone((err as Error).message, "error");
    }
  };
  return (
    <form onSubmit={submit} className="rounded-3xl bg-surface border border-outline-variant p-5 flex flex-col gap-3">
      <h2 className="font-headline font-semibold text-title-lg text-navy flex items-center gap-2"><Icon name="badge" className="text-primary" /> Appoint your team</h2>
      <p className="font-body text-body-md text-on-surface-variant -mt-2">They sign up first, then you give them their role.</p>
      <input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="their@email.com" className="min-h-[48px] px-4 rounded-2xl border border-outline-variant" />
      <div className="grid grid-cols-2 gap-2">
        <select value={newRole} onChange={(e) => setNewRole(e.target.value as Role)} className="min-h-[48px] px-3 rounded-2xl border border-outline-variant">
          {options.map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}
        </select>
        {role === "mayor" ? (
          <select value={town} onChange={(e) => setTown(e.target.value)} className="min-h-[48px] px-3 rounded-2xl border border-outline-variant">
            {TOWNS.map((t) => <option key={t.name}>{t.name}</option>)}
          </select>
        ) : (
          <input disabled value={`${myTown} Town`} className="min-h-[48px] px-3 rounded-2xl border border-outline-variant bg-surface-variant" />
        )}
      </div>
      {newRole === "uc_chairman" && <input required value={uc} onChange={(e) => setUc(e.target.value)} placeholder="Union council / area name, e.g. Nagan Chowrangi" className="min-h-[48px] px-4 rounded-2xl border border-outline-variant" />}
      <button type="submit" className="min-h-[48px] rounded-2xl bg-navy text-on-navy font-label font-semibold">Appoint</button>
    </form>
  );
}
