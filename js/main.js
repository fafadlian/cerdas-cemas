// Wires everything together: a storage, the host's side when this phone is the
// host, the screens and the taps. Solo games use store-local.js and fake
// players; real rooms use store-firebase.js.
import { runBots, BOTS } from "./bots.js";
import { SETTINGS } from "./config.js";
import { createHost } from "./host.js";
import { clampBet, maxBet, mixLimits } from "./rules.js";
import * as screens from "./screens.js";
import * as sound from "./sound.js";
import { CODE_LENGTH, createRoom, isConfigured, openRoom } from "./store-firebase.js";
import { createLocalStore } from "./store-local.js";
import * as tv from "./tv.js";
import qrcode from "./vendor/qrcode.mjs";

const params = new URLSearchParams(location.search);
// ?speed=10 runs a solo game's clocks ten times faster, handy for testing.
const speed = Math.max(1, Number(params.get("speed")) || 1);
const app = document.getElementById("app");
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;

const memory = {
  get: (key) => { try { return localStorage.getItem(key) ?? ""; } catch { return ""; } },
  set: (key, value) => { try { localStorage.setItem(key, value); } catch { /* fine without it */ } },
};

// What only this phone knows: unsent input and what it already sent.
const ui = {
  tv: params.has("tv"), // a TV or laptop that only shows the game
  me: "me", isHost: false, bank: [], demoSize: 0,
  name: memory.get("cc-name"), code: "", invite: "", error: "", busy: false,
  room: null, online: null, leaving: false,
  mix: { ...SETTINGS.mix }, editMix: false,
  sent: {}, typed: "", bet: 0, betAt: 0,
};

let store = null;
let host = null;
let session = null;  // the opened Firebase room; null in a solo game
let room = null;
let drawn = "";      // which screen is on the page
let lastOrder = null; // leaderboard order and scores, for the sliding rows
let lastTick = null;
let drumming = null; // the timer that holds back a reveal during the drumroll

/** Rebuilds the page. `enter` is true when a new screen opens, not on updates. */
function draw(enter) {
  app.innerHTML = !store ? screens.home(ui) : ui.tv ? (room ? tv[room.phase](room, ui) : screens.hold(room, ui)) : room?.players[ui.me] ? screens[room.phase](room, ui) : screens.hold(room, ui);
  app.className = enter && !calm ? "enter" : "";
  if (enter) window.scrollTo(0, 0);
  if (ui.tv) tv.fit(app);
  document.getElementById("soundhint").hidden = !(ui.tv && room && !sound.isReady());
  paintClock();
}

function onRoom(next) {
  if (!next) return room ? goHome("Ruangan sudah ditutup.") : undefined;
  const before = room?.phase;
  if (!room && !ui.tv) restoreAnswers(next);
  room = next;
  if (!ui.tv && !room.players[ui.me]) {
    drawn = "hold";
    return draw(false);
  }
  const key = `${room.phase}/${room.stepId}/${room.index}`;
  if (key === drawn) {
    if (room.phase === "lobby") return draw(false);
    if (ui.tv) return tv.update(room);
    const line = document.getElementById("waiting");
    if (line) line.innerHTML = screens.waitText(room);
    return;
  }
  drawn = key;
  clearTimeout(drumming);
  drumming = null;
  // With a TV, every screen waits for its drumroll before showing the answer.
  if (room.phase === "reveal" && room.tv && before) {
    drumming = setTimeout(() => { drumming = null; show(before); }, sound.ROLL_MS);
    if (ui.tv) { sound.music(null, { fade: 0.1 }); sound.drumroll(); }
    return;
  }
  show(before);
}

/** Opens the screen for the room's new phase, with its sounds. */
function show(before) {
  lastTick = null;
  if (room.phase === "question") ui.typed = "";
  if (room.phase === "bet" && !ui.tv) setBet(30);
  if (room.phase === "lobby") ui.sent = {};
  if (room.phase === "intro" && room.index === 0) lastOrder = null;
  draw(true);
  if (room.phase === "board") slideRows();
  if (ui.tv) {
    if (room.phase === "intro") sound.bell(room.round.final ? 2 : 1);
    if (room.phase === "reveal" && before) sound.tada();
    if (room.phase === "podium" && before) sound.fanfare();
    playMusic(before);
  } else if (!room.tv) {
    // A connected TV makes the noise for the whole room, so phones stay quiet.
    if (room.phase === "intro") sound.bell(room.round.final ? 2 : 1);
    if (room.phase === "podium" && before !== "podium") sound.bell(3);
  }
}

/** The loop that belongs to this moment. Only the TV plays music. */
function playMusic(before) {
  if (!ui.tv || !room) return;
  const thinking = ["card", "bet", "blind", "question"].includes(room.phase);
  const resting = ["lobby", "podium"].includes(room.phase);
  // On the podium the music waits for the fanfare to finish.
  sound.music(thinking ? "tense" : resting ? "lobby" : null, { delay: room.phase === "podium" && before ? 3.6 : 0 });
}

/** Turns the TV's sound on. Browsers may insist on a click first. */
async function wakeSound() {
  await sound.unlock();
  if (!sound.isReady() || drumming) return;
  document.getElementById("soundhint").hidden = true;
  playMusic();
}

