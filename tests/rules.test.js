import test from "node:test";
import assert from "node:assert/strict";
import { applyCard, buildDemo, buildGame, clampBet, maxBet, mixLimits, prepareQuestion, ranking, scoreQuestion } from "../js/rules.js";
import { DEMO_QUESTIONS, QUESTIONS } from "../js/questions.js";
import { SETTINGS } from "../js/config.js";

const people = (...scores) => scores.map((score, i) => ({ id: "p" + i, name: "P" + i, score }));
const clock = { startedAt: 0, endsAt: 20000 };
const at = (value, ms = 0) => ({ value, at: ms });
const score = (type, secret, players, answers, extra = {}) =>
  scoreQuestion({ shown: { type, options: [1, 2, 3, 4] }, secret, players, answers, clock, ...extra });

test("trivia: 500 plus up to 500 for speed", () => {
  const { results: r } = score("trivia", { answer: 2 }, people(0, 0, 0, 0),
    { p0: at(2, 0), p1: at(2, 10000), p2: at(2, 20000), p3: at(1, 0) });
  assert.deepEqual([r.p0.after, r.p1.after, r.p2.after, r.p3.after], [1000, 750, 500, 0]);
});

test("tebak buta: flat points for a lucky pick, whatever the speed", () => {
  const { results: r } = score("buta", { answer: 2 }, people(0, 0, 0), { p0: at(2, 0), p1: at(2, 19000), p2: at(0) });
  assert.deepEqual([r.p0.after, r.p1.after, r.p2.after], [1000, 1000, 0]);
});

test("kira-kira: points by closeness, bonus within 5%, equal gaps share a rank", () => {
  const { results: r } = score("kira", { answer: 100 }, people(0, 0, 0, 0, 0, 0),
    { p0: at(105), p1: at(95), p2: at(120), p3: at(150), p4: at(1000) });
  assert.deepEqual(["p0", "p1", "p2", "p3", "p4", "p5"].map((p) => r[p].points), [1200, 1200, 500, 300, 100, 0]);
  assert.deepEqual(["p0", "p1", "p2", "p3", "p5"].map((p) => r[p].correct), [true, true, true, false, false]);
});

test("suara terbanyak: all tied winners score", () => {
  const { results: r, winners } = score("suara", {}, people(0, 0, 0, 0, 0),
    { p0: at(0), p1: at(0), p2: at(3), p3: at(3), p4: at(1) });
  assert.deepEqual(winners, [0, 3]);
  assert.deepEqual(["p0", "p2", "p4"].map((p) => r[p].points), [500, 500, 0]);
  assert.deepEqual(score("suara", {}, people(0), {}).winners, []);
});

test("taruhan: limits, win, lose, never below zero", () => {
  assert.equal(maxBet(0), 100);
  assert.equal(maxBet(4850), 2425);
  assert.equal(clampBet(99999, 1000), 500);
  assert.equal(clampBet(undefined, 1000), 100);
  const { results: r } = score("taruhan", { answer: 1 }, people(1000, 1000, 0, 0, 1000),
    { p0: at(1), p1: at(0), p2: at(0), p3: at(1) }, { bets: { p0: 400, p1: 500, p4: 300 } });
  assert.deepEqual(["p0", "p1", "p2", "p3", "p4"].map((p) => r[p].after), [1400, 500, 0, 100, 700]);
});

test("Kartu Dobel: doubles or halves in place of the usual points", () => {
  assert.equal(applyCard(6200, true), 12400);
  assert.equal(applyCard(6200, false), 3100);
  assert.equal(applyCard(0, true), 500);
  const { results: r } = score("trivia", { answer: 1 }, people(3000, 3000, 3000),
    { p0: at(1), p1: at(0) }, { cards: { p0: true, p1: true, p2: true } });
  assert.deepEqual(["p0", "p1", "p2"].map((p) => r[p].after), [6000, 1500, 1500]);
});

