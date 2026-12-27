# TCG Inventory

A personal trading card game inventory app. The first release is for One Piece
Card Game; it should be straightforward to add other games later. The app is a
responsive web app for desktop and mobile browsers.

## Goal

Answer these questions reliably: **What do I own? How many copies do I have?
Which printings and artwork do I own? Where are they?**

Inventory is the core. Social-media selling posts, with optional
seller-entered prices and explicitly saved local history, are part of MVP 1.
Facebook groups are the primary formatting target, not an integration.
Assisted scanning and manual deck building were added in MVP 2; live price
tracking, a marketplace, public profiles, and game rules are not part of
these releases.

## Documentation and release status

This README is the active project index and handoff. For completed work,
original requirements, and historical decisions, see:

- [MVP 1 archive](docs/mvp-1.md): F1-F6, original acceptance criteria,
  development plan and verification; closed for local development.
- [MVP 2 archive](docs/mvp-2.md): F8-F31 and planning notes; closed and
  merged into `main` through PR #1 (`4e4a042`).
- [Discussion archive](docs/discussion-log.md): full historical log;
  recent entries remain below.
- [Documentation index](docs/README.md): links to all archives.

`P0` = MVP-essential; `P1` = important after MVP; `P2` = later or optional.
`Not started` / `In progress` / `Blocked` / `Ready for review` / `Done` are
feature statuses. `Ready for review` means implementation and relevant checks
are complete; review or merging is pending. `Done` means implemented, verified,
and merged into the agreed branch, or accepted at an explicitly agreed
completion point. The baseline is `main`; `origin` is
`https://github.com/ljtgaming/tcg-app.git`. Use feature branches and PRs for
substantial changes; small fixes and README-only updates may commit directly.
F2 used an explicit direct-commit exception. At the 2026-12-26 inspection,
the checkout was `main`, clean, and at `332da49` (`chore: partial mvp 3`),
the same commit as the local `origin/main` reference (no local divergence).
MVP 3 source changes are committed on `main`: `a47e0e9` (`chore: init mvp 3`)
and `332da49`. The later feature branch has `0946a58` (F38-F47) and `f6a7791`
(F48 and the F47 collapsed default); F49 is uncommitted. No MVP 3 feature PR
or merge is verified; these commits do not establish a reviewed or closed
release. These are local Git observations, not
a claim about live remote state or deployment. `Released` is tracked
separately from `Done`; no MVP 3 release target or user-availability evidence
is recorded.

### Planning and implementation workflow

- The active planning session owns this README; it is the single source of
  truth for current scope, decisions and handoff. The user owns priorities,
  scope changes and significant product or technical decisions.
- Keep new MVP work traceable by feature ID, priority, status, dependencies,
  acceptance criteria and verification. Proposed work is not approved merely
  because it is documented; an implementation request is separate from a
  documentation-only approval.
- `Ready for review` means implemented and relevant checks complete, not
  accepted or merged. `Done` requires verification and the agreed completion
  point (normally merge to `main`); `Released` requires separate evidence of
  user availability. Record passed, failed, skipped and unavailable checks
  distinctly; implementation reports do not replace planning review.
- Keep independent work separate and identify shared interfaces before
  assigning it. Implementation reports files changed, checks and outcomes,
  merge status, unresolved issues and deviations; planning updates the tracker
  and recommends the next action. A separate chat does not automatically
  deliver results to this session.

## MVP 3 scope (planning)

MVP 3 focuses on consistent search and result presentation across Catalog,
My Inventory, Selling posts and Decks. Keep the current React/TypeScript/Vite
stack and browser-local boundaries; this is UI reuse, not a new domain or
backend. F32-F37 are implemented and **Ready for review** after the user
approved continued MVP 3 development. F32 establishes the shared search
contract; F33/F34 share presentation, while F35 keeps Catalog tools separate.
F36 is optional P1 polish and does not block the P0 release. F37 is the
approved Catalog-only scan workflow and is Ready for review. **MVP 3 scope is
still open:** the user wants to add more items. The catalog-only variant
decision below is agreed; F38-F40 are P0. F39 removes redundant confirmation
for explicitly selected known variants in Manual entry, including Catalog
single-card scans. F40 makes a loaded catalog authoritative for Manual entry.
F41 combines Manual entry and saving on one page; F42 removes Condition
everywhere and deletes legacy stored values. F43-F49 add scan/UI consistency,
inventory grouping, mobile Catalog browsing, and set/artwork selection; F43-F48
are committed on the feature branch and F49 remains uncommitted.
These are not final release boundaries; no merge or
closure is implied. The current checks were recorded as passing; Ready for
review does not mean merged or Done.

