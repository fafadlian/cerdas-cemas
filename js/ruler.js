// The Kira-kira ruler: every guess as a player icon above a number line.
import { shapes } from "./icons.js";

const W = 340, PAD = 22, ICON = 26;
const fmt = (n) => n.toLocaleString("id-ID");

/** Picks a round step (1, 2 or 5 times a power of ten) giving about 4 labels. */
function niceStep(range) {
  const rough = range / 4;
  const power = 10 ** Math.floor(Math.log10(rough));
  return [1, 2, 5, 10].map((m) => m * power).find((s) => s >= rough);
}

/** guesses: [{name, icon, value, me}] */
export function ruler(guesses, answer) {
  // Wild guesses sit at the edge with an arrow, so they don't squash the rest.
  const low = answer * 0.25, high = answer * 2.2;
  const inside = guesses.map((g) => Math.min(high, Math.max(low, g.value)));
  let from = Math.min(answer, ...inside), to = Math.max(answer, ...inside);
  const room = Math.max((to - from) * 0.08, answer * 0.04, 1);
  from = Math.max(0, from - room); to += room;
  const step = niceStep(to - from);
  const x = (v) => PAD + ((Math.min(to, Math.max(from, v)) - from) / (to - from)) * (W - 2 * PAD);

  // Stack icons upwards when they would overlap.
  const placed = [];
  for (const g of [...guesses].sort((a, b) => a.value - b.value)) {
    const gx = x(g.value);
    let row = 0;
    while (placed.some((p) => p.row === row && Math.abs(p.gx - gx) < ICON + 3)) row++;
    placed.push({ ...g, gx, row });
  }
  const rows = Math.max(0, ...placed.map((p) => p.row)) + 1;
  const top = rows * (ICON + 4) + 14;

  let svg = `<rect class="r-body" x="1" y="${top}" width="${W - 2}" height="46" rx="5"/>`;
  const minor = step / 10;
  for (let i = Math.ceil(from / minor); i * minor <= to + 1e-9; i++) {
    const v = i * minor;
    const size = i % 10 === 0 ? 18 : i % 5 === 0 ? 12 : 7;
    svg += `<path class="r-tick" d="M${x(v).toFixed(1)} ${top}v${size}"/>`;
    if (i % 10 === 0) svg += `<text class="r-num" x="${Math.min(W - 24, Math.max(24, x(v))).toFixed(1)}" y="${top + 36}">${fmt(+v.toPrecision(12))}</text>`;
  }
  for (const p of placed) {
    const y = top - 12 - ICON - p.row * (ICON + 4);
    const out = p.value > to ? "›" : p.value < from ? "‹" : "";
    svg += `<g class="r-guess${p.me ? " me" : ""}"><path class="r-pin" d="M${p.gx.toFixed(1)} ${top - 9}v9"/>`
      + `<svg x="${(p.gx - ICON / 2).toFixed(1)}" y="${y}" width="${ICON}" height="${ICON}" viewBox="0 0 64 64">${shapes(p.icon)}</svg>`
      + (out ? `<text class="r-out" x="${p.gx + (out === "›" ? 17 : -17)}" y="${y + 19}">${out}</text>` : "") + `</g>`;
  }
  const ax = x(answer).toFixed(1);
  svg += `<g class="r-answer"><path d="M${ax} ${top - 6}v26M${ax} ${top + 47}v11"/><text x="${Math.min(W - 40, Math.max(40, ax))}" y="${top + 76}">${fmt(answer)}</text></g>`;
  return `<svg class="ruler" viewBox="0 0 ${W} ${top + 82}" role="img" aria-label="Semua tebakan di penggaris, jawabannya ${fmt(answer)}">${svg}</svg>`;
}
