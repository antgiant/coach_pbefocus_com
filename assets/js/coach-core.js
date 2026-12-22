/*
 * PBE Coach core: pure functions with no page access, so they run in the browser
 * and in Node tests alike. Season and block math, schedules and pace, question
 * order, kid links and check-in codes.
 */
(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) { module.exports = api; }
  else { root.CoachCore = api; }
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  /* ---- Default season: NKJV verse counts, matching quiz.pbefocus.com's question manifest ---- */
  var DEFAULT_BOOKS = [
    { id: "41-mark", name: "Mark", verses: [45, 28, 35, 41, 43, 56, 37, 38, 50, 52, 33, 44, 37, 72, 47, 20] },
    { id: "60-1-peter", name: "1 Peter", verses: [25, 25, 22, 19, 14] },
    { id: "61-2-peter", name: "2 Peter", verses: [21, 22, 18] },
    { id: "62-1-john", name: "1 John", verses: [10, 29, 24, 21, 21] },
    { id: "63-2-john", name: "2 John", verses: [13] },
    { id: "64-3-john", name: "3 John", verses: [14] }
  ];

  var WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

  function clone(x) { return JSON.parse(JSON.stringify(x)); }

  function bookByName(books, name) {
    var n = String(name || "").toLowerCase().replace(/\s+/g, " ").trim();
    for (var i = 0; i < books.length; i++) {
      if (books[i].name.toLowerCase() === n) return books[i];
    }
    return null;
  }

  function chapterVerses(books, bookName, ch) {
    var b = bookByName(books, bookName);
    if (!b || ch < 1 || ch > b.verses.length) return 0;
    return b.verses[ch - 1];
  }

  /* A range is { book, ch, from, to } inside one chapter. */
  function rangeSize(r) { return Math.max(0, r.to - r.from + 1); }

  function totalVerses(ranges) {
    var t = 0;
    for (var i = 0; i < (ranges || []).length; i++) t += rangeSize(ranges[i]);
    return t;
  }

  function fullChapter(books, book, ch) {
    return { book: book, ch: ch, from: 1, to: chapterVerses(books, book, ch) };
  }

  /*
   * Parse text such as "Mark 1-3; 1 Peter 1-2, 1 John 1; Mark 6:1-29; Mark 6:30-7:10".
   * Returns { ranges, errors }. Book names may contain a leading number.
   */
  function parseRanges(text, books) {
    var out = [], errors = [];
    var parts = String(text || "").split(/[;,\n]+/);
    var lastBook = null;
    for (var i = 0; i < parts.length; i++) {
      var raw = parts[i].trim().replace(/[\u2013\u2014]/g, "-");
      if (!raw) continue;
      var m = raw.match(/^((?:[1-3]\s*)?[A-Za-z][A-Za-z ]*?)\s*(\d.*)$/);
      var bookName, rest;
      if (m) { bookName = m[1].trim(); rest = m[2].replace(/\s+/g, ""); }
      else if (lastBook && /^\d/.test(raw)) { bookName = lastBook; rest = raw.replace(/\s+/g, ""); }
      else { errors.push(raw); continue; }
      var b = bookByName(books, bookName);
      if (!b) { errors.push(raw); continue; }
      lastBook = b.name;
      var a = rest.match(/^(\d+)(?::(\d+))?(?:-(\d+)(?::(\d+))?)?$/);
      if (!a) { errors.push(raw); continue; }
      var c1 = +a[1], v1 = a[2] ? +a[2] : null, x = a[3] ? +a[3] : null, v2 = a[4] ? +a[4] : null;
      var c2, startV, endV;
      if (v1 === null) { c2 = x === null ? c1 : x; startV = 1; endV = null; }
      else if (v2 === null) { c2 = c1; startV = v1; endV = x === null ? v1 : x; }
      else { c2 = x; startV = v1; endV = v2; }
      if (c1 < 1 || c2 < c1 || c2 > b.verses.length) { errors.push(raw); continue; }
      for (var c = c1; c <= c2; c++) {
        var max = b.verses[c - 1];
        var f = c === c1 ? startV : 1;
        var t = c === c2 && endV !== null ? endV : max;
        if (f < 1 || t > max || t < f) { errors.push(raw); break; }
        out.push({ book: b.name, ch: c, from: f, to: t });
      }
    }
    return { ranges: out, errors: errors };
  }

  /* Format ranges back to text, joining whole chapters: "Mark 1-3, Mark 6:1-29". */
  function formatRanges(ranges, books) {
    var out = [], i = 0;
    while (i < ranges.length) {
      var r = ranges[i];
      var whole = r.from === 1 && r.to === chapterVerses(books, r.book, r.ch);
      if (whole) {
        var j = i;
        while (j + 1 < ranges.length) {
          var n = ranges[j + 1];
          if (n.book !== r.book || n.ch !== ranges[j].ch + 1) break;
          if (!(n.from === 1 && n.to === chapterVerses(books, n.book, n.ch))) break;
          j++;
        }
        out.push(r.book + " " + (j > i ? r.ch + "-" + ranges[j].ch : r.ch));
        i = j + 1;
      } else {
        out.push(r.book + " " + r.ch + ":" + (r.from === r.to ? r.from : r.from + "-" + r.to));
        i++;
      }
    }
    return out.join(", ");
  }

  /* Every verse in order, as { book, ch, v }. */
  function flatten(ranges) {
    var out = [];
    for (var i = 0; i < ranges.length; i++) {
      for (var v = ranges[i].from; v <= ranges[i].to; v++) out.push({ book: ranges[i].book, ch: ranges[i].ch, v: v });
    }
    return out;
  }

  /* Turn a run of verses back into ranges, one per chapter. */
  function unflatten(verses) {
    var out = [];
    for (var i = 0; i < verses.length; i++) {
      var x = verses[i], last = out[out.length - 1];
      if (last && last.book === x.book && last.ch === x.ch && last.to === x.v - 1) last.to = x.v;
      else out.push({ book: x.book, ch: x.ch, from: x.v, to: x.v });
    }
    return out;
  }

  /* Split a list of weights into k contiguous groups, keeping the largest group as small as possible. */
  function partition(weights, k) {
    var n = weights.length;
    if (k >= n) return weights.map(function (_, i) { return [i]; });
    var pre = [0];
    for (var i = 0; i < n; i++) pre.push(pre[i] + weights[i]);
    var INF = 1e18, dp = [], cut = [];
    for (var g = 0; g <= k; g++) { dp.push(new Array(n + 1).fill(INF)); cut.push(new Array(n + 1).fill(0)); }
    dp[0][0] = 0;
    for (g = 1; g <= k; g++) {
      for (var e = 1; e <= n; e++) {
        for (var s = g - 1; s < e; s++) {
          var cost = Math.max(dp[g - 1][s], pre[e] - pre[s]);
          // prefer more even groups when two cuts tie on the largest group
          if (cost < dp[g][e] - 1e-9) { dp[g][e] = cost; cut[g][e] = s; }
        }
      }
    }
    var groups = [], end = n;
    for (g = k; g >= 1; g--) {
      var st = cut[g][end], grp = [];
      for (var x = st; x < end; x++) grp.push(x);
      groups.unshift(grp);
      end = st;
    }
    return groups;
  }

  /*
   * "Split for me": each block gets a run of chapters from each book that is long
   * enough, so every member studies part of every book; short books go whole to
   * the lightest blocks. Story units are kept whole because cuts fall only
   * between chapters; a coach moves anything by hand afterwards.
   */
  function splitForMe(books, count) {
    var n = Math.max(1, Math.min(12, count | 0));
    var blocks = [];
    for (var i = 0; i < n; i++) blocks.push({ id: "b" + (i + 1), name: "Block " + (i + 1), ranges: [] });
    var big = books.filter(function (b) { return b.verses.length >= n; });
    var small = books.filter(function (b) { return b.verses.length < n; });
    big.forEach(function (b) {
      var groups = partition(b.verses, n);
      groups.forEach(function (grp, gi) {
        grp.forEach(function (ci) { blocks[gi].ranges.push(fullChapter(books, b.name, ci + 1)); });
      });
    });
    var chapters = [];
    small.forEach(function (b) {
      b.verses.forEach(function (v, ci) { chapters.push({ book: b.name, ch: ci + 1, v: v }); });
    });
    // largest first, each to the lightest block, keeping a book's chapters together when it fits
    chapters.sort(function (a, b) { return b.v - a.v; });
    chapters.forEach(function (c) {
      var best = 0;
      for (var j = 1; j < n; j++) if (totalVerses(blocks[j].ranges) < totalVerses(blocks[best].ranges)) best = j;
      blocks[best].ranges.push(fullChapter(books, c.book, c.ch));
    });
    var order = books.map(function (b) { return b.name; });
    blocks.forEach(function (bl) {
      bl.ranges.sort(function (a, b) { return order.indexOf(a.book) - order.indexOf(b.book) || a.ch - b.ch || a.from - b.from; });
    });
    return blocks;
  }

  /* Which book's commentary goes with each block: the first book a block has that no earlier block claimed. */
  function suggestCommentary(blocks, books) {
    var used = {};
    return blocks.map(function (bl) {
      var names = [];
      bl.ranges.forEach(function (r) { if (names.indexOf(r.book) < 0) names.push(r.book); });
      for (var i = names.length - 1; i >= 0; i--) if (!used[names[i]]) { used[names[i]] = 1; return names[i]; }
      for (var j = 0; j < books.length; j++) if (!used[books[j].name]) { used[books[j].name] = 1; return books[j].name; }
      return names[0] || "";
    });
  }

  /*
   * Spread a block's verses over its study days. The lighter day gets about 60%
   * of a normal day. A cut snaps to a chapter break when one is close, so most
   * days hold whole chapters and long chapters split across two days.
   */
  function spreadOverDays(ranges, days, lightDay) {
    var verses = flatten(ranges), n = verses.length, out = [];
    if (!days.length) return out;
    var weights = days.map(function (d) { return d === lightDay ? 0.6 : 1; });
    var wsum = weights.reduce(function (a, b) { return a + b; }, 0);
    var breaks = [];
    for (var i = 1; i < n; i++) if (verses[i].ch !== verses[i - 1].ch || verses[i].book !== verses[i - 1].book) breaks.push(i);
    var start = 0, acc = 0;
    for (var d = 0; d < days.length; d++) {
      acc += weights[d];
      var end = d === days.length - 1 ? n : Math.round(n * acc / wsum);
      var share = n * weights[d] / wsum;
      if (d < days.length - 1) {
        var best = null;
        for (var b = 0; b < breaks.length; b++) {
          var k = breaks[b];
          if (k > start && Math.abs(k - end) <= share * 0.35 && (best === null || Math.abs(k - end) < Math.abs(best - end))) best = k;
        }
        if (best !== null) end = best;
      }
      end = Math.max(start, Math.min(n, end));
      out.push({ day: days[d], ranges: unflatten(verses.slice(start, end)) });
      start = end;
    }
    return out;
  }

  /* ---- Dates (ISO yyyy-mm-dd, local) ---- */
  function parseISO(s) {
    var m = String(s || "").match(/^(\d{4})-(\d{2})-(\d{2})$/);
    return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null;
  }
  function toISO(d) {
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  }
  function daysBetween(a, b) { return Math.round((parseISO(b) - parseISO(a)) / 86400000); }
  function addDays(iso, n) { var d = parseISO(iso); d.setDate(d.getDate() + n); return toISO(d); }

  /* Weekly class dates from a start date to an end date, leaving out skipped dates. */
  function weeklyClasses(startISO, endISO, skip) {
    var out = [], skipSet = {};
    (skip || []).forEach(function (s) { skipSet[s] = 1; });
    if (!parseISO(startISO) || !parseISO(endISO)) return out;
    for (var d = startISO; daysBetween(d, endISO) >= 0 && out.length < 120; d = addDays(d, 7)) {
      if (!skipSet[d]) out.push(d);
    }
    return out;
  }

  /* Verses due by a date: pace per week counted from the season start, the first week included. */
  function versesDueBy(dateISO, startISO, pace, total) {
    if (!parseISO(dateISO) || !parseISO(startISO)) return 0;
    var days = daysBetween(startISO, dateISO);
    if (days < 0) return 0;
    var weeks = Math.floor(days / 7) + 1;
    return Math.min(total, Math.max(0, Math.round(pace * weeks)));
  }

  /* Pace needed to finish the largest block by a date. */
  function paceToFinish(startISO, finishISO, largestBlock) {
    var days = daysBetween(startISO, finishISO);
    if (!(days >= 0)) return null;
    var weeks = Math.floor(days / 7) + 1;
    return Math.ceil(largestBlock / weeks);
  }

  function firstVerses(ranges, count) { return unflatten(flatten(ranges).slice(0, Math.max(0, count))); }

  /* ---- Questions ---- */
  function shuffle(list, rnd) {
    var a = list.slice();
    rnd = rnd || Math.random;
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(rnd() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }
  function verseKey(q) { return q.book + " " + q.ch + ":" + q.verse; }
  function spreadOut(list, rnd) {
    for (var tries = 0; tries < 200; tries++) {
      var a = shuffle(list, rnd), ok = true;
      for (var i = 1; i < a.length; i++) if (verseKey(a[i]) === verseKey(a[i - 1])) { ok = false; break; }
      if (ok) return a;
    }
    return shuffle(list, rnd);
  }
  /* order: "single-first" (1-point questions first, then the rest), "shuffle" or "verse". */
  function orderQuestions(questions, order, rnd) {
    if (order === "verse") return questions.slice().sort(function (a, b) { return a.bookIndex - b.bookIndex || a.ch - b.ch || a.verse - b.verse; });
    if (order === "shuffle") return spreadOut(questions, rnd);
    var singles = questions.filter(function (q) { return q.points <= 1; });
    var multis = questions.filter(function (q) { return q.points > 1; });
    return spreadOut(singles, rnd).concat(spreadOut(multis, rnd));
  }
  /* Draw count questions so as many different verses as possible are covered. */
  function drawQuestions(pool, count, rnd) {
    var byVerse = {}, keys = [];
    pool.forEach(function (q) { var k = verseKey(q); if (!byVerse[k]) { byVerse[k] = []; keys.push(k); } byVerse[k].push(q); });
    keys = shuffle(keys, rnd);
    var out = [], round = 0;
    while (out.length < count && round < 50) {
      var added = false;
      for (var i = 0; i < keys.length && out.length < count; i++) {
        var opts = byVerse[keys[i]];
        if (opts.length > round) { out.push(shuffle(opts, rnd)[0]); opts.splice(opts.indexOf(out[out.length - 1]), 1); added = true; }
      }
      if (!added) break;
      round++;
    }
    return out;
  }

  /* ---- Links and codes ---- */
  function b64urlEncode(str) {
    var bytes = typeof TextEncoder !== "undefined" ? new TextEncoder().encode(str) : Buffer.from(str, "utf8");
    var bin = "";
    for (var i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    var b = typeof btoa === "function" ? btoa(bin) : Buffer.from(bin, "binary").toString("base64");
    return b.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }
  function b64urlDecode(s) {
    var b = String(s).replace(/-/g, "+").replace(/_/g, "/");
    while (b.length % 4) b += "=";
    var bin = typeof atob === "function" ? atob(b) : Buffer.from(b, "base64").toString("binary");
    var bytes = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return typeof TextDecoder !== "undefined" ? new TextDecoder().decode(bytes) : Buffer.from(bytes).toString("utf8");
  }

  /* A kid plan never holds a name: only the slot number, block, days and pace. */
  function encodePlan(plan) { return "p1." + b64urlEncode(JSON.stringify(plan)); }
  function decodePlan(text) {
    var s = String(text || "").replace(/^#/, "");
    if (s.indexOf("p1.") !== 0) return null;
    try { return JSON.parse(b64urlDecode(s.slice(3))); } catch (e) { return null; }
  }

  function fnv(str) {
    var h = 0x811c9dc5;
    for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
    return h >>> 0;
  }
  function randomKey(rnd) {
    var chars = "abcdefghijkmnpqrstuvwxyz23456789", out = "";
    rnd = rnd || Math.random;
    for (var i = 0; i < 8; i++) out += chars[Math.floor(rnd() * chars.length)];
    return out;
  }

  /*
   * Check-in code: "PBEC1-S{slot}-B{block}-W{week}-D{days}X{steps}-{done}-{check}". "done"
   * holds one bit per day and step, in base 36. The check value
   * comes from the slot's random key, so a code typed for another slot is caught.
   */
  function checkinCode(key, slot, block, week, bits, days, steps) {
    var body = "S" + slot + "-B" + block + "-W" + week + "-D" + days + "X" + steps + "-" + bits.toString(36);
    var chk = (fnv(key + "|" + body) % 46656).toString(36).padStart(3, "0");
    return "PBEC1-" + body + "-" + chk;
  }
  function parseCheckinCode(text) {
    var m = String(text || "").trim().toUpperCase().match(/^PBEC1-S(\d+)-B(\d+)-W(\d+)-D(\d)X(\d)-([0-9A-Z]+)-([0-9A-Z]{3})$/);
    if (!m) return null;
    return { slot: +m[1], block: +m[2], week: +m[3], days: +m[4], steps: +m[5], bits: parseInt(m[6], 36), check: m[7].toLowerCase(),
      body: "S" + m[1] + "-B" + m[2] + "-W" + m[3] + "-D" + m[4] + "X" + m[5] + "-" + m[6].toLowerCase() };
  }
  function verifyCheckin(parsed, key) {
    if (!parsed) return false;
    var chk = (fnv(key + "|" + parsed.body) % 46656).toString(36).padStart(3, "0");
    return chk === parsed.check;
  }
  function packBits(grid, days, steps) {
    // grid[dayIndex][stepIndex] = true/false
    var bits = 0, n = 0;
    for (var d = 0; d < days; d++) for (var s = 0; s < steps; s++) { if (grid[d] && grid[d][s]) bits += Math.pow(2, n); n++; }
    return bits;
  }
  function unpackBits(bits, days, steps) {
    var grid = [], n = 0;
    for (var d = 0; d < days; d++) { var row = []; for (var s = 0; s < steps; s++) { row.push(Math.floor(bits / Math.pow(2, n)) % 2 === 1); n++; } grid.push(row); }
    return grid;
  }

  /* Week number counted from the season start (week 1 is the start week). */
  function seasonWeek(startISO, dateISO) {
    var d = daysBetween(startISO, dateISO);
    return d < 0 ? 0 : Math.floor(d / 7) + 1;
  }

  return {
    DEFAULT_BOOKS: DEFAULT_BOOKS, WEEKDAYS: WEEKDAYS, clone: clone,
    bookByName: bookByName, chapterVerses: chapterVerses, totalVerses: totalVerses,
    parseRanges: parseRanges, formatRanges: formatRanges, flatten: flatten, unflatten: unflatten,
    partition: partition, splitForMe: splitForMe, suggestCommentary: suggestCommentary, spreadOverDays: spreadOverDays,
    parseISO: parseISO, toISO: toISO, daysBetween: daysBetween, addDays: addDays,
    weeklyClasses: weeklyClasses, versesDueBy: versesDueBy, paceToFinish: paceToFinish, firstVerses: firstVerses,
    shuffle: shuffle, orderQuestions: orderQuestions, drawQuestions: drawQuestions,
    encodePlan: encodePlan, decodePlan: decodePlan, randomKey: randomKey, fnv: fnv,
    checkinCode: checkinCode, parseCheckinCode: parseCheckinCode, verifyCheckin: verifyCheckin,
    packBits: packBits, unpackBits: unpackBits, seasonWeek: seasonWeek
  };
});
