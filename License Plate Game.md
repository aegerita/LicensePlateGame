# License Plate Game

**Phase 1 delivers a small, offline scorekeeper for iPhone and Android.** One passenger uses one phone for everyone in the car. The game works in airplane mode after setup, including voice input. Gemini is an optional stretch goal and does not affect release.

## Phase 1 — iPhone and Android

### How to play

1. **Start a trip.** From and To are both optional. Enter any place worldwide or use the US and Canadian region suggestions. A trip name overrides the route. With just one place, the title uses “From” or “To”. With no name or places, it defaults to “Road trip”. Tap Edit in an active or finished trip to change the name or either place. The date defaults to today. Each player needs a distinct, nonempty name.
2. **Claim a plate.** Tap Add plate, choose a player and type a region, or hold the microphone and say “Alex Maine” or “Riley saw Quebec.” Release to submit. Show the updated score and an Undo button.
3. **Correct a call.** Undo the latest call during play. Tap a player to expand their plates. Tap a plate to change its region, transfer it to another player or remove it, even after the trip ends.
4. **Resume or finish.** Autosave every change. Home shows trips in progress. Pull down on Home or tap Past trips to see finished trips. Open a finished game to see the standings, each player’s plates and sharing options. Open any trip, tap Edit and confirm Delete trip to remove it from the phone.

### Default players

On Home, open **Settings → Default players**. Add, rename or remove players, then tap **Save defaults**. The list starts with Alex and Riley. Changes apply to future trips on this phone. You can still set a different lineup for any individual trip.

### Scoring rules

The player with the most points wins.

- The first player to claim a region earns one point. Each region scores once per game, across all players.
- Players decide which local plates count. Both endpoints are eligible. The app does not track border crossings.
- Undoing a sighting releases the region. Confirm removal of a player who has points before removing their sightings. Renaming a player keeps their score.
- Players tied for first share the win.

### Input and offline speech

Use one bundled list of **64 regions** covering all 50 US states, Washington DC, 10 Canadian provinces and 3 territories. Match full names, postal abbreviations and spelling variants such as `MA`, `DC`, `QC` and `Québec`. Offer autocomplete as the player types. Allow any other region or house-rule entry, such as “Atlantis,” through explicit manual entry.

Hold the mic for one phrase. Release to submit or slide up to cancel. Stop after eight seconds if the button stays down. Never listen in the background or save audio.

Give the recognizer player names and regions as hints. Match the final transcript against the same list used for typing. Ignore an optional “saw.” Score a clear match once. For an uncertain match, show the transcript and suggested corrections before awarding a point.

**Test speech first.** Require on-device recognition. On Android, voice needs Android 13 or newer and a speech service that supports offline English (US). Earlier versions of Android can still use **Add plate**. The current speech library only requests an offline preference there.

While connected, hold the mic and grant access. Hold again if prompted. If Android reports a missing pack, tap **Download English (US)** and approve the system download. If the language is unsupported, check the phone’s offline speech settings. Test both phones with Wi-Fi and cellular data off. Keep typing available if permission is denied or speech fails.

