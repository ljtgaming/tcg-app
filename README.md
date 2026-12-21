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
| Manual entry | Add an entry when catalog data is missing or incorrect. Allow a custom name, card ID if known, set, variant, language, and notes. Keep custom entries visibly distinct from catalog matches. |
| Inventory | Add, edit, and remove copies; update quantity; record condition, language, finish/variant, storage location, and notes when relevant. Quantity must be a positive integer; removal must require confirmation. |
| Browse and filter | Show a list and card-detail view; search owned cards and filter by set, condition, language, variant, and location. Show total owned copies and distinct owned printings. Open card details from both catalog and inventory without adding anything; show card text, Trigger, and applicable stats when provided. |
| Social-media selling posts | Provide a small editor for Facebook groups: select multiple catalog cards, set quantities and optional individual seller-entered prices, generate formatted text, edit every field before copying, and copy it. Cards need not be owned; post quantities need not match inventory. Provide one editable, locally saved default template and an explicit Save action for generated posts in local history. Omit empty optional fields, including prices. Generating, editing, saving, or copying a post must not modify inventory; the app does not post on the user's behalf. |
| Scan-assisted entry | Deferred from MVP 1: camera/upload could later suggest a card ID or name; the user would confirm printing and quantity. |
| Storage | Use IndexedDB for inventory with automatic local persistence and a database schema version; no account. Make backup and restore available through export/import; warn that browser data can be cleared or evicted and show when data was last exported. Surface persistence failures. |
| Data portability | Export/import an inventory file (JSON) with a file-format version; validate imports before applying them, preview changes, and avoid silently overwriting existing inventory. Include enough printing information to preserve custom entries and unknown printings. |
| Usability | Mobile-first: large touch targets, fast card search, quick quantity editing, and minimal steps to add cards. Provide responsive card details and a denser desktop inventory view. Use clear labels, accessible controls, and loading, empty, and error states; show recovery instructions when a lookup or import fails. |

### MVP 1 feature tracker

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
| F1 | Foundation and responsive shell | P0 | In progress | - | React/TypeScript/Vite, local-only app, navigation and accessible recovery states. Lint, type-check and build passed; mobile/desktop browser checks passed. |
| F2 | Catalog search, import/refresh and exact printing selection | P0 | Done | F1 | Name/ID search, stable distinct printings and explicit unknown fallback; failed imports preserve saved catalog and inventory. Embedded variants expanded to 5,256 distinct printings from 3,031 top-level IDs; all 3,031 legacy IDs and aliases for previously unknown/flat base entries are preserved. 74 unit/component and 20 Chromium tests passed, including real public load/refresh; lint, type-check, build and `git diff --check` passed. Direct commit to `main` is the agreed completion point; no PR or merge is required. |
| F3 | Inventory and manual entry | P0 | Ready for review | F1; F2 for catalog-backed add | Positive quantities, manual/custom entries, edit/remove, duplicate choices and IndexedDB reload persistence; storage failures surface without stale success, preserve the draft and leave stored data unchanged. Lint, type-check, build, 76 unit/component tests (including two feedback regressions), 20 Chromium tests and `git diff --check` passed. Small feedback fix committed directly to `main`. |
| F4 | Inventory browsing, filters and card details | P0 | Ready for review | F2, F3 | Owned search and set/condition/language/variant/location filters; detail from catalog or inventory, known text/Trigger/stats, and no implicit add. Owned rows match either their source variant or tracked finish without changing printing identity. Lint, type-check, build, 77 unit/component tests (including the filter regression), 20 Chromium tests and `git diff --check` passed. Small filter fix committed directly to `main`. |
| F5 | Inventory backup and restore | P0 | Ready for review | F3 | Versioned JSON, full validation, preview/conflict handling, confirmed replacement, custom/unknown preservation, last export and recovery guidance. Public-catalog `legacyIds` survive export, merge, replacement and manual conflict resolution; invalid aliases fail before preview. Lint, type-check, build, 80 unit/component tests, 21 Chromium tests and `git diff --check` passed. Small alias fix committed directly to `main`. |
| F6 | Independent selling-post editor and local history | P0 | In progress | F1; F2 for catalog selection | Owned/unowned cards, independent quantities, optional prices, editable template/text, explicit save/history, and no inventory/catalog mutation. Unit/component and browser checks passed. |
| F7 | Public release readiness | P0 | Blocked | F1; F2 for complete catalog data | Verify publishing rights for catalog data and artwork; configure the GitHub Pages build/deploy if used, and verify the deployed app and public catalog. Hosting is recommended, not confirmed; publication permission and deployment are unverified. |

