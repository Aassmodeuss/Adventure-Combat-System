import assert from 'node:assert/strict';
import { resetGlobals, runContext, runOutput, setInfo, getStoryCards } from './helpers/sandbox.mjs';

// Repeated Held (store=no) pickups should aggregate in the Held card without duplication.
// Scenario:
//  1) Output: store=no crystal shard x1 (secured)
//  2) Output: store=no crystal shard x2 (secured)
// Expect Held card Held: crystal shard x3 (single entry) and Inventory unaffected.

resetGlobals();
setInfo({ actionCount: 3 });
runContext();
runOutput();

// First batch (held single)
runOutput({ text: '<!pickup>item=crystal shard;qty=1;secured=yes;store=no;reason=first</pickup>' });

// Second batch (held +2)
runOutput({
  text: '<!pickup>item=crystal shard;qty=2;secured=yes;store=no;reason=second</pickup>'
});

const sc = getStoryCards();
const poss = sc.find((c) => /Held/i.test(c.title));
assert.ok(poss, 'Held card missing after held pickups');
assert.match(poss.entry, /Held:[^\]]*crystal shard\s+x3/i, 'Held count not aggregated to x3');

// No duplicate earlier x1 or x2 fragments
assert.doesNotMatch(
  poss.entry,
  /crystal shard\s+x1.*crystal shard/i,
  'Duplicate held x1 still present'
);
assert.doesNotMatch(
  poss.entry,
  /crystal shard\s+x2.*crystal shard/i,
  'Duplicate held x2 still present'
);

// Only one aggregated entry
const shardOccurrences = (poss.entry.match(/crystal shard\s+x3/gi) || []).length;
assert.equal(shardOccurrences, 1, 'crystal shard x3 appears more than once');

// Inventory should not have crystal shard stored
const inv = sc.find((c) => /Inventory/i.test(c.title));
if (inv) {
  assert.doesNotMatch(inv.entry, /crystal shard/i, 'Held-only item leaked into Inventory');
}

console.log('held repeated pickup aggregation test ok');
