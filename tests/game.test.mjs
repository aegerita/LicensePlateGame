import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import {
  correction, defaultPlayers, importTrip, interpret, markdown, outcome, playerError, recordPlate,
  region, regionNames, matchingRegions, removePlate, standings, suggestions, tripRoute, tripTitle, undo, updatePlayers, validDate,
} from '../game.ts';

const trip = {
  id: '1', date: '2024-06-15', from: 'Portland', to: 'Seattle',
  players: [{ id: 0, name: 'Alex' }, { id: 1, name: 'Riley' }],
  sightings: [], finished: false,
};

function claim(game, player, value, custom = false) {
  const result = recordPlate(game, player, value, custom);
  assert.ok(result.game, result.error);
  return result.game;
}

test('64 canonical regions, postal codes, accents and suggestions', () => {
  assert.equal(new Set(regionNames).size, 64);
  assert.deepEqual(matchingRegions(''), regionNames);
  assert.equal(matchingRegions('QC')[0], 'Quebec');
  assert.equal(matchingRegions('Atlantis').length, 0);
  for (const name of regionNames) assert.equal(region(name), name);
  assert.equal(region('D.C.'), region('Washington, D.C.'));
  assert.equal(region('Québec'), region('qc'));
  assert.equal(region('PEI'), region('PE'));
  assert.equal(region('NL'), region('Newfoundland & Labrador'));
  assert.equal(region('WA'), 'Washington');
  assert.equal(suggestions('ma')[0], 'Massachusetts');
  assert.ok(suggestions('new b').includes('New Brunswick'));
  assert.ok(!validDate('2026-02-29') && validDate('2028-02-29'));
});

test('optional endpoints keep custom places, expand codes and never leave a dangling arrow', () => {
  assert.deepEqual(tripRoute('  ', ''), { from: '', to: '' });
  assert.equal(tripTitle(tripRoute('', '')), 'Road trip');
  assert.equal(tripTitle(tripRoute('  São Paulo ', '')), 'From São Paulo');
  assert.equal(tripTitle(tripRoute('', '東京')), 'To 東京');
  assert.equal(tripTitle(tripRoute('qc', ' Ciudad de México ')), 'Quebec → Ciudad de México');
  assert.equal(tripTitle({ ...tripRoute('', ''), name: 'Holiday' }), 'Holiday');
  assert.match(markdown({ ...trip, ...tripRoute('', '京都') }), /^\*\*To 京都 · /);
});

test('route regions, duplicates, undo, custom entries and finish', () => {
  let game = claim({ ...trip, from: 'Ontario' }, 0, 'ON');
  assert.equal(standings(game)[0].plates.length, 1);
  game = claim(game, 1, 'MA');
  assert.match(recordPlate(game, 0, 'Massachusetts', true).error, /Riley/);
  game = claim(undo(game), 0, 'Massachusetts');
  assert.ok(recordPlate(game, 1, 'Atlantis').error);
  game = claim(game, 1, ' Atlantis ', true);
  assert.match(recordPlate(game, 0, 'atlantis', true).error, /Riley/);
  const ended = { ...game, finished: true };
  assert.equal(undo(ended), ended);
  assert.ok(recordPlate(ended, 1, 'Alberta').error);
  assert.equal(trip.sightings.length, 0);
});

test('player defaults keep order and reject invalid saved lists', () => {
  assert.deepEqual(defaultPlayers(), trip.players);
  assert.deepEqual(defaultPlayers([' Ana ', 'Sam']), [{ id: 0, name: 'Ana' }, { id: 1, name: 'Sam' }]);
  assert.deepEqual(defaultPlayers(['Mei']), [{ id: 0, name: 'Mei' }]);
  for (const invalid of [null, 'Ana', [], [' '], ['Ana', 'ana'], [1]]) {
    assert.throws(() => defaultPlayers(invalid));
  }
});

test('rename keeps plates, ties share first, removal releases plates', () => {
  assert.ok(playerError([{ name: ' Alex ' }, { name: 'alex' }]));
  assert.ok(playerError([{ name: '  ' }]));
  let game = claim(claim(trip, 1, 'BC'), 0, 'NY');
  game = updatePlayers(game, [{ id: 0, name: 'Morgan' }, trip.players[1]]);
  assert.equal(outcome(game), 'Morgan and Riley tie!');
  assert.deepEqual(standings(game)[0].plates, ['New York']);
  game = updatePlayers(game, [trip.players[1]]);
  assert.equal(claim(game, 1, 'NY').sightings.length, 2);
});

test('speech accepts only unambiguous final matches and suggests manual corrections', () => {
  const voice = (transcript, confidence = 0.9) => ({ transcript, confidence });
  const parse = (...phrases) => interpret(phrases, trip.players);
  assert.equal(parse(voice('Alex Maine', -1)).clear, true);
  assert.deepEqual(parse(voice('Riley saw Québec.')).options, [{ playerId: 1, region: 'Quebec' }]);
  assert.equal(parse(voice('Alex Maine', 0.25)).clear, false);
  assert.equal(parse(voice('Alex Maine'), voice('Alex Maryland')).clear, false);
  assert.equal(parse(voice('Alex Atlantis'), voice('Riley Maine')).clear, false);
  assert.equal(parse(voice('Alex saw Atlantis')).options.length, 0);
  assert.equal(interpret([voice('Mary Ann, saw New York!')], [{ id: 2, name: 'Mary Ann' }]).clear, true);
  assert.deepEqual(correction('Alec saw Main', trip.players), { playerId: 0, region: 'Maine' });
});

