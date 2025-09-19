---
applyTo: 'ACS/ACS Library'
---

# ACS Library — AI agent instructions for creating, editing, debugging, and troubleshooting

This guide equips an AI assistant to safely modify and maintain the Adventure Combat System (ACS) library script (`ACS/ACS Library 0.6.3.78.js`) for AI Dungeon. It captures ACS concepts, turn flow, Story Card schemas, tag protocols, and common pitfalls so changes are correct and resilient.

Use this as the single source of truth when authoring code or docs that touch ACS.

## Scope and success criteria

- Changes must run inside the AI Dungeon scripting sandbox without breaking other scripts in a scenario.
- Preserve ACS lifecycle and invariants (hook wiring, tag protocols, Story Card formats, gear generation queues).
- Prefer minimal, targeted diffs; don’t reformat unrelated code.
- Verify basic quality gates: no syntax errors, project lints/types cleanly, and manual smoke steps are documented.

## Where ACS lives and how it’s wired

- File: `ACS/ACS Library 0.6.3.78.js`
- Exposed functions (need wiring in scenario hooks):
  - `onLibrary_ACS()` — initializes state, runs once; called at top of the file.
  - `onInput_ACS(text)` — for AI Dungeon Input hook; returns possibly modified `text`.
  - `onContext_ACS(text)` — for Model Context hook; may return `{text, stop}`.
  - `onOutput_ACS(text)` — for Output hook; returns possibly modified `text`.

Wiring pattern in your scenario (example):

- Library section: paste the ACS file (it already calls `onLibrary_ACS()`)
- Input section:
  - call `onInput_ACS(text)` then return `{ text }`
- Context section:
  - call `onContext_ACS(text)`; it might return `{ text, stop }`
- Output section:
  - call `onOutput_ACS(text)` then return `{ text }`

Note: ACS doesn’t rely on global `modifier` overrides; it expects being called directly by section glue or by wrappers that delegate to `on*ACS` functions.

## AI Dungeon scripting model: essentials

Authoritative docs: https://help.aidungeon.com/scripting

Key globals ACS uses (see `types/SharedLibraryTypes.d.ts`):

- `text` (string|null), `stop` (boolean|undefined)
- `history` (array of {text, type})
- `storyCards` (array of StoryCard) + helpers `addStoryCard`, `updateStoryCard`
- `state` (persistent per-adventure object) — ACS stores most runtime data under `state.*`
- `info.actionCount` — ACS uses it for counters and gating
- `log()` — console/log output in sandbox

Hook flow reminder:

- Continue: `+1 → onContext → onOutput`
- Do/Say/Story: `+1 → onInput → +1 → onContext → onOutput`

Returning empty text in Input/Output triggers user-facing errors; `onContext_ACS` may return `{ stop: true }` when using blocking prompts.

## ACS lifecycle: what runs when

- Library
  - `onLibrary_ACS()` runs immediately; sets flags, initializes counters, performs one-time migrations (e.g., armor card canonicalization).
- Input (`onInput_ACS`)
  - Locks/unlocks, shows help, increments input counters.
  - Detects equips, pickups, removals, reloads, attacks, ranged attacks.
  - Ensures core Story Cards exist and syncs `state` ⇄ Story Cards.
  - Triggers contextual skill/spell activation and passive triggers.
- Context (`onContext_ACS`)
  - Cleans angle-text, assembles a unified `<SYSTEM>...</SYSTEM>` prompt stack:
    - Pickup adjudication segment (if pending)
    - Skill/combat segments (if pending)
    - ACS armor/injury protocol injection
    - Gear stat generation (blocking or batch) prompt insertion
  - May return `{ text: <SYSTEM-only>, stop: true }` for blocking gear generation.
- Output (`onOutput_ACS`)
  - Consumes/strips machine-readable tags, updates Story Cards and `state`:
    - Injury: `<!inj>...</inj>`, Heal: `<!heal>...</heal>`
    - Armor damage: `<!armorDmg>...</armorDmg>`
    - Gear/item stats: `<!itemStats>...</itemStats>`
    - Pickup adjudication: `<!pickup>...</pickup>`
  - Re-stores updated Story Cards, appends player messages, increments `turnCount`.

## Required Story Cards and schemas (read/write contracts)

Changing these formats will break parsing. Keep labels, ordering, and casing stable.

- Player Stats (title: `Player Stats`, type: `Player Stats`)
  - Entry lines:
    - `LVL <int>`
    - `ATK: <cur>/<max>`
    - `RATK: <cur>/<max>`
    - `INTL: <cur>/<max>`
    - `EP: <cur>/<max>` (stamina)
    - `CP: <cur>/<max>` (corruption)
  - Description: rolling log lines (ACS appends)

- Player Injuries (title: `Player Injuries`, type: `Player Stats`)
  - Entry/Description: timestamped lines ACS appends (see injury tags below)

