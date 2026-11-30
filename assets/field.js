/*
  The Golden Country field.

  "An old, rabbit-bitten pasture", elms on the horizon, grass moving in the wind.
  Painted from the sky in /assets/sky.js, so it follows the time of day:
  mist at dawn, lush grass by day, gold at dusk, silver grass, stars and fireflies at night.
  Your finger or cursor parts the grass.

  Notes for readers of the code:
  - The field is seeded, so it is the same field on every visit.
  - Blades are grouped into depth bands. Each band is one path and one stroke,
    which keeps it smooth on a phone.
  - The sky gradient, sun and hero text colours are CSS variables set from here.
  - It pauses when off screen or in a background tab.
  - With reduced motion it draws still frames, and only redraws when the sky changes.
*/
(function () {
  "use strict";

  var GC = window.GC || {};
  var canvas = document.getElementById("field");
  if (!canvas || !canvas.getContext || !GC.sky) return;
  var ctx = canvas.getContext("2d");
  var hero = canvas.parentElement;

  var BANDS = 14;
  var W = 0, H = 0, dpr = 1, horizon = 0;
  var bands = [], motes = [], stars = [], flies = [];
  var trees = null;
  var sky = null;
  var frame = 0, running = false, onScreen = true;
  var start = performance.now();
  var pointer = { x: -9999, y: -9999, tx: -9999, ty: -9999, power: 0, target: 0 };

  var still = window.matchMedia("(prefers-reduced-motion: reduce)");

  // Park-Miller random, seeded with the year.
  var seed = 1984;
  function rand() {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  }

  function rgb(c, a) {
    return a == null
      ? "rgb(" + (c[0] | 0) + "," + (c[1] | 0) + "," + (c[2] | 0) + ")"
      : "rgba(" + (c[0] | 0) + "," + (c[1] | 0) + "," + (c[2] | 0) + "," + a.toFixed(3) + ")";
  }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function mixC(a, b, t) { return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)]; }

  function textBottom() {
    var inner = hero.querySelector(".hero-inner");
    var last = hero.querySelector(".hero-proof");
    if (!inner || !last) return 0;
    return inner.offsetTop + last.offsetTop + last.offsetHeight;
  }

  /* ---------- Build: geometry that does not change with the time of day ---------- */

  function build() {
    var rect = canvas.getBoundingClientRect();
    W = rect.width;
    H = rect.height;
    if (!W || !H) return;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);

    // The horizon sits below the hero text, never behind it.
    horizon = Math.round(Math.max(H * 0.62, textBottom() + (W < 700 ? 56 : 104)));
    horizon = Math.min(horizon, H - Math.max(170, H * 0.24));
    hero.style.setProperty("--horizon", horizon + "px");

    seed = 1984;
    buildTrees();
    buildBlades();
    buildMotes();
    buildStars();
    buildFlies();
    if (sky) paint(sky);
  }

  // Elms. Overlapping soft clumps along the horizon, kept as a reusable path.
  function buildTrees() {
    var scale = Math.min(1.4, Math.max(0.6, W / 1200));
    var cols = Math.ceil(W / 2) + 2;
    var tops = new Float32Array(cols);
    for (var i = 0; i < cols; i++) tops[i] = 2 + Math.sin(i * 0.21) * 0.8;
    var clumps = Math.round(10 + W / 90);
    for (var c = 0; c < clumps; c++) {
      var cx = rand() * W;
      var hgt = (14 + rand() * 46) * scale;
      var wid = (30 + rand() * 90) * scale;
      for (var x = Math.max(0, cx - wid); x < Math.min(W, cx + wid); x += 2) {
        var u = (x - cx) / wid;
        var dome = Math.sqrt(Math.max(0, 1 - u * u));
        var leaf = 1 + Math.sin(x * 0.22 + c) * 0.07 + Math.sin(x * 0.61 + c * 3) * 0.025;
        var col = Math.floor(x / 2);
        tops[col] = Math.max(tops[col], hgt * dome * leaf);
      }
    }
    trees = new Path2D();
    trees.moveTo(0, horizon + 1);
    for (var k = 0; k < cols; k++) trees.lineTo(k * 2, horizon - tops[k]);
    trees.lineTo(W, horizon + 1);
    trees.closePath();
  }

  function buildBlades() {
    bands = [];
    for (var i = 0; i < BANDS; i++) bands.push({ blades: [], z: (i + 0.5) / BANDS });

    var area = W * (H - horizon);
    var count = Math.round(Math.min(2600, Math.max(650, area / 230)));
    var heightScale = Math.min(1.25, Math.max(0.7, H / 900));

    for (var n = 0; n < count; n++) {
      var z = Math.pow(rand(), 1.3); // more blades far away, fewer up close
      var x = rand() * (W + 60) - 30;
      var y = horizon + 2 + Math.pow(z, 1.9) * (H - horizon + 20);
      var h = (3 + Math.pow(z, 1.6) * 130) * (0.55 + rand() * 0.75) * heightScale;
      var band = Math.min(BANDS - 1, Math.floor(z * BANDS));
      bands[band].blades.push({
        x: x, y: y, h: h, z: z,
        phase: rand() * Math.PI * 2,
        lean: (rand() - 0.5) * 0.4
      });
    }
  }

  // Pollen and dust by day, drifting up in the light.
  function buildMotes() {
    motes = [];
    var n = Math.round(Math.min(60, 18 + W / 36));
    for (var i = 0; i < n; i++) {
      motes.push({
        x: rand(), // fraction of width, placed around the sun when drawn
        y: rand(),
        r: 0.4 + rand() * 1.3,
        speed: 3 + rand() * 9,
        drift: rand() * Math.PI * 2,
        twinkle: rand() * Math.PI * 2
      });
    }
  }

  function buildStars() {
    stars = [];
    var n = Math.round(Math.min(260, 60 + W * H / 9000));
    for (var i = 0; i < n; i++) {
      var y = Math.pow(rand(), 1.4) * horizon * 0.92;
      stars.push({
        x: rand() * W,
        y: y,
        r: 0.25 + Math.pow(rand(), 3) * 1.2,
        tw: rand() * Math.PI * 2,
        rate: 0.6 + rand() * 1.8,
        fade: 1 - y / horizon // fainter near the horizon haze
      });
    }
  }

  // Fireflies live in the grass at night.
  function buildFlies() {
    flies = [];
    var n = Math.round(Math.min(40, 12 + W / 50));
    for (var i = 0; i < n; i++) {
      flies.push({
        x: rand() * W,
        y: horizon + 12 + rand() * (H - horizon) * 0.55,
        ax: 8 + rand() * 26,
        ay: 4 + rand() * 12,
        s: 0.15 + rand() * 0.35,
        ph: rand() * Math.PI * 2,
        blink: 0.3 + rand() * 0.5
      });
    }
  }

  /* ---------- Paint: colours that follow the sky ---------- */

  function paint(p) {
    sky = p;
    if (!W) return;

    // Grass colour per depth band. Far grass takes on the haze of the horizon.
    var light = Math.min(1, Math.max(0, (p.el - 2) / 14));
    for (var j = 0; j < BANDS; j++) {
      var d = bands[j].z;
      var hue = p.grass[0] - (1 - d) * 6;
      var sat = p.grass[1] * (0.65 + 0.35 * d);
      var lit = p.grass[2] * (0.78 + 0.32 * d) * (1 - light * d * 0.22);
      var alpha = lerp(0.16 + Math.pow(d, 0.9) * 0.56, 0.42 + Math.pow(d, 0.7) * 0.55, light);
      bands[j].stroke = "hsla(" + hue.toFixed(1) + "," + sat.toFixed(1) + "%," + lit.toFixed(1) + "%," + alpha.toFixed(3) + ")";
      bands[j].width = (0.45 + d * 1.5) * (1 + light * 0.25);
    }

    // Sun position. It climbs from the right of the horizon but stays clear of the words.
    var narrow = W < 700;
    var sunX = (narrow ? 0.62 : 0.56) + Math.min(1, Math.max(0, p.sunProgress)) * (narrow ? 0.2 : 0.26);
    var maxRise = horizon * (narrow ? 0.14 : 0.3);
    var rise = p.el > 0 ? Math.pow(Math.min(1, p.el / 45), 0.75) * maxRise : p.el * 6;
    var sunY = horizon - rise;
    p.sunXpx = sunX * W;
    p.sunYpx = sunY;

    var dayness = Math.min(1, Math.max(0, p.el / 25));
    var core = mixC([255, 241, 207], [255, 252, 240], dayness);
    var edge = mixC([246, 215, 150], [255, 246, 220], dayness);

    var s = hero.style;
    s.setProperty("--sky-0", rgb(p.top));
    s.setProperty("--sky-1", rgb(p.mid));
    s.setProperty("--sky-2", rgb(p.low));
    s.setProperty("--sky-3", rgb(p.hor));
    s.setProperty("--glow-x", (sunX * 100).toFixed(2) + "%");
    s.setProperty("--glow-y", Math.min(horizon, sunY + 20).toFixed(0) + "px");
    s.setProperty("--glow-a", rgb(p.glow, p.glowA));
    s.setProperty("--glow-b", rgb(p.glow, p.glowA * 0.38));
    s.setProperty("--glow-c", rgb(p.glow, p.glowA * 0.12));
    s.setProperty("--sun-x", (sunX * 100).toFixed(2) + "%");
    s.setProperty("--sun-y", sunY.toFixed(1) + "px");
    s.setProperty("--sun-op", p.sun.toFixed(3));
    s.setProperty("--sun-core", rgb(core));
    s.setProperty("--sun-edge", rgb(edge, 0.6));
    s.setProperty("--sun-scale", (1 - dayness * 0.25).toFixed(3));

    // Hero text: cream on a dark sky, ink on a bright one.
    var L = p.light;
    s.setProperty("--hero-ink", rgb(mixC([237, 228, 208], [27, 23, 16], L)));
    s.setProperty("--hero-ink-2", rgb(mixC([237, 228, 208], [36, 30, 20], L), lerp(0.7, 0.82, L)));
    s.setProperty("--hero-accent", rgb(mixC([212, 171, 95], [122, 84, 22], L)));
    s.setProperty("--hero-accent-hi", rgb(mixC([240, 207, 140], [156, 108, 30], L)));
    s.setProperty("--chip-bg", rgb(mixC([10, 9, 7], [255, 250, 238], L), lerp(0.45, 0.4, L)));
    s.setProperty("--chip-line", rgb(mixC([237, 228, 208], [27, 23, 16], L), lerp(0.22, 0.25, L)));
    hero.classList.toggle("is-bright", L > 0.5);

    if (!running) draw(performance.now());
  }

  /* ---------- Draw: every frame ---------- */

  function draw(now) {
    if (!sky || !W) return;
    var p = sky;
    var t = still.matches ? 4 : (now - start) / 1000;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);

    if (p.stars > 0.01) drawStars(t, p.stars);
    if (p.moon > 0.01) drawMoon(p);

    // Ground, lit from the horizon.
    var ground = ctx.createLinearGradient(0, horizon, 0, H);
    ground.addColorStop(0, rgb(p.ground));
    ground.addColorStop(0.2, rgb(mixC(p.ground, [10, 9, 7], 0.5)));
    ground.addColorStop(1, "#0a0907");
    ctx.fillStyle = ground;
    ctx.fillRect(0, horizon, W, H - horizon);

    var glow = ctx.createRadialGradient(p.sunXpx, horizon, 0, p.sunXpx, horizon, W * 0.55);
    glow.addColorStop(0, rgb(p.glow, p.glowA * 0.45));
    glow.addColorStop(1, rgb(p.glow, 0));
    ctx.fillStyle = glow;
    ctx.fillRect(0, horizon, W, H - horizon);

    // Elms, with a little of the sky's haze on them.
    ctx.fillStyle = rgb(mixC(p.tree, p.hor, 0.08));
    ctx.fill(trees);

    if (p.mist > 0.01) drawMist(t, p.mist);
    if (p.pollen > 0.01) drawMotes(t, p);

    // Ease the pointer so the grass follows it like a hand, not a cursor.
    pointer.x += (pointer.tx - pointer.x) * 0.12;
    pointer.y += (pointer.ty - pointer.y) * 0.12;
    pointer.power += (pointer.target - pointer.power) * 0.06;

    var wind = p.wind;
    ctx.lineCap = "round";
    for (var b = 0; b < BANDS; b++) {
      var band = bands[b];
      var reach = 70 + band.z * 90;
      var reach2 = reach * reach;
      ctx.beginPath();
      for (var i = 0; i < band.blades.length; i++) {
        var bl = band.blades[i];

        // Wind: a slow wave rolling across the field, plus a small flutter.
        var wave = Math.sin(bl.x * 0.0042 - t * 0.85 * wind) * 0.55 +
          Math.sin(bl.x * 0.012 + bl.z * 4 + t * 0.33 * wind) * 0.3;
        var bend = bl.lean + (0.12 + wave * 0.3 * wind) * (0.55 + bl.z * 0.6) +
          Math.sin(t * 2.2 * wind + bl.phase) * 0.035;

        if (pointer.power > 0.01) {
          var dx = bl.x - pointer.x;
          var dy = (bl.y - bl.h * 0.6) - pointer.y;
          var d2 = dx * dx + dy * dy * 0.5;
          if (d2 < reach2) {
            var f = 1 - Math.sqrt(d2) / reach;
            bend += (dx >= 0 ? 1 : -1) * f * f * 1.25 * pointer.power;
          }
        }

        var tipX = bl.x + Math.sin(bend) * bl.h;
        var tipY = bl.y - Math.cos(bend) * bl.h;
        var ctrlX = bl.x + Math.sin(bend * 0.4) * bl.h * 0.5;
        var ctrlY = bl.y - bl.h * 0.55;
        ctx.moveTo(bl.x, bl.y);
        ctx.quadraticCurveTo(ctrlX, ctrlY, tipX, tipY);
      }
      ctx.strokeStyle = band.stroke;
      ctx.lineWidth = band.width;
      ctx.stroke();
    }

    if (p.fire > 0.01) drawFlies(t, p.fire);
  }

  function drawStars(t, amount) {
    for (var i = 0; i < stars.length; i++) {
      var s = stars[i];
      var a = amount * s.fade * (0.45 + 0.55 * (0.5 + 0.5 * Math.sin(t * s.rate + s.tw)));
      if (a < 0.03) continue;
      ctx.fillStyle = "rgba(226, 232, 245, " + a.toFixed(3) + ")";
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // The real phase of tonight's moon, lit from the correct side for the northern sky.
  function drawMoon(p) {
    var narrow = W < 700;
    var r = narrow ? 13 : 19;
    var mx = W * (narrow ? 0.84 : 0.82);
    var my = Math.max(r * 3, horizon * (narrow ? 0.1 : 0.16));
    var a = p.moon;

    var halo = ctx.createRadialGradient(mx, my, r * 0.8, mx, my, r * 7);
    halo.addColorStop(0, "rgba(200, 214, 240, " + (0.14 * a).toFixed(3) + ")");
    halo.addColorStop(1, "rgba(200, 214, 240, 0)");
    ctx.fillStyle = halo;
    ctx.fillRect(mx - r * 7, my - r * 7, r * 14, r * 14);

    // The dark part, faintly lit by earthshine.
    ctx.fillStyle = "rgba(150, 160, 185, " + (0.08 * a).toFixed(3) + ")";
    ctx.beginPath();
    ctx.arc(mx, my, r, 0, Math.PI * 2);
    ctx.fill();

    var ph = p.moonPhase;
    var k = Math.cos(2 * Math.PI * ph); // 1 new, -1 full
    if (k > 0.985) return; // new moon, nothing lit
    ctx.save();
    ctx.translate(mx, my);
    if (ph > 0.5) ctx.scale(-1, 1); // waning: lit on the left
    ctx.beginPath();
    ctx.arc(0, 0, r, -Math.PI / 2, Math.PI / 2, false);
    ctx.ellipse(0, 0, r * Math.abs(k), r, 0, Math.PI / 2, -Math.PI / 2, k > 0);
    ctx.closePath();
    ctx.fillStyle = "rgba(238, 236, 226, " + (0.92 * a).toFixed(3) + ")";
    ctx.shadowColor = "rgba(220, 228, 245, 0.6)";
    ctx.shadowBlur = 12;
    ctx.fill();
    ctx.restore();
  }

  function drawMist(t, amount) {
    var top = horizon - 70, depth = 220;
    var g = ctx.createLinearGradient(0, top, 0, top + depth);
    g.addColorStop(0, "rgba(232, 222, 214, 0)");
    g.addColorStop(0.35, "rgba(232, 222, 214, " + (0.16 * amount).toFixed(3) + ")");
    g.addColorStop(0.5, "rgba(232, 222, 214, " + (0.3 * amount).toFixed(3) + ")");
    g.addColorStop(0.7, "rgba(232, 222, 214, " + (0.14 * amount).toFixed(3) + ")");
    g.addColorStop(1, "rgba(232, 222, 214, 0)");
    ctx.fillStyle = g;
    ctx.save();
    ctx.translate(Math.sin(t * 0.05) * 30, 0);
    ctx.fillRect(-40, top, W + 80, depth);
    ctx.restore();
  }

  function drawMotes(t, p) {
    var spread = W * 0.9;
    var lift = Math.min(160, H * 0.16);
    for (var i = 0; i < motes.length; i++) {
      var m = motes[i];
      var baseX = p.sunXpx + (m.x - 0.5) * spread;
      var baseY = horizon + 30 - m.y * lift;
      var y = baseY - ((t * m.speed) % 150);
      var x = baseX + Math.sin(t * 0.4 + m.drift) * 14;
      var near = 1 - Math.min(1, Math.abs(x - p.sunXpx) / (W * 0.45));
      var a = (0.25 + 0.5 * (0.5 + 0.5 * Math.sin(t * 1.6 + m.twinkle))) * near * p.pollen;
      if (a < 0.02) continue;
      ctx.fillStyle = "rgba(250, 222, 160, " + a.toFixed(3) + ")";
      ctx.beginPath();
      ctx.arc(x, y, m.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawFlies(t, amount) {
    for (var i = 0; i < flies.length; i++) {
      var f = flies[i];
      var x = f.x + Math.sin(t * f.s + f.ph) * f.ax;
      var y = f.y + Math.sin(t * f.s * 1.7 + f.ph * 2) * f.ay;
      var pulse = Math.pow(Math.max(0, Math.sin(t * f.blink + f.ph)), 6);
      var a = pulse * amount;
      if (a < 0.03) continue;
      var g = ctx.createRadialGradient(x, y, 0, x, y, 9);
      g.addColorStop(0, "rgba(222, 245, 160, " + a.toFixed(3) + ")");
      g.addColorStop(0.25, "rgba(200, 235, 120, " + (a * 0.45).toFixed(3) + ")");
      g.addColorStop(1, "rgba(200, 235, 120, 0)");
      ctx.fillStyle = g;
      ctx.fillRect(x - 9, y - 9, 18, 18);
    }
  }

  /* ---------- Running ---------- */

  function loop(now) {
    draw(now);
    frame = running ? requestAnimationFrame(loop) : 0;
  }

  function play() {
    if (still.matches || running || !onScreen || document.hidden) return;
    running = true;
    frame = requestAnimationFrame(loop);
  }

  function pause() {
    running = false;
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
  }

  function settle() {
    if (still.matches) { pause(); draw(0); } else { play(); }
  }

  // Pointer and touch. Touch keeps scrolling normal; we only read the position.
  function aim(clientX, clientY) {
    var r = canvas.getBoundingClientRect();
    pointer.tx = clientX - r.left;
    pointer.ty = clientY - r.top;
    if (pointer.x < -999) { pointer.x = pointer.tx; pointer.y = pointer.ty; }
    pointer.target = 1;
  }
  hero.addEventListener("pointermove", function (e) { aim(e.clientX, e.clientY); });
  hero.addEventListener("pointerdown", function (e) { aim(e.clientX, e.clientY); });
  hero.addEventListener("touchmove", function (e) {
    if (e.touches[0]) aim(e.touches[0].clientX, e.touches[0].clientY);
  }, { passive: true });
  ["pointerleave", "pointercancel", "touchend"].forEach(function (type) {
    hero.addEventListener(type, function () { pointer.target = 0; }, { passive: true });
  });

  // Only rebuild on real size changes. iOS fires resize as the toolbar slides.
  var lastW = 0, lastH = 0, resizeTimer = 0;
  function resized() {
    var r = canvas.getBoundingClientRect();
    if (Math.abs(r.width - lastW) < 2 && Math.abs(r.height - lastH) < 90) return;
    lastW = r.width; lastH = r.height;
    build();
  }
  window.addEventListener("resize", function () {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(resized, 140);
  });

  if ("IntersectionObserver" in window) {
    new IntersectionObserver(function (entries) {
      onScreen = entries[0].isIntersecting;
      if (onScreen) play(); else pause();
    }).observe(canvas);
  }

  document.addEventListener("visibilitychange", function () {
    if (document.hidden) pause(); else play();
  });

  if (still.addEventListener) still.addEventListener("change", settle);

  resized();
  GC.sky.onChange(paint);
  settle();
})();
