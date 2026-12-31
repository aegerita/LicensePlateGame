const regions = {
  AL: 'Alabama', AK: 'Alaska', AZ: 'Arizona', AR: 'Arkansas', CA: 'California',
  CO: 'Colorado', CT: 'Connecticut', DE: 'Delaware', FL: 'Florida', GA: 'Georgia',
  HI: 'Hawaii', ID: 'Idaho', IL: 'Illinois', IN: 'Indiana', IA: 'Iowa',
  KS: 'Kansas', KY: 'Kentucky', LA: 'Louisiana', ME: 'Maine', MD: 'Maryland',
  MA: 'Massachusetts', MI: 'Michigan', MN: 'Minnesota', MS: 'Mississippi', MO: 'Missouri',
  MT: 'Montana', NE: 'Nebraska', NV: 'Nevada', NH: 'New Hampshire', NJ: 'New Jersey',
  NM: 'New Mexico', NY: 'New York', NC: 'North Carolina', ND: 'North Dakota', OH: 'Ohio',
  OK: 'Oklahoma', OR: 'Oregon', PA: 'Pennsylvania', RI: 'Rhode Island', SC: 'South Carolina',
  SD: 'South Dakota', TN: 'Tennessee', TX: 'Texas', UT: 'Utah', VT: 'Vermont',
  VA: 'Virginia', WA: 'Washington', WV: 'West Virginia', WI: 'Wisconsin', WY: 'Wyoming',
  DC: 'Washington DC', AB: 'Alberta', BC: 'British Columbia', MB: 'Manitoba',
  NB: 'New Brunswick', NL: 'Newfoundland and Labrador', NS: 'Nova Scotia',
  ON: 'Ontario', PE: 'Prince Edward Island', QC: 'Quebec', SK: 'Saskatchewan',
  NT: 'Northwest Territories', NU: 'Nunavut', YT: 'Yukon',
};

export const regionNames = Object.values(regions).sort();

export function key(text: string) {
  return text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
    .replace(/[^\p{L}\p{N}]/gu, '');
}

const aliases = new Map<string, string>();
for (const [code, name] of Object.entries(regions)) {
  aliases.set(key(code), name);
  aliases.set(key(name), name);
}
for (const [alias, name] of Object.entries({
  'District of Columbia': regions.DC, 'Washington State': regions.WA,
  'New York State': regions.NY, 'Newfoundland & Labrador': regions.NL,
  Newfoundland: regions.NL, Labrador: regions.NL, PEI: regions.PE,
  NWT: regions.NT, 'Yukon Territory': regions.YT, PQ: regions.QC,
  'North West Territories': regions.NT,
})) aliases.set(key(alias), name);

export function region(text: string) {
  return aliases.get(key(text));
}

export function tripRoute(from: string, to: string) {
  return { from: region(from) ?? from.trim(), to: region(to) ?? to.trim() };
}

export function matchingRegions(text: string) {
  const query = key(text);
  if (!query) return regionNames;
  const matches = new Set<string>();
  const exact = region(text);
  if (exact) matches.add(exact);
  for (const name of regionNames) {
    if (key(name).startsWith(query)) matches.add(name);
  }
  for (const [alias, name] of aliases) {
    if (alias.startsWith(query)) matches.add(name);
  }
  return [...matches];
}

export function suggestions(text: string) {
  return key(text) ? matchingRegions(text).slice(0, 5) : [];
}

export type Player = { id: number; name: string };
type Sighting = { playerId: number; region: string };
export type Game = {
  id: string;
  date: string;
  name?: string;
  from: string;
  to: string;
  players: Player[];
  sightings: Sighting[];
  finished: boolean;
};

