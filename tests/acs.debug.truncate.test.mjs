import assert from 'node:assert/strict';
import {
  resetGlobals,
  runContext,
  runOutput,
  setInfo,
  getStoryCards,
  getState,
  acsLogMany
} from './helpers/sandbox.mjs';

// Test: ACS DEBUG rolling window truncates to last 40 lines (including initialization)
// Steps:
// 1. Enable acsDebug via settings before first context.
// 2. Generate > 50 log lines.
// 3. Ensure only 40 retained and ordering preserved (oldest dropped, newest kept).

resetGlobals();
setInfo({ actionCount: 3 });
// Prime context so install occurs
runContext();
runOutput();

// Enable acsDebug in persisted state and rerun context to create card
const st = getState();
st.MagicCards = st.MagicCards || {};
st.MagicCards.settings = st.MagicCards.settings || {};
st.MagicCards.settings.acsDebug = true;
setInfo({ actionCount: 4 });
runContext();
runOutput();

// Emit 55 lines in a single VM context so timestamps remain consistent and windowing logic applies
acsLogMany(55, 'line');

// After spamming, run a context/output cycle to ensure any buffer flush (should be none now)
setInfo({ actionCount: 5 });
runContext();
runOutput();

const cards = getStoryCards();
const debug = cards.find((c) => /ACS DEBUG/i.test(c.title));
assert.ok(debug, 'ACS DEBUG card missing');
const lines = (debug.description || '').split(/\n+/).filter(Boolean);
assert.ok(lines.length <= 40, `Expected <=40 lines, got ${lines.length}`);
// Expect exact window of last 40 emitted lines: line-16 .. line-55
const expectedFirst = 'line-16';
const expectedLast = 'line-55';
assert.ok(
  lines.some((l) => l.includes(expectedLast)),
  'Expected last window line missing: ' + expectedLast + '\n' + lines.join('\n')
);
assert.ok(
  !lines.some((l) => /line-15/.test(l)),
  'Oldest truncated line (line-15) should not be present'
);
assert.ok(
  lines.some((l) => l.includes(expectedFirst)),
  'Expected first retained window line missing: ' + expectedFirst
);
// Ensure earliest retained line corresponds to most recent 40 window => lines 16..55 retained
const hasLine15 = lines.some((l) => l.includes('line-15'));
const hasLine16 = lines.some((l) => l.includes('line-16'));
assert.equal(hasLine15, false, 'line-15 should have been truncated out of window');
assert.equal(hasLine16, true, 'line-16 should be first retained line in window');

console.log('acs debug truncation test ok');
