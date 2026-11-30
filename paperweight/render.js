/*
  Paperweight: the object.

  A glass dome on a plinth, with coral grown inside it from the key.
  Everything is decided by the 32-byte seed:
    palette        which of twelve sea colours the coral takes
    form           staghorn, fan or bush
    trunks         how many stems rise from the base
    branching      angles, lengths, splits and bends, at every fork
    bubbles        tiny air trapped in the glass
    base ring      the millefiori florets around the foot
  The coral is grown in three dimensions, so the dome can turn and show it from every side.
*/
(function () {
  "use strict";
  var P = window.Paperweight;
  var TAU = Math.PI * 2;

  var PALETTES = [
    { name: "coral", c: ["#ffc2b0", "#e8787c", "#8e3b46"], glass: [255, 214, 200] },
    { name: "amber", c: ["#ffdf9e", "#e8a33d", "#8a5a17"], glass: [255, 226, 170] },
    { name: "sea", c: ["#b6f0da", "#4fb3a0", "#1e5d57"], glass: [190, 240, 225] },
    { name: "violet", c: ["#e2c8ff", "#9a6fd6", "#4e2f7a"], glass: [225, 210, 255] },
    { name: "ivory", c: ["#fff6e2", "#e2cfa3", "#8a7550"], glass: [250, 240, 220] },
    { name: "crimson", c: ["#ff9c90", "#d23b3b", "#6e1414"], glass: [255, 200, 195] },
    { name: "teal", c: ["#aef4f2", "#2bb3c0", "#0f5560"], glass: [190, 240, 245] },
    { name: "gold", c: ["#fbe6ad", "#d4ab5f", "#7a5a1c"], glass: [250, 230, 185] },
    { name: "cobalt", c: ["#bcd1ff", "#4a78dc", "#1b3477"], glass: [200, 215, 255] },
    { name: "rose", c: ["#ffd9e6", "#e07aa0", "#7d3352"], glass: [255, 215, 230] },
    { name: "moss", c: ["#dcecac", "#8fb04a", "#41561c"], glass: [220, 240, 200] },
    { name: "ember", c: ["#ffcfa8", "#e46f2a", "#7a2e0c"], glass: [255, 215, 190] }
  ];
  var FORMS = [
    { name: "staghorn", depth: 4, split: [2, 3], spread: 0.55, decay: 0.78, width: 0.07, trunks: [1, 3], planar: 0 },
    { name: "fan", depth: 6, split: [2, 2], spread: 0.62, decay: 0.78, width: 0.04, trunks: [1, 2], planar: 0.92 },
    { name: "bush", depth: 5, split: [2, 4], spread: 0.7, decay: 0.7, width: 0.05, trunks: [2, 4], planar: 0.2 }
  ];

  function hexRgb(h) { return [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]; }
  function mix(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
  function rgba(c, a) { return "rgba(" + (c[0] | 0) + "," + (c[1] | 0) + "," + (c[2] | 0) + "," + a.toFixed(3) + ")"; }

  // Seeded random from the 32-byte seed (xorshift128).
  function rng(seed) {
    var dv = new DataView(seed.buffer, seed.byteOffset, 32);
    var x = dv.getUint32(4) || 1, y = dv.getUint32(8) || 2, z = dv.getUint32(12) || 3, w = dv.getUint32(16) || 4;
    return function () {
      var t = x ^ (x << 11);
      x = y; y = z; z = w;
      w = (w ^ (w >>> 19) ^ (t ^ (t >>> 8))) >>> 0;
      return w / 4294967296;
    };
  }

  function norm(v) { var l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; }

  // Turn a direction by an angle, around a random axis at right angles to it.
  function tilt(d, angle, rnd, planar) {
    var any = Math.abs(d[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
    var u = norm([d[1] * any[2] - d[2] * any[1], d[2] * any[0] - d[0] * any[2], d[0] * any[1] - d[1] * any[0]]);
    var v = [d[1] * u[2] - d[2] * u[1], d[2] * u[0] - d[0] * u[2], d[0] * u[1] - d[1] * u[0]];
    var phi = rnd() * TAU;
    var axis = [u[0] * Math.cos(phi) + v[0] * Math.sin(phi), u[1] * Math.cos(phi) + v[1] * Math.sin(phi), u[2] * Math.cos(phi) + v[2] * Math.sin(phi)];
    var c = Math.cos(angle), s = Math.sin(angle);
    var out = [d[0] * c + axis[0] * s, d[1] * c + axis[1] * s, d[2] * c + axis[2] * s];
    out[2] *= (1 - planar);
    out[1] = Math.max(out[1], 0.05); // coral grows up, towards the light
    return norm(out);
  }

  P.model = function (seed) {
    var rnd = rng(seed);
    var pal = PALETTES[seed[4] % PALETTES.length];
    var form = FORMS[seed[5] % FORMS.length];
    var segs = [], tips = [];

    function grow(p, d, len, w, depth) {
      var cur = p, dir = d, steps = 3;
      for (var s = 0; s < steps; s++) {
        dir = tilt(dir, (rnd() - 0.5) * 0.35, rnd, form.planar);
        var next = [cur[0] + dir[0] * len / steps, cur[1] + dir[1] * len / steps, cur[2] + dir[2] * len / steps];
        segs.push({ a: cur, b: next, w: w * (1 - s / steps * 0.2), level: form.depth - depth });
        cur = next;
      }
      if (depth <= 0) { tips.push({ p: cur, w: w }); return; }
      var n = form.split[0] + Math.floor(rnd() * (form.split[1] - form.split[0] + 1));
      for (var i = 0; i < n; i++) {
        grow(cur, tilt(dir, form.spread * (0.6 + rnd() * 0.8), rnd, form.planar), len * form.decay * (0.8 + rnd() * 0.4), w * 0.7, depth - 1);
      }
    }

    var trunks = form.trunks[0] + Math.floor(rnd() * (form.trunks[1] - form.trunks[0] + 1));
    for (var t = 0; t < trunks; t++) {
      var a = rnd() * TAU, r = trunks > 1 ? 0.12 + rnd() * 0.12 : 0;
      grow([Math.cos(a) * r, 0, Math.sin(a) * r], tilt([0, 1, 0], rnd() * 0.3, rnd, form.planar), 0.32 + rnd() * 0.1, form.width * (0.8 + rnd() * 0.4), form.depth);
    }

    // Fit the coral inside the dome.
    var maxR = 0, maxY = 0;
    segs.forEach(function (s) {
      [s.a, s.b].forEach(function (q) {
        maxR = Math.max(maxR, Math.hypot(q[0], q[2]));
        maxY = Math.max(maxY, q[1]);
      });
    });
    var k = Math.min(0.74 / (maxR || 1), 0.9 / (maxY || 1));
    function fit(q) { return [q[0] * k, q[1] * k + 0.03, q[2] * k]; }
    segs.forEach(function (s) { s.a = fit(s.a); s.b = fit(s.b); s.w *= Math.min(1.2, k); });
    tips.forEach(function (tp) { tp.p = fit(tp.p); });

    var bubbles = [];
    var nb = 4 + (seed[6] % 14);
    for (var i = 0; i < nb; i++) {
      var ba = rnd() * TAU, br = Math.sqrt(rnd()) * 0.7, by = 0.08 + rnd() * 0.8;
      if (Math.hypot(br, by - 0.25) > 0.9) continue;
      bubbles.push({ p: [Math.cos(ba) * br, by, Math.sin(ba) * br], r: 0.008 + rnd() * 0.025 });
    }

    var florets = 10 + (seed[7] % 14);
    var floretHue = seed[8] % 2;

    return {
      seed: seed, palette: pal, form: form, segs: segs, tips: tips, bubbles: bubbles,
      florets: florets, floretAlt: floretHue,
      // Fans are flat, so they start facing you. Everything else starts at its own angle.
      spin: form.planar > 0.5 ? ((seed[9] / 255) - 0.5) * 0.7 : (seed[9] / 255) * TAU,
      c: pal.c.map(hexRgb)
    };
  };

  // An empty dome, for before anything is pasted.
  P.emptyModel = function () {
    var m = P.model(P.sha256(P.utf8("golden country")));
    m.segs = []; m.tips = [];
    m.c = [[214, 196, 160], [140, 128, 104], [60, 54, 44]];
    m.palette = { name: "clear", glass: [230, 225, 215] };
    return m;
  };

  P.PALETTE_NAMES = PALETTES.map(function (p) { return p.name; });

  /*
    Draw a model.
      ctx, size     canvas context and square size in CSS pixels
      angle         rotation of the coral, in radians
      opts.plinth   draw the plinth and shadow (default true)
  */
  P.draw = function (ctx, size, m, angle, opts) {
    opts = opts || {};
    var S = size * 0.36;              // dome radius
    var cx = size / 2;
    var baseY = size * 0.62;          // where the dome meets the plinth
    var pitch = 0.32;                 // we look down on it slightly
    var cosP = Math.cos(pitch), sinP = Math.sin(pitch);
    var domeCY = baseY - 0.25 * S;
    var footR = Math.sqrt(1 - 0.0625) * S;
    var footRy = footR * sinP;
    var light = m.c[0], mid = m.c[1], dark = m.c[2];

    function project(q) {
      var x = q[0] * Math.cos(angle) + q[2] * Math.sin(angle);
      var z = -q[0] * Math.sin(angle) + q[2] * Math.cos(angle);
      var y = q[1] * cosP - z * sinP;
      var zz = q[1] * sinP + z * cosP;
      return [cx + x * S, baseY - y * S, zz];
    }

    // Plinth: a round stone drum, lit from above.
    if (opts.plinth !== false) {
      var pr = S * 1.35, pry = pr * sinP, ph = S * 0.28;
      var side = ctx.createLinearGradient(cx - pr, 0, cx + pr, 0);
      side.addColorStop(0, "#0b0a08"); side.addColorStop(0.45, "#1d1912"); side.addColorStop(1, "#090806");
      ctx.fillStyle = side;
      ctx.beginPath();
      ctx.ellipse(cx, baseY + ph, pr, pry, 0, 0, Math.PI);
      ctx.lineTo(cx - pr, baseY);
      ctx.ellipse(cx, baseY, pr, pry, 0, Math.PI, 0, true);
      ctx.closePath();
      ctx.fill();
      var top = ctx.createRadialGradient(cx, baseY - pry * 0.4, 0, cx, baseY, pr);
      top.addColorStop(0, "#2a241a"); top.addColorStop(1, "#14110c");
      ctx.fillStyle = top;
      ctx.beginPath(); ctx.ellipse(cx, baseY, pr, pry, 0, 0, TAU); ctx.fill();
      ctx.strokeStyle = "rgba(237, 228, 208, 0.08)";
      ctx.lineWidth = 1;
      ctx.stroke();

      // Shadow, and the coloured light the glass focuses onto the stone.
      var sh = ctx.createRadialGradient(cx, baseY, footR * 0.2, cx, baseY, footR * 1.15);
      sh.addColorStop(0, "rgba(0,0,0,0.55)"); sh.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = sh;
      ctx.beginPath(); ctx.ellipse(cx, baseY + footRy * 0.15, footR * 1.15, footRy * 1.2, 0, 0, TAU); ctx.fill();
      var ca = ctx.createRadialGradient(cx + S * 0.15, baseY + footRy * 0.75, 0, cx + S * 0.15, baseY + footRy * 0.75, S * 0.6);
      ca.addColorStop(0, rgba(light, 0.35)); ca.addColorStop(1, rgba(light, 0));
      ctx.fillStyle = ca;
      ctx.beginPath(); ctx.ellipse(cx + S * 0.15, baseY + footRy * 0.75, S * 0.6, S * 0.6 * sinP, 0, 0, TAU); ctx.fill();
    }

    // The dome outline, used as a clip for everything inside the glass.
    var dy = 0.25 * S;
    var aR = Math.atan2(dy, footR), aL = Math.atan2(dy, -footR);
    function domePath() {
      ctx.beginPath();
      ctx.arc(cx, domeCY, S, aR, aL, true);
      ctx.ellipse(cx, baseY, footR, footRy, 0, Math.PI, 0, true);
      ctx.closePath();
    }

    ctx.save();
    domePath();
    ctx.clip();

    // The body of the glass, faintly tinted.
    var body = ctx.createRadialGradient(cx - S * 0.2, domeCY - S * 0.3, S * 0.1, cx, domeCY, S * 1.05);
    body.addColorStop(0, rgba(m.palette.glass, 0.10));
    body.addColorStop(0.7, rgba(mix(m.palette.glass, [20, 18, 14], 0.6), 0.10));
    body.addColorStop(1, "rgba(5,5,5,0.55)");
    ctx.fillStyle = body;
    ctx.fillRect(cx - S * 1.2, domeCY - S * 1.2, S * 2.4, S * 2.4);

    // The base inside the glass: a dark bed with a ring of florets.
    var bed = ctx.createRadialGradient(cx, baseY - footRy * 0.3, 0, cx, baseY, footR);
    bed.addColorStop(0, rgba(mix(dark, [10, 8, 6], 0.55), 0.95));
    bed.addColorStop(1, rgba(mix(dark, [6, 5, 4], 0.85), 0.95));
    ctx.fillStyle = bed;
    ctx.beginPath(); ctx.ellipse(cx, baseY, footR * 0.98, footRy * 0.98, 0, 0, TAU); ctx.fill();
    var fl = [];
    for (var f = 0; f < m.florets; f++) {
      var fa = f / m.florets * TAU + angle;
      var fp = project([Math.cos(fa) * 0.8, 0.012, Math.sin(fa) * 0.8]);
      fl.push(fp);
    }
    fl.sort(function (a, b) { return a[2] - b[2]; });
    fl.forEach(function (fp, i) {
      var r = S * 0.045 * (0.75 + 0.25 * (fp[2] + 1));
      ctx.fillStyle = rgba(i % 2 === m.floretAlt ? light : mid, 0.85);
      ctx.beginPath(); ctx.ellipse(fp[0], fp[1], r, r * sinP * 1.4, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = rgba(dark, 0.9);
      ctx.beginPath(); ctx.ellipse(fp[0], fp[1], r * 0.35, r * 0.35 * sinP * 1.4, 0, 0, TAU); ctx.fill();
    });

    // Coral and bubbles, back to front.
    var items = [];
    var grow = opts.grow == null ? 1 : opts.grow;
    var reach = grow * (m.form.depth + 1);
    m.segs.forEach(function (s) {
      if (s.level > reach) return;
      var A = project(s.a), B = project(s.b);
      items.push({ z: (A[2] + B[2]) / 2, seg: true, A: A, B: B, w: s.w, level: s.level });
    });
    if (grow >= 1) m.tips.forEach(function (t) { var T = project(t.p); items.push({ z: T[2], tip: true, T: T, w: t.w }); });
    m.bubbles.forEach(function (b) { var Q = project(b.p); items.push({ z: Q[2], bub: true, Q: Q, r: b.r }); });
    items.sort(function (a, b) { return a.z - b.z; });

    ctx.lineCap = "round";
    var depthMax = m.form.depth + 1;
    items.forEach(function (it) {
      var front = Math.max(0, Math.min(1, (it.z + 0.8) / 1.6)); // 0 far, 1 near
      if (it.seg) {
        var lv = it.level / depthMax;
        var col = mix(mix(dark, mid, Math.min(1, lv * 1.4)), light, Math.max(0, lv - 0.5) * 0.9);
        col = mix(col, [12, 10, 8], (1 - front) * 0.45);
        ctx.strokeStyle = rgba(col, 1);
        ctx.lineWidth = Math.max(0.6, it.w * S);
        ctx.beginPath(); ctx.moveTo(it.A[0], it.A[1]); ctx.lineTo(it.B[0], it.B[1]); ctx.stroke();
      } else if (it.tip) {
        var tc = mix(light, [255, 255, 255], 0.25 * front);
        ctx.fillStyle = rgba(tc, 0.95);
        ctx.beginPath(); ctx.arc(it.T[0], it.T[1], Math.max(1, it.w * S * 0.75), 0, TAU); ctx.fill();
      } else {
        var r = Math.max(1, it.r * S);
        ctx.strokeStyle = "rgba(255,255,255," + (0.25 + front * 0.35).toFixed(3) + ")";
        ctx.lineWidth = Math.max(0.6, r * 0.25);
        ctx.beginPath(); ctx.arc(it.Q[0], it.Q[1], r, 0, TAU); ctx.stroke();
        ctx.fillStyle = "rgba(255,255,255," + (0.5 * front).toFixed(3) + ")";
        ctx.beginPath(); ctx.arc(it.Q[0] - r * 0.35, it.Q[1] - r * 0.35, r * 0.25, 0, TAU); ctx.fill();
      }
    });

    // Glass: darker at the rim, where light travels through more of it.
    var rim = ctx.createRadialGradient(cx, domeCY, S * 0.62, cx, domeCY, S);
    rim.addColorStop(0, "rgba(0,0,0,0)");
    rim.addColorStop(0.8, rgba(mix(m.palette.glass, [0, 0, 0], 0.8), 0.25));
    rim.addColorStop(1, "rgba(0,0,0,0.6)");
    ctx.fillStyle = rim;
    ctx.fillRect(cx - S * 1.2, domeCY - S * 1.2, S * 2.4, S * 2.4);

    // The room's window, reflected in the curve of the glass.
    ctx.save();
    ctx.translate(cx - S * 0.42, domeCY - S * 0.48);
    ctx.rotate(-0.5);
    ctx.scale(1, 0.36);
    var win = ctx.createRadialGradient(0, -S * 0.05, 0, 0, 0, S * 0.27);
    win.addColorStop(0, "rgba(255,255,255,0.42)");
    win.addColorStop(0.6, "rgba(255,255,255,0.14)");
    win.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = win;
    ctx.beginPath();
    ctx.arc(0, 0, S * 0.27, 0, TAU);
    ctx.fill();
    ctx.restore();
    ctx.restore();

    // A thin bright edge on the right, and the faint outline of the dome.
    ctx.save();
    ctx.strokeStyle = "rgba(255,255,255,0.35)";
    ctx.lineWidth = Math.max(1, S * 0.012);
    ctx.beginPath(); ctx.arc(cx, domeCY, S * 0.94, -0.9, 0.05); ctx.stroke();
    ctx.strokeStyle = "rgba(255,255,255,0.12)";
    ctx.lineWidth = 1;
    domePath();
    ctx.stroke();
    var glint = ctx.createRadialGradient(cx - S * 0.55, domeCY - S * 0.62, 0, cx - S * 0.55, domeCY - S * 0.62, S * 0.08);
    glint.addColorStop(0, "rgba(255,255,255,0.95)"); glint.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = glint;
    ctx.beginPath(); ctx.arc(cx - S * 0.55, domeCY - S * 0.62, S * 0.08, 0, TAU); ctx.fill();
    ctx.restore();
  };
})();
