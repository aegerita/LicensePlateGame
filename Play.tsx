import { useState } from 'react';
import { Alert, Pressable, Share, Text, View } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import {
  correction, displayDate, Game, interpret, key, markdown, outcome, Phrase, playerError,
  recordPlate, region, removePlate, standings, tripRoute, tripTitle, undo, updatePlayers,
} from './game';
import { Button, Chevron, Dialog, Input, RegionField, Roster, useStyles } from './ui';
import { Microphone } from './Voice';

type Props = { game: Game; save: (game: Game) => void; home: () => void; remove: (id: string) => Promise<void> };
type Entry = { playerId: number; region: string; heard?: string; original?: string };

export function Play({ game, save, home, remove }: Props) {
  const s = useStyles();
  const [editing, setEditing] = useState(false);
  const [entry, setEntry] = useState<Entry>();
  const [error, setError] = useState('');
  const last = game.sightings.at(-1);
  const lastPlayer = game.players.find(p => p.id === last?.playerId);

  function apply(next: Game) {
    save(next);
    setEntry(undefined);
    setEditing(false);
    setError('');
  }

  function handlePhrase(phrases: Phrase[]) {
    setError('');
    const { clear, options } = interpret(phrases, game.players);
    const heard = phrases[0].transcript;
    const match = options[0] ?? correction(heard, game.players);
    if (!clear) return setEntry({ ...match, heard });
    const result = recordPlate(game, match.playerId, match.region);
    if (!result.game) return setError(result.error);
    apply(result.game);
  }

  function finish() {
    Alert.alert('Finish trip?', 'Save these scores to past trips? You can still correct individual plates.',
      [{ text: 'Keep playing', style: 'cancel' },
        { text: 'Finish trip', onPress: () => apply({ ...game, finished: true }) }]);
  }

  return (
    <>
      <View style={s.between}>
        <Button title="‹  Trips" kind="link" onPress={home} />
        <Button title="Edit" kind="link" onPress={() => setEditing(true)} />
      </View>
      <View style={s.tight}>
        <Text style={s.title} accessibilityRole="header">{tripTitle(game)}</Text>
        <Text style={s.note}>{displayDate(game.date)}  ·  {game.sightings.length} {game.sightings.length === 1 ? 'plate' : 'plates'}</Text>
        {game.finished && <Text style={s.bold}>{outcome(game)}</Text>}
      </View>

      <View>
        {standings(game).map((p, i) => (
          <View key={p.id}>
            {i > 0 && <View style={s.rule} />}
            <PlayerRow player={p} edit={setEntry} />
          </View>
        ))}
      </View>

      {game.finished ? <Sharing game={game} /> : (
        <>
          <View style={s.section}>
            <Button title="Add plate" onPress={() => setEntry({ playerId: lastPlayer?.id ?? game.players[0].id, region: '' })} />
            <Microphone players={game.players} onPhrase={handlePhrase} />
            {!!error && <Text accessibilityRole="alert" style={s.error}>{error}</Text>}
            {last && lastPlayer && (
              <View style={s.between}>
                <Text style={[s.body, s.fill]} accessibilityLiveRegion="polite">{lastPlayer.name}  ·  {last.region}</Text>
                <Button title="Undo" kind="link" onPress={() => apply(undo(game))} />
              </View>
            )}
          </View>
          <Button title="Finish trip" kind="link" onPress={finish} />
        </>
      )}
      {entry && <PlateForm game={game} entry={entry} apply={apply} close={() => setEntry(undefined)} />}
      {editing && <EditTrip game={game} save={apply} home={home} remove={remove} close={() => setEditing(false)} />}
    </>
  );
}

function PlayerRow({ player, edit }: {
  player: ReturnType<typeof standings>[number]; edit: (entry: Entry) => void;
}) {
  const s = useStyles();
  const [expanded, setExpanded] = useState(false);
  const { id, name, plates } = player;
  const color = ['#FFD891', '#A5E1D2', '#D4CDFA', '#FFC5B7'][id % 4];
  return (
    <>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded }}
        accessibilityLabel={name + ', ' + plates.length + ' plates'}
        accessibilityHint="Show or hide plates"
        style={[s.item, { minHeight: 72 }]} onPress={() => setExpanded(!expanded)}>
        <View style={[s.initial, { backgroundColor: color }]}>
          <Text style={[s.bold, s.onGold]}>{Array.from(name)[0]?.toUpperCase()}</Text>
        </View>
        <Text style={[s.bold, s.fill]}>{name}</Text>
        <Text style={[s.heading, { fontVariant: ['tabular-nums'] }]}>{plates.length}</Text>
        <Chevron expanded={expanded} />
      </Pressable>
      {expanded && (
        <View style={[s.wrap, { paddingBottom: 24, paddingTop: 4 }]}>
          {!plates.length && <Text style={s.note}>No plates yet</Text>}
          {plates.map(region => (
            <Pressable key={region} accessibilityRole="button" accessibilityLabel={'Edit ' + region + ' for ' + name}
              style={s.chip} onPress={() => edit({ playerId: id, region, original: region })}>
              <Text style={s.tag}>{region}</Text>
            </Pressable>
          ))}
        </View>
      )}
    </>
  );
}

