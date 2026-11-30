/*
  Record: keys, certificates and proofs.

  What a record is
    1. A certificate: a few plain lines of text. The file's fingerprint, its name,
       an optional note, when it was sealed, and the signer's public key.
    2. A signature over those lines, made with the signer's key.
    3. An OpenTimestamps proof that the certificate, signature included, existed
       by a certain Bitcoin block.

  So one small file proves three things: this exact file, signed by this key,
  by this date. The file itself is never inside. Only its fingerprint.

  The signing key is ECDSA P-256, made by the browser's own cryptography.
  It lives in this browser's storage and never leaves, unless you save a backup.
*/
(function () {
  "use strict";
  var OTS = window.RecordOTS;
  var R = (window.Record = window.Record || {});

  var KEY_STORE = "gc-record-key";
  var LIST_STORE = "gc-record-list";
  var ALG = { name: "ECDSA", namedCurve: "P-256" };
  var SIG = { name: "ECDSA", hash: "SHA-256" };

  /* ---------- Small helpers ---------- */

  function b64u(bytes) {
    var s = "";
    for (var i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
    return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }
  function unb64u(s) {
    s = s.replace(/-/g, "+").replace(/_/g, "/");
    while (s.length % 4) s += "=";
    var bin = atob(s), out = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }
  R.b64u = b64u;
  R.unb64u = unb64u;

  R.supported = function () {
    return !!(window.crypto && window.crypto.subtle && window.isSecureContext);
  };

  function store(k, v) {
    try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; }
  }
  function load(k) {
    try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : null; } catch (e) { return null; }
  }

  /* ---------- The signing key ---------- */

  // The short form of a P-256 public key: 02 or 03, then x. 33 bytes.
  // Paperweight reads this form too, so the same key makes the same paperweight there.
  function compressed(jwk) {
    var x = unb64u(jwk.x), y = unb64u(jwk.y);
    var out = new Uint8Array(33);
    out[0] = (y[31] & 1) ? 3 : 2;
    out.set(x, 1);
    return out;
  }
  R.compressed = compressed;

  // The paperweight seed and spoken name, exactly as Paperweight makes them.
  R.keyLook = async function (jwk) {
    var c = compressed(jwk);
    var seed = await OTS.sha256(OTS.concat(OTS.utf8("paperweight/1|"), c));
    return { id: OTS.hex(c), seed: seed, name: window.GC.words.name(seed) };
  };

  R.getKey = function () {
    var k = load(KEY_STORE);
    return k && k.jwk && k.jwk.d ? k : null;
  };

  R.makeKey = async function () {
    var pair = await crypto.subtle.generateKey(ALG, true, ["sign", "verify"]);
    var jwk = await crypto.subtle.exportKey("jwk", pair.privateKey);
    var k = { v: 1, jwk: { kty: "EC", crv: "P-256", x: jwk.x, y: jwk.y, d: jwk.d }, created: new Date().toISOString(), backedUp: false };
    if (!store(KEY_STORE, k)) throw new Error("This browser will not let Record save a key. Private browsing can do this.");
    return k;
  };

  R.markBackedUp = function () {
    var k = R.getKey();
    if (k) { k.backedUp = true; store(KEY_STORE, k); }
  };

  function pub(jwk) { return { kty: "EC", crv: "P-256", x: jwk.x, y: jwk.y }; }
  R.pub = pub;

  R.keyBackup = function (k) {
    return JSON.stringify({
      format: "golden-country-record-key",
      version: 1,
      warning: "This is a private signing key. Anyone who has this file can sign records as you. Keep it somewhere private.",
      created: k.created,
      jwk: k.jwk
    }, null, 2);
  };

  R.readBackup = async function (text) {
    var j;
    try { j = JSON.parse(text); } catch (e) { throw new Error("That is not a Record key backup."); }
    if (!j || j.format !== "golden-country-record-key" || !j.jwk || !j.jwk.d) throw new Error("That is not a Record key backup.");
    var jwk = { kty: "EC", crv: "P-256", x: j.jwk.x, y: j.jwk.y, d: j.jwk.d };
    // Prove the key works before keeping it.
    var priv = await crypto.subtle.importKey("jwk", Object.assign({ ext: true }, jwk), ALG, false, ["sign"]);
    var test = OTS.utf8("record key check");
    var sig = await crypto.subtle.sign(SIG, priv, test);
    var pubKey = await crypto.subtle.importKey("jwk", pub(jwk), ALG, false, ["verify"]);
    if (!(await crypto.subtle.verify(SIG, pubKey, sig, test))) throw new Error("That key backup is damaged.");
    return { v: 1, jwk: jwk, created: j.created || new Date().toISOString(), backedUp: true };
  };

  R.useKey = function (k) { return store(KEY_STORE, k); };

  /* ---------- Fingerprints ---------- */

  R.fingerprint = async function (bytes) { return OTS.sha256(bytes); };

  /* ---------- Certificates ---------- */

  // One line per fact. Line breaks and odd characters are flattened so nothing can
  // pretend to be another line.
  var CONTROL = new RegExp("[\\u0000-\\u001f\\u007f\\u2028\\u2029]+", "g");
  function clean(s, max) {
    return String(s || "").replace(CONTROL, " ").replace(/\s+/g, " ").trim().slice(0, max);
  }

  function statement(f) {
    var lines = [
      "Golden Country Record",
      "Version: 1",
      "Fingerprint: SHA-256 " + f.fingerprint,
      "Name: " + (clean(f.name, 120) || "Untitled"),
      "Size: " + f.size + " bytes"
    ];
    var note = clean(f.note, 280);
    if (note) lines.push("Note: " + note);
    lines.push("Sealed: " + f.sealed);
    lines.push("Key: P-256 " + f.key);
    return lines.join("\n") + "\n";
  }

  function parseCertificate(text) {
    var m = text.match(/^([\s\S]*\n)Signature: ([A-Za-z0-9_-]+)\n$/);
    if (!m) throw new Error("The certificate inside this proof is damaged.");
    var body = m[1], fields = {};
    var lines = body.split("\n").slice(0, -1);
    if (lines[0] !== "Golden Country Record") throw new Error("This is not a Golden Country record.");
    lines.slice(1).forEach(function (l) {
      var i = l.indexOf(": ");
      if (i > 0) fields[l.slice(0, i)] = l.slice(i + 2);
    });
    var fp = (fields.Fingerprint || "").match(/^SHA-256 ([0-9a-f]{64})$/);
    var key = (fields.Key || "").match(/^P-256 (0[23][0-9a-f]{64})$/);
    if (!fp || !key) throw new Error("The certificate inside this proof is damaged.");
    return {
      body: body,
      signature: m[2],
      fingerprint: fp[1],
      name: fields.Name || "",
      size: parseInt(fields.Size, 10) || 0,
      note: fields.Note || "",
      sealed: fields.Sealed || "",
      key: key[1]
    };
  }
  R.parseCertificate = parseCertificate;

  /* ---------- Sealing ---------- */

  /*
    seal({ bytes, name, note }, key, onStep)
    Steps reported: "fingerprint", "sign", "send", with progress for each calendar.
    Returns the saved record entry.
  */
  R.seal = async function (input, k, onStep) {
    onStep = onStep || function () {};
    onStep("fingerprint");
    var digest = input.digest || await R.fingerprint(input.bytes);

    onStep("sign");
    var look = await R.keyLook(k.jwk);
    var body = statement({
      fingerprint: OTS.hex(digest),
      name: input.name,
      size: input.bytes.length,
      note: input.note,
      sealed: new Date().toISOString().replace(/\.\d+Z$/, "Z"),
      key: look.id
    });
    var priv = await crypto.subtle.importKey("jwk", Object.assign({ ext: true }, k.jwk), ALG, false, ["sign"]);
    var sig = new Uint8Array(await crypto.subtle.sign(SIG, priv, OTS.utf8(body)));
    var certificate = body + "Signature: " + b64u(sig) + "\n";

    onStep("send");
    var leaf = await OTS.sha256(OTS.utf8(certificate));
    var res = await OTS.stamp(leaf, function (cal, ok) { onStep("calendar", { calendar: cal, ok: ok }); });

    var entry = {
      id: OTS.hex(leaf),
      kind: input.kind,
      name: clean(input.name, 120) || "Untitled",
      note: clean(input.note, 280),
      size: input.bytes.length,
      fingerprint: OTS.hex(digest),
      created: Date.now(),
      certificate: certificate,
      key: pub(k.jwk),
      ots: b64u(OTS.serialize(res.proof)),
      status: "pending",
      block: null,
      servers: res.ok.length,
      downloaded: false
    };
    R.save(entry);
    return entry;
  };

  /* ---------- The proof file ---------- */

  R.bundle = function (entry) {
    return JSON.stringify({
      format: "golden-country-record",
      version: 1,
      about: "A Record proof from Golden Country. To check it, open Record and drop in this file with the original. " +
        "The certificate is signed by the key below. The ots field is a standard OpenTimestamps proof of the certificate text, " +
        "so any OpenTimestamps tool can check the date too.",
      certificate: entry.certificate,
      key: entry.key,
      ots: entry.ots
    }, null, 2) + "\n";
  };

  R.proofName = function (entry) {
    var base = (entry.name || "record").replace(/[\\/:*?"<>|]+/g, "_").slice(0, 80);
    return base + ".record";
  };

  // Read whatever was dropped in Check: a .record bundle, or a plain .ots proof.
  R.readProof = function (bytes) {
    if (OTS.isProof(bytes)) return { kind: "ots", proof: OTS.parse(bytes) };
    var text;
    try { text = new TextDecoder("utf-8", { fatal: true }).decode(bytes); } catch (e) { return null; }
    var j;
    try { j = JSON.parse(text); } catch (e) { return null; }
    if (!j || j.format !== "golden-country-record") return null;
    if (j.version !== 1) throw new Error("This proof was made by a newer version of Record.");
    var cert = parseCertificate(String(j.certificate || ""));
    if (!j.key || !j.key.x || !j.key.y) throw new Error("The key inside this proof is missing.");
    var proof = OTS.parse(unb64u(String(j.ots || "")));
    return { kind: "record", certificate: String(j.certificate), cert: cert, key: { kty: "EC", crv: "P-256", x: j.key.x, y: j.key.y }, proof: proof };
  };

  /*
    Check a proof. Returns:
      signature   "good" | "bad" | "none"
      signer      { id, name, seed } for records
      cert        the parsed certificate
      linked      the timestamp proof belongs to this certificate
      bitcoin     { height, time, hash } or null
      pending     true if still waiting for Bitcoin
      upgraded    true if it was finished just now
      offline     true if the network could not be reached
  */
  R.check = async function (read) {
    var out = { kind: read.kind, signature: "none", linked: true, bitcoin: null, pending: false, upgraded: false, offline: false };
    if (read.kind === "record") {
      out.cert = read.cert;
      var look = await R.keyLook(read.key);
      out.signer = look;
      if (look.id !== read.cert.key) {
        out.signature = "bad";
      } else {
        try {
          var pk = await crypto.subtle.importKey("jwk", read.key, ALG, false, ["verify"]);
          var ok = await crypto.subtle.verify(SIG, pk, unb64u(read.cert.signature), OTS.utf8(read.cert.body));
          out.signature = ok ? "good" : "bad";
        } catch (e) { out.signature = "bad"; }
      }
      var leaf = await OTS.sha256(OTS.utf8(read.certificate));
      out.linked = read.proof.hashTag === 0x08 && OTS.same(leaf, read.proof.digest);
      out.id = OTS.hex(leaf);
    }
    var s = await OTS.summary(read.proof);
    if (!s.complete) {
      try {
        out.upgraded = await OTS.upgrade(read.proof);
      } catch (e) { /* stays pending */ }
      if (!out.upgraded && !navigator.onLine) out.offline = true;
    }
    s = await OTS.summary(read.proof);
    if (s.complete) {
      try { out.bitcoin = await OTS.verify(read.proof); }
      catch (e) {
        if (e.offline) out.offline = true;
        else out.bitcoinBad = e.message;
      }
    } else {
      out.pending = true;
    }
    return out;
  };

  /* ---------- Records kept in this browser ---------- */

  R.list = function () { return load(LIST_STORE) || []; };
  R.save = function (entry) {
    var all = R.list();
    var at = all.findIndex(function (e) { return e.id === entry.id; });
    if (at >= 0) all[at] = entry; else all.unshift(entry);
    return store(LIST_STORE, all);
  };
  R.remove = function (id) {
    store(LIST_STORE, R.list().filter(function (e) { return e.id !== id; }));
  };
  R.find = function (id) {
    return R.list().find(function (e) { return e.id === id; }) || null;
  };

  /*
    Try to finish every pending record. Quietly does nothing when offline.
    Returns the entries that were confirmed just now.
  */
  R.finishPending = async function () {
    var pending = R.list().filter(function (e) { return e.status === "pending"; });
    if (!pending.length || !navigator.onLine) return [];
    var done = [];
    for (var i = 0; i < pending.length; i++) {
      var e = pending[i];
      try {
        var proof = OTS.parse(unb64u(e.ots));
        if (!(await OTS.upgrade(proof))) continue;
        var b = await OTS.verify(proof);
        if (!b) continue;
        var fresh = R.find(e.id);
        if (!fresh) continue;
        fresh.ots = b64u(OTS.serialize(proof));
        fresh.status = "confirmed";
        fresh.block = { height: b.height, time: b.time, hash: b.hash };
        fresh.downloaded = false;
        R.save(fresh);
        done.push(fresh);
      } catch (err) { /* try again next visit */ }
    }
    return done;
  };

  // A proof checked in Check that matches one of ours: keep the finished copy.
  R.adopt = function (id, proof, bitcoin) {
    var e = R.find(id);
    if (!e || e.status === "confirmed" || !bitcoin) return null;
    e.ots = b64u(OTS.serialize(proof));
    e.status = "confirmed";
    e.block = { height: bitcoin.height, time: bitcoin.time, hash: bitcoin.hash };
    e.downloaded = false;
    R.save(e);
    return e;
  };
})();
