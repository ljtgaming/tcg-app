---
description: "Repository-wide conventions for TCG Inventory, including its MVP 1 scope and read-only frontend reference."
applyTo: "**/*"
---

# TCG Inventory conventions

## Start with this repository

- Read `README.md` before changing code. It owns the MVP scope, product
  decisions, acceptance criteria, and feature status. The current release is
  MVP 1 for One Piece; do not promote idea-bank items without a decision.
- This project uses React 19, strict TypeScript, Vite, plain CSS, and npm.
  Use the scripts in `package.json`; do not introduce TanStack, Tailwind,
  Radix, Bun, or a backend just because a reference project uses them.
- The app is rendered from `src/main.tsx` and currently keeps its shell,
  catalog and inventory views, card tiles/art, and dialogs in `src/App.tsx`.
  Keep existing relative imports and React state patterns. There is no router
  or generated route tree; direct card URLs are optional, not an MVP 1 task.
- `src/model.ts` owns shared types and inventory helpers; `src/catalog.ts`
  owns CSV parsing and catalog merging; `src/storage.ts` owns versioned
  IndexedDB inventory/catalog persistence. Keep reusable domain logic separate
  from UI when it needs to be shared or tested.

## MVP 1 boundaries

- Catalog, owned inventory, and selling posts are independent. Catalog refresh
  must not erase or change inventory. Post actions must never mutate catalog
  or inventory; posts can include unowned cards and independent quantities.
- Keep stable internal printing IDs and distinct source set/variant data.
  Preserve manual and explicitly unknown entries; never infer a printing from
  a card name, card ID, or image alone. Missing data is unknown, not invented.
- Inventory is browser-local and uses IndexedDB. Surface write failures;
  do not claim a change was saved when it was not. Backup/restore is versioned
  JSON; validate and preview imports before applying them.
- Selling-post history and its single default template are explicitly saved
  locally. Generation or copying is not saving or publication; there is no
  Facebook integration. No backend, accounts, marketplace, live prices, deck
  tools, camera scanning, or direct app-to-extension refresh in MVP 1.

## UI and verification

- `../deck-dominion-docks` (see the README for the absolute path) is a
  read-only frontend reference for UI patterns. Its TanStack files, components,
  theme, and Vultus game rules are not this project's architecture or domain.
  Consult it for patterns when useful, not as a drop-in implementation.
- Preserve this app's dark navy/blue theme and existing CSS variables in
  `src/styles.css`; use `--surface`, `--text`, `--accent`, and `--muted`
  rather than introducing a reference theme. Keep the responsive navigation,
  card tiles with ownership, and desktop filters/mobile collapsible filters.
- Keep card details responsive, with visible Close and focus restoration.
  Preserve supplied card text and Trigger, distinguish missing from explicit
  absence, and never infer a printing from artwork. Use accessible names,
  semantic buttons, visible keyboard focus, and loading/empty/error states.
- For a multi-step TCG feature, use the `tcg-feature` skill. For changed
  behavior add focused tests, then run the relevant npm checks: `npm run lint`,
  `npm run type-check`, `npm run build`, `npm test`, and `npm run test:browser`.
  For UI changes, check narrow mobile and desktop layouts.

## Learnings

- Generated guidance from Deck Dominion Docks initially described Vultus and
  TanStack as if they belonged here. When adapting reference guidance, retain
  verified UX patterns; do not transfer stack, route paths, theme, commands,
  or game rules without checking this repository.
