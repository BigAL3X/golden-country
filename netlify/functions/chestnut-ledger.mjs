// Chestnut Tree ledger, for Golden Country. Netlify Functions v2 + Netlify Blobs.
//
// Privacy by design:
//  - No accounts, emails, cookies or IP addresses are stored.
//  - A player is a public key. We store: nickname, key fingerprint, rating and W/D/L.
//  - Each submission must be signed by the player's key and carry a proof of work stamp.
//  - Moves are replayed with the same engine the client uses, then discarded.
//  - Only a salted hash of each game ID is kept, to block replays.

import { getStore } from '@netlify/blobs';
import { webcrypto, createHash } from 'node:crypto';
import * as E from '../../chestnut-tree/engine.js';

const POW_ZEROS = '0000';          // 16 bits, matches the client
const MAX_PER_HOUR = 20;
const START_RATING = 800;
const subtle = webcrypto.subtle;

const sha = (s) => createHash('sha256').update(s).digest('hex');
const json = (body, status = 200) => new Response(JSON.stringify(body), {
  status,
  headers: { 'content-type': 'application/json', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' },
});
const fromB64u = (s) => Buffer.from(s.replace(/-/g, '+').replace(/_/g, '/'), 'base64');

function elo(r, opp, score, games) {
  const k = games < 10 ? 48 : 24;
  const exp = 1 / (1 + 10 ** ((opp - r) / 400));
  return Math.round(k * (score - exp));
}

// Light anti-forgery: re-search a sample of the machine's moves and measure its
// average centipawn loss (ACPL). Measured in testing: Prole ~90-160, Outer Party ~15-30,
// Inner Party and above under ~20. A win "against O'Brien" where the machine played like
// a Prole is rejected. This cannot stop someone using an engine for their own
// moves; no server can. It does stop cheap forged results.
const ACPL_LIMIT = { 2: 80, 3: 45, 4: 45, 5: 45 };
function machineACPL(moves, humanColor) {
  let s = E.parseFEN(E.START_FEN);
  let n = 0, total = 0;
  for (const u of moves) {
    const m = E.moveFromUCI(s, u);
    if (s.turn !== humanColor && n < 40) {
      const best = E.search(E.toFEN(s), { depth: 2 });
      const after = E.makeMove(s, m);
      const reply = E.search(E.toFEN(after), { depth: 1 });
      const chosen = reply ? -reply.score : (E.inCheck(after) ? 100000 : 0);
      if (best) total += Math.min(1000, Math.max(0, best.score - chosen));
      n++;
    }
    s = E.makeMove(s, m);
  }
  return n ? total / n : 0;
}

async function readBoard(store) {
  return (await store.get('players', { type: 'json' })) || {};
}

function publicList(players) {
  return Object.entries(players)
    .map(([id, p]) => ({ id: id.slice(0, 12), nym: p.nym, rating: p.rating, games: p.games, w: p.w, d: p.d, l: p.l, best: p.best || 0 }))
    .sort((a, b) => b.rating - a.rating || b.games - a.games);
}

export default async (req) => {
  const store = getStore({ name: 'chestnut-tree-ledger', consistency: 'strong' });

  if (req.method === 'GET') {
    const list = publicList(await readBoard(store));
    return json({ players: list.slice(0, 100), total: list.length });
  }
  if (req.method !== 'POST') return json({ error: 'method not allowed' }, 405);

  let body;
  try { body = await req.json(); } catch { return json({ error: 'bad json' }, 400); }
  const { msg, sig, nonce } = body || {};
  if (typeof msg !== 'string' || msg.length > 20000 || typeof sig !== 'string' || !Number.isInteger(nonce)) return json({ error: 'malformed submission' }, 400);

  // 1. Proof of work
  if (!sha(`${msg}:${nonce}`).startsWith(POW_ZEROS)) return json({ error: 'insufficient proof of work' }, 400);

  // 2. Parse and sanity check
  let p;
  try { p = JSON.parse(msg); } catch { return json({ error: 'bad payload' }, 400); }
  const { gameId, level, color, moves, resigned, ts, nym, pub } = p;
  if (p.app !== 'chestnut-tree' || p.v !== 1) return json({ error: 'unknown app' }, 400);
  if (typeof gameId !== 'string' || !/^[0-9a-f]{16,64}$/.test(gameId)) return json({ error: 'bad game id' }, 400);
  const lv = E.LEVELS.find((l) => l.id === level);
  if (!lv) return json({ error: 'bad level' }, 400);
  if (color !== 'w' && color !== 'b') return json({ error: 'bad colour' }, 400);
  if (!Array.isArray(moves) || moves.length > 600 || !moves.every((m) => typeof m === 'string' && /^[a-h][1-8][a-h][1-8][qrbn]?$/.test(m))) return json({ error: 'bad moves' }, 400);
  const now = Date.now();
  if (typeof ts !== 'number' || ts > now + 5 * 60e3 || ts < now - 7 * 86400e3) return json({ error: 'stale or future timestamp' }, 400);
  const cleanNym = String(nym || '').replace(/[^\w\- .]/g, '').trim().slice(0, 20);
  if (cleanNym.length < 3) return json({ error: 'nickname too short' }, 400);
  if (!pub || typeof pub.x !== 'string' || typeof pub.y !== 'string') return json({ error: 'missing key' }, 400);

  // 3. Signature
  try {
    const key = await subtle.importKey('jwk', { kty: 'EC', crv: 'P-256', x: pub.x, y: pub.y, ext: true }, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);
    const ok = await subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, key, fromB64u(sig), new TextEncoder().encode(msg));
    if (!ok) return json({ error: 'bad signature' }, 401);
  } catch { return json({ error: 'bad key' }, 400); }
  const fid = sha(`${pub.x}.${pub.y}`).slice(0, 16);

  // 4. Replay protection
  const gkey = 'g/' + sha(`${fid}:${gameId}`);
  if (await store.get(gkey)) return json({ error: 'game already recorded' }, 409);

  // 5. Replay the game and determine the true result
  const r = E.replay(moves);
  if (!r) return json({ error: 'illegal move in game' }, 400);
  let score;
  if (r.status.over) {
    if (r.status.result === '1/2-1/2') score = 0.5;
    else score = (r.status.result === '1-0') === (color === 'w') ? 1 : 0;
  } else if (resigned) {
    score = 0; // a resignation can only ever count against you
  } else return json({ error: 'game is not finished' }, 400);

  if (score > 0 && ACPL_LIMIT[level] && machineACPL(moves, color) > ACPL_LIMIT[level]) {
    return json({ error: 'the machine moves do not look like that level' }, 422);
  }

  // 6. Update the ledger
  const players = await readBoard(store);
  const pl = players[fid] || { nym: cleanNym, rating: START_RATING, games: 0, w: 0, d: 0, l: 0, best: 0, recent: [] };
  pl.recent = (pl.recent || []).filter((t) => now - t < 3600e3);
  if (pl.recent.length >= MAX_PER_HOUR) return json({ error: 'rate limited, try again later' }, 429);
  const delta = elo(pl.rating, lv.rating, score, pl.games);
  pl.rating = Math.max(100, pl.rating + delta);
  pl.games++;
  if (score === 1) { pl.w++; pl.best = Math.max(pl.best || 0, level); }
  else if (score === 0.5) pl.d++;
  else pl.l++;
  pl.nym = cleanNym;
  pl.recent.push(now);
  players[fid] = pl;
  await store.setJSON('players', players);
  await store.set(gkey, '1');

  const list = publicList(players);
  const rank = list.findIndex((x) => x.id === fid.slice(0, 12)) + 1;
  return json({ ok: true, rating: pl.rating, delta, rank, total: list.length });
};

export const config = { path: '/api/chestnut-tree/ledger' };
