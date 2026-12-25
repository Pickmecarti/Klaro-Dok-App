import { useActionMutation } from "@agent-native/core/client/hooks";
import { IconCamera, IconPhoto, IconPlus } from "@tabler/icons-react";
import { useState, type ChangeEvent } from "react";
import { useNavigate } from "react-router";

import { Confirmation } from "@/components/klaro/Shell";
import {
  Big,
  Card,
  Field,
  Modal,
  Title,
  buttonClass,
  inputClass,
  useT,
} from "@/components/klaro/ui";
import type { Word } from "@/lib/klaro/i18n";
import {
  confirmByDoctor,
  isDraftComplete,
  newId,
  update,
  useKlaro,
  type Draft,
  type DraftMedicine,
} from "@/lib/klaro/store";
import { cn } from "@/lib/utils";

export function meta() {
  return [{ title: "Klaro, Dok! · Scan" }];
}

async function shrink(file: File) {
  const image = await createImageBitmap(file);
  const scale = Math.min(1, 1400 / Math.max(image.width, image.height));
  const canvas = document.createElement("canvas");
  canvas.width = image.width * scale;
  canvas.height = image.height * scale;
  canvas.getContext("2d")!.drawImage(image, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/jpeg", 0.8);
}

const blank = (): DraftMedicine => ({
  id: newId(),
  name: "",
  details: "",
  quantity: "",
  dosage: "",
  times: [""],
  unclear: [],
});

const sample = (): Draft => ({
  stage: "review",
  sample: true,
  patientName: "Nena Santos",
  date: new Date().toLocaleDateString("en-PH", { dateStyle: "long" }),
  unclear: [],
  medicines: [
    {
      ...blank(),
      name: "Amlodipine 5 mg",
      details: "Tablet, for blood pressure",
      quantity: "30 tablets",
      dosage: "1 tablet",
      times: ["08:00"],
    },
    {
      ...blank(),
      name: "Metformin 500 mg",
      details: "Tablet, after meals",
      dosage: "1 tablet",
      times: ["08:00", "20:00"],
      unclear: ["quantity", "times"],
    },
  ],
});

const setDraft = (change: Partial<Draft>) =>
  update((s) => ({ draft: s.draft && { ...s.draft, ...change } }));

const toTop = () => document.getElementById("klaro-main")?.scrollTo(0, 0);

const flagged = "rounded-2xl bg-sun p-3 text-sun-foreground";
const fileButton = "focus-within:outline-4 focus-within:outline-ring";

export default function ScanRoute() {
  const state = useKlaro();
  const { t } = useT();
  const navigate = useNavigate();
  const read = useActionMutation("read-prescription");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<Word | null>(null);
  const [saved, setSaved] = useState(false);
  if (!state?.profile) return null;
  const draft = state.draft;

  const onPhoto = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setProblem(null);
    setBusy(true);
    try {
      const photo = await shrink(file);
      const result = await read.mutateAsync({ image: photo.split(",")[1]! });
      if (!result.isPrescription || !result.medicines.length) {
        setProblem("notRx");
        return;
      }
      const medicines = result.medicines.map((m) => ({
        ...m,
        id: newId(),
        unclear: [
          ...new Set([
            ...m.unclear,
            ...(["name", "dosage"] as const).filter((k) => !m[k].trim()),
            ...(m.times.length ? [] : ["times"]),
          ]),
        ],
        times: m.times.length ? m.times : [""],
      }));
      const kept = update(() => ({
        draft: {
          stage: "review",
          sample: false,
          photo,
          patientName: result.patientName,
          date: result.date,
          unclear: result.unclear,
          medicines,
        },
      }));
      if (!kept) setProblem("saveFail");
    } catch {
      setProblem("readFail");
    } finally {
      setBusy(false);
    }
  };

  if (saved)
    return (
      <div className="space-y-5 pt-8">
        <Confirmation text={t("saved")} />
        <p className="text-center">{t("savedHelp")}</p>
        <Big onClick={() => navigate("/medicines")}>{t("seeMeds")}</Big>
      </div>
    );

  if (busy)
    return (
      <div role="status" className="space-y-6 pt-16 text-center">
        <span className="mx-auto block size-20 animate-spin rounded-full border-8 border-secondary border-t-primary" />
        <p className="text-2xl font-bold">{t("reading")}</p>
      </div>
    );

  if (!draft)
    return (
      <>
        <Title>{t("scanRx")}</Title>
        <p className="text-xl">{t("scanHelp")}</p>
        {problem && (
          <p role="alert" className={cn(flagged, "text-xl font-bold")}>
            {t(problem)}
          </p>
        )}
        <label
          className={cn(buttonClass(), fileButton, "min-h-32 flex-col")}
        >
          <IconCamera size={48} aria-hidden /> {t("takePhoto")}
          <input
            type="file"
            accept="image/*"
            capture="environment"
            onChange={onPhoto}
            className="sr-only"
          />
        </label>
        <label className={cn(buttonClass("secondary"), fileButton)}>
          <IconPhoto aria-hidden /> {t("uploadPhoto")}
          <input
            type="file"
            accept="image/*"
            onChange={onPhoto}
            className="sr-only"
          />
        </label>
        <Big
          variant="quiet"
          onClick={() => update(() => ({ draft: sample() }))}
        >
          {t("useSample")}
        </Big>
      </>
    );

  if (draft.stage === "review") return <Review draft={draft} />;

  if (draft.stage === "waiting")
    return (
      <>
        <Title>{t("waiting")}</Title>
        <p className={cn(flagged, "text-xl font-bold")}>{t("waitingHelp")}</p>
        <Big onClick={() => setDraft({ stage: "doctor" })}>
          {t("doctorHere")}
        </Big>
        <Big variant="secondary" onClick={() => setDraft({ stage: "review" })}>
          {t("edit")}
        </Big>
      </>
    );

  return (
    <Doctor
      draft={draft}
      onSaved={() => {
        setSaved(true);
        toTop();
      }}
    />
  );
}

