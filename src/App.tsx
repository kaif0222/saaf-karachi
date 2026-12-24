import { useCallback, useEffect, useState } from "react";
import {
  INITIAL_AREAS,
  INITIAL_COOLING_POINTS,
  INITIAL_PILES,
  INITIAL_VOLUNTEERS,
} from "./data/seedData";
import type {
  AppScreen,
  AreaEntry,
  CoolingPoint,
  MapFilter,
  VolunteerEntry,
  WastePile,
} from "./types";
import { AppShell } from "./components/AppShell";
import { Toast, type ToastMessage } from "./components/Toast";
import { HomeMapScreen } from "./screens/HomeMapScreen";
import { HeatModeScreen } from "./screens/HeatModeScreen";
import { ReportPileScreen, type ReportDraft } from "./screens/ReportPileScreen";
import { GeminiScanResultScreen } from "./screens/GeminiScanResultScreen";
import { PileDetailOpenScreen } from "./screens/PileDetailOpenScreen";
import { PileDetailClaimedScreen } from "./screens/PileDetailClaimedScreen";
import { CleanupDoneScreen } from "./screens/CleanupDoneScreen";
import { LeaderboardScreen } from "./screens/LeaderboardScreen";

const STORAGE_KEY = "saaf_karachi_state_v1";

interface PersistedState {
  piles: WastePile[];
  coolingPoints: CoolingPoint[];
  volunteers: VolunteerEntry[];
  areas: AreaEntry[];
}

function loadState(): PersistedState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PersistedState>;
      if (
        Array.isArray(parsed.piles) &&
        Array.isArray(parsed.coolingPoints) &&
        Array.isArray(parsed.volunteers) &&
        Array.isArray(parsed.areas)
      ) {
        return {
          piles: parsed.piles,
          coolingPoints: parsed.coolingPoints,
          volunteers: parsed.volunteers,
          areas: parsed.areas,
        };
      }
    }
  } catch {
    // Ignore invalid storage entries
  }
  return {
    piles: INITIAL_PILES,
    coolingPoints: INITIAL_COOLING_POINTS,
    volunteers: INITIAL_VOLUNTEERS,
    areas: INITIAL_AREAS,
  };
}

