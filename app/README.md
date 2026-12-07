# Trainer Hub app (Expo)

One React Native codebase for iPhone and Android, built with Expo SDK 58 and Expo Router.

**Demo mode.** The app ships with the same demo people and data as the website preview, stored on the phone, so it runs without a website. Switch between Mia (client) and Alex (solo member) under Profile.

**Screens so far:** Today, Calendar (trainer programs red, own programs blue, AI planner green, classes yellow), Classes (book, cancel, waitlist), Profile, and the workout logger with a rest timer.

## Try it on your phone (free, nothing to install on a computer)

1. Make a free account at expo.dev and install **Expo Go** on your phone.
2. On expo.dev, create an access token (Account settings › Access tokens).
3. In this GitHub repo: Settings › Secrets and variables › Actions › New repository secret, name `EXPO_TOKEN`, paste the token.
4. Open the Actions tab › **App preview (Expo Go)** › Run workflow. When it finishes, the run's summary shows a QR code: scan it to open the app in Expo Go.

Every change pushed to `app/` publishes a new version automatically.

## Code layout

- `src/app/` screens (Expo Router). `(tabs)/` is the bottom tab bar; `workout/[key].tsx` is the logger.
- `src/lib/demo.ts` demo data and rules. This is the piece that gets swapped for the WordPress REST API (`/wp-json/trainer-hub/v1`) later.
- `src/lib/store.tsx` app state, saved on the phone.
- `src/lib/theme.ts` brand colours and fonts, matching the website.
