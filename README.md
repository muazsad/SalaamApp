# ControlPad app

A phone app for a Quran school. Teachers record each recitation in a few taps, and parents read the day's record. What it does and why is in [docs/SPEC.md](docs/SPEC.md). The rules for the code are in [CLAUDE.md](CLAUDE.md).

## Set up

You need Node 22.13 or later. The local database also needs Docker.

```sh
npm ci
```

## Open it on a phone

Install Expo Go from the phone's app store, and put the phone on the same Wi-Fi as the computer. On an iPhone, Expo Go only opens the app when the computer and the phone are signed in to the same free Expo account. On the computer, that is:

```sh
npx expo login
```

On the iPhone, tap the account icon at the top right of Expo Go. Then start the app:

```sh
npx expo start
```

Scan the code it prints with the Camera app on an iPhone, or from inside Expo Go on Android.

Expo Go must support the app's Expo SDK, which is 58. An iPhone can only have the newest Expo Go, so once the App Store moves to SDK 59 the app has to be upgraded to open there. Android can install an older Expo Go from [expo.dev/go](https://expo.dev/go).

## Try the lesson screens

The app opens on a practice class of 15 made-up students, already filled in with a few weeks of lessons. Nothing is sent anywhere: it stays in the phone's memory, and closing the app starts the class again. Turning on flight mode before Save shows what a teacher sees when a lesson could not be saved.

To see a second class of 50, with the class picker and the search box:

```sh
EXPO_PUBLIC_PRACTICE=large npx expo start --clear
```

`src/features/recitations/api.ts` is the only file that knows the students are made up. That is where the database will be connected.

## Check the code

```sh
npm run check
```

This runs types, lint and tests. GitHub runs the same on every pull request.

## Start the local database

```sh
npx supabase start
```

It has no tables yet. They arrive in Phase 1.

## Before the first store build

Replace `com.example.controlpad` in `app.json`. It is a placeholder, and the real one is permanent once the app is in a store.