| ID | Feature | Priority | Status | Depends on | Acceptance criterion / verification |
| --- | --- | --- | --- | --- | --- |
| F32 | Shared search field and empty-query behavior | P0 | Ready for review | F4, F17, F20, F23 | Shared field (label, icon, input and clear action) across **Explore the catalog**, **Search your collection**, **Select catalog cards** and **Add catalog cards**. Keeps each tab's label, placeholder and focus; clearing returns focus to the field. With an empty query, Catalog and Inventory retain defaults; Selling posts and Decks wait for a nonblank search. Catalog/Inventory filters and post/deck isolation are unchanged. Verified empty, whitespace, matching, no-match and clear behavior across surfaces, including draft preservation. |
| F33 | Reusable results section | P0 | Ready for review | F20, F32 | Shared section shell, heading, count, loading/empty/error states and optional Show more; each screen provides its own data and guidance. Inventory retains rows/copies/distinct-printing counts; selected post cards remain separate from search. Verified empty/no-match, result counts, pagination and mobile/desktop layout without changing domain data. |
| F34 | Reusable card tile with context actions | P0 | Ready for review | F10, F17, F20, F30, F33 | Shared artwork and printing presentation, with actions supplied by each screen. Catalog: plus-only Add to inventory is a separate 44px button inset 8px from the artwork's bottom/right; it has an accessible inventory name, tooltip and visible focus without obstructing the fallback/source link. Card details retain the full Add to inventory action. Catalog and single-row Inventory tiles open details from artwork or anywhere on the card without a visible Details button; grouped Inventory tiles use the title header and individual artwork/row details instead (F47). Accessible names and focus restoration are preserved. Inventory: Edit and Remove; Selling-post search: Details and Select/Selected; Deck search: Add/Selected, without a Details action. Add to selling post remains in card details, not catalog tiles; selected-post cards edit directly inline, start expanded and retain a separate, quieter 44px-minimum Remove action at the top right of the heading. No separate selected-card Edit, summary or Save action is shown; that supersedes F30's dialog for selected cards. The detail gallery highlights only the selected artwork, without gallery hints. Verified exact printing, accessible actions, focus restoration and module isolation. |
| F35 | Separate Catalog tools section | P0 | Ready for review | F8, F11, F27, F29 | **Scan cards** and **Import / refresh catalog** are separate from Explore the catalog and vertically ordered: search, collapsible Scan cards with a scan icon, then collapsible Import / refresh catalog. CSV import, extension refresh, recovery guidance and automatic opening when no catalog is saved or a refresh fails are preserved. The tools include a downloadable reference CSV with fictional, importable examples; it is not automatically imported. Catalog single-card scan groups matching artwork by base card ID/name; selecting a base opens Manual entry with name, ID and optional detected language prefilled. The Set field itself lists available sets for that card ID; artwork choices are directly below the Artwork field. Set/artwork are prefilled only when unambiguous; otherwise the user chooses exact artwork there. Nothing is added automatically. Selling posts reuse the same collapsible scan control and grouped base results; each possible-match card is independently collapsible and expands to inline Set/Artwork, quantity, language and optional price choices, with only one open at a time. The match toggle closes it; standalone search remains available above. A single-card scan defaults to quantity 1 and Japanese (JP), with editable language and optional price; the user explicitly chooses artwork, then **Add to draft**. Unknown remains available in bulk scan and editable custom printing details for cards absent from the catalog, not in the single-card scan picker. Existing cards and other modules are not mutated. Deck scan selection stays in its own surface and retains exact-printing choices. Printing confirmation behavior is unchanged pending discussion. Verified mobile/desktop layout, focus and failed refresh preservation. |
| F36 | Compact mobile navigation and collapsible utilities | P1 | Ready for review | F26, F31, F32-F35 | Optional MVP 3 UI polish: mobile navigation is sticky at the top and icon-only, with accessible names, native titles and a non-color active indicator; desktop keeps icons and labels. At 700px and below, the four 44px targets are right-aligned 16px from the viewport edge, with 8px gaps; the brand icon remains visible, and brand text is shown from 481px upward. The shared browser-local warning and Inventory backup/restore are collapsible; the warning heading remains visible, and Catalog has no backup shortcut. Import failures and previews automatically open backup; closing preserves the draft. The P0 tile and Catalog-tool refinements are tracked under F34/F35. |
| F37 | Catalog single-card scan evidence and direct printing selection | P0 | Ready for review | F8, F15, F35 | Catalog only: selecting any matched base card opens Manual entry directly, including ambiguous variants. No match and OCR errors offer retry and manual entry directly in the scanner, without an intermediate review screen. Keep the local photo, match evidence and expandable recognized text available in Manual entry and quantity entry. Distinguish suggested variants from explicitly selected variants; F39 removes a second confirmation only for explicit known-variant choices. Closing restores focus without adding inventory. Bulk review and Selling posts/Decks are unchanged; OCR variant feasibility is separate. |
| F38 | Catalog-only variant fallback in inventory entry and scanning | P0 | Ready for review | F8, F15, F35, F37 | For a catalog-backed card, inventory entry and Catalog single-card scanning show only listed options: offer a base only when supplied, otherwise show only available variants. A known card without an exact choice cannot continue as an invented custom/unknown printing. F40 restricts entirely absent cards when a catalog is loaded. Keep existing inventory and stable IDs; F39 refines confirmation for explicit choices, while bulk scanning is unchanged. Verified base-present and base-absent choices, blocked ambiguous continuation, explicit base selection/persistence, and no catalog mutation in unit/component and mobile/desktop Chromium tests. |
| F39 | Use explicit Manual-entry printing selection as confirmation | P0 | Ready for review | F15, F37, F38 | Explicitly selecting a listed known variant (including Standard) in Manual entry, also after a Catalog single-card scan, counts as confirmation. F40 removes Mark printing as unknown from Manual entry; F41 supersedes the separate quantity screen and uses Save as the Manual-entry action for suggestions too. F46 also removes redundant confirmation for known direct Catalog Add choices; bulk review remains unchanged. Verified explicit selection, suggestion-only, missing variant and mobile/desktop persistence. |
| F40 | Loaded catalog is authoritative for Manual entry | P0 | Ready for review | F15, F37-F39 | Once the browser has a catalog with printings, Manual entry and Catalog single-card scan can add only cards found in that catalog; no manual set/variant fields or absent-card creation are offered. Show refresh/import guidance, and block saving a missing card or mismatched ID. When no catalog is loaded, preserve inventory-only manual entry. Existing custom/unknown inventory is preserved; direct Catalog Add and bulk review are unchanged. Manual-derived Add has no Mark printing as unknown action. Verified loaded/empty catalog, scan no-match, existing inventory preservation, and mobile/desktop behavior. |
| F41 | One-page Manual entry with Save as confirmation | P0 | Ready for review | F15, F37-F40 | Manual entry shows lookup, scan evidence, language, quantity, finish/treatment, location, notes and duplicate choices together; Save to inventory is the only action that persists. The standalone action is in My Inventory only; Catalog scan retains its contextual Manual entry from scan action. No separate quantity screen or printing confirmation is shown in Manual entry, including scan suggestions. Ambiguous catalog choices still require a listed selection; a listed record with missing variant data is not silently marked exact. Add from Catalog tiles or card details (including My Inventory) also exposes optional Language for the new row; this supersedes the earlier direct-Catalog-Add omission. Bulk review is unchanged. Verified one-page save, cancellation, failed writes and mobile/desktop persistence. |
| F42 | Remove Condition globally and delete stored values | P0 | Ready for review | F3-F5 | Remove Condition from inventory add/edit, card details/tiles, filters, tracked-detail matching and backup editing/export. IndexedDB version 2 deletes the legacy field without deleting or merging inventory rows; imports accept old backups and strip the field. Preserve all other data and row identities, including existing custom/unknown records. Verified migration, export/import and UI removal. |
| F43 | Consistent scan controls across workspaces | P0 | Ready for review | F8, F27, F35 | Use the same bold scan icon/label, disclosure indicator, spacing and focus styling in Catalog, Selling posts and Decks. Preserve destination-specific scan actions and results. Verified computed styling and disclosure behavior across all three workspaces on mobile and desktop. |
| F44 | Uniform Catalog tile heights and two-line names | P0 | Ready for review | F10, F34 | Catalog cards use a shared minimum height and stretch within rows; grouped and single-printing cards align. Long names clamp to two lines with an ellipsis, retain full accessible text and title, and remain fully visible in details. No More/Less control is added. Inventory, Selling posts and Decks tiles are unchanged. Verified at 320px, 375px and 1280px. |
| F45 | Temporary inventory-save toast | P1 | Ready for review | F3, F41 | Successful inventory writes show a floating, non-blocking toast for about four seconds, without stealing focus or shifting layout. A new save restarts it; a new inventory action clears it. Catalog/import and post feedback and failure messages stay separate; failed inventory writes never show success. Verified auto-dismissal, restart, failure isolation and focus. |
| F46 | Direct Catalog Add without redundant printing confirmation | P0 | Ready for review | F2, F10, F34, F39 | A tile with one known catalog printing saves directly from Add. Grouped tile plus opens Add with explicit artwork choices, without opening details or silently choosing the representative; choosing known artwork then saves without a second confirmation. Card-details Add also asks when a grouped printing has not been explicitly selected in the gallery. Keep confirmation/unknown only for source records not known to establish exact artwork, and preserve bulk scan confirmation. |
| F47 | Group owned artwork across sets | P0 | Ready for review | F3, F4, F34 | Presentation-only grouping for known catalog-backed inventory with the same game and card ID, across sets. Grouped tiles show a title/ID header and total copies without a representative image; the title opens details and the collapsed-by-default Owned artwork disclosure reveals a Catalog-style artwork grid for the owned rows. Each row keeps its own artwork, set, quantity, language and location; a compact language badge is top-left when supplied and an icon-only, accessible Remove action is top-right, with confirmation. Minus/quantity/plus controls sit directly below the artwork in place of the artwork title, align across a row, and adjust only that row; minus is disabled at one and last-copy removal remains confirmed through trash. The artwork title remains in details and available to keyboard focus. The trash visual is smaller while retaining its 44px tap target. Grouped rows are edited through artwork details; single-row tiles retain direct Edit. Unknown/custom rows remain separate. Search/filter and counts still reflect rows, not groups. Verify grouping, filtering, row actions, focus and mobile/desktop layouts. |
| F48 | Mobile Catalog artwork grid and pagination | P0 | Ready for review | F1, F4, F34, F44 | At 360–700px use three columns; 320px uses two. Mobile Catalog tiles show artwork, ID and compact artwork/group information; full names stay in details and accessible labels. Keep 44px Add, ownership and fallback/source links discoverable. Mobile starts with 24 and increments by 24; desktop remains 48. Compare 18/24/48; preserve scroll/focus and filters. |
| F49 | Set selection in Catalog Add and consistent artwork terminology | P0 | Ready for review | F2, F10, F34, F46 | Catalog Add always offers a Set field for catalog-backed entries; preselect the clicked tile or explicitly selected gallery set and show only that set's catalog artwork. Other listed sets for the same game/card ID are selectable, including when the clicked tile has only one printing. Changing set clears artwork selection unless the new set has only one option; switching back to an ambiguous set still requires artwork selection. A known selection saves without a second confirmation; unknown source data retains its separate confirmation. Use Artwork as the visible term for visual variants across Catalog, Inventory, Manual entry and scanning; retain source variant fields/IDs and preserve stored printing identities. Selling-post templates use Artwork in new defaults and accept `{{artwork}}` as an alias for the existing `{{variant}}` token without rewriting saved templates. Verified mobile/desktop selection, set switching and browser persistence; latest checks: 230 unit/component and 65 Chromium tests. |

