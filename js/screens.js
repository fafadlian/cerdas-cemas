// Draws the room as HTML. These functions only read the room and the player's
// own unsent input (ui); they never touch storage, rules or answers.
import { SETTINGS } from "./config.js";
import { icon, ROUND_ICONS } from "./icons.js";
import { maxBet, mixLimits, ranking } from "./rules.js";
import { ruler } from "./ruler.js";
import { isMuted } from "./sound.js";

export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
export const fmt = (n) => n.toLocaleString("id-ID");
export const LETTERS = "ABCDEFG";
export const signed = (n) => (n > 0 ? "+" : n < 0 ? "−" : "") + fmt(Math.abs(n));

export const TYPE = {
  trivia: { title: "Trivia", rule: "Pilih jawaban yang benar. Makin cepat, makin banyak poinnya." },
  kira: { title: "Kira-kira", rule: "Tebak angkanya. Yang paling dekat dapat poin paling banyak." },
  suara: { title: "Suara Terbanyak", rule: "Pilih jawaban yang menurutmu bakal dipilih paling banyak orang." },
  buta: { title: "Tebak Buta", rule: "Pilih jawaban dulu, soalnya baru muncul belakangan. Murni hoki, tidak bisa ganti." },
  taruhan: { title: "Taruhan", rule: "Lihat kategorinya, pasang taruhan, baru soalnya keluar. Salah berarti hilang." },
};

const FINAL_SIZE = Object.keys(TYPE).length; // one question of each type

const button = (action, label, extra = "") => `<button class="btn ${extra}" data-do="${action}">${label}</button>`;
const forHost = (ui, label) => (ui.isHost ? button("next", label) : `<p class="muted center">Nunggu host lanjut...</p>`);
const skipDemo = (room, ui) => (room.demo && ui.isHost ? `<button class="link" data-do="skip-demo">Lewati demo</button>` : "");
export const muteButton = () => `<button class="link" data-do="mute">${isMuted() ? "Nyalakan suara" : "Matikan suara"}</button>`;

export function clockBar(room) {
  const label = room.demo ? `Demo, ${room.index + 1} dari ${room.total}` : room.round.final ? `Babak Final, ${room.finalStep} dari ${room.round.size}` : `${TYPE[room.teaser.type].title}, ${room.index + 1} dari ${room.total}`;
  const ticks = Array.from({ length: 41 }, (_, i) => `<path d="M${1.5 + i * 8.45} 0v${i % 5 ? 9 : 17}"/>`).join("");
  return `<div class="top"><span>${icon(room.phase === "card" ? "kartu" : ROUND_ICONS[room.teaser.type], 22)}${label}</span><b id="secs"></b></div>
    <svg class="clock" id="clock" viewBox="0 0 341 18" aria-hidden="true">${ticks}</svg>`;
}

// ------------------------------------------------------------ before the game

/** First screen. With ui.invite (a room code from a link) it only asks for a name. */
export function home(ui) {
  const busy = ui.busy ? "disabled" : "";
  const error = ui.error ? `<p class="red" role="alert"><b>${esc(ui.error)}</b></p>` : "";
  const name = `<label for="name" class="muted">Nama kamu</label>
    <input id="name" name="name" maxlength="12" autocomplete="off" required value="${esc(ui.name)}">`;
  const logo = `<div class="grow mid">${icon("bel", 60)}<h1 class="logo">Cerdas<br>Cemas</h1>
    <p class="sub">${ui.invite ? `Kamu diajak main di ruangan <b>${esc(ui.invite)}</b>.` : "Kuis bareng teman, satu ruangan."}</p></div>`;
  if (ui.tv) {
    return `<form class="screen" id="join">${logo.replace("Kuis bareng teman, satu ruangan.", "Layar ini cuma buat nonton. Jawabnya tetap dari HP masing-masing.")}${error}
      <div class="coderow"><label for="code" class="muted">Kode ruangan dari HP host</label>
      <input id="code" name="code" maxlength="4" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="KODE" value="${esc(ui.code)}" autofocus>
      <button class="btn" ${busy}>${ui.busy ? "Menyambung..." : "Tampilkan"}</button></div>
      <button type="button" class="link center" data-do="phone">Bukan, ini buat main</button></form>`;
  }
  if (ui.invite) {
    return `<form class="screen" id="join">${logo}${error}${name}<button class="btn" ${busy}>${ui.busy ? "Menyambung..." : "Masuk"}</button>
      <button type="button" class="link center" data-do="home">Bukan ruangan ini</button></form>`;
  }
  return `<form class="screen" id="join">${logo}${error}${name}
    <button type="button" class="btn" data-do="create" ${busy}>${ui.busy ? "Menyambung..." : "Buat ruangan"}</button>
    <div class="coderow"><label for="code" class="muted">Punya kode?</label>
      <input id="code" name="code" maxlength="4" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="KODE" value="${esc(ui.code)}">
      <button class="btn grey" ${busy}>Gabung</button></div>
    <button type="button" class="link center" data-do="solo">Main sendiri lawan bot</button>
    <button type="button" class="link center" data-do="tv">Jadikan layar TV</button></form>`;
}

