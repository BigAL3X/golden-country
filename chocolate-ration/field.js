/*
  Chocolate Ration background.
  One canvas behind the page. In the Party's rooms it draws a watching eye,
  engraved like a banknote. In the Bitcoin rooms the eye comes apart into a network.

  app.js tells it which room you are in (GC.field.room) and how far the eye has
  dissolved (GC.field.morph, 0 to 1). It draws nothing else and stores nothing.
*/
(function () {
  "use strict";
  var GC = (window.GC = window.GC || {});
  var canvas = document.getElementById("field");
  if (!canvas || !canvas.getContext) return;
  var ctx = canvas.getContext("2d");

  var still = GC.reducedMotion ? GC.reducedMotion() : false;
  var W = 0, H = 0, DPR = 1;
  var cx = 0, cy = 0, R = 0;
  var t0 = performance.now();
  var running = false;

  // How strongly the eye shows in each room, and in what ink.
  var ROOMS = {
    hero:       { eye: 1.0,  ink: [141, 149, 155] },
    plenty:     { eye: 0.24, ink: [141, 149, 155] },
    coral:      { eye: 0.0,  ink: [212, 171, 95] },
    unperson:   { eye: 0.55, ink: [226, 231, 234] },
    twoplustwo: { eye: 0.0,  ink: [212, 171, 95] },
    keys:       { eye: 0.0,  ink: [212, 171, 95] },
    close:      { eye: 0.0,  ink: [212, 171, 95] }
  };

  var state = { eye: 1, ink: [141, 149, 155], net: 0 };
  var F = (GC.field = { room: "hero", morph: 0, wake: wake });

  // Where the pupil looks. It follows the pointer, gently.
  var look = { x: 0, y: 0, tx: 0, ty: 0 };
  window.addEventListener("pointermove", function (e) {
    look.tx = (e.clientX / Math.max(W, 1) - 0.5) * 2;
    look.ty = (e.clientY / Math.max(H, 1) - 0.5) * 2;
    wake();
  }, { passive: true });

  // Particles: each has a home on the iris and a home in the network.
  var N = 150;
  var parts = [];
  function seed(i) { var x = Math.sin(i * 12.9898 + 78.233) * 43758.5453; return x - Math.floor(x); }
  for (var i = 0; i < N; i++) {
    parts.push({
      ring: 0.3 + 0.7 * seed(i),
      ang: seed(i + 500) * Math.PI * 2,
      nx: seed(i + 1000), ny: seed(i + 2000),
      drift: 0.3 + seed(i + 3000)
    });
  }

  function resize() {
    DPR = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth; H = window.innerHeight;
    canvas.width = Math.round(W * DPR); canvas.height = Math.round(H * DPR);
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    var wide = W >= 900;
    cx = wide ? W * 0.66 : W * 0.5;
    cy = wide ? H * 0.5 : H * 0.42;
    R = Math.min(wide ? W * 0.36 : W * 0.62, H * 0.62);
    wake();
  }

  function rgba(c, a) { return "rgba(" + c[0] + "," + c[1] + "," + c[2] + "," + a.toFixed(3) + ")"; }
  function mix(a, b, k) { return a + (b - a) * k; }

  // The almond outline of an eye, as a path. open = 1 is wide open, 0 is shut.
  function lid(path, w, h, open) {
    var hh = h * open;
    path.moveTo(cx - w, cy);
    path.bezierCurveTo(cx - w * 0.45, cy - hh * 1.32, cx + w * 0.45, cy - hh * 1.32, cx + w, cy);
    path.bezierCurveTo(cx + w * 0.45, cy + hh * 1.32, cx - w * 0.45, cy + hh * 1.32, cx - w, cy);
  }

  function blinkAt(time) {
    // A slow blink every eight seconds or so.
    var p = (time % 8200) / 8200;
    if (p > 0.965) { var b = (p - 0.965) / 0.035; return 1 - Math.sin(b * Math.PI) * 0.92; }
    return 1;
  }

  function drawEye(time, alpha) {
    if (alpha < 0.01) return;
    var ink = state.ink;
    var w = R * 1.08, h = R * 0.5;
    var open = still ? 1 : blinkAt(time);
    var spin = still ? 0 : time * 0.00004;

    // Engraved lids: a stack of fine lines, like the edge of a note.
    ctx.lineWidth = 0.7;
    for (var k = 0; k < 9; k++) {
      var s = 1 + k * 0.035;
      ctx.beginPath();
      lid(ctx, w * s, h * s, open);
      ctx.strokeStyle = rgba(ink, alpha * (0.32 - k * 0.03));
      ctx.stroke();
    }

    // Everything inside the eye is clipped to the lids.
    ctx.save();
    ctx.beginPath();
    lid(ctx, w, h, open);
    ctx.clip();

    var r = R * 0.43;
    var px = cx + look.x * r * 0.32;
    var py = cy + look.y * r * 0.18;

    // Guilloche iris: rings whose radius ripples, like the rosette on a banknote.
    var rings = 26, steps = 220;
    for (var j = 0; j < rings; j++) {
      var base = r * (0.34 + 0.66 * j / (rings - 1));
      var amp = r * 0.028 * (0.6 + 0.4 * Math.sin(j * 0.7));
      var petals = 18;
      var phase = spin * (j % 2 ? 1 : -1) * 6 + j * 0.31;
      ctx.beginPath();
      for (var s2 = 0; s2 <= steps; s2++) {
        var th = (s2 / steps) * Math.PI * 2;
        var rr = base + amp * Math.sin(petals * th + phase) + amp * 0.5 * Math.sin(5 * th - phase);
        var x = px + Math.cos(th) * rr, y = py + Math.sin(th) * rr;
        if (s2 === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = rgba(ink, alpha * (0.16 + 0.3 * (1 - j / rings)));
      ctx.lineWidth = 0.6;
      ctx.stroke();
    }

    // Radial hatching between the pupil and the rings.
    ctx.beginPath();
    for (var q = 0; q < 120; q++) {
      var a2 = (q / 120) * Math.PI * 2 + spin * 3;
      ctx.moveTo(px + Math.cos(a2) * r * 0.3, py + Math.sin(a2) * r * 0.3);
      ctx.lineTo(px + Math.cos(a2) * r * 0.46, py + Math.sin(a2) * r * 0.46);
    }
    ctx.strokeStyle = rgba(ink, alpha * 0.22);
    ctx.lineWidth = 0.5;
    ctx.stroke();

    // The pupil. Deep, with one cold highlight.
    var g = ctx.createRadialGradient(px, py, 0, px, py, r * 0.3);
    g.addColorStop(0, "rgba(3,4,5," + (alpha * 0.8).toFixed(3) + ")");
    g.addColorStop(1, "rgba(3,4,5," + (alpha * 0.45).toFixed(3) + ")");
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(px, py, r * 0.29, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = rgba(ink, alpha * 0.5);
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = rgba([255, 255, 255], alpha * 0.5);
    ctx.beginPath(); ctx.arc(px - r * 0.09, py - r * 0.09, r * 0.035, 0, Math.PI * 2); ctx.fill();

    ctx.restore();
  }

  function drawNet(time, k) {
    if (k < 0.01) return;
    var gold = [212, 171, 95];
    var r = R * 0.43;
    var drift = still ? 0 : time * 0.00006;
    var pts = [];
    for (var i = 0; i < N; i++) {
      var p = parts[i];
      // On the iris
      var ex = cx + Math.cos(p.ang) * r * p.ring;
      var ey = cy + Math.sin(p.ang) * r * p.ring;
      // Spread through the screen, slowly drifting
      var nx = (p.nx * 1.2 - 0.1) * W + Math.sin(drift * p.drift * 6 + i) * 18;
      var ny = (p.ny * 1.2 - 0.1) * H + Math.cos(drift * p.drift * 5 + i) * 18;
      var e = k * k * (3 - 2 * k); // smooth
      pts.push([mix(ex, nx, e), mix(ey, ny, e)]);
    }
    var reach = Math.min(W, H) * 0.16;
    ctx.lineWidth = 0.6;
    for (var a = 0; a < N; a++) {
      for (var b = a + 1; b < N; b++) {
        var dx = pts[a][0] - pts[b][0], dy = pts[a][1] - pts[b][1];
        var d = dx * dx + dy * dy;
        if (d < reach * reach) {
          var f = 1 - Math.sqrt(d) / reach;
          ctx.strokeStyle = rgba(gold, f * 0.22 * k);
          ctx.beginPath(); ctx.moveTo(pts[a][0], pts[a][1]); ctx.lineTo(pts[b][0], pts[b][1]); ctx.stroke();
        }
      }
    }
    for (var c = 0; c < N; c++) {
      ctx.fillStyle = rgba(gold, (0.35 + 0.45 * parts[c].drift / 1.3) * k);
      ctx.beginPath(); ctx.arc(pts[c][0], pts[c][1], 1.3, 0, Math.PI * 2); ctx.fill();
    }
  }

  function frame(now) {
    var target = ROOMS[F.room] || ROOMS.hero;
    var ease = still ? 1 : 0.05;

    // The eye fades by room, and is also eaten away by the morph into the network.
    var eyeTarget = target.eye * (1 - F.morph);
    state.eye = mix(state.eye, eyeTarget, ease);
    state.net = mix(state.net, F.morph, still ? 1 : 0.12);
    for (var i = 0; i < 3; i++) state.ink[i] = Math.round(mix(state.ink[i], target.ink[i], ease));

    look.x = mix(look.x, look.tx, 0.04);
    look.y = mix(look.y, look.ty, 0.04);
    if (still) { look.x = 0; look.y = 0; }

    var time = now - t0;
    ctx.clearRect(0, 0, W, H);
    drawEye(time, state.eye);
    drawNet(time, state.net);

    var settled = Math.abs(state.eye - eyeTarget) < 0.004 && Math.abs(state.net - F.morph) < 0.004;
    var idle = state.eye < 0.01 && state.net < 0.01;
    // The eye keeps living while it is visible. When still, or nothing is on screen, rest.
    if (!still && !document.hidden && !(idle && settled)) {
      requestAnimationFrame(frame);
    } else {
      running = false;
    }
  }

  function wake() {
    if (running) return;
    running = true;
    requestAnimationFrame(frame);
  }

  window.addEventListener("resize", resize);
  document.addEventListener("visibilitychange", function () { if (!document.hidden) wake(); });
  resize();
})();
