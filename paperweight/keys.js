/*
  Paperweight: reading keys.

  Works out what kind of key you pasted, checks its built-in checksum where it has one,
  and reduces it to a canonical form so the same key always makes the same paperweight.
  Refuses to draw anything that looks like a private key or seed phrase.

  Everything here runs on your device. Includes a small SHA-256 so it works offline
  and without a secure connection.
*/
(function () {
  "use strict";
  var P = (window.Paperweight = window.Paperweight || {});

  /* ---------- SHA-256 ---------- */

  var K = new Uint32Array([
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
  ]);

  P.sha256 = function (bytes) {
    var len = bytes.length;
    var withOne = len + 1;
    var total = Math.ceil((withOne + 8) / 64) * 64;
    var m = new Uint8Array(total);
    m.set(bytes);
    m[len] = 0x80;
    var bitsHi = Math.floor(len / 0x20000000), bitsLo = (len << 3) >>> 0;
    var dv = new DataView(m.buffer);
    dv.setUint32(total - 8, bitsHi);
    dv.setUint32(total - 4, bitsLo);
    var h = new Uint32Array([0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19]);
    var w = new Uint32Array(64);
    for (var off = 0; off < total; off += 64) {
      for (var i = 0; i < 16; i++) w[i] = dv.getUint32(off + i * 4);
      for (i = 16; i < 64; i++) {
        var a = w[i - 15], b = w[i - 2];
        var s0 = ((a >>> 7) | (a << 25)) ^ ((a >>> 18) | (a << 14)) ^ (a >>> 3);
        var s1 = ((b >>> 17) | (b << 15)) ^ ((b >>> 19) | (b << 13)) ^ (b >>> 10);
        w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
      }
      var A = h[0], B = h[1], C = h[2], D = h[3], E = h[4], F = h[5], G = h[6], H = h[7];
      for (i = 0; i < 64; i++) {
        var S1 = ((E >>> 6) | (E << 26)) ^ ((E >>> 11) | (E << 21)) ^ ((E >>> 25) | (E << 7));
        var ch = (E & F) ^ (~E & G);
        var t1 = (H + S1 + ch + K[i] + w[i]) >>> 0;
        var S0 = ((A >>> 2) | (A << 30)) ^ ((A >>> 13) | (A << 19)) ^ ((A >>> 22) | (A << 10));
        var mj = (A & B) ^ (A & C) ^ (B & C);
        var t2 = (S0 + mj) >>> 0;
        H = G; G = F; F = E; E = (D + t1) >>> 0; D = C; C = B; B = A; A = (t1 + t2) >>> 0;
      }
      h[0] = (h[0] + A) >>> 0; h[1] = (h[1] + B) >>> 0; h[2] = (h[2] + C) >>> 0; h[3] = (h[3] + D) >>> 0;
      h[4] = (h[4] + E) >>> 0; h[5] = (h[5] + F) >>> 0; h[6] = (h[6] + G) >>> 0; h[7] = (h[7] + H) >>> 0;
    }
    var out = new Uint8Array(32);
    var odv = new DataView(out.buffer);
    for (i = 0; i < 8; i++) odv.setUint32(i * 4, h[i]);
    return out;
  };

  /* ---------- Small helpers ---------- */

  P.utf8 = function (s) { return new TextEncoder().encode(s); };
  P.hex = function (b) { return Array.prototype.map.call(b, function (x) { return x.toString(16).padStart(2, "0"); }).join(""); };
  function fromHex(h) {
    var out = new Uint8Array(h.length / 2);
    for (var i = 0; i < out.length; i++) out[i] = parseInt(h.substr(i * 2, 2), 16);
    return out;
  }
  function concat(a, b) { var o = new Uint8Array(a.length + b.length); o.set(a); o.set(b, a.length); return o; }
  function eq(a, b, n) { for (var i = 0; i < n; i++) if (a[i] !== b[i]) return false; return true; }

  /* ---------- Base58 and Base58Check ---------- */

  var B58 = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
  function base58decode(s) {
    var bytes = [0];
    for (var i = 0; i < s.length; i++) {
      var v = B58.indexOf(s[i]);
      if (v < 0) return null;
      var carry = v;
      for (var j = 0; j < bytes.length; j++) {
        carry += bytes[j] * 58;
        bytes[j] = carry & 0xff;
        carry >>= 8;
      }
      while (carry > 0) { bytes.push(carry & 0xff); carry >>= 8; }
    }
    for (var k = 0; k < s.length && s[k] === "1"; k++) bytes.push(0);
    return new Uint8Array(bytes.reverse());
  }
  function base58check(s) {
    var b = base58decode(s);
    if (!b || b.length < 5) return null;
    var payload = b.slice(0, -4), sum = b.slice(-4);
    var h = P.sha256(P.sha256(payload));
    return { payload: payload, ok: eq(h, sum, 4) };
  }

  /* ---------- Bech32 and Bech32m ---------- */

  var B32 = "qpzry9x8gf2tvdw0s3jn54khce6mua7l";
  function polymod(values) {
    var GEN = [0x3b6a57b2, 0x26508e6d, 0x1ea119fa, 0x3d4233dd, 0x2a1462b3];
    var chk = 1;
    for (var i = 0; i < values.length; i++) {
      var top = chk >>> 25;
      chk = ((chk & 0x1ffffff) << 5) ^ values[i];
      for (var j = 0; j < 5; j++) if ((top >>> j) & 1) chk ^= GEN[j];
    }
    return chk >>> 0;
  }
  function hrpExpand(hrp) {
    var r = [];
    for (var i = 0; i < hrp.length; i++) r.push(hrp.charCodeAt(i) >> 5);
    r.push(0);
    for (i = 0; i < hrp.length; i++) r.push(hrp.charCodeAt(i) & 31);
    return r;
  }
  function bech32decode(s) {
    if (s !== s.toLowerCase() && s !== s.toUpperCase()) return null;
    s = s.toLowerCase();
    var pos = s.lastIndexOf("1");
    if (pos < 1 || pos + 7 > s.length) return null;
    var hrp = s.slice(0, pos), data = [];
    for (var i = pos + 1; i < s.length; i++) {
      var v = B32.indexOf(s[i]);
      if (v < 0) return null;
      data.push(v);
    }
    var pm = polymod(hrpExpand(hrp).concat(data));
    var variant = pm === 1 ? "bech32" : pm === 0x2bc830a3 ? "bech32m" : null;
    return { hrp: hrp, data: data.slice(0, -6), variant: variant, ok: !!variant };
  }
  function convertBits(data, from, to) {
    var acc = 0, bits = 0, out = [], max = (1 << to) - 1;
    for (var i = 0; i < data.length; i++) {
      acc = (acc << from) | data[i];
      bits += from;
      while (bits >= to) { bits -= to; out.push((acc >> bits) & max); }
    }
    return new Uint8Array(out);
  }

  /* ---------- Base64 ---------- */

  function base64decode(s) {
    try {
      var bin = atob(s);
      var out = new Uint8Array(bin.length);
      for (var i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
      return out;
    } catch (e) { return null; }
  }
  function base64encode(b) {
    var s = "";
    for (var i = 0; i < b.length; i++) s += String.fromCharCode(b[i]);
    return btoa(s);
  }

  /* ---------- Reading a key ---------- */

  var XVERSIONS = {
    "0488b21e": { type: "Extended public key (xpub)", private: false },
    "049d7cb2": { type: "Extended public key (ypub)", private: false },
    "04b24746": { type: "Extended public key (zpub)", private: false },
    "043587cf": { type: "Testnet extended public key (tpub)", private: false },
    "045f1cf6": { type: "Testnet extended public key (vpub)", private: false },
    "0488ade4": { type: "xprv", private: true },
    "049d7878": { type: "yprv", private: true },
    "04b2430c": { type: "zprv", private: true },
    "04358394": { type: "tprv", private: true }
  };

  /*
    Returns:
      kind       short id
      type       human name
      canonical  bytes that define the key
      check      { state: "ok" | "bad" | "none", note }
      danger     true if this looks like a secret. Never drawn.
      display    tidy version of what was pasted
  */
  P.read = function (input) {
    var raw = String(input || "").trim();
    if (!raw) return null;
    var one = raw.replace(/\s+/g, "");
    var r;

    // Seed phrases: 12 to 24 plain words.
    var words = raw.toLowerCase().split(/\s+/);
    if ([12, 15, 18, 21, 24].indexOf(words.length) > -1 && words.every(function (w) { return /^[a-z]{3,8}$/.test(w); })) {
      return danger("Seed phrase", "This looks like a recovery phrase. Anyone who sees it can take everything. Never paste it into any website, including this one.");
    }

    // Nostr and Bitcoin bech32
    if (/^(npub|nsec|nprofile|note|bc|tb|bcrt|lnbc|lntb)1/i.test(one)) {
      var b = bech32decode(one);
      if (/^nsec1/i.test(one)) return danger("Nostr private key (nsec)", "This is a Nostr private key. Whoever holds it can post as you. Never paste it anywhere. Share your npub instead.");
      if (b && b.hrp === "npub") {
        var pk = convertBits(b.data, 5, 8);
        return {
          kind: "npub", type: "Nostr public key", display: one.toLowerCase(),
          canonical: pk.length >= 32 ? pk.slice(0, 32) : P.utf8(one.toLowerCase()),
          check: b.ok && b.variant === "bech32" ? { state: "ok", note: "Checksum valid. Every character is accounted for." }
            : { state: "bad", note: "Checksum fails. At least one character is wrong." },
          extra: pk.length >= 32 ? "Hex: " + P.hex(pk.slice(0, 32)) : ""
        };
      }
      if (b && (b.hrp === "bc" || b.hrp === "tb" || b.hrp === "bcrt")) {
        var ver = b.data[0];
        var want = ver === 0 ? "bech32" : "bech32m";
        var good = b.ok && b.variant === want;
        var prog = convertBits(b.data.slice(1), 5, 8);
        var t = ver === 0 ? (prog.length === 20 ? "Bitcoin address (native SegWit)" : "Bitcoin address (SegWit script)")
          : ver === 1 ? "Bitcoin address (Taproot)" : "Bitcoin address (SegWit v" + ver + ")";
        if (b.hrp !== "bc") t = "Testnet " + t.charAt(0).toLowerCase() + t.slice(1);
        return {
          kind: "btc", type: t, display: one.toLowerCase(),
          canonical: P.utf8(one.toLowerCase()),
          check: good ? { state: "ok", note: "Checksum valid. Every character is accounted for." }
            : { state: "bad", note: "Checksum fails. At least one character is wrong. Do not send to this." }
        };
      }
      if (/^ln(bc|tb)/i.test(one)) {
        return { kind: "ln", type: "Lightning invoice", display: one.toLowerCase(), canonical: P.utf8(one.toLowerCase()),
          check: { state: "none", note: "Invoices change every time. Check the amount and payee in your wallet instead." } };
      }
      if (b && b.hrp) {
        return { kind: "bech32", type: "Bech32 string (" + b.hrp + ")", display: one.toLowerCase(), canonical: P.utf8(one.toLowerCase()),
          check: b.ok ? { state: "ok", note: "Checksum valid." } : { state: "bad", note: "Checksum fails." } };
      }
    }

    // Base58: legacy Bitcoin addresses, extended keys, WIF private keys.
    if (/^[1-9A-HJ-NP-Za-km-z]{25,120}$/.test(one)) {
      r = base58check(one);
      if (r) {
        var p = r.payload;
        var v4 = P.hex(p.slice(0, 4));
        if (p.length === 78 && XVERSIONS[v4]) {
          var xv = XVERSIONS[v4];
          if (xv.private) return danger("Extended private key (" + xv.type + ")", "This is an extended private key. It controls every address in a wallet. Never paste it anywhere.");
          return { kind: "xpub", type: xv.type, display: one, canonical: P.utf8(one),
            check: r.ok ? { state: "ok", note: "Checksum valid." } : { state: "bad", note: "Checksum fails. At least one character is wrong." },
            extra: "Anyone with this can see every address and balance in the wallet. Share it only with yourself." };
        }
        if ((p[0] === 0x80 || p[0] === 0xef) && (p.length === 33 || p.length === 34)) {
          return danger("Bitcoin private key (WIF)", "This is a Bitcoin private key. Whoever sees it can spend the coins. Never paste it anywhere.");
        }
        if (p.length === 21 && [0x00, 0x05, 0x6f, 0xc4].indexOf(p[0]) > -1) {
          var names = { 0: "Bitcoin address (legacy)", 5: "Bitcoin address (script)", 111: "Testnet Bitcoin address (legacy)", 196: "Testnet Bitcoin address (script)" };
          return { kind: "btc", type: names[p[0]], display: one, canonical: P.utf8(one),
            check: r.ok ? { state: "ok", note: "Checksum valid. Every character is accounted for." }
              : { state: "bad", note: "Checksum fails. At least one character is wrong. Do not send to this." } };
        }
      }
    }

    // SSH public keys
    var ssh = raw.match(/^(ssh-ed25519|ssh-rsa|ssh-dss|ecdsa-sha2-nistp(?:256|384|521)|sk-ssh-ed25519@openssh\.com|sk-ecdsa-sha2-nistp256@openssh\.com)\s+([A-Za-z0-9+/]+={0,2})/);
    if (ssh) {
      var blob = base64decode(ssh[2]);
      if (blob) {
        var fp = "SHA256:" + base64encode(P.sha256(blob)).replace(/=+$/, "");
        return { kind: "ssh", type: "SSH public key (" + ssh[1].replace("ssh-", "") + ")", display: ssh[1] + " " + ssh[2].slice(0, 24) + "…",
          canonical: blob, check: { state: "ok", note: "Fingerprint " + fp + ". It should match what ssh-keygen -lf shows." } };
      }
    }
    if (/-----BEGIN [A-Z ]*PRIVATE KEY-----/.test(raw)) return danger("Private key file", "This is a private key. Never paste it anywhere.");

    // PGP fingerprints and key IDs
    var hexOnly = raw.replace(/[\s:]/g, "");
    if (/^[0-9a-fA-F]{40}$/.test(hexOnly) && /\s/.test(raw)) {
      return { kind: "pgp", type: "PGP fingerprint", display: hexOnly.toUpperCase().replace(/(.{4})/g, "$1 ").trim(),
        canonical: fromHex(hexOnly.toLowerCase()), check: { state: "none", note: "Fingerprints have no checksum. That is exactly why comparing by eye matters." } };
    }
    if (/^(0x)?[0-9a-fA-F]{16}$/.test(hexOnly)) {
      var id = hexOnly.replace(/^0x/, "");
      return { kind: "pgpid", type: "PGP key ID", display: id.toUpperCase(), canonical: fromHex(id.toLowerCase()),
        check: { state: "bad", note: "Short key IDs can be faked. Ask for the full 40-character fingerprint." } };
    }

    // Ethereum-style addresses
    if (/^0x[0-9a-fA-F]{40}$/.test(one)) {
      return { kind: "eth", type: "Ethereum-style address", display: one, canonical: fromHex(one.slice(2).toLowerCase()),
        check: { state: "none", note: "Mixed-case checksum not checked here." } };
    }

    // Raw hex public keys
    if (/^0[23][0-9a-fA-F]{64}$/.test(one)) {
      return { kind: "hex", type: "Compressed public key (Lightning node or similar)", display: one.toLowerCase(),
        canonical: fromHex(one.toLowerCase()), check: { state: "none", note: "Raw keys have no checksum." } };
    }
    if (/^[0-9a-fA-F]{64}$/.test(one)) {
      return { kind: "hex", type: "64-character hex (a Nostr key in hex, or a hash)", display: one.toLowerCase(),
        canonical: fromHex(one.toLowerCase()), check: { state: "none", note: "Raw hex has no checksum. If this is a Nostr key, it makes the same paperweight as its npub." } };
    }
    if (/^[0-9a-fA-F]{40}$/.test(hexOnly)) {
      return { kind: "pgp", type: "PGP fingerprint", display: hexOnly.toUpperCase().replace(/(.{4})/g, "$1 ").trim(),
        canonical: fromHex(hexOnly.toLowerCase()), check: { state: "none", note: "Fingerprints have no checksum. That is exactly why comparing by eye matters." } };
    }

    // Anything else
    return { kind: "text", type: "Text", display: raw.length > 80 ? raw.slice(0, 77) + "…" : raw, canonical: P.utf8(raw),
      check: { state: "none", note: "Not a key format we recognise. It still makes a paperweight, from the exact text." } };

    function danger(type, note) { return { kind: "secret", type: type, danger: true, check: { state: "bad", note: note } }; }
  };

  // The paperweight's seed: 32 bytes. Same key, same seed, forever.
  P.seed = function (key) {
    return P.sha256(concat(P.utf8("paperweight/1|"), key.canonical));
  };
  P.id = function (key) { return P.hex(key.canonical); };
})();