If the target phones cannot reliably recognize commands offline, evaluate [Vosk](https://github.com/riderodd/react-native-vosk). Its [small English model](https://alphacephei.com/vosk/models) adds a roughly 40 MB download. Avoid bundling it unless testing shows it is necessary.

### Sharing

**Copy Markdown** and **Share** use the same plain-text message. Share opens the native iOS or Android share sheet. Put the winner, scores and total first, then list every sighting by player. Use bullets without tables.

For a named trip, include the saved From and To values between the scores and the plate lists. Omit empty endpoints. If both are blank, show “Route: Not set”. Unnamed trips already show their route in the title.

To import a message, open **Past trips → Import trip**. Tap **Paste from clipboard** or paste into the box and tap **Review trip**. Verify the date, players and plates, then tap **Add to past trips**. If the same results are already saved, open the existing trip instead. Incomplete or conflicting results cannot be saved.

Imports keep each player’s plate order. The message groups plates by player, so it does not record the sequence across players. Older messages can restore only the route visible in the title. Use Edit to fill in missing places.

Example results for a fictional trip

```markdown
**Portland → Seattle · Jun 15, 2024**
Alex wins! 3 plates spotted.
1. Alex — 2
2. Riley — 1

**Alex (2)**
- Oregon
- Idaho

**Riley (1)**
- Washington
```

### Technical stack

| Need | Choice |
| --- | --- |
| App | [Expo](https://docs.expo.dev/more/create-expo/) SDK 58, React Native, TypeScript, `blank-typescript` template |
| Interface | Home, New Game and Game screens. Built-in controls, system fonts, React state and StyleSheet |
| Speech | [expo-speech-recognition](https://github.com/jamsch/expo-speech-recognition) 58.2.0 with `requiresOnDeviceRecognition` enabled. Includes the [iOS offline fallback fix](https://github.com/jamsch/expo-speech-recognition/releases/tag/v58.0.2) |
| History | [AsyncStorage](https://docs.expo.dev/versions/latest/sdk/async-storage/) with one JSON record per game |
| Sharing | [expo-clipboard](https://docs.expo.dev/versions/latest/sdk/clipboard/) and [React Native Share](https://reactnative.dev/docs/share) |

Store the trip date, route, status, players and ordered sightings. Give players stable IDs. Derive scores from sightings. Send manual and voice entries through one `recordPlate(player, region)` function so the rules stay consistent.

New installations start with no trips. The app stores games on the scoring phone. Deleting the app can erase them. Use Copy Markdown or Share to keep a copy.

### Local setup

The Expo SDK 58 project uses `com.aegerita.licenseplategame` on both platforms. Tap New trip on Home to start a game. Settings on Home includes Appearance and Default players. System follows the phone by default. Light and Dark override it for this app only.

1. On a fresh checkout, run `npm ci`. Verify with `npm run typecheck`, `npm test` and `npx expo-doctor`. Keep native configuration in `app.json`. Expo generates the ignored native projects.
2. Run `npm run android -- --device` or `npm run ios -- --device` for development. These [local native builds](https://docs.expo.dev/guides/local-app-development/) include speech. Expo Go lacks the speech module. For subsequent sessions use `npm start` and reopen the installed app.
3. Sign in to Xcode, select the signing team and enable Developer Mode on the iPhone. Enable USB debugging on Android. Install standalone release builds on both phones so the trip requires no development computer.
4. Install a signed APK directly on Android. On iPhone, [free signing expires after seven days](https://developer.apple.com/help/account/basics/about-your-developer-account/). Check expiry against the trip dates. For longer use, consider [paid membership](https://developer.apple.com/programs/whats-included/) at US$99 per year and [private distribution to registered devices](https://developer.apple.com/help/account/provisioning-profiles/create-an-ad-hoc-provisioning-profile/).

#### Standalone phone tests

- **iPhone** — Open `ios/LicensePlateGame.xcworkspace` and select the app target under Signing & Capabilities. Choose your team with automatic signing enabled. Run `npm run ios -- --device --configuration Release --no-bundler` and select the paired phone.
- **Android** — For an ARM64 phone, generate the native project with `npx expo prebuild --platform android --no-install`, then run `(cd android && NODE_ENV=production ./gradlew :app:assembleRelease -PreactNativeArchitectures=arm64-v8a)` from the project root. For updates, let the trip save and close the app with `adb -d shell am force-stop com.aegerita.licenseplategame`. Run `adb -d install -r android/app/build/outputs/apk/release/app-release.apk` and open the app once. This standalone build uses the project's debug key for local testing. Keep the same signing key for updates so you can retain trip history.
- **Both phones** — Start a test trip with Alex as a player. Complete speech setup, disconnect USB, enable airplane mode, turn off Wi-Fi and reopen the trip. Hold the mic, say “Alex saw Ontario”, release and confirm if prompted. Check that Alex scores one point. Repeat the call and verify the score stays at one. Hold in silence and verify the microphone stops within eight seconds.

An Android API 37 emulator test confirmed that a spoken call scored once after confirmation in airplane mode. The app rejected the duplicate. A physical phone test with road noise is still pending.

### Build order and effort

| Step | Rough estimate |
| --- | ---: |
| Local setup and installation | 1–2 hours |
| Prove offline voice on both phones | 1–3 hours |
| Scoring, players and autocomplete | 1–2 hours |
| Screens, autosave and history | 1–2 hours |
| Copy and native sharing | 0.5–1 hour |
| Device testing and fixes | 1–3 hours |
| **Phase 1 total** | **6–13 hours** |

This estimate assumes built-in speech works on both phones. A replacement speech engine would require a new estimate.

### Phase 1 release checklist

- [ ] On both phones, relaunch in airplane mode with Wi-Fi off and no development computer. Record repeated voice commands with road noise and verify the mic stops each time.
- [ ] Reject duplicates across players, including “MA” after “Massachusetts.” Check both endpoints, ties, undo, plate corrections, player edits, deletion and uncertain speech.
- [ ] Replay the sharing example and confirm Alex scores 2 and Riley scores 1. Import the message and verify both plate lists.
- [ ] Force-close mid-game and resume. Start another game and reopen the first one. Check that Copy and Share produce identical Markdown.
- [ ] Measure installed release size on each phone and record any separate language-pack download.

## Stretch goal — Gemini on Android

The goal is to press the steering-wheel voice button while Maps stays visible, say “Log Maine for Alex in Plate Game,” and hear confirmation after the score saves.

1. **Check access first.** [Jetpack AppFunctions](https://developer.android.com/ai/appfunctions) requires Android 16 or newer. [Gemini testing](https://developer.android.com/ai/appfunctions/create-manage-connected-apps) requires Connected Apps developer preview access, a linked Google Play app and a submitted build. Defer this work if access is unavailable.
2. **Test on the phone.** Expose one Android action that passes a player and region to the existing scoring logic. Require an active game. Return the actual result, including duplicate or ambiguous claims, without changing the score twice.
3. **Test Android Auto separately.** Verify the steering-wheel button can invoke the action while navigating. Test with and without connectivity. Google documents [Gemini in Android Auto](https://support.google.com/gemini/answer/16735982?hl=en), but custom AppFunctions through the car and offline Gemini invocation remain unconfirmed.

Allow **9–18 additional hours** for a feasibility prototype, excluding approval time. Keep Phase 1 fully usable if Gemini or Android Auto cannot support the workflow. Google [no longer accepts new Assistant App Actions](https://developers.google.com/assistant/).
