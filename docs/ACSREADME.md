# ACS + MagicCards — Quick Reference (Phase 1)

This document summarizes the Adventure Combat System (ACS) integration points added to MagicCards in Phase 1, with a focus on Inventory and Pickup behavior and how status messages are formatted.

## What’s included now

- Inventory Story Card type added with categories:
  - `[Items, Weapons, Consumables, KeyItems, Materials, Ammo, Notes]`
- Output tag parsing for pickups (optional namespace supported):
  - `<!pickup>item=<name>;qty=<int|1>;secured=yes|no;reason=<text>;type=<optional></pickup>`
  - Also supports `<!acs:pickup>…</acs:pickup>` when a tag prefix is used.
- Routing rules:
  - `secured=yes` items are merged into Inventory.
  - `type=weapon` goes to the `Weapons` category.
  - All other (or missing type) go to `Items`.
- Dedup and merge:
  - Items/Weapons are aggregated as `name xN` and sorted alphabetically.
- Tags are stripped from the user-visible output after processing.

- Held (not stored):
  - If a pickup is `secured=yes` but `store=no`, it routes to a separate Held helper card instead of Inventory.
  - Held is authoritative: when stowed or dropped, we rebuild both Held and Inventory to prevent ghosts.

- Stow vs Drop heuristic (always on):
  - Natural-language classifier runs during Output to decide STOW (move Held → Inventory) or DROP (remove from Held/Inventory to environment).
  - Handles “place back …” and “set … down”; ambiguous phrasing performs no change.

## Current status message behavior

- After processing secured pickups in an Output turn, MagicCards emits a single, aggregated line:
  - `Inventory updated: item1 xN, item2 xM, …`
- This is intentional for brevity. It helps keep the narrative clean while still surfacing what changed.

### Alternative formats (customizable)

If you prefer separate status lines per category or a specific ordering, we can adjust the message formatting logic. For example:

- Per category lines:
  - `Inventory updated — Weapons: laser pistol x1`
  - `Inventory updated — Items: medkit x2`
- Or ordered blocks (Weapons first, then Items) on distinct lines.

This is a simple code-only change (no data model change). If desired, we can add a setting (e.g., `acs.message.format: single|categoryLines`) to toggle between formats at runtime.

## Settings (under SETTINGS card)

- `acsEnabled: true` — master toggle for ACS features.
- `acsAutoPickup: true` — enables parsing of pickup tags on Output.
- `acsTagPrefix: ''` — optional namespace for tags (e.g., `'acs:'` to require `<!acs:pickup>`).

Note: A compact pickup micro‑prompt may be injected in Context when the player’s input suggests a pickup. It’s throttled (once per action) and tags are still stripped from Output.

## Tag examples

- Unprefixed examples:
  - `<!pickup>item=medkit;qty=1;secured=yes;reason=obvious_pickup</pickup>`
  - `<!pickup>item=laser pistol;qty=1;secured=yes;type=weapon</pickup>`
- Prefixed examples (with `acsTagPrefix: 'acs:'`):
  - `<!acs:pickup>item=medkit;qty=2;secured=yes</acs:pickup>`

## Example result (Inventory PList)

```
[Items: medkit x2; Weapons: laser pistol x1; Notes: ...]
```

## Stow vs Drop — quick guide

- STOW examples (moves item into Inventory):
  - “I holster the pistol.” → pistol moves from Held → Inventory (Weapons).
  - “I put the medkit into my backpack.” → medkit moves from Held → Inventory (Items).
- DROP examples (removes item from Held/Inventory):
  - “I set the pistol down on the table.” → pistol removed; not in Inventory or Held.
  - “I place the medkit back on the shelf.” → treated as DROP.
- Ambiguity safe‑guard: unclear phrasing results in no mutation.

Messages:

- STOW prints `Stowed: <item> xN` (after authoritative rebuilds).
- DROP prints `Dropped: <item> xN`.

## Idempotency and delete+continue

- If you delete an Output and press Continue, duplicate pickup tags from the same action won’t double‑apply.
- Suppression only triggers when the pickup tags came from our injected micro‑prompt for that same action; normal repeated pickups across turns still aggregate.

## Testing

- The behavior is covered by automated tests:
  - `tests/acs.pickup.test.mjs` — Items merge and status message.
  - `tests/acs.pickup.weapons.test.mjs` — Weapons category routing and Items coexistence.
  - `tests/acs.pickup.idempotency.prompt.test.mjs` — duplicate suppression for delete+continue.
  - `tests/acs.pickup.narrative.mix.test.mjs` — mixed narration plus pickups.
  - `tests/acs.held.narrative.mix.test.mjs` — secured=yes, store=no routes to Held.
  - `tests/acs.narrative.dialogue.stow-drop.test.mjs` — dialogue with stow then drop.
  - `tests/acs.narrative.stow.from-held.test.mjs` — stow from Held.
  - `tests/acs.narrative.drop.from-held.test.mjs` — drop from Held.
  - `tests/acs.inventory.drop.multiqty.test.mjs` — multi‑quantity drop from Inventory.
  - `tests/acs.ambiguous.noop.test.mjs` — ambiguity results in no change.
- Run the suite:

```powershell
pnpm run -s test
```

## Future ideas

- Add a user setting to control status message format (single vs per-category lines).
- Micro-prompt in Context to gently request pickup tags when user intent is detected (Input heuristics) — planned in ACS Phase 1 expansion.
- Auto-queue gear stat generation after a unique weapon pickup (Phase 2).

—

This quick reference reflects the current Phase 1 implementation as of Sep 2025. For the full roadmap, see `docs/ACS MagicCards action plan.md`.

---

This quick reference is for Phase 1 scope. For the full roadmap and deeper integration details, see `docs/ACS MagicCards action plan.md`.
