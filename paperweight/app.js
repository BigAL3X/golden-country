/*
  Paperweight: the page.
  Paste a key, grow its paperweight, say its name, check it against your saved keys,
  compare two keys, change one character to see the difference, save a card.
*/
(function () {
  "use strict";
  var GC = window.GC || {};
  var P = window.Paperweight;
  var $ = function (s) { return document.querySelector(s); };
  var still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function make(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }

  /* ---------- The vitrine ---------- */

  var canvas = $("#pw"), ctx = canvas.getContext("2d");
  var W = 0, dpr = 1;
  var model = P.emptyModel(), current = null;
  var angle = model.spin, grown = 1, bornAt = 0;
  var drag = null, idleSpin = 0.22, lastT = performance.now(), running = true;

  function size() {
    var r = canvas.getBoundingClientRect();
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = r.width;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(W * dpr);
  }

  function paint(now) {
    var dt = Math.min(0.05, (now - lastT) / 1000);
    lastT = now;
    if (!drag && !still) angle += dt * idleSpin;
    grown = still ? 1 : Math.min(1, (now - bornAt) / 1600);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, W);
    P.draw(ctx, W, model, angle, { grow: grown < 1 ? 1 - Math.pow(1 - grown, 2) : 1 });
  }

  function loop(now) {
    paint(now);
    if (running) requestAnimationFrame(loop);
  }

  canvas.addEventListener("pointerdown", function (e) {
    drag = { x: e.clientX, a: angle };
    canvas.setPointerCapture(e.pointerId);
    $("#hint").classList.add("is-gone");
  });
  canvas.addEventListener("pointermove", function (e) {
    if (!drag) return;
    angle = drag.a + (e.clientX - drag.x) * 0.012;
    if (still) paint(performance.now());
  });
  ["pointerup", "pointercancel"].forEach(function (t) {
    canvas.addEventListener(t, function () { drag = null; });
  });

  if ("IntersectionObserver" in window) {
    new IntersectionObserver(function (e) {
      var vis = e[0].isIntersecting && !still;
      if (vis && !running) { running = true; lastT = performance.now(); requestAnimationFrame(loop); }
      if (!vis) running = false;
    }).observe(canvas);
  }

  size();
  window.addEventListener("resize", function () { size(); if (still) paint(performance.now()); });
  if (still) { running = false; paint(performance.now()); } else requestAnimationFrame(loop);

  /* ---------- Reading what you paste ---------- */

  var input = $("#key");
  var original = null;   // the key before "Change one character"
  var timer = 0;

  function setModel(m, fresh) {
    model = m;
    if (fresh) { bornAt = performance.now(); angle = m.spin; }
    if (still) paint(performance.now() + 5000);
  }

  function update(fromMutate) {
    var text = input.value;
    $("#clear").hidden = !text.trim();
    if (!fromMutate) { original = null; $("#mutate-note").hidden = true; $("#mutate").textContent = "Change one character"; }
    var key = P.read(text);
    $("#save-form").hidden = true;

    if (!key) {
      current = null;
      $("#result").hidden = true;
      $("#danger").hidden = true;
      canvas.setAttribute("aria-label", "An empty glass paperweight. Paste a key to grow the coral inside it.");
      setModel(P.emptyModel(), true);
      return;
    }
    if (key.danger) {
      current = null;
      $("#result").hidden = true;
      $("#danger").hidden = false;
      $("#danger-title").textContent = key.type + ". Stop.";
      $("#danger-text").textContent = key.check.note;
      setModel(P.emptyModel(), true);
      return;
    }

    $("#danger").hidden = true;
    var seed = P.seed(key);
    var m = P.model(seed);
    var nm = P.name(seed);
    var isNew = !current || P.id(current) !== P.id(key);
    current = key;
    current.name = nm;
    current.model = m;
    if (isNew) setModel(m, true);

    $("#result").hidden = false;
    $("#type").textContent = key.type;
    var check = $("#check");
    check.textContent = key.check.note;
    check.className = "check check--" + key.check.state;
    $("#extra").hidden = !key.extra;
    $("#extra").textContent = key.extra || "";
    $("#name1").textContent = nm.first + ",";
    $("#name2").textContent = " " + nm.second;
    canvas.setAttribute("aria-label", "A glass paperweight with " + m.palette.name + " " + m.form.name + " coral. Its name is " + nm.full + ".");
    bookStatus();
  }

  input.addEventListener("input", function () {
    clearTimeout(timer);
    timer = setTimeout(function () { update(false); }, 140);
  });

  $("#clear").addEventListener("click", function () { input.value = ""; update(false); input.focus(); });

  $("#paste").addEventListener("click", function () {
    if (navigator.clipboard && navigator.clipboard.readText) {
      navigator.clipboard.readText().then(function (t) { input.value = t; update(false); })
        .catch(function () { input.focus(); flash("Press and hold in the box, then choose Paste."); });
    } else { input.focus(); flash("Press and hold in the box, then choose Paste."); }
  });

  var EXAMPLES = [
    { value: "1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa", note: "The first Bitcoin address ever, from the genesis block." },
    { value: "bc1qw508d6qejxtdg4y5r3zarvary0c5xw7kv8f3t4", note: "A standard example SegWit address." },
    { value: "npub10elfcs4fr0l0r8af98jlmgdh9c8tcxjvz9qkw038js35mp4dma8qzvjptg", note: "An example Nostr public key." },
    { value: "4AEE 18F8 3AFD EB23 3F3D  2F9E 5C14 AFC3 0F1F 3F95", note: "An example PGP fingerprint." }
  ];
  var exIndex = 0;
  $("#example").addEventListener("click", function () {
    var ex = EXAMPLES[exIndex++ % EXAMPLES.length];
    input.value = ex.value;
    update(false);
    flash(ex.note);
  });

  function flash(text) {
    var hint = $("#hint");
    hint.textContent = text;
    hint.classList.remove("is-gone");
    clearTimeout(flash.t);
    flash.t = setTimeout(function () { hint.textContent = "Drag to turn it"; }, 4200);
  }

  /* ---------- One character ---------- */

  var ALPHA = {
    bech32: "qpzry9x8gf2tvdw0s3jn54khce6mua7l",
    base58: "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz",
    hex: "0123456789abcdef"
  };
  $("#mutate").addEventListener("click", function () {
    if (original != null) {
      input.value = original;
      original = null;
      update(false);
      return;
    }
    var text = input.value.trim();
    if (!text) return;
    var alpha = /^(bc|tb|npub)1/i.test(text) ? ALPHA.bech32 : /^[0-9a-fA-F\s:]+$/.test(text) ? ALPHA.hex : ALPHA.base58;
    var positions = [];
    for (var i = 0; i < text.length; i++) if (alpha.indexOf(text[i].toLowerCase()) > -1 || alpha.indexOf(text[i]) > -1) positions.push(i);
    if (!positions.length) return;
    var pos = positions[Math.floor(positions.length / 2)];
    var was = text[pos];
    var idx = alpha.indexOf(was.toLowerCase()) > -1 ? alpha.indexOf(was.toLowerCase()) : alpha.indexOf(was);
    var now = alpha[(idx + 7) % alpha.length];
    if (was === was.toUpperCase() && alpha === ALPHA.hex) now = now.toUpperCase();
    var before = current ? current.name.full : "";
    original = text;
    input.value = text.slice(0, pos) + now + text.slice(pos + 1);
    update(true);
    $("#mutate").textContent = "Put it back";
    var note = $("#mutate-note");
    note.hidden = false;
    note.textContent = "Character " + (pos + 1) + " changed from “" + was + "” to “" + now + "”. It was " + before + ". Now it is " + (current ? current.name.full : "") + ". " +
      (current && current.check.state === "bad" ? "The checksum now fails too. " : "") + "A completely different paperweight.";
  });

  /* ---------- Your keys ---------- */

  var bookOK = P.book.available();
  function bookStatus() {
    var el = $("#book-status");
    if (!current || !bookOK) { el.hidden = true; return; }
    var hit = P.book.find(P.id(current));
    var count = P.book.all().length;
    el.hidden = false;
    if (hit) {
      el.className = "book-status book-status--known";
      el.textContent = "One of yours: " + hit.label + ". Matched on every character.";
      $("#save-key").textContent = "Saved";
      $("#save-key").disabled = true;
    } else {
      $("#save-key").textContent = "Save to my keys";
      $("#save-key").disabled = false;
      if (count) {
        el.className = "book-status book-status--unknown";
        el.textContent = (count === 1 ? "Not your saved key." : "Not one of your " + count + " saved keys.") + " If you expected one of yours, stop and check.";
      } else {
        el.className = "book-status book-status--quiet";
        el.textContent = "Save keys you use often, and Paperweight will tell you whether each paste is one of them.";
      }
    }
  }

  $("#save-key").addEventListener("click", function () {
    if (!bookOK) { flash("This browser will not let the page remember anything."); return; }
    $("#save-form").hidden = false;
    $("#label").focus();
  });
  $("#save-cancel").addEventListener("click", function () { $("#save-form").hidden = true; });
  $("#save-form").addEventListener("submit", function (e) {
    e.preventDefault();
    if (!current) return;
    P.book.add(current, $("#label").value.trim());
    $("#label").value = "";
    $("#save-form").hidden = true;
    bookStatus();
  });

  function thumb(id) {
    var c = make("canvas", "book-thumb");
    var s = 88;
    c.width = s * 2; c.height = s * 2;
    var x = c.getContext("2d");
    x.scale(2, 2);
    var key = { canonical: hexToBytes(id) };
    var m = P.model(P.seed(key));
    P.draw(x, s, m, m.spin, { plinth: false });
    return c;
  }
  function hexToBytes(h) {
    var out = new Uint8Array(h.length / 2);
    for (var i = 0; i < out.length; i++) out[i] = parseInt(h.substr(i * 2, 2), 16);
    return out;
  }

  function renderBook() {
    var list = P.book.all();
    var ul = $("#book");
    ul.textContent = "";
    $("#book-empty").hidden = !!list.length || !bookOK;
    $("#book-none").hidden = bookOK;
    $("#book-tools").hidden = !list.length;
    list.forEach(function (e) {
      var li = make("li", "book-item");
      li.appendChild(thumb(e.id));
      var body = make("div", "book-body");
      body.appendChild(make("p", "book-label", e.label));
      var nm = P.name(P.seed({ canonical: hexToBytes(e.id) }));
      body.appendChild(make("p", "book-name", nm.full));
      body.appendChild(make("p", "book-meta", e.type + (e.added ? " · saved " + e.added : "")));
      body.appendChild(make("p", "book-key", e.display));
      li.appendChild(body);
      var rm = make("button", "tool-btn tool-btn--danger", "Remove");
      rm.type = "button";
      rm.setAttribute("aria-label", "Remove " + e.label);
      rm.addEventListener("click", function () { P.book.remove(e.id); });
      li.appendChild(rm);
      ul.appendChild(li);
    });
  }
  P.book.onChange(function () { renderBook(); bookStatus(); });
  renderBook();

  $("#export").addEventListener("click", function () {
    var a = make("a");
    a.href = "data:application/json;charset=utf-8," + encodeURIComponent(P.book.exportText());
    a.download = "paperweight-keys.json";
    document.body.appendChild(a); a.click(); a.remove();
  });
  $("#import").addEventListener("change", function (e) {
    var f = e.target.files && e.target.files[0];
    if (!f) return;
    var reader = new FileReader();
    reader.onload = function () {
      try { var n = P.book.importText(String(reader.result)); flash("Imported " + n + (n === 1 ? " key." : " keys.")); }
      catch (err) { flash("That file is not a Paperweight export."); }
      e.target.value = "";
    };
    reader.readAsText(f);
  });
  $("#erase").addEventListener("click", function () {
    var btn = $("#erase");
    if (btn.dataset.armed) { P.book.erase(); btn.textContent = "Erase everything"; delete btn.dataset.armed; return; }
    btn.dataset.armed = "1";
    btn.textContent = "Tap again to erase";
    setTimeout(function () { btn.textContent = "Erase everything"; delete btn.dataset.armed; }, 4000);
  });

  /* ---------- Compare ---------- */

  function cmpSide(id) {
    var c = $("#" + id + "-canvas");
    var x = c.getContext("2d");
    function draw(m) {
      var r = c.getBoundingClientRect();
      var d = Math.min(window.devicePixelRatio || 1, 2);
      c.width = r.width * d; c.height = r.width * d;
      x.setTransform(d, 0, 0, d, 0, 0);
      x.clearRect(0, 0, r.width, r.width);
      P.draw(x, r.width, m, m.spin);
    }
    return { input: $("#" + id), name: $("#" + id + "-name"), draw: draw };
  }
  var A = cmpSide("cmp-a"), B = cmpSide("cmp-b");

  function compare() {
    var ka = P.read(A.input.value), kb = P.read(B.input.value);
    [[A, ka], [B, kb]].forEach(function (pair) {
      var side = pair[0], k = pair[1];
      if (!k || k.danger) {
        side.draw(P.emptyModel());
        side.name.textContent = k && k.danger ? "That looks like a secret. Not drawn." : "";
        return;
      }
      var s = P.seed(k);
      side.draw(P.model(s));
      side.name.textContent = P.name(s).full;
    });
    var v = $("#verdict");
    if (!ka || !kb || ka.danger || kb.danger) { v.hidden = true; return; }
    v.hidden = false;
    var same = P.id(ka) === P.id(kb);
    v.className = "verdict " + (same ? "verdict--same" : "verdict--diff");
    $("#verdict-title").textContent = same ? "Same key." : "Different keys.";
    var diff = $("#diff");
    if (same) {
      $("#verdict-text").textContent = "Every character matches. Same name, same paperweight.";
      diff.hidden = true;
      return;
    }
    var a = ka.display, b = kb.display, first = -1, n = 0;
    var len = Math.max(a.length, b.length);
    diff.textContent = "";
    for (var i = 0; i < len; i++) {
      var ca = a[i] || "", cb = b[i] || "";
      var span = make("span", ca === cb ? "d-same" : "d-diff", cb || "·");
      if (ca !== cb) { n++; if (first < 0) first = i; }
      diff.appendChild(span);
    }
    diff.hidden = false;
    $("#verdict-text").textContent = (a.length === b.length
      ? n + (n === 1 ? " character differs" : " characters differ") + ", first at position " + (first + 1) + "."
      : "They are different lengths.") + " Do not trust the second key until you know why.";
  }
  var cmpTimer;
  [A.input, B.input].forEach(function (el) {
    el.addEventListener("input", function () { clearTimeout(cmpTimer); cmpTimer = setTimeout(compare, 140); });
  });
  compare();
  window.addEventListener("resize", function () { clearTimeout(cmpTimer); cmpTimer = setTimeout(compare, 200); });

  /* ---------- The card ---------- */

  $("#card").addEventListener("click", function () {
    if (!current) return;
    var Wc = 1080, Hc = 1350;
    var c = document.createElement("canvas");
    c.width = Wc; c.height = Hc;
    var x = c.getContext("2d");
    var bg = x.createRadialGradient(Wc / 2, 300, 50, Wc / 2, 600, 1000);
    bg.addColorStop(0, "#2a2216"); bg.addColorStop(0.5, "#120f0a"); bg.addColorStop(1, "#080706");
    x.fillStyle = bg; x.fillRect(0, 0, Wc, Hc);
    x.save(); x.translate(40, 0);
    P.draw(x, 1000, current.model, current.model.spin + 0.4);
    x.restore();
    x.textAlign = "center";
    x.fillStyle = "rgba(237,228,208,0.55)";
    x.font = "500 22px 'IBM Plex Mono', monospace";
    x.fillText("P A P E R W E I G H T   ·   G O L D E N   C O U N T R Y", Wc / 2, 80);
    x.fillStyle = "#ede4d0";
    x.font = "84px 'Instrument Serif', Georgia, serif";
    x.fillText(current.name.first + ",", Wc / 2, 1010);
    x.fillStyle = "#d4ab5f";
    x.font = "italic 84px 'Instrument Serif', Georgia, serif";
    x.fillText(current.name.second, Wc / 2, 1095);
    x.fillStyle = "rgba(237,228,208,0.6)";
    x.font = "24px 'IBM Plex Mono', monospace";
    var d = current.display;
    x.fillText(d.length > 44 ? d.slice(0, 20) + " … " + d.slice(-20) : d, Wc / 2, 1160);
    x.font = "26px 'Inter Tight', system-ui, sans-serif";
    x.fillText(current.type + ". Check that your paperweight matches.", Wc / 2, 1215);
    x.fillStyle = "#d4ab5f";
    x.font = "500 24px 'IBM Plex Mono', monospace";
    x.fillText("#DownWithBigBrother", Wc / 2, 1290);
    var a = make("a");
    a.href = c.toDataURL("image/png");
    a.download = "paperweight-" + current.name.first.toLowerCase().replace(/\s+/g, "-") + ".png";
    document.body.appendChild(a); a.click(); a.remove();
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
      out.appendChild(make("span", "k", parts.shift()));
      out.appendChild(document.createTextNode(" " + parts.join(" ") + (i < all.length - 1 ? ";\n" : "")));
    });
  })();

  // Arriving with #compare or from the home page: nothing to do. With a key in the box already (back button), read it.
  if (input.value.trim()) update(false);
})();
