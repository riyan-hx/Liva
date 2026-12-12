import { forwardRef, type ButtonHTMLAttributes } from "react";
import { cn } from "@/lib/cn";

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "ghost" | "inverse";
  size?: "sm" | "md";
  pill?: boolean;
}

const VARIANTS = {
  primary: "bg-blue text-white hover:bg-[#0069e0] active:bg-[#005bc4]",
  secondary: "border border-line bg-surface text-fg hover:bg-subtle",
  ghost: "text-fg hover:bg-subtle",
  inverse: "bg-inverse text-white hover:bg-[#333336]",
} as const;

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = "secondary", size = "md", pill, className, type = "button", ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      className={cn(
        "inline-flex shrink-0 items-center justify-center gap-1.5 font-medium whitespace-nowrap transition-colors duration-150 disabled:pointer-events-none disabled:opacity-40",
        size === "sm" ? "h-8 px-3 text-label-sm" : "h-10 px-4 text-label",
        pill ? "rounded-full" : size === "sm" ? "rounded-md" : "rounded-lg",
        VARIANTS[variant],
        className,
      )}
      {...rest}
    />
  );
});

export function IconButton({ className, ...rest }: ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      className={cn(
        "inline-flex size-8 shrink-0 items-center justify-center rounded-md text-fg-secondary transition-colors hover:bg-subtle hover:text-fg",
        className,
      )}
      {...rest}
    />
  );
}

export function Kbd({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <kbd
      className={cn(
        "inline-flex h-5 min-w-5 items-center justify-center rounded-sm bg-muted px-1.5 py-0.5 font-sans text-[12px] leading-[1.4] font-medium tracking-[0.06px] text-fg-secondary",
        className,
      )}
    >
      {children}
    </kbd>
  );
}
