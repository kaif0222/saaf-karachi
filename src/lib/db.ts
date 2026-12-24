import {
  arrayRemove,
  arrayUnion,
  collection,
  doc,
  getDoc,
  getDocs,
  increment,
  query,
  where,
  onSnapshot,
  runTransaction,
  setDoc,
  updateDoc,
  writeBatch,
} from "firebase/firestore";
import { getDownloadURL, ref, uploadString } from "firebase/storage";
import { db, storage } from "./firebase";
import {
  INITIAL_AREAS,
  INITIAL_COOLING_POINTS,
  INITIAL_PILES,
  INITIAL_VOLUNTEERS,
} from "../data/seedData";
import type {
  CityAlert,
  CleanupDrive,
  AreaEntry,
  CleanupVerification,
  CoolingPoint,
  VolunteerEntry,
  WastePile,
} from "../types";

/** A claim expires after 24 hours if the volunteer never marks it done. */
export const CLAIM_TTL_MS = 24 * 60 * 60 * 1000;

const piles = collection(db, "reports");
const points = collection(db, "points");
const volunteers = collection(db, "volunteers");
const areas = collection(db, "areas");

/** Firestore rejects `undefined`, so strip it before writing. */
function clean<T extends object>(obj: T): T {
  return JSON.parse(JSON.stringify(obj));
}

/** Fills an empty project with Karachi demo data once, so the map is never blank. */
export async function seedIfEmpty() {
  const marker = doc(db, "meta", "seed");
  const snap = await getDoc(marker);
  if (snap.exists()) return;

  const now = Date.now();
  const batch = writeBatch(db);
  INITIAL_PILES.forEach((p, i) => {
    const createdAt = now - (2 + i) * 3600_000;
    batch.set(
      doc(piles, p.id),
      clean({
        ...p,
        createdAt,
        claimedAt: p.status !== "open" ? now - 45 * 60_000 : undefined,
        doneAt: p.status === "cleaned" ? now - 20 * 3600_000 : undefined,
      })
    );
  });
  INITIAL_COOLING_POINTS.forEach((c) => batch.set(doc(points, c.id), clean({ ...c, updatedAt: now })));
  INITIAL_VOLUNTEERS.forEach((v) => batch.set(doc(volunteers, v.id), clean(v)));
  INITIAL_AREAS.forEach((a) => batch.set(doc(areas, a.id), clean(a)));
  batch.set(marker, { seededAt: now });
  await batch.commit();
}

export interface LiveData {
  drives: CleanupDrive[];
  alert: CityAlert | null;
  piles: WastePile[];
  coolingPoints: CoolingPoint[];
  volunteers: VolunteerEntry[];
  areas: AreaEntry[];
}

/** Real-time listeners: every phone sees new reports, claims and clean-ups instantly. */
export function subscribeAll(onChange: (partial: Partial<LiveData>) => void, onError: (e: Error) => void) {
  const unsubs = [
    onSnapshot(
      piles,
      (s) => {
        const list = s.docs.map((d) => ({ ...(d.data() as WastePile), id: d.id }));
        list.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
        onChange({ piles: list });
      },
      onError
    ),
    onSnapshot(
      points,
      (s) => onChange({ coolingPoints: s.docs.map((d) => ({ ...(d.data() as CoolingPoint), id: d.id })) }),
      onError
    ),
    onSnapshot(
      volunteers,
      (s) => onChange({ volunteers: s.docs.map((d) => ({ ...(d.data() as VolunteerEntry), id: d.id })) }),
      onError
    ),
    onSnapshot(
      collection(db, "drives"),
      (s) => {
        const list = s.docs.map((d) => ({ ...(d.data() as CleanupDrive), id: d.id }));
        list.sort((a, b) => a.startsAt - b.startsAt);
        onChange({ drives: list });
      },
      onError
    ),
    onSnapshot(
      doc(db, "config", "alert"),
      (s) => onChange({ alert: s.exists() ? (s.data() as CityAlert) : null }),
      onError
    ),
    onSnapshot(
      areas,
      (s) => onChange({ areas: s.docs.map((d) => ({ ...(d.data() as AreaEntry), id: d.id })) }),
      onError
    ),
  ];
  return () => unsubs.forEach((u) => u());
}

/** Uploads a data-URL photo to Cloud Storage and returns its public download URL. */
export async function uploadPhoto(dataUrl: string, folder: string): Promise<string> {
  if (!dataUrl.startsWith("data:")) return dataUrl; // already a URL (seed/demo photo)
  const path = `${folder}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.jpg`;
  const r = ref(storage, path);
  await uploadString(r, dataUrl, "data_url");
  return getDownloadURL(r);
}

export async function createPile(pile: WastePile) {
  await setDoc(doc(piles, pile.id), clean(pile));
}

export class ClaimError extends Error {}

/** Transaction so two volunteers can never claim the same pile. */
export async function claimPile(pileId: string, uid: string, name: string) {
  await runTransaction(db, async (tx) => {
    const r = doc(piles, pileId);
    const snap = await tx.get(r);
    if (!snap.exists()) throw new ClaimError("This pile no longer exists.");
    const p = snap.data() as WastePile;
    const expired = p.status === "claimed" && p.claimedAt && Date.now() - p.claimedAt > CLAIM_TTL_MS;
    if (p.status === "cleaned") throw new ClaimError("This spot is already cleaned.");
    if (p.status === "claimed" && !expired && p.claimedByUid !== uid) {
      throw new ClaimError(`Already claimed by ${p.claimedBy || "another volunteer"}.`);
    }
    tx.update(r, {
      status: "claimed",
      pinLabel: "Claimed",
      claimedBy: name,
      claimedByUid: uid,
      claimedAt: Date.now(),
    });
  });
}

