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

// Setup base install
resetGlobals();
setInfo({ actionCount: 3 });
runContext();
runOutput();

// Seed held item
runOutput({
  text: 'You grab it. <!pickup>item=laser pistol;qty=1;secured=yes;store=no;reason=test</pickup>'
});
{
  const held = getCard('Held');
  assert.ok(held, 'Held card should exist');
  assert.equal(getListEntry(held, 'Held'), 'laser pistol x1');
}

// STOW scenario: slide back into my backpack
bumpTurn();
runContext({ text: 'You slide the laser pistol back into my backpack.' });
runOutput({ text: 'You slide the laser pistol back into my backpack.' });
{
  const held = getCard('Held');
  const inv = getCard('Inventory');
  assert.equal(getListEntry(held, 'Held'), '', 'Held should be empty after stow scoring');
  assert.equal(getListEntry(inv, 'Items'), 'laser pistol x1', 'Inventory should contain pistol');
}

// DROP scenario: place the laser pistol back on the table
bumpTurn();
runContext({ text: 'You place the laser pistol back on the table.' });
runOutput({ text: 'You place the laser pistol back on the table.' });
{
  const inv = getCard('Inventory');
  assert.equal(getListEntry(inv, 'Items'), '', 'Inventory should be empty after drop scoring');
}

// Ambiguous no-op: set it aside (no container or surface noun)
// Re-seed held
runOutput({
  text: 'You pick it up. <!pickup>item=medallion;qty=1;secured=yes;store=no;reason=test</pickup>'
});
{
  const held = getCard('Held');
  assert.equal(getListEntry(held, 'Held'), 'medallion x1');
}

bumpTurn();
runContext({ text: 'You set it aside thoughtfully.' });
runOutput({ text: 'You set it aside thoughtfully.' });
{
  const held = getCard('Held');
  const inv = getCard('Inventory');
  // Expect no movement (ambiguous scoring difference < 2)
  assert.equal(getListEntry(held, 'Held'), 'medallion x1');
  assert.notEqual(
    getListEntry(inv, 'Items'),
    'medallion x1',
    'Item should not move to inventory on ambiguous aside'
  );
}

console.log('stow/drop scoring baseline tests ok');
