/*
  Telescreen: the iris.

  Draws your browser's fingerprint as an eye. Each signal grows one part of it:

    screen     the pupil, and the window of light reflected in it
    audio      the beaded ruff around the pupil
    timezone   the collarette, the wavy ring halfway out
    language   the radial fibres
    canvas     the crypts, small dark hollows
    fonts      the freckles
    hardware   the contraction furrows, faint arcs near the edge
    graphics   the dark limbal ring at the rim
    privacy    a fine dashed ring just outside
    prefs      the halo of light around the eye
    identity   the outer code ring: your whole fingerprint as 128 marks, and your Party number

  Everything is seeded from the signal itself, so the same browser always grows the same eye.
*/
(function () {
  "use strict";
  var T = window.Telescreen;
  var TAU = Math.PI * 2;

  function ease(t) { return 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 3); }

  T.Iris = function (canvas) {
    var ctx = canvas.getContext("2d");
    var layers = {};      // id -> { sig, born, data }
    var order = [];
    var identity = null, identityBorn = 0;
    var focus = null;
    var hue = 40;
    var W = 0, dpr = 1, R = 0, cx = 0, cy = 0;
    var look = { x: 0, y: 0, tx: 0, ty: 0, near: 0, tnear: 0 };
    var saccade = { x: 0, y: 0, next: 0 };
    var frame = 0, alive = true;
    var still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    var start = performance.now();
    var pupilBase = 0.27;

    function size() {
      var r = canvas.getBoundingClientRect();
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = r.width;
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(W * dpr);
      R = W * 0.36;
      cx = W / 2; cy = W / 2;
    }

    function gold(a, light) {
      var l = light == null ? 62 : light;
      return "hsla(" + hue.toFixed(1) + ", 62%, " + l + "%, " + a.toFixed(3) + ")";
    }

    /* ---------- Geometry for each layer, built once when the signal arrives ---------- */

    var build = {
      agent: function (sig) {
        hue = 30 + (sig.hash[0] % 2000) / 2000 * 20; // amber to gold
        return {};
      },
      screen: function (sig) {
        var dpr = (sig.detail && sig.detail.dpr) || 1;
        pupilBase = Math.min(0.33, 0.23 + (dpr - 1) * 0.03);
        var rnd = T.rng(sig.hash);
        return { hx: -0.35 - rnd() * 0.2, hy: -0.42 - rnd() * 0.15, hw: 0.16 + rnd() * 0.06, hh: 0.11 + rnd() * 0.05 };
      },
      audio: function (sig) {
        var rnd = T.rng(sig.hash);
        var n = 60 + Math.floor(rnd() * 60), beads = [];
        for (var i = 0; i < n; i++) beads.push({ a: i / n * TAU + rnd() * 0.04, r: 0.012 + rnd() * 0.016, o: rnd() * 0.05 });
        return { beads: beads };
      },
      timezone: function (sig) {
        var rnd = T.rng(sig.hash);
        var off = sig.detail ? Math.abs(Math.round(sig.detail.offset / 60)) : 0;
        return { lobes: 9 + (off % 8) + Math.floor(rnd() * 3), amp: 0.018 + rnd() * 0.02, r: 0.5 + rnd() * 0.04, phase: rnd() * TAU };
      },
      language: function (sig) {
        var rnd = T.rng(sig.hash);
        var n = 150 + Math.floor(rnd() * 90), fibres = [];
        for (var i = 0; i < n; i++) {
          fibres.push({
            a: rnd() * TAU,
            r0: 0.02 + rnd() * 0.05,
            r1: 0.72 + rnd() * 0.24,
            bend: (rnd() - 0.5) * 0.18,
            wave: rnd() * 4,
            light: 50 + rnd() * 30,
            alpha: 0.18 + rnd() * 0.45,
            w: 0.4 + rnd() * 0.9
          });
        }
        return { fibres: fibres };
      },
      canvas: function (sig) {
        var rnd = T.rng(sig.hash);
        var n = sig.status === "blocked" ? 4 : 9 + Math.floor(rnd() * 12), crypts = [];
        for (var i = 0; i < n; i++) crypts.push({ a: rnd() * TAU, r: 0.56 + rnd() * 0.3, len: 0.05 + rnd() * 0.07, wid: 0.018 + rnd() * 0.022 });
        return { crypts: crypts };
      },
      fonts: function (sig) {
        var rnd = T.rng(sig.hash);
        var count = 4 + Math.round(((sig.detail && sig.detail.found.length) || 0) * 0.9), dots = [];
        for (var i = 0; i < count; i++) dots.push({ a: rnd() * TAU, r: 0.48 + rnd() * 0.42, s: 0.008 + rnd() * 0.018, l: 30 + rnd() * 25 });
        return { dots: dots };
      },
      hardware: function (sig) {
        var rnd = T.rng(sig.hash);
        var cores = (sig.detail && sig.detail.cores) || 4;
        var n = Math.max(3, Math.min(12, cores)), arcs = [];
        for (var i = 0; i < n; i++) arcs.push({ r: 0.74 + i / n * 0.18 + rnd() * 0.01, a0: rnd() * TAU, span: 0.4 + rnd() * 2.2 });
        return { arcs: arcs };
      },
      graphics: function (sig) {
        var rnd = T.rng(sig.hash);
        return { width: 0.05 + rnd() * 0.05, ticks: 90 + Math.floor(rnd() * 120), seed: sig.hash };
      },
      privacy: function (sig) {
        var on = sig.detail && (sig.detail.dnt || sig.detail.gpc);
        return { dash: on ? 0.012 : 0.03 };
      },
      prefs: function (sig) {
        var dark = sig.detail && sig.detail.prefs.indexOf("dark mode") > -1;
        return { cool: dark };
      }
    };

    /* ---------- Drawing ---------- */

    function sweep(t, draw) {
      // Reveal a layer clockwise from the top, like a hand on a dial.
      if (t >= 1) return draw();
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, R * 1.6, -Math.PI / 2, -Math.PI / 2 + TAU * ease(t));
      ctx.closePath();
      ctx.clip();
      draw();
      ctx.restore();
    }

    function alphaFor(id) {
      return focus && focus !== id ? 0.4 : 1;
    }

    var draw = {
      prefs: function (d, a) {
        var g = ctx.createRadialGradient(0, 0, R * 0.9, 0, 0, R * 1.5);
        var col = d.cool ? "160, 175, 210" : "240, 200, 130";
        g.addColorStop(0, "rgba(" + col + ", " + (0.12 * a).toFixed(3) + ")");
        g.addColorStop(1, "rgba(" + col + ", 0)");
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(0, 0, R * 1.5, 0, TAU); ctx.fill();
      },
      agent: function (d, a) {
        // The stroma: the warm body of the iris.
        var g = ctx.createRadialGradient(0, 0, R * 0.2, 0, 0, R);
        g.addColorStop(0, gold(0.55 * a, 46));
        g.addColorStop(0.45, gold(0.28 * a, 34));
        g.addColorStop(0.85, gold(0.16 * a, 20));
        g.addColorStop(1, gold(0.05 * a, 12));
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.fill();
      },
      language: function (d, a) {
        ctx.lineCap = "round";
        for (var i = 0; i < d.fibres.length; i++) {
          var f = d.fibres[i];
          var r0 = R * (pupilNow() + f.r0), r1 = R * f.r1;
          var ca = Math.cos(f.a), sa = Math.sin(f.a);
          var mid = (r0 + r1) / 2;
          var ba = f.a + f.bend;
          ctx.strokeStyle = gold(f.alpha * a, f.light);
          ctx.lineWidth = f.w;
          ctx.beginPath();
          ctx.moveTo(ca * r0, sa * r0);
          ctx.quadraticCurveTo(Math.cos(ba) * mid, Math.sin(ba) * mid, Math.cos(f.a + f.bend * 0.5) * r1, Math.sin(f.a + f.bend * 0.5) * r1);
          ctx.stroke();
        }
      },
      hardware: function (d, a) {
        for (var i = 0; i < d.arcs.length; i++) {
          var c = d.arcs[i];
          ctx.strokeStyle = gold(0.22 * a, 70);
          ctx.lineWidth = 0.8;
          ctx.beginPath();
          ctx.arc(0, 0, R * c.r, c.a0, c.a0 + c.span);
          ctx.stroke();
        }
      },
      canvas: function (d, a) {
        for (var i = 0; i < d.crypts.length; i++) {
          var c = d.crypts[i];
          ctx.save();
          ctx.rotate(c.a);
          ctx.translate(R * c.r, 0);
          ctx.beginPath();
          ctx.ellipse(0, 0, R * c.len, R * c.wid, 0, 0, TAU);
          ctx.fillStyle = "rgba(8, 6, 4, " + (0.75 * a).toFixed(3) + ")";
          ctx.fill();
          ctx.strokeStyle = gold(0.55 * a, 70);
          ctx.lineWidth = 0.7;
          ctx.stroke();
          ctx.restore();
        }
      },
      fonts: function (d, a) {
        for (var i = 0; i < d.dots.length; i++) {
          var p = d.dots[i];
          ctx.fillStyle = "hsla(" + (hue - 14).toFixed(1) + ", 55%, " + p.l + "%, " + (0.85 * a).toFixed(3) + ")";
          ctx.beginPath();
          ctx.arc(Math.cos(p.a) * R * p.r, Math.sin(p.a) * R * p.r, R * p.s, 0, TAU);
          ctx.fill();
        }
      },
      timezone: function (d, a) {
        ctx.beginPath();
        for (var i = 0; i <= 240; i++) {
          var t = i / 240 * TAU;
          var r = R * (d.r + Math.sin(t * d.lobes + d.phase) * d.amp + Math.sin(t * d.lobes * 2.3) * d.amp * 0.3);
          if (i === 0) ctx.moveTo(Math.cos(t) * r, Math.sin(t) * r); else ctx.lineTo(Math.cos(t) * r, Math.sin(t) * r);
        }
        ctx.closePath();
        ctx.strokeStyle = gold(0.9 * a, 76);
        ctx.lineWidth = 1.6;
        ctx.shadowColor = gold(0.7 * a, 70);
        ctx.shadowBlur = 10;
        ctx.stroke();
        ctx.shadowBlur = 0;
      },
      audio: function (d, a) {
        var pr = pupilNow();
        for (var i = 0; i < d.beads.length; i++) {
          var b = d.beads[i];
          var r = R * (pr + 0.025 + b.o);
          ctx.fillStyle = gold(0.7 * a, 72);
          ctx.beginPath();
          ctx.arc(Math.cos(b.a) * r, Math.sin(b.a) * r, R * b.r * 0.5, 0, TAU);
          ctx.fill();
        }
      },
      graphics: function (d, a) {
        var w = R * d.width;
        var g = ctx.createRadialGradient(0, 0, R - w * 1.6, 0, 0, R);
        g.addColorStop(0, "rgba(6, 5, 3, 0)");
        g.addColorStop(1, "rgba(6, 5, 3, " + (0.9 * a).toFixed(3) + ")");
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.arc(0, 0, R - w * 1.6, 0, TAU, true); ctx.fill();
        var rnd = T.rng(d.seed);
        ctx.strokeStyle = gold(0.35 * a, 60);
        ctx.lineWidth = 0.6;
        ctx.beginPath();
        for (var i = 0; i < d.ticks; i++) {
          var t = i / d.ticks * TAU, l = w * (0.3 + rnd() * 0.7);
          ctx.moveTo(Math.cos(t) * (R - l), Math.sin(t) * (R - l));
          ctx.lineTo(Math.cos(t) * R, Math.sin(t) * R);
        }
        ctx.stroke();
        ctx.strokeStyle = gold(0.8 * a, 74);
        ctx.lineWidth = 1;
        ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.stroke();
      },
      privacy: function (d, a) {
        ctx.save();
        ctx.setLineDash([R * d.dash, R * d.dash * 1.4]);
        ctx.strokeStyle = gold(0.4 * a, 70);
        ctx.lineWidth = 0.8;
        ctx.beginPath(); ctx.arc(0, 0, R * 1.05, 0, TAU); ctx.stroke();
        ctx.restore();
      },
      screen: function (d, a) {
        var pr = R * pupilNow();
        var g = ctx.createRadialGradient(0, 0, pr * 0.6, 0, 0, pr * 1.08);
        g.addColorStop(0, "rgba(2, 2, 2, " + a.toFixed(3) + ")");
        g.addColorStop(0.9, "rgba(4, 3, 2, " + a.toFixed(3) + ")");
        g.addColorStop(1, "rgba(4, 3, 2, 0)");
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(0, 0, pr * 1.08, 0, TAU); ctx.fill();
        // The reflection: a small window of light. A screen, seen in the eye.
        ctx.save();
        ctx.translate(pr * d.hx, pr * d.hy);
        ctx.rotate(-0.12);
        var w = pr * d.hw * 2, h = pr * d.hh * 2;
        ctx.fillStyle = "rgba(235, 240, 245, " + (0.55 * a).toFixed(3) + ")";
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(-w / 2, -h / 2, w, h, pr * 0.03); else ctx.rect(-w / 2, -h / 2, w, h);
        ctx.fill();
        ctx.restore();
        ctx.fillStyle = "rgba(235, 240, 245, " + (0.35 * a).toFixed(3) + ")";
        ctx.beginPath(); ctx.arc(pr * 0.42, pr * 0.38, pr * 0.05, 0, TAU); ctx.fill();
      }
    };

    var DRAW_ORDER = ["prefs", "agent", "language", "hardware", "canvas", "fonts", "timezone", "audio", "graphics", "privacy", "screen"];

    function drawIdentity(t, a) {
      var h = identity.hash;
      var r0 = R * 1.12, n = 128;
      ctx.save();
      ctx.strokeStyle = gold(0.8 * a, 70);
      ctx.lineWidth = Math.max(1, R * 0.006);
      ctx.beginPath();
      var shown = Math.floor(n * ease(t));
      for (var i = 0; i < shown; i++) {
        var bit = (h[i >> 5] >>> (i & 31)) & 1;
        var ang = -Math.PI / 2 + i / n * TAU;
        var len = R * (bit ? 0.07 : 0.03);
        ctx.moveTo(Math.cos(ang) * r0, Math.sin(ang) * r0);
        ctx.lineTo(Math.cos(ang) * (r0 + len), Math.sin(ang) * (r0 + len));
      }
      ctx.stroke();
      ctx.restore();

      // The Party number, set around the eye.
      if (t > 0.6) {
        var ta = Math.min(1, (t - 0.6) / 0.4) * a;
        var text = (identity.label + "   \u00B7   TELESCREEN   \u00B7   GOLDEN COUNTRY   \u00B7   ").toUpperCase();
        var rt = R * 1.27;
        var fs = Math.max(8, R * 0.05);
        ctx.font = "500 " + fs + "px 'IBM Plex Mono', ui-monospace, monospace";
        ctx.fillStyle = gold(0.75 * ta, 70);
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        // Even spacing, the string repeated until it closes the circle.
        var base = (fs * 0.78) / rt;
        var reps = Math.max(1, Math.round(TAU / (base * text.length)));
        var count = reps * text.length;
        var step = TAU / count;
        for (var j = 0; j < count; j++) {
          var ch = text[j % text.length];
          ctx.save();
          ctx.rotate(-Math.PI / 2 + j * step + Math.PI / 2);
          ctx.fillText(ch, 0, -rt);
          ctx.restore();
        }
      }
    }

    function pupilNow() {
      var t = (performance.now() - start) / 1000;
      var breathe = still ? 0 : Math.sin(t * 0.9) * 0.008 + Math.sin(t * 0.37) * 0.006;
      return pupilBase + breathe + look.near * 0.05;
    }

    function render(now) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, W);

      // The eye follows your pointer, and glances about on its own.
      if (!still && now > saccade.next) {
        saccade.x = (Math.random() - 0.5) * 0.04;
        saccade.y = (Math.random() - 0.5) * 0.03;
        saccade.next = now + 1400 + Math.random() * 2600;
      }
      look.x += ((look.tx + saccade.x) - look.x) * 0.08;
      look.y += ((look.ty + saccade.y) - look.y) * 0.08;
      look.near += (look.tnear - look.near) * 0.05;

      ctx.translate(cx + look.x * R, cy + look.y * R);

      // Before anything is read: an empty socket, waiting.
      if (!order.length) {
        ctx.strokeStyle = "rgba(185, 193, 198, 0.18)";
        ctx.lineWidth = 1;
        ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.stroke();
        ctx.beginPath(); ctx.arc(0, 0, R * pupilNow(), 0, TAU); ctx.stroke();
      }

      for (var i = 0; i < DRAW_ORDER.length; i++) {
        var id = DRAW_ORDER[i], L = layers[id];
        if (!L) continue;
        var t = still ? 1 : (now - L.born) / 1100;
        var a = alphaFor(id) * Math.min(1, 0.25 + ease(t));
        (function (L, a, id) {
          sweep(t, function () { draw[id](L.data, a); });
        })(L, a, id);
      }

      if (identity) drawIdentity(still ? 1 : (now - identityBorn) / 1600, focus && focus !== "identity" ? 0.4 : 1);
    }

    function loop(now) {
      render(now);
      frame = alive ? requestAnimationFrame(loop) : 0;
    }

    /* ---------- Hit testing: which part of the eye did you touch? ---------- */

    function hitTest(px, py) {
      var x = (px - cx - look.x * R) / R, y = (py - cy - look.y * R) / R;
      var r = Math.sqrt(x * x + y * y), ang = Math.atan2(y, x);
      function near(list, rad, tol) {
        for (var i = 0; i < list.length; i++) {
          var p = list[i], dx = Math.cos(p.a) * p.r - x, dy = Math.sin(p.a) * p.r - y;
          if (dx * dx + dy * dy < tol * tol) return true;
        }
        return false;
      }
      var pick = null;
      if (r > 1.45) pick = null;
      else if (r > 1.09) pick = identity ? "identity" : null;
      else if (r > 1.0) pick = layers.privacy ? "privacy" : null;
      else if (r > 0.9) pick = "graphics";
      else if (r < pupilNow()) pick = "screen";
      else if (r < pupilNow() + 0.09) pick = "audio";
      else if (layers.timezone && Math.abs(r - layers.timezone.data.r) < 0.045) pick = "timezone";
      else if (layers.canvas && near(layers.canvas.data.crypts, 0, 0.06)) pick = "canvas";
      else if (layers.fonts && near(layers.fonts.data.dots, 0, 0.04)) pick = "fonts";
      else if (r > 0.72) pick = "hardware";
      else pick = "language";
      if (pick && pick !== "identity" && !layers[pick]) pick = null;
      return pick;
    }

    /* ---------- Public ---------- */

    size();
    window.addEventListener("resize", size);
    frame = requestAnimationFrame(loop);

    document.addEventListener("visibilitychange", function () {
      if (document.hidden) { alive = false; cancelAnimationFrame(frame); }
      else if (!alive) { alive = true; frame = requestAnimationFrame(loop); }
    });

    return {
      add: function (sig) {
        if (!build[sig.id]) return;
        layers[sig.id] = { sig: sig, born: performance.now(), data: build[sig.id](sig) };
        order.push(sig.id);
      },
      seal: function (id) { identity = id; identityBorn = performance.now(); },
      reset: function () { layers = {}; order = []; identity = null; focus = null; pupilBase = 0.27; },
      focus: function (id) { focus = id; },
      hit: hitTest,
      lookAt: function (clientX, clientY) {
        var r = canvas.getBoundingClientRect();
        var dx = (clientX - (r.left + r.width / 2)) / r.width;
        var dy = (clientY - (r.top + r.height / 2)) / r.height;
        look.tx = Math.max(-0.08, Math.min(0.08, dx * 0.16));
        look.ty = Math.max(-0.08, Math.min(0.08, dy * 0.16));
        look.tnear = Math.max(0, 1 - Math.sqrt(dx * dx + dy * dy) * 2.2);
      },
      lookAway: function () { look.tx = 0; look.ty = 0; look.tnear = 0; },
      // A still copy of the eye, for the poster.
      paintTo: function (target, size) {
        var saved = [W, dpr, R, cx, cy, ctx, look.x, look.y, still];
        var c2 = target.getContext("2d");
        ctx = c2; W = size; dpr = 1; R = size * 0.36; cx = size / 2; cy = size / 2; look.x = 0; look.y = 0; still = true;
        render(performance.now() + 100000);
        ctx = saved[5]; W = saved[0]; dpr = saved[1]; R = saved[2]; cx = saved[3]; cy = saved[4]; look.x = saved[6]; look.y = saved[7]; still = saved[8];
      }
    };
  };
})();
