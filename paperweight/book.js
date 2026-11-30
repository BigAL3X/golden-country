/*
  Paperweight: your keys.

  An optional address book kept in this browser on this device, and nowhere else.
  It holds public keys and the labels you give them, nothing secret.
  It matches keys exactly, character for character, so a look-alike can never pass as one of yours.

  Off until you save your first key. Export and erase are always one tap away.
*/
(function () {
  "use strict";
  var P = window.Paperweight;
  var STORE = "golden-country.paperweight.keys";

  function load() {
    try {
      var raw = window.localStorage.getItem(STORE);
      var list = raw ? JSON.parse(raw) : [];
      return Array.isArray(list) ? list : [];
    } catch (e) { return []; }
  }
  function save(list) {
    try {
      if (list.length) window.localStorage.setItem(STORE, JSON.stringify(list));
      else window.localStorage.removeItem(STORE);
      return true;
    } catch (e) { return false; }
  }

  var listeners = [];
  function changed() { listeners.forEach(function (fn) { fn(P.book.all()); }); }

  P.book = {
    available: function () {
      try { var k = STORE + ".test"; localStorage.setItem(k, "1"); localStorage.removeItem(k); return true; }
      catch (e) { return false; }
    },
    all: load,
    find: function (id) {
      var list = load();
      for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
      return null;
    },
    add: function (key, label) {
      var list = load().filter(function (e) { return e.id !== P.id(key); });
      list.unshift({ id: P.id(key), label: String(label || "").slice(0, 60) || "Unnamed key", type: key.type, display: key.display, added: new Date().toISOString().slice(0, 10) });
      var ok = save(list);
      changed();
      return ok;
    },
    remove: function (id) { save(load().filter(function (e) { return e.id !== id; })); changed(); },
    erase: function () { save([]); changed(); },
    exportText: function () {
      return JSON.stringify({ app: "Golden Country Paperweight", version: 1, keys: load() }, null, 2);
    },
    importText: function (text) {
      var data = JSON.parse(text);
      var incoming = (data && data.keys) || [];
      var list = load();
      var ids = list.map(function (e) { return e.id; });
      var added = 0;
      incoming.forEach(function (e) {
        if (e && typeof e.id === "string" && /^[0-9a-f]+$/.test(e.id) && ids.indexOf(e.id) < 0) {
          list.push({ id: e.id, label: String(e.label || "Unnamed key").slice(0, 60), type: String(e.type || ""), display: String(e.display || ""), added: String(e.added || "") });
          added++;
        }
      });
      save(list);
      changed();
      return added;
    },
    onChange: function (fn) { listeners.push(fn); }
  };
})();
