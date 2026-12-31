import { useEffect, useRef, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Animated, Appearance, BackHandler, Keyboard, Modal, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { displayDate, Game, Player, playerError, today, tripRoute, tripTitle, validDate } from './game';
import { useDefaultPlayers, useTrips } from './trips';
import { Roster, Button, Chevron, gold, ink, paper, Input, Page, Dialog, RegionField, useStyles } from './ui';
import { Play } from './Play';
import { ImportTrip } from './ImportTrip';

export default function App() {
  return (
    <SafeAreaProvider>
      <StatusBar style="auto" />
      <Trips />
    </SafeAreaProvider>
  );
}

const appearanceKey = 'plate-game:appearance';
const options = { auto: 'System', light: 'Light', dark: 'Dark' };
type Mode = keyof typeof options;

function useAppearancePreference() {
  const [mode, setMode] = useState<Mode>();
  const [error, setError] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem(appearanceKey).then(saved => {
      const initial = saved === 'light' || saved === 'dark' ? saved : 'auto';
      Appearance.setColorScheme(initial);
      setMode(initial);
    }).catch(() => {
      setError(true);
      setMode('auto');
    });
  }, []);

  async function choose(next: Mode) {
    setError(false);
    setMode(next);
    Appearance.setColorScheme(next);
    try {
      await AsyncStorage.setItem(appearanceKey, next);
    } catch {
      setError(true);
    }
  }

  return { mode, error, choose };
}

function DefaultPlayers({ players, save }: { players: Player[]; save: (players: Player[]) => Promise<void> }) {
  const s = useStyles();
  const [draft, setDraft] = useState<Player[]>();
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const error = draft && playerError(draft);

  async function submit() {
    if (!draft || error || saving) return;
    setSaving(true);
    try {
      await save(draft);
      setDraft(undefined);
    } catch {
      setFailed(true);
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <Button title="Default players" kind="link" onPress={() => { setFailed(false); setDraft(players); }} />
      {draft && (
        <Dialog title="Default players" close={() => { if (!saving) setDraft(undefined); }}>
          <Text style={s.note}>New trips start with these players. You can still change the list for each trip.</Text>
          <Roster players={draft} change={setDraft} />
          {!!error && <Text accessibilityRole="alert" style={s.error}>{error}</Text>}
          {failed && <Text accessibilityRole="alert" style={s.error}>Couldn’t save your players. Try again.</Text>}
          <Button title="Save defaults" onPress={submit} disabled={!!error || saving} />
        </Dialog>
      )}
    </>
  );
}

function Settings({ players, savePlayers, preference }: {
  players: Player[]; savePlayers: (players: Player[]) => Promise<void>;
  preference: ReturnType<typeof useAppearancePreference>;
}) {
  const s = useStyles();
  const [open, setOpen] = useState(false);
  const { mode, error, choose } = preference;
  return (
    <>
      <Button title="Settings" kind="link" onPress={() => setOpen(true)} />
      {open && (
        <Dialog title="Settings" close={() => setOpen(false)}>
          <View style={s.section}>
            <Text style={s.heading}>Appearance</Text>
            <View style={s.group}>
              {(Object.keys(options) as Mode[]).map(option => (
                <View key={option}>
                  {option !== 'auto' && <View style={s.rule} />}
                  <Pressable accessibilityRole="radio" accessibilityState={{ checked: mode === option }}
                    accessibilityLabel={options[option]} style={s.item} onPress={() => choose(option)}>
                    <Text style={[s.body, s.fill]}>{options[option]}</Text>
                    {mode === option && <Text style={s.action}>✓</Text>}
                  </Pressable>
                </View>
              ))}
            </View>
            {error && <Text style={s.error}>Couldn’t access the saved appearance. Choose an option to retry.</Text>}
          </View>
          <DefaultPlayers players={players} save={savePlayers} />
        </Dialog>
      )}
    </>
  );
}

function Trips() {
  const s = useStyles();
  const preference = useAppearancePreference();
  const defaults = useDefaultPlayers();
  const { games, loadError, load, save, unsaved, remove } = useTrips();
  const [screen, setScreen] = useState('home');
  const home = () => setScreen('home');
  const [history, setHistory] = useState(false);
  const showHistory = () => { Keyboard.dismiss(); setHistory(true); };

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (screen === 'home') return false;
      home();
      return true;
    });
    return () => sub.remove();
  }, [screen]);

  if (!games || !preference.mode || !defaults.players) return (
    <Page>
      <Text style={s.body}>{loadError ? 'Couldn’t read saved trips. Your data hasn’t been changed.' : 'Loading trips…'}</Text>
      {loadError && <Button title="Retry" onPress={load} />}
    </Page>
  );

  const game = games.find(g => g.id === screen);
  const active = games.filter(g => !g.finished);
  const past = games.filter(g => g.finished);
  const warning = unsaved.length > 0 && (
    <View style={s.card}>
      <Text style={s.error} accessibilityRole="alert">Changes haven’t saved. Keep the app open and retry.</Text>
      <Button title="Retry save" onPress={() => games.filter(g => unsaved.includes(g.id)).forEach(save)} />
    </View>
  );
  return (
    <>
      <Page key={screen} onPullDown={screen === 'home' ? showHistory : undefined} centered={screen === 'home' && !active.length}>
        {warning}
        {game ? <Play game={game} save={save} home={home} remove={remove} /> :
          screen === 'new' ? <NewTrip defaults={defaults.players} back={home} start={g => { save(g); setScreen(g.id); }} /> : (
            <>
              <Brand />
              {defaults.loadFailed && <Text style={s.error} accessibilityRole="alert">Couldn’t load default players. Check the list in Settings.</Text>}
              {active.length > 0 && (
                <View style={s.tight}>
                  <Text style={s.heading} accessibilityRole="header">In progress</Text>
                  <TripList games={active} open={setScreen} />
                </View>
              )}
              <Button title="New trip" onPress={() => setScreen('new')} />
              <View style={s.between}>
                <Pressable style={[s.row, { minHeight: 44 }]} accessibilityRole="button" onPress={showHistory}>
                  <Text style={s.action}>Past trips</Text>
                  <Chevron expanded />
                </Pressable>
                <Settings preference={preference} players={defaults.players} savePlayers={defaults.save} />
              </View>
            </>
          )}
      </Page>
      {history && (
        <History games={past} save={save} remove={remove} close={() => setHistory(false)}>
          {warning}
        </History>
      )}
    </>
  );
}