export async function releaseClaim(pileId: string, originalLabel: string) {
  await updateDoc(doc(piles, pileId), {
    status: "open",
    pinLabel: originalLabel,
    claimedBy: null,
    claimedByUid: null,
    claimedAt: null,
  });
}

export async function completePile(
  pile: WastePile,
  afterPhotoUrl: string,
  verification: CleanupVerification,
  volunteer: { uid: string; name: string; area: string }
) {
  const batch = writeBatch(db);
  batch.update(doc(piles, pile.id), clean({
    status: "cleaned",
    pinLabel: "Cleaned",
    afterPhotoUrl,
    doneAt: Date.now(),
    claimedBy: pile.claimedBy || volunteer.name,
    claimedByUid: pile.claimedByUid || volunteer.uid,
    verification,
  }));
  batch.set(
    doc(volunteers, volunteer.uid),
    {
      uid: volunteer.uid,
      name: volunteer.name,
      shortName: volunteer.name,
      area: volunteer.area,
      cleanups: increment(1),
    },
    { merge: true }
  );
  batch.set(
    doc(db, "users", volunteer.uid),
    { cleanups: increment(1), kgRemoved: increment(pile.estimatedKg || 0) },
    { merge: true }
  );
  const areaMatch = INITIAL_AREAS.find(
    (a) =>
      pile.neighborhood.toLowerCase().includes(a.name.toLowerCase()) ||
      pile.title.toLowerCase().includes(a.name.toLowerCase())
  );
  if (areaMatch) batch.update(doc(areas, areaMatch.id), { cleanups: increment(1) });
  await batch.commit();
}

export async function addCoolingPoint(point: Omit<CoolingPoint, "id">) {
  const id = `cool-${Date.now()}`;
  await setDoc(doc(points, id), clean({ ...point, updatedAt: Date.now() }));
}

export async function setCoolingPointStatus(id: string, status: "Working" | "Empty") {
  await updateDoc(doc(points, id), { status, updatedAt: Date.now() });
}

/* ---------------- Community + chain of command ---------------- */

/** "I see it too": confirms a report and raises its priority (one vote per person). */
export async function toggleUpvote(pile: WastePile, uid: string) {
  const r = doc(piles, pile.id);
  const has = (pile.upvoters || []).includes(uid);
  await updateDoc(r, {
    upvoters: has ? arrayRemove(uid) : arrayUnion(uid),
    upvotes: increment(has ? -1 : 1),
  });
}

export async function escalatePile(pileId: string, level: "town" | "city", by: string, note?: string) {
  await updateDoc(doc(piles, pileId), { escalation: clean({ level, by, at: Date.now(), note }) });
}

export async function dispatchTruck(pileId: string) {
  await updateDoc(doc(piles, pileId), { truck: "dispatched" });
}

/** An official marks a municipal clean-up done (e.g. after a KMC truck cleared it). */
export async function clearByMunicipality(pileId: string, by: string) {
  await updateDoc(doc(piles, pileId), {
    status: "cleaned",
    pinLabel: "Cleaned",
    truck: "cleared",
    doneAt: Date.now(),
    claimedBy: by,
    escalation: null,
    verification: { looksClean: true, confidence: 100, summary: "Cleared by municipal team", detail: `Confirmed by ${by}`, source: "official" },
  });
}

export async function reviewCleanup(pileId: string, decision: "approved" | "reopened") {
  if (decision === "approved") {
    await updateDoc(doc(piles, pileId), { reviewed: "approved" });
  } else {
    await updateDoc(doc(piles, pileId), {
      reviewed: "reopened",
      status: "open",
      pinLabel: "Reopened",
      claimedBy: null,
      claimedByUid: null,
      claimedAt: null,
      afterPhotoUrl: null,
    });
  }
}

export async function setCityAlert(alert: CityAlert) {
  await setDoc(doc(db, "config", "alert"), alert);
}

export async function createDrive(d: Omit<CleanupDrive, "id">) {
  await setDoc(doc(db, "drives", `drive-${Date.now()}`), clean(d));
}

export async function toggleJoinDrive(drive: CleanupDrive, uid: string, name: string) {
  const joined = drive.attendees.includes(uid);
  await updateDoc(doc(db, "drives", drive.id), {
    attendees: joined ? arrayRemove(uid) : arrayUnion(uid),
    attendeeNames: joined ? arrayRemove(name) : arrayUnion(name),
  });
}

/** Appoint someone (found by email) to a role, scoped to a town / UC. */
export async function appointByEmail(email: string, role: string, town?: string, uc?: string) {
  const snap = await getDocs(query(collection(db, "users"), where("email", "==", email.trim().toLowerCase())));
  if (snap.empty) throw new Error("No account with that email yet. Ask them to sign up first.");
  const target = snap.docs[0];
  await updateDoc(target.ref, clean({ role, town: town || null, uc: uc || null }) as Record<string, unknown>);
  return (target.data() as { name?: string }).name || email;
}

export function subscribeUsers(onChange: (u: Record<string, unknown>[]) => void) {
  return onSnapshot(collection(db, "users"), (s) => onChange(s.docs.map((d) => ({ ...d.data(), uid: d.id }))));
}
