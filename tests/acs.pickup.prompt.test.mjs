import assert from 'node:assert/strict';
import {
  resetGlobals,
  runInput,
  runContext,
  runOutput,
  setInfo,
  getStoryCards,
  getState
} from './helpers/sandbox.mjs';

// Phase 1 expansion — Input heuristics + Context micro-prompt for pickup adjudication

resetGlobals();
setInfo({ actionCount: 3 });

// Turn: Input — user expresses pickup intent
runInput({ text: 'I grab the medkit and scoop up two magazines.' });

// Context — micro-prompt should be appended to text
const { out: ctxOut } = runContext();
assert.match(
  ctxOut.text || '',
  /<s>.*<!pickup>item=<singular>/i,
  'Pickup micro-prompt not injected'
);

// Output — simulate the model emitting tags in response to the prompt
const tags = [
  '<!pickup>item=medkit;qty=1;secured=yes;reason=obvious_pickup</pickup>',
  '<!pickup>item=magazine;qty=2;secured=yes;reason=ammo</pickup>'
].join('\n');
runOutput({ text: tags });

// Verify Inventory updated
const sc = getStoryCards();
const inv = sc.find((c) => /Inventory/i.test(c.title));
assert.ok(inv, 'Inventory card missing after pickup adjudication flow');
assert.match(inv.entry, /Items:\s*[^;\]]*medkit\s+x1/i);
assert.match(inv.entry, /Items:\s*[^;\]]*magazine\s+x2/i);

// Message confirms update
const st = getState();
assert.match(st.message, /Inventory updated:/i);
