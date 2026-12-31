import { useState } from 'react';
import { Keyboard, Text, View } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { displayDate, Game, importTrip, standings, tripTitle } from './game';
import { Button, Dialog, Input, useStyles } from './ui';

export function ImportTrip({ games, save, open }: {
  games: Game[]; save: (game: Game) => void; open: (id: string) => void;
}) {
  const s = useStyles();
  const [text, setText] = useState<string>();
  const [preview, setPreview] = useState<Game>();
  const [error, setError] = useState('');
  const duplicate = preview && games.includes(preview);

  function review(message: string) {
    Keyboard.dismiss();
    setText(message);
    setError('');
    try {
      setPreview(importTrip(message, games));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Couldn’t read this trip.');
    }
  }

  async function paste() {
    try {
      review(await Clipboard.getStringAsync());
    } catch {
      setError('Couldn’t access the clipboard. Paste the message in the box instead.');
    }
  }

  function close() {
    setText(undefined);
    setPreview(undefined);
    setError('');
  }

  return (
    <>
      <Button title="Import trip" kind="light" onPress={() => setText('')} />
      {text !== undefined && (
        <Dialog title="Import trip" close={close}>
          {preview ? (
            <>
              <View style={s.tight}>
                <Text style={s.heading}>{tripTitle(preview)}</Text>
                {!!preview.name && !!preview.from && <Text style={s.note}>From: {preview.from}</Text>}
                {!!preview.name && !!preview.to && <Text style={s.note}>To: {preview.to}</Text>}
                <Text style={s.note}>{displayDate(preview.date)} · {preview.sightings.length} {preview.sightings.length === 1 ? 'plate' : 'plates'}</Text>
              </View>
              {duplicate && <Text style={s.body}>This trip is already in Past trips.</Text>}
              <Button title={duplicate ? 'Open existing trip' : 'Add to past trips'} onPress={() => {
                if (!duplicate) save(preview);
                close();
                open(preview.id);
              }} />
              <View style={s.card}>
                {standings(preview).map(p => (
                  <View key={p.id} style={s.tight}>
                    <Text style={s.bold}>{p.name} — {p.plates.length}</Text>
                    {!!p.plates.length && <Text style={s.note}>{p.plates.join(', ')}</Text>}
                  </View>
                ))}
              </View>
              <Button title="Edit message" kind="link" onPress={() => setPreview(undefined)} />
            </>
          ) : (
            <>
              <Text style={s.body}>Paste the full message from Share or Copy Markdown, including each player’s plates.</Text>
              <Input multiline maxLength={undefined} autoCapitalize="none" accessibilityLabel="Shared trip"
                placeholder="Paste trip here" value={text} style={{ height: 190, textAlignVertical: 'top' }}
                onChangeText={value => { setText(value); setError(''); }} />
              {!!error && <Text accessibilityRole="alert" style={s.error}>{error}</Text>}
              {text.trim() ? <Button title="Review trip" onPress={() => review(text)} />
                : <Button title="Paste from clipboard" onPress={paste} />}
            </>
          )}
        </Dialog>
      )}
    </>
  );
}
