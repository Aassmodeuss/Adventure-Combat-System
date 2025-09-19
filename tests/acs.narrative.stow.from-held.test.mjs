import assert from 'node:assert/strict';
import {
  resetGlobals,
  runContext,
  runOutput,
  setInfo,
  getStoryCards,
  getState
} from './helpers/sandbox.mjs';

// Stow directly from Held (no pickup tags in the stow action)

resetGlobals();
setInfo({ actionCount: 3 });

// Install internal cards
runContext();
runOutput();

// Seed: create Held via a prior non-stored pickup tag (previous turn setup)
runOutput({ text: '<!pickup>item=bolt pistol;qty=1;secured=yes;store=no;reason=inspect</pickup>' });

let sc = getStoryCards();
let held = sc.find((c) => /Held/i.test(c.title));
assert.ok(held, 'Held card missing in seed');
assert.match(held.entry || '', /bolt pistol\s+x1/i, 'Held seed missing bolt pistol');

// Action: stow via narrative only (no pickup tags this turn)
runOutput({ text: 'You holster your bolt pistol and step out.' });

sc = getStoryCards();
held = sc.find((c) => /Held/i.test(c.title));
const inv = sc.find((c) => /Inventory/i.test(c.title));
assert.ok(inv, 'Inventory card missing after stow');

// Held cleared
assert.ok(!/bolt pistol/i.test(held.entry || ''), 'Held should be cleared after stow');

// Inventory Items now includes bolt pistol x1
const itemsSectionMatch = /Items:\s*([^;\]]*)/i.exec(inv.entry || '');
const itemsSection = (itemsSectionMatch && itemsSectionMatch[1]) || '';
assert.match(itemsSection, /bolt pistol\s+x1/i, 'Inventory should list bolt pistol x1 after stow');

// Status message
const st = getState();
assert.match(st.message, /Stowed:\s*bolt pistol\s+x1/i, 'Stow status message missing');

console.log('stow from Held narrative-only test ok');
