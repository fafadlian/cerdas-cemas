// Five fake players. They answer through the same storage calls as a real
// phone; only host.peek() is special, so that some of them can be good at this.
import { maxBet } from "./rules.js";

// skill: chance of knowing a trivia answer. spread: how wild the guesses are.
// pace: seconds before answering. nerve: 0 bets the minimum, 1 the maximum.
// card: which final question (1 to 5) they save Kartu Dobel for.
export const BOTS = [
  { id: "bot-ucup", name: "Ucup", skill: 0.45, spread: 0.45, pace: [1.5, 4], nerve: 0.8, card: 1 }, // fast, careless
  { id: "bot-sari", name: "Sari", skill: 0.8, spread: 0.12, pace: [6, 11], nerve: 0.4, card: 3 }, // slow, accurate
  { id: "bot-tika", name: "Tika", skill: 0.65, spread: 0.2, pace: [3, 7], nerve: 0.6, card: 2 }, // solid all round
  { id: "bot-bayu", name: "Bayu", skill: 0.5, spread: 0.7, pace: [2, 6], nerve: 1, card: 5 }, // all or nothing
  { id: "bot-rini", name: "Rini", skill: 0.55, spread: 0.25, pace: [4, 9], nerve: 0.1, card: 2 }, // plays it safe
];

/** Rounds like a person would: two or three leading digits. */
function humanNumber(x, rng) {
  const size = 10 ** Math.max(0, Math.floor(Math.log10(Math.max(1, x))) - (rng() < 0.5 ? 1 : 2));
  return Math.max(0, Math.round(x / size) * size);
}

const bell = (rng) => Math.sqrt(-2 * Math.log(1 - rng())) * Math.cos(2 * Math.PI * rng());

/** Joins the bots to the room and lets them play. Returns a stop function. */
export function runBots({ store, host, bots = BOTS, rng = Math.random }) {
  let seen = null;
  const timers = new Set();
  const hunches = {};

  function decide(bot, room) {
    const me = room.players[bot.id];
    if (room.phase === "card") return room.finalStep >= bot.card;
    if (room.phase === "bet") {
      const top = maxBet(me.score);
      return Math.round(100 + (top - 100) * bot.nerve * (0.7 + 0.3 * rng()));
    }
    if (room.phase === "blind") return Math.floor(rng() * room.question.options.length);
    const { shown, secret } = host.peek();
    if (shown.type === "kira") return humanNumber(secret.answer * Math.exp(bell(rng) * bot.spread), rng);
    const n = shown.options.length;
    if (shown.type === "suara") {
      // Everyone leans towards the same option, so there is usually a favourite.
      const favourite = (hunches[room.stepId] ??= Math.floor(rng() * n));
      return rng() < 0.5 ? favourite : Math.floor(rng() * n);
    }
    if (rng() < bot.skill) return secret.answer;
    return (secret.answer + 1 + Math.floor(rng() * (n - 1))) % n;
  }

  const stop = store.watchRoom((room) => {
    if (!["card", "bet", "blind", "question"].includes(room.phase) || room.stepId === seen) return;
    seen = room.stepId;
    for (const bot of bots) {
      if (!room.expected.includes(bot.id)) continue;
      const [from, to] = bot.pace;
      const quick = room.phase === "question" ? 1 : 0.6;
      const wait = (from + (to - from) * rng()) * quick * 1000;
      const cancel = store.later(wait, () => {
        timers.delete(cancel);
        store.submit(room.stepId, bot.id, decide(bot, room));
      });
      timers.add(cancel);
    }
  });
  return () => { stop(); timers.forEach((cancel) => cancel()); };
}