F32/F33/F34 share presentation contracts, not mutable state: each screen still
owns filtering, result data, selection and actions. F35 can be implemented
independently once the Catalog panel boundary is settled. No backend or
account work is in scope.

F38 journey: a collector finds a card in inventory entry or scanning,
looks for a variant, selects the base only if listed, or sees only the
available catalog options when no base exists. The collector must not be
offered an invented base or unknown printing to fill that gap, and no catalog
data or existing inventory is changed. Verify this end to end for base-present
and base-absent cards, including a failed/ambiguous scan where a match is
available, and verify that previously saved records remain intact.

### Printing decisions and remaining discussion

The user agreed to the catalog-only variant rule below; F38 implements it
for inventory entry and Catalog single-card scanning:

- The catalog is the only source of variant identities. Users cannot add,
  rename, or publish a variant to it from inventory entry or scanning. The
  existing CSV import is a separate maintainer/import workflow, not an
  in-app inventory action; it does not change this rule.
- If a variant is not listed and the catalog supplies a base card, the user
  can select that base as the fallback. If no base is available, show only
  the options the catalog actually supplies. Do not invent a base or create
  an unknown printing merely to accommodate one. This supersedes any earlier
  suggestion to synthesize an unknown fallback for a missing base.
- An explicit catalog Standard is shown as **Standard**; missing variant data
  is **Artwork not specified**. Artwork alone never establishes a printing.
  The fallback is not evidence that an unlisted physical variant is Standard.
  The visible term for visual variants is **Artwork** across the app; source
  CSV fields and stable printing IDs retain their existing variant terminology.
- Manual entry currently uses a Set picklist and artwork choices; catalog
  options are read-only. Once a catalog with printings is loaded, Manual entry
  can add only cards found there; missing cards must be supplied through
  refresh/import, not manual inventory creation. Set/artwork are editable only
  when no catalog is loaded, for inventory-only custom entries; this is not an
  in-app catalog edit. Notes are available in Manual entry, direct Catalog Add
  and inventory editing.
- F39/F41: explicitly selecting a listed known variant in Manual entry counts as
  confirmation, including after a Catalog single-card scan. F41 combines Manual
  entry and quantity on one page: Save to inventory is the explicit action;
  no separate confirmation is shown, including for sole scan suggestions.
  A listed catalog record without an explicit variant remains as supplied and
  is not silently marked exact. Direct Catalog Add and bulk review retain their
  separate confirmation. F40 removes Mark printing as unknown from Manual entry.
  Existing explicitly unknown and custom
  inventory records retain their stable IDs and must not be rewritten or erased.
  The fallback decision does not authorize removing existing unknown entries
  or changing bulk scan behavior.

### Module boundaries

Treat catalog, inventory, and selling posts as three independent modules.
Decks is also independent from them. They may share browser storage or UI
components, but must not share mutable state:

| Module | Responsibility | Boundary |
| --- | --- | --- |
| Catalog | What cards exist; search, source data, and printing selection. | Catalog refresh must not erase or modify owned inventory. Manual entry belongs to inventory, not catalog editing. |
| Inventory | What the user owns; quantities, tracked details, and local backup/restore. | Inventory changes require an explicit user action in inventory. A post must never add, remove, or change owned quantities. |
| Selling posts | What the user wants to offer; selected cards, post quantities, optional prices and language, editable output, templates, and explicitly saved post history. | Read catalog and printing details without changing them or inventory. Cards may be selected whether or not owned; post quantities are independent of owned quantities. Saved posts are local records, not publication or sale confirmations. |
| Decks (MVP 2) | Free-form named deck lists, independent quantities, ownership comparisons, and deck import/export. | Read catalog and inventory for comparison, without changing either. Decks have separate local storage; no game rules or AI suggestions are enforced. |

### Inventory model

Keep catalog identity separate from owned copies. The same card can have
different sets, printings, variants, languages, or storage locations.
Use a separate row for each combination the user tracks; copies in a row share
that combination and have a quantity. An example:

