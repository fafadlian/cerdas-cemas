// The host's side of a game: moves the room from phase to phase, keeps the
// answers private until the reveal, and applies the rules.
//
// Phases: lobby > intro > (card) > (bet) > question > reveal > (cards) > board
//         Tebak Buta uses "blind" and then "unmask" in place of "question".
//         ... and podium at the end.
//
// Everything needed to carry on after a refresh is in `room` (everyone sees
// it) and `mine` (only the host can read it). Both are saved on every change.
import { SETTINGS } from "./config.js";
import { PLAYER_ICONS } from "./icons.js";
import { buildDemo, buildGame, prepareQuestion, ranking, scoreQuestion } from "./rules.js";

const TIMED = ["card", "bet", "blind", "question"];

export function createHost({ store, me = null, bank, demo = [], rng = Math.random, settings = SETTINGS, resume = null }) {
  let room = resume?.room ?? { phase: "lobby", hostId: me, players: {}, demo: false };
  // current: {shown, secret, bets, cards, answers, clock} for the question in play
  let mine = resume?.mine ?? { steps: [], index: -1, game: 0, current: null };
  let members = {};
  let online = null; // ids of connected phones; null until we know
  let stopTimed = () => {};
  let recheck = () => {};

  const step = () => mine.steps[mine.index];
  const players = () => Object.values(room.players);
  const stepId = (suffix = "") => `g${mine.game}-q${mine.index}${suffix}`;
  const isOnline = (id) => id === me || !online || online.has(id);

  /** Changes the room and shares it. set() alone changes it without sharing. */
  const set = (patch) => { room = { ...room, ...patch }; };
  const push = (patch) => { set(patch); store.updateRoom(room, mine); };

  // ------------------------------------------------------------------ people

  /**
   * Turns members (whoever opened the link and typed a name) into players.
   * In the lobby the list follows who is connected. During a game nobody is
   * dropped, so a locked phone keeps its score, and latecomers wait for an
   * intro or the leaderboard.
   */
  function admit() {
    const lobby = room.phase === "lobby";
    if (!lobby && !["intro", "board"].includes(room.phase)) return;
    const joined = Object.entries(members)
      .sort(([a, x], [b, y]) => (b === me) - (a === me) || x.joinedAt - y.joinedAt)
      .filter(([id]) => !lobby || isOnline(id));
    const next = lobby ? {} : { ...room.players };
    for (const [id, { name }] of joined) {
      if (next[id] || Object.keys(next).length >= settings.maxPlayers) continue;
      next[id] = room.players[id] ?? { id, name, score: 0, card: Boolean(room.round?.final) && !lobby };
    }
    const used = new Set();
    for (const p of Object.values(next)) {
      if (!p.icon || used.has(p.icon)) p.icon = PLAYER_ICONS.find((i) => !used.has(i) && !Object.values(next).some((q) => q.icon === i));
      used.add(p.icon);
      if (!room.players[p.id]) {
        const taken = (name) => Object.values(next).some((q) => q !== p && q.name.toLowerCase() === name.toLowerCase());
        const wanted = p.name;
        for (let n = 2; taken(p.name); n++) p.name = `${wanted} ${n}`;
      }
    }
    if (Object.keys(next).join() !== Object.keys(room.players).join()) push({ players: next });
  }

  /** Someone connected who isn't a member is a TV. Phones stay quiet then. */
  function spotTv() {
    if (!online || !Object.keys(members).length) return;
    const tv = [...online].some((id) => !(id in members));
    if (tv !== Boolean(room.tv)) push({ tv });
  }

  // ------------------------------------------------------------------ clocks

  /** Opens a timed phase for `expected` and waits for them, or the clock. */
  function timed(phase, id, seconds, expected, extra) {
    const startedAt = store.now();
    push({ phase, stepId: id, startedAt, endsAt: startedAt + seconds * 1000, expected, answered: [], ...extra });
    listen();
  }

  /** Collects answers for the open phase. Also how a refreshed host resumes. */
  function listen() {
    stopTimed();
    const { stepId: id, startedAt, endsAt, expected } = room;
    let latest = {}, closed = false, stopWatch = () => {}, stopEarly = null;
    const close = () => {
      if (closed) return;
      stopTimed();
      const inTime = Object.entries(latest).filter(([pid, a]) => expected.includes(pid) && a.at <= endsAt);
      finish(Object.fromEntries(inTime), { startedAt, endsAt });
    };
    const stopClock = store.later(Math.max(0, endsAt - store.now()) + store.graceMs, close);
    stopTimed = () => { closed = true; stopClock(); stopEarly?.(); stopWatch(); recheck = () => {}; stopTimed = () => {}; };
    recheck = () => {
      if (closed) return;
      const answered = expected.filter((pid) => pid in latest);
      if (answered.length !== room.answered.length) push({ answered });
      // Phones that dropped off don't hold up the rest.
      const missing = expected.filter((pid) => !(pid in latest) && isOnline(pid));
      // Leaves a beat so the last player sees their own answer lock.
      if (answered.length && !missing.length) stopEarly ??= store.later(700, close);
    };
    const stop = store.watchAnswers(id, (all) => { latest = all; recheck(); });
    if (closed) stop(); else stopWatch = stop;
  }

  /** What happens when a timed phase ends. */
  function finish(answers, clock) {
    const { current } = mine;
    const values = Object.fromEntries(Object.entries(answers).map(([pid, a]) => [pid, a.value]));
    if (room.phase === "card") {
      for (const [pid, yes] of Object.entries(values)) if (yes === true) current.cards[pid] = true;
      return step().type === "taruhan" ? askBets() : ask();
    }
    if (room.phase === "bet") {
      Object.assign(current.bets, values);
      return ask();
    }
    const valid = Object.entries(answers).filter(([, a]) => isValid(current.shown, a.value));
    Object.assign(current, { answers: Object.fromEntries(valid), clock });
    // Tebak Buta shows the question once every blind pick is locked.
    if (room.phase === "blind") return push({ phase: "unmask", question: current.shown, picks: values });
    reveal();
  }

  // ------------------------------------------------------------------- steps

  function openStep() {
    const s = step();
    const { shown, secret } = prepareQuestion(s.question, players(), rng);
    const { steps, index } = mine;
    mine.current = { shown, secret, bets: {}, cards: {} };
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
      push({ ...base, phase: "intro" });
      admit();
    } else {
      set(base);
      beforeQuestion();
    }
  }

  function beforeQuestion() {
    const s = step();
    const open = s.type === "taruhan" ? askBets : ask;
    if (!s.final) return open();
    if (s.last) {
      // Kartu Dobel can't be played on the last question, so leftovers expire.
      set({ players: Object.fromEntries(players().map((p) => [p.id, { ...p, card: false }])) });
      return open();
    }
    const holders = players().filter((p) => p.card);
    if (!holders.length) return open();
    timed("card", stepId("-card"), settings.seconds.card, holders.map((p) => p.id));
  }

  function askBets() {
    timed("bet", stepId("-bet"), settings.seconds.bet, players().map((p) => p.id));
  }

  function ask() {
    const { cards, shown } = mine.current;
    const cardPlayers = Object.fromEntries(players().map((p) => [p.id, cards[p.id] ? { ...p, card: false } : p]));
    const blind = step().type === "buta";
    // In Tebak Buta the phones get the options now and the question text later.
    const question = blind ? { ...shown, text: "" } : shown;
    timed(blind ? "blind" : "question", stepId(), settings.seconds[step().type], players().map((p) => p.id),
      { question, cardsOn: Object.keys(cards), players: cardPlayers });
  }

  function reveal() {
    const { secret } = mine.current;
    const scored = scoreQuestion({ ...mine.current, players: players() }, settings);
    const updated = Object.fromEntries(players().map((p) => [p.id, { ...p, score: scored.results[p.id].after }]));
    push({ phase: "reveal", players: updated, reveal: { ...secret, ...scored } });
  }

  function begin(steps, isDemo) {
    if (!steps.length) return;
    stopTimed();
    mine = { ...mine, steps, index: 0, game: mine.game + 1 }; // game keeps step ids unique
    const reset = Object.fromEntries(players().map((p) => [p.id, { ...p, score: 0, card: false }]));
    set({ players: reset, demo: isDemo });
    openStep();
  }

  function toLobby() {
    push({ phase: "lobby", round: null, question: null, reveal: null });
    admit();
  }

  store.updateRoom(room, mine);
  const stops = [
    store.watchMembers((m) => { members = m; admit(); spotTv(); }),
    store.watchOnline((ids) => { online = ids; admit(); recheck(); spotTv(); }),
  ];
  if (TIMED.includes(room.phase)) listen();

  return {
    /** Starts a new game with the given mix. */
    start: (mix) => begin(buildGame(bank, mix, players().length, rng, settings), false),
    /** Starts the short demo. Its points are wiped when a real game starts. */
    startDemo: () => begin(buildDemo(demo, players().length, settings), true),
    /** Leaves the demo early, from an intro or the leaderboard. */
    skipDemo() {
      if (room.demo && ["intro", "board"].includes(room.phase)) toLobby();
    },
    /** The host's "continue" button. Ignored while a clock is running. */
    next() {
      if (room.phase === "intro") return beforeQuestion();
      if (room.phase === "unmask") return reveal();
      if (room.phase === "reveal" && Object.values(room.reveal.results).some((r) => r.card)) {
        return push({ phase: "cards" });
      }
      if (room.phase === "reveal" || room.phase === "cards") {
        push({ phase: "board" });
        return admit();
      }
      if (room.phase === "board") {
        if (mine.index + 1 >= mine.steps.length) return push({ phase: "podium", standings: ranking(players()) });
        mine = { ...mine, index: mine.index + 1 };
        return openStep();
      }
      if (room.phase === "podium") return toLobby();
    },
    /** Solo game only: lets the fake players "know" things. Never used by screens. */
    peek: () => mine.current,
    stop() { stopTimed(); stops.forEach((stop) => stop()); },
  };
}

function isValid(shown, value) {
  if (shown.type === "kira") return Number.isFinite(value) && value >= 0;
  return Number.isInteger(value) && value >= 0 && value < shown.options.length;
}
