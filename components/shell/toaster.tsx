"use client";

import { useStore } from "@/lib/store";

/** Bottom-centre dark toasts, 4 s, with Undo (DEV-HANDOFF §8). */
export function Toaster() {
  const toasts = useStore((s) => s.toasts);
  const dismiss = useStore((s) => s.dismissToast);
  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 bottom-6 z-[100] flex flex-col items-center gap-2"
    >
      {toasts.map((t) => (
        <div
          key={t.id}
          role="status"
          className="pointer-events-auto flex animate-[slide-up_200ms_ease-out] items-center gap-4 rounded-xl bg-inverse py-2.5 pr-3 pl-4 text-label text-white shadow-popover"
        >
          <span>{t.message}</span>
          {t.undo && (
            <button
              type="button"
              onClick={() => {
                t.undo!();
                dismiss(t.id);
              }}
              className="rounded-md px-2 py-1 font-semibold text-[#6cb4ff] hover:bg-white/10"
            >
              Undo
            </button>
          )}
        </div>
      ))}
    </div>
  );
}
