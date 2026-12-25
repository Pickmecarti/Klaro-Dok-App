import { IconCamera, IconPhoto, IconTrash } from "@tabler/icons-react";
import { useState, type ChangeEvent } from "react";

import type { Word } from "@/lib/klaro/i18n";
import { setPillPhoto, type Medicine } from "@/lib/klaro/store";
import { cn } from "@/lib/utils";

import { Big, Modal, buttonClass, useT } from "./ui";

async function shrink(file: File) {
  const image = await createImageBitmap(file);
  const scale = Math.min(1, 600 / Math.max(image.width, image.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(image.width * scale);
  canvas.height = Math.round(image.height * scale);
  canvas.getContext("2d")!.drawImage(image, 0, 0, canvas.width, canvas.height);
  image.close();
  return canvas.toDataURL("image/jpeg", 0.7);
}

const fileButton = "focus-within:outline-4 focus-within:outline-ring";

export function PillPhoto({ photo }: { photo: string | undefined }) {
  const { t } = useT();
  return photo ? (
    <img
      src={photo}
      alt={t("pillPhoto")}
      className="h-72 w-full rounded-2xl border bg-card object-contain"
    />
  ) : (
    <p className="flex h-72 w-full items-center justify-center rounded-2xl border-2 border-dashed p-4 text-center font-bold">
      {t("noPillPhoto")}
    </p>
  );
}

export function PillPhotoEditor({ medicine }: { medicine: Medicine }) {
  const { t } = useT();
  const [pending, setPending] = useState<string | null>(null);
  const [problem, setProblem] = useState<Word | null>(null);
  const [removing, setRemoving] = useState(false);

  const choose = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setProblem(null);
    try {
      setPending(await shrink(file));
    } catch {
      setProblem("photoReadFail");
    }
  };

  const store = (photo: string | null) => {
    if (setPillPhoto(medicine.id, photo)) {
      setPending(null);
      setRemoving(false);
      setProblem(null);
    } else {
      setProblem("photoSaveFail");
    }
  };

  const note = problem && (
    <p role="alert" className="rounded-2xl bg-sun p-3 font-bold text-sun-foreground">
      {t(problem)}
    </p>
  );

  return (
    <div className="space-y-3">
      <PillPhoto photo={medicine.pillPhoto} />
      <p className="text-base">{t("pillPhotoHelp")}</p>
      {!pending && !removing && note}
      <label className={cn(buttonClass("secondary"), fileButton)}>
        <IconCamera aria-hidden /> {t("takePhoto")}
        <input
          type="file"
          accept="image/*"
          capture="environment"
          onChange={choose}
          className="sr-only"
        />
      </label>
      <label className={cn(buttonClass("secondary"), fileButton)}>
        <IconPhoto aria-hidden /> {t("uploadPhoto")}
        <input
          type="file"
          accept="image/*"
          onChange={choose}
          className="sr-only"
        />
      </label>
      {medicine.pillPhoto && (
        <Big variant="quiet" onClick={() => setRemoving(true)}>
          <IconTrash aria-hidden /> {t("removePhoto")}
        </Big>
      )}
      {pending && (
        <Modal>
          <p className="rounded-xl bg-muted p-3 text-center text-lg font-bold">
            {t("checkPhoto")}
          </p>
          <img
            src={pending}
            alt=""
            className="h-72 w-full rounded-2xl border object-contain"
          />
          <p className="text-2xl font-bold text-primary">{medicine.name}</p>
          <p className="text-xl">{medicine.dosage}</p>
          {note}
          <Big onClick={() => store(pending)}>{t("savePhoto")}</Big>
          <Big variant="secondary" onClick={() => setPending(null)}>
            {t("retakePhoto")}
          </Big>
        </Modal>
      )}
      {removing && (
        <Modal>
          <p className="text-2xl font-bold">{t("removePhotoAsk")}</p>
          {note}
          <Big onClick={() => setRemoving(false)}>{t("cancel")}</Big>
          <Big variant="secondary" onClick={() => store(null)}>
            {t("yesRemove")}
          </Big>
        </Modal>
      )}
    </div>
  );
}
