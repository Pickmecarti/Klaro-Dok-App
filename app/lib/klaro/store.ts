import { useSyncExternalStore } from "react";

import type { Lang } from "./i18n";

export type MedField = "name" | "details" | "quantity" | "dosage" | "times";
export type DocField = "patientName" | "date";

export interface DraftMedicine {
  id: string;
  name: string;
  details: string;
  quantity: string;
  dosage: string;
  times: string[];
  unclear: string[];
}
export interface Draft {
  stage: "review" | "doctor" | "waiting";
  sample: boolean;
  photo?: string;
  patientName: string;
  date: string;
  unclear: string[];
  medicines: DraftMedicine[];
}
export interface Medicine extends Omit<DraftMedicine, "unclear"> {
  patientName: string;
  prescriptionDate: string;
  confirmedAt: number;
  pillPhoto?: string;
  stock?: { units: number; asOf: number };
  courseEnd?: string;
}
export interface Appointment {
  id: string;
  doctor: string;
  location: string;
  date: string;
  time: string;
}
export interface FollowUp {
  shownAt: number;
  again?: number;
  alertedAt?: number;
}
export type Popup =
  | { type: "dose"; medicineId: string; date: string; time: string; again?: boolean }
  | { type: "family"; medicineId: string; date: string; time: string }
  | { type: "appointment"; id: string; when: "day" | "soon" };

export interface KlaroState {
  lang: Lang;
  profile: { name: string; familyContact: string; familyAlert: boolean } | null;
  appointments: Appointment[];
  medicines: Medicine[];
  draft: Draft | null;
  taken: Record<string, number>;
  reminded: Record<string, number>;
  followUps: Record<string, FollowUp>;
  fastDemo: boolean;
  popup: Popup | null;
}

const KEY = "klaro-dok:v1";
const empty: KlaroState = {
  lang: "en",
  profile: null,
  appointments: [],
  medicines: [],
  draft: null,
  taken: {},
  reminded: {},
  followUps: {},
  fastDemo: false,
  popup: null,
};

let state: KlaroState | null = null;
const listeners = new Set<() => void>();

function load(): KlaroState {
  if (!state) {
    try {
      state = { ...empty, ...JSON.parse(localStorage.getItem(KEY) ?? "{}") };
    } catch {
      state = empty;
    }
  }
  return state!;
}

/** Returns false when the phone could not keep the change. */
export function update(change: (s: KlaroState) => Partial<KlaroState>) {
  state = { ...load(), ...change(load()) };
  let saved = true;
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    saved = false;
  }
  listeners.forEach((l) => l());
  return saved;
}

/** null until the browser has loaded the saved data. */
export function useKlaro() {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    load,
    () => null,
  );
}

export function resetAll() {
  update(() => empty);
}

/** Returns false, and keeps the previous medicine, when the phone could not save the change. */
function editMedicine(id: string, change: (m: Medicine) => Medicine) {
  const before = load();
  const saved = update((s) => ({
    medicines: s.medicines.map((m) => (m.id === id ? change(m) : m)),
  }));
  if (!saved) {
    state = before;
    listeners.forEach((l) => l());
  }
  return saved;
}

export function setPillPhoto(id: string, pillPhoto: string | null) {
  return editMedicine(id, ({ pillPhoto: _, ...m }) =>
    pillPhoto ? { ...m, pillPhoto } : m,
  );
}

/** Sets how many units are left right now; later taken doses are subtracted from this. */
export function setStock(id: string, units: number) {
  return editMedicine(id, (m) => ({ ...m, stock: { units, asOf: Date.now() } }));
}

export function setCourseEnd(id: string, courseEnd: string | null) {
  return editMedicine(id, ({ courseEnd: _, ...m }) =>
    courseEnd ? { ...m, courseEnd } : m,
  );
}

export const newId = () => Math.random().toString(36).slice(2, 10);

export function dayKey(d = new Date()) {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
export const at = (date: string, time: string) =>
  new Date(`${date}T${time}:00`).getTime();
export const doseKey = (id: string, date: string, time: string) =>
  `${id}|${date}|${time}`;

/** Today's doses, leaving out those that passed before the doctor confirmed. */
export function todaysDoses(s: KlaroState) {
  const date = dayKey();
  return s.medicines
    .flatMap((medicine) =>
      medicine.times.map((time) => ({
        medicine,
        date,
        time,
        taken: s.taken[doseKey(medicine.id, date, time)],
      })),
    )
    .filter((d) => d.taken || at(d.date, d.time) >= d.medicine.confirmedAt)
    .sort((a, b) => a.time.localeCompare(b.time));
}

export function upcomingAppointments(s: KlaroState) {
  return s.appointments
    .filter((a) => at(a.date, a.time) >= Date.now())
    .sort((a, b) => at(a.date, a.time) - at(b.date, b.time));
}

export const UNDO_MS = 10 * 60 * 1000;
export const canUndo = (takenAt: number, now = Date.now()) =>
  now - takenAt < UNDO_MS;

export const FAST_MS = 10_000;
export const FOLLOW_UP_MS = 15 * 60_000;
export const waitMs = (s: KlaroState, normal = FOLLOW_UP_MS) =>
  s.fastDemo ? FAST_MS : normal;
export const canAlert = (s: KlaroState) =>
  !!s.profile?.familyAlert && !!s.profile.familyContact;

export function markTaken(id: string, date: string, time: string) {
  const key = doseKey(id, date, time);
  if (load().taken[key]) return;
  update((s) => ({
    taken: { ...s.taken, [key]: Date.now() },
    popup: null,
  }));
}

export function undoTaken(id: string, date: string, time: string) {
  const key = doseKey(id, date, time);
  const takenAt = load().taken[key];
  if (!takenAt || !canUndo(takenAt)) return;
  update((s) => {
    const { [key]: _, ...taken } = s.taken;
    return { taken };
  });
}

/** Opens a reminder and records when it first appeared, so follow-up timing starts there. */
export function showReminder(key: string, popup: Popup) {
  update((s) => {
    const now = Date.now();
    if (popup.type === "appointment")
      return { popup, reminded: { ...s.reminded, [key]: 0 } };
    const f = s.followUps[key] ?? { shownAt: now };
    if (popup.type === "family")
      return {
        popup,
        followUps: { ...s.followUps, [key]: { ...f, alertedAt: now } },
      };
    return {
      popup,
      reminded: { ...s.reminded, [key]: 0 },
      followUps: {
        ...s.followUps,
        [key]: popup.again ? { ...f, again: f.again ?? now } : f,
      },
    };
  });
}

export function isDraftComplete(d: Draft) {
  return (
    d.unclear.length === 0 &&
    d.patientName.trim() !== "" &&
    d.medicines.length > 0 &&
    d.medicines.every(
      (m) =>
        m.unclear.length === 0 &&
        m.name.trim() &&
        m.dosage.trim() &&
        m.times.length > 0 &&
        m.times.every(Boolean),
    )
  );
}

/** The only way a medicine reaches the tracker. */
export function confirmByDoctor() {
  const draft = load().draft;
  if (draft?.stage !== "doctor" || !isDraftComplete(draft)) return false;
  return update((s) => ({
    draft: null,
    medicines: [
      ...s.medicines,
      ...draft.medicines.map(({ unclear: _, ...m }) => ({
        ...m,
        times: [...new Set(m.times)].sort(),
        patientName: draft.patientName,
        prescriptionDate: draft.date,
        confirmedAt: Date.now(),
      })),
    ],
  }));
}