export function today() {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

export function validDate(date: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(date) && Number.isFinite(Date.parse(date))
    && new Date(date).toISOString().slice(0, 10) === date;
}

export function displayDate(date: string) {
  return new Date(date + 'T12:00:00').toLocaleDateString('en-US', {
    month: 'short', day: 'numeric', year: 'numeric',
  });
}

export function playerError(players: Player[]) {
  const names = players.map(p => key(p.name));
  if (names.length === 0 || names.includes('')) return 'Give each player a name.';
  if (new Set(names).size !== names.length) return 'Use a different name for each player.';
}

export function defaultPlayers(names: unknown = ['Alex', 'Riley']): Player[] {
  if (!Array.isArray(names) || !names.every(name => typeof name === 'string')) {
    throw Error('Invalid player list');
  }
  const players = names.map((name, id) => ({ id, name: name.trim() }));
  const error = playerError(players);
  if (error) throw Error(error);
  return players;
}

export function updatePlayers(game: Game, players: Player[]): Game {
  const ids = new Set(players.map(p => p.id));
  if (game.finished || playerError(players) || ids.size !== players.length) return game;
  return { ...game, players, sightings: game.sightings.filter(s => ids.has(s.playerId)) };
}

export function recordPlate(game: Game, playerId: number, text: string, custom = false, replace?: string):
  { game: Game; error?: never } | { error: string; game?: never } {
  const index = replace === undefined ? game.sightings.length : game.sightings.findIndex(s => s.region === replace);
  if (index < 0) return { error: 'Plate no longer exists.' };
  if (game.finished && replace === undefined) return { error: 'This trip has ended.' };
  if (!game.players.some(p => p.id === playerId)) return { error: 'Choose a player.' };
  const name = region(text) ?? (custom ? text.trim() : '');
  if (!key(name)) return { error: 'Choose a region or enter a custom plate.' };
  const taken = game.sightings.find((s, i) => i !== index && key(s.region) === key(name));
  if (taken) {
    const owner = game.players.find(p => p.id === taken.playerId)!;
    return { error: owner.name + ' already claimed ' + taken.region + '.' };
  }
  const sightings = [...game.sightings];
  sightings[index] = { playerId, region: name };
  return { game: { ...game, sightings } };
}

export function removePlate(game: Game, name: string): Game {
  return { ...game, sightings: game.sightings.filter(s => s.region !== name) };
}

export function undo(game: Game): Game {
  return game.finished ? game : { ...game, sightings: game.sightings.slice(0, -1) };
}

export function standings(game: Game) {
  return game.players.map(player => ({
    ...player,
    plates: game.sightings.filter(s => s.playerId === player.id).map(s => s.region),
  })).sort((a, b) => b.plates.length - a.plates.length);
}

export function outcome(game: Game) {
  const scores = standings(game);
  const winners = scores.filter(s => s.plates.length === scores[0].plates.length);
  if (winners.length === 1) return winners[0].name + ' wins!';
  return winners.slice(0, -1).map(p => p.name).join(', ') + ' and ' + winners.at(-1)!.name + ' tie!';
}

export function tripTitle({ name, from, to }: Pick<Game, 'name' | 'from' | 'to'>) {
  if (name?.trim()) return name.trim();
  if (from && to) return from + ' → ' + to;
  if (from) return 'From ' + from;
  if (to) return 'To ' + to;
  return 'Road trip';
}

export function markdown(game: Game, includeRoute = true) {
  const scores = standings(game);
  const count = game.sightings.length;
  const route = [game.from && 'From: ' + game.from, game.to && 'To: ' + game.to].filter(Boolean);
  return [
    '**' + tripTitle(game) + ' · ' + displayDate(game.date) + '**\n' +
      outcome(game) + ' ' + count + (count === 1 ? ' plate spotted.' : ' plates spotted.') + '\n' +
      scores.map((p, i) => (i + 1) + '. ' + p.name + ' — ' + p.plates.length).join('\n'),
    ...(includeRoute && game.name?.trim() ? [route.join('\n') || 'Route: Not set'] : []),
    ...scores.map(p => ['**' + p.name + ' (' + p.plates.length + ')**',
      ...p.plates.map(plate => '- ' + plate)].join('\n')),
  ].join('\n\n');
}

function sharedLines(text: string) {
  return text.split(/\r?\n/).map(line => line.trim()
    .replace(/^\*\*(.*)\*\*$/, '$1').replace(/^• /, '- ')).filter(Boolean);
}

export function importTrip(text: string, past: Game[] = []): Game {
  const lines = sharedLines(text);
  const heading = lines[0]?.match(/^(.+) · ([A-Z][a-z]{2}) (\d{1,2}), (\d{4})$/);
  if (!heading) throw Error('Paste the whole shared trip, starting with its title and date.');
  const [, title, month, day, year] = heading;
  const m = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ').indexOf(month) + 1;
  const date = year + '-' + String(m).padStart(2, '0') + '-' + day.padStart(2, '0');
  if (!validDate(date)) throw Error('Check the date in the shared trip.');

  const players: Player[] = [];
  let i = 2;
  while (i < lines.length) {
    const score = lines[i].match(/^\d+\. (.+) — \d+$/);
    if (!score) break;
    players.push({ id: players.length, name: score[1] });
    i++;
  }
  if (playerError(players)) throw Error('Check the player names and scores in the shared trip.');

  let name = title, from = '', to = '';
  const routeStart = i;
  if (lines[i]?.startsWith('From: ')) from = lines[i++].slice(6);
  if (lines[i]?.startsWith('To: ')) to = lines[i++].slice(4);
  if (lines[i] === 'Route: Not set') i++;
  const explicitRoute = i !== routeStart;
  if (!explicitRoute) {
    // Unnamed trips and older exports only have a title to describe the route.
    const route = title.split(' → ');
    if (route.length === 2) [from, to] = route;
    else if (title.startsWith('From ')) from = title.slice(5);
    else if (title.startsWith('To ')) to = title.slice(3);
    if (from || to || title === 'Road trip') name = '';
  }

  const sightings: Game['sightings'] = [];
  const seen = new Set<string>();
  for (const player of players) {
    const header = lines[i++]?.match(/^(.+) \((\d+)\)$/);
    if (header?.[1] !== player.name) throw Error('Include the plate list for each player, even those with zero points.');
    const count = Number(header[2]);
    for (let n = 0; n < count; n++) {
      const line = lines[i++];
      if (!line?.startsWith('- ')) throw Error('The plate list is incomplete for ' + player.name + '.');
      const plate = line.slice(2).trim();
      const code = key(region(plate) ?? plate);
      if (!code || seen.has(code)) throw Error('Check for blank or duplicate plates.');
      seen.add(code);
      sightings.push({ playerId: player.id, region: plate });
    }
  }
  const game = { id: 'import-' + Date.now(), date, name, from, to, players, sightings, finished: true };
  // Recompute the winner, rankings and totals before accepting any pasted results.
  const message = markdown(game, explicitRoute);
  if (sharedLines(message).join('\n') !== lines.join('\n')) {
    throw Error('The results don’t match the plate lists. Copy the complete trip again.');
  }
  return past.find(g => g.finished && g.date === date && markdown(g, explicitRoute) === message) ?? game;
}

export type Phrase = { transcript: string; confidence: number };

// Try each word boundary so names like "Mary Ann" work. Never guess a score.
export function interpret(phrases: Phrase[], players: Player[]) {
  const options: Sighting[] = [];
  const first = phrases[0];
  let primaryMatches = 0;
  for (const phrase of phrases) {
    const words = phrase.transcript.trim().split(/[\s,]+/);
    for (let i = 1; i < words.length; i++) {
      const player = players.find(p => key(p.name) === key(words.slice(0, i).join(' ')));
      if (!player) continue;
      const start = key(words[i]) === 'saw' ? i + 1 : i;
      const name = region(words.slice(start).join(' '));
      if (!name || options.some(o => o.playerId === player.id && o.region === name)) continue;
      options.push({ playerId: player.id, region: name });
      if (phrase === first) primaryMatches++;
    }
  }
  const clear = primaryMatches === 1 && options.length === 1
    && (first.confidence === -1 || first.confidence >= 0.7);
  return { clear, options };
}

// Only used for suggestions. Similar-sounding names must be confirmed by hand.
export function correction(transcript: string, players: Player[]) {
  const words = transcript.trim().split(/\s+/);
  const saw = words.findIndex(w => key(w) === 'saw');
  const boundary = saw > 0 ? saw : 1;
  const name = key(words.slice(0, boundary).join(' '));
  const tail = words.slice(saw > 0 ? saw + 1 : boundary).join(' ');
  const query = key(tail || transcript);
  function distance(a: string, b: string) {
    let row = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 0; i < a.length; i++) {
      const next = [i + 1];
      for (let j = 0; j < b.length; j++) {
        next.push(Math.min(row[j + 1] + 1, next[j] + 1, row[j] + Number(a[i] !== b[j])));
      }
      row = next;
    }
    return row[b.length];
  }
  const player = [...players].sort((a, b) => distance(name, key(a.name)) - distance(name, key(b.name)))[0];
  const names = regionNames.map(r => ({ name: r, diff: distance(query, key(r)) }));
  const best = names.sort((a, b) => a.diff - b.diff)[0];
  return { playerId: player.id, region: region(query) ?? (best.diff <= 2 ? best.name : tail) };
}
