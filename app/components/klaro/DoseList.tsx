import { IconCheck } from "@tabler/icons-react";
import { useState } from "react";

import { markTaken, todaysDoses, type KlaroState } from "@/lib/klaro/store";

import { Confirmation } from "./Shell";
import { ReadAloud } from "./ReadAloud";
import { Big, Card, Modal, useT } from "./ui";

export function DoseList({ state }: { state: KlaroState }) {
  const { t, time } = useT();
  const [done, setDone] = useState(false);
  const doses = todaysDoses(state);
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
          {d.taken ? (
            <p className="flex items-center gap-2 text-xl font-bold text-primary">
              <IconCheck stroke={3} aria-hidden /> {t("takenAt")}
            </p>
          ) : (
            <Big
              variant="secondary"
              onClick={() => {
                markTaken(d.medicine.id, d.date, d.time);
                setDone(true);
              }}
            >
              <IconCheck aria-hidden /> {t("iTookIt")}
            </Big>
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
