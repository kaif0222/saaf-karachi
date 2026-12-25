import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Icon } from "../components/Icon";
import { authErrorMessage, useAuth } from "../lib/auth";
import { TOWNS } from "../data/karachi";
import type { Role } from "../lib/roles";

/** One demo person per role in the chain of command - one tap to log in. */
export const DEMO_PEOPLE = [
  {
    name: "Murtaza Wahab (Demo)",
    label: "Mayor of Karachi",
    email: "mayor@saafkarachi.app",
    icon: "account_balance",
    tryThis: "All 25 towns ranked, city-wide heat alert, appoint officials",
  },
  {
    name: "Town Chairman (Demo)",
    label: "Town Chairman - New Karachi",
    email: "town@saafkarachi.app",
    icon: "location_city",
    tryThis: "Town dashboard, dispatch a truck, escalations from UCs",
  },
  {
    name: "UC Chairman (Demo)",
    label: "UC Chairman - Nagan Chowrangi",
    email: "uc@saafkarachi.app",
    icon: "home_pin",
    tryThis: "Your UC's piles, escalate what volunteers cannot clear",
  },
  {
    name: "Ayesha Khan",
    label: "Volunteer",
    email: "volunteer@saafkarachi.app",
    icon: "volunteer_activism",
    tryThis: "Claim a pile, clean it, Gemini verifies your after-photo",
  },
  {
    name: "Hamza Ali",
    label: "Citizen",
    email: "citizen@saafkarachi.app",
    icon: "campaign",
    tryThis: "Report a pile with a photo and watch Gemini scan it",
  },
];
export const DEMO_PASSWORD = "SaafKarachi2026";

function AuthLayout({ title, subtitle, children }: { title: string; subtitle: string; children: ReactNode }) {
  return (
    <div className="flex-1 grid lg:grid-cols-2 gap-8 items-start lg:items-center max-w-5xl mx-auto w-full py-4 lg:py-10">
      <aside className="hidden lg:flex flex-col justify-between rounded-3xl bg-gradient-to-br from-[#06331A] via-primary to-[#0B5E2C] text-white p-10 min-h-[560px] relative overflow-hidden">
        <div className="absolute inset-0 opacity-20 bg-[url('/seed/pile-street-cleaned.jpg')] bg-cover bg-center" aria-hidden="true" />
        <div className="relative">
          <Icon name="eco" className="text-[40px] text-sun-yellow" />
          <h2 className="mt-4 font-display font-bold text-[2rem] leading-tight">Every clean street starts with one report.</h2>
        </div>
        <ul className="relative flex flex-col gap-3 text-white/90">
          {["Gemini scans every photo for recyclables", "Volunteers earn points and badges", "Officials see their town live"].map((t) => (
            <li key={t} className="flex items-center gap-2"><Icon name="check_circle" className="text-sun-yellow text-[20px]" />{t}</li>
          ))}
        </ul>
      </aside>
      <div className="w-full max-w-md mx-auto">
        <h1 className="font-display font-bold text-[1.9rem] text-navy leading-tight">{title}</h1>
        <p className="mt-1 font-body text-body-lg text-on-surface-variant">{subtitle}</p>
        <div className="mt-6">{children}</div>
      </div>
    </div>
  );
}

function Field(props: { label: string; type?: string; value: string; onChange: (v: string) => void; autoComplete?: string; placeholder?: string; minLength?: number }) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="font-label font-semibold text-label-md text-navy">{props.label}</span>
      <input
        required
        type={props.type || "text"}
        value={props.value}
        minLength={props.minLength}
        placeholder={props.placeholder}
        autoComplete={props.autoComplete}
        onChange={(e) => props.onChange(e.target.value)}
        className="min-h-[50px] px-4 rounded-2xl border border-outline-variant bg-surface font-body text-body-lg text-navy outline-none focus:border-primary focus:ring-4 focus:ring-primary/15"
      />
    </label>
  );
}