/** Shown while connecting, or while the room can't take this player yet. */
export function hold(room, ui) {
  const count = Object.keys(room?.players ?? {}).length;
  const full = count >= SETTINGS.maxPlayers;
  const text = !room ? "Menyambung ke ruangan..."
    : full ? `Ruangan penuh, sudah ${count} orang. Kalau ada yang keluar, kamu bisa masuk dari ruang tunggu.`
    : room.phase === "lobby" ? "Sebentar, lagi masuk..."
    : "Permainan sudah jalan. Kamu ikut mulai soal berikutnya.";
  return `<section class="screen"><div class="grow mid">${icon("bel", 60)}<h1>${full ? "Penuh" : "Sebentar"}</h1><p class="sub">${text}</p></div>
    <button class="link center" data-do="leave">Keluar</button></section>`;
}

/** What will really be played: Suara Terbanyak needs enough people. */
function playable(mix, people) {
  const votes = people >= SETTINGS.minPlayersForVote;
  return { ...mix, suara: votes ? mix.suara : 0, finalSize: mix.final ? FINAL_SIZE - (votes ? 0 : 1) : 0, votes };
}

/** The code, QR and share link for a real room. */
function inviteBox(ui) {
  if (!ui.room) return "";
  return `<div class="invite"><div>${ui.room.qr}</div><div><p class="muted">Kode ruangan</p><p class="code">${esc(ui.room.code)}</p>
    <button class="link" data-do="share">Bagikan link</button></div></div>`;
}

function mixText(mix) {
  const parts = Object.entries(TYPE).filter(([t]) => mix[t]).map(([t, { title }]) => `${mix[t]} ${title}`);
  return parts.concat(mix.final ? [`${mix.finalSize} Babak Final`] : []).join(", ") || "Belum ada soal";
}
const mixTotal = (m) => m.trivia + m.kira + m.suara + m.buta + m.taruhan + m.finalSize;

function mixEditor(ui) {
  const limits = mixLimits(ui.bank, ui.mix.final);
  const rows = Object.entries(TYPE).map(([t, { title }]) => `<div class="mixrow">${icon(ROUND_ICONS[t], 26)}<span class="grow">${title}</span>
    <button class="step" data-do="mix" data-type="${t}" data-by="-1" aria-label="Kurangi ${title}" ${ui.mix[t] <= 0 ? "disabled" : ""}>−</button><b>${ui.mix[t]}</b>
    <button class="step" data-do="mix" data-type="${t}" data-by="1" aria-label="Tambah ${title}" ${ui.mix[t] >= limits[t] ? "disabled" : ""}>+</button></div>`);
  return `<div class="mix">${rows.join("")}<label class="mixrow">${icon("kartu", 26)}<span class="grow">Babak Final</span><input type="checkbox" id="final" ${ui.mix.final ? "checked" : ""}></label></div>`;
}

