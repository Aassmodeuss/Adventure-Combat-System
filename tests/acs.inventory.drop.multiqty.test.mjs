import assert from 'node:assert/strict';
import {
  resetGlobals,
  runContext,
  runOutput,
  setInfo,
  getStoryCards,
  getState
} from './helpers/sandbox.mjs';

// Drop-from-Inventory multi-quantity behavior: decrement from x2 -> x1, then remove at x1 -> 0

resetGlobals();
setInfo({ actionCount: 3 });

// Install internal cards
runContext();
runOutput();

// Seed Inventory with power cell x2 (stored + secured)
runOutput({ text: '<!pickup>item=power cell;qty=2;secured=yes;store=yes;reason=seed</pickup>' });

let sc = getStoryCards();
let inv = sc.find((c) => /Inventory/i.test(c.title));
assert.ok(inv, 'Inventory card missing after seed');
let itemsSectionMatch = /Items:\s*([^;\]]*)/i.exec(inv.entry || '');
let itemsSection = (itemsSectionMatch && itemsSectionMatch[1]) || '';
assert.match(itemsSection, /power cell\s+x2/i, 'Seed should create power cell x2');

// First drop should decrement to x1
runOutput({ text: 'You set the power cell down on the table.' });
sc = getStoryCards();
inv = sc.find((c) => /Inventory/i.test(c.title));
itemsSectionMatch = /Items:\s*([^;\]]*)/i.exec(inv.entry || '');
itemsSection = (itemsSectionMatch && itemsSectionMatch[1]) || '';
assert.match(itemsSection, /power cell\s+x1/i, 'First drop should decrement to x1');
let st = getState();
assert.match(st.message, /Dropped:\s*power cell\s+x1/i, 'First drop message missing');

// Second drop should remove completely
runOutput({ text: 'You put the power cell down on the rack.' });
sc = getStoryCards();
inv = sc.find((c) => /Inventory/i.test(c.title));
itemsSectionMatch = /Items:\s*([^;\]]*)/i.exec(inv.entry || '');
itemsSection = (itemsSectionMatch && itemsSectionMatch[1]) || '';
assert.ok(!/power cell/i.test(itemsSection), 'Second drop should remove power cell entirely');
st = getState();
assert.match(st.message, /Dropped:\s*power cell\s+x1/i, 'Second drop message missing');

console.log('inventory multi-quantity drop test ok');
