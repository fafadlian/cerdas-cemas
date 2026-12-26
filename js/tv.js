// The optional TV or laptop screen: big, and only for watching. Like the
// screens in screens.js, these functions only read the shared room, so they
// can't show anything the host hasn't published yet.
import { SETTINGS } from "./config.js";
import { icon, ROUND_ICONS } from "./icons.js";
import { ranking } from "./rules.js";
import { ruler } from "./ruler.js";
import { clockBar as phoneClock, esc, fmt, LETTERS, muteButton, signed, TYPE } from "./screens.js";

// Stretches the ruler clock across the whole screen.
const clockBar = (room) => phoneClock(room).replace('class="clock"', 'class="clock" preserveAspectRatio="none"');
const people = (room) => Object.values(room.players);
const page = (body, extra = "") => `<section class="tv ${extra}">${body}</section>`;
const person = (p, extra = "", after = "") => `<div class="chip ${extra}">${icon(p.icon)}<span>${esc(p.name)}</span>${after}</div>`;

/** Who has answered, never what. */
function status(room) {
  const list = room.expected.map((id) => room.players[id]).filter(Boolean);
  return `<div class="tvfoot" id="status"><b>${room.answered.length} dari ${room.expected.length}</b><div class="chips">${
    list.map((p) => person(p, room.answered.includes(p.id) ? "done" : "")).join("")}</div></div>`;
}

/** Between two steps only the list of who has answered changes. */
export function update(room) {
  const old = document.getElementById("status");
  if (old) old.outerHTML = status(room);
}

/** Shrinks a full screen (ten long names, a long question) until it all fits. */
export function fit(app) {
  const root = app.querySelector(".tv");
  if (!root) return;
  const boxes = [root, ...root.querySelectorAll(".tvoptions, .tvmid, .tvsplit, .tvvotes, .tvcards")];
  const tooBig = () => boxes.some((el) => el.scrollHeight > el.clientHeight + 1 || el.scrollWidth > el.clientWidth + 1);
  for (let size = 1; size > 0.6 && tooBig(); size -= 0.04) root.style.setProperty("--fit", size - 0.04);
}

const cardsPlayed = (room) => (room.cardsOn.length
  ? `<p class="tvnote">${icon("kartu")}Kartu Dobel: ${room.cardsOn.map((id) => esc(room.players[id]?.name ?? "")).join(", ")}</p>` : "");

/** The options. `mark` returns {cls, sign, who} for one option. */
function options(q, mark = () => ({})) {
  return `<div class="tvoptions ${q.options.length > 6 ? "many" : ""}">${q.options.map((o, i) => {
    const { cls = "", sign = LETTERS[i] ?? "", who = [] } = mark(i);
    return `<div class="opt ${cls}"><i>${sign}</i><span>${esc(o.label)}</span><div class="picked ${who.length > 6 ? "icons" : ""}">${who.map((p) => (who.length > 6 ? `<div class="chip">${icon(p.icon)}</div>` : person(p))).join("")}</div></div>`;
  }).join("")}</div>`;
}

export function lobby(room, ui) {
  const list = people(room);
  const site = new URL(ui.room.url);
  return page(`<div class="tvsplit"><div class="tvjoin"><h1>Cerdas Cemas</h1><div class="tvqr">${ui.room.qr}</div>
      <p>Scan, atau buka <b>${esc(site.host + site.pathname.replace(/\/$/, ""))}</b></p></div>
    <div><p class="muted">Kode ruangan</p><p class="tvcode">${esc(ui.room.code)}</p>
      <p class="muted">${list.length} pemain sudah masuk, maksimal ${SETTINGS.maxPlayers}</p>
      <div class="chips big">${list.map((p) => person(p)).join("")}</div></div></div>
    <div class="tvbar"><span class="muted">Nunggu host mulai...</span><span class="links"><button class="link" data-do="fullscreen">Layar penuh</button>${muteButton()}<button class="link" data-do="leave">Keluar</button></span></div>`);
}

