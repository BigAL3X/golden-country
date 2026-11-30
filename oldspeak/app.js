/*
  Oldspeak page.
  Draws the marked-up galley proof, the margin notes, the gauges and the questions.
  The reading itself happens in read.js. This file only shows it.
  It stores nothing and sends nothing.
*/
(function () {
  "use strict";

  var OS = window.OS, R = OS.read, KINDS = R.kinds;
  var still = window.GC && GC.reducedMotion ? GC.reducedMotion() : false;
  function $(s, root) { return (root || document).querySelector(s); }
  function $$(s, root) { return Array.prototype.slice.call((root || document).querySelectorAll(s)); }
  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined) n.textContent = text;
    return n;
  }

  /* ---------- Invented papers from Airstrip One ---------- */

  var EXAMPLES = [
    { from: "The Victory Gazette", text: "Minister SLAMS chaotic migrant surge as experts warn crisis could spiral out of control" },
    { from: "The Outer Party Post", text: "Fat cat bosses pocketed record bonuses while hardworking families face a brutal squeeze" },
    { from: "a Ministry bulletin", text: "The Ministry of Peace confirmed on Tuesday that a surgical strike near the eastern frontier had neutralised the target. Some collateral damage was reported. Mistakes were made, a senior source said, but the operation was a success. Sources close to the Ministry say casualties were up to 40." },
    { from: "The Airstrip One Herald", text: "Could your savings be wiped out? Shock new figures show prices soared 300%, and experts say the worst is yet to come." },
    { from: "The Victory Gazette", text: "New lawful access rules will keep children safe online, officials said. Critics, including so-called privacy campaigners, branded the plans ‘Orwellian’." },
    { from: "The Prole Express", text: "Far-right mob descends on town hall as woke council bans flags" }
  ];
  var PAIRS = [
    {
      a: { from: "The Victory Gazette", text: "Brave officers foil violent mob in city centre. Police said 12 thugs were arrested after the shocking scenes." },
      b: { from: "The Outer Party Post", text: "Peaceful protesters brutally dispersed by riot police. Organisers said hundreds were injured, and critics are furious." }
    },
    {
      a: { from: "The Prole Express", text: "Chancellor's tax raid hammers hardworking families as prices soar" },
      b: { from: "The Airstrip One Herald", text: "Chancellor asks the wealthiest to pay their fair share as prices rise" }
    }
  ];
  function fromLine(x) { return "From " + x.from + ". An invented paper."; }

  /* ---------- What each mark says in the margin ---------- */

  var SHORT = {
    named: "Named. You can check them.",
    vague: "Who, exactly?",
    number: "Compared to what?",
    ceiling: "At most. Not the figure.",
    record: "Since when?",
    passive: "By whom?",
    hedge: "Might is not did.",
    scare: "Why the quote marks?",
    question: "Would it say yes?",
    label: "A label.",
    loaded: "Loaded.",
    euphemism: "Newspeak.",
    reaction: "Whose outrage?",
    intensifier: "Heat, not facts.",
    motion: "Drama."
  };

  function lineFor(m, plainOn) {
    if (m.rw) {
      var to = m.entry.plain === "" ? "cut" : m.rText;
      return plainOn ? (m.entry.plain === "" ? "cut “" + m.text + "”" : to + "  ←  " + m.text) : m.text + "  →  " + to;
    }
    return m.kind === "question" ? "Ends on a question" : m.text.replace(/\s+/g, " ");
  }
  function detailFor(m) {
    var bits = [];
    if (m.entry && m.entry.note) bits.push(m.entry.note);
    bits.push(KINDS[m.kind].why);
    return bits.join(" ");
  }

  /* ---------- The galley proof ---------- */

  function Proof(textEl, marginEl, wrapEl) {
    var api = {}, res = null, plainOn = false, gen = 0;
    var lensOff = { fact: false, frame: false, missing: false };

    api.render = function (r) {
      res = r; plainOn = false; gen++;
      textEl.textContent = "";
      var orig = r.text, at = 0, frag = document.createDocumentFragment();

      r.marks.forEach(function (m) {
        var from = Math.min(m.pre, m.start);
        var gap = orig.slice(at, from);
        var am = m.rw ? gap.match(/(^|[^A-Za-z0-9'\-])(an|a|An|A|AN)([ \t]+)$/) : null;
        if (am) {
          frag.appendChild(document.createTextNode(gap.slice(0, gap.length - am[2].length - am[3].length)));
          var art = el("span", "art", am[2]);
          art.setAttribute("data-orig", am[2]);
          frag.appendChild(art);
          frag.appendChild(document.createTextNode(am[3]));
        } else if (gap) {
          frag.appendChild(document.createTextNode(gap));
        }

        var span = el("span", "m m--" + m.lens + " m--" + m.kind + (m.rw ? " m--rw" : ""));
        span.setAttribute("data-i", m.i);
        span.setAttribute("tabindex", "0");
        span.setAttribute("role", "button");
        span.setAttribute("aria-label", m.text + ". " + KINDS[m.kind].label + ". " + lineFor(m, false));
        var pre = el("span", "m-x", orig.slice(m.pre, m.start));
        var core = el("span", "m-t", orig.slice(m.start, m.end));
        var post = el("span", "m-x", orig.slice(m.end, m.post));
        span.appendChild(pre); span.appendChild(core); span.appendChild(post);
        m.el = span; m.core = core; m.saved = [pre.textContent, core.textContent, post.textContent];
        frag.appendChild(span);
        at = Math.max(m.end, m.post);
      });
      frag.appendChild(document.createTextNode(orig.slice(at)));
      textEl.appendChild(frag);

      if (marginEl) buildNotes();
      api.layout();
    };

    function buildNotes() {
      marginEl.textContent = "";
      res.marks.forEach(function (m) {
        var n = el("button", "note note--" + m.lens);
        n.type = "button";
        n.setAttribute("data-i", m.i);
        n.setAttribute("aria-expanded", "false");
        n.appendChild(el("span", "note-k", KINDS[m.kind].label));
        n.appendChild(el("span", "note-l", lineFor(m, false)));
        var d = el("span", "note-d", detailFor(m));
        n.appendChild(d);
        m.note = n;
        marginEl.appendChild(n);
      });
    }

    function marginOn() { return marginEl && getComputedStyle(marginEl).display !== "none"; }

    api.layout = function () {
      if (!res || !marginOn()) return;
      var base = marginEl.getBoundingClientRect().top;
      var last = -Infinity, prevTop = 0, gap = 8;
      res.marks.forEach(function (m) {
        if (!m.note) return;
        if (lensOff[m.lens]) { m.note.hidden = true; return; }
        m.note.hidden = false;
        var rects = m.el.getClientRects();
        var want = rects.length ? rects[0].top - base - 2 : prevTop;
        var top = Math.max(want, last + gap);
        m.note.style.transform = "translateY(" + Math.round(top) + "px)";
        prevTop = want;
        last = top + m.note.offsetHeight;
      });
      marginEl.style.minHeight = Math.max(0, last) + "px";
    };

    api.setLens = function (lens, on) {
      lensOff[lens] = !on;
      wrapEl.classList.toggle("off-" + lens, !on);
      api.layout();
    };

    function fixArts() {
      $$(".art", textEl).forEach(function (a) {
        var orig = a.getAttribute("data-orig");
        if (!plainOn) { a.textContent = orig; return; }
        // Read forward to the next visible word.
        var walker = document.createTreeWalker(textEl, NodeFilter.SHOW_TEXT, null), node, started = false, buf = "";
        while ((node = walker.nextNode())) {
          if (!started) { if (a.contains(node)) started = true; continue; }
          buf += node.nodeValue;
          var w = buf.match(/^\s*([A-Za-z0-9][A-Za-z0-9'\-]*)/);
          if (w && buf.replace(/^\s+/, "").length > w[1].length) break;
          if (buf.length > 60) break;
        }
        var next = (buf.match(/^\s*([A-Za-z0-9][A-Za-z0-9'\-]*)/) || [])[1];
        var want = next ? R.article(next, orig) : orig;
        if (want !== a.textContent) {
          a.classList.add("is-swapping");
          setTimeout(function () { a.textContent = want; a.classList.remove("is-swapping"); }, still ? 0 : 160);
        }
      });
    }

    api.setPlain = function (on, done) {
      if (!res) return;
      plainOn = on; var g = ++gen;
      var rws = res.marks.filter(function (m) { return m.rw; });
      if (!rws.length) { if (done) done(); return; }
      var step = still ? 0 : Math.min(70, 900 / rws.length), swap = still ? 0 : 230;
      rws.forEach(function (m, k) {
        setTimeout(function () {
          if (g !== gen) return;
          m.el.classList.add("is-swapping");
          setTimeout(function () {
            if (g !== gen) return;
            var xs = $$(".m-x", m.el);
            if (on) {
              xs[0].textContent = ""; xs[1].textContent = "";
              m.core.textContent = m.rText;
              m.el.classList.add("is-plain");
              m.el.classList.toggle("is-cut", m.entry.plain === "");
            } else {
              xs[0].textContent = m.saved[0]; m.core.textContent = m.saved[1]; xs[1].textContent = m.saved[2];
              m.el.classList.remove("is-plain", "is-cut");
            }
            if (m.note) $(".note-l", m.note).textContent = lineFor(m, on);
            m.el.classList.remove("is-swapping");
            if (k === rws.length - 1) {
              fixArts();
              setTimeout(api.layout, still ? 0 : 200);
              if (done) done();
            }
          }, swap);
        }, k * step);
      });
    };

    api.isPlain = function () { return plainOn; };
    api.result = function () { return res; };

    api.activate = function (i, opts) {
      if (!res) return;
      var m = res.marks[i];
      if (!m) return;
      $$(".m.is-on", textEl).forEach(function (x) { x.classList.remove("is-on"); });
      m.el.classList.add("is-on");
      if (opts && opts.flash) {
        m.el.classList.remove("is-flash"); void m.el.offsetWidth; m.el.classList.add("is-flash");
      }
      if (marginOn() && m.note && !m.note.hidden) {
        $$(".note.is-open", marginEl).forEach(function (x) { if (x !== m.note) { x.classList.remove("is-open"); x.setAttribute("aria-expanded", "false"); } });
        var open = opts && opts.toggle ? !m.note.classList.contains("is-open") : true;
        m.note.classList.toggle("is-open", open);
        m.note.setAttribute("aria-expanded", String(open));
        api.layout();
      } else {
        openSheet(m, plainOn);
      }
    };

    function hot(i, on) {
      var m = res && res.marks[i];
      if (!m) return;
      m.el.classList.toggle("is-hot", on);
      if (m.note) m.note.classList.toggle("is-hot", on);
    }

    function idx(t) { var x = t.closest && t.closest("[data-i]"); return x ? +x.getAttribute("data-i") : -1; }

    textEl.addEventListener("click", function (e) { var i = idx(e.target); if (i >= 0) { e.stopPropagation(); api.activate(i, { toggle: true }); } });
    textEl.addEventListener("keydown", function (e) {
      if (e.key !== "Enter" && e.key !== " ") return;
      var i = idx(e.target); if (i < 0) return;
      e.preventDefault(); api.activate(i, { toggle: true });
    });
    textEl.addEventListener("mouseover", function (e) { var i = idx(e.target); if (i >= 0) hot(i, true); });
    textEl.addEventListener("mouseout", function (e) { var i = idx(e.target); if (i >= 0) hot(i, false); });
    if (marginEl) {
      marginEl.addEventListener("click", function (e) { var i = idx(e.target); if (i >= 0) api.activate(i, { toggle: true }); });
      marginEl.addEventListener("mouseover", function (e) { var i = idx(e.target); if (i >= 0) hot(i, true); });
      marginEl.addEventListener("mouseout", function (e) { var i = idx(e.target); if (i >= 0) hot(i, false); });
    }
    return api;
  }

  /* ---------- Detail sheet ---------- */

  var sheet = $("#sheet"), lastFocus = null;
  function openSheet(m, plainOn) {
    lastFocus = document.activeElement;
    $("#sheet-kind").textContent = KINDS[m.kind].label;
    $("#sheet-line").textContent = m.rw ? lineFor(m, plainOn) : "“" + m.text + "”";
    $("#sheet-note").textContent = m.rw ? "" : (SHORT[m.kind] || "");
    $("#sheet-note").hidden = !$("#sheet-note").textContent;
    $("#sheet-why").textContent = detailFor(m);
    sheet.className = "sheet sheet--" + m.lens;
    sheet.hidden = false;
    requestAnimationFrame(function () { sheet.classList.add("is-in"); });
    $("#sheet-close").focus({ preventScroll: true });
  }
  function closeSheet() {
    if (sheet.hidden) return;
    sheet.classList.remove("is-in");
    setTimeout(function () { sheet.hidden = true; }, still ? 0 : 260);
    if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true });
  }
  $("#sheet-close").addEventListener("click", closeSheet);
  document.addEventListener("keydown", function (e) { if (e.key === "Escape") closeSheet(); });
  document.addEventListener("click", function (e) { if (!sheet.hidden && !e.target.closest(".sheet-card") && !e.target.closest(".m")) closeSheet(); });

  /* ---------- Gauges ---------- */

  function tween(node, from, to) {
    if (still || from === to) { node.textContent = to; return; }
    var t0 = performance.now(), dur = 700;
    (function frame(t) {
      var p = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - p, 3);
      node.textContent = Math.round(from + (to - from) * e);
      if (p < 1) requestAnimationFrame(frame);
    })(t0);
  }

  function Gauges(host) {
    host.textContent = "";
    function gauge(k) {
      var g = el("div", "gauge");
      g.appendChild(el("p", "g-k", k));
      var v = el("p", "g-v");
      var n = el("span", "g-n", "0"), w = el("span", "g-w", "");
      v.appendChild(n); v.appendChild(w); g.appendChild(v);
      host.appendChild(g);
      return { g: g, n: n, w: w };
    }
    var heat = gauge("Heat"), src = gauge("Sources"), ask = gauge("Questions");
    heat.g.classList.add("gauge--heat");
    var bar = el("div", "g-bar"), fill = el("span");
    bar.appendChild(fill); heat.g.appendChild(bar);
    var srcSub = el("p", "g-s", ""); src.g.appendChild(srcSub);
    var current = 0;
    return {
      set: function (stats, plainOn) {
        var h = plainOn ? stats.plainHeat : stats.heat;
        tween(heat.n, current, h); current = h;
        heat.w.textContent = plainOn ? stats.plainHeatWord : stats.heatWord;
        fill.style.transform = "scaleX(" + Math.max(0.015, h / 100) + ")";
        heat.g.setAttribute("data-level", h < 15 ? "plain" : h < 40 ? "coloured" : h < 70 ? "loaded" : "hot");
        src.n.textContent = stats.named;
        src.w.textContent = "named";
        srcSub.textContent = stats.vague ? stats.vague + " unnamed" : (stats.named ? "none unnamed" : "nobody quoted");
        ask.n.textContent = stats.gaps;
        ask.w.textContent = stats.gaps === 1 ? "to ask" : "to ask";
      },
      reset: function () { current = 0; }
    };
  }

  /* ---------- Read one ---------- */

  var one = {
    input: $("#text-one"),
    from: $("#from-one"),
    reading: $("#reading-one"),
    proof: Proof($("#proof-one"), $("#margin-one"), $("#galley-one")),
    gauges: Gauges($("#gauges-one")),
    plainBtn: $("#plain-one"),
    copy: $("#copy-one"),
    hint: $("#hint-one"),
    asks: $("#asks-one"),
    example: -1,
    res: null
  };

  function grow(t) { t.style.height = "auto"; t.style.height = Math.min(t.scrollHeight + 2, 900) + "px"; }

  function setPlainButton(btn, on) {
    btn.setAttribute("aria-pressed", String(on));
    btn.classList.toggle("is-on", on);
  }

  function readOne() {
    var text = one.input.value;
    $("#clear-one").hidden = !text;
    if (!text.trim()) { one.reading.hidden = true; one.res = null; return; }
    var firstShow = one.reading.hidden;
    one.reading.hidden = false;
    one.res = R.analyse(text);
    setPlainButton(one.plainBtn, false);
    one.plainBtn.disabled = one.res.stats.rewrites === 0;
    one.copy.hidden = true;
    one.hint.textContent = one.res.marks.length ? "Tap any marked word to see why it was marked." : "Nothing marked. Plain already, or too short to judge.";
    if (firstShow) one.gauges.reset();
    one.proof.render(one.res);
    one.gauges.set(one.res.stats, false);
    renderAsks();
    if (firstShow && !still) {
      one.reading.classList.remove("is-arriving"); void one.reading.offsetWidth; one.reading.classList.add("is-arriving");
    }
  }

  function renderAsks() {
    one.asks.textContent = "";
    if (!one.res.questions.length) {
      one.asks.appendChild(el("li", "ask ask--none", "Nothing obvious. Still ask who benefits from you believing it."));
      return;
    }
    one.res.questions.forEach(function (q, k) {
      var li = el("li", "ask");
      if (q.i >= 0) {
        var b = el("button", "ask-btn", q.text);
        b.type = "button";
        b.addEventListener("click", function () {
          var m = one.res.marks[q.i];
          m.el.scrollIntoView({ behavior: still ? "auto" : "smooth", block: "center" });
          setTimeout(function () { one.proof.activate(q.i, { flash: true }); }, still ? 0 : 350);
        });
        li.appendChild(b);
      } else {
        li.appendChild(el("span", "ask-doc", q.text));
      }
      li.style.setProperty("--k", k);
      one.asks.appendChild(li);
    });
  }

  var tOne = 0;
  one.input.addEventListener("input", function () {
    grow(one.input);
    if (one.example >= 0 && one.input.value !== EXAMPLES[one.example].text) one.from.textContent = "";
    clearTimeout(tOne);
    tOne = setTimeout(readOne, 260);
  });
  $("#example-one").addEventListener("click", function () {
    one.example = (one.example + 1) % EXAMPLES.length;
    var ex = EXAMPLES[one.example];
    one.input.value = ex.text;
    one.from.textContent = fromLine(ex);
    grow(one.input);
    readOne();
  });
  $("#clear-one").addEventListener("click", function () {
    one.input.value = ""; one.from.textContent = ""; grow(one.input); readOne(); one.input.focus();
  });
  one.plainBtn.addEventListener("click", function () {
    if (!one.res) return;
    var on = !one.proof.isPlain();
    setPlainButton(one.plainBtn, on);
    one.gauges.set(one.res.stats, on);
    one.hint.textContent = on ? "Plain words, same facts. Highlighted words were changed." : "Tap any marked word to see why it was marked.";
    one.proof.setPlain(on, function () { one.copy.hidden = !on; });
    if (!on) one.copy.hidden = true;
  });
  one.copy.addEventListener("click", function () {
    var text = one.res ? one.res.plain : "";
    function done() { one.copy.textContent = "Copied"; setTimeout(function () { one.copy.textContent = "Copy plain version"; }, 1600); }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, function () {});
  });
  $$(".lens").forEach(function (b) {
    b.addEventListener("click", function () {
      var on = b.getAttribute("aria-pressed") !== "true";
      b.setAttribute("aria-pressed", String(on));
      one.proof.setLens(b.getAttribute("data-lens"), on);
    });
  });

  var tLayout = 0;
  window.addEventListener("resize", function () { clearTimeout(tLayout); tLayout = setTimeout(one.proof.layout, 120); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { one.proof.layout(); });

  /* ---------- Compare two ---------- */

  var two = {
    a: $("#text-a"), b: $("#text-b"),
    reading: $("#reading-two"),
    pa: Proof($("#proof-a"), null, $("#proof-a").parentNode),
    pb: Proof($("#proof-b"), null, $("#proof-b").parentNode),
    ga: Gauges($("#gauges-a")), gb: Gauges($("#gauges-b")),
    plainBtn: $("#plain-two"),
    pair: -1, res: null
  };

  function readTwo() {
    var a = two.a.value, b = two.b.value;
    $("#clear-two").hidden = !(a || b);
    if (!a.trim() || !b.trim()) { two.reading.hidden = true; return; }
    two.reading.hidden = false;
    two.res = R.compare(a, b);
    setPlainButton(two.plainBtn, false);
    two.pa.render(two.res.a); two.pb.render(two.res.b);
    two.ga.set(two.res.a.stats, false); two.gb.set(two.res.b.stats, false);
    var list = $("#diff"); list.textContent = "";
    two.res.lines.forEach(function (l) { list.appendChild(el("li", "diff", l)); });
  }
  var tTwo = 0;
  [two.a, two.b].forEach(function (t) {
    t.addEventListener("input", function () {
      grow(t);
      if (two.pair >= 0) { $("#from-a").textContent = two.a.value === PAIRS[two.pair].a.text ? $("#from-a").textContent : ""; $("#from-b").textContent = two.b.value === PAIRS[two.pair].b.text ? $("#from-b").textContent : ""; }
      clearTimeout(tTwo); tTwo = setTimeout(readTwo, 260);
    });
  });
  $("#example-two").addEventListener("click", function () {
    two.pair = (two.pair + 1) % PAIRS.length;
    var p = PAIRS[two.pair];
    two.a.value = p.a.text; two.b.value = p.b.text;
    $("#from-a").textContent = fromLine(p.a); $("#from-b").textContent = fromLine(p.b);
    grow(two.a); grow(two.b);
    readTwo();
  });
  $("#clear-two").addEventListener("click", function () {
    two.a.value = ""; two.b.value = ""; $("#from-a").textContent = ""; $("#from-b").textContent = "";
    grow(two.a); grow(two.b); readTwo(); two.a.focus();
  });
  two.plainBtn.addEventListener("click", function () {
    if (!two.res) return;
    var on = !two.pa.isPlain();
    setPlainButton(two.plainBtn, on);
    two.ga.set(two.res.a.stats, on); two.gb.set(two.res.b.stats, on);
    two.pa.setPlain(on); two.pb.setPlain(on);
  });

  /* ---------- Tabs ---------- */

  function setTab(which) {
    var isOne = which === "one";
    $("#tab-one").setAttribute("aria-selected", String(isOne));
    $("#tab-two").setAttribute("aria-selected", String(!isOne));
    $("#pane-one").hidden = !isOne;
    $("#pane-two").hidden = isOne;
    closeSheet();
    if (isOne) one.proof.layout();
  }
  $("#tab-one").addEventListener("click", function () { setTab("one"); });
  $("#tab-two").addEventListener("click", function () { setTab("two"); });
  $(".tabs").addEventListener("keydown", function (e) {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    var to = $("#tab-one").getAttribute("aria-selected") === "true" ? "two" : "one";
    setTab(to); $("#tab-" + to).focus();
  });

  /* ---------- Proof ---------- */

  if (window.GC && GC.watchRequests) {
    GC.watchRequests(function (s) {
      $("#proof-count").textContent = s.other;
      $("#proof-big").textContent = s.other === 0 ? "nothing" : s.other + " requests. That should never happen";
      $("#proof").classList.toggle("is-breached", s.other > 0);
    });
  }
  $("#proof").addEventListener("click", function () {
    $(".proof").scrollIntoView({ behavior: still ? "auto" : "smooth" });
  });
  (function csp() {
    var out = $("#csp");
    var meta = document.querySelector('meta[http-equiv="Content-Security-Policy"]');
    if (!out || !meta) return;
    meta.content.split(";").forEach(function (rule, i, all) {
      rule = rule.trim();
      if (!rule) return;
      var parts = rule.split(/\s+/);
      out.appendChild(el("span", "k", parts.shift()));
      out.appendChild(document.createTextNode(" " + parts.join(" ") + (i < all.length - 1 ? ";\n" : "")));
    });
  })();

  grow(one.input);
})();
