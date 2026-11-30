/*
  Record: the seal.

  Every record gets a round seal drawn from its own fingerprint.
  Sixty-four rays, one for each character of the fingerprint, so two different files
  can never share a seal. Around the edge: whether Bitcoin has confirmed it, and which block.
  In the middle: the date.

  Drawn on a canvas, so it can be saved as a picture to put under an essay or a post.
*/
(function () {
  "use strict";
  var R = (window.Record = window.Record || {});
  var TAU = Math.PI * 2;
  var GOLD = "#d4ab5f", GOLD_HI = "#f0cf8c", PAPER = "#ede4d0", INK = "#0a0907";
  var MONTHS = "January February March April May June July August September October November December".split(" ");

  R.longDate = function (ms) {
    var d = new Date(ms);
    return d.getDate() + " " + MONTHS[d.getMonth()] + " " + d.getFullYear();
  };
  R.shortDate = function (ms) {
    var d = new Date(ms);
    return d.getDate() + " " + MONTHS[d.getMonth()].slice(0, 3) + " " + d.getFullYear();
  };
  R.clock = function (ms) {
    var d = new Date(ms);
    return String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0");
  };
  R.thousands = function (n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ","); };

  function arcText(ctx, text, cx, cy, r, centre, bottom, spacing) {
    ctx.save();
    var chars = text.split("");
    var widths = chars.map(function (c) { return ctx.measureText(c).width + spacing; });
    var total = widths.reduce(function (a, b) { return a + b; }, 0) - spacing;
    var angle = centre - (bottom ? -1 : 1) * total / r / 2;
    chars.forEach(function (c, i) {
      var w = widths[i];
      var a = angle + (bottom ? -1 : 1) * (w - spacing) / r / 2;
      ctx.save();
      ctx.translate(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
      ctx.rotate(a + (bottom ? -Math.PI / 2 : Math.PI / 2));
      ctx.fillText(c, 0, 0);
      ctx.restore();
      angle += (bottom ? -1 : 1) * w / r;
    });
    ctx.restore();
  }

  /*
    draw(ctx, size, s)
      s.fingerprint   64 hex characters
      s.height        Bitcoin block height, or null while pending
      s.time          ms for the date shown in the middle
      s.progress      0 to 1, for drawing the rays in
  */
  R.drawSeal = function (ctx, size, s) {
    var cx = size / 2, cy = size / 2, S = size / 2;
    var p = s.progress == null ? 1 : s.progress;
    var confirmed = s.height != null;
    ctx.clearRect(0, 0, size, size);

    // The disc.
    var g = ctx.createRadialGradient(cx - S * 0.3, cy - S * 0.35, S * 0.1, cx, cy, S);
    g.addColorStop(0, "#1d1810");
    g.addColorStop(1, "#0b0906");
    ctx.beginPath();
    ctx.arc(cx, cy, S * 0.97, 0, TAU);
    ctx.fillStyle = g;
    ctx.fill();

    // The rim.
    ctx.lineWidth = Math.max(1, S * 0.012);
    ctx.strokeStyle = GOLD;
    ctx.beginPath(); ctx.arc(cx, cy, S * 0.95, 0, TAU); ctx.stroke();
    ctx.lineWidth = Math.max(0.75, S * 0.006);
    if (!confirmed) ctx.setLineDash([S * 0.02, S * 0.025]);
    ctx.beginPath(); ctx.arc(cx, cy, S * 0.72, 0, TAU); ctx.stroke();
    ctx.setLineDash([]);
    ctx.beginPath(); ctx.arc(cx, cy, S * 0.31, 0, TAU); ctx.stroke();

    // Words around the edge.
    ctx.fillStyle = GOLD;
    ctx.font = "500 " + (S * 0.075).toFixed(1) + 'px "IBM Plex Mono", ui-monospace, monospace';
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    arcText(ctx, "GOLDEN COUNTRY · RECORD", cx, cy, S * 0.835, -Math.PI / 2, false, S * 0.018);
    var lower = confirmed ? "BITCOIN BLOCK " + R.thousands(s.height) : "AWAITING BITCOIN";
    ctx.fillStyle = confirmed ? GOLD_HI : "rgba(237,228,208,0.55)";
    arcText(ctx, lower, cx, cy, S * 0.835, Math.PI / 2, true, S * 0.018);

    // Two small stars between the words.
    [Math.PI * 0.03, Math.PI * 0.97].forEach(function (a) {
      ctx.beginPath();
      ctx.arc(cx + Math.cos(a) * S * 0.835, cy + Math.sin(a) * S * 0.835, S * 0.012, 0, TAU);
      ctx.fillStyle = GOLD;
      ctx.fill();
    });

    // The fingerprint, as rays.
    var hex = s.fingerprint || "";
    ctx.lineCap = "round";
    for (var i = 0; i < 64; i++) {
      var t = Math.min(1, Math.max(0, p * 64 - i));
      if (t <= 0) break;
      var v = parseInt(hex[i] || "0", 16);
      var a = -Math.PI / 2 + i / 64 * TAU;
      var r0 = S * 0.355;
      var r1 = r0 + S * (0.05 + v / 15 * 0.27) * t;
      ctx.strokeStyle = v > 11 ? GOLD_HI : GOLD;
      ctx.globalAlpha = 0.55 + v / 15 * 0.45;
      ctx.lineWidth = Math.max(1, S * (0.008 + v / 15 * 0.008));
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
      ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    // The date in the middle.
    if (s.time) {
      var d = new Date(s.time);
      ctx.fillStyle = PAPER;
      ctx.font = (S * 0.17).toFixed(1) + 'px "Instrument Serif", Georgia, serif';
      ctx.fillText(String(d.getDate()), cx, cy - S * 0.085);
      ctx.font = "500 " + (S * 0.058).toFixed(1) + 'px "IBM Plex Mono", ui-monospace, monospace';
      ctx.fillStyle = GOLD;
      ctx.fillText(MONTHS[d.getMonth()].slice(0, 3).toUpperCase() + " " + d.getFullYear(), cx, cy + S * 0.07);
      ctx.fillStyle = "rgba(237,228,208,0.5)";
      ctx.font = (S * 0.048).toFixed(1) + 'px "IBM Plex Mono", ui-monospace, monospace';
      ctx.fillText(confirmed ? "PROVEN" : "SEALED", cx, cy + S * 0.16);
    }
  };

  // Fit a canvas to its box at the screen's sharpness, then draw.
  R.paintSeal = function (canvas, s) {
    var size = canvas.getBoundingClientRect().width || 280;
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(size * dpr);
    canvas.height = Math.round(size * dpr);
    var ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    R.drawSeal(ctx, size, s);
    return ctx;
  };

  // Draw the rays in, one by one. Instant if the reader prefers less motion.
  R.animateSeal = function (canvas, s, ms) {
    var still = window.GC && window.GC.reducedMotion && window.GC.reducedMotion();
    if (still) { R.paintSeal(canvas, s); return; }
    var start = performance.now();
    var ctx = R.paintSeal(canvas, Object.assign({}, s, { progress: 0 }));
    var size = canvas.getBoundingClientRect().width || 280;
    function frame(now) {
      var t = Math.min(1, (now - start) / (ms || 1400));
      var e = 1 - Math.pow(1 - t, 3);
      R.drawSeal(ctx, size, Object.assign({}, s, { progress: e }));
      if (t < 1) requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  };

  /*
    A picture to keep: the seal, with a caption beneath.
    Returns a Promise of a PNG Blob.
  */
  R.sealPicture = function (entry, keyName) {
    var W = 1200, H = 1560;
    var c = document.createElement("canvas");
    c.width = W; c.height = H;
    var ctx = c.getContext("2d");
    ctx.fillStyle = INK;
    ctx.fillRect(0, 0, W, H);
    ctx.save();
    ctx.translate(150, 110);
    R.drawSeal(ctx, 900, {
      fingerprint: entry.fingerprint,
      height: entry.block ? entry.block.height : null,
      time: entry.block ? entry.block.time * 1000 : entry.created
    });
    ctx.restore();

    ctx.textAlign = "center";
    ctx.textBaseline = "alphabetic";
    ctx.fillStyle = PAPER;
    ctx.font = '64px "Instrument Serif", Georgia, serif';
    var title = entry.name.length > 38 ? entry.name.slice(0, 36) + "…" : entry.name;
    ctx.fillText(title, W / 2, 1150);
    ctx.font = 'italic 44px "Instrument Serif", Georgia, serif';
    ctx.fillStyle = GOLD;
    ctx.fillText("Signed by " + keyName, W / 2, 1230);
    ctx.font = '26px "IBM Plex Mono", ui-monospace, monospace';
    ctx.fillStyle = "rgba(237,228,208,0.6)";
    var line = entry.block
      ? "In Bitcoin block " + R.thousands(entry.block.height) + ", " + R.longDate(entry.block.time * 1000)
      : "Sealed " + R.longDate(entry.created) + ". Awaiting Bitcoin.";
    ctx.fillText(line, W / 2, 1310);
    ctx.fillText("SHA-256 " + entry.fingerprint.slice(0, 16) + "…" + entry.fingerprint.slice(-16), W / 2, 1360);
    ctx.fillStyle = "rgba(237,228,208,0.38)";
    ctx.font = '22px "IBM Plex Mono", ui-monospace, monospace';
    ctx.fillText("Check it with the .record file in Golden Country · Record", W / 2, 1460);

    return new Promise(function (resolve) { c.toBlob(resolve, "image/png"); });
  };
})();
