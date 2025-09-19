import assert from 'node:assert/strict';
import {
  resetGlobals,
  runContext,
  runOutput,
  getStoryCards,
  setInfo,
  bumpTurn
} from './helpers/sandbox.mjs';

function getCard(title) {
  return getStoryCards().find((c) => (c?.title || '').toLowerCase() === title.toLowerCase());
}

function getListEntry(card, key) {
  if (!card) return '';
  const text = (card.entry || '').toString();
  const lower = text.toLowerCase();
  const needle = `${key.toLowerCase()}:`;
  const i = lower.indexOf(needle);
  if (i < 0) return '';
  const start = i + needle.length;
  const rest = text.slice(start);
  const endCandidates = [rest.indexOf(';'), rest.indexOf(']')].filter((x) => x >= 0);
  const end = endCandidates.length ? Math.min(...endCandidates) : rest.length;
  return rest.slice(0, end).replace(/;$/, '').trim().replace(/^,\s*/, '').trim();
}

resetGlobals();
setInfo({ actionCount: 3 });
runContext();
runOutput();

// Seed held item (not stored) so that we test place-back -> should treat as drop OR stow? We expect it to go to Inventory.
runOutput({
  text: 'You pick it up. <!pickup>item=plasma pistol;qty=1;secured=yes;store=no;reason=testing</pickup>'
});

{
  const held = getCard('Held');
  assert.ok(held, 'Held card should exist');
  const list = getListEntry(held, 'Held');
  assert.equal(list, 'plasma pistol x1');
}

// Use phrasing the previous logic missed: place the plasma pistol back on the rack.
// Expectation: pistol removed from Held and NOT added to Inventory (surface return acts like drop, not stow).

bumpTurn();
runContext({ text: 'You place the plasma pistol back on the weapon rack.' });
runOutput({ text: 'You place the plasma pistol back on the weapon rack.' });

{
  const held = getCard('Held');
  const inv = getCard('Inventory');
  const heldList = getListEntry(held, 'Held');
  const invItems = getListEntry(inv, 'Items');
  assert.equal(heldList, '', 'Held should be empty after placing back');
  assert.equal(invItems, '', 'Inventory should remain empty after placing back on a surface');
}

// Second variant phrase using 'drop ... back onto'

bumpTurn();
runContext({ text: 'You nod and drop the plasma pistol back onto the table.' });
runOutput({ text: 'You nod and drop the plasma pistol back onto the table.' });

{
  const held = getCard('Held');
  const inv = getCard('Inventory');
  const heldList = getListEntry(held, 'Held');
  const invItems = getListEntry(inv, 'Items');
  assert.equal(heldList, '', 'Held remains empty');
  assert.equal(invItems, '', 'Inventory should be empty after dropping from inventory');
}

console.log('place-back tests ok');
