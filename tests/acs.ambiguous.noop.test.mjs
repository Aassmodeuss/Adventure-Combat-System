import assert from 'node:assert/strict';
import {
  resetGlobals,
  runContext,
  runOutput,
  setInfo,
  getStoryCards,
  getState
} from './helpers/sandbox.mjs';

// Ambiguous phrasing no-op: "set it aside" should not stow or drop anything

resetGlobals();
setInfo({ actionCount: 3 });

// Install internal cards
runContext();
runOutput();

// Seed Held with an item
runOutput({ text: '<!pickup>item=artifact;qty=1;secured=yes;store=no;reason=inspect</pickup>' });

let sc = getStoryCards();
let held = sc.find((c) => /Held/i.test(c.title));
assert.ok(held, 'Held card missing after seed');
assert.match(held.entry || '', /artifact\s+x1/i, 'Held seed missing artifact');

// Ambiguous phrasing should do nothing
runOutput({ text: 'You set it aside for a moment and think.' });

sc = getStoryCards();
held = sc.find((c) => /Held/i.test(c.title));
const inv = sc.find((c) => /Inventory/i.test(c.title));
const itemsSectionMatch = /Items:\s*([^;\]]*)/i.exec(inv.entry || '');
const itemsSection = (itemsSectionMatch && itemsSectionMatch[1]) || '';

// Verify no mutation: still in Held; Inventory untouched
assert.match(held.entry || '', /artifact\s+x1/i, 'Ambiguous phrasing should not change Held');
assert.ok(!/artifact/i.test(itemsSection), 'Ambiguous phrasing should not affect Inventory');

// Verify no stow/drop messages were emitted on this turn
const st = getState();
assert.ok(!/Stowed:/i.test(st.message || ''), 'No stow message expected');
assert.ok(!/Dropped:/i.test(st.message || ''), 'No drop message expected');

console.log('ambiguous phrasing no-op test ok');
