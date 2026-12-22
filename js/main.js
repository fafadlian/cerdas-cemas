// Wires everything together for the local demo: storage, host, fake players,
// screens and taps. The Firebase version swaps createLocalStore and drops the
// bots; screens.js, rules.js and host.js stay the same.
import { runBots, BOTS } from "./bots.js";
import { SETTINGS } from "./config.js";
import { createHost } from "./host.js";
import { PLAYER_ICONS } from "./icons.js";
import { DEMO_QUESTIONS, QUESTIONS } from "./questions.js";
import { clampBet, maxBet, mixLimits } from "./rules.js";
import * as screens from "./screens.js";
import * as sound from "./sound.js";
import { createLocalStore } from "./store-local.js";

// ?speed=10 runs the clocks ten times faster, handy for testing.
const speed = Math.max(1, Number(new URLSearchParams(location.search).get("speed")) || 1);
const app = document.getElementById("app");
const store = createLocalStore({ speed });
const host = createHost({ store, bank: QUESTIONS, demo: DEMO_QUESTIONS });
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;

// What only this phone knows: unsent input and what it already sent.
const ui = {
  me: "me", isHost: true, bank: QUESTIONS, demoSize: DEMO_QUESTIONS.length, name: "",
  mix: { ...SETTINGS.mix }, editMix: false,
  sent: {}, typed: "", bet: 0, betAt: 0,
};

let room = null;
let drawn = "";      // which screen is on the page
let lastOrder = null; // leaderboard order and scores, for the sliding rows
let lastTick = null;

/** Rebuilds the page. `enter` is true when a new screen opens, not on updates. */
function draw(enter) {
  app.innerHTML = room ? screens[room.phase](room, ui) : screens.home(ui);
  app.className = enter && !calm ? "enter" : "";
  if (enter) window.scrollTo(0, 0);
  paintClock();
}

function onRoom(next) {
  const before = room?.phase;
  room = next;
  const key = `${room.phase}/${room.stepId}/${room.index}`;
  if (key === drawn) {
    if (room.phase === "lobby") return draw(false);
    const line = document.getElementById("waiting");
    if (line) line.innerHTML = screens.waitText(room);
    return;
  }
  drawn = key;
  lastTick = null;
  if (room.phase === "question") ui.typed = "";
  if (room.phase === "bet") setBet(30);
  if (room.phase === "lobby") ui.sent = {};
  if (room.phase === "intro" && room.index === 0) lastOrder = null;
  draw(true);
  if (room.phase === "intro") sound.bell(room.round.final ? 2 : 1);
  if (room.phase === "podium" && before !== "podium") sound.bell(3);
  if (room.phase === "board") slideRows();
}

function setBet(at) {
  const { minBet } = SETTINGS.taruhan;
  const score = room.players[ui.me].score, max = maxBet(score);
  ui.betAt = at;
  // Steps of ten, except the very end, which is exactly the maximum.
  ui.bet = at >= 100 ? max : clampBet(Math.round((minBet + ((max - minBet) * at) / 100) / 10) * 10, score);
}

function send(value) {
  if (ui.sent[room.stepId] !== undefined) return;
  ui.sent[room.stepId] = value;
  store.submit(room.stepId, ui.me, value);
  draw(false);
}

function pressKey(key) {
  if (room?.phase !== "question" || room.question.type !== "kira" || ui.sent[room.stepId] !== undefined) return;
  if (key === "del") ui.typed = ui.typed.slice(0, -1);
  else if (ui.typed.length < 9) ui.typed = String(Number(ui.typed + key));
  document.getElementById("typed").textContent = ui.typed ? screens.fmt(+ui.typed) : "?";
  document.getElementById("sendnum").disabled = !ui.typed;
}

// ---------------------------------------------------------------------- clock

function paintClock() {
  const clock = document.getElementById("clock");
  if (!clock) return;
  const total = room.endsAt - room.startedAt;
  const left = Math.max(0, room.endsAt - store.now());
  const secs = Math.ceil(left / 1000);
  document.getElementById("secs").textContent = secs;
  const lit = Math.ceil((left / total) * 41);
  [...clock.children].forEach((mark, i) => mark.classList.toggle("lit", i < lit));
  if (secs !== lastTick) {
    if (secs <= 5 && secs > 0 && lastTick !== null) sound.tick();
    lastTick = secs;
  }
}
setInterval(paintClock, 200);