```text
OP01-001 | Roronoa Zoro | Romance Dawn | English | Standard | Binder 1 | Qty: 2
OP01-001 | Roronoa Zoro | Romance Dawn | English | Foil     | Binder 1 | Qty: 1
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
entries merely because their data is incomplete. Keep language and
storage location separate from printing identity; **Finish / treatment** remains a
tracked inventory detail when relevant and must not replace source printing
identity. It is a picklist in Add/Edit inventory (Not specified, Standard /
non-foil, Foil, Etched, Textured foil, Holographic), with existing custom values
retained as selectable options. Condition is removed globally (F42); stored
values are deleted, not displayed or exported. Language is entered in Manual
entry, edited from Inventory, or selected when adding from Catalog tiles or
card details in either workspace. It remains optional; no language is inferred.
Preserve the stable ID and known details in backups and in
catalog-backed inventory when a catalog entry is missing or changed.
Standard is a valid catalog variant when explicitly supplied (including the
scraper's explicit base variant marker). If no variant is supplied, show
**Artwork not specified**; artwork alone must not imply Standard.

### Selling-post editor

The MVP 1 editor is a small, reusable workflow: select multiple catalog cards
and quantities, optionally enter an individual seller price for each card,
generate formatted text, edit every field before copying, then copy it.
Facebook groups are the primary formatting target; use plain text that is easy
to paste into a group, not Markdown tables or formatting that relies on an
external platform. The app does not publish, verify publication, or track
engagement. The seller can edit and save one default template locally for
reuse; editing a generated post does not have to change that default. MVP 2
F12 added named templates and single-card/bundle presets; these are not
automated discounts.

The Facebook-oriented default template includes:

| Field | Current behavior |
| --- | --- |
| Post title | Seller-editable; omit it when empty. |
| Card name and card ID | Use known data; keep missing identifiers visibly unknown rather than inventing them. |
| Set / artwork | Use known printing details; preserve unknown values rather than guessing. |
| Quantity | Post quantity, independent of owned quantity. |
| Language | Optional card language; single-card Selling-post scans default to Japanese (JP), editable before adding or in the draft. Missing language is omitted from generated text; saved custom templates are not overwritten and can use `{{language}}`. |
| Individual price | Optional seller-entered price per card; omit when not supplied. |
| Payment and shipping information | Optional seller-defined fields; omit when empty. |
| Seller-defined notes | Optional free text; omit when empty. Sellers may write a bulk offer here without automatic discount calculations. |

Each field is editable before copying; empty optional fields and their labels
are omitted from generated text. Do not silently fill in missing data.
MVP 2 F21 originally introduced read-only set/variant labels with a Change
printing action. MVP 3 F34 supersedes that selected-card presentation: known
printings use an inline Set picklist and artwork choices; unknown or
custom cards retain editable Set/Artwork text. The selected card's name, ID,
quantity, language, and optional price also edit directly in the draft; there
is no separate Save action for a selected card. The generated post text
remains editable before copying.

The seller can explicitly **Save post** to local history, then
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

Scanning is implemented as an **assisted** workflow: capture or upload an
image, attempt to extract a card ID or name, show possible matches, and let
the user confirm an exact printing and quantity. An unreadable or ambiguous
photo must never create an inventory entry on its own. MVP 2 chose on-device
recognition: photos do not leave the device; the OCR assets are served by
the app. A remote service is not part of that decision; revisiting it would
require an explicit privacy and cost decision. Barcode or QR scanning is not
a substitute for identifying card printings.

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
set names and artwork, never serialized set data; when a source provides
several sets for one card, the matching variant or image identifies the set
when available, and otherwise the available set names are shown without
claiming an exact printing.

Card tiles open a responsive detail panel: a centered desktop dialog (up to
800px wide, with space around it) or a full-screen mobile panel. The desktop
dialog focuses inspection without requiring the user to browse behind it;
its **Close** control stays visible while scrolling. Opening details does not
add inventory; the catalog tile keeps a separate plus-only **Add to inventory**
action at the bottom-right of its artwork, inset 8px, and details offer
**Add to inventory**. The overlay does not obstruct the artwork fallback or
official source link; clicking it opens inventory entry without opening details.
Both catalog **Add to inventory** and **Manual entry** open an inventory-entry dialog
instead of inserting the form above the catalog. It is centered on desktop
(up to 640px wide) and full-screen on mobile, with **Close** and the primary
action visible while the form scrolls. The manual workflow continues in the
same dialog; it never edits the catalog. Closing, pressing Escape, or saving
returns focus to the opening control without resetting search, filters, or
scroll position. Closing discards unsaved entry fields; only **Save to
inventory** persists the entry. Notes belong to Manual entry, direct Catalog
Add and inventory editing. The Set field itself is a picklist of the sets available for
the selected card ID; custom set/variant fields are available only when no
catalog is loaded. A resolved catalog Artwork field is read-only, with
artwork choices directly below it so a different printing can be selected.
There is no separate Set options field, Change printing button, or redundant
artwork picklist.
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
   and **Import catalog**; keep inventory-only manual entry available while no
   catalog is loaded.
2. If a catalog exists, offer **Import catalog CSV** or
   **Refresh public catalog** for an explicit update. Do not re-download it
   on each visit when a catalog is saved. MVP 2 F11 added direct
   app-to-extension refresh on desktop; CSV import remains a fallback. The
   compatible extension must explicitly allow the app origin; the website
   cannot call an arbitrary extension by default.
3. The extension integration requests official-site data through the
   compatible scraper; the app does not scrape the official site directly.
   The historical active-tab dependency below describes the previous scraper,
   not a requirement of the current direct-refresh workflow. The GitHub Pages
   origin is explicitly allowed in the extension but remains unverified live.
4. Validate the returned catalog before replacing the saved version. Show what
   changed or failed, retain the previous catalog on failure, and never delete
   owned inventory when catalog data is refreshed or removed.
5. CSV import is available in MVP 1, including in standard mobile browsers.
   The user selects the file; the app cannot silently access an arbitrary
   file on disk. Keep Manual entry available for catalog lookup in all cases;
   missing cards cannot be manually added while a catalog is loaded. Group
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

This was a known dependency in the historical scraper, distinct from the
MVP 2 decision to let the web app call the extension directly. The original
`popup.js` queries `chrome.tabs.query({ active: true, currentWindow: true })`
for both the current-page CSV action and the bulk-series action. The bulk
action uses that tab to discover series IDs, then already fetches series pages
from the official host. The current integration was implemented separately;
the historical scraper investigation is retained below, not a new MVP 3 task.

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
- Direct web-app refresh is implemented separately in MVP 2 F11: it requires
  an explicitly allowed app origin and a message handler in the compatible
  extension. Standalone scraper independence does not require that integration.

Catalog and inventory are separate: store catalog records and image references
locally for repeat searches; downloading all images up front is optional.
Keep a stable printing ID, and preserve catalog-backed inventory
details independently so a missing or changed catalog entry does not erase them.
Manual card entry belongs to owned inventory, not to in-app catalog editing.
The catalog comes from official-site scraper output or a file import; a user
may edit a file and import it into the catalog. A user-edited import must not
be presented as verified official data: retain its import provenance and keep
it distinct from official-source data where possible. The MVP 3 catalog-only
variant decision above applies to inventory entry and scanning; it does not
remove the existing CSV import workflow or grant users an in-app catalog editor.

## Discussion priorities and handoff

Use this README as the shared handoff for new chats. The
[MVP 1 archive](docs/mvp-1.md) holds the original development plan; this
section tracks current decisions.
Current priority: **13 - MVP 3 scope remains open; 14 - catalog-only variants
and one-page Manual entry agreed; 15 - approved Catalog single-card scan
workflow**.
MVP 1 is closed for local development. Inventory editing, backup/restore, and
selling posts are implemented and accepted. F7 was moved to the backlog.
F2 expanded the public CSV's embedded printings without guessing identities;
the implementation is verified and uses direct commit to `main` as its
completion point. MVP 2 is closed and merged into `main`; MVP 3 F32-F35 and
F37 are implemented and Ready for review, with optional F36 polish also
implemented; F38-F49 are also Ready for review.
The user still wants to add MVP 3 items. The catalog-only variant rule is
agreed; F38-F44 and F46-F49 are P0 and Ready for review. F45 is P1 and also
Ready for review. Manual entry now has one page and Save; direct Catalog Add
is separate. Do not treat the current scope as final.

| Priority | Topic | Status | Decision or next step |
| --- | --- | --- | --- |
| 13 | MVP 3 scope | In discussion | Existing scope: shared search field and empty-query behavior (F32), reusable results section (F33), reusable tile with context actions (F34), separate Catalog tools (F35), optional compact mobile navigation/collapsible utilities (F36), and Catalog single-card scan workflow (F37). F38-F44 and F46-F49 are P0; F36 and F45 are P1 and do not block release. F32-F49 are Ready for review. The user still wants to add items; new scope is not final. |
| 14 | Printing discussion | In discussion | Agreed: the catalog is the only source of variants; users may select an available base as fallback, but no base or unknown printing is invented when none is listed. F39/F41 make Manual entry one page with Save as its explicit action; there is no separate confirmation there. F40 makes a loaded catalog authoritative for Manual entry and removes its unknown override; only an empty catalog allows manual inventory creation. F42 removes Condition globally and deletes stored values. |
| 15 | Catalog single-card scan workflow | Decided | F37 is approved as a Catalog-only slice and Ready for review: keep photo/evidence available through quantity entry, open matched base cards directly (even when variants are ambiguous), and offer retry/manual entry directly for no-match/unreadable scans. Distinguish suggestions from explicit choices. F39 removes the second confirmation only when a listed known variant is explicitly selected; bulk and other workspaces are outside this slice. |

Status values: `Not started`, `In discussion`, `Decided`, or `Deferred`.
If a topic changes priority, update the table and current-priority line.
New chats should read this README; cross-chat updates are not automatic.

Historical priority decisions and the original handoff are retained in
[docs/discussion-log.md](docs/discussion-log.md).

## Explicitly later

- Cloud accounts and sync; an installable offline app shell/PWA and offline
  catalog capabilities beyond the current browser-local catalog cache.
- More games (the model should accommodate `game` as a first-class field).
- Marketplace, AI-assisted deck suggestions, and live price tracking.
  Manual deck building/import-export, camera-assisted entry, and direct
  app-to-extension catalog refresh were implemented in MVP 2.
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

This is a place to keep ideas without committing them to a release. Completed
MVP 2 decisions are in the [archive](docs/mvp-2.md); MVP 1 decisions are in
the [MVP 1 archive](docs/mvp-1.md) and the discussion table above. The remaining
candidates below are not committed; do not treat an idea here as included in
MVP 1.

### Remaining MVP 2 candidates (not selected)

The earlier proposed order was deck building first, direct scraper refresh
second, camera third, templates fourth, and AI suggestions fifth. F8-F31 were
selected as the MVP 2 scope; camera was the focus at the time, and the original
order was not binding. Remaining candidates:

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
GitHub Pages is recommended, not confirmed; `vite.config.ts`,
`package.json`, `public/catalog/one-piece.csv`, and `.github/workflows/pages.yml`
contain the local hosting setup. Separate rights, deployment configuration,
and live verification; identify safe preparation that does not publish
restricted data. `origin` is configured, but publishing rights and live
deployment remain unverified.
The checked-in GitHub Pages workflow builds `dist/` on pushes to `main` and on manual
runs. Only a manual run on `main` deploys, so a push does not publish the
catalog automatically. To deploy after verifying publishing rights, select
**GitHub Actions** under **Settings → Pages**, then run **GitHub Pages** from
the repository's **Actions** tab on `main`. The workflow does not enable Pages
or publish from this working copy. It uploads the public catalog and OCR
assets along with the app; no artwork is bundled by the workflow. The
historical local ref `0170ceb` (`Delete .github/workflows/pages`) did not
contain the workflow; the local `origin/main` reference at the latest
inspection was `332da49`, and the workflow exists in this checkout. No live
GitHub workflow or deployment was verified.
See [MVP 1 hosting and first-load performance](docs/mvp-1.md#mvp-1-hosting-and-first-load-performance)
for the historical recommendation.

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
MVP 1 is closed for local development. MVP 2 is closed and merged into `main`
through PR #1 (`4e4a042`); F8-F31 are Done.
It covered camera-assisted
entry, manual deck building/import-export, catalog variant grouping with an
artwork gallery, direct scraper-extension refresh, and better selling-post
templates. MVP 3 adds shared search, results and tile presentation, separate
Catalog tools and compact mobile navigation; F32-F49 are Ready for review.
F37 is the approved Catalog single-card scan workflow.
The sidebar currently displays `One Piece / MVP 2` as a product label;
MVP 3 F32-F37 work is present and committed on `main`; F38-F48 are committed
on `mvp3-catalog-variant-fallback` in `0946a58` and `f6a7791`. F49 is
implemented and verified but uncommitted. No MVP 3 feature PR or merge is
verified and the release is not closed.
There is no backend or account system. The earlier `tcg-onepiece` project
remains a separate historical/data reference and has not been modified;
`deck-dominion-docks` is the primary frontend reference.

| Area | Current implementation |
| --- | --- |
| Public catalog | `public/catalog/one-piece.csv` is copied to the build as a static asset, not bundled in JavaScript. Its 3,031 top-level IDs expand to 5,256 distinct printings. When no saved catalog exists, the app automatically fetches and saves it in the browser. A saved catalog is reused on reload; **Refresh public catalog** explicitly fetches it again and preserves inventory and existing printing identities. The public source is labeled `public:one-piece.csv`. No deployment or permission to publish the data/images is implied or verified. |
| Local CSV import | Imports a scraper CSV or separate series files. Validates the whole file before applying it, merges with the existing catalog, and retains the previous catalog and inventory on failure. Expands embedded source variants and also supports one row per printing. Reimporting the same filename refreshes matching series while retaining other series. The scraper's current-page CSV is supported; its bulk JSON is not imported because it consolidates variants under base IDs. Catalog tools offer a downloadable reference CSV with fictional example rows; it is not automatically imported. |
| Catalog browsing | Name/card ID search and Set/Artwork filters operate on the full saved catalog. Mobile starts with 24 results and increments by 24; desktop starts with 48 and increments by 48. **Show more cards** preserves scroll/focus; search and filters reset the limit. At 360–700px mobile uses three artwork-led columns, and 320px uses two. Mobile tiles show ID and compact artwork/group information; full names stay in details and accessible labels. Desktop retains full tile text. Tiles show matching owned badges, an optional image with a placeholder fallback, and a separate plus-only **Add to inventory** action at the artwork's bottom-right. The tile opens details without a visible Details button. Structured set data is displayed as readable names, not raw JSON. |
| Card details | Open from catalog or inventory tiles without adding anything. A centered desktop dialog (up to 800px wide) and full-screen mobile panel show larger artwork when available, known card/set/variant data, owned copies and tracked rows, and other catalog printings for the same game and card ID. The panel offers **Add to inventory** separately; **Close** stays visible while scrolling, and closing or pressing Escape restores focus without resetting search or filters. Direct card URLs are not implemented. |
| Printing selection | Direct Catalog Add saves a single known printing without a second confirmation. The Set field is preselected from the clicked tile or gallery and can switch to any other listed set for the same card; artwork choices follow the selected set. Grouped tiles require an explicit artwork choice in Add; card details also require that choice if it was not selected in the gallery. Changing to a set with multiple artworks clears the choice; a sole artwork is selected by choosing that set. Confirmation or an explicit unknown choice remains for catalog records that do not establish exact artwork. In Manual entry, Save is the explicit action; no separate confirmation or Mark printing as unknown action is shown. A loaded catalog restricts Manual entry to listed cards; when none is loaded, manual inventory creation remains available. Source variants remain distinct; an image alone never establishes identity. Raw structured set data is preserved separately, and a matching variant/image can identify the relevant set. All 3,031 legacy top-level IDs and aliases for previously unknown/flat base entries are preserved; manual entries receive their own stable IDs. |
| Inventory | Add from the catalog or via manual entry in a centered desktop dialog (up to 640px) or full-screen mobile panel; **Close** and the primary action stay visible while scrolling. Manual entry stays on one page with Save to inventory. Closing, Escape, or saving restores focus to the opener without resetting browsing state; closing discards unsaved fields. Record positive quantity and optional language, finish/treatment, storage location, and notes. Condition is removed globally; legacy stored values are deleted. Language is entered in Manual entry, edited from Inventory, or selected when adding from Catalog tiles or card details in either workspace. If the same printing and tracked details match an existing row, choose to increase it or create a separate row. Known catalog-backed rows for the same game and card ID are grouped across sets for display only; grouped tiles use a title/ID header and total copies without a representative image. The collapsed-by-default Owned artwork disclosure reveals an artwork grid; each row retains its own set/artwork, quantity and location. Supplied language is shown as a compact upper-left badge (EN/JP); an icon-only Remove action sits upper-right, with a smaller visual and 44px tap target, and requires confirmation. Minus/quantity/plus controls adjust only that row; minus is disabled at one and last-copy removal remains confirmed through trash. Grouped rows are edited through artwork details; single-row tiles also retain direct Edit. Unknown/custom rows stay separate. Owned rows persist in IndexedDB, can be searched and filtered, and show total copies and distinct printings. Removal requires explicit confirmation, and failed writes retain existing data. |
| Inventory backup/restore | Export inventory to versioned JSON and view the last export in **My Inventory**. Import validates the entire backup before displaying an add/unchanged/conflict/removal preview. Merge is the default; conflicts offer keep current, use imported, or edit manually without summing quantities. Replacement requires confirmation. Custom and explicitly unknown printing data is retained; catalog and post history are not part of this backup. |
| Selling posts | The **Selling posts** workspace selects multiple catalog cards whether owned or not, with independent positive quantities and optional seller-entered individual prices and language. Selected cards start expanded, show inline fields without a separate Edit or Save action, and offer Remove in the heading. Edit title, card fields, payment, shipping, notes, and the generated plain text before copying. The editable default template and named templates are saved locally only on request; generated posts enter local history only through explicit **Save post**. View, reopen, copy, and delete saved posts without modifying inventory or catalog. The app does not publish or track outcomes. |
| UI and failures | Responsive navigation and filters (left sidebar on desktop, collapsible on mobile), accessible loading/empty/error states, and collapsible local-storage warnings with a visible heading. Failed public loads retain any saved catalog and offer retry or manual import; failed inventory writes are surfaced without claiming success. Successful inventory writes show a temporary, non-blocking toast. |
| MVP 2 workspaces | **Scan cards** in Catalog, Selling posts and Decks opens capture/upload and on-device OCR with explicit **One card** (default) and **Multiple cards** choices. **Decks** provides named lists, owned comparisons and versioned import/export; catalog tiles group variants within a set and details show a printing/artwork gallery. The scraper extension is available under **Import / refresh catalog**; selling posts include named templates and single-card/bundle presets. |
| MVP 3 refinements | Shared search, result states and card tiles across surfaces; separate collapsible Catalog tools; icon-only mobile navigation and collapsible local warnings/backup; Catalog single-card scan opens Manual entry directly with local photo/evidence. Selling-post single-card scans group possible matches, require explicit variant selection, and offer **Add to draft**; quantity defaults to 1, language defaults to Japanese (JP), and price is optional. Selected-card edits apply directly to the draft. |

Direct card-detail URLs remain unimplemented and optional. The test fixture is
synthetic and represents source-style variant IDs without claiming to be
official data. No permission to publish the catalog data/images or deployment
is implied or verified.

### Next action and implementation handoff

- **Start next:** MVP 2 F8-F31 were reviewed and merged into `main` through
  PR #1 (`4e4a042`); no scoped gaps were found. MVP 3 F32-F49 are
  implemented and Ready for review; the user wants to add more items.
  F38-F42 cover catalog authority, printing selection and one-page Manual entry.
  F43-F48 cover scan/UI consistency, inventory grouping and mobile Catalog.
  F49 adds Set selection to Catalog Add and standardizes visible Artwork
  terminology; it is uncommitted. Review F38-F49 as a slice, then decide whether
  MVP 3 stays open for more items. Do not mark it Done or merge it as a final
  release. No MVP 3 feature PR or merge is verified.
- **Ready in parallel:** F32 establishes the shared search behavior; F33 and
  F34 should coordinate their presentation contracts. F35 can be independent
  of those contracts after the Catalog tools boundary is agreed. F7 is in the
  backlog and is not an active planning workstream.
- **Planning lead / README owner:** this planning chat. F2 implementation
  lead: `Expand catalog printings` (`59478566-cb9e-4831-942b-82d59823a8b7`).
  MVP 2 implementation is complete and merged; the current coordinator owns
  MVP 3 planning and integration. The active planning session owns this
  README; implementation reports status and verification rather than rewriting
  the plan independently. A documentation-only approval does not authorize
  implementation.
- **Assignment and reporting:** planning coordinates assignments and owns
  the README; implementation reports back. This chat does not automatically
  receive results from a separate implementation chat; relay its summary when
  it finishes. The implementation lead can own small work or delegate
  independent work when it can track and review results; no extra lead is
  needed merely to create a hierarchy.
- **Branch / worktree:** `main` is the baseline (`a2951f4` before F2);
  `origin` is configured as `https://github.com/ljtgaming/tcg-app.git`.
  At the 2026-12-26 inspection, local `main` and the local `origin/main`
  reference were at `332da49` (`chore: partial mvp 3`), with a clean
  worktree and no divergence. MVP 3 source changes are committed at
  `a47e0e9` and `332da49` on `main`. At the 2026-12-27 inspection, local
  `main` and `origin/main` still referenced `332da49`; the active branch
  `mvp3-catalog-variant-fallback` was at `f6a7791` (`chore: improve UI for
  catalog`), with parent `0946a58` (`chore: mvp 3 enchanments and bugs`).
  F38-F47 are in `0946a58` (including the initial expanded F47 default);
  `f6a7791` adds F48 and changes F47 to collapsed by default. F49 is uncommitted
  on that branch. No MVP 3 feature PR or merge is verified; this is not a live
  remote or deployment check.
  Use feature branches and PRs for substantial future
  changes, then merge to `main`; small fixes and README-only updates may
  commit directly. F2 is the explicitly agreed direct-commit exception:
  `src/App.test.tsx`, `src/App.tsx`, `src/catalog.test.ts`, `src/catalog.ts`,
  `src/model.ts`, and `tests/inventory.spec.ts`. A remote is needed for
  GitHub PRs. MVP 2 is merged into `main` through PR #1 (`4e4a042`).
