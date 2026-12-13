"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/icons";

type Line = { startSec: number; text: string };
interface Recognition {
  continuous: boolean;
  interimResults: boolean;
  onresult:
    | ((e: {
        resultIndex: number;
        results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }>;
      }) => void)
    | null;
  start(): void;
  stop(): void;
}

const BARS = [6, 14, 10, 22, 16, 28, 12, 20, 30, 18, 8, 24, 14, 26, 10, 18, 22, 12, 8];

/** Recording overlay (Figma 05b · 7:2995). Mount it only while recording so each session starts fresh. Uses the mic + the browser's speech recognition when available. */
export function RecorderDialog({
  open,
  onCancel,
  onSave,
}: {
  open: boolean;
  onCancel: () => void;
  onSave: (r: { durationSec: number; transcript: Line[] }) => void;
}) {
  const [sec, setSec] = useState(0);
  const [live, setLive] = useState("");
  const [err, setErr] = useState("");
  const lines = useRef<Line[]>([]);
  const secRef = useRef(0);
  const rec = useRef<Recognition | null>(null);

  useEffect(() => {
    if (!open) return;
    let stream: MediaStream | undefined;
    let alive = true;
    navigator.mediaDevices
      ?.getUserMedia({ audio: true })
      .then((s) => {
        if (!alive) s.getTracks().forEach((t) => t.stop());
        else stream = s;
      })
      .catch(() => setErr("Microphone unavailable — your note will be saved without audio."));
    const W = window as unknown as {
      SpeechRecognition?: new () => Recognition;
      webkitSpeechRecognition?: new () => Recognition;
    };
    const SR = W.SpeechRecognition ?? W.webkitSpeechRecognition;
    if (SR) {
      const r = new SR();
      r.continuous = true;
      r.interimResults = true;
      r.onresult = (e) => {
        let interim = "";
        for (let i = e.resultIndex; i < e.results.length; i++) {
          const res = e.results[i];
          if (res.isFinal)
            lines.current.push({ startSec: secRef.current, text: res[0].transcript.trim() });
          else interim += res[0].transcript;
        }
        setLive((interim || lines.current.at(-1)?.text || "").trim());
      };
      try {
        r.start();
        rec.current = r;
      } catch {
        /* recognition unavailable */
      }
    }
    const t = setInterval(() => setSec((v) => (secRef.current = v + 1)), 1000);
    return () => {
      alive = false;
      clearInterval(t);
      stream?.getTracks().forEach((x) => x.stop());
      rec.current?.stop();
      rec.current = null;
    };
  }, [open]);

  const save = () => onSave({ durationSec: secRef.current, transcript: lines.current });

  useEffect(() => {
    if (!open) return;
    const up = (e: KeyboardEvent) => {
      if (e.code === "Space" && secRef.current >= 1 && !(e.target instanceof HTMLInputElement)) {
        e.preventDefault();
        save();
      }
    };
    window.addEventListener("keyup", up);
    return () => window.removeEventListener("keyup", up);
  });

  return (
    <Dialog.Root open={open} onOpenChange={(o) => !o && onCancel()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/30" />
        <Dialog.Content
          aria-describedby={undefined}
          className="fixed top-1/2 left-1/2 z-50 flex w-[min(480px,calc(100vw-24px))] -translate-x-1/2 -translate-y-1/2 flex-col items-center gap-5 rounded-[20px] bg-surface px-5 pt-7 pb-6 shadow-popover outline-none sm:px-8"
        >
          <span className="flex size-[88px] items-center justify-center rounded-full bg-red-tint">
            <span className="flex size-[60px] animate-pulse items-center justify-center rounded-full bg-red text-white">
              <Icon name="mic" size={24} />
            </span>
          </span>
          <Dialog.Title className="text-[18px] font-medium tabular-nums">
            Recording · {Math.floor(sec / 60)}:{String(sec % 60).padStart(2, "0")}
          </Dialog.Title>
          <span aria-hidden className="flex h-8 items-center gap-[3px]">
            {BARS.map((h, i) => (
              <span
                key={i}
                className="w-[3px] rounded-[1.5px] bg-red"
                style={{ height: Math.max(4, ((h + sec * 7 * (i + 1)) % 28) + 4) }}
              />
            ))}
          </span>
          <p className="min-h-[42px] max-w-[420px] text-center text-[14px] leading-[1.5] text-fg-secondary">
            {err || (live ? `“…${live}…”` : "Listening…")}
          </p>
          <div className="flex gap-2.5">
            <button
              type="button"
              onClick={onCancel}
              className="rounded-full border border-line px-5 py-[11px] text-[14px] leading-[1.4] font-medium"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={save}
              className="rounded-full bg-inverse px-5 py-[11px] text-[14px] leading-[1.4] font-medium text-white"
            >
              Stop &amp; save
            </button>
          </div>
          <p className="text-[11px] text-fg-tertiary">
            Release Space to stop · Liva transcribes, titles and pulls out tasks
          </p>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