export function lobby(room, ui) {
  const people = Object.values(room.players);
  const mix = playable(ui.mix, people.length);
  const n = mixTotal(mix);
  const alone = ui.room && people.length < 2;
  return `<section class="screen"><h1>Ruang tunggu</h1><p class="muted">${people.length} pemain sudah masuk, maksimal ${SETTINGS.maxPlayers}</p>
    ${ui.editMix ? "" : inviteBox(ui)}
    ${ui.editMix ? mixEditor(ui) : `<div class="tiles two">${people.map((p) => `<div class="tile">${icon(p.icon, 26)}<span>${esc(p.name)}${p.id === ui.me ? " <small>kamu</small>" : ""}</span></div>`).join("")}</div>`}
    <div class="grow"></div>
    <div>${ui.isHost ? `<b>${n} soal</b><p class="muted">${mixText(mix)}${mix.votes || !ui.mix.suara ? "" : `. Suara Terbanyak butuh ${SETTINGS.minPlayersForVote} pemain`}</p>
    <button class="link" data-do="edit-mix">${ui.editMix ? "Selesai" : "Ubah susunan"}</button>` : `<p class="sub">Nunggu host mulai...</p>`} ${muteButton()}
    <button class="link" data-do="leave">${ui.leaving ? "Yakin? Semua ikut keluar" : ui.isHost && ui.room ? "Tutup ruangan" : "Keluar"}</button></div>
    ${ui.isHost && !ui.editMix ? button("start-demo", `Coba demo dulu, ${ui.demoSize} soal`, "grey") : ""}
    ${ui.isHost ? `<button class="btn" data-do="start" ${n && !alone ? "" : "disabled"}>${alone ? "Nunggu teman masuk" : "Mulai"}</button>` : ""}</section>`;
}

// ------------------------------------------------------------ during a round

export function intro(room, ui) {
  const { final, type, number, size } = room.round;
  const title = final ? "Babak Final" : TYPE[type].title;
  const rule = final ? "Tiap orang pegang satu Kartu Dobel. Pakai di soal pilihanmu, kecuali Taruhan. Benar, skormu dobel. Salah, tinggal separuh." : TYPE[type].rule;
  const foot = room.demo ? "Cuma latihan, poinnya tidak dihitung." : final ? `${size} soal. Kartu yang tidak dipakai sebelum Taruhan hangus.` : `${size} soal, ${SETTINGS.seconds[type]} detik ${type === "buta" ? "buat memilih" : "per soal"}`;
  return `<section class="screen navy"><div class="grow mid">${icon(final ? "kartu" : ROUND_ICONS[type], 104)}
    <p class="muted">${room.demo ? `Demo ${room.index + 1} dari ${room.total}` : `Babak ${number}`}</p><h1 class="huge">${title}</h1><p class="sub">${rule}</p></div>
    <p class="muted">${foot}</p>${forHost(ui, room.demo ? "Coba" : "Mulai babak")}${room.demo && ui.isHost ? `<div class="center">${skipDemo(room, ui)}</div>` : ""}</section>`;
}

export function card(room, ui) {
  const me = room.players[ui.me];
  const { win, lose, minGain } = SETTINGS.card;
  const up = Math.max(me.score * win, me.score + minGain), down = Math.round(me.score * lose);
  const mine = room.expected.includes(ui.me);
  const choice = ui.sent[room.stepId];
  const lastChance = room.finalStep === room.round.size - 1;
  return `<section class="screen">${clockBar(room)}<p class="muted">Berikutnya</p>
    <h1 class="with-icon">${icon(ROUND_ICONS[room.teaser.type], 44)}${TYPE[room.teaser.type].title}</h1>
    <p class="muted">Kategori: ${esc(room.teaser.category)}</p><div class="grow"></div>
    ${!mine ? `<p class="sub">Kartumu sudah dipakai. Tunggu yang lain mikir dulu.</p>`
      : choice !== undefined ? `<p class="sub">${choice ? "Kartu Dobel dipasang. Semoga beruntung." : lastChance ? "Kartumu hangus. Main aman, ya." : "Kartunya disimpan dulu."}</p>${waiting(room)}`
      : `${lastChance ? `<p class="red"><b>Kesempatan terakhir. Kartu tidak berlaku di Taruhan.</b></p>` : ""}<p class="sub">Skormu sekarang <b>${fmt(me.score)}</b></p>
        <div class="tiles two"><div class="tile col"><small>Benar</small><b>${fmt(up)}</b></div><div class="tile col"><small>Salah</small><b>${fmt(down)}</b></div></div>
        ${button("use-card", "Pakai kartu")}${button("keep-card", lastChance ? "Tidak usah" : "Simpan dulu", "grey")}`}</section>`;
}

