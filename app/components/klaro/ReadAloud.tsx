import { IconVolume } from "@tabler/icons-react";
import { useEffect, useState } from "react";

import { readAloud, stopSpeaking } from "@/lib/klaro/speech";

import { Big, useT } from "./ui";

export function ReadAloud({ text }: { text: string }) {
  const { t, lang } = useT();
  const [note, setNote] = useState<string | null>(null);

  useEffect(() => stopSpeaking, []);

  return (
    <div className="space-y-2">
      <Big
        variant="quiet"
        onClick={async () => {
          const result = await readAloud(text, lang);
          setNote(
            result === "no-voice"
              ? t("noVoice")
              : result === "unsupported"
                ? t("noSpeech")
                : null,
          );
        }}
      >
        <IconVolume aria-hidden /> {t("readAloud")}
      </Big>
      {note && (
        <p role="status" className="text-lg font-bold">
          {note}
        </p>
      )}
    </div>
  );
}