- **Shared interfaces:** retain the `Printing` model, stable internal IDs
  (including existing owned IDs), inventory isolation, and the CSV import
  failure contract. No backend or accounts; do not expand MVP 1 scope.

### Discussion log

Recent entries are below. The full historical log is retained in
[docs/discussion-log.md](docs/discussion-log.md).

| Date | Summary / decision | Impact |
| --- | --- | --- |
| 2026-12-22 | The user asked to add shared search/results/tile actions and separate Catalog tools to MVP 3, then review and close MVP 2 if no gaps were found. | Added F32-F35 as P0, Not started, with no implementation approval. Reviewed F8-F31: no scoped gaps found; lint, type-check, build, 192 unit/component tests, 42 Chromium tests and git diff --check passed. MVP 2 is closed for local development; feature statuses remain Ready for review because the agreed Git integration is still pending. F7 and the unverified GitHub Pages extension origin are separate from this local closure. |
| 2026-12-22 | The user confirmed MVP 2 was merged into `main`. | Verified GitHub PR #1 and merge commit `4e4a042` on `main` / `origin/main`. F8-F31 are Done; MVP 2 is closed and merged. MVP 3 remains Not started. This does not imply public deployment; F7 and the unverified GitHub Pages extension origin remain separate. |
| 2026-12-22 | The user asked to resolve the Decks verification gap and continue. | F32 is In progress: Decks waits for a nonblank search and preserves the draft when clearing or finding no matches. The regression failed before the fix; lint, type-check, build, 195 unit/component tests and 43 Chromium tests passed afterward. The shared search field across all four surfaces remains unimplemented. |
| 2026-12-22 | The user approved continued MVP 3 development. | F32-F35 are Ready for review: shared search/clear with focus restoration, reusable result states and card tiles with contextual actions, and separate Catalog tools. Decks remains search-first; selected cards and inventory are isolated. Lint, type-check, build, 198 unit/component tests and 45 Chromium tests passed. No commit, PR or merge is claimed. |
| 2026-12-23 | The user requested a mobile icon-only navigation, plus-only Catalog add action, collapsible Catalog scan and backup/local warnings. | F36 refines the MVP 3 UI: desktop labels remain; Catalog scan and import stack vertically; the shared local warning and Inventory backup are collapsed by default, with import previews/errors opening backup. Lint, type-check, build, 199 unit/component tests and 45 Chromium tests passed. No backend or publication is implied. |
| 2026-12-23 | The user approved the recommended MVP 3 priority split. | F34 owns the P0 plus-only Catalog add action; F35 owns the P0 collapsible Catalog scan ordering. F36 is P1 for icon-only mobile navigation and collapsible Inventory backup/browser-local warning; it does not block the P0 release. Implementation remains Ready for review. |
| 2026-12-23 | The user requested a quieter detail gallery, no visible tile Details button, and a scan icon; they also asked about grouping scan variants and printing confirmation. | Gallery hints and the section-wide highlight were removed; the selected artwork remains highlighted. Catalog/Inventory tiles retain accessible whole-card details without a visible Details action. Scan controls have an icon. Scan variants remain distinct pending a separate grouping decision; the inventory confirmation now explains that it records whether the physical card matches the shown set/variant, and that unknowns are tracked separately. |
| 2026-12-23 | The user approved the Catalog scan grouping flow and deferred printing-confirmation changes. | Catalog single-card scan shows one base result per card ID/name and opens Manual entry with name, ID and suggested language prefilled. Set/variant are not silently selected when ambiguous; variants stay distinct and available in Manual entry. Selling/Deck exact selection and inventory printing confirmation remain unchanged. |
| 2026-12-23 | The user requested a README update and said they still want to add MVP 3 items; printing has not yet been discussed. | MVP 3 remains open; F32-F36 are implemented/Ready for review, not a final release boundary. Added a dedicated open printing discussion and recorded the Set field picklist, artwork placement, Standard versus unspecified variants, and the unresolved single-screen/confirmation questions. No new feature or printing behavior is approved here. |
| 2026-12-23 | The user requested the same grouped single-card scan flow in Selling posts as Catalog, followed by explicit exact-printing selection in the post workspace. | F35 groups Selling-post scans by base card ID/name and provides inline exact selection. The choice was tested inline and in a dialog; inline was chosen to keep the draft visible, with focus restored to the scan result. The original unknown/manual controls were later removed from this picker; bulk scan and standalone search/manual fallback remain separate. No inventory/catalog mutation or auto-save/publication is introduced. |
| 2026-12-23 | The user approved the recommended Catalog-only scan workflow slice. | F37 is Ready for review: preserve scan photo/evidence through Manual entry and quantity entry; distinguish suggested from explicitly selected variants. Existing physical confirmation, unknown handling, bulk review and Selling posts/Decks are unchanged. The earlier conditional review was verified with 210 unit/component tests and 49 Chromium tests. |
| 2026-12-23 | The user asked to remove the extra single-card Review scan step. | F37 now opens Manual entry directly from any matched base card, including ambiguous variants. No match and OCR errors expose retry/manual entry directly in the scanner; photo/evidence and printing confirmation remain unchanged. Bulk review is separate and unchanged. Lint, type-check, build, 210 unit/component tests and 49 Chromium tests passed. |
| 2026-12-26 | The user asked for each possible Selling-post scan match to be collapsible with its printing choices inside. | F35 nests the existing printing picker beneath each match toggle; only one match opens at a time. At that point, Cancel/Add restored focus and closed it; retry or switching scan mode resets the choice. The draft and inventory remain separate. Lint, type-check, build, 211 unit/component tests and 49 Chromium tests passed. |
| 2026-12-26 | The user asked to simplify the Selling-post scan printing content. | Removed the redundant heading/description and Cancel, Use unknown printing, and Search manually controls from that content. The match toggle closes it; the standalone search remains available, and unknown is still available in bulk review and custom editing. Lint, type-check, build, 211 unit/component tests and 49 Chromium tests passed at that point. |
| 2026-12-26 | The user asked for quantity, language and optional price inside each Selling-post scan match. | Single-card scan choices default quantity to 1 and language to Japanese (JP); price is optional. Values are carried into the draft, editable there and available as template fields. Manual selections remain unspecified for language unless entered; bulk scan and inventory are unchanged. |
| 2026-12-26 | The user asked for selected Selling-post cards to match the scan-match styling and for the inline add action to say Save. | Selected draft cards reused the secondary scan-match toggle styling and initially kept Edit/Remove and a summary; the scan picker briefly used Save. The subsequent selected-card changes below supersede that interim UI. |
| 2026-12-26 | The user clarified that the selected-card heading itself should offer the scan-match workflow, including editable fields and Save. | Selected cards briefly offered inline set/variant, quantity, language and price controls with Save. The next change removed selected-card Save and the separate Edit dialog; edits now apply directly. |
| 2026-12-26 | The user asked to remove Edit, the selected-card summary and selected-card Save, and move Remove into the match toggle. | Selected cards edit their fields directly in the draft without a Save action; the separate Edit button and summary are removed. Remove is inside the match-toggle wrapper but remains a separate, keyboard-accessible button. The scan picker retained Save at that point only. |
| 2026-12-26 | The user asked to rename the action inside the scan match content to Add to draft. | The single-card Selling-post scan action is labeled **Add to draft**; it still adds only to the draft after an exact variant is selected. |
| 2026-12-26 | The user requested a README-to-repository check and documentation update. | Compared the active README with source, tests, workflow and local Git refs. Updated stale selected-card, scan action, release and verification descriptions; implementation files were not changed by this documentation update. Checks at that point: lint, type-check, build, 214 unit/component tests and 49 Chromium tests passed; `git diff --check` passed. No MVP 3 feature commit, PR, merge or public deployment was claimed at that time. |
| 2026-12-26 | The user clarified catalog-only variants and approved a README-only update for the updated planning workflow. | The catalog is the only source of variants. Users can select a base fallback only when the catalog provides it; if no base exists, show only listed options and do not invent a base or unknown printing. Existing inventory is preserved. F38 is proposed, Not started, with priority and implementation unapproved. Separate confirmation and a single-screen manual/add flow remain open. Git inspection found MVP 3 source commits `a47e0e9` and `332da49` on `main`, matching local `origin/main` at `332da49`; no MVP 3 feature PR/merge or public release is verified. No implementation was authorized by this documentation update. |
| 2026-12-26 | The user approved the F38 recommendations for implementation. | F38 is P0, Ready for review: known catalog cards use listed variants only; a base is available only when supplied. Ambiguous catalog choices cannot continue as a manual/unknown printing. Entirely absent catalog cards still support manual inventory entry; prior inventory and separate physical confirmation are preserved. Lint, type-check, build, 216 unit/component tests, 54 Chromium tests and `git diff --check` passed. The feature branch is `mvp3-catalog-variant-fallback`; no commit, PR, merge or release was claimed at that point. F38 was later committed in `0946a58`. |
| 2026-12-26 | The user approved removing redundant Manual-entry printing confirmation. | F39 is P0, Ready for review: explicitly selecting a listed known variant counts as confirmation, including after a single-card scan. Suggestions, sole auto-prefills and unspecified catalog variants still require confirmation; direct Catalog Add and bulk review are unchanged. An optional Mark printing as unknown action remained for explicit selections at that point; F40 subsequently removed it from Manual entry. Lint, type-check, build, 218 unit/component tests, 54 Chromium tests and `git diff --check` passed. |
| 2026-12-26 | The user clarified that a loaded catalog is authoritative and approved the corresponding Manual-entry change. | F40 is P0, Ready for review: absent cards cannot be added through Manual entry while a catalog is loaded; refresh/import is the route for missing cards. Manual-derived Add no longer offers Mark printing as unknown. Inventory-only manual creation remains when no catalog is loaded; existing manual/unknown inventory is preserved. Direct Catalog Add and bulk review are unchanged. Lint, type-check, build, 220 unit/component tests, 54 Chromium tests and `git diff --check` passed. |
| 2026-12-27 | The user requested one-page Manual entry, no separate confirmation there, and global removal/deletion of Condition. | F41/F42 are P0 and Ready for review. Manual entry saves on one page; Save is the explicit action, including scan suggestions. Condition is removed from UI, model and backup output; IndexedDB version 2 deletes legacy values without deleting or merging rows. Lint, type-check, build, 222 unit/component tests, 54 Chromium tests and `git diff --check` passed. No commit, PR or release was claimed at that point; F41/F42 were later committed in `0946a58`. |
| 2026-12-27 | The user requested consistent scan controls, uniform Catalog tiles, a temporary inventory-save message, grouped Inventory artwork, and a mobile Catalog grid. | F43-F48 are Ready for review. F43-F47 are in `0946a58`; `f6a7791` adds F48 and changes F47 to collapsed by default. The grouped Inventory rows remain distinct. F48 uses three mobile columns from 360px, two at 320px, and 24 mobile cards per page; desktop remains 48. |
| 2026-12-27 | The user requested Set selection from Catalog Add and consistent Artwork terminology. | F49 is P0 and Ready for review; it is uncommitted. The selected tile/gallery set is preselected, other listed sets remain selectable, and only that set's artwork is shown. The visible term is Artwork; source variant fields/IDs and saved template tokens remain compatible. Lint, type-check, build, 230 unit/component tests, 65 Chromium tests and `git diff --check` passed. No feature PR or merge is verified. |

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
  F38-F42 verification (2026-12-27): lint, type-check and build passed;
  222 unit/component tests and 54 Chromium tests passed; `git diff --check`
  passed. The browser suite includes selected Selling-post headings at 320px,
  375px and 1100px and F38 base-present/base-absent behavior at 375px and
  1280px. The Catalog artwork action overlay was also verified at 320px, 375px
  and 1280px: 223 unit/component tests and 57 Chromium tests passed, as did
  lint, type-check, build and `git diff --check`. F43-F45 were also verified:
  224 unit/component tests and 57 Chromium tests passed, plus lint, type-check,
  build and `git diff --check`. F46 was also verified: 225 unit/component tests
  and 57 Chromium tests passed, plus lint, type-check, build and `git diff
  --check`. F47 was verified with 227 unit/component tests and 59 Chromium tests,
  plus lint, type-check, build and `git diff --check`. F48 was verified with
  227 unit/component tests and 63 Chromium tests, plus lint, type-check, build
  and `git diff --check`. F49 was verified with 230 unit/component tests and
  65 Chromium tests, plus lint, type-check, build and `git diff --check`.
  The separate scraper extension repository's tests were not rerun.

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
The inventory database is version 2 with independent `inventory` and `catalog`
object stores. Version 2 deletes legacy Condition values without deleting or
merging rows. Reimporting the same filename refreshes matching series while
retaining other series.

The inventory backup format is versioned JSON with `version`, `exportedAt`,
and `rows`; it contains owned rows and their printing data, not catalog data or
selling-post history. Restore validates the whole file before preview; legacy
Condition fields are accepted in version 1 backups but discarded. Merge
is the default; conflicts offer keeping the current row, using the imported
row, or manually editing a resolution. Replacement is separate and requires
confirmation. The last successful inventory export is shown in the app; it
does not guarantee that the downloaded file is still available.

Selling posts use separate browser-local IndexedDB storage from inventory
and catalog (`tcg-selling-posts`, schema version 2). Decks use their own
browser-local IndexedDB (`tcg-decks`, schema version 1). The editor's
default template and named templates support `{{title}}`, `{{payment}}`,
`{{shipping}}`, `{{notes}}`, and a repeatable `{{#cards}}...{{/cards}}`
section containing `{{name}}`, `{{cardId}}`, `{{set}}`, `{{artwork}}` (or the
compatible `{{variant}}` alias),
`{{quantity}}`, `{{language}}`, and `{{price}}`. Missing language is omitted
from output; saved custom templates are not overwritten when this token is
introduced. Generated and copied posts are not automatically saved; only
the explicit **Save post** action creates local history.
