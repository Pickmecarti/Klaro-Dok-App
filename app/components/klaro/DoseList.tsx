import { IconArrowBackUp, IconCheck } from "@tabler/icons-react";
import { useEffect, useState } from "react";

import {
  canUndo,
  markTaken,
  todaysDoses,
  undoTaken,
  type KlaroState,
} from "@/lib/klaro/store";

import { Confirmation } from "./Shell";
import { ReadAloud } from "./ReadAloud";
import { Big, Card, Modal, useT } from "./ui";

const clock = (ts: number) =>
  new Date(ts).toLocaleTimeString("en-PH", {
    hour: "numeric",
    minute: "2-digit",
  });

export function DoseList({ state }: { state: KlaroState }) {
  const { t, time } = useT();
  const [done, setDone] = useState(false);
  const [, tick] = useState(0);
  const doses = todaysDoses(state);
  const undoOpen = doses.some((d) => d.taken && canUndo(d.taken));

  useEffect(() => {
    if (!undoOpen) return;
    const timer = setInterval(() => tick((n) => n + 1), 15_000);
    return () => clearInterval(timer);
  }, [undoOpen]);

  return (
    <section className="space-y-3">
      <h2 className="text-2xl font-bold">{t("todayMeds")}</h2>
      {doses.length === 0 && (
        <p>{t(state.medicines.length ? "noDoses" : "noMeds")}</p>
      )}
      {doses.map((d) => (
        <Card key={`${d.medicine.id}${d.time}`}>
          <p className="text-3xl font-bold text-primary">{time(d.time)}</p>
          <p className="text-xl font-bold">{d.medicine.name}</p>
          <p>{d.medicine.dosage}</p>
          <ReadAloud
            text={[d.medicine.name, d.medicine.dosage, time(d.time)].join(". ")}
          />
          <Big
            variant="secondary"
            disabled={!!d.taken}
            className={d.taken ? "disabled:opacity-100" : undefined}
            onClick={() => {
              markTaken(d.medicine.id, d.date, d.time);
              setDone(true);
            }}
          >
            <IconCheck aria-hidden />{" "}
            {d.taken
              ? `${t("takenAt")} · ${clock(d.taken)}`
              : t("iTookIt")}
          </Big>
          {d.taken && canUndo(d.taken) && (
            <div className="space-y-2">
              <Big
                variant="primary"
                onClick={() => undoTaken(d.medicine.id, d.date, d.time)}
              >
                <IconArrowBackUp aria-hidden /> {t("undo")}
              </Big>
              <p className="text-center text-lg">{t("undoHelp")}</p>
            </div>
          )}
        </Card>
      ))}
      {done && (
        <Modal>
          <Confirmation text={t("medTaken")} />
          <Big onClick={() => setDone(false)}>{t("ok")}</Big>
        </Modal>
      )}
    </section>
  );
}
