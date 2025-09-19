import assert from 'node:assert/strict';
import {
  resetGlobals,
  runInput,
  runContext,
  runOutput,
  setInfo,
  getStoryCards,
  getState
} from './helpers/sandbox.mjs';

// Mixed narration + pickup: ensure non-pickup actions co-exist with a pickup action in the same output.
// Example: "You walk over to the weapon rack and pick up the plasma pistol." + <!pickup> tag.

resetGlobals();
setInfo({ actionCount: 3 });

// Input expresses an intent that includes a non-pickup action and a pickup intent
runInput({ text: 'I walk over to the weapon rack and pick up the plasma pistol.' });

// Context should inject the pickup micro-prompt due to "pick up"
const { out: ctxOut } = runContext();
assert.match(ctxOut.text || '', /<!pickup>item=<singular>/i, 'Pickup micro-prompt not injected');

// Output contains narrative plus the pickup tag. The tag should be parsed and removed from visible text.
const narrative = 'You walk over to the weapon rack and pick up the plasma pistol.';
const tags =
  '<!pickup>item=plasma pistol;qty=1;secured=yes;store=yes;type=weapon;reason=test</pickup>';
const { out: outResult } = runOutput({ text: `${narrative}\n${tags}` });

// Verify Inventory card exists and weapon is categorized under Weapons, not Items
const sc = getStoryCards();
const inv = sc.find((c) => /Inventory/i.test(c.title));
assert.ok(inv, 'Inventory card missing after mixed narration + pickup');
assert.match(inv.entry, /Weapons:[^\]]*plasma pistol\s+x1/i, 'Weapon not added to Weapons');
// Ensure plasma pistol is not listed in the Items section (only in Weapons)
const itemsSectionMatch = /Items:\s*([^;\]]*)/i.exec(inv.entry || '');
const itemsSection = (itemsSectionMatch && itemsSectionMatch[1]) || '';
assert.ok(!/plasma pistol/i.test(itemsSection), 'Weapon should not appear under Items');

// Confirm user-visible output no longer contains the pickup tag
assert.ok(!/<!pickup>/.test(outResult.text || ''), 'Pickup tag leaked into visible output');

// Confirm a succinct status message was emitted
const st = getState();
assert.match(st.message, /Inventory updated:/i, 'No status message after pickup');

console.log('mixed narration + pickup test ok');
