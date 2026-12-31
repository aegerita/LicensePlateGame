# License Plate Game

Who can spot the most states and provinces on a road trip? One passenger keeps score for everyone on a single phone. The first person to call a region gets the point.

**[Download the Android APK](https://github.com/aegerita/LicensePlateGame/releases/latest/download/LicensePlateGame.apk)** · [Release notes](https://github.com/aegerita/LicensePlateGame/releases/latest) · [Build for iPhone or Android](#run-from-source)

<p align="center">
  <img src="docs/screenshots/resume.png" width="30%" alt="Home screen with a Portland to Seattle trip in progress">
  <img src="docs/screenshots/scoring.png" width="30%" alt="Alex leads Riley by one point after spotting Oregon and Idaho">
  <img src="docs/screenshots/standings.png" width="30%" alt="Final standings with each player's plates and options to share or copy the results">
</p>

## How to play

1. Tap **New trip** and enter the players. Give the trip a name or leave the route blank.
2. Tap **Add plate** and enter a region or postal code. For voice input, hold the microphone button, say “Alex saw Idaho,” and release.
3. Each region counts once per trip. Tap a player to see their plates, then tap a plate to correct it or give it to someone else.
4. Tap **Finish trip** to see the winner. Share the results as text. Another player can save a copy through **Past trips → Import trip**.

The game recognizes all 50 US states, Washington DC, and Canada's 13 provinces and territories. You can add other regions manually.

## Before you hit the road

**Android** · Open the downloaded APK on a phone running Android 7 or newer. If you already use a locally signed build, read the [upgrade note](https://github.com/aegerita/LicensePlateGame/releases/tag/v1.0.0) before uninstalling anything.

**Offline play** · Typing and scoring work offline. For voice input, try a call while connected and grant microphone and speech permissions. Android voice input needs Android 13 or newer and a compatible speech service. Download the English (US) speech pack if prompted, then test in airplane mode.

**Trip history** · Trips save automatically on this device. The game starts empty and needs no account. Use **Copy Markdown** or **Share** to keep finished results before deleting the app or changing phones.

## Run from source

Use Node.js 24 and the native tools for your platform. You need Xcode and CocoaPods on macOS for iOS, or Android Studio and JDK 21 for Android. Speech recognition requires a native build. Expo Go lacks the speech module.

```sh
npm ci
npm run typecheck
npm test

# Choose one platform
npm run ios -- --device
npm run android -- --device
```

[Game rules, sharing format and build notes](docs/game-plan.md) · [MIT license](LICENSE)
