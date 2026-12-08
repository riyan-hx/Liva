# Liva

Liva is a productivity app for planning your day, moving goals forward and shipping content.

- Product spec: [docs/PRD.md](docs/PRD.md)
- Design handoff (tokens, components, data model): [docs/DEV-HANDOFF.md](docs/DEV-HANDOFF.md)
- Development plan and milestones: [docs/DEV-PLAN.md](docs/DEV-PLAN.md)
- Figma: [Lumid-Liva](https://www.figma.com/design/SUkKMRov3hS88LhrXJeyTN/Lumid-Liva)

## Develop

Requires Node 24 and pnpm 11.

```bash
pnpm install
pnpm dev            # http://localhost:3000  (token preview at /dev/tokens)
```

| Command                        | What it does                                                               |
| ------------------------------ | -------------------------------------------------------------------------- |
| `pnpm lint`                    | ESLint                                                                     |
| `pnpm typecheck`               | Generate route types, then `tsc --noEmit`                                  |
| `pnpm format` / `format:check` | Prettier (sorts Tailwind classes)                                          |
| `pnpm test`                    | Vitest unit tests                                                          |
| `pnpm test:e2e`                | Playwright at 1728×1028 (run `pnpm exec playwright install chromium` once) |
| `pnpm build`                   | Production build                                                           |
