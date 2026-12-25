# Discussion archive

[Active README](../README.md) | [Documentation index](./README.md)

Historical entries retain their original wording and statuses at the time of
recording. The current tracker is authoritative. The historical priority
decisions and original handoff follow the log.

### Discussion log

| Date | Summary / decision | Impact |
| --- | --- | --- |
| 2026-12-21 | Adopted the planning workflow for MVP 1 using the existing README. Confirmed F2's embedded-variant gap and separated F7 public release readiness; no branch workflow was detected. | Added stable feature IDs, a next-action handoff, and an explicit completion-point open question. |
| 2026-12-21 | F2 implementation lead `Expand catalog printings` reported expansion to 5,256 distinct printings; preserved 3,031 legacy top-level IDs and aliases for previously unknown/flat base entries. Lint, type-check, build, 74 unit/component tests, 20 Chromium tests and `git diff --check` passed. | F2 was implemented and verified, not yet committed or merged at the time of the report; Git now exists on `main` at `a2951f4`, no remote/PR. F7 remains the next workstream and is blocked for public release. |
| 2026-12-21 | Clarified that the planning chat coordinates assignments and that completed implementation awaiting review is `Ready for review`. | F2 moved to `Ready for review` at that point; the `Done` completion point was subsequently agreed. Separate-chat results must be relayed if automatic reporting is unavailable. |
| 2026-12-21 | Agreed: use feature branches and PRs for substantial future changes; small fixes and README-only updates may commit directly to `main`. F2 is an explicitly agreed direct-commit exception. | `Done` means verified and merged to `main` for PR work, or verified and committed to `main` for an explicitly chosen direct route. F2 is `Done` after its direct commit; no remote is configured. |
| 2026-12-21 | Fixed F3's stale inventory-success feedback after a failed edit. New inventory operations clear only prior inventory success; failed saves preserve errors, drafts and stored data, and retry succeeds. | Two regression tests passed; lint, type-check, build, 76 unit/component tests, 20 Chromium tests and `git diff --check` passed. The fix was uncommitted when reported and is a small direct commit to `main`; F3 is `Ready for review`. F4 is the next review. |
| 2026-12-21 | Reviewed F4 and fixed the inventory Variant filter so owned rows match either their source variant or tracked finish without changing printing identity. | The regression failed before the fix and passed afterward; lint, type-check, build, 77 unit/component tests, 20 Chromium tests and `git diff --check` passed. F4 is `Ready for review`; F5 is the next review. |
| 2026-12-21 | Reviewed F5 and fixed backup/restore rejection of public-catalog `legacyIds`. Optional aliases now round-trip through export, merge, replacement and manual resolution; invalid alias data is rejected without applying inventory. | Lint, type-check, build, 80 unit/component tests, 21 Chromium tests and `git diff --check` passed, including real public-catalog download/restore/reload. F5 is `Ready for review`; F6 is the next review. |
| 2026-12-21 | Reviewed F6 and fixed post-history quantity validation and empty optional fields in `and`-joined template lines. Invalid selected-card quantities are rejected on save without losing drafts/history; populated fields and existing separators are preserved. | Lint, type-check, build, 83 unit/component tests, 21 Chromium tests and `git diff --check` passed. F6 is `Ready for review`; F7 is the remaining workstream. |
| 2026-12-21 | The user requested review and closure of implemented MVP 1 workflows. Reviewed the baseline and feature fixes on `main` and reran the full local checks. | F1 and F3-F6 are `Done` for existing work already on `main`; F2 remains `Done` under its explicit direct-commit exception. No retroactive PR or merge is claimed. Lint, type-check, build, 83 unit/component tests, 21 Chromium tests and `git diff --check` passed. F7 remains `Blocked` for public release; rights, hosting and live verification are still unverified. |
| 2026-12-22 | The user moved F7 to the backlog and closed MVP 1; selected camera-assisted entry as the next planning focus. | MVP 1 is closed for local development (F1-F6 Done); F7 remains Blocked in the backlog and is no longer part of MVP 1. MVP 2 content and order are not agreed; the prior deck-first order was only a proposal. |
| 2026-12-22 | The user chose on-device recognition for camera-assisted entry. | Photos must not leave the device; remote recognition is not part of the decision. F8 was not approved for implementation at that point. |
| 2026-12-22 | The user chose camera-assisted entry plus manual deck building/import-export for MVP 2. | F8 and F9 are the agreed MVP 2 scope, with no implementation approval. Camera remains the discussion focus and recommended first feature; deck rules/validation and import/export details remain open. The other earlier candidates are not selected. |
| 2026-12-22 | The user asked to add visual variant grouping and an artwork gallery to MVP 2. | Added F10 as P0: group catalog tiles by base card within a set, show variants and artwork in details, and preserve exact printing identities, owned quantities and backups. No implementation approval. |
| 2026-12-22 | The user added the recommended direct scraper refresh and better selling-post templates, and asked to start all five features in parallel where independent. | F11 and F12 are P0; F8-F12 are in progress. Shared App wiring is coordinated separately, and no implementation merge is claimed. |
| 2026-12-22 | Implemented F8-F12 independently with coordinated App integration and reviewed the results. | All five are `Ready for review` on `mvp2-features`: lint, type-check, build, 117 unit/component tests, 29 Chromium tests, 4 standalone extension tests and `git diff --check` passed. Chromium OCR recognized a generated card ID with no external requests; the external extension was updated and live refresh returned 66 series / 5,256 distinct cards. No commit, PR or merge was made. |
| 2026-12-22 | The user asked to add assisted multi-card photo review to MVP 2. | Added F13 as P0, Not started and not approved for implementation. It extends F8 with separate card regions, editable quantities including repeated copies, and explicit review before any inventory change; photos stay on-device. |
| 2026-12-22 | The user requested the OCR improvements after OP18-051 was not identified from a Japanese card photo. | F8 now focuses on bottom-right ID crops, tolerates adjacent OCR noise only when a known catalog ID matches, and uses local Japanese OCR when supplied Japanese catalog names are available. The user-provided photo returned OP18-051 in Chromium with both standard and p1 options; exact printing still requires confirmation. |
| 2026-12-22 | The user asked to add photo language detection to MVP 2 and recap the release. | Added F14 as P0, Not started and not approved for implementation. It suggests EN/JP from photo evidence, permits manual correction, and leaves ambiguous cases unknown; it must not infer language from catalog text or OCR model choice. |
| 2026-12-22 | The user asked to add the discussed language lookup to MVP 2. | Extended F14: use an optional Not specified / English (EN) / Japanese (JP) lookup across manual entry, inventory add/edit and filters; preserve existing free-text values and group aliases in filters without silently rewriting saved data. F14 remains Not started. |
| 2026-12-22 | The user asked to add manual-entry catalog lookup, dependent set/variant picklists and variant thumbnails to MVP 2. | Added F15 as P0, Not started and not approved for implementation. Card name or ID can suggest matches; auto-fill only unambiguous counterparts, preserve manual fallback, and never infer a printing from artwork alone. |
| 2026-12-22 | The user asked to add OCR card selection to Selling posts in MVP 2. | Added F16 as P0, Not started and not approved for implementation. Reuse single-card F8 OCR alongside search, require exact selection, and preserve unowned cards and inventory/catalog isolation. |
| 2026-12-22 | The user asked to add multi-card photo review to Selling posts in MVP 2. | Extended F16 to reuse F13 when available: editable quantities including repeated copies, optional prices, correction/removal of unclear matches, and explicit confirmation before draft additions. Single-card F16 remains independently implementable; F13 and F16 remain Not started. |
| 2026-12-22 | The user asked to add a shared catalog/post card picker and catalog shortcut to MVP 2. | Added F17 as P0, Not started and not approved for implementation. Share picker UI and exact-printing selection, keep modules independent, and add an explicit draft-only Add to selling post action from catalog tiles/details. |
| 2026-12-22 | The user asked to add single-card and bulk OCR to deck building in MVP 2. | Added F18 as P0, Not started and not approved for implementation. Reuse F8/F13, show editable deck quantities and owned-versus-needed copies, and require confirmation without changing inventory or catalog. |
| 2026-12-22 | The user asked to add set-aware artwork/variant grouping and remove the confusing Other printings list in card details. | Added F19 as P0, Not started and not approved for implementation. It refines F10: one set-grouped gallery, readable variant labels and placeholders, preserving exact printing identities and ownership. |
| 2026-12-22 | The user asked to develop the remaining MVP 2 items, in parallel where independent. | F13-F19 are In progress; shared App wiring is coordinated separately and no commit/merge is implied. |
| 2026-12-22 | Implemented and integrated F13-F19 in parallel with coordinated shared App wiring. | All seven are Ready for review: bulk photo review, EN/JP detection and lookup, manual-entry catalog suggestions/picklists, selling-post OCR, shared picker/shortcut, deck OCR, and set-aware detail gallery. Lint, type-check, build, 161 unit/component tests, 37 Chromium tests, 4 standalone extension tests and git diff --check passed. No commit/merge is claimed. |
| 2026-12-22 | The user asked to add recommendations for reusable UI components to MVP 2. | Added F20 as P0, Not started: share artwork/fallback handling, quantity inputs/errors, and printing summaries while keeping inventory, selling-post and deck data separate. |
| 2026-12-22 | The user asked to add read-only Set/Variant labels to MVP 2. | Added F21 as P0, Not started: known catalog selections show labels and Change printing; custom/unknown manual entries keep editable fields, and generated selling-post text remains editable before copying. |
| 2026-12-22 | The user asked to add Catalog-style scanning to Selling posts in MVP 2. | Added F22 as P0, Not started: reuse the Explore the catalog panel pattern for search, single/multi-card scanning and exact selection; keep the post editor separate and selection draft-only. |
| 2026-12-22 | The user asked to add selling-post search-first and selected-card UX recommendations to MVP 2. | Added F23 as P0, Not started: hide unfiltered catalog results, keep scanning and selected cards visible, use collapsible name/ID summaries and Expand/Collapse all, and confirm Remove all for selected draft cards only. No redundant Browse Catalog link. |
| 2026-12-22 | The user asked to add the selling-post New post reset bug fix to MVP 2. | Added F24 as P0, Not started: clear generated/manual output and the draft while preserving saved history; the current template reset can regenerate stale output from the previous draft. |
| 2026-12-22 | The user asked to add Selling-post search-result details to MVP 2. | Added F25 as P0, Not started: open shared card details without adding, preserve the draft and focus, and offer an explicit Add to selling post action. |
| 2026-12-22 | The user asked to move Add to selling post into card details and clarified that variants should be handled there, not on catalog tiles. | Removed tile-level post and variant shortcuts; catalog tiles retain Details and explicit Add to inventory. Variant selection and Add to selling post remain available in card details. |
| 2026-12-22 | The user asked to add icon-first navigation recommendations to MVP 2. | Added F26 as P0, Not started: desktop icon + label, narrow mobile icon-first with active label, accessible names and 44px targets; grid, archive box, megaphone and stacked cards for the four tabs. |
| 2026-12-22 | The user asked to continue development of the remaining MVP 2 items. | F20-F26 are Ready for review: shared primitives, known-printing labels, selling-post scan/search/selection/details/reset UX, and icon-first navigation. Lint, type-check, build, 180 unit/component tests, 40 Chromium tests, 4 standalone extension tests and git diff --check passed. No commit/merge is claimed. |
| 2026-12-22 | The user asked why single-card and multiple-card scanning have separate buttons and asked to add the proposed simplification to MVP 2. | Added F27 as P0, Not started: one Scan cards button, with One card (default) and Multiple cards inside the scanner; preserve distinct workflows and explicit confirmations. No implementation approval. |
| 2026-12-22 | The user asked to continue MVP 2 on `mvp2-features`, identifying F8-F26 as Ready for review and F27 as Not started. | Implemented F27: one Scan cards entry across Selling posts, Catalog and Decks; explicit One card/Multiple cards choices, mode reset, and cancellation/focus behavior preserve the existing isolated workflows. F27 is Ready for review; no commit, PR or merge is claimed. |
| 2026-12-22 | The user asked to show only Cancel beside or below recognition progress, then replace it with Cancel review when progress finishes. | F27 shows Cancel during recognition and Cancel review once a review is available; Confirm reviewed cards appears only when there are review rows. Focus follows cancellation and no scan action implicitly adds anything. |
| 2026-12-22 | The user asked to add the scanner photo-action and manual-fallback recommendation to MVP 2. | Added F28 as P0, Not started: initial Take a photo (mobile only) and Upload an image (mobile/desktop), no initial manual-entry buttons, and guidance to existing manual options outside the scanner on failure or ambiguity. Keep manual correction of unclear multi-card rows. No implementation approval. |
| 2026-12-22 | The user asked to fix the F16/F18 review gaps, then implement F28. | F16 now carries optional per-card prices through bulk review without overwriting conflicting post prices; F18 shows owned/needed/missing copies in scan suggestions and updates for reviewed quantities. F28 limits initial photo actions, provides external manual guidance on failed/ambiguous scans, and retains correction for unclear rows and contextual addition of missed rows after a match. F8-F28 are Ready for review; no commit, PR or merge is claimed. |
| 2026-12-22 | The user asked to add and implement the remaining scanner, selling-post editor and inventory-icon suggestions. | Added F29-F31 as P0 and implemented them: only the active scanner mounts upload inputs; selling-post cards use a prefilled shared Edit dialog instead of collapsible rows; catalog inventory actions show the archive icon. Lint, type-check, build, 192 unit/component tests, 42 Chromium tests and git diff --check passed. F8-F31 are Ready for review; no commit, PR or merge is claimed. |
| 2026-12-22 | The user asked to add shared search/results/tile actions and separate Catalog tools to MVP 3, then review and close MVP 2 if no gaps were found. | Added F32-F35 as P0, Not started, with no implementation approval. Reviewed F8-F31: no scoped gaps found; lint, type-check, build, 192 unit/component tests, 42 Chromium tests and git diff --check passed. MVP 2 is closed for local development; feature statuses remain Ready for review because the agreed Git integration is still pending. F7 and the unverified GitHub Pages extension origin are separate from this local closure. |
| 2026-12-22 | The user confirmed MVP 2 was merged into `main`. | Verified GitHub PR #1 and merge commit `4e4a042` on `main` / `origin/main`. F8-F31 are Done; MVP 2 is closed and merged. MVP 3 remains Not started. This does not imply public deployment; F7 and the unverified GitHub Pages extension origin remain separate. |
| 2026-12-22 | The user asked to resolve the Decks verification gap and continue. | F32 is In progress: Decks waits for a nonblank search and preserves the draft when clearing or finding no matches. The regression failed before the fix; lint, type-check, build, 195 unit/component tests and 43 Chromium tests passed afterward. The shared search field across all four surfaces remains unimplemented. |


