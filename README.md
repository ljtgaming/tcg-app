# TCG Inventory

A personal trading card game inventory app. The first release is for One Piece
Card Game; it should be straightforward to add other games later. The app is a
responsive web app for desktop and mobile browsers.

## Goal

Answer these questions reliably: **What do I own? How many copies do I have?
Which printings and variants do I own? Where are they?**

Inventory is the core. Social-media selling posts, with optional
seller-entered prices and explicitly saved local history, are part of MVP 1.
Facebook groups are the primary formatting target, not an integration. Live
price tracking, a marketplace, and deck building are not part of MVP 1. Public
profiles and game rules are out of scope for the first release.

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
agreed baseline is `main` (`a2951f4` before F2), with no remote configured.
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
are not implied. MVP 2 planning is separate; its current scope is camera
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

## MVP 2 scope (closed for local development)

MVP 2 is scoped to twenty-four P0 features: **F8 camera-assisted entry**, **F9
manual deck building and import/export**, and **F10 catalog variant grouping
and artwork gallery**, **F11 direct scraper-extension catalog refresh**, and
**F12 better selling-post templates**, plus **F13 assisted multi-card photo
review**, **F14 photo language detection**, and **F15 manual-entry catalog
lookup and printing picklists**, plus **F16 selling-post OCR card selection**.
**F17 shared catalog/post card picker and shortcut** is also included.
**F18 deck-building OCR selection** adds single-card and bulk scanning.
**F19 set-aware card-detail artwork/printing gallery** consolidates the
duplicate detail list. **F20 shared UI primitives** consolidates artwork,
quantity and printing-summary rendering. **F21 read-only set/variant labels**
refines known-printing selection in manual entry and selling posts. **F22
selling-post scanner panel parity** reuses the Catalog scan/search layout.
**F23 selling-post search-first and selected-card UX** reduces editor clutter.
**F24 selling-post New post reset regression** clears stale generated output.
**F25 selling-post search-result details** lets users inspect before adding.
**F26 icon-first navigation** improves narrow-screen tab clarity. **F27 unified
scan entry** puts the one-card/multiple-card choice inside one scanner. **F28
scanner photo actions and manual fallback** removes redundant manual-entry
actions from the scanner and keeps fallback guidance separate. **F29 scanner
tab isolation** prevents duplicate hidden upload inputs. **F30 selling-post
card Edit dialog** replaces collapsible rows with a prefilled editor. **F31
catalog inventory icon** clarifies the inventory action.
Implementation was approved for F8-F12, F13-F19, F20-F26, F27, F28, and
F29-F31; all are implemented and Ready for review. The user requested closure
after reviewing for gaps; no gaps were found against the scoped MVP 2 criteria.
This closes MVP 2 for local development, not Git integration or public release.
F8-F31 remain Ready for review until the agreed branch completion process;
no commit, PR or merge was made. F7 remains a separate public-release backlog
item; the GitHub Pages extension origin is still unverified.
The earlier deck-first order was only a proposal; camera entry is the current
planning focus and the recommended first feature. F8 and F9 can be implemented
independently; F10 changes shared catalog browsing and details and should be
coordinated with either feature if work overlaps.
Keep the current React/TypeScript/Vite app and no backend or accounts; do not
add AI suggestions or other unselected ideas without a separate decision.

