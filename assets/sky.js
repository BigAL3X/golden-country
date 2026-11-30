/*
  The Golden Country sky.

  Works out how high the sun is from your device clock and today's date,
  then blends a palette for the field: dawn, day, golden hour, dusk, night.

  No location is used or asked for. We assume southern Britain (latitude 50.4)
  and read the solar noon from your clock's daylight saving offset.
  Elsewhere the times will be a little off, but the day still runs in order.

  Nothing here is stored or sent.
*/
(function () {
  "use strict";
  var GC = (window.GC = window.GC || {});

  var LAT = 50.4 * Math.PI / 180;
  var RAD = Math.PI / 180;

  /*
    Keyframes by sun elevation in degrees.
    Colours are [r, g, b]. grass is [hue, saturation, lightness].
    light: 0 means cream text on a dark sky, 1 means ink text on a bright sky.
  */
  var KEYS = [
    { el: -90, top: [2, 3, 8], mid: [5, 7, 15], low: [9, 13, 26], hor: [15, 21, 38], glow: [110, 140, 205], glowA: 0.06,
      ground: [7, 9, 15], tree: [3, 5, 9], grass: [214, 16, 58], stars: 1, moon: 1, sun: 0, pollen: 0, fire: 1, wind: 0.65 },
    { el: -16, top: [2, 3, 8], mid: [5, 7, 15], low: [9, 13, 26], hor: [15, 21, 38], glow: [110, 140, 205], glowA: 0.08,
      ground: [7, 9, 15], tree: [3, 5, 9], grass: [214, 16, 58], stars: 1, moon: 1, sun: 0, pollen: 0, fire: 1, wind: 0.65 },
    { el: -8, top: [5, 6, 13], mid: [13, 15, 28], low: [36, 31, 46], hor: [78, 54, 56], glow: [230, 150, 115], glowA: 0.24,
      ground: [17, 14, 15], tree: [7, 7, 10], grass: [26, 22, 46], stars: 0.45, moon: 0.45, sun: 0, pollen: 0.15, fire: 0.45, wind: 0.85 },
    { el: -1, top: [5, 5, 6], mid: [10, 9, 9], low: [25, 19, 12], hor: [58, 42, 20], glow: [246, 205, 130], glowA: 0.42,
      ground: [42, 31, 16], tree: [14, 11, 7], grass: [39, 46, 50], stars: 0.05, moon: 0, sun: 1, pollen: 1, fire: 0, wind: 1 },
    { el: 5, top: [22, 22, 30], mid: [62, 50, 46], low: [168, 116, 72], hor: [238, 182, 112], glow: [255, 214, 150], glowA: 0.5,
      ground: [72, 56, 24], tree: [34, 28, 18], grass: [42, 52, 50], stars: 0, moon: 0, sun: 1, pollen: 1, fire: 0, wind: 1.05 },
    { el: 14, top: [118, 140, 160], mid: [182, 186, 184], low: [228, 214, 182], hor: [242, 228, 192], glow: [255, 240, 205], glowA: 0.4,
      ground: [66, 70, 30], tree: [42, 52, 30], grass: [62, 42, 42], stars: 0, moon: 0, sun: 1, pollen: 0.8, fire: 0, wind: 1.25 },
    { el: 32, top: [96, 136, 170], mid: [170, 192, 204], low: [218, 224, 212], hor: [238, 234, 212], glow: [255, 248, 225], glowA: 0.32,
      ground: [58, 72, 30], tree: [38, 54, 30], grass: [74, 40, 39], stars: 0, moon: 0, sun: 1, pollen: 0.7, fire: 0, wind: 1.35 },
    { el: 90, top: [90, 132, 170], mid: [166, 190, 206], low: [216, 224, 216], hor: [236, 236, 218], glow: [255, 250, 232], glowA: 0.3,
      ground: [56, 72, 30], tree: [36, 54, 30], grass: [78, 40, 38], stars: 0, moon: 0, sun: 1, pollen: 0.7, fire: 0, wind: 1.35 }
  ];

  var DAWN_ROSE = [214, 150, 150];

  function smooth(t) { return t * t * (3 - 2 * t); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function mix(a, b, t) {
    if (typeof a === "number") return lerp(a, b, t);
    var out = [];
    for (var i = 0; i < a.length; i++) out.push(lerp(a[i], b[i], t));
    return out;
  }
  function band(x, a, b, c, d) {
    // 0 below a, rises to 1 by b, holds to c, falls to 0 by d
    if (x <= a || x >= d) return 0;
    if (x < b) return smooth((x - a) / (b - a));
    if (x <= c) return 1;
    return smooth(1 - (x - c) / (d - c));
  }

  function dayOfYear(d) {
    var start = new Date(d.getFullYear(), 0, 0);
    return Math.floor((d - start) / 86400000);
  }

  // Solar noon in local hours. Standard time keeps noon near 12:00, summer time pushes it to 13:00.
  function solarNoon(d) {
    var jan = new Date(d.getFullYear(), 0, 1).getTimezoneOffset();
    var jul = new Date(d.getFullYear(), 6, 1).getTimezoneOffset();
    var standard = Math.max(jan, jul);
    var dst = (standard - d.getTimezoneOffset()) / 60;
    return 12.15 + dst;
  }

  function declination(d) {
    return -23.44 * RAD * Math.cos(2 * Math.PI * (dayOfYear(d) + 10) / 365);
  }

  // Sun elevation in degrees at a given local minute of the day.
  function elevation(d, minutes) {
    var dec = declination(d);
    var ha = (minutes / 60 - solarNoon(d)) * 15 * RAD;
    var s = Math.sin(LAT) * Math.sin(dec) + Math.cos(LAT) * Math.cos(dec) * Math.cos(ha);
    return Math.asin(clamp(s, -1, 1)) / RAD;
  }

  // Sunrise and sunset, local minutes.
  function sunTimes(d) {
    var dec = declination(d);
    var c = (Math.sin(-0.833 * RAD) - Math.sin(LAT) * Math.sin(dec)) / (Math.cos(LAT) * Math.cos(dec));
    var h = Math.acos(clamp(c, -1, 1)) / RAD / 15;
    var noon = solarNoon(d);
    return { rise: (noon - h) * 60, set: (noon + h) * 60, noon: noon * 60 };
  }

  // Moon phase from the date. 0 new, 0.5 full. Known new moon: 6 Jan 2000 18:14 UTC.
  function moonPhase(d) {
    var synodic = 29.530588853;
    var days = (d.getTime() - Date.UTC(2000, 0, 6, 18, 14)) / 86400000;
    var p = (days % synodic) / synodic;
    return p < 0 ? p + 1 : p;
  }

  function palette(d, minutes) {
    var el = elevation(d, minutes);
    var times = sunTimes(d);
    var morning = minutes < times.noon;

    var i = 1;
    while (i < KEYS.length - 1 && KEYS[i].el < el) i++;
    var a = KEYS[i - 1], b = KEYS[i];
    var t = smooth(clamp((el - a.el) / (b.el - a.el), 0, 1));

    var p = {};
    for (var k in a) if (k !== "el") p[k] = mix(a[k], b[k], t);

    // Dawn is cooler and rosier than dusk, with mist lying on the field.
    var dawn = morning ? band(el, -10, -3, 3, 10) : 0;
    p.hor = mix(p.hor, DAWN_ROSE, dawn * 0.35);
    p.low = mix(p.low, DAWN_ROSE, dawn * 0.2);
    p.mist = dawn;

    // Where is the sun? x drifts left to right across the day.
    var span = Math.max(1, times.set - times.rise);
    p.sunProgress = clamp((minutes - times.rise) / span, -0.2, 1.2);
    p.el = el;

    // Text contrast, judged from the sky behind the words.
    var behind = mix(p.top, p.mid, 0.7);
    var lum = (0.2126 * behind[0] + 0.7152 * behind[1] + 0.0722 * behind[2]) / 255;
    p.light = smooth(clamp((lum - 0.19) / 0.1, 0, 1));

    p.moonPhase = moonPhase(d);
    p.minutes = minutes;
    p.name = phaseName(el, morning);
    return p;
  }

  function phaseName(el, morning) {
    if (el < -12) return "Night";
    if (el < -4) return morning ? "First light" : "Blue hour";
    if (el < 4) return morning ? "Dawn" : "Dusk";
    if (el < 14) return morning ? "Morning" : "Golden hour";
    return "Day";
  }

  /* ---------- Live state ---------- */

  var listeners = [];
  var override = null;

  function nowMinutes() {
    var d = new Date();
    return d.getHours() * 60 + d.getMinutes() + d.getSeconds() / 60;
  }

  var sky = (GC.sky = {
    state: null,
    isLive: function () { return override === null; },
    minutes: function () { return override === null ? nowMinutes() : override; },
    update: function () {
      sky.state = palette(new Date(), sky.minutes());
      sky.state.live = override === null;
      for (var i = 0; i < listeners.length; i++) listeners[i](sky.state);
    },
    preview: function (minutes) {
      override = minutes == null ? null : ((minutes % 1440) + 1440) % 1440;
      sky.update();
    },
    onChange: function (fn) { listeners.push(fn); if (sky.state) fn(sky.state); },
    sample: function (minutes) { return palette(new Date(), minutes); },
    sunTimes: function () { return sunTimes(new Date()); }
  });

  sky.update();
  setInterval(function () { if (override === null) sky.update(); }, 30000);
  document.addEventListener("visibilitychange", function () {
    if (!document.hidden && override === null) sky.update();
  });
})();
