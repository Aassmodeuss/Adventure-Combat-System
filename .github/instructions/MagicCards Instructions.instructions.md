---
applyTo: '**'
---

# MagicCards — AI agent instructions for creating, editing, debugging, and troubleshooting

This document teaches an AI assistant how to work productively and safely in this repository to build, modify, and troubleshoot MagicCards for AI Dungeon. It encodes the project’s concepts, constraints, and “gotchas” so the AI can propose or make correct changes with minimal back-and-forth.

Use this as the single source of truth when authoring code or docs in this repo.

## Scope and success criteria

- Produce edits that run inside the AI Dungeon scripting sandbox without breaking other scripts in a scenario.
- Respect MagicCards’ lifecycle and constraints (turn flow, hooks, generating flag, memory bank requirements).
- Prefer minimal, targeted diffs; don’t reformat unrelated code.
- Verify basic quality gates: no syntax errors, project lints/types cleanly, and manual smoke steps are documented.

## Repository map (what each file is for)

- `src/Library.js` — The core MagicCards implementation and runtime. Defines class `MagicCards`, bootstraps `globalThis.mc` and `globalThis.MagicCards`. Most feature work happens here.
- `src/Input.js` — Hook scaffold for AI Dungeon onInput. Lets external scripts register modifiers via `hook(fn)` that will run before MagicCards finalizes.
- `src/Context.js` — Hook scaffold for onModelContext. Same `hook(fn)` pattern.
- `src/Output.js` — Hook scaffold for onOutput. Same `hook(fn)` pattern.
- `types/*.d.ts` — Strongly-typed references to AI Dungeon’s scripting API surface and MagicCards internals; read these when you need authoritative shapes.
- `README.md` — User-facing install and usage guide (copy/paste instructions for AI Dungeon scenario sections). Also includes a detailed FAQ with supported/unsupported patterns.
- `assets/logo.png` — Project logo.
- `eslint.config.js`, `prettier.config.js`, `tsconfig.json` — Lint/format/type config.

Optional (runtime/build):

- `dist/` — Prebuilt copies of scripts. Keep in sync with `src/` if you need to publish.
- `ACS/ACS Library 0.6.3.78.js` — External library available at runtime (read-only here unless you are explicitly updating compatibility).

## AI Dungeon scripting model — mental model for changes

Authoritative docs: https://help.aidungeon.com/scripting

Key globals (see `types/SharedLibraryTypes.d.ts`):

- `text` (string|null) — Hook input/output payload; what you return will be used.
- `stop` (boolean|undefined) — If true, halts loop; only valid in specific contexts.
- `history` (array) — Recent turns with `text`, `type`.
- `storyCards` (array of StoryCard) — In-adventure cards the runner can read/modify.
- `state` (object) — Persistent per-adventure state. MagicCards persists its cache at `state.MagicCards`.
- `info` (object) — Session metadata. Of note: `info.actionCount` and (in Context) `info.maxChars`, `info.contextTokens` may exist.

Hooks and turn flow (summarized from types + code):

- Continue: `+1 → onContext → onOutput`
- Do/Say/Story: `+1 → onInput → +1 → onContext → onOutput`
- Retry→Continue: `+1 → onContext → onOutput → -1 → +1 → onContext → onOutput`

Returning empty `text` in Input/Output throws user-facing errors; avoid unless intended. Returning `stop:true` halts progression with a user-facing error depending on hook.

## MagicCards lifecycle — what runs when

Primary entry: `new MagicCards(OPTIONS)` at the bottom of `src/Library.js` sets up `globalThis.mc`.

Important flags and invariants:

- `mc.cache.hook` rotates across hooks; `#hook()` computes the next one.
- `mc.cache.generating` gates 3rd-party modifiers: when `true`, modifier functions registered via `hook()` are NOT executed. Don’t rely on them during card generation.
- Installation detection: `mc.installed = (turn >= 3) && (enabled || hook==='input')`. Rewinds can flip this; don’t persist assumptions across rewinds.
- At turn 3 in Context, MagicCards tries to create/pin internal “SETTINGS”, “DEBUG”, and database cards unless hidden. If Memory Bank is disabled, MagicCards pushes a warning and disables itself.
- Disabling MagicCards for a turn: set `mc.cache.disabled = true` (see README “Temporarily disable”). Input treats system-like inputs (`<s>`, `<system>`, `[system:`, `##`, or bold \*\*) as a signal to disable for that turn.

When are hooks executed inside MagicCards?

- `input()` parses `/MC` or `/AC` slash commands, manipulates queue/settings, and prints status lines.
- `context()` cleans and augments context, updates/pins cards, enqueues “Retrieve”/“Compress” jobs, and injects AI instructions between `<s> ... </s>` if `cache.generating` is true.
- `output()` consumes AI output to build PLists, creates/updates story cards, handles progress bars, and manages cooldowns/summary.

