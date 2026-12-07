# Trainer Hub app (Expo)

One React Native codebase for iPhone and Android, built with Expo SDK 58 and Expo Router.

**Demo mode.** The app ships with the same demo people and data as the website preview, stored on the phone, so it runs without a website. Switch between Mia (client) and Alex (solo member) under Profile.

**Screens so far:** Today, Calendar (trainer programs red, own programs blue, AI planner green, classes yellow), Classes (book, cancel, waitlist), Profile, and the workout logger with a rest timer.

## Install it on an Android phone (free)

The **Android app (APK)** workflow builds the real app on GitHub's servers whenever `app/` changes (or run it by hand from the Actions tab). Each build is published under **Releases**: open the latest release on your phone, download the `.apk`, and tap it to install. Newer builds install over older ones.

iPhone installs need the paid Apple Developer account, so they come later.

## Code layout

- `src/app/` screens (Expo Router). `(tabs)/` is the bottom tab bar; `workout/[key].tsx` is the logger.
- `src/lib/demo.ts` demo data and rules. This is the piece that gets swapped for the WordPress REST API (`/wp-json/trainer-hub/v1`) later.
- `src/lib/store.tsx` app state, saved on the phone.
- `src/lib/theme.ts` brand colours and fonts, matching the website.
