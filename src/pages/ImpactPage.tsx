import { useMemo } from "react";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useApp } from "../lib/appContext";
import { dailySeries, recyclableTotals } from "../lib/activity";
import { ActivityFeed } from "../components/ActivityFeed";
import { Icon } from "../components/Icon";
import { cleanlinessScore, co2SavedKg, scrapValuePkr } from "../lib/value";

const COLORS = ["#0E7C3A", "#2D9CDB", "#F28C28", "#14215A", "#9B51E0", "#8A94A6"];

/** Public transparency page: what the city has done, in numbers. */
export default function ImpactPage() {
  const { piles, volunteers, drives, coolingPoints } = useApp();
  const cleaned = piles.filter((p) => p.status === "cleaned");
  const kg = cleaned.reduce((s, p) => s + (p.estimatedKg || 0), 0);
  const recyclables = useMemo(() => recyclableTotals(piles), [piles]);
  const items = recyclables.reduce((s, r) => s + r.count, 0);
  const daily = useMemo(() => dailySeries(piles, 14), [piles]);
  const towns = useMemo(() => {
    const m = new Map<string, { town: string; open: number; claimed: number; cleaned: number }>();
    for (const p of piles) {
      const t = p.town || "Other";
      const row = m.get(t) || { town: t, open: 0, claimed: 0, cleaned: 0 };
      row[p.status]++;
      m.set(t, row);
    }
    return [...m.values()].sort((a, b) => b.open + b.claimed + b.cleaned - (a.open + a.claimed + a.cleaned)).slice(0, 10);
  }, [piles]);
  const times = cleaned.filter((p) => p.doneAt && p.createdAt).map((p) => (p.doneAt! - p.createdAt!) / 3600_000);
  const avg = times.length ? Math.round(times.reduce((a, b) => a + b, 0) / times.length) : 0;
  const hazards = piles.reduce((s, p) => s + (p.hazards?.length || 0), 0);
  const scrapTotal = piles.reduce((s, p) => s + scrapValuePkr(p.recyclables || []), 0);
  const score = cleanlinessScore(piles);

  return (
    <div className="flex flex-col gap-5">
      <header>
        <p className="font-label font-bold text-label-md uppercase tracking-wider text-primary">Open data</p>
        <h1 className="font-display font-bold text-[2rem] text-navy leading-tight">Karachi's clean-up, in numbers</h1>
        <p className="font-body text-body-lg text-on-surface-variant max-w-2xl">Every number here updates live from reports, Gemini photo scans and verified clean-ups. Anyone can see it, no login needed.</p>
        <button
          type="button"
          onClick={() => {
            const text = `Saaf Karachi: ${piles.length} piles reported, ${cleaned.length} verified clean-ups, ${kg} kg waste removed. Apni gali, apni zimmedari - join us: ${window.location.origin}`;
            window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank", "noopener");
          }}
          className="mt-4 inline-flex min-h-[48px] items-center gap-2 rounded-full bg-primary px-5 font-label font-bold text-label-md text-on-primary"
        >
          <Icon name="share" className="text-[20px]" /> Share Karachi's progress on WhatsApp
        </button>
      </header>

      <section className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3">
        <Kpi icon="report" value={piles.length} label="Piles reported" />
        <Kpi icon="check_circle" value={cleaned.length} label="Verified clean-ups" />
        <Kpi icon="scale" value={`${kg} kg`} label="Waste removed (est.)" />
        <Kpi icon="recycling" value={items} label="Recyclable items found by Gemini" />
        <Kpi icon="schedule" value={avg ? `${avg} h` : "-"} label="Avg report-to-clean" />
        <Kpi icon="warning" value={hazards} label="Hazards flagged" />
        <Kpi icon="eco" value={`${co2SavedKg(kg)} kg`} label="CO2e avoided (est.)" />
        <Kpi icon="payments" value={`Rs ${scrapTotal.toLocaleString()}`} label="Scrap value found (est.)" />
        <Kpi icon="speed" value={`${score}/100`} label="Karachi Cleanliness Score" />
      </section>

      <div className="grid lg:grid-cols-12 gap-5">
        <Card title="Reports vs clean-ups, last 14 days" className="lg:col-span-8">
          <ResponsiveContainer width="100%" height={260}>
            <AreaChart data={daily} margin={{ left: -20, right: 8, top: 8 }}>
              <defs>
                <linearGradient id="gR" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#E5383B" stopOpacity={0.35} /><stop offset="100%" stopColor="#E5383B" stopOpacity={0} /></linearGradient>
                <linearGradient id="gC" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#0E7C3A" stopOpacity={0.35} /><stop offset="100%" stopColor="#0E7C3A" stopOpacity={0} /></linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#E3E7EE" />
              <XAxis dataKey="day" tick={{ fontSize: 11 }} />
              <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
              <Tooltip />
              <Legend />
              <Area type="monotone" dataKey="reported" name="Reported" stroke="#E5383B" fill="url(#gR)" strokeWidth={2} />
              <Area type="monotone" dataKey="cleaned" name="Cleaned" stroke="#0E7C3A" fill="url(#gC)" strokeWidth={2} />
            </AreaChart>
          </ResponsiveContainer>
        </Card>
        <Card title="What Gemini found in the photos" className="lg:col-span-4">
          {recyclables.length ? (
            <ResponsiveContainer width="100%" height={260}>
              <PieChart>
                <Pie data={recyclables} dataKey="count" nameKey="name" innerRadius={55} outerRadius={90} paddingAngle={2}>
                  {recyclables.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                </Pie>
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 11 }} />
              </PieChart>
            </ResponsiveContainer>
          ) : (
            <p className="font-body text-body-md text-on-surface-variant">No scans yet.</p>
          )}
        </Card>
        <Card title="Towns by status" className="lg:col-span-8">
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={towns} layout="vertical" margin={{ left: 20, right: 8 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E3E7EE" />
              <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11 }} />
              <YAxis type="category" dataKey="town" width={110} tick={{ fontSize: 11 }} />
              <Tooltip />
              <Legend />
              <Bar dataKey="open" name="Open" stackId="a" fill="#E5383B" />
              <Bar dataKey="claimed" name="Being cleaned" stackId="a" fill="#F5C518" />
              <Bar dataKey="cleaned" name="Cleaned" stackId="a" fill="#0E7C3A" radius={[0, 6, 6, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </Card>
        <div className="lg:col-span-4">
          <ActivityFeed piles={piles} limit={7} />
        </div>
      </div>

      <section className="grid md:grid-cols-3 gap-3">
        <Mini icon="groups" value={volunteers.length} label="Volunteers on the leaderboard" />
        <Mini icon="event" value={drives.length} label="Clean-up drives organised" />
        <Mini icon="water_drop" value={coolingPoints.length} label="Water & shade points mapped" />
      </section>
      <p className="font-label text-label-sm text-on-surface-variant">Weights are Gemini estimates from photos. Recyclable counts are what Gemini could see, not a lab measurement.</p>
    </div>
  );
}

function Card({ title, className = "", children }: { title: string; className?: string; children: React.ReactNode }) {
  return (
    <section className={`rounded-3xl bg-surface border border-outline-variant p-5 ${className}`}>
      <h2 className="font-headline font-semibold text-title-lg text-navy mb-3">{title}</h2>
      {children}
    </section>
  );
}

function Kpi({ icon, value, label }: { icon: string; value: number | string; label: string }) {
  return (
    <div className="rounded-2xl bg-surface border border-outline-variant p-4">
      <Icon name={icon} className="text-primary text-[22px]" />
      <p className="mt-1 font-display font-bold text-[1.6rem] text-navy leading-tight tabular-nums">{value}</p>
      <p className="font-label text-label-sm text-on-surface-variant">{label}</p>
    </div>
  );
}

function Mini({ icon, value, label }: { icon: string; value: number; label: string }) {
  return (
    <div className="rounded-2xl bg-gradient-to-br from-primary-container to-surface border border-outline-variant p-4 flex items-center gap-3">
      <Icon name={icon} className="text-primary text-[28px]" />
      <div>
        <p className="font-display font-bold text-[1.4rem] text-navy leading-none">{value}</p>
        <p className="font-label text-label-sm text-on-surface-variant">{label}</p>
      </div>
    </div>
  );
}
