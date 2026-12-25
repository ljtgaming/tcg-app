# MVP 1 archive

[Active README](../README.md) | [Documentation index](./README.md)

MVP 1 is closed for local development. The original requirements and
verification are retained below; current product boundaries remain in the
active README. The hosting and first-load section is historical; public
release readiness remains separately tracked as F7 in the active README.

The [original acceptance criteria](#acceptance-criteria), [development
plan](#development-plan), and [historical verification](#historical-verification)
are retained below.

## Recommended MVP

| Feature | First-release behavior |
| --- | --- |
| Card catalog | Search One Piece cards by name or card ID; select a specific set and printing. Distinguish cards that share a name, and make the exact selected printing visible. |
| Manual entry | Add an entry when catalog data is missing or incorrect. The field is labeled **Card name**; allow a manually entered name, card ID if known, set, variant, language, and notes. Keep custom entries visibly distinct from catalog matches. |
| Inventory | Add, edit, and remove copies; update quantity; record condition, language, finish/variant, storage location, and notes when relevant. Quantity must be a positive integer; removal must require confirmation. |
| Browse and filter | Show a list and card-detail view; search owned cards and filter by set, condition, language, variant, and location. Show total owned copies and distinct owned printings. Open card details from both catalog and inventory without adding anything; show card text, Trigger, and applicable stats when provided. |
| Social-media selling posts | Provide a small editor for Facebook groups: select multiple catalog cards, set quantities and optional individual seller-entered prices, generate formatted text, edit every field before copying, and copy it. Cards need not be owned; post quantities need not match inventory. Provide one editable, locally saved default template and an explicit Save action for generated posts in local history. Omit empty optional fields, including prices. Generating, editing, saving, or copying a post must not modify inventory; the app does not post on the user's behalf. |
| Scan-assisted entry | Deferred from MVP 1: camera/upload could later suggest a card ID or name; the user would confirm printing and quantity. |
| Storage | Use IndexedDB for inventory with automatic local persistence and a database schema version; no account. Make backup and restore available through export/import; warn that browser data can be cleared or evicted and show when data was last exported. Surface persistence failures. |
| Data portability | Export/import an inventory file (JSON) with a file-format version; validate imports before applying them, preview changes, and avoid silently overwriting existing inventory. Include enough printing information to preserve custom entries and unknown printings. |
| Usability | Mobile-first: large touch targets, fast card search, quick quantity editing, and minimal steps to add cards. Provide responsive card details and a denser desktop inventory view. Use clear labels, accessible controls, and loading, empty, and error states; show recovery instructions when a lookup or import fails. |

### MVP 1 feature tracker (closed)

`P0` = MVP-essential; `P1` = important after MVP; `P2` = later or optional.
`Not started` / `In progress` / `Blocked` / `Ready for review` / `Done` are
feature statuses. `Ready for review` means implementation and relevant checks
are complete; review or merging is pending.
`Done` means implemented, verified, and merged into the agreed branch, or
accepted at an agreed completion point if no branch workflow is used. The
agreed baseline is `main` (`a2951f4` before F2). No remote was configured at
that point; `origin` is now `https://github.com/ljtgaming/tcg-app.git`.
Use a feature branch and PR for substantial future changes, and mark them
`Done` after verification and merge to `main`. Small fixes and README-only
updates may be committed directly to `main`; if explicitly choosing direct
commit for a feature, verification and commit to `main` are its completion
point. F2 uses that direct-commit exception; no PR or merge is needed.
The older topic-status table below uses separate planning labels.

| ID | Feature | Priority | Status | Depends on | Acceptance criterion / verification |
| --- | --- | --- | --- | --- | --- |
| F1 | Foundation and responsive shell | P0 | Done | - | React/TypeScript/Vite, local-only app, navigation and accessible recovery states. Lint, type-check, build and mobile/desktop browser checks passed; accepted on the existing `main` baseline. |
| F2 | Catalog search, import/refresh and exact printing selection | P0 | Done | F1 | Name/ID search, stable distinct printings and explicit unknown fallback; failed imports preserve saved catalog and inventory. Embedded variants expanded to 5,256 distinct printings from 3,031 top-level IDs; all 3,031 legacy IDs and aliases for previously unknown/flat base entries are preserved. 74 unit/component and 20 Chromium tests passed, including real public load/refresh; lint, type-check, build and `git diff --check` passed. Direct commit to `main` is the agreed completion point; no PR or merge is required. |
| F3 | Inventory and manual entry | P0 | Done | F1; F2 for catalog-backed add | Positive quantities, manual/custom entries, edit/remove, duplicate choices and IndexedDB reload persistence; storage failures surface without stale success, preserve the draft and leave stored data unchanged. Lint, type-check, build, 76 unit/component tests (including two feedback regressions), 20 Chromium tests and `git diff --check` passed. Small feedback fix committed directly to `main`; existing feature accepted after review. |
| F4 | Inventory browsing, filters and card details | P0 | Done | F2, F3 | Owned search and set/condition/language/variant/location filters; detail from catalog or inventory, known text/Trigger/stats, and no implicit add. Owned rows match either their source variant or tracked finish without changing printing identity. Lint, type-check, build, 77 unit/component tests (including the filter regression), 20 Chromium tests and `git diff --check` passed. Small filter fix committed directly to `main`; existing feature accepted after review. |
| F5 | Inventory backup and restore | P0 | Done | F3 | Versioned JSON, full validation, preview/conflict handling, confirmed replacement, custom/unknown preservation, last export and recovery guidance. Public-catalog `legacyIds` survive export, merge, replacement and manual conflict resolution; invalid aliases fail before preview. Lint, type-check, build, 80 unit/component tests, 21 Chromium tests and `git diff --check` passed. Small alias fix committed directly to `main`; existing feature accepted after review. |
| F6 | Independent selling-post editor and local history | P0 | Done | F1; F2 for catalog selection | Owned/unowned cards, independent positive quantities, optional prices, editable template/text, explicit save/history, and no inventory/catalog mutation. Invalid quantities are rejected on save without losing drafts/history; empty optional fields and labels are omitted, including `and`-joined fields. Lint, type-check, build, 83 unit/component tests, 21 Chromium tests and `git diff --check` passed. Small fixes committed directly to `main`; existing feature accepted after review. |

F2 is `Done` under the direct-commit exception. F1 and F3-F6 were accepted
after review of the existing `main` baseline and subsequent fixes; this does
not imply a retroactive PR or merge. The latest combined checks passed: lint,
type-check, build, 83 unit/component tests and 21 Chromium tests. MVP 1 is
closed for local development; F7 public release readiness was moved to the
backlog and does not block closure. Public deployment and publishing permission
are not implied. MVP 2 is merged and closed; its scope covered camera
entry, manual deck building/import-export, and catalog variant grouping with an
artwork gallery, plus direct scraper-extension refresh and better selling-post
templates, assisted multi-card photo review, and photo language detection.
Manual inventory entry will also gain catalog lookup and dependent printing
picklists; selling posts will gain OCR card selection and a shared catalog
picker with an explicit catalog shortcut.
Deck building will also gain single-card and bulk OCR selection. Scanning will
also gain one entry point with a choice between one card and multiple cards;
its initial actions will be limited to taking a photo on mobile and uploading
an image on mobile or desktop.

### MVP 1: hosting and first-load performance

Recommendation: host the React web app and the public catalog together on
GitHub Pages. The repository stores source files; GitHub Pages serves the built
app and static catalog files. No backend server is required for this setup.
This is separate from permission to publish the catalog data or images.

- Hosting 50 MB of catalog files does not mean the browser downloads 50 MB on
  startup. The app must not import the full catalog into its initial JavaScript
  bundle or fetch it unconditionally at startup.
- Load the app shell first. The full public CSV is fetched when no catalog is
  saved or when the user explicitly requests a refresh; it is not bundled into
  JavaScript. A catalog manifest for automatic update checks is not implemented.
  The catalog grid initially displays 48 results and offers **Show more cards**;
  search and filters still consider the full saved catalog.
- Persist the downloaded catalog locally and reuse it on later visits. Check
  for updates separately; do not re-download unchanged data on every visit.
- Keep catalog records and image URLs separate from image downloads. Load
  images only when displayed, and do not make image availability a requirement
  for adding a card to inventory.
- For authorized card images, set `VITE_CARD_IMAGE_CDN_BASE_URL` to a public
  CDN base URL when building, for example
  `https://cards.example.com/one-piece/`. Use the original filename, including
  variant suffixes (`OP06-049.png`, `OP06-049_p1.png`, `OP06-049_r1.png`), so
  the app maps official `asia-en.onepiece-cardgame.com` card images to that
  CDN without rewriting catalog references or printing IDs. When unset, the
  app does not request the blocked official images and instead offers an
  official-image link; other imported image URLs still work as supplied.
  A missing CDN image falls back to the same link. The CDN is separate from
  GitHub Pages; it is not bundled, and no database or backend is required.
  Verify permission before downloading or publishing card artwork; this
  configuration does not download or publish any images itself.
- If the final catalog is large, offer import/download by series or a
  lightweight search index rather than forcing mobile users to download and
  parse it all at once. Show progress and preserve the prior catalog if an
  update fails.
- The existing `../tcg-onepiece/onepiece_series_cards.json` fixture was
  measured at 2,468,747 bytes (about 2.35 MiB raw) and 176,677 bytes (about
  173 KiB) with gzip in a local test. It contains image URLs, not the image
  files. This is a reference measurement, not a guarantee of hosted transfer
  size or final catalog size; compression and caching depend on hosting. It
  is separate from the public CSV used by this app.

Example public layout (illustrative, not deployed):

```text
https://ljtgaming.github.io/tcg-app/                 web app
https://ljtgaming.github.io/tcg-app/catalog/         public catalog
```

## Development plan

1. **Define and verify:** Confirm the MVP above; inspect the existing scraper
   output and prior catalog fixture, and verify how a printing is identified.
   Check data and image reuse before publishing a bundled catalog.
2. **Create the app foundation:** Set up a TypeScript web app, routing, a
   responsive interface, and lint, type-check, build, and test commands.
   Proposed stack: React + TypeScript + Vite; no backend for the first release.
3. **Build inventory management:** Implement the independent module boundaries,
   stable printing identity, and IndexedDB persistence with schema versioning;
   add manual entry, quantity and detail editing, deletion, and browsing.
4. **Connect catalog search:** Import the existing scraper data or supported
   series CSVs; add name/ID search, exact-printing selection, and a clear
   fallback to manual entry when the catalog is incomplete or unavailable. Add
   the local-catalog detection and import/refresh flow described above.
5. **Keep scan-assisted entry deferred:** If added later, integrate photo
   capture/upload and ID/name extraction, then reuse the same confirmation
   and manual fallback workflow.
6. **Add portability and polish:** Implement validated export/import, the
   selling-post editor with editable generated text and a reusable default
   Facebook template, explicit local post saving/history, accessible
   empty/error states, mobile-first layouts, and basic recovery guidance.
7. **Validate:** Add focused tests for inventory identity, quantity and
   condition handling, import/export, and matching fallbacks. Include post
   editing, explicit saving and reopening, and inventory isolation; test
   persistence failures and schema migration when implemented. Manually test
   the mobile add-card flow and verify that local data survives a reload.

### Recommended first implementation slice (implemented)

The development plan above describes broad phases. For a first implementation
session, keep the scope small and verify the first useful end-to-end flow
before moving on:

1. Scaffold React + TypeScript + Vite; preserve this README. Add lint,
   type-check, build, and test commands. No backend or accounts for MVP 1.
2. Verify how the existing scraper CSV and fixture represent set, printing,
   and variant; do not assume a card ID identifies a printing on its own. Use
   a small CSV fixture with distinct printings to test import and selection.
3. Build a catalog-first screen with search, CSV import, exact-printing
   selection, an empty state, and a manual-inventory fallback. Let the user
   confirm the printing or mark it unknown, then enter a positive quantity.
4. Include a minimal inventory view and IndexedDB persistence in this slice.
   Verify that an owner can find a card, add it, and see it after a reload;
   manual entry must work without a catalog. Surface storage failures without
   claiming success, and make backup/export and its local-storage warning
   visible early. Full backup/restore and inventory editing follow this slice.
5. Keep the selling-post editor reachable from the catalog without requiring
   ownership. Its quantities must stay separate from inventory. Build the
   reusable template, editor, and explicit local post history after the first
   flow; test that posting never modifies inventory or catalog data.

The Facebook default-template fields are defined above and do not block
starting. Verify permission before publishing catalog data or images; that
does not prevent local development. Test the mobile and desktop flows. The
scraper's direct app integration and camera scanning remain deferred.

Suggested first implementation request:

> Start MVP 1 implementation. Preserve the README, scaffold React +
> TypeScript + Vite, and build the first slice: catalog search, CSV import,
> exact-printing selection, and a minimal inventory view with IndexedDB
> persistence. Include manual entry and verify that added cards survive a
> reload. Add focused tests and do not implement the deferred features.

## Acceptance criteria

- An owner can add a card manually, change quantity, edit details, and remove it.
- Two different printings of a card can coexist without being merged by name.
- Manual entries and explicitly unknown printings have stable internal IDs;
  known source distinctions are preserved and an image alone never determines
  printing identity. Those details survive a backup and a catalog refresh.
- Adding an existing printing offers an existing-row quantity increase or a
  separate row when tracked details differ; manual entry does not edit the
  catalog.
- Catalog Add and Manual entry open a centered desktop dialog (up to 640px)
  or a full-screen mobile panel. Close and the primary action stay visible
  while scrolling. Closing, Escape, or saving restores focus to the opener
  without resetting search, filters, or scroll; unsaved entry fields are
  discarded on close, and only Save to inventory persists changes.
- Search and filters reflect owned entries, not just the external catalog.
- Catalog and inventory tiles open responsive card details without modifying
  inventory. Details distinguish related printings and show owned rows and
  tracked values when available; they show card text, Trigger, and applicable
  stats when supplied and distinguish missing data from explicit absence.
  Mobile details show text and Trigger before artwork; closing restores focus
  and browsing state.
  Desktop details are centered with space around the dialog; mobile details
  are full-screen. Close stays visible while scrolling on both.
- A seller can generate posting-ready copy from selected catalog cards and
  quantities for use on social media, whether or not they own the cards,
  optionally including individual seller-entered prices; no price appears when
  none is supplied. The seller can select multiple cards, set quantities
  independently of ownership, edit every field in Facebook-ready text before
  copying, and edit and save one default template locally for reuse. The
  default includes title, card name/ID, set/variant, quantity, optional
  prices, payment, shipping, and notes; empty optional fields and labels are
  omitted. The seller can explicitly save a generated post, view, reopen,
  copy, or delete it locally. Generating, editing, saving, or copying never
  modifies inventory or catalog data; generation and copying do not
  automatically save history or prove publication. The app does not publish
  or track Facebook engagement.
- Automated discounts and listing statuses are not part of MVP 1; a seller can
  describe a bulk offer in notes without the app calculating it. Analytics
  are deferred and no post action is treated as a sale or recorded revenue.
- Scanning is deferred from MVP 1; if added later, it can suggest a match but
  must never silently add an ambiguous printing.
- An inventory can be exported and restored without losing quantities or custom
  entries, known printing details, or explicitly unknown values. A malformed
  import leaves the existing inventory unchanged; preview and conflict choices
  are available before applying changes.
- Inventory changes persist automatically across reloads; a storage failure
  is surfaced without claiming success. The UI shows the last export and
  warns that clearing browser data or browser eviction can erase local data.
- The app is usable on a narrow mobile viewport and on desktop: mobile has
  large touch targets, fast search, quick quantity editing, and a minimal add
  flow; desktop retains a denser inventory view. Card details are responsive,
  and loading, empty, and error states are accessible.

## Historical verification

Planning review on 2026-12-21: initial lint, type-check, build, 67
unit/component tests and 19 Chromium tests passed. After F2, the implementation
lead reported lint, type-check, build, 74 unit/component tests, 20 Chromium
tests (including real public load/refresh), and `git diff --check` passed.
After the F3 feedback fix, lint, type-check, build, 76 unit/component tests
(including two regressions), 20 Chromium tests and `git diff --check` passed.
After the F4 Variant filter fix, lint, type-check, build, 77 unit/component
tests (including the filter regression), 20 Chromium tests and `git diff --check` passed.
After the F5 alias fix, lint, type-check, build, 80 unit/component tests,
21 Chromium tests (including public-catalog backup/restore/reload) and
`git diff --check` passed.
After the F6 post-history and template fixes, lint, type-check, build,
83 unit/component tests, 21 Chromium tests and `git diff --check` passed.
The subsequent F1/F3-F6 closure review reran lint, type-check, build,
83 unit/component tests and 21 Chromium tests; all passed, as did
`git diff --check`.
These checks do not verify permission to publish data/artwork or a deployed site.

