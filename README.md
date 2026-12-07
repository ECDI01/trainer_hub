# Trainer Hub

A personal-trainer platform: a WordPress website (the plugin) plus iOS and Android apps built with Expo.

| Folder | What it is |
| --- | --- |
| `wordpress-plugin/trainer-hub/` | The WordPress plugin. REST API at `/wp-json/trainer-hub/v1`, front-end app at `/hub/`. Zip this folder to install it. |
| `app/` | The Expo (React Native) app for iPhone and Android. Starts in demo mode, so it runs without a website. |
| `tools/build-preview.py` | Builds the single-file clickable preview (in-browser demo backend) from the plugin's front-end files. |

Everything builds in the cloud: nothing needs installing on your own computer.
