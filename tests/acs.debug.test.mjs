import assert from 'node:assert/strict';
import {
  resetGlobals,
  runContext,
  runOutput,
  setInfo,
  getStoryCards,
  getState
} from './helpers/sandbox.mjs';

// ACS Debug logging test
// Ensures that when acsDebug is enabled we create/update an "ACS DEBUG" Story Card
// and that at least one log line is appended after output hook executes.

resetGlobals();
// Turn 3+ needed for installation of internal cards
setInfo({ actionCount: 3 });

// Prime state with acsDebug true before hooks run
// We inject into persisted state directly so constructor merges it.
const state = getState();
state.MagicCards = state.MagicCards || {};
state.MagicCards.settings = state.MagicCards.settings || {};
state.MagicCards.settings.acsDebug = true;
state.MagicCards.settings.acsEnabled = true;
state.MagicCards.settings.acsAutoPickup = true;

// Run context (installs cards) then output (triggers base logging)
runContext();
runOutput({ text: 'The hero looks around cautiously.' });

const cards = getStoryCards();
const debugCard = cards.find((c) => /ACS DEBUG/i.test(c.title));
assert.ok(debugCard, 'ACS DEBUG card not created');

// Force an output with an ACS pickup prompt to generate additional logs
runOutput({
  text: '<!pickup>item=testwidget;qty=1;secured=yes;store=yes;reason=test</pickup>'
});

const updated = getStoryCards().find((c) => /ACS DEBUG/i.test(c.title));
assert.ok(updated?.description, 'ACS DEBUG card has no description');
// Accept either initialization line or one of the later instrumentation markers
assert.match(
  updated.description,
  /ACS debug initialized|Scanning output|pickup micro-prompt|Parsed|No pickup/i
);

// Ensure log rolling limit not exceeded for small sample
const lineCount = updated.description.split(/\n/).length;
assert.ok(lineCount <= 40, 'Log exceeded rolling window unexpectedly');

// State remains with acsDebug true
const st = getState();
assert.equal(st.MagicCards.settings.acsDebug, true, 'acsDebug setting lost');

// If pickup tag parsed, Inventory card should still be consistent
const inventory = getStoryCards().find((c) => /Inventory/i.test(c.title));
assert.ok(inventory, 'Inventory card missing after debug run');

// Test complete
