import { cn } from "@/lib/cn";

export function Steps({ active }: { active: 1 | 2 | 3 }) {
  return (
    <div className="mb-5 flex justify-center gap-1.5" role="img" aria-label={`Step ${active} of 3`}>
      {[1, 2, 3].map((n) => (
        <span
          key={n}
          className={cn(
            "h-1.5 rounded-full transition-all",
            n === active ? "w-7 bg-blue" : n < active ? "w-2.5 bg-blue" : "w-2.5 bg-muted",
          )}
        />
      ))}
    </div>
  );
}

export function Card({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div
      className={cn(
        "w-full rounded-3xl bg-surface p-9 shadow-[0_8px_32px_rgba(0,0,0,.06)]",
        className,
      )}
    >
      {children}
    </div>
  );
}
