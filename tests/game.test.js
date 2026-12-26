// Plays whole games through the real storage, host and fake players.
import test from "node:test";
import assert from "node:assert/strict";
import { createLocalStore } from "../js/store-local.js";
import { createHost } from "../js/host.js";
import { BOTS, runBots } from "../js/bots.js";
import { DEMO_QUESTIONS, QUESTIONS } from "../js/questions.js";
import { SETTINGS } from "../js/config.js";
import * as tv from "../js/tv.js";

async function play({ bots, mix = SETTINGS.mix, games = 1, idle = [] }) {
  const store = createLocalStore({ speed: 400 });
  const host = createHost({ store, bank: QUESTIONS });
  for (const b of [...bots, ...idle]) await store.join({ id: b.id, name: b.name, icon: "tas" });
  const stopBots = runBots({ store, host, bots });
  const log = [];
  let room;
  await new Promise((resolve, reject) => {
    let left = games, last = "";
    store.watchRoom((r) => {
      room = r;
      try {
        if (["intro", "card", "bet", "blind", "unmask", "question"].includes(r.phase)) {
          assert.equal(r.reveal, null, "reveal leaked in " + r.phase);
        }
        if (r.phase === "blind") assert.equal(r.question.text, "", "question text leaked before the picks");
        if (r.question) assert.ok(!("answer" in r.question) && !("source" in r.question));
        if (r.phase === "reveal" && r.question.type === "taruhan") {
          assert.ok(Object.values(r.reveal.results).every((x) => !x.card && x.bet >= 100), "no card on a bet");
        }
        // The TV screen draws every phase, from the shared room alone.
        const html = tv[r.phase](r, { room: { code: "BCDF", url: "https://example.com/?r=BCDF", qr: "" } });
        assert.doesNotMatch(html, /undefined|NaN|\[object/, "TV screen in " + r.phase);
        if (["blind", "question"].includes(r.phase)) assert.doesNotMatch(html, /✓|class="opt right/, "TV gives it away");
        for (const p of Object.values(r.players)) assert.ok(p.score >= 0 && Number.isInteger(p.score));
      } catch (e) { reject(e); }
      const key = r.phase + r.index + "/" + left;
      if (key === last) return;
      last = key;
      log.push(r.phase);
      if (r.phase === "podium" && --left === 0) return resolve();
      if (["intro", "unmask", "reveal", "cards", "board", "podium"].includes(r.phase)) setTimeout(() => host.next(), 1);
      if (r.phase === "lobby" && left < games) setTimeout(() => host.start(mix), 1);
    });
    host.start(mix);
  });
  stopBots();
  return { room, log };
}
const count = (log, phase) => log.filter((p) => p === phase).length;

test("a full game with six players reaches the podium", async () => {
  const { room, log } = await play({ bots: [...BOTS, { ...BOTS[0], id: "me", name: "Aku" }] });
  assert.equal(count(log, "question"), 19);
  assert.equal(count(log, "blind"), 3);
  assert.equal(count(log, "unmask"), 3);
  assert.equal(count(log, "bet"), 2);
  assert.equal(room.standings.length, 6);
  assert.ok(Object.values(room.players).every((p) => p.card === false), "no card is left over");
});

test("ten players, one of whom never answers", async () => {
  const more = [1, 2, 3, 4].map((i) => ({ ...BOTS[i], id: "x" + i, name: "X" + i }));
  const { room } = await play({ bots: [...BOTS, ...more], idle: [{ id: "afk", name: "Diam" }] });
  assert.equal(room.standings.length, 10);
  assert.equal(room.players.afk.score, 0);
});

test("a rematch works, and so does a mix without the final", async () => {
  const mix = { trivia: 1, kira: 1, suara: 0, buta: 0, taruhan: 1, final: false };
  const { log } = await play({ bots: BOTS, mix, games: 2 });
  assert.equal(count(log, "question"), 6);
  assert.equal(count(log, "podium"), 2);
});

test("the demo ends at the podium, can be skipped, and leaves no points behind", async () => {
  const store = createLocalStore({ speed: 400 });
  const host = createHost({ store, bank: QUESTIONS, demo: DEMO_QUESTIONS });
  for (const b of BOTS) await store.join({ id: b.id, name: b.name, icon: "tas" });
  const stopBots = runBots({ store, host });
  let room;
  const asked = [];
  await new Promise((resolve) => {
    let last = "";
    store.watchRoom((r) => {
      room = r;
      const key = r.phase + r.index;
      if (key === last) return;
      last = key;
      if (r.phase === "reveal") asked.push(r.question.id);
      if (r.phase === "podium") return resolve();
      if (["intro", "unmask", "reveal", "cards", "board"].includes(r.phase)) setTimeout(() => host.next(), 1);
    });
    host.startDemo();
  });
  assert.deepEqual(asked, DEMO_QUESTIONS.map((q) => q.id));
  assert.ok(Object.values(room.players).some((p) => p.score > 0));
  stopBots();

  host.startDemo();
  assert.equal(room.demo, true);
  host.skipDemo();
  assert.equal(room.phase, "lobby");
  host.start(SETTINGS.mix);
  assert.equal(room.demo, false);
  assert.ok(Object.values(room.players).every((p) => p.score === 0));
  host.skipDemo();
  assert.equal(room.phase, "intro", "a real game can't be skipped");
});

test("a refreshed host carries on mid-question with nothing lost", async () => {
  const store = createLocalStore({ speed: 50 });
  const people = [{ id: "me", name: "Aku" }, { id: "b", name: "Budi" }, { id: "c", name: "budi" }];
  let host = createHost({ store, me: "me", bank: QUESTIONS });
  for (const p of people) await store.join(p);
  let room;
  store.watchRoom((r) => (room = r));
  assert.deepEqual(Object.values(room.players).map((p) => p.name), ["Aku", "Budi", "budi 2"]);
  host.start(SETTINGS.mix);
  host.next();
  assert.equal(room.phase, "question");
  store.submit(room.stepId, "b", host.peek().secret.answer);
  host.stop(); // the host's phone dies here

  host = createHost({ store, me: "me", bank: QUESTIONS, resume: store.saved() });
  assert.deepEqual(room.answered, ["b"]);
  store.submit(room.stepId, "me", 0);
  store.submit(room.stepId, "c", 0);
  await new Promise((r) => setTimeout(r, 60));
  assert.equal(room.phase, "reveal");
  assert.ok(room.players.b.score >= 500);

  // A latecomer waits for the leaderboard, then starts from zero.
  await store.join({ id: "d", name: "Dewi" });
  assert.ok(!room.players.d);
  host.next();
  assert.equal(room.phase, "board");
  assert.equal(room.players.d.score, 0);
  host.stop();
});

test("the eleventh person doesn't get in", async () => {
  const store = createLocalStore();
  createHost({ store, me: "p0", bank: QUESTIONS });
  for (let i = 0; i < 11; i++) await store.join({ id: "p" + i, name: "P" + i });
  const { room } = store.saved();
  assert.equal(Object.keys(room.players).length, 10);
  assert.ok(!room.players.p10);
  assert.equal(new Set(Object.values(room.players).map((p) => p.icon)).size, 10);
});

test("phones hear about a connected TV, and a player is never taken for one", async () => {
  const store = createLocalStore();
  let online, room;
  store.watchOnline = (fn) => { online = fn; return () => {}; };
  const host = createHost({ store, me: "me", bank: QUESTIONS });
  store.watchRoom((r) => (room = r));
  await store.join({ id: "me", name: "Host" });
  await store.join({ id: "a", name: "Sari" });
  online(new Set(["me", "a"]));
  assert.ok(!room.tv);
  online(new Set(["me", "a", "tv"]));
  assert.equal(room.tv, true);
  assert.equal(Object.keys(room.players).length, 2, "a TV is not a player");
  online(new Set(["me", "a"]));
  assert.equal(room.tv, false);
  host.stop();
});
