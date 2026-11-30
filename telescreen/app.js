/*
  Telescreen: the sequence.
  1. Wait for you to press Look. Nothing is read before that.
  2. Read each signal, grow the eye, print the line, thin the crowd.
  3. Reveal your Party number, your file, the way out, and the poster.
*/
(function () {
  "use strict";
  var GC = window.GC || {};
  var T = window.Telescreen;
  var $ = function (s) { return document.querySelector(s); };

  var eyeCanvas = $("#eye");
  var iris = T.Iris(eyeCanvas);
  var still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  var signals = [], identity = null, fast = false, running = false;

  function make(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  function wait(ms) { return new Promise(function (r) { setTimeout(r, fast || still ? 0 : ms); }); }

  /* ---------- The eye: follow, hover, tap ---------- */

  var glass = $("#glass");
  var caption = $("#caption");
  var pinned = null;

  function describe(id) {
    if (id === "identity") return "Outer ring · your whole fingerprint, as 128 marks";
    var s = signals.filter(function (x) { return x.id === id; })[0];
    return s ? s.label + " · " + s.value : "";
  }
  function show(id) {
    iris.focus(id);
    caption.textContent = id ? describe(id) : "";
    caption.classList.toggle("is-on", !!id);
    document.querySelectorAll(".line").forEach(function (li) {
      li.classList.toggle("is-focus", li.dataset.id === id);
    });
  }

  glass.addEventListener("pointermove", function (e) {
    iris.lookAt(e.clientX, e.clientY);
    if (!identity || pinned) return;
    var r = eyeCanvas.getBoundingClientRect();
    show(iris.hit(e.clientX - r.left, e.clientY - r.top));
  });
  glass.addEventListener("pointerleave", function () {
    iris.lookAway();
    if (!pinned) show(null);
  });
  glass.addEventListener("click", function (e) {
    if (!identity) return;
    var r = eyeCanvas.getBoundingClientRect();
    var id = iris.hit(e.clientX - r.left, e.clientY - r.top);
    pinned = id && id !== pinned ? id : null;
    show(pinned);
  });
  document.addEventListener("pointermove", function (e) {
    if (!glass.contains(e.target)) iris.lookAt(e.clientX, e.clientY);
  }, { passive: true });

  /* ---------- The readout ---------- */

  var lines = $("#lines");

  // Before reading: list exactly what will be read, so you can decide.
  function prebuild() {
    lines.textContent = "";
    T.LABELS.forEach(function (pair) {
      var li = make("li", "line is-pending");
      li.dataset.id = pair[0];
      var btn = make("button", "line-btn");
      btn.type = "button";
      btn.appendChild(make("span", "line-label", pair[1]));
      btn.appendChild(make("span", "line-value", "Not read yet"));
      btn.appendChild(make("span", "pill pill--idle", "Waiting"));
      btn.addEventListener("click", function () {
        if (!identity) return;
        pinned = pinned === pair[0] ? null : pair[0];
        show(pinned);
      });
      li.appendChild(btn);
      lines.appendChild(li);
    });
  }

  function addLine(sig) {
    var li = lines.querySelector('[data-id="' + sig.id + '"]');
    if (!li) return;
    var st = T.STATUS[sig.status];
    li.querySelector(".line-value").textContent = sig.value;
    var pill = li.querySelector(".pill");
    pill.className = "pill pill--" + st.tone;
    pill.textContent = st.label;
    li.classList.remove("is-pending");
    // Caption the glass too, so a phone shows each detail without scrolling.
    caption.textContent = sig.label + " · " + sig.value;
    caption.classList.add("is-on");
    li.classList.add("is-live");
    setTimeout(function () { li.classList.remove("is-live"); }, 900);
  }
  prebuild();

  /* ---------- The crowd ---------- */

  var crowd = (function () {
    var c = $("#crowd"), ctx = c.getContext("2d");
    var stepList = $("#crowd-steps");
    var cols, rows, total, alive, fade, orderIdx, you, W, H, dpr;
    var steps = [], played = false, timer = 0, raf = 0;
    var KEEP = {
      high: { rare: 0.08, common: 0.5, blocked: 1 },
      medium: { rare: 0.3, common: 0.75, blocked: 1 },
      low: { rare: 0.6, common: 0.93, blocked: 1 }
    };

    function grid() {
      var narrow = c.getBoundingClientRect().width < 600;
      cols = narrow ? 40 : 80;
      rows = narrow ? 40 : 30;
      total = cols * rows;
    }

    // The arithmetic alone, for the headline.
    function simulate() {
      grid();
      var n = total, out = [];
      steps.forEach(function (s) {
        var before = n;
        n = Math.max(1, Math.round(n * KEEP[s.weight][s.status]));
        out.push([before, n]);
      });
      return out;
    }

    function setup() {
      var r = c.getBoundingClientRect();
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = r.width; H = r.height;
      c.width = W * dpr; c.height = H * dpr;
      grid();
      alive = new Uint8Array(total).fill(1);
      fade = new Float32Array(total).fill(1);
      var rnd = T.rng([1984, 6079, 101, 7]);
      orderIdx = [];
      for (var i = 0; i < total; i++) orderIdx.push(i);
      for (var j = total - 1; j > 0; j--) { var k = Math.floor(rnd() * (j + 1)); var t = orderIdx[j]; orderIdx[j] = orderIdx[k]; orderIdx[k] = t; }
      you = Math.floor(rows / 2) * cols + Math.floor(cols / 2);
      orderIdx.splice(orderIdx.indexOf(you), 1);
    }

    function cull(target, instant) {
      var n = 0, i;
      for (i = 0; i < total; i++) if (alive[i]) n++;
      for (i = 0; i < orderIdx.length && n > target; i++) {
        var idx = orderIdx[i];
        if (alive[idx]) { alive[idx] = 0; n--; if (instant) fade[idx] = 0; }
      }
    }

    function draw() {
      raf = 0;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      var gx = W / cols, gy = H / rows, rad = Math.min(gx, gy) * 0.24;
      var moving = false;
      for (var i = 0; i < total; i++) {
        var target = alive[i];
        if (Math.abs(fade[i] - target) > 0.01) { fade[i] += (target - fade[i]) * 0.07; moving = true; } else fade[i] = target;
        if (i === you) continue;
        var x = (i % cols + 0.5) * gx, y = (Math.floor(i / cols) + 0.5) * gy;
        ctx.fillStyle = "rgba(185, 193, 198, " + (0.07 + fade[i] * 0.5).toFixed(3) + ")";
        ctx.beginPath(); ctx.arc(x, y, rad * (0.7 + fade[i] * 0.3), 0, Math.PI * 2); ctx.fill();
      }
      var yx = (you % cols + 0.5) * gx, yy = (Math.floor(you / cols) + 0.5) * gy;
      var g = ctx.createRadialGradient(yx, yy, 0, yx, yy, rad * 9);
      g.addColorStop(0, "rgba(240, 207, 140, 0.45)"); g.addColorStop(1, "rgba(240, 207, 140, 0)");
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(yx, yy, rad * 9, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#f0cf8c"; ctx.beginPath(); ctx.arc(yx, yy, rad * 1.7, 0, Math.PI * 2); ctx.fill();
      if (moving) raf = requestAnimationFrame(draw);
    }
    function kick() { if (!raf) raf = requestAnimationFrame(draw); }

    function addStep(s, pair) {
      var li = make("li", "crowd-step");
      li.appendChild(make("span", "cs-label", s.label));
      li.appendChild(make("span", "cs-num", pair[0].toLocaleString("en-GB") + " → " + pair[1].toLocaleString("en-GB")));
      stepList.appendChild(li);
      requestAnimationFrame(function () { li.classList.add("is-in"); });
    }

    // Play the thinning once, when the crowd comes into view.
    function play(instant) {
      if (played) return;
      played = true;
      setup();
      var pairs = simulate();
      stepList.textContent = "";
      if (instant) {
        steps.forEach(function (s, i) { addStep(s, pairs[i]); });
        cull(pairs.length ? pairs[pairs.length - 1][1] : total, true);
        return draw();
      }
      var i = 0;
      draw();
      (function next() {
        if (i >= steps.length) return;
        addStep(steps[i], pairs[i]);
        cull(pairs[i][1], false);
        kick();
        i++;
        timer = setTimeout(next, 420);
      })();
    }

    var io = "IntersectionObserver" in window ? new IntersectionObserver(function (e) {
      if (e[0].isIntersecting && steps.length) { play(still); io.disconnect(); }
    }, { threshold: 0.35 }) : null;

    return {
      reset: function () { steps = []; played = false; clearTimeout(timer); stepList.textContent = ""; },
      step: function (s) { steps.push(s); },
      arm: function () { if (io) io.observe(c); else play(true); },
      redraw: function () { if (played) { played = false; play(true); } },
      result: function () { var p = simulate(); return { left: p.length ? p[p.length - 1][1] : total, total: total }; }
    };
  })();

  /* ---------- The file ---------- */

  function buildFile() {
    var root = $("#file");
    root.textContent = "";
    var byId = {};
    signals.forEach(function (s) { byId[s.id] = s; });
    T.GROUPS.forEach(function (g, gi) {
      var group = make("div", "group reveal");
      group.style.setProperty("--delay", (gi % 2) * 100 + "ms");
      group.appendChild(make("h3", "group-title", g.title));
      var ul = make("ul", "items");
      g.ids.forEach(function (id) {
        var s = byId[id];
        if (!s) return;
        var li = make("li", "item");
        var head = make("div", "item-head");
        head.appendChild(make("span", "item-label", s.label));
        var st = T.STATUS[s.status];
        head.appendChild(make("span", "pill pill--" + st.tone, st.label));
        li.appendChild(head);
        li.appendChild(make("p", "item-say", T.say[id](s)));
        var det = make("details", "item-more");
        det.appendChild(make("summary", null, "Can I hide this?"));
        det.appendChild(make("p", null, T.hide[id]));
        det.appendChild(make("p", "item-raw", s.value));
        li.appendChild(det);
        ul.appendChild(li);
      });
      group.appendChild(ul);
      root.appendChild(group);
    });
  }

  function buildAdvice() {
    var root = $("#out");
    root.textContent = "";
    T.advice(signals).forEach(function (a, i) {
      var li = make("li", "out-item reveal");
      li.appendChild(make("span", "out-no", String(i + 1).padStart(2, "0")));
      var body = make("div", "out-body");
      body.appendChild(make("h3", null, a.title));
      body.appendChild(make("p", null, a.body));
      li.appendChild(body);
      root.appendChild(li);
    });
    if (T.env.isIOS) $("#out-lede").textContent = "You start ahead. Apple keeps iPhones looking alike. Here is how to go further.";
  }

  /* ---------- The poster ---------- */

  function buildPoster() {
    var Wp = 1080, Hp = 1350;
    var c = document.createElement("canvas");
    c.width = Wp; c.height = Hp;
    var x = c.getContext("2d");

    var bg = x.createRadialGradient(Wp / 2, 560, 50, Wp / 2, 560, 900);
    bg.addColorStop(0, "#1a1d1f"); bg.addColorStop(1, "#0a0c0d");
    x.fillStyle = bg; x.fillRect(0, 0, Wp, Hp);
    x.strokeStyle = "rgba(255,255,255,0.03)";
    for (var y = 0; y < Hp; y += 3) { x.beginPath(); x.moveTo(0, y + 0.5); x.lineTo(Wp, y + 0.5); x.stroke(); }

    var eye = document.createElement("canvas");
    eye.width = 900; eye.height = 900;
    iris.paintTo(eye, 900);
    x.drawImage(eye, (Wp - 900) / 2, 110);

    x.textAlign = "center";
    x.fillStyle = "rgba(141, 149, 155, 0.9)";
    x.font = "500 22px 'IBM Plex Mono', monospace";
    x.fillText("T E L E S C R E E N   ·   G O L D E N   C O U N T R Y", Wp / 2, 84);

    x.fillStyle = "#ede4d0";
    x.font = "128px 'Instrument Serif', Georgia, serif";
    x.fillText(String(identity.number), Wp / 2, 1120);
    x.fillStyle = "#d4ab5f";
    x.font = "italic 72px 'Instrument Serif', Georgia, serif";
    x.fillText(identity.name + " " + identity.initial + ".", Wp / 2, 1196);

    x.fillStyle = "rgba(237, 228, 208, 0.62)";
    x.font = "26px 'Inter Tight', system-ui, sans-serif";
    x.fillText("My browser, as the telescreen sees it. Nothing was stored.", Wp / 2, 1252);

    x.fillStyle = "#d4ab5f";
    x.font = "500 24px 'IBM Plex Mono', monospace";
    x.fillText("#DownWithBigBrother", Wp / 2, 1310);

    var url = c.toDataURL("image/png");
    $("#poster").src = url;
    var save = $("#save");
    save.href = url;
    save.download = "telescreen-" + identity.number + "-" + identity.name.toLowerCase() + ".png";
  }

  /* ---------- The sequence ---------- */

  function begin() {
    if (running) return;
    running = true; fast = false; identity = null; pinned = null; signals = [];
    iris.reset(); show(null); crowd.reset();
    prebuild();
    document.body.classList.add("is-reading");
    $("#intro").classList.add("is-gone");
    $("#readout-state").textContent = "Reading your browser";
    $("#readout-hint").hidden = true;
    $("#skip").hidden = false;
    $("#readout-intro").hidden = true;

    wait(500).then(function () {
      return T.read(function (sig, all) {
        signals = all.slice();
        iris.add(sig);
        addLine(sig);
        crowd.step(sig);
        return wait(720);
      });
    }).then(function (all) {
      signals = all;
      identity = T.identity(all);
      iris.seal(identity);
      caption.textContent = "Your Party number: " + identity.label;
      return wait(900);
    }).then(finish);
  }

  function finish() {
    running = false;
    show(null);
    document.body.classList.remove("is-reading");
    document.body.classList.add("is-done");
    $("#readout-state").textContent = "Read in full. Eleven details.";
    $("#skip").hidden = true;
    $("#readout-hint").hidden = false;

    $("#party-number").textContent = identity.number;
    $("#party-name").textContent = identity.name + " " + identity.initial + ".";

    $("#results").hidden = false;
    var res = crowd.result();
    var words = T.crowdWords(res.left, res.total);
    $("#crowd-head").textContent = words.head;
    $("#crowd-lede").textContent = words.lede;

    buildFile();
    buildAdvice();
    crowd.arm();
    if (GC.reveal) GC.reveal($("#results"));
    var go = function () { try { buildPoster(); } catch (e) {} };
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(go); else go();
  }

  $("#look").addEventListener("click", begin);
  $("#skip").addEventListener("click", function () { fast = true; });
  $("#again").addEventListener("click", function () {
    $("#results").hidden = true;
    window.scrollTo({ top: 0, behavior: still ? "auto" : "smooth" });
    setTimeout(begin, still ? 0 : 450);
  });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && pinned) { pinned = null; show(null); }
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
    var target = $("#results").hidden ? null : $(".proof");
    if (target) target.scrollIntoView({ behavior: still ? "auto" : "smooth" });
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

  var resizeTimer;
  window.addEventListener("resize", function () {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(function () { if (!$("#results").hidden) crowd.redraw(); }, 200);
  });
})();
