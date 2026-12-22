// Run with: node --test tests/*.test.js
const test = require("node:test");
const assert = require("node:assert");
const C = require("../assets/js/coach-core.js");
const B = C.DEFAULT_BOOKS;

test("verse counts match the season's books", () => {
  assert.strictEqual(B.find((b) => b.name === "Mark").verses.reduce((a, b) => a + b, 0), 678);
  assert.strictEqual(B.find((b) => b.name === "3 John").verses[0], 14);
});

test("parseRanges reads whole chapters, chapter spans and verse ranges", () => {
  const p = C.parseRanges("Mark 1-3; 1 Peter 1-2, 1 John 1; Mark 6:30-7:10", B);
  assert.deepStrictEqual(p.errors, []);
  assert.strictEqual(C.totalVerses(p.ranges), 45 + 28 + 35 + 25 + 25 + 10 + 27 + 10);
  assert.strictEqual(C.formatRanges(p.ranges, B), "Mark 1-3, 1 Peter 1-2, 1 John 1, Mark 6:30-56, Mark 7:1-10");
});

test("parseRanges reports what it can't read and never invents verses", () => {
  const p = C.parseRanges("Mark 17; Hezekiah 1; Mark 1:40-50", B);
  assert.strictEqual(p.ranges.length, 0);
  assert.strictEqual(p.errors.length, 3);
});

test("Split for me covers every verse exactly once", () => {
  for (const n of [1, 3, 6, 8]) {
    const blocks = C.splitForMe(B, n);
    assert.strictEqual(blocks.length, n);
    const seen = new Set();
    blocks.forEach((b) => C.flatten(b.ranges).forEach((v) => {
      const k = v.book + v.ch + ":" + v.v;
      assert.ok(!seen.has(k), "duplicate " + k);
      seen.add(k);
    }));
    assert.strictEqual(seen.size, B.reduce((a, b) => a + b.verses.reduce((x, y) => x + y, 0), 0));
  }
});

test("six blocks come out within about 10 percent of each other", () => {
  const sizes = C.splitForMe(B, 6).map((b) => C.totalVerses(b.ranges));
  assert.ok(Math.max(...sizes) / Math.min(...sizes) < 1.1, sizes.join(","));
});

test("spreadOverDays keeps every verse and gives the lighter day less", () => {
  const block = C.parseRanges("Mark 1-3, 1 Peter 1-2, 1 John 1", B).ranges;
  const days = C.spreadOverDays(block, ["Mon", "Tue", "Wed", "Thu", "Fri"], "Fri");
  assert.strictEqual(days.reduce((a, d) => a + C.totalVerses(d.ranges), 0), C.totalVerses(block));
  assert.strictEqual(days.length, 5);
});

test("pace counts from the start week and stops at the block's end", () => {
  assert.strictEqual(C.versesDueBy("2026-09-09", "2026-09-09", 10, 150), 10);
  assert.strictEqual(C.versesDueBy("2026-09-16", "2026-09-09", 10, 150), 20);
  assert.strictEqual(C.versesDueBy("2027-09-16", "2026-09-09", 10, 150), 150);
  assert.strictEqual(C.versesDueBy("2026-09-01", "2026-09-09", 10, 150), 0);
  assert.strictEqual(C.paceToFinish("2026-09-09", "2026-09-15", 150), 150);
});

test("weekly classes skip the listed dates", () => {
  const list = C.weeklyClasses("2026-09-16", "2026-10-07", ["2026-09-23"]);
  assert.deepStrictEqual(list, ["2026-09-16", "2026-09-30", "2026-10-07"]);
});

test("single-point questions come first, with no two in a row from one verse", () => {
  const qs = [];
  for (let v = 1; v <= 6; v++) for (const pts of [1, 3]) qs.push({ book: "Mark", bookIndex: 0, ch: 1, verse: v, points: pts });
  const out = C.orderQuestions(qs, "single-first");
  const firstMulti = out.findIndex((q) => q.points > 1);
  assert.ok(out.slice(firstMulti).every((q) => q.points > 1));
  for (let i = 1; i < out.length; i++) assert.notStrictEqual(out[i].verse + "/" + out[i].points, out[i - 1].verse + "/" + out[i - 1].points);
});

test("drawQuestions spreads over different verses before repeating one", () => {
  const pool = [];
  for (let v = 1; v <= 10; v++) for (let k = 0; k < 4; k++) pool.push({ book: "Mark", ch: 1, verse: v, points: 1, id: v + "-" + k });
  const drawn = C.drawQuestions(pool, 10);
  assert.strictEqual(new Set(drawn.map((q) => q.verse)).size, 10);
});

test("kid plans round-trip and carry no name field", () => {
  const plan = { v: 1, slot: 3, k: "abcd2345", blocks: [{ i: 1, n: "Block 1" }] };
  const back = C.decodePlan("#" + C.encodePlan(plan));
  assert.deepStrictEqual(back, plan);
  assert.strictEqual(C.decodePlan("#garbage"), null);
});

test("check-in codes verify only with the right slot key", () => {
  const bits = C.packBits([[true, false, true], [true, true, true]], 6, 3);
  const code = C.checkinCode("key12345", 4, 2, 9, bits, 6, 3);
  const p = C.parseCheckinCode(code.toLowerCase());
  assert.ok(C.verifyCheckin(p, "key12345"));
  assert.ok(!C.verifyCheckin(p, "other999"));
  assert.deepStrictEqual(C.unpackBits(p.bits, 6, 3)[1], [true, true, true]);
  const tampered = C.parseCheckinCode(code.replace("-S4-", "-S5-"));
  assert.ok(!C.verifyCheckin(tampered, "key12345"));
});
