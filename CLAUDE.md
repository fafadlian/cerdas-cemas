# Cerdas Cemas: project instructions

## What this is
A live multiplayer quiz for friends, played on phones in the same room.
Theme: a playful nod to Indonesian school quizzes (cerdas cermat), with a
minimal look in school uniform colours: white, navy, red and grey. Simple
school-item icons, a bell and a ruler. No characters or scenery. It needs
its own look: don't copy Kahoot or any real show's branding.

- Repo: github.com/fafadlian/cerdas-cemas
- Live site: https://fafadlian.github.io/cerdas-cemas/ (once Pages is on)
- All game text is in Bahasa Indonesia, casual tone.
- I mainly work in Python and SQL, so explain JavaScript choices briefly.

## How a game runs
- Host creates a room; friends join by code or QR with just a name.
- Up to 10 players per room, including the host.
- Questions show on every phone. A TV/laptop display is optional.
- Before a game, the host can start an optional demo: six fixed questions,
  one per round type plus Kartu Dobel, that never appear in a real game.
- The host can play too, so never show the host answers early.
- Default game: 5 trivia, 3 Kira-kira, 3 Suara Terbanyak, 3 trivia,
  1 Taruhan, then Babak Final. Two Tebak Buta come after Suara Terbanyak.
  That makes 22 questions. The host can change the mix.

## Rounds (starting values, tune after playtesting)
- Trivia: 4 options, 20 seconds. Correct = 500 + up to 500 for speed.
- Kira-kira: guess a number, with context. Closest scores most, bonus
  within 5%. Reveal all guesses on a number line, with the source.
- Suara Terbanyak: pick what most people will pick. The most popular
  answer scores, and ties all count. Needs 4+ players.
- Tebak Buta: see the category and four answers, lock one, and only then
  see the question. Pure luck, no switching. Right scores a flat 1,000.
- Taruhan: see the category, bet up to half your points (minimum 100,
  even at zero). Right wins the bet, wrong loses it. Never go below 0.
  While betting, show everyone's points and what the bet would do to yours.
- Babak Final: one question of each type. Everyone has one Kartu Dobel and
  plays it once, before seeing the question. Right doubles the score (at
  least +500), wrong halves it. On Kira-kira, right means the closest half.
  The card can't be used on Taruhan, the last question. Unplayed, it expires.

## Tech
- Plain HTML/CSS/JavaScript on GitHub Pages, no build step.
- Firebase Realtime Database + anonymous sign-in. No Cloud Functions.
- Use Firebase server time for timers and speed scores.
- Players can rejoin with their score after a lock or refresh.
- Player phones never load the answers; the host publishes each one at
  the reveal. The question files are public in the repo, which is fine.
- Database rules: players write only their own answers.
- Never commit private keys or service account files.

## Questions
- Kept in questions.js, one entry per question, easy to edit.
- First pack: 40 trivia, 20 Kira-kira, 20 Suara Terbanyak.
- Check facts against sources, and store the source and year.
- Kira-kira must be exact: which variant, which definition, which year.
- Suara Terbanyak: teasing is fine, nothing cruel.

## Working style
- Agree on the plan before big changes.
- Test with several simulated players before calling something done.
- Order: (1) local demo with fake players, (2) Firebase rooms,
  (3) display screen, (4) more questions.