Key constraints:

- Unsupported modifiers: Async/Generator/Promises or functions named AutoCards/SmartCards/MagicCards are rejected.
- Supported returns from `hook(fn)`: object `{text,stop?}`, array `[text,stop]`, or a function that returns either; strings are accepted but not recommended.
- PList format must remain strict: `[CAT:TRAIT(DESC)[,...]; ...]`. MagicCards validates and truncates.

## Safe editing checklist (AI)

- Do not rename or remove `#modifier()` or its global registration; it is the finalizer that saves state and echoes messages.
- Do not reformat large sections of `src/Library.js`. Make focused edits and preserve public APIs on `mc`.
- Any change to `Options.createDefault()` must keep invariants:
  - `settings.cooldown >= 3`.
  - `database[i].limit.category === database[i].category.length` after edits.
  - If `settings.useSmallModel === true`, then `settings.autoRetrieve` must be false.
- If updating `database.instruction.ai` text, preserve markers `$990` and `$991` (they translate to `<s>` and `</s>`), `$1/$2/$3/$992` placeholders as used by the wrapper.
- When adding slash commands, only touch the command-parsing branch in `input()` and keep existing semantics (combine outputs, reserved name checks, queue behaviors).
- When emitting text to the player, prefer `mc.message(...)` for message history and keep console output minimal.

## Extending features

### 1) Add a new Story Card category or change categories

- Edit `Options.createDefault().database` entries. For Characters/Locations, keep `category` first element as `"Name"`; MagicCards relies on this.
- Update `instruction.example` and `instruction.user` if the output shape changes.
- Keep `limit.category` in sync (MagicCards recalculates from length, but instructions may reference it).
- Test in Context (turn ≥3): verify the internal card for the type is created/updated and the description/entry reflect your changes.

### 2) Add a new slash command

- In `input()`, extend the name-matching `else if` chain. Follow the pattern of existing commands:
  - Use `emoji = '⚠️'` for state-change/status lines.
  - Provide a single-line descriptive message; let progress be handled later.
  - Avoid triggering generation when unnecessary.
- Document your new command in `README.md` → “Input Commands”.

### 3) Customize default behavior

- Change top-level `OPTIONS` in `src/Library.js`. This sets initial toggles (e.g., enable autoHistory/retrieve or set a different default cooldown). Keep cooldown ≥3.
- For per-card behavior, update the `magicId` fields via `storyCards.edit(sc, undefined)`; do not mutate raw `storyCards` entries directly.

### 4) Interop with other scripts

- Use the `hook()` wrappers in `src/Input|Context|Output.js` to register pure, synchronous modifiers. Never return a Promise; don’t name functions AutoCards/SmartCards/MagicCards.
- Remember: modifiers are skipped during `mc.cache.generating === true` by design.
- If another script still defines `modifier = (...) => {}`, see README → FAQ for the `mcModifier` workaround if you can’t remove those modifiers.

## Debugging and troubleshooting

Symptoms → Likely cause → Fix:

- MagicCards doesn’t “install” (no SETTINGS/DEBUG cards by turn 3)
  - Cause: Memory Bank disabled or hook ordering not reached Context.
  - Fix: Enable “MEMORY BANK” (Gameplay → Memory System → Memory Bank). Continue to turn 3. Check DEBUG card and `state.message` outputs.

- Slash command says “Already in queue” or “Already exists”
  - Cause: `cache.dataQueue` contains a name matching your input or a Story Card already exists with that name.
  - Fix: Use `/MC clear` to reset queue/cache. Try a different name (not colliding with reserved types).

- `autoRetrieve` doesn’t trigger
  - Cause: `useSmallModel` is true; this combination is invalid and auto disabled.
  - Fix: Set `useSmallModel: false` in SETTINGS card or in defaults.

- Summaries don’t appear or cards don’t compress
  - Cause: Card `autoHistory` disabled or cooldown not reached.
  - Fix: Enable `autoHistory` and ensure `defaultCooldown`/`cooldown` are configured. Use `/MC compress` to force.

- Output breaks PList format or gets meta-commentary
  - Cause: Instructions in `database.instruction.ai` not strict enough for current model.
  - Fix: Tighten rules, emphasize “NEVER break format” and remove leaky guidance. Keep `$990...$991` system markers.

- Progress stalls at <100%
  - Cause: Not all categories loaded or retry budget (`limit.retry`) reached.
  - Fix: Ensure AI produces missing categories or reduce the category list; check DEBUG card for `data.loaded` and `progress`.

