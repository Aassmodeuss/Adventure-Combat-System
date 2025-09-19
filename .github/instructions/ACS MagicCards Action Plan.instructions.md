---
applyTo: '**'
---

North star principles
Narrative-first adjudication: model decides success/failure/partial based on relative skills/gear, not RPG numbers.
Machine-readable tags to capture outcomes(we need to confirm our tagging system doesn't conflict with MagicCards’ existing tags or mechanics that delay processes when detecting system commands); convert to Story Cards.
Compact, modular prompts in <s>...</s> so we don’t bloat context.
Reuse MagicCards’ strengths: database types, queue, PList parsing, progress, and card compression.

Current status (Sep 2025)

- Done — Phase 1: Inventory pickup adjudication
  - Context micro-prompt injection for pickup intent, gated per action to avoid duplicates.
  - Output parser for up to 3 <!pickup> tags with optional namespace; tags are always stripped from visible text.
  - Inventory card authoritative rebuild with Items vs Weapons separation; weapons are excluded from Items.
  - Held vs Inventory routing: secured yes + store no goes to Held; secured yes + store yes goes to Inventory.
  - Idempotency for delete+continue: duplicate tag application is suppressed only when the micro-prompt was injected for the same action and the canonical tag hash matches.
  - Status messages emitted for Inventory/Held updates.

- Done — Stow vs Drop heuristic (unconditional, lightweight)
  - Lexicon + scoring model implemented with destination classification (player containers vs surfaces) and back into/on semantics.
  - Special handling for “place back …” and “set … down” improves DROP detection.
  - Runs during Output; no-ops on ambiguity; logs to ACS DEBUG; applies authoritative rebuilds to Held/Inventory.

- Tests and quality gates
  - Comprehensive tests added for pickup idempotency, mixed narration with pickups, Held routing, dialogue stow/drop, stow/drop from Held, multi-quantity drop, and ambiguous no-op.
  - Lint, format, and typecheck passing.

Next

- Phase 2 (Gear stats) and beyond remain pending; see phases below. Optional follow-up: gate verbose scoring logs behind an acsDebug toggle.

Compatibility and tag behavior

- MagicCards only disables itself for a turn when the user’s Input looks like a system message (<s>, <system>, [system:, ##, or bold **…**). Our ACS prompts are injected in Context and tags appear in Output, so they won’t trigger disable.
- We will strip all ACS tags after parsing to keep user-visible output clean.
- Micro-prompts will be throttled (one per topic per turn) and aggregated into a single <s>…</s> system segment to minimize token cost and avoid collisions with MC’s own generation block.
  New Story Card types (PList categories)
  We’ll add these to MagicCards’ database with tight schemas (each a small PList for stability):

Player Skills: [Engineering, Combat, Ranged, FirstAid, Stealth, Survival, Arcana, Other] with relative levels (Novice → Master) and recent use notes.
Magic Schools: [Schools, Proficiency, Costs, Risks, Limiters, KnownSpells, Other] adaptable per world.
Inventory: [Items, Consumables, KeyItems, Materials, Ammo, Notes]; items as “name xN” (no weights/nums in rules, N is count text).
Weapons: per-weapon card with [Name, Mode, Ammo, Condition, DamageType, Notes] using relative descriptors: “pristine/worn/jammed”, “burst/overcharge”, “laser/thermal/kinetic/psychic/sonic/other”.
Armor: per-armor card with [Name, KineticClass, ThermalClass, DirectedEnergyClass, PsychicClass, SonicClass, OtherClass, Condition, DamageLog].
Shields (separate): per-shield card with [Type: Tech|Magic, State, Strength, RegenRate (tech), DrainRate (magic), Notes, DamageLog].
Injuries: [Active, Healed, Notes]; entries like “left forearm—deep laceration (bleeding)” to keep it natural; no HP.
Factions & Reputation: [Factions, Reputation, Standing, Taboos, Allies, Enemies, Technology, Tactics, Notes].

NPC Relations (separate): [NPC, Relationship, Trust, History, Promises, Grudges].

Equipped Gear (tiny helper cards):

- Equipped Weapon: [Name]
- Equipped Armor: [Name]
- Active Shield: [Name]

ACS Settings (inside MagicCards SETTINGS or separate section): toggles for ACS features.
ACS DEBUG: last tags seen, pending jobs, errors (for troubleshooting).
Tags (contracts the model emits; we parse on Output)
Keep names compatible with ACS where sensible but scoped to MC:

Injury: <!inj>brief sentence of injury with body location and severity</inj>
Heal: <!heal>concise summary of healing applied/result</heal>
Pickup: <!pickup>item=<singular>;qty=<int or 1>;secured=yes|no;reason=<2-4w></pickup>
Item Stats:
Weapon: <!itemStats>type=weapon;title=<exact>;cond=<desc>;ammo=<desc>;dmg=<DamageType>;mode=<single|burst|overcharge|auto>;desc=<6-14w></itemStats>
Armor: <!itemStats>type=armor;title=<exact>;directed=<rel>;thermal=<rel>;kinetic=<rel>;psychic=<rel>;sonic=<rel>;other=<rel>;cond=<desc>;desc=<6-14w></itemStats>
Shield: <!itemStats>type=shield;title=<exact>;kind=<tech|magic>;strength=<rel>;regen=<low|med|high>;drain=<low|med|high>;state=<ready|down|recharging>;desc=<6-14w></itemStats>
Armor/Shields Damage: <!armorDmg>type=<damageType>;tier=<none|moderate|exact|defeated>;notes=<2-6w></armorDmg>
Reputation: <!rep>name=<faction|npc>;delta=<up|down|bigup|bigdown>;reason=<2-6w></rep>
Equip/Switch (optional quality-of-life): <!equip>weapon|armor|shield=<title></equip>
All tags are stripped from user-visible output after processing.

Tag namespace (optional)

- Add a toggle to prefix tags (e.g., acs:), so tags can appear as <!acs:inj>…</acs:inj>. We will parse both prefixed and unprefixed forms. Default: no prefix.

Phased roadmap
We’ll build in small, testable increments. Each phase includes prompts, parsers, cards, and tests.

Phase 1 — Inventory pickup adjudication (lowest risk, immediate utility)
Input:
Add light heuristics in Input.js to detect likely pickup intents (use your ACS verb lists but simplified; exclude false positives like “take cover”).
When detected, enqueue a small “Pickup Adjudication” job that injects a focused <s>...</s> prompt on Context:
“Decide if user intent is to pick up a discrete item; if yes/no, emit <!pickup> tag with item name, qty, secured yes/no, and one-line reason. No meta.”
Context:
If a pickup job is pending, append the prompt at the end of text inside <s>...</s>.
Output:
Parse up to 3 <!pickup> tags, merge into Inventory card (create if missing), and print a status line.
Story Cards:
Create Inventory card with simple PList categories.
Acceptance:
Natural pickup lines like “I grab the medkit and two mags” produce inventory additions; “I take cover” produces secured=no reason=not-a-pickup.
Phase 2 — Weapon/Armor/Shield stat capture (relative, no RPG numbers)
Commands:
/MC gear <name> queues a stat generation job for that item if not already carded.
Context:
Focused <s>...</s> prompts per item (one at a time) to emit <!itemStats> in our simplified schema.
Output:
Parse itemStats tags and create/update per-item cards: Weapons, Armor, Shield.
Inventory tie-in:
When a new item is picked up, optionally auto-queue stat gen for unique gear (configurable).
Equip tracking:

- Support <!equip>weapon|armor|shield=<title></equip> to update Equipped/Active cards.
- Allow mode toggles via <!equip>mode=<single|burst|overcharge|auto></equip> without forcing a full stats refresh.
  Acceptance:
  After pickup of “laser pistol,” a Weapon card exists with mode/cond/ammo/damage type in relative form and a short lore description.
  Phase 3 — Injuries and healing loop
  Context:
  Append a compact guidance block (only once per turn) asking the model to emit <!inj> and <!heal> tags when narration implies injury or healing. Keep it zero-instruction if nothing relevant.
  Output:
  Parse tags into Injuries card; maintain Active vs Healed sections.
  Print short status messages.
  Acceptance:
  Combat narration produces concise injury tags, stored with body location and severity.
  Phase 4 — Armor and shield damage interaction
  Model guidance:
  In Context, add a brief “damage adjudication” line once per turn to emit <!armorDmg> when applicable (and allow <!heal> for repairs).
  Tech vs Magic Shield logic:
  Tech shields: block second if magic shield active, regenerate slowly each turn, enter a reboot cycle for a set number of turns before recharging if fully depleted; state cycles Depleted → Reboot → Ready → Recharging → Ready; track condition and emitter damage notes in card.
  Magic shields: block first, drain by narrative load; when strength reaches “spent,” model declares end-of-spell; no regen, must be recast.
  Output:
  Update Armor and Shield cards’ DamageLog, State, Strength descriptors based on tags.
  Acceptance:
  Narration that implies hits causes shield/armor updates in cards with relative wording.
  Phase 5 — Player skills and progression (usage-driven, narrative levels)
  Detection:
  On Output, detect skill-relevant actions via simple verb maps (engineering, first aid, stealth, ranged, etc.).
  Progression:
  Track usage counters in state but present only relative levels (Novice/Apprentice/Journeyman/Expert/Master) in the Player Skills card.
  Periodically compress into a succinct “recent practice” note.
  Context:
  When user attempts a skillful action, inject a tiny <s> hint that reports current proficiency and suggests narrative difficulty so the model can decide success/failure/partial.
  Acceptance:
  Repeated use nudges proficiency labels upward; model makes outcome decisions naturally.
  Phase 6 — Spellcasting system (world-flexible)
  Commands:
  /MC magic schools: <list> to seed schools for the world.
  Detection:
  Input/Context: detect “cast/invoke/channel …” lines (use your castWords list).
  Prompts:
  Inject minimal <s> guidance reporting the PC’s proficiency in relevant school(s), typical costs/risks, and request the model to narrate and emit injuries/repairs as needed.
  Output:
  If a spell erects a shield, create/update Magic Shield card (with drain rate descriptors).
  Acceptance:
  Casting narrative uses current school proficiency; costs/risks appear without numbers; shield spells are tracked.
  Phase 7 — Factions, reputation, and relations
  Output:
  Parse <!rep> tags to adjust Faction/NPC Relations cards.
  Context:
  On notable interactions, add a tiny <s> nudge to request a rep delta emission if warranted.
  Acceptance:
  Consistent faction behavior, tactics, technology, enemies, allies and rep drift reflected in cards.
  Phase 8 — Polishing and compression
  Use MagicCards’ autoHistory to summarize Weapons/Armor damage logs and Injuries to keep cards concise.
  Add user toggles in SETTINGS:
  acs.enabled, acs.autoItemStats, acs.autoPickup, acs.autoInjury, acs.autoRep, acs.shields.techRegen, acs.prompts.detail, acs.tagPrefix, acs.shieldOrder
  Conflict control:
  Ensure when MC is “generating” a queued job, other ACS micro-prompts throttle (one micro-prompt per turn).
  Prompt patterns (compact)
  We’ll follow MC’s <$990/$991> style to wrap:

Pickup adjudication (Context):
“If player intent is to pick up a tangible item, emit <!pickup>item=<singular>;qty=<int|1>;secured=yes|no;reason=<2-4w></pickup>. Else omit.”
Item stats (Context, focused):
“For ‘<name>’, emit <!itemStats>…</itemStats> using relative descriptors, no numbers, no meta.”
Injury/heal (Context, global once/turn):
“If narration implies injury or healing this turn, emit concise <!inj> or <!heal> tag; otherwise omit.”
Armor/Shields damage (Context, global once/turn):
“If armor or shields take damage, emit <!armorDmg>…</armorDmg> (tech shields block first; magic shields drain).”
Skill/spellcasting hint (Context, opportunistic):
“PC proficiency: X in Y; decide difficulty and narrate success/partial/failure; emit tags as needed. No numbers.”
All prompts are short, stacked at the end of Context, and omitted if not applicable to conserve tokens.

Micro‑prompt orchestration

- Single system segment per Context turn. If MC is already generating a job, append ACS micro-prompts to the same <s>…</s> block (at the bottom). If MC is idle, create one compact <s>…</s> block for the ACS prompts that fired.
- Throttle to at most one ACS micro-prompt per topic per turn (pickup, itemStats, injury/heal, armorDmg, spellcast, reputation) to limit tokens and avoid noise.

Canonical vocabularies (standardize outputs)

- Skill levels: Novice, Apprentice, Journeyman, Expert, Master.
- Injury severity: graze, minor, moderate, serious, critical.
- Condition: pristine, serviceable, worn, damaged, broken.
- Shield strength: faint, moderate, robust, heavy-duty.
- Rates: slow, steady, rapid.
- Armor classes (relative): choose one scheme and stick to it (e.g., none, light, medium, heavy, extreme).

Data retention & compression policy

- Keep only the last N (e.g., 8) entries in DamageLog and Active injuries to avoid card bloat.
- Merge duplicate Inventory items (e.g., “medkit x3”).
- Let autoHistory summarize older logs into concise Events/Notes lines.
- Authoritative rebuild policy: When a category’s contents can shrink to empty (e.g., Inventory Items after DROP/STOW), prefer rebuilding the entire category line from the in‑memory canonical map instead of incremental merge edits. This prevents stale ghost entries when counts hit zero. Any future inventory‑style categories (e.g., Weapons or other item sublists) managed incrementally MUST adopt the same authoritative rebuild approach to remain consistent.

Stow vs Drop — heuristic classification strategy (ACS)

Goal: Reliably distinguish STOW (move item into player inventory) from DROP (remove from Held / Inventory and leave in the environment) despite overlapping natural language.

Core meanings:

- STOW: Player secures an item into carried personal storage (backpack, pocket, holster, sheath, belt, pouch, pack, sling, harness, scabbard, bandolier, etc.). Item remains accessible later.
- DROP: Player relinquishes the item to an external surface / location or discards it (ground, table, rack, shelf, chest (unowned), crate, altar, floor, etc.).

Multi‑layer decision pipeline:

1. Normalize: lowercase, trim, collapse whitespace, simple clause split.
2. Item reference: match Held first, then Inventory; resolve pronouns (it/them) via state.acs.lastItemRef.
3. Verb extraction: categorize as direct stow, direct drop, or ambiguous (put/place/set/lay/slide/return).
4. Destination phrase: capture tokens after verb until punctuation or clause break; look for (into|in|inside|within|onto|on|upon|back on|back into|back onto).
5. Destination classify:

- Player container lexicon (stow): backpack, pack, rucksack, satchel, pouch, pocket, belt, holster, sheath, bandolier, sling, harness, scabbard.
- Surface / environment lexicon (drop): ground, dirt, floor, sand, mud, table, counter, bench, rack, shelf, altar, crate, barrel, box, chest, locker, pedestal, ledge, rock, stump.
- Neutral storage (drop unless possessive): chest, crate, locker, cabinet, drawer, coffer, safe, container.

6. Origin tracking: On pickup, record origin + lastSurface if the narrative includes a surface (e.g., "from the rack"). origin='environmentSurface' helps interpret later "back on" phrases as DROP.
7. "Back" semantics:

- back into + player container → strong STOW.
- back on/onto/upon + surface (and origin was surface) → strong DROP.
- return to <container> vs return to <table> distinguishes by destination class.

8. Scoring model (additive features):

| Feature                                | Stow + | Drop + |
| -------------------------------------- | ------ | ------ |
| Direct stow verb                       | +4     | 0      |
| Direct drop verb                       | 0      | +4     |
| Ambiguous verb                         | +0.5   | +0.5   |
| Destination player container           | +3     | 0      |
| Destination surface                    | 0      | +3     |
| Possessive (my/your) + container       | +2     | 0      |
| "back on/onto/upon"                    | 0      | +2     |
| "back into" + container                | +2     | 0      |
| origin=environmentSurface & back on    | 0      | +2     |
| origin=environmentSurface & back into  | +1     | 0      |
| Discard semantics (abandon/throw away) | 0      | +5     |

Decision thresholds:

- stowScore - dropScore ≥ 2 → STOW.
- dropScore - stowScore ≥ 2 → DROP.
- Otherwise ambiguous: perform no move (safe default) or (optionally) request a model micro-tag for clarification.

9. Ambiguity fallback (optional): inject a one-off micro-prompt asking model to emit <!acsIntent>item=<name>;action=stow|drop</acsIntent> when scores are inconclusive.
10. Logging & idempotence: Log scores to ACS DEBUG. Skip mutation if resulting state would be unchanged.

State extensions (per item):
state.MagicCards.acs.itemMeta[itemName] = { origin, lastSurface, lastAction }

Implementation notes:

- Encapsulate logic in classifyItemAction() returning { decision, scores, reason }.
- Keep lexicons as frozen arrays near ACS section for easy maintenance.
- Maintain authoritative rebuild of Inventory after any STOW/DROP change to avoid ghost entries.

Test cases to add:

- back on surface vs back into pack (surface origin influence)
- possessive container ("into my chest" vs "into the chest")
- ambiguous no-op ("set it aside")
- discard verbs ("abandon the rifle")
- pronoun resolution ("pick up the pistol" … "stow it in the pack")

Future refinement:

- Extend destination parsing to handle "on top of" → treat final noun as surface.
- Add passive voice support ("is placed back on the rack").
- Optional ML scoring (still rule-based fallback) if false positives emerge.

Settings (ACS) — live under SETTINGS card (acs.\*)

- acs.enabled: on|off
- acs.autoPickup, acs.autoItemStats, acs.autoInjury, acs.autoRep: on|off
- acs.prompts.detail: minimal|normal (controls micro-prompt verbosity)
- acs.shields.techRegen: slow|steady|rapid
- acs.shieldOrder: magicFirst|techFirst (default: magicFirst)
- acs.tagPrefix: '' | 'acs:' (default: '')

Commands (piggyback on /MC)

- /MC acs on|off
- /MC acs gear <name>
- /MC acs schools: <list>
- /MC acs shield-order magic|tech
- /MC acs detail minimal|normal
- /MC acs clear (clears ACS micro-queues only)

World flexibility for magic

- Magic Schools card stores per-world Costs, Risks, and Limiters; micro-prompts echo these so the model follows world rules without hard-coding.

Migration & interop (optional)

- Detect existing ACS-style Story Cards and offer a one-time conversion into the new MC-backed categories and formats.
- Provide a status message “Convert ACS cards now? (manual step)” to keep this explicit and opt-in.

Risk check: tags and system interactions

- Tags won’t disable MagicCards; only user Input that looks like a system message does. We inject prompts in Context and parse tags in Output.
- Continue using <s>…</s> wrappers (not <system> or [system:]) to align with MC’s behavior.
- After parsing, we always remove tags from Output text to avoid leaking machine markup into the narrative.

Decision gates (defaults before implementation)

- Tag prefix default: '' (no prefix). We’ll still support 'acs:' if enabled.
- Shield order default: magicFirst.
- Canonical vocab sets: adopt lists above.
- Commands namespace: use /MC acs … to avoid command proliferation.
- One system-segment aggregator per Context turn: yes.

Minimal code changes per phase
Library.js:
Extend Options.createDefault().database with new types and instruction templates.
Add parsers in output() for new tags; update/create specific cards accordingly.
Add small context injectors (micro-prompts) gated by SETTINGS and per-turn throttles.
Input.js:
Add pickup/spell/equip intent detectors; queue micro-jobs (like “Pickup” or “Gear stats”).
Context.js:
No heavy logic—just ensures mc.cache.hook='context' and lets MC handle injections.
Output.js:
No separate logic unless you want to pre/post-process; MC output parsing lives in Library.js.
We’ll keep diffs minimal and localized with feature guards.

Test plan (per phase)
Manual smoke in AI Dungeon:
Phase 1: “I grab the medkit and two magazines” → Inventory updated; “I take cover” → secured=no.
Phase 2: “/MC gear laser pistol” → Weapon card with relative stats appears.
Phase 3: Take a hit → Injuries card gets one-line injury; heal → Heal tag processed.
Phase 4: Shielded hit → Shield DamageLog updates first; overflow hits Armor; tech regen occurs across turns.
Phase 5: Repeated “repair the generator” → Engineering proficiency rises from Novice to Apprentice over time.
Phase 6: “I cast a barrier” → Magic Shield card appears; drains during combat.
Phase 7: Help a faction → <!rep> up; betray → down.

Testing discipline (continuous)

- For every phase and new mechanic (prompts, parsers, card updates), add/extend tests in the Node sandbox harness under `tests/` to cover the happy path plus 1–2 edge cases (empty/null, retries, cooldown boundaries).
- Simulate Input → Context → Output turns via the helpers to validate end-to-end behavior before and after edits.
- Keep tests green before moving to the next phase; expand coverage alongside features to catch regressions early.

Assistant ops reminder — SRS change notice (Library/Input/Context/Output)

- Whenever you edit any of the core scenario scripts (SRS): `src/Library.js`, `src/Input.js`, `src/Context.js`, or `src/Output.js`, add a short note at the very end of your user-facing response titled “SRS files edited this turn”.
- List only the files that changed in that turn so the user can quickly paste the updated ones into AI Dungeon for testing.
- If no SRS files changed (e.g., only docs/tests were updated), write “none”.
- Keep the list concise (just filenames) and avoid repeating unchanged files from prior turns.
