// Chestnut Tree chess engine. Pure ES module, no dependencies.
// Shared by the board, the AI worker and the ledger function.
// Board index 0 = a8, 63 = h1 (FEN order). Uppercase = white.

export const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const FILES = 'abcdefgh';

export const sqName = (i) => FILES[i & 7] + (8 - (i >> 3));
export const sqIndex = (s) => (8 - parseInt(s[1], 10)) * 8 + FILES.indexOf(s[0]);
export const isWhite = (p) => p === p.toUpperCase();
export const colorOf = (p) => (isWhite(p) ? 'w' : 'b');

export function parseFEN(fen) {
  const [pos, turn = 'w', cast = '-', ep = '-', half = '0', full = '1'] = fen.trim().split(/\s+/);
  const board = new Array(64).fill(null);
  let i = 0;
  for (const ch of pos) {
    if (ch === '/') continue;
    if (/\d/.test(ch)) i += +ch;
    else board[i++] = ch;
  }
  return {
    board,
    turn,
    castling: cast === '-' ? '' : cast,
    ep: ep === '-' ? -1 : sqIndex(ep),
    half: +half || 0,
    full: +full || 1,
  };
}

export function toFEN(s) {
  let out = '';
  for (let r = 0; r < 8; r++) {
    let empty = 0;
    for (let f = 0; f < 8; f++) {
      const p = s.board[r * 8 + f];
      if (!p) empty++;
      else {
        if (empty) { out += empty; empty = 0; }
        out += p;
      }
    }
    if (empty) out += empty;
    if (r < 7) out += '/';
  }
  return `${out} ${s.turn} ${s.castling || '-'} ${s.ep >= 0 ? sqName(s.ep) : '-'} ${s.half} ${s.full}`;
}

// Position key for repetition (board, side, castling, ep)
export const posKey = (s) => toFEN(s).split(' ').slice(0, 4).join(' ');

const N_D = [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]];
const K_D = [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1]];
const B_D = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
const R_D = [[-1, 0], [1, 0], [0, -1], [0, 1]];
const inB = (r, f) => r >= 0 && r < 8 && f >= 0 && f < 8;

export function isAttacked(board, sq, by) {
  const r = sq >> 3, f = sq & 7;
  const w = by === 'w';
  const pr = w ? r + 1 : r - 1;
  const pp = w ? 'P' : 'p';
  if (pr >= 0 && pr < 8) {
    if (f > 0 && board[pr * 8 + f - 1] === pp) return true;
    if (f < 7 && board[pr * 8 + f + 1] === pp) return true;
  }
  const n = w ? 'N' : 'n', k = w ? 'K' : 'k', b = w ? 'B' : 'b', ro = w ? 'R' : 'r', q = w ? 'Q' : 'q';
  for (const [dr, df] of N_D) { const rr = r + dr, ff = f + df; if (inB(rr, ff) && board[rr * 8 + ff] === n) return true; }
  for (const [dr, df] of K_D) { const rr = r + dr, ff = f + df; if (inB(rr, ff) && board[rr * 8 + ff] === k) return true; }
  for (const [dr, df] of B_D) {
    let rr = r + dr, ff = f + df;
    while (inB(rr, ff)) { const p = board[rr * 8 + ff]; if (p) { if (p === b || p === q) return true; break; } rr += dr; ff += df; }
  }
  for (const [dr, df] of R_D) {
    let rr = r + dr, ff = f + df;
    while (inB(rr, ff)) { const p = board[rr * 8 + ff]; if (p) { if (p === ro || p === q) return true; break; } rr += dr; ff += df; }
  }
  return false;
}

function addPawn(moves, from, to, piece, captured, promote) {
  if (promote) for (const pr of ['q', 'r', 'b', 'n']) moves.push({ from, to, piece, captured, promo: pr });
  else moves.push({ from, to, piece, captured });
}

