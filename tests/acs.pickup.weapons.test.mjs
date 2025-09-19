import assert from 'node:assert/strict';
import {
  resetGlobals,
  runContext,
  runOutput,
  setInfo,
  getStoryCards,
  getState
} from './helpers/sandbox.mjs';

// Ensure weapon-tagged pickups land in the Weapons category of Inventory

resetGlobals();
setInfo({ actionCount: 3 });

// Install internal cards
runContext();
runOutput();

// Feed a weapon pickup and a normal item pickup
const text = [
  '<!pickup>item=laser pistol;qty=1;secured=yes;type=weapon</pickup>',
  '<!pickup>item=medkit;qty=2;secured=yes</pickup>'
].join('\n');

runOutput({ text });

const sc = getStoryCards();
const inv = sc.find((c) => /Inventory/i.test(c.title));
assert.ok(inv, 'Inventory card missing');
assert.ok(/Weapons:/i.test(inv.entry || ''), 'Weapons category missing in Inventory');

// Weapons category should contain the weapon with count
assert.match(inv.entry, /Weapons:\s*[^;\]]*laser\s+pistol\s+x1/i);

// Items should still contain normal items
assert.match(inv.entry, /Items:\s*[^;\]]*medkit\s+x2/i);

// Message should mention both updates (order not enforced)
const st = getState();
assert.match(st.message, /Inventory updated:/i);
assert.match(st.message, /laser\s+pistol\s+x1/i);
assert.match(st.message, /medkit\s+x2/i);
