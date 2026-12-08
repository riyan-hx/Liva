import { Logo } from "@/components/brand";
import { Icon, type IconName } from "@/components/icons";

const NAV: { label: string; icon: IconName }[] = [
  { label: "Today", icon: "dashboard" },
  { label: "Planner", icon: "calendar" },
  { label: "Goals", icon: "target" },
  { label: "Notes", icon: "book" },
  { label: "Content", icon: "video" },
  { label: "Coach", icon: "sparkles" },
];

/** M0 empty shell: sidebar frame + canvas. Real navigation lands in M1. */
export default function Home() {
  return (
    <div className="flex min-h-screen">
      <aside className="flex w-sidebar shrink-0 flex-col gap-6 border-r border-line bg-surface px-4 py-5">
        <Logo />
        <nav aria-label="Main" className="flex flex-col gap-0.5">
          {NAV.map((item, i) => (
            <span
              key={item.label}
              aria-current={i === 0 ? "page" : undefined}
              className="flex h-9 items-center gap-2.5 rounded-md px-2.5 text-body-medium text-fg-secondary aria-[current=page]:bg-subtle aria-[current=page]:text-fg"
            >
              <Icon name={item.icon} size={18} />
              {item.label}
            </span>
          ))}
        </nav>
      </aside>
      <main className="flex-1 px-10 py-8">
        <p className="text-eyebrow text-fg-tertiary">Today</p>
        <h1 className="mt-1 text-display">Good morning</h1>
        <p className="mt-2 text-body text-fg-secondary">
          Liva foundation is ready. Screens arrive from milestone M1.
        </p>
      </main>
    </div>
  );
}
