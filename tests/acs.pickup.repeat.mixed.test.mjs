import assert from 'node:assert/strict';
import { resetGlobals, runContext, runOutput, setInfo, getStoryCards } from './helpers/sandbox.mjs';

// Mixed repeated pickups (weapon + normal item) should aggregate cleanly across categories.
// Scenario:
//  1) Output: weapon laser pistol x1, item power cell x2
//  2) Output: weapon laser pistol x1, item power cell x2 (again)
// Expect Inventory:
//   Weapons: laser pistol x2 (single entry)
//   Items: power cell x4 (single entry)
// No duplicate earlier counts like x1 or x2 repeated.

resetGlobals();
setInfo({ actionCount: 3 });
runContext();
runOutput();

// First batch
runOutput({
  text: [
    '<!pickup>item=laser pistol;qty=1;secured=yes;type=weapon;reason=first</pickup>',
    '<!pickup>item=power cell;qty=2;secured=yes;reason=first</pickup>'
  ].join('\n')
});

// Second batch (repeat same pickups)
runOutput({
  text: [
    '<!pickup>item=laser pistol;qty=1;secured=yes;type=weapon;reason=second</pickup>',
    '<!pickup>item=power cell;qty=2;secured=yes;reason=second</pickup>'
  ].join('\n')
});

const sc = getStoryCards();
const inv = sc.find((c) => /Inventory/i.test(c.title));
assert.ok(inv, 'Inventory card missing after mixed repeated pickups');

// Aggregated counts
assert.match(inv.entry, /Weapons:[^\]]*laser pistol\s+x2/i, 'Weapon count not aggregated to x2');
assert.match(inv.entry, /Items:[^\]]*power cell\s+x4/i, 'Item count not aggregated to x4');

// Ensure no duplicate older counts linger
assert.doesNotMatch(
  inv.entry,
  /laser pistol\s+x1.*laser pistol\s+x2/i,
  'Duplicate weapon entries present'
);
assert.doesNotMatch(
  inv.entry,
  /power cell\s+x2.*power cell\s+x4/i,
  'Duplicate item entries present'
);

// Ensure only one aggregated entry each
const lpOccurrences = (inv.entry.match(/laser pistol\s+x2/gi) || []).length;
const pcOccurrences = (inv.entry.match(/power cell\s+x4/gi) || []).length;
assert.equal(lpOccurrences, 1, 'laser pistol x2 appears more than once');
assert.equal(pcOccurrences, 1, 'power cell x4 appears more than once');

console.log('mixed repeated pickup aggregation test ok');
