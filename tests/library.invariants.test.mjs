import assert from 'node:assert/strict';
import {
  resetGlobals,
  runContext,
  runOutput,
  setInfo,
  getStoryCards,
  getState
} from './helpers/sandbox.mjs';

// Invariant test: ensure every StoryCard has a string id and internal cards use JSON id

resetGlobals();
setInfo({ actionCount: 3 });
runContext();
runOutput();

const cards = getStoryCards();
for (const c of cards) {
  assert.equal(typeof c.id, 'string', `StoryCard missing string id (title=${c.title})`);
  assert.ok(c.id.trim().length > 0, `StoryCard empty id (title=${c.title})`);
  if (/^(SETTINGS|DEBUG|ACS DEBUG)$/i.test(c.title)) {
    assert.ok(c.id.startsWith('{') && c.id.endsWith('}'), `${c.title} id not JSON encoded`);
  }
}

// Toggle acsDebug mid-run, advance turn, re-run context/output, ensure ACS DEBUG card appears and invariants hold
const st = getState();
st.MagicCards = st.MagicCards || {}; // defensive
st.MagicCards.settings = st.MagicCards.settings || {};
st.MagicCards.settings.acsDebug = true;
// Advance simulated turn to 4
setInfo({ actionCount: 4 });
runContext();
runOutput();

const cards2 = getStoryCards();
const acsDebug = cards2.find((c) => /ACS DEBUG/i.test(c.title));
assert.ok(acsDebug, 'ACS DEBUG card missing after enabling acsDebug');
assert.equal(typeof acsDebug.id, 'string');
assert.ok(acsDebug.id.startsWith('{'), 'ACS DEBUG id not normalized');

// Simulate malformed card (remove id) and ensure context repairs it
acsDebug.id = undefined;
setInfo({ actionCount: 5 });
runContext();

const cards3 = getStoryCards();
const repaired = cards3.find((c) => /ACS DEBUG/i.test(c.title));
assert.ok(repaired, 'ACS DEBUG card missing after repair pass');
assert.equal(typeof repaired.id, 'string', 'ACS DEBUG card id not repaired to string');
assert.ok(repaired.id.startsWith('{'), 'Repaired ACS DEBUG id not JSON');

console.log('invariant tests ok');
