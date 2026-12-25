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
}
export interface Appointment {
  id: string;
  doctor: string;
  location: string;
  date: string;
  time: string;
}
export type Popup =
  | { type: "dose"; medicineId: string; date: string; time: string }
  | { type: "appointment"; id: string; when: "day" | "soon" };

export interface KlaroState {
  lang: Lang;
  profile: { name: string; familyContact: string } | null;
  appointments: Appointment[];
  medicines: Medicine[];
  draft: Draft | null;
  taken: Record<string, number>;
  reminded: Record<string, number>;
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