function GoogleButton({ onClick, busy }: { onClick: () => void; busy: boolean }) {
  return (
    <button type="button" onClick={onClick} disabled={busy} className="w-full min-h-[50px] rounded-2xl border border-outline-variant bg-surface flex items-center justify-center gap-3 font-label font-semibold text-label-lg text-navy hover:bg-surface-variant disabled:opacity-60">
      <svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>
      Continue with Google
    </button>
  );
}

function Divider() {
  return (
    <div className="flex items-center gap-3 my-5">
      <span className="flex-1 h-px bg-outline-variant" />
      <span className="font-label text-label-sm text-on-surface-variant">or</span>
      <span className="flex-1 h-px bg-outline-variant" />
    </div>
  );
}

function useAfterAuth() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const { user, profile } = useAuth();
  const next = params.get("next") || "/map";
  const [wanted, setWanted] = useState(false);
  // Navigate once auth state has actually settled (works even if the page re-renders mid-login).
  useEffect(() => {
    if (wanted && user && profile) navigate(next, { replace: true });
  }, [wanted, user, profile, next, navigate]);
  return () => setWanted(true);
}

export function LoginPage() {
  const { logIn, logInWithGoogle, resetPassword } = useAuth();
  const [params] = useSearchParams();
  const done = useAfterAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(params.get("why"));

  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await fn();
      done();
    } catch (e) {
      setError(authErrorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    run(() => logIn(email.trim().toLowerCase(), password));
  };

  return (
    <AuthLayout title="Welcome back" subtitle="Log in to report, claim clean-ups and track your impact.">
      {info && <p className="mb-4 rounded-2xl bg-water-soft text-on-water-soft px-4 py-3 font-body text-body-md">{info}</p>}
      <GoogleButton busy={busy} onClick={() => run(logInWithGoogle)} />
      <Divider />
      <form onSubmit={submit} className="flex flex-col gap-4">
        <Field label="Email" type="email" value={email} onChange={setEmail} autoComplete="email" />
        <Field label="Password" type="password" value={password} onChange={setPassword} autoComplete="current-password" />
        <div className="flex justify-end -mt-1">
          <button
            type="button"
            className="font-label font-semibold text-label-md text-primary hover:underline"
            onClick={async () => {
              if (!email) return setError("Type your email first, then tap Forgot password.");
              try {
                await resetPassword(email.trim().toLowerCase());
                setInfo(`Password reset link sent to ${email}.`);
                setError(null);
              } catch (e) {
                setError(authErrorMessage(e));
              }
            }}
          >
            Forgot password?
          </button>
        </div>
        {error && <p role="alert" className="rounded-2xl bg-open-red-soft text-on-open-red-soft px-4 py-3 font-body text-body-md">{error}</p>}
        <button type="submit" disabled={busy} className="min-h-[52px] rounded-2xl bg-primary text-on-primary font-label font-bold text-label-lg disabled:opacity-60">
          {busy ? "Logging in..." : "Log in"}
        </button>
      </form>
      <p className="mt-5 text-center font-body text-body-md text-on-surface-variant">
        New here? <Link to={`/signup${params.get("next") ? `?next=${params.get("next")}` : ""}`} className="font-semibold text-primary hover:underline">Create an account</Link>
      </p>

      <section className="mt-8" aria-label="Demo accounts">
        <h2 className="font-title font-semibold text-title-lg text-navy">Demo accounts - one person per role</h2>
        <p className="mt-1 font-body text-body-md text-on-surface-variant">
          Judges: tap any person to log in as them. Password for all: <code className="font-semibold text-navy">{DEMO_PASSWORD}</code>
        </p>
        <div className="mt-3 flex flex-col gap-2.5">
          {DEMO_PEOPLE.map((d) => (
            <button
              key={d.email}
              type="button"
              disabled={busy}
              onClick={() => run(() => logIn(d.email, DEMO_PASSWORD))}
              className="card-lift flex items-center gap-3 rounded-2xl border border-outline-variant bg-surface p-3.5 text-left disabled:opacity-60"
            >
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-primary-container font-headline font-bold text-title-lg text-primary">
                {d.name.charAt(0)}
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-1.5 font-title font-semibold text-title-md text-navy">
                  <Icon name={d.icon} className="text-[18px] text-primary" /> {d.name}
                </span>
                <span className="block font-label font-semibold text-label-md text-primary">{d.label}</span>
                <span className="block font-body text-body-md text-on-surface-variant">{d.tryThis}</span>
                <span className="block font-label text-label-sm text-on-surface-variant break-all">{d.email} · Password: {DEMO_PASSWORD}</span>
              </span>
              <span className="shrink-0 rounded-full bg-navy px-3.5 py-2 font-label font-bold text-label-md text-on-navy">Log in</span>
            </button>
          ))}
        </div>
      </section>
    </AuthLayout>
  );
}

