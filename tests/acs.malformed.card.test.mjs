import assert from 'node:assert/strict';
import {
  resetGlobals,
  runContext,
  runOutput,
  setInfo,
  getStoryCards,
  getState
} from './helpers/sandbox.mjs';

// Malformed internal card simulation: inject a fake internal card with missing id and ensure no crash.
resetGlobals();
setInfo({ actionCount: 3 });
runContext();
runOutput();

// Inject malformed card
const cards = getStoryCards();
cards.push({ title: 'FAKE INTERNAL', entry: '[Items: ;]', description: '', pin: true });

// Enable debug to exercise repair logic side effects
const st = getState();
st.MagicCards.settings = st.MagicCards.settings || {};
st.MagicCards.settings.acsDebug = true;

// Should not throw
runContext();
runOutput();

// Engine should have ignored malformed card (no invariant guarantee but at least not crash)
assert.ok(true, 'No crash occurred with malformed card');
console.log('malformed card test ok');
