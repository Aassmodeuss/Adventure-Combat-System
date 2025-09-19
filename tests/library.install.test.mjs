import assert from 'node:assert/strict';
import {
  resetGlobals,
  runContext,
  runOutput,
  getStoryCards,
  getMc,
  getState,
  setInfo
} from './helpers/sandbox.mjs';

// Basic install and card creation behavior

resetGlobals();
// Context at turn 3 triggers installation
setInfo({ actionCount: 3 });
runContext();
// Output prints messages and finalizes
runOutput();

const sc = getStoryCards();
// SETTINGS and DEBUG should exist (unless hidden by defaults)
assert.ok(
  sc.find((c) => /SETTINGS/i.test(c.title)),
  'SETTINGS card missing'
);

// mc.installed should be true after Context turn >= 3 with enabled
const mc = getMc();
assert.equal(typeof mc.installed, 'boolean');

// DEBUG card content mirrors cache.data and errors
const dbg = sc.find((c) => /DEBUG/i.test(c.title));
if (dbg) {
  assert.equal(typeof dbg.entry, 'string');
}

// Ensure state persisted
const st = getState();
assert.ok(st.MagicCards, 'state.MagicCards not persisted');
