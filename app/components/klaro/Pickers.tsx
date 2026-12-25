import { IconChevronLeft, IconChevronRight } from "@tabler/icons-react";
import { useEffect, useRef, useState } from "react";

import { useT } from "@/components/klaro/ui";
import { locale } from "@/lib/klaro/i18n";
import { dayKey } from "@/lib/klaro/store";
import { cn } from "@/lib/utils";

const nav = "flex min-h-12 flex-col items-center text-sm font-bold";

export function DatePicker({
  value,
  onChange,
}: {
  value: string;
  onChange: (key: string) => void;
}) {
  const { t, lang, day } = useT();
  const today = dayKey();
  const [month, setMonth] = useState(() => {
    const d = value ? new Date(`${value}T00:00`) : new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });
  const days = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const shift = (n: number) =>
    setMonth(new Date(month.getFullYear(), month.getMonth() + n, 1));

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-1">
        <button type="button" onClick={() => shift(-1)} className={nav}>
          <IconChevronLeft aria-hidden /> {t("prevMonth")}
        </button>
        <h3 className="text-center text-xl font-bold">
          {month.toLocaleDateString(locale(lang), {
            month: "long",
            year: "numeric",
          })}
        </h3>
        <button type="button" onClick={() => shift(1)} className={nav}>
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
          const past = key < today;
          return (
            <button
              type="button"
              key={key}
              aria-label={day(key)}
              aria-pressed={value === key}
              disabled={past}
              onClick={() => onChange(key)}
              className={cn(
                "m-0.5 min-h-12 rounded-full border-2 border-transparent text-lg disabled:opacity-40",
                key === today && "border-primary font-bold",
                value === key && "bg-primary text-primary-foreground",
              )}
            >
              {i + 1}
            </button>
          );
        })}
      </div>
    </div>
  );
}

const ITEM = 48;
const HOURS = Array.from({ length: 12 }, (_, i) => i + 1);
const MINUTES = Array.from({ length: 12 }, (_, i) => i * 5);

type Option = { value: number; label: string };

function Wheel({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: Option[];
  value: number;
  onChange: (value: number) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const index = Math.max(
    0,
    options.findIndex((o) => o.value === value),
  );

  const positioned = useRef(false);

  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      ref.current?.scrollTo({ top: index * ITEM });
      positioned.current = true;
    });
    return () => cancelAnimationFrame(frame);
  }, []);

  const pick = (i: number, smooth = false) => {
    const option = options[i];
    if (!option) return;
    ref.current?.scrollTo({
      top: i * ITEM,
      behavior: smooth ? "smooth" : "auto",
    });
    onChange(option.value);
  };

  return (
    <div className="flex flex-col items-center gap-1">
      <span className="text-sm font-bold">{label}</span>
      <div
        ref={ref}
        onScroll={(e) => {
          if (!positioned.current) return;
          const i = Math.min(
            options.length - 1,
            Math.max(0, Math.round(e.currentTarget.scrollTop / ITEM)),
          );
          const option = options[i];
          if (option && option.value !== value) onChange(option.value);
        }}
        className="h-36 w-20 snap-y snap-mandatory overflow-y-auto overscroll-contain rounded-xl border-2 border-input bg-card"
      >
        <div aria-hidden className="h-12" />
        {options.map((o, i) => (
          <button
            type="button"
            key={o.value}
            aria-pressed={o.value === value}
            onClick={() => pick(i, true)}
            className={cn(
              "flex h-12 w-full snap-center items-center justify-center text-2xl",
              o.value === value && "font-bold text-primary",
            )}
          >
            {o.label}
          </button>
        ))}
        <div aria-hidden className="h-12" />
      </div>
    </div>
  );
}

export function TimePicker({
  value,
  onChange,
}: {
  value: string;
  onChange: (hhmm: string) => void;
}) {
  const { t, time } = useT();
  const [h, m] = value.split(":").map(Number);
  const h24 = h ?? 9;
  const minute = m ?? 0;
  const pm = h24 >= 12;
  const hour = h24 % 12 || 12;

  const set = (h: number, m: number, isPm: boolean) =>
    onChange(
      `${String((h % 12) + (isPm ? 12 : 0)).padStart(2, "0")}:${String(m).padStart(2, "0")}`,
    );

  return (
    <div className="space-y-2">
      <div className="flex justify-center gap-3">
        <Wheel
          label={t("hour")}
          options={HOURS.map((h) => ({ value: h, label: String(h) }))}
          value={hour}
          onChange={(h) => set(h, minute, pm)}
        />
        <Wheel
          label={t("minute")}
          options={MINUTES.map((m) => ({
            value: m,
            label: String(m).padStart(2, "0"),
          }))}
          value={minute}
          onChange={(m) => set(hour, m, pm)}
        />
        <Wheel
          label=""
          options={[
            { value: 0, label: "AM" },
            { value: 1, label: "PM" },
          ]}
          value={pm ? 1 : 0}
          onChange={(p) => set(hour, minute, p === 1)}
        />
      </div>
      <p className="text-center text-2xl font-bold text-primary">
        {time(value)}
      </p>
    </div>
  );
}
