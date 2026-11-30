import * as E from './engine.js';
import { TIERS, LESSONS, PRINCIPLES } from './lessons.js';
import { pieceSVG } from './pieces.js';

// ---------------------------------------------------------------- utils
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const GLYPH = { k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟' };
const VS = '︎';
const API = '/api/chestnut-tree/ledger';
const enc = new TextEncoder();
const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const store = {
  get(k, d) { try { const v = localStorage.getItem('gc-ct:' + k); return v ? JSON.parse(v) : d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem('gc-ct:' + k, JSON.stringify(v)); } catch { /* storage full or blocked */ } },
  del(k) { try { localStorage.removeItem('gc-ct:' + k); } catch { /* ignore */ } },
};

const hex = (buf) => [...new Uint8Array(buf)].map((x) => x.toString(16).padStart(2, '0')).join('');
async function sha256hex(str) { return hex(await crypto.subtle.digest('SHA-256', enc.encode(str))); }
const randHex = (n) => hex(crypto.getRandomValues(new Uint8Array(n)));
const b64u = {
  enc: (str) => btoa(unescape(encodeURIComponent(str))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''),
  dec: (s) => decodeURIComponent(escape(atob(s.replace(/-/g, '+').replace(/_/g, '/')))),
  bytes: (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''),
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function toast(msg, ms = 2200) {
  const t = $('#toast');
  t.textContent = msg; t.hidden = false;
  clearTimeout(toast._t);
  toast._t = setTimeout(() => { t.hidden = true; }, ms);
}

function openSheet(html) {
  $('#sheet').innerHTML = html;
  $('#modal').hidden = false;
  return $('#sheet');
}
function closeSheet() { $('#modal').hidden = true; }
$('#modal').addEventListener('click', (e) => { if (e.target.id === 'modal' && !$('#modal').dataset.lock) closeSheet(); });

async function copy(text, msg = 'Copied') {
  try { await navigator.clipboard.writeText(text); toast(msg); }
  catch { openSheet(`<h2>Copy</h2><textarea class="input" readonly>${esc(text)}</textarea><button class="cbtn" id="cx">Close</button>`); $('#cx').onclick = closeSheet; }
}

// ---------------------------------------------------------------- identity
const ADJ = ['Silent', 'Orange', 'Sovereign', 'Stoic', 'Cold', 'Hidden', 'Patient', 'Lucid', 'Iron', 'Feral', 'Humble', 'Signed', 'Pruned', 'Sharp', 'Lone', 'Quiet'];
const NOUN = ['Node', 'Miner', 'Knight', 'Rook', 'Cipher', 'Pleb', 'Stacker', 'Signer', 'Bishop', 'Hodler', 'Relay', 'Nonce', 'Oracle', 'Pawn', 'Seed', 'Ghost'];

async function createIdentity(nym) {
  const kp = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
  const priv = await crypto.subtle.exportKey('jwk', kp.privateKey);
  return finishIdentity(priv, nym);
}
async function finishIdentity(priv, nym) {
  const pub = { kty: 'EC', crv: 'P-256', x: priv.x, y: priv.y };
  const fid = (await sha256hex(pub.x + '.' + pub.y)).slice(0, 16);
  if (!nym) {
    const b = parseInt(fid.slice(0, 4), 16);
    nym = ADJ[b % 16] + NOUN[(b >> 4) % 16] + (parseInt(fid.slice(4, 6), 16) % 100);
  }
  const ident = { v: 1, nym, priv: { kty: priv.kty, crv: priv.crv, x: priv.x, y: priv.y, d: priv.d }, pub, fid, created: Date.now() };
  store.set('identity', ident);
  return ident;
}
let ME = store.get('identity', null);

async function signMsg(msg) {
  const key = await crypto.subtle.importKey('jwk', { ...ME.priv, ext: true }, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  return b64u.bytes(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, enc.encode(msg)));
}

// Identicon "sigil" from fingerprint: 5x5 mirrored grid
function sigil(fid, size = 30) {
  const h = fid || '0000000000000000';
  const bits = parseInt(h.slice(0, 8), 16);
  const hue = 30 + (parseInt(h.slice(8, 10), 16) % 14);
  const fg = `hsl(${hue} 55% ${54 + (parseInt(h.slice(10, 12), 16) % 12)}%)`;
  let rects = '';
  for (let y = 0; y < 5; y++) for (let x = 0; x < 3; x++) {
    if ((bits >> (y * 3 + x)) & 1) {
      rects += `<rect x="${x}" y="${y}" width="1" height="1"/>`;
      if (x < 2) rects += `<rect x="${4 - x}" y="${y}" width="1" height="1"/>`;
    }
  }
  return `<svg width="${size}" height="${size}" viewBox="-0.5 -0.5 6 6" ><rect x="-0.5" y="-0.5" width="6" height="6" fill="#16130d"/><g fill="${fg}">${rects}</g></svg>`;
}

// ---------------------------------------------------------------- settings & stats
const settings = Object.assign({ broadcast: false, theme: 'orange', sound: true }, store.get('settings', {}));
const saveSettings = () => store.set('settings', settings);
document.documentElement.dataset.theme = settings.theme;

const stats = Object.assign({ rating: 800, games: 0, w: 0, d: 0, l: 0, beaten: [], unrated: 0 }, store.get('stats', {}));
const saveStats = () => store.set('stats', stats);

function elo(r, opp, score, games) {
  const k = games < 10 ? 48 : 24;
  const exp = 1 / (1 + 10 ** ((opp - r) / 400));
  return Math.round(k * (score - exp));
}

// ---------------------------------------------------------------- sound
let actx = null;
function click(kind = 'move') {
  if (!settings.sound) return;
  try {
    actx = actx || new (window.AudioContext || window.webkitAudioContext)();
    const o = actx.createOscillator(), g = actx.createGain();
    o.type = 'triangle';
    o.frequency.value = kind === 'cap' ? 180 : kind === 'end' ? 520 : 300;
    g.gain.setValueAtTime(0.0001, actx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.18, actx.currentTime + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, actx.currentTime + (kind === 'end' ? 0.5 : 0.09));
    o.connect(g).connect(actx.destination);
    o.start(); o.stop(actx.currentTime + 0.6);
  } catch { /* no audio */ }
}

// ---------------------------------------------------------------- board widget
function promoPicker(color) {
  return new Promise((res) => {
    const sh = openSheet(`<h2>Promote</h2><p class="note">A pawn that reaches the end becomes anything it wants.</p><div class="promo">${['q', 'r', 'b', 'n'].map((p) => `<button data-p="${p}"><span class="pc">${pieceSVG(p, color === 'w')}</span></button>`).join('')}</div>`);
    $('#modal').dataset.lock = '1';
    $$('button', sh).forEach((b) => { b.onclick = () => { delete $('#modal').dataset.lock; closeSheet(); res(b.dataset.p); }; });
  });
}

function Board(el, { mini = false } = {}) {
  const B = { state: null, orient: 'w', sel: -1, legal: [], last: null, hl: [], hint: [], interactive: false, onMove: null };
  el.classList.add('board');
  if (mini) el.classList.add('mini');

  function render() {
    if (!B.state) return;
    const checkSq = E.inCheck(B.state) ? E.kingSq(B.state.board, B.state.turn) : -1;
    const frag = document.createDocumentFragment();
    for (let v = 0; v < 64; v++) {
      const i = B.orient === 'w' ? v : 63 - v;
      const r = i >> 3, f = i & 7;
      const d = document.createElement('div');
      d.className = 'sq ' + ((r + f) % 2 ? 'dark' : 'light');
      d.dataset.i = i;
      if (B.last && (i === B.last.from || i === B.last.to)) d.classList.add('last');
      if (B.hl.includes(i)) d.classList.add('hl');
      if (B.hint.includes(i)) d.classList.add('hint');
      if (i === B.sel) d.classList.add('sel');
      if (i === checkSq) d.classList.add('check');
      const p = B.state.board[i];
      if (p) {
        const s = document.createElement('span');
        s.className = 'pc ' + (E.isWhite(p) ? 'w' : 'b');
        s.innerHTML = pieceSVG(p.toLowerCase(), E.isWhite(p));
        d.appendChild(s);
      }
      if (B.sel >= 0 && B.legal.some((m) => m.from === B.sel && m.to === i)) d.classList.add(p || (B.state.ep === i && B.state.board[B.sel]?.toLowerCase() === 'p') ? 'cap' : 'dot');
      const bottomRow = B.orient === 'w' ? r === 7 : r === 0;
      const leftCol = B.orient === 'w' ? f === 0 : f === 7;
      if (bottomRow) d.insertAdjacentHTML('beforeend', `<span class="coord f">${'abcdefgh'[f]}</span>`);
      if (leftCol) d.insertAdjacentHTML('beforeend', `<span class="coord r">${8 - r}</span>`);
      frag.appendChild(d);
    }
    el.replaceChildren(frag);
  }

  async function tap(i) {
    if (!B.interactive) return;
    const p = B.state.board[i];
    if (B.sel >= 0) {
      const c = B.legal.filter((m) => m.from === B.sel && m.to === i);
      if (c.length) {
        B.sel = -1;
        let m = c[0];
        if (c.length > 1) { const pr = await promoPicker(B.state.turn); m = c.find((x) => x.promo === pr); }
        B.onMove && B.onMove(m);
        return;
      }
    }
    B.sel = p && E.colorOf(p) === B.state.turn && B.legal.some((m) => m.from === i) && B.sel !== i ? i : -1;
    render();
  }

  // Tap to move, plus drag for those who prefer it
  let drag = null;
  el.addEventListener('pointerdown', (e) => {
    const sq = e.target.closest('.sq'); if (!sq || !B.interactive) return;
    const i = +sq.dataset.i;
    const p = B.state.board[i];
    if (p && E.colorOf(p) === B.state.turn && B.legal.some((m) => m.from === i)) drag = { i, x: e.clientX, y: e.clientY, moved: false };
  });
  el.addEventListener('pointerup', (e) => {
    const target = document.elementFromPoint(e.clientX, e.clientY)?.closest('.sq');
    if (drag && drag.moved && target && el.contains(target)) {
      B.sel = drag.i; drag = null; tap(+target.dataset.i); return;
    }
    drag = null;
    const sq = e.target.closest('.sq'); if (sq) tap(+sq.dataset.i);
  });
  el.addEventListener('pointermove', (e) => { if (drag && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 12) drag.moved = true; });

  B.set = (state, o = {}) => {
    B.state = state; B.interactive = !!o.interactive; B.legal = B.interactive ? E.legalMoves(state) : [];
    B.last = o.last || null; B.hl = (o.hl || []).map((s) => (typeof s === 'string' ? E.sqIndex(s) : s)); B.hint = o.hint || []; B.sel = -1;
    render();
  };
  B.setOrient = (c) => { B.orient = c; render(); };
  B.flip = () => B.setOrient(B.orient === 'w' ? 'b' : 'w');
  B.shake = () => { el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake'); };
  return B;
}

// ---------------------------------------------------------------- AI worker
let worker = null, reqId = 0;
const pending = new Map();
try {
  worker = new Worker(new URL('./ai-worker.js', import.meta.url), { type: 'module' });
  worker.onmessage = (e) => { const p = pending.get(e.data.id); if (p) { pending.delete(e.data.id); p(e.data); } };
  worker.onerror = () => { worker = null; };
} catch { worker = null; }

function think(fen, opts) {
  if (worker) return new Promise((res) => { const id = ++reqId; pending.set(id, res); worker.postMessage({ id, fen, opts }); });
  return sleep(30).then(() => { const r = E.search(fen, opts); return { uci: r && r.uci, score: r && r.score }; });
}

// ---------------------------------------------------------------- game model
let G = null;           // current game
let S = [];             // states
let K = [];             // position keys
const board = Board($('#board'));

const LEVEL = (id) => E.LEVELS.find((l) => l.id === id);

function rebuild() {
  S = [E.parseFEN(G.fen || E.START_FEN)];
  K = [E.posKey(S[0])];
  G.sans = [];
  for (const u of G.moves) {
    const s = S[S.length - 1];
    const legal = E.legalMoves(s);
    const m = legal.find((x) => E.toUCI(x) === u);
    if (!m) { G.moves = G.moves.slice(0, S.length - 1); break; }
    G.sans.push(E.toSAN(s, m, legal));
    const ns = E.makeMove(s, m);
    S.push(ns); K.push(E.posKey(ns));
  }
}

async function genesisHash() { return sha256hex(`chestnut-tree:genesis:${G.id}:${G.fen || E.START_FEN}`); }
async function syncHashes() {
  if (!G.hashes || !G.hashes.length) G.hashes = [await genesisHash()];
  G.hashes.length = Math.min(G.hashes.length, G.moves.length + 1);
  for (let i = G.hashes.length; i <= G.moves.length; i++) {
    G.hashes.push(await sha256hex(`${G.hashes[i - 1]}:${i}:${G.moves[i - 1]}:${E.toFEN(S[i])}`));
  }
}

const cur = () => S[S.length - 1];
const myTurn = () => {
  if (!G || G.result) return false;
  if (G.mode === 'ai') return cur().turn === G.human;
  if (G.mode === 'corr') return cur().turn === G.mySide;
  return true;
};

function saveGame() {
  if (!G) return;
  if (G.mode === 'corr') { const all = store.get('corr', {}); all[G.id] = G; store.set('corr', all); }
  store.set('game', G);
}

async function startGame(opts) {
  const human = opts.color === 'random' ? (Math.random() < 0.5 ? 'w' : 'b') : (opts.color || 'w');
  G = {
    v: 1, id: randHex(12), mode: opts.mode, level: opts.level || 3, human, mySide: 'w',
    names: opts.names || null, moves: [], hashes: [], ranked: opts.mode === 'ai', result: null, reason: null,
    started: Date.now(), fen: E.START_FEN,
  };
  rebuild(); await syncHashes(); saveGame();
  showGame();
  board.setOrient(G.mode === 'ai' ? human : 'w');
  refresh();
  if (G.mode === 'ai' && human === 'b') aiMove();
}

async function applyMove(m, byHuman = true) {
  const s = cur();
  const san = E.toSAN(s, m);
  G.moves.push(E.toUCI(m));
  const ns = E.makeMove(s, m);
  S.push(ns); K.push(E.posKey(ns)); G.sans.push(san);
  click(m.captured ? 'cap' : 'move');
  await syncHashes();
  const st = E.gameStatus(ns, K);
  if (st.over) { G.result = st.result; G.reason = st.reason; }
  saveGame();
  refresh();
  if (st.over) return finish();
  if (G.mode === 'ai' && byHuman) aiMove();
  if (G.mode === 'corr' && byHuman) shareCorr(true);
}

async function aiMove() {
  if (!G || G.result || G.mode !== 'ai' || cur().turn === G.human) return;
  const gid = G.id, ply = G.moves.length;
  $('#thinking').hidden = false;
  const lv = LEVEL(G.level);
  const t0 = Date.now();
  const r = await think(E.toFEN(cur()), { ...lv.opts, history: K });
  const wait = Math.max(0, (G.level <= 2 ? 650 : 350) - (Date.now() - t0));
  await sleep(wait);
  $('#thinking').hidden = true;
  if (!G || G.id !== gid || G.moves.length !== ply || !r.uci) return;
  const m = E.moveFromUCI(cur(), r.uci);
  if (m) applyMove(m, false);
}

// ---------------------------------------------------------------- game UI
function capturedLine(color) {
  // pieces of `color` that have been captured
  const start = { p: 8, n: 2, b: 2, r: 2, q: 1 };
  const have = { p: 0, n: 0, b: 0, r: 0, q: 0 };
  for (const p of cur().board) if (p && E.colorOf(p) === color && p.toLowerCase() !== 'k') have[p.toLowerCase()]++;
  let s = '';
  for (const t of ['q', 'r', 'b', 'n', 'p']) for (let i = 0; i < Math.max(0, start[t] - have[t]); i++) s += `<i class="cap">${pieceSVG(t, color === 'w')}</i>`;
  return s;
}
function materialDiff(color) {
  const v = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
  let d = 0;
  for (const p of cur().board) if (p) d += (E.colorOf(p) === color ? 1 : -1) * v[p.toLowerCase()];
  return d;
}

function barHTML(color, isMe) {
  let name, sub, sg;
  if (G.mode === 'ai') {
    if (color === G.human) { name = ME ? ME.nym : 'You'; sub = `${stats.rating} · ${ME ? ME.fid.slice(0, 8) : ''}`; sg = sigil(ME && ME.fid); }
    else { const l = LEVEL(G.level); name = l.name; sub = `Machine · ${l.rating}`; sg = `<span class="lvnum">${l.id}</span>`; }
  } else if (G.mode === 'corr') {
    const nm = G.names || {};
    name = (color === 'w' ? nm.w : nm.b) || (color === 'w' ? 'White' : 'Black');
    sub = color === G.mySide ? 'You' : 'Opponent';
    sg = sigil(color === 'w' ? nm.wf : nm.bf);
  } else { name = color === 'w' ? 'White' : 'Black'; sub = 'Same device'; sg = pieceSVG('k', color === 'w'); }
  const diff = materialDiff(color);
  const capturedOpp = capturedLine(color === 'w' ? 'b' : 'w');
  return `<div class="sigil">${sg}</div><div><div class="pn">${esc(name)}</div><div class="ps">${esc(sub)}</div></div><div class="caps">${capturedOpp}${diff > 0 ? `<b>+${diff}</b>` : ''}</div>`;
}

function refresh() {
  if (!G) return;
  const s = cur();
  const bottom = board.orient;
  const top = bottom === 'w' ? 'b' : 'w';
  $('#oppBar').innerHTML = barHTML(top); $('#meBar').innerHTML = barHTML(bottom);
  $('#oppBar').classList.toggle('turn', !G.result && s.turn === top);
  $('#meBar').classList.toggle('turn', !G.result && s.turn === bottom);
  const lastU = G.moves[G.moves.length - 1];
  const last = lastU ? { from: E.sqIndex(lastU.slice(0, 2)), to: E.sqIndex(lastU.slice(2, 4)) } : null;
  board.set(s, { interactive: myTurn(), last });
  board.onMove = (m) => { if (myTurn()) applyMove(m, true); };

  // status
  const st = $('#status');
  st.classList.remove('alert');
  if (G.result) st.textContent = resultText();
  else if (E.inCheck(s)) { st.textContent = 'Check'; st.classList.add('alert'); }
  else if (G.mode === 'corr') st.textContent = myTurn() ? 'Your move. Then send the link.' : 'Waiting for their move. Send the link if you have not.';
  else if (G.mode === 'local') st.textContent = (s.turn === 'w' ? 'White' : 'Black') + ' to move';
  else st.textContent = myTurn() ? 'Your move' : '';
  if (G.mode === 'ai' && !G.ranked && !G.result) st.textContent += ' · unrated';

  $('#heightChip').textContent = '#' + G.moves.length;
  $('#hintBtn').hidden = G.mode !== 'ai';
  $('#undoBtn').hidden = G.mode === 'corr';
  $('#shareBtn').hidden = G.mode !== 'corr';
  $('#resignBtn').disabled = !!G.result;
  $('#hintBtn').disabled = !!G.result || !myTurn();
  $('#undoBtn').disabled = !G.moves.length || (G.mode === 'ai' && G.moves.length < (G.human === 'w' ? 1 : 2));
  renderChain();
}

function renderChain() {
  const c = $('#chain');
  let h = `<div class="block genesis"><div class="bh">#0 genesis</div><div class="bs">₿</div><div class="bx">${(G.hashes[0] || '').slice(0, 8)}</div></div>`;
  G.sans.forEach((san, i) => {
    const n = i + 1;
    const label = (i % 2 === 0 ? `${Math.floor(i / 2) + 1}.` : `${Math.floor(i / 2) + 1}…`);
    h += `<div class="block ${i % 2 ? 'b' : ''}"><div class="bh">#${n} ${label}</div><div class="bs">${esc(san)}</div><div class="bx">${(G.hashes[n] || '').slice(0, 8)}</div></div>`;
  });
  c.innerHTML = h;
  c.scrollLeft = c.scrollWidth;
}

function resultText() {
  if (!G.result) return '';
  const r = G.result;
  if (r === '1/2-1/2') return `Draw by ${G.reason}`;
  const winner = r === '1-0' ? 'White' : 'Black';
  return `${winner} wins by ${G.reason}`;
}

function humanScore() {
  if (G.result === '1/2-1/2') return 0.5;
  const humanWon = (G.result === '1-0' && G.human === 'w') || (G.result === '0-1' && G.human === 'b');
  return humanWon ? 1 : 0;
}

function pgn() {
  const d = new Date(G.started);
  const date = `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}`;
  let w = 'White', b = 'Black';
  if (G.mode === 'ai') { const me = ME ? ME.nym : 'Human'; const lv = LEVEL(G.level).name + ' (machine)'; w = G.human === 'w' ? me : lv; b = G.human === 'w' ? lv : me; }
  else if (G.mode === 'corr' && G.names) { w = G.names.w || w; b = G.names.b || b; }
  let body = '';
  G.sans.forEach((s, i) => { body += (i % 2 === 0 ? `${i / 2 + 1}. ` : '') + s + ' '; });
  const res = G.result || '*';
  return `[Event "Chestnut Tree"]\n[Site "${location.host || 'local'}"]\n[Date "${date}"]\n[White "${w}"]\n[Black "${b}"]\n[Result "${res}"]\n[ChainTip "${G.hashes[G.hashes.length - 1]}"]\n\n${body.trim()} ${res}\n`;
}

async function finish() {
  click('end');
  let deltaHTML = '';
  let canBroadcast = false;
  if (G.mode === 'ai' && !G.scored) {
    G.scored = true;
    if (G.ranked) {
      const sc = humanScore();
      const lv = LEVEL(G.level);
      const d = elo(stats.rating, lv.rating, sc, stats.games);
      stats.rating = Math.max(100, stats.rating + d); stats.games++;
      if (sc === 1) { stats.w++; if (!stats.beaten.includes(lv.id)) stats.beaten.push(lv.id); }
      else if (sc === 0.5) stats.d++; else stats.l++;
      G.delta = d;
      canBroadcast = true;
    } else stats.unrated++;
    saveStats(); saveGame();
  }
  if (G.mode === 'ai' && G.ranked) {
    canBroadcast = !G.broadcast;
    deltaHTML = `<p class="center">Rating <span class="delta ${G.delta >= 0 ? 'up' : 'down'}">${G.delta >= 0 ? '+' : ''}${G.delta}</span> &rarr; <b class="mono">${stats.rating}</b></p>`;
  } else if (G.mode === 'ai') deltaHTML = '<p class="note center">Unrated game. Undo or hints were used.</p>';

  let title = 'Draw';
  let icon = '½';
  if (G.result !== '1/2-1/2') {
    if (G.mode === 'ai') { const won = humanScore() === 1; title = won ? 'Block found. You win.' : 'Orphaned. You lose.'; icon = won ? '♚' + VS : '☠' + VS; }
    else { title = (G.result === '1-0' ? 'White' : 'Black') + ' wins'; icon = '♚' + VS; }
  }
  const sh = openSheet(`
    <div class="big-result">${icon}</div>
    <h2 class="center">${title}</h2>
    <p class="note center">${esc(resultText())} after ${G.moves.length} blocks.</p>
    ${deltaHTML}
    <div class="label">Chain tip</div>
    <div class="hashbox">${G.hashes[G.hashes.length - 1]}</div>
    <p class="note">This hash commits to every move in order. Change one move anywhere and the tip changes completely.</p>
    <div id="bcast"></div>
    <div class="row"><button class="cbtn" id="pgnX">Copy PGN</button><button class="cbtn" id="viewX">View board</button></div>
    <button class="cbtn primary" id="againX">${G.mode === 'ai' ? 'Rematch' : 'New game'}</button>`);
  $('#pgnX').onclick = () => copy(pgn(), 'PGN copied');
  $('#viewX').onclick = closeSheet;
  $('#againX').onclick = () => { closeSheet(); if (G.mode === 'ai') startGame({ mode: 'ai', level: G.level, color: G.human === 'w' ? 'b' : 'w' }); else showSetup(); };
  if (canBroadcast && G.mode === 'ai' && G.ranked) {
    const bc = $('#bcast', sh);
    if (settings.broadcast) broadcast(bc);
    else {
      bc.innerHTML = '<button class="cbtn" id="bcB">Broadcast to the Ledger</button><p class="pow">Optional. Signs this result with your key and mines a small proof of work stamp.</p>';
      $('#bcB').onclick = () => broadcast(bc);
    }
  }
}

// ---------------------------------------------------------------- ledger client
async function mine(msg, bits = 16, onProgress) {
  const need = Math.ceil(bits / 4);
  const zeros = '0'.repeat(need);
  for (let n = 0; ; n++) {
    const h = await sha256hex(msg + ':' + n);
    if (h.startsWith(zeros)) return { nonce: n, hash: h };
    if (onProgress && n % 500 === 0) onProgress(n);
  }
}

async function broadcast(el) {
  if (!ME) { el.innerHTML = '<p class="note">Create an identity under Keys first.</p>'; return; }
  const game = G;
  el.innerHTML = '<p class="pow" id="powS">Mining proof of work&hellip;</p>';
  const payload = {
    v: 1, app: 'chestnut-tree', gameId: game.id, level: game.level, color: game.human, moves: game.moves,
    resigned: game.reason === 'resignation', ts: Date.now(), nym: ME.nym, pub: { x: ME.pub.x, y: ME.pub.y },
  };
  const msg = JSON.stringify(payload);
  try {
    const t0 = performance.now();
    const pow = await mine(msg, 16, (n) => { const s = $('#powS'); if (s) s.textContent = `Mining proof of work… ${n.toLocaleString()} hashes`; });
    const sig = await signMsg(msg);
    const s = $('#powS'); if (s) s.textContent = `Stamp found: ${pow.hash.slice(0, 16)}… in ${Math.round(performance.now() - t0)} ms. Submitting…`;
    const r = await fetch(API, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ msg, sig, nonce: pow.nonce }) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error || `Ledger said ${r.status}`);
    game.broadcast = true; if (G === game) saveGame();
    el.innerHTML = `<p class="pow ok">Confirmed. Ledger rating ${j.rating} · rank #${j.rank} of ${j.total}.</p>`;
  } catch (e) {
    el.innerHTML = `<p class="pow bad">Not broadcast: ${esc(e.message || 'ledger unreachable')}. Your local rating still counts.</p>`;
  }
}

async function loadLedger() {
  const list = $('#ledgerList');
  list.innerHTML = '<div class="empty">Syncing with the ledger&hellip;</div>';
  $('#ledgerMe').innerHTML = ME ? `<div class="lrow me boxed"><div class="rk">you</div><div>${sigil(ME.fid, 28)}</div><div class="who"><b>${esc(ME.nym)}</b><span>${ME.fid.slice(0, 8)} · local</span></div><div class="rt">${stats.rating}<small>${stats.w}W ${stats.d}D ${stats.l}L</small></div></div>` : '';
  try {
    const r = await fetch(API, { headers: { accept: 'application/json' } });
    if (!r.ok) throw new Error();
    const j = await r.json();
    if (!j.players || !j.players.length) { list.innerHTML = '<div class="empty">The ledger is empty. Win a rated game and broadcast it to mine the first block.</div>'; return; }
    list.innerHTML = j.players.map((p, i) => `
      <div class="lrow ${ME && p.id === ME.fid.slice(0, 12) ? 'me' : ''}">
        <div class="rk ${i < 3 ? 'top' : ''}">${i + 1}</div>
        <div>${sigil(p.id + '0000', 28)}</div>
        <div class="who"><b>${esc(p.nym)}</b><span>${esc(p.id.slice(0, 8))} · best: ${esc(p.best ? LEVEL(p.best).name : 'none yet')}</span></div>
        <div class="rt">${p.rating}<small>${p.w}W ${p.d}D ${p.l}L</small></div>
      </div>`).join('');
  } catch {
    list.innerHTML = '<div class="empty">Ledger unreachable. It goes live once the site is deployed to Netlify with its function. Until then your stats stay on this device.</div>';
  }
}

// ---------------------------------------------------------------- correspondence
function corrLink() {
  const data = { v: 1, id: G.id, n: G.names || {}, m: G.moves.join(' ') };
  if (G.reason === 'resignation') data.r = G.result;
  return `${location.origin}${location.pathname}#c=${b64u.enc(JSON.stringify(data))}`;
}
async function shareCorr(auto = false) {
  const url = corrLink();
  const text = `Your move. Chestnut Tree, block #${G.moves.length}.`;
  if (navigator.share) {
    try { await navigator.share({ title: 'Chestnut Tree', text, url }); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  if (auto) {
    const sh = openSheet(`<h2>Send your move</h2><p class="note">The link holds the whole game. Send it any way you like: Signal, email, a note under a door.</p><div class="hashbox plain">${esc(url)}</div><button class="cbtn primary" id="cpL">Copy link</button><button class="cbtn ghost" id="clL">Later</button>`);
    $('#cpL', sh).onclick = () => { copy(url, 'Link copied'); closeSheet(); };
    $('#clL', sh).onclick = closeSheet;
  } else copy(url, 'Link copied');
}

async function openCorrFromHash() {
  const m = location.hash.match(/#c=([\w-]+)/);
  if (!m) return false;
  history.replaceState(null, '', location.pathname);
  let data;
  try { data = JSON.parse(b64u.dec(m[1])); } catch { toast('That game link is damaged'); return false; }
  if (!data || !data.id) return false;
  const moves = (data.m || '').split(' ').filter(Boolean);
  const chk = E.replay(moves);
  if (!chk) { toast('That game link contains an illegal move'); return false; }
  const all = store.get('corr', {});
  const existing = all[data.id];
  if (existing && existing.moves.length > moves.length) { G = existing; toast('You already have a newer version of this game'); }
  else {
    const names = Object.assign({}, existing ? existing.names : {}, data.n || {});
    // First time opening: you play the side to move. After that, keep your side.
    const mySide = existing ? existing.mySide : (moves.length % 2 === 0 ? 'w' : 'b');
    if (!existing && ME) { if (mySide === 'w') { names.w = names.w || ME.nym; names.wf = ME.fid; } else { names.b = names.b || ME.nym; names.bf = ME.fid; } }
    G = { v: 1, id: data.id, mode: 'corr', mySide, names, moves, hashes: [], result: null, reason: null, started: existing ? existing.started : Date.now(), fen: E.START_FEN };
  }
  rebuild(); await syncHashes();
  const st = E.gameStatus(cur(), K); if (st.over) { G.result = st.result; G.reason = st.reason; }
  if (data.r === '1-0' || data.r === '0-1') { G.result = data.r; G.reason = 'resignation'; }
  saveGame();
  showGame(); board.setOrient(G.mySide); refresh();
  if (G.result) finish();
  if (!G.result) toast(myTurn() ? 'Their move arrived. Your turn.' : 'Game loaded');
  return true;
}

// ---------------------------------------------------------------- setup UI
let setupMode = 'ai', setupLevel = store.get('lastLevel', 2), setupColor = 'w';

function renderLevels() {
  $('#levels').innerHTML = E.LEVELS.map((l) => `
    <button class="level ${l.id === setupLevel ? 'on' : ''}" data-l="${l.id}">
      <div class="lv">${l.id}</div>
      <div><div class="nm">${l.name}<small>${l.rating}</small></div><div class="bl">${l.blurb}</div></div>
      ${stats.beaten.includes(l.id) ? '<div class="badge">✓ beaten</div>' : ''}
    </button>`).join('');
  $$('#levels .level').forEach((b) => { b.onclick = () => { setupLevel = +b.dataset.l; store.set('lastLevel', setupLevel); renderLevels(); }; });
}

function renderCorrList() {
  const all = Object.values(store.get('corr', {})).sort((a, b) => b.started - a.started).slice(0, 8);
  if (!all.length) { $('#corrList').innerHTML = ''; return; }
  $('#corrList').innerHTML = '<div class="label">Your link games</div>' + all.map((g) => {
    const n = g.names || {};
    const turn = g.moves.length % 2 === 0 ? 'w' : 'b';
    const state = g.result ? 'Finished' : turn === g.mySide ? 'Your move' : 'Their move';
    return `<button class="lesson-card" data-id="${g.id}"><div class="num">#${g.moves.length}</div><div><div class="tt">${esc(n.w || 'White')} vs ${esc(n.b || 'Black')}</div><div class="tk">${state}</div></div></button>`;
  }).join('');
  $$('#corrList .lesson-card').forEach((b) => {
    b.onclick = async () => {
      G = store.get('corr', {})[b.dataset.id];
      rebuild(); await syncHashes(); saveGame(); showGame(); board.setOrient(G.mySide); refresh();
    };
  });
}

function showSetup() {
  $('#setup').hidden = false; $('#game').hidden = true;
  document.body.classList.remove('is-playing');
  const saved = store.get('game', null);
  $('#resumeBtn').hidden = !(saved && !saved.result);
  renderLevels(); renderCorrList();
  $('#heightChip').textContent = '#0';
}
function showGame() {
  $('#setup').hidden = true; $('#game').hidden = false;
  document.body.classList.add('is-playing');
  const top = $('#app').getBoundingClientRect().top + window.scrollY - 70;
  if (window.scrollY > top + 40 || window.scrollY < top - 400) window.scrollTo({ top: Math.max(0, top) });
}

$$('#modeSeg button').forEach((b) => {
  b.onclick = () => {
    setupMode = b.dataset.mode;
    $$('#modeSeg button').forEach((x) => x.classList.toggle('on', x === b));
    $('#setupAi').hidden = setupMode !== 'ai';
    $('#setupLocal').hidden = setupMode !== 'local';
    $('#setupCorr').hidden = setupMode !== 'corr';
    $('#startBtn').textContent = setupMode === 'corr' ? 'Create game, you play gold' : 'Start game';
  };
});
$$('#colorSeg button').forEach((b) => {
  b.onclick = () => { setupColor = b.dataset.color; $$('#colorSeg button').forEach((x) => x.classList.toggle('on', x === b)); };
});
$('#startBtn').onclick = () => {
  if (setupMode === 'corr') {
    const opp = $('#corrOpp').value.trim().slice(0, 20);
    startGame({ mode: 'corr', names: { w: ME ? ME.nym : 'White', wf: ME ? ME.fid : '', b: opp || '' } });
  } else startGame({ mode: setupMode, level: setupLevel, color: setupColor });
};
$('#resumeBtn').onclick = async () => {
  G = store.get('game', null); if (!G) return;
  rebuild(); await syncHashes(); showGame();
  board.setOrient(G.mode === 'ai' ? G.human : G.mode === 'corr' ? G.mySide : 'w'); refresh();
  if (G.mode === 'ai') aiMove();
};

// controls
$('#flipBtn').onclick = () => { board.flip(); refresh(); };
$('#menuBtn').onclick = () => {
  if (G && !G.result && G.moves.length && G.mode !== 'corr') {
    const sh = openSheet('<h2>Leave this game?</h2><p class="note">It stays saved and you can resume it from the menu, until you start another.</p><button class="cbtn primary" id="lv1">Go to menu</button><button class="cbtn ghost" id="lv2">Keep playing</button>');
    $('#lv1', sh).onclick = () => { closeSheet(); showSetup(); };
    $('#lv2', sh).onclick = closeSheet;
  } else showSetup();
};
$('#resignBtn').onclick = () => {
  if (!G || G.result) return;
  const sh = openSheet('<h2>Resign?</h2><p class="note">Sometimes the strongest move is knowing when the position is lost.</p><button class="cbtn danger" id="rs1">Resign</button><button class="cbtn ghost" id="rs2">Keep fighting</button>');
  $('#rs1', sh).onclick = () => {
    closeSheet();
    const loser = G.mode === 'ai' ? G.human : G.mode === 'corr' ? G.mySide : cur().turn;
    G.result = loser === 'w' ? '0-1' : '1-0'; G.reason = 'resignation';
    saveGame(); refresh(); finish();
    if (G.mode === 'corr') shareCorr(true);
  };
  $('#rs2', sh).onclick = closeSheet;
};
$('#undoBtn').onclick = async () => {
  if (!G || !G.moves.length) return;
  if (G.mode === 'ai') {
    G.ranked = false;
    const turnAt = (n) => (n % 2 === 0 ? 'w' : 'b');
    G.moves.pop();
    while (G.moves.length && turnAt(G.moves.length) !== G.human) G.moves.pop();
  } else G.moves.pop();
  G.result = null; G.reason = null;
  rebuild(); await syncHashes(); saveGame(); refresh();
};
$('#hintBtn').onclick = async () => {
  if (!myTurn()) return;
  G.ranked = false; saveGame();
  $('#thinking').hidden = false;
  const r = await think(E.toFEN(cur()), { ...LEVEL(4).opts, history: K });
  $('#thinking').hidden = true;
  if (!r.uci) return;
  refresh();
  board.hint = [E.sqIndex(r.uci.slice(0, 2)), E.sqIndex(r.uci.slice(2, 4))];
  board.set(cur(), { interactive: true, last: board.last, hint: board.hint });
  toast('The machine suggests ' + E.toSAN(cur(), E.moveFromUCI(cur(), r.uci)));
};
$('#shareBtn').onclick = () => shareCorr(false);
$('#pgnBtn').onclick = () => copy(pgn(), 'PGN copied');

// ---------------------------------------------------------------- Learn
const progress = store.get('learn', {});
const saveProgress = () => store.set('learn', progress);
let lessonBoard = null;

function renderLearnIndex() {
  $('#lesson').hidden = true; $('#learnIndex').hidden = false;
  let n = 0;
  let h = '<h1 class="ct-h1">The Academy</h1><p class="note">Fifteen lessons from Genesis to Sovereign. Each one pairs a chess principle with the game theory underneath it and the real world strategy it mirrors.</p>';
  for (const t of TIERS) {
    const ls = LESSONS.filter((l) => l.tier === t.id);
    const done = ls.filter((l) => progress[l.id]).length;
    h += `<div class="tier"><div class="tier-head"><div class="tier-name">${t.name}</div><div class="tier-prog">${done}/${ls.length}</div></div><div class="tier-sub">${t.sub}</div><div class="bar"><i data-w="${(done / ls.length) * 100}"></i></div>`;
    for (const l of ls) {
      n++;
      h += `<button class="lesson-card ${progress[l.id] ? 'done' : ''}" data-id="${l.id}"><div class="num">${String(n).padStart(2, '0')}</div><div><div class="tt">${esc(l.title)}${l.puzzle ? '<span class="pz">PUZZLE</span>' : ''}</div><div class="tk">${esc(l.takeaway)}</div></div><div class="ck">${progress[l.id] ? '✓' : ''}</div></button>`;
    }
    h += '</div>';
  }
  h += '<h2 class="ct-h2">The Library</h2><div class="lib">' + PRINCIPLES.map(([a, b]) => `<div><b>${esc(a)}</b><span>${esc(b)}</span></div>`).join('') + '</div>';
  h += '<p class="note spaced">Ready to test it? The machine has five levels. Start with the Outer Party, and do not move up until you beat it twice in a row.</p>';
  $('#learnIndex').innerHTML = h;
  $$('#learnIndex .bar i').forEach((i) => { i.style.width = i.dataset.w + '%'; });
  $$('#learnIndex .lesson-card').forEach((b) => { b.onclick = () => openLesson(b.dataset.id); });
}

function openLesson(id) {
  const idx = LESSONS.findIndex((l) => l.id === id);
  const l = LESSONS[idx];
  const tier = TIERS.find((t) => t.id === l.tier);
  const next = LESSONS[idx + 1];
  $('#learnIndex').hidden = true;
  const el = $('#lesson'); el.hidden = false;
  el.innerHTML = `
    <div class="lesson">
      <div class="lesson-top"><button class="back" id="lbk">&larr; Academy</button><div class="lesson-tier">${tier.name} · ${String(idx + 1).padStart(2, '0')}</div></div>
      <h2>${esc(l.title)}</h2>
      <div id="lboard"></div>
      <div class="gap"></div>
      ${l.chess.map((p) => `<p>${esc(p)}</p>`).join('')}
      <div class="lens gt"><div class="lk">Game theory</div><h3>${esc(l.theory.title)}</h3><p>${esc(l.theory.text)}</p></div>
      <div class="lens rw"><div class="lk">Real world</div><h3>${esc(l.world.title)}</h3><p>${esc(l.world.text)}</p></div>
      ${l.puzzle ? `<div class="puzzle"><div class="pz-k">Puzzle · ${E.parseFEN(l.puzzle.fen).turn === 'w' ? 'White' : 'Black'} to move</div><div class="pq">${esc(l.puzzle.prompt)}</div><div id="pboard"></div><div class="pr" id="pres"></div><div class="row"><button class="cbtn ghost" id="preset">Reset</button><button class="cbtn ghost" id="preveal">Reveal</button></div></div>` : ''}
      <div class="takeaway">${esc(l.takeaway)}</div>
      ${next ? `<button class="cbtn primary" id="lnext">Next: ${esc(next.title)}</button>` : '<button class="cbtn primary" id="lplay">Put it into practice</button>'}
    </div>`;
  { const t = $('#app').getBoundingClientRect().top + window.scrollY - 70; window.scrollTo({ top: Math.max(0, t) }); }
  $('#lbk').onclick = renderLearnIndex;
  if (next) $('#lnext').onclick = () => openLesson(next.id);
  else $('#lplay').onclick = () => switchView('play');

  lessonBoard = Board($('#lboard'), { mini: true });
  lessonBoard.set(E.parseFEN(l.fen), { hl: l.highlight });

  if (!l.puzzle) { progress[l.id] = true; saveProgress(); return; }
  const pb = Board($('#pboard'), { mini: true });
  const pz = l.puzzle;
  const reset = () => { $('#pres').textContent = ''; $('#pres').className = 'pr'; pb.setOrient(E.parseFEN(pz.fen).turn); pb.set(E.parseFEN(pz.fen), { interactive: true }); };
  const solved = (m) => {
    const s = E.parseFEN(pz.fen);
    pb.set(E.makeMove(s, m), { last: m });
    $('#pres').className = 'pr ok';
    $('#pres').innerHTML = `<b>${esc(E.toSAN(s, m))}</b> ✓ ${esc(pz.explain)}`;
    progress[l.id] = true; saveProgress(); click('end');
  };
  pb.onMove = (m) => {
    if (pz.solution.includes(E.toUCI(m))) solved(m);
    else {
      pb.shake(); click('cap');
      $('#pres').className = 'pr no';
      $('#pres').textContent = 'Not that one. Look at checks, captures and threats first.';
      pb.set(E.parseFEN(pz.fen), { interactive: true });
    }
  };
  $('#preset').onclick = reset;
  $('#preveal').onclick = () => { const s = E.parseFEN(pz.fen); solved(E.moveFromUCI(s, pz.solution[0])); };
  reset();
}

// ---------------------------------------------------------------- You / Keys
function renderYou() {
  const p = $('#youPanel');
  if (!ME) { p.innerHTML = '<div class="empty">Generating keys&hellip;</div>'; return; }
  const winRate = stats.games ? Math.round((stats.w / stats.games) * 100) : 0;
  p.innerHTML = `
    <h1 class="ct-h1">Your keys</h1>
    <div class="id-card">
      <div class="id-top"><div class="id-sigil">${sigil(ME.fid, 64)}</div><div><div class="id-nym">${esc(ME.nym)}</div><div class="id-fp">${ME.fid.match(/.{4}/g).join(' ')}</div></div></div>
      <div class="stats">
        <div class="stat"><b>${stats.rating}</b><span>Rating</span></div>
        <div class="stat"><b>${stats.games}</b><span>Rated</span></div>
        <div class="stat"><b>${winRate}%</b><span>Wins</span></div>
        <div class="stat"><b>${stats.beaten.length}/5</b><span>Beaten</span></div>
      </div>
    </div>
    <label class="label" for="nymIn">Nickname</label>
    <div class="row"><input class="input" id="nymIn" maxlength="20" value="${esc(ME.nym)}"><button class="cbtn nymsave" id="nymSave">Save</button></div>
    <div class="toggle"><div class="tx"><b>Broadcast rated results</b><span>Automatically sign and send rated wins, draws and losses to the Ledger. Off means everything stays on this device.</span></div><button class="switch ${settings.broadcast ? 'on' : ''}" id="tgB" aria-label="Broadcast"></button></div>
    <div class="toggle"><div class="tx"><b>Sound</b><span>Soft clicks on moves.</span></div><button class="switch ${settings.sound ? 'on' : ''}" id="tgS" aria-label="Sound"></button></div>
    <div class="label">Board</div>
    <div class="seg small" id="themeSeg">
      <button data-t="orange" class="${settings.theme === 'orange' ? 'on' : ''}">Stone</button>
      <button data-t="cold" class="${settings.theme === 'cold' ? 'on' : ''}">Steel</button>
      <button data-t="mono" class="${settings.theme === 'mono' ? 'on' : ''}">Ink</button>
    </div>
    <h2 class="ct-h2">Self custody</h2>
    <p class="note">Your identity is an ECDSA key pair generated on this device. The private key never leaves it. Lose it and your Ledger history is gone, the same as an unbacked seed.</p>
    <div class="row"><button class="cbtn" id="bkB">Back up key</button><button class="cbtn" id="imB">Restore key</button></div>
    <button class="cbtn danger" id="burnB">Burn this identity</button>
    <h2 class="ct-h2">What leaves your device</h2>
    <ul class="privacy">
      <li>Nothing, unless you broadcast a result.</li>
      <li>A broadcast sends your nickname, public key, the moves of that one game and a signature. No email, no name, no device ID.</li>
      <li>The server replays the moves, stores your rating and a hash of the game ID to stop replays. It keeps no move history and sets no cookies.</li>
      <li>Link games travel inside the link. No server sees them at all.</li>
      <li>No analytics, no trackers, no third party fonts or scripts. View source and check.</li>
    </ul>
    <p class="note">Netlify, like any host, may keep standard access logs. If that matters to you, use Tor or a VPN.</p>
`;
  $('#nymSave').onclick = () => {
    const v = $('#nymIn').value.trim().replace(/[^\w\- .]/g, '').slice(0, 20);
    if (v.length < 3) return toast('Three characters minimum');
    ME.nym = v; store.set('identity', ME); toast('Nickname saved'); renderYou();
  };
  $('#tgB').onclick = () => { settings.broadcast = !settings.broadcast; saveSettings(); renderYou(); };
  $('#tgS').onclick = () => { settings.sound = !settings.sound; saveSettings(); renderYou(); };
  $$('#themeSeg button').forEach((b) => { b.onclick = () => { settings.theme = b.dataset.t; saveSettings(); document.documentElement.dataset.theme = settings.theme; renderYou(); }; });
  $('#bkB').onclick = () => {
    const blob = JSON.stringify({ app: 'chestnut-tree', v: 1, nym: ME.nym, key: ME.priv });
    const sh = openSheet(`<h2>Back up your key</h2><p class="note">Anyone with this text can play as you. Store it like a seed phrase: offline, private.</p><textarea class="input" readonly id="bkT">${esc(blob)}</textarea><div class="row"><button class="cbtn" id="bkC">Copy</button><button class="cbtn" id="bkD">Download</button></div><button class="cbtn ghost" id="bkX">Done</button>`);
    $('#bkC', sh).onclick = () => copy(blob, 'Key copied. Store it safely.');
    $('#bkD', sh).onclick = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([blob], { type: 'application/json' })); a.download = `chestnut-tree-key-${ME.fid.slice(0, 8)}.json`; a.click(); };
    $('#bkX', sh).onclick = closeSheet;
  };
  $('#imB').onclick = () => {
    const sh = openSheet('<h2>Restore a key</h2><p class="note">Paste a backup. This replaces the identity on this device.</p><textarea class="input" id="imT" placeholder="{&quot;app&quot;:&quot;chestnut-tree&quot;, ...}"></textarea><button class="cbtn primary" id="imGo">Restore</button><button class="cbtn ghost" id="imX">Cancel</button>');
    $('#imX', sh).onclick = closeSheet;
    $('#imGo', sh).onclick = async () => {
      try {
        const j = JSON.parse($('#imT').value);
        if (!j.key || !j.key.d || !j.key.x) throw new Error();
        await crypto.subtle.importKey('jwk', { ...j.key, ext: true }, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
        ME = await finishIdentity(j.key, j.nym);
        closeSheet(); toast('Identity restored'); renderYou();
      } catch { toast('That is not a valid key backup'); }
    };
  };
  $('#burnB').onclick = () => {
    const sh = openSheet('<h2>Burn this identity?</h2><p class="note">The key is deleted from this device and a fresh one is created. Your Ledger entry stays, but nobody can ever sign for it again unless you have a backup.</p><button class="cbtn danger" id="bu1">Burn it</button><button class="cbtn ghost" id="bu2">Cancel</button>');
    $('#bu2', sh).onclick = closeSheet;
    $('#bu1', sh).onclick = async () => {
      store.del('identity'); ME = await createIdentity();
      Object.assign(stats, { rating: 800, games: 0, w: 0, d: 0, l: 0, beaten: [], unrated: 0 }); saveStats();
      closeSheet(); toast('Burned. New keys generated.'); renderYou();
    };
  };
}

// ---------------------------------------------------------------- navigation
function switchView(v) {
  $$('.view').forEach((x) => x.classList.toggle('active', x.id === 'view-' + v));
  $$('.ct-tab').forEach((x) => x.classList.toggle('on', x.dataset.view === v));
  if (v === 'learn' && $('#lesson').hidden) renderLearnIndex();
  if (v === 'ledger') loadLedger();
  if (v === 'you') renderYou();
  if (v === 'play' && $('#game').hidden) showSetup();
  document.body.classList.toggle('is-playing', v === 'play' && !$('#game').hidden);
  const top = $('#app').getBoundingClientRect().top + window.scrollY - 70;
  if (window.scrollY > top) window.scrollTo({ top: Math.max(0, top) });
}
$$('.ct-tab').forEach((t) => { t.onclick = () => switchView(t.dataset.view); });
$('#ledgerRefresh').onclick = loadLedger;
window.addEventListener('hashchange', openCorrFromHash);

// ---------------------------------------------------------------- boot
(async function boot() {
  if (!ME) ME = await createIdentity();
  showSetup();
  const opened = await openCorrFromHash();
  if (!opened) {
    const saved = store.get('game', null);
    if (saved && !saved.result && saved.moves.length) $('#resumeBtn').hidden = false;
  }
})();

// ---------------------------------------------------------------- Golden Country proof
(function proof() {
  const GC = window.GC || {};
  if (GC.watchRequests) {
    GC.watchRequests((st) => {
      $('#proof-count').textContent = st.other;
      $('#proof-big').textContent = st.other === 0 ? 'nothing elsewhere' : st.other + ' requests elsewhere. That should never happen';
      $('#proof').classList.toggle('is-breached', st.other > 0);
    });
  }
  $('#proof').addEventListener('click', () => $('.proof').scrollIntoView({ behavior: GC.reducedMotion && GC.reducedMotion() ? 'auto' : 'smooth' }));
  const out = $('#csp');
  const meta = document.querySelector('meta[http-equiv="Content-Security-Policy"]');
  if (out && meta) {
    const rules = meta.content.split(';').map((r) => r.trim()).filter(Boolean);
    rules.forEach((rule, i) => {
      const parts = rule.split(/\s+/);
      const k = document.createElement('span'); k.className = 'k'; k.textContent = parts.shift();
      out.appendChild(k);
      out.appendChild(document.createTextNode(' ' + parts.join(' ') + (i < rules.length - 1 ? ';\n' : '')));
    });
  }
})();
