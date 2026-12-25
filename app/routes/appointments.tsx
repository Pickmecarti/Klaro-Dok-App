import {
  IconChevronLeft,
  IconChevronRight,
  IconPlus,
} from "@tabler/icons-react";
import { useState, type FormEvent } from "react";
import { Link } from "react-router";

import { Confirmation, FamilyNotice } from "@/components/klaro/Shell";
import { DatePicker, TimePicker } from "@/components/klaro/Pickers";
import {
  Big,
  Card,
  Field,
  Modal,
  Title,
  buttonClass,
  useT,
} from "@/components/klaro/ui";
import { locale } from "@/lib/klaro/i18n";
import {
  at,
  dayKey,
  newId,
  update,
  upcomingAppointments,
  useKlaro,
} from "@/lib/klaro/store";
import { cn } from "@/lib/utils";

export function meta() {
  return [{ title: "Klaro, Dok! · Check-ups" }];
}

const arrow = "flex min-h-12 flex-col items-center text-sm font-bold";

export default function AppointmentsRoute() {
  const state = useKlaro();
  const { t, lang, day, time } = useT();
  const [month, setMonth] = useState(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });
  const [selected, setSelected] = useState<string | null>(null);
  const [dialog, setDialog] = useState<"add" | "saved" | null>(null);
  const [removing, setRemoving] = useState<string | null>(null);
  const [error, setError] = useState(false);
  const [pickedDate, setPickedDate] = useState("");
  const [pickedTime, setPickedTime] = useState("09:00");
  if (!state?.profile) return null;

  const days = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const shift = (n: number) =>
    setMonth(new Date(month.getFullYear(), month.getMonth() + n, 1));
  const marked = new Set(state.appointments.map((a) => a.date));
  const list = selected
    ? state.appointments.filter((a) => a.date === selected)
    : upcomingAppointments(state);

  const save = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const value = (k: string) => String(form.get(k)).trim();
    const a = {
      id: newId(),
      doctor: value("doctor"),
      location: value("location"),
      date: value("date"),
      time: value("time"),
    };
    if (!a.doctor || !a.location || !(at(a.date, a.time) > Date.now()))
      return setError(true);
    update((s) => ({ appointments: [...s.appointments, a] }));
    setSelected(null);
    setMonth(new Date(`${a.date.slice(0, 7)}-01T00:00`));
    setDialog("saved");
  };

  return (
    <>
      <Title>{t("appointments")}</Title>
      <Big
        onClick={() => {
          setError(false);
          setPickedDate(selected ?? "");
          setPickedTime("09:00");
          setDialog("add");
        }}
      >
        <IconPlus aria-hidden /> {t("addAppt")}
      </Big>

      <Card className="px-3">
        <div className="flex items-center justify-between gap-1">
          <button type="button" onClick={() => shift(-1)} className={arrow}>
            <IconChevronLeft aria-hidden /> {t("prevMonth")}
          </button>
          <h2 className="text-center text-xl font-bold">
            {month.toLocaleDateString(locale(lang), {
              month: "long",
              year: "numeric",
            })}
          </h2>
          <button type="button" onClick={() => shift(1)} className={arrow}>
            <IconChevronRight aria-hidden /> {t("nextMonth")}
          </button>
        </div>
        <div className="grid grid-cols-7 text-center">
          {[4, 5, 6, 7, 8, 9, 10].map((d) => (
            <span key={d} className="text-sm font-bold text-muted-foreground">
              {new Date(2026, 0, d).toLocaleDateString(locale(lang), {
                weekday: "short",
              })}
            </span>
          ))}
          {Array.from({ length: month.getDay() }, (_, i) => (
            <span key={`blank${i}`} />
          ))}
          {Array.from({ length: days }, (_, i) => {
            const key = dayKey(
              new Date(month.getFullYear(), month.getMonth(), i + 1),
            );
            return (
              <button
                type="button"
                key={key}
                aria-label={day(key)}
                aria-pressed={selected === key}
                onClick={() => setSelected(selected === key ? null : key)}
                className={cn(
                  "m-0.5 min-h-11 rounded-full border-2 border-transparent text-lg",
                  key === dayKey() && "border-primary font-bold",
                  marked.has(key) && "bg-sun font-bold text-sun-foreground",
                  selected === key && "bg-primary text-primary-foreground",
                )}
              >
                {i + 1}
              </button>
            );
          })}
        </div>
      </Card>

      {list.length === 0 && <p>{t(selected ? "noneThatDay" : "noAppt")}</p>}
      {list.map((a) => (
        <Card key={a.id}>
          <p className="text-2xl font-bold text-primary">
            {day(a.date)} · {time(a.time)}
          </p>
          <p className="text-xl font-bold">{a.doctor}</p>
          <p>{a.location}</p>
          {a.date === dayKey() && (
            <Link to="/scan" className={buttonClass("secondary")}>
              {t("atClinic")}
            </Link>
          )}
          <Big variant="quiet" onClick={() => setRemoving(a.id)}>
            {t("remove")}
          </Big>
        </Card>
      ))}

      {dialog === "add" && (
        <Modal key="add">
          <Title>{t("addAppt")}</Title>
          <form onSubmit={save} noValidate className="space-y-4">
            <Field label={t("doctor")} name="doctor" />
            <Field label={t("location")} name="location" />
            <div className="space-y-2">
              <span className="block text-lg font-bold">{t("date")}</span>
              <DatePicker value={pickedDate} onChange={setPickedDate} />
            </div>
            <div className="space-y-2">
              <span className="block text-lg font-bold">{t("time")}</span>
              <TimePicker value={pickedTime} onChange={setPickedTime} />
            </div>
            <input type="hidden" name="date" value={pickedDate} />
            <input type="hidden" name="time" value={pickedTime} />
            {error && (
              <p role="alert" className="font-bold text-destructive">
                {t("fillAll")}
              </p>
            )}
            <Big type="submit">{t("saveAppt")}</Big>
            <Big variant="quiet" onClick={() => setDialog(null)}>
              {t("cancel")}
            </Big>
          </form>
        </Modal>
      )}
      {dialog === "saved" && (
        <Modal key="saved">
          <Confirmation text={t("apptSaved")} />
          <p className="text-center">{t("apptRemind")}</p>
          {state.profile.familyContact && (
            <FamilyNotice contact={state.profile.familyContact} />
          )}
          <Big onClick={() => setDialog(null)}>{t("ok")}</Big>
        </Modal>
      )}
      {removing && (
        <Modal>
          <p className="text-2xl font-bold">{t("removeAsk")}</p>
          <Big onClick={() => setRemoving(null)}>{t("cancel")}</Big>
          <Big
            variant="secondary"
            onClick={() => {
              update((s) => ({
                appointments: s.appointments.filter((a) => a.id !== removing),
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