export function pseudoMoves(s, capturesOnly = false) {
  const moves = [];
  const { board } = s;
  const white = s.turn === 'w';
  for (let i = 0; i < 64; i++) {
    const p = board[i];
    if (!p || isWhite(p) !== white) continue;
    const t = p.toLowerCase();
    const r = i >> 3, f = i & 7;
    if (t === 'p') {
      const dir = white ? -1 : 1, startR = white ? 6 : 1, promoR = white ? 0 : 7;
      const r1 = r + dir;
      if (r1 < 0 || r1 > 7) continue;
      const fw = r1 * 8 + f;
      if (!board[fw] && (!capturesOnly || r1 === promoR)) {
        addPawn(moves, i, fw, p, null, r1 === promoR);
        if (!capturesOnly && r === startR) {
          const fw2 = (r + 2 * dir) * 8 + f;
          if (!board[fw2]) moves.push({ from: i, to: fw2, piece: p, flag: 'double' });
        }
      }
      for (const df of [-1, 1]) {
        const ff = f + df;
        if (ff < 0 || ff > 7) continue;
        const to = r1 * 8 + ff, tp = board[to];
        if (tp && isWhite(tp) !== white) addPawn(moves, i, to, p, tp, r1 === promoR);
        else if (to === s.ep) moves.push({ from: i, to, piece: p, captured: white ? 'p' : 'P', flag: 'ep' });
      }
    } else if (t === 'n' || t === 'k') {
      for (const [dr, df] of t === 'n' ? N_D : K_D) {
        const rr = r + dr, ff = f + df;
        if (!inB(rr, ff)) continue;
        const to = rr * 8 + ff, tp = board[to];
        if (!tp) { if (!capturesOnly) moves.push({ from: i, to, piece: p }); }
        else if (isWhite(tp) !== white) moves.push({ from: i, to, piece: p, captured: tp });
      }
      if (t === 'k' && !capturesOnly) {
        const opp = white ? 'b' : 'w';
        const c = s.castling;
        if (white && i === 60) {
          if (c.includes('K') && !board[61] && !board[62] && board[63] === 'R' &&
            !isAttacked(board, 60, opp) && !isAttacked(board, 61, opp) && !isAttacked(board, 62, opp))
            moves.push({ from: 60, to: 62, piece: p, flag: 'castle' });
          if (c.includes('Q') && !board[59] && !board[58] && !board[57] && board[56] === 'R' &&
            !isAttacked(board, 60, opp) && !isAttacked(board, 59, opp) && !isAttacked(board, 58, opp))
            moves.push({ from: 60, to: 58, piece: p, flag: 'castle' });
        } else if (!white && i === 4) {
          if (c.includes('k') && !board[5] && !board[6] && board[7] === 'r' &&
            !isAttacked(board, 4, opp) && !isAttacked(board, 5, opp) && !isAttacked(board, 6, opp))
            moves.push({ from: 4, to: 6, piece: p, flag: 'castle' });
          if (c.includes('q') && !board[3] && !board[2] && !board[1] && board[0] === 'r' &&
            !isAttacked(board, 4, opp) && !isAttacked(board, 3, opp) && !isAttacked(board, 2, opp))
            moves.push({ from: 4, to: 2, piece: p, flag: 'castle' });
        }
      }
    } else {
      const dirs = t === 'b' ? B_D : t === 'r' ? R_D : B_D.concat(R_D);
      for (const [dr, df] of dirs) {
        let rr = r + dr, ff = f + df;
        while (inB(rr, ff)) {
          const to = rr * 8 + ff, tp = board[to];
          if (!tp) { if (!capturesOnly) moves.push({ from: i, to, piece: p }); }
          else { if (isWhite(tp) !== white) moves.push({ from: i, to, piece: p, captured: tp }); break; }
          rr += dr; ff += df;
        }
      }
    }
  }
  return moves;
}

export function makeMove(s, m) {
  const b = s.board.slice();
  const white = s.turn === 'w';
  b[m.to] = m.promo ? (white ? m.promo.toUpperCase() : m.promo) : m.piece;
  b[m.from] = null;
  if (m.flag === 'ep') b[m.to + (white ? 8 : -8)] = null;
  if (m.flag === 'castle') {
    if (m.to === 62) { b[61] = b[63]; b[63] = null; }
    else if (m.to === 58) { b[59] = b[56]; b[56] = null; }
    else if (m.to === 6) { b[5] = b[7]; b[7] = null; }
    else if (m.to === 2) { b[3] = b[0]; b[0] = null; }
  }
  let c = s.castling;
  if (c) {
    if (m.piece === 'K') c = c.replace('K', '').replace('Q', '');
    if (m.piece === 'k') c = c.replace('k', '').replace('q', '');
    for (const sq of [m.from, m.to]) {
      if (sq === 63) c = c.replace('K', '');
      if (sq === 56) c = c.replace('Q', '');
      if (sq === 7) c = c.replace('k', '');
      if (sq === 0) c = c.replace('q', '');
    }
  }
  return {
    board: b,
    turn: white ? 'b' : 'w',
    castling: c,
    ep: m.flag === 'double' ? (m.from + m.to) / 2 : -1,
    half: m.piece.toLowerCase() === 'p' || m.captured ? 0 : s.half + 1,
    full: white ? s.full : s.full + 1,
  };
}

