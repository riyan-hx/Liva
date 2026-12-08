import type { Metadata } from "next";
import { CompanyAvatar, Logo } from "@/components/brand";
import { ICON_NAMES, Icon } from "@/components/icons";

export const metadata: Metadata = { title: "Tokens" };

const COLORS = [
  ["canvas", "bg-canvas"],
  ["surface", "bg-surface"],
  ["subtle", "bg-subtle"],
  ["muted", "bg-muted"],
  ["inverse", "bg-inverse"],
  ["fg", "bg-fg"],
  ["fg-secondary", "bg-fg-secondary"],
  ["fg-tertiary", "bg-fg-tertiary"],
  ["line", "bg-line"],
  ["line-strong", "bg-line-strong"],
  ["line-checkbox", "bg-line-checkbox"],
  ["blue", "bg-blue"],
  ["blue-tint", "bg-blue-tint"],
  ["red", "bg-red"],
  ["red-tint", "bg-red-tint"],
  ["orange", "bg-orange"],
  ["orange-tint", "bg-orange-tint"],
  ["green", "bg-green"],
  ["green-tint", "bg-green-tint"],
  ["purple", "bg-purple"],
  ["purple-tint", "bg-purple-tint"],
  ["gray", "bg-gray"],
  ["gray-tint", "bg-gray-tint"],
] as const;

const TYPE = [
  ["text-display", "Display / Greeting 34"],
  ["text-h1", "H1 28"],
  ["text-h2", "H2 22"],
  ["text-section", "Section 16"],
  ["text-body-medium", "Body Medium 14"],
  ["text-body", "Body 14"],
  ["text-label", "Label 13"],
  ["text-label-sm", "Label 12"],
  ["text-caption", "Caption 11"],
  ["text-eyebrow", "Eyebrow 11"],
] as const;

const RADII = [
  "rounded-xs",
  "rounded-sm",
  "rounded-md",
  "rounded-lg",
  "rounded-xl",
  "rounded-full",
];

/** Dev-only reference for the design tokens. Compare against Figma › Components. */
export default function TokensPage() {
  return (
    <main className="mx-auto flex max-w-5xl flex-col gap-12 px-10 py-10">
      <header className="flex items-center justify-between">
        <h1 className="text-h1">Liva tokens</h1>
        <Logo />
      </header>

      <section aria-labelledby="colors">
        <h2 id="colors" className="mb-4 text-section">
          Colour
        </h2>
        <ul className="grid grid-cols-6 gap-3">
          {COLORS.map(([name, cls]) => (
            <li key={name} className="flex flex-col gap-1.5">
              <span className={`h-12 rounded-md border border-line ${cls}`} />
              <span className="text-caption text-fg-secondary">{name}</span>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="type">
        <h2 id="type" className="mb-4 text-section">
          Type
        </h2>
        <ul className="flex flex-col gap-3">
          {TYPE.map(([cls, label]) => (
            <li key={cls} className="flex items-baseline gap-6">
              <code className="w-40 shrink-0 text-caption text-fg-tertiary">{cls}</code>
              <span className={cls}>{label}</span>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="radius">
        <h2 id="radius" className="mb-4 text-section">
          Radius and shadow
        </h2>
        <div className="flex gap-4">
          {RADII.map((r) => (
            <div key={r} className="flex flex-col items-center gap-1.5">
              <span className={`size-14 border border-line-strong bg-surface ${r}`} />
              <span className="text-caption text-fg-secondary">{r}</span>
            </div>
          ))}
          <div className="flex flex-col items-center gap-1.5">
            <span className="size-14 rounded-lg bg-surface shadow-popover" />
            <span className="text-caption text-fg-secondary">shadow-popover</span>
          </div>
        </div>
      </section>

      <section aria-labelledby="icons">
        <h2 id="icons" className="mb-4 text-section">
          Icons ({ICON_NAMES.length})
        </h2>
        <ul className="grid grid-cols-8 gap-3">
          {ICON_NAMES.map((n) => (
            <li key={n} className="flex flex-col items-center gap-1.5 rounded-md bg-surface p-3">
              <Icon name={n} size={20} />
              <span className="text-caption text-fg-secondary">{n}</span>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="brand">
        <h2 id="brand" className="mb-4 text-section">
          Company avatars
        </h2>
        <div className="flex gap-4">
          <CompanyAvatar company="lumid-ai" size={48} />
          <CompanyAvatar company="lumid-studio" size={48} />
        </div>
      </section>
    </main>
  );
}