export function intro(room) {
  const { final, type, number, size } = room.round;
  const rule = final ? "Tiap orang pegang satu Kartu Dobel. Pakai di soal pilihanmu, kecuali Taruhan. Benar, skormu dobel. Salah, tinggal separuh." : TYPE[type].rule;
  return page(`<div class="tvmid">${icon(final ? "kartu" : ROUND_ICONS[type])}<p class="muted">${room.demo ? `Demo ${room.index + 1} dari ${room.total}` : `Babak ${number}, ${size} soal`}</p>
    <h1>${final ? "Babak Final" : TYPE[type].title}</h1><p class="tvrule">${rule}</p></div>`, "navy tvintro");
}

export function card(room) {
  return page(`${clockBar(room)}<div class="tvmid">${icon("kartu")}<h1>Pakai Kartu Dobel?</h1>
    <p class="tvrule">Berikutnya ${TYPE[room.teaser.type].title}, kategori <b>${esc(room.teaser.category)}</b></p></div>${status(room)}`);
}

function scores(room, extra = () => "") {
  const list = ranking(people(room));
  return `<div class="tvscores" style="--rows:${Math.ceil(list.length / 2)}">${list.map((p) => `<div><b>${p.place}</b>${icon(p.icon)}<span>${esc(p.name)}</span>${extra(p)}<b class="num">${fmt(p.score)}</b></div>`).join("")}</div>`;
}

export function bet(room) {
  return page(`${clockBar(room)}<div><p class="muted">Kategori</p><h1>${esc(room.teaser.category)}</h1></div>
    <div class="tvmid wide"><p class="tvrule">Pasang taruhan di HP masing-masing. Skor sekarang:</p>${scores(room)}</div>${status(room)}`);
}

export function question(room) {
  const q = room.question;
  const hint = q.type === "suara" ? "Pilih yang menurutmu paling banyak dipilih." : q.context;
  const body = q.type === "kira"
    ? `<div class="tvmid"><p class="tvask">?</p><p class="tvrule">${esc(q.unit)}</p></div>`
    : options(q, (i) => (q.options[i].playerId ? { sign: icon(room.players[q.options[i].playerId].icon) } : {}));
  return page(`${clockBar(room)}<h2 class="${q.text.length > 90 ? "long" : ""}">${esc(q.text)}</h2>${hint ? `<p class="tvhint">${esc(hint)}</p>` : ""}${cardsPlayed(room)}${body}${status(room)}`);
}

export function blind(room) {
  return page(`${clockBar(room)}<h2>Soalnya masih rahasia. Jawabannya yang mana?</h2><p class="tvhint">Kategori: ${esc(room.teaser.category)}</p>${cardsPlayed(room)}${options(room.question)}${status(room)}`);
}

export function unmask(room) {
  return page(`<p class="tvnote">${icon("buta")}Ternyata soalnya</p><h2>${esc(room.question.text)}</h2>${
    options(room.question, (i) => ({ who: people(room).filter((p) => room.picks[p.id] === i) }))}`);
}

