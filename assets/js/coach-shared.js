/*
 * Coach and the team and block list shared by every PBEfocus.com site (assets/js/teams/, copied
 * from pbefocus.com by scripts/sync-teams.mjs there). Coach keeps its own fuller copy in
 * "pbeCoach.v1" (commentary, roles, kid keys, check-ins); these pure rules keep the season's
 * blocks and teams in step both ways:
 *
 * - linkUp pairs Coach's blocks and teams with the shared ones (by name the first time) and gives
 *   the rest new shared ids. The pairs are kept in state.sharedLink.
 * - fromShared brings changes made on other sites into Coach and adds blocks and teams made there.
 * - toShared lists what Coach has that the shared list doesn't, for the page to save there.
 *
 * Nothing is deleted on either side: removing a block or team in Coach leaves the shared one (other
 * sites may use it) and Coach won't bring it back. Before the first link, the page keeps a copy of
 * pbeCoach.v1 as it was. No page access here, so it runs under `node --test`.
 */
(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) { module.exports = api; }
  else { root.CoachShared = api; }
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  var YEAR_ID = "2026-current";

  function clean(s) { return String(s || "").toLowerCase().replace(/\s+/g, " ").trim(); }
  function same(a, b) { return JSON.stringify(a) === JSON.stringify(b); }

  function bookById(books, id) { return books.find(function (b) { return b.id === id; }) || null; }
  function bookByName(books, name) { return books.find(function (b) { return clean(b.name) === clean(name); }) || null; }

  // Coach ranges ({ book name, ch, from, to }) as shared ranges ({ book id, chapter, from?, to? })
  function toSharedRanges(ranges, books) {
    var out = [];
    (ranges || []).forEach(function (r) {
      var b = bookByName(books, r.book);
      if (!b) return;
      var whole = r.from === 1 && r.to === b.verses[r.ch - 1];
      out.push(whole ? { book: b.id, chapter: r.ch } : { book: b.id, chapter: r.ch, from: r.from, to: r.to });
    });
    return out;
  }

  // Shared ranges as Coach ranges. Commentary (chapter 0) is kept by Coach separately, so it's left out.
  function toCoachRanges(ranges, books) {
    var out = [];
    (ranges || []).forEach(function (r) {
      var b = bookById(books, r.book);
      if (!b || r.chapter < 1 || r.chapter > b.verses.length) return;
      var last = b.verses[r.chapter - 1];
      if (r.from == null) out.push({ book: b.name, ch: r.chapter, from: 1, to: last });
      else out.push({ book: b.name, ch: r.chapter, from: Math.max(1, r.from), to: Math.min(last, r.to) });
    });
    return out;
  }

  function versesOnly(ranges) { return (ranges || []).filter(function (r) { return r.chapter > 0; }); }

  function emptyLink() { return { seasonId: null, blocks: {}, teams: {}, dropped: {} }; }

  function sharedSeason(shared, link) {
    return (shared.seasons || []).find(function (s) { return s.id === link.seasonId; }) || null;
  }
  function inSeason(list, seasonId) { return (list || []).filter(function (x) { return x.seasonId === seasonId; }); }
  function sharedFor(map, id) { return map[id]; }
  function coachFor(map, sharedId) {
    for (var k in map) if (map[k] === sharedId) return k;
    return null;
  }

  /*
   * Pairs Coach's season, blocks and teams with the shared ones. Returns the link (a new object).
   * A Coach item that was linked and is gone now marks its shared item as dropped, so it isn't
   * brought back.
   */
  function linkUp(coach, shared, link, newId) {
    link = link ? JSON.parse(JSON.stringify(link)) : emptyLink();
    link.blocks = link.blocks || {}; link.teams = link.teams || {}; link.dropped = link.dropped || {};
    if (!link.seasonId) {
      var existing = (shared.seasons || []).find(function (s) { return s.yearId === YEAR_ID; });
      link.seasonId = existing ? existing.id : newId();
    }
    [["blocks", coach.season.blocks, shared.blocks], ["teams", coach.teams, shared.teams]].forEach(function (kind) {
      var map = link[kind[0]], mine = kind[1], theirs = inSeason(kind[2], link.seasonId);
      Object.keys(map).forEach(function (coachId) {
        if (!mine.some(function (x) { return x.id === coachId; })) {
          link.dropped[map[coachId]] = true;
          delete map[coachId];
        }
      });
      var taken = {};
      Object.keys(map).forEach(function (k) { taken[map[k]] = true; });
      mine.forEach(function (item) {
        if (map[item.id]) return;
        var match = theirs.find(function (t) { return !taken[t.id] && !link.dropped[t.id] && clean(t.name) === clean(item.name); });
        map[item.id] = match ? match.id : newId();
        taken[map[item.id]] = true;
      });
    });
    return link;
  }

  function memberKey(alt, number) { return (alt ? "a" : "m") + number; }
  function memberNumber(m) { return m.alt ? m.altNo : m.slot; }

  // Members first, then alternates, numbered as Coach's makeMembers does
  function renumber(team) {
    var members = team.members.filter(function (m) { return !m.alt; }).sort(function (a, b) { return a.slot - b.slot; });
    var alts = team.members.filter(function (m) { return m.alt; }).sort(function (a, b) { return a.altNo - b.altNo; });
    members.forEach(function (m, i) { m.slot = i + 1; });
    alts.forEach(function (m, i) { m.altNo = i + 1; m.slot = members.length + i + 1; });
    team.members = members.concat(alts);
    team.size = members.length;
    team.alternates = alts.length;
  }

  /*
   * Brings shared changes into Coach (mutates coach). helpers: { uid, newKey }. Returns true when
   * anything in Coach changed.
   */
  function fromShared(coach, shared, link, helpers) {
    var books = coach.season.books, changed = false;
    var season = sharedSeason(shared, link);
    if (!season) return false;
    var blockToCoach = function (sharedId) { return coachFor(link.blocks, sharedId); };

    inSeason(shared.blocks, season.id).sort(function (a, b) { return a.order - b.order; }).forEach(function (sb) {
      if (link.dropped[sb.id]) return;
      var coachId = blockToCoach(sb.id);
      var block = coachId && coach.season.blocks.find(function (b) { return b.id === coachId; });
      var ranges = toCoachRanges(sb.ranges, books);
      if (!block) {
        if (!ranges.length) return;
        block = { id: helpers.uid(), name: sb.name, ranges: ranges, commentary: "" };
        coach.season.blocks.push(block);
        link.blocks[block.id] = sb.id;
        changed = true;
        return;
      }
      if (block.name !== sb.name) { block.name = sb.name; changed = true; }
      // A block emptied elsewhere (or holding only books Coach doesn't know) keeps Coach's verses
      if (ranges.length && !same(toSharedRanges(block.ranges, books), toSharedRanges(ranges, books))) {
        block.ranges = ranges;
        changed = true;
      }
    });

    inSeason(shared.teams, season.id).sort(function (a, b) { return a.order - b.order; }).forEach(function (st) {
      if (link.dropped[st.id]) return;
      var coachId = coachFor(link.teams, st.id);
      var team = coachId && coach.teams.find(function (t) { return t.id === coachId; });
      if (!team) {
        team = { id: helpers.uid(), name: st.name, type: st.type, size: 0, alternates: 0, members: [] };
        coach.teams.push(team);
        link.teams[team.id] = st.id;
        changed = true;
      }
      if (team.name !== st.name) { team.name = st.name; changed = true; }
      if (team.type !== st.type) { team.type = st.type; changed = true; }
      var grew = false;
      st.slots.forEach(function (slot) {
        var m = team.members.find(function (x) { return !!x.alt === !!slot.alternate && memberNumber(x) === slot.number; });
        var blocks = slot.blockIds.map(blockToCoach).filter(Boolean);
        if (!m) {
          m = { slot: slot.number, alt: !!slot.alternate, name: slot.name || "", blocks: blocks, role: "", under13: false, key: helpers.newKey(), roleScores: {} };
          if (m.alt) m.altNo = slot.number;
          team.members.push(m);
          grew = true;
          changed = true;
          return;
        }
        var name = slot.name || "";
        // A member with a name in Coach keeps it when the shared slot has none (a name-free copy)
        if (name && m.name !== name) { m.name = name; changed = true; }
        // Blocks Coach doesn't have yet stay as they were until the blocks arrive
        if (blocks.length === slot.blockIds.length && !same(m.blocks, blocks)) { m.blocks = blocks; changed = true; }
      });
      if (grew) renumber(team);
    });
    return changed;
  }

  /*
   * What Coach has that the shared list doesn't: { seasons, blocks, teams } of items to put there,
   * in the shared shape (the page saves them with putSeason, putBlock and putTeam).
   */
  function toShared(coach, shared, link) {
    var books = coach.season.books, out = { seasons: [], blocks: [], teams: [] };
    if (!sharedSeason(shared, link)) out.seasons.push({ id: link.seasonId, name: String(coach.season.name || "Season").slice(0, 60), yearId: YEAR_ID });
    var theirs = function (list, id) { return (list || []).find(function (x) { return x.id === id; }) || null; };

    coach.season.blocks.forEach(function (block, i) {
      var id = sharedFor(link.blocks, block.id);
      if (!id) return;
      var existing = theirs(shared.blocks, id);
      // Keep any commentary another site put in the block
      var commentary = existing ? existing.ranges.filter(function (r) { return r.chapter === 0; }) : [];
      var ranges = toSharedRanges(block.ranges, books).concat(commentary);
      if (existing && existing.name === block.name && same(versesOnly(existing.ranges), versesOnly(ranges))) return;
      out.blocks.push({ id: id, seasonId: link.seasonId, name: block.name, order: existing ? existing.order : i, ranges: ranges });
    });

    coach.teams.forEach(function (team, i) {
      var id = sharedFor(link.teams, team.id);
      if (!id) return;
      var existing = theirs(shared.teams, id);
      var slots = team.members.map(function (m) {
        return {
          number: memberNumber(m),
          alternate: !!m.alt,
          name: m.name || null,
          blockIds: (m.blocks || []).map(function (b) { return sharedFor(link.blocks, b); }).filter(Boolean).slice(0, 3)
        };
      });
      if (existing && existing.name === team.name && existing.type === team.type &&
          same(existing.slots.map(function (s) { return [memberKey(s.alternate, s.number), s.name, s.blockIds]; }),
               slots.map(function (s) { return [memberKey(s.alternate, s.number), s.name, s.blockIds]; }))) return;
      out.teams.push({ id: id, seasonId: link.seasonId, name: team.name, type: team.type === "practice" ? "practice" : "competition", order: existing ? existing.order : i, slots: slots });
    });
    return out;
  }

  return {
    YEAR_ID: YEAR_ID, emptyLink: emptyLink, linkUp: linkUp, fromShared: fromShared, toShared: toShared,
    toSharedRanges: toSharedRanges, toCoachRanges: toCoachRanges
  };
});
