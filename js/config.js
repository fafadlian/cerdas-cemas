// Every number worth tuning after a playtest lives here.
export const SETTINGS = {
  maxPlayers: 10,
  minPlayersForVote: 4,

  // Default number of questions per round type, plus the final round.
  mix: { trivia: 8, kira: 3, suara: 3, buta: 2, taruhan: 1, final: true },
  // Trivia is split in two blocks: 5 at the start and 3 later (5/8 of the total).
  triviaFirstShare: 5 / 8,

  // Seconds on the clock.
  seconds: { trivia: 20, kira: 30, suara: 20, buta: 15, taruhan: 20, bet: 20, card: 10 },

  trivia: { base: 500, speed: 500 },
  kira: { byRank: [1000, 700, 500, 300, 100], closeBonus: 200, closeWithin: 0.05 },
  suara: { points: 500 },
  buta: { points: 1000 },
  taruhan: { minBet: 100, maxShare: 0.5 },
  // Kartu Dobel: right doubles the score (at least +minGain), wrong halves it.
  // It can be played on every final question except the last one.
  card: { win: 2, lose: 0.5, minGain: 500 },
};
