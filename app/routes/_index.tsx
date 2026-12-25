import { IconMapPin, IconScan } from "@tabler/icons-react";
import { useState } from "react";
import { Link } from "react-router";

import { DoseList } from "@/components/klaro/DoseList";
import { FamilySettings } from "@/components/klaro/FamilySettings";
import {
  Big,
  Card,
  Modal,
  Title,
  buttonClass,
  useT,
} from "@/components/klaro/ui";
import { APP_TITLE } from "@/lib/app-config";
import { locale } from "@/lib/klaro/i18n";
import {
  dayKey,
  doseKey,
  resetAll,
  showReminder,
  update,
  upcomingAppointments,
  useKlaro,
} from "@/lib/klaro/store";

export function meta() {
  return [
    { title: APP_TITLE },
    { name: "description", content: "Leave the clinic ready." },
  ];
}

export default function HomeRoute() {
  const state = useKlaro();
  const { t, lang, day, time } = useT();
  const [erasing, setErasing] = useState(false);
  if (!state?.profile) return null;

  const hour = new Date().getHours();
  const greeting = t(
    hour < 12 ? "morning" : hour < 18 ? "afternoon" : "evening",
  );
  const next = upcomingAppointments(state)[0];

  const demoDose = () => {
    const date = dayKey();
    const dose = state.medicines
      .flatMap((m) => m.times.map((at) => ({ id: m.id, at })))
      .find((d) => !state.taken[doseKey(d.id, date, d.at)]);
    if (dose)
      showReminder(doseKey(dose.id, date, dose.at), {
        type: "dose",
        medicineId: dose.id,
        date,
        time: dose.at,
      });
  };

  return (
    <>
      <div>
        <Title>
          {greeting}, {state.profile.name}!
        </Title>
        <p className="text-xl">
          {new Date().toLocaleDateString(locale(lang), {
            weekday: "long",
            month: "long",
            day: "numeric",
            year: "numeric",
          })}
        </p>
      </div>

      {state.draft ? (
        <Card className="border-sun bg-sun text-sun-foreground">
          <p className="text-2xl font-bold">
            {t(state.draft.stage === "review" ? "review" : "waiting")}
          </p>
          <p>{t("waitingHelp")}</p>
          <Link to="/scan" className={buttonClass()}>
            {t("ok")}
          </Link>
        </Card>
      ) : (
        <Link to="/scan" className={buttonClass()}>
          <IconScan size={32} aria-hidden /> {t("scanRx")}
        </Link>
      )}

      <Card className="border-primary bg-primary text-primary-foreground">
        <h2 className="text-xl font-bold">{t("nextAppt")}</h2>
        {next ? (
          <>
            <p className="text-3xl font-bold">
              {day(next.date)}
              <br />
              {time(next.time)}
            </p>
            <p className="text-xl">{next.doctor}</p>
            <p className="flex items-center gap-2">
              <IconMapPin aria-hidden /> {next.location}
            </p>
          </>
        ) : (
          <p>{t("noAppt")}</p>
        )}
      </Card>

      <DoseList state={state} />

      <FamilySettings profile={state.profile} />

      <details className="rounded-2xl border border-dashed p-4">
        <summary className="cursor-pointer font-bold">{t("demo")}</summary>
        <div className="mt-3 space-y-3">
          <Big
            variant="secondary"
            disabled={!state.medicines.length}
            onClick={demoDose}
          >
            {t("demoDose")}
          </Big>
          <Big
            variant="secondary"
            disabled={!next}
            onClick={() =>
              next &&
              update(() => ({
                popup: { type: "appointment", id: next.id, when: "soon" },
              }))
            }
          >
            {t("demoAppt")}
          </Big>
          <Big
            variant="secondary"
            onClick={() =>
              update((s) => ({ fastDemo: !s.fastDemo }))
            }
          >
            {state.fastDemo ? t("fastOn") : t("fastOff")}
          </Big>
          <p className="text-base">{t("fastHelp")}</p>
          <Big variant="quiet" onClick={() => setErasing(true)}>
            {t("demoReset")}
          </Big>
        </div>
      </details>

      {erasing && (
        <Modal>
          <p className="text-2xl font-bold">{t("demoResetAsk")}</p>
          <Big onClick={() => setErasing(false)}>{t("cancel")}</Big>
          <Big variant="secondary" onClick={resetAll}>
            {t("erase")}
          </Big>
        </Modal>
      )}
    </>
  );
}