/** After a refresh: fetches what this player already sent for this question. */
async function restoreAnswers({ stepId }) {
  if (!stepId) return;
  const question = stepId.replace(/-(bet|card)$/, "");
  for (const id of new Set([stepId, `${question}-bet`])) {
    const value = await store?.myAnswer(id, ui.me);
    if (value !== undefined) ui.sent[id] ??= value;
  }
  if (room?.stepId === stepId && ui.sent[stepId] !== undefined) draw(false);
}

function setBet(at) {
  const { minBet } = SETTINGS.taruhan;
  const score = room.players[ui.me].score, max = maxBet(score);
  ui.betAt = at;
  // Steps of ten, except the very end, which is exactly the maximum.
  ui.bet = at >= 100 ? max : clampBet(Math.round((minBet + ((max - minBet) * at) / 100) / 10) * 10, score);
}

function send(value) {
  if (drumming || ui.sent[room.stepId] !== undefined) return;
  ui.sent[room.stepId] = value;
  store.submit(room.stepId, ui.me, value).catch((e) => console.warn("answer not accepted", e.code));
  draw(false);
}

function pressKey(key) {
  if (ui.tv || room?.phase !== "question" || room.question.type !== "kira" || ui.sent[room.stepId] !== undefined) return;
  if (key === "del") ui.typed = ui.typed.slice(0, -1);
  else if (ui.typed.length < 9) ui.typed = String(Number(ui.typed + key));
  document.getElementById("typed").textContent = ui.typed ? screens.fmt(+ui.typed) : "?";
  document.getElementById("sendnum").disabled = !ui.typed;
}

// ---------------------------------------------------------------------- clock

function paintClock() {
  const clock = document.getElementById("clock");
  if (!clock || !room || drumming) return;
  const total = room.endsAt - room.startedAt;
  const left = Math.max(0, room.endsAt - store.now());
  const secs = Math.ceil(left / 1000);
  document.getElementById("secs").textContent = secs;
  const lit = Math.ceil((left / total) * 41);
  [...clock.children].forEach((mark, i) => mark.classList.toggle("lit", i < lit));
  if (secs !== lastTick) {
    if (secs <= 5 && secs > 0 && lastTick !== null && (ui.tv || !room.tv)) sound.tick();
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
  create: makeRoom,
  solo: playSolo,
  home: () => goHome(),
  tv: () => { readForm(); switchTo(true); },
  phone: () => switchTo(false),
  fullscreen: () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.())?.catch(() => {}),
  leave,
  share,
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
    const limits = mixLimits(ui.bank, ui.mix.final);
    for (const t of Object.keys(limits)) ui.mix[t] = Math.min(ui.mix[t], limits[t]);
    draw(false);
    document.getElementById("final").focus();
  }
});

app.addEventListener("submit", (e) => {
  e.preventDefault();
  sound.unlock();
  if (ui.invite) return joinRoom(ui.invite);
  const code = document.getElementById("code").value.trim().toUpperCase();
  if (code.length !== CODE_LENGTH) return fail(`Kode ruangan ada ${CODE_LENGTH} huruf.`);
  joinRoom(code);
});

// ------------------------------------------------------- getting into a game

/** Remembers what was typed, so redrawing the first screen keeps it. */
function readForm() {
  ui.name = document.getElementById("name")?.value.trim() ?? ui.name;
  ui.code = document.getElementById("code")?.value.trim().toUpperCase() ?? ui.code;
  memory.set("cc-name", ui.name);
}

function fail(message) {
  readForm();
  Object.assign(ui, { error: message, busy: false });
  draw(false);
}

/** Checks the name, shows that we're busy, and reports trouble in plain words. */
async function tryTo(work) {
  readForm();
  if (!ui.name && !ui.tv) return fail("Isi nama kamu dulu.");
  if (!isConfigured) return fail("Ruangan online belum siap. Sementara, main sendiri dulu, ya.");
  Object.assign(ui, { error: "", busy: true });
  draw(false);
  try {
    await work();
  } catch (e) {
    console.warn(e);
    fail("Gagal menyambung. Cek internet kamu, lalu coba lagi.");
  }
}

function joinRoom(code) {
  return tryTo(async () => {
    const opened = await openRoom(code, { viewer: ui.tv });
    if (opened) return enter(opened);
    ui.invite = "";
    fail(`Ruangan ${code} tidak ditemukan.`);
  });
}

function makeRoom() {
  return tryTo(async () => enter(await openRoom(await createRoom())));
}

/** Loads the questions with their answers. Only the host's phone ever does this. */
async function loadQuestions() {
  const { QUESTIONS, DEMO_QUESTIONS } = await import("./questions.js");
  Object.assign(ui, { bank: QUESTIONS, demoSize: DEMO_QUESTIONS.length });
  return { bank: QUESTIONS, demo: DEMO_QUESTIONS };
}

