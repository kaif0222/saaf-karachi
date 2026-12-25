import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ensureSignedIn } from "../lib/firebase";
import { useAuth } from "../lib/auth";
import { DEMO_PEOPLE, DEMO_PASSWORD } from "./AuthPages";
import { cleanlinessScore, scrapValuePkr } from "../lib/value";
import { Icon } from "../components/Icon";
import { useApp } from "../lib/appContext";
import { ActivityFeed } from "../components/ActivityFeed";
import { ROLE_FEATURES, ROLE_LABEL, type Role } from "../lib/roles";

const STEPS = [
  { icon: "add_a_photo", title: "Report", text: "Snap the pile. GPS pins it, Gemini spots recyclables and hazards in seconds." },
  { icon: "volunteer_activism", title: "Claim & clean", text: "A volunteer claims it, cleans it, and uploads an after-photo. Gemini checks it's really clean." },
  { icon: "verified", title: "Verified on the map", text: "The pin turns green for everyone, points go to the volunteer and their town." },
];

const FEATURES = [
  { icon: "auto_awesome", title: "Gemini recycling scan", text: "Counts bottles, bags and cans, flags broken glass and medical waste." },
  { icon: "fact_check", title: "Before/after proof", text: "AI compares photos and catches fake or wrong-place clean-ups." },
  { icon: "route", title: "Clean-up route planner", text: "Best piles for your time and team, real street route, water stops, kit list." },
  { icon: "thermostat", title: "Live heat warnings", text: "Feels-like temperature, safest hour to clean, nearest water and shade." },
  { icon: "insights", title: "AI hotspot forecast", text: "Predicts where dumping will come back so towns act before it piles up." },
  { icon: "account_balance", title: "Chain of command", text: "UC → Town → Mayor escalation, truck dispatch and city-wide alerts." },
  { icon: "groups", title: "Clean-up drives", text: "Organise a Saturday drive, share it, see who's coming." },
  { icon: "share", title: "WhatsApp ready", text: "One tap sends the pile with location to your mohalla group." },
];

const HIERARCHY: Role[] = ["mayor", "town_chairman", "uc_chairman", "volunteer", "citizen"];
const ROLE_ICON: Record<Role, string> = {
  mayor: "account_balance",
  town_chairman: "location_city",
  uc_chairman: "holiday_village",
  volunteer: "volunteer_activism",
  citizen: "person",
};

