/// <reference no-default-lib="true"/>
/// <reference lib="es2022"/>

/**
 * - Scripting API: https://help.aidungeon.com/scripting
 * - Scripting Guidebook: https://github.com/magicoflolis/aidungeon.js/blob/main/Scripting%20Guidebook.md
 * @template {<T extends string | null, S extends boolean>(text: T, stop: S, hookType: "input") => { text: T; stop?: S; }} ModifierFN
 */
const hook = ((currentHook = 'input') => {
  if (mc.cache.hook !== currentHook) mc.cache.hook = currentHook;
  /**
   * ---
   *
   * - Add your modifier functions into this function
   * - **Modifier functions are not called when `mc.cache.generating === true`**
   *
   * ---
   *
   * _Examples:_
   *
   * ```js
   * hook((text, stop, hookType) => {
   *   // For 'Story Arc Engine' by Yi1i1i
   *   text = onInput_SAE(text);
   *
   *   return { text }
   * })
   * ```
   * @param {...ModifierFN} modifiers
   */
  const fn = (...modifiers) => {
    mc.modifiers.push(...modifiers);
    return mc;
  };
  return fn;
})();

/* This is your modifier function */
hook((text) => {
  if (typeof text === 'string') {
    try {
      const s = text.toLowerCase();
      const enabled = mc?.cache?.settings?.acsEnabled && mc?.cache?.settings?.acsAutoPickup;
      // Skip if MC is generating (modifiers are skipped anyway by MC, this is just defensive)
      if (!enabled || mc?.cache?.generating) return { text };
      // Heuristic verbs for pickup intent
      const inc = /(grab|pick\s*up|scoop\s*up|take|collect|pocket|salvage|loot|snatch)\b/;
      // Common false positives
      const exc = /(take\s+cover|take\s+a\s+look|take\s+a\s+breath|take\s+five)/;
      if (inc.test(s) && !exc.test(s)) {
        state.ACS ||= {};
        const t = mc.actionCount || 0;
        // Only set request once per turn
        const last = state.ACS.pickup?.turn ?? -1;
        if (last !== t) {
          state.ACS.pickup = { requested: true, turn: t };
        }
      }
    } catch {
      // noop
    }
  }
  return { text };
});

/* Don't modify this part */
void 0;