/** Everyone's points right now, highest first, in two short columns. */
function tally(room, ui) {
  const list = ranking(Object.values(room.players));
  return `<div class="tally" style="--rows:${Math.ceil(list.length / 2)}">${list.map((p) => `<div class="${p.id === ui.me ? "me" : ""}"><b>${p.place}</b>${icon(p.icon, 20)}<span class="grow">${esc(p.name)}</span><b>${fmt(p.score)}</b></div>`).join("")}</div>`;
}

/** What a bet does to your score, and the place that gives against current scores. */
export function betOutcome(room, ui, stake) {
  const others = Object.values(room.players).filter((p) => p.id !== ui.me);
  const { score } = room.players[ui.me];
  const box = (label, value) => `<div class="tile col"><small>${label}</small><b>${fmt(value)}</b><small>jadi peringkat ${1 + others.filter((p) => p.score > value).length}</small></div>`;
  return box("Benar", score + stake) + box("Salah", Math.max(0, score - stake));
}

export function bet(room, ui) {
  const me = room.players[ui.me];
  const sent = ui.sent[room.stepId];
  const max = maxBet(me.score);
  const marks = Array.from({ length: 25 }, (_, i) => `<path d="M${10 + i * 13.33} 0v${i % 6 ? 10 : 18}"/>`).join("");
  return `<section class="screen">${clockBar(room)}<div class="between"><h1>${esc(room.teaser.category)}</h1><span class="muted">Kategori</span></div>
    <div class="grow"></div>${tally(room, ui)}<div class="grow"></div>
    <label for="bet" class="muted center">Taruhanmu</label><output class="number" id="betout" for="bet">${fmt(sent ?? ui.bet)}</output>
    ${sent !== undefined ? "" : `<div class="betruler"><svg viewBox="0 0 340 30" aria-hidden="true">${marks}</svg><input type="range" id="bet" min="0" max="100" step="1" value="${ui.betAt}" ${max === SETTINGS.taruhan.minBet ? "disabled" : ""}></div>
    <div class="between muted"><span>${fmt(SETTINGS.taruhan.minBet)}</span><span>Maks. ${fmt(max)}</span></div>`}
    <div class="tiles two" id="outcome">${betOutcome(room, ui, sent ?? ui.bet)}</div>
    ${sent !== undefined ? waiting(room) : button("send-bet", "Kunci taruhan")}</section>`;
}

const waiting = (room) => `<p class="muted with-icon" id="waiting">${waitText(room)}</p>`;
export const waitText = (room) => `${icon("kunci", 22)}Terkunci. ${room.answered.length} dari ${room.expected.length} sudah menjawab.`;