export function kingSq(board, color) {
  return board.indexOf(color === 'w' ? 'K' : 'k');
}

export function inCheck(s) {
  return isAttacked(s.board, kingSq(s.board, s.turn), s.turn === 'w' ? 'b' : 'w');
}

function leavesKingSafe(s, ns) {
  return !isAttacked(ns.board, kingSq(ns.board, s.turn), ns.turn);
}

export function legalMoves(s) {
  return pseudoMoves(s).filter((m) => leavesKingSafe(s, makeMove(s, m)));
}

export const toUCI = (m) => sqName(m.from) + sqName(m.to) + (m.promo || '');

export function moveFromUCI(s, uci) {
  return legalMoves(s).find((m) => toUCI(m) === uci) || null;
}

export function toSAN(s, m, legal = legalMoves(s)) {
  let san;
  if (m.flag === 'castle') san = (m.to & 7) === 6 ? 'O-O' : 'O-O-O';
  else {
    const t = m.piece.toLowerCase();
    if (t === 'p') {
      san = m.captured ? FILES[m.from & 7] + 'x' + sqName(m.to) : sqName(m.to);
      if (m.promo) san += '=' + m.promo.toUpperCase();
    } else {
      san = t.toUpperCase();
      const amb = legal.filter((o) => o.piece === m.piece && o.to === m.to && o.from !== m.from);
      if (amb.length) {
        const sameFile = amb.some((o) => (o.from & 7) === (m.from & 7));
        const sameRank = amb.some((o) => o.from >> 3 === m.from >> 3);
        if (!sameFile) san += FILES[m.from & 7];
        else if (!sameRank) san += 8 - (m.from >> 3);
        else san += sqName(m.from);
      }
      if (m.captured) san += 'x';
      san += sqName(m.to);
    }
  }
  const ns = makeMove(s, m);
  if (inCheck(ns)) san += legalMoves(ns).length ? '+' : '#';
  return san;
}

export function insufficientMaterial(board) {
  const pieces = board.filter((p) => p && p.toLowerCase() !== 'k');
  if (pieces.length === 0) return true;
  if (pieces.some((p) => 'pPrRqQ'.includes(p))) return false;
  if (pieces.length === 1) return true; // single minor
  // Only bishops, all on same colour squares
  const bishops = [];
  board.forEach((p, i) => { if (p && p.toLowerCase() === 'b') bishops.push(((i >> 3) + (i & 7)) % 2); });
  return bishops.length === pieces.length && bishops.every((c) => c === bishops[0]);
}

// keys: array of posKey for every position in the game so far, including current
export function gameStatus(s, keys = []) {
  const moves = legalMoves(s);
  if (!moves.length) {
    if (inCheck(s)) return { over: true, result: s.turn === 'w' ? '0-1' : '1-0', reason: 'checkmate' };
    return { over: true, result: '1/2-1/2', reason: 'stalemate' };
  }
  if (insufficientMaterial(s.board)) return { over: true, result: '1/2-1/2', reason: 'insufficient material' };
  if (s.half >= 100) return { over: true, result: '1/2-1/2', reason: 'fifty-move rule' };
  const k = posKey(s);
  if (keys.filter((x) => x === k).length >= 3) return { over: true, result: '1/2-1/2', reason: 'threefold repetition' };
  return { over: false, check: inCheck(s) };
}

// Replay a UCI move list from a FEN. Returns null if any move is illegal.
export function replay(uciList, fen = START_FEN) {
  let s = parseFEN(fen);
  const keys = [posKey(s)];
  const san = [];
  for (const u of uciList) {
    const legal = legalMoves(s);
    const m = legal.find((x) => toUCI(x) === u);
    if (!m) return null;
    san.push(toSAN(s, m, legal));
    s = makeMove(s, m);
    keys.push(posKey(s));
  }
  return { state: s, keys, san, status: gameStatus(s, keys) };
}