F2 is `Done` under the direct-commit exception; F3-F5 are `Ready for
review`. F6 is implemented and retains its existing status pending separate
review. F7 is blocked for public publication by unverified permission and
deployment, not for local MVP work. No MVP 2 ideas are promoted here.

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
entry on its own. No photo needs to leave the device; if a remote
recognition service is ever considered, it requires an explicit privacy and
cost decision. Barcode or QR scanning is not a substitute for identifying card
printings.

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
Current priority: **10 - MVP 1 implementation (core workflows implemented)**.
Inventory editing, backup/restore, and selling posts are implemented; verify
publishing permission and deployment separately before releasing public data.
F2 expanded the public CSV's embedded printings without guessing identities;
the implementation is verified and uses direct commit to `main` as its
completion point. F7 is the next workstream; see the MVP 1 feature tracker
and the handoff below.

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
| 10 | MVP 1 implementation | In progress | The foundation and first catalog/inventory slice are implemented, including automatic public CSV loading when no saved catalog exists, explicit refresh in a collapsible section, responsive filters below search on mobile, and card details from catalog and inventory. Details also show supplied card text, Trigger, and applicable stats, with text ahead of artwork on mobile. Full inventory editing and confirmed removal, backup/restore, and the independent selling-post editor/template/history are implemented. Publishing permission and deployment remain separate verification work. |
| 11 | Embedded public catalog variants | Decided | F2 is implemented and verified: 3,031 top-level IDs expand to 5,256 distinct printings; all 3,031 legacy top-level IDs and aliases for previously unknown/flat base entries are preserved. Base/parallel/reprint identities and distinct source set relationships are preserved; image-only data is never a printing identity. Refresh and failed imports preserve saved catalogs and inventory; owned and explicitly unknown rows are not mutated. Direct commit to `main` is the completion point; no public deployment or publishing permission is implied. |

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
- Fully automatic or bulk scanning, public profiles, and collection sharing.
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
order below is a proposal, not an agreed roadmap. MVP 1 decisions remain in
the discussion table above; do not treat an idea here as included in MVP 1.

### Proposed MVP 2 priorities

| Order | Idea | Notes |
| --- | --- | --- |
| 1 | Deck building and deck import/export | The user expressed interest. Start with manual deck building, import/export, and showing which cards the user already owns. |
| 2 | Direct scraper-extension catalog refresh | Let the app request a refresh from the extension on desktop; keep CSV import as a fallback. The standalone scraper's active-tab fix is separate work, not a requirement to enable this integration. |
| 3 | Camera-assisted entry | Suggest a card ID or name, then require the user to confirm the exact printing and quantity. Do not silently add ambiguous matches. |
| 4 | Better selling-post templates | Consider additional formatting or named templates after seeing how the single editable MVP 1 template is used. |
| 5 | AI-assisted deck suggestions | Consider after manual deck building and import/export work; explain suggestions and flag cards the user does not own. |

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
| Fully automatic or bulk scanning | Later only; distinguish it from assisted scanning and preserve printing confirmation. |
| Public profiles and collection sharing | Separate from private accounts and sync: these would let other people view a profile or shared collection. Explicitly outside MVP 1; no decision to add them later. |

## Project status

The React + TypeScript + Vite foundation and first MVP 1 slice are implemented.
There is no backend or account system. The earlier `tcg-onepiece` project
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

Direct card-detail URLs remain unimplemented and optional. The test fixture is
synthetic and represents source-style variant IDs without claiming to be
official data. No permission to publish the catalog data/images or deployment
is implied or verified.

### Next action and implementation handoff

- **Start next:** F6, review selling-post editor and local history. F3-F5
  are `Ready for review`; their small fixes were verified and committed
  directly to `main`. F6 is already implemented: verify the README criteria
  and report gaps rather than rebuilding it. F7 remains separate public
  release work.
- **Ready in parallel:** F7 rights/hosting investigation can proceed as a
  separate workstream from any further local review; only publishing the data
  and artwork depends on permission. Do not assign concurrent edits to the
  public CSV or catalog publishing setup; coordinate shared areas first.
- **Planning lead / README owner:** this planning chat. F2 implementation
  lead: `Expand catalog printings` (`59478566-cb9e-4831-942b-82d59823a8b7`).
  No F6 or F7 lead is assigned; F6 can be reviewed here without a new chat.
  A fresh lead is reasonable for F7 rights/hosting investigation.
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
  GitHub PRs.
- **Shared interfaces:** retain the `Printing` model, stable internal IDs
  (including existing owned IDs), inventory isolation, and the CSV import
  failure contract. No backend or accounts; do not expand MVP 1 scope.

Ready-to-paste prompt for F6 (review only):

> Review MVP 1 F6 (selling-post editor and local history) against `README.md`
> in `tcg-app`. It is already implemented; do not rebuild it. F1 and F2
> are implemented; F6 depends on F2 for catalog selection. Verify selection
> of multiple owned/unowned catalog cards, independent positive quantities,
> optional individual prices, editable title/card fields/payment/shipping/notes
> and generated plain text before copying; empty optional fields and labels
> must be omitted. Verify the one editable locally saved default template and
> explicit Save/history: view, reopen, copy and delete saved posts; generation
> and copying must not auto-save or imply publication. Verify that all post
> actions leave inventory and catalog unchanged, persistence/copy failures are
> surfaced, and narrow-mobile/desktop usability is preserved. Inspect
> `src/selling-posts.ts`, `src/SellingPosts.tsx`, their tests and
> `tests/mvp-slices.spec.ts`; run the relevant tests and report what passed,
> any gaps and whether F6 is Ready for review. Do not edit the README; report
> back to planning.

Ready-to-paste handoff for F7 (investigation only):

> Read `README.md` in `tcg-app`. Investigate MVP 1 F7 public release readiness;
> F2 is implemented and verified, using a direct commit to `main` as its
> completion point; no remote is configured. Verify permission to publish the
> catalog data and artwork separately; do not assume either is licensed, do not publish, and
> do not download or distribute artwork without authorization. GitHub Pages
> is recommended, not confirmed; inspect `vite.config.ts`, `package.json`,
> `public/catalog/one-piece.csv`, and `.github/`, and report what hosting
> setup is present or missing. Separate rights, deployment configuration,
> and live verification; report evidence, blockers and the next action
> without changing the README or publishing. No backend/accounts or MVP 2.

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

Open question: when GitHub PRs are wanted, which remote should be configured?
F7 investigation does not need to wait for that decision.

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
