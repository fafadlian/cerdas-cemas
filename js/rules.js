// Game rules: plain functions, no screen, no storage, no clock.
// Think of this file as a Python module of pure functions.
import { SETTINGS } from "./config.js";

/** Every question type, in the order Babak Final asks them. */
export const TYPES = ["trivia", "kira", "suara", "buta", "taruhan"];

/** Fisher-Yates shuffle that returns a new list. */
export function shuffle(list, rng = Math.random) {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

const countType = (bank, type) => bank.filter((q) => q.type === type).length;

/** These rounds borrow trivia questions, so their own few don't repeat every game. */
const BORROWERS = ["buta", "taruhan"];

/** How many trivia questions each borrowing round gets per game. */
const lentTrivia = (bank) => Math.min(10, Math.floor(countType(bank, "trivia") / 8));

/** How many of each type can still be picked once the final has taken its share. */
export function mixLimits(bank, final) {
  const reserve = final ? 1 : 0;
  const lent = lentTrivia(bank);
  const extra = { trivia: -lent * BORROWERS.length };
  for (const t of BORROWERS) extra[t] = lent;
  return Object.fromEntries(
    TYPES.map((t) => [t, Math.max(0, countType(bank, t) + (extra[t] ?? 0) - reserve)]),
  );
}

/**
 * Turns a mix into an ordered list of steps.
 * Each step: { round, type, final, last, question }.
 */
export function buildGame(bank, mix, playerCount, rng = Math.random, settings = SETTINGS) {
  const canVote = playerCount >= settings.minPlayersForVote;
  const limits = mixLimits(bank, mix.final);
  const count = (t) => (t === "suara" && !canVote ? 0 : Math.min(mix[t] ?? 0, limits[t]));
  const pile = {};
  for (const t of TYPES) {
    pile[t] = shuffle(bank.filter((q) => q.type === t), rng);
  }
  // Lent questions leave the trivia pile, so nothing is asked twice in a game.
  for (const type of BORROWERS) {
    const lent = pile.trivia.splice(0, lentTrivia(bank)).map((q) => ({ ...q, type }));
    pile[type] = shuffle([...pile[type], ...lent], rng);
  }

  const firstTrivia = Math.ceil(count("trivia") * settings.triviaFirstShare);
  const blocks = [
    ["trivia", firstTrivia],
    ["kira", count("kira")],
    ["suara", count("suara")],
    ["buta", count("buta")],
    ["trivia", count("trivia") - firstTrivia],
    ["taruhan", count("taruhan")],
  ].filter(([, n]) => n > 0);

  const steps = [];
  blocks.forEach(([type, n], round) => {
    for (let i = 0; i < n; i++) steps.push({ round, type, final: false, last: false, question: pile[type].pop() });
  });
  if (mix.final) {
    const types = TYPES.filter((t) => pile[t].length && (t !== "suara" || canVote));
    types.forEach((type, i) =>
      steps.push({ round: blocks.length, type, final: true, last: i === types.length - 1, question: pile[type].pop() }),
    );
  }
  return steps;
}

/** The demo: fixed questions in a fixed order, each with its own round intro. */
export function buildDemo(questions, playerCount, settings = SETTINGS) {
  return questions
    .filter((q) => q.type !== "suara" || playerCount >= settings.minPlayersForVote)
    .map((question, round) => ({ round, type: question.type, final: Boolean(question.final), last: false, question }));
}

/**
 * Splits a question into what phones may see and what stays with the host.
 * Options are shuffled here, so their order in questions.js does not matter.
 */
export function prepareQuestion(question, players, rng = Math.random) {
  const named = players[Math.floor(rng() * players.length)];
  const { id, type, category, context = "", unit = "" } = question;
  // {pemain} becomes one random player, the same one on every phone.
  const text = question.text.replaceAll("{pemain}", () => named.name);
  const shown = { id, type, category, text, context, unit };
  const secret = { fact: question.fact ?? "", source: question.source ?? null };
  if (type === "kira") {
    secret.answer = question.answer;
  } else if (question.players) {
    shown.options = players.map((p) => ({ label: p.name, playerId: p.id }));
  } else {
    const labels = type === "suara" ? question.options : shuffle(question.options, rng);
    shown.options = labels.map((label) => ({ label }));
    if (type !== "suara") secret.answer = labels.indexOf(question.answer);
  }
  return { shown, secret };
}

/** The biggest bet a score allows. Never below the minimum, even at zero. */
export function maxBet(score, settings = SETTINGS) {
  const { minBet, maxShare } = settings.taruhan;
  return Math.max(minBet, Math.floor(score * maxShare));
}

export function clampBet(bet, score, settings = SETTINGS) {
  const value = Number.isFinite(bet) ? Math.round(bet) : settings.taruhan.minBet;
  return Math.min(maxBet(score, settings), Math.max(settings.taruhan.minBet, value));
}

/** Kartu Dobel: right doubles (at least +500), wrong halves. */
export function applyCard(score, correct, settings = SETTINGS) {
  const { win, lose, minGain } = settings.card;
  return correct ? Math.max(Math.round(score * win), score + minGain) : Math.round(score * lose);
}

function scoreTrivia(answers, secret, clock, settings) {
  const out = {};
  for (const [id, a] of Object.entries(answers)) {
    const correct = a.value === secret.answer;
    const left = Math.min(1, Math.max(0, (clock.endsAt - a.at) / (clock.endsAt - clock.startedAt)));
    out[id] = { correct, points: correct ? settings.trivia.base + Math.round(settings.trivia.speed * left) : 0 };
  }
  return out;
}

/** Tebak Buta: the pick was made blind, so there is no speed bonus. */
function scoreButa(answers, secret, settings) {
  return Object.fromEntries(Object.entries(answers).map(([id, a]) => {
    const correct = a.value === secret.answer;
    return [id, { correct, points: correct ? settings.buta.points : 0 }];
  }));
}

function scoreKira(answers, secret, playerCount, settings) {
  const { byRank, closeBonus, closeWithin } = settings.kira;
  const gap = (a) => Math.abs(a.value - secret.answer);
  const all = Object.values(answers);
  const out = {};
  for (const [id, a] of Object.entries(answers)) {
    // Rank = how many people were strictly closer, so equal gaps share a rank.
    const rank = all.filter((b) => gap(b) < gap(a)).length;
    const close = gap(a) <= Math.abs(secret.answer) * closeWithin;
    out[id] = {
      correct: rank < Math.ceil(playerCount / 2), // "closest half", used by the card
      points: (byRank[rank] ?? 0) + (close ? closeBonus : 0),
      rank, close,
    };
  }
  return out;
}

function scoreSuara(answers, optionCount, settings) {
  const tally = Array(optionCount).fill(0);
  for (const a of Object.values(answers)) tally[a.value] += 1;
  const top = Math.max(...tally);
  const winners = top > 0 ? tally.flatMap((n, i) => (n === top ? [i] : [])) : [];
  const results = {};
  for (const [id, a] of Object.entries(answers)) {
    const correct = winners.includes(a.value);
    results[id] = { correct, points: correct ? settings.suara.points : 0 };
  }
  return { results, tally, winners };
}

/**
 * Scores one question for everyone.
 * players: [{id, score}], answers: {id: {value, at}}, bets: {id: number},
 * cards: {id: true} for people who played Kartu Dobel on this question.
 * Returns { tally, winners, results: {id: {value, correct, points, before, after, card, bet}} }.
 */
export function scoreQuestion({ shown, secret, players, answers, bets = {}, cards = {}, clock }, settings = SETTINGS) {
  let raw = {}, tally = null, winners = null;
  // Taruhan only uses `correct` from here; its points come from the bet below.
  if (shown.type === "trivia" || shown.type === "taruhan") raw = scoreTrivia(answers, secret, clock, settings);
  if (shown.type === "buta") raw = scoreButa(answers, secret, settings);
  if (shown.type === "kira") raw = scoreKira(answers, secret, players.length, settings);
  if (shown.type === "suara") {
    ({ results: raw, tally, winners } = scoreSuara(answers, shown.options.length, settings));
  }

  const results = {};
  for (const { id, score } of players) {
    const r = raw[id] ?? { correct: false, points: 0 };
    const card = Boolean(cards[id]);
    let after = score + r.points;
    let bet = null;
    if (card) {
      after = applyCard(score, r.correct, settings);
    } else if (shown.type === "taruhan") {
      bet = clampBet(bets[id], score, settings);
      after = Math.max(0, score + (r.correct ? bet : -bet));
    }
    results[id] = { ...r, value: answers[id]?.value ?? null, before: score, after, points: after - score, card, bet };
  }
  return { tally, winners, results };
}

/** Highest score first; equal scores share a place (1, 2, 2, 4). */
export function ranking(players) {
  const sorted = [...players].sort((a, b) => b.score - a.score);
  return sorted.map((p) => ({ ...p, place: 1 + sorted.filter((q) => q.score > p.score).length }));
}