| ID | Feature | Priority | Status | Depends on | Acceptance criterion / verification |
| --- | --- | --- | --- | --- | --- |
| F8 | Camera-assisted entry | P0 | Ready for review | F2, F3 | Capture or upload one card; show recognition progress and possible catalog matches; the user confirms the exact printing or explicitly marks it unknown, enters a positive quantity, and saves through inventory. Recognition runs on-device; photos must not leave the device. Focused bottom-right ID crops and Japanese OCR (when the catalog supplies Japanese names) improve recognition; the bundled catalog currently has no Japanese names. Failed, ambiguous, or canceled recognition must not add inventory; manual fallback and retry remain available. Real Chromium OCR recognized a generated card ID and the user-reported photo as OP18-051, with no external requests in the generated test; mobile and desktop checks passed. |
| F9 | Manual deck building and import/export | P0 | Ready for review | F2, F3 | Manually create/edit a deck, select catalog cards and quantities, and show which cards the user owns. Export and import deck data; preserve existing decks on invalid import. Deck operations must not change inventory. Decks use browser-local IndexedDB and versioned JSON; free-form deck lists do not enforce game rules. Card/quantity editing, ownership, invalid import, and reload are tested. |
| F10 | Catalog variant grouping and artwork gallery | P0 | Ready for review | F2, F3, F4 | Show one catalog tile per base card within a set; group known source variants visually without merging printing records or inventory. Detail shows an artwork gallery and source labels, lets the user select each exact printing and see its owned quantity, and keeps a separate Add action. Variant-specific shortcuts are not shown on catalog tiles; variants are selected in details. Keep different sets clearly separate, preserve unknowns, and label images without source printing identity as artwork only. |
| F11 | Direct scraper-extension catalog refresh | P0 | Ready for review | F2 | Desktop users can explicitly request a catalog refresh from the installed extension; CSV import remains a fallback. The extension explicitly allows local development origins and the recommended GitHub Pages origin. Existing catalog and inventory survive failure. App tests and extension tests passed; real Chromium extension messaging and a live refresh fetched 66 series / 5,256 distinct cards. GitHub Pages origin remains unverified. |
| F12 | Better selling-post templates | P0 | Ready for review | F6 | Save named templates for common situations (single-card sales and bundles), select and edit them, and preserve the existing single default template and migration behavior. Explicit saving, local history and inventory/catalog isolation remain unchanged. Named-template CRUD, presets, persistent selection and migration are tested. |
| F13 | Assisted multi-card photo review | P0 | Ready for review | F8; F2, F3 | Capture or upload one image containing multiple cards; identify separate card regions when possible and show a review list with suggested matches, editable quantities and ambiguous/failed items. Repeated copies of the same printing can be counted or adjusted; exact printing must be confirmed or explicitly marked unknown before saving. Nothing is added automatically; the user explicitly confirms reviewed inventory changes, post-draft additions or deck selections. Photos stay on-device. Reusable review data supports selling posts and deck building without coupling it to inventory. |
| F14 | Photo language detection and language lookup (EN / JP) | P0 | Ready for review | F8; F3 | Suggest the physical card's language from photo evidence (for example English or Japanese), show the suggestion in the inventory-entry flow, and let the user confirm or correct it. Use a consistent optional lookup in manual entry, inventory add/edit and filters: Not specified, English (EN), and Japanese (JP). Preserve existing free-text values and treat aliases such as English/EN and Japanese/JP together in filtering without silently changing saved data. Ambiguous or unsupported evidence remains unknown; do not infer it from catalog text language, the OCR model used, or artwork alone. |
| F15 | Manual-entry catalog lookup and printing picklists | P0 | Ready for review | F2, F3; F10 for shared gallery patterns | Let the user enter Card name or Card ID and suggest catalog matches; fill the counterpart only when unambiguous, otherwise show choices. Set picklist and variant picklist depend on the selected card/set and preserve source distinctions; show variant thumbnails with readable labels and placeholders when unavailable. Keep manual fallback when no match or data is missing, including a name without a known ID. Never infer a printing from artwork alone, auto-add inventory, or edit the catalog. |
| F16 | Selling-post OCR card selection | P0 | Ready for review | F6, F8; F13 for multi-card review | Reuse single-card on-device OCR in Selling posts as an alternative to catalog search. Also reuse F13 multi-card review: show suggested printings, editable quantities (including repeated copies) and optional per-card prices before adding to the draft, allow correcting/removing unclear matches, and require confirmation before adding cards to the post draft. Blank scanned prices preserve existing draft prices; conflicting non-empty prices are surfaced without applying changes. Keep search/manual selection as fallback. Cards may be unowned; post quantities and prices remain independent. Scanning, selecting, generating, copying and saving a post must never mutate inventory or catalog or publish automatically. |
| F17 | Shared catalog/post card picker and shortcut | P0 | Ready for review | F2, F6; F10/F16 for shared artwork/OCR when available | Share card search and exact-printing selection between Catalog and Selling posts, including name/ID search, set/variant choices and artwork; reuse OCR when available. Add an explicit **Add to selling post** action in catalog card details, separate from **Add to inventory**; it is not shown on catalog tiles. It only adds a selected printing to a post draft; it never mutates inventory/catalog, saves history, or publishes. Keep unowned cards valid and post quantities independent. |
| F18 | Deck-building OCR selection (single and bulk) | P0 | Ready for review | F8, F9; F13 for bulk | Reuse single-card F8 OCR in Decks and F13 bulk review. Show suggested printings, editable deck quantities, and owned-versus-needed copies before adding; review quantities include copies already in the current deck, and ownership updates as quantities change. Let users correct unclear matches and explicitly confirm deck additions. Unowned cards remain valid; scanning must not mutate inventory or catalog. Keep manual search as fallback. |
| F19 | Set-aware card-detail artwork/printing gallery | P0 | Ready for review | F10; F2, F3 | Replace the separate **Other printings** list with one highlighted **Artwork & variants** section grouped by set name, including same-set variants and cross-set reprints for the same card ID. Show readable variant labels, artwork or placeholders, and a visible **Selected** marker; preserve catalog set/variant order without moving the selected item to the top, stable printing IDs and ownership. Do not infer a printing from artwork. F10's existing implementation remains Ready for review; this is a follow-up refinement. |
| F20 | Shared UI primitives | P0 | Ready for review | F3, F6, F9, F10, F15, F17 | Reuse artwork rendering/fallbacks (including official-image links), a positive-integer quantity input/error display, and a printing summary (name, ID, set, variant) across relevant screens. Keep selling-post, inventory and deck data separate; do not merge their editors or quantities. Preserve accessibility, unknown versus absent values, CDN/official artwork behavior, and existing tests. Dialog, CardPicker and LanguageSelect are already shared and should not be duplicated. |
| F21 | Read-only set/variant labels for selected printings | P0 | Ready for review | F3, F6, F15, F16, F20 | For catalog-backed selections in manual entry and Selling posts, show Set and Variant as read-only labels with a **Change printing** action instead of free-text fields. Keep editable set/variant fields for custom/unknown manual entries when catalog data is missing. Selling-post generated text remains editable before copying, so set/variant wording can still be changed without mutating printing identity. Verify known selections, custom fallback, changing printing, and generated-text editing. |
| F22 | Selling-post scanner panel parity | P0 | Ready for review | F16, F17; F8 for scan controls | Make Selling-post scanning use the same panel pattern as Catalog's **Explore the catalog**: prominent search, single/multi-card scan controls, matching card results, and exact-printing selection. The post-specific action adds only to the draft; keep the post editor separate and preserve manual search fallback. Verify mobile/desktop layout, scan/search switching, exact selection, and no inventory/catalog mutation or publication. |
| F23 | Selling-post search-first and selected-card UX | P0 | Ready for review | F6, F16, F17, F21, F22 | Do not show all catalog cards by default in Selling posts; show results only after search input, with single/bulk scanning and no redundant Browse Catalog link (the Catalog tab already exists). Keep selected cards visible with card name and ID, set/variant, quantity and optional price in the summary, and keep errors visible. The original collapsible rows and Expand/Collapse all controls were superseded by F30's compact summaries and Edit dialog; the confirmed Remove all action still clears only selected draft cards, not title/payment/shipping/notes/history/inventory/catalog. Verify empty search, editing, error visibility, and destructive-action confirmation. |
| F24 | Fix selling-post New post reset regression | P0 | Ready for review | F6, F12 | New post must clear the current draft and generated/manual output, reset to the saved template selection, and leave saved history untouched. Reproduction: generate a post, then click New post; the old generated text can reappear because template selection regenerates from the previous draft state. Verify generated and manually edited output, saved history preservation, and no publication. |
| F25 | Selling-post search-result card details | P0 | Ready for review | F6, F17, F19 | Clicking a Selling-post search result opens the shared card-detail view without adding anything. Show exact set/variant, artwork and known card reference data; offer an explicit **Add to selling post** action that adds only to the current draft. Preserve draft fields, search, focus and scroll; unowned cards remain valid. Verify mobile/desktop details, focus restoration, and no inventory/catalog/history mutation or publication. |
| F26 | Icon-first navigation | P0 | Ready for review | F1 | Keep icon + label on desktop; use icon-first navigation on narrow mobile with the active tab label visible. Use grid for Catalog, archive box for My Inventory, megaphone for Selling posts, and stacked cards for Decks. Preserve accessible names, 44px targets, visible keyboard focus and an active indicator not based only on color. Verify narrow/desktop layouts and navigation semantics. |
| F27 | Unified scan entry | P0 | Ready for review | F8, F13, F16, F18, F22 | Replace separate scan entry buttons with one **Scan cards** action, starting with Selling posts and keeping Catalog and Decks consistent wherever both modes are available. Inside the scanner, offer **One card** (default) and **Multiple cards** as explicit choices; do not claim to auto-detect how many cards are in a photo. Keep capture/upload, single-card exact-printing confirmation, multi-card assisted review and editable quantities, manual fallback, and the existing inventory/post/deck isolation. Show only **Cancel** beside/below progress while recognition runs; once it stops, show **Cancel review** when review is available. Show **Confirm reviewed cards** only when recognition has produced review rows, without adding anything automatically. Mode switching, cancellation and focus, mobile/desktop layout, and no implicit additions are covered by component/browser checks. |
| F28 | Scanner photo actions and manual fallback | P0 | Ready for review | F8, F13, F16, F18, F27 | Keep only **Take a photo** (mobile only) and **Upload an image** (mobile and desktop) as the scanner's initial photo actions in both modes, across Catalog, Selling posts and Decks; remove the initial **Enter manually** and **Add card manually** actions. If recognition fails or is ambiguous, show a short prompt pointing to the existing manual option outside the scanner rather than another scanner button: **Manual entry** in Catalog, search in Selling posts, and search in Decks. Keep retry and the existing recognition/review actions. In **Multiple cards**, retain manual correction of unclear review rows and allow adding a missed card manually only after a photo has produced a match; this is distinct from entering a card instead of scanning. Preserve exact-printing confirmation, explicit unknowns, editable quantities, on-device recognition and inventory/post/deck isolation. Verify mobile/desktop action visibility, failed and ambiguous recognition, and manual correction without implicit additions. |
| F29 | Scanner tab isolation | P0 | Ready for review | F8, F16, F18, F27 | Leaving a tab closes its scanner and cancels active recognition; returning starts closed. Keep the selling-post draft, fields, selected cards and history intact while switching tabs. At most one scanner upload input is mounted in the DOM, and only the active tab's scanner is accessible. Verify Catalog ↔ Selling posts and deck navigation, draft preservation and cancellation. |
| F30 | Selling-post card Edit dialog | P0 | Ready for review | F6, F20, F21, F23 | Supersede F23's inline collapsible rows and Expand/Collapse all controls with compact selected-card summaries and an **Edit** button. Use a prefilled, accessible shared dialog shell and quantity primitive; keep selling-post fields and save behavior separate from inventory/manual entry. Show known Set/Variant as read-only labels with Change printing, preserve editable custom/unknown values, and keep quantity/price, summary errors, Remove and confirmed Remove all. Save changes applies only to the draft; invalid quantities remain visible and generation/history still reject them. Cancel discards unsaved dialog edits, Close/Escape restores focus, and history is still explicit. |
| F31 | Catalog inventory action icon | P0 | Ready for review | F1, F3, F26 | Use the existing archive-box inventory icon alongside **Add to inventory** on catalog tiles and in card details, keeping the visible label and accessible name. Manual entry and selling-post actions remain separate. Verify icon and action behavior on mobile and desktop. |