test('the sharing example matches the game and imports unchanged', () => {
  const game = claim(claim(claim(trip, 0, 'OR'), 1, 'WA'), 0, 'ID');
  const plan = readFileSync(new URL('../License Plate Game.md', import.meta.url), 'utf8');
  const example = plan.split('```markdown')[1].split('```')[0].trim();
  assert.equal(markdown(game), example);
  assert.equal(markdown(importTrip(example)), example);
});

test('shared trips restore the route, title, date, scores and each player’s plates', () => {
  const tied = claim(claim(trip, 1, 'QC'), 0, 'Atlantis', true);
  for (const game of [
    trip, tied, claim(trip, 1, 'VA'),
    { ...trip, name: 'Holiday · 東京', from: 'Kyoto', to: 'Osaka' },
    { ...trip, name: 'From home', from: '', to: '' },
    { ...trip, name: 'Overnight', from: '', to: 'Montréal' },
    { ...trip, name: 'Weekend', from: 'Paris', to: '' },
    { ...trip, from: '', to: '東京' }, { ...trip, from: 'Lima', to: '' },
    { ...trip, players: defaultPlayers(['Sam']), from: '', to: '' },
  ]) {
    const message = markdown(game);
    const restored = importTrip(message);
    assert.ok(restored.finished);
    assert.equal(restored.name, game.name ?? '');
    assert.equal(restored.from, game.from);
    assert.equal(restored.to, game.to);
    assert.equal(restored.date, game.date);
    assert.equal(markdown(restored), message);
    assert.equal(importTrip(message, [restored]), restored);
    assert.equal(markdown(importTrip(message.replaceAll('**', '').replaceAll('\n- ', '\r\n• '))), message);
  }
});

test('older results import visible details and match an existing trip without overwriting it', () => {
  const named = { ...claim(claim(trip, 1, 'NV'), 0, 'UT'), name: 'Holiday', finished: true };
  const legacy = markdown(named).replace('From: Portland\nTo: Seattle\n\n', '');
  const restored = importTrip(legacy);
  assert.equal(restored.name, 'Holiday');
  assert.equal(restored.from, '');
  assert.equal(restored.to, '');
  assert.equal(restored.sightings.length, 2);
  assert.equal(importTrip(legacy, [named]), named);
  assert.notEqual(importTrip(markdown({ ...named, to: 'Paris' }), [named]), named);
});

test('reject incomplete results, impossible dates, duplicate plates and conflicting scores', () => {
  const text = markdown(claim(claim(trip, 0, 'MA'), 1, 'ME'));
  for (const invalid of [
    '', 'Hi', text + '\nextra', text.replace('Jun 15', 'Feb 30'),
    text.replace('- Maine', ''), text.replace('- Maine', '- MA'), text.replace('- Maine', '- Massachusetts'),
    text.replace('2 plates', '3 plates'), text.replace('Alex — 1', 'Alex — 2'),
    text.replace('Alex and Riley tie!', 'Riley wins!'), text.replaceAll('Riley', 'alex'),
  ]) assert.throws(() => importTrip(invalid));
});

test('correct, transfer and remove earlier calls without changing the order of later calls', () => {
  const original = claim(claim(trip, 1, 'ME'), 0, 'QC');
  assert.match(recordPlate(original, 0, 'Québec', true, 'Maine').error, /already/);
  assert.ok(recordPlate(original, 0, 'VT', false, 'missing').error);
  const moved = recordPlate(original, 0, 'ME', true, 'Maine').game;
  assert.deepEqual(standings(moved)[0].plates, ['Maine', 'Quebec']);
  const edited = recordPlate(moved, 1, 'VT', true, 'Maine').game;
  assert.equal(undo(edited).sightings[0].region, 'Vermont');
  const removed = removePlate(edited, 'Vermont');
  assert.equal(removed.sightings.length, 1);
  assert.equal(claim(removed, 1, 'VT').sightings.length, 2);
  assert.equal(original.sightings[0].region, 'Maine');
});

test('finished trips keep custom plates and allow score corrections', () => {
  const game = claim(claim(claim(trip, 0, 'ID'), 1, 'OR'), 0, 'Atlantis', true);
  const finished = importTrip(markdown(game));
  assert.deepEqual(standings(finished).map(p => p.plates), [['Idaho', 'Atlantis'], ['Oregon']]);
  const changed = recordPlate(finished, 1, 'ID', true, 'Idaho').game;
  assert.ok(changed.finished);
  assert.equal(outcome(changed), 'Riley wins!');
  assert.match(markdown(removePlate(changed, 'Atlantis')), /2 plates spotted/);
});