## Historical decisions and handoff

Decisions already recorded:

- Responsive React/TypeScript web app for mobile and desktop; One Piece first.
  Mobile-first interaction, with a denser desktop inventory view.
- Browser-local inventory, no account or backend required for MVP 1; shared
  public catalog and private user inventory are separate. Selling posts are
  a third independent module and must never change inventory or catalog data.
- GitHub Pages is recommended for hosting the web app and catalog together;
  publishing catalog data or images requires permission to be verified.
- The previous app and existing scraper are historical/data references, not
  requirements to carry over their full scope. `../deck-dominion-docks` is
  the primary frontend reference. The new app implements the first slice and
  is extending it with the remaining core MVP 1 workflows.
- Printing identity (priority 1): distinguish set + card ID + a printing or
  image variant recognized by the source. The same ID in different sets, or
  a source-recognized base, parallel, alternate-art, promo, or reprint variant,
  must not be merged simply because the name or ID matches. Require a stable
  internal printing ID, including for manual entries and explicitly unknown
  printings. Retain game ID, card ID, set ID, source variant ID, and image
  reference separately; keep language, condition, and storage location separate
  from printing identity. If the source does not establish the exact printing,
  preserve what is known and let the user mark it as unknown rather than
  guessing from a name, ID, or image alone. Preserve that identity and known
  details in backups and when catalog entries change or disappear.