function Photo({ draft }: { draft: Draft }) {
  const { t } = useT();
  return draft.photo ? (
    <img
      src={draft.photo}
      alt={t("viewPhoto")}
      className="w-full rounded-2xl border"
    />
  ) : (
    <p className="rounded-2xl border-2 border-dashed p-4 text-center font-bold">
      {t("samplePaper")}
    </p>
  );
}

function Flag({
  show,
  canAccept,
  onAccept,
}: {
  show: boolean;
  canAccept: boolean;
  onAccept: () => void;
}) {
  const { t } = useT();
  if (!show) return null;
  return (
    <div className="space-y-2">
      <p className="font-bold">⚠ {t("unclear")}</p>
      {canAccept && (
        <Big variant="secondary" onClick={onAccept}>
          {t("checked")}
        </Big>
      )}
    </div>
  );
}

function Review({ draft }: { draft: Draft }) {
  const { t } = useT();
  const [warn, setWarn] = useState(false);
  const [discarding, setDiscarding] = useState(false);

  // Typing does not clear a flag: the highlight stays until the patient says so.
  const change = (id: string, values: Partial<DraftMedicine>) =>
    setDraft({
      medicines: draft.medicines.map((m) =>
        m.id === id ? { ...m, ...values } : m,
      ),
    });
  const accept = (m: DraftMedicine, field: string) =>
    change(m.id, { unclear: m.unclear.filter((f) => f !== field) });

  return (
    <>
      <Title>{t("review")}</Title>
      <p className="text-xl">{t("reviewHelp")}</p>
      <Photo draft={draft} />

      {(["patientName", "date"] as const).map((key) => (
        <div
          key={key}
          className={cn("space-y-2", draft.unclear.includes(key) && flagged)}
        >
          <Field
            label={t(key === "date" ? "rxDate" : "patientName")}
            value={draft[key]}
            onChange={(e) => setDraft({ [key]: e.target.value })}
          />
          <Flag
            show={draft.unclear.includes(key)}
            canAccept={key === "date" || draft[key].trim() !== ""}
            onAccept={() =>
              setDraft({ unclear: draft.unclear.filter((f) => f !== key) })
            }
          />
        </div>
      ))}

      {draft.medicines.map((m) => (
        <Card key={m.id}>
          {(["name", "details", "quantity", "dosage"] as const).map((key) => (
            <div
              key={key}
              className={cn("space-y-2", m.unclear.includes(key) && flagged)}
            >
              <Field
                label={t(key === "name" ? "medName" : key)}
                value={m[key]}
                onChange={(e) => change(m.id, { [key]: e.target.value })}
              />
              <Flag
                show={m.unclear.includes(key)}
                canAccept={
                  key === "details" ||
                  key === "quantity" ||
                  m[key].trim() !== ""
                }
                onAccept={() => accept(m, key)}
              />
            </div>
          ))}
          <fieldset
            className={cn("space-y-2", m.unclear.includes("times") && flagged)}
          >
            <legend className="font-bold">{t("times")}</legend>
            {m.times.map((value, i) => (
              <div key={i} className="flex gap-2">
                <input
                  type="time"
                  aria-label={`${t("times")} ${i + 1}`}
                  className={inputClass}
                  value={value}
                  onChange={(e) =>
                    change(m.id, {
                      times: m.times.map((x, j) =>
                        j === i ? e.target.value : x,
                      ),
                    })
                  }
                />
                {m.times.length > 1 && (
                  <button
                    type="button"
                    className="px-2 font-bold underline"
                    onClick={() =>
                      change(m.id, {
                        times: m.times.filter((_, j) => j !== i),
                      })
                    }
                  >
                    {t("remove")}
                  </button>
                )}
              </div>
            ))}
            <Big
              variant="quiet"
              onClick={() => change(m.id, { times: [...m.times, ""] })}
            >
              <IconPlus aria-hidden /> {t("addTime")}
            </Big>
            <Flag
              show={m.unclear.includes("times")}
              canAccept={m.times.every(Boolean)}
              onAccept={() => accept(m, "times")}
            />
          </fieldset>
          <Big
            variant="quiet"
            onClick={() =>
              setDraft({
                medicines: draft.medicines.filter((x) => x.id !== m.id),
              })
            }
          >
            {t("remove")}
          </Big>
        </Card>
      ))}

      <Big
        variant="secondary"
        onClick={() => setDraft({ medicines: [...draft.medicines, blank()] })}
      >
        <IconPlus aria-hidden /> {t("addMed")}
      </Big>
      {warn && !isDraftComplete(draft) && (
        <p role="alert" className={cn(flagged, "text-xl font-bold")}>
          {t("finishFirst")}
        </p>
      )}
      <Big
        onClick={() => {
          if (!isDraftComplete(draft)) return setWarn(true);
          setDraft({ stage: "doctor" });
          toTop();
        }}
      >
        {t("showDoctor")}
      </Big>
      <Big variant="quiet" onClick={() => setDiscarding(true)}>
        {t("discard")}
      </Big>
      {discarding && (
        <Modal>
          <p className="text-2xl font-bold">{t("removeAsk")}</p>
          <Big onClick={() => setDiscarding(false)}>{t("cancel")}</Big>
          <Big
            variant="secondary"
            onClick={() => update(() => ({ draft: null }))}
          >
            {t("yesRemove")}
          </Big>
        </Modal>
      )}
    </>
  );
}