- Rewinds flip `mc.installed` unexpectedly
  - Cause: `info.actionCount`-based detection by design.
  - Fix: Don’t gate permanent state on `installed`; read `state.MagicCards` and proceed defensively.

- Conflicts with AutoCards/SmartCards
  - Cause: Parallel automatic Story Card scripts are incompatible.
  - Fix: Uninstall conflicting scripts. MagicCards will throw if such function names are passed to `hook()`.

Helpful tools:

- DEBUG card contains `cache.data` snapshot and `cache.errors` as description.
- `state.message` collects session messages; they print on Output.
- Use `/MC clear` to reset queue and cache without removing cards.

## Manual smoke test (AI Dungeon)

1. Install scripts per README:
   - Library: paste `dist/Library.js` content between `//#region Magic Cards` fences in your scenario’s Library.
   - Input/Context/Output: paste the corresponding `dist/*.js` files into each section.
   - Ensure no other script defines `modifier = (...) => {}` unless you applied the `mcModifier` workaround.
2. Start a fresh adventure. Advance to turn 3.
3. Verify SETTINGS and DEBUG cards exist. If not, enable Memory Bank.
4. Use slash commands:
   - `/MC Veyne; a stern knight` (creates a character card)
   - `/MC retrieve` (enqueues a scan of context/memory)
   - `/MC compress` (forces summaries)
5. Observe Output progress bars and messages; ensure created cards have populated PList entries and appropriate cooldowns.

## Project quality gates (local repo)

- Node ≥ 20 and pnpm ≥ 10 (see `package.json` engines).
- Commands:
  - Lint: `pnpm run lint`
  - Format check: `pnpm run format:check`
  - Typecheck: `pnpm run typecheck`
- Don’t add runtime dependencies unnecessarily. This repo ships plain JS for AI Dungeon; TypeScript is for types only.

## Public API cheat-sheet (what scripts may rely on)

- Globals: `globalThis.mc` (instance), `globalThis.MagicCards` (class)
- `mc.installed: boolean` — heuristic install-state.
- `mc.actionCount: number` — derived from `info.actionCount - cache.turnsSpent`.
- `mc.history: {index,text,rawText,type}[]` — sanitized recent history with punctuation/emoji removed for processing.
- `mc.StoryCard({...}): {id,index,card,error?}` — find-or-create by (keys/entry/type/title/id/pin); recursive with timeout.
- `mc.storyCards.get(title)` — fetch by normalized id/title.
- `mc.storyCards.create({...})` — build new card with default `magicId` and safe triggers.
- `mc.storyCards.edit(sc, [type], [defaults])` — read/modify `id` envelope; returns `{ card, save(), toString() }` when editing.
- `mc.PList.from(...strings)` — parse/merge PList text; returns `{ list, toString() }`.
- `mc.PList.data.get(isOutput, ...{text})` — load categories from AI output; returns `{ complete, list, raw, extra }`.
- `mc.queue({...})` — build a `dataQueue` entry respecting current database limits and sanitization.

## Editing patterns (examples and pitfalls)

- To change model instructions for Characters only, update the `ai` string under the Characters entry in `Options.createDefault().database`. Keep `$990/$991` wrappers and `$992` for the output format example.
- To adjust cooldown defaults globally, set `OPTIONS.settings.cooldown` at the top, and let per-card `defaultCooldown` sync via `storyCards.edit`.
- To hide internal cards by default, seed `settings.hiddenCards` accordingly (lowercased type names). The code already pushes database types into `hiddenCards` as defaults.
- When adding new categories, remember the 2000-char story card limit enforced by `MagicCards.constant.storyCard`; the code will truncate and may drop categories from the end.

## Edge cases to consider

- Empty/null/blank strings: use `isBlank`/`isEmpty` equivalents; the runtime normalizes whitespace and removes zero-width or null chars.
- Large/slow generations: the `progress`/`retry` logic reduces required categories to avoid deadlocks.
- Concurrency: generation queue is serialized; don’t assume parallel jobs.
- Timeouts: `StoryCard()` retries a couple of times before returning an error wrapper.
- Permissions: The AI Dungeon sandbox restricts async/Promise and direct network; don’t introduce those.

## When to update README vs. code

- User-facing behavior changes (new commands, changed defaults) → update `README.md`.
- Internal-only changes to prompts or categories that don’t alter user interaction → no README changes needed, but consider a short note in `state.message` upon first run.

## References

- AI Dungeon Scripting: https://help.aidungeon.com/scripting
- Scripting Guidebook (project author): https://github.com/magicoflolis/aidungeon.js/blob/main/Scripting%20Guidebook.md
- This repo’s README (installation + FAQ): `README.md`

---

If you are an AI assistant applying edits, leave a short, skimmable “what changed and why” note in your response, and run the basic quality gates when you change code.