F8 and F9 are separate features; F9 does not depend on camera recognition.
F10 is presentation only: existing stable IDs, catalog records, owned rows and
backup/restore data must not be consolidated.
F13 extends F8: F8 remains a single-card workflow; F13 adds multi-card
identification and a quantity review, not fully automatic inventory entry.
Its review can be reused by Selling posts (F16) without mutating inventory.
F14 also extends F8; a language suggestion is not proof of a printing or
automatic inventory data.
F15 improves manual entry without removing the manual fallback: catalog
suggestions can help identify known cards, but a custom entry remains distinct
from a catalog match.
F16 reuses F8 in Selling posts; it is a selection aid, not an inventory
action or automatic publication. Multi-card review is included through F13;
single-card OCR can be implemented first without waiting for F13.
F17 shares the picker UI, not the modules: Catalog remains the source of card
data, inventory remains ownership, and Selling posts retains independent
drafts, quantities, prices and history.
F18 reuses scan and review in Decks while keeping deck quantities independent
from inventory; ownership is shown for comparison, not changed by scanning.
F19 refines F10's detail UI: set names explain which versions belong together,
so the separate **Other printings** label is unnecessary.
F20 is a refactor, not a new domain: share presentation and validation
primitives while preserving separate inventory, selling-post and deck behavior.
F21 refines F15/F16: known printing details are labels; custom/unknown manual
data remains editable, and selling-post output stays editable before copying.
F27 refines F8/F13/F16/F18/F22: one entry button reduces clutter, but the
underlying single-card and multi-card workflows and their confirmations remain
distinct. The default is manual mode selection, not automatic detection.
F28 refines F27: photo capture/upload are the only initial scanner actions;
manual entry remains available outside the scanner, and multi-card review still
allows correction of unclear cards.
F29 isolates scanner state across tabs while preserving selling drafts. F30
explicitly supersedes F23's inline collapse controls with a compact summary and
Edit dialog; F31 uses the existing inventory icon for catalog inventory actions.
Inventory remains the source of truth for ownership; deck lists and scan
results must not mutate it implicitly. Full game rules and AI deck suggestions
are not included in the agreed MVP 2 scope. An explicit unknown printing is not
a substitute for a confirmed match.

Implementation verification: lint, type-check, build, 192 unit/component tests,
42 Chromium tests and `git diff --check` passed after F29-F31; earlier MVP 2
verification also passed 4 standalone extension tests.
The branch is `mvp2-features`; no commit, PR or merge was made. The external
scraper extension was updated separately for F11 and must be reloaded in Chrome.

## MVP 3 scope (planning)

MVP 3 focuses on consistent search and result presentation across Catalog,
My Inventory, Selling posts and Decks. Keep the current React/TypeScript/Vite
stack and browser-local boundaries; this is UI reuse, not a new domain or
backend. The four features below are scoped, **Not started**, and not approved
for implementation. F32 is the recommended first feature; F33/F34 share its
presentation contract, while F35 can proceed separately once the Catalog tools
boundary is agreed.

| ID | Feature | Priority | Status | Depends on | Acceptance criterion / verification |
| --- | --- | --- | --- | --- | --- |
| F32 | Shared search field and empty-query behavior | P0 | Not started | F4, F17, F20, F23 | Extract/reuse the search field (label, icon, input and clear action) across **Explore the catalog**, **Search your collection**, **Select catalog cards** and **Add catalog cards**. Keep each tab's label, placeholder and focus behavior. With an empty query, Catalog and Inventory show their default cards/owned rows; Selling posts and Decks show no results until searching. Preserve Catalog/Inventory filters, ownership data and post/deck draft isolation. Verify empty, matching and no-match queries in all four surfaces; Decks currently lists cards with an empty query and must change. |
| F33 | Reusable results section | P0 | Not started | F20, F32 | Share the section shell and heading, count, loading/empty/error states, grid/list layout and optional Show more. Each screen supplies its own title, accessible label, data and empty-state guidance; keep selected selling-post cards separate from search results. Inventory counts must still distinguish rows, copies and distinct printings. Verify loading/empty/no-match states, pagination and mobile/desktop layout without changing domain data. |
| F34 | Reusable card tile with context actions | P0 | Not started | F10, F17, F20, F30, F33 | Share artwork and printing presentation, with actions supplied by each screen rather than hard-coded tab checks. Catalog: Details and Add to inventory; Inventory: Details, Edit and Remove; Selling-post search: Details and Select/Selected; Deck search: Add/Selected. Keep Add to selling post in card details, not catalog tiles; selected-post Edit/Remove stay separate. Deck Details is optional and not required unless separately selected. Verify exact printing, action state, accessible names and that each action only changes its own module. |
| F35 | Separate Catalog tools section | P0 | Not started | F8, F11, F27, F29 | Move **Scan cards** and **Import / refresh catalog** out of the Explore catalog search panel into a separate Catalog tools section; search remains prominent. Preserve CSV import fallback, extension refresh, recovery guidance and auto-opening import/refresh when no catalog is saved or a refresh fails. Keep Selling-post and Deck scan controls in their own surfaces. Verify mobile/desktop layout, focus and that failed refresh preserves existing catalog and inventory. |

F32/F33/F34 share presentation contracts, not mutable state: each screen still
owns filtering, result data, selection and actions. F35 can be implemented
independently once the Catalog panel boundary is settled. No MVP 3
implementation or backend/account work is approved.

### Module boundaries

Treat catalog, inventory, and selling posts as three independent modules. They
may share browser storage or UI components, but must not share mutable state:

| Module | Responsibility | Boundary |
| --- | --- | --- |
| Catalog | What cards exist; search, source data, and printing selection. | Catalog refresh must not erase or modify owned inventory. Manual entry belongs to inventory, not catalog editing. |
| Inventory | What the user owns; quantities, tracked details, and local backup/restore. | Inventory changes require an explicit user action in inventory. A post must never add, remove, or change owned quantities. |
| Selling posts | What the user wants to offer; selected cards, post quantities, optional prices, editable output, the default template, and explicitly saved post history. | Read catalog and printing details without changing them or inventory. Cards may be selected whether or not owned; post quantities are independent of owned quantities. Saved posts are local records, not publication or sale confirmations. |

### Inventory model

Keep catalog identity separate from owned copies. The same card can have
different sets, printings, variants, languages, conditions, or storage locations.
Use a separate row for each combination the user tracks; copies in a row share
that combination and have a quantity. An example:

```text
OP01-001 | Roronoa Zoro | Romance Dawn | English | Standard | Near Mint | Binder 1 | Qty: 2
OP01-001 | Roronoa Zoro | Romance Dawn | English | Foil     | Near Mint | Binder 1 | Qty: 1
```

This is a conceptual example, not a guarantee about a real printing or finish.
Do not assume that a card name, card ID, or image alone uniquely identifies a
printing; confirm against set and variant data. A card ID can also be reused
across languages or printings, so every printing must have a stable internal
printing ID, including manually entered or explicitly unknown printings.
Treat a missing field as unknown rather than inventing a value. Catalog-backed
and manually entered cards must both be supported.

The printing model must retain these fields separately:

| Field | Role |
| --- | --- |
| Internal printing ID | Stable app-owned identity, distinct from a source card ID; reuse it across refreshes when the source identity is unchanged. Manual entries need their own stable ID without claiming a catalog match. |
| Game ID | Namespaces card and set IDs; One Piece is first, but later games must not collide. |
| Card ID | The source's card identifier, if known; not unique on its own. |
| Set ID | The source's set identifier, if known; retain the source's set label separately when useful. |
| Source variant ID | The source-recognized printing or variant identifier, if available; preserve raw values rather than guessing from names or images. |
| Image reference | A source image URL or reference, if known; never the sole proof of a printing. |

The same card ID in different sets, or source-recognized base, parallel,
alternate-art, promo, or reprint variants, must not merge merely because the
name or card ID matches. Preserve source distinctions and known details when
the exact printing is unknown; never guess it from an image or merge unknown
entries merely because their data is incomplete. Keep language, condition, and
storage location separate from printing identity; finish/variant remains a
tracked inventory detail when relevant and must not replace source printing
identity. Preserve the stable ID and known details in backups and in
catalog-backed inventory when a catalog entry is missing or changed.

### Selling-post editor

The MVP 1 editor is a small, reusable workflow: select multiple catalog cards
and quantities, optionally enter an individual seller price for each card,
generate formatted text, edit every field before copying, then copy it.
Facebook groups are the primary formatting target; use plain text that is easy
to paste into a group, not Markdown tables or formatting that relies on an
external platform. The app does not publish, verify publication, or track
engagement. The seller can edit and save one default template locally for
reuse; editing a generated post does not have to change that default. Multiple
saved templates are not an MVP 1 requirement.

