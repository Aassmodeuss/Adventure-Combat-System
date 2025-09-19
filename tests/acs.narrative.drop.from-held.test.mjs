import assert from 'node:assert/strict';
import {
  resetGlobals,
  runContext,
  runOutput,
  setInfo,
  getStoryCards,
  getState
} from './helpers/sandbox.mjs';

// Drop directly from Held (no pickup tags in the drop action)

resetGlobals();
setInfo({ actionCount: 3 });

// Install internal cards
runContext();
runOutput();

// Seed: create Held via a prior non-stored pickup tag (previous turn setup)
runOutput({ text: '<!pickup>item=blade;qty=1;secured=yes;store=no;reason=inspect</pickup>' });

let sc = getStoryCards();
let held = sc.find((c) => /Held/i.test(c.title));
assert.ok(held, 'Held card missing in seed');
assert.match(held.entry || '', /blade\s+x1/i, 'Held seed missing blade');

// Action: drop via narrative only
runOutput({ text: 'You set the blade down on the bench and take a breath.' });

sc = getStoryCards();
held = sc.find((c) => /Held/i.test(c.title));
assert.ok(held, 'Held card missing after drop');
assert.ok(!/blade/i.test(held.entry || ''), 'Held should no longer list blade after drop');

// Inventory should not list blade (it was never stored)
const inv = sc.find((c) => /Inventory/i.test(c.title));
const itemsSectionMatch = /Items:\s*([^;\]]*)/i.exec(inv.entry || '');
const itemsSection = (itemsSectionMatch && itemsSectionMatch[1]) || '';
assert.ok(!/blade/i.test(itemsSection), 'Inventory should not contain blade');

// Status message
const st = getState();
assert.match(st.message, /Dropped:\s*blade\s+x1/i, 'Drop status message missing');

console.log('drop from Held narrative-only test ok');
