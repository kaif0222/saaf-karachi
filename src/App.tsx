import { createContext, lazy, Suspense, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { Navigate, Route, Routes, useLocation, useNavigate, useParams } from "react-router-dom";
import { INITIAL_AREAS, INITIAL_COOLING_POINTS, INITIAL_PILES, INITIAL_VOLUNTEERS } from "./data/seedData";
import {
  CLAIM_TTL_MS,
  ClaimError,
  addCoolingPoint,
  claimPile,
  completePile,
  createPile,
  releaseClaim,
  subscribeAll,
  uploadPhoto,
} from "./lib/db";
import { compressImage, distanceMeters, formatDistance, timeAgo, useUserLocation } from "./lib/geo";
import { useHeat } from "./lib/heat";
import { doc, increment, updateDoc } from "firebase/firestore";
import { db } from "./lib/firebase";
import { useAuth } from "./lib/auth";
import { useConfirm } from "./lib/dialog";
import { AppDataContext, type AppData } from "./lib/appContext";
import { atLeast } from "./lib/roles";
import { townFor } from "./data/karachi";
import type { AreaEntry, CityAlert, CleanupDrive, CoolingPoint, VolunteerEntry, WastePile } from "./types";
import { AppShell } from "./components/AppShell";
import { Toast, type ToastMessage } from "./components/Toast";
import { PileExtras } from "./components/PileExtras";
import { HomeMapScreen } from "./screens/HomeMapScreen";
import { HeatModeScreen } from "./screens/HeatModeScreen";
import { ReportPileScreen, type ReportDraft } from "./screens/ReportPileScreen";
import { GeminiScanResultScreen } from "./screens/GeminiScanResultScreen";
import { PileDetailOpenScreen } from "./screens/PileDetailOpenScreen";
import { PileDetailClaimedScreen } from "./screens/PileDetailClaimedScreen";
import { CleanupDoneScreen } from "./screens/CleanupDoneScreen";
import { LeaderboardScreen } from "./screens/LeaderboardScreen";
import { LandingPage } from "./pages/LandingPage";
import { LoginPage, SignupPage } from "./pages/AuthPages";
import { NotFoundPage } from "./pages/NotFoundPage";
import { RequireAuth } from "./components/RequireAuth";
import { PageSpinner } from "./components/PageSpinner";

// Heavier pages load on demand to keep first load fast.
const PlanPage = lazy(() => import("./pages/PlanPage"));
const ProfilePage = lazy(() => import("./pages/ProfilePage"));
const DashboardPage = lazy(() => import("./pages/DashboardPage"));
const DrivesPage = lazy(() => import("./pages/DrivesPage"));
const ImpactPage = lazy(() => import("./pages/ImpactPage"));

export default function App() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, profile } = useAuth();
  const confirm = useConfirm();
  const uid = user?.uid || null;

  const [rawPiles, setRawPiles] = useState<WastePile[]>(INITIAL_PILES);
  const [rawPoints, setRawPoints] = useState<CoolingPoint[]>(INITIAL_COOLING_POINTS);
  const [rawVolunteers, setRawVolunteers] = useState<VolunteerEntry[]>(INITIAL_VOLUNTEERS);
  const [areas, setAreas] = useState<AreaEntry[]>(INITIAL_AREAS);
  const [drives, setDrives] = useState<CleanupDrive[]>([]);
  const [drivesReady, setDrivesReady] = useState(false);
  const [alert, setAlert] = useState<CityAlert | null>(null);

  const { location: userLoc, isReal: hasGps } = useUserLocation();
  const heat = useHeat(userLoc);

  const [isScanning, setIsScanning] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);
  const [isVerifying, setIsVerifying] = useState(false);
  const [verifyError, setVerifyError] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const notify = useCallback((text: string, tone: "info" | "success" | "error" = "info") => {
    setToast({ id: Date.now(), text, tone });
  }, []);

  // Warm up the lazy pages in the background so opening them later is instant.
  useEffect(() => {
    const t = window.setTimeout(() => {
      void import("./pages/DashboardPage");
      void import("./pages/ImpactPage");
      void import("./pages/PlanPage");
      void import("./pages/DrivesPage");
      void import("./pages/ProfilePage");
    }, 2500);
    return () => window.clearTimeout(t);
  }, []);

  // Live data: Firestore is publicly readable, so visitors see the map before signing in.
  useEffect(() => {
    return subscribeAll(
      (d) => {
        if (d.piles) setRawPiles(d.piles);
        if (d.coolingPoints) setRawPoints(d.coolingPoints);
        if (d.volunteers) setRawVolunteers(d.volunteers);
        if (d.areas) setAreas(d.areas);
        if (d.drives) {
          setDrives(d.drives);
          setDrivesReady(true);
        }
        if (d.alert !== undefined) setAlert(d.alert);
      },
      (e) => console.error("Firestore:", e)
    );
  }, []);

  useEffect(() => {
    window.scrollTo({ top: 0 });
    setScanError(null);
    setVerifyError(null);
  }, [location.pathname]);

  const coolingPoints = useMemo(
    () =>
      rawPoints
        .map((c) => ({ ...c, _d: distanceMeters(userLoc, c) }))
        .sort((a, b) => a._d - b._d)
        .map(({ _d, ...c }) => ({ ...c, distanceLabel: formatDistance(_d) })),
    [rawPoints, userLoc]
  );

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
          town: p.town || townFor(p),
          status: expired ? "open" : p.status,
          // Community confirmations push priority up (max 10).
          priorityScore: Math.min(10, p.priorityScore + Math.floor((p.upvotes || 0) / 3)),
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

  const volunteers = useMemo(
    () => rawVolunteers.map((v) => ({ ...v, isCurrentUser: Boolean(uid && (v.id === uid || v.uid === uid)) })),
    [rawVolunteers, uid]
  );
  const sortedVolunteers = [...volunteers].sort((a, b) => b.cleanups - a.cleanups);
  const myIndex = sortedVolunteers.findIndex((v) => v.isCurrentUser);
  const userRank = myIndex >= 0 ? myIndex + 1 : sortedVolunteers.length + 1;

  /** Routes a signed-out visitor to Login and brings them back afterwards. */
  const requireLogin = (reason: string) => {
    if (user) return true;
    notify(reason, "info");
    navigate(`/login?next=${encodeURIComponent(location.pathname)}`);
    return false;
  };

  const myName = profile?.name || user?.displayName || "Volunteer";

  /** Gemini endpoints require a Firebase ID token (server verifies it). */
  const aiFetch = async (path: string, body: unknown) => {
    const token = user ? await user.getIdToken() : "";
    return fetch(path, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify(body),
    });
  };

  /* ------------------------------ Report ------------------------------ */
  const handleSubmitReport = async (draft: ReportDraft) => {
    setIsScanning(true);
    setScanError(null);
    try {
      const photo = await compressImage(draft.photoUrl);
      const resp = await aiFetch("/api/scan-pile", {
        image: photo,
        size: draft.size,
        area: draft.spotLabel,
        note: draft.note,
      });
      const data = await resp.json();
      if (!resp.ok) {
        setScanError(data?.error || "Could not scan photo right now. Please try again.");
        return;
      }
      // Upload only after Gemini accepts the photo, so rejected photos
      // never become orphans in Storage. No data-URL fallback: a failed
      // upload must not stuff a base64 photo into the Firestore document.
      let storedUrl: string;
      try {
        storedUrl = await uploadPhoto(photo, "reports", uid!);
      } catch {
        setScanError("Photo could not be uploaded. Check your connection and try again.");
        return;
      }
      const newPile: WastePile = {
        id: `pile-${crypto.randomUUID()}`,
        lat: draft.lat,
        lng: draft.lng,
        createdAt: Date.now(),
        reporterUid: uid || undefined,
        reporterName: myName,
        town: townFor(draft),
        uc: draft.neighborhood,
        upvotes: 0,
        upvoters: [],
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
      try {
        await createPile(newPile);
      } catch {
        setScanError("Report could not be saved. Check your connection and try again.");
        return;
      }
      setRawPiles((prev) => [newPile, ...prev]);
      if (uid) {
        updateDoc(doc(db, "users", uid), { reports: increment(1) }).catch(() => {});
      }
      navigate(`/report/${newPile.id}/result`);
    } catch {
      setScanError("Network error while connecting to the scanner. Please try again.");
    } finally {
      setIsScanning(false);
    }
  };

  /* ------------------------------ Claim ------------------------------ */
  const ensureVolunteer = async () => {
    if (!requireLogin("Log in to claim clean-ups.")) return false;
    if (profile && !atLeast(profile.role, "volunteer")) {
      const ok = await confirm({
        title: "Become a volunteer?",
        message: "Volunteers claim piles, clean them and earn leaderboard points. You can still report as a citizen.",
        confirmLabel: "Yes, I'm in",
        icon: "volunteer_activism",
      });
      if (!ok) return false;
      await updateDoc(doc(db, "users", uid!), { role: "volunteer" });
    }
    return true;
  };

  const handleClaimPile = async (pile: WastePile) => {
    if (!(await ensureVolunteer())) return;
    if (heat.level === "extreme" || heat.level === "danger") {
      const go = await confirm({
        title: `Feels like ${heat.feelsLike} °C`,
        message: `Cleaning now is risky. Safer window: ${heat.bestCleanTime}. Nearest water: ${pile.nearestWaterName} (${pile.nearestWaterDist}).`,
        confirmLabel: "Claim anyway",
        cancelLabel: "Not now",
        tone: "heat",
        icon: "thermostat",
      });
      if (!go) return;
    }
    try {
      await claimPile(pile.id, uid!, myName);
      notify("Clean-up claimed! You have 24 hours to finish.", "success");
    } catch (e) {
      notify(e instanceof ClaimError ? e.message : "Could not claim right now. Try again.", "error");
    }
  };

  const claimRoute = async (ids: string[]) => {
    if (!(await ensureVolunteer())) return;
    const results = await Promise.allSettled(ids.map((id) => claimPile(id, uid!, myName)));
    const ok = results.filter((r) => r.status === "fulfilled").length;
    notify(
      ok === ids.length ? `Route claimed: ${ok} piles are yours for 24 hours.` : `Claimed ${ok} of ${ids.length}; others were taken.`,
      ok ? "success" : "error"
    );
  };

  const handleReleaseClaim = async (pile: WastePile) => {
    const ok = await confirm({
      title: "Release this clean-up?",
      message: "It goes back on the map so another volunteer can claim it.",
      confirmLabel: "Release",
      tone: "danger",
      icon: "undo",
    });
    if (!ok) return;
    await releaseClaim(pile.id, pile.title.split(",")[0] || "Open").catch(() => {});
    notify("Claim released.", "info");
  };

  /* ------------------------------ Done ------------------------------ */
  const handleMarkDone = async (pile: WastePile, afterPhotoUrl: string) => {
    if (!requireLogin("Log in to finish a clean-up.")) return;
    setIsVerifying(true);
    setVerifyError(null);
    try {
      if (hasGps) {
        const d = distanceMeters(userLoc, pile);
        if (d > 200) {
          const go = await confirm({
            title: "You're not at the spot",
            message: `Your phone says you're ${formatDistance(d)} away. Clean-ups should be marked done on site.`,
            confirmLabel: "Submit anyway",
            icon: "location_off",
          });
          if (!go) return;
        }
      }
      const after = await compressImage(afterPhotoUrl);
      const resp = await aiFetch("/api/verify-cleanup", {
        beforeImage: pile.photoUrl,
        afterImage: after,
        area: pile.title,
      });
      const data = await resp.json();
      if (!resp.ok) {
        setVerifyError(data?.error || "Could not verify clean-up photo right now.");
        return;
      }
      if (data.looksClean === false) {
        setVerifyError(`${data.summary || "Gemini thinks the spot still needs work."} Take a clearer after-photo or finish the clean-up.`);
        return;
      }
      let flagged = false;
      if (data.samePlaceLikely === false) {
        const ok = await confirm({
          title: "Different spot?",
          message: "Gemini thinks the after-photo may be from a different place. You can submit it, but your UC Chairman will review it.",
          confirmLabel: "Submit for review",
          icon: "policy",
        });
        if (!ok) return;
        flagged = true;
      }
      let storedAfter: string;
      try {
        storedAfter = await uploadPhoto(after, "after", uid!);
      } catch {
        setVerifyError("After-photo could not be uploaded. Check your connection and try again.");
        return;
      }
      await completePile(
        pile,
        storedAfter,
        {
          looksClean: true,
          confidence: Math.min(100, Math.max(0, Number(data.confidence) || 0)),
          summary: flagged ? "Cleaned - flagged for review" : data.summary || "Looks clean",
          detail: flagged ? "After-photo may be a different spot" : data.detail || "Verified by photo comparison",
          source: "gemini",
        },
        { uid: uid!, name: myName, area: pile.town || pile.neighborhood }
      );
    } catch (e) {
      if (e instanceof ClaimError) {
        setVerifyError(e.message);
      } else {
        console.error(e);
        setVerifyError("Network error while verifying clean-up photos. Please try again.");
      }
    } finally {
      setIsVerifying(false);
    }
  };

  const handleAddCoolingPoint = (point: Omit<CoolingPoint, "id">) => {
    if (!requireLogin("Log in to add water and shade points.")) return;
    addCoolingPoint(point).catch(() => notify("Could not save the point. Try again.", "error"));
  };

  const share = (pile: WastePile) => {
    const text =
      pile.status === "cleaned"
        ? `Spot cleaned at ${pile.title} (~${pile.estimatedKg} kg removed) via Saaf Karachi!`
        : `Saaf Karachi alert: ${pile.size} garbage pile at ${pile.title} (Priority ${pile.priorityScore}/10). Can you help clean it?`;
    const link = `${window.location.origin}/pile/${pile.id}`;
    const mapLink = `https://www.google.com/maps/search/?api=1&query=${pile.lat},${pile.lng}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(`${text}\nLocation: ${mapLink}\nOpen: ${link}`)}`, "_blank", "noopener");
  };

  const ctx: AppData = { piles, coolingPoints, volunteers, areas, drives, drivesReady, alert, userLoc, hasGps, heat, notify, claimRoute, share };

  const pileCtx: PileCtx = {
    uid,
    userRank,
    isVerifying,
    verifyError,
    clearVerifyError: () => setVerifyError(null),
    claim: handleClaimPile,
    markDone: handleMarkDone,
    release: handleReleaseClaim,
  };

  const isLanding = location.pathname === "/";
  const fullBleed = location.pathname === "/map" || location.pathname === "/plan";

  return (
    <AppDataContext.Provider value={ctx}>
     <PileContext.Provider value={pileCtx}>
      <AppShell fullBleedMobile={fullBleed} bare={isLanding}>
        <Suspense fallback={<PageSpinner />}>
          <Routes>
            <Route path="/" element={<LandingPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/signup" element={<SignupPage />} />
            <Route
              path="/map"
              element={
                <HomeMapScreen
                  piles={piles}
                  coolingPoints={coolingPoints}
                  onSelectPile={(p) => navigate(`/pile/${p.id}`)}
                  onOpenReport={() => navigate("/report")}
                  onOpenHeat={() => navigate("/heat")}
                  onOpenPlan={() => navigate("/plan")}
                  userLocation={userLoc}
                  heat={heat}
                />
              }
            />
            <Route
              path="/report"
              element={
                <RequireAuth reason="Log in to report a pile.">
                  <ReportPileScreen
                    userLocation={userLoc}
                    hasGps={hasGps}
                    onSubmit={handleSubmitReport}
                    isSubmitting={isScanning}
                    errorMessage={scanError}
                    onClearError={() => setScanError(null)}
                    onNotify={notify}
                  />
                </RequireAuth>
              }
            />
            <Route path="/report/:id/result" element={<ScanResultRoute />} />
            <Route path="/pile/:id" element={<PileRoute />} />
            <Route path="/plan" element={<PlanPage />} />
            <Route path="/drives" element={<DrivesPage />} />
            <Route path="/impact" element={<ImpactPage />} />
            <Route
              path="/heat"
              element={
                <HeatModeScreen coolingPoints={coolingPoints} userLocation={userLoc} heat={heat} onAddCoolingPoint={handleAddCoolingPoint} onNotify={notify} />
              }
            />
            <Route path="/leaderboard" element={<LeaderboardScreen volunteers={volunteers} areas={areas} />} />
            <Route path="/profile" element={<RequireAuth reason="Log in to see your profile."><ProfilePage /></RequireAuth>} />
            <Route path="/u/:uid" element={<ProfilePage />} />
            <Route path="/dashboard" element={<RequireAuth reason="Log in with an official account."><DashboardPage /></RequireAuth>} />
            <Route path="/home" element={<Navigate to="/map" replace />} />
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </Suspense>
      </AppShell>
      <Toast toast={toast} onDismiss={() => setToast(null)} />
     </PileContext.Provider>
    </AppDataContext.Provider>
  );
}