export function question(room, ui) {
  const q = room.question;
  const sent = ui.sent[room.stepId];
  const locked = sent !== undefined;
  // Keeps the room the "locked" line needs, so options don't jump on tap.
  const hold = `<p class="muted with-icon hold" aria-hidden="true">${waitText(room)}</p>`;
  let body;
  if (q.type === "kira") {
    const keys = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "", "0", "del"];
    const value = locked ? fmt(sent) : ui.typed ? fmt(+ui.typed) : "?";
    body = `<div class="grow"></div><output class="number" id="typed">${value}</output><p class="muted center">${esc(q.unit)}</p>`
      + (locked ? `<div class="grow"></div>${waiting(room)}` : `<div class="pad">${keys.map((k) => (k ? `<button data-do="key" data-key="${k}" ${k === "del" ? 'aria-label="Hapus"' : ""}>${k === "del" ? "Hapus" : k}</button>` : "<span></span>")).join("")}</div>
        <button class="btn" data-do="send-number" id="sendnum" ${ui.typed ? "" : "disabled"}>Kunci tebakan</button>`);
  } else {
    const byName = q.options.some((o) => o.playerId);
    const tiles = q.options.map((o, i) => `<button class="tile ${sent === i ? "on" : ""}" data-do="pick" data-i="${i}" ${locked ? "disabled" : ""}>
      ${o.playerId ? icon(room.players[o.playerId].icon, 26) : `<i>${LETTERS[i]}</i>`}<span>${esc(o.label)}</span></button>`).join("");
    body = `<div class="grow"></div><div class="tiles ${byName ? "two" : ""}">${tiles}</div>${locked ? waiting(room) : hold}`;
  }
  // The bet someone never sent counts as the minimum.
  const stake = q.type === "taruhan" ? `<div class="tiles two">${betOutcome(room, ui, ui.sent[`${room.stepId}-bet`] ?? SETTINGS.taruhan.minBet)}</div>` : "";
  const hint = q.type === "suara" ? "Pilih yang menurutmu paling banyak dipilih." : q.context;
  return `<section class="screen">${clockBar(room)}${cardBadge(room, ui)}<h2 class="q">${esc(q.text)}</h2>${hint ? `<p class="muted">${esc(hint)}</p>` : ""}${stake}${body}</section>`;
}

/** Option rows for Tebak Buta: `mine` is filled in, `picks` adds player icons. */
function blindTiles(room, mine, picks) {
  return `<div class="tiles">${room.question.options.map((o, i) => {
    const who = Object.values(room.players).filter((p) => picks?.[p.id] === i);
    const inner = `<i>${LETTERS[i]}</i><span class="grow">${esc(o.label)}</span><span class="who">${who.map((p) => `<span title="${esc(p.name)}">${icon(p.icon, 20)}</span>`).join("")}</span>`;
    return picks ? `<div class="tile ${mine === i ? "on" : ""}">${inner}</div>`
      : `<button class="tile ${mine === i ? "on" : ""}" data-do="pick" data-i="${i}" ${mine !== undefined ? "disabled" : ""}>${inner}</button>`;
  }).join("")}</div>`;
}
const cardBadge = (room, ui) => (room.cardsOn.includes(ui.me) ? `<p class="badge">${icon("kartu", 22)}Kartu Dobel aktif</p>` : "");

export function blind(room, ui) {
  const sent = ui.sent[room.stepId];
  return `<section class="screen">${clockBar(room)}${cardBadge(room, ui)}<p class="muted">Kategori: ${esc(room.teaser.category)}</p><h2 class="q">Soalnya masih rahasia. Jawabannya yang mana?</h2>
    <div class="grow mid center-items">${icon("buta", 110)}</div>${blindTiles(room, sent)}
    ${sent !== undefined ? waiting(room) : `<p class="muted with-icon hold" aria-hidden="true">${waitText(room)}</p>`}</section>`;
}

export function unmask(room, ui) {
  const mine = room.picks[ui.me];
  return `<section class="screen"><p class="muted with-icon">${icon("buta", 22)}Ternyata soalnya</p>${cardBadge(room, ui)}<h2 class="q">${esc(room.question.text)}</h2>
    <div class="grow"></div>${blindTiles(room, mine, room.picks)}<p class="sub">${mine === undefined ? "Kamu tidak sempat memilih." : "Hoki atau tidak, nih?"}</p>${forHost(ui, "Buka jawaban")}</section>`;
}

// ------------------------------------------------------------------- results

const sourceLine = ({ fact, source }) => `${fact ? `<p>${esc(fact)}</p>` : ""}${source ? `<p class="muted with-icon small">${icon("buku", 22)}<span>Sumber: <a href="${esc(source.url)}" target="_blank" rel="noopener">${esc(source.name)}</a>, ${source.year}</span></p>` : ""}`;

