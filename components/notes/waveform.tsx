import { cn } from "@/lib/cn";

const SMALL = [4, 7, 7, 9, 8, 6, 4, 9, 10, 9, 7, 5, 5, 7, 10, 8, 7, 4];
const LARGE = [
  8, 17, 19, 21, 21, 14, 9, 21, 25, 23, 18, 12, 13, 17, 24, 20, 19, 8, 16, 22, 21, 18, 17, 9, 15,
  23, 29, 18, 12, 12, 21, 22, 20, 22, 10, 13, 22, 22, 19, 18, 8, 16, 18, 29, 19, 15, 10, 17, 25, 23,
  21, 12, 12, 18, 24, 19, 14, 9, 16, 23, 29, 20, 15, 9, 17, 27, 24, 20, 12, 11, 22, 20, 21, 20, 10,
  16, 25, 28, 25, 17, 8, 14, 21, 23, 18, 13, 11, 20,
];

/** Decorative waveform. `progress` (0–1) colours played bars blue, the rest grey. */
export function Waveform({
  size = "sm",
  progress = 1,
  className,
}: {
  size?: "sm" | "lg";
  progress?: number;
  className?: string;
}) {
  const bars = size === "sm" ? SMALL : LARGE;
  return (
    <span
      aria-hidden
      className={cn(
        "flex items-center",
        size === "sm" ? "gap-[1.5px]" : "flex-1 justify-between",
        className,
      )}
    >
      {bars.map((h, i) => (
        <span
          key={i}
          className={cn(
            "shrink-0",
            size === "sm" ? "w-[2px] rounded-[1px]" : "w-[3px] rounded-[1.5px]",
            i / bars.length < progress ? "bg-blue" : "bg-line-strong",
          )}
          style={{ height: h }}
        />
      ))}
    </span>
  );
}
