/// <reference no-default-lib="true"/>
/// <reference lib="es2022"/>

/**
 * - Scripting API: https://help.aidungeon.com/scripting
 * - Scripting Guidebook: https://github.com/magicoflolis/aidungeon.js/blob/main/Scripting%20Guidebook.md
 * @template {<T extends string | null, S extends boolean>(text: T, stop: S, hookType: "context") => { text: T; stop?: S; }} ModifierFN
 */
const hook = ((currentHook = 'context') => {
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
   *   text = onContext_SAE(text);
   *
   *   return { text }
   *   // Or return { text, stop }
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
      const enabled = mc?.cache?.settings?.acsEnabled && mc?.cache?.settings?.acsAutoPickup;
      if (!enabled || mc?.cache?.generating) return { text };
      const job = state?.ACS?.pickup;
      if (job?.requested === true) {
        // Throttle and handle AID flow: Do/Say adds +1 (input), then +1 (context)
        const t = mc.actionCount || 0;
        const lastInjected = job.lastInjected ?? -1;
        if (lastInjected !== t && (job.turn === t || job.turn + 1 === t)) {
          const rawPrefix = mc?.cache?.settings?.acsTagPrefix || '';
          const prefix = rawPrefix.replace(/:$/, '');
          const ns = prefix ? `${prefix}:` : '';
          const tagName = `${ns}pickup`;
          const prompt = `<s>Using Recent_Story, World_Lore, and Story_Summary, decide whether the player's last action attempts to pick up a discrete item. Narrate the outcome naturally. If the pickup succeeds, append exactly one machine tag at the very end: <!${tagName}>item=<singular>;qty=<int|1>;store=yes|no;secured=yes|no;reason=<2-4w></${tagName}>. Use store=yes only if the item is being put away for later (inventory), otherwise store=no for temporary hold/inspect. If no pickup or it fails, omit the tag. Do not mention tags or the system.</s>`;
          // Append our micro-prompt at the end
          text = (text || '') + (text?.endsWith('\n') ? '' : '\n') + prompt;
          // Mark injected and clear request
          state.ACS.pickup = { requested: false, turn: job.turn, lastInjected: t };
          // Debug breadcrumb (prints next Output)
          mc.message('ACS: pickup micro-prompt appended (hook)');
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
