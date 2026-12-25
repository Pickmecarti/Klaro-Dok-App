import type { Lang } from "./i18n";

export type ReadResult = "reading" | "stopped" | "no-voice" | "unsupported";

const isVoice: Record<Lang, (voiceLang: string) => boolean> = {
  fil: (l) => {
    const v = l.toLowerCase();
    return v.startsWith("fil") || v.startsWith("tl");
  },
  en: (l) => l.toLowerCase().startsWith("en"),
};

let current: { text: string; id: number } | null = null;
let nextId = 0;

export function stopSpeaking() {
  current = null;
  window.speechSynthesis?.cancel();
}

function loadVoices(synth: SpeechSynthesis): Promise<SpeechSynthesisVoice[]> {
  const ready = synth.getVoices();
  if (ready.length) return Promise.resolve(ready);
  return new Promise((resolve) => {
    const done = () => resolve(synth.getVoices());
    synth.addEventListener("voiceschanged", done, { once: true });
    setTimeout(done, 1500);
  });
}

export async function readAloud(text: string, lang: Lang): Promise<ReadResult> {
  if (!("speechSynthesis" in window)) return "unsupported";
  const synth = window.speechSynthesis;

  const repeat = current?.text === text;
  stopSpeaking();
  if (repeat) return "stopped";

  const id = ++nextId;
  current = { text, id };
  const voices = await loadVoices(synth);
  if (current?.id !== id) return "stopped";

  const voice = voices.find((v) => isVoice[lang](v.lang));
  if (!voice) {
    current = null;
    return "no-voice";
  }

  const utterance = new SpeechSynthesisUtterance(text);
  utterance.voice = voice;
  utterance.lang = voice.lang;
  utterance.rate = 0.85;
  const finish = () => {
    if (current?.id === id) current = null;
  };
  utterance.onend = finish;
  utterance.onerror = finish;
  synth.speak(utterance);
  return "reading";
}
