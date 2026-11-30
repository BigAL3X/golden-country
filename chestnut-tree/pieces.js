// Two piece sets on a 100x100 grid, same silhouettes so play stays readable.
// White: Golden Country. Warm gold, soft curves, polished.
// Black: Airstrip One. Concrete, hard facets, a red telescreen eye on the king and queen.
const BASE = 'M24 90 L76 90 Q79 90 78 86 L75 81 L25 81 L22 86 Q21 90 24 90 Z';
const COLLAR = (y, w) => `M${50 - w} ${y} L${50 + w} ${y} L${50 + w - 2} ${y + 5} L${50 - w + 2} ${y + 5} Z`;
const SHAPES = {
  p: [BASE, 'M36 81 L40 66 L60 66 L64 81 Z', COLLAR(61, 13), 'M50 30 A12 12 0 1 1 49.9 30 Z'],
  r: [BASE, 'M33 81 L36 46 L64 46 L67 81 Z', COLLAR(41, 18), 'M30 41 L30 22 L38 22 L38 28 L45 28 L45 22 L55 22 L55 28 L62 28 L62 22 L70 22 L70 41 Z'],
  b: [BASE, 'M36 81 Q42 66 41 56 L59 56 Q58 66 64 81 Z', COLLAR(51, 13), 'M50 16 C62 26 64 38 58 50 L42 50 C36 38 38 26 50 16 Z', 'M50 9 A4 4 0 1 1 49.9 9 Z'],
  n: [BASE, 'M30 81 C30 72 36 66 42 60 C38 58 30 58 24 56 C19 54 18 48 22 44 L36 26 C38 22 42 18 46 17 L48 10 L53 17 C66 20 74 34 73 52 C72 64 70 72 70 81 Z'],
  q: [BASE, 'M36 81 Q42 64 40 52 L60 52 Q58 64 64 81 Z', COLLAR(47, 15), 'M34 47 L28 24 L39 38 L44 18 L50 36 L56 18 L61 38 L72 24 L66 47 Z', 'M28 21 A3.5 3.5 0 1 1 27.9 21 Z M44 15 A3.5 3.5 0 1 1 43.9 15 Z M56 15 A3.5 3.5 0 1 1 55.9 15 Z M72 21 A3.5 3.5 0 1 1 71.9 21 Z'],
  k: [BASE, 'M35 81 Q42 64 40 50 L60 50 Q58 64 65 81 Z', COLLAR(45, 16), 'M33 45 C30 34 36 26 50 26 C64 26 70 34 67 45 Z', 'M47 8 L53 8 L53 13 L58 13 L58 19 L53 19 L53 26 L47 26 L47 19 L42 19 L42 13 L47 13 Z'],
};
// Concrete set: same pieces, hard-edged. King and queen tops become ministry blocks.
const CONCRETE = {
  ...SHAPES,
  p: [BASE, 'M36 81 L40 66 L60 66 L64 81 Z', COLLAR(61, 13), 'M40 34 L50 28 L60 34 L60 52 L50 58 L40 52 Z'],
  b: [BASE, 'M37 81 L41 56 L59 56 L63 81 Z', COLLAR(51, 13), 'M50 10 L59 26 L57 50 L43 50 L41 26 Z', 'M44 30 L56 24 L56 27 L44 33 Z'],
  q: [BASE, 'M36 81 L40 52 L60 52 L64 81 Z', COLLAR(47, 15), 'M33 47 L30 20 L40 32 L45 14 L50 30 L55 14 L60 32 L70 20 L67 47 Z'],
  k: [BASE, 'M30 81 L30 70 L70 70 L70 81 Z', 'M34 70 L34 58 L66 58 L66 70 Z', 'M38 58 L38 46 L62 46 L62 58 Z', 'M42 46 L42 34 L58 34 L58 46 Z', 'M45 34 L50 14 L55 34 Z'],
  n: [BASE, 'M30 81 L32 70 L42 60 L24 57 L20 48 L36 26 L44 18 L48 10 L54 17 L66 24 L73 40 L72 60 L70 81 Z'],
};
const EYE = { k: [50, 52], q: [50, 39] };

export function pieceSVG(type, white) {
  const id = (white ? 'g' : 'c') + type;
  const paths = (white ? SHAPES : CONCRETE)[type];
  const defs = white
    ? `<linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffe2a0"/><stop offset=".45" stop-color="#f7a531"/><stop offset="1" stop-color="#b9620c"/></linearGradient>`
    : `<linearGradient id="${id}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#8b8f95"/><stop offset=".5" stop-color="#7c8086"/><stop offset=".5" stop-color="#4a4d52"/><stop offset="1" stop-color="#36383c"/></linearGradient>`;
  const stroke = white ? '#5a2f05' : '#101113';
  const body = paths.map((d) => `<path d="${d}" fill="url(#${id})" stroke="${stroke}" stroke-width="2.4" stroke-linejoin="${white ? 'round' : 'miter'}"/>`).join('');
  let extra = '';
  if (white && type === 'n') extra = `<circle cx="44" cy="30" r="2.6" fill="${stroke}"/>`;
  if (!white && type === 'n') extra = `<rect x="41" y="28" width="7" height="2.6" fill="#e1251b"/>`;
  if (white && type === 'k') extra = `<text x="50" y="74" text-anchor="middle" font-size="15" font-weight="700" font-family="Georgia,serif" fill="#7a4207" opacity=".55">₿</text>`;
  if (!white && EYE[type]) { const [x, y] = EYE[type]; extra = `<ellipse cx="${x}" cy="${y}" rx="6" ry="3.4" fill="#120708"/><circle cx="${x}" cy="${y}" r="2.1" fill="#ff2a1f"/><circle cx="${x}" cy="${y}" r="4.5" fill="#ff2a1f" opacity=".18"/>`; }
  const shine = white ? `<path d="M30 86 L70 86" stroke="#fff3cf" stroke-width="1.2" opacity=".6"/>` : '';
  return `<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg"><defs>${defs}</defs><g transform="translate(50 92) scale(1.1) translate(-50 -92)">${body}${extra}${shine}</g></svg>`;
}
