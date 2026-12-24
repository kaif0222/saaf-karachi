import { useState } from "react";
import type { AreaEntry, VolunteerEntry } from "../types";
import { Icon } from "../components/Icon";
import { SafeImage } from "../components/SafeImage";

interface LeaderboardScreenProps {
  volunteers: VolunteerEntry[];
  areas: AreaEntry[];
}

export function LeaderboardScreen({ volunteers, areas }: LeaderboardScreenProps) {
  const [tab, setTab] = useState<"volunteers" | "areas">("volunteers");

  const sortedVolunteers = [...volunteers].sort((a, b) => b.cleanups - a.cleanups);
  const top3 = sortedVolunteers.slice(0, 3);
  const rest = sortedVolunteers.slice(3);
  const sortedAreas = [...areas].sort((a, b) => b.cleanups - a.cleanups);

  const first = top3[0];
  const second = top3[1];
  const third = top3[2];

  const renderPodiumAvatar = (entry: VolunteerEntry, isFirst: boolean) => {
    const sizeClass = isFirst ? "w-14 h-14" : "w-12 h-12";
    const borderClass = isFirst ? "border-sun-yellow" : "border-outline-variant";
    if (entry.avatarUrl) {
      return (
        <SafeImage
          src={entry.avatarUrl}
          alt={entry.name}
          fallbackIcon="person"
          className={`${sizeClass} rounded-full object-cover border-2 ${borderClass}`}
        />
      );
    }
    return (
      <div
        className={`${sizeClass} rounded-full border-2 ${borderClass} bg-primary-container text-primary flex items-center justify-center font-headline font-bold text-title-md`}
      >
        {entry.name.charAt(0)}
      </div>
    );
  };

  const VolunteersPanel = (
    <div className="flex flex-col gap-4">
      {/* Podium for Top 3 */}
      {first && second && third && (
        <section className="bg-surface rounded-2xl p-4 border border-outline-variant shadow-[0_4px_16px_rgba(20,33,90,0.06)] grid grid-cols-3 items-end gap-2 pt-5">
          {/* #2 */}
          <div className="flex flex-col items-center text-center gap-1.5">
            <div className="relative">
              {renderPodiumAvatar(second, false)}
              <span className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-navy text-on-navy font-label font-semibold text-label-sm flex items-center justify-center tabular-nums">
                2
              </span>
            </div>
            <span className="font-label font-semibold text-label-md text-navy truncate max-w-full">
              {second.shortName}
            </span>
            <div className="w-full py-2.5 px-1 rounded-t-xl bg-surface-variant flex flex-col items-center">
              <span className="font-title font-semibold text-title-md text-navy tabular-nums">
                {second.cleanups}
              </span>
              <span className="font-label text-label-sm text-on-surface-variant">clean-ups</span>
            </div>
          </div>

          {/* #1 */}
          <div className="flex flex-col items-center text-center gap-1.5">
            <Icon name="emoji_events" filled className="text-sun-yellow text-[22px]" />
            <div className="relative">
              {renderPodiumAvatar(first, true)}
              <span className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-sun-yellow text-on-sun-yellow font-label font-semibold text-label-sm flex items-center justify-center tabular-nums">
                1
              </span>
            </div>
            <span className="font-label font-semibold text-label-md text-navy truncate max-w-full">
              {first.shortName}
            </span>
            <div className="w-full py-3.5 px-1 rounded-t-xl bg-primary-container flex flex-col items-center">
              <span className="font-title font-semibold text-title-lg text-primary tabular-nums">
                {first.cleanups}
              </span>
              <span className="font-label text-label-sm text-on-primary-container">clean-ups</span>
            </div>
          </div>

          {/* #3 */}
          <div className="flex flex-col items-center text-center gap-1.5">
            <div className="relative">
              {renderPodiumAvatar(third, false)}
              <span className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-navy text-on-navy font-label font-semibold text-label-sm flex items-center justify-center tabular-nums">
                3
              </span>
            </div>
            <span className="font-label font-semibold text-label-md text-navy truncate max-w-full">
              {third.shortName}
            </span>
            <div className="w-full py-2 px-1 rounded-t-xl bg-surface-variant flex flex-col items-center">
              <span className="font-title font-semibold text-title-md text-navy tabular-nums">
                {third.cleanups}
              </span>
              <span className="font-label text-label-sm text-on-surface-variant">clean-ups</span>
            </div>
          </div>
        </section>
      )}

      {/* Ranked List */}
      <div className="flex flex-col gap-2.5">
        {rest.map((entry, idx) => {
          const rank = idx + 4;
          if (entry.isCurrentUser) {
            return (
              <div
                key={entry.id}
                className="rounded-2xl p-3.5 bg-sun-yellow-soft border border-sun-yellow flex items-center justify-between gap-3 shadow-sm"
              >
                <div className="flex items-center gap-3">
                  <span className="w-7 h-7 rounded-full bg-sun-yellow text-on-sun-yellow font-label font-semibold text-label-md flex items-center justify-center tabular-nums">
                    #{rank}
                  </span>
                  <div>
                    <p className="font-title font-semibold text-title-md text-navy">{entry.name}</p>
                    <p className="font-body text-body-md text-on-sun-yellow-soft">{entry.area}</p>
                  </div>
                </div>
                <span className="font-title font-semibold text-title-md text-navy tabular-nums">
                  {entry.cleanups} clean-ups
                </span>
              </div>
            );
          }

          return (
            <div
              key={entry.id}
              className="bg-surface rounded-2xl p-3.5 border border-outline-variant flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-3">
                <span className="w-7 h-7 rounded-full bg-surface-variant text-navy font-label font-semibold text-label-md flex items-center justify-center tabular-nums">
                  {rank}
                </span>
                <div>
                  <p className="font-title font-semibold text-title-md text-navy">{entry.name}</p>
                  <p className="font-body text-body-md text-on-surface-variant">{entry.area}</p>
                </div>
              </div>
              <span className="font-label font-semibold text-label-md text-primary tabular-nums">
                {entry.cleanups} clean-ups
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );

  const AreasPanel = (
    <div className="flex flex-col gap-2.5">
      {sortedAreas.map((area, idx) => {
        const rank = idx + 1;
        return (
          <div
            key={area.id}
            className="bg-surface rounded-2xl p-4 border border-outline-variant flex items-center justify-between"
          >
            <div className="flex items-center gap-3">
              <span
                className={`w-8 h-8 rounded-full font-label font-semibold text-label-md flex items-center justify-center tabular-nums ${
                  rank === 1
                    ? "bg-primary text-on-primary"
                    : "bg-surface-variant text-navy"
                }`}
              >
                {rank}
              </span>
              <div>
                <p className="font-title font-semibold text-title-md text-navy">{area.name}</p>
                <p className="font-body text-body-md text-on-surface-variant">{area.subtitle}</p>
              </div>
            </div>
            <span className="font-title font-semibold text-title-md text-primary tabular-nums">
              {area.cleanups} clean-ups
            </span>
          </div>
        );
      })}
    </div>
  );

  return (
    <div className="flex flex-col gap-4 max-w-[520px] lg:max-w-none mx-auto w-full">
      <h2 className="font-headline font-semibold text-headline-md text-navy">
        Top Volunteers this Week
      </h2>

      {/* Mobile / Tablet Tabs */}
      <div
        className="lg:hidden grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-surface-variant border border-outline-variant"
        role="tablist"
        aria-label="Leaderboard view"
      >
        <button
          type="button"
          role="tab"
          aria-selected={tab === "volunteers"}
          onClick={() => setTab("volunteers")}
          className={`py-2.5 px-3 rounded-xl font-label font-semibold text-label-md transition-colors ${
            tab === "volunteers"
              ? "bg-surface text-navy shadow-sm"
              : "text-on-surface-variant hover:text-navy"
          }`}
        >
          Volunteers
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "areas"}
          onClick={() => setTab("areas")}
          className={`py-2.5 px-3 rounded-xl font-label font-semibold text-label-md transition-colors ${
            tab === "areas"
              ? "bg-surface text-navy shadow-sm"
              : "text-on-surface-variant hover:text-navy"
          }`}
        >
          Areas
        </button>
      </div>

      {/* Mobile / Tablet Single Panel */}
      <div className="lg:hidden">{tab === "volunteers" ? VolunteersPanel : AreasPanel}</div>

      {/* Desktop Dual Balanced Columns */}
      <div className="hidden lg:grid lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-7">{VolunteersPanel}</div>
        <div className="lg:col-span-5 flex flex-col gap-3">
          <h3 className="font-title font-semibold text-title-lg text-navy">Top Areas</h3>
          {AreasPanel}
        </div>
      </div>
    </div>
  );
}
