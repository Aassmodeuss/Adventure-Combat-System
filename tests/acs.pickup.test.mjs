import assert from 'node:assert/strict';
import {
  resetGlobals,
  runContext,
  runOutput,
  setInfo,
  getStoryCards,
  getState
} from './helpers/sandbox.mjs';

// Phase 1 — Inventory pickup adjudication

resetGlobals();
setInfo({ actionCount: 3 });

// Install cards and enable ACS defaults
runContext();
runOutput();

// Simulate model emitting two pickup tags (one secured, one not)
const text = [
  '<!pickup>item=medkit;qty=1;secured=yes;reason=obvious_pickup</pickup>',
  '<!pickup>item=magazine;qty=2;secured=yes;reason=ammo</pickup>',
  '<!pickup>item=shadow;qty=1;secured=no;reason=not-a-pickup</pickup>'
].join('\n');

runOutput({ text });

// Inventory card should exist and contain Items category
const sc = getStoryCards();
const inv = sc.find((c) => /Inventory/i.test(c.title));
assert.ok(inv, 'Inventory card missing');
assert.ok(/Items:/i.test(inv.entry || ''), 'Inventory PList missing Items category');

// Items should contain medkit x1 and magazine x2
assert.match(inv.entry, /medkit\s+x1/i);
assert.match(inv.entry, /magazine\s+x2/i);

// State message should include update summary
const st = getState();
assert.match(st.message, /Inventory updated:.*medkit.*magazine/i);
