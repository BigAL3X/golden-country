/*
  Line glyphs for each tool and the site emblem.
  Every shape uses pathLength="1" so CSS can draw it in with stroke-dashoffset.
  Keyed by tool id from tools.json.
*/
(function () {
  "use strict";
  var GC = (window.GC = window.GC || {});

  function svg(body) {
    return '<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="1.1" ' +
      'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">' +
      body + "</svg>";
  }

  GC.glyphs = {
    // A knight on the corner of a board.
    "chestnut-tree": svg(
      '<path pathLength="1" d="M8 56 H56 M8 56 V44 M20 56 V50 M8 50 H20"/>' +
      '<path pathLength="1" d="M24 52 H46 M27 52 C27 45 30 41 33 38 C30 37 25 37 21 35 C19 33 19 30 21 28 L30 18 L31 12 L35 17 C43 19 47 28 46 38 C45 44 44 48 44 52"/>' +
      '<circle pathLength="1" cx="30" cy="24" r="1.2"/>'
    ),
    // A screen with an eye in it.
    telescreen: svg(
      '<rect pathLength="1" x="8" y="10" width="48" height="36" rx="3"/>' +
      '<path pathLength="1" d="M17 28 Q32 16 47 28 Q32 40 17 28 Z"/>' +
      '<circle pathLength="1" cx="32" cy="28" r="5"/>' +
      '<path pathLength="1" d="M32 46 V53 M23 54 H41"/>'
    ),
    // A glass dome with coral growing inside.
    paperweight: svg(
      '<path pathLength="1" d="M11 47 A21 21 0 0 1 53 47"/>' +
      '<path pathLength="1" d="M7 47 H57"/>' +
      '<path pathLength="1" d="M32 47 V36 M32 40 L26 33 L24 28 M32 38 L38 31 L41 27 M26 33 L21 31 M38 31 L43 33"/>'
    ),
    // A slot in the wall, a sheet sliding in, and nothing after.
    "memory-hole": svg(
      '<rect pathLength="1" x="12" y="14" width="40" height="7" rx="1.5"/>' +
      '<path pathLength="1" d="M22 21 V40 H42 V21"/>' +
      '<path pathLength="1" d="M27 28 H37 M27 33 H34"/>' +
      '<path pathLength="1" d="M32 46 V48 M32 52 V54"/>'
    ),
    // A bar of chocolate with a corner broken off. The ration, cut.
    "chocolate-ration": svg(
      '<path pathLength="1" d="M12 14 H52 V36 L44 36 L44 50 H12 Z"/>' +
      '<path pathLength="1" d="M25 14 V50 M38 14 V50 M12 26 H52 M12 38 H44"/>' +
      '<path pathLength="1" d="M48 42 L55 41 L56 49 L49 50 Z"/>'
    ),
    // A wax seal with ribbons.
    record: svg(
      '<circle pathLength="1" cx="32" cy="27" r="15"/>' +
      '<circle pathLength="1" cx="32" cy="27" r="9.5"/>' +
      '<path pathLength="1" d="M25 40 L21 55 L27 51 L30 55 L32 42 M39 40 L43 55 L37 51 L34 55"/>'
    ),
    // Crop marks around lines of text. The frame around the facts.
    oldspeak: svg(
      '<path pathLength="1" d="M10 18 V10 H18 M46 10 H54 V18 M54 46 V54 H46 M18 54 H10 V46"/>' +
      '<path pathLength="1" d="M20 26 H44 M20 32 H40 M20 38 H33"/>'
    ),
    // The emblem: a horizon and a low sun, held in glass.
    emblem: svg(
      '<circle pathLength="1" cx="32" cy="32" r="24"/>' +
      '<path pathLength="1" d="M10 38 H54"/>' +
      '<path pathLength="1" d="M23 38 A9 9 0 0 1 41 38"/>' +
      '<path pathLength="1" d="M16 44 H48 M22 49 H42"/>'
    )
  };
})();
