import { useEffect, useRef, useState } from 'react';
import { AppState, Platform, Text, View } from 'react-native';
import { ExpoSpeechRecognitionModule as speech, useSpeechRecognitionEvent } from 'expo-speech-recognition';
import { Phrase, Player, regionNames } from './game';
import { Button, gold, useStyles } from './ui';

const locale = 'en-US';

function speechUnavailable() {
  // Before API 33 this library only asks the default recognizer to prefer offline mode.
  if (Platform.OS === 'android' && Platform.Version < 33) {
    return 'Offline voice needs Android 13 or newer. Use Add plate to type.';
  }
  if (!speech.supportsOnDeviceRecognition()) {
    return 'On-device speech recognition is unavailable. Use Add plate to type.';
  }
}

function EnglishDownload() {
  const s = useStyles();
  const [message, setMessage] = useState('');

  async function download() {
    setMessage('Requesting English (US)…');
    try {
      const { status } = await speech.androidTriggerOfflineModelDownload({ locale });
      setMessage(status === 'download_success' ? 'English (US) installed. Hold to try again.'
        : 'Download requested. Try again after Android finishes.');
    } catch {
      setMessage('Couldn’t download English (US). Check your phone’s offline speech settings.');
    }
  }

  return (
    <>
      <Text accessibilityLiveRegion="polite" style={s.note}>
        {message || 'Offline voice needs English (US). Download it while connected or use Add plate.'}
      </Text>
      {!message && <Button title="Download English (US)" kind="light" onPress={download} />}
    </>
  );
}

type Hold = {
  startY: number;
  started: boolean;
  released: boolean;
  result?: Phrase[];
  ended?: boolean;
};

export function Microphone({ players, onPhrase }: { players: Player[]; onPhrase: (phrases: Phrase[]) => void }) {
  const s = useStyles();
  const hold = useRef<Hold | null>(null);
  const [status, setStatus] = useState<'idle' | 'starting' | 'listening' | 'processing'>('idle');
  const [message, setMessage] = useState('');
  const [needsEnglish, setNeedsEnglish] = useState(false);

  function reset(reason: string) {
    hold.current = null;
    setStatus('idle');
    setMessage(reason);
  }

  function cancel(reason = 'Cancelled.') {
    const active = hold.current;
    if (!active) return;
    reset(reason);
    if (active.started && !active.ended) speech.abort();
  }

  function finish(active: Hold) {
    if (!active.result?.[0]?.transcript.trim() || AppState.currentState !== 'active') {
      return reset('No phrase recognized. Hold to try again.');
    }
    reset('');
    onPhrase(active.result);
  }

  useSpeechRecognitionEvent('audiostart', () => {
    if (hold.current?.started && !hold.current.released) setStatus('listening');
  });
  useSpeechRecognitionEvent('result', event => {
    const active = hold.current;
    if (!active?.started || !event.isFinal) return;
    // Recognition can finish before lift-off. A slide to cancel must still work.
    active.result = event.results;
  });
  useSpeechRecognitionEvent('end', () => {
    const active = hold.current;
    if (!active?.started) return;
    active.ended = true;
    if (active.released) finish(active);
    else setStatus('processing');
  });
  useSpeechRecognitionEvent('error', event => {
    if (!hold.current?.started) return;
    if (Platform.OS === 'android' && event.error === 'language-not-supported') {
      // Android distinguishes a missing model (ERROR_LANGUAGE_UNAVAILABLE) from an unsupported language.
      if (event.code === 13) {
        setNeedsEnglish(true);
        return reset('');
      }
      return reset('This phone’s speech service doesn’t support offline English (US). Use Add plate to type.');
    }
    reset(event.error === 'aborted' ? '' : event.message || 'Speech failed. Try typing a plate.');
  });

  useEffect(() => {
    const subscription = AppState.addEventListener('change', state => {
      if (state !== 'active') cancel('');
    });
    return () => {
      subscription.remove();
      const active = hold.current;
      hold.current = null;
      if (active?.started && !active.ended) speech.abort();
    };
  }, []);

  const holding = status === 'starting' || status === 'listening';
  useEffect(() => {
    if (status === 'idle') return;
    const timer = setTimeout(() => cancel('Timed out. Hold to try again.'), holding ? 8000 : 4000);
    return () => clearTimeout(timer);
  }, [holding, status === 'idle']);

  async function begin(startY: number) {
    if (hold.current) return;
    const active: Hold = { startY, started: false, released: false };
    hold.current = active;
    setNeedsEnglish(false);
    setMessage('');
    setStatus('starting');
    try {
      const reason = speechUnavailable();
      if (reason) return reset(reason);
      const permission = await speech.requestPermissionsAsync();
      // The finger may already be up when the permission sheet closes.
      if (hold.current !== active) return;
      if (!permission.granted) return reset('Allow microphone and speech access in your phone’s settings.');
      if (AppState.currentState !== 'active') return reset('Hold again to speak.');
      active.started = true;
      speech.start({
        lang: locale, requiresOnDeviceRecognition: true, continuous: Platform.OS !== 'android', interimResults: false,
        maxAlternatives: 3, recordingOptions: { persist: false },
        contextualStrings: [...players.map(p => p.name.trim()).filter(Boolean), ...regionNames],
      });
    } catch {
      if (hold.current === active) cancel('Could not start offline speech. Try typing a plate.');
    }
  }

  function release() {
    const active = hold.current;
    if (!active || active.released) return;
    if (!active.started) return reset('Hold again to speak.');
    active.released = true;
    if (active.ended) return finish(active);
    setStatus('processing');
    speech.stop();
  }

  const title = { idle: 'Hold to talk', starting: 'Starting…', listening: 'Listening…', processing: 'Finishing…' }[status];
  return (
    <View style={s.tight}>
      <View accessible accessibilityRole="button" accessibilityLabel={title}
        accessibilityHint="Hold to speak, release to submit, or slide up to cancel."
        onAccessibilityTap={() => hold.current ? release() : begin(0)}
        onStartShouldSetResponder={() => true}
        onResponderGrant={event => { void begin(event.nativeEvent.pageY); }}
        onResponderMove={event => {
          if (hold.current && hold.current.startY - event.nativeEvent.pageY > 48) cancel();
        }}
        onResponderRelease={release} onResponderTerminate={() => cancel()}
        style={[s.button, s.dark, holding && s.listening]}>
        <View style={{ alignItems: 'center' }}>
          <View style={{ width: 9, height: 14, borderRadius: 5, backgroundColor: gold }} />
          <View style={{ width: 17, height: 10, marginTop: -7, borderWidth: 2, borderColor: gold,
            borderTopWidth: 0, borderBottomLeftRadius: 10, borderBottomRightRadius: 10 }} />
          <View style={{ width: 2, height: 4, backgroundColor: gold }} />
        </View>
        <Text style={[s.bold, s.onNavy]}>{title}</Text>
      </View>
      {(holding || !!message) && (
        <Text accessibilityLiveRegion="polite" style={[s.note, { textAlign: 'center' }]}>
          {holding ? 'Release to submit · Slide up to cancel' : message}
        </Text>
      )}
      {needsEnglish && <EnglishDownload />}
    </View>
  );
}
