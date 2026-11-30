/*
  Memory Hole: the seal.

  How a message or file is sealed, all on your device, with the browser's own cryptography:

    1. Your passphrase is tidied (lower case, single spaces) so a spoken phrase types the same way twice.
    2. PBKDF2 with SHA-256 stretches it into a 256-bit key. 600,000 rounds, so every guess
       costs an attacker real time. A fresh random 16-byte salt every seal.
    3. AES-256-GCM locks the contents with a fresh random 12-byte nonce.
       GCM also detects tampering: change one byte and it will not open.

  The sealed bytes are laid out like this:

    "MH" | version (1) | kind (1 text, 2 file) | rounds (4 bytes) | salt (16) | nonce (12) | locked contents

  Inside the lock: a 4-byte length, a small JSON header (file name, type, size), then the bytes.
  Text travels in a link, after the #. The part after # is never sent to any server.
  Files travel as a .hole file you attach however you like.
*/
(function () {
  "use strict";
  var M = (window.MemoryHole = window.MemoryHole || {});
  var ROUNDS = 600000;
  var KIND = { text: 1, file: 2 };

  M.MAX_TEXT = 2000;
  M.MAX_FILE = 50 * 1024 * 1024;

  M.supported = function () {
    return !!(window.crypto && crypto.subtle && crypto.getRandomValues && window.TextEncoder);
  };

  function tidy(pass) { return String(pass).toLowerCase().replace(/\s+/g, " ").trim(); }

  function deriveKey(pass, salt, rounds) {
    return crypto.subtle.importKey("raw", new TextEncoder().encode(tidy(pass)), "PBKDF2", false, ["deriveKey"])
      .then(function (base) {
        return crypto.subtle.deriveKey(
          { name: "PBKDF2", salt: salt, iterations: rounds, hash: "SHA-256" },
          base, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
      });
  }

  function pack(header, bytes) {
    var h = new TextEncoder().encode(JSON.stringify(header));
    var out = new Uint8Array(4 + h.length + bytes.length);
    new DataView(out.buffer).setUint32(0, h.length);
    out.set(h, 4);
    out.set(bytes, 4 + h.length);
    return out;
  }
  function unpack(buf) {
    var dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
    var len = dv.getUint32(0);
    var header = JSON.parse(new TextDecoder().decode(buf.subarray(4, 4 + len)));
    return { header: header, bytes: buf.subarray(4 + len) };
  }

  // Seal. kind is "text" or "file". Returns the sealed bytes.
  M.seal = function (kind, header, bytes, pass) {
    var salt = crypto.getRandomValues(new Uint8Array(16));
    var iv = crypto.getRandomValues(new Uint8Array(12));
    return deriveKey(pass, salt, ROUNDS).then(function (key) {
      return crypto.subtle.encrypt({ name: "AES-GCM", iv: iv }, key, pack(header, bytes));
    }).then(function (locked) {
      locked = new Uint8Array(locked);
      var out = new Uint8Array(2 + 1 + 1 + 4 + 16 + 12 + locked.length);
      out[0] = 0x4d; out[1] = 0x48; out[2] = 1; out[3] = KIND[kind];
      new DataView(out.buffer).setUint32(4, ROUNDS);
      out.set(salt, 8);
      out.set(iv, 24);
      out.set(locked, 36);
      return out;
    });
  };

  // Read the outside of an envelope without opening it.
  M.inspect = function (sealed) {
    if (!sealed || sealed.length < 52 || sealed[0] !== 0x4d || sealed[1] !== 0x48) return null;
    if (sealed[2] !== 1) return { error: "version" };
    var rounds = new DataView(sealed.buffer, sealed.byteOffset, sealed.byteLength).getUint32(4);
    if (rounds < 100000 || rounds > 10000000) return null;
    return { kind: sealed[3] === 1 ? "text" : sealed[3] === 2 ? "file" : null, rounds: rounds, size: sealed.length };
  };

  // Open. Rejects with "wrong" if the passphrase does not fit or the envelope was altered.
  M.open = function (sealed, pass) {
    var info = M.inspect(sealed);
    if (!info || !info.kind) return Promise.reject(new Error("broken"));
    var salt = sealed.slice(8, 24), iv = sealed.slice(24, 36), locked = sealed.slice(36);
    return deriveKey(pass, salt, info.rounds).then(function (key) {
      return crypto.subtle.decrypt({ name: "AES-GCM", iv: iv }, key, locked);
    }).then(function (plain) {
      var u = unpack(new Uint8Array(plain));
      return { kind: info.kind, header: u.header, bytes: u.bytes };
    }, function () { throw new Error("wrong"); });
  };

  /* ---------- Links ---------- */

  function b64url(bytes) {
    var s = "";
    for (var i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }
  function unb64url(s) {
    s = s.replace(/-/g, "+").replace(/_/g, "/");
    while (s.length % 4) s += "=";
    var bin = atob(s), out = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }
  M.toLink = function (sealed) {
    return location.origin + location.pathname + "#seal=" + b64url(sealed);
  };
  M.fromHash = function (hash) {
    var m = /^#seal=([A-Za-z0-9_-]+)$/.exec(hash || "");
    if (!m) return null;
    try { return unb64url(m[1]); } catch (e) { return null; }
  };

  /* ---------- The seal's name: so sender and receiver know it is the same envelope ---------- */

  M.sealName = function (sealed) {
    return crypto.subtle.digest("SHA-256", sealed).then(function (h) {
      return window.GC.words.name(new Uint8Array(h));
    });
  };

  /* ---------- Passphrases ---------- */

  // Six words from 384, drawn with the browser's secure random generator. About 51 bits,
  // and every guess costs 600,000 rounds of hashing on top.
  M.passphrase = function (n) {
    var W = window.GC.words;
    var pool = W.ADJ.concat(W.NOUN, W.BEAST);
    var out = [];
    var buf = new Uint32Array(1);
    var limit = Math.floor(4294967296 / pool.length) * pool.length;
    while (out.length < (n || 6)) {
      crypto.getRandomValues(buf);
      if (buf[0] >= limit) continue; // no bias
      var w = pool[buf[0] % pool.length];
      if (out.indexOf(w) < 0) out.push(w);
    }
    return out.join(" ");
  };

  // A rough strength reading for a passphrase you typed yourself.
  M.strength = function (pass) {
    var p = tidy(pass);
    if (!p) return { bits: 0, word: "" };
    var W = window.GC.words;
    var pool = W.ADJ.concat(W.NOUN, W.BEAST).map(function (w) { return w.toLowerCase(); });
    var words = p.split(" ");
    var fromList = words.every(function (w) { return pool.indexOf(w) > -1; });
    var bits;
    if (fromList) bits = words.length * Math.log2(pool.length);
    else {
      var set = 0;
      if (/[a-z]/.test(p)) set += 26;
      if (/[0-9]/.test(p)) set += 10;
      if (/[^a-z0-9 ]/.test(p)) set += 20;
      if (/ /.test(p)) set += 1;
      bits = p.length * Math.log2(Math.max(set, 2)) * 0.5; // people are predictable: halve it
      // Everyday words chosen by a person carry about 9 bits each, not more.
      if (words.length > 1) bits = Math.min(bits, words.length * 9);
    }
    var word = bits >= 50 ? "Strong" : bits >= 35 ? "Fair" : "Weak";
    return { bits: Math.round(bits), word: word };
  };
})();