function PlateForm({ game, entry, close, apply }: {
  game: Game; entry: Entry; close: () => void; apply: (next: Game) => void;
}) {
  const s = useStyles();
  const [value, setValue] = useState(entry.region);
  const [owner, setOwner] = useState(entry.playerId);
  const { original, heard } = entry;
  const result = recordPlate(game, owner, value, true, original);
  const custom = !!key(value) && !region(value);
  function submit() {
    if (result.game) apply(result.game);
  }
  function removeCall() {
    if (!original) return;
    Alert.alert('Remove ' + original + '?', 'This removes one point and releases the plate.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Remove plate', style: 'destructive', onPress: () => apply(removePlate(game, original)) },
    ]);
  }
  return (
    <Dialog title={original ? 'Edit plate' : heard ? 'Check plate' : 'Add plate'} close={close}>
      {heard && <Text style={s.body}>Heard “{heard}”. Check the player and plate before confirming.</Text>}
      <View style={s.group}>
        {game.players.map((p, i) => (
          <View key={p.id}>
            {i > 0 && <View style={s.rule} />}
            <Pressable accessibilityRole="radio" accessibilityState={{ checked: owner === p.id }}
              accessibilityLabel={p.name} onPress={() => setOwner(p.id)} style={s.item}>
              <Text style={[s.body, s.fill]}>{p.name}</Text>
              {owner === p.id && <Text style={s.action}>✓</Text>}
            </Pressable>
          </View>
        ))}
      </View>
      <View style={s.tight}>
        <RegionField value={value} change={setValue}
          submit={() => { if (!custom && !heard && !original) submit(); }} />
        {!!value && !!result.error && <Text style={s.error}>{result.error}</Text>}
      </View>
      <Button title={custom ? 'Save custom plate' : original ? 'Save changes' : heard ? 'Confirm plate' : 'Add plate'}
        disabled={!result.game} onPress={submit} />
      {!!original && <Button title="Remove plate" kind="danger" onPress={removeCall} />}
    </Dialog>
  );
}

function EditTrip({ game, save, remove, home, close }: Props & { close: () => void }) {
  const s = useStyles();
  const [name, setName] = useState(game.name ?? '');
  const [from, setFrom] = useState(game.from);
  const [to, setTo] = useState(game.to);
  const [roster, setRoster] = useState(game.players);
  const [deleting, setDeleting] = useState(false);
  const error = playerError(roster);

  function saveChanges() {
    const players = roster.map(p => ({ ...p, name: p.name.trim() }));
    const next = updatePlayers(game, players);
    const removed = standings(game).filter(p => p.plates.length && !players.some(other => p.id === other.id));
    const apply = () => save({ ...next, name: name.trim(), ...tripRoute(from, to) });
    if (!removed.length) return apply();
    Alert.alert('Remove players and their plates?',
      removed.map(p => p.name + ' (' + p.plates.length + ')').join(', ') +
      ' will lose all their points. Those plates can be claimed again.',
      [{ text: 'Cancel', style: 'cancel' }, { text: 'Remove', style: 'destructive', onPress: apply }]);
  }

  function deleteTrip() {
    Alert.alert('Delete trip?', tripTitle(game) + ' · ' + displayDate(game.date) +
      '\nThis permanently deletes the trip and all its plates from this phone.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete trip', style: 'destructive', onPress: async () => {
        setDeleting(true);
        try {
          await remove(game.id);
          home();
        } catch {
          setDeleting(false);
          Alert.alert('Couldn’t delete trip', 'Your trip is still here. Try again.');
        }
      } },
    ]);
  }

  return (
    <Dialog title="Edit trip" close={() => { if (!deleting) close(); }}>
      {deleting ? <Text style={s.body}>Deleting trip…</Text> : (
        <>
          <View style={s.tight}>
            <Text style={s.label}>Trip name</Text>
            <Input accessibilityLabel="Trip name" value={name} onChangeText={setName} placeholder={tripTitle(tripRoute(from, to))} />
          </View>
          <View style={s.group}>
            <RegionField label="From" value={from} change={setFrom} />
            <View style={s.rule} />
            <RegionField label="To" value={to} change={setTo} />
          </View>
          {!game.finished && <Roster players={roster} change={setRoster} />}
          {!!error && <Text style={s.error}>{error}</Text>}
          <Button title="Save changes" disabled={!!error} onPress={saveChanges} />
          <Button title="Delete trip" kind="danger" onPress={deleteTrip} />
        </>
      )}
    </Dialog>
  );
}

function Sharing({ game }: { game: Game }) {
  const s = useStyles();
  const [message, setMessage] = useState('');
  async function send(copy: boolean) {
    setMessage('');
    const text = markdown(game);
    try {
      if (copy) {
        const copied = await Clipboard.setStringAsync(text);
        setMessage(copied ? 'Copied to clipboard.' : 'Could not copy. Try Share.');
      } else {
        await Share.share({ message: text });
      }
    } catch {
      setMessage('Could not ' + (copy ? 'copy' : 'share') + ' this trip. Please try again.');
    }
  }
  return (
    <View style={s.tight}>
      <Button title="Share" onPress={() => send(false)} />
      <Button title="Copy Markdown" kind="link" onPress={() => send(true)} />
      {!!message && <Text style={s.note} accessibilityLiveRegion="polite">{message}</Text>}
    </View>
  );
}