/** Starts or resumes a real room on this phone. */
async function enter(opened) {
  const { code, uid, isHost, resume, joinedAs } = opened;
  const questions = isHost && await loadQuestions();
  if (!joinedAs && !ui.tv) await opened.store.join({ id: uid, name: ui.name });
  const url = new URL(location.href);
  url.searchParams.set("r", code);
  history.replaceState(null, "", url);
  url.searchParams.delete("tv"); // the QR on a TV is for phones
  const qr = qrcode(0, "M");
  qr.addData(url.href);
  qr.make();
  session = opened;
  store = opened.store;
  Object.assign(ui, { me: ui.tv ? null : uid, isHost, busy: false, error: "", room: { code, url: url.href, qr: qr.createSvgTag({ scalable: true, margin: 0 }) } });
  draw(true);
  store.watchConnection((ok) => { connected = ok; checkLines(); });
  if (isHost) host = createHost({ store, me: uid, ...questions, resume });
  if (ui.tv) wakeSound(); // some browsers allow it without a click
  store.watchRoom(onRoom);
  store.watchOnline((ids) => { ui.online = ids; checkLines(); });
  stayAwake();
}

/** A solo game against the fake players, with nothing leaving this phone. */
async function playSolo() {
  readForm();
  if (!ui.name) return fail("Isi nama kamu dulu.");
  const questions = await loadQuestions();
  store = createLocalStore({ speed });
  Object.assign(ui, { me: "me", isHost: true, error: "" });
  host = createHost({ store, me: "me", ...questions });
  for (const { id, name } of [{ id: "me", name: ui.name }, ...BOTS]) await store.join({ id, name });
  store.watchRoom(onRoom);
  runBots({ store, host });
}

/** Back to the first screen. A fresh page is the simplest clean slate. */
function goHome(message = "") {
  try { sessionStorage.setItem("cc-message", message); } catch { /* fine without it */ }
  const url = new URL(location.href);
  url.searchParams.delete("r");
  location.replace(url);
}

/** Turns this page into a TV screen, or back into a phone. */
function switchTo(isTv) {
  ui.tv = isTv;
  ui.error = "";
  const url = new URL(location.href);
  if (isTv) url.searchParams.set("tv", "1"); else url.searchParams.delete("tv");
  history.replaceState(null, "", url);
  draw(true);
}

async function leave() {
  // Closing a room ends it for everyone, so ask once more.
  if (session && ui.isHost && !ui.leaving) {
    ui.leaving = true;
    return draw(false);
  }
  host?.stop();
  await session?.store.leave();
  goHome();
}

async function share() {
  const { code, url } = ui.room;
  try {
    if (navigator.share) return await navigator.share({ title: "Cerdas Cemas", text: `Ayo main Cerdas Cemas! Kode ruangan: ${code}`, url });
    await navigator.clipboard.writeText(url);
    document.querySelector("[data-do=share]").textContent = "Link disalin";
  } catch { /* closed the share menu */ }
}

// ----------------------------------------------------------------- connection

let connected = true;
let noteTimer = null;

/** Says so when this phone or the host's is offline for more than a moment. */
function checkLines() {
  const note = document.getElementById("note");
  const text = !connected ? "Koneksi putus. Lagi nyoba nyambung..."
    : room && !ui.isHost && ui.online && !ui.online.has(session.hostId) ? "HP host lagi terputus. Permainan lanjut begitu dia balik." : "";
  clearTimeout(noteTimer);
  if (!text) return (note.hidden = true);
  noteTimer = setTimeout(() => { note.textContent = text; note.hidden = false; }, 2500);
}

/** Keeps the screen on during a room, where the browser allows it. */
async function stayAwake() {
  try { await navigator.wakeLock?.request("screen"); } catch { /* low battery, or not supported */ }
}
document.addEventListener("visibilitychange", () => {
  if (session && document.visibilityState === "visible") stayAwake();
});

// On a TV any click will do, not just one on a button.
document.addEventListener("click", () => { if (ui.tv) wakeSound(); });

window.addEventListener("resize", () => { if (ui.tv && room) draw(false); });

// Typing numbers on a laptop works too.
document.addEventListener("keydown", (e) => {
  if (/^\d$/.test(e.key)) pressKey(e.key);
  if (e.key === "Backspace") pressKey("del");
  if (e.key === "Enter" && e.target === document.body && document.getElementById("sendnum")) actions["send-number"]();
});

/** Opens the first screen, or goes straight back into the room in the link. */
async function boot() {
  try { ui.error = sessionStorage.getItem("cc-message") ?? ""; sessionStorage.removeItem("cc-message"); } catch { /* fine */ }
  const code = (params.get("r") ?? "").toUpperCase();
  if (code.length !== CODE_LENGTH || !isConfigured) return draw(true);
  Object.assign(ui, { invite: code, busy: true });
  draw(true);
  try {
    const opened = await openRoom(code, { viewer: ui.tv });
    if (!opened) return goHome(`Ruangan ${code} sudah tidak ada.`);
    if (opened.joinedAs || ui.tv) return await enter(opened);
    readForm();
    ui.busy = false;
    draw(false);
  } catch (e) {
    console.warn(e);
    fail("Gagal menyambung. Cek internet kamu, lalu coba lagi.");
  }
}
boot();