export function LandingPage() {
  const { piles, volunteers, coolingPoints, heat } = useApp();
  const { user } = useAuth();
  const cleaned = piles.filter((p) => p.status === "cleaned");
  const kg = cleaned.reduce((s, p) => s + (p.estimatedKg || 0), 0);
  const open = piles.filter((p) => p.status === "open").length;
  const score = cleanlinessScore(piles);

  return (
    <div className="flex flex-col">
      {/* Hero */}
      <section className="relative overflow-hidden bg-gradient-to-br from-[#06331A] via-primary to-[#0B5E2C] text-white">
        <div className="absolute inset-0 opacity-25 bg-[url('/seed/pile-karachi.jpg')] bg-cover bg-center mix-blend-luminosity" aria-hidden="true" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#06331A] via-transparent to-transparent" aria-hidden="true" />
        <div className="relative max-w-6xl mx-auto px-4 md:px-6 pt-14 pb-16 md:pt-24 md:pb-24 grid md:grid-cols-12 gap-10 items-center">
          <div className="md:col-span-7 fade-up">
            <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 backdrop-blur font-label font-semibold text-label-sm">
              <span className="w-2 h-2 rounded-full bg-sun-yellow animate-pulse" /> Live in Karachi · {heat.loaded ? `feels like ${heat.feelsLike} °C now` : "loading weather"}
            </span>
            <h1 className="mt-4 font-display font-bold text-[2.4rem] leading-[1.1] md:text-[3.4rem] tracking-tight">
              A cleaner, cooler Karachi, <span className="text-sun-yellow">one street at a time.</span>
            </h1>
            <p className="mt-3 font-label font-semibold text-sun-yellow text-label-lg">Apni gali, apni zimmedari.</p>
            <p className="mt-2 text-[1.05rem] md:text-[1.15rem] text-white/85 max-w-xl">
              Report garbage in seconds, rally volunteers to clean it with AI-verified proof, and stay safe in the heat with water and shade near you.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link to={user ? "/report" : "/signup"} className="inline-flex items-center gap-2 min-h-[52px] px-6 rounded-2xl bg-sun-yellow text-navy font-label font-bold text-label-lg shadow-lg hover:brightness-105">
                <Icon name="add_a_photo" className="text-[20px]" /> {user ? "Report a pile" : "Join free"}
              </Link>
              <Link to="/map" className="inline-flex items-center gap-2 min-h-[52px] px-6 rounded-2xl bg-white/10 border border-white/30 font-label font-semibold text-label-lg hover:bg-white/20">
                <Icon name="map" className="text-[20px]" /> Open live map
              </Link>
            </div>
          </div>
          <div className="md:col-span-5 grid grid-cols-2 gap-3 fade-up fade-up-1">
            <Stat value={piles.length} label="Piles reported" icon="report" />
            <Stat value={cleaned.length} label="Spots cleaned" icon="check_circle" />
            <Stat value={`${kg} kg`} label="Waste removed" icon="scale" />
            <Stat value={volunteers.length} label="Volunteers" icon="groups" />
            <Stat value={open} label="Need help now" icon="priority_high" tone="red" />
            <Stat value={coolingPoints.length} label="Water & shade points" icon="water_drop" tone="blue" />
            <div className="col-span-2 rounded-2xl bg-sun-yellow p-4 text-navy">
              <div className="flex items-center justify-between">
                <p className="font-label font-bold text-label-md">Karachi Cleanliness Score</p>
                <p className="font-display font-bold text-[1.7rem] leading-none tabular-nums">{score}<span className="text-[1rem]">/100</span></p>
              </div>
              <div className="mt-2 h-2.5 rounded-full bg-navy/15 overflow-hidden" role="progressbar" aria-valuenow={score} aria-valuemin={0} aria-valuemax={100} aria-label="Karachi Cleanliness Score">
                <div className="h-full rounded-full bg-primary transition-all duration-700" style={{ width: `${score}%` }} />
              </div>
              <p className="mt-1.5 font-label text-label-sm">Live from verified clean-ups vs urgent open piles. Har safai score barhati hai.</p>
            </div>
          </div>
        </div>
      </section>

      {/* How it works */}
      <section className="max-w-6xl mx-auto px-4 md:px-6 py-16 w-full">
        <SectionTitle kicker="How it works" title="From report to clean in three steps" />
        <div className="mt-8 grid md:grid-cols-3 gap-4">
          {STEPS.map((s, i) => (
            <div key={s.title} className="card-lift relative rounded-3xl bg-surface border border-outline-variant p-6 shadow-[0_6px_24px_rgba(20,33,90,0.06)]">
              <span className="absolute top-5 right-5 font-display font-bold text-[2.5rem] text-surface-variant leading-none">{i + 1}</span>
              <div className="w-12 h-12 rounded-2xl bg-primary-container text-primary flex items-center justify-center mb-4">
                <Icon name={s.icon} className="text-[26px]" />
              </div>
              <h3 className="font-headline font-semibold text-headline-md text-navy">{s.title}</h3>
              <p className="mt-1.5 font-body text-body-lg text-on-surface-variant">{s.text}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Before / after proof */}
      <section className="max-w-6xl mx-auto px-4 md:px-6 pb-16 w-full">
        <BeforeAfterSlider />
        <p className="mt-3 text-center font-body text-body-md text-on-surface-variant">
          Every clean-up needs an after-photo. Gemini compares it with the report photo before the pin turns green.
        </p>
      </section>

      {/* Features */}
      <section className="bg-surface border-y border-outline-variant">
        <div className="max-w-6xl mx-auto px-4 md:px-6 py-16">
          <SectionTitle kicker="Features" title="Everything a city clean-up needs" />
          <div className="mt-8 grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {FEATURES.map((f) => (
              <div key={f.title} className="card-lift rounded-2xl p-5 bg-background border border-outline-variant hover:border-primary/40">
                <Icon name={f.icon} className="text-primary text-[26px]" />
                <h3 className="mt-3 font-title font-semibold text-title-lg text-navy">{f.title}</h3>
                <p className="mt-1 font-body text-body-md text-on-surface-variant">{f.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Live */}
      <section className="max-w-6xl mx-auto px-4 md:px-6 pt-16 w-full grid lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-5">
          <p className="font-label font-bold text-label-md uppercase tracking-wider text-primary">Happening now</p>
          <h2 className="mt-1 font-display font-bold text-[1.8rem] md:text-[2.2rem] leading-tight text-navy">Real people, real streets, right now</h2>
          <p className="mt-2 font-body text-body-lg text-on-surface-variant">Every report, claim and verified clean-up shows up here the moment it happens, across all 25 towns.</p>
          <Link to="/impact" className="mt-5 inline-flex items-center gap-2 px-5 py-3 rounded-2xl bg-navy text-on-navy font-label font-semibold text-label-lg">
            <Icon name="monitoring" className="text-[20px]" /> See city impact
          </Link>
        </div>
        <div className="lg:col-span-7"><ActivityFeed piles={piles} limit={6} /></div>
      </section>

      {/* Hierarchy */}
      <section className="max-w-6xl mx-auto px-4 md:px-6 py-16 w-full">
        <SectionTitle kicker="Built for Karachi's local government" title="Everyone has a role, from the Mayor to your mohalla" />
        <p className="mt-2 font-body text-body-lg text-on-surface-variant max-w-2xl">
          Karachi Metropolitan Corporation → 25 Towns → 246 Union Councils → volunteers and citizens. Problems flow up, help flows down.
        </p>
        <ol className="mt-8 grid gap-3">
          {HIERARCHY.map((r, i) => (
            <li key={r} className="rounded-2xl bg-surface border border-outline-variant p-5 grid md:grid-cols-12 gap-3 items-start" style={{ marginLeft: `${Math.min(i, 4) * 12}px` }}>
              <div className="md:col-span-4 flex items-center gap-3">
                <span className={`w-11 h-11 rounded-xl flex items-center justify-center ${i < 3 ? "bg-navy text-on-navy" : "bg-primary-container text-primary"}`}>
                  <Icon name={ROLE_ICON[r]} className="text-[24px]" />
                </span>
                <div>
                  <p className="font-headline font-semibold text-title-lg text-navy">{ROLE_LABEL[r]}</p>
                  <p className="font-label text-label-sm text-on-surface-variant">Level {5 - i}</p>
                </div>
              </div>
              <ul className="md:col-span-8 flex flex-wrap gap-2">
                {ROLE_FEATURES[r].map((f) => (
                  <li key={f} className="px-3 py-1.5 rounded-full bg-surface-variant font-label text-label-md text-navy">{f}</li>
                ))}
              </ul>
            </li>
          ))}
        </ol>
      </section>

      {/* Demo people */}
      <section className="max-w-6xl mx-auto px-4 md:px-6 pb-16 w-full">
        <p className="font-label font-bold text-label-md uppercase tracking-wider text-primary">Chain of command</p>
        <h2 className="mt-1 font-display font-bold text-[1.8rem] leading-tight text-navy">Ek tap mein kisi bhi shakhs ban jao</h2>
        <p className="mt-2 max-w-2xl font-body text-body-lg text-on-surface-variant">
          Citizen se Mayor tak - har role ka demo account tayyar hai, sab ka password ek hi hai. Card dabao, seedha us shakhs ke dashboard mein.
        </p>
        <DemoPeopleCards />
      </section>

      {/* Try it live */}
      <section className="max-w-6xl mx-auto px-4 md:px-6 pb-16 w-full">
        <div className="rounded-3xl border border-primary/30 bg-primary-container/50 p-6 md:p-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display font-bold text-[1.5rem] leading-tight text-navy">Judges &amp; visitors: try it live in 10 seconds</h2>
              <p className="mt-1 font-body text-body-lg text-on-surface-variant">One-tap demo accounts are on the login page. Or report a pile with the sample photo and watch Gemini scan it.</p>
            </div>
            <span className="inline-flex items-center gap-2 rounded-full bg-surface px-3 py-1.5 font-label font-semibold text-label-md text-primary">
              <span className="w-2 h-2 rounded-full bg-primary animate-pulse" /> {piles.length} reports live now
            </span>
          </div>
          <div className="mt-5 grid sm:grid-cols-3 gap-3">
            <Link to="/login" className="card-lift rounded-2xl bg-surface border border-outline-variant p-4">
              <Icon name="account_balance" className="text-navy text-[24px]" />
              <p className="mt-2 font-title font-semibold text-title-lg text-navy">Be the Mayor</p>
              <p className="font-body text-body-md text-on-surface-variant">City dashboard, 25 towns ranked, broadcast a heat alert.</p>
            </Link>
            <Link to="/report" className="card-lift rounded-2xl bg-surface border border-outline-variant p-4">
              <Icon name="auto_awesome" className="text-primary text-[24px]" />
              <p className="mt-2 font-title font-semibold text-title-lg text-navy">Watch Gemini scan</p>
              <p className="font-body text-body-md text-on-surface-variant">Use the sample photo - recyclables, hazards and priority in seconds.</p>
            </Link>
            <Link to="/heat" className="card-lift rounded-2xl bg-surface border border-outline-variant p-4">
              <Icon name="thermostat" className="text-heat-orange text-[24px]" />
              <p className="mt-2 font-title font-semibold text-title-lg text-navy">Simulate a heatwave</p>
              <p className="font-body text-body-md text-on-surface-variant">See warnings and the nearest water and shade points.</p>
            </Link>
          </div>
          <TryScan />
        </div>
      </section>

      {/* CTA */}
      <section className="max-w-6xl mx-auto px-4 md:px-6 pb-20 w-full">
        <div className="rounded-3xl bg-gradient-to-r from-navy to-[#22318A] text-white p-8 md:p-12 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div>
            <h2 className="font-display font-bold text-[1.9rem] leading-tight">Your street is waiting.</h2>
            <p className="mt-2 text-white/80 text-[1.05rem]">{open} piles need a volunteer right now.</p>
          </div>
          <div className="flex gap-3">
            <Link to="/map" className="px-6 py-3.5 rounded-2xl bg-sun-yellow text-navy font-label font-bold text-label-lg">Find a pile</Link>
            {!user && <Link to="/signup" className="px-6 py-3.5 rounded-2xl border border-white/40 font-label font-semibold text-label-lg">Create account</Link>}
          </div>
        </div>
        <p className="mt-8 text-center font-label text-label-sm text-on-surface-variant">
          Built for CodeStorm Karachi Hack Day 2026 · Gemini · Firebase · Google Cloud · OpenStreetMap · Open-Meteo
        </p>
      </section>
    </div>
  );
}

function Stat({ value, label, icon, tone }: { value: number | string; label: string; icon: string; tone?: "red" | "blue" }) {
  const c = tone === "red" ? "text-[#FF8A8C]" : tone === "blue" ? "text-[#8FD0FF]" : "text-sun-yellow";
  return (
    <div className="rounded-2xl bg-white/10 backdrop-blur border border-white/15 p-4">
      <Icon name={icon} className={`${c} text-[22px]`} />
      <p className="mt-1 font-display font-bold text-[1.7rem] leading-tight tabular-nums">{value}</p>
      <p className="font-label text-label-sm text-white/75">{label}</p>
    </div>
  );
}

function SectionTitle({ kicker, title }: { kicker: string; title: string }) {
  return (
    <div>
      <p className="font-label font-bold text-label-md uppercase tracking-wider text-primary">{kicker}</p>
      <h2 className="mt-1 font-display font-bold text-[1.8rem] md:text-[2.2rem] leading-tight text-navy">{title}</h2>
    </div>
  );
}

function BeforeAfterSlider() {
  const [pos, setPos] = useState(50);
  return (
    <div className="relative overflow-hidden rounded-3xl border border-outline-variant shadow-[0_6px_24px_rgba(20,33,90,0.08)] select-none">
      <img src="/seed/pile-street-cleaned.jpg" alt="Street after a verified clean-up" className="h-72 md:h-96 w-full object-cover" loading="lazy" />
      <div className="absolute inset-0 overflow-hidden" style={{ width: `${pos}%` }}>
        <img src="/seed/pile-street.jpg" alt="Garbage pile before clean-up" className="h-72 md:h-96 object-cover" style={{ width: "100vw", maxWidth: "none" }} loading="lazy" />
      </div>
      <span className="absolute left-4 top-4 inline-flex items-center gap-1.5 rounded-full bg-open-red-dark px-3 py-1 font-label font-bold text-label-md text-white">
        <Icon name="report" className="text-[16px]" /> Before
      </span>
      <span className="absolute right-4 top-4 inline-flex items-center gap-1.5 rounded-full bg-primary px-3 py-1 font-label font-bold text-label-md text-white">
        <Icon name="verified" className="text-[16px]" /> After - Gemini verified
      </span>
      <div className="absolute inset-y-0 w-1 bg-white shadow-[0_0_12px_rgba(0,0,0,0.45)]" style={{ left: `calc(${pos}% - 2px)` }} aria-hidden="true">
        <span className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 flex h-11 w-11 items-center justify-center rounded-full bg-white text-navy shadow-lg">
          <Icon name="swap_horiz" className="text-[22px]" />
        </span>
      </div>
      <input
        type="range"
        min={0}
        max={100}
        value={pos}
        onChange={(e) => setPos(Number(e.target.value))}
        aria-label="Drag to compare before and after the clean-up"
        className="absolute inset-0 h-full w-full cursor-ew-resize opacity-0"
      />
    </div>
  );
}

type ScanResult = {
  recyclables: { label: string; count: number }[];
  hazards: string[];
  tip: string;
  priorityScore: number;
  estimatedKg: number;
};

/** One-tap Gemini demo for judges: scans the sample pile photo live. */
function TryScan() {
  const [state, setState] = useState<"idle" | "loading" | "done" | "error">("idle");
  const [result, setResult] = useState<ScanResult | null>(null);
  const run = async () => {
    setState("loading");
    try {
      const user = await ensureSignedIn();
      const token = await user.getIdToken();
      const resp = await fetch("/api/scan-pile", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ image: "/seed/pile-street.jpg", size: "Medium", area: "Karachi" }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data?.error || "scan failed");
      setResult(data as ScanResult);
      setState("done");
    } catch {
      setState("error");
    }
  };
  return (
    <div className="mt-4 rounded-2xl bg-navy p-5 text-white">
      <div className="flex flex-wrap items-center gap-4">
        <img src="/seed/pile-street.jpg" alt="Sample garbage pile" className="h-20 w-28 rounded-xl object-cover" loading="lazy" />
        <div className="min-w-[220px] flex-1">
          <p className="font-title font-semibold text-title-lg">See Gemini think, live</p>
          <p className="font-body text-body-md text-white/75">One tap scans this sample pile - recyclables, hazards, priority, scrap value. No sign-up.</p>
        </div>
        <button
          type="button"
          onClick={run}
          disabled={state === "loading"}
          className="inline-flex min-h-[52px] items-center gap-2 rounded-full bg-sun-yellow px-6 font-label font-bold text-label-lg text-navy disabled:opacity-70"
        >
          <Icon name={state === "loading" ? "progress_activity" : "auto_awesome"} className={`text-[20px] ${state === "loading" ? "animate-spin" : ""}`} />
          {state === "loading" ? "Gemini is scanning..." : state === "done" ? "Scan again" : "Scan this pile"}
        </button>
      </div>
      {state === "error" && <p className="mt-3 font-body text-body-md text-[#FFB3B5]">Scan could not run right now - try the Report page sample photo instead.</p>}
      {state === "done" && result && (
        <div className="mt-4 flex flex-wrap gap-2" aria-live="polite">
          {result.recyclables.map((r, i) => (
            <span key={i} className="rounded-full bg-white/12 px-3 py-1.5 font-label font-semibold text-label-md tabular-nums">{r.label} x{r.count}</span>
          ))}
          {result.hazards.map((h, i) => (
            <span key={i} className="inline-flex items-center gap-1 rounded-full bg-open-red-dark px-3 py-1.5 font-label font-semibold text-label-md">
              <Icon name="warning" className="text-[15px]" /> {h}
            </span>
          ))}
          <span className="rounded-full bg-sun-yellow px-3 py-1.5 font-label font-bold text-label-md text-navy tabular-nums">
            Priority {result.priorityScore}/10 · ~{result.estimatedKg} kg · scrap ~Rs {scrapValuePkr(result.recyclables)}
          </span>
        </div>
      )}
    </div>
  );
}

function DemoPeopleCards() {
  const { logIn } = useAuth();
  const navigate = useNavigate();
  const [busyEmail, setBusyEmail] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const enter = async (email: string, label: string) => {
    setBusyEmail(email);
    setFailed(false);
    try {
      await logIn(email, DEMO_PASSWORD);
      navigate(label.includes("Volunteer") || label.includes("Citizen") ? "/map" : "/dashboard");
    } catch {
      setFailed(true);
      setBusyEmail(null);
    }
  };
  return (
    <div className="mt-6">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {DEMO_PEOPLE.map((d) => (
          <article key={d.email} className="card-lift flex flex-col rounded-3xl border border-outline-variant bg-surface p-5 shadow-[0_4px_16px_rgba(20,33,90,0.06)]">
            <span className="flex h-14 w-14 items-center justify-center rounded-full bg-primary-container font-headline font-bold text-headline-md text-primary">
              {d.name.charAt(0)}
            </span>
            <h3 className="mt-3 flex items-start gap-1.5 font-title font-semibold text-title-lg leading-snug text-navy">
              <Icon name={d.icon} className="mt-0.5 shrink-0 text-[19px] text-primary" /> {d.name}
            </h3>
            <p className="mt-1 font-label font-bold text-label-md text-primary">{d.label}</p>
            <p className="mt-2 flex-1 font-body text-body-md text-on-surface-variant">{d.tryThis}</p>
            <p className="mt-3 rounded-xl bg-surface-variant px-3 py-2 font-label text-label-sm text-navy break-all">
              {d.email}
              <span className="block font-semibold">Password: {DEMO_PASSWORD}</span>
            </p>
            <button
              type="button"
              disabled={busyEmail !== null}
              onClick={() => enter(d.email, d.label)}
              className="mt-4 inline-flex min-h-[48px] items-center justify-center gap-2 rounded-full bg-navy font-label font-bold text-label-md text-on-navy disabled:opacity-60"
            >
              <Icon name={busyEmail === d.email ? "progress_activity" : "login"} className={`text-[18px] ${busyEmail === d.email ? "animate-spin" : ""}`} />
              {busyEmail === d.email ? "Login ho raha hai..." : "Is shakhs ban kar dekho"}
            </button>
          </article>
        ))}
      </div>
      {failed && (
        <p role="alert" className="mt-3 font-body text-body-md text-open-red">
          Login nahi ho saka - <Link to="/login" className="font-semibold underline">login page se try karo</Link>.
        </p>
      )}
    </div>
  );
}