The Facebook-oriented default template includes:

| Field | MVP 1 behavior |
| --- | --- |
| Post title | Seller-editable; omit it when empty. |
| Card name and card ID | Use known data; keep missing identifiers visibly unknown rather than inventing them. |
| Set / variant | Use known printing details; preserve unknown values rather than guessing. |
| Quantity | Post quantity, independent of owned quantity. |
| Individual price | Optional seller-entered price per card; omit when not supplied. |
| Payment and shipping information | Optional seller-defined fields; omit when empty. |
| Seller-defined notes | Optional free text; omit when empty. Sellers may write a bulk offer here without automatic discount calculations. |

Each field is editable before copying; empty optional fields and their labels
are omitted from generated text. Do not silently fill in missing data.
MVP 2 F21 changes the presentation of known set/variant data to read-only
labels with a Change printing action; the generated post text remains editable
so sellers can still change any wording before copying. This supersedes
per-card set/variant text inputs for known catalog selections, not the
underlying requirement that every field be editable before copying.

The seller can explicitly **Save** a generated post to local history, then
view, reopen, copy, or delete saved posts. Saving is not automatic: generating,
editing, or copying a post does not create a history entry. Saving does not
mean it was published; a copy action is not proof of publication either. Local
history is separate from the inventory backup and can be erased if browser
data is cleared or evicted; it is not a cloud backup. No publication status
or outcome tracking is required for MVP 1.

Post selection and quantities are independent of ownership. The editor must
not add, remove, or adjust inventory quantities; it must not change the
catalog either. An omitted price must not appear in generated text. The app
does not post on the user's behalf. A seller can advertise a card they do not
currently own, or offer a different quantity from what they own; "not
currently owned" does not mean a wanted-to-buy listing.

Automated bulk pricing is deferred: percentage discounts (for example, 5% off
for 3 or more) and fixed bundle prices (for example, 3 cards for a single
price) must only apply when explicitly configured by the seller. Define
whether a bundle applies to identical cards or a mix and whether discounts
stack before implementing either type. A seller can describe a bulk offer in
notes in MVP 1, but the app must not calculate or publish a discount for them.

### Scanning

If scanning is added later, use an **assisted** workflow: capture an image, attempt to extract a card ID or
name, show possible matches, let the user confirm the exact printing and enter
the quantity. An unreadable or ambiguous photo must never create an inventory
entry on its own. The user chose on-device recognition for MVP 2 planning:
photos must not leave the device. A remote service is not part of this decision;
revisiting it would require an explicit privacy and cost decision. Barcode or
QR scanning is not a substitute for identifying card printings.

### Storage and data

- Use IndexedDB for the actual inventory, with automatic local persistence
  after successful changes and a versioned database schema. Define schema
  migrations for future changes rather than resetting data. Surface write or
  persistence failures; do not report a change as saved when it was not.
- Clearly communicate that local storage is device/browser-specific and is not
  a backup: clearing browser data or browser eviction can erase it, even with
  IndexedDB. Export/import is the MVP way to move or back up the inventory.
  Show when data was last exported and give recovery guidance.
- The inventory backup is separate from the shared catalog. Use a versioned
  JSON format that preserves quantities, custom entries, known printing
  details, and explicitly unknown values. Validate the whole file and preview
  changes before applying them; a failed import must not change current data.
- Cloud sync, accounts, and multi-device editing are later scope. If introduced,
  define conflict handling and migration from local data before enabling them.
- No public sharing or analytics in the MVP.
- Local saved posts are not analytics: generating or saving a post does not
  record publication, engagement, sales, or revenue. No automatic Facebook
  tracking or publishing is assumed.
- Catalog completeness, update cadence, and data/image licensing must be
  verified before selecting a provider or bundling a dataset. The app must still
  support manual entry if the catalog is unavailable.

## Frontend reference: Deck Dominion Docks

For future frontend development, use
`D:\Users\Lorenz\Documents\Projects\deck-dominion-docks`
(`../deck-dominion-docks` relative to this project) as the primary reference.
It is a separate React/TypeScript/Vite project using TanStack Start, Tailwind
CSS, and reusable UI components. Useful starting points are
`src/components/AppShell.tsx`, `src/components/CardTile.tsx`,
`src/routes/browser.tsx`, `src/routes/cards.$cardId.tsx`, and
`src/routes/collection.tsx`. Refer to it for
frontend patterns and UX; it is not a drop-in implementation or a change to
this app's MVP 1 scope. Treat it as read-only unless asked to modify it.

This supersedes `../tcg-onepiece/frontend` as the frontend UX reference. The
earlier preference not to reuse the previous Lovable colors is still preserved;
the new reference is for patterns and functionality, not a requirement to
copy its visual theme. Keep the existing MVP 1 decisions below, including the
catalog-first landing screen and no accounts.

The current frontend applies these reference patterns as a responsive navigation
rail (compact navigation on mobile), card tiles with owned badges, and a
desktop filter sidebar that becomes a compact collapsible mobile row below
search. Catalog search stays visible; import and refresh are grouped in a
collapsible section below it, closed when a catalog is saved and open when
none is available or when an import/refresh fails. The app uses a
distinct dark navy and blue palette; catalog and inventory filters operate on
the data available in the current slice. Card images are optional and fall
back to a placeholder when unavailable; blocked official images offer a link
to open the source directly. Catalog cards display human-readable
set names and variants, never serialized set data; when a source provides
several sets for one card, the matching variant or image identifies the set
when available, and otherwise the available set names are shown without
claiming an exact printing.

Card tiles open a responsive detail panel: a centered desktop dialog (up to
800px wide, with space around it) or a full-screen mobile panel. The desktop
dialog focuses inspection without requiring the user to browse behind it;
its **Close** control stays visible while scrolling. Opening details does not
add inventory; the catalog tile keeps a separate **Add** action, and details
offer **Add to inventory**.
Both catalog **Add** and **Manual entry** open an inventory-entry dialog
instead of inserting the form above the catalog. It is centered on desktop
(up to 640px wide) and full-screen on mobile, with **Close** and the primary
action visible while the form scrolls. The manual workflow continues in the
same dialog; it never edits the catalog. Closing, pressing Escape, or saving
returns focus to the opening control without resetting search, filters, or
scroll position. Closing discards unsaved entry fields; only **Save to
inventory** persists the entry.
Details show larger artwork when available, known card/set/variant data,
ownership and tracked inventory rows, and other catalog printings with the
same game and card ID when available. The selected printing is never inferred
from an image or merged with another variant. Closing restores focus to the
opening tile without resetting search, filters, or scroll position. Direct
card URLs are not implemented; the reference's dedicated route is optional,
not a requirement for this panel.

For players in the Philippines using Japanese cards and checking English text
on mobile during play, details prioritize readable card text and Trigger over
artwork. The header shows the catalog name and, when supplied, a secondary
Japanese name; card ID, type, and color identify the card. **Card text /
Effect** preserves timing labels such as `[On Play]` and `[Counter]`;
**Trigger** is separate and shown as **No Trigger** only when the source
explicitly indicates absence (for example, `-` in the scraper CSV). Missing
text or Trigger is explicitly unavailable. Applicable stats are shown when
supplied: cost (Character/Event/Stage), life (Leader), power (Leader/Character),
and counter (Character; numeric values display with `+`). Set/variant,
artwork, ownership, and inventory actions remain available; on mobile artwork
follows the text and Trigger. The catalog text language is shown when known
from an explicit field or the official English-site URL; no Japanese-to-English
translation is generated or claimed, and missing Japanese names are not
invented. A supplied HTTP(S) catalog source link is labeled as such rather
than verified official data for an arbitrary import. Older owned catalog
printings can display reference data from a saved exact printing match; manual
entries never borrow data just because a card ID matches. This is card
reference information, not a rules engine or strategy guide.

Card details show a 14px color circle beside always-visible color names.
Single-color cards fill the circle; two-color cards use one circle split
vertically into equal, solid halves, with the first source color on the left
and the second on the right. The circle has a contrasting outline (including
for Black) and is decorative for screen readers; the names remain the
accessible label. Unknown colors retain their text and use a neutral fill;
missing colors show neither a circle nor a label.

