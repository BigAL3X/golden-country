/*
  Record: OpenTimestamps, written small enough to read.

  OpenTimestamps is a free, open standard for proving that some data existed by a
  certain time. A proof is a short list of steps: start from your file's fingerprint,
  add some bytes, hash, add more bytes, hash again, and so on. Follow the steps and you
  arrive at a value written into a Bitcoin block. Nobody can fake that without
  rewriting Bitcoin.

  This file can:
    read and write standard .ots proof files
    stamp a fingerprint with the public calendars
    upgrade a pending proof once Bitcoin has confirmed it
    verify a finished proof against a Bitcoin block header

  It talks only to the hosts listed in CALENDARS and EXPLORERS, and the page's
  Content Security Policy enforces the same list. It never sends your file.
  It sends a fingerprint of a fingerprint, mixed with random bytes, so the calendar
  cannot even tell which file it was.

  Works in the browser and in Node (for the tests in /scripts/record-tests).
*/
(function (root) {
  "use strict";

  /* ---------- Who we talk to ---------- */

  // Where new stamps are sent. Each one answers with a pending proof.
  var CALENDARS = [
    "https://a.pool.opentimestamps.org",
    "https://b.pool.opentimestamps.org",
    "https://a.pool.eternitywall.com"
  ];

  // Where pending proofs are finished. These are the names the calendars write
  // into the proofs they hand out. Any other name in a proof is never contacted.
  var UPGRADE_HOSTS = [
    "https://alice.btc.calendar.opentimestamps.org",
    "https://bob.btc.calendar.opentimestamps.org",
    "https://finney.calendar.eternitywall.com"
  ];

  // Where Bitcoin block headers come from, when checking. Two, in case one is down.
  var EXPLORERS = [
    "https://mempool.space/api",
    "https://blockstream.info/api"
  ];

  /* ---------- Bytes ---------- */

  var subtle = (root.crypto && root.crypto.subtle) ||
    (typeof require === "function" ? require("crypto").webcrypto.subtle : null);

  function utf8(s) { return new TextEncoder().encode(s); }
  function hex(b) {
    var s = "";
    for (var i = 0; i < b.length; i++) s += (b[i] < 16 ? "0" : "") + b[i].toString(16);
    return s;
  }
  function fromHex(h) {
    if (h.length % 2 || /[^0-9a-f]/i.test(h)) throw new Error("Not hex");
    var out = new Uint8Array(h.length / 2);
    for (var i = 0; i < out.length; i++) out[i] = parseInt(h.substr(i * 2, 2), 16);
    return out;
  }
  function concat(a, b) {
    var out = new Uint8Array(a.length + b.length);
    out.set(a); out.set(b, a.length);
    return out;
  }
  function same(a, b) {
    if (a.length !== b.length) return false;
    for (var i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
    return true;
  }
  function compare(a, b) {
    var n = Math.min(a.length, b.length);
    for (var i = 0; i < n; i++) if (a[i] !== b[i]) return a[i] - b[i];
    return a.length - b.length;
  }
  async function sha256(b) { return new Uint8Array(await subtle.digest("SHA-256", b)); }
  async function sha1(b) { return new Uint8Array(await subtle.digest("SHA-1", b)); }

  // RIPEMD-160. Browsers do not ship it, and older proofs use it, so here it is.
  var RL = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 7, 4, 13, 1, 10, 6, 15, 3, 12, 0, 9, 5, 2, 14, 11, 8,
    3, 10, 14, 4, 9, 15, 8, 1, 2, 7, 0, 6, 13, 11, 5, 12, 1, 9, 11, 10, 0, 8, 12, 4, 13, 3, 7, 15, 14, 5, 6, 2,
    4, 0, 5, 9, 7, 12, 2, 10, 14, 1, 3, 8, 11, 6, 15, 13];
  var RR = [5, 14, 7, 0, 9, 2, 11, 4, 13, 6, 15, 8, 1, 10, 3, 12, 6, 11, 3, 7, 0, 13, 5, 10, 14, 15, 8, 12, 4, 9, 1, 2,
    15, 5, 1, 3, 7, 14, 6, 9, 11, 8, 12, 2, 10, 0, 4, 13, 8, 6, 4, 1, 3, 11, 15, 0, 5, 12, 2, 13, 9, 7, 10, 14,
    12, 15, 10, 4, 1, 5, 8, 7, 6, 2, 13, 14, 0, 3, 9, 11];
  var SL = [11, 14, 15, 12, 5, 8, 7, 9, 11, 13, 14, 15, 6, 7, 9, 8, 7, 6, 8, 13, 11, 9, 7, 15, 7, 12, 15, 9, 11, 7, 13, 12,
    11, 13, 6, 7, 14, 9, 13, 15, 14, 8, 13, 6, 5, 12, 7, 5, 11, 12, 14, 15, 14, 15, 9, 8, 9, 14, 5, 6, 8, 6, 5, 12,
    9, 15, 5, 11, 6, 8, 13, 12, 5, 12, 13, 14, 11, 8, 5, 6];
  var SR = [8, 9, 9, 11, 13, 15, 15, 5, 7, 7, 8, 11, 14, 14, 12, 6, 9, 13, 15, 7, 12, 8, 9, 11, 7, 7, 12, 7, 6, 15, 13, 11,
    9, 7, 15, 11, 8, 6, 6, 14, 12, 13, 5, 14, 13, 13, 7, 5, 15, 5, 8, 11, 14, 14, 6, 14, 6, 9, 12, 9, 12, 5, 15, 8,
    8, 5, 12, 9, 12, 5, 14, 6, 8, 13, 6, 5, 15, 13, 11, 11];
  var KL = [0x00000000, 0x5a827999, 0x6ed9eba1, 0x8f1bbcdc, 0xa953fd4e];
  var KR = [0x50a28be6, 0x5c4dd124, 0x6d703ef3, 0x7a6d76e9, 0x00000000];
  function rf(j, x, y, z) {
    if (j < 16) return x ^ y ^ z;
    if (j < 32) return (x & y) | (~x & z);
    if (j < 48) return (x | ~y) ^ z;
    if (j < 64) return (x & z) | (y & ~z);
    return x ^ (y | ~z);
  }
  function rotl(x, n) { return (x << n) | (x >>> (32 - n)); }
  function ripemd160(msg) {
    var len = msg.length;
    var total = Math.ceil((len + 9) / 64) * 64;
    var m = new Uint8Array(total);
    m.set(msg);
    m[len] = 0x80;
    var bits = len * 8;
    for (var i = 0; i < 8; i++) { m[total - 8 + i] = bits % 256; bits = Math.floor(bits / 256); }
    var h0 = 0x67452301, h1 = 0xefcdab89, h2 = 0x98badcfe, h3 = 0x10325476, h4 = 0xc3d2e1f0;
    var X = new Array(16);
    for (var off = 0; off < total; off += 64) {
      for (var k = 0; k < 16; k++) {
        var p = off + k * 4;
        X[k] = m[p] | m[p + 1] << 8 | m[p + 2] << 16 | m[p + 3] << 24;
      }
      var al = h0, bl = h1, cl = h2, dl = h3, el = h4;
      var ar = h0, br = h1, cr = h2, dr = h3, er = h4;
      for (var j = 0; j < 80; j++) {
        var r = j >> 4;
        var t = (rotl((al + rf(j, bl, cl, dl) + X[RL[j]] + KL[r]) | 0, SL[j]) + el) | 0;
        al = el; el = dl; dl = rotl(cl, 10); cl = bl; bl = t;
        t = (rotl((ar + rf(79 - j, br, cr, dr) + X[RR[j]] + KR[r]) | 0, SR[j]) + er) | 0;
        ar = er; er = dr; dr = rotl(cr, 10); cr = br; br = t;
      }
      var tt = (h1 + cl + dr) | 0;
      h1 = (h2 + dl + er) | 0;
      h2 = (h3 + el + ar) | 0;
      h3 = (h4 + al + br) | 0;
      h4 = (h0 + bl + cr) | 0;
      h0 = tt;
    }
    var out = new Uint8Array(20);
    [h0, h1, h2, h3, h4].forEach(function (h, i) {
      out[i * 4] = h & 255; out[i * 4 + 1] = (h >>> 8) & 255; out[i * 4 + 2] = (h >>> 16) & 255; out[i * 4 + 3] = (h >>> 24) & 255;
    });
    return out;
  }

  /* ---------- The file format ---------- */

  // Every .ots file starts with these 31 bytes.
  var MAGIC = concat(concat(new Uint8Array([0]), utf8("OpenTimestamps")),
    concat(concat(new Uint8Array([0, 0]), utf8("Proof")),
      new Uint8Array([0, 0xbf, 0x89, 0xe2, 0xe8, 0x84, 0xe8, 0x92, 0x94])));

  // Operations. Unary ones transform the message. Binary ones take an argument.
  var OPS = {
    0x08: { name: "sha256", len: 32 },
    0x02: { name: "sha1", len: 20 },
    0x03: { name: "ripemd160", len: 20 },
    0x67: { name: "keccak256", len: 32 },
    0xf0: { name: "append", arg: true },
    0xf1: { name: "prepend", arg: true },
    0xf2: { name: "reverse" },
    0xf3: { name: "hexlify" }
  };

  // Attestations: the end of a path. Pending means "ask this calendar later".
  var TAG_PENDING = "83dfe30d2ef90c8e";
  var TAG_BITCOIN = "0588960d73d71901";
  var TAG_LITECOIN = "06869a0d73d71b45";

  function Reader(bytes) { this.b = bytes; this.i = 0; }
  Reader.prototype.byte = function () {
    if (this.i >= this.b.length) throw new Error("The proof ends too early");
    return this.b[this.i++];
  };
  Reader.prototype.bytes = function (n) {
    if (this.i + n > this.b.length) throw new Error("The proof ends too early");
    var out = this.b.slice(this.i, this.i + n);
    this.i += n;
    return out;
  };
  Reader.prototype.varuint = function () {
    var value = 0, shift = 0, b;
    do {
      b = this.byte();
      value += (b & 0x7f) * Math.pow(2, shift);
      shift += 7;
      if (shift > 49) throw new Error("A number in the proof is too large");
    } while (b & 0x80);
    return value;
  };
  Reader.prototype.varbytes = function (max) {
    var n = this.varuint();
    if (n > max) throw new Error("A field in the proof is too long");
    return this.bytes(n);
  };
  Reader.prototype.done = function () { return this.i >= this.b.length; };

  function Writer() { this.parts = []; this.n = 0; }
  Writer.prototype.byte = function (b) { this.parts.push(new Uint8Array([b])); this.n++; };
  Writer.prototype.bytes = function (b) { this.parts.push(b); this.n += b.length; };
  Writer.prototype.varuint = function (v) {
    var out = [];
    do {
      var b = v % 128;
      v = Math.floor(v / 128);
      out.push(v > 0 ? b | 0x80 : b);
    } while (v > 0);
    this.bytes(new Uint8Array(out));
  };
  Writer.prototype.varbytes = function (b) { this.varuint(b.length); this.bytes(b); };
  Writer.prototype.out = function () {
    var out = new Uint8Array(this.n), at = 0;
    this.parts.forEach(function (p) { out.set(p, at); at += p.length; });
    return out;
  };

  /*
    A timestamp is a tree.
      node.atts   attestations that end here
      node.ops    [{ op: { tag, arg }, next: node }], each a branch onwards
    The message at each node is worked out later, by walk().
  */
  function node() { return { atts: [], ops: [] }; }

  function readAtt(r) {
    var tag = hex(r.bytes(8));
    var payload = r.varbytes(8192);
    var p = new Reader(payload);
    if (tag === TAG_PENDING) return { kind: "pending", uri: new TextDecoder().decode(p.varbytes(1000)) };
    if (tag === TAG_BITCOIN) return { kind: "bitcoin", height: p.varuint() };
    if (tag === TAG_LITECOIN) return { kind: "litecoin", height: p.varuint() };
    return { kind: "unknown", tag: tag, payload: payload };
  }

  function readItem(r, tag, n) {
    if (tag === 0x00) { n.atts.push(readAtt(r)); return; }
    var def = OPS[tag];
    if (!def) throw new Error("The proof uses a step this tool does not know (0x" + tag.toString(16) + ")");
    var op = { tag: tag, arg: def.arg ? r.varbytes(4096) : null };
    n.ops.push({ op: op, next: readTimestamp(r) });
  }

  function readTimestamp(r) {
    var n = node();
    for (;;) {
      var tag = r.byte();
      if (tag === 0xff) { readItem(r, r.byte(), n); }
      else { readItem(r, tag, n); return n; }
    }
  }

  function attBytes(a) {
    var w = new Writer(), p = new Writer();
    if (a.kind === "pending") { w.bytes(fromHex(TAG_PENDING)); p.varbytes(utf8(a.uri)); }
    else if (a.kind === "bitcoin") { w.bytes(fromHex(TAG_BITCOIN)); p.varuint(a.height); }
    else if (a.kind === "litecoin") { w.bytes(fromHex(TAG_LITECOIN)); p.varuint(a.height); }
    else { w.bytes(fromHex(a.tag)); p.bytes(a.payload); }
    w.varbytes(p.out());
    return w.out();
  }
  function opBytes(op) {
    var w = new Writer();
    w.byte(op.tag);
    if (OPS[op.tag].arg) w.varbytes(op.arg);
    return w.out();
  }

  function writeTimestamp(w, n) {
    var items = [];
    n.atts.map(attBytes).sort(compare).forEach(function (b) { items.push({ att: b }); });
    n.ops.slice().sort(function (x, y) { return compare(opBytes(x.op), opBytes(y.op)); })
      .forEach(function (o) { items.push({ op: o }); });
    if (!items.length) throw new Error("Empty timestamp");
    items.forEach(function (it, i) {
      if (i < items.length - 1) w.byte(0xff);
      if (it.att) { w.byte(0x00); w.bytes(it.att); }
      else { w.bytes(opBytes(it.op.op)); writeTimestamp(w, it.op.next); }
    });
  }

  /* A detached proof: which hash was taken of the file, the hash itself, the tree. */

  function parse(bytes) {
    var r = new Reader(bytes);
    if (!same(r.bytes(MAGIC.length), MAGIC)) throw new Error("This is not an OpenTimestamps proof");
    var version = r.varuint();
    if (version !== 1) throw new Error("This proof uses a newer format (version " + version + ")");
    var tag = r.byte();
    var def = OPS[tag];
    if (!def || def.arg || !def.len) throw new Error("This proof uses an unknown file hash");
    var digest = r.bytes(def.len);
    var ts = readTimestamp(r);
    if (!r.done()) throw new Error("The proof has extra bytes at the end");
    return { hashTag: tag, hashName: def.name, digest: digest, timestamp: ts };
  }

  function serialize(proof) {
    var w = new Writer();
    w.bytes(MAGIC);
    w.varuint(1);
    w.byte(proof.hashTag);
    w.bytes(proof.digest);
    writeTimestamp(w, proof.timestamp);
    return w.out();
  }

  // Calendars answer with a bare timestamp, without the file header.
  function parseTimestamp(bytes) {
    var r = new Reader(bytes);
    var ts = readTimestamp(r);
    if (!r.done()) throw new Error("The calendar's answer has extra bytes");
    return ts;
  }

  /* ---------- Following the steps ---------- */

  async function apply(op, msg) {
    switch (op.tag) {
      case 0x08: return sha256(msg);
      case 0x02: return sha1(msg);
      case 0x03: return ripemd160(msg);
      case 0xf0: return concat(msg, op.arg);
      case 0xf1: return concat(op.arg, msg);
      case 0xf2: return msg.slice().reverse();
      case 0xf3: return utf8(hex(msg));
      default: throw new Error("This proof uses " + OPS[op.tag].name + ", which this tool cannot check yet");
    }
  }

  // Visit every node with the message it holds. visit(node, msg) may be async.
  async function walk(n, msg, visit) {
    await visit(n, msg);
    for (var i = 0; i < n.ops.length; i++) {
      var next = await apply(n.ops[i].op, msg);
      if (next.length > 4096) throw new Error("A step in the proof makes too large a message");
      await walk(n.ops[i].next, next, visit);
    }
  }

  // Fold tree b into tree a. Both must start from the same message.
  function merge(a, b) {
    b.atts.forEach(function (att) {
      var key = hex(attBytes(att));
      if (!a.atts.some(function (x) { return hex(attBytes(x)) === key; })) a.atts.push(att);
    });
    b.ops.forEach(function (bo) {
      var key = hex(opBytes(bo.op));
      var match = a.ops.find(function (ao) { return hex(opBytes(ao.op)) === key; });
      if (match) merge(match.next, bo.next);
      else a.ops.push(bo);
    });
  }

  function hasBitcoin(n) {
    if (n.atts.some(function (a) { return a.kind === "bitcoin"; })) return true;
    return n.ops.some(function (o) { return hasBitcoin(o.next); });
  }

  // A plain summary: what is pending, what is in Bitcoin.
  async function summary(proof) {
    var out = { pending: [], bitcoin: [], other: [] };
    await walk(proof.timestamp, proof.digest, function (n, msg) {
      n.atts.forEach(function (a) {
        if (a.kind === "pending") out.pending.push({ uri: a.uri, msg: msg });
        else if (a.kind === "bitcoin") out.bitcoin.push({ height: a.height, msg: msg });
        else out.other.push(a);
      });
    });
    out.bitcoin.sort(function (x, y) { return x.height - y.height; });
    out.complete = out.bitcoin.length > 0;
    return out;
  }

  /* ---------- Talking to the calendars ---------- */

  function withTimeout(ms) {
    var c = new AbortController();
    var t = setTimeout(function () { c.abort(); }, ms);
    return { signal: c.signal, done: function () { clearTimeout(t); } };
  }

  async function getBytes(url, init, ms) {
    var t = withTimeout(ms || 12000);
    try {
      var res = await fetch(url, Object.assign({ signal: t.signal, cache: "no-store", credentials: "omit", referrerPolicy: "no-referrer" }, init || {}));
      if (!res.ok) return { status: res.status };
      return { status: res.status, bytes: new Uint8Array(await res.arrayBuffer()) };
    } finally { t.done(); }
  }

  /*
    Stamp a 32-byte SHA-256 fingerprint.
    1. Add 16 random bytes and hash again. Now the calendars learn nothing about the file.
    2. Send that to every calendar at once. Each answers with a path to a pending attestation.
    3. Merge the answers into one proof. One answer is enough. More is sturdier.
    Returns { proof, ok: [calendar urls that answered], failed: [...] }.
  */
  async function stamp(digest, onEach) {
    if (digest.length !== 32) throw new Error("Expected a 32-byte SHA-256 fingerprint");
    var nonce = new Uint8Array(16);
    (root.crypto || require("crypto").webcrypto).getRandomValues(nonce);
    var rootNode = node();
    var afterNonce = node();
    var commitNode = node();
    rootNode.ops.push({ op: { tag: 0xf0, arg: nonce }, next: afterNonce });
    afterNonce.ops.push({ op: { tag: 0x08, arg: null }, next: commitNode });
    var commitment = await sha256(concat(digest, nonce));

    var ok = [], failed = [];
    await Promise.all(CALENDARS.map(async function (cal) {
      try {
        var r = await getBytes(cal + "/digest", {
          method: "POST",
          headers: { Accept: "application/vnd.opentimestamps.v1" },
          body: commitment
        }, 15000);
        if (!r.bytes) throw new Error("HTTP " + r.status);
        merge(commitNode, parseTimestamp(r.bytes));
        ok.push(cal);
        if (onEach) onEach(cal, true);
      } catch (e) {
        failed.push(cal);
        if (onEach) onEach(cal, false);
      }
    }));
    if (!ok.length) {
      var err = new Error("No timestamp server answered. Check your connection and try again.");
      err.offline = true;
      throw err;
    }
    return { proof: { hashTag: 0x08, hashName: "sha256", digest: digest, timestamp: rootNode }, ok: ok, failed: failed };
  }

  /*
    Ask the calendars whether Bitcoin has confirmed a pending proof yet.
    Changes the proof in place. Returns true if it is now complete.
    A calendar that has not finished yet answers 404, which browsers report as a
    network error. Either way the answer is "not yet", and the proof is unchanged.
  */
  async function upgrade(proof) {
    if (hasBitcoin(proof.timestamp)) return true;
    var found = false;
    var jobs = [];
    await walk(proof.timestamp, proof.digest, function (n, msg) {
      n.atts.forEach(function (a) {
        if (a.kind !== "pending") return;
        var host = a.uri.replace(/\/+$/, "");
        if (UPGRADE_HOSTS.indexOf(host) < 0) return; // never contact a host we have not listed
        jobs.push({ n: n, att: a, url: host + "/timestamp/" + hex(msg) });
      });
    });
    await Promise.all(jobs.map(async function (j) {
      try {
        var r = await getBytes(j.url, { headers: { Accept: "application/vnd.opentimestamps.v1" } }, 12000);
        if (!r.bytes) return;
        var got = parseTimestamp(r.bytes);
        if (!hasBitcoin(got)) return;
        merge(j.n, got);
        j.n.atts = j.n.atts.filter(function (x) { return x !== j.att; });
        found = true;
      } catch (e) { /* not ready, or offline */ }
    }));
    return found || hasBitcoin(proof.timestamp);
  }

  /* ---------- Checking against Bitcoin ---------- */

  async function getText(url) {
    var t = withTimeout(10000);
    try {
      var res = await fetch(url, { signal: t.signal, credentials: "omit", referrerPolicy: "no-referrer" });
      if (!res.ok) throw new Error("HTTP " + res.status);
      return (await res.text()).trim();
    } finally { t.done(); }
  }

  // Fetch the 80-byte header of a block, and check it really is that block.
  async function blockHeader(height) {
    var lastErr;
    for (var i = 0; i < EXPLORERS.length; i++) {
      try {
        var hash = await getText(EXPLORERS[i] + "/block-height/" + height);
        if (!/^[0-9a-f]{64}$/.test(hash)) throw new Error("Odd answer");
        var header = fromHex(await getText(EXPLORERS[i] + "/block/" + hash + "/header"));
        if (header.length !== 80) throw new Error("Odd header");
        var h = (await sha256(await sha256(header))).reverse();
        if (hex(h) !== hash) throw new Error("Header does not match its block");
        return { header: header, hash: hash, source: EXPLORERS[i] };
      } catch (e) { lastErr = e; }
    }
    var err = new Error("Could not reach a Bitcoin block explorer. Check your connection.");
    err.offline = true;
    err.cause = lastErr;
    throw err;
  }

  function u32le(b, at) { return (b[at] | b[at + 1] << 8 | b[at + 2] << 16 | b[at + 3] << 24) >>> 0; }

  /*
    Verify a complete proof. The message at a Bitcoin attestation must equal the
    merkle root inside that block's header, which commits to every transaction in it.
    Returns { height, time (seconds), hash, source } for the earliest matching block.
  */
  async function verify(proof, getHeader) {
    var s = await summary(proof);
    if (!s.bitcoin.length) return null;
    getHeader = getHeader || blockHeader;
    var lastErr;
    for (var i = 0; i < s.bitcoin.length; i++) {
      var b = s.bitcoin[i];
      try {
        var got = await getHeader(b.height);
        var merkle = got.header.slice(36, 68);
        if (b.msg.length !== 32 || !same(merkle, b.msg)) throw new Error("The proof does not match Bitcoin block " + b.height);
        return { height: b.height, time: u32le(got.header, 68), hash: got.hash, source: got.source };
      } catch (e) { lastErr = e; if (e.offline) throw e; }
    }
    throw lastErr;
  }

  var OTS = {
    CALENDARS: CALENDARS, UPGRADE_HOSTS: UPGRADE_HOSTS, EXPLORERS: EXPLORERS,
    MAGIC: MAGIC,
    parse: parse, serialize: serialize, parseTimestamp: parseTimestamp,
    summary: summary, stamp: stamp, upgrade: upgrade, verify: verify,
    blockHeader: blockHeader, merge: merge, walk: walk,
    sha256: sha256, ripemd160: ripemd160, hex: hex, fromHex: fromHex, utf8: utf8, concat: concat, same: same,
    isProof: function (bytes) { return bytes.length > MAGIC.length && same(bytes.slice(0, MAGIC.length), MAGIC); }
  };

  if (typeof module !== "undefined" && module.exports) module.exports = OTS;
  else root.RecordOTS = OTS;
})(typeof window !== "undefined" ? window : globalThis);