- Inventory fields and duplicates (priority 2): require a confirmed or
  explicitly unknown printing and a positive-integer quantity. Condition,
  language, finish/variant, storage location, and notes are optional; do not
  invent missing values. When adding the same printing again, offer to increase
  an existing row if its tracked details match, or create a separate row if
  they differ.
- Add-card workflow (priority 3): search by name or exact card ID; when a
  card matches, show its set and printing and let the user confirm the exact
  printing or mark it as unknown before entering quantity. Always offer manual
  entry when the catalog is missing or incomplete. When adding an existing
  printing, show the matching-row or separate-row choice from priority 2.
- Catalog source and import format (priority 4): use the existing catalog
  fixture and scraper output as starting data. Support CSV import for a single
  series or separate files per series; the sample CSV includes `cardId`,
  `cardset`, and `image`. Keep GitHub Pages as the recommended shared public
  source, subject to verifying permission to publish the catalog data and
  images. Preserve source printing distinctions and never erase inventory
  during catalog import or refresh. The catalog comes from official-site
  scraper output or file imports; users may edit a file and import it, but
  manual card entry in the app belongs only to owned inventory. Preserve
  import provenance so user-edited data is not presented as verified official
  data.
- Feature-scope discussion (priority 5): the user wants to generate
  posting-ready scripts for social media, where buying and selling currently
  happen; this is included in MVP 1 and is not limited to owned cards.
  The marketplace and deck tools (deck
  building, deck import/export, and AI-assisted deck building) are deferred.
  Camera scanning and direct app-to-extension refresh are also deferred.
  Optional seller-entered post prices are included under priority 8.