The CSV reference fields are `effect`, `trigger`, `classification`, `cost`,
`life`, `power`, `counter`, `color1`/`color2`, and `url`. Optional imports may
also supply `japanese name` and `text language`. Text and Trigger are optional;
empty fields are unknown, while `-` explicitly indicates absence. The import
does not add fields or treat an absent value as a zero.

## Reference: previous One Piece app and scraper

The previous app in `../tcg-onepiece` is a React/Vite + Express/MongoDB
prototype, not an empty project. It has a card browser, a MongoDB card model
and importer, login/authentication, and backend collection routes. The current
worktree has uncommitted changes; use it as read-only reference unless asked to
modify it. The two previous commits are `8c80e77` (initial scaffold) and
`2e8f029` (functional init).

What exists and what to carry forward:

| Reference | Current state | Recommendation |
| --- | --- | --- |
| `frontend/src/pages/CardsBrowsePage.jsx` | Browse page with name search and pagination; displays the first image and no add-to-inventory action. | Reuse the idea of a searchable catalog, but add exact ID search, printing selection, and an explicit add action. |
| `backend/import-cards.js` and `onepiece_series_cards.json` | Importer upserts into MongoDB; the checked-in data contains 2,663 unique card IDs, 247 distinct set labels, and 4,640 image references. These are data counts, not a guarantee of completeness. | Reuse the format as reference for a catalog importer; avoid assuming these counts represent 2,663 distinct printings. |
| `backend/src/models/Card.js` | Stores card ID, name, classification, set labels, and image arrays; it does not define a distinct printing ID. | Introduce a stable printing ID. Preserve existing set labels and image URLs as source data, not as substitutes for a confirmed printing. |
| `backend/src/models/Collection.js` and `backend/src/routes/collections.js` | Backend supports collection creation, listing, and adding a card with quantity, condition, purchase price, and notes. No update/remove route or UI was found. | Carry over quantity, condition, and notes if useful; add explicit editing, removal, and printing selection. The old API references a card, not a printing. |
| `frontend/src/App.jsx` and `frontend/src/services/api.js` | Routes exist for home, login, and browsing; API calls exist for collections, but no inventory/collection page or route was found. The navbar links to `/collections`, `/profile`, and `/register` without matching routes. | Build an inventory screen as a core feature, with a shortcut from the catalog-first landing screen; do not carry forward broken links or build accounts for a local-only MVP. |
| `../tcg-onepiece-chrome-scrapper - seperate series` | Existing Chrome extension; its bulk-series action produces a JSON file grouped by series, and its current-page CSV action produces a CSV. The bulk series JSON consolidates variants under a base card ID and retains image URLs. | Start from the existing scraper and data. The inventory importer should retain image/printing distinctions and tolerate a separate CSV per series when available. |

The previous frontend is a React/Vite/JSX prototype with home, login, and
catalog-browse pages; it does not contain an inventory screen or add-card
workflow. It is no longer the frontend UX reference. Its catalog and backend
behavior remain useful historical context; login is outside the no-account MVP.
The reference was not modified.

Useful prior-app sources (paths relative to `../tcg-onepiece`):

- `frontend/src/pages/CardsBrowsePage.jsx` - existing catalog UI.
- `backend/src/routes/collections.js` - existing collection API behavior.
- `backend/src/models/Collection.js` - existing owned-card fields.
- `backend/import-cards.js` - existing mapping of scraper data to a card model.
- `onepiece_series_cards.json` - existing catalog fixture and data shape.

The prior app's broad scope (accounts, public profiles, trading, and price
tracking) is not part of this inventory-first MVP. Its data format remains a
useful reference; an Express/MongoDB backend is optional for a local-first
version and is not a prerequisite to build inventory.

## Catalog refresh and scraper integration

The app should detect an imported catalog in its own browser storage and offer
an explicit refresh action. It must not assume it can find or reread an
arbitrary CSV on the user's device. Browser storage is device/browser-specific;
CSV import/export remains the way to move catalog data between devices.

The maintainer's intended workflow is to run the scraper on desktop, generate
a catalog file, and publish it through the GitHub repository to GitHub Pages
for mobile and desktop users. Mobile users do not need to run the scraper;
they can use the published catalog or import a CSV locally. Desktop users
can also use the published catalog, import a CSV locally, or run the scraper
themselves if they have it installed. A local import changes that browser's
catalog only; it does not update the public catalog for other users.

The scraper is optional for ordinary desktop users; they do not need to
download or install it to use the app. The current extension is installed
locally through Chrome's developer mode. Today it asks for an official
cardlist tab to be open; after the active-tab fix, it should work without
that tab being active. The user can export CSV and import it in the app.
An in-app scraper would be a different architecture: GitHub Pages alone is
static and cannot provide a server-side scraper. It would require a backend
or scheduled service, or an official source that explicitly permits browser
cross-origin access. Neither is part of MVP 1.

Recommended flow:

1. On startup, check for a locally saved catalog and show its last update date
   and available series. If there is no saved catalog, automatically load
   `public/catalog/one-piece.csv` from the deployed app when available.
   If it cannot be loaded, show the error and offer **Load public catalog**
   and **Import catalog**; keep manual inventory entry available.
2. If a catalog exists, offer **Refresh catalog** by reimporting a file or,
   if a public catalog is published, **Refresh public catalog** to check for an
   update explicitly. Do not re-download it on each visit when a catalog is
   saved. Direct app-to-extension refresh is deferred from MVP 1. A future
   integration would require the extension to explicitly allow communication
   from the app origin; a website cannot call an arbitrary extension by default.
3. If direct extension integration is added later, it should fetch from the
   official site directly when possible, or find/open an official tab itself
   if the page requires browser execution. It should not depend on the user
   keeping the official tab active. The current extension reads the active
   tab; that is not a permanent browser limitation and would need to change
   for this integration.
4. Validate the returned catalog before replacing the saved version. Show what
   changed or failed, retain the previous catalog on failure, and never delete
   owned inventory when catalog data is refreshed or removed.
5. CSV import is available in MVP 1, including in standard mobile browsers.
   The user selects the file; the app cannot silently access an arbitrary
   file on disk. Keep manual inventory entry available in all cases. Group
   import and refresh below search in a collapsible section: closed by default
   when a catalog is saved, open when no catalog is available or when an
   import/refresh fails. Keep the search visible and mobile filters in a
   compact row below it so existing results are reached sooner.

The normal browser web app should not assume it can scrape the official site
directly: cross-origin browser restrictions may block that. The extension has
explicit host permission for `asia-en.onepiece-cardgame.com`; that does not
give the web app itself permission. The current extension's active-tab
dependency is separate from CORS and is a likely explanation for why it appears
to work only when the official tab is active. The exact console error would be
needed to confirm a separate CORS or network failure.

### Scraper work: remove the active-tab dependency

This is a known dependency in the existing scraper, distinct from the deferred
decision to let the web app call the extension directly. The existing
`popup.js` queries `chrome.tabs.query({ active: true, currentWindow: true })`
for both the current-page CSV action and the bulk-series action. The bulk
action uses that tab to discover series IDs, then already fetches series pages
from the official host. It must not require the official tab to be active.

- Let the scraper discover official series from the official site without
  relying on whichever tab happens to be active. Try fetching the official
  series-list page directly from the extension; if that cannot provide the
  required data, reuse an existing official tab or let the extension open one
  itself, without requiring it to be active or focused.
- Keep current-page CSV as an explicitly selected official tab/page, or offer
  an official-page URL or series selection when no official tab is open.
  For bulk output, keep the existing series fetching flow and make it usable
  from an unrelated active tab.
- Preserve source printing distinctions, including raw variant IDs and
  image/set relationships, when changing discovery or export logic. Surface
  failures and avoid replacing a previous catalog with partial data.
- Verify: unrelated tab active; no official tab open; official tab open but
  not active; and a failed lookup that leaves existing data intact. If long
  bulk work is moved out of the popup, account for popup closure and use a
  service worker if needed.
- Direct web-app refresh is a separate, deferred integration: it would also
  need an explicitly allowed app origin and a message handler in the
  extension. Standalone scraper independence does not require that integration.

