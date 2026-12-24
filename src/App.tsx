import { useCallback, useEffect, useMemo, useState } from "react";
import { INITIAL_AREAS, INITIAL_COOLING_POINTS, INITIAL_PILES, INITIAL_VOLUNTEERS } from "./data/seedData";
import { ensureSignedIn } from "./lib/firebase";
import {
  CLAIM_TTL_MS,
  ClaimError,
  addCoolingPoint,
  claimPile,
  completePile,
  createPile,
  releaseClaim,
  seedIfEmpty,
  subscribeAll,
  uploadPhoto,
} from "./lib/db";
import { compressImage, distanceMeters, formatDistance, timeAgo, useUserLocation } from "./lib/geo";
import { useHeat } from "./lib/heat";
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

const NAME_KEY = "saaf_volunteer_name";

function getVolunteerName(): string | null {
  const saved = localStorage.getItem(NAME_KEY);
  if (saved) return saved;
  const typed = window.prompt("Your name for the volunteer leaderboard?", "")?.trim();
  if (!typed) return null;
  localStorage.setItem(NAME_KEY, typed);
  return typed;
}

export default function App() {
  // Live data from Firestore (seed data shows instantly while it connects).
  const [rawPiles, setRawPiles] = useState<WastePile[]>(INITIAL_PILES);
  const [rawPoints, setRawPoints] = useState<CoolingPoint[]>(INITIAL_COOLING_POINTS);
  const [rawVolunteers, setRawVolunteers] = useState<VolunteerEntry[]>(INITIAL_VOLUNTEERS);
  const [areas, setAreas] = useState<AreaEntry[]>(INITIAL_AREAS);
  const [uid, setUid] = useState<string | null>(null);

  const { location: userLoc, isReal: hasGps } = useUserLocation();
  const heat = useHeat(userLoc);

  const [screen, setScreen] = useState<AppScreen>("map");
  const [mapFilter, setMapFilter] = useState<MapFilter>("all");
  const [selectedPileId, setSelectedPileId] = useState<string>(INITIAL_PILES[0]?.id || "pile-nagan");

  const [isScanning, setIsScanning] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);

  const [isVerifying, setIsVerifying] = useState(false);
  const [verifyError, setVerifyError] = useState<string | null>(null);

  const [toast, setToast] = useState<ToastMessage | null>(null);

  useEffect(() => {
    let unsub: (() => void) | undefined;
    ensureSignedIn()
      .then(async (user) => {
        setUid(user.uid);
        await seedIfEmpty().catch((e) => console.warn("Seed skipped:", e));
        unsub = subscribeAll(
          (d) => {
            if (d.piles) setRawPiles(d.piles);
            if (d.coolingPoints) setRawPoints(d.coolingPoints);
            if (d.volunteers) setRawVolunteers(d.volunteers);
            if (d.areas) setAreas(d.areas);
          },
          (e) => console.error("Firestore:", e)
        );
      })
      .catch((e) => {
        console.error("Firebase sign-in failed:", e);
        setToast({ id: Date.now(), text: "Offline demo mode: could not reach Firebase.", tone: "error" });
      });
    return () => unsub?.();
  }, []);

  // Cooling points with live distance from the user, nearest first.
  const coolingPoints = useMemo(
    () =>
      rawPoints
        .map((c) => ({ ...c, _d: distanceMeters(userLoc, c) }))
        .sort((a, b) => a._d - b._d)
        .map(({ _d, ...c }) => ({ ...c, distanceLabel: formatDistance(_d) })),
    [rawPoints, userLoc]
  );

  // Piles enriched with distance, time labels, expired claims and heat-safe advice.
  const piles = useMemo(
    () =>
      rawPiles.map((p) => {
        const expired = p.status === "claimed" && p.claimedAt && Date.now() - p.claimedAt > CLAIM_TTL_MS;
        const nearestWater = rawPoints
          .filter((c) => c.type === "water" && c.status !== "Empty")
          .map((c) => ({ c, d: distanceMeters(p, c) }))
          .sort((a, b) => a.d - b.d)[0];
        return {
          ...p,
          status: expired ? "open" : p.status,
          distanceLabel: `${formatDistance(distanceMeters(userLoc, p))} away`,
          reportedAgo: timeAgo(p.createdAt),
          claimedAgo: timeAgo(p.claimedAt),
          heatFeelsLike: heat.feelsLike,
          bestCleanTime: heat.bestCleanTime,
          nearestWaterDist: nearestWater ? formatDistance(nearestWater.d) : "-",
          nearestWaterName: nearestWater ? nearestWater.c.name : "No water point nearby",
        } as WastePile;
      }),
    [rawPiles, rawPoints, userLoc, heat.feelsLike, heat.bestCleanTime]
  );

  // Open a pile directly from a shared WhatsApp link (?pile=ID).
  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get("pile");
    const target = id && piles.find((p) => p.id === id);
    if (target) {
      setSelectedPileId(target.id);
      setScreen(target.status === "open" ? "pile-open" : target.status === "claimed" ? "pile-claimed" : "cleanup-done");
      window.history.replaceState(null, "", window.location.pathname);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rawPiles.length]);

  const volunteers = useMemo(
    () => rawVolunteers.map((v) => ({ ...v, isCurrentUser: Boolean(uid && v.id === uid) })),
    [rawVolunteers, uid]
  );

  const notify = useCallback((text: string, tone: "info" | "success" | "error" = "info") => {
    setToast({ id: Date.now(), text, tone });
  }, []);

  const activePile = piles.find((p) => p.id === selectedPileId) || piles[0];

  const sortedVolunteers = [...volunteers].sort((a, b) => b.cleanups - a.cleanups);
  const myIndex = sortedVolunteers.findIndex((v) => v.isCurrentUser);
  const userRank = myIndex >= 0 ? myIndex + 1 : sortedVolunteers.length + 1;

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
      const photo = await compressImage(draft.photoUrl);
      // Run the Gemini scan and the photo upload at the same time.
      const [resp, storedUrl] = await Promise.all([
        fetch("/api/scan-pile", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ image: photo, size: draft.size, area: draft.spotLabel, note: draft.note }),
        }),
        uploadPhoto(photo, "reports").catch((e) => {
          console.warn("Photo upload failed, keeping inline photo:", e);
          return photo;
        }),
      ]);

      const data = await resp.json();
      if (!resp.ok) {
        setScanError(data?.error || "Could not scan photo right now. Please try again.");
        return;
      }

      const newPile: WastePile = {
        id: `pile-${Date.now()}`,
        lat: draft.lat,
        lng: draft.lng,
        createdAt: Date.now(),
        reporterUid: uid || undefined,
        pinLabel: draft.pinLabel,
        title: draft.spotLabel,
        neighborhood: draft.neighborhood,
        distanceLabel: "",
        reportedAgo: "Just now",
        size: draft.size,
        priorityScore: Math.min(10, Math.max(1, Number(data.priorityScore) || 5)),
        estimatedKg: Math.max(1, Number(data.estimatedKg) || 10),
        status: "open",
        mapX: 0,
        mapY: 0,
        photoUrl: storedUrl,
        note: draft.note || undefined,
        recyclables: Array.isArray(data.recyclables) ? data.recyclables : [],
        hazards: Array.isArray(data.hazards) ? data.hazards : [],
        tip: data.tip || "Keep dry recyclables (bottles, cans, cardboard) in a separate bag.",
        heatFeelsLike: heat.feelsLike,
        bestCleanTime: heat.bestCleanTime,
        nearestWaterDist: "",
        nearestWaterName: "",
      };

      setRawPiles((prev) => [newPile, ...prev]);
      setSelectedPileId(newPile.id);
      await createPile(newPile).catch((e) => {
        console.error(e);
        notify("Saved on this phone only: could not reach the database.", "error");
      });
      setScreen("scan-result");
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch {
      setScanError("Network error while connecting to the scanner. Please try again.");
    } finally {
      setIsScanning(false);
    }
  };

  const handleClaimPile = async () => {
    if (!activePile) return;
    const name = getVolunteerName();
    if (!name) {
      notify("Add your name to claim a clean-up.", "info");
      return;
    }
    if (heat.level === "extreme") {
      const go = window.confirm(
        `Feels like ${heat.feelsLike} °C right now. Safer time to clean: ${heat.bestCleanTime}. Claim anyway?`
      );
      if (!go) return;
    }
    try {
      await claimPile(activePile.id, uid || "guest", name);
      setScreen("pile-claimed");
      notify("Clean-up claimed! You have 24 hours to finish.", "success");
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (e) {
      notify(e instanceof ClaimError ? e.message : "Could not claim right now. Try again.", "error");
    }
  };

  const handleClaimRoute = async (ids: string[]) => {
    const name = getVolunteerName();
    if (!name) {
      notify("Add your name to claim clean-ups.", "info");
      return;
    }
    const results = await Promise.allSettled(ids.map((id) => claimPile(id, uid || "guest", name)));
    const ok = results.filter((r) => r.status === "fulfilled").length;
    notify(
      ok === ids.length ? `Route claimed: ${ok} piles are yours for 24 hours.` : `Claimed ${ok} of ${ids.length}; others were taken.`,
      ok ? "success" : "error"
    );
  };

  const handleReleaseClaim = async () => {
    if (!activePile) return;
    const original = rawPiles.find((p) => p.id === activePile.id);
    await releaseClaim(activePile.id, original?.title.split(",")[0] || "Open").catch(() => {});
    setScreen("pile-open");
    notify("Claim released back to open volunteers.", "info");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleMarkDone = async (afterPhotoUrl: string) => {
    if (!activePile) return;
    setIsVerifying(true);
    setVerifyError(null);
    try {
      // Proof of presence: the volunteer should be at the spot when marking it done.
      if (hasGps) {
        const d = distanceMeters(userLoc, activePile);
        if (d > 200) {
          const go = window.confirm(
            `You seem to be ${formatDistance(d)} from this spot. Mark it done anyway?`
          );
          if (!go) return;
        }
      }

      const after = await compressImage(afterPhotoUrl);
      const [resp, storedAfter] = await Promise.all([
        fetch("/api/verify-cleanup", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ beforeImage: activePile.photoUrl, afterImage: after, area: activePile.title }),
        }),
        uploadPhoto(after, "after").catch(() => after),
      ]);
      const data = await resp.json();
      if (!resp.ok) {
        setVerifyError(data?.error || "Could not verify clean-up photo right now.");
        return;
      }

      if (data.looksClean === false) {
        setVerifyError(
          `${data.summary || "Gemini thinks the spot still needs work."} Take a clearer after-photo or finish the clean-up.`
        );
        return;
      }

      let flagged = false;
      if (data.samePlaceLikely === false) {
        const ok = window.confirm(
          "Gemini thinks the after-photo may be a different spot. Submit anyway? It will be flagged for review."
        );
        if (!ok) return;
        flagged = true;
      }

      const name = getVolunteerName() || activePile.claimedBy || "Volunteer";
      await completePile(
        activePile,
        storedAfter,
        {
          looksClean: true,
          confidence: Math.min(100, Math.max(0, Number(data.confidence) || 0)),
          summary: flagged ? "Cleaned - flagged for review" : data.summary || "Looks clean",
          detail: flagged ? "After-photo may be a different spot" : data.detail || "Verified by photo comparison",
          source: "gemini",
        },
        { uid: uid || "guest", name, area: activePile.neighborhood }
      );

      setScreen("cleanup-done");
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (e) {
      console.error(e);
      setVerifyError("Network error while verifying clean-up photos. Please try again.");
    } finally {
      setIsVerifying(false);
    }
  };

  const handleAddCoolingPoint = (point: Omit<CoolingPoint, "id">) => {
    addCoolingPoint(point).catch(() => notify("Could not save the point. Try again.", "error"));
  };

  const handleShare = async (pile: WastePile) => {
    const shareText =
      pile.status === "cleaned"
        ? `Spot cleaned at ${pile.title} (~${pile.estimatedKg} kg removed) via Saaf Karachi!`
        : `Saaf Karachi alert: ${pile.size} waste pile at ${pile.title} (Priority ${pile.priorityScore}/10). Help clean it up during cool hours!`;

    const link = `${window.location.origin}/?pile=${pile.id}`;
    const mapLink = `https://www.google.com/maps/search/?api=1&query=${pile.lat},${pile.lng}`;
    const text = `${shareText}\nLocation: ${mapLink}\nClaim it here: ${link}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank", "noopener");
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
            userLocation={userLoc}
            heat={heat}
            onClaimRoute={handleClaimRoute}
          />
        );
      case "heat":
        return (
          <HeatModeScreen
            coolingPoints={coolingPoints}
            userLocation={userLoc}
            heat={heat}
            onAddCoolingPoint={handleAddCoolingPoint}
            onNotify={notify}
          />
        );
      case "report":
        return (
          <ReportPileScreen
            userLocation={userLoc}
            hasGps={hasGps}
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
