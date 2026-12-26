# Cerdas Cemas

A live quiz for friends in the same room, played on phones. The game is in
Bahasa Indonesia, with a minimal look in school uniform colours.

## Run it on your computer

The browser needs a small local server, because it refuses to load JavaScript
modules straight from disk:

```
python -m http.server 8000
```

Then open <http://localhost:8000>. "Main sendiri lawan bot" is a solo game
against five fake players, with no Firebase. Add `?speed=10` to run a solo
game's clocks ten times faster while testing.

## Turn on real rooms

1. In the [Firebase console](https://console.firebase.google.com), create a
   project, turn on **Anonymous** sign-in under Authentication, and create a
   **Realtime Database** in locked mode.
2. Add a web app there and paste its `firebaseConfig` into
   `js/firebase-config.js`. This config is meant to be public.
3. Paste all of `database.rules.json` into the database's **Rules** tab and
   publish. Do this again whenever that file changes.
4. Turn on GitHub Pages for the `main` branch, so phones can open the game.

Never commit a service account file or private key. The game doesn't need one.

To try rooms without a Firebase project, run `npx firebase-tools
emulators:start --project demo-cerdas-cemas` (needs Java) and open
<http://localhost:8000/?emulator=1>.

## Rounds

| Round | How it works |
| --- | --- |
| Trivia | Four options, 20 seconds. Faster correct answers score more. |
| Kira-kira | Guess a number. The closest guess scores most. |
| Suara Terbanyak | Pick what you think most people will pick. |
| Tebak Buta | Pick an answer before you see the question. Pure luck. Its questions also come from trivia. |
| Taruhan | See the category, bet some of your points, then answer. Its questions also come from trivia. |
| Babak Final | One question of each type, and one double-or-half card each. |

The waiting room also has an optional six-question demo ("Coba demo dulu") that
shows each round once. It uses its own fixed questions, and its points don't
count.

## TV or laptop screen

Open the game on the big screen, choose **Jadikan layar TV** and type the room
code. It only watches: it isn't the host, doesn't take one of the 10 places and
never shows an answer before the reveal. The host's phone still runs the game,
so the big screen can join, refresh or drop out at any time.

The TV plays the sound for the whole room: music in the waiting room and while
people answer, a drumroll before each answer, and a fanfare for the winner.
Phones stay quiet while it is connected. After a refresh, click the page once,
because browsers block sound until then.

## Where things are

| File | What it does |
| --- | --- |
| `js/questions.js` | The questions, with sources, and the fixed demo set. Edit this to add more. |
| `js/config.js` | Points, timers and the default mix. |
| `js/rules.js` | Rounds and scoring, as plain functions with no screen or storage. |
| `js/host.js` | Moves the game along and keeps answers private until the reveal. |
| `js/store-firebase.js` | Real rooms: storage, room codes and reconnecting. |
| `js/store-local.js` | The same storage for a solo game, kept in memory. |
| `js/firebase-config.js` | Which Firebase project to use. |
| `database.rules.json` | Who may read and write what in the database. |
| `js/bots.js` | The five fake players. |
| `js/screens.js`, `js/ruler.js` | What each screen looks like. |
| `js/tv.js` | The optional TV or laptop screen. |
| `js/sound.js` | All sounds and music, made in the browser, so no sound files. |
| `js/main.js` | Connects everything and handles taps. |
| `js/vendor/qrcode.mjs` | Draws the QR code (MIT, by Kazuhiko Arase). |

`npm test` checks the rules and plays full simulated games. It needs Node 22
and installs nothing.

## Status

1. Local demo with fake players: done
2. Real rooms with Firebase: live at <https://fafadlian.github.io/cerdas-cemas/>
3. Optional TV or laptop screen: done
4. More questions: 162 in the bank

Project rules and scoring details are in [CLAUDE.md](CLAUDE.md).
