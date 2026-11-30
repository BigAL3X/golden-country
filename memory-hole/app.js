/*
  Memory Hole: the page.

  Two ways in:
    No # in the address: the desk. Write a message or choose a file, seal it, hand it over.
    #seal=… in the address: an envelope. Enter the passphrase, read it, send it to the memory hole.

  The sealed part of a link is read once into memory, then removed from the address bar
  so it does not sit in this page's address while you read.
*/
(function () {
  "use strict";
  var GC = window.GC || {};
  var M = window.MemoryHole;
  var $ = function (s) { return document.querySelector(s); };
  var still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  function wait(ms) { return new Promise(function (r) { setTimeout(r, still ? 0 : ms); }); }
  function show(el, on) { el.hidden = !on; }
  function bytesText(n) {
    if (n < 1024) return n + " bytes";
    if (n < 1048576) return (n / 1024).toFixed(1) + " KB";
    return (n / 1048576).toFixed(1) + " MB";
  }

  var urls = [];
  function blobUrl(bytes, type) {
    var u = URL.createObjectURL(new Blob([bytes], { type: type || "application/octet-stream" }));
    urls.push(u);
    return u;
  }
  function forgetUrls() { urls.forEach(function (u) { URL.revokeObjectURL(u); }); urls = []; }

  var supported = M.supported();
  if (!supported) show($("#unsupported"), true);

  /* ---------- The desk ---------- */

  var mode = "text";
  var chosen = null;      // the File to seal
  var ownPass = false;
  var generated = "";

  function newWords() {
    generated = M.passphrase(6);
    $("#pass-words").textContent = generated;
  }
  newWords();

  function passphrase() { return ownPass ? $("#pass-input").value : generated; }

  function ready() {
    var okPass = ownPass ? M.strength($("#pass-input").value).bits > 0 : !!generated;
    var okBody = mode === "text" ? $("#message").value.trim().length > 0 : mode === "file" ? !!chosen : false;
    $("#seal").disabled = !(supported && okPass && okBody);
  }

  function setTab(next) {
    mode = next;
    ["text", "file", "open"].forEach(function (t) {
      $("#tab-" + t).setAttribute("aria-selected", String(t === next));
      show($("#pane-" + t), t === next);
    });
    show($("#pass-box"), next !== "open");
    show($("#seal"), next !== "open");
    ready();
  }
  ["text", "file", "open"].forEach(function (t) {
    $("#tab-" + t).addEventListener("click", function () { setTab(t); });
  });

  // Warn if the message looks like a Bitcoin recovery phrase: 12 to 24 plain words.
  function looksLikeSeed(text) {
    var words = String(text).trim().toLowerCase().split(/\s+/);
    return [12, 15, 18, 21, 24].indexOf(words.length) > -1 &&
      words.every(function (w) { return /^[a-z]{3,8}$/.test(w); });
  }

  $("#message").addEventListener("input", function () {
    $("#count").textContent = $("#message").value.length.toLocaleString("en-GB");
    $("#seed-warn").hidden = !looksLikeSeed($("#message").value);
    ready();
  });

  $("#pass-new").addEventListener("click", function () {
    ownPass = false;
    show($("#pass-own-box"), false);
    show($("#pass-words"), true);
    $("#pass-own").textContent = "Use my own";
    newWords();
    ready();
  });
  $("#pass-own").addEventListener("click", function () {
    ownPass = !ownPass;
    show($("#pass-own-box"), ownPass);
    show($("#pass-words"), !ownPass);
    $("#pass-own").textContent = ownPass ? "Use generated words" : "Use my own";
    if (ownPass) $("#pass-input").focus();
    ready();
  });
  $("#pass-input").addEventListener("input", function () {
    var s = M.strength($("#pass-input").value);
    var meter = $("#pass-meter");
    meter.textContent = s.bits ? s.word + ". About " + s.bits + " bits." + (s.word === "Weak" ? " Someone could guess this. Use the generated words." : "") : "";
    meter.className = "pass-meter pass-meter--" + s.word.toLowerCase();
    ready();
  });

  function pickFile(f) {
    if (!f) return;
    if (f.size > M.MAX_FILE) {
      chosen = null;
      $("#file-title").textContent = f.name;
      $("#file-sub").textContent = "That is " + bytesText(f.size) + ". The limit is 50 MB, so it fits in your phone's memory.";
      ready();
      return;
    }
    chosen = f;
    $("#drop-file").classList.add("has-file");
    $("#file-title").textContent = f.name;
    $("#file-sub").textContent = bytesText(f.size) + ". Ready to seal. It has not left this device.";
    ready();
  }
  $("#file").addEventListener("change", function (e) { pickFile(e.target.files[0]); });

  function dropZone(el, onFile) {
    ["dragenter", "dragover"].forEach(function (t) {
      el.addEventListener(t, function (e) { e.preventDefault(); el.classList.add("is-over"); });
    });
    ["dragleave", "drop"].forEach(function (t) {
      el.addEventListener(t, function () { el.classList.remove("is-over"); });
    });
    el.addEventListener("drop", function (e) {
      e.preventDefault();
      var f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
      if (f) onFile(f);
    });
  }
  dropZone($("#drop-file"), pickFile);

  /* ---------- Sealing ---------- */

  var lastSealed = null;

  $("#seal").addEventListener("click", function () {
    if ($("#seal").disabled) return;
    var pass = passphrase();
    $("#seal").disabled = true;
    $("#seal-label").textContent = "Sealing";

    var body = mode === "text"
      ? Promise.resolve({ header: { t: "text" }, bytes: new TextEncoder().encode($("#message").value) })
      : chosen.arrayBuffer().then(function (buf) {
        return { header: { t: "file", name: chosen.name, type: chosen.type || "", size: chosen.size }, bytes: new Uint8Array(buf) };
      });

    // The paper goes into the slot while the seal is made.
    document.body.classList.add("is-feeding");
    var ceremony = wait(1100);

    body.then(function (b) { return M.seal(mode, b.header, b.bytes, pass); })
      .then(function (sealed) {
        lastSealed = sealed;
        return Promise.all([M.sealName(sealed), ceremony]);
      })
      .then(function (r) {
        var nm = r[0];
        document.body.classList.remove("is-feeding");
        show($("#desk"), false);
        show($("#sealed"), true);
        $("#seal-name").textContent = nm.full;
        $("#seal-name-inline").textContent = nm.full;
        $("#hand-pass").textContent = ownPass ? "Your own passphrase" : pass;
        var isText = mode === "text";
        show($("#link-row"), isText);
        show($("#file-row"), !isText);
        $("#send-title").textContent = isText ? "Send the link" : "Send the sealed file";
        $("#send-text").textContent = isText
          ? "By message, email, anything. It holds only sealed gibberish."
          : "Attach it to an email or message, or copy it to a USB stick. They open it on this page, under Open a .hole file.";
        if (isText) {
          var link = M.toLink(lastSealed);
          $("#link").value = link;
          show($("#share"), !!navigator.share);
        } else {
          var save = $("#save-hole");
          save.href = blobUrl(lastSealed, "application/octet-stream");
          save.download = chosen.name.replace(/[\\/:*?"<>|]+/g, "_") + ".hole";
        }
        document.body.classList.add("is-sealed");
        $("#sealed").scrollIntoView({ behavior: still ? "auto" : "smooth", block: "start" });
      })
      .catch(function () {
        document.body.classList.remove("is-feeding");
        $("#seal-label").textContent = "Something went wrong. Try again.";
        $("#seal").disabled = false;
      });
  });

  $("#copy").addEventListener("click", function () {
    var link = $("#link").value;
    var done = function () { $("#copy").textContent = "Copied"; setTimeout(function () { $("#copy").textContent = "Copy link"; }, 2000); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(link).then(done, function () { $("#link").select(); });
    else { $("#link").select(); document.execCommand && document.execCommand("copy"); done(); }
  });
  $("#link").addEventListener("focus", function () { this.select(); });
  $("#share").addEventListener("click", function () {
    navigator.share({ title: "A sealed message", text: "A sealed message for you. I will tell you the passphrase another way.", url: $("#link").value }).catch(function () {});
  });

  $("#again").addEventListener("click", function () {
    forgetUrls();
    lastSealed = null;
    chosen = null;
    $("#message").value = "";
    $("#count").textContent = "0";
    $("#file").value = "";
    $("#drop-file").classList.remove("has-file");
    $("#file-title").textContent = "Drop a file here, or choose one";
    $("#file-sub").textContent = "A passport scan, a contract, a photo. Up to 50 MB. It never leaves this device.";
    $("#link").value = "";
    $("#seal-label").textContent = "Seal it";
    document.body.classList.remove("is-sealed");
    show($("#sealed"), false);
    show($("#desk"), true);
    if (!ownPass) newWords();
    ready();
    window.scrollTo({ top: 0, behavior: still ? "auto" : "smooth" });
  });

  /* ---------- Opening ---------- */

  var incoming = null;

  function receive(sealed, fromLink) {
    var info = M.inspect(sealed);
    show($("#desk"), false);
    show($("#receive"), true);
    if (!info || !info.kind) {
      $("#r-kind").textContent = "A damaged envelope";
      $("#r-seal-name").textContent = "Unreadable";
      show($("#r-form"), false);
      var err = $("#r-error");
      err.textContent = info && info.error === "version"
        ? "This was sealed by a newer version of Memory Hole. Reload the page and try again."
        : (fromLink ? "This link is incomplete. Messaging apps sometimes cut long links. Ask for it again, or ask for a .hole file instead." : "This is not a sealed file from Memory Hole.");
      show(err, true);
      show($("#r-form"), true);
      $("#r-pass").disabled = true; $("#r-open").disabled = true;
      return;
    }
    incoming = sealed;
    $("#r-kind").textContent = info.kind === "file" ? "A sealed file" : "A sealed message";
    M.sealName(sealed).then(function (nm) { $("#r-seal-name").textContent = nm.full; });
    if (!supported) { $("#r-pass").disabled = true; $("#r-open").disabled = true; }
    else setTimeout(function () { $("#r-pass").focus(); }, 300);
  }

  var fromLink = M.fromHash(location.hash);
  if (location.hash.indexOf("#seal=") === 0) {
    // Read it, then take it out of the address bar.
    try { history.replaceState(null, "", location.pathname + location.search); } catch (e) {}
    receive(fromLink || new Uint8Array(0), true);
  }

  $("#open-file").addEventListener("change", function (e) {
    var f = e.target.files[0];
    if (!f) return;
    f.arrayBuffer().then(function (buf) { receive(new Uint8Array(buf), false); });
  });
  dropZone($("#drop-open"), function (f) { f.arrayBuffer().then(function (buf) { receive(new Uint8Array(buf), false); }); });

  $("#r-form").addEventListener("submit", function (e) {
    e.preventDefault();
    if (!incoming) return;
    var btn = $("#r-open");
    btn.disabled = true;
    btn.textContent = "Opening";
    show($("#r-error"), false);
    M.open(incoming, $("#r-pass").value).then(function (res) {
      document.body.classList.add("is-breaking");
      return wait(900).then(function () { return res; });
    }).then(function (res) {
      show($("#receive"), false);
      show($("#opened"), true);
      document.body.classList.remove("is-breaking");
      document.body.classList.add("is-open");
      $("#r-pass").value = "";
      if (res.kind === "text" || res.header.t === "text") {
        $("#read-text").textContent = new TextDecoder().decode(res.bytes);
        show($("#copy-text"), true);
      } else {
        show($("#read-text"), false);
        show($("#read-file"), true);
        show($("#copy-text"), false);
        $("#read-file-name").textContent = res.header.name || "file";
        $("#read-file-meta").textContent = bytesText(res.bytes.length) + (res.header.type ? " · " + res.header.type : "");
        var a = $("#read-file-save");
        a.href = blobUrl(res.bytes, res.header.type);
        a.download = res.header.name || "file";
      }
      incoming = null;
    }).catch(function () {
      btn.disabled = false;
      btn.textContent = "Break the seal";
      var err = $("#r-error");
      err.textContent = "That passphrase does not open this seal. Check each word. Capitals and spaces do not matter.";
      show(err, true);
      $("#r-envelope").classList.remove("is-shaking");
      void $("#r-envelope").offsetWidth;
      $("#r-envelope").classList.add("is-shaking");
    });
  });

  $("#copy-text").addEventListener("click", function () {
    var t = $("#read-text").textContent;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(t).then(function () {
        $("#copy-text").textContent = "Copied";
        setTimeout(function () { $("#copy-text").textContent = "Copy text"; }, 2000);
      });
    }
  });

  /* ---------- Into the memory hole ---------- */

  $("#burn").addEventListener("click", function () {
    var paper = $("#read-paper");
    var canvas = $("#embers");
    show($("#opened-tools"), false);

    function finish() {
      $("#read-text").textContent = "";
      forgetUrls();
      show($("#opened"), false);
      show($("#gone"), true);
      document.body.classList.remove("is-open");
      try { history.replaceState(null, "", location.pathname); } catch (e) {}
    }
    if (still) return finish();

    var r = paper.getBoundingClientRect();
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var W = r.width, H = r.height + 160;
    canvas.width = W * dpr; canvas.height = H * dpr;
    canvas.style.width = W + "px"; canvas.style.height = H + "px";
    var ctx = canvas.getContext("2d");
    ctx.scale(dpr, dpr);
    var parts = [], start = performance.now(), DUR = 1500;

    (function frame(now) {
      var t = Math.min(1, (now - start) / DUR);
      var burnt = t * 108; // percent of the paper consumed, from the bottom up
      paper.style.setProperty("--burn", burnt.toFixed(2) + "%");
      var edgeY = 160 + r.height * (1 - Math.min(1, burnt / 100));

      for (var i = 0; i < 6 && t < 1; i++) {
        parts.push({ x: Math.random() * W, y: edgeY, vx: (Math.random() - 0.5) * 0.6, vy: -0.6 - Math.random() * 1.6, life: 1, s: 0.8 + Math.random() * 2 });
      }
      ctx.clearRect(0, 0, W, H);
      if (t < 1) {
        var g = ctx.createLinearGradient(0, edgeY - 10, 0, edgeY + 6);
        g.addColorStop(0, "rgba(255, 170, 70, 0)");
        g.addColorStop(0.6, "rgba(255, 150, 60, 0.85)");
        g.addColorStop(1, "rgba(120, 40, 10, 0)");
        ctx.fillStyle = g;
        ctx.fillRect(0, edgeY - 10, W, 16);
      }
      parts.forEach(function (p) {
        p.x += p.vx; p.y += p.vy; p.vy *= 0.995; p.life -= 0.022;
        if (p.life <= 0) return;
        ctx.fillStyle = "rgba(255, " + (140 + p.life * 90 | 0) + ", 70, " + p.life.toFixed(3) + ")";
        ctx.beginPath(); ctx.arc(p.x, p.y, p.s * p.life, 0, Math.PI * 2); ctx.fill();
      });
      parts = parts.filter(function (p) { return p.life > 0; });
      if (t < 1 || parts.length) requestAnimationFrame(frame);
      else { ctx.clearRect(0, 0, W, H); finish(); }
    })(start);
  });

  /* ---------- Proof ---------- */

  if (GC.watchRequests) {
    GC.watchRequests(function (s) {
      $("#proof-count").textContent = s.other;
      $("#proof-big").textContent = s.other === 0 ? "nothing" : s.other + " requests. That should never happen";
      $("#proof").classList.toggle("is-breached", s.other > 0);
    });
  }
  $("#proof").addEventListener("click", function () {
    document.querySelector(".proof").scrollIntoView({ behavior: still ? "auto" : "smooth" });
  });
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

  setTab("text");
})();
