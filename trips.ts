import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useRef, useState } from 'react';
import { defaultPlayers, Game, Player, playerError, validDate } from './game';

const prefix = 'plate-game:1:';
const playersKey = 'plate-game:default-players';

export function useDefaultPlayers() {
  const [players, setPlayers] = useState<Player[]>();
  const [loadFailed, setLoadFailed] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem(playersKey).then(value => {
      setPlayers(defaultPlayers(value === null ? undefined : JSON.parse(value)));
    }).catch(() => {
      setLoadFailed(true);
      setPlayers(defaultPlayers());
    });
  }, []);

  async function save(roster: Player[]) {
    const next = defaultPlayers(roster.map(p => p.name));
    await AsyncStorage.setItem(playersKey, JSON.stringify(next.map(p => p.name)));
    setPlayers(next);
    setLoadFailed(false);
  }

  return { players, loadFailed, save };
}

function readTrip(id: string, value: string | null): Game {
  if (!value) throw Error('Missing game');
  const g = JSON.parse(value);
  if (prefix + g.id !== id || typeof g.id !== 'string' ||
      (g.name !== undefined && typeof g.name !== 'string') ||
      ![g.from, g.to, g.date].every(s => typeof s === 'string') ||
      !validDate(g.date) || typeof g.finished !== 'boolean' ||
      !Array.isArray(g.players) || !g.players.every((p: Player) =>
        Number.isInteger(p.id) && typeof p.name === 'string') || playerError(g.players) ||
      !Array.isArray(g.sightings) || !g.sightings.every((s: Game['sightings'][number]) =>
        typeof s.region === 'string' && g.players.some((p: Player) => p.id === s.playerId))) {
    throw Error('Invalid game');
  }
  return g;
}

export function useTrips() {
  const [games, setGames] = useState<Game[]>();
  const [loadError, setLoadError] = useState(false);
  const [unsaved, setUnsaved] = useState<string[]>([]);
  const writes = useRef(Promise.resolve());

  async function load() {
    setLoadError(false);
    try {
      const keys = await AsyncStorage.getAllKeys();
      const tripKeys = keys.filter(k => k.startsWith(prefix));
      const records = await AsyncStorage.multiGet(tripKeys);
      setGames(records.map(([id, value]) => readTrip(id, value)));
    } catch {
      setLoadError(true);
    }
  }
  useEffect(() => { void load(); }, []);

  function save(game: Game) {
    setGames(current => [game, ...(current ?? []).filter(g => g.id !== game.id)]);
    // Serialize snapshots so an earlier claim can never overwrite its undo.
    writes.current = writes.current.then(async () => {
      try {
        await AsyncStorage.setItem(prefix + game.id, JSON.stringify(game));
        setUnsaved(list => list.includes(game.id) ? list.filter(id => id !== game.id) : list);
      } catch {
        setUnsaved(list => list.includes(game.id) ? list : [...list, game.id]);
      }
    });
  }

  async function remove(id: string) {
    // Delete after any pending saves so a late write cannot bring the trip back.
    const deletion = writes.current.then(() => AsyncStorage.removeItem(prefix + id));
    writes.current = deletion.catch(() => {});
    await deletion;
    setGames(current => current?.filter(g => g.id !== id));
    setUnsaved(list => list.filter(key => key !== id));
  }

  return { games, load, loadError, save, unsaved, remove };
}