function myResult(room, ui) {
  const r = room.reveal.results[ui.me];
  if (r.card) return `<p class="mine">${icon("kartu", 26)}<b>${r.correct ? "Benar. Kartumu berhasil." : "Yah, kartumu meleset."}</b></p>`;
  const say = r.value === null ? "Kamu tidak menjawab."
    : room.question.type === "kira" ? (r.rank === 0 ? "Kamu paling dekat." : `Kamu terdekat ke-${r.rank + 1}.`)
    : room.question.type === "suara" ? (r.correct ? "Kamu sepikiran sama yang lain." : "Pilihanmu kalah suara.")
    : room.question.type === "buta" ? (r.correct ? "Hoki! Tebakan butamu kena." : "Belum hoki.")
    : r.correct ? "Kamu benar." : "Kamu salah.";
  const stake = r.bet ? ` Taruhanmu ${fmt(r.bet)}.` : "";
  return `<p class="mine"><b>${say}</b>${stake}<strong>${signed(r.points)} poin</strong></p>`;
}

/** Everyone's bet and how it moved their score. */
function betResults(room, ui) {
  const list = Object.values(room.players).map((p) => ({ ...p, ...room.reveal.results[p.id] })).sort((a, b) => b.after - a.after);
  return `<div class="near bets">${list.map((p) => `<div class="${p.id === ui.me ? "me" : ""}">${icon(p.icon, 20)}<span class="grow">${esc(p.name)}</span><b class="${p.points > 0 ? "red" : ""}">${signed(p.points)}</b><span class="wide">${fmt(p.before)} → ${fmt(p.after)}</span></div>`).join("")}</div>`;
}

export function reveal(room, ui) {
  const { question: q, reveal: rv, players } = room;
  const people = Object.values(players);
  let body;
  if (q.type === "kira") {
    const guesses = people.filter((p) => rv.results[p.id].value !== null)
      .map((p) => ({ ...p, ...rv.results[p.id], me: p.id === ui.me }))
      .sort((a, b) => a.rank - b.rank);
    const list = guesses.filter((g, i) => i < 5 || g.me);
    const pts = (g) => (g.card ? (g.correct ? "2×" : "½") : signed(g.points));
    body = `<p class="muted">Jawaban</p><h1 class="huge">${fmt(rv.answer)} <small>${esc(q.unit)}</small></h1>${ruler(guesses, rv.answer)}
      <div class="near">${list.map((g) => `<div class="${g.me ? "me" : ""}">${icon(g.icon, 22)}<span class="grow">${esc(g.name)}</span><span>${fmt(g.value)}</span><b>${pts(g)}</b></div>`).join("")}</div>
      ${rv.results[ui.me].value === null || rv.results[ui.me].card ? myResult(room, ui) : ""}`;
  } else if (q.type === "suara") {
    const names = rv.winners.map((i) => q.options[i].label);
    const order = q.options.map((o, i) => ({ ...o, i, n: rv.tally[i] })).sort((a, b) => b.n - a.n);
    const most = Math.max(1, ...rv.tally);
    body = `<p class="muted">${names.length > 1 ? "Seri, semuanya dihitung" : "Suara terbanyak"}</p><h1 class="${names.length > 1 ? "" : "huge"}">${names.map(esc).join(", ") || "Tidak ada"}</h1><p>${esc(q.text)}</p>
      <div class="votes">${order.map((o) => `<div><span>${esc(o.label)}</span><span>${o.n}</span><u class="${rv.winners.includes(o.i) ? "win" : ""}" style="width:${Math.max(1.5, (o.n / most) * 100)}%"></u></div>`).join("")}</div>${myResult(room, ui)}`;
  } else {
    const mine = rv.results[ui.me].value;
    body = `<p class="muted">Jawaban</p><h2 class="q">${esc(q.text)}</h2><div class="tiles">${q.options.map((o, i) => {
      const who = people.filter((p) => rv.results[p.id].value === i);
      const mark = i === rv.answer ? "✓" : i === mine ? "✗" : LETTERS[i];
      return `<div class="tile ${i === rv.answer ? "on" : "dim"}"><i>${mark}</i><span class="grow">${esc(o.label)}</span><span class="who">${who.map((p) => `<span title="${esc(p.name)}">${icon(p.icon, 20)}</span>`).join("")}</span></div>`;
    }).join("")}</div>${myResult(room, ui)}${q.type === "taruhan" ? betResults(room, ui) : ""}`;
  }
  return `<section class="screen">${body}${sourceLine(rv)}<div class="grow"></div>${forHost(ui, "Lanjut")}</section>`;
}

