// All icons, drawn on a 64x64 grid. currentColor is the main colour (navy, or
// white on navy); --k is grey and --c is the background showing through.
const SHAPES = {
  bel: `<path d="M32 8c-11 0-18 8-18 19v11l-6 9h48l-6-9V27C50 16 43 8 32 8z" fill="#d3202f"/><path d="M25 51a7 7 0 0014 0z" fill="#d3202f"/><circle cx="32" cy="7" r="4" fill="#d3202f"/>`,
  pensil: `<g transform="rotate(45 32 32)"><path d="M25 16h14v28H25z" fill="currentColor"/><path d="M25 46h14l-7 15z" fill="var(--k)"/><path d="M29.5 55.5h5L32 61z" fill="currentColor"/><path d="M25 14V7a4 4 0 014-4h6a4 4 0 014 4v7z" fill="#d3202f"/></g>`,
  garis: `<g transform="rotate(-45 32 32)"><rect x="1" y="20" width="62" height="24" rx="3" fill="currentColor"/><path d="M10 20v8M19 20v12M28 20v8M46 20v8M55 20v12" stroke="var(--c)" stroke-width="3"/><path d="M37 14v22" stroke="#d3202f" stroke-width="4"/></g>`,
  suara: `<path d="M20 6h24v24H20z" fill="var(--k)"/><path d="M26 17l5 5 8-10" fill="none" stroke="#d3202f" stroke-width="4"/><path d="M6 28h52v9H6zM10 40h44v15a3 3 0 01-3 3H13a3 3 0 01-3-3z" fill="currentColor"/>`,
  buta: `<path d="M5 24c12 17 42 17 54 0" fill="none" stroke="currentColor" stroke-width="7" stroke-linecap="round"/><path d="M12 35l-6 9M23 41l-3 11M41 41l3 11M52 35l6 9" fill="none" stroke="currentColor" stroke-width="6" stroke-linecap="round"/><path d="M32 42v13" stroke="#d3202f" stroke-width="6" stroke-linecap="round"/>`,
  koin: `<rect x="6" y="48" width="34" height="10" rx="4" fill="currentColor"/><rect x="9" y="35" width="34" height="10" rx="4" fill="currentColor"/><rect x="6" y="22" width="34" height="10" rx="4" fill="currentColor"/><circle cx="46" cy="18" r="15" fill="var(--c)"/><circle cx="46" cy="18" r="12" fill="#d3202f"/>`,
  kunci: `<path d="M21 30V20a11 11 0 0122 0v10" fill="none" stroke="currentColor" stroke-width="6"/><rect x="12" y="28" width="40" height="30" rx="5" fill="currentColor"/><circle cx="32" cy="43" r="5" fill="#d3202f"/>`,
  buku: `<path d="M30 17C24 12 14 11 4 13v38c10-2 20-1 26 4z" fill="currentColor"/><path d="M34 17c6-5 16-6 26-4v38c-10-2-20-1-26 4z" fill="var(--k)"/><path d="M44 11h8v20l-4-4-4 4z" fill="#d3202f"/>`,
  piala: `<path d="M18 12H8c0 11 4 16 12 17M46 12h10c0 11-4 16-12 17" fill="none" stroke="currentColor" stroke-width="5"/><path d="M17 6h30v18c0 11-6 18-15 18s-15-7-15-18zM29 40h6v9h-6z" fill="currentColor"/><rect x="18" y="49" width="28" height="9" rx="2" fill="#d3202f"/>`,
  tas: `<path d="M24 16v-3a8 8 0 0116 0v3" fill="none" stroke="currentColor" stroke-width="5"/><path d="M12 28a14 14 0 0114-14h12a14 14 0 0114 14v26a4 4 0 01-4 4H16a4 4 0 01-4-4z" fill="currentColor"/><rect x="20" y="36" width="24" height="15" rx="3" fill="#d3202f"/>`,
  topi: `<path d="M4 46V36C4 21 14 12 26 12s22 9 22 24v10z" fill="currentColor"/><path d="M26 13c-7 8-9 20-9 33" fill="none" stroke="var(--c)" stroke-width="2.5"/><path d="M26 46c0-6 4-9 10-9h12c8 0 14 5 14 13-10-4-24-4-36-4z" fill="#d3202f"/>`,
  globe: `<circle cx="30" cy="25" r="16" fill="currentColor"/><path d="M30 9c-9 9-9 23 0 32M14 25h32" fill="none" stroke="var(--c)" stroke-width="2.5"/><path d="M44 6a24 24 0 01-32 36" fill="none" stroke="#d3202f" stroke-width="4"/><path d="M28 48h5v7h10v4H18v-4h10z" fill="currentColor"/>`,
  gunting: `<path d="M25 42L43 6M39 42L21 6" fill="none" stroke="currentColor" stroke-width="6" stroke-linecap="round"/><circle cx="19" cy="49" r="8" fill="none" stroke="#d3202f" stroke-width="5"/><circle cx="45" cy="49" r="8" fill="none" stroke="#d3202f" stroke-width="5"/>`,
  pesawat: `<path d="M3 30L61 7 26 37z" fill="currentColor"/><path d="M61 7L46 53 30 40z" fill="currentColor"/><path d="M26 37L61 7 30 40l-5 15z" fill="#d3202f"/>`,
  hitung: `<rect x="13" y="5" width="38" height="54" rx="5" fill="currentColor"/><rect x="19" y="11" width="26" height="12" rx="1.5" fill="var(--k)"/><path d="M19 29h6v6h-6zM29 29h6v6h-6zM39 29h6v6h-6zM19 39h6v6h-6zM29 39h6v6h-6zM39 39h6v6h-6zM19 49h6v6h-6zM29 49h6v6h-6z" fill="var(--c)"/><path d="M39 49h6v6h-6z" fill="#d3202f"/>`,
  botol: `<path d="M20 26a8 8 0 018-8h8a8 8 0 018 8v28a5 5 0 01-5 5H25a5 5 0 01-5-5z" fill="currentColor"/><rect x="20" y="33" width="24" height="13" fill="var(--k)"/><path d="M25 5h14v10H25z" fill="#d3202f"/>`,
  hapus: `<g transform="rotate(-30 32 32)"><rect x="4" y="20" width="56" height="24" rx="5" fill="#d3202f"/><path d="M22 20h33a5 5 0 015 5v14a5 5 0 01-5 5H22z" fill="currentColor"/><path d="M30 20v24" stroke="var(--k)" stroke-width="4"/></g>`,
  serut: `<path d="M8 14h48l-7 36H15z" fill="currentColor"/><path d="M20 20h28L36 44H25z" fill="var(--k)"/><circle cx="33" cy="30" r="5" fill="#d3202f"/>`,
  catat: `<rect x="11" y="5" width="42" height="54" rx="4" fill="currentColor"/><path d="M11 9a4 4 0 014-4h5v54h-5a4 4 0 01-4-4z" fill="#d3202f"/><rect x="27" y="14" width="19" height="13" rx="1.5" fill="var(--k)"/>`,
  kartu: `<rect x="22" y="6" width="32" height="46" rx="5" fill="var(--k)" transform="rotate(12 38 29)"/><rect x="9" y="10" width="34" height="48" rx="5" fill="currentColor"/><text x="26" y="42" font-size="22" font-weight="800" text-anchor="middle" fill="var(--c)">2×</text><path d="M16 18h8" stroke="#d3202f" stroke-width="4"/>`,
};

// The ten player icons. A room holds at most this many people.
export const PLAYER_ICONS = [
  "tas", "topi", "gunting", "globe", "pesawat",
  "hitung", "botol", "hapus", "serut", "catat",
];

export const ROUND_ICONS = {
  trivia: "pensil", kira: "garis", suara: "suara", buta: "buta", taruhan: "koin", final: "kartu",
};

/** Returns the SVG markup for one icon. */
export function icon(name, size = 24) {
  return `<svg class="icon" width="${size}" height="${size}" viewBox="0 0 64 64" aria-hidden="true">${SHAPES[name] ?? ""}</svg>`;
}

/** The inner shapes only, for placing an icon inside another SVG. */
export const shapes = (name) => SHAPES[name] ?? "";