/* ------------------------------ Route components ------------------------------ */
interface PileCtx {
  uid: string | null;
  userRank: number;
  isVerifying: boolean;
  verifyError: string | null;
  clearVerifyError: () => void;
  claim: (p: WastePile) => void;
  markDone: (p: WastePile, url: string) => Promise<void>;
  release: (p: WastePile) => void;
}
const PileContext = createContext<PileCtx | null>(null);

function PileRoute() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { piles, share, notify } = useContext(AppDataContext)!;
  const c = useContext(PileContext)!;
  const pile = piles.find((p) => p.id === id);
  if (!pile) return <NotFoundPage what="pile" />;
  const back = () => navigate("/map");
  const mine = !pile.claimedByUid || pile.claimedByUid === c.uid;
  return (
    <div className="flex flex-col gap-4">
      {pile.status === "open" && <PileDetailOpenScreen pile={pile} onClaim={() => c.claim(pile)} onShare={share} onBack={back} />}
      {pile.status === "claimed" &&
        (mine ? (
          <PileDetailClaimedScreen
            pile={pile}
            isVerifying={c.isVerifying}
            errorMessage={c.verifyError}
            onClearError={c.clearVerifyError}
            onMarkDone={(url) => c.markDone(pile, url)}
            onReleaseClaim={() => c.release(pile)}
            onBack={back}
            onNotify={notify}
          />
        ) : (
          <PileDetailOpenScreen pile={pile} onClaim={() => notify(`Already claimed by ${pile.claimedBy}. Try another pile.`, "info")} onShare={share} onBack={back} />
        ))}
      {pile.status === "cleaned" && (
        <CleanupDoneScreen pile={pile} userRank={c.userRank} onShare={share} onFindNext={() => navigate("/map")} />
      )}
      <PileExtras pile={pile} />
    </div>
  );
}

function ScanResultRoute() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { piles } = useContext(AppDataContext)!;
  const pile = piles.find((p) => p.id === id);
  if (!pile) return <PageSpinner />;
  return <GeminiScanResultScreen pile={pile} onViewOnMap={() => navigate(`/pile/${pile.id}`)} onReportAnother={() => navigate("/report")} />;
}
