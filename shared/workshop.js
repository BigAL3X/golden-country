/* Holding pages: draw the tool's glyph. */
(function () {
  "use strict";
  document.querySelectorAll("[data-glyph]").forEach(function (el) {
    var g = window.GC && GC.glyphs && GC.glyphs[el.getAttribute("data-glyph")];
    if (g) el.innerHTML = g;
  });
})();
