import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { Icon } from "./Icon";
import { Avatar } from "./Avatar";
import { useAuth } from "../lib/auth";
import { useApp } from "../lib/appContext";
import { ROLE_LABEL, isOfficial } from "../lib/roles";

interface AppShellProps {
  children: ReactNode;
  fullBleedMobile?: boolean;
  /** Landing page draws its own full-width layout. */
  bare?: boolean;
}

type NavTab = { to: string; label: string; icon: string };

const BASE_TABS: NavTab[] = [
  { to: "/map", label: "Map", icon: "map" },
  { to: "/report", label: "Report", icon: "photo_camera" },
  { to: "/plan", label: "Plan", icon: "route" },
  { to: "/drives", label: "Drives", icon: "groups" },
  { to: "/heat", label: "Heat", icon: "thermostat" },
  { to: "/leaderboard", label: "Ranks", icon: "leaderboard" },
  { to: "/impact", label: "Impact", icon: "monitoring" },
];

export function AppShell({ children, fullBleedMobile = false, bare = false }: AppShellProps) {
  const { user, profile, signOut } = useAuth();
  const { alert } = useApp();
  const navigate = useNavigate();
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const [installPrompt, setInstallPrompt] = useState<Event | null>(null);
  const [installDismissed, setInstallDismissed] = useState(false);

  useEffect(() => {
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    return () => window.removeEventListener("beforeinstallprompt", onPrompt);
  }, []);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const official = isOfficial(profile?.role);

  useEffect(() => {
    const close = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuOpen(false);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);
  useEffect(() => setMenuOpen(false), [location.pathname]);

  const tabs = official ? [{ to: "/dashboard", label: "Dashboard", icon: "space_dashboard" }, ...BASE_TABS] : BASE_TABS;
  const mobileTabs: NavTab[] = [
    { to: "/map", label: "Map", icon: "map" },
    { to: "/report", label: "Report", icon: "add_a_photo" },
    official ? { to: "/dashboard", label: "Dashboard", icon: "space_dashboard" } : { to: "/plan", label: "Plan", icon: "route" },
    { to: "/heat", label: "Heat", icon: "thermostat" },
    { to: user ? "/profile" : "/login", label: user ? "Me" : "Log in", icon: user ? "person" : "login" },
  ];

  return (
    <div className="min-h-screen bg-background text-on-background flex flex-col">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:z-[2000] focus:bg-navy focus:text-on-navy focus:px-4 focus:py-2 focus:rounded-br-2xl font-label font-semibold">
        Skip to content
      </a>
      {alert?.active && (
        <div role="alert" className={`${alert.level === "heat" ? "bg-open-red-dark" : "bg-navy"} text-white`}>
          <div className="max-w-6xl mx-auto px-4 md:px-6 py-2 flex items-center gap-2">
            <Icon name={alert.level === "heat" ? "emergency_heat" : "campaign"} className="text-[18px] shrink-0" />
            <p className="font-label font-semibold text-label-md flex-1">
              {alert.message} <span className="opacity-80 font-normal">· {alert.by}</span>
            </p>
            <Link to="/heat" className="underline font-label text-label-sm shrink-0">Water & shade</Link>
          </div>
        </div>
      )}

      <header className="sticky top-0 z-[1000] bg-surface/90 backdrop-blur border-b border-outline-variant">
        <div className="max-w-6xl mx-auto px-4 md:px-6 h-[60px] flex items-center justify-between gap-3">
          <Link to="/" className="flex items-center gap-2.5 shrink-0 rounded-md">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-primary to-[#0B5E2C] flex items-center justify-center text-on-primary shadow-sm">
              <Icon name="eco" className="text-[20px]" />
            </div>
            <div className="leading-tight">
              <p className="font-headline font-bold text-title-md text-navy leading-tight">Saaf Karachi</p>
              <p className="font-label text-label-sm text-on-surface-variant leading-tight hidden sm:block">Clean &amp; Cool Karachi</p>
            </div>
          </Link>

          <nav aria-label="Primary" className="hidden lg:flex items-center gap-0.5">
            {tabs.map((tab) => (
              <NavLink
                key={tab.to}
                to={tab.to}
                className={({ isActive }) =>
                  `inline-flex items-center gap-1.5 px-3 py-2 rounded-xl font-label font-semibold text-label-md whitespace-nowrap transition-colors ${
                    isActive ? "bg-primary-container text-primary" : "text-on-surface-variant hover:text-navy hover:bg-surface-variant"
                  }`
                }
              >
                <Icon name={tab.icon} className="text-[18px]" />
                <span>{tab.label}</span>
              </NavLink>
            ))}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            {user ? (
              <div className="relative" ref={menuRef}>
                <button
                  type="button"
                  onClick={() => setMenuOpen((v) => !v)}
                  aria-haspopup="menu"
                  aria-expanded={menuOpen}
                  className="flex items-center gap-2 rounded-full pl-1 pr-2 py-1 hover:bg-surface-variant"
                >
                  <Avatar name={profile?.name || user.displayName || "You"} size={34} />
                  <span className="hidden md:block text-left leading-tight">
                    <span className="block font-label font-semibold text-label-md text-navy max-w-[120px] truncate">{profile?.name || user.displayName || "You"}</span>
                    <span className="block font-label text-label-sm text-on-surface-variant">{profile ? ROLE_LABEL[profile.role] : "…"}</span>
                  </span>
                  <Icon name="expand_more" className="text-[18px] text-on-surface-variant hidden md:block" />
                </button>
                {menuOpen && (
                  <div role="menu" className="absolute right-0 mt-2 w-56 bg-surface rounded-2xl border border-outline-variant shadow-xl p-1.5 z-[1100]">
                    <MenuItem icon="person" label="My profile" onClick={() => navigate("/profile")} />
                    {official && <MenuItem icon="space_dashboard" label="Dashboard" onClick={() => navigate("/dashboard")} />}
                    <MenuItem icon="groups" label="Clean-up drives" onClick={() => navigate("/drives")} />
                    <MenuItem icon="leaderboard" label="Leaderboard" onClick={() => navigate("/leaderboard")} />
                    <MenuItem icon="monitoring" label="City impact" onClick={() => navigate("/impact")} />
                    <div className="h-px bg-outline-variant my-1" />
                    <MenuItem
                      icon="logout"
                      label="Log out"
                      onClick={async () => {
                        await signOut();
                        navigate("/");
                      }}
                    />
                  </div>
                )}
              </div>
            ) : (
              <>
                <Link to="/login" className="hidden sm:inline-flex px-4 py-2 rounded-xl font-label font-semibold text-label-md text-navy hover:bg-surface-variant">
                  Log in
                </Link>
                <Link to="/signup" className="inline-flex px-4 py-2 rounded-xl font-label font-semibold text-label-md bg-primary text-on-primary shadow-sm hover:opacity-95">
                  Sign up
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main
        id="main"
        className={`flex-1 flex flex-col w-full ${
          bare
            ? "pb-20 lg:pb-0"
            : fullBleedMobile
              ? "pb-[68px] lg:pb-6 md:max-w-6xl md:mx-auto md:px-6 md:pt-5"
              : "max-w-6xl mx-auto px-4 md:px-6 pt-5 pb-24 lg:pb-12"
        }`}
      >
        {children}
      </main>

      {installPrompt && !installDismissed && (
        <div className="fixed bottom-24 lg:bottom-6 left-4 right-4 sm:left-auto sm:right-6 sm:max-w-sm z-[1100] rounded-3xl bg-navy text-white p-4 shadow-2xl flex items-center gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-primary">
            <Icon name="eco" className="text-[24px]" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="font-label font-bold text-label-md">Install Saaf Karachi</p>
            <p className="font-body text-body-md text-white/75">Home screen se ek tap mein report karo.</p>
          </div>
          <button
            type="button"
            className="shrink-0 rounded-full bg-sun-yellow px-4 py-2 font-label font-bold text-label-md text-navy"
            onClick={async () => {
              const promptEvent = installPrompt as Event & { prompt: () => Promise<void> };
              await promptEvent.prompt().catch(() => {});
              setInstallPrompt(null);
            }}
          >
            Install
          </button>
          <button type="button" aria-label="Dismiss install prompt" className="shrink-0 text-white/70" onClick={() => setInstallDismissed(true)}>
            <Icon name="close" className="text-[20px]" />
          </button>
        </div>
      )}

      <nav aria-label="Mobile" className="lg:hidden fixed bottom-0 inset-x-0 z-[1000] bg-surface/95 backdrop-blur border-t border-outline-variant px-1 pt-1.5 pb-[max(6px,env(safe-area-inset-bottom))] grid grid-cols-5">
        {mobileTabs.map((tab) =>
          tab.to === "/report" ? (
            <NavLink key={tab.to} to={tab.to} className="flex flex-col items-center gap-0.5" aria-label="Report a pile">
              <span className="-mt-6 flex h-14 w-14 items-center justify-center rounded-full bg-primary text-on-primary shadow-[0_8px_24px_rgba(14,124,58,0.45)] ring-4 ring-surface active:scale-95 transition-transform">
                <Icon name="add_a_photo" filled className="text-[26px]" />
              </span>
              <span className="font-label font-bold text-[11px] leading-tight text-primary">{tab.label}</span>
            </NavLink>
          ) : (
            <NavLink
              key={tab.to}
              to={tab.to}
              className={({ isActive }) =>
                `flex flex-col items-center gap-0.5 py-1 rounded-xl ${isActive ? "text-primary" : "text-on-surface-variant"}`
              }
            >
              {({ isActive }) => (
                <>
                  <span className={`px-4 py-0.5 rounded-full ${isActive ? "bg-primary-container" : ""}`}>
                    <Icon name={tab.icon} filled={isActive} className="text-[22px]" />
                  </span>
                  <span className="font-label font-semibold text-[11px] leading-tight">{tab.label}</span>
                </>
              )}
            </NavLink>
          )
        )}
      </nav>
    </div>
  );
}

function MenuItem({ icon, label, onClick }: { icon: string; label: string; onClick: () => void }) {
  return (
    <button type="button" role="menuitem" onClick={onClick} className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-left font-label font-semibold text-label-md text-navy hover:bg-surface-variant">
      <Icon name={icon} className="text-[20px] text-on-surface-variant" />
      {label}
    </button>
  );
}
