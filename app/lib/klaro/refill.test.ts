import { describe, expect, it } from "vitest";

import {
  parseCount,
  parsePerDose,
  refillEstimate,
  remainingNow,
} from "./refill";
import { at, dayKey, type KlaroState, type Medicine } from "./store";

const NOW = at("2026-12-25", "12:00");
const DAY = 86_400_000;

const medicine = (over: Partial<Medicine> = {}): Medicine => ({
  id: "amlo",
  name: "Amlodipine 5 mg",
  details: "",
  quantity: "30 tablets",
  dosage: "1 tablet",
  times: ["08:00"],
  patientName: "Nena",
  prescriptionDate: "2026-12-25",
  confirmedAt: NOW - DAY,
  ...over,
});

const stateWith = (taken: Record<string, number> = {}): KlaroState => ({
  lang: "en",
  profile: null,
  appointments: [],
  medicines: [],
  draft: null,
  taken,
  reminded: {},
  followUps: {},
  fastDemo: false,
  popup: null,
});

const takenAt = (id: string, n: number) =>
  Object.fromEntries(
    Array.from({ length: n }, (_, i) => [
      `${id}|2026-12-2${i}|08:00`,
      NOW - DAY + 1000 + i,
    ]),
  );

describe("parsing amounts", () => {
  it("reads only clear counts", () => {
    expect(parsePerDose("1 tablet")).toBe(1);
    expect(parsePerDose("2 capsules")).toBe(2);
    expect(parsePerDose("1 tablet per dose")).toBe(1);
    expect(parsePerDose("1/2 tablet")).toBeNull();
    expect(parsePerDose("5 mL")).toBeNull();
    expect(parsePerDose("as needed")).toBeNull();
    expect(parseCount("30 tablets")).toBe(30);
    expect(parseCount("30")).toBe(30);
    expect(parseCount("1 bottle")).toBeNull();
    expect(parseCount("")).toBeNull();
  });
});

describe("refill estimate", () => {
  it("starts from the confirmed quantity and subtracts taken doses", () => {
    const m = medicine();
    expect(remainingNow(m, stateWith())).toBe(30);
    expect(remainingNow(m, stateWith(takenAt("amlo", 2)))).toBe(28);
  });

  it("gives the restored amount back when a dose is undone", () => {
    const m = medicine();
    const taken = takenAt("amlo", 2);
    delete taken[Object.keys(taken)[1]!];
    expect(remainingNow(m, stateWith(taken))).toBe(29);
  });

  it("ignores doses recorded before the count was set", () => {
    const m = medicine({ stock: { units: 10, asOf: NOW - 1000 } });
    expect(remainingNow(m, stateWith(takenAt("amlo", 3)))).toBe(10);
  });

  it("warns at 3 days or fewer", () => {
    const warnWith = (units: number) =>
      refillEstimate(
        medicine({ stock: { units, asOf: NOW } }),
        stateWith(),
        NOW,
      )?.warn;
    expect(warnWith(4)).toBe(false);
    expect(warnWith(3)).toBe(true);
    expect(warnWith(0)).toBe(true);
  });

  it("does not warn when the course ends before the medicine runs out", () => {
    const m = medicine({
      stock: { units: 2, asOf: NOW },
      courseEnd: dayKey(new Date(NOW + DAY)),
    });
    expect(refillEstimate(m, stateWith(), NOW)?.warn).toBe(false);
  });

  it("still warns when the course runs past the medicine", () => {
    const m = medicine({
      stock: { units: 2, asOf: NOW },
      courseEnd: dayKey(new Date(NOW + 10 * DAY)),
    });
    expect(refillEstimate(m, stateWith(), NOW)?.warn).toBe(true);
  });

  it("cannot estimate when the quantity is unclear and no count was entered", () => {
    const m = medicine({ quantity: "" });
    expect(refillEstimate(m, stateWith(), NOW)).toBeNull();
  });

  it("cannot estimate when the dose is not a clear count", () => {
    const m = medicine({ dosage: "as needed", stock: { units: 5, asOf: NOW } });
    expect(refillEstimate(m, stateWith(), NOW)).toBeNull();
  });
});
