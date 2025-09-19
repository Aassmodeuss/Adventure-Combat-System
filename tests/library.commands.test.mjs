import assert from 'node:assert/strict';
import { resetGlobals, runInput, runOutput, setInfo, getState } from './helpers/sandbox.mjs';

// Slash command parsing and queue handling

resetGlobals();
setInfo({ actionCount: 3 });

// Queue a character generation job via /MC
const { out: inputOut } = runInput({ text: '/MC Veyne; a stern knight' });
assert.equal(typeof (inputOut.text || ''), 'string');

// After input, generating should be true (job queued)
const st1 = getState();
assert.equal(!!st1.MagicCards?.generating, true, 'Expected generating true after queue');

// Now run output cycle (may keep generating or move to active job)
runOutput();

// Clear queue
runInput({ text: '/MC clear' });
runOutput();
const st = getState();
assert.equal(!!st.MagicCards?.generating, false, 'Expected generating false after clear');
