"use client";

import * as Dropdown from "@radix-ui/react-dropdown-menu";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { CompanyAvatar, Logo } from "@/components/brand";
import { Icon, type IconName } from "@/components/icons";
import { Avatar } from "@/components/ui/controls";
import { cn } from "@/lib/cn";
import { useNow } from "@/lib/hooks";
import { useStore } from "@/lib/store";
import { useUI } from "@/lib/ui";

export const NAV: { href: string; label: string; icon: IconName; key: string }[] = [
  { href: "/today", label: "Today", icon: "dashboard", key: "today" },
  { href: "/planner", label: "Planner", icon: "calendar", key: "planner" },
  { href: "/goals", label: "Goals", icon: "target", key: "goals" },
  { href: "/notes", label: "Notes", icon: "book", key: "notes" },
  { href: "/content", label: "Content", icon: "video", key: "content" },
  { href: "/coach", label: "Coach", icon: "sparkles", key: "coach" },
];

export function AppSidebar() {
  const pathname = usePathname();
  const setPalette = useUI((s) => s.setPalette);
  const settings = useStore((s) => s.settings);
  const initials = settings.name
    .split(" ")
    .map((w) => w[0])
    .join("")
    .slice(0, 2);

  return (
    <aside className="sticky top-0 hidden h-screen w-sidebar shrink-0 flex-col gap-1 border-r border-line bg-canvas px-4 py-5 lg:flex">
      <div className="flex items-center justify-between pb-[18px] pl-1.5">
        <Link href="/today" aria-label="Liva home">
          <Logo />
        </Link>
        <button
          type="button"
          aria-label="Search (⌘K)"
          onClick={() => setPalette(true)}
          className="inline-flex size-[18px] items-center justify-center text-fg-secondary hover:text-fg"
        >
          <Icon name="search" size={18} />
        </button>
      </div>

      <WorkspaceSwitcher />

      <div className="size-2.5 shrink-0" aria-hidden />
      <nav aria-label="Main" className="flex flex-col gap-1">
        {NAV.map((n) => {
          const active = pathname === n.href || pathname.startsWith(`${n.href}/`);
          return (
            <Link
              key={n.key}
              href={n.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex h-9 items-center gap-2.5 rounded-md px-2.5 text-[14px] leading-[1.4] font-medium transition-colors",
                active
                  ? "bg-surface text-fg shadow-[0_6px_10px_rgba(0,0,0,0.05),0_1px_1px_rgba(0,0,0,0.04)]"
                  : "text-fg-secondary hover:bg-subtle hover:text-fg",
              )}
            >
              <Icon name={n.icon} size={18} />
              {n.label}
            </Link>
          );
        })}
      </nav>

      <div className="mt-auto flex flex-col gap-4 pt-3.5">
        <StreakCard />
        <div className="flex items-center gap-2.5 pl-1.5">
          <Avatar initials={initials} size={32} />
          <div className="min-w-0 flex-1">
            <div className="truncate text-[13px] leading-[1.4] font-medium tracking-[0.065px]">
              {settings.name}
            </div>
            <div className="truncate text-[12px] leading-[1.4] tracking-[0.06px] text-fg-tertiary">
              {settings.role}
            </div>
          </div>
          <Link
            href="/settings/account"
            aria-label="Settings"
            aria-current={pathname.startsWith("/settings") ? "page" : undefined}
            className="inline-flex size-[18px] items-center justify-center text-fg-secondary hover:text-fg"
          >
            <Icon name="settings" size={18} />
          </Link>
        </div>
      </div>
    </aside>
  );
}

export function WorkspaceSwitcher({ compact }: { compact?: boolean } = {}) {
  const workspaces = useStore((s) => s.workspaces);
  const filter = useStore((s) => s.workspaceFilter);
  const set = useStore((s) => s.setWorkspaceFilter);
  const current = workspaces.find((w) => w.id === filter);
  return (
    <Dropdown.Root>
      <Dropdown.Trigger
        aria-label={compact ? `Workspace: ${current?.name ?? "All workspaces"}` : undefined}
        className={cn(
          "flex items-center gap-2.5 rounded-xl border border-line bg-surface text-left shadow-card outline-offset-2 hover:border-line-strong",
          compact ? "min-w-0 px-2 py-1.5" : "w-full px-2.5 py-2",
        )}
      >
        <WorkspaceAvatar ws={current} size={compact ? 24 : 32} />
        <span className={cn("min-w-0 flex-1", compact && "max-w-[120px]")}>
          <span className="block truncate text-[13px] leading-[normal] font-medium">
            {current?.name ?? "All workspaces"}
          </span>
          <span
            className={cn(
              "block truncate text-[11px] leading-[normal] text-fg-tertiary",
              compact && "hidden",
            )}
          >
            {current
              ? "Workspace"
              : workspaces
                  .slice(0, 2)
                  .map((w) => w.name)
                  .join(" · ")}
          </span>
        </span>
        <Icon name="chevron-down" size={14} className="text-fg-secondary" />
      </Dropdown.Trigger>
      <Dropdown.Portal>
        <Dropdown.Content
          align="start"
          sideOffset={6}
          className="z-50 w-[216px] rounded-xl border border-line bg-surface p-1.5 shadow-popover"
        >
          {[{ id: "all" as const, name: "All workspaces" }, ...workspaces].map((w) => (
            <Dropdown.Item
              key={w.id}
              onSelect={() => set(w.id)}
              className="flex cursor-pointer items-center gap-2.5 rounded-md px-2 py-2 text-label outline-none data-[highlighted]:bg-subtle"
            >
              <WorkspaceAvatar ws={workspaces.find((x) => x.id === w.id)} size={22} />
              {w.name}
              {w.id === filter && <Icon name="check" size={14} className="ml-auto" />}
            </Dropdown.Item>
          ))}
        </Dropdown.Content>
      </Dropdown.Portal>
    </Dropdown.Root>
  );
}

function WorkspaceAvatar({
  ws,
  size = 32,
}: {
  ws?: { name: string; color: string; avatar?: "lumid-ai" | "lumid-studio" };
  size?: number;
}) {
  if (!ws) return <CompanyAvatar company="lumid-studio" size={size} />;
  if (ws.avatar) return <CompanyAvatar company={ws.avatar} size={size} />;
  return <Avatar initials={ws.name[0]} color={ws.color as never} size={size} />;
}

function StreakCard() {
  const streak = useStore((s) => s.streak);
  const now = useNow(60000);
  const filled = streak.days === 0 ? 0 : streak.days % 7 === 0 ? 7 : streak.days % 7;
  const today = now.toDateString();
  const doneToday = streak.lastDay && new Date(streak.lastDay).toDateString() === today;
  return (
    <div className="rounded-xl bg-inverse p-3.5 text-white">
      <div className="flex items-center gap-2 text-label">
        <Icon name="flame" size={16} className="text-orange" />
        {streak.days}-day focus streak
      </div>
      <p className="mt-1.5 text-caption text-white/50">
        {doneToday ? "Streak safe. Nice work today." : "Keep it going: 1 session today."}
      </p>
      <div className="mt-3 flex gap-1" aria-hidden>
        {Array.from({ length: 7 }, (_, i) => (
          <span
            key={i}
            className={cn("h-1 flex-1 rounded-full", i < filled ? "bg-orange" : "bg-white/20")}
          />
        ))}
      </div>
    </div>
  );
}
