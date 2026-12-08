import { cn } from "@/lib/cn";

/** The Liva mark: 32×32 rounded tile with a white disc and blue dot. */
export function LogoMark({ size = 32, className }: { size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden
      className={className}
    >
      <rect width="32" height="32" rx="9" fill="#1D1D1F" />
      <circle cx="16" cy="16" r="7" fill="white" />
      <rect x="20" y="6" width="6" height="6" rx="3" fill="#007AFF" />
    </svg>
  );
}

/** Mark plus wordmark, as in the sidebar header (101×32). */
export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <LogoMark />
      <span className="text-[16px] font-bold tracking-[-0.2px] text-fg">Liva</span>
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
