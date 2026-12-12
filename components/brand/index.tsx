import Image from "next/image";
import { cn } from "@/lib/cn";

/** The Liva app icon (blue tile with the runner). Decorative: the wordmark or page names it. */
export function LogoMark({ size = 32, className }: { size?: number; className?: string }) {
  const src =
    size <= 32
      ? "/brand/liva-icon-64.png"
      : size <= 64
        ? "/brand/liva-icon-128.png"
        : "/brand/liva-icon-512.png";
  return (
    <Image
      src={src}
      width={size}
      height={size}
      alt=""
      aria-hidden
      priority
      unoptimized
      className={cn("shrink-0 select-none", className)}
      draggable={false}
    />
  );
}

/** Mark plus wordmark, as in the sidebar header (101×32). */
export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <LogoMark />
      <span className="text-[16px] leading-[1.4] font-medium text-fg">Liva</span>
    </span>
  );
}

const COMPANY = {
  "lumid-ai": { src: "/brand/lumid-ai.svg", name: "LUMID AI" },
  "lumid-studio": { src: "/brand/lumid-studio.svg", name: "LUMID Studio" },
} as const;

export type CompanyId = keyof typeof COMPANY;

export function CompanyAvatar({
  company,
  size = 24,
  className,
}: {
  company: CompanyId;
  size?: number;
  className?: string;
}) {
  const c = COMPANY[company];
  // eslint-disable-next-line @next/next/no-img-element -- static SVG, no optimisation needed
  return <img src={c.src} alt={c.name} width={size} height={size} className={className} />;
}
