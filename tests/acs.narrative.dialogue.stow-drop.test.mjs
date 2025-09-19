import assert from 'node:assert/strict';
import {
  resetGlobals,
  runContext,
  runOutput,
  setInfo,
  getStoryCards,
  getState
} from './helpers/sandbox.mjs';

// Mixed dialogue with stow and drop actions
// Flow:
//  1) Start adventure, install baseline cards
//  2) Non-stored pickup (Held ← bolt pistol x1) with narrative
//  3) Narrative with stow verb ("holster your bolt pistol") → move Held → Inventory.Items
//  4) Narrative with drop phrasing ("set the bolt pistol down on the rack") → remove from Inventory

resetGlobals();
setInfo({ actionCount: 3 });

// Install internal cards (turn 3)
runContext();
runOutput();

// Step 2: Non-stored pickup to Held with surrounding narrative and quotes
const firstNarrative =
  'You cross the armory. "We leave soon," you mutter, then pick up the bolt pistol to inspect it.';
const pickupTag =
  '<!pickup>item=bolt pistol;qty=1;secured=yes;store=no;type=weapon;reason=inspect</pickup>';
runOutput({ text: `${firstNarrative}\n${pickupTag}` });

let sc = getStoryCards();
let held = sc.find((c) => /Held/i.test(c.title));
assert.ok(held, 'Held card missing after non-stored pickup');
assert.match(
  held.entry || '',
  /Held:\s*[^;\]]*bolt pistol\s+x1/i,
  'Held should contain bolt pistol x1'
);

// Step 3: Stow via mixed dialogue
const stowNarrative =
  'You sigh and holster your bolt pistol. "Liara is training a new helmsmen today," you say, "I should probably head up to the bridge and see what\'s going on."';
runOutput({ text: stowNarrative });

sc = getStoryCards();
held = sc.find((c) => /Held/i.test(c.title));
const inv = sc.find((c) => /Inventory/i.test(c.title));
assert.ok(held && inv, 'Held and Inventory cards should exist after stow');

// Held should be cleared
assert.ok(!/bolt pistol/i.test(held.entry || ''), 'Held should no longer list bolt pistol');

// Inventory Items should now include bolt pistol x1 (stow writes to Items category)
const itemsSectionMatch = /Items:\s*([^;\]]*)/i.exec(inv.entry || '');
const itemsSection = (itemsSectionMatch && itemsSectionMatch[1]) || '';
assert.match(
  itemsSection,
  /bolt pistol\s+x1/i,
  'Stow should add bolt pistol x1 to Inventory Items'
);

// Status message should reflect stow
let st = getState();
assert.match(st.message, /Stowed:\s*bolt pistol\s+x1/i, 'Stow status message missing');

// Step 4: Drop via mixed dialogue with "set ... down" phrasing
const dropNarrative =
  'On second thought, you set the bolt pistol down on the rack and rub your temples.';
runOutput({ text: dropNarrative });

sc = getStoryCards();
const inv2 = sc.find((c) => /Inventory/i.test(c.title));
const itemsSectionMatch2 = /Items:\s*([^;\]]*)/i.exec(inv2.entry || '');
const itemsSection2 = (itemsSectionMatch2 && itemsSectionMatch2[1]) || '';
assert.ok(
  !/bolt pistol/i.test(itemsSection2),
  'Drop should remove bolt pistol from Inventory Items'
);

// Held should remain empty regarding the pistol
const held2 = sc.find((c) => /Held/i.test(c.title));
assert.ok(held2, 'Held card missing after drop');
assert.ok(
  !/bolt pistol/i.test(held2.entry || ''),
  'Held should not contain bolt pistol after drop'
);

// Status message should reflect drop
st = getState();
assert.match(st.message, /Dropped:\s*bolt pistol\s+x1/i, 'Drop status message missing');

console.log('dialogue + stow/drop mixed action test ok');