export function cards(room, ui) {
  const used = Object.values(room.players).map((p) => ({ ...p, ...room.reveal.results[p.id] })).filter((p) => p.card);
  const mine = used.find((p) => p.id === ui.me);
  const others = used.filter((p) => p !== mine).sort((a, b) => b.after - a.after);
  return `<section class="screen"><p class="with-icon muted">${icon("kartu", 26)}Kartu Dobel</p>
    ${mine ? `<h1 class="huge">${mine.correct ? "2×" : "½"}</h1><p class="muted">${fmt(mine.before)} jadi</p><p class="number left ${mine.correct ? "red" : ""}">${fmt(mine.after)}</p>` : `<h1>${others.length > 1 ? `${others.length} kartu keluar` : "Satu kartu keluar"}</h1>`}
    <div class="near">${others.map((p) => `<div>${icon(p.icon, 24)}<span class="grow">${esc(p.name)}</span><b class="${p.correct ? "red" : ""}">${p.correct ? "2×" : "½"}</b><span class="wide">${fmt(p.before)} → ${fmt(p.after)}</span></div>`).join("")}</div>
    <div class="grow"></div>${forHost(ui, "Lanjut")}</section>`;
}

export function board(room, ui) {
  const list = ranking(Object.values(room.players));
  const last = room.index + 1 === room.total;
  return `<section class="screen navy"><h1>Papan skor</h1><p class="muted">${room.demo ? "Demo, setelah" : "Setelah"} soal ${room.index + 1} dari ${room.total}</p>
    <ol class="board ${list.length > 7 ? "tight" : ""}">${list.map((p) => `<li data-id="${esc(p.id)}" class="${p.id === ui.me ? "me" : ui.online && !ui.online.has(p.id) ? "off" : ""}"><b>${p.place}</b>${icon(p.icon, 26)}<span class="grow with-icon">${esc(p.name)}${p.card ? icon("kartu", 20) : ""}</span><b class="score" data-score="${p.score}">${fmt(p.score)}</b></li>`).join("")}</ol>
    <div class="grow"></div>${forHost(ui, last ? "Lihat juara" : "Soal berikutnya")}<div class="center links">${muteButton()}${skipDemo(room, ui)}</div></section>`;
}

export function podium(room, ui) {
  const all = room.standings;
  const [a, b, c] = all;
  const champs = all.filter((p) => p.place === 1);
  const block = (p, spot) => p ? `<div class="block b${spot}">${icon(p.icon, 40)}<b>${esc(p.name)}</b><span>${fmt(p.score)}</span><div>${p.place}</div></div>` : "";
  return `<section class="screen"><div class="with-icon">${icon("piala", 48)}<div><p class="muted">${room.demo ? "Juara demo" : "Juara"}</p><h1 class="late">${champs.map((p) => esc(p.name)).join(" & ")}</h1></div></div>
    <div class="podium">${block(b, 2)}${block(a, 1)}${block(c, 3)}</div>
    <div class="near">${all.slice(3).map((p) => `<div class="${p.id === ui.me ? "me" : ""}"><b class="place">${p.place}</b>${icon(p.icon, 22)}<span class="grow">${esc(p.name)}</span><b class="wide">${fmt(p.score)}</b></div>`).join("")}</div>
    <div class="grow"></div>${room.demo ? `<p class="muted center">Demo selesai. Semua skor mulai dari nol lagi.</p>` : ""}${ui.isHost ? button("next", room.demo ? "Siap main beneran" : "Main lagi") : ""}</section>`;
}
