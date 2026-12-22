// Run with: node --test tests/*.test.js
const test = require("node:test");
const assert = require("node:assert");
const C = require("../assets/js/coach-core.js");
const S = require("../assets/js/coach-shared.js");

let n = 0;
const newId = () => `id${++n}`;
const helpers = { uid: () => `c${++n}`, newKey: () => `k${++n}` };

function coach() {
  const books = C.clone(C.DEFAULT_BOOKS);
  return {
    season: { name: "2026-2027", books, blocks: [
      { id: "b1", name: "Block 1", ranges: [C.parseRanges("Mark 1-2", books).ranges[0], C.parseRanges("Mark 2", books).ranges[0]], commentary: "Mark" },
      { id: "b2", name: "Block 2", ranges: C.parseRanges("Mark 3:1-12", books).ranges, commentary: "" },
    ] },
    teams: [{ id: "t1", name: "Eagles", type: "competition", size: 2, alternates: 1, members: [
      { slot: 1, alt: false, name: "Sam", blocks: ["b1", "b2"], key: "k" },
      { slot: 2, alt: false, name: "", blocks: ["b2"], key: "k" },
      { slot: 3, alt: true, altNo: 1, name: "Ana", blocks: [], key: "k" },
    ] }],
  };
}
const empty = () => ({ seasons: [], blocks: [], teams: [] });

test("ranges convert both ways, whole chapters as whole chapters", () => {
  const books = C.DEFAULT_BOOKS;
  const shared = S.toSharedRanges(C.parseRanges("Mark 1; Mark 2:1-5", books).ranges, books);
  assert.deepStrictEqual(shared, [{ book: "41-mark", chapter: 1 }, { book: "41-mark", chapter: 2, from: 1, to: 5 }]);
  assert.deepStrictEqual(S.toCoachRanges([...shared, { book: "41-mark", chapter: 0 }, { book: "99-x", chapter: 1 }], books), [
    { book: "Mark", ch: 1, from: 1, to: 45 },
    { book: "Mark", ch: 2, from: 1, to: 5 },
  ]);
});

test("a first link to an empty list puts all of Coach's blocks and teams there", () => {
  const c = coach();
  const link = S.linkUp(c, empty(), null, newId);
  const out = S.toShared(c, empty(), link);
  assert.strictEqual(out.seasons.length, 1);
  assert.strictEqual(out.seasons[0].yearId, "2026-current");
  assert.deepStrictEqual(out.blocks.map((b) => b.name), ["Block 1", "Block 2"]);
  assert.notStrictEqual(out.blocks[0].id, "b1", "short Coach ids get new shared ids");
  const team = out.teams[0];
  assert.deepStrictEqual(team.slots.map((s) => [s.number, s.alternate, s.name]), [[1, false, "Sam"], [2, false, null], [1, true, "Ana"]]);
  assert.deepStrictEqual(team.slots[0].blockIds, [link.blocks.b1, link.blocks.b2]);
});

test("Coach joins the season and blocks already in the list by name, and takes their verses", () => {
  const c = coach();
  const shared = {
    seasons: [{ id: "S", yearId: "2026-current", name: "2026-2027" }],
    blocks: [
      { id: "X1", seasonId: "S", name: "block 1", order: 0, ranges: [{ book: "41-mark", chapter: 0 }, { book: "41-mark", chapter: 4 }] },
      { id: "X9", seasonId: "S", name: "Block 9", order: 8, ranges: [{ book: "60-1-peter", chapter: 1 }] },
    ],
    teams: [],
  };
  const link = S.linkUp(c, shared, null, newId);
  assert.strictEqual(link.seasonId, "S");
  assert.strictEqual(link.blocks.b1, "X1");
  assert.ok(S.fromShared(c, shared, link, helpers));
  assert.strictEqual(c.season.blocks[0].name, "block 1");
  assert.deepStrictEqual(c.season.blocks[0].ranges, [{ book: "Mark", ch: 4, from: 1, to: 41 }]);
  assert.strictEqual(c.season.blocks[0].commentary, "Mark", "Coach's own commentary pick stays");
  assert.deepStrictEqual(c.season.blocks.map((b) => b.name), ["block 1", "Block 2", "Block 9"]);
  const out = S.toShared(c, shared, link);
  assert.deepStrictEqual(out.blocks.map((b) => b.name), ["Block 2"], "only what the list doesn't have yet");
  assert.strictEqual(S.fromShared(c, shared, link, helpers), false, "nothing new the second time");
});

test("a change in Coach goes to the list and keeps commentary another site added", () => {
  const c = coach();
  let link = S.linkUp(c, empty(), null, newId);
  const first = S.toShared(c, empty(), link);
  const shared = { seasons: first.seasons, blocks: first.blocks.map((b) => ({ ...b, ranges: [...b.ranges, { book: "41-mark", chapter: 0 }] })), teams: first.teams };
  assert.deepStrictEqual(S.toShared(c, shared, link), { seasons: [], blocks: [], teams: [] });
  c.season.blocks[1].ranges = C.parseRanges("Mark 3", c.season.books).ranges;
  const out = S.toShared(c, shared, link);
  assert.deepStrictEqual(out.blocks[0].ranges, [{ book: "41-mark", chapter: 3 }, { book: "41-mark", chapter: 0 }]);
});

test("team changes from other sites reach Coach, and new members get kid keys", () => {
  const c = coach();
  const link = S.linkUp(c, empty(), null, newId);
  const first = S.toShared(c, empty(), link);
  const team = { ...first.teams[0], name: "Eagles A", slots: [...first.teams[0].slots, { number: 3, alternate: false, name: "Lee", blockIds: [link.blocks.b2] }] };
  team.slots[1] = { ...team.slots[1], name: "Max" };
  const shared = { seasons: first.seasons, blocks: first.blocks, teams: [team] };
  assert.ok(S.fromShared(c, shared, link, helpers));
  const t = c.teams[0];
  assert.strictEqual(t.name, "Eagles A");
  assert.deepStrictEqual(t.members.map((m) => [m.slot, m.alt, m.name]), [[1, false, "Sam"], [2, false, "Max"], [3, false, "Lee"], [4, true, "Ana"]]);
  assert.strictEqual(t.size, 3);
  assert.ok(t.members[2].key);
  assert.deepStrictEqual(t.members[2].blocks, ["b2"]);
});

test("nothing is lost: a name stays when the list has none, and removed items aren't brought back", () => {
  const c = coach();
  let link = S.linkUp(c, empty(), null, newId);
  const first = S.toShared(c, empty(), link);
  const noNames = { ...first, teams: first.teams.map((t) => ({ ...t, slots: t.slots.map((s) => ({ ...s, name: null })) })) };
  S.fromShared(c, noNames, link, helpers);
  assert.strictEqual(c.teams[0].members[0].name, "Sam");
  // Coach removes Block 2 and the team: the list keeps them, Coach doesn't bring them back
  c.season.blocks.splice(1, 1);
  c.teams = [];
  link = S.linkUp(c, first, link, newId);
  assert.strictEqual(S.fromShared(c, first, link, helpers), false);
  assert.strictEqual(c.season.blocks.length, 1);
  assert.strictEqual(c.teams.length, 0);
});

test("a block emptied elsewhere keeps Coach's verses", () => {
  const c = coach();
  const link = S.linkUp(c, empty(), null, newId);
  const first = S.toShared(c, empty(), link);
  const shared = { ...first, blocks: first.blocks.map((b) => ({ ...b, ranges: [] })) };
  S.fromShared(c, shared, link, helpers);
  assert.strictEqual(C.totalVerses(c.season.blocks[0].ranges), 45 + 28);
});
