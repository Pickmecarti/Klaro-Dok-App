import { useState } from "react";
import { Link } from "react-router";

import { DoseList } from "@/components/klaro/DoseList";
import { PillPhotoEditor } from "@/components/klaro/PillPhoto";
import { ReadAloud } from "@/components/klaro/ReadAloud";
import { RefillPanel } from "@/components/klaro/RefillPanel";
import {
  Big,
  Card,
  Modal,
  Title,
  buttonClass,
  useT,
} from "@/components/klaro/ui";
import { update, useKlaro } from "@/lib/klaro/store";

export function meta() {
  return [{ title: "Klaro, Dok! · Medicines" }];
}

export default function MedicinesRoute() {
  const state = useKlaro();
  const { t, time } = useT();
  const [removing, setRemoving] = useState<string | null>(null);
  if (!state?.profile) return null;
  return (
    <>
      <Title>{t("medicines")}</Title>
      <DoseList state={state} />
      {state.medicines.map((m) => (
        <Card key={m.id}>
          <h2 className="text-2xl font-bold text-primary">{m.name}</h2>
          <PillPhotoEditor medicine={m} />
          <p>{m.details}</p>
          <dl className="space-y-1">
            {[
              [t("dosage"), m.dosage],
              [t("quantity"), m.quantity],
              [t("times"), m.times.map(time).join(", ")],
              [t("rxDate"), m.prescriptionDate],
            ].map(([label, value]) => (
              <div key={label}>
                <dt className="inline font-bold">{label}: </dt>
                <dd className="inline">{value || "—"}</dd>
              </div>
            ))}
          </dl>
          <ReadAloud
            text={[m.name, m.dosage, m.times.map(time).join(", ")].join(". ")}
          />
          <RefillPanel medicine={m} state={state} />
          <Big variant="quiet" onClick={() => setRemoving(m.id)}>
            {t("stopMed")}
          </Big>
        </Card>
      ))}
      {!state.medicines.length && (
        <Link to="/scan" className={buttonClass()}>
          {t("scanRx")}
        </Link>
      )}
      {removing && (
        <Modal>
          <p className="text-2xl font-bold">{t("stopMedAsk")}</p>
          <Big onClick={() => setRemoving(null)}>{t("cancel")}</Big>
          <Big
            variant="secondary"
            onClick={() => {
              update((s) => ({
                medicines: s.medicines.filter((m) => m.id !== removing),
              }));
              setRemoving(null);
            }}
          >
            {t("yesRemove")}
          </Big>
        </Modal>
      )}
    </>
  );
}
