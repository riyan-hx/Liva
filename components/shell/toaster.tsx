"use client";

import { Icon } from "@/components/icons";
import { cn } from "@/lib/cn";
import { useStore } from "@/lib/store";

/** Bottom-centre frosted-glass toasts: up to 3, 4 s each, with Undo and a close button. */
export function Toaster() {
  const toasts = useStore((s) => s.toasts);
  const dismiss = useStore((s) => s.dismissToast);
  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 bottom-[calc(72px+env(safe-area-inset-bottom))] z-[100] flex flex-col items-center gap-2 px-3 lg:bottom-6"
    >
      {toasts.map((t, i) => (
        <div
          key={t.id}
          role="status"
          className={cn(
            "pointer-events-auto flex animate-[slide-up_200ms_ease-out] items-center gap-3 rounded-2xl py-2 pr-2 pl-4 text-label text-white",
            "border border-white/15 bg-[rgba(28,28,30,0.62)] shadow-[0_10px_30px_rgba(0,0,0,0.18),inset_0_1px_0_rgba(255,255,255,0.12)] backdrop-blur-xl backdrop-saturate-150",
            "transition-opacity duration-200",
            // older toasts fade back so the newest reads first
            i < toasts.length - 1 && "opacity-80",
          )}
        >
          <span className="max-w-[420px] truncate">{t.message}</span>
          {t.undo && (
            <button
              type="button"
              onClick={() => {
                t.undo!();
                dismiss(t.id);
              }}
              className="rounded-lg px-2 py-1 font-semibold text-[#7cc0ff] hover:bg-white/10"
            >
              Undo
            </button>
          )}
          <button
            type="button"
            aria-label="Dismiss"
            onClick={() => dismiss(t.id)}
            className="inline-flex size-7 items-center justify-center rounded-lg text-white/70 hover:bg-white/10 hover:text-white"
          >
            <Icon name="x" size={14} />
          </button>
        </div>
      ))}
    </div>
  );
}