export function SignupPage() {
  const { signUp, logInWithGoogle, continueAsGuest } = useAuth();
  const done = useAfterAuth();
  const [params] = useSearchParams();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [town, setTown] = useState("Gulshan-e-Iqbal");
  const [role, setRole] = useState<Role>("volunteer");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await fn();
      done();
    } catch (e) {
      setError(authErrorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthLayout title="Create your account" subtitle="Free. Takes 30 seconds. Your clean-ups count from day one.">
      <GoogleButton busy={busy} onClick={() => run(logInWithGoogle)} />
      <Divider />
      <form
        onSubmit={(e) => {
          e.preventDefault();
          run(() => signUp({ name: name.trim(), email: email.trim().toLowerCase(), password, role, town }));
        }}
        className="flex flex-col gap-4"
      >
        <Field label="Full name" value={name} onChange={setName} autoComplete="name" placeholder="Ayesha Khan" />
        <Field label="Email" type="email" value={email} onChange={setEmail} autoComplete="email" />
        <Field label="Password" type="password" value={password} onChange={setPassword} autoComplete="new-password" minLength={6} placeholder="At least 6 characters" />
        <label className="flex flex-col gap-1.5">
          <span className="font-label font-semibold text-label-md text-navy">Your town</span>
          <select value={town} onChange={(e) => setTown(e.target.value)} className="min-h-[50px] px-4 rounded-2xl border border-outline-variant bg-surface font-body text-body-lg text-navy">
            {TOWNS.map((t) => (
              <option key={t.name} value={t.name}>{t.name} ({t.district})</option>
            ))}
          </select>
        </label>
        <fieldset className="grid grid-cols-2 gap-2">
          <legend className="font-label font-semibold text-label-md text-navy mb-1.5">I want to</legend>
          {([
            ["volunteer", "Clean up", "volunteer_activism"],
            ["citizen", "Just report", "campaign"],
          ] as const).map(([r, label, icon]) => (
            <button
              type="button"
              key={r}
              onClick={() => setRole(r)}
              aria-pressed={role === r}
              className={`flex items-center gap-2 px-4 py-3 rounded-2xl border font-label font-semibold text-label-md ${role === r ? "border-primary bg-primary-container text-primary" : "border-outline-variant text-navy"}`}
            >
              <Icon name={icon} className="text-[20px]" /> {label}
            </button>
          ))}
        </fieldset>
        {error && <p role="alert" className="rounded-2xl bg-open-red-soft text-on-open-red-soft px-4 py-3 font-body text-body-md">{error}</p>}
        <button type="submit" disabled={busy} className="min-h-[52px] rounded-2xl bg-primary text-on-primary font-label font-bold text-label-lg disabled:opacity-60">
          {busy ? "Creating account..." : "Create account"}
        </button>
      </form>
      <button
        type="button"
        disabled={busy}
        onClick={() => run(() => continueAsGuest(name.trim() || "Guest volunteer", town))}
        className="mt-3 w-full min-h-[48px] rounded-2xl font-label font-semibold text-label-md text-on-surface-variant hover:bg-surface-variant"
      >
        Continue as guest (upgrade any time)
      </button>
      <p className="mt-4 text-center font-body text-body-md text-on-surface-variant">
        Already have an account? <Link to={`/login${params.get("next") ? `?next=${params.get("next")}` : ""}`} className="font-semibold text-primary hover:underline">Log in</Link>
      </p>
      <p className="mt-2 text-center font-label text-label-sm text-on-surface-variant">Officials are appointed by the Mayor or their Town Chairman after signing up.</p>
    </AuthLayout>
  );
}
