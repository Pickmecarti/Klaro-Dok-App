import {
  IconCalendar,
  IconCheck,
  IconHome,
  IconLanguage,
  IconPill,
  IconScan,
  IconUsers,
} from "@tabler/icons-react";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { NavLink, useLocation } from "react-router";

import {
  at,
  canAlert,
  dayKey,
  doseKey,
  markTaken,
  showReminder,
  todaysDoses,
  update,
  upcomingAppointments,
  useKlaro,
  waitMs,
  type KlaroState,
  type Popup,
} from "@/lib/klaro/store";
import { cn } from "@/lib/utils";

import { PillPhoto } from "./PillPhoto";
import { Big, Field, Modal, Title, useT } from "./ui";

const HOUR = 3_600_000;

function nextPopup(s: KlaroState): [string, Popup] | null {
  const now = Date.now();
  const wait = waitMs(s);
  for (const d of todaysDoses(s)) {
    if (d.taken) continue;
    const key = doseKey(d.medicine.id, d.date, d.time);
    const due = at(d.date, d.time);
    const dose = { medicineId: d.medicine.id, date: d.date, time: d.time };
    const snoozed = s.reminded[key];
    // 0 means already shown and waiting for an answer.
    const ready = snoozed === undefined || (snoozed > 0 && snoozed <= now);
    const f = s.followUps[key];
    if (!f) {
      if (ready && now >= due && now <= due + HOUR)
        return [key, { type: "dose", ...dose }];
      continue;
    }
    if (!f.again) {
      if (now >= f.shownAt + wait)
        return [key, { type: "dose", ...dose, again: true }];
      if (ready) return [key, { type: "dose", ...dose }];
      continue;
    }
    if (!f.alertedAt && now >= f.again + wait && canAlert(s))
      return [key, { type: "family", ...dose }];
    if (ready) return [key, { type: "dose", ...dose, again: true }];
  }
  for (const a of upcomingAppointments(s)) {
    const left = at(a.date, a.time) - now;
    if (left > 24 * HOUR) continue;
    const when = left <= HOUR / 2 ? "soon" : "day";
    const key = `${a.id}|${when}`;
    if (!(key in s.reminded))
      return [key, { type: "appointment", id: a.id, when }];
  }
  return null;
}

function useReminders(state: KlaroState | null) {
  useEffect(() => {
    if (!state?.profile) return;
    const check = () => {
      if (state.popup) return;
      const next = nextPopup(state);
      if (next) showReminder(next[0], next[1]);
    };
    check();
    const timer = setInterval(check, 5_000);
    return () => clearInterval(timer);
  }, [state]);
}

export function Confirmation({ text }: { text: string }) {
  return (
    <div role="status" className="space-y-4 text-center">
      <span className="mx-auto flex size-24 items-center justify-center rounded-full bg-primary text-primary-foreground">
        <IconCheck size={60} stroke={3} aria-hidden />
      </span>
      <p className="font-display text-3xl text-primary">{text}</p>
    </div>
  );
}

export function FamilyNotice({ contact }: { contact: string }) {
  const { t } = useT();
  return (
    <p className="rounded-2xl bg-secondary p-4 text-lg font-bold">
      {t("familyTold")} ({contact})
      <span className="block text-base font-normal">{t("demoNoText")}</span>
    </p>
  );
}

function Reminder({ state }: { state: KlaroState }) {
  const { t, time, day } = useT();
  const [done, setDone] = useState(false);
  const popup = state.popup;

  if (done)
    return (
      <Modal key="done">
        <Confirmation text={t("medTaken")} />
        <Big onClick={() => setDone(false)}>{t("ok")}</Big>
      </Modal>
    );
  if (!popup) return null;
  const close = () => update(() => ({ popup: null }));

  if (popup.type === "dose") {
    const m = state.medicines.find((x) => x.id === popup.medicineId);
    if (!m) return null;
    return (
      <Modal key="dose">
        <IconPill size={64} className="mx-auto text-primary" aria-hidden />
        <Title>{t(popup.again ? "againTitle" : "timeForMed")}</Title>
        <PillPhoto photo={m.pillPhoto} />
        <p className="text-2xl font-bold">{m.name}</p>
        <p className="rounded-2xl bg-sun p-4 text-2xl font-bold text-sun-foreground">
          {m.dosage} · {time(popup.time)}
        </p>
        <Big
          onClick={() => {
            markTaken(m.id, popup.date, popup.time);
            setDone(true);
          }}
        >
          <IconCheck aria-hidden /> {t("iTookIt")}
        </Big>
        <Big
          variant="secondary"
          onClick={() =>
            update((s) => ({
              popup: null,
              reminded: {
                ...s.reminded,
                [doseKey(m.id, popup.date, popup.time)]: Date.now() + waitMs(s, HOUR / 6),
              },
            }))
          }
        >
          {t("later")}
        </Big>
      </Modal>
    );
  }

  if (popup.type === "family") {
    const m = state.medicines.find((x) => x.id === popup.medicineId);
    if (!m) return null;
    return (
      <Modal key="family">
        <IconUsers size={64} className="mx-auto text-primary" aria-hidden />
        <p className="rounded-xl bg-muted p-3 text-center text-lg font-bold">
          {t("simAlert")}
        </p>
        <Title>{t("familyAlertTitle")}</Title>
        <p className="text-xl">{t("alertBody")}</p>
        <p className="text-xl font-bold">
          {m.name} · {time(popup.time)}
        </p>
        <p className="text-lg">
          {t("alertTo")} {state.profile?.familyContact}
        </p>
        <p className="text-base">{t("demoNoText")}</p>
        <Big onClick={close}>{t("ok")}</Big>
      </Modal>
    );
  }

  const a = state.appointments.find((x) => x.id === popup.id);
  if (!a) return null;
  return (
    <Modal key="appointment">
      <IconCalendar size={64} className="mx-auto text-primary" aria-hidden />
      <Title>{t(popup.when === "soon" ? "apptSoon" : "apptTomorrow")}</Title>
      <p className="text-2xl font-bold">{a.doctor}</p>
      <p className="text-xl">
        {a.location}
        <br />
        {day(a.date)} · {time(a.time)}
      </p>
      {state.profile?.familyContact && (
        <FamilyNotice contact={state.profile.familyContact} />
      )}
      <Big onClick={close}>{t("ok")}</Big>
    </Modal>
  );
}