- Inventory (title and type created by ACS; entry is itemized lines)
  - Item lines normalized; quantities merged; removal handled by detection

- Skills (title: `Player Skills`, type: `Skills`) and Psyker Spells (title: `Psyker Spells`)
  - Structured arrays mirrored into `state.playerSkills`/`state.psykerSpells` with level-ups and milestone logic; ACS keeps them in sync

- Weapons (type or category `Weapons`, title: weapon display name)
  - Entry format:
    - `<Title>`
    - `COND: <cur>/<max>`
    - `AMMO: <cur>/<max>`
    - `DMG TYPE: <DamageType Class N>` (e.g., `Laser Class 1`)
    - `AMMO ITEM: <item|n/a>`
    - Optional (if ranged):
      - `Burst Fire Mode: ON|OFF`
      - `Overcharge Mode: ON|OFF`
    - `<Title>` (repeated header)
    - `<short description>`

- Weapon Mods (type or category `Weapon Mods`)
  - Entry is a mod list; ACS reads/writes via dedicated helpers

- Equipped Weapon (title: `Equipped Weapon`, type: `Equipped Gear`)
  - Entry is exact weapon title

- Armor (type or category `Armor`, title: suit name)
  - Entry format:
    - `CanonicalName: <normalized>`
    - `Armor: <display>`
    - `Shield: <cur>/<max> (<State>)` where State ∈ (Ready|None)
    - `Shield Regen Delay: <n>`
    - `Shield Regen Rate: <n>`
    - `Directed Energy: Class <n>`
    - `Thermal: Class <n>`
    - `Kinetic: Class <n>`
    - `Psychic: Class <n>`
    - `Sonic: Class <n>`
    - `Other: Class <n>`
    - `--`
    - `Damage Log:` then most recent damage entries (newest first)

- Equipped Armor (title: `Equipped Armor`, type: `Equipped Gear`)
  - Entry is exact armor title (defaults to `Unarmoured`)

## Tag protocols (machine-readable flags)

ACS injects guidance and consumes these tags every Output turn. Don’t change names/fields; add new fields only when extending both producer and consumer.

- Armor Damage: `<!armorDmg>type=<type>;tier=<tier>;weaponClass=<n>;resist=<n>;[shieldBefore=<n>;shieldAfter=<n>;]notes=<2-5w></armorDmg>`
  - Tier precedence for choosing strongest: defeated > exact > moderate > none
  - ACS logs a compact one-line summary into armor Damage Log and strips the tag

- Injury: `<!inj>...text...</inj>` (single concise sentence)
- Heal: `<!heal>...text...</heal>`
  - Stored into `Player Injuries` card (both entry and description) and stripped

- Pickup adjudication:
  - Success: `<!pickup>item=<singular>;qty=<int>;secured=yes;reason=<2-4w></pickup>`
  - Optional failure: `<!pickup>item=<singular>;qty=<int>;secured=no;reason=<2-4w></pickup>`
  - Max 3 tags per turn; stripped from output and merged into Inventory changes

- Item stat generation (Gear):
  - Weapon: `<!itemStats>type=weapon;title=<exact>;cond=<cur>/<max>;ammo=<cur>/<max|0/0>;dmg=<DamageType Class N>;ammoItem=<item|n/a>;[burst=on|off];[overcharge=on|off];desc=<6-14w></itemStats>`
  - Armor: `<!itemStats>type=armor;title=<exact>;shield=<cur>/<max>;shieldDelay=<n>;shieldRate=<n>;directed=<0-10>;thermal=<0-10>;kinetic=<0-10>;psychic=<0-10>;sonic=<0-10>;other=<0-10>;desc=<6-14w></itemStats>`
  - ACS parses, updates cards, clears active/queued jobs, strips tags

## Gear stat generation (blocking vs batch)

- Blocking mode (default):
  - ACS halts story and injects a focused `<SYSTEM>` gear prompt; returns `{ stop: true }`
  - Commands:
    - `/gear block on|off` — toggle blocking/batch
    - `/gear halt on|off` — HALT mode: only focused prompts, story paused; requires block=on
    - `/gear detail on|off` — show/hide detailed guidance in prompt
    - `/gear skip` — skip current job
    - `/gear queue` — show queue note (blocking is one-at-a-time)
- Batch mode:
  - ACS injects a multi-tag itemStats segment alongside the normal unified SYSTEM prompt; story continues
- Auto-detection:
  - New weapons/armor discovered via pickups or equips are auto-carded and queued
  - Default armor `Unarmoured` does not trigger stat generation

## Player commands and toggles

