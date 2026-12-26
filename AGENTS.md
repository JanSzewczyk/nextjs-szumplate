<!-- BEGIN @szum-tech/design-system -->
## UI: @szum-tech/design-system

Build all UI with `@szum-tech/design-system`.

1. Before UI work, use the `implement-design` skill (plugin `design@szum-tech`).
2. Before using a component, read `node_modules/@szum-tech/design-system/agent/index.md` and the component's file in `agent/components/`.
3. Import only from `@szum-tech/design-system` and its public subpaths. Do not build your own version of a component that exists.
4. Colors, typography and radius only from the tokens and utilities in `agent/foundations.md`: no hex, no Tailwind palette colors, plain `rounded`.
5. There are no `Box`, `Flex`, `Stack`, `Text` or `Heading` components: lay out with Tailwind `flex` / `grid` and `gap-*`, style text with `text-heading-*` and `text-body-*`.
6. A component or variant is missing: stop and describe what is missing instead of working around it.

A UI task is done when `npm run ds:check` passes.
<!-- END @szum-tech/design-system -->

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
