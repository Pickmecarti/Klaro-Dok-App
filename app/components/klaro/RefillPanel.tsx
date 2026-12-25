import { useState } from "react";

import { refillEstimate, schedule } from "@/lib/klaro/refill";
import {
  dayKey,
  setCourseEnd,
  setStock,
  type KlaroState,
  type Medicine,
} from "@/lib/klaro/store";

import { Big, Field, Modal, inputClass, useT } from "./ui";

export function RefillPanel({
  medicine,
  state,
}: {
  medicine: Medicine;
  state: KlaroState;
}) {
  const { t, day } = useT();
  const [mode, setMode] = useState<"count" | "refill" | null>(null);
  const [amount, setAmount] = useState("");
  const [error, setError] = useState<string | null>(null);
  const estimate = refillEstimate(medicine, state);
  const canCount = !!schedule(medicine);
  const days = estimate ? Math.round(estimate.daysLeft) : 0;

  const open = (next: "count" | "refill") => {
    setAmount(
      next === "count" && estimate
        ? String(Number(estimate.remaining.toFixed(2)))
        : "",
    );
    setError(null);
    setMode(next);
  };

  const save = () => {
    const value = Number(amount);
    if (amount.trim() === "" || !Number.isFinite(value) || value < 0) {
      setError(t("notANumber"));
      return;
    }
    const units =
      mode === "refill" && estimate ? estimate.remaining + value : value;
    if (!setStock(medicine.id, units)) {
      setError(t("saveFail"));
      return;
    }
    setError(null);
    setMode(null);
  };

  const saveCourseEnd = (value: string) => {
    setError(setCourseEnd(medicine.id, value || null) ? null : t("saveFail"));
  };

  return (
    <div className="space-y-3 rounded-2xl bg-muted p-4">
      <h3 className="text-xl font-bold">{t("refillTitle")}</h3>
      <p className="text-lg">{t("refillEstimate")}</p>
      {estimate ? (
        <>
          {estimate.warn && (
            <div className="space-y-1 rounded-2xl bg-sun p-4 text-sun-foreground">
              <p className="text-xl font-bold">{t("refillSoon")}</p>
              <p className="text-lg">{t("refillAsk")}</p>
            </div>
          )}
          <p className="text-xl font-bold">
            {t("estLeft")}: {Number(estimate.remaining.toFixed(2))}
          </p>
          <p className="text-xl">
            {estimate.remaining === 0
              ? t("noneLeft")
              : days < 1
                ? t("lessThanDay")
                : `${t("about")} ${days} ${days === 1 ? t("dayLeft") : t("daysLeft")}`}
          </p>
          <p className="text-lg">
            {t("runsOut")} {day(dayKey(estimate.runOut))}
          </p>
        </>
      ) : (
        <p className="text-lg font-bold">{t("refillUnknown")}</p>
      )}
      <p className="text-lg">{t("refillUndo")}</p>
      <Field
        type="date"
        label={t("courseEnd")}
        value={medicine.courseEnd ?? ""}
        onChange={(e) => saveCourseEnd(e.target.value)}
      />
      <p className="text-lg">{t("courseHelp")}</p>
      <Big
        variant="secondary"
        disabled={!canCount}
        onClick={() => open("count")}
      >
        {t("correctCount")}
      </Big>
      <Big
        variant="secondary"
        disabled={!estimate}
        onClick={() => open("refill")}
      >
        {t("recordRefill")}
      </Big>
      {canCount && !estimate && (
        <p className="text-lg">{t("refillNeedsCount")}</p>
      )}
      {error && !mode && (
        <p role="alert" className="text-lg font-bold">
          {error}
        </p>
      )}
      {mode && (
        <Modal>
          <label className="block space-y-2 text-2xl font-bold">
            <span>
              {t(mode === "count" ? "countAsk" : "refillAmountAsk")}
            </span>
            <input
              type="number"
              inputMode="decimal"
              min={0}
              step="any"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className={inputClass}
            />
          </label>
          {error && (
            <p role="alert" className="text-lg font-bold">
              {error}
            </p>
          )}
          <Big onClick={save}>
            {t(mode === "count" ? "saveCount" : "addToCount")}
          </Big>
          <Big variant="secondary" onClick={() => setMode(null)}>
            {t("cancel")}
          </Big>
        </Modal>
      )}
    </div>
  );
}