Catalog and inventory are separate: store catalog records and image references
locally for repeat searches; downloading all images up front is optional.
Keep a stable printing ID, and preserve catalog-backed inventory
details independently so a missing or changed catalog entry does not erase them.
Manual card entry belongs to owned inventory, not to in-app catalog editing.
The catalog comes from official-site scraper output or a file import; a user
may edit a file and import it into the catalog. A user-edited import must not
be presented as verified official data: retain its import provenance and keep
it distinct from official-source data where possible.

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

## Discussion priorities and handoff

Use this README as the shared handoff for new chats. The development plan above
describes implementation phases; this list tracks the remaining decisions.
Current priority: **13 - MVP 3 scope (shared search, results and tile actions)**.
MVP 1 is closed for local development. Inventory editing, backup/restore, and
selling posts are implemented and accepted. F7 was moved to the backlog.
F2 expanded the public CSV's embedded printings without guessing identities;
the implementation is verified and uses direct commit to `main` as its
completion point. MVP 2 is closed for local development; its Git completion
is separate. MVP 3 is in planning with no implementation approval.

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
| 12 | MVP 2 scope | Decided | The user chose camera-assisted entry (F8), manual deck building/import-export (F9), catalog variant grouping with an artwork gallery (F10), direct scraper-extension refresh (F11), better selling-post templates (F12), assisted multi-card photo review (F13), photo language detection (F14), manual-entry catalog lookup and printing picklists (F15), selling-post OCR card selection (F16), a shared catalog/post card picker with shortcut (F17), deck-building OCR selection (F18), set-aware card-detail artwork/printing grouping (F19), shared UI primitives (F20), read-only set/variant labels for known selections (F21), Catalog-style selling-post scanning (F22), search-first selected-card UX (F23), the New post reset regression fix (F24), Selling-post search-result details (F25), icon-first navigation (F26), unified scan entry (F27), scanner photo actions/manual fallback (F28), scanner tab isolation (F29), selling-post card Edit dialog (F30), and catalog inventory icon (F31) for MVP 2. Recognition must run on-device and photos must not leave the device. MVP 2 is closed for local development; F8-F31 remain Ready for review for Git integration. No commit or merge is claimed. Decks are free-form; game-rule validation remains unselected. |
| 13 | MVP 3 scope | In discussion | Shared search field and empty-query behavior (F32), reusable results section (F33), reusable tile with context actions (F34), and separate Catalog tools (F35). F32-F35 are Not started; no implementation approval. |

Status values: `Not started`, `In discussion`, `Decided`, or `Deferred`.
If a topic changes priority, update the table and the current-priority line.
Record decisions here, not just in chat; a new chat cannot assume it knows
earlier conversations. Cross-chat updates are not automatic: each chat should
be asked to read this file at the start and update it when a decision is made.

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

## Explicitly later

- Cloud accounts and sync; an installable offline app shell/PWA and offline
  catalog capabilities beyond the current browser-local catalog cache.
- More games (the model should accommodate `game` as a first-class field).
- Marketplace and deck tools (deck building, deck import/export, and
  AI-assisted deck building); live price tracking is not part of MVP 1.
- Camera-assisted entry and direct app-to-extension catalog refresh.
- Fully automatic scanning and unconfirmed bulk inventory entry, public
  profiles, and collection sharing. Assisted multi-card photo review with
  explicit confirmation is now MVP 2 F13.
- Automated selling-post discounts: optional percentage discounts and fixed
  bundle prices, only when explicitly configured by the seller. Define
  identical-card versus mixed-card eligibility and stacking rules first.
- Selling-post listing statuses such as Draft, Posted, Sold, or Archived.
  If added, Posted must be seller-confirmed unless a real integration exists;
  marking Sold must not automatically deduct inventory. A future inventory
  adjustment would require a separate, explicit user action.
- Selling-post analytics: distinguish generated posts, manually marked
  published posts, inquiries, successful sales, recorded revenue, and template
  performance. Local records and optional manual outcome updates could inform
  it; Facebook publishing and engagement are not assumed to be available.

## Idea bank

This is a place to keep ideas without committing them to a release. The MVP 2
scope and tracker above supersede the earlier proposed order: camera-assisted
entry (F8), manual deck building/import-export (F9), and catalog variant
grouping with an artwork gallery (F10), direct scraper-extension refresh (F11),
better selling-post templates (F12), and assisted multi-card photo review
(F13), plus photo language detection (F14), were selected. The remaining candidates below are not committed. MVP 1
decisions remain in the discussion table above;
do not treat an idea here as included in MVP 1.

### MVP 2 planning notes

- **F8 - Camera-assisted entry:** the user chose this as the discussion
  focus and decided recognition must run on-device; photos must not leave
  the device. No remote service or automatic inventory addition is part of
  that decision. Implementation is now approved.
- **Suggested minimum workflow:** capture or upload one card; show recognition
  progress and possible catalog matches; let the user confirm the exact
  printing or mark it explicitly unknown, enter a positive quantity, and save
  through the existing inventory workflow. If recognition fails or is
  ambiguous, keep manual entry and a retry available. Do not silently add
  inventory, infer a printing from artwork alone, or overwrite existing data.
- **Verification to plan:** test clear and unreadable images, ambiguous
  matches, explicit unknown selection, manual fallback, and that failed or
  canceled recognition adds nothing. Validate the chosen on-device approach
  on mobile and desktop before committing to it; verify photos are not sent
  off-device. English OCR scans the whole image and focused bottom-right ID
  crops; Japanese OCR is loaded locally when English recognition fails and
  imported catalog records supply Japanese names. The bundled catalog currently
  supplies English names only. OCR output is inspectable when a match fails.
- **F9 - Manual deck building/import-export:** the user chose this alongside
  F8. Suggested minimum: a named deck, catalog card selection, quantities,
  editing, and an ownership comparison; import/export should preserve other
  decks on invalid input. Versioned JSON and browser-local deck storage are
  recommended, not decided. Whether to enforce game rules is open.
- **F10 - Catalog variant grouping and artwork gallery:** the user chose
  this after noting that variants may represent how a card looks. Group
  visually by base card ID within a set; show known source labels and artwork
  in details, keep distinct sets separate, and show images with no identified
  printing as artwork only. Selecting a printing must keep its exact inventory
  and Add action; do not infer an identity from the artwork or change stored
  printing IDs, aliases, owned rows or backups.
- **F11 - Direct scraper-extension refresh:** desktop users can request a
  refresh explicitly; CSV import remains a fallback. The extension must allow
  the app origin and failures must leave existing catalog and inventory intact.
- **F12 - Better selling-post templates:** named templates for single-card
  sales and bundles, with explicit save and editing, preserve the MVP 1 default
  and history; template actions never mutate inventory or catalog.
- **F13 - Assisted multi-card photo review:** extend F8 to identify separate
  card regions, suggest matches, and present editable quantities including
  repeated copies. Unclear or overlapping cards remain reviewable and can be
  corrected manually. Exact printing must be confirmed or explicitly marked
  unknown before any inventory change; nothing is added automatically.
- **F14 - Photo language detection:** suggest EN or JP from photo evidence
  and let the user confirm or correct it in the inventory entry. Unknown
  remains valid; do not confuse card language with catalog text language or
  infer it solely from the OCR model, artwork, or card ID. The Language field
  in manual entry, inventory add/edit and filters should use a lookup with
  Not specified, English (EN), and Japanese (JP). Preserve existing free-text
  values and make aliases filter together without silently rewriting saved
  data.
- **F15 - Manual-entry catalog lookup and printing picklists:** suggest cards
  from either Card name or Card ID; fill the counterpart only for an
  unambiguous match. Set and variant options depend on the selected card and
  set. Show variant thumbnails with labels, and preserve manual entry when
  no match or exact data is available; artwork alone never identifies a
  printing.
- **F16 - Selling-post OCR card selection:** reuse F8 in Selling posts
  alongside search. The user confirms the exact printing before adding it to
  the draft; unowned cards remain valid, and post quantities/prices stay
  independent. Also reuse F13 multi-card review when available: show editable
  quantities, optional per-card prices, and a way to correct or remove unclear
  matches before confirming draft additions. No inventory or catalog mutation
  or automatic publication is allowed.
