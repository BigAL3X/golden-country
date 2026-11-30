/*
  Golden Country service worker.
  Keeps a copy of the site on your device so it opens with no signal.
  It only ever talks to this site. It stores files, never anything about you.

  When you change any file, bump VERSION so devices pick up the new copy.
*/
"use strict";

var VERSION = "gc-2026-11-30-1";

var SHELL = [
  "/",
  "/why/",
  "/tools.json",
  "/manifest.webmanifest",
  "/shared/tokens.css",
  "/shared/base.css",
  "/shared/page.css",
  "/shared/gc.js",
  "/shared/glyphs.js",
  "/shared/words.js",
  "/shared/workshop.js",
  "/shared/fonts/instrument-serif-latin-400-normal.woff2",
  "/shared/fonts/instrument-serif-latin-400-italic.woff2",
  "/shared/fonts/inter-tight-latin-wght-normal.woff2",
  "/shared/fonts/ibm-plex-mono-latin-400-normal.woff2",
  "/shared/fonts/ibm-plex-mono-latin-500-normal.woff2",
  "/shared/icons/emblem.svg",
  "/shared/icons/icon-192.png",
  "/shared/icons/apple-touch-icon.png",
  "/assets/home.css",
  "/assets/home.js",
  "/assets/sky.js",
  "/assets/field.js",
  "/chestnut-tree/",
  "/chestnut-tree/chestnut.css",
  "/chestnut-tree/app.js",
  "/chestnut-tree/engine.js",
  "/chestnut-tree/pieces.js",
  "/chestnut-tree/lessons.js",
  "/chestnut-tree/ai-worker.js",
  "/chestnut-tree/board.svg",
  "/telescreen/",
  "/telescreen/telescreen.css",
  "/telescreen/read.js",
  "/telescreen/iris.js",
  "/telescreen/words.js",
  "/telescreen/app.js",
  "/paperweight/",
  "/paperweight/paperweight.css",
  "/paperweight/keys.js",
  "/paperweight/names.js",
  "/paperweight/render.js",
  "/paperweight/book.js",
  "/paperweight/app.js",
  "/memory-hole/",
  "/memory-hole/hole.css",
  "/memory-hole/seal.js",
  "/memory-hole/app.js",
  "/chocolate-ration/",
  "/chocolate-ration/ration.css",
  "/chocolate-ration/data.js",
  "/chocolate-ration/field.js",
  "/chocolate-ration/app.js",
  "/record/",
  "/record/record.css",
  "/record/ots.js",
  "/record/core.js",
  "/record/seal.js",
  "/record/app.js",
  "/oldspeak/",
  "/oldspeak/oldspeak.css",
  "/oldspeak/lexicon.js",
  "/oldspeak/read.js",
  "/oldspeak/app.js"
];

self.addEventListener("install", function (event) {
  event.waitUntil(
    caches.open(VERSION)
      .then(function (cache) { return cache.addAll(SHELL); })
      .then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener("activate", function (event) {
  event.waitUntil(
    caches.keys()
      .then(function (keys) {
        return Promise.all(keys.filter(function (k) { return k !== VERSION; })
          .map(function (k) { return caches.delete(k); }));
      })
      .then(function () { return self.clients.claim(); })
  );
});

self.addEventListener("fetch", function (event) {
  var req = event.request;
  var url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== self.location.origin) return;
  // The Chestnut Tree ledger is live data. Never cache it.
  if (url.pathname.startsWith("/api/")) return;

  // Pages and the registry: try the network first so updates show, fall back to the copy.
  if (req.mode === "navigate" || url.pathname === "/tools.json") {
    event.respondWith(
      fetch(req)
        .then(function (res) {
          var copy = res.clone();
          caches.open(VERSION).then(function (c) { c.put(req, copy); });
          return res;
        })
        .catch(function () {
          return caches.match(req).then(function (hit) {
            return hit || caches.match("/");
          });
        })
    );
    return;
  }

  // Everything else: the copy first, the network if we have never seen it.
  event.respondWith(
    caches.match(req).then(function (hit) {
      return hit || fetch(req).then(function (res) {
        if (res.ok) {
          var copy = res.clone();
          caches.open(VERSION).then(function (c) { c.put(req, copy); });
        }
        return res;
      });
    })
  );
});
