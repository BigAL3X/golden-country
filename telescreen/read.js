/*
  Telescreen: the reader.

  Reads what any website can read from your browser without asking.
  No permission prompts. Nothing is stored. Nothing is sent.
  Each reader returns one signal:

    id        short key
    label     what it is, in plain words
    value     what we found, for display
    raw       the exact string fed into the fingerprint
    weight    how identifying this kind of signal tends to be: "high", "medium", "low"
              (from published research: fonts, canvas, user agent and graphics lead)
    status    "common" if lots of people share it, "rare" if it marks you out,
              "blocked" if your browser refused or scrambled it
    detail    anything extra the file and the advice need

  The common or rare call is a rule of thumb, not a measurement. We have no
  database of other visitors, and we never will.
*/
(function () {
  "use strict";
  var T = (window.Telescreen = window.Telescreen || {});

  /* ---------- Hashing: cyrb128, small and fast. Not for security, only for drawing. ---------- */

  T.hash = function (str) {
    var h1 = 1779033703, h2 = 3144134277, h3 = 1013904242, h4 = 2773480762;
    for (var i = 0, k; i < str.length; i++) {
      k = str.charCodeAt(i);
      h1 = h2 ^ Math.imul(h1 ^ k, 597399067);
      h2 = h3 ^ Math.imul(h2 ^ k, 2869860233);
      h3 = h4 ^ Math.imul(h3 ^ k, 951274213);
      h4 = h1 ^ Math.imul(h4 ^ k, 2716044179);
    }
    h1 = Math.imul(h3 ^ (h1 >>> 18), 597399067);
    h2 = Math.imul(h4 ^ (h2 >>> 22), 2869860233);
    h3 = Math.imul(h1 ^ (h3 >>> 17), 951274213);
    h4 = Math.imul(h2 ^ (h4 >>> 19), 2716044179);
    h1 ^= (h2 ^ h3 ^ h4); h2 ^= h1; h3 ^= h1; h4 ^= h1;
    return [h1 >>> 0, h2 >>> 0, h3 >>> 0, h4 >>> 0];
  };

  T.hex = function (h) {
    return h.map(function (n) { return n.toString(16).padStart(8, "0"); }).join("");
  };

  // A seeded random generator (mulberry32) so every drawing is repeatable.
  T.rng = function (seedArray) {
    var a = (seedArray[0] ^ seedArray[2]) >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };

  /* ---------- Who is this browser? ---------- */

  var ua = navigator.userAgent || "";
  var isIOS = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  var isAndroid = /Android/.test(ua);
  var isMac = !isIOS && /Mac OS X|Macintosh/.test(ua);
  var isWin = /Windows/.test(ua);
  var isLinux = !isAndroid && /Linux/.test(ua);

  function browserName() {
    if (navigator.brave) return "Brave";
    if (/Edg\//.test(ua)) return "Edge";
    if (/OPR\/|Opera/.test(ua)) return "Opera";
    if (/SamsungBrowser/.test(ua)) return "Samsung Internet";
    if (/Firefox\/|FxiOS/.test(ua)) return "Firefox";
    if (/CriOS/.test(ua)) return "Chrome";
    if (/Chrome\//.test(ua)) return "Chrome";
    if (/Safari\//.test(ua)) return "Safari";
    return "an unusual browser";
  }

  function osName() {
    if (isIOS) {
      var m = ua.match(/OS (\d+)[_.](\d+)/);
      var dev = /iPad/.test(ua) || (navigator.maxTouchPoints > 1 && !/iPhone/.test(ua)) ? "iPad" : "iPhone";
      return { device: dev, os: m ? "iOS " + m[1] : "iOS" };
    }
    if (isAndroid) {
      var a = ua.match(/Android (\d+)/);
      return { device: "Android phone", os: a ? "Android " + a[1] : "Android" };
    }
    if (isMac) return { device: "Mac", os: "macOS" };
    if (isWin) return { device: "Windows PC", os: "Windows" };
    if (/CrOS/.test(ua)) return { device: "Chromebook", os: "ChromeOS" };
    if (isLinux) return { device: "Linux computer", os: "Linux" };
    return { device: "device", os: "an unknown system" };
  }

  T.env = { isIOS: isIOS, isAndroid: isAndroid, isMac: isMac, isWin: isWin, isLinux: isLinux, browser: browserName(), os: osName() };

  /* ---------- The readers, in the order the telescreen reads them ---------- */

  var readers = [];
  function reader(fn) { readers.push(fn); }

  // 1. Browser and system
  reader(function () {
    var env = T.env;
    var common = isIOS || !!navigator.userAgentData || env.browser === "Firefox" || env.browser === "Safari";
    return {
      id: "agent", label: "Browser and system",
      value: env.browser + " on " + env.os.os,
      raw: ua + "|" + (navigator.userAgentData ? JSON.stringify(navigator.userAgentData.brands) : ""),
      weight: "high", status: common ? "common" : "rare",
      detail: env
    };
  });

  // 2. Screen
  var COMMON_SCREENS = [
    "375x667", "375x812", "390x844", "393x852", "402x874", "414x896", "428x926", "430x932", "440x956",
    "360x800", "412x915", "384x854",
    "1920x1080", "1366x768", "1440x900", "1536x864", "2560x1440", "1280x720", "1280x800", "1680x1050", "1512x982", "1470x956", "1728x1117", "2048x1152", "1600x900"
  ];
  var IPHONES = {
    "375x667": "an iPhone SE or 8",
    "375x812": "an iPhone X, 11 Pro or mini",
    "390x844": "an iPhone 12, 13 or 14",
    "393x852": "an iPhone 14 Pro, 15 or 16",
    "402x874": "an iPhone 16 Pro or 17",
    "414x896": "an iPhone XR or 11",
    "428x926": "an iPhone 12, 13 or 14 Pro Max",
    "430x932": "an iPhone 15 or 16 Plus or Pro Max",
    "440x956": "an iPhone 16 Pro Max or 17 Pro Max"
  };
  reader(function () {
    var w = screen.width, h = screen.height;
    var key = Math.min(w, h) + "x" + Math.max(w, h);
    var keyWide = Math.max(w, h) + "x" + Math.min(w, h);
    var dpr = Math.round((window.devicePixelRatio || 1) * 100) / 100;
    var common = COMMON_SCREENS.indexOf(key) > -1 || COMMON_SCREENS.indexOf(keyWide) > -1;
    return {
      id: "screen", label: "Screen",
      value: w + " × " + h + " at " + dpr + "×, " + screen.colorDepth + "-bit colour",
      raw: [w, h, screen.availWidth, screen.availHeight, dpr, screen.colorDepth].join(","),
      weight: "medium", status: common ? "common" : "rare",
      detail: { w: w, h: h, dpr: dpr, model: isIOS ? IPHONES[key] : null }
    };
  });

  // 3. Timezone
  var COMMON_ZONES = [
    "Europe/London", "Europe/Berlin", "Europe/Paris", "Europe/Madrid", "Europe/Rome", "Europe/Amsterdam",
    "America/New_York", "America/Chicago", "America/Denver", "America/Los_Angeles", "America/Toronto",
    "America/Sao_Paulo", "America/Mexico_City", "Asia/Kolkata", "Asia/Calcutta", "Asia/Shanghai", "Asia/Tokyo",
    "Asia/Singapore", "Asia/Jakarta", "Australia/Sydney", "Europe/Moscow", "Asia/Dubai"
  ];
  reader(function () {
    var tz = "unknown";
    try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "unknown"; } catch (e) {}
    var off = -new Date().getTimezoneOffset();
    var sign = off >= 0 ? "+" : "−";
    var offText = "UTC" + sign + Math.floor(Math.abs(off) / 60) + (Math.abs(off) % 60 ? ":" + String(Math.abs(off) % 60).padStart(2, "0") : "");
    return {
      id: "timezone", label: "Timezone",
      value: tz.replace(/_/g, " ") + ", " + offText,
      raw: tz + "|" + new Date(2026, 0, 1).getTimezoneOffset() + "|" + new Date(2026, 6, 1).getTimezoneOffset(),
      weight: "medium", status: COMMON_ZONES.indexOf(tz) > -1 ? "common" : "rare",
      detail: { tz: tz, offset: off, city: tz.split("/").pop().replace(/_/g, " ") }
    };
  });

  // 4. Languages and formats
  reader(function () {
    var langs = (navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language || "unknown"]).slice();
    var sample = "";
    try {
      sample = new Intl.DateTimeFormat(undefined, { dateStyle: "short" }).format(new Date(2026, 10, 20)) +
        " · " + new Intl.NumberFormat().format(1234567.89);
    } catch (e) {}
    return {
      id: "language", label: "Languages and formats",
      value: langs.join(", ") + (sample ? " · " + sample : ""),
      raw: langs.join(",") + "|" + sample,
      weight: "low", status: langs.length <= 2 ? "common" : "rare",
      detail: { langs: langs, sample: sample }
    };
  });

  // 5. Hardware
  reader(function () {
    var cores = navigator.hardwareConcurrency || 0;
    var mem = navigator.deviceMemory || 0;
    var touch = navigator.maxTouchPoints || 0;
    var parts = [];
    if (cores) parts.push(cores + " processor cores");
    if (mem) parts.push("about " + mem + " GB memory");
    parts.push(touch ? "touch screen, " + touch + (touch === 1 ? " point" : " points") : "no touch screen");
    var common = [2, 4, 6, 8].indexOf(cores) > -1 || isIOS;
    return {
      id: "hardware", label: "Hardware",
      value: parts.join(", "),
      raw: [cores, mem, touch, navigator.platform || ""].join(","),
      weight: "low", status: common ? "common" : "rare",
      detail: { cores: cores, mem: mem, touch: touch }
    };
  });

  // 6. Canvas: draw a hidden picture and fingerprint the exact pixels your device produces.
  function canvasPrint() {
    var c = document.createElement("canvas");
    c.width = 280; c.height = 70;
    var x = c.getContext("2d");
    if (!x) return null;
    x.textBaseline = "alphabetic";
    x.fillStyle = "#f60";
    x.fillRect(120, 4, 70, 26);
    x.fillStyle = "#069";
    x.font = "15px 'Times New Roman', serif";
    x.fillText("Golden Country 1984, 6079 Smith W. 👁", 4, 22);
    x.fillStyle = "rgba(102, 204, 0, 0.7)";
    x.font = "bold 17px Arial, sans-serif";
    x.fillText("Who is in control?", 10, 50);
    var g = x.createLinearGradient(0, 0, 280, 0);
    g.addColorStop(0, "#d4ab5f"); g.addColorStop(1, "#0a0907");
    x.globalCompositeOperation = "multiply";
    x.fillStyle = g;
    x.beginPath(); x.arc(220, 40, 26, 0, Math.PI * 2); x.fill();
    x.beginPath(); x.arc(245, 30, 22, 0, Math.PI * 2); x.fill();
    return c.toDataURL();
  }
  reader(function () {
    var a = null, b = null;
    try { a = canvasPrint(); b = canvasPrint(); } catch (e) {}
    var blocked = !a || a.length < 200 || a !== b;
    var h = a ? T.hex(T.hash(a)).slice(0, 12) : "";
    return {
      id: "canvas", label: "Canvas fingerprint",
      value: blocked ? (a && a !== b ? "Scrambled by your browser" : "Blocked") : "Image hash " + h,
      raw: blocked ? "blocked" : a,
      weight: "high", status: blocked ? "blocked" : (isIOS ? "common" : "rare"),
      detail: { scrambled: !!(a && b && a !== b) }
    };
  });

  // 7. Graphics card, through WebGL.
  reader(function () {
    var vendor = "", renderer = "", params = "";
    try {
      var c = document.createElement("canvas");
      var gl = c.getContext("webgl") || c.getContext("experimental-webgl");
      if (gl) {
        var dbg = gl.getExtension("WEBGL_debug_renderer_info");
        vendor = dbg ? gl.getParameter(dbg.UNMASKED_VENDOR_WEBGL) : gl.getParameter(gl.VENDOR);
        renderer = dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
        params = [
          gl.getParameter(gl.MAX_TEXTURE_SIZE),
          gl.getParameter(gl.MAX_RENDERBUFFER_SIZE),
          gl.getParameter(gl.MAX_VERTEX_ATTRIBS),
          gl.getParameter(gl.MAX_VARYING_VECTORS),
          gl.getParameter(gl.SHADING_LANGUAGE_VERSION),
          (gl.getSupportedExtensions() || []).length
        ].join(",");
        var lose = gl.getExtension("WEBGL_lose_context");
        if (lose) lose.loseContext();
      }
    } catch (e) {}
    var blocked = !renderer;
    var generic = /^(Apple GPU|Apple|Mozilla|WebKit WebGL|Google SwiftShader)/i.test(renderer);
    return {
      id: "graphics", label: "Graphics chip",
      value: blocked ? "Hidden" : String(renderer).replace(/ANGLE \((.*)\)/, "$1").slice(0, 80),
      raw: vendor + "|" + renderer + "|" + params,
      weight: "high", status: blocked ? "blocked" : (generic ? "common" : "rare"),
      detail: { vendor: vendor, renderer: renderer }
    };
  });

  // 8. Audio: process a silent tone and fingerprint the exact numbers your device returns.
  reader(function () {
    return new Promise(function (resolve) {
      var done = false;
      function finish(sum) {
        if (done) return; done = true;
        var blocked = sum == null;
        resolve({
          id: "audio", label: "Audio fingerprint",
          value: blocked ? "Blocked" : "Signal sum " + sum.toFixed(6),
          raw: blocked ? "blocked" : sum.toFixed(12),
          weight: "medium", status: blocked ? "blocked" : (isIOS ? "common" : "rare"),
          detail: {}
        });
      }
      try {
        var Ctx = window.OfflineAudioContext || window.webkitOfflineAudioContext;
        if (!Ctx) return finish(null);
        var ctx = new Ctx(1, 5000, 44100);
        var osc = ctx.createOscillator();
        osc.type = "triangle";
        osc.frequency.value = 10000;
        var comp = ctx.createDynamicsCompressor();
        comp.threshold.value = -50; comp.knee.value = 40; comp.ratio.value = 12;
        comp.attack.value = 0; comp.release.value = 0.25;
        osc.connect(comp); comp.connect(ctx.destination);
        osc.start(0);
        ctx.oncomplete = function (e) {
          var data = e.renderedBuffer.getChannelData(0), s = 0;
          for (var i = 4500; i < 5000; i++) s += Math.abs(data[i]);
          finish(s);
        };
        var p = ctx.startRendering();
        if (p && p.catch) p.catch(function () { finish(null); });
        setTimeout(function () { finish(null); }, 1500);
      } catch (e) { finish(null); }
    });
  });

  // 9. Fonts: measure text in each font. If the width changes, the font is installed.
  var FONTS = [
    "Arial", "Helvetica", "Helvetica Neue", "Times New Roman", "Georgia", "Verdana", "Courier New", "Tahoma",
    "Trebuchet MS", "Impact", "Comic Sans MS", "Palatino", "Garamond", "Bookman", "Gill Sans", "Futura",
    "Avenir", "Optima", "Baskerville", "Didot", "Hoefler Text", "Menlo", "Monaco", "Papyrus",
    "Segoe UI", "Calibri", "Cambria", "Candara", "Consolas", "Lucida Console", "Wingdings",
    "Roboto", "Noto Sans", "Ubuntu", "DejaVu Sans", "Liberation Sans",
    "Open Sans", "Lato", "Montserrat", "Source Code Pro", "Fira Code", "JetBrains Mono", "Inter",
    "Myriad Pro", "Minion Pro", "Adobe Garamond Pro"
  ];
  var RARE_FONTS = ["Open Sans", "Lato", "Montserrat", "Source Code Pro", "Fira Code", "JetBrains Mono", "Inter",
    "Myriad Pro", "Minion Pro", "Adobe Garamond Pro"];
  if (!isWin) RARE_FONTS.push("Calibri", "Cambria", "Candara", "Consolas", "Segoe UI");
  if (!isLinux) RARE_FONTS.push("Ubuntu", "DejaVu Sans", "Liberation Sans");
  if (!isAndroid && !isLinux) RARE_FONTS.push("Roboto", "Noto Sans");

  reader(function () {
    var found = [];
    try {
      var c = document.createElement("canvas").getContext("2d");
      var text = "mmmmmmmmmmlli1WQ@#&%";
      var bases = ["monospace", "sans-serif", "serif"];
      var base = bases.map(function (b) { c.font = "72px " + b; return c.measureText(text).width; });
      FONTS.forEach(function (f) {
        for (var i = 0; i < bases.length; i++) {
          c.font = "72px '" + f + "', " + bases[i];
          if (Math.abs(c.measureText(text).width - base[i]) > 0.5) { found.push(f); break; }
        }
      });
    } catch (e) {}
    var rare = found.filter(function (f) { return RARE_FONTS.indexOf(f) > -1; });
    var blocked = found.length === 0;
    return {
      id: "fonts", label: "Installed fonts",
      value: blocked ? "None visible" : found.length + " of " + FONTS.length + " test fonts found",
      raw: found.join(","),
      weight: "high", status: blocked ? "blocked" : (rare.length >= 2 ? "rare" : "common"),
      detail: { found: found, rare: rare }
    };
  });

  // 10. Preferences
  reader(function () {
    function mq(q) { return window.matchMedia(q).matches; }
    var prefs = [];
    prefs.push(mq("(prefers-color-scheme: dark)") ? "dark mode" : "light mode");
    if (mq("(prefers-reduced-motion: reduce)")) prefs.push("reduced motion");
    if (mq("(prefers-contrast: more)")) prefs.push("more contrast");
    if (mq("(prefers-reduced-transparency: reduce)")) prefs.push("reduced transparency");
    if (mq("(forced-colors: active)")) prefs.push("forced colours");
    if (mq("(inverted-colors: inverted)")) prefs.push("inverted colours");
    return {
      id: "prefs", label: "Display preferences",
      value: prefs.join(", "),
      raw: prefs.join(","),
      weight: "low", status: prefs.length > 2 ? "rare" : "common",
      detail: { prefs: prefs }
    };
  });

  // 11. Privacy signals and storage
  reader(function () {
    var dnt = navigator.doNotTrack === "1" || window.doNotTrack === "1";
    var gpc = navigator.globalPrivacyControl === true;
    var parts = [];
    parts.push(dnt ? "Do Not Track on" : "Do Not Track off");
    parts.push(gpc ? "Global Privacy Control on" : "Global Privacy Control off");
    parts.push(navigator.cookieEnabled ? "cookies allowed" : "cookies blocked");
    if (navigator.pdfViewerEnabled != null) parts.push(navigator.pdfViewerEnabled ? "PDF viewer built in" : "no PDF viewer");
    var conn = navigator.connection && navigator.connection.effectiveType;
    if (conn) parts.push("connection looks like " + conn);
    return {
      id: "privacy", label: "Privacy signals",
      value: parts.join(", "),
      raw: [dnt, gpc, navigator.cookieEnabled, navigator.pdfViewerEnabled, conn || ""].join(","),
      weight: "low", status: (dnt || gpc) ? "rare" : "common",
      detail: { dnt: dnt, gpc: gpc, cookies: navigator.cookieEnabled }
    };
  });

  T.readers = readers;

  // What will be read, in order. Shown before you press Look.
  T.LABELS = [
    ["agent", "Browser and system"], ["screen", "Screen"], ["timezone", "Timezone"],
    ["language", "Languages and formats"], ["hardware", "Hardware"], ["canvas", "Canvas fingerprint"],
    ["graphics", "Graphics chip"], ["audio", "Audio fingerprint"], ["fonts", "Installed fonts"],
    ["prefs", "Display preferences"], ["privacy", "Privacy signals"]
  ];

  // Read everything, one signal at a time, calling back as each arrives.
  T.read = function (onSignal) {
    var results = [];
    var i = 0;
    function next() {
      if (i >= readers.length) return Promise.resolve(results);
      var r;
      try { r = readers[i++](); } catch (e) { r = null; }
      return Promise.resolve(r).then(function (sig) {
        if (sig) { sig.hash = T.hash(sig.raw); results.push(sig); if (onSignal) return onSignal(sig, results); }
      }).then(next);
    }
    return next();
  };

  // The whole fingerprint, and the Party number it gives you.
  var SURNAMES = ["Ashby", "Brand", "Carrow", "Dene", "Fenwick", "Garth", "Hale", "Kerridge", "Lowe", "Marsh",
    "Nye", "Oakes", "Penhale", "Quill", "Rook", "Sallow", "Thorne", "Vane", "Wren", "Yarrow",
    "Bolitho", "Crane", "Dunstan", "Ellery", "Frost", "Grey", "Harker", "Ivers", "Jory", "Kemp",
    "Lander", "Morrow", "Nance", "Orme", "Pascoe", "Reeve", "Stroud", "Treloar", "Udall", "Varn",
    "Wyatt", "Ager", "Blake", "Colley", "Drury", "Eames", "Fairley", "Gorran", "Hext", "Inch",
    "Jago", "Keast", "Lark", "Mabe", "Noall", "Odgers", "Pell", "Rowse", "Searle", "Tonkin",
    "Vosper", "Ward", "Yeo", "Zennor"];

  T.identity = function (signals) {
    var whole = signals.map(function (s) { return s.id + ":" + s.raw; }).join("||");
    var h = T.hash(whole);
    var number = 1000 + (h[0] % 9000);
    var name = SURNAMES[h[1] % SURNAMES.length];
    var initial = String.fromCharCode(65 + (h[2] % 26));
    return { hash: h, hex: T.hex(h), number: number, name: name, initial: initial, label: number + " " + name + " " + initial + "." };
  };
})();
