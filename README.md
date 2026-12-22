# Cerdas Cemas

A live quiz for friends in the same room, played on phones. The game is in
Bahasa Indonesia, with a minimal look in school uniform colours.

## Play the demo

You play against five fake players, on one device and without internet
accounts or Firebase. The browser needs a small local server, because it
refuses to load JavaScript modules straight from disk:

```
python -m http.server 8000
```

Then open <http://localhost:8000>. Add `?speed=10` to run the clocks ten times
faster while testing.

## Rounds

| Round | How it works |
| --- | --- |
| Trivia | Four options, 20 seconds. Faster correct answers score more. |
| Kira-kira | Guess a number. The closest guess scores most. |
| Suara Terbanyak | Pick what you think most people will pick. |
| Tebak Buta | Pick an answer before you see the question. Pure luck. |
| Taruhan | See the category, bet some of your points, then answer. |
| Babak Final | One question of each type, and one double-or-half card each. |

The waiting room also has an optional six-question demo ("Coba demo dulu") that
shows each round once. It uses its own fixed questions, and its points don't
count.

## Where things are

| File | What it does |
| --- | --- |
| `js/questions.js` | The questions, with sources, and the fixed demo set. Edit this to add more. |
| `js/config.js` | Points, timers and the default mix. |
| `js/rules.js` | Rounds and scoring, as plain functions with no screen or storage. |
| `js/host.js` | Moves the game along and keeps answers private until the reveal. |
| `js/store-local.js` | Where the data lives. Firebase will replace this file. |
| `js/bots.js` | The five fake players. |
| `js/screens.js`, `js/ruler.js` | What each screen looks like. |
| `js/main.js` | Connects everything and handles taps. |

`npm test` checks the rules and plays full simulated games. It needs Node 22
and installs nothing.

## Status

1. Local demo with fake players: done
2. Real rooms with Firebase: next
3. Optional TV or laptop display
4. More questions

Project rules and scoring details are in [CLAUDE.md](CLAUDE.md).