- `/acs debug on|off` — enable extra logs
- `/acs run on|off` — enable/disable ACS runtime
- `/reset` — clear game over flag
- `/help [topic]` — inline help topics: `stats`, `combat`, `weapons`, `armor`, `inventory`, `skills`, `psyker`, `tags`, `commands`
- Fire modes in natural language:
  - Toggle burst: phrases like “toggle/select/switch burst fire”, etc.
  - Toggle overcharge: “toggle overcharge”, etc.

## Safe editing checklist (AI)

- Don’t rename or remove exported functions: `onLibrary_ACS`, `onInput_ACS`, `onContext_ACS`, `onOutput_ACS`.
- Preserve regex constants and tag names: `INJURY_FLAG_REGEX`, `HEAL_FLAG_REGEX`, `ARMOR_DMG_FLAG_REGEX`, `ITEM_STATS_FLAG_REGEX`.
- Don’t change Story Card label text (e.g., `COND:`, `DMG TYPE:`, `Directed Energy: Class`) without updating all paired parsers.
- Keep canonical armor logic stable:
  - `normalizeArmorName`, `ensureArmorCardCanonicalLine`, `findArmorCardByCanonical`, migration
- Respect queue/state invariants:
  - Blocking job at `state._pendingGearGen` vs queued `state._pendingItemStatGen` vs `state._gearGenActive`
  - Don’t clobber active job unless intentionally handled
- Token safety: unified system builder has staged compression; avoid expanding segments beyond ~350–420 token thresholds.
- Avoid async/Promises; AI Dungeon sandbox is synchronous.
- Where adding features, prefer localized helpers and patch via function wrappers (see how gear module wraps `buildUnifiedSystemPrompt` and `onOutput_ACS`).

## Interop notes (with other scripts)

- ACS adds `<SYSTEM>` blocks in Context and may return `{ stop: true }` for blocking generations.
- If using other automation (e.g., MagicCards), ensure no competing global `modifier` hijacks. Prefer calling `on*ACS` explicitly in each hook wrapper.
- Story Card titles (Equipped Weapon/Armor) must exactly match item card titles for ACS to resolve them.

## Debugging and troubleshooting

- No Story Cards created
  - Ensure `onLibrary_ACS()` ran (Library section present); check logs/state
  - First Output turn calls `createIfNo*SC()` helpers

- Gear generation doesn’t trigger
  - Ensure the item is a weapon/armor candidate; verify card exists and title is non-empty and not `Unarmoured`
  - Check blocking config via `/gear block on` and `/gear halt off`

- Injury/Armor damage not logged
  - Confirm the model emitted tags; ACS strips them after parsing
  - Verify `Player Injuries` and Armor cards exist

- Fire mode toggles not detected
  - Confirm an equipped weapon is set (Equipped Weapon SC); check natural language pattern coverage

- Game over happens “randomly”
  - CP exceeded max (corruption); `/reset` to clear `state.gameOver`

- Duplicated armor cards
  - Canonicalization should dedupe; ensure `CanonicalName:` present and matches normalized name

## Manual smoke test (AI Dungeon)

1. Install ACS in Library; wire Input, Context, and Output to call `on*ACS`.
2. Start a fresh adventure; type normal actions.
3. Verify creation of `Player Stats`, `Inventory`, `Player Skills`, `Psyker Spells`, `Weapons`, `Weapon Mods`, `Equipped Weapon`, `Player Injuries`, `Equipped Armor`.
4. Pick up a weapon: confirm auto-created weapon card and queued stat generation (blocking prompt or batch tags).
5. Toggle burst/overcharge; reload; attack to see AMMO/COND updates.
6. Get hit: confirm `<!armorDmg>`/`<!inj>` tags are consumed and logs updated.

## Project quality gates (local repo)

- Node ≥ 20 and pnpm ≥ 10
- Commands:
  - Lint: `pnpm run lint`
  - Format check: `pnpm run format:check`
  - Typecheck: `pnpm run typecheck`

## References

- AI Dungeon Scripting: https://help.aidungeon.com/scripting
- ACS Library source: `ACS/ACS Library 0.6.3.78.js`
- Shared types for globals: `types/SharedLibraryTypes.d.ts`

---

If you are an AI assistant applying edits, leave a short “what changed and why” note and run basic quality gates when you change code.

## Copy/paste formatting rule (DO NOT FORGET)

- When providing code or text for the user to paste into AI Dungeon or files, always use paste-friendly formatting:
  - Single snippet: present it in its own fenced code block using ```text, with a short label above the block. Keep it self-contained and immediately pasteable.
  - Multiple snippets in one answer (e.g., several test inputs): present each snippet in its own separate fenced code block using ```text, with a short label above each block. Keep each block self-contained and immediately pasteable.
  - One snippet per block; keep it compact and immediately usable.
  - Include all necessary surrounding lines if context is required.
  - Prefer exact, single-line commands or tag examples that can be pasted verbatim.
  - Clearly label where each snippet goes (Library, Input, Context, Output, or Story reply).
