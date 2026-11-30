/*
  Paperweight: spoken names.

  Every key gets a name you can say aloud: "Amber Lantern, Seven Herons".
  Built from the shared word lists in /shared/words.js: 7 + 7 + 4 + 7 = 25 bits.
  Enough to catch a swapped or mistyped key, and easy to remember.
  Not enough to stop a determined attacker with serious computing power on its own,
  which is why the address book checks the full key, every character.
*/
(function () {
  "use strict";
  var P = window.Paperweight;
  P.LISTS = window.GC.words;
  P.name = function (seed) { return window.GC.words.name(seed); };
})();
