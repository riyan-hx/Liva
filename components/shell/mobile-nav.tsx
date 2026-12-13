"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Logo } from "@/components/brand";
import { Icon } from "@/components/icons";
import { Avatar } from "@/components/ui/controls";
import { cn } from "@/lib/cn";
import { useStore } from "@/lib/store";
import { useUI } from "@/lib/ui";
import { NAV, WorkspaceSwitcher } from "./app-sidebar";

/** Phone and tablet header: logo, workspace, search, settings. Hidden on wide screens. */
export function MobileTopBar() {
  const setPalette = useUI((s) => s.setPalette);
  const name = useStore((s) => s.settings.name);
  const initials = name
    .split(" ")
    .map((w) => w[0])
    .join("")
    .slice(0, 2);
  return (
    <header className="sticky top-0 z-30 flex items-center gap-2 border-b border-line bg-canvas/90 px-4 pt-[max(env(safe-area-inset-top),10px)] pb-2.5 backdrop-blur-xl lg:hidden">
      <Link href="/today" aria-label="Liva home" className="mr-auto shrink-0">
        <Logo />
      </Link>
      <WorkspaceSwitcher compact />
      <button
        type="button"
        aria-label="Search"
        onClick={() => setPalette(true)}
        className="inline-flex size-10 shrink-0 items-center justify-center rounded-full text-fg-secondary hover:bg-subtle hover:text-fg"
      >
        <Icon name="search" size={20} />
      </button>
      <Link href="/settings/account" aria-label="Settings" className="shrink-0">
        <Avatar initials={initials} size={32} />
      </Link>
    </header>
  );
}

/** Phone and tablet bottom tabs for the six main screens. */
export function MobileTabBar() {
  const pathname = usePathname();
  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-6 border-t border-line bg-canvas/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl lg:hidden"
    >
      {NAV.map((n) => {
        const active = pathname === n.href || pathname.startsWith(`${n.href}/`);
        return (
          <Link
            key={n.key}
            href={n.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex h-14 flex-col items-center justify-center gap-0.5 text-[10.5px] leading-none font-medium",
              active ? "text-blue" : "text-fg-tertiary",
            )}
          >
            <Icon name={n.icon} size={22} />
            {n.label}
          </Link>
        );
      })}
    </nav>
  );
}