function LanguageButton() {
  const { t, lang } = useT();
  return (
    <button
      type="button"
      onClick={() => update(() => ({ lang: lang === "en" ? "fil" : "en" }))}
      className="flex min-h-12 items-center gap-2 rounded-full border-2 bg-card px-4 text-lg font-bold"
    >
      <IconLanguage aria-hidden /> {t("otherLang")}
    </button>
  );
}

function Setup() {
  const { t } = useT();
  const [error, setError] = useState(false);
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const name = String(data.get("name")).trim();
    if (!name) return setError(true);
    const family = String(data.get("family")).trim();
    update(() => ({
      profile: {
        name,
        familyContact: family,
        familyAlert: family !== "" && data.get("alert") === "on",
      },
    }));
  };
  return (
    <form onSubmit={submit} noValidate className="space-y-6 p-6">
      <div className="flex justify-end">
        <LanguageButton />
      </div>
      <div>
        <p className="font-display text-6xl text-primary">Klaro, Dok!</p>
        <p className="text-2xl font-bold text-primary">{t("tagline")}</p>
      </div>
      <h1 className="text-2xl">{t("welcome")}</h1>
      <Field label={t("yourName")} name="name" autoComplete="given-name" />
      <Field
        label={t("familyNumber")}
        name="family"
        type="tel"
        autoComplete="off"
      />
      <label className="flex items-start gap-3 text-lg font-bold">
        <input
          type="checkbox"
          name="alert"
          className="mt-1 size-6 shrink-0 accent-primary"
        />
        <span>
          {t("alertAsk")}
          <span className="block text-base font-normal">
            {t("alertAskHelp")}
          </span>
        </span>
      </label>
      {error && (
        <p role="alert" className="text-lg font-bold text-destructive">
          {t("nameNeeded")}
        </p>
      )}
      <Big type="submit">{t("start")}</Big>
    </form>
  );
}

const tabs = [
  { to: "/", word: "home", icon: IconHome },
  { to: "/appointments", word: "appointments", icon: IconCalendar },
  { to: "/scan", word: "scan", icon: IconScan },
  { to: "/medicines", word: "medicines", icon: IconPill },
] as const;

export function Shell({ children }: { children: ReactNode }) {
  const state = useKlaro();
  const { t, lang } = useT();
  const { pathname } = useLocation();
  useReminders(state);
  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);
  useEffect(() => {
    document.getElementById("klaro-main")?.scrollTo(0, 0);
  }, [pathname]);

  return (
    <div className="flex h-dvh w-full justify-center bg-muted">
      <div className="flex h-full w-full max-w-md flex-col bg-background text-lg">
        {!state ? (
          <p className="m-auto font-display text-4xl text-primary">
            Klaro, Dok!
          </p>
        ) : !state.profile ? (
          <main className="flex-1 overflow-y-auto">
            <Setup />
          </main>
        ) : (
          <>
            <header className="flex items-center justify-between gap-3 px-5 py-3">
              <span className="font-display text-2xl text-primary">
                Klaro, Dok!
              </span>
              <LanguageButton />
            </header>
            <main
              id="klaro-main"
              key={dayKey()}
              className="flex-1 space-y-5 overflow-y-auto px-5 pb-8"
            >
              {children}
            </main>
            <nav className="grid grid-cols-4 gap-1 border-t-2 bg-card p-1">
              {tabs.map(({ to, word, icon: Icon }) => (
                <NavLink
                  key={to}
                  to={to}
                  end
                  className={({ isActive }) =>
                    cn(
                      "flex min-h-18 flex-col items-center justify-center rounded-xl text-base font-bold",
                      isActive && "bg-primary text-primary-foreground",
                    )
                  }
                >
                  <Icon size={30} aria-hidden />
                  {t(word)}
                </NavLink>
              ))}
            </nav>
            <Reminder state={state} />
          </>
        )}
      </div>
    </div>
  );
}