- Inventory backup and restore (priority 6): this is for the user's owned
  inventory, not the shared catalog. Use IndexedDB with automatic local
  persistence and a versioned schema; surface failures and migrate rather than
  reset data when the schema changes. Use a versioned JSON backup format that
  preserves custom entries and unknown printing details. Validate the whole
  file, then preview changes before applying them. Merge by default when
  inventory exists and offer keep current, use imported, or edit manually for
  conflicts rather than silently overwriting. Never add quantities together
  merely because the same card appears in both files. Offer explicit
  replacement with confirmation. Failed validation leaves the current inventory
  unchanged. Show the last export and warn that browser data can be cleared
  or evicted; local persistence is not a backup.
- UX reference (priority 7): use `../deck-dominion-docks` for future frontend
  development. This supersedes `../tcg-onepiece/frontend` as the UX reference;
  the earlier decision not to reuse the previous Lovable colors is preserved.
  The reference is not a drop-in MVP implementation. Login remains outside the
  no-account MVP. The first screen is
  catalog-first, with Add on each card and a My Inventory shortcut. Manual
  entry belongs to inventory and does not edit the catalog. Show an owned
  quantity badge on cards already owned; use left-side desktop filters and
  a compact mobile filter row below search. Keep catalog search visible;
  put import and refresh in a collapsible section below it, closed by default
  when a catalog is saved and open when none is available or an import/refresh
  fails. Keep the browser-local warning concise without removing its backup
  limitation. After Add, show printing selection and quantity in a floating
  inventory-entry dialog, not above the catalog; use the same dialog for
  manual entry. Keep Close and the primary action visible on mobile and desktop,
  and preserve browsing state and focus when closing or saving.
  Card tiles open a responsive detail panel from both catalog and inventory;
  inspection never adds inventory. Prefer a centered desktop dialog (up to
  800px wide) for focused inspection, and a full-screen mobile panel; keep
  Close visible when scrolling. This supersedes the earlier desktop side
  panel: it offered no browsing benefit while the catalog was dimmed and
  blocked. Revisit a side panel only if browsing while inspecting becomes a
  requirement. Keep Add separate, and show known printing data, ownership,
  tracked rows, and available related catalog printings.
  Closing returns focus to the tile without resetting browsing state.
  Mobile-first: use large touch targets, fast search, quick quantity editing,
  minimal add steps, and responsive card details; keep a denser desktop
  inventory view and accessible loading, empty, and error states.
  Minimum tests include distinct printings, duplicate adds, manual entry
  without catalog edits, failed imports preserving data, and posting scripts
  from selected catalog cards, including cards not owned.
