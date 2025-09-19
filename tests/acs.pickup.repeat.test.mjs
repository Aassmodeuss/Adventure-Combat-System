import assert from 'node:assert/strict';
import { resetGlobals, runContext, runOutput, setInfo, getStoryCards } from './helpers/sandbox.mjs';

// Repeated identical pickup tags should accumulate counts without duplicating prior textual entries.
// Scenario: model emits the same pickup tag (power cell qty=2) across two separate outputs.
// Expected final Inventory: Items: power cell x4  (single entry, collapsed)

resetGlobals();
setInfo({ actionCount: 3 });

// Install baseline (turn 3 context/output)
runContext();
runOutput();

// First pickup batch (2 power cells)
runOutput({ text: '<!pickup>item=power cell;qty=2;secured=yes;reason=test</pickup>' });

// Second pickup batch (same again)
runOutput({ text: '<!pickup>item=power cell;qty=2;secured=yes;reason=test</pickup>' });

const sc = getStoryCards();
const inv = sc.find((c) => /Inventory/i.test(c.title));
assert.ok(inv, 'Inventory card missing after repeated pickups');

// Should show aggregated count x4
assert.match(inv.entry, /power cell\s+x4/i, 'Aggregated count missing (expected x4)');

// Should NOT contain multiple separate escalating entries like x2, x4, x8, etc.
assert.doesNotMatch(
  inv.entry,
  /power cell\s+x2.*power cell/i,
  'Found intermediate duplicate entry (x2) alongside aggregated result'
);

// Should not contain duplicate listing of x4 more than once
const occurrences = (inv.entry.match(/power cell\s+x4/gi) || []).length;
assert.equal(
  occurrences,
  1,
  'power cell x4 appears more than once, expected single collapsed entry'
);

console.log('repeated pickup aggregation test ok');