- **F17 - Shared catalog/post card picker and shortcut:** share name/ID
  search, set/variant selection, artwork and OCR when available, but keep
  Catalog and Selling posts as separate workspaces. Add an explicit
  **Add to selling post** action on catalog tiles/details that adds only to
  the draft; it must not change inventory or catalog, save history, or publish.
- **F18 - Deck-building OCR selection:** reuse F8 for single cards and F13
  for bulk review. Show editable deck quantities and owned-versus-needed
  copies, allow correction, and require explicit confirmation before deck
  additions. Keep manual search as fallback; inventory remains unchanged.
- **F19 - Set-aware card-detail artwork/printing gallery:** replace the
  redundant Other printings list with set-grouped artwork and variant labels.
  Include same-set variants and cross-set reprints, with a placeholder when
  artwork is unavailable; preserve exact identities and selected state.
- **F20 - Shared UI primitives:** consolidate artwork rendering/fallbacks,
  positive-integer quantity inputs and errors, and printing summaries across
  inventory, selling posts, decks and catalog/manual lookup. Keep each
  editor's domain data separate; Dialog, CardPicker and LanguageSelect are
  already shared.
- **F21 - Read-only set/variant labels:** show known selections as labels in
  manual entry and Selling posts, with Change printing instead of free-text
  fields. Keep editable fallback fields for custom/unknown manual entries;
  generated post text remains editable before copying.
- **F22 - Selling-post scanner panel parity:** reuse the Catalog scan/search
  panel pattern in Selling posts, while keeping the post editor separate and
  making selection add only to the draft.
- **F23 - Selling-post search-first and selected-card UX:** do not list the
  full catalog when search is empty; keep scanning and selected cards visible.
  Keep summaries headed by card name and ID and a confirmed Remove all for
  selected draft cards only. The original collapsible controls were superseded
  by F30's Edit dialog. No redundant Browse Catalog link; the existing Catalog
  tab is sufficient.
- **F27 - Unified scan entry:** the user asked to simplify the separate
  single/multiple scan buttons. Use one **Scan cards** entry, especially in
  Selling posts, with **One card** (default) and **Multiple cards** inside
  the scanner; keep Catalog and Decks consistent where both modes exist.
  Keep the distinct single-card and assisted multi-card flows; do not imply
  automatic card-count detection or change existing confirmations.
- **F29 - Scanner tab isolation:** keep only the active tab's scanner mounted.
  Switching tabs closes scanning without clearing the selling-post draft.
- **F30 - Selling-post card Edit dialog:** replace F23's inline collapse
  controls with compact summaries and Edit. Reuse the dialog shell and
  quantity primitive, but keep post fields and draft/history separate from
  inventory. Known Set/Variant stay read-only; custom values remain editable.
- **F31 - Catalog inventory icon:** use the archive-box icon beside Add to
  inventory on catalog tiles and card details, keeping the visible label.
- **F28 - Scanner photo actions and manual fallback:** the user asked to
  simplify the scanner's initial actions to **Take a photo** (mobile only) and
  **Upload an image** (mobile and desktop). Remove the redundant
  **Enter manually** and **Add card manually** initial actions. When
  recognition fails or is ambiguous, point to existing manual options outside
  the scanner: Catalog **Manual entry**, Selling-post search, and Deck search.
  Keep retry and recognition/review controls. Manual correction of unclear
  rows in **Multiple cards** remains available; it is not a substitute for
  scanning or an automatic addition. Adding a missed row is available only
  after a photo has produced a match, not as an initial action.

### Remaining MVP 2 candidates (not selected)

The earlier proposed order was deck building first, direct scraper refresh
second, camera third, templates fourth, and AI suggestions fifth. F8-F31 were
selected as the MVP 2 scope; camera is the current focus, and the original
order is not binding. Remaining candidates:

| Earlier order | Idea | Notes |
| --- | --- | --- |
| 5 | AI-assisted deck suggestions | Consider after manual deck building and import/export work; explain suggestions and flag cards the user does not own. |

### Backlog

| ID | Feature | Priority | Status | Depends on | Acceptance criterion / verification |
| --- | --- | --- | --- | --- | --- |
| F7 | Public release readiness | P2 | Blocked | F1; F2 for complete catalog data | Moved out of MVP 1 at the user's request; revisit at the very end. Verify publishing rights for catalog data and artwork separately; configure the GitHub Pages build/deploy if used, and verify the deployed app and public catalog. Hosting is recommended, not confirmed; publication permission and deployment are unverified. F7 does not block MVP 1 closure or MVP 2 planning. |

F7 investigation handoff (when revisited): verify or identify how to establish
permission to publish catalog data and artwork separately; do not assume either
is licensed, publish, or download/distribute artwork without authorization.
GitHub Pages is recommended, not confirmed; inspect `vite.config.ts`,
`package.json`, `public/catalog/one-piece.csv`, and `.github/` to report the
hosting setup. Separate rights, deployment configuration, and live
verification; identify safe preparation that does not publish restricted data.
Report evidence and blockers without configuring a remote or publishing.
No remote was configured when this item was moved to the backlog.
The GitHub Pages workflow builds `dist/` on pushes to `main` and on manual
runs. Only a manual run on `main` deploys, so a push does not publish the
catalog automatically. To deploy after verifying publishing rights, select
**GitHub Actions** under **Settings → Pages**, then run **GitHub Pages** from
the repository's **Actions** tab on `main`. The workflow does not enable Pages
or publish from this working copy. It uploads the public catalog and OCR
assets along with the app; no artwork is bundled by the workflow.

### Other ideas to revisit

| Idea | Notes |
| --- | --- |
| Template analysis and a feedback dataset | The user wants to improve the first template using data. MVP 1 implements saving the template locally but has no analytics. Consider voluntary examples or explicit opt-in collection later; define privacy, retention, and removal of identifying details before collecting anything. |
| Wanted-to-buy posts | A separate mode for buyers, not the meaning of selling a card that is not currently owned; no release commitment. |
| Marketplace | The user is considering it for the future but is unsure. Keep separate from generating social-media selling posts; no MVP 2 commitment. |
| Accounts and cloud sync | The user is considering private profiles with server-side inventory storage. An account identifies the owner and can sync their private inventory across devices; it does not make anything public. Consider if multi-device editing becomes important; define migration from local data and conflict handling first. Personal cloud-drive file sync and anonymous sync keys are alternatives, not decisions. |
| Android and iOS apps | Explore an installable PWA for both mobile platforms, or Capacitor to reuse the React app for Google Play and Apple's App Store. iOS builds require macOS/Xcode or a suitable cloud build service; store signing and review are separate. Separate native UIs would be a larger rewrite. Browser and packaged-app inventory storage would be separate unless migration or sync is added. No release is committed. |
| More games | One Piece is first; the model should accommodate `game` as a first-class field. |
| Live price tracking or market estimates | Separate from optional seller-entered prices in MVP 1; no provider or tracking scope is decided. |
| Fully automatic or unconfirmed bulk scanning | Later only; distinguish it from F8 single-card assistance and F13 assisted multi-card review, both of which require explicit printing confirmation. |
| Public profiles and collection sharing | Separate from private accounts and sync: these would let other people view a profile or shared collection. Explicitly outside MVP 1; no decision to add them later. |

## Project status

The React + TypeScript + Vite foundation and first MVP 1 slice are implemented.
MVP 1 is closed for local development. MVP 2 is closed for local development
after its scoped review; its features are still uncommitted on `mvp2-features`.
It covered camera-assisted
entry, manual deck building/import-export, catalog variant grouping with an
artwork gallery, direct scraper-extension refresh, and better selling-post
templates. MVP 3 is now the planning focus: shared search, results and tile
presentation, plus separate Catalog tools; implementation is not approved. There
is no backend or account system. The earlier `tcg-onepiece` project
remains a separate historical/data reference and has not been modified;
`deck-dominion-docks` is the primary frontend reference.

