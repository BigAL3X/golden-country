/*
  Oldspeak reader.
  Takes a piece of text and returns marks: where the facts, the frame and the gaps are.
  It also builds the plain version, and the questions a careful reader would ask.

  Everything here is word lists and grammar patterns. No model, no network.
  The word lists live in lexicon.js. This file only applies them.
*/
(function (root) {
  "use strict";

  var LEX = (typeof module === "object" && module.exports) ? require("./lexicon.js") : root.OS.lexicon;
  var K = LEX.kinds;

  var WORD_CHAR = "a-z0-9'\\-";
  var compiled = LEX.entries.map(function (e) {
    var body = e.p.replace(/ +/g, "\\s+");
    return { e: e, re: new RegExp("(^|[^" + WORD_CHAR + "])(" + body + ")(?=$|[^" + WORD_CHAR + "])", "gi") };
  });

  function set(list) { var o = Object.create(null); list.forEach(function (w) { o[w] = true; }); return o; }
  var SPEECH = set(LEX.speech);
  var VAGUE_NOUNS = set(LEX.vagueNouns);
  var INSTITUTIONS = set(LEX.institutions);
  var NOT_NAMES = set(LEX.notNames);
  var JOINERS = set(LEX.nameJoiners);
  var NOT_PASSIVE = set(LEX.notPassive);

  var PASSIVE = new RegExp(
    "\\b(am|is|are|was|were|be|been|being|got|gets|get|getting)\\s+" +
    "((?:(?:not|never|also|reportedly|allegedly|then|later|now|still|already|quickly|wrongly|subsequently|eventually|finally|swiftly|being)\\s+)*)" +
    "([a-z]+ed|" + LEX.participles.join("|") + ")\\b", "gi");

  var PRIORITY = { vague: 0, euphemism: 1, label: 2, reaction: 3, loaded: 4, motion: 5, ceiling: 6, record: 7, intensifier: 8, hedge: 9, scare: 10, question: 11, named: 12, passive: 13, number: 14 };

  /* ---------- Small helpers ---------- */

  function prevWord(text, s) {
    var m = text.slice(Math.max(0, s - 40), s).match(/([A-Za-z0-9'\-]+)\s+$/);
    return m ? m[1] : "";
  }
  function nextWord(text, e) {
    var m = text.slice(e, e + 40).match(/^\s+([A-Za-z0-9'\-]+)/);
    return m ? m[1] : "";
  }
  function inList(word, list) { return !!word && list.indexOf(word.toLowerCase()) !== -1; }

  function isSentenceStart(text, s) {
    var i = s - 1;
    while (i >= 0 && /[\s"“‘'(\[]/.test(text.charAt(i))) {
      if (text.charAt(i) === "\n") return true;
      i--;
    }
    return i < 0 || /[.!?:]/.test(text.charAt(i));
  }

  function overlaps(taken, a, b) {
    for (var i = 0; i < taken.length; i++) {
      var t = taken[i];
      var ts = Math.min(t.start, t.pre), te = Math.max(t.end, t.post);
      if (a < te && b > ts) return true;
    }
    return false;
  }

  function accept(cands, taken) {
    cands.sort(function (x, y) {
      return (y.end - y.start) - (x.end - x.start) || PRIORITY[x.kind] - PRIORITY[y.kind] || x.start - y.start;
    });
    cands.forEach(function (c) {
      c.pre = c.start; c.post = c.end;
      if (!overlaps(taken, c.start, c.end)) taken.push(c);
    });
  }

  function words(text) { return (text.match(/[A-Za-z0-9][A-Za-z0-9'’\-]*/g) || []).length; }

  function mostlyCaps(text) {
    var letters = text.replace(/[^A-Za-z]/g, "");
    if (letters.length < 12) return false;
    return letters.replace(/[^A-Z]/g, "").length / letters.length > 0.6;
  }

  function sentences(text) {
    var out = [], s = 0;
    for (var i = 0; i < text.length; i++) {
      var c = text.charAt(i);
      var end = c === "\n" || (/[.!?]/.test(c) && (i + 1 === text.length || /[\s"”’)]/.test(text.charAt(i + 1))));
      if (end) { out.push([s, i + 1]); s = i + 1; }
    }
    if (s < text.length) out.push([s, text.length]);
    return out;
  }

  // Keep the shape of the original: Title Case stays Title Case, CAPS stay CAPS.
  function matchCase(orig, plain, titleLine, capsLine) {
    if (!plain) return plain;
    if (orig.length > 1 && orig === orig.toUpperCase() && /[A-Z]/.test(orig)) {
      // A whole headline in capitals stays in capitals. One shouted word calms down.
      if (capsLine) return plain.toUpperCase();
      orig = orig.charAt(0) + orig.slice(1).toLowerCase();
      if (!isSentenceStartFlag) orig = orig.toLowerCase();
    }
    if (/^[A-Z]/.test(orig)) {
      var out = plain.charAt(0).toUpperCase() + plain.slice(1);
      if (titleLine) out = out.replace(/(\s)([a-z])/g, function (m, sp, ch) { return sp + ch.toUpperCase(); });
      return out;
    }
    return plain;
  }

  var isSentenceStartFlag = false;
  function lineAt(orig, at) {
    var s = orig.lastIndexOf("\n", at - 1) + 1, e = orig.indexOf("\n", at);
    return orig.slice(s, e === -1 ? orig.length : e);
  }

  // Is this line written In Title Case, like a headline?
  function isTitleLine(orig, at) {
    var s = orig.lastIndexOf("\n", at - 1) + 1, e = orig.indexOf("\n", at);
    var ws = (orig.slice(s, e === -1 ? orig.length : e).match(/[A-Za-z][A-Za-z'\-]*/g) || []).filter(function (w) { return w.length > 3; });
    if (ws.length < 3) return false;
    return ws.filter(function (w) { return /^[A-Z]/.test(w); }).length / ws.length > 0.7;
  }

  // a or an, by sound. Good enough for headlines and posts.
  function article(next, orig) {
    var w = next.toLowerCase();
    var an = /^[aeiou]/.test(w) && !/^(uni|use|usu|uti|ure|eu|one|once|ubiq)/.test(w);
    if (/^(hour|honest|honou?r|heir)/.test(w)) an = true;
    if (/^(8|11|18)/.test(w)) an = true;
    var word = an ? "an" : "a";
    if (orig === orig.toUpperCase() && orig.length > 1) return word.toUpperCase();
    if (/^[A-Z]/.test(orig)) return word.charAt(0).toUpperCase() + word.slice(1);
    return word;
  }
  function fixArticles(str) {
    return str.replace(/\b(an?|An?|AN?)(\s+)([A-Za-z0-9][A-Za-z0-9'\-]*)/g, function (m, a, sp, next) {
      return article(next, a) + sp + next;
    });
  }

  /* ---------- Passes ---------- */

  function lexiconPass(src, orig) {
    var out = [];
    compiled.forEach(function (c) {
      var e = c.e, re = c.re, m;
      re.lastIndex = 0;
      while ((m = re.exec(src))) {
        if (!m[2]) { re.lastIndex++; continue; }
        var s = m.index + m[1].length, en = s + m[2].length;
        if (e.notAfter && inList(prevWord(src, s), e.notAfter)) continue;
        if (e.notBefore && inList(nextWord(src, en), e.notBefore)) continue;
        if (e.guard && !e.guard(orig, s, en)) continue;
        if (e.capBeforeIsNamed) {
          // "Treasury officials said" names a body you can check.
          var pm = orig.slice(Math.max(0, s - 40), s).match(/([A-Za-z0-9'\-]+)\s+$/);
          if (pm && /^[A-Z]/.test(pm[1]) && !NOT_NAMES[pm[1].toLowerCase()]) {
            var ps = s - pm[0].length;
            out.push({ start: ps, end: ps + pm[1].length, kind: "named", voice: pm[1].toLowerCase() });
            continue;
          }
        }
        out.push({ start: s, end: en, kind: e.kind, entry: e });
      }
    });
    return out;
  }

  // Short phrases in quote marks with nobody quoted nearby: the sneer.
  function scarePass(orig) {
    var out = [];
    var re = /(“|")([^"“”\n]{1,40}?)(”|")|(‘)([^‘’\n]{1,40}?)(’)(?![a-z])/g, m;
    while ((m = re.exec(orig))) {
      var inner = (m[2] || m[5] || "").trim();
      var n = words(inner);
      if (n < 1 || n > 3) continue;
      if (/[.!?,]$/.test(inner)) continue;
      var around = (orig.slice(Math.max(0, m.index - 30), m.index) + " " + orig.slice(m.index + m[0].length, m.index + m[0].length + 30)).toLowerCase();
      if (/\b(said|says|say|told|tells|added|according|wrote|writes|asked|replied|called it|quote)\b/.test(around)) continue;
      out.push({ start: m.index, end: m.index + m[0].length, kind: "scare", inner: inner });
    }
    return out;
  }

  // A headline that asks: "Could your savings vanish?"
  function questionPass(orig) {
    var line = orig.split("\n")[0];
    var trimmed = line.replace(/\s+$/, "");
    if (!/\?$/.test(trimmed)) return [];
    if (words(trimmed) > 18) return [];
    var at = trimmed.length - 1;
    return [{ start: at, end: at + 1, kind: "question" }];
  }

  function tokenise(orig) {
    var toks = [], re = /[A-Za-z0-9][A-Za-z0-9'’\-]*/g, m, sent = 0, last = 0;
    while ((m = re.exec(orig))) {
      var gap = orig.slice(last, m.index);
      if (/[.!?\n]/.test(gap)) sent++;
      toks.push({ w: m[0], lw: m[0].toLowerCase(), start: m.index, end: m.index + m[0].length, sent: sent, first: false });
      last = m.index + m[0].length;
    }
    for (var i = 0; i < toks.length; i++) toks[i].first = i === 0 || toks[i - 1].sent !== toks[i].sent;
    return toks;
  }

  // Who is speaking? A name you can check, or nobody in particular.
  function sourcePass(orig, taken) {
    if (mostlyCaps(orig)) return [];
    function vagueJustBefore(t) {
      return taken.some(function (m) {
        return m.kind === "vague" && m.end <= t.start && t.start - m.end < 45 && !/[.!?\n]/.test(orig.slice(m.end, t.start));
      });
    }
    var toks = tokenise(orig), out = [];

    function isName(t) {
      if (!/^[A-Z]/.test(t.w)) return false;
      if (NOT_NAMES[t.lw]) return false;
      return true;
    }
    function nameRun(j) {
      var a = j, b = j;
      while (a - 1 >= 0 && toks[a - 1].sent === toks[j].sent &&
        (isName(toks[a - 1]) || (JOINERS[toks[a - 1].lw] && a - 2 >= 0 && isName(toks[a - 2])))) a--;
      while (b + 1 < toks.length && toks[b + 1].sent === toks[j].sent &&
        (isName(toks[b + 1]) || (JOINERS[toks[b + 1].lw] && b + 2 < toks.length && isName(toks[b + 2])))) b++;
      while (a < b && JOINERS[toks[a].lw]) a++;
      while (b > a && JOINERS[toks[b].lw]) b--;
      return [a, b];
    }

    for (var i = 0; i < toks.length; i++) {
      var t = toks[i];
      if (!SPEECH[t.w]) continue;                         // lowercase speech verbs only
      if (vagueJustBefore(t)) continue;                   // "sources close to the Ministry say" is still unnamed
      var forwardOnly = t.lw === "according";
      if (forwardOnly && !(toks[i + 1] && toks[i + 1].lw === "to")) continue;
      var found = null, institution = null;
      for (var d = 1; d <= 6 && !found; d++) {
        var js = forwardOnly ? [i + 1 + d] : [i - d, i + d];
        for (var k = 0; k < js.length && !found; k++) {
          var j = js[k];
          if (j < 0 || j >= toks.length || toks[j].sent !== t.sent) continue;
          var u = toks[j];
          if (VAGUE_NOUNS[u.lw]) {
            var a0 = j;
            if (j - 1 >= 0 && toks[j - 1].sent === u.sent && /^(a|an|one|the|some|senior|several|two|three|other|many)$/.test(toks[j - 1].lw)) a0 = j - 1;
            // "A spokesperson for the Home Office" names the body behind them.
            var after = toks[j + 1], after2 = toks[j + 2];
            var before = toks[j - 1];
            if (after && after.lw === "for" && after2 && (isName(after2) || (after2.lw === "the" && toks[j + 3] && isName(toks[j + 3])))) {
              var r0 = nameRun(after2.lw === "the" ? j + 3 : j + 2);
              found = { start: toks[r0[0]].start, end: toks[r0[1]].end, kind: "named" };
            } else if (before && before.sent === u.sent && isName(before)) {
              // "Treasury officials" is a body you can check.
              var r1 = nameRun(j - 1);
              found = { start: toks[r1[0]].start, end: toks[r1[1]].end, kind: "named" };
            } else {
              found = { start: toks[a0].start, end: u.end, kind: "vague" };
            }
          } else if (isName(u) && !(u.first && NOT_NAMES[u.lw])) {
            var r = nameRun(j);
            found = { start: toks[r[0]].start, end: toks[r[1]].end, kind: "named" };
          } else if (INSTITUTIONS[u.lw] && !institution) {
            // Keep looking: a real name nearby is better than "the council".
            institution = { start: u.start, end: u.end, kind: "named" };
          }
        }
      }
      if (!found) found = institution;
      if (found && found.end - found.start < 80) {
        if (found.kind === "named") found.voice = orig.slice(found.start, found.end).toLowerCase();
        out.push(found);
      }
    }
    return out;
  }

  function passivePass(src) {
    var out = [], m;
    PASSIVE.lastIndex = 0;
    while ((m = PASSIVE.exec(src))) {
      var part = m[3].toLowerCase();
      if (NOT_PASSIVE[part]) continue;
      var s = m.index, e = m.index + m[0].length;
      var rest = src.slice(e, e + 90);
      var stop = rest.search(/[.!?;\n]/);
      var tail = stop === -1 ? rest : rest.slice(0, stop);
      if (/\bby\b/i.test(tail)) continue;                    // the actor is named
      if (/^\s+to\b/i.test(rest) && /^(used|supposed|set|going|due)$/.test(part)) continue;
      out.push({ start: s, end: e, kind: "passive" });
    }
    return out;
  }

  var BASELINE = /\b(from|since|compared|than|versus|vs|against|year[- ]on[- ]year|a year (ago|earlier)|last (year|month|week|quarter)|previous|in (19|20)\d\d)\b/i;
  function numberPass(src) {
    var out = [];
    sentences(src).forEach(function (r) {
      var sent = src.slice(r[0], r[1]);
      if (BASELINE.test(sent)) return;
      var re = /(?:[£$€]?\d[\d,]*(?:\.\d+)?)\s?(?:%|per\s?cent|percent)|\b(?:doubled|tripled|trebled|quadrupled|halved|tenfold|ten-fold)\b/gi, m;
      while ((m = re.exec(sent))) {
        var s = r[0] + m.index;
        if (s > 0 && /[A-Za-z0-9.]/.test(src.charAt(s - 1)) && /^\d/.test(m[0])) continue;
        out.push({ start: s, end: s + m[0].length, kind: "number" });
      }
    });
    return out;
  }

  /* ---------- Plain words ---------- */

  function planRewrites(orig, marks) {
    var starts = {};
    marks.forEach(function (m) { starts[m.start] = true; });
    marks.forEach(function (m) {
      m.rw = false;
      if (!m.entry || m.entry.plain === null) return;
      var plain = m.entry.plain;
      var text = orig.slice(m.start, m.end);
      if (plain !== "") {
        m.rw = true;
        isSentenceStartFlag = isSentenceStart(orig, m.start) || isTitleLine(orig, m.start);
        m.rText = matchCase(text, plain, isTitleLine(orig, m.start), mostlyCaps(lineAt(orig, m.start)));
        // "soared 300%" reads better as "rose 300%" than "rose sharply 300%".
        if (/ sharply$/i.test(m.rText) && /^\s+[£$€]?\d/.test(orig.slice(m.end))) m.rText = m.rText.replace(/ sharply$/i, "");
        return;
      }
      // Cutting a word. Take the space after it, or before it if it ends a phrase.
      var after = orig.slice(m.end).match(/^[ \t]+(?=[A-Za-z0-9£$€])/);
      if (after) {
        m.rw = true;
        m.post = m.end + after[0].length;
        m.rText = "";
        // "Shocking new figures" becomes "New figures".
        var capital = /^[A-Z]/.test(text) && isSentenceStart(orig, m.start);
        var nextCh = orig.charAt(m.post);
        if (capital && /[a-z]/.test(nextCh) && !starts[m.post]) {
          m.post += 1;
          m.rText = nextCh.toUpperCase();
        }
        return;
      }
      if (m.entry.adv) {
        var before = orig.slice(0, m.start).match(/[ \t]+$/);
        if (before) {
          m.rw = true;
          m.pre = m.start - before[0].length;
          m.rText = "";
        }
      }
    });
    // An extended edge must not run into a neighbour.
    marks.forEach(function (m) {
      marks.forEach(function (o) {
        if (o === m) return;
        if (m.post > m.end && o.start < m.post && o.start >= m.end) { m.post = m.end; if (m.rText && m.rText.length === 1 && !m.entry.plain) m.rText = ""; }
        if (m.pre < m.start && o.end > m.pre && o.end <= m.start) m.pre = m.start;
      });
    });
  }

  function buildPlain(orig, marks) {
    var out = "", at = 0;
    marks.slice().sort(function (a, b) { return a.pre - b.pre; }).forEach(function (m) {
      if (!m.rw) return;
      out += orig.slice(at, m.pre) + m.rText;
      at = m.post;
    });
    out += orig.slice(at);
    return fixArticles(out).replace(/[ \t]{2,}/g, " ");
  }

  /* ---------- Heat ---------- */

  function heatOf(marks, nWords) {
    var sum = 0;
    marks.forEach(function (m) { sum += (K[m.kind] && K[m.kind].weight) || 0; });
    var raw = sum * 100 / Math.max(nWords, 8);
    return Math.round(100 * (1 - Math.exp(-raw / 14)));
  }
  function heatWord(h) {
    if (h < 15) return "Plain";
    if (h < 40) return "Coloured";
    if (h < 70) return "Loaded";
    return "Overheated";
  }

  /* ---------- Questions ---------- */

  function snip(orig, m) {
    var s = orig.slice(m.start, m.end).replace(/\s+/g, " ").trim();
    return s.length > 44 ? s.slice(0, 42) + "…" : s;
  }

  var ASK = {
    passive: function (s) { return "“" + s + "”. By whom?"; },
    vague: function (s, m) { return "“" + s + "”. " + ((m.entry && m.entry.ask) || "Who, exactly?"); },
    number: function (s) { return "“" + s + "”. Compared to what, and since when?"; },
    ceiling: function (s) { return "“" + s + "”. That is the most it could be. What is the likely figure?"; },
    record: function (s) { return "“" + s + "”. Since when?"; },
    reaction: function (s) { return "“" + s + "”. Whose, and how many people?"; },
    label: function (s) { return "“" + s + "”. What did they actually do or say?"; },
    hedge: function (s, m) { return "“" + s + "”. " + ((m.entry && m.entry.ask) || "Is it happening, or might it?"); },
    scare: function (s) { return s + ". Why the quote marks? Who said it?"; },
    question: function () { return "The headline asks a question. If the answer were yes, it would say so."; }
  };
  var ASK_ORDER = ["passive", "vague", "number", "ceiling", "record", "question", "reaction", "label", "scare", "hedge"];

  function buildQuestions(orig, marks, stats) {
    var qs = [];
    ASK_ORDER.forEach(function (kind) {
      var seen = 0;
      marks.forEach(function (m) {
        if (m.kind !== kind || seen >= 2) return;
        var key = snip(orig, m).toLowerCase();
        if (qs.some(function (q) { return q.key === key; })) return;
        qs.push({ text: ASK[kind](snip(orig, m), m), i: m.i, kind: kind, key: key });
        seen++;
      });
    });

    var doc = [];
    if (stats.named === 0 && stats.vague === 0 && stats.words >= 8) doc.push({ text: "Nobody is named as the source. Who is saying this?", kind: "doc" });
    else if (stats.named === 0 && stats.vague > 0) doc.push({ text: "Every source is unnamed. Can any of it be checked?", kind: "doc" });
    if (stats.voices === 1 && stats.words >= 40) doc.push({ text: "Only one voice is heard. Who would tell it differently?", kind: "doc" });
    if (stats.words >= 40) {
      if (!stats.hasDate) doc.push({ text: "When did this happen? No date or time is given.", kind: "doc" });
      if (!stats.hasPlace) doc.push({ text: "Where did this happen? No place is named.", kind: "doc" });
    } else if (!stats.hasDate || !stats.hasPlace) {
      doc.push({ text: "A headline cannot carry the whole story. Read past it for who, when and where.", kind: "doc" });
    }

    var all = qs.slice(0, Math.max(3, 8 - doc.length)).concat(doc).slice(0, 9);
    all.forEach(function (q) { if (q.i === undefined) q.i = -1; delete q.key; });
    return all;
  }

  var DATE = /\b(monday|tuesday|wednesday|thursday|friday|saturday|sunday|yesterday|today|tonight|this (morning|afternoon|evening|week|month|year)|last (night|week|month|year)|january|february|march|april|june|july|august|september|october|november|december|(19|20)\d\d|\d{1,2}[:.]\d{2}\s?(am|pm)?)\b/i;
  var PLACE = /\b(?:in|at|near|across|outside|inside|from|off)\s+(?:the\s+)?[A-Z][a-z]/;

  /* ---------- The reader ---------- */

  function scan(orig, lite) {
    var src = orig.replace(/[’‘]/g, "'");
    var taken = [];
    accept(lexiconPass(src, orig), taken);
    var scares = scarePass(orig), qmark = questionPass(orig);
    accept(qmark, taken);
    var scareHidden = 0;
    scares.forEach(function (s) {
      if (overlaps(taken, s.start, s.end)) scareHidden++;
      else { s.pre = s.start; s.post = s.end; taken.push(s); }
    });
    if (!lite) {
      accept(sourcePass(orig, taken), taken);
      accept(passivePass(src), taken);
      accept(numberPass(src), taken);
    }
    taken.sort(function (a, b) { return a.start - b.start; });
    taken.forEach(function (m, i) {
      m.i = i;
      m.lens = K[m.kind].lens;
      m.text = orig.slice(m.start, m.end);
    });
    return { marks: taken, scareHidden: scareHidden };
  }

  function analyse(input) {
    var orig = String(input || "").replace(/\r\n?/g, "\n");
    var res = scan(orig, false);
    var marks = res.marks;
    planRewrites(orig, marks);

    var nWords = words(orig);
    var heatMarks = marks.slice();
    for (var h = 0; h < res.scareHidden; h++) heatMarks.push({ kind: "scare" });
    var heat = heatOf(heatMarks, nWords);

    var plain = buildPlain(orig, marks);
    var plainScan = scan(plain, true);
    var plainHeat = Math.min(heat, heatOf(plainScan.marks, Math.max(words(plain), 1)));

    var voices = Object.create(null);
    marks.forEach(function (m) { if (m.kind === "named") voices[m.voice || m.text.toLowerCase()] = true; });

    var stats = {
      words: nWords,
      heat: heat,
      heatWord: heatWord(heat),
      plainHeat: plainHeat,
      plainHeatWord: heatWord(plainHeat),
      named: marks.filter(function (m) { return m.kind === "named"; }).length,
      vague: marks.filter(function (m) { return m.kind === "vague"; }).length,
      voices: Object.keys(voices).length,
      frame: marks.filter(function (m) { return m.lens === "frame"; }).length,
      rewrites: marks.filter(function (m) { return m.rw; }).length,
      hasDate: DATE.test(orig),
      hasPlace: PLACE.test(orig)
    };

    var questions = buildQuestions(orig, marks, stats);
    stats.gaps = questions.length;

    return { text: orig, marks: marks, plain: plain, stats: stats, questions: questions };
  }

  // Two versions of one story, side by side.
  function compare(a, b) {
    var A = analyse(a), B = analyse(b);
    function frameWords(r) {
      var o = Object.create(null);
      r.marks.forEach(function (m) { if (m.lens === "frame" && m.kind !== "question") o[m.text.toLowerCase().replace(/\s+/g, " ")] = true; });
      return o;
    }
    var fa = frameWords(A), fb = frameWords(B);
    var onlyA = Object.keys(fa).filter(function (w) { return !fb[w]; });
    var onlyB = Object.keys(fb).filter(function (w) { return !fa[w]; });

    var lines = [];
    var d = A.stats.heat - B.stats.heat;
    if (Math.abs(d) < 10) lines.push("Both run at about the same heat: " + A.stats.heat + " and " + B.stats.heat + ".");
    else lines.push((d > 0 ? "A" : "B") + " runs hotter: heat " + Math.max(A.stats.heat, B.stats.heat) + " against " + Math.min(A.stats.heat, B.stats.heat) + ".");
    function src(r) { return r.stats.named === 0 ? "names no one" : "names " + r.stats.named + (r.stats.named === 1 ? " source" : " sources"); }
    lines.push("A " + src(A) + ". B " + src(B) + ".");
    if (A.stats.vague || B.stats.vague) lines.push("Unnamed sources: " + A.stats.vague + " in A, " + B.stats.vague + " in B.");
    if (onlyA.length) lines.push("Only A says: " + onlyA.slice(0, 8).join(", ") + ".");
    if (onlyB.length) lines.push("Only B says: " + onlyB.slice(0, 8).join(", ") + ".");
    if (A.stats.frame && B.stats.frame && onlyA.length && onlyB.length) lines.push("Same event, different words. The words are where the story is being told to you.");
    return { a: A, b: B, lines: lines };
  }

  var API = { analyse: analyse, compare: compare, kinds: K, fixArticles: fixArticles, article: article };
  if (typeof module === "object" && module.exports) module.exports = API;
  else (root.OS = root.OS || {}).read = API;
})(this);