function History({ games, save, remove, close, children }: {
  games: Game[]; save: (g: Game) => void; remove: (id: string) => Promise<void>;
  close: () => void; children: React.ReactNode;
}) {
  const s = useStyles();
  const [selected, select] = useState<string>();
  const game = games.find(g => g.id === selected);
  const { height } = useWindowDimensions();
  const offset = useRef(new Animated.Value(-height)).current;
  useEffect(() => {
    Animated.timing(offset, { toValue: 0, duration: 240, useNativeDriver: true }).start();
  }, [offset]);
  function dismiss() {
    Animated.timing(offset, { toValue: -height, duration: 190, useNativeDriver: true }).start(close);
  }
  const list = () => select(undefined);
  return (
    <Modal transparent onRequestClose={game ? list : dismiss}>
      <SafeAreaProvider>
        <Animated.View style={[s.screen, { transform: [{ translateY: offset }] }]}>
          <Page key={game?.id ?? 'history'}>
            {children}
            {game ? <Play game={game} save={save} remove={remove} home={list} /> : (
              <>
                <View style={s.between}>
                  <Text style={s.title} accessibilityRole="header">Past trips</Text>
                  <Button title="Done" kind="link" onPress={dismiss} />
                </View>
                <ImportTrip games={games} save={save} open={select} />
                {games.length ? <TripList games={games} open={select} /> : <Text style={s.note}>No past trips</Text>}
              </>
            )}
          </Page>
        </Animated.View>
      </SafeAreaProvider>
    </Modal>
  );
}

