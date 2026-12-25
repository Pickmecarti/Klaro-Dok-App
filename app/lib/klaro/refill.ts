import { dayKey, type KlaroState, type Medicine } from "./store";

const UNIT =
  "(?:tablets?|tabs?|tableta|capsules?|caps?|kapsula|pcs?|pieces?|pills?)";
const PER_DOSE = new RegExp(`^(\\d+(?:\\.\\d+)?)\\s*${UNIT}\\.?(?:\\s+per dose)?$`, "i");
const COUNT = new RegExp(`^(\\d+)(?:\\s*${UNIT}\\.?)?$`, "i");

export const WARN_DAYS = 3;
const DAY_MS = 86_400_000;

/** Amount taken in one intake, only when it is a clear count like "1 tablet". */
export function parsePerDose(dosage: string) {
  const m = PER_DOSE.exec(dosage.trim());
  const n = m ? Number(m[1]) : 0;
  return n > 0 ? n : null;
}

/** A clear count like "30 tablets" or "30". Anything else is not guessed. */
export function parseCount(quantity: string) {
  const m = COUNT.exec(quantity.trim());
  return m ? Number(m[1]) : null;
}

export function schedule(m: Medicine) {
  const perDose = parsePerDose(m.dosage);
  const times = m.times.filter(Boolean).length;
  return perDose && times ? { perDose, perDay: perDose * times } : null;
}

function baseline(m: Medicine) {
  if (m.stock) return m.stock;
  const units = parseCount(m.quantity);
  return units === null ? null : { units, asOf: m.confirmedAt };
}

/** Units left now, or null when the dose or the starting amount is not clear. */
export function remainingNow(m: Medicine, s: KlaroState) {
  const plan = schedule(m);
  const base = baseline(m);
  if (!plan || !base) return null;
  const prefix = `${m.id}|`;
  const takenSince = Object.entries(s.taken).filter(
    ([key, takenAt]) => key.startsWith(prefix) && takenAt >= base.asOf,
  ).length;
  return Math.max(0, base.units - takenSince * plan.perDose);
}

export interface RefillEstimate {
  remaining: number;
  daysLeft: number;
  runOut: Date;
  warn: boolean;
}

/** Null means the refill date cannot be estimated. */
export function refillEstimate(
  m: Medicine,
  s: KlaroState,
  now = Date.now(),
): RefillEstimate | null {
  const plan = schedule(m);
  const remaining = remainingNow(m, s);
  if (!plan || remaining === null) return null;
  const daysLeft = remaining / plan.perDay;
  const runOut = new Date(now + daysLeft * DAY_MS);
  const courseFinishesFirst = !!m.courseEnd && dayKey(runOut) >= m.courseEnd;
  return {
    remaining,
    daysLeft,
    runOut,
    warn: daysLeft <= WARN_DAYS && !courseFinishesFirst,
  };
}
