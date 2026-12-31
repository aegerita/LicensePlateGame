import { ReactNode, useRef, useState } from 'react';
import {
  KeyboardAvoidingView, Modal, Platform, Pressable, RefreshControl, ScrollView, StyleSheet,
  Text, TextInput, TextInputProps, useColorScheme, View,
} from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { Player, region, suggestions } from './game';

export const ink = '#132E48';
export const gold = '#FFBE43';
export const paper = '#F6F5EF';

export function Button({ title, onPress, kind = 'primary', disabled, icon }: {
  title: string; onPress: () => void; disabled?: boolean; icon?: ReactNode;
  kind?: 'primary' | 'light' | 'dark' | 'link' | 'danger';
}) {
  const s = useStyles();
  const link = kind === 'link' || kind === 'danger';
  return (
    <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress}
      style={({ pressed }) => [s.button, link && { paddingHorizontal: 2, minHeight: 44 },
        kind === 'primary' && { backgroundColor: gold }, kind === 'dark' && s.dark,
        kind === 'light' && s.outline, { opacity: disabled ? 0.45 : pressed ? 0.65 : 1 }]}>
      {icon}
      <Text style={[link ? s.action : s.bold, kind === 'danger' && s.danger,
        kind === 'primary' && s.onGold, kind === 'dark' && s.onNavy]}>
        {title}
      </Text>
    </Pressable>
  );
}

