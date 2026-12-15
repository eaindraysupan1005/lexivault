"use client";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { getRecording, saveRecording } from "@/lib/audio-store";

const noop = () => () => {};
/** Browser-capability check that is false during SSR and stable on the client. */
function useSupports(check: () => boolean): boolean {
  return useSyncExternalStore(noop, check, () => false);
}
const canSpeak = () => "speechSynthesis" in window;
const canRecord = () => "MediaRecorder" in window && !!navigator.mediaDevices?.getUserMedia;

const btn = "inline-flex items-center gap-1.5 rounded-full border border-line bg-card px-3 py-1 text-sm hover:border-ink disabled:opacity-50";

export function SpeakButton({ text, label = "Listen" }: { text: string; label?: string }) {
  const supported = useSupports(canSpeak);
  if (!supported) return null;
  return (
    <button
      type="button"
      className={btn}
      onClick={() => {
        speechSynthesis.cancel();
        const u = new SpeechSynthesisUtterance(text);
        u.lang = "en-GB";
        u.rate = 0.95;
        speechSynthesis.speak(u);
      }}
    >
      <span aria-hidden>🔊</span> {label}
    </button>
  );
}

/** Record yourself saying the sentence; stored only in this browser. */
export function RecordButton({ storageKey }: { storageKey: string }) {
  const supported = useSupports(canRecord);
  const [recording, setRecording] = useState(false);
  const [url, setUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const recorder = useRef<MediaRecorder | null>(null);

  useEffect(() => {
    if (!supported) return;
    let objectUrl: string | null = null;
    getRecording(storageKey)
      .then((b) => {
        if (b) {
          objectUrl = URL.createObjectURL(b);
          setUrl(objectUrl);
        }
      })
      .catch(() => {});
    return () => {
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [storageKey, supported]);

  if (!supported) return null;

  async function start() {
    setError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const chunks: Blob[] = [];
      const rec = new MediaRecorder(stream);
      rec.ondataavailable = (e) => chunks.push(e.data);
      rec.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunks, { type: rec.mimeType });
        await saveRecording(storageKey, blob);
        setUrl(URL.createObjectURL(blob));
      };
      rec.start();
      recorder.current = rec;
      setRecording(true);
    } catch {
      setError("Microphone access was blocked. Allow it in your browser settings to record.");
    }
  }

  function stop() {
    recorder.current?.stop();
    setRecording(false);
  }

  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <button type="button" className={btn} onClick={recording ? stop : start} aria-pressed={recording}>
        <span aria-hidden>{recording ? "⏹" : "🎙"}</span> {recording ? "Stop recording" : url ? "Record again" : "Record yourself"}
      </button>
      {url && !recording && (
        <button type="button" className={btn} onClick={() => new Audio(url).play()}>
          <span aria-hidden>▶</span> Play my recording
        </button>
      )}
      {error && <span className="text-sm text-neg">{error}</span>}
    </span>
  );
}
