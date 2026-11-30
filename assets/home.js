/*
  Golden Country home page.
  1. The opening telescreen, and switching it off.
  2. The shelf, drawn from /tools.json.
  3. The live request counter in the hero.
  4. The Content Security Policy readout.
  5. Install to home screen.
  6. A gentle drift on the hero text as you scroll.
*/
(function () {
  "use strict";

  var GC = window.GC || {};
  var $ = function (sel) { return document.querySelector(sel); };
  var hero = $(".hero");

  /* ---------- 1. Opening ---------- */

  (function intro() {
    var el = $("#intro");
    var wake = function () { hero.classList.add("is-awake"); };
    if (!el) return wake();

    // Skip it for reduced motion, reloads, back and forward, and links from inside the site.
    var nav = performance.getEntriesByType && performance.getEntriesByType("navigation")[0];
    var skip = GC.reducedMotion() || location.hash || (nav && nav.type !== "navigate");
    if (skip) {
      el.remove();
      return wake();
    }

    var done = false;
    function off() {
      if (done) return;
      done = true;
      el.classList.add("is-off");
      setTimeout(function () { el.classList.add("is-gone"); wake(); }, 480);
      setTimeout(function () { el.remove(); }, 1300);
    }
    el.classList.add("is-on");
    var timer = setTimeout(off, 2400);
    var now = function () { clearTimeout(timer); off(); };
    el.addEventListener("click", now);
    window.addEventListener("keydown", now, { once: true });
  })();

  /* ---------- 2. The shelf ---------- */

  var STATUS = { live: "Open", next: "Next", planned: "Planned" };
  var GO = { live: "Open the tool", next: "Being built now", planned: "In the workshop" };

  function make(tag, cls, text) {
    var node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text != null) node.textContent = text;
    return node;
  }

  function card(tool, index, categories) {
    var li = make("li", "tool reveal");
    if (index === 0) li.classList.add("tool--feature");
    li.style.setProperty("--delay", (index % 2) * 120 + "ms");

    var a = make("a", "tool-card");
    a.href = tool.path;

    var meta = make("div", "tool-meta");
    meta.appendChild(make("span", "tool-no", "No. " + String(index + 1).padStart(2, "0")));
    var tags = make("span", "tool-tags");
    tags.appendChild(make("span", "tag", categories[tool.category] || tool.category));
    tags.appendChild(make("span", "tag" + (tool.status === "next" ? " tag--next" : ""), STATUS[tool.status] || tool.status));
    meta.appendChild(tags);

    var glyph = make("div", "tool-glyph");
    if (GC.glyphs && GC.glyphs[tool.id]) glyph.innerHTML = GC.glyphs[tool.id];

    // The featured card can carry a picture of the tool itself instead of a line glyph.
    if (index === 0 && tool.art) {
      glyph = make("div", "tool-art");
      var img = document.createElement("img");
      img.src = tool.art;
      img.alt = "";
      img.width = 800;
      img.height = 800;
      img.decoding = "async";
      glyph.appendChild(img);
    }

    // Practical first: what it does and when you would reach for it. The Orwell line comes last.
    var body = make("div", "tool-body");
    if (index !== 0) body.appendChild(glyph);
    body.appendChild(make("h3", "tool-name", tool.name));
    body.appendChild(make("p", "tool-does", tool.description));
    if (tool.uses && tool.uses.length) {
      var uses = make("div", "tool-uses");
      uses.appendChild(make("p", "tool-uses-label", "Use it for"));
      var ul = make("ul");
      tool.uses.forEach(function (u) { ul.appendChild(make("li", null, u)); });
      uses.appendChild(ul);
      body.appendChild(uses);
    }
    body.appendChild(make("p", "tool-ref", tool.reference));

    var foot = make("div", "tool-foot");
    var net = make("span", "net" + (tool.network.sends === "nothing" ? "" : " net--some"), tool.network.label);
    foot.appendChild(net);
    foot.appendChild(make("span", "tool-go", GO[tool.status] || "Open"));

    a.appendChild(meta);
    if (index === 0 && tool.art) a.appendChild(glyph);
    a.appendChild(body);
    if (index === 0 && !tool.art) a.appendChild(glyph);
    a.appendChild(foot);
    li.appendChild(a);

    // A soft light follows the pointer across the card.
    a.addEventListener("pointermove", function (e) {
      var r = a.getBoundingClientRect();
      a.style.setProperty("--mx", (e.clientX - r.left) + "px");
      a.style.setProperty("--my", (e.clientY - r.top) + "px");
    });

    return li;
  }

  fetch("/tools.json", { cache: "no-cache" })
    .then(function (res) {
      if (!res.ok) throw new Error(res.status);
      return res.json();
    })
    .then(function (data) {
      var shelf = $("#shelf");
      var frag = document.createDocumentFragment();
      data.tools.forEach(function (tool, i) { frag.appendChild(card(tool, i, data.categories || {})); });
      shelf.appendChild(frag);
      if (GC.reveal) GC.reveal(shelf);
    })
    .catch(function () {
      $("#shelf-error").hidden = false;
    });

  /* ---------- 3. Request counter ---------- */

  (function proof() {
    var btn = $("#proof");
    var count = $("#proof-count");
    var detail = $("#proof-detail");
    if (!btn || !GC.watchRequests) return;

    GC.watchRequests(function (s) {
      count.textContent = s.other;
      btn.classList.toggle("is-breached", s.other > 0);
      detail.textContent = s.other === 0
        ? "Your browser has loaded " + s.own + " files for this page. Every one came from this site. None went anywhere else. This number is read live from your browser's own log."
        : "Your browser has made " + s.other + " requests to other servers: " + s.otherList.join(", ") + ". That should never happen here. Please tell us.";
    });

    btn.addEventListener("click", function () {
      var open = btn.getAttribute("aria-expanded") === "true";
      btn.setAttribute("aria-expanded", String(!open));
      detail.hidden = open;
    });
  })();

  /* ---------- 4. CSP readout ---------- */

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

  /* ---------- 5. Install ---------- */

  (function install() {
    var btn = $("#install-btn");
    var installed = $("#installed");
    if (GC.isInstalled && GC.isInstalled()) {
      installed.hidden = false;
      return;
    }
    var deferred = null;
    window.addEventListener("beforeinstallprompt", function (e) {
      e.preventDefault();
      deferred = e;
      btn.hidden = false;
    });
    btn.addEventListener("click", function () {
      if (!deferred) return;
      deferred.prompt();
      deferred.userChoice.finally(function () {
        deferred = null;
        btn.hidden = true;
      });
    });
    window.addEventListener("appinstalled", function () {
      btn.hidden = true;
      installed.hidden = false;
    });
  })();

  /* ---------- 6. The day dial ---------- */

  (function dial() {
    var root = $("#daydial");
    if (!root || !GC.sky) return;
    var toggle = $("#dd-toggle"), panel = $("#dd-panel"), range = $("#dd-range");
    var label = $("#dd-label"), icon = $("#dd-icon"), phase = $("#dd-phase");
    var clock = $("#dd-clock"), note = $("#dd-note"), live = $("#dd-live");
    root.hidden = false;

    function hhmm(m) {
      m = Math.round(m) % 1440;
      return String(Math.floor(m / 60)).padStart(2, "0") + ":" + String(m % 60).padStart(2, "0");
    }

    // Paint the slider track with today's actual sky, hour by hour.
    var stops = [];
    for (var h = 0; h <= 24; h++) {
      var p = GC.sky.sample(h * 60);
      var c = p.top.map(function (v, i) { return Math.round(v * 0.45 + p.hor[i] * 0.55); });
      stops.push("rgb(" + c.join(",") + ") " + (h / 24 * 100).toFixed(2) + "%");
    }
    range.style.background = "linear-gradient(90deg," + stops.join(",") + ")";

    GC.sky.onChange(function (p) {
      label.textContent = (p.live ? "" : "Preview ") + hhmm(p.minutes);
      label.classList.toggle("dd-preview", !p.live);
      icon.classList.toggle("is-night", p.el < -4);
      phase.textContent = p.name;
      clock.textContent = hhmm(p.minutes);
      note.textContent = p.live ? "Following your clock" : "Previewing";
      live.disabled = p.live;
      if (document.activeElement !== range) range.value = String(Math.round(p.minutes / 5) * 5 % 1440);
    });

    toggle.addEventListener("click", function () {
      var open = toggle.getAttribute("aria-expanded") === "true";
      toggle.setAttribute("aria-expanded", String(!open));
      panel.hidden = open;
    });
    range.addEventListener("input", function () { GC.sky.preview(Number(range.value)); });
    live.addEventListener("click", function () { GC.sky.preview(null); });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && !panel.hidden) {
        panel.hidden = true;
        toggle.setAttribute("aria-expanded", "false");
        toggle.focus();
      }
    });
  })();

  /* ---------- 7. Hero drift ---------- */

  (function drift() {
    var inner = $(".hero-inner");
    if (!inner || GC.reducedMotion()) return;
    var ticking = false;
    function update() {
      ticking = false;
      var y = window.scrollY;
      var h = window.innerHeight;
      if (y > h * 1.2) return;
      inner.style.transform = "translate3d(0," + (y * 0.28).toFixed(1) + "px,0)";
      inner.style.opacity = Math.max(0, 1 - y / (h * 0.75)).toFixed(3);
    }
    window.addEventListener("scroll", function () {
      if (!ticking) { ticking = true; requestAnimationFrame(update); }
    }, { passive: true });
  })();
})();
