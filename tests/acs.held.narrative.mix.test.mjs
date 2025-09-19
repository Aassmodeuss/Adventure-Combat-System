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

// Mixed narration + non-stored pickup: ensure secured=yes, store=no goes to Held, not Inventory.

resetGlobals();
setInfo({ actionCount: 3 });

// Input includes a non-pickup action and a pickup intent
runInput({ text: 'I walk over to the weapon rack and pick up the plasma pistol.' });

// Context should inject pickup micro-prompt based on intent
const { out: ctxOut } = runContext();
assert.match(ctxOut.text || '', /<!pickup>item=<singular>/i, 'Pickup micro-prompt not injected');

// Output: narrative + pickup tag marked as not stored
const narrative = 'You walk over to the weapon rack and pick up the plasma pistol.';
const tags =
  '<!pickup>item=plasma pistol;qty=1;secured=yes;store=no;type=weapon;reason=inspect</pickup>';
const { out: outResult } = runOutput({ text: `${narrative}\n${tags}` });

const sc = getStoryCards();
// Held card should include the pistol
const held = sc.find((c) => /Held/i.test(c.title));
assert.ok(held, 'Held card missing');
assert.match(held.entry || '', /Held:\s*[^;\]]*plasma pistol\s+x1/i, 'Item not added to Held');

// Inventory should not list the item under Items or Weapons
const inv = sc.find((c) => /Inventory/i.test(c.title));
assert.ok(inv, 'Inventory card missing');
const itemsSectionMatch = /Items:\s*([^;\]]*)/i.exec(inv.entry || '');
const weaponsSectionMatch = /Weapons:\s*([^;\]]*)/i.exec(inv.entry || '');
const itemsSection = (itemsSectionMatch && itemsSectionMatch[1]) || '';
const weaponsSection = (weaponsSectionMatch && weaponsSectionMatch[1]) || '';
assert.ok(!/plasma pistol/i.test(itemsSection), 'Non-stored item should not appear under Items');
assert.ok(
  !/plasma pistol/i.test(weaponsSection),
  'Non-stored weapon should not appear under Weapons'
);

// Tag should be stripped from visible output
assert.ok(!/<!pickup>/.test(outResult.text || ''), 'Pickup tag leaked into output');

// Status message should indicate Held update
const st = getState();
assert.match(st.message, /Held \(not stored\):/i, 'Held status message missing');

console.log('mixed narration + non-stored pickup (Held) test ok');
