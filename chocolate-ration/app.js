/*
  Chocolate Ration.
  A scrolling lesson in five rooms. Everything here runs on your device:
  the scroll scenes, the ration machine, the wallet, the supply curve and the key draw.
  It stores nothing and sends nothing.
*/
(function () {
  "use strict";
  var GC = window.GC || {};
  var D = GC.RATION;
  var still = GC.reducedMotion ? GC.reducedMotion() : false;
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function money(n, dp) {
    return "£" + n.toLocaleString("en-GB", { minimumFractionDigits: dp || 0, maximumFractionDigits: dp || 0 });
  }
  function make(tag, cls, text) {
    var el = document.createElement(tag);
    if (cls) el.className = cls;
    if (text != null) el.textContent = text;
    return el;
  }

  /* ------------------------------------------------------------------
     Rooms: which one is in the middle of the screen sets the colour,
     the background, and the chapter rail.
  ------------------------------------------------------------------ */
  var body = document.body;
  var railLinks = $$("#rail a");
  var roomOf = { hero: null, plenty: "plenty", coral: "coral", unperson: "unperson", twoplustwo: "twoplustwo", keys: "keys", close: "keys" };

  function setRoom(name) {
    if (body.dataset.room === name) return;
    body.dataset.room = name;
    if (GC.field) { GC.field.room = name; GC.field.wake(); }
    var active = roomOf[name];
    railLinks.forEach(function (a) {
      var on = a.dataset.for === active;
      a.classList.toggle("is-on", on);
      if (on) a.setAttribute("aria-current", "true"); else a.removeAttribute("aria-current");
    });
    $("#rail").classList.toggle("is-shown", name !== "hero");
  }

  var rooms = $$("[data-room]").filter(function (el) { return el !== body; });
  function pickRoom() {
    var mid = window.innerHeight * 0.5;
    for (var i = 0; i < rooms.length; i++) {
      var r = rooms[i].getBoundingClientRect();
      if (r.top <= mid && r.bottom > mid) { setRoom(rooms[i].dataset.room); return; }
    }
  }

  railLinks.forEach(function (a) {
    a.addEventListener("click", function (e) {
      var target = document.getElementById(a.dataset.for);
      if (!target) return;
      e.preventDefault();
      target.scrollIntoView({ behavior: still ? "auto" : "smooth", block: "start" });
      history.replaceState(null, "", "#" + a.dataset.for);
    });
  });

  /* ------------------------------------------------------------------
     The ration scene. A bar of thirty squares loses ten as you scroll.
  ------------------------------------------------------------------ */
  var choc = $("#choc");
  var squares = [];
  for (var i = 0; i < 30; i++) {
    var sq = make("span", "sq");
    choc.appendChild(sq);
    squares.push(sq);
  }
  // The ten that go: the last two columns, broken off from the right.
  var doomed = [];
  for (var row = 0; row < 5; row++) { doomed.push(row * 6 + 4, row * 6 + 5); }
  doomed.forEach(function (n, k) {
    squares[n].classList.add("sq--doomed");
    squares[n].style.setProperty("--fall-x", ((k % 2 ? 1 : 0.6) * (40 + (k * 37) % 70)) + "px");
    squares[n].style.setProperty("--fall-r", (((k * 53) % 70) - 35) + "deg");
    squares[n].style.setProperty("--fall-d", (k * 0.06) + "s");
  });

  var rationEl = $("#ration");
  var lines = $$("#ration-lines li");
  var gramsEl = $("#grams");
  var dayEl = $("#ration-day");
  var stamp = $("#stamp");
  var lastStep = -1;

  function rationProgress() {
    var r = rationEl.getBoundingClientRect();
    var span = r.height - window.innerHeight;
    return span > 0 ? clamp(-r.top / span, 0, 1) : 1;
  }

  function updateRation() {
    var p = rationProgress();
    var step = p < 0.18 ? 0 : p < 0.46 ? 1 : p < 0.72 ? 2 : 3;
    // Grammes count down through the cut.
    var cut = clamp((p - 0.18) / 0.24, 0, 1);
    gramsEl.textContent = String(Math.round(30 - 10 * cut));
    var gone = Math.round(cut * 10);
    doomed.forEach(function (n, k) { squares[n].classList.toggle("is-gone", k < gone); });

    if (step === lastStep) return;
    lastStep = step;
    lines.forEach(function (li, k) { li.classList.toggle("is-on", k === step); li.classList.toggle("is-past", k < step); });
    dayEl.textContent = ["Monday", "Tuesday", "Wednesday", "Every day since"][step];
    stamp.classList.toggle("is-on", step >= 2);
    rationEl.classList.toggle("is-moral", step === 3);
  }

  /* ------------------------------------------------------------------
     The ration machine. Pick a year, see what £100 from 1971 still buys.
  ------------------------------------------------------------------ */
  var mBar = $("#machine-bar");
  var mSq = [];
  for (var m = 0; m < 30; m++) {
    var s = make("span", "msq");
    s.appendChild(make("span", "msq-fill"));
    mBar.appendChild(s);
    mSq.push(s);
  }
  var range = $("#m-range");
  function updateMachine() {
    var year = parseInt(range.value, 10);
    var cost = D.prices[year];
    var grams = 30 * 100 / cost;
    $("#m-year").textContent = year;
    $("#m-cost").textContent = money(cost);
    $("#m-grams").textContent = (grams >= 10 ? grams.toFixed(0) : grams.toFixed(1)) + "g";
    mSq.forEach(function (el, k) {
      var f = clamp(grams - k, 0, 1);
      el.style.setProperty("--f", f.toFixed(3));
    });
    range.style.setProperty("--pos", ((year - 1971) / (2026 - 1971) * 100).toFixed(2) + "%");
    range.setAttribute("aria-valuetext", year + ": £100 buys " + grams.toFixed(1) + " grammes");
  }
  range.addEventListener("input", updateMachine);
  updateMachine();
  $("#gold-now-label").textContent = D.gold.nowLabel;

  // When the machine first comes into view, run the years from 1971 for you.
  var machineRun = false;
  function runMachine() {
    if (machineRun) return;
    machineRun = true;
    if (still) return;
    var y = 1971, end = 2026;
    range.value = y; updateMachine();
    var timer = setInterval(function () {
      y += 1; range.value = y; updateMachine();
      if (y >= end) clearInterval(timer);
    }, 45);
    range.addEventListener("pointerdown", function () { clearInterval(timer); }, { once: true });
  }

  /* ------------------------------------------------------------------
     The wallet that answers back.
  ------------------------------------------------------------------ */
  var CAP = 20000;
  var wallet = { bal: 64.20 };
  var ITEMS = [
    { name: "Coffee", price: 3.40, verdict: "ok", text: "Approved. Location logged." },
    { name: "Petrol, 30 litres", price: 45.00, verdict: "no", text: "Declined. Monthly fuel allowance reached." },
    { name: "Train to Bristol", price: 38.50, verdict: "no", text: "Declined. Travel outside your home zone needs a reason code." },
    { name: "Gift to a friend", price: 20.00, verdict: "hold", text: "Held. Recipient under review. Funds frozen for 72 hours." },
    { name: "Donation to a protest fund", price: 10.00, verdict: "no", text: "Declined. This cause is not on the approved list." },
    { name: "Cash withdrawal", price: 50.00, verdict: "no", text: "Unavailable. Cash access is being phased out in your area." }
  ];
  var itemsEl = $("#w-items");
  var verdictEl = $("#w-verdict");
  var balEl = $("#w-bal");
  var busy = false;

  ITEMS.forEach(function (item) {
    var li = make("li");
    var b = make("button", "w-item");
    b.type = "button";
    b.appendChild(make("span", "w-name", item.name));
    b.appendChild(make("span", "w-price", money(item.price, 2)));
    b.addEventListener("click", function () { pay(item, b); });
    li.appendChild(b);
    itemsEl.appendChild(li);
  });
  function showCap() {
    $("#w-cap").style.setProperty("--cap", Math.max(1.5, wallet.bal / CAP * 100).toFixed(2) + "%");
  }
  showCap();

  function pay(item, btn) {
    if (busy) return;
    busy = true;
    verdictEl.className = "phone-verdict is-checking";
    verdictEl.textContent = "Checking " + item.name.toLowerCase() + " against your rules";
    btn.classList.add("is-pressed");
    setTimeout(function () {
      btn.classList.remove("is-pressed");
      verdictEl.className = "phone-verdict is-" + item.verdict;
      verdictEl.textContent = item.text;
      if (item.verdict === "ok") {
        wallet.bal = Math.max(0, wallet.bal - item.price);
        balEl.textContent = money(wallet.bal, 2);
        showCap();
      }
      btn.classList.add("is-" + item.verdict);
      busy = false;
    }, still ? 50 : 900);
  }

  /* ------------------------------------------------------------------
     Bitcoin supply. Estimated from a known block and the ten-minute rhythm.
  ------------------------------------------------------------------ */
  function heightNow() {
    var dt = Date.now() - D.chain.time;
    return Math.max(D.chain.height, Math.floor(D.chain.height + dt / D.chain.blockMs));
  }
  function supplyAt(h) {
    var total = 0, reward = 50, left = h + 1;
    while (left > 0 && reward > 1e-8) {
      var n = Math.min(left, 210000);
      total += n * reward;
      left -= n;
      reward /= 2;
    }
    return Math.min(total, 21e6);
  }
  (function stats() {
    var h = heightNow();
    var mined = supplyAt(h);
    $("#s-mined").textContent = (mined / 1e6).toFixed(2) + "M";
    $("#s-left").textContent = ((21e6 - mined) / 1e6).toFixed(2) + "M";
    var nextH = (Math.floor(h / 210000) + 1) * 210000;
    var when = new Date(Date.now() + (nextH - h) * D.chain.blockMs);
    $("#s-halving").textContent = when.toLocaleString("en-GB", { month: "short", year: "numeric" });
  })();

  function drawSupply() {
    var svg = $("#supply-svg");
    var NS = "http://www.w3.org/2000/svg";
    var X0 = 52, X1 = 780, Y0 = 300, Y1 = 30;
    var END = 2060;
    function x(year) { return X0 + (Math.min(year, END) - 2009) / (END - 2009) * (X1 - X0); }
    function y(btc) { return Y0 - btc / 21e6 * (Y0 - Y1); }

    // Points: each halving reached, then every four years after the last known one.
    var pts = [[2009.0, 0]];
    var dates = D.halvings.slice();
    var last = dates[dates.length - 1];
    while (last + 4 < END + 4) { last += 4; dates.push(last); }
    dates.forEach(function (d, n) { pts.push([d, 21e6 * (1 - Math.pow(0.5, n + 1))]); });
    pts = pts.filter(function (p) { return p[0] <= END; });
    var tail = pts[pts.length - 1];
    pts.push([END, tail[1] + (21e6 - tail[1]) * 0.5]);

    function el(tag, attrs, parent) {
      var e = document.createElementNS(NS, tag);
      for (var k in attrs) e.setAttribute(k, attrs[k]);
      (parent || svg).appendChild(e);
      return e;
    }

    // Grid
    [0, 7e6, 14e6, 21e6].forEach(function (v) {
      el("line", { x1: X0, x2: X1, y1: y(v), y2: y(v), class: "s-grid" });
      var t = el("text", { x: X0 - 10, y: y(v) + 4, class: "s-axis", "text-anchor": "end" });
      t.textContent = v === 0 ? "0" : (v / 1e6) + "M";
    });
    [2009, 2020, 2030, 2040].forEach(function (yr) {
      var t = el("text", { x: x(yr), y: Y0 + 24, class: "s-axis", "text-anchor": "middle" });
      t.textContent = yr;
    });

    var d = pts.map(function (p, k) { return (k ? "L" : "M") + x(p[0]).toFixed(1) + " " + y(p[1]).toFixed(1); }).join(" ");
    el("path", { d: d + " L" + X1 + " " + Y0 + " L" + X0 + " " + Y0 + " Z", class: "s-area" });
    var line = el("path", { d: d, class: "s-line" });
    el("line", { x1: X0, x2: X1, y1: y(21e6), y2: y(21e6), class: "s-cap" });
    var capT = el("text", { x: X1, y: y(21e6) - 10, class: "s-label", "text-anchor": "end" });
    capT.textContent = "21,000,000. Never more.";
    var endT = el("text", { x: X1, y: Y0 + 24, class: "s-axis", "text-anchor": "end" });
    endT.textContent = "on to 2140";

    // You are here
    var now = new Date();
    var yr = now.getFullYear() + (now.getMonth() + now.getDate() / 31) / 12;
    var mined = supplyAt(heightNow());
    var g = el("g", { class: "s-here" });
    el("line", { x1: x(yr), x2: x(yr), y1: y(mined), y2: Y0, class: "s-here-line" }, g);
    el("circle", { cx: x(yr), cy: y(mined), r: 5, class: "s-here-dot" }, g);
    el("circle", { cx: x(yr), cy: y(mined), r: 12, class: "s-here-ring" }, g);
    var ht = el("text", { x: x(yr) + 16, y: y(mined) + 30, class: "s-label" }, g);
    ht.textContent = "You are here";

    var len = line.getTotalLength ? line.getTotalLength() : 1400;
    line.style.setProperty("--len", len.toFixed(0));
  }
  drawSupply();

  /* ------------------------------------------------------------------
     The ladder of big numbers.
  ------------------------------------------------------------------ */
  var ladder = $("#ladder-list");
  D.ladder.forEach(function (row) {
    var li = make("li", row.key ? "is-key" : "");
    var head = make("div", "lad-head");
    head.appendChild(make("span", "lad-label", row.label));
    var num = make("span", "lad-num", row.text);
    num.appendChild(make("sup", null, row.sup));
    head.appendChild(num);
    li.appendChild(head);
    var bar = make("span", "lad-bar");
    bar.style.setProperty("--w", (row.exp / 80 * 100).toFixed(1) + "%");
    li.appendChild(bar);
    ladder.appendChild(li);
  });

  /* ------------------------------------------------------------------
     Draw a key. 32 random bytes from your browser, shown as hex.
  ------------------------------------------------------------------ */
  var grid = $("#keygrid");
  var cells = [];
  for (var c = 0; c < 64; c++) { var span = make("span", "kc", "0"); grid.appendChild(span); cells.push(span); }
  var HEX = "0123456789abcdef";
  function drawKey() {
    var bytes = new Uint8Array(32);
    (window.crypto || window.msCrypto).getRandomValues(bytes);
    var hex = "";
    for (var b = 0; b < 32; b++) hex += ("0" + bytes[b].toString(16)).slice(-2);
    grid.setAttribute("aria-label", "A random 256-bit number: " + hex);
    if (still) { cells.forEach(function (el, k) { el.textContent = hex[k]; }); return; }
    var start = performance.now();
    (function tick(now) {
      var p = (now - start) / 900;
      cells.forEach(function (el, k) {
        var settle = k / 64 * 0.7 + 0.3;
        el.textContent = p >= settle ? hex[k] : HEX[(Math.random() * 16) | 0];
        el.classList.toggle("is-set", p >= settle);
      });
      if (p < 1) requestAnimationFrame(tick);
    })(start);
  }
  if (window.crypto && window.crypto.getRandomValues) {
    $("#draw").addEventListener("click", function () { drawKey(); $("#draw").textContent = "Draw another"; });
  } else {
    $("#draw").disabled = true;
  }

  /* ------------------------------------------------------------------
     Things that start when they come into view.
  ------------------------------------------------------------------ */
  function onView(el, fn, margin) {
    if (!el) return;
    if (!("IntersectionObserver" in window)) { fn(); return; }
    var io = new IntersectionObserver(function (ents) {
      ents.forEach(function (e) { if (e.isIntersecting) { fn(); io.disconnect(); } });
    }, { rootMargin: margin || "0px 0px -20% 0px" });
    io.observe(el);
  }
  onView($("#machine"), runMachine);
  onView($("#supply"), function () { $("#supply").classList.add("is-drawn"); });
  onView($("#ladder"), function () { $("#ladder").classList.add("is-drawn"); });
  onView($("#bignum"), function () { $("#bignum").classList.add("is-drawn"); });
  onView($("#keygrid"), drawKey, "0px 0px -10% 0px");

  /* ------------------------------------------------------------------
     One scroll loop for everything that follows the scroll.
  ------------------------------------------------------------------ */
  var fill = $("#rail-fill");
  var two = $("#twoplustwo");
  var queued = false;
  function onScroll() {
    queued = false;
    pickRoom();
    updateRation();
    var max = document.documentElement.scrollHeight - window.innerHeight;
    fill.style.setProperty("--p", (max > 0 ? window.scrollY / max : 0).toFixed(4));
    // The eye dissolves into the network as Room IV rises up the screen.
    if (GC.field) {
      var r = two.getBoundingClientRect();
      var vh = window.innerHeight;
      GC.field.morph = clamp((vh - r.top) / (vh * 0.9), 0, 1);
      GC.field.wake();
    }
  }
  window.addEventListener("scroll", function () {
    if (!queued) { queued = true; requestAnimationFrame(onScroll); }
  }, { passive: true });
  window.addEventListener("resize", onScroll);
  onScroll();

  /* ------------------------------------------------------------------
     Proof: count requests, print the policy.
  ------------------------------------------------------------------ */
  if (GC.watchRequests) {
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
    meta.content.split(";").forEach(function (rule) {
      rule = rule.trim();
      if (!rule) return;
      var parts = rule.split(" ");
      var line = make("span");
      line.appendChild(make("span", "k", parts.shift()));
      line.appendChild(document.createTextNode(" " + parts.join(" ") + ";\n"));
      out.appendChild(line);
    });
  })();
})();
