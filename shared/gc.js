/*
  Golden Country shared script.
  Loaded in the <head> of every page, without defer, so the .js class is set
  before first paint. Everything else waits for the DOM.

  What it does:
  1. Counts every request the page makes, and how many went to other servers.
  2. Reveals elements with the .reveal class as they scroll into view.
  3. Registers the service worker so the site works offline.

  It stores nothing and sends nothing.
*/
(function () {
  "use strict";

  document.documentElement.classList.add("js");

  var GC = (window.GC = {});

  GC.reducedMotion = function () {
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  };

  /*
    Request watcher. The browser keeps a log of every file a page loads
    (the Resource Timing API). We read that log and sort each entry by origin.
    Anything not from this site counts as "other servers". It should stay at 0.
  */
  GC.watchRequests = function (onChange) {
    var own = location.origin;
    var state = { own: 1, other: 0, otherList: [] }; // 1 = the page itself

    function tally(entries) {
      for (var i = 0; i < entries.length; i++) {
        var url;
        try { url = new URL(entries[i].name); } catch (e) { continue; }
        if (url.protocol === "data:" || url.protocol === "blob:") continue;
        if (url.origin === own) {
          state.own++;
        } else {
          state.other++;
          state.otherList.push(url.origin);
        }
      }
      onChange(state);
    }

    tally(performance.getEntriesByType("resource"));

    if ("PerformanceObserver" in window) {
      try {
        new PerformanceObserver(function (list) { tally(list.getEntries()); })
          .observe({ type: "resource", buffered: false });
      } catch (e) { /* older browsers: the initial count still stands */ }
    }
  };

  GC.reveal = function (root) {
    var items = (root || document).querySelectorAll(".reveal:not(.is-in)");
    if (!("IntersectionObserver" in window) || GC.reducedMotion()) {
      items.forEach(function (el) { el.classList.add("is-in"); });
      return;
    }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-in");
          io.unobserve(entry.target);
        }
      });
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.08 });
    items.forEach(function (el) { io.observe(el); });
  };

  GC.isInstalled = function () {
    return window.matchMedia("(display-mode: standalone)").matches ||
      window.navigator.standalone === true;
  };

  document.addEventListener("DOMContentLoaded", function () {
    GC.reveal();
  });

  // Offline support. Service workers only run on https or localhost.
  var local = location.hostname === "localhost" || location.hostname === "127.0.0.1";
  if ("serviceWorker" in navigator && (location.protocol === "https:" || local)) {
    window.addEventListener("load", function () {
      navigator.serviceWorker.register("/sw.js").catch(function () {});
    });
  }
})();