// ---------------------------------------------------------------- leaderboard

/** Starts each row where it was last time, then lets it slide into place. */
function slideRows() {
  const rows = [...app.querySelectorAll(".board li")];
  const now = Object.fromEntries(rows.map((li, i) => [li.dataset.id, { i, score: +li.querySelector(".score").dataset.score }]));
  const old = lastOrder;
  lastOrder = now;
  if (!old || calm) return;
  const timing = { duration: 700, delay: 350, easing: "cubic-bezier(.3,.8,.3,1)", fill: "backwards" };
  for (const li of rows) {
    const { i, score } = now[li.dataset.id];
    const was = old[li.dataset.id];
    if (!was) continue;
    if (was.i !== i) li.animate([{ transform: `translateY(${(was.i - i) * 100}%)` }, { transform: "none" }], timing);
    const cell = li.querySelector(".score");
    const t0 = performance.now() + 350;
    const count = (t) => {
      const p = Math.min(1, Math.max(0, (t - t0) / 700));
      cell.textContent = screens.fmt(Math.round(was.score + (score - was.score) * p));
      if (p < 1 && cell.isConnected) requestAnimationFrame(count);
    };
    requestAnimationFrame(count);
  }
}

// ----------------------------------------------------------------------- taps

const actions = {
  start: () => { ui.editMix = false; host.start(ui.mix); },
  "start-demo": () => host.startDemo(),
  "skip-demo": () => host.skipDemo(),
  next: () => host.next(),
  mute: () => { sound.toggleMute(); document.querySelectorAll("[data-do=mute]").forEach((b) => (b.textContent = sound.isMuted() ? "Nyalakan suara" : "Matikan suara")); },
  "edit-mix": () => { ui.editMix = !ui.editMix; draw(false); },
  mix: ({ type, by }) => { ui.mix[type] += Number(by); draw(false); app.querySelector(`[data-type=${type}][data-by="${by}"]`)?.focus(); },
  pick: ({ i }) => send(Number(i)),
  key: ({ key }) => pressKey(key),
  "send-number": () => ui.typed && send(Number(ui.typed)),
  "send-bet": () => send(ui.bet),
  "use-card": () => send(true),
  "keep-card": () => send(false),
};

app.addEventListener("click", (e) => {
  const el = e.target.closest("[data-do]");
  if (!el || el.disabled) return;
  sound.unlock();
  actions[el.dataset.do](el.dataset);
});

app.addEventListener("input", (e) => {
  if (e.target.id === "bet") {
    setBet(Number(e.target.value));
    document.getElementById("betout").textContent = screens.fmt(ui.bet);
    document.getElementById("outcome").innerHTML = screens.betOutcome(room, ui, ui.bet);
  }
  if (e.target.id === "final") {
    ui.mix.final = e.target.checked;
    const limits = mixLimits(QUESTIONS, ui.mix.final);
    for (const t of Object.keys(limits)) ui.mix[t] = Math.min(ui.mix[t], limits[t]);
    draw(false);
    document.getElementById("final").focus();
  }
});

app.addEventListener("submit", async (e) => {
  e.preventDefault();
  sound.unlock();
  const name = new FormData(e.target).get("name").trim();
  if (!name) return;
  ui.name = name;
  const everyone = [{ id: ui.me, name }, ...BOTS].slice(0, SETTINGS.maxPlayers);
  for (const [i, p] of everyone.entries()) await store.join({ id: p.id, name: p.name, icon: PLAYER_ICONS[i] });
  store.watchRoom(onRoom);
  runBots({ store, host });
});

// Typing numbers on a laptop works too.
document.addEventListener("keydown", (e) => {
  if (/^\d$/.test(e.key)) pressKey(e.key);
  if (e.key === "Backspace") pressKey("del");
  if (e.key === "Enter" && e.target === document.body && document.getElementById("sendnum")) actions["send-number"]();
});

draw(true);
