import type { ReactNode } from "react";
import type { AppScreen } from "../types";
import { Icon } from "./Icon";

interface AppShellProps {
  currentScreen: AppScreen;
  onNavigate: (screen: AppScreen) => void;
  children: ReactNode;
  fullBleedMobile?: boolean;
}

type NavTab = {
  id: AppScreen;
  label: string;
  icon: string;
  matches: AppScreen[];
};

const NAV_TABS: NavTab[] = [
  {
    id: "map",
    label: "Map",
    icon: "map",
    matches: ["map", "pile-open", "pile-claimed", "cleanup-done"],
  },
  {
    id: "report",
    label: "Report",
    icon: "photo_camera",
    matches: ["report", "scan-result"],
  },
  {
    id: "heat",
    label: "Heat",
    icon: "thermostat",
    matches: ["heat"],
  },
  {
    id: "leaderboard",
    label: "Leaderboard",
    icon: "leaderboard",
    matches: ["leaderboard"],
  },
];

export function AppShell({
  currentScreen,
  onNavigate,
  children,
  fullBleedMobile = false,
}: AppShellProps) {
  return (
    <div className="min-h-screen bg-background text-on-background flex flex-col">
      {/* Shared App Header */}
      <header className="sticky top-0 z-30 bg-surface border-b border-outline-variant">
        <div className="max-w-6xl mx-auto px-4 md:px-6 h-[60px] flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => onNavigate("map")}
            className="flex items-center gap-2.5 text-left shrink-0 rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            <div className="w-9 h-9 rounded-xl bg-primary flex items-center justify-center text-on-primary shrink-0">
              <Icon name="eco" className="text-[20px]" />
            </div>
            <div className="leading-tight">
              <h1 className="font-headline font-semibold text-title-md text-navy leading-tight whitespace-nowrap">
                Saaf Karachi
              </h1>
              <p className="font-label text-label-sm text-on-surface-variant leading-tight whitespace-nowrap">
                Clean &amp; Cool Karachi
              </p>
            </div>
          </button>

          {/* Desktop Navigation Tabs */}
          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-1 bg-surface-variant p-1 rounded-xl border border-outline-variant"
          >
            {NAV_TABS.map((tab) => {
              const active = tab.matches.includes(currentScreen);
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => onNavigate(tab.id)}
                  aria-current={active ? "page" : undefined}
                  className={`inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg font-label text-label-md whitespace-nowrap shrink-0 transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
                    active
                      ? "bg-surface text-primary shadow-sm"
                      : "text-on-surface-variant hover:text-navy"
                  }`}
                >
                  <Icon name={tab.icon} filled={active} className="text-[18px]" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Location Pill */}
          <div className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-primary-container text-on-primary-container shrink-0">
            <Icon name="location_on" className="text-[15px]" />
            <span className="font-label font-medium text-label-sm whitespace-nowrap">Karachi</span>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main
        className={`flex-1 flex flex-col w-full ${
          fullBleedMobile
            ? "pb-[68px] md:pb-6 md:max-w-6xl md:mx-auto md:px-6 md:pt-5"
            : "max-w-6xl mx-auto px-4 md:px-6 pt-4 pb-24 md:pb-10"
        }`}
      >
        {children}
      </main>

      {/* Mobile Shared Bottom Navigation */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-30 bg-surface border-t border-outline-variant px-2 py-2 grid grid-cols-4 items-center"
      >
        {NAV_TABS.map((tab) => {
          const active = tab.matches.includes(currentScreen);
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onNavigate(tab.id)}
              aria-current={active ? "page" : undefined}
              className={`flex flex-col items-center justify-center gap-0.5 py-1 rounded-lg transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-primary ${
                active ? "text-primary" : "text-on-surface-variant hover:text-navy"
              }`}
            >
              <Icon name={tab.icon} filled={active} className="text-[22px]" />
              <span className="font-label font-medium text-label-sm leading-tight whitespace-nowrap">
                {tab.label}
              </span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