// ---------------- Evaluation ----------------
const VAL = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 0 };
const PST = {
  p: [0,0,0,0,0,0,0,0,50,50,50,50,50,50,50,50,10,10,20,30,30,20,10,10,5,5,10,25,25,10,5,5,0,0,0,20,20,0,0,0,5,-5,-10,0,0,-10,-5,5,5,10,10,-20,-20,10,10,5,0,0,0,0,0,0,0,0],
  n: [-50,-40,-30,-30,-30,-30,-40,-50,-40,-20,0,0,0,0,-20,-40,-30,0,10,15,15,10,0,-30,-30,5,15,20,20,15,5,-30,-30,0,15,20,20,15,0,-30,-30,5,10,15,15,10,5,-30,-40,-20,0,5,5,0,-20,-40,-50,-40,-30,-30,-30,-30,-40,-50],
  b: [-20,-10,-10,-10,-10,-10,-10,-20,-10,0,0,0,0,0,0,-10,-10,0,5,10,10,5,0,-10,-10,5,5,10,10,5,5,-10,-10,0,10,10,10,10,0,-10,-10,10,10,10,10,10,10,-10,-10,5,0,0,0,0,5,-10,-20,-10,-10,-10,-10,-10,-10,-20],
  r: [0,0,0,0,0,0,0,0,5,10,10,10,10,10,10,5,-5,0,0,0,0,0,0,-5,-5,0,0,0,0,0,0,-5,-5,0,0,0,0,0,0,-5,-5,0,0,0,0,0,0,-5,-5,0,0,0,0,0,0,-5,0,0,0,5,5,0,0,0],
  q: [-20,-10,-10,-5,-5,-10,-10,-20,-10,0,0,0,0,0,0,-10,-10,0,5,5,5,5,0,-10,-5,0,5,5,5,5,0,-5,0,0,5,5,5,5,0,-5,-10,5,5,5,5,5,0,-10,-10,0,5,0,0,0,0,-10,-20,-10,-10,-5,-5,-10,-10,-20],
  k: [-30,-40,-40,-50,-50,-40,-40,-30,-30,-40,-40,-50,-50,-40,-40,-30,-30,-40,-40,-50,-50,-40,-40,-30,-30,-40,-40,-50,-50,-40,-40,-30,-20,-30,-30,-40,-40,-30,-30,-20,-10,-20,-20,-20,-20,-20,-20,-10,20,20,0,0,0,0,20,20,20,30,10,0,0,10,30,20],
  ke: [-50,-40,-30,-20,-20,-30,-40,-50,-30,-20,-10,0,0,-10,-20,-30,-30,-10,20,30,30,20,-10,-30,-30,-10,30,40,40,30,-10,-30,-30,-10,30,40,40,30,-10,-30,-30,-10,20,30,30,20,-10,-30,-30,-30,0,0,0,0,-30,-30,-50,-30,-30,-30,-30,-30,-30,-50],
};

// Score from side-to-move perspective, centipawns
export function evaluate(s) {
  const b = s.board;
  let nonPawn = 0, queens = 0;
  for (const p of b) if (p) { const t = p.toLowerCase(); if (t === 'q') queens++; if (t !== 'p' && t !== 'k') nonPawn += VAL[t]; }
  const endgame = queens === 0 || nonPawn <= 1300;
  let score = 0;
  for (let i = 0; i < 64; i++) {
    const p = b[i];
    if (!p) continue;
    const t = p.toLowerCase();
    const w = isWhite(p);
    const idx = w ? i : i ^ 56;
    const table = t === 'k' && endgame ? PST.ke : PST[t];
    const v = VAL[t] + table[idx];
    score += w ? v : -v;
  }
  return s.turn === 'w' ? score : -score;
}

// ---------------- Search ----------------
const MATE = 100000;
class Timeout extends Error {}

function orderMoves(moves, first) {
  for (const m of moves) {
    let sc = 0;
    if (m.captured) sc += 10 * VAL[m.captured.toLowerCase()] - VAL[m.piece.toLowerCase()] + 1000;
    if (m.promo) sc += 800;
    if (first && m.from === first.from && m.to === first.to && m.promo === first.promo) sc += 100000;
    m._o = sc;
  }
  moves.sort((a, b) => b._o - a._o);
  return moves;
}