function Doctor({ draft, onSaved }: { draft: Draft; onSaved: () => void }) {
  const { t, time } = useT();
  const [failed, setFailed] = useState(false);
  return (
    <>
      <p className={cn(flagged, "text-2xl font-bold")}>{t("handOver")}</p>
      <Title>{t("doctorAsk")}</Title>
      <p>
        <b>{t("patientName")}:</b> {draft.patientName}
        <br />
        <b>{t("rxDate")}:</b> {draft.date || "—"}
      </p>
      {draft.medicines.map((m) => (
        <Card key={m.id}>
          <p className="text-2xl font-bold text-primary">{m.name}</p>
          <p>{m.details}</p>
          <p>
            <b>{t("dosage")}:</b> {m.dosage}
          </p>
          <p>
            <b>{t("quantity")}:</b> {m.quantity || "—"}
          </p>
          <p>
            <b>{t("times")}:</b> {m.times.map(time).join(", ")}
          </p>
        </Card>
      ))}
      <Photo draft={draft} />
      {failed && (
        <p role="alert" className="font-bold text-destructive">
          {t("saveFail")}
        </p>
      )}
      <Big
        onClick={() => (confirmByDoctor() ? onSaved() : setFailed(true))}
      >
        {t("confirm")}
      </Big>
      <Big variant="secondary" onClick={() => setDraft({ stage: "review" })}>
        {t("needsChanges")}
      </Big>
      <Big variant="quiet" onClick={() => setDraft({ stage: "waiting" })}>
        {t("noDoctor")}
      </Big>
    </>
  );
}