- Prices for selling posts (priority 8): include optional seller-entered prices
  for individual cards in MVP 1 posting scripts; omit the price when none is
  supplied. Automated percentage or fixed-bundle discounts are deferred and
  must only apply if explicitly configured later; sellers may describe a bulk
  offer in notes in MVP 1. Live price tracking and a marketplace are not part
  of MVP 1.
- Selling-post behavior (priority 9): the user sees adding inventory as
  discouraging today and clarified that they want to post cards not yet
  owned, with no owned-only limitation; this is included in MVP 1. The user
  also wants template-based posts for easy repeated use; one default
  template that can be edited and saved locally is enough. Facebook groups
  are the primary formatting target, not an integration. The MVP 1 editor
  selects multiple cards, sets independent quantities and optional individual
  prices, generates plain text, and allows every field to be edited before
  copying. The default includes title, card name/ID, set/variant, quantity,
  optional individual prices, payment, shipping, and seller notes; omit empty
  optional fields and their labels. Add explicit local saving of generated
  posts, with the ability to view, reopen, copy, or delete them; generation
  and copying do not automatically save or prove publication. This supersedes
  the earlier decision to exclude saved post history from MVP 1. Generating,
  editing, saving, or copying a post must not change inventory or catalog
  data; no automatic inventory deduction is part of MVP 1. Listing statuses
  and analytics are deferred. The user also raised saving and analyzing
  templates to improve the default; a dataset for that purpose is a future
  idea, not an MVP 1 analytics commitment. Collecting examples from users
  would require explicit opt-in and a separate privacy decision.

