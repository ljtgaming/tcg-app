# MVP 2 archive

[Active README](../README.md) | [Documentation index](./README.md)

MVP 2 is closed and merged into `main` through PR #1 (`4e4a042`). Original
scope, planning notes and verification are retained below; current work is in
the active README.

## MVP 2 scope (closed; merged to main)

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
F29-F31. The user requested closure after reviewing for gaps; no scoped gaps
were found. F8-F31 are **Done**: MVP 2 was merged into `main` through GitHub
PR #1, merge commit `4e4a042`. This does not imply public deployment; F7
remains a separate public-release backlog item, and the GitHub Pages extension
origin is still unverified. The earlier deck-first order was only a proposal;
MVP 3 is now the planning focus.
Keep the current React/TypeScript/Vite app and no backend or accounts; do not
add AI suggestions or other unselected ideas without a separate decision.

| ID | Feature | Priority | Status | Depends on | Acceptance criterion / verification |
| --- | --- | --- | --- | --- | --- |
| F8 | Camera-assisted entry | P0 | Done | F2, F3 | Capture or upload one card; show recognition progress and possible catalog matches; the user confirms the exact printing or explicitly marks it unknown, enters a positive quantity, and saves through inventory. Recognition runs on-device; photos must not leave the device. Focused bottom-right ID crops and Japanese OCR (when the catalog supplies Japanese names) improve recognition; the bundled catalog currently has no Japanese names. Failed, ambiguous, or canceled recognition must not add inventory; manual fallback and retry remain available. Real Chromium OCR recognized a generated card ID and the user-reported photo as OP18-051, with no external requests in the generated test; mobile and desktop checks passed. |
| F9 | Manual deck building and import/export | P0 | Done | F2, F3 | Manually create/edit a deck, select catalog cards and quantities, and show which cards the user owns. Export and import deck data; preserve existing decks on invalid import. Deck operations must not change inventory. Decks use browser-local IndexedDB and versioned JSON; free-form deck lists do not enforce game rules. Card/quantity editing, ownership, invalid import, and reload are tested. |
| F10 | Catalog variant grouping and artwork gallery | P0 | Done | F2, F3, F4 | Show one catalog tile per base card within a set; group known source variants visually without merging printing records or inventory. Detail shows an artwork gallery and source labels, lets the user select each exact printing and see its owned quantity, and keeps a separate Add action. Variant-specific shortcuts are not shown on catalog tiles; variants are selected in details. Keep different sets clearly separate, preserve unknowns, and label images without source printing identity as artwork only. |
| F11 | Direct scraper-extension catalog refresh | P0 | Done | F2 | Desktop users can explicitly request a catalog refresh from the installed extension; CSV import remains a fallback. The extension explicitly allows local development origins and the recommended GitHub Pages origin. Existing catalog and inventory survive failure. App tests and extension tests passed; real Chromium extension messaging and a live refresh fetched 66 series / 5,256 distinct cards. GitHub Pages origin remains unverified. |
| F12 | Better selling-post templates | P0 | Done | F6 | Save named templates for common situations (single-card sales and bundles), select and edit them, and preserve the existing single default template and migration behavior. Explicit saving, local history and inventory/catalog isolation remain unchanged. Named-template CRUD, presets, persistent selection and migration are tested. |
| F13 | Assisted multi-card photo review | P0 | Done | F8; F2, F3 | Capture or upload one image containing multiple cards; identify separate card regions when possible and show a review list with suggested matches, editable quantities and ambiguous/failed items. Repeated copies of the same printing can be counted or adjusted; exact printing must be confirmed or explicitly marked unknown before saving. Nothing is added automatically; the user explicitly confirms reviewed inventory changes, post-draft additions or deck selections. Photos stay on-device. Reusable review data supports selling posts and deck building without coupling it to inventory. |
| F14 | Photo language detection and language lookup (EN / JP) | P0 | Done | F8; F3 | Suggest the physical card's language from photo evidence (for example English or Japanese), show the suggestion in the inventory-entry flow, and let the user confirm or correct it. Use a consistent optional lookup in manual entry, inventory add/edit and filters: Not specified, English (EN), and Japanese (JP). Preserve existing free-text values and treat aliases such as English/EN and Japanese/JP together in filtering without silently changing saved data. Ambiguous or unsupported evidence remains unknown; do not infer it from catalog text language, the OCR model used, or artwork alone. |
| F15 | Manual-entry catalog lookup and printing picklists | P0 | Done | F2, F3; F10 for shared gallery patterns | Let the user enter Card name or Card ID and suggest catalog matches; fill the counterpart only when unambiguous, otherwise show choices. Set picklist and variant picklist depend on the selected card/set and preserve source distinctions; show variant thumbnails with readable labels and placeholders when unavailable. Keep manual fallback when no match or data is missing, including a name without a known ID. Never infer a printing from artwork alone, auto-add inventory, or edit the catalog. |
| F16 | Selling-post OCR card selection | P0 | Done | F6, F8; F13 for multi-card review | Reuse single-card on-device OCR in Selling posts as an alternative to catalog search. Also reuse F13 multi-card review: show suggested printings, editable quantities (including repeated copies) and optional per-card prices before adding to the draft, allow correcting/removing unclear matches, and require confirmation before adding cards to the post draft. Blank scanned prices preserve existing draft prices; conflicting non-empty prices are surfaced without applying changes. Keep search/manual selection as fallback. Cards may be unowned; post quantities and prices remain independent. Scanning, selecting, generating, copying and saving a post must never mutate inventory or catalog or publish automatically. |
| F17 | Shared catalog/post card picker and shortcut | P0 | Done | F2, F6; F10/F16 for shared artwork/OCR when available | Share card search and exact-printing selection between Catalog and Selling posts, including name/ID search, set/variant choices and artwork; reuse OCR when available. Add an explicit **Add to selling post** action in catalog card details, separate from **Add to inventory**; it is not shown on catalog tiles. It only adds a selected printing to a post draft; it never mutates inventory/catalog, saves history, or publishes. Keep unowned cards valid and post quantities independent. |
| F18 | Deck-building OCR selection (single and bulk) | P0 | Done | F8, F9; F13 for bulk | Reuse single-card F8 OCR in Decks and F13 bulk review. Show suggested printings, editable deck quantities, and owned-versus-needed copies before adding; review quantities include copies already in the current deck, and ownership updates as quantities change. Let users correct unclear matches and explicitly confirm deck additions. Unowned cards remain valid; scanning must not mutate inventory or catalog. Keep manual search as fallback. |
| F19 | Set-aware card-detail artwork/printing gallery | P0 | Done | F10; F2, F3 | Replace the separate **Other printings** list with one highlighted **Artwork & variants** section grouped by set name, including same-set variants and cross-set reprints for the same card ID. Show readable variant labels, artwork or placeholders, and a visible **Selected** marker; preserve catalog set/variant order without moving the selected item to the top, stable printing IDs and ownership. Do not infer a printing from artwork. This refines F10, which is also Done. |
| F20 | Shared UI primitives | P0 | Done | F3, F6, F9, F10, F15, F17 | Reuse artwork rendering/fallbacks (including official-image links), a positive-integer quantity input/error display, and a printing summary (name, ID, set, variant) across relevant screens. Keep selling-post, inventory and deck data separate; do not merge their editors or quantities. Preserve accessibility, unknown versus absent values, CDN/official artwork behavior, and existing tests. Dialog, CardPicker and LanguageSelect are already shared and should not be duplicated. |
| F21 | Read-only set/variant labels for selected printings | P0 | Done | F3, F6, F15, F16, F20 | For catalog-backed selections in manual entry and Selling posts, show Set and Variant as read-only labels with a **Change printing** action instead of free-text fields. Keep editable set/variant fields for custom/unknown manual entries when catalog data is missing. Selling-post generated text remains editable before copying, so set/variant wording can still be changed without mutating printing identity. Verify known selections, custom fallback, changing printing, and generated-text editing. |
| F22 | Selling-post scanner panel parity | P0 | Done | F16, F17; F8 for scan controls | Make Selling-post scanning use the same panel pattern as Catalog's **Explore the catalog**: prominent search, single/multi-card scan controls, matching card results, and exact-printing selection. The post-specific action adds only to the draft; keep the post editor separate and preserve manual search fallback. Verify mobile/desktop layout, scan/search switching, exact selection, and no inventory/catalog mutation or publication. |
| F23 | Selling-post search-first and selected-card UX | P0 | Done | F6, F16, F17, F21, F22 | Do not show all catalog cards by default in Selling posts; show results only after search input, with single/bulk scanning and no redundant Browse Catalog link (the Catalog tab already exists). Keep selected cards visible with card name and ID, set/variant, quantity and optional price in the summary, and keep errors visible. The original collapsible rows and Expand/Collapse all controls were superseded by F30's compact summaries and Edit dialog; the confirmed Remove all action still clears only selected draft cards, not title/payment/shipping/notes/history/inventory/catalog. Verify empty search, editing, error visibility, and destructive-action confirmation. |
| F24 | Fix selling-post New post reset regression | P0 | Done | F6, F12 | New post must clear the current draft and generated/manual output, reset to the saved template selection, and leave saved history untouched. Reproduction: generate a post, then click New post; the old generated text can reappear because template selection regenerates from the previous draft state. Verify generated and manually edited output, saved history preservation, and no publication. |
| F25 | Selling-post search-result card details | P0 | Done | F6, F17, F19 | Clicking a Selling-post search result opens the shared card-detail view without adding anything. Show exact set/variant, artwork and known card reference data; offer an explicit **Add to selling post** action that adds only to the current draft. Preserve draft fields, search, focus and scroll; unowned cards remain valid. Verify mobile/desktop details, focus restoration, and no inventory/catalog/history mutation or publication. |
| F26 | Icon-first navigation | P0 | Done | F1 | Keep icon + label on desktop; use icon-first navigation on narrow mobile with the active tab label visible. Use grid for Catalog, archive box for My Inventory, megaphone for Selling posts, and stacked cards for Decks. Preserve accessible names, 44px targets, visible keyboard focus and an active indicator not based only on color. Verify narrow/desktop layouts and navigation semantics. |
| F27 | Unified scan entry | P0 | Done | F8, F13, F16, F18, F22 | Replace separate scan entry buttons with one **Scan cards** action, starting with Selling posts and keeping Catalog and Decks consistent wherever both modes are available. Inside the scanner, offer **One card** (default) and **Multiple cards** as explicit choices; do not claim to auto-detect how many cards are in a photo. Keep capture/upload, single-card exact-printing confirmation, multi-card assisted review and editable quantities, manual fallback, and the existing inventory/post/deck isolation. Show only **Cancel** beside/below progress while recognition runs; once it stops, show **Cancel review** when review is available. Show **Confirm reviewed cards** only when recognition has produced review rows, without adding anything automatically. Mode switching, cancellation and focus, mobile/desktop layout, and no implicit additions are covered by component/browser checks. |
| F28 | Scanner photo actions and manual fallback | P0 | Done | F8, F13, F16, F18, F27 | Keep only **Take a photo** (mobile only) and **Upload an image** (mobile and desktop) as the scanner's initial photo actions in both modes, across Catalog, Selling posts and Decks; remove the initial **Enter manually** and **Add card manually** actions. If recognition fails or is ambiguous, show a short prompt pointing to the existing manual option outside the scanner rather than another scanner button: **Manual entry** in Catalog, search in Selling posts, and search in Decks. Keep retry and the existing recognition/review actions. In **Multiple cards**, retain manual correction of unclear review rows and allow adding a missed card manually only after a photo has produced a match; this is distinct from entering a card instead of scanning. Preserve exact-printing confirmation, explicit unknowns, editable quantities, on-device recognition and inventory/post/deck isolation. Verify mobile/desktop action visibility, failed and ambiguous recognition, and manual correction without implicit additions. |
| F29 | Scanner tab isolation | P0 | Done | F8, F16, F18, F27 | Leaving a tab closes its scanner and cancels active recognition; returning starts closed. Keep the selling-post draft, fields, selected cards and history intact while switching tabs. At most one scanner upload input is mounted in the DOM, and only the active tab's scanner is accessible. Verify Catalog ↔ Selling posts and deck navigation, draft preservation and cancellation. |
| F30 | Selling-post card Edit dialog | P0 | Done | F6, F20, F21, F23 | Supersede F23's inline collapsible rows and Expand/Collapse all controls with compact selected-card summaries and an **Edit** button. Use a prefilled, accessible shared dialog shell and quantity primitive; keep selling-post fields and save behavior separate from inventory/manual entry. Show known Set/Variant as read-only labels with Change printing, preserve editable custom/unknown values, and keep quantity/price, summary errors, Remove and confirmed Remove all. Save changes applies only to the draft; invalid quantities remain visible and generation/history still reject them. Cancel discards unsaved dialog edits, Close/Escape restores focus, and history is still explicit. |
| F31 | Catalog inventory action icon | P0 | Done | F1, F3, F26 | Use the existing archive-box inventory icon alongside **Add to inventory** on catalog tiles and in card details, keeping the visible label and accessible name. Manual entry and selling-post actions remain separate. Verify icon and action behavior on mobile and desktop. |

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
MVP 2 was merged from `mvp2-features` into `main` through PR #1 (`4e4a042`).
The external scraper extension was updated separately for F11 and must be
reloaded in Chrome.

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

