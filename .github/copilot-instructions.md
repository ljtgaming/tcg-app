# Repository instructions

## Start here

- Read `README.md` before making changes. It is the source of truth for
  release scope, product decisions, and acceptance criteria. The current
  scope is MVP 1; do not treat ideas in the idea bank as committed features.
- Do not start implementation unless the user asks. When asked to implement,
  use the smallest slice that fulfills the request.
- Keep the README up to date as the project evolves: record new product
  decisions, mark implemented items, and update project status when work
  changes it. Preserve existing requirements and decisions; revise or
  supersede them explicitly rather than silently removing them.
- When the user defines MVP 2 or another release, document its scope and
  decisions in the README. Keep future releases separate from MVP 1 and do
  not move uncommitted ideas into a release without a decision.

## MVP 1 guardrails

- Proposed stack: React + TypeScript + Vite. No backend or accounts for MVP 1.
- Inventory is browser-local; catalog, owned inventory, and selling posts are
  independent modules. A post can include unowned cards and quantities that
  differ from inventory; post actions must never modify inventory or catalog
  data. Post history is explicit local saving, not automatic or publication.
- Preserve distinct printings and custom entries. Missing data is unknown,
  not something to invent. Do not erase inventory on catalog refresh or
  failed import. Use stable printing IDs, including for manual and unknown
  entries; never infer a printing from an image alone.
- Use IndexedDB for inventory with a versioned schema and surface persistence
  failures. Inventory backup/restore must preserve custom and unknown entries;
  validate and preview imports before applying them.
- Keep camera scanning, marketplace, live price tracking, deck tools, and
  direct app-to-extension refresh out of MVP 1.

## Engineering workflow

- Follow existing patterns once code exists. Keep changes focused and avoid
  unrelated refactors. When starting implementation, follow the README's
  recommended first slice: catalog search and printing selection, manual
  entry, and minimal inventory persistence that survives a reload.
- Add focused tests for changed behavior and run the relevant checks. When
  setup exists, use `npm run lint`, `npm run type-check`, `npm run build`,
  `npm test`, and `npm run test:browser` (install Chromium once with
  `npx playwright install chromium` if needed).
- For UI changes, check narrow mobile and desktop layouts and accessible
  loading, empty, and error states.
