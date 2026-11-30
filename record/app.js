/*
  Record: the page.

  Three tabs.
    Seal         choose a file or write something, seal it, keep the proof
    Check        drop a proof and its original, see what it proves
    My records   everything sealed in this browser, and your signing key

  On every visit, any record still waiting for Bitcoin is finished quietly in the background.
*/
(function () {
  "use strict";
  var GC = window.GC || {};
  var R = window.Record;
  var OTS = window.RecordOTS;
  var P = window.Paperweight;
  var $ = function (s) { return document.querySelector(s); };
  var still = GC.reducedMotion ? GC.reducedMotion() : false;
  function wait(ms) { return new Promise(function (r) { setTimeout(r, still ? 0 : ms); }); }
  function show(el, on) { el.hidden = !on; }
  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  function bytesText(n) {
    if (n < 1024) return n + (n === 1 ? " byte" : " bytes");
    if (n < 1048576) return (n / 1024).toFixed(1) + " KB";
    if (n < 1073741824) return (n / 1048576).toFixed(1) + " MB";
    return (n / 1073741824).toFixed(2) + " GB";
  }
  function download(data, name, type) {
    var blob = data instanceof Blob ? data : new Blob([data], { type: type || "application/octet-stream" });
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url; a.download = name; a.rel = "noopener";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
  }
  function flash(btn, text) {
    var was = btn.textContent;
    btn.textContent = text;
    btn.classList.add("is-done");
    setTimeout(function () { btn.textContent = was; btn.classList.remove("is-done"); }, 2400);
  }
  var toastTimer;
  function toast(text) {
    var t = $("#toast");
    t.textContent = text;
    show(t, true);
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { show(t, false); }, 7000);
  }

  // A paperweight for a key, drawn exactly as Paperweight draws it.
  function drawPaperweight(canvas, seed) {
    if (!P || !P.model) return;
    var size = canvas.getBoundingClientRect().width || 120;
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(size * dpr);
    canvas.height = Math.round(size * dpr);
    var ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    var m = P.model(seed);
    P.draw(ctx, size, m, m.spin);
  }

  var supported = R.supported();
  if (!supported) {
    show($("#unsupported"), true);
    $("#desk").setAttribute("aria-disabled", "true");
  }

  /* ---------- Tabs ---------- */

  var TABS = ["seal", "check", "mine"];
  function setTab(name, focus) {
    TABS.forEach(function (t) {
      var on = t === name;
      $("#tab-" + t).setAttribute("aria-selected", on ? "true" : "false");
      $("#tab-" + t).tabIndex = on ? 0 : -1;
      show($("#pane-" + t), on);
    });
    if (focus) $("#tab-" + name).focus();
    if (name === "mine") renderMine();
  }
  TABS.forEach(function (t, i) {
    var b = $("#tab-" + t);
    b.addEventListener("click", function () { setTab(t); });
    b.addEventListener("keydown", function (e) {
      if (e.key === "ArrowRight") { e.preventDefault(); setTab(TABS[(i + 1) % 3], true); }
      if (e.key === "ArrowLeft") { e.preventDefault(); setTab(TABS[(i + 2) % 3], true); }
    });
  });

  function dropZone(zone, input, onFiles) {
    ["dragenter", "dragover"].forEach(function (ev) {
      zone.addEventListener(ev, function (e) { e.preventDefault(); zone.classList.add("is-over"); });
    });
    ["dragleave", "drop"].forEach(function (ev) {
      zone.addEventListener(ev, function () { zone.classList.remove("is-over"); });
    });
    zone.addEventListener("drop", function (e) {
      e.preventDefault();
      if (e.dataTransfer && e.dataTransfer.files.length) onFiles(Array.prototype.slice.call(e.dataTransfer.files));
    });
    input.addEventListener("change", function () {
      if (input.files.length) onFiles(Array.prototype.slice.call(input.files));
      input.value = "";
    });
  }

  /* ---------- Seal ---------- */

  var mode = "file";
  var chosen = null;
  var lastEntry = null;
  var lastText = null;

  function setMode(m) {
    mode = m;
    $("#pick-file").setAttribute("aria-checked", m === "file" ? "true" : "false");
    $("#pick-text").setAttribute("aria-checked", m === "text" ? "true" : "false");
    show($("#drop-file"), m === "file");
    show($("#paper"), m === "text");
    if (m === "text") $("#text").focus();
    readyCheck();
  }
  $("#pick-file").addEventListener("click", function () { setMode("file"); });
  $("#pick-text").addEventListener("click", function () { setMode("text"); });

  dropZone($("#drop-file"), $("#file"), function (files) {
    chosen = files[0];
    $("#drop-file").classList.add("has-file");
    $("#file-title").textContent = chosen.name;
    $("#file-sub").textContent = bytesText(chosen.size) + ". Ready to seal. It stays on this device.";
    readyCheck();
  });

  $("#text").addEventListener("input", function () {
    var n = $("#text").value.length;
    $("#text-count").textContent = R.thousands(n) + (n === 1 ? " character" : " characters");
    readyCheck();
  });

  function readyCheck() {
    var ok = supported && (mode === "file" ? !!chosen : $("#text").value.trim().length > 0);
    $("#seal").disabled = !ok;
    $("#seal-hint").textContent = ok
      ? "Takes a few seconds. Your " + (mode === "file" ? "file" : "writing") + " stays on this device."
      : (mode === "file" ? "Choose a file first." : "Write or paste something first.");
  }

  function textName(t) {
    var first = t.trim().split("\n")[0].trim();
    if (!first) return "Untitled writing";
    return first.length > 48 ? first.slice(0, 46).trim() + "…" : first;
  }

  function stepState(name, state) {
    var li = document.querySelector('#steps li[data-step="' + name + '"]');
    if (!li) return;
    li.classList.toggle("is-now", state === "now");
    li.classList.toggle("is-done", state === "done");
  }

  $("#seal").addEventListener("click", async function () {
    var input;
    $("#seal").disabled = true;
    try {
      if (mode === "file") {
        input = { kind: "file", name: chosen.name, bytes: new Uint8Array(await chosen.arrayBuffer()) };
      } else {
        var t = $("#text").value;
        input = { kind: "text", name: textName(t), bytes: OTS.utf8(t) };
        lastText = t;
      }
    } catch (e) {
      readyCheck();
      toast("That file could not be read. Try choosing it again.");
      return;
    }
    input.note = $("#note").value;

    show($("#compose"), false);
    show($("#working"), true);
    show($("#work-error"), false);
    show($("#work-back"), false);
    document.querySelectorAll("#steps li").forEach(function (li) { li.className = ""; });
    $("#step-servers").textContent = "";
    var canvas = $("#work-seal");
    R.paintSeal(canvas, { fingerprint: "", progress: 0, time: Date.now() });
    $("#proof").classList.add("is-busy");

    var newKey = false;
    try {
      stepState("fingerprint", "now");
      input.digest = await R.fingerprint(input.bytes);
      R.animateSeal(canvas, { fingerprint: OTS.hex(input.digest), time: Date.now() }, 1200);
      await wait(900);
      stepState("fingerprint", "done");

      var key = R.getKey();
      if (!key) { key = await R.makeKey(); newKey = true; }

      var answered = 0;
      var entry = await R.seal(input, key, function (step, info) {
        if (step === "sign") stepState("sign", "now");
        if (step === "send") { stepState("sign", "done"); stepState("send", "now"); }
        if (step === "calendar" && info.ok) {
          answered++;
          $("#step-servers").textContent = answered + " of " + OTS.CALENDARS.length + " answered";
        }
      });
      stepState("send", "done");
      await wait(500);
      lastEntry = entry;
      showDone(entry, key, newKey);
    } catch (e) {
      $("#work-error").textContent = e.offline
        ? "Could not reach any timestamp server. Check your connection, then try again. Nothing was lost."
        : "Something went wrong: " + e.message;
      show($("#work-error"), true);
      show($("#work-back"), true);
    } finally {
      $("#proof").classList.remove("is-busy");
      updateCount();
    }
  });

  $("#work-back").addEventListener("click", function () {
    show($("#working"), false);
    show($("#compose"), true);
    readyCheck();
  });

  async function showDone(entry, key, newKey) {
    show($("#working"), false);
    show($("#done"), true);
    var done = $("#done");
    done.classList.add("is-pending");
    done.classList.remove("is-confirmed");
    R.paintSeal($("#done-seal"), { fingerprint: entry.fingerprint, time: entry.created });
    $("#done-sub").textContent = entry.servers > 1
      ? "Its fingerprint is with " + entry.servers + " independent timestamp servers, on its way into Bitcoin. That takes a few hours. You do not need to wait."
      : "Its fingerprint is with a timestamp server, on its way into Bitcoin. That takes a few hours. You do not need to wait.";
    show($("#get-text"), entry.kind === "text");
    show($("#text-warn"), entry.kind === "text");
    $("#get-proof").classList.remove("is-done");
    $("#get-proof").textContent = "Download the proof";

    show($("#first-key"), newKey);
    if (newKey) {
      var look = await R.keyLook(key.jwk);
      $("#first-key-name").textContent = look.name.full;
      requestAnimationFrame(function () { drawPaperweight($("#first-key-pw"), look.seed); });
    }
    $("#done-title").focus({ preventScroll: true });
    $("#done").scrollIntoView({ behavior: still ? "auto" : "smooth", block: "start" });
  }

  $("#get-proof").addEventListener("click", function () {
    if (!lastEntry) return;
    var e = R.find(lastEntry.id) || lastEntry;
    download(R.bundle(e), R.proofName(e), "application/json");
    e.downloaded = true;
    R.save(e);
    flash($("#get-proof"), "Downloaded");
    updateCount();
  });
  $("#get-text").addEventListener("click", function () {
    if (lastText == null || !lastEntry) return;
    download(OTS.utf8(lastText), R.proofName(lastEntry).replace(/\.record$/, ".txt"), "text/plain;charset=utf-8");
    flash($("#get-text"), "Downloaded");
  });
  $("#get-picture").addEventListener("click", async function () {
    if (!lastEntry) return;
    await savePicture(R.find(lastEntry.id) || lastEntry);
    flash($("#get-picture"), "Saved");
  });
  $("#first-key-backup").addEventListener("click", function () { backupKey($("#first-key-backup")); });

  $("#again").addEventListener("click", function () {
    show($("#done"), false);
    show($("#compose"), true);
    chosen = null;
    lastText = null;
    $("#text").value = "";
    $("#note").value = "";
    $("#text-count").textContent = "0 characters";
    $("#drop-file").classList.remove("has-file");
    $("#file-title").textContent = "Drop a file here, or choose one";
    $("#file-sub").textContent = "An essay, a contract draft, a photo, a design. Any size. It never leaves this device.";
    readyCheck();
    $("#desk").scrollIntoView({ behavior: still ? "auto" : "smooth", block: "start" });
  });

  async function savePicture(entry) {
    var look = await R.keyLook(entry.key);
    var blob = await R.sealPicture(entry, look.name.full);
    download(blob, R.proofName(entry).replace(/\.record$/, " seal.png"), "image/png");
  }

  /* ---------- Your key ---------- */

  async function backupKey(btn) {
    var k = R.getKey();
    if (!k) return;
    var look = await R.keyLook(k.jwk);
    download(R.keyBackup(k), "Record key, " + look.name.full.replace(",", "") + ".json", "application/json");
    R.markBackedUp();
    flash(btn, "Saved. Keep it private");
    renderKey();
  }

  async function renderKey() {
    var k = R.getKey();
    show($("#my-key-backup"), !!k);
    show($("#my-key-copy"), !!k);
    show($("#my-key-pw-hint"), !!k);
    show($("#my-key-pw"), !!k);
    show($("#my-key-warn"), !!(k && !k.backedUp));
    $("#restore-label").firstChild.textContent = k ? "Restore a different key" : "Restore a key";
    if (!k) {
      $("#my-key-name").textContent = "No key yet";
      $("#my-key-text").textContent = "Record makes one the first time you seal something. Or bring back a key you saved before.";
      return;
    }
    var look = await R.keyLook(k.jwk);
    $("#my-key-name").textContent = look.name.full;
    $("#my-key-text").textContent = "Everything you seal here is signed with this key. Tell people its name, so they can recognise your records.";
    requestAnimationFrame(function () { drawPaperweight($("#my-key-pw"), look.seed); });
  }

  $("#my-key-backup").addEventListener("click", function () { backupKey($("#my-key-backup")); });
  $("#my-key-copy").addEventListener("click", async function () {
    var k = R.getKey();
    if (!k) return;
    var look = await R.keyLook(k.jwk);
    try { await navigator.clipboard.writeText(look.id); flash($("#my-key-copy"), "Copied"); }
    catch (e) { keyMsg("Your public key: " + look.id, false); }
  });

  function keyMsg(text, bad, actions) {
    var m = $("#key-msg");
    m.textContent = text;
    m.classList.toggle("is-bad", !!bad);
    if (actions) {
      var row = el("span", "link-row");
      actions.forEach(function (a) {
        var b = el("button", "tool-btn" + (a.danger ? " tool-btn--danger" : ""), a.label);
        b.type = "button";
        b.addEventListener("click", a.run);
        row.appendChild(b);
      });
      m.appendChild(row);
    }
    show(m, true);
  }

  $("#restore-file").addEventListener("change", async function () {
    var f = this.files[0];
    this.value = "";
    if (!f) return;
    var k;
    try { k = await R.readBackup(await f.text()); }
    catch (e) { keyMsg(e.message, true); return; }
    var look = await R.keyLook(k.jwk);
    var current = R.getKey();
    if (current) {
      var cur = await R.keyLook(current.jwk);
      if (cur.id === look.id) { keyMsg("That is already your key, " + look.name.full + "."); return; }
      keyMsg("This replaces " + cur.name.full + " with " + look.name.full + ". Records you already signed still check. Back up the current key first if you might want it again.", true, [
        { label: "Replace my key", danger: true, run: function () { R.useKey(k); keyMsg("Restored " + look.name.full + "."); renderKey(); } },
        { label: "Cancel", run: function () { show($("#key-msg"), false); } }
      ]);
      return;
    }
    R.useKey(k);
    keyMsg("Restored " + look.name.full + ". New records will be signed with it.");
    renderKey();
  });

  /* ---------- My records ---------- */

  function updateCount() {
    var list = R.list();
    var c = $("#mine-count");
    show(c, list.length > 0);
    c.textContent = list.length;
    var news = list.some(function (e) { return e.status === "confirmed" && !e.downloaded; });
    c.classList.toggle("has-news", news);
    c.setAttribute("aria-label", news ? list.length + " records, a finished proof is ready to download" : list.length + " records");
  }

  function renderMine() {
    renderKey();
    var list = R.list();
    var ul = $("#record-list");
    ul.textContent = "";
    show($("#records-empty"), !list.length);
    show($("#records-note"), list.length > 0);
    list.forEach(function (e) {
      var li = el("li", "rec" + (e.status === "confirmed" && !e.downloaded ? " is-new" : ""));
      var c = el("canvas");
      c.setAttribute("aria-hidden", "true");
      li.appendChild(c);

      var body = el("div", "rec-body");
      body.appendChild(el("p", "rec-name", e.name));
      body.appendChild(el("p", "rec-meta", "Sealed " + R.shortDate(e.created) + " at " + R.clock(e.created) + " · " + bytesText(e.size)));
      var st = e.status === "confirmed"
        ? el("p", "rec-status rec-status--confirmed", "In Bitcoin block " + R.thousands(e.block.height) + ", " + R.shortDate(e.block.time * 1000))
        : el("p", "rec-status rec-status--pending", "Waiting for Bitcoin");
      body.appendChild(st);
      li.appendChild(body);

      var actions = el("div", "rec-actions");
      var dl = el("button", "tool-btn", e.status === "confirmed" && !e.downloaded ? "Download finished proof" : "Download proof");
      dl.type = "button";
      dl.addEventListener("click", function () {
        var fresh = R.find(e.id) || e;
        download(R.bundle(fresh), R.proofName(fresh), "application/json");
        fresh.downloaded = true;
        R.save(fresh);
        li.classList.remove("is-new");
        dl.textContent = "Downloaded";
        updateCount();
      });
      var pic = el("button", "tool-btn", "Picture");
      pic.type = "button";
      pic.addEventListener("click", function () { savePicture(R.find(e.id) || e); });
      var del = el("button", "tool-btn tool-btn--danger", "Delete");
      del.type = "button";
      del.addEventListener("click", function () {
        if (li.querySelector(".rec-confirm")) return;
        var conf = el("div", "rec-confirm");
        conf.appendChild(el("span", null, "Remove from this browser? A proof you downloaded still works."));
        var yes = el("button", "tool-btn tool-btn--danger", "Remove");
        yes.type = "button";
        yes.addEventListener("click", function () { R.remove(e.id); renderMine(); updateCount(); });
        var no = el("button", "tool-btn", "Keep");
        no.type = "button";
        no.addEventListener("click", function () { conf.remove(); });
        conf.appendChild(yes); conf.appendChild(no);
        li.appendChild(conf);
      });
      actions.appendChild(dl); actions.appendChild(pic); actions.appendChild(del);
      li.appendChild(actions);
      ul.appendChild(li);

      requestAnimationFrame(function () {
        R.paintSeal(c, {
          fingerprint: e.fingerprint,
          height: e.block ? e.block.height : null,
          time: e.block ? e.block.time * 1000 : e.created
        });
      });
    });
  }

  /* ---------- Check ---------- */

  var tray = { proof: null, original: null };

  dropZone($("#drop-check"), $("#check-files"), async function (files) {
    show($("#check-error"), false);
    for (var i = 0; i < files.length; i++) {
      var f = files[i];
      var bytes = new Uint8Array(await f.arrayBuffer());
      var read = null;
      try { read = R.readProof(bytes); }
      catch (e) { showCheckError(f.name + ": " + e.message); continue; }
      if (read) tray.proof = { name: f.name, bytes: bytes };
      else tray.original = { name: f.name, bytes: bytes, size: f.size };
    }
    renderTray();
  });

  function renderTray() {
    var ul = $("#tray");
    ul.textContent = "";
    [["proof", "Proof"], ["original", "Original"]].forEach(function (pair) {
      var item = tray[pair[0]];
      if (!item) return;
      var li = el("li");
      li.appendChild(el("span", "tray-kind" + (pair[0] === "proof" ? " tray-kind--proof" : ""), pair[1]));
      li.appendChild(el("span", "tray-name", item.name));
      var x = el("button", "tray-x", "×");
      x.type = "button";
      x.setAttribute("aria-label", "Remove " + item.name);
      x.addEventListener("click", function () { tray[pair[0]] = null; renderTray(); });
      li.appendChild(x);
      ul.appendChild(li);
    });
    $("#check-go").disabled = !tray.proof || !supported;
    if (tray.proof && !tray.original && !$("#check-text").value) {
      $("#check-go").textContent = "Check the proof";
    } else {
      $("#check-go").textContent = "Check it";
    }
  }
  $("#check-text").addEventListener("input", renderTray);

  function showCheckError(t) {
    $("#check-error").textContent = t;
    show($("#check-error"), true);
  }

  async function digestFor(read, bytes) {
    if (read.kind === "record" || read.proof.hashTag === 0x08) return OTS.sha256(bytes);
    if (read.proof.hashTag === 0x02) return new Uint8Array(await crypto.subtle.digest("SHA-1", bytes));
    if (read.proof.hashTag === 0x03) return OTS.ripemd160(bytes);
    return null;
  }

  var checked = null;

  $("#check-go").addEventListener("click", async function () {
    var go = $("#check-go");
    if (!tray.proof) return;
    go.disabled = true;
    go.textContent = "Checking…";
    show($("#check-error"), false);
    $("#proof").classList.add("is-busy");
    try {
      var read = R.readProof(tray.proof.bytes);
      var res = await R.check(read);

      var orig = tray.original ? tray.original.bytes : null;
      var pasted = $("#check-text").value;
      if (!orig && pasted) orig = OTS.utf8(pasted);
      var match = "none";
      if (orig) {
        var d = await digestFor(read, orig);
        var want = read.kind === "record" ? read.cert.fingerprint : OTS.hex(read.proof.digest);
        match = d && OTS.hex(d) === want ? "good" : "bad";
      }

      if (read.kind === "record" && res.bitcoin && res.upgraded) R.adopt(res.id, read.proof, res.bitcoin);
      checked = { read: read, res: res };
      showVerdict(read, res, match, !!tray.original, !!(pasted && !tray.original));
      updateCount();
    } catch (e) {
      showCheckError("Could not check that proof: " + e.message);
    } finally {
      $("#proof").classList.remove("is-busy");
      go.disabled = false;
      renderTray();
    }
  });

  function fact(state, title, text, extra) {
    var li = el("li", "fact fact--" + state);
    var mark = { good: "✓", bad: "×", wait: "…", none: "–" }[state];
    li.appendChild(el("span", "fact-mark", mark)).setAttribute("aria-hidden", "true");
    var body = el("div");
    var h = el("h3");
    if (typeof title === "string") h.textContent = title; else h.appendChild(title);
    body.appendChild(h);
    if (text) body.appendChild(el("p", null, text));
    if (extra) body.appendChild(extra);
    li.appendChild(body);
    li.setAttribute("aria-label", { good: "Passed: ", bad: "Failed: ", wait: "Waiting: ", none: "Not checked: " }[state] + h.textContent);
    return li;
  }

  function showVerdict(read, res, match, hadFile, hadText) {
    show($("#check-in"), false);
    var v = $("#verdict");
    show(v, true);
    var facts = $("#facts");
    facts.textContent = "";
    var isRecord = read.kind === "record";
    var signerName = res.signer ? res.signer.name.full : "";
    var what = hadText ? "writing" : "file";

    // 1. The file
    if (match === "good") facts.appendChild(fact("good", "Unchanged. This is the exact " + what + " that was sealed.", "Every byte matches the fingerprint in the proof."));
    else if (match === "bad") facts.appendChild(fact("bad", "This is not the " + what + " that was sealed.", "It has changed, even if only slightly, or it is a different " + what + ". One changed comma is enough to fail."));
    else facts.appendChild(fact("none", "Add the original to confirm it matches.", "The proof shows what was sealed. Drop in the file, or paste the writing, to check you have that exact thing."));

    // 2. Who
    if (isRecord) {
      if (res.signature === "good") {
        var t = document.createElement("span");
        t.appendChild(document.createTextNode("Signed by "));
        t.appendChild(el("span", "fact-name", signerName));
        var signer = el("div", "fact-signer");
        var pw = el("canvas");
        pw.setAttribute("aria-hidden", "true");
        signer.appendChild(pw);
        signer.appendChild(el("p", null, "If the author told you their key's name, check it matches. The name comes from their key, so nobody else can carry it."));
        facts.appendChild(fact("good", t, null, signer));
        requestAnimationFrame(function () { drawPaperweight(pw, res.signer.seed); });
      } else {
        facts.appendChild(fact("bad", "The signature does not match.", "Someone has changed the certificate after it was signed. Do not trust this proof."));
      }
    } else {
      facts.appendChild(fact("none", "No signature.", "This is a plain OpenTimestamps proof. It shows when, not who."));
    }

    // 3. When
    var when = null;
    if (!res.linked) {
      facts.appendChild(fact("bad", "The date proof belongs to something else.", "The timestamp inside does not match this certificate. Do not trust this proof."));
    } else if (res.bitcoin) {
      when = res.bitcoin.time * 1000;
      facts.appendChild(fact("good", "Existed by " + R.longDate(when) + ", " + R.clock(when) + ".",
        "Written into Bitcoin block " + R.thousands(res.bitcoin.height) + ". Block times are accurate to within a couple of hours. Checked against " + res.bitcoin.source.replace(/^https:\/\/|\/api$/g, "") + "."));
    } else if (res.bitcoinBad) {
      facts.appendChild(fact("bad", "The date does not match Bitcoin.", res.bitcoinBad));
    } else if (res.offline) {
      facts.appendChild(fact("wait", "Could not reach Bitcoin to check the date.", "Connect to the internet and check again. Nothing is wrong with the proof."));
    } else {
      var sealedText = isRecord && read.cert.sealed ? " It was sealed on " + R.longDate(Date.parse(read.cert.sealed)) + ", by the signer's clock." : "";
      facts.appendChild(fact("wait", "Waiting for Bitcoin.", "The timestamp servers have it, and Bitcoin usually confirms it within a few hours. Check again later." + sealedText));
    }

    // The headline
    var bad = match === "bad" || (isRecord && res.signature !== "good") || !res.linked || !!res.bitcoinBad;
    var title, sub;
    v.classList.toggle("is-bad", bad);
    v.classList.toggle("is-good", !bad && !!res.bitcoin);
    if (bad) {
      title = "Does not match.";
      sub = "Something here is not what was sealed. See below for which part.";
    } else if (res.bitcoin) {
      var who = isRecord ? " signed by " + signerName : "";
      if (match === "good") { title = "Proven."; sub = "This exact " + what + who + " existed by " + R.longDate(when) + "."; }
      else { title = "The proof is genuine."; sub = "Something" + who + " existed by " + R.longDate(when) + ". Add the original to show it is this one."; }
    } else if (res.offline) {
      title = "Not finished checking.";
      sub = "Record could not reach the internet to look up Bitcoin.";
    } else {
      title = "Not in Bitcoin yet.";
      sub = match === "good" ? "The " + what + " matches and the signature is good. The date will be final within a few hours." : "The signature is good. The date will be final within a few hours.";
      if (!isRecord) sub = "The date will be final within a few hours.";
    }
    $("#verdict-title").textContent = title;
    $("#verdict-sub").textContent = sub;

    R.paintSeal($("#verdict-seal"), {
      fingerprint: isRecord ? read.cert.fingerprint : OTS.hex(read.proof.digest).padEnd(64, "0").slice(0, 64),
      height: res.bitcoin ? res.bitcoin.height : null,
      time: when || (isRecord ? Date.parse(read.cert.sealed) : null)
    });

    // The certificate, in plain terms
    var cert = $("#cert");
    cert.textContent = "";
    show($("#verdict-cert"), isRecord);
    if (isRecord) {
      var c = read.cert;
      [["Name", c.name], ["Note", c.note], ["Size", bytesText(c.size)],
        ["Sealed", c.sealed ? R.longDate(Date.parse(c.sealed)) + ", " + R.clock(Date.parse(c.sealed)) + " (signer's clock)" : ""],
        ["Fingerprint", c.fingerprint, true], ["Key", c.key, true]].forEach(function (row) {
        if (!row[1]) return;
        cert.appendChild(el("dt", null, row[0]));
        cert.appendChild(el("dd", row[2] ? "mono" : null, row[1]));
      });
    }

    show($("#verdict-save"), !!(res.upgraded && res.bitcoin));
    $("#verdict-title").focus({ preventScroll: true });
    v.scrollIntoView({ behavior: still ? "auto" : "smooth", block: "start" });
  }

  $("#verdict-save").addEventListener("click", function () {
    if (!checked) return;
    var read = checked.read;
    if (read.kind === "record") {
      var entry = {
        name: read.cert.name, certificate: read.certificate, key: read.key,
        ots: R.b64u(OTS.serialize(read.proof))
      };
      download(R.bundle(entry), R.proofName(entry), "application/json");
    } else {
      download(OTS.serialize(read.proof), tray.proof ? tray.proof.name : "proof.ots", "application/octet-stream");
    }
    flash($("#verdict-save"), "Downloaded");
  });

  $("#check-again").addEventListener("click", function () {
    show($("#verdict"), false);
    show($("#check-in"), true);
    tray = { proof: null, original: null };
    $("#check-text").value = "";
    $("#paste").open = false;
    renderTray();
  });

  /* ---------- What this page sends ---------- */

  if (GC.watchRequests) {
    GC.watchRequests(function (s) { $("#proof-count").textContent = s.other; });
  }
  $("#proof").addEventListener("click", function () {
    document.querySelector(".proof").scrollIntoView({ behavior: still ? "auto" : "smooth" });
  });

  (function hosts() {
    var ul = $("#hosts");
    function add(url, what) {
      var li = el("li", null, url.replace(/^https:\/\//, "").replace(/\/api$/, "") + " ");
      li.appendChild(el("span", null, what));
      ul.appendChild(li);
    }
    OTS.CALENDARS.forEach(function (u) { add(u, "sealing"); });
    OTS.UPGRADE_HOSTS.forEach(function (u) { add(u, "finishing"); });
    OTS.EXPLORERS.forEach(function (u) { add(u, "checking"); });
  })();

  (function csp() {
    var out = $("#csp");
    var meta = document.querySelector('meta[http-equiv="Content-Security-Policy"]');
    if (!out || !meta) return;
    meta.content.split(";").forEach(function (rule, i, all) {
      rule = rule.trim();
      if (!rule) return;
      var parts = rule.split(/\s+/);
      var k = document.createElement("span"); k.className = "k"; k.textContent = parts.shift();
      out.appendChild(k);
      out.appendChild(document.createTextNode(" " + parts.join(" ") + (i < all.length - 1 ? ";\n" : "")));
    });
  })();

  /* ---------- Start ---------- */

  setMode("file");
  setTab(location.hash === "#check" ? "check" : location.hash === "#mine" ? "mine" : "seal");
  updateCount();
  renderTray();

  // Quietly finish anything still waiting for Bitcoin.
  if (supported && R.list().some(function (e) { return e.status === "pending"; })) {
    $("#proof").classList.add("is-busy");
    R.finishPending().then(function (done) {
      $("#proof").classList.remove("is-busy");
      if (!done.length) return;
      updateCount();
      if (!$("#pane-mine").hidden) renderMine();
      toast(done.length === 1
        ? "“" + done[0].name + "” is now in Bitcoin block " + R.thousands(done[0].block.height) + ". Download the finished proof from My records."
        : done.length + " records are now in Bitcoin. Download the finished proofs from My records.");
    });
  }
})();
