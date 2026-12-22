---
name: tcg-feature
description: "Implement or review multi-step TCG Inventory UI or domain work: catalog printings, inventory, card details, filters, and selling posts. Use when adapting read-only Deck Dominion Docks UX patterns to this React/Vite app."
---

# Build a TCG Inventory feature

Use this skill for multi-step changes to catalog browsing, exact printings,
inventory and backup/restore, card details, filters, or selling posts. It is
not a commitment to implement future ideas or to copy another game's rules.

## Workflow

1. Read `README.md` and the current feature acceptance criteria before
   implementation. Confirm MVP 1 scope and dependencies; do not start
   implementation unless asked. The current game is One Piece and the app
   is browser-local; no backend, accounts, or marketplace in MVP 1.
2. Find the nearest surface in **this repository**:

   | Area | Files |
   | --- | --- |
   | App shell, catalog/inventory views, card tiles/art, detail and entry dialogs | `src/App.tsx` |
   | Shared types, stable printing IDs, inventory rows and quantities | `src/model.ts` |
   | CSV import, source variants and catalog merge/search | `src/catalog.ts` |
   | IndexedDB inventory/catalog persistence | `src/storage.ts` |
   | Inventory backup validation, preview and restore | `src/inventory-backup.ts`, `src/InventoryBackup.tsx` |
   | Selling-post draft/template/history and UI | `src/selling-posts.ts`, `src/SellingPosts.tsx` |
   | Card image handling and CSS tokens/layout | `src/images.ts`, `src/styles.css` |
   | Unit/component tests and browser tests | `src/*.test.ts`, `src/*.test.tsx`, `tests/*.spec.ts` |

3. Confirm domain assumptions before coding: stable printing identity versus
   source card ID; known versus explicitly unknown data; quantity versus
   distinct printings; tracked finish, language, condition and location versus
   source variant; and whether a post action can affect inventory (it cannot).
   Do not infer a printing from an image or merge unknown entries just because
   data is missing. Ask when unspecified game rules would change behavior.
4. Use existing React state and helpers, preserve module boundaries, and
   surface persistence failures. Catalog, inventory, and selling posts are
   independent. A post can include unowned cards and quantities unlike owned
   inventory; generating or copying does not save history or imply publication.
   Manual inventory entry must not edit the catalog. Do not introduce a router
   or a new dependency solely because the reference uses it.
5. For UI patterns, consult `../deck-dominion-docks` as a **read-only**
   reference (see the README for the absolute path). Its `AppShell.tsx`,
   `CardTile.tsx`, `routes/browser.tsx`, `routes/cards.$cardId.tsx`, and
   `routes/collection.tsx` are useful examples, not files in this repository.
   Adapt patterns to `src/App.tsx` and this app's navy/blue theme, not the
   reference's visual theme, factions, or deck rules. Do not modify that repo.
6. For filters, combine active criteria without mutating the catalog or
   hiding the current selection accidentally; provide an explicit empty state.
   For card details, preserve set/variant, ownership, known text/Trigger/stats,
   and missing versus explicitly absent data. On mobile put text and Trigger
   ahead of artwork; keep Close visible while scrolling and restore focus
   without resetting search, filters, or scroll. Opening details never adds
   inventory. Use semantic buttons and accessible names, and do not convey
   state solely through color.
7. Verify the actual behavior. For filters, check combined filters and no
   results; for ownership, check copies versus distinct printings and stable
   IDs; for persistence, check reloads and failed writes. For selling posts,
   verify explicit history and isolation from inventory/catalog. Run relevant
   tests, then `npm run lint`, `npm run type-check`, `npm run build`,
   `npm test`, and `npm run test:browser` when applicable. Install Chromium
   with `npx playwright install chromium` if needed. Report pre-existing
   failures separately and do not claim an unrun check passed.

## Examples

- Adding an inventory filter: derive options from owned rows and combine
  criteria. Preserve the distinction between source variant and tracked
  finish; clearing filters must restore previously hidden rows.
- Changing card details: keep a separate Add action, preserve exact printing
  identity, and show supplied data without inventing missing values. Use
  the reference for layout patterns, not as a routing requirement.
- Adding a selling-post field: keep it editable before copying, omit empty
  optional labels, and verify that generating, copying, and explicitly saving
  never change inventory or catalog data.
