import assert from 'node:assert/strict';
import {
  resetGlobals,
  runInput,
  runContext,
  runOutput,
  setInfo,
  getState
} from './helpers/sandbox.mjs';

// Validate that PList category loading advances progress and completes

resetGlobals();
setInfo({ actionCount: 2 });

// Queue a character job
runInput({ text: '/MC Zara; a cunning rogue' });

// Enter generating cycle (context injects prompt)
runContext();

// Simulate the model producing partial categories in output
const st0 = getState();
const jobName = st0.MagicCards?.data?.name || 'Zara';
// Pretend the model returned a partial PList for Name + one category
const partial = `Name: ${jobName}; Personality: cunning(quick_thinker)`;
// Feed through output; Library will parse its own text (we append to text mock)
runOutput({ text: partial });

// Progress should be between 0 and 100, not NaN
const stMid = getState();
assert.ok(Number.isFinite(stMid.MagicCards?.data?.progress ?? 0));

// Simulate a complete PList now
const complete = `Name: ${jobName}; Age: young; Gender: female; Personality: cunning(quick_thinker); Appearance: lean(lithe); Relationships: few_trust; Quirks: taps_fingers; Flaws: impulsive; Likes: shadows; Dislikes: loud_crowds; Occupation: thief; Backstory: orphaned; Hobbies: lockpicking; Other: none`;
runOutput({ text: complete });

// When complete, Library should create a Story Card and move to next (or idle)
const stDone = getState();
assert.ok(!stDone.MagicCards?.data?.name || stDone.MagicCards?.data?.name !== jobName);
