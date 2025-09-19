import assert from 'node:assert/strict';
import {
  resetGlobals,
  runInput,
  runContext,
  runOutput,
  setInfo,
  getStoryCards
} from './helpers/sandbox.mjs';

// Idempotency test: when the pickup micro-prompt was injected this action and the model
// emits the same pickup tags twice (delete output + continue), we should only apply once.

resetGlobals();
setInfo({ actionCount: 3 });

// Input expresses pickup intent; Context should inject micro-prompt and mark lastInjected === action
runInput({ text: 'I grab two power cells and tuck them away.' });
const { out: ctxOut } = runContext();
assert.match(ctxOut.text || '', /<!pickup>item=<singular>/i, 'Pickup micro-prompt not injected');

// First Output: model emits tags (store yes, secured yes)
const tags = '<!pickup>item=power cell;qty=2;secured=yes;store=yes;reason=test</pickup>';
runOutput({ text: tags });

let sc = getStoryCards();
let inv = sc.find((c) => /Inventory/i.test(c.title));
assert.ok(inv, 'Inventory card missing after first pickup');
assert.match(inv.entry, /Items:[^\]]*power cell\s+x2/i, 'Expected power cell x2 after first apply');

// Simulate user deleting the output and pressing continue: same action, same tags replayed
runOutput({ text: tags });

sc = getStoryCards();
inv = sc.find((c) => /Inventory/i.test(c.title));
assert.ok(inv, 'Inventory card missing after second output');

// Count must remain x2 (idempotent in same action when micro-prompt injected)
assert.match(inv.entry, /Items:[^\]]*power cell\s+x2/i, 'Count should not increase on replay');
assert.doesNotMatch(inv.entry, /power cell\s+x4/i, 'Should not double-apply to x4');

console.log('pickup idempotency with prompt injection test ok');