export default function App() {
  const [initial] = useState<PersistedState>(() => loadState());
  const [piles, setPiles] = useState<WastePile[]>(initial.piles);
  const [coolingPoints, setCoolingPoints] = useState<CoolingPoint[]>(initial.coolingPoints);
  const [volunteers, setVolunteers] = useState<VolunteerEntry[]>(initial.volunteers);
  const [areas, setAreas] = useState<AreaEntry[]>(initial.areas);

  const [screen, setScreen] = useState<AppScreen>("map");
  const [mapFilter, setMapFilter] = useState<MapFilter>("all");
  const [selectedPileId, setSelectedPileId] = useState<string>(initial.piles[0]?.id || "pile-nagan");

  const [isScanning, setIsScanning] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);

  const [isVerifying, setIsVerifying] = useState(false);
  const [verifyError, setVerifyError] = useState<string | null>(null);

  const [toast, setToast] = useState<ToastMessage | null>(null);

  useEffect(() => {
    try {
      const payload: PersistedState = { piles, coolingPoints, volunteers, areas };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Storage quota full (e.g., very large photos) — keep state in memory
    }
  }, [piles, coolingPoints, volunteers, areas]);

  const notify = useCallback((text: string, tone: "info" | "success" | "error" = "info") => {
    setToast({ id: Date.now(), text, tone });
  }, []);

  const activePile = piles.find((p) => p.id === selectedPileId) || piles[0];

  const sortedVolunteers = [...volunteers].sort((a, b) => b.cleanups - a.cleanups);
  const userRank = Math.max(1, sortedVolunteers.findIndex((v) => v.isCurrentUser) + 1);

  const handleNavigate = (next: AppScreen) => {
    setScanError(null);
    setVerifyError(null);
    setScreen(next);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleSelectPile = (pile: WastePile) => {
    setSelectedPileId(pile.id);
    setVerifyError(null);
    if (pile.status === "open") {
      setScreen("pile-open");
    } else if (pile.status === "claimed") {
      setScreen("pile-claimed");
    } else {
      setScreen("cleanup-done");
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleSubmitReport = async (draft: ReportDraft) => {
    setIsScanning(true);
    setScanError(null);
    try {
      const resp = await fetch("/api/scan-pile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          image: draft.photoUrl,
          size: draft.size,
          area: draft.spotLabel,
          note: draft.note,
        }),
      });

      const data = await resp.json();
      if (!resp.ok) {
        setScanError(data?.error || "Could not scan photo right now. Please try again.");
        return;
      }

      const newPile: WastePile = {
        id: `pile-${Date.now()}`,
        pinLabel: draft.pinLabel,
        title: draft.spotLabel,
        neighborhood: draft.neighborhood,
        distanceLabel: "0.4 km away",
        reportedAgo: "Just now",
        size: draft.size,
        priorityScore: Math.min(10, Math.max(1, Number(data.priorityScore) || 7)),
        estimatedKg: Math.max(3, Number(data.estimatedKg) || 15),
        status: "open",
        mapX: draft.mapX,
        mapY: draft.mapY,
        photoUrl: draft.photoUrl,
        note: draft.note || undefined,
        recyclables: Array.isArray(data.recyclables) ? data.recyclables : [],
        hazards: Array.isArray(data.hazards) ? data.hazards : [],
        scrapValuePkr: Number(data.scrapValuePkr) || 0,
        tip: data.tip || "Separate dry recyclables for your local kabadiwala.",
        heatFeelsLike: 41,
        bestCleanTime: "6-8 am (31 °C)",
        nearestWaterDist: "300 m",
        nearestWaterName: "Sabeel cooler",
      };

      setPiles((prev) => [newPile, ...prev]);
      setSelectedPileId(newPile.id);
      setScreen("scan-result");
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch {
      setScanError("Network error while connecting to the scanner. Please try again.");
    } finally {
      setIsScanning(false);
    }
  };

  const handleClaimPile = () => {
    if (!activePile) return;
    setPiles((prev) =>
      prev.map((p) =>
        p.id === activePile.id
          ? { ...p, status: "claimed", claimedBy: "Ali", claimedAgo: "just now" }
          : p
      )
    );
    setScreen("pile-claimed");
    notify("Clean-up claimed! You have 24 hours to finish.", "success");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleReleaseClaim = () => {
    if (!activePile) return;
    setPiles((prev) =>
      prev.map((p) =>
        p.id === activePile.id
          ? { ...p, status: "open", claimedBy: undefined, claimedAgo: undefined }
          : p
      )
    );
    setScreen("pile-open");
    notify("Claim released back to open volunteers.", "info");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleMarkDone = async (afterPhotoUrl: string) => {
    if (!activePile) return;
    setIsVerifying(true);
    setVerifyError(null);
    try {
      const resp = await fetch("/api/verify-cleanup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          beforeImage: activePile.photoUrl,
          afterImage: afterPhotoUrl,
          area: activePile.title,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        setVerifyError(data?.error || "Could not verify clean-up photo right now.");
        return;
      }

      const wasAlreadyCleaned = activePile.status === "cleaned";

      setPiles((prev) =>
        prev.map((p) =>
          p.id === activePile.id
            ? {
                ...p,
                status: "cleaned",
                pinLabel: "Cleaned",
                afterPhotoUrl,
                claimedBy: p.claimedBy || "Ali",
                verification: {
                  looksClean: Boolean(data.looksClean),
                  confidence: Math.min(100, Math.max(0, Number(data.confidence) || 0)),
                  summary: data.summary || "Looks clean",
                  detail: data.detail || "Verified by photo comparison",
                  source: "gemini",
                },
              }
            : p
        )
      );

      if (!wasAlreadyCleaned) {
        setVolunteers((prev) =>
          prev.map((v) => (v.isCurrentUser ? { ...v, cleanups: v.cleanups + 1 } : v))
        );
        setAreas((prev) =>
          prev.map((a) =>
            activePile.neighborhood.toLowerCase().includes(a.name.toLowerCase()) ||
            activePile.title.toLowerCase().includes(a.name.toLowerCase())
              ? { ...a, cleanups: a.cleanups + 1 }
              : a
          )
        );
      }

      setScreen("cleanup-done");
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch {
      setVerifyError("Network error while verifying clean-up photos. Please try again.");
    } finally {
      setIsVerifying(false);
    }
  };

  const handleAddCoolingPoint = (point: Omit<CoolingPoint, "id">) => {
    setCoolingPoints((prev) => [{ ...point, id: `cool-${Date.now()}` }, ...prev]);
  };

  const handleShare = async (pile: WastePile) => {
    const shareText =
      pile.status === "cleaned"
        ? `Spot cleaned at ${pile.title} (~${pile.estimatedKg} kg removed) via Saaf Karachi!`
        : `Saaf Karachi alert: ${pile.size} waste pile at ${pile.title} (Priority ${pile.priorityScore}/10). Help clean it up during cool hours!`;

    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareText);
        notify("Share message copied for WhatsApp!", "success");
      } else {
        notify(shareText, "info");
      }
    } catch {
      notify("Ready to share — copy from your browser bar.", "info");
    }
  };

  const renderScreen = () => {
    switch (screen) {
      case "map":
        return (
          <HomeMapScreen
            piles={piles}
            coolingPoints={coolingPoints}
            activeFilter={mapFilter}
            onFilterChange={setMapFilter}
            onSelectPile={handleSelectPile}
            onOpenReport={() => handleNavigate("report")}
            onOpenHeat={() => handleNavigate("heat")}
          />
        );
      case "heat":
        return (
          <HeatModeScreen
            coolingPoints={coolingPoints}
            onAddCoolingPoint={handleAddCoolingPoint}
            onNotify={notify}
          />
        );
      case "report":
        return (
          <ReportPileScreen
            onSubmit={handleSubmitReport}
            isSubmitting={isScanning}
            errorMessage={scanError}
            onClearError={() => setScanError(null)}
            onNotify={notify}
          />
        );
      case "scan-result":
        return (
          <GeminiScanResultScreen
            pile={activePile}
            onViewOnMap={() => {
              setMapFilter("all");
              handleNavigate("map");
            }}
            onReportAnother={() => handleNavigate("report")}
          />
        );
      case "pile-open":
        return (
          <PileDetailOpenScreen
            pile={activePile}
            onClaim={handleClaimPile}
            onShare={handleShare}
            onBack={() => handleNavigate("map")}
          />
        );
      case "pile-claimed":
        return (
          <PileDetailClaimedScreen
            pile={activePile}
            isVerifying={isVerifying}
            errorMessage={verifyError}
            onClearError={() => setVerifyError(null)}
            onMarkDone={handleMarkDone}
            onReleaseClaim={handleReleaseClaim}
            onBack={() => handleNavigate("map")}
            onNotify={notify}
          />
        );
      case "cleanup-done":
        return (
          <CleanupDoneScreen
            pile={activePile}
            userRank={userRank}
            onShare={handleShare}
            onFindNext={() => {
              setMapFilter("open");
              handleNavigate("map");
            }}
          />
        );
      case "leaderboard":
        return <LeaderboardScreen volunteers={volunteers} areas={areas} />;
    }
  };

  return (
    <>
      <AppShell
        currentScreen={screen}
        onNavigate={handleNavigate}
        fullBleedMobile={screen === "map"}
      >
        {renderScreen()}
      </AppShell>
      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </>
  );
}
