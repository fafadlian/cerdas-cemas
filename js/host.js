// The host's side of a game: moves the room from phase to phase, keeps the
// answers private until the reveal, and applies the rules.
//
// Phases: lobby > intro > (card) > (bet) > question > reveal > (cards) > board
//         Tebak Buta uses "blind" and then "unmask" in place of "question".
//         ... and podium at the end.
import { SETTINGS } from "./config.js";
import { buildDemo, buildGame, prepareQuestion, ranking, scoreQuestion } from "./rules.js";

const GRACE_MS = 250; // lets an answer sent at the last moment arrive

export function createHost({ store, bank, demo = [], rng = Math.random, settings = SETTINGS }) {
  let room;
  store.watchRoom((r) => (room = r));

  let steps = [];
  let index = -1;
  let game = 0;
  let current = null; // {shown, secret, bets, cards} for the question in play
  let stopTimed = () => {};

  const step = () => steps[index];
  const players = () => Object.values(room.players);
  const stepId = (suffix = "") => `g${game}-q${index}${suffix}`;

  /**
   * Opens a timed phase and waits for everyone in `expected`, or the clock.
   * Then calls done(answers) with the answers that arrived in time.
   */
  function timed(phase, id, seconds, expected, extra, done) {
    stopTimed();
    const startedAt = store.now();
    const endsAt = startedAt + seconds * 1000;
    let latest = {}, closed = false, stopWatch = () => {};
    const close = () => {
      if (closed) return;
      closed = true;
      stopTimed();
      done(Object.fromEntries(Object.entries(latest).filter(([pid, a]) => expected.includes(pid) && a.at <= endsAt)), { startedAt, endsAt });
    };
    const cancelTimer = store.later(seconds * 1000 + GRACE_MS, close);
    stopTimed = () => { cancelTimer(); stopWatch(); };
    store.updateRoom({ phase, stepId: id, startedAt, endsAt, expected, answered: [], ...extra });
    let opening = true;
    stopWatch = store.watchAnswers(id, (all) => {
      latest = all;
      if (opening) return; // the first call only reports the empty start
      const answered = expected.filter((pid) => pid in all);
      store.updateRoom({ answered });
      // Leaves a beat so the last player sees their own answer lock.
      if (answered.length === expected.length) store.later(700, close);
    });
    opening = false;
  }

  function openStep() {
    const s = step();
    const { shown, secret } = prepareQuestion(s.question, players(), rng);
    current = { shown, secret, bets: {}, cards: {} };
    const isNew = index === 0 || steps[index - 1].round !== s.round;
    const base = {
      index, total: steps.length, reveal: null, question: null,
      teaser: { type: s.type, category: s.question.category },
      round: { number: s.round + 1, type: s.type, final: s.final, size: steps.filter((x) => x.round === s.round).length },
      finalStep: s.final ? steps.slice(0, index + 1).filter((x) => x.final).length : 0,
    };
    if (isNew) {
      if (s.final) {
        const withCard = Object.fromEntries(players().map((p) => [p.id, { ...p, card: true }]));
        base.players = withCard;
      }
      store.updateRoom({ ...base, phase: "intro" });
    } else {
      store.updateRoom(base);
      beforeQuestion();
    }
  }

  function beforeQuestion() {
    const s = step();
    const open = s.type === "taruhan" ? askBets : ask;
    if (!s.final) return open();
    if (s.last) {
      // Kartu Dobel can't be played on the last question, so leftovers expire.
      store.updateRoom({ players: Object.fromEntries(players().map((p) => [p.id, { ...p, card: false }])) });
      return open();
    }
    const holders = players().filter((p) => p.card);
    if (!holders.length) return open();
    timed("card", stepId("-card"), settings.seconds.card, holders.map((p) => p.id), {}, (answers) => {
      for (const [pid, a] of Object.entries(answers)) if (a.value === true) current.cards[pid] = true;
      open();
    });
  }

  function askBets() {
    timed("bet", stepId("-bet"), settings.seconds.bet, players().map((p) => p.id), {}, (answers) => {
      for (const [pid, a] of Object.entries(answers)) current.bets[pid] = a.value;
      ask();
    });
  }

  function ask() {
    const cards = current.cards;
    const cardPlayers = Object.fromEntries(players().map((p) => [p.id, cards[p.id] ? { ...p, card: false } : p]));
    const blind = step().type === "buta";
    // In Tebak Buta the phones get the options now and the question text later.
    const question = blind ? { ...current.shown, text: "" } : current.shown;
    timed(blind ? "blind" : "question", stepId(), settings.seconds[step().type], players().map((p) => p.id),
      { question, cardsOn: Object.keys(cards), players: cardPlayers },
      (answers, clock) => (blind ? unmask(answers, clock) : reveal(answers, clock)));
  }

  /** Shows the question once every blind pick is locked, and waits for the host. */
  function unmask(answers, clock) {
    current.finish = () => reveal(answers, clock);
    const picks = Object.fromEntries(Object.entries(answers).map(([pid, a]) => [pid, a.value]));
    store.updateRoom({ phase: "unmask", question: current.shown, picks });
  }

  function reveal(answers, clock) {
    const { shown, secret, bets, cards } = current;
    const valid = Object.fromEntries(Object.entries(answers).filter(([, a]) => isValid(shown, a.value)));
    const scored = scoreQuestion({ shown, secret, players: players(), answers: valid, bets, cards, clock }, settings);
    const updated = Object.fromEntries(players().map((p) => [p.id, { ...p, score: scored.results[p.id].after }]));
    store.updateRoom({ phase: "reveal", players: updated, reveal: { ...secret, ...scored } });
  }

  function begin(list, isDemo) {
    if (!list.length) return;
    stopTimed();
    steps = list;
    index = 0;
    game += 1; // keeps step ids unique across rematches
    const reset = Object.fromEntries(players().map((p) => [p.id, { ...p, score: 0, card: false }]));
    store.updateRoom({ players: reset, demo: isDemo });
    openStep();
  }

  return {
    /** Starts a new game with the given mix. */
    start: (mix) => begin(buildGame(bank, mix, players().length, rng, settings), false),
    /** Starts the short demo. Its points are wiped when a real game starts. */
    startDemo: () => begin(buildDemo(demo, players().length, settings), true),
    /** Leaves the demo early, from an intro or the leaderboard. */
    skipDemo() {
      if (room.demo && ["intro", "board"].includes(room.phase)) store.updateRoom({ phase: "lobby" });
    },
    /** The host's "continue" button. Ignored while a clock is running. */
    next() {
      if (room.phase === "intro") return beforeQuestion();
      if (room.phase === "unmask") return current.finish();
      if (room.phase === "reveal" && Object.values(room.reveal.results).some((r) => r.card)) {
        return store.updateRoom({ phase: "cards" });
      }
      if (room.phase === "reveal" || room.phase === "cards") return store.updateRoom({ phase: "board" });
      if (room.phase === "board") {
        index += 1;
        return index < steps.length ? openStep() : store.updateRoom({ phase: "podium", standings: ranking(players()) });
      }
      if (room.phase === "podium") return store.updateRoom({ phase: "lobby" });
    },
    /** Demo only: lets the fake players "know" things. Never used by screens. */
    peek: () => current,
  };
}

function isValid(shown, value) {
  if (shown.type === "kira") return Number.isFinite(value) && value >= 0;
  return Number.isInteger(value) && value >= 0 && value < shown.options.length;
}
