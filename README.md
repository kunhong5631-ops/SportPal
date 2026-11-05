# SportPals

Find and organize pickup games near you. Browse a live map of upcoming games and
tournaments, join with one tap, chat with the group, and run single-elimination
brackets.

Built with Expo SDK 57 (Expo Router), React Native Firebase (Auth, Firestore,
Storage) and Mapbox (`@rnmapbox/maps`).

## Features

- **Live map**: games and tournaments update in real time. Games at the same spot
  share one marker with a count; filter by sport; "in view" list sorted by start time.
- **Hosting**: pick a spot from popular locations or drop a pin anywhere (with place
  search), schedule up to two weeks out, set duration, roster size, notes and tags.
- **Game details**: live status (open / starting soon / happening now / full), host,
  who's playing, distance and directions, share link, group chat for players.
- **Tournaments**: solo or team sign-up, balanced auto-teams, brackets of 2–16
  teams with byes, organizer result reporting, champion banner.
- **Profile**: upcoming / recent games, tournaments, stats, bio, favorite sports,
  photo or preset avatars.

## Setup

1. Install dependencies

   ```bash
   npm install
   ```

2. Environment: create `.env` with your Mapbox **public** token

   ```bash
   EXPO_PUBLIC_MAPBOX_TOKEN=pk.xxx
   ```

   Mapbox no longer requires a secret download token to build. If you have one,
   provide it through the `RNMAPBOX_MAPS_DOWNLOAD_TOKEN` environment variable
   (never in `app.json`); the Android build reads it from there automatically.

3. Firebase: `google-services.json` (Android) and, for iOS, `GoogleService-Info.plist`.

4. Deploy the security rules (requires the Firebase CLI):

   ```bash
   firebase deploy --only firestore:rules,storage
   ```

5. Build a development client (the app uses native modules, so Expo Go won't work):

   ```bash
   npm run android   # or: npm run ios
   ```

   Then `npm start` for subsequent runs.

## Scripts

| Script              | What it does                     |
| ------------------- | -------------------------------- |
| `npm start`         | Start Metro for the dev client   |
| `npm run android`   | Build and run on Android         |
| `npm run ios`       | Build and run on iOS             |
| `npm run typecheck` | Type-check the project           |

## Project layout

```
app/                 Expo Router routes (screens)
  (auth)/            login, signup
  game-chat/         per-game group chat
  tournament/        tournament details & bracket
src/
  components/        UI grouped by feature (games, map, search, tournaments, ui)
  hooks/             live data, location, debounce, etc.
  lib/               Firebase / Mapbox data access
  store/             auth context
  types/             shared TypeScript types
  utils/             pure helpers (bracket, team assignment, dates, geo)
firestore.rules      Firestore security rules
storage.rules        Storage security rules
```