Suggested handoff for a new chat:

> Read `README.md` in `tcg-app`. Continue the current discussion priority, use
> the existing decisions as context, and update the priority table and decision
> notes when we decide something. Do not start implementation unless asked.


## Historical priority decisions

| Priority | Topic | Status | Decision or next step |
| --- | --- | --- | --- |
| 1 | Printing identity | Decided | Require a stable internal printing ID, including for manual and explicitly unknown entries. Retain game ID, card ID, set ID, source variant ID, and image reference separately; do not infer identity from an image alone. Keep language, condition, and storage location separate. |
| 2 | Inventory fields and duplicates | Decided | Require printing selection (confirmed or explicitly unknown) and positive-integer quantity. Other fields are optional; offer to increase matching rows or create a separate row when tracked details differ. |
| 3 | Add-card workflow | Decided | Search by name or exact card ID; show set and printing, confirm it or mark it unknown, then enter quantity. Use a floating inventory-entry dialog for catalog Add and manual entry, not an inline form above results; preserve browsing state and focus. Apply the duplicate-handling rule when adding an existing printing. |
| 4 | Catalog source and import format | Decided | Use official-site scraper output or file imports as catalog sources; a user may edit a file and import it, but in-app manual entry belongs only to owned inventory. Support CSV for one or separate series; preserve source provenance, printing distinctions, and inventory. GitHub Pages remains the recommended public source, subject to publishing permission. |
| 5 | MVP 1 scope and deferrals | Decided | Catalog, inventory, and selling posts are independent modules. Selling posts are in MVP 1; marketplace, deck tools, camera scanning, and direct app-to-extension refresh are deferred. Seller-entered post prices are covered under priority 8. |
| 6 | Inventory backup and restore | Decided | Use IndexedDB for automatic inventory persistence, with a versioned schema; surface persistence failures. Backup is for the user's owned inventory, not the catalog. Validate, then preview; merge by default and offer keep current, use imported, or edit manually for conflicts; never add quantities just because the same card appears in both files. Offer confirmed replacement. Failed validation leaves inventory unchanged; show the last export and warn that browser data can be cleared or evicted. |
| 7 | First-screen UX and acceptance tests | Decided | Mobile-first, with a denser desktop inventory. Use `../deck-dominion-docks` as the frontend reference; do not copy the previous Lovable colors, and keep login outside the no-account MVP. Catalog-first: Add on each card, My Inventory shortcut, owned badges, and responsive filters. Card tiles open responsive details from catalog or inventory without adding anything; prefer a centered desktop dialog and full-screen mobile details, with Close visible while scrolling. Keep Add separate and confirm printing and quantity afterward. Keep search prominent, group import/refresh in a collapsible section, and place compact mobile filters below search. Test distinct printings, duplicates, manual entry, failed imports, and selling-post inventory isolation. |
| 8 | Prices for selling posts | Decided | Include optional seller-entered individual prices in MVP 1; omit the price when none is supplied. Automated percentage or fixed-bundle discounts, live price tracking, and a marketplace are not part of MVP 1. Sellers may describe bulk offers in notes. |
| 9 | Selling-post behavior | Decided | Facebook groups are the primary formatting target, not an integration. The editor supports owned or unowned cards, independent quantities, editable output, and one editable locally saved default template. Include an explicit Save action and local post history; generation and copying do not save automatically or prove publication. The template includes title, card name/ID, set/variant, quantity, optional individual prices, payment, shipping, and notes. Post actions must not change inventory. Listing statuses and analytics are deferred. |
| 10 | MVP 1 implementation | Decided | The foundation and first catalog/inventory slice are implemented, including automatic public CSV loading when no saved catalog exists, explicit refresh in a collapsible section, responsive filters below search on mobile, and card details from catalog and inventory. Details also show supplied card text, Trigger, and applicable stats, with text ahead of artwork on mobile. Full inventory editing and confirmed removal, backup/restore, and the independent selling-post editor/template/history are implemented and accepted after review. MVP 1 is closed for local development; public release readiness moved to the backlog. |
| 11 | Embedded public catalog variants | Decided | F2 is implemented and verified: 3,031 top-level IDs expand to 5,256 distinct printings; all 3,031 legacy top-level IDs and aliases for previously unknown/flat base entries are preserved. Base/parallel/reprint identities and distinct source set relationships are preserved; image-only data is never a printing identity. Refresh and failed imports preserve saved catalogs and inventory; owned and explicitly unknown rows are not mutated. Direct commit to `main` is the completion point; no public deployment or publishing permission is implied. |
| 12 | MVP 2 scope | Decided | The user chose camera-assisted entry (F8), manual deck building/import-export (F9), catalog variant grouping with an artwork gallery (F10), direct scraper-extension refresh (F11), better selling-post templates (F12), assisted multi-card photo review (F13), photo language detection (F14), manual-entry catalog lookup and printing picklists (F15), selling-post OCR card selection (F16), a shared catalog/post card picker with shortcut (F17), deck-building OCR selection (F18), set-aware card-detail artwork/printing grouping (F19), shared UI primitives (F20), read-only set/variant labels for known selections (F21), Catalog-style selling-post scanning (F22), search-first selected-card UX (F23), the New post reset regression fix (F24), Selling-post search-result details (F25), icon-first navigation (F26), unified scan entry (F27), scanner photo actions/manual fallback (F28), scanner tab isolation (F29), selling-post card Edit dialog (F30), and catalog inventory icon (F31) for MVP 2. Recognition must run on-device and photos must not leave the device. F8-F31 are Done after PR #1 (`4e4a042`) merged into `main`. Decks are free-form; game-rule validation remains unselected. |
