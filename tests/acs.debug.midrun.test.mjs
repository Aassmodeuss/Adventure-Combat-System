import assert from 'node:assert/strict';
import {
  resetGlobals,
  runContext,
  runOutput,
  setInfo,
  getStoryCards,
  getState
} from './helpers/sandbox.mjs';

// Mid-run enable test for acsDebug

resetGlobals();
// Simulate advancement to just after install (turn 3 context already ran once). We set 3 then run output to mimic a normal flow.
setInfo({ actionCount: 3 });
runContext();
runOutput();

let acs = getStoryCards().find((c) => /ACS DEBUG/i.test(c.title));
assert.ok(!acs, 'ACS DEBUG should not exist before enabling acsDebug');

// Enable mid run
const st = getState();
st.MagicCards.settings = st.MagicCards.settings || {};
st.MagicCards.settings.acsDebug = true;
// Need another context cycle (turn 4) for ACS DEBUG card creation
setInfo({ actionCount: 4 });
runContext();
runOutput();

acs = getStoryCards().find((c) => /ACS DEBUG/i.test(c.title));
assert.ok(acs, 'ACS DEBUG not created after enabling');
assert.equal(typeof acs.id, 'string');
assert.ok(acs.id.startsWith('{'), 'ACS DEBUG id not JSON encoded after enabling');

console.log('midrun debug enable test ok');