export function Page({ children, onPullDown, centered }: {
  children: ReactNode; onPullDown?: () => void; centered?: boolean;
}) {
  const s = useStyles();
  return (
    <SafeAreaView style={s.screen}>
      <KeyboardAvoidingView style={s.fill} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <ScrollView keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag"
          alwaysBounceVertical={!!onPullDown}
          refreshControl={Platform.OS === 'android' && onPullDown
            ? <RefreshControl refreshing={false} onRefresh={onPullDown} colors={[ink]} />
            : undefined}
          onScrollEndDrag={Platform.OS === 'android' || !onPullDown ? undefined : event => {
            if (event.nativeEvent.contentOffset.y < -65) onPullDown();
          }}
          contentContainerStyle={[s.page, centered && s.centered]} showsVerticalScrollIndicator={false}>
          {children}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

export function Dialog({ title, close, children }: { title: string; close: () => void; children: ReactNode }) {
  const s = useStyles();
  return (
    <Modal onRequestClose={close} animationType="slide" presentationStyle="pageSheet">
      <SafeAreaProvider>
        <Page>
          <View style={s.between}>
            <Text accessibilityRole="header" style={[s.title, s.fill]}>{title}</Text>
            <Button title="Close" kind="link" onPress={close} />
          </View>
          {children}
        </Page>
      </SafeAreaProvider>
    </Modal>
  );
}

export function Input(props: TextInputProps) {
  const s = useStyles();
  return <TextInput placeholderTextColor={s.placeholder.color} autoCorrect={false} maxLength={60}
    autoCapitalize="words" {...props} style={[s.input, props.style]} />;
}

export function RegionField({ value, change, submit, label }: {
  value: string; change: (v: string) => void; submit?: () => void; label?: string;
}) {
  const s = useStyles();
  const [editing, setEditing] = useState(false);
  const matches = editing && region(value) !== value ? suggestions(value) : [];
  const hint = label ? 'Any place (optional)' : 'Region or postal code';
  const input = (
    <Input accessibilityLabel={label ?? hint} placeholder={hint} value={value}
      style={label ? s.field : undefined} selectTextOnFocus returnKeyType="done"
      onFocus={() => setEditing(true)} onChangeText={v => { setEditing(true); change(v); }}
      onBlur={() => setEditing(false)}
      onSubmitEditing={() => {
        const exact = region(value);
        if (label && exact) change(exact);
        submit?.();
      }} />
  );
  return (
    <View style={label ? undefined : s.tight}>
      {label ? <View style={s.item}><Text style={s.body}>{label}</Text>{input}</View> : input}
      {matches.length > 0 && (
        <View style={[s.wrap, label && { paddingBottom: 14 }]}>
          {matches.map(name => (
            <Pressable accessibilityRole="button" key={name} onPress={() => { change(name); setEditing(false); }}
              style={({ pressed }) => [s.chip, pressed && { opacity: 0.6 }]}>
              <Text style={s.action}>{name}</Text>
            </Pressable>
          ))}
        </View>
      )}
    </View>
  );
}

export function Chevron({ expanded = false }: { expanded?: boolean }) {
  const s = useStyles();
  return <View style={[s.chevron, expanded && { transform: [{ rotate: '135deg' }] }]} />;
}

function makeStyles(dark: boolean) {
  const text = dark ? '#F4F6F8' : ink;
  const surface = dark ? '#182B3C' : 'white';
  const teal = dark ? '#86DFCC' : '#09675D';
  const red = dark ? '#FF9D90' : '#AB3A29';
  const line = dark ? '#405260' : '#D4DCD9';
  return StyleSheet.create({
    screen: { flex: 1, backgroundColor: dark ? '#0C1824' : paper },
    fill: { flex: 1 },
    page: { width: '100%', maxWidth: 580, alignSelf: 'center', paddingHorizontal: 20,
      paddingTop: 10, paddingBottom: 36, gap: 24 },
    centered: { flexGrow: 1, justifyContent: 'center', paddingBottom: 96, gap: 32 },
    row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
    wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, alignItems: 'center' },
    tight: { gap: 8 },
    group: { borderRadius: 14, backgroundColor: surface, paddingHorizontal: 16 },
    item: { minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 5 },
    field: { flex: 1, textAlign: 'right', paddingHorizontal: 0, paddingVertical: 0,
      backgroundColor: 'transparent', minHeight: 44, borderWidth: 0 },
    section: { gap: 16 },
    chevron: { height: 9, width: 9, marginRight: 4, borderColor: dark ? '#95ACBB' : '#809099', borderTopWidth: 1.6,
      borderRightWidth: 1.6, transform: [{ rotate: '45deg' }] },
    action: { color: teal, fontSize: 17, fontWeight: '500', flexShrink: 1 },
    card: { padding: 16, gap: 14, borderRadius: 14, backgroundColor: surface },
    dark: { backgroundColor: dark ? '#234565' : ink },
    listening: { backgroundColor: '#09675D' },
    onNavy: { color: 'white' },
    onGold: { color: ink },
    danger: { color: red },
    placeholder: { color: dark ? '#9CB0BF' : '#657783' },
    title: { fontSize: 28, fontWeight: '700', color: text, letterSpacing: -0.6 },
    heading: { fontSize: 20, fontWeight: '600', color: text, letterSpacing: -0.3 },
    bold: { fontSize: 17, fontWeight: '600', color: text, flexShrink: 1 },
    label: { fontSize: 15, fontWeight: '500', color: dark ? '#B2C5D1' : '#526774' },
    body: { fontSize: 17, lineHeight: 22, color: text },
    note: { fontSize: 15, lineHeight: 21, color: dark ? '#B2C5D1' : '#506272' },
    error: { color: red, fontSize: 15, fontWeight: '600', lineHeight: 21 },
    tag: { fontSize: 15, fontWeight: '500', color: teal },
    initial: { height: 36, width: 36, borderRadius: 18, justifyContent: 'center', alignItems: 'center' },
    input: { backgroundColor: surface, borderWidth: 1, borderColor: line, borderRadius: 12,
      paddingHorizontal: 13, paddingVertical: 10, minHeight: 48, fontSize: 17, color: text },
    button: { minHeight: 50, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 10,
      flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 9 },
    outline: { backgroundColor: surface, borderWidth: 1, borderColor: line },
    chip: { paddingHorizontal: 12, paddingVertical: 10, minHeight: 44, justifyContent: 'center',
      borderRadius: 12, backgroundColor: dark ? '#163D3D' : '#E0F2EB' },
    rule: { height: StyleSheet.hairlineWidth, backgroundColor: dark ? '#405260' : '#BCC8CA' },
  });
}

const lightStyles = makeStyles(false);
const darkStyles = makeStyles(true);

export function useStyles() {
  return useColorScheme() === 'dark' ? darkStyles : lightStyles;
}

export function Roster({ players, change }: { players: Player[]; change: (players: Player[]) => void }) {
  const s = useStyles();
  const nextId = useRef(Math.max(...players.map(p => p.id)) + 1);
  return (
    <View style={s.tight}>
      <View style={s.between}>
        <Text style={s.heading}>Players</Text>
        <Button kind="link" title="Add player" onPress={() => change([...players,
          { id: nextId.current++, name: '' }])} />
      </View>
      <View style={s.group}>
        {players.map((player, i) => (
          <View key={player.id}>
            {i > 0 && <View style={s.rule} />}
            <View style={s.item}>
              <Input style={[s.field, { textAlign: 'left' }]} accessibilityLabel={'Player ' + (i + 1)}
                placeholder="Name" maxLength={28} value={player.name}
                onChangeText={name => change(players.map(p => p.id === player.id ? { ...p, name } : p))} />
              {players.length > 1 && (
                <Pressable accessibilityRole="button" accessibilityLabel={'Remove ' + (player.name || 'player')}
                  style={{ width: 44, height: 44, alignItems: 'flex-end', justifyContent: 'center' }}
                  onPress={() => change(players.filter(p => p.id !== player.id))}>
                  <Text style={[s.heading, { color: s.note.color }]}>−</Text>
                </Pressable>
              )}
            </View>
          </View>
        ))}
      </View>
    </View>
  );
}