test("default game: 17 questions in order, then a final with one of each type", () => {
  const steps = buildGame(QUESTIONS, SETTINGS.mix, 6);
  assert.equal(steps.map((s) => s.type[0] + (s.final ? "!" : "")).join(" "),
    "t t t t t k k k s s s b b t t t t t! k! s! b! t!");
  assert.equal(new Set(steps.map((s) => s.question.id)).size, 22);
  assert.ok(buildGame(QUESTIONS, SETTINGS.mix, 3).every((s) => s.type !== "suara"));
});

test("tebak buta and taruhan borrow trivia questions without asking anything twice", () => {
  const asked = { buta: new Set(), taruhan: new Set() };
  for (let i = 0; i < 200; i++) {
    const steps = buildGame(QUESTIONS, SETTINGS.mix, 6);
    assert.equal(new Set(steps.map((s) => s.question.id)).size, 22);
    for (const s of steps) {
      assert.equal(s.question.type, s.type);
      asked[s.type]?.add(s.question.id);
    }
  }
  for (const [type, ids] of Object.entries(asked)) {
    assert.ok(ids.size > 40, `only ${ids.size} different ${type} questions`);
  }
  // Even the biggest mix the editor allows never runs out.
  const most = buildGame(QUESTIONS, { ...mixLimits(QUESTIONS, true), final: true }, 6);
  assert.ok(most.every((s) => s.question));
  assert.equal(new Set(most.map((s) => s.question.id)).size, QUESTIONS.length);
});

test("the demo is always the same and shows every round type", () => {
  const order = () => buildDemo(DEMO_QUESTIONS, 6).map((s) => s.question.id);
  assert.deepEqual(order(), order());
  assert.equal(new Set(DEMO_QUESTIONS.map((q) => q.type)).size, 5);
  assert.ok(DEMO_QUESTIONS.some((q) => q.final));
});

test("phones never receive the answer with the question", () => {
  for (const q of QUESTIONS) {
    const { shown, secret } = prepareQuestion(q, people(0, 0, 0, 0));
    assert.deepEqual(Object.keys(shown).filter((k) => ["answer", "fact", "source"].includes(k)), []);
    if (["trivia", "buta", "taruhan"].includes(q.type)) assert.equal(shown.options[secret.answer].label, q.answer);
  }
});

test("{pemain} becomes the name of someone in the room", () => {
  const q = { id: "x", type: "suara", category: "", text: "{pemain} jadi Presiden. Kenapa {pemain}?", options: ["a", "b", "c", "d"] };
  const room = [{ id: "a", name: "Budi $&" }, { id: "b", name: "Sari" }];
  assert.equal(prepareQuestion(q, room, () => 0).shown.text, "Budi $& jadi Presiden. Kenapa Budi $&?");
  assert.equal(prepareQuestion(q, room, () => 0.99).shown.text, "Sari jadi Presiden. Kenapa Sari?");
  for (const real of QUESTIONS) assert.doesNotMatch(prepareQuestion(real, room).shown.text, /[{}]/, real.id);
});

test("question bank is complete", () => {
  const all = [...QUESTIONS, ...DEMO_QUESTIONS];
  assert.equal(new Set(all.map((q) => q.id)).size, all.length);
  assert.equal(new Set(all.map((q) => q.text)).size, all.length);
  for (const q of all) {
    if (q.type === "suara") { assert.ok(q.players || (q.options.length >= 4 && q.options.length <= 7), q.id); continue; }
    assert.ok(q.source.name && q.source.url && q.source.year, q.id);
    if (q.type === "kira") assert.ok(Number.isInteger(q.answer) && q.answer < 1e9 && q.unit && q.context, q.id);
    else assert.ok(q.options.length === 4 && q.options.includes(q.answer), q.id);
  }
});

test("ranking shares places on equal scores", () => {
  assert.deepEqual(ranking(people(5, 9, 5, 1)).map((p) => p.place), [1, 2, 2, 4]);
});