| Area | Current implementation |
| --- | --- |
| Public catalog | `public/catalog/one-piece.csv` is copied to the build as a static asset, not bundled in JavaScript. Its 3,031 top-level IDs expand to 5,256 distinct printings. When no saved catalog exists, the app automatically fetches and saves it in the browser. A saved catalog is reused on reload; **Refresh public catalog** explicitly fetches it again and preserves inventory and existing printing identities. The public source is labeled `public:one-piece.csv`. No deployment or permission to publish the data/images is implied or verified. |
| Local CSV import | Imports a scraper CSV or separate series files. Validates the whole file before applying it, merges with the existing catalog, and retains the previous catalog and inventory on failure. Expands embedded source variants and also supports one row per printing. Reimporting the same filename refreshes matching series while retaining other series. The scraper's current-page CSV is supported; its bulk JSON is not imported because it consolidates variants under base IDs. |
| Catalog browsing | Name/card ID search and set/variant filters operate on the full saved catalog. The grid initially shows 48 results, with **Show more cards** to load additional results; search and filters reset that limit. Card tiles show name, ID, set, variant, matching owned badges, an optional image with a placeholder fallback, **Details**, and a separate **Add**. Structured set data is displayed as readable names, not raw JSON. |
| Card details | Open from catalog or inventory tiles without adding anything. A centered desktop dialog (up to 800px wide) and full-screen mobile panel show larger artwork when available, known card/set/variant data, owned copies and tracked rows, and other catalog printings for the same game and card ID. The panel offers **Add to inventory** separately; **Close** stays visible while scrolling, and closing or pressing Escape restores focus without resetting search or filters. Direct card URLs are not implemented. |
| Printing selection | Catalog cards require confirmation of the exact printing or an explicit unknown choice. Source variants remain distinct; an image alone never establishes identity. Raw structured set data is preserved separately, and a matching variant/image can identify the relevant set. All 3,031 legacy top-level IDs and aliases for previously unknown/flat base entries are preserved; manual entries receive their own stable IDs. |
| Inventory | Add from the catalog or via manual entry in a centered desktop dialog (up to 640px) or full-screen mobile panel; **Close** and the primary action stay visible while scrolling. Manual entry continues in the same dialog. Closing, Escape, or saving restores focus to the opener without resetting browsing state; closing discards unsaved fields. Record positive quantity and optional language, condition, finish/variant, storage location, and notes. If the same printing and tracked details match an existing row, choose to increase it or create a separate row. Owned rows persist in IndexedDB, can be searched and filtered, and show total copies and distinct printings. Edit rows from inventory tiles or card details; removal requires explicit confirmation, and failed writes retain existing data. |
| Inventory backup/restore | Export inventory to versioned JSON and view the last export in **My Inventory**. Import validates the entire backup before displaying an add/unchanged/conflict/removal preview. Merge is the default; conflicts offer keep current, use imported, or edit manually without summing quantities. Replacement requires confirmation. Custom and explicitly unknown printing data is retained; catalog and post history are not part of this backup. |
| Selling posts | The **Selling posts** workspace selects multiple catalog cards whether owned or not, with independent positive quantities and optional seller-entered individual prices. Edit title, card fields, payment, shipping, notes, and the generated plain text before copying. The one editable default template is saved locally only on request; generated posts enter local history only through explicit **Save post**. View, reopen, copy, and delete saved posts without modifying inventory or catalog. The app does not publish or track outcomes. |
| UI and failures | Responsive navigation and filters (left sidebar on desktop, collapsible on mobile), accessible loading/empty/error states, and visible local-storage warnings. Failed public loads retain any saved catalog and offer retry or manual import; failed inventory writes are surfaced without claiming success. |
| MVP 2 workspaces | **Scan cards** in Catalog, Selling posts and Decks opens capture/upload and on-device OCR with explicit **One card** (default) and **Multiple cards** choices. **Decks** provides named lists, owned comparisons and versioned import/export; catalog tiles group variants within a set and details show a printing/artwork gallery. The scraper extension is available under **Import / refresh catalog**; selling posts include named templates and single-card/bundle presets. |

Direct card-detail URLs remain unimplemented and optional. The test fixture is
synthetic and represents source-style variant IDs without claiming to be
official data. No permission to publish the catalog data/images or deployment
is implied or verified.

### Next action and implementation handoff

- **Start next:** MVP 2 F8-F31 were reviewed and closed for local development;
  no scoped gaps were found. All remain Ready for review for Git integration:
  no commit, PR or merge has been made on `mvp2-features`. MVP 3 F32-F35 are
  scoped and Not started; F32 is recommended first, with F35 independently
  ready once the Catalog tools boundary is agreed. Implementation is not approved.
- **Ready in parallel:** F32 establishes the shared search behavior; F33 and
  F34 should coordinate their presentation contracts. F35 can be independent
  of those contracts after the Catalog tools boundary is agreed. F7 is in the
  backlog and is not an active planning workstream.
- **Planning lead / README owner:** this planning chat. F2 implementation
  lead: `Expand catalog printings` (`59478566-cb9e-4831-942b-82d59823a8b7`).
  MVP 2 implementation is approved; the current coordinator owns shared
  integration and review.
- **Assignment and reporting:** planning coordinates assignments and owns
  the README; implementation reports back. This chat does not automatically
  receive results from a separate implementation chat; relay its summary when
  it finishes. The implementation lead can own small work or delegate
  independent work when it can track and review results; no extra lead is
  needed merely to create a hierarchy.
- **Branch / worktree:** `main` is the baseline (`a2951f4` before F2); no
  remote is configured. Use feature branches and PRs for substantial future
  changes, then merge to `main`; small fixes and README-only updates may
  commit directly. F2 is the explicitly agreed direct-commit exception:
  `src/App.test.tsx`, `src/App.tsx`, `src/catalog.test.ts`, `src/catalog.ts`,
  `src/model.ts`, and `tests/inventory.spec.ts`. A remote is needed for
  GitHub PRs. MVP 2 implementation is uncommitted on `mvp2-features`.
- **Shared interfaces:** retain the `Printing` model, stable internal IDs
  (including existing owned IDs), inventory isolation, and the CSV import
  failure contract. No backend or accounts; do not expand MVP 1 scope.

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

Open question: when GitHub PRs are wanted, which remote should be configured?
This does not block MVP 2 planning.

### Local development and verification

- `npm install` — install dependencies.
- `npm run dev` — start Vite.
- `npm run lint` — ESLint.
- `npm run type-check` — TypeScript (no emit).
- `npm run build` — type-check and build to `dist/`.
- `npm test` — focused unit/component tests, including IndexedDB via fake-indexeddb.
- `npx playwright install chromium` — install the browser once if needed.
- `npm run test:browser` — real Chromium checks for catalog and inventory
  persistence, public CSV loading without refetch on reload, and mobile/desktop
  viewport behavior, including centered desktop details, full-screen mobile
  details, and persistent Close and inventory-entry actions when scrolling.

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

Catalog import expects `cardId` and/or `name`; it recognizes scraper fields
`cardset` and `image`, and optional `setId`, `sourceVariantId`/`variantId`,
and `variant`/`variantLabel`. The scraper's `variants` array in a CSV column
is expanded by the importer (F2); a row for each distinct printing is also
supported. The public CSV expands 3,031 top-level IDs to 5,256 distinct
printings, retaining existing identities and aliases without inferring a
printing from an image alone.
Multiple files add to the local catalog; a failed file leaves the previous
catalog and inventory unchanged. When no source variant is supplied, ambiguous
records are visibly unknown; an image is never the sole proof of a printing.
The inventory database is version 1 with independent `inventory` and `catalog`
object stores. Reimporting the same filename refreshes matching series while
retaining other series.

The inventory backup format is versioned JSON with `version`, `exportedAt`,
and `rows`; it contains owned rows and their printing data, not catalog data or
selling-post history. Restore validates the whole file before preview. Merge
is the default; conflicts offer keeping the current row, using the imported
row, or manually editing a resolution. Replacement is separate and requires
confirmation. The last successful inventory export is shown in the app; it
does not guarantee that the downloaded file is still available.

Selling posts use separate browser-local storage from inventory and catalog.
The editor's one default template supports `{{title}}`, `{{payment}}`,
`{{shipping}}`, `{{notes}}`, and a repeatable `{{#cards}}...{{/cards}}`
section containing `{{name}}`, `{{cardId}}`, `{{set}}`, `{{variant}}`,
`{{quantity}}`, and `{{price}}`. Generated and copied posts are not
automatically saved; only the explicit Save action creates local history.