export function reveal(room) {
  const { question: q, reveal: rv } = room;
  const list = people(room).map((p) => ({ ...p, ...rv.results[p.id] }));
  const pts = (p) => (p.card ? (p.correct ? "2×" : "½") : signed(p.points));
  const source = `<div class="tvfact">${rv.fact ? `<p>${esc(rv.fact)}</p>` : ""}${rv.source ? `<p class="muted">Sumber: ${esc(rv.source.name)}, ${rv.source.year}</p>` : ""}</div>`;
  const text = `<h2 class="small">${esc(q.text)}</h2>`;
  if (q.type === "kira") {
    const guesses = list.filter((p) => p.value !== null).sort((a, b) => a.rank - b.rank);
    return page(`${text}<div class="tvsplit kira"><div><p class="tvanswer">${fmt(rv.answer)} <small>${esc(q.unit)}</small></p>${ruler(guesses, rv.answer)}</div>
      <div class="tvlist">${guesses.map((p) => `<div>${icon(p.icon)}<span>${esc(p.name)}</span><span class="num">${fmt(p.value)}</span><b class="num">${pts(p)}</b></div>`).join("") || "<p>Tidak ada yang menebak.</p>"}</div></div>${source}`);
  }
  if (q.type === "suara") {
    const order = q.options.map((o, i) => ({ ...o, i, n: rv.tally[i] })).sort((a, b) => b.n - a.n);
    const most = Math.max(1, ...rv.tally);
    return page(`${text}<p class="tvhint">${rv.winners.length > 1 ? "Seri, semuanya dihitung" : rv.winners.length ? "Suara terbanyak" : "Tidak ada yang memilih"}</p>
      <div class="tvvotes">${order.map((o) => `<div class="${rv.winners.includes(o.i) ? "win" : ""}"><span>${esc(o.label)}</span><u><i style="width:${Math.max(1, (o.n / most) * 100)}%"></i></u><b>${o.n}</b></div>`).join("")}</div>`);
  }
  const mark = (i) => ({ cls: i === rv.answer ? "right" : "wrong", sign: i === rv.answer ? "✓" : LETTERS[i], who: list.filter((p) => p.value === i) });
  const bets = q.type === "taruhan" ? scores(room, (p) => `<span class="num ${rv.results[p.id].points > 0 ? "red" : "muted"}">${signed(rv.results[p.id].points)}</span>`) : "";
  return page(`${text}${options(q, mark)}${bets}${source}`);
}

export function cards(room) {
  const used = people(room).map((p) => ({ ...p, ...room.reveal.results[p.id] })).filter((p) => p.card).sort((a, b) => b.after - a.after);
  return page(`<h1>Kartu Dobel</h1><div class="tvcards">${used.map((p) => `<div>${icon(p.icon)}<span>${esc(p.name)}</span><b class="${p.correct ? "red" : ""}">${p.correct ? "2×" : "½"}</b><span class="num">${fmt(p.before)} → ${fmt(p.after)}</span></div>`).join("")}</div>`);
}

export function board(room) {
  const list = ranking(people(room));
  return page(`<div class="tvbar"><h1>Papan skor</h1><span class="links"><span class="muted">${room.demo ? "Demo, setelah" : "Setelah"} soal ${room.index + 1} dari ${room.total}</span>${muteButton()}</span></div>
    <ol class="board" style="--n:${Math.max(6, list.length)}">${list.map((p) => `<li data-id="${esc(p.id)}"><b>${p.place}</b>${icon(p.icon)}<span class="grow with-icon">${esc(p.name)}${p.card ? icon("kartu") : ""}</span><b class="score" data-score="${p.score}">${fmt(p.score)}</b></li>`).join("")}</ol>`, "navy");
}

export function podium(room) {
  const [a, b, c] = room.standings;
  const block = (p, spot) => (p ? `<div class="block b${spot}">${icon(p.icon)}<b>${esc(p.name)}</b><span>${fmt(p.score)}</span><div>${p.place}</div></div>` : "<div></div>");
  const champs = room.standings.filter((p) => p.place === 1);
  const rest = room.standings.slice(3);
  return page(`<div class="tvbar"><h1 class="late">${icon("piala")}${champs.map((p) => esc(p.name)).join(" & ")}</h1><span class="muted">${room.demo ? "Juara demo" : "Juara"}</span></div>
    <div class="tvsplit ${rest.length ? "" : "one"}"><div class="podium">${block(b, 2)}${block(a, 1)}${block(c, 3)}</div>
    ${rest.length ? `<div class="tvlist">${rest.map((p) => `<div><b>${p.place}</b>${icon(p.icon)}<span>${esc(p.name)}</span><b class="num">${fmt(p.score)}</b></div>`).join("")}</div>` : ""}</div>`);
}