export function search(fen, opts = {}) {
  const { depth: maxDepth = 3, timeMs = 0, quiesce = true, noise = 0, randomChance = 0, history = [] } = opts;
  const seen = new Set(history);
  const root = parseFEN(fen);
  const rootMoves = legalMoves(root);
  if (!rootMoves.length) return null;
  if (randomChance && Math.random() < randomChance) {
    const m = rootMoves[Math.floor(Math.random() * rootMoves.length)];
    return { move: m, uci: toUCI(m), score: 0, depth: 0, nodes: 0 };
  }
  const start = Date.now();
  let nodes = 0;
  const tick = () => { if (timeMs && (++nodes & 1023) === 0 && Date.now() - start > timeMs) throw new Timeout(); };

  function qsearch(s, alpha, beta, ply) {
    tick();
    const stand = evaluate(s);
    if (stand >= beta) return beta;
    if (stand > alpha) alpha = stand;
    if (ply > 8) return alpha;
    const moves = orderMoves(pseudoMoves(s, true));
    for (const m of moves) {
      const ns = makeMove(s, m);
      if (!leavesKingSafe(s, ns)) continue;
      const sc = -qsearch(ns, -beta, -alpha, ply + 1);
      if (sc >= beta) return beta;
      if (sc > alpha) alpha = sc;
    }
    return alpha;
  }

  function negamax(s, depth, alpha, beta, ply) {
    tick();
    if (ply <= 3 && seen.size && seen.has(posKey(s))) return 0; // repetition: treat as draw
    if (depth <= 0) return quiesce ? qsearch(s, alpha, beta, 0) : evaluate(s);
    const moves = orderMoves(pseudoMoves(s));
    let legal = 0;
    for (const m of moves) {
      const ns = makeMove(s, m);
      if (!leavesKingSafe(s, ns)) continue;
      legal++;
      const sc = -negamax(ns, depth - 1, -beta, -alpha, ply + 1);
      if (sc >= beta) return beta;
      if (sc > alpha) alpha = sc;
    }
    if (!legal) return inCheck(s) ? -MATE + ply : 0;
    if (s.half >= 100) return 0;
    return alpha;
  }

  let best = null, bestScore = -Infinity, reached = 0;
  const scored = new Map();
  for (let d = 1; d <= maxDepth; d++) {
    try {
      orderMoves(rootMoves, best);
      let alpha = -Infinity, iterBest = null, iterScore = -Infinity;
      for (const m of rootMoves) {
        const ns = makeMove(root, m);
        let sc = -negamax(ns, d - 1, -Infinity, noise ? Infinity : -alpha, 1);
        scored.set(m, sc);
        if (sc > iterScore) { iterScore = sc; iterBest = m; }
        if (sc > alpha) alpha = sc;
      }
      best = iterBest; bestScore = iterScore; reached = d;
      if (bestScore > MATE - 100) break; // found a mate
    } catch (e) {
      if (e instanceof Timeout) break;
      throw e;
    }
  }
  if (noise && reached) {
    // Human-like imprecision: perturb root scores, pick the best perturbed move
    let pick = best, pickScore = -Infinity;
    for (const m of rootMoves) {
      const base = scored.get(m);
      if (base === undefined) continue;
      if (base > MATE - 100) { pick = m; break; } // never miss a mate in hand
      const sc = base + (Math.random() * 2 - 1) * noise;
      if (sc > pickScore) { pickScore = sc; pick = m; }
    }
    best = pick;
  }
  return { move: best, uci: toUCI(best), score: bestScore, depth: reached, nodes };
}

export const LEVELS = [
  { id: 1, name: 'Prole', rating: 400, blurb: 'Plays on instinct. Moves at random half the time.', opts: { depth: 1, noise: 250, randomChance: 0.45, quiesce: false } },
  { id: 2, name: 'Outer Party', rating: 800, blurb: 'Does what it is told. Sees one move ahead.', opts: { depth: 2, noise: 90, randomChance: 0.08 } },
  { id: 3, name: 'Inner Party', rating: 1200, blurb: 'Calculates every exchange to the end.', opts: { depth: 3, noise: 25 } },
  { id: 4, name: 'Thought Police', rating: 1600, blurb: 'Watches every square. Deep and precise.', opts: { depth: 5, timeMs: 1500 } },
  { id: 5, name: "O'Brien", rating: 1900, blurb: 'Knows your move before you make it. Beat him and the book ends differently.', opts: { depth: 8, timeMs: 3500 } },
];