function Brand() {
  const s = useStyles();
  return (
    <View accessible accessibilityLabel="License Plate Game" style={styles.plate}>
      <View style={styles.rim}>
        <View style={s.between}>
          <View style={styles.bolt} />
          <Text style={styles.kicker}>L I C E N S E</Text>
          <View style={styles.bolt} />
        </View>
        <Text style={styles.logo} maxFontSizeMultiplier={1.1} adjustsFontSizeToFit numberOfLines={1}>PLATE GAME</Text>
        <View style={s.between}>
          <View style={styles.bolt} />
          <View style={s.row}>
            <View style={styles.stripe} />
            <Text style={styles.kicker}>USA  ✦  CANADA</Text>
            <View style={styles.stripe} />
          </View>
          <View style={styles.bolt} />
        </View>
      </View>
    </View>
  );
}

function TripList({ games, open }: { games: Game[]; open: (id: string) => void }) {
  const s = useStyles();
  const sorted = [...games].sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));
  return (
    <View>
      {sorted.map((g, i) => (
        <View key={g.id}>
          {i > 0 && <View style={s.rule} />}
          <Pressable accessibilityRole="button" onPress={() => open(g.id)}
            style={({ pressed }) => [s.between, { paddingVertical: 20, opacity: pressed ? 0.5 : 1 }]}>
            <View style={[s.fill, s.tight]}>
              <Text style={s.bold}>{tripTitle(g)}</Text>
              <Text style={s.note}>{displayDate(g.date)}  ·  {g.sightings.length} {g.sightings.length === 1 ? 'plate' : 'plates'}</Text>
            </View>
            <Chevron />
          </Pressable>
        </View>
      ))}
    </View>
  );
}

function NewTrip({ defaults, start, back }: { defaults: Player[]; start: (game: Game) => void; back: () => void }) {
  const s = useStyles();
  const [name, setName] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [date, setDate] = useState(today);
  const [players, setPlayers] = useState(defaults);
  const [error, setError] = useState('');

  function create() {
    if (!validDate(date)) return setError('Use a valid date in YYYY-MM-DD format.');
    const invalid = playerError(players);
    if (invalid) return setError(invalid);
    start({ id: Date.now().toString(), date, name: name.trim(), ...tripRoute(from, to),
      players: players.map(p => ({ ...p, name: p.name.trim() })), sightings: [], finished: false });
  }

  return (
    <>
      <View style={s.row}>
        <Button kind="link" title="‹  Trips" onPress={back} />
      </View>
      <Text style={s.title} accessibilityRole="header">New trip</Text>
      <View style={s.group}>
        <RegionField label="From" value={from} change={setFrom} />
        <View style={s.rule} />
        <RegionField label="To" value={to} change={setTo} />
        <View style={s.rule} />
        <View style={s.item}>
          <Text style={s.body}>Trip name</Text>
          <Input style={s.field} accessibilityLabel="Trip name" value={name} onChangeText={setName} placeholder="Optional" />
        </View>
        <View style={s.rule} />
        <View style={s.item}>
          <Text style={s.body}>Date</Text>
          <Input style={s.field} accessibilityLabel="Trip date" value={date} onChangeText={setDate}
            placeholder="YYYY-MM-DD" maxLength={10} keyboardType="numbers-and-punctuation" />
        </View>
      </View>
      <Roster players={players} change={setPlayers} />
      {!!error && <Text accessibilityRole="alert" style={s.error}>{error}</Text>}
      <Button title="Start trip" onPress={create} />
    </>
  );
}

const styles = StyleSheet.create({
  plate: { backgroundColor: ink, borderRadius: 18, padding: 6, marginTop: 6, borderBottomWidth: 4, borderColor: '#071E32' },
  rim: { borderWidth: 2, borderRadius: 13, borderColor: '#9CB6C4', padding: 10, gap: 2 },
  bolt: { width: 13, height: 7, borderRadius: 4, backgroundColor: paper },
  stripe: { width: 30, height: 2, backgroundColor: gold },
  kicker: { fontWeight: '800', fontSize: 12, letterSpacing: 1.8, color: gold },
  logo: { fontWeight: '900', color: 'white', fontSize: 42, letterSpacing: 1, textAlign: 'center' },
});
