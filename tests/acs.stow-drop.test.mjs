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

// Ensure installation by starting at turn 3
setInfo({ actionCount: 3 });
runContext();
runOutput();
// Seed a held item via pickup tag parsing
runOutput({
  text: 'You pick it up. <!pickup>item=medkit;qty=1;secured=yes;store=no;reason=need it now</pickup>'
});

{
  const poss = getCard('Held');
  if (poss) console.log('Held.entry:', poss.entry);
  assert.ok(poss, 'Held card should exist after held pickup');
  const held = getListEntry(poss, 'Held');
  console.log('Held parsed:', held);
  assert.equal(held, 'medkit x1');
}

// Now stow it via narrative verb
bumpTurn();
runContext({ text: 'I stow the medkit in my pack.' });
runOutput({ text: 'I stow the medkit in my pack.' });

{
  const poss = getCard('Held');
  const inv = getCard('Inventory');
  console.log('After stow Held.entry:', poss?.entry);
  console.log('After stow Inventory.entry:', inv?.entry);
  const held = getListEntry(poss, 'Held');
  const items = getListEntry(inv, 'Items');
  assert.equal(held, '', 'Held should be empty after stow');
  assert.equal(items, 'medkit x1', 'Inventory should contain stowed item');
}

// Drop it from inventory via narrative verb
bumpTurn();
runContext({ text: 'I set the medkit down and leave.' });
runOutput({ text: 'I set the medkit down and leave.' });

{
  const inv = getCard('Inventory');
  const items = getListEntry(inv, 'Items');
  assert.equal(items, '', 'Inventory should be empty after drop');
}

console.log('stow/drop tests ok');
