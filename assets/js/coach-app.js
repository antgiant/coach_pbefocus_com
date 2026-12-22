/*
 * PBE Coach app. Everything is saved in this browser (localStorage) under
 * "pbeCoach.v1". Names typed for team members stay on this device; kid links
 * never carry a name. The season's blocks and teams are also kept in step with
 * the team and block list shared by every PBEfocus.com site (see coach-shared.js).
 */
(function () {
  "use strict";
  var C = window.CoachCore, K = window.CoachContent;
  var STORE = "pbeCoach.v1";
  var QUIZ = "https://quiz.pbefocus.com/questions/v1/";
  var app = document.getElementById("app");
  var state;

  /* ---------------- helpers ---------------- */
  function h(tag, props) {
    var e = document.createElement(tag);
    props = props || {};
    Object.keys(props).forEach(function (k) {
      var v = props[k];
      if (v === null || v === undefined || v === false) return;
      if (k === "text") e.textContent = v;
      else if (k === "class") e.className = v;
      else if (k.slice(0, 2) === "on") e.addEventListener(k.slice(2), v);
      else if (k === "value") e.value = v;
      else if (k === "checked") e.checked = !!v;
      else e.setAttribute(k, v === true ? "" : v);
    });
    for (var i = 2; i < arguments.length; i++) add(e, arguments[i]);
    return e;
  }
  function add(parent, child) {
    if (child === null || child === undefined || child === false) return;
    if (Array.isArray(child)) { child.forEach(function (c) { add(parent, c); }); return; }
    parent.appendChild(typeof child === "string" || typeof child === "number" ? document.createTextNode(String(child)) : child);
  }
  function panel(title) {
    var p = h("section", { "class": "panel" });
    if (title) p.appendChild(typeof title === "string" ? h("h2", { text: title }) : title);
    for (var i = 1; i < arguments.length; i++) add(p, arguments[i]);
    return p;
  }
  function field(label, input, hint) {
    return h("label", { "class": "field" }, label, hint ? h("span", { "class": "hint", text: hint }) : null, h("div", null, input));
  }
  function today() { return C.toISO(new Date()); }
  function fmtDate(iso) {
    var d = C.parseISO(iso);
    return d ? d.toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric", year: "numeric" }) : "";
  }
  function uid() { return Math.random().toString(36).slice(2, 10); }
  function books() { return state.season.books; }
  function blockById(id) { return state.season.blocks.find(function (b) { return b.id === id; }); }
  function blockIndex(id) { return state.season.blocks.findIndex(function (b) { return b.id === id; }); }
  function memberLabel(m) { return (m.alt ? "Alternate " + m.altNo : "Player " + m.slot) + (m.name ? " (" + m.name + ")" : ""); }
  function shortLabel(m) { return m.name || (m.alt ? "Alt " + m.altNo : "Player " + m.slot); }

  /* ---------------- state ---------------- */
  function defaults() {
    var B = C.clone(C.DEFAULT_BOOKS);
    var blocks = C.splitForMe(B, 6);
    var com = C.suggestCommentary(blocks, B);
    blocks.forEach(function (b, i) { b.commentary = com[i]; });
    var start = "2026-09-09";
    return {
      v: 1,
      season: { name: "2026-2027", startDate: start, books: B, blocks: blocks },
      schedule: { classDay: 3, first: "2026-09-16", last: "2027-03-31", skip: [], classes: C.weeklyClasses("2026-09-16", "2027-03-31", []) },
      settings: {
        teamSize: 6, alternates: 1, blocksPerMember: 2,
        paceMode: "weekly", pace: 10, finishBy: "",
        studyDays: ["Mon", "Tue", "Wed", "Thu", "Fri"], lightDay: "Fri", commentaryDay: "Sab./Sun.",
        steps: [
          { name: "Read", sub: "Read the chapter", competition: true, practice: true },
          { name: "Questions", sub: "Learn one new question", competition: true, practice: false },
          { name: "Review", sub: "Practice previous questions", competition: true, practice: false }
        ],
        checkinCount: 10, timer: false, timerSeconds: 15, order: "single-first",
        testLevels: [{ name: "Area", date: "" }, { name: "Conference", date: "" }, { name: "Union", date: "" }, { name: "Division", date: "" }],
        roles: C.clone(K.ROLES)
      },
      lessons: { order: K.LESSONS.map(function (l) { return l.id; }), hidden: {}, custom: [], edits: {}, done: {} },
      testDayDone: {},
      teams: [],
      checkins: []
    };
  }
  function load() {
    var d = defaults(), raw = null;
    try { raw = localStorage.getItem(STORE); } catch (e) {}
    if (!raw) return d;
    try {
      var s = JSON.parse(raw);
      // fill in anything added since the data was saved, never dropping saved values
      ["season", "schedule", "settings", "lessons"].forEach(function (k) { s[k] = Object.assign({}, d[k], s[k] || {}); });
      s.teams = s.teams || []; s.checkins = s.checkins || []; s.testDayDone = s.testDayDone || {};
      return s;
    } catch (e) {
      try { localStorage.setItem(STORE + ".unreadable." + Date.now(), raw); } catch (x) {}
      return d;
    }
  }
  function save() {
    // Pair new blocks and teams with the shared list first, so the pairs are saved with them
    var pending = sharedPending();
    try { localStorage.setItem(STORE, JSON.stringify(state)); }
    catch (e) { alert("Coach couldn't save on this device: " + e.message); }
    try { localStorage.setItem(SHARED_MIRROR, JSON.stringify(toSharedShape())); } catch (e) {}
    if (pending) pushShared(pending);
  }

  /*
   * The team and block list shared by every PBEfocus.com site (assets/js/teams/, loaded after the
   * page is up). Coach keeps its own copy in pbeCoach.v1; CoachShared keeps the season's blocks and
   * teams in step both ways, by the pairs in state.sharedLink. Before the first link a copy of
   * pbeCoach.v1 is kept under pbeCoach.v1.before-shared, so nothing Coach had is lost.
   */
  var S = window.CoachShared;
  var shared = { teams: null, model: null };
  function sharedPending() {
    if (!shared.teams || shared.teams.status === "connecting") return null;
    var list = shared.teams.state;
    state.sharedLink = S.linkUp(state, list, state.sharedLink, shared.model.newId);
    var out = S.toShared(state, list, state.sharedLink);
    return out.seasons.length || out.blocks.length || out.teams.length ? out : null;
  }
  function pushShared(out) {
    var M = shared.model;
    shared.teams.update(function (list) {
      out.seasons.forEach(function (x) { list = M.putSeason(list, x); });
      out.blocks.forEach(function (x) { list = M.putBlock(list, x); });
      out.teams.forEach(function (x) { list = M.putTeam(list, x); });
      return list;
    });
  }
  function onSharedChange(list, status) {
    if (status === "connecting") return; // wait until the list kept for every site is found
    if (!state.sharedLink) {
      try {
        if (!localStorage.getItem(STORE + ".before-shared")) localStorage.setItem(STORE + ".before-shared", JSON.stringify(state));
      } catch (e) {}
    }
    state.sharedLink = S.linkUp(state, list, state.sharedLink, shared.model.newId);
    var changed = S.fromShared(state, list, state.sharedLink, { uid: uid, newKey: C.randomKey });
    save();
    // Redraw for news from other sites, but not under someone typing
    var typing = document.activeElement && /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName);
    if (changed && !typing) render();
  }
  function startShared() {
    var ready = window.Y && window.Y.Doc ? Promise.resolve() : loadScript("assets/vendor/yjs-bundle.min.js");
    ready.then(function () {
      return Promise.all([import("./teams/client.js"), import("./teams/model.js")]);
    }).then(function (mods) {
      shared.model = mods[1];
      shared.teams = mods[0].connectTeams();
      shared.teams.subscribe(onSharedChange);
    }).catch(function () { /* Coach works on its own copy as before */ });
  }
  function sharedBuilders() {
    function open(kind) {
      if (!shared.teams) { alert("The shared list is still loading. Try again in a moment."); return; }
      Promise.all([import("./teams/builders.js"), import("./teams/seasons.js")]).then(function (mods) {
        var opts = { teams: shared.teams, seasons: mods[1].SEASONS };
        if (kind === "blocks") mods[0].openBlocksBuilder(opts); else mods[0].openTeamBuilder(opts);
      });
    }
    return panel("Blocks and teams on every PBEfocus.com site",
      h("p", { "class": "muted", text: "Coach's blocks and teams are shared with Quiz, Score, Flash Cards and Karaoke on this device. These are the same Blocks and Team builders those sites use." }),
      h("button", { "class": "btn small", text: "Edit blocks", onclick: function () { open("blocks"); } }), " ",
      h("button", { "class": "btn small", text: "Edit teams", onclick: function () { open("teams"); } }));
  }

  /*
   * A copy of the season, blocks and teams in the shared "pbe.teams.v1" shape that
   * all PBEfocus.com sites will use, so the later switch to the shared list can merge
   * it without losing anything. Coach itself still reads pbeCoach.v1.
   */
  var SHARED_MIRROR = "pbe-coach-teams:v1";
  function toSharedShape() {
    var now = Date.now(), seasonId = "coach-season";
    function bookId(name) { var b = C.bookByName(books(), name); return b ? b.id : name; }
    return {
      schema: "pbe.teams.v1",
      seasons: [{ id: seasonId, name: String(state.season.name || "").slice(0, 60), yearId: "2026-current", updatedAt: now }],
      blocks: state.season.blocks.map(function (b, i) {
        return { id: b.id, seasonId: seasonId, name: b.name, order: i, updatedAt: now,
          ranges: b.ranges.map(function (r) {
            var whole = r.from === 1 && r.to === C.chapterVerses(books(), r.book, r.ch);
            return whole ? { book: bookId(r.book), chapter: r.ch } : { book: bookId(r.book), chapter: r.ch, from: r.from, to: r.to };
          }) };
      }),
      teams: state.teams.map(function (t, i) {
        return { id: t.id, seasonId: seasonId, name: t.name, type: t.type, order: i, updatedAt: now,
          slots: t.members.map(function (m) { return { number: m.slot, alternate: !!m.alt, name: m.name || null, blockIds: m.blocks.slice(0, 3) }; }) };
      }),
      selection: {},
      deleted: {}
    };
  }

  /* ---------------- season math ---------------- */
  function pace() {
    var s = state.settings;
    if (s.paceMode === "finish" && s.finishBy) {
      var largest = Math.max.apply(null, state.season.blocks.map(function (b) { return C.totalVerses(b.ranges); }).concat([0]));
      return C.paceToFinish(state.season.startDate, s.finishBy, largest) || s.pace;
    }
    return Number(s.pace) || 10;
  }
  function dueRanges(block, dateISO) {
    var total = C.totalVerses(block.ranges);
    var n = C.versesDueBy(dateISO, state.season.startDate, pace(), total);
    return { count: n, total: total, ranges: C.firstVerses(block.ranges, n) };
  }
  function nextClass() {
    var t = today();
    return state.schedule.classes.find(function (d) { return d >= t; }) || null;
  }
  function prevClassBefore(dateISO) {
    var list = state.schedule.classes.filter(function (d) { return d < dateISO; });
    return list.length ? list[list.length - 1] : null;
  }
  function nextTesting() {
    var t = today();
    var list = state.settings.testLevels.filter(function (l) { return l.date && l.date >= t; }).sort(function (a, b) { return a.date < b.date ? -1 : 1; });
    return list[0] || null;
  }
  function stepsFor(team) {
    return state.settings.steps.filter(function (s) { return team && team.type === "practice" ? s.practice : s.competition; });
  }
  function dayPlan(block) {
    return C.spreadOverDays(block.ranges, state.settings.studyDays, state.settings.lightDay);
  }

  /* ---------------- teams ---------------- */
  function makeMembers(team) {
    var old = team.members || [], out = [];
    var blocks = state.season.blocks;
    for (var i = 1; i <= team.size; i++) {
      var prev = old.find(function (m) { return !m.alt && m.slot === i; });
      out.push(prev || { slot: i, alt: false, name: "", blocks: defaultBlocksFor(i - 1, blocks), role: "", under13: false, key: C.randomKey(), roleScores: {} });
    }
    for (var a = 1; a <= team.alternates; a++) {
      var prevA = old.find(function (m) { return m.alt && m.altNo === a; });
      out.push(prevA || { slot: team.size + a, alt: true, altNo: a, name: "", blocks: [], role: "", under13: false, key: C.randomKey(), roleScores: {} });
    }
    // slot numbers follow the order, alternates after members
    out.forEach(function (m, i) { m.slot = i + 1; });
    team.members = out;
  }
  function defaultBlocksFor(i, blocks) {
    if (!blocks.length) return [];
    var n = Math.min(state.settings.blocksPerMember || 2, blocks.length), out = [];
    for (var k = 0; k < n; k++) out.push(blocks[(i + k) % blocks.length].id);
    return out;
  }
  function newTeam() {
    var t = { id: uid(), name: "Team " + (state.teams.length + 1), type: "competition", size: state.settings.teamSize, alternates: state.settings.alternates, members: [] };
    makeMembers(t);
    state.teams.push(t);
    save();
    return t;
  }
  function findSlotByKey(parsed) {
    for (var i = 0; i < state.teams.length; i++) {
      var t = state.teams[i];
      for (var j = 0; j < t.members.length; j++) {
        var m = t.members[j];
        if (m.slot === parsed.slot && C.verifyCheckin(parsed, m.key)) return { team: t, member: m };
      }
    }
    return null;
  }

  /* ---------------- kid plan ---------------- */
  function kidPlan(team, m) {
    var steps = stepsFor(team);
    return {
      v: 1, season: state.season.name, slot: m.slot, k: m.key, type: team.type,
      start: state.season.startDate, pace: pace(), classes: state.schedule.classes,
      light: state.settings.lightDay, cday: state.settings.commentaryDay,
      steps: steps.map(function (s) { return [s.name, s.sub]; }),
      blocks: m.blocks.map(function (id, i) {
        var b = blockById(id);
        if (!b) return null;
        return {
          i: blockIndex(id) + 1, n: b.name, role: i === 0 ? "primary" : "backup", c: b.commentary || "",
          r: b.ranges.map(function (r) { return [r.book, r.ch, r.from, r.to]; }),
          days: dayPlan(b).map(function (d) { return [d.day, C.formatRanges(d.ranges, books()), C.totalVerses(d.ranges)]; })
        };
      }).filter(Boolean)
    };
  }
  function kidUrl(team, m) {
    return new URL("kid.html", location.href).href.split("#")[0] + "#" + C.encodePlan(kidPlan(team, m));
  }
  function qrSvg(text) {
    var qr = window.qrcode(0, "L");
    qr.addData(text);
    qr.make();
    var box = h("div", { "class": "qr-box", role: "img", "aria-label": "QR code" });
    box.innerHTML = qr.createSvgTag({ cellSize: 4, margin: 2, scalable: true });
    return box;
  }
  function showDialog(title, body) {
    var d = h("dialog", null, h("h2", { text: title }), body,
      h("form", { method: "dialog" }, h("button", { "class": "btn", text: "Close" })));
    d.addEventListener("close", function () { d.remove(); });
    document.body.appendChild(d);
    d.showModal();
    return d;
  }
  function openKidLink(team, m) {
    if (!m.blocks.length) { alert("Give this player at least one block first."); return; }
    var url = kidUrl(team, m);
    var copied = h("span", { "class": "ok" });
    showDialog("Kid link for " + (m.alt ? "Alternate " + m.altNo : "Player " + m.slot), [
      h("p", { text: "This link opens the player's Study Quest page. It holds their blocks and your schedule, but no name. Share it with the family by text or email, or let them scan the code." }),
      m.under13 ? h("p", { "class": "muted", text: "Marked under 13: the page saves progress on their device only and never asks them to sign in." }) : null,
      qrSvg(url),
      h("p", null, h("button", { "class": "btn small", text: "Copy link", onclick: function () {
        (navigator.clipboard ? navigator.clipboard.writeText(url) : Promise.reject()).then(function () { copied.textContent = " Copied"; }, function () { prompt("Copy this link:", url); });
      } }), copied, " ", h("a", { "class": "btn small ghost", href: url, target: "_blank", rel: "noopener", text: "Open it" })),
      h("p", { "class": "muted", text: "If you change their blocks or the schedule, send a fresh link. Their checkmarks carry over." })
    ]);
  }

  /* ---------------- layout ---------------- */
  var ROUTES = [
    ["home", "Home"], ["season", "Season"], ["lessons", "Lessons"], ["practice", "Practice"],
    ["team", "Team"], ["testday", "Test Day"], ["resources", "Resources"], ["settings", "Settings"]
  ];
  function route() { var r = (location.hash || "#/home").replace(/^#\/?/, "").split("?")[0]; return r || "home"; }
  function render() {
    var r = route();
    app.textContent = "";
    app.appendChild(h("p", { "class": "testing-banner" }, "Testing site: things may change"));
    var tabs = h("nav", { "class": "tabs", "aria-label": "Coach sections" });
    ROUTES.forEach(function (x) { tabs.appendChild(h("a", { href: "#/" + x[0], "aria-current": x[0] === r ? "page" : null, text: x[1] })); });
    app.appendChild(tabs);
    var fn = VIEWS[r] || VIEWS.home;
    add(app, fn());
    window.scrollTo(0, 0);
  }

  /* ---------------- Home ---------------- */
  function viewHome() {
    var out = [];
    var next = nextClass();
    var week = panel("This week");
    if (!next) week.appendChild(h("p", { text: "No upcoming class dates. Add them on the Season page." }));
    else {
      var prev = prevClassBefore(next);
      week.appendChild(h("p", null, "Next class: ", h("strong", { text: fmtDate(next) }), " \u00b7 pace " + pace() + " verses a week"));
      var tb = h("tbody");
      state.season.blocks.forEach(function (b) {
        var due = dueRanges(b, next), before = prev ? dueRanges(b, prev).count : 0;
        var newOnes = C.flatten(b.ranges).slice(before, due.count);
        tb.appendChild(h("tr", null,
          h("td", null, h("strong", { text: b.name })),
          h("td", { text: due.count ? "Up to " + C.formatRanges(due.ranges, books()).split(", ").pop() : "Not started" }),
          h("td", { text: newOnes.length ? C.formatRanges(C.unflatten(newOnes), books()) + " (" + newOnes.length + " new)" : "Review" }),
          h("td", { text: due.count + " of " + due.total })));
      });
      week.appendChild(h("div", { "class": "scroll" }, h("table", { "class": "data" },
        h("thead", null, h("tr", null, h("th", { text: "Block" }), h("th", { text: "Memorized by then" }), h("th", { text: "New this week" }), h("th", { text: "Verses" }))), tb)));
      var lesson = orderedLessons().find(function (l) { return !lessonComplete(l); });
      if (lesson) week.appendChild(h("p", null, "Next lesson: ", h("a", { href: "#/lessons?open=" + lesson.id, text: lesson.title })));
      week.appendChild(h("a", { "class": "btn", href: "#/practice", text: "Start practice" }));
    }
    out.push(week);

    var prog = panel("Team progress");
    if (!state.teams.length) prog.appendChild(h("p", null, "No teams yet. ", h("a", { href: "#/team", text: "Set up a team" }), "."));
    state.teams.forEach(function (t) {
      var tb = h("tbody");
      t.members.forEach(function (m) {
        var last = lastCheckin(t, m, "quiz"), study = lastCheckin(t, m, "code");
        tb.appendChild(h("tr", null,
          h("td", { text: memberLabel(m) }),
          h("td", { text: m.blocks.map(function (id) { var b = blockById(id); return b ? b.name : ""; }).join(", ") || "None" }),
          h("td", { text: study ? studySummary(study) : "No code yet" }),
          h("td", { text: last ? last.score + " / " + last.total + " on " + fmtDate(last.date) : "None yet" })));
      });
      prog.appendChild(h("h3", { text: t.name + " (" + t.type + ")" }));
      prog.appendChild(h("div", { "class": "scroll" }, h("table", { "class": "data" },
        h("thead", null, h("tr", null, h("th", { text: "Player" }), h("th", { text: "Blocks" }), h("th", { text: "Study this week" }), h("th", { text: "Last check-in" }))), tb)));
    });
    prog.appendChild(h("a", { "class": "btn small", href: "#/practice?scan=1", text: "Scan check-in codes" }));
    out.push(prog);

    var nt = nextTesting();
    var testing = panel("Next testing");
    if (!nt) testing.appendChild(h("p", null, "No testing dates yet. ", h("a", { href: "#/settings", text: "Add them in Settings" }), "."));
    else {
      var days = C.daysBetween(today(), nt.date);
      var left = Math.max.apply(null, state.season.blocks.map(function (b) { var d = dueRanges(b, nt.date); return d.total - d.count; }).concat([0]));
      testing.appendChild(h("div", { "class": "stat", text: days + (days === 1 ? " day" : " days") }));
      testing.appendChild(h("p", { text: nt.name + " testing on " + fmtDate(nt.date) + "." }));
      testing.appendChild(h("p", { "class": left ? "muted" : "ok", text: left ? "At this pace, the largest block still has " + left + " verses left by then. You can raise the pace in Settings." : "At this pace, every block is finished by then." }));
    }
    var tools = panel("Quick tools",
      h("p", { text: "Open the other PBEfocus.com tools for this season." }),
      h("div", { "class": "row" },
        h("a", { "class": "btn small", href: "https://score.pbefocus.com/", text: "Score" }),
        h("a", { "class": "btn small", href: "https://quiz.pbefocus.com/", text: "Quiz" })),
      h("p", { "class": "muted", text: "Coach saves on this device. Back it up from Settings. Cloud sync comes with the shared team and block list for all PBEfocus.com sites." }));
    out.push(h("div", { "class": "grid2" }, testing, tools));
    return out;
  }
  function lastCheckin(t, m, kind) {
    var list = state.checkins.filter(function (c) { return c.teamId === t.id && c.slot === m.slot && c.kind === kind; });
    return list.length ? list[list.length - 1] : null;
  }
  function studySummary(c) {
    var grid = C.unpackBits(c.bits, c.days, c.steps), names = state.settings.steps.map(function (s) { return s.name; });
    var parts = [];
    for (var s = 0; s < c.steps; s++) {
      var n = 0; grid.forEach(function (row) { if (row[s]) n++; });
      parts.push((names[s] || "Step " + (s + 1)) + " " + n + "/" + c.days);
    }
    return parts.join(" \u00b7 ") + " (week " + c.week + ")";
  }

  /* ---------------- Season ---------------- */
  function viewSeason() {
    var out = [];
    var s = state.season;
    out.push(panel("Season",
      field("Season name", h("input", { type: "text", value: s.name, onchange: function (e) { s.name = e.target.value; save(); } })),
      field("Pace starts on", h("input", { type: "date", value: s.startDate, onchange: function (e) { s.startDate = e.target.value; save(); render(); } }),
        "Week 1 of memorizing. Each week after it adds the pace, " + pace() + " verses (change the pace in Settings).")));

    var bookPanel = panel("Books and verse counts",
      h("p", { "class": "muted", text: "NKJV verse counts are built in. Change a number if your source differs, or add a book as \"Name: 31, 22, 26\"." }));
    s.books.forEach(function (b, bi) {
      bookPanel.appendChild(field(b.name, h("input", { type: "text", value: b.verses.join(", "), size: 60, onchange: function (e) {
        var nums = e.target.value.split(/[,\s]+/).filter(Boolean).map(Number);
        if (!nums.length || nums.some(function (n) { return !(n > 0); })) { alert("Use whole numbers, one per chapter."); e.target.value = b.verses.join(", "); return; }
        b.verses = nums; save(); render();
      } }), b.verses.length + " chapters, " + b.verses.reduce(function (a, x) { return a + x; }, 0) + " verses"));
      bookPanel.appendChild(h("button", { "class": "btn small ghost", text: "Remove " + b.name, onclick: function () {
        if (confirm("Remove " + b.name + " from this season? Blocks keep their text until you edit them.")) { s.books.splice(bi, 1); save(); render(); }
      } }));
    });
    var newBook = h("input", { type: "text", placeholder: "Jude: 25" });
    bookPanel.appendChild(field("Add a book", newBook));
    bookPanel.appendChild(h("button", { "class": "btn small", text: "Add book", onclick: function () {
      var m = newBook.value.match(/^\s*(.+?)\s*:\s*([\d,\s]+)$/);
      if (!m) { alert("Type it as Name: verses per chapter, such as Jude: 25"); return; }
      s.books.push({ id: uid(), name: m[1], verses: m[2].split(/[,\s]+/).filter(Boolean).map(Number) });
      save(); render();
    } }));
    out.push(bookPanel);

    var bp = panel("Blocks",
      h("p", { "class": "muted", text: "Type each block's passages, such as \"Mark 1-3, 1 Peter 1-2, Mark 6:1-29\". Your own split always wins over the suggestion." }));
    var countIn = h("input", { type: "number", min: 1, max: 12, value: s.blocks.length });
    bp.appendChild(h("div", { "class": "row" }, field("Number of blocks", countIn),
      h("button", { "class": "btn small", text: "Split for me", onclick: function () {
        var n = Math.max(1, Math.min(12, Number(countIn.value) || 6));
        if (s.blocks.length && !confirm("Replace the current blocks with a suggested split into " + n + "? Team members keep their block numbers.")) return;
        var old = s.blocks, nb = C.splitForMe(s.books, n), com = C.suggestCommentary(nb, s.books);
        nb.forEach(function (b, i) { b.commentary = com[i]; if (old[i]) { b.id = old[i].id; } });
        s.blocks = nb; save(); render();
      } })));
    s.blocks.forEach(function (b, i) {
      var msg = h("p", { "class": "muted" }, C.totalVerses(b.ranges) + " verses");
      var ta = h("textarea", { rows: 2, value: C.formatRanges(b.ranges, s.books), onchange: function (e) {
        var p = C.parseRanges(e.target.value, s.books);
        if (p.errors.length) { msg.textContent = "Couldn't read: " + p.errors.join("; "); msg.className = "err"; return; }
        b.ranges = p.ranges; save(); render();
      } });
      var com = h("select", { onchange: function (e) { b.commentary = e.target.value; save(); } },
        h("option", { value: "", text: "No commentary" }),
        s.books.map(function (bk) { return h("option", { value: bk.name, text: bk.name + " commentary", selected: b.commentary === bk.name ? "selected" : null }); }));
      bp.appendChild(h("div", { "class": "lesson" },
        h("div", { "class": "row" }, h("input", { type: "text", value: b.name, "aria-label": "Block name", onchange: function (e) { b.name = e.target.value; save(); } }), com),
        ta, msg,
        h("details", null, h("summary", { text: "Study days" }),
          h("table", { "class": "data" }, h("tbody", null, dayPlan(b).map(function (d) {
            return h("tr", null, h("td", { text: d.day }), h("td", { text: C.formatRanges(d.ranges, s.books) || "Rest or review" }), h("td", { text: C.totalVerses(d.ranges) + " verses" }));
          }).concat(b.commentary ? [h("tr", null, h("td", { text: state.settings.commentaryDay }), h("td", { text: b.commentary + " commentary" }), h("td"))] : []))))));
      if (i === s.blocks.length - 1) bp.appendChild(h("button", { "class": "btn small ghost", text: "Remove last block", onclick: function () {
        if (confirm("Remove " + b.name + "?")) { s.blocks.pop(); save(); render(); }
      } }));
    });
    bp.appendChild(h("button", { "class": "btn small", text: "Add a block", onclick: function () {
      s.blocks.push({ id: "b" + uid(), name: "Block " + (s.blocks.length + 1), ranges: [], commentary: "" }); save(); render();
    } }));
    out.push(bp);

    var sc = state.schedule;
    var skipTa = h("textarea", { rows: 2, value: sc.skip.join("\n"), placeholder: "2026-11-25" });
    var classTa = h("textarea", { rows: 6, value: sc.classes.join("\n") });
    var first = h("input", { type: "date", value: sc.first }), last = h("input", { type: "date", value: sc.last });
    out.push(panel("Class schedule",
      h("p", { "class": "muted", text: "Make weekly dates, then add or remove any date by hand. One date per line, as year-month-day." }),
      h("div", { "class": "row" }, field("First class", first), field("Last class", last)),
      field("Skip these dates", skipTa, "Holidays, camporees and other weeks with no class."),
      h("button", { "class": "btn small", text: "Make weekly dates", onclick: function () {
        sc.first = first.value; sc.last = last.value;
        sc.skip = skipTa.value.split(/\s+/).filter(function (x) { return C.parseISO(x); });
        sc.classes = C.weeklyClasses(sc.first, sc.last, sc.skip); save(); render();
      } }),
      field("Class dates", classTa),
      h("button", { "class": "btn small", text: "Save class dates", onclick: function () {
        var list = classTa.value.split(/\s+/).filter(function (x) { return C.parseISO(x); }).sort();
        sc.classes = list.filter(function (d, i) { return list.indexOf(d) === i; }); save(); render();
      } })));

    out.push(whatToStudy());
    out.push(sharedBuilders());
    return out;
  }
  function whatToStudy() {
    var p = panel(h("h2", null, "What to Study & When", h("button", { "class": "btn small no-print", text: "Print", onclick: function () { window.print(); } })));
    p.appendChild(h("p", { text: "Pathfinders are memorizing " + pace() + " verses each week." }));
    state.season.blocks.forEach(function (b) {
      var tb = h("tbody");
      state.schedule.classes.forEach(function (d, i) {
        var due = dueRanges(b, d);
        tb.appendChild(h("tr", null, h("td", { text: "\u2610" }), h("td", { text: "Class " + (i + 1) }), h("td", { text: fmtDate(d) }),
          h("td", { text: due.count ? C.formatRanges(due.ranges, books()) : "Getting started" })));
      });
      p.appendChild(h("h3", { text: b.name + ": " + C.formatRanges(b.ranges, books()) }));
      p.appendChild(h("div", { "class": "scroll" }, h("table", { "class": "data" }, tb)));
    });
    return p;
  }

  /* ---------------- Lessons ---------------- */
  function allLessons() {
    var L = state.lessons, map = {};
    K.LESSONS.forEach(function (l) { map[l.id] = Object.assign({ builtIn: true }, l, L.edits[l.id] || {}); });
    L.custom.forEach(function (l) { map[l.id] = l; });
    return map;
  }
  function orderedLessons(includeHidden) {
    var map = allLessons(), L = state.lessons;
    Object.keys(map).forEach(function (id) { if (L.order.indexOf(id) < 0) L.order.push(id); });
    return L.order.filter(function (id) { return map[id] && (includeHidden || !L.hidden[id]); }).map(function (id) { return map[id]; });
  }
  function lessonComplete(l) {
    var d = state.lessons.done[l.id] || [];
    return l.steps.length > 0 && l.steps.every(function (_, i) { return d[i]; });
  }
  var editingLessons = false;
  function viewLessons() {
    var open = (location.hash.match(/open=([\w-]+)/) || [])[1];
    var p = panel(h("h2", null, "Lessons", h("button", { "class": "btn small ghost", text: editingLessons ? "Done editing" : "Edit lessons", onclick: function () { editingLessons = !editingLessons; render(); } })),
      h("p", { "class": "muted", text: "Tick steps as you teach them. Ticks are saved on this device." }));
    var list = orderedLessons(editingLessons);
    list.forEach(function (l, i) {
      var done = state.lessons.done[l.id] || (state.lessons.done[l.id] = []);
      var det = h("details", { open: open === l.id || null },
        h("summary", null, (i + 1) + ". " + l.title + (lessonComplete(l) ? " \u2713" : ""), l.minutes ? h("span", { "class": "pill", text: " " + l.minutes + " min" }) : null),
        h("p", null, h("strong", { text: "Goal: " }), l.goal || ""),
        h("ol", null, l.steps.map(function (st, si) {
          return h("li", null, h("label", { "class": "checkline" }, h("input", { type: "checkbox", checked: !!done[si], onchange: function (e) { done[si] = e.target.checked; save(); } }), st));
        })),
        l.drill ? h("p", null, h("strong", { text: "Drill: " }), l.drill) : null,
        l.doneWhen ? h("p", null, h("strong", { text: "Done when: " }), l.doneWhen) : null,
        h("button", { "class": "btn small ghost", text: "Clear ticks", onclick: function () { state.lessons.done[l.id] = []; save(); render(); } }));
      var box = h("div", { "class": "lesson" + (state.lessons.hidden[l.id] ? " hidden-lesson" : "") }, det);
      if (editingLessons) box.appendChild(lessonEditor(l, i, list.length));
      p.appendChild(box);
    });
    if (editingLessons) p.appendChild(h("button", { "class": "btn", text: "Add a lesson", onclick: function () {
      var id = "c" + uid();
      state.lessons.custom.push({ id: id, title: "New lesson", goal: "", minutes: 20, steps: ["First step"], drill: "", doneWhen: "" });
      state.lessons.order.push(id); save(); render();
    } }));
    return p;
  }
  function lessonEditor(l, i, n) {
    var L = state.lessons;
    function move(d) { var o = L.order, a = o.indexOf(l.id), b = a + d; if (b < 0 || b >= o.length) return; o[a] = o[b]; o[b] = l.id; save(); render(); }
    var title = h("input", { type: "text", value: l.title }), goal = h("textarea", { rows: 2, value: l.goal || "" });
    var mins = h("input", { type: "number", min: 1, value: l.minutes || 20 });
    var steps = h("textarea", { rows: 5, value: l.steps.join("\n") }), drill = h("textarea", { rows: 2, value: l.drill || "" }), dw = h("textarea", { rows: 2, value: l.doneWhen || "" });
    return h("details", null, h("summary", { text: "Edit this lesson" }),
      h("div", { "class": "row" },
        h("button", { "class": "btn small ghost", text: "Move up", disabled: i === 0 || null, onclick: function () { move(-1); } }),
        h("button", { "class": "btn small ghost", text: "Move down", disabled: i === n - 1 || null, onclick: function () { move(1); } }),
        h("button", { "class": "btn small ghost", text: L.hidden[l.id] ? "Show" : "Hide", onclick: function () { L.hidden[l.id] = !L.hidden[l.id]; save(); render(); } })),
      field("Title", title), field("Goal", goal), field("Minutes", mins), field("Steps", steps, "One step per line."), field("Drill", drill), field("Done when", dw),
      h("button", { "class": "btn small", text: "Save lesson", onclick: function () {
        var v = { title: title.value, goal: goal.value, minutes: Number(mins.value) || 0, steps: steps.value.split("\n").map(function (x) { return x.trim(); }).filter(Boolean), drill: drill.value, doneWhen: dw.value };
        if (l.builtIn) L.edits[l.id] = v; else Object.assign(L.custom.find(function (c) { return c.id === l.id; }), v);
        save(); render();
      } }),
      l.builtIn && L.edits[l.id] ? h("button", { "class": "btn small ghost", text: "Restore original", onclick: function () { delete L.edits[l.id]; save(); render(); } }) : null,
      !l.builtIn ? h("button", { "class": "btn small danger", text: "Delete lesson", onclick: function () {
        if (!confirm("Delete \"" + l.title + "\"?")) return;
        L.custom = L.custom.filter(function (c) { return c.id !== l.id; }); L.order = L.order.filter(function (x) { return x !== l.id; }); save(); render();
      } }) : null);
  }

  /* ---------------- Practice ---------------- */
  var practice = null;
  function viewPractice() {
    var out = [];
    if (/scan=1/.test(location.hash)) out.push(scanPanel(true));
    out.push(checkinPanel());
    if (!/scan=1/.test(location.hash)) out.push(scanPanel(false));
    return out;
  }
  function checkinPanel() {
    var p = panel("Check-in",
      h("p", { "class": "muted", text: "Questions come from the validated question bank on quiz.pbefocus.com, drawn only from the verses due by the date you pick. Answers stay hidden until you show them." }));
    if (!state.teams.length) { p.appendChild(h("p", null, "Set up a team first on the ", h("a", { href: "#/team", text: "Team page" }), ".")); return p; }
    if (practice && practice.questions) return runCheckin(p);
    var teamSel = h("select", null, state.teams.map(function (t) { return h("option", { value: t.id, text: t.name }); }));
    var slotSel = h("select");
    function fillSlots() {
      var t = state.teams.find(function (x) { return x.id === teamSel.value; });
      slotSel.textContent = "";
      t.members.forEach(function (m) { slotSel.appendChild(h("option", { value: m.slot, text: memberLabel(m) })); });
    }
    teamSel.addEventListener("change", fillSlots); fillSlots();
    var which = h("select", null, h("option", { value: "primary", text: "Primary block" }), h("option", { value: "all", text: "All their blocks" }));
    var date = h("input", { type: "date", value: nextClass() || today() });
    var count = h("input", { type: "number", min: 1, max: 50, value: state.settings.checkinCount });
    var msg = h("p", { "class": "muted" });
    p.appendChild(h("div", { "class": "grid2" }, field("Team", teamSel), field("Player", slotSel), field("Blocks", which), field("Verses due by", date), field("Questions", count)));
    p.appendChild(h("button", { "class": "btn", text: "Start check-in", onclick: function () {
      var t = state.teams.find(function (x) { return x.id === teamSel.value; });
      var m = t.members.find(function (x) { return String(x.slot) === slotSel.value; });
      var ids = which.value === "primary" ? m.blocks.slice(0, 1) : m.blocks;
      var ranges = [];
      ids.forEach(function (id) { var b = blockById(id); if (b) ranges = ranges.concat(dueRanges(b, date.value).ranges); });
      if (!ranges.length) { msg.textContent = "No verses are due yet for that player by that date."; msg.className = "err"; return; }
      msg.textContent = "Loading questions\u2026"; msg.className = "muted";
      loadQuestions(ranges).then(function (pool) {
        var n = Math.max(1, Number(count.value) || 10);
        var drawn = C.orderQuestions(C.drawQuestions(pool, n), state.settings.order);
        practice = { team: t, member: m, date: date.value, ranges: ranges, questions: drawn, i: 0, right: 0, shown: false, offline: !pool.length };
        render();
      }).catch(function () {
        practice = { team: t, member: m, date: date.value, ranges: ranges, questions: [], i: 0, right: 0, offline: true };
        render();
      });
    } }), msg);
    return p;
  }
  var chapterCache = {}, manifest = null;
  function loadQuestions(ranges) {
    var getManifest = manifest ? Promise.resolve(manifest) : fetch(QUIZ + "manifest.json").then(function (r) { if (!r.ok) throw new Error("manifest"); return r.json(); }).then(function (m) { manifest = m; return m; });
    return getManifest.then(function (m) {
      var need = {};
      ranges.forEach(function (r) { need[r.book + "|" + r.ch] = r; });
      var jobs = Object.keys(need).map(function (k) {
        var r = need[k];
        var book = m.books.find(function (b) { return b.name === r.book; });
        if (!book) return Promise.resolve([]);
        var path = book.id + "/" + String(r.ch).padStart(3, "0") + ".json";
        var get = chapterCache[path] ? Promise.resolve(chapterCache[path]) : fetch(QUIZ + "by-chapter/" + path).then(function (x) { if (!x.ok) throw new Error(path); return x.json(); }).then(function (j) { chapterCache[path] = j; return j; });
        return get.then(function (j) {
          var bi = m.books.indexOf(book);
          return (j.questions || []).filter(function (q) {
            var s = q.ref && q.ref.startVerse, e = (q.ref && q.ref.endVerse) || s;
            return ranges.some(function (rr) { return rr.book === r.book && rr.ch === r.ch && s >= rr.from && e <= rr.to; });
          }).map(function (q) { return { book: r.book, bookIndex: bi, ch: r.ch, verse: q.ref.startVerse, end: q.ref.endVerse, points: q.points || 1, question: q.question, answer: q.answer }; });
        });
      });
      return Promise.all(jobs).then(function (lists) { return [].concat.apply([], lists); });
    });
  }
  var timerHandle = null;
  function runCheckin(p) {
    var P = practice, t = P.team, m = P.member;
    p.appendChild(h("p", null, h("strong", { text: t.name + ", " + memberLabel(m) }), " \u00b7 verses due by " + fmtDate(P.date)));
    if (P.offline) {
      p.appendChild(h("p", { "class": "err", text: "Coach couldn't load questions from quiz.pbefocus.com just now. Ask your own questions on these verses and type the score below." }));
      p.appendChild(h("p", { text: C.formatRanges(P.ranges, books()) }));
      var right = h("input", { type: "number", min: 0, value: 0 }), total = h("input", { type: "number", min: 1, value: state.settings.checkinCount });
      p.appendChild(h("div", { "class": "row" }, field("Right", right), field("Out of", total)));
      p.appendChild(h("button", { "class": "btn", text: "Save score", onclick: function () { finishCheckin(Number(right.value) || 0, Number(total.value) || 1); } }));
      p.appendChild(h("button", { "class": "btn ghost", text: "Cancel", onclick: function () { practice = null; render(); } }));
      return p;
    }
    if (P.i >= P.questions.length) {
      p.appendChild(h("div", { "class": "stat", text: P.right + " / " + P.questions.length }));
      p.appendChild(h("button", { "class": "btn", text: "Save and finish", onclick: function () { finishCheckin(P.right, P.questions.length); } }));
      p.appendChild(h("button", { "class": "btn ghost", text: "Discard", onclick: function () { practice = null; render(); } }));
      return p;
    }
    var q = P.questions[P.i];
    var timerEl = state.settings.timer ? h("div", { "class": "timer", "aria-live": "polite" }) : null;
    var card = h("div", { "class": "question-card" },
      h("div", { "class": "ref", text: "Question " + (P.i + 1) + " of " + P.questions.length + " \u00b7 " + q.book + " " + q.ch + ":" + q.verse + (q.end && q.end !== q.verse ? "-" + q.end : "") + " \u00b7 " + q.points + (q.points === 1 ? " point" : " points") }),
      h("div", { "class": "q", text: q.question }),
      timerEl,
      P.shown ? h("div", { "class": "a" }, h("strong", { text: "Answer: " }), q.answer) : null);
    p.appendChild(card);
    function next(ok) { clearInterval(timerHandle); if (ok) P.right++; P.i++; P.shown = false; render(); }
    if (!P.shown) p.appendChild(h("button", { "class": "btn", text: "Show answer", onclick: function () { P.shown = true; clearInterval(timerHandle); render(); } }));
    else p.appendChild(h("div", { "class": "row" },
      h("button", { "class": "btn", text: "Right", onclick: function () { next(true); } }),
      h("button", { "class": "btn ghost", text: "Try again later", onclick: function () { next(false); } })));
    p.appendChild(h("button", { "class": "btn small ghost", text: "Stop check-in", onclick: function () { clearInterval(timerHandle); practice = null; render(); } }));
    if (timerEl && !P.shown) {
      var left = state.settings.timerSeconds;
      timerEl.textContent = left + "s";
      clearInterval(timerHandle);
      timerHandle = setInterval(function () { left--; timerEl.textContent = left > 0 ? left + "s" : "Time"; if (left <= 0) clearInterval(timerHandle); }, 1000);
    }
    return p;
  }
  function finishCheckin(right, total) {
    var P = practice;
    state.checkins.push({ id: uid(), kind: "quiz", teamId: P.team.id, slot: P.member.slot, date: today(), dueBy: P.date, score: right, total: total });
    save(); practice = null;
    alert("Saved: " + right + " of " + total + ".");
    render();
  }

  /* ---- scanning check-in codes ---- */
  var scanStream = null;
  function stopScan() { if (scanStream) { scanStream.getTracks().forEach(function (t) { t.stop(); }); scanStream = null; } }
  window.addEventListener("hashchange", stopScan);
  function recordCode(text, msg) {
    var parsed = C.parseCheckinCode(text);
    if (!parsed) { msg.textContent = "That isn't a Coach check-in code."; msg.className = "err"; return false; }
    var hit = findSlotByKey(parsed);
    if (!hit) { msg.textContent = "That code doesn't match any player on your teams. It may be from another coach, or the link is old."; msg.className = "err"; return false; }
    var dup = state.checkins.some(function (c) { return c.kind === "code" && c.teamId === hit.team.id && c.slot === parsed.slot && c.week === parsed.week && c.block === parsed.block && c.bits === parsed.bits; });
    if (!dup) state.checkins.push({ id: uid(), kind: "code", teamId: hit.team.id, slot: parsed.slot, date: today(), week: parsed.week, block: parsed.block, bits: parsed.bits, days: parsed.days, steps: parsed.steps });
    save();
    var c = { bits: parsed.bits, days: parsed.days, steps: parsed.steps, week: parsed.week };
    msg.textContent = (dup ? "Already recorded: " : "Recorded: ") + hit.team.name + ", " + memberLabel(hit.member) + ". " + studySummary(c);
    msg.className = "ok";
    return true;
  }
  function scanPanel(autostart) {
    var msg = h("p", { "class": "muted", "aria-live": "polite" });
    var video = h("video", { "class": "scan", playsinline: true, muted: true, hidden: true });
    var typed = h("input", { type: "text", placeholder: "PBEC1-S3-B2-W12-D6X3-b-ds2", size: 32 });
    function start() {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { msg.textContent = "This browser can't use the camera here. Type the code instead."; return; }
      navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" } }, audio: false }).then(function (stream) {
        scanStream = stream; video.srcObject = stream; video.hidden = false; video.play();
        msg.textContent = "Point the camera at the player's code."; msg.className = "muted";
        detectLoop(video, function (text) { recordCode(text, msg); });
      }).catch(function () { msg.textContent = "The camera didn't open. Type the code instead."; msg.className = "err"; });
    }
    var p = panel("Scan check-in codes",
      h("p", { "class": "muted", text: "Players tap Show my coach on their Study Quest page. Scanning records what they studied this week. Nothing is sent over the internet." }),
      h("div", { "class": "row" }, h("button", { "class": "btn", text: "Start camera", onclick: start }), h("button", { "class": "btn ghost", text: "Stop camera", onclick: function () { stopScan(); video.hidden = true; } })),
      video,
      h("div", { "class": "row" }, field("Or type the code", typed), h("button", { "class": "btn small", text: "Record code", onclick: function () { recordCode(typed.value, msg); } })),
      msg);
    if (autostart) setTimeout(start, 0);
    return p;
  }
  function detectLoop(video, onText) {
    var last = "", lastAt = 0;
    function handle(text) { var now = Date.now(); if (text && (text !== last || now - lastAt > 4000)) { last = text; lastAt = now; onText(text); } }
    var canvas = document.createElement("canvas"), ctx = canvas.getContext("2d", { willReadFrequently: true });
    var detector = null;
    var ready = (typeof BarcodeDetector === "function" && BarcodeDetector.getSupportedFormats)
      ? BarcodeDetector.getSupportedFormats().then(function (f) { if (f.indexOf("qr_code") >= 0) detector = new BarcodeDetector({ formats: ["qr_code"] }); })
      : Promise.resolve();
    ready.catch(function () {}).then(function () {
      if (!detector && !window.jsQR) return loadScript("assets/vendor/jsQR.js");
    }).then(function () {
      (function tick() {
        if (!scanStream) return;
        if (video.readyState >= 2) {
          if (detector) {
            detector.detect(video).then(function (codes) { if (codes[0]) handle(codes[0].rawValue); }).catch(function () {}).then(function () { setTimeout(tick, 250); });
            return;
          }
          canvas.width = video.videoWidth; canvas.height = video.videoHeight;
          ctx.drawImage(video, 0, 0);
          var img = ctx.getImageData(0, 0, canvas.width, canvas.height);
          var found = window.jsQR(img.data, canvas.width, canvas.height, { inversionAttempts: "dontInvert" });
          if (found) handle(found.data);
        }
        setTimeout(tick, 250);
      })();
    });
  }
  function loadScript(src) {
    return new Promise(function (res, rej) { var s = document.createElement("script"); s.src = src; s.onload = res; s.onerror = rej; document.head.appendChild(s); });
  }

  /* ---------------- Team ---------------- */
  function viewTeam() {
    var out = [];
    if (!state.teams.length) {
      out.push(panel("Teams", h("p", { text: "Add a team to give each player their blocks, a role and a kid link." }),
        h("button", { "class": "btn", text: "Add a team", onclick: function () { newTeam(); render(); } })));
      out.push(sharedBuilders());
      return out;
    }
    state.teams.forEach(function (t, ti) { out.push(teamPanel(t, ti)); });
    out.push(h("button", { "class": "btn", text: "Add another team", onclick: function () { newTeam(); render(); } }));
    out.push(sharedBuilders());
    return out;
  }
  function teamPanel(t, ti) {
    var blocks = state.season.blocks;
    var p = panel(t.name);
    p.appendChild(h("div", { "class": "grid2" },
      field("Team name", h("input", { type: "text", value: t.name, onchange: function (e) { t.name = e.target.value; save(); render(); } })),
      field("Team type", h("select", { onchange: function (e) { t.type = e.target.value; save(); render(); } },
        h("option", { value: "competition", text: "Competition (Read, Questions, Review)", selected: t.type === "competition" ? "selected" : null }),
        h("option", { value: "practice", text: "Practice (Read only)", selected: t.type === "practice" ? "selected" : null })),
        "Which study steps each type does is set in Settings."),
      field("Members", h("input", { type: "number", min: 1, max: 6, value: t.size, onchange: function (e) {
        var n = Math.max(1, Math.min(6, Number(e.target.value) || 6));
        if (n < t.size && !confirm("Remove players " + (n + 1) + " to " + t.size + " from " + t.name + "?")) { e.target.value = t.size; return; }
        t.size = n; makeMembers(t); save(); render();
      } }), "1 to 6"),
      field("Alternates", h("input", { type: "number", min: 0, max: 2, value: t.alternates, onchange: function (e) {
        var n = Math.max(0, Math.min(2, Number(e.target.value) || 0));
        if (n < t.alternates && !confirm("Remove an alternate from " + t.name + "?")) { e.target.value = t.alternates; return; }
        t.alternates = n; makeMembers(t); save(); render();
      } }), "0 to 2")));
    p.appendChild(h("p", { "class": "muted", text: "Names are optional and stay on this device. Kid links never include a name." }));
    var per = Math.max(1, Math.min(3, state.settings.blocksPerMember || 2));
    var roleNames = Object.keys(state.settings.roles);
    var tb = h("tbody");
    t.members.forEach(function (m) {
      var selects = [];
      for (var k = 0; k < per; k++) {
        (function (k) {
          selects.push(h("select", { "aria-label": (k === 0 ? "Primary" : k === 1 ? "Secondary" : "Extra") + " block", onchange: function (e) {
            var v = e.target.value, list = m.blocks.slice();
            if (v) list[k] = v; else list.splice(k, 1);
            m.blocks = list.filter(function (x, i) { return x && list.indexOf(x) === i; }); save();
          } }, h("option", { value: "", text: k === 0 ? "Primary: none" : k === 1 ? "Secondary: none" : "Extra: none" }),
            blocks.map(function (b) { return h("option", { value: b.id, text: (k === 0 ? "Primary: " : k === 1 ? "Secondary: " : "Extra: ") + b.name, selected: m.blocks[k] === b.id ? "selected" : null }); })));
        })(k);
      }
      tb.appendChild(h("tr", null,
        h("td", null, h("strong", { text: m.alt ? "Alt " + m.altNo : "P" + m.slot })),
        h("td", null, h("input", { type: "text", value: m.name, placeholder: "Name (optional)", "aria-label": "Name", onchange: function (e) { m.name = e.target.value; save(); } })),
        h("td", null, selects),
        h("td", null, h("select", { "aria-label": "Role", onchange: function (e) { m.role = e.target.value; save(); render(); } },
          h("option", { value: "", text: "No role" }), roleNames.map(function (r) { return h("option", { value: r, text: r, selected: m.role === r ? "selected" : null }); }))),
        h("td", null, h("label", { "class": "checkline" }, h("input", { type: "checkbox", checked: m.under13, onchange: function (e) { m.under13 = e.target.checked; save(); } }), "Under 13")),
        h("td", null, h("button", { "class": "btn small", text: "Kid link", onclick: function () { openKidLink(t, m); } }))));
    });
    p.appendChild(h("div", { "class": "scroll" }, h("table", { "class": "data" },
      h("thead", null, h("tr", null, h("th", { text: "Slot" }), h("th", { text: "Name" }), h("th", { text: "Blocks" }), h("th", { text: "Role" }), h("th", { text: "Age" }), h("th", { text: "Link" }))), tb)));

    var withRoles = t.members.filter(function (m) { return m.role && state.settings.roles[m.role]; });
    if (withRoles.length) {
      var rp = h("details", null, h("summary", { text: "Role duties (score each 0 to 5)" }));
      withRoles.forEach(function (m) {
        rp.appendChild(h("h3", { text: memberLabel(m) + ": " + m.role }));
        state.settings.roles[m.role].forEach(function (duty) {
          rp.appendChild(h("label", { "class": "checkline" },
            h("select", { "aria-label": duty, onchange: function (e) { m.roleScores[duty] = e.target.value === "" ? null : Number(e.target.value); save(); } },
              h("option", { value: "", text: "\u2013" }), [0, 1, 2, 3, 4, 5].map(function (n) { return h("option", { value: n, text: n, selected: m.roleScores[duty] === n ? "selected" : null }); })),
            duty));
        });
      });
      p.appendChild(rp);
    }
    var scores = state.checkins.filter(function (c) { return c.teamId === t.id && c.kind === "quiz"; });
    if (scores.length) {
      var tb2 = h("tbody");
      scores.slice().reverse().slice(0, 30).forEach(function (c) {
        var m = t.members.find(function (x) { return x.slot === c.slot; });
        tb2.appendChild(h("tr", null, h("td", { text: fmtDate(c.date) }), h("td", { text: m ? memberLabel(m) : "Slot " + c.slot }), h("td", { text: c.score + " / " + c.total })));
      });
      p.appendChild(h("details", null, h("summary", { text: "Check-in scores" }), h("table", { "class": "data" }, tb2)));
    }
    p.appendChild(h("button", { "class": "btn small danger", text: "Delete team", onclick: function () {
      if (!confirm("Delete " + t.name + " and its check-ins from this device? Download a backup in Settings first if you may want it.")) return;
      state.teams.splice(ti, 1); state.checkins = state.checkins.filter(function (c) { return c.teamId !== t.id; }); save(); render();
    } }));
    return p;
  }

  /* ---------------- Test day ---------------- */
  function viewTestDay() {
    var out = [];
    var dates = state.settings.testLevels.filter(function (l) { return l.date; });
    out.push(panel("Testing dates", dates.length
      ? h("ul", null, dates.map(function (l) { return h("li", { text: l.name + ": " + fmtDate(l.date) }); }))
      : h("p", null, "No dates yet. ", h("a", { href: "#/settings", text: "Add them in Settings" }), ".")));
    K.TEST_DAY.forEach(function (sec) {
      out.push(panel(sec.title, h("ul", { style: "list-style:none;padding-left:0" }, sec.items.map(function (it, i) {
        var key = sec.title + i;
        return h("li", null, h("label", { "class": "checkline" }, h("input", { type: "checkbox", checked: state.testDayDone[key], onchange: function (e) { state.testDayDone[key] = e.target.checked; save(); } }), it));
      }))));
    });
    out.push(panel(null, h("p", null, "These notes come from one club's experience. Rules and procedures can change, so check the current rules at ",
      h("a", { href: "https://nadpbe.org/", text: "nadpbe.org" }), "."),
      h("button", { "class": "btn small ghost", text: "Clear all ticks", onclick: function () { state.testDayDone = {}; save(); render(); } })));
    return out;
  }

  /* ---------------- Resources ---------------- */
  function viewResources() {
    return panel("Resources", h("ul", null, K.RESOURCES.map(function (r) { return h("li", null, h("a", { href: r.url, text: r.name })); })));
  }

  /* ---------------- Settings ---------------- */
  function num(obj, key, min, max) {
    return h("input", { type: "number", min: min, max: max, value: obj[key], onchange: function (e) {
      var v = Math.max(min, Math.min(max, Number(e.target.value) || min)); obj[key] = v; e.target.value = v; save();
    } });
  }
  function viewSettings() {
    var s = state.settings, out = [];
    out.push(panel("Team",
      h("div", { "class": "grid2" },
        field("Members on a new team", num(s, "teamSize", 1, 6), "1 to 6"),
        field("Alternates on a new team", num(s, "alternates", 0, 2), "0 to 2"),
        field("Blocks per member", num(s, "blocksPerMember", 1, 3), "1 to 3: primary, secondary, and an extra")),
      h("p", { "class": "muted", text: "Existing teams keep their own size; change it on the Team page." })));

    var finish = h("input", { type: "date", value: s.finishBy, onchange: function (e) { s.finishBy = e.target.value; save(); render(); } });
    out.push(panel("Pace",
      h("label", { "class": "checkline" }, h("input", { type: "radio", name: "pm", checked: s.paceMode === "weekly", onchange: function () { s.paceMode = "weekly"; save(); render(); } }), "A set number of verses each week"),
      field("Verses a week", num(s, "pace", 1, 200)),
      h("label", { "class": "checkline" }, h("input", { type: "radio", name: "pm", checked: s.paceMode === "finish", onchange: function () { s.paceMode = "finish"; save(); render(); } }), "Finish every block by a date"),
      field("Finish by", finish),
      h("p", { "class": "ok", text: "Current pace: " + pace() + " verses a week." }),
      h("p", { "class": "muted", text: "Books, verse counts, blocks and class dates are on the Season page." })));

    var levels = h("div");
    s.testLevels.forEach(function (l, i) {
      levels.appendChild(h("div", { "class": "row" },
        h("input", { type: "text", value: l.name, "aria-label": "Level name", onchange: function (e) { l.name = e.target.value; save(); } }),
        h("input", { type: "date", value: l.date, "aria-label": l.name + " date", onchange: function (e) { l.date = e.target.value; save(); } }),
        h("button", { "class": "btn small ghost", text: "Remove", onclick: function () { s.testLevels.splice(i, 1); save(); render(); } })));
    });
    out.push(panel("Testing dates", levels, h("button", { "class": "btn small", text: "Add a level", onclick: function () { s.testLevels.push({ name: "New level", date: "" }); save(); render(); } })));

    var days = C.WEEKDAYS.slice(1).concat(["Sun"]);
    out.push(panel("Study week",
      h("p", null, "Study days:"),
      h("div", { "class": "row" }, days.map(function (d) {
        return h("label", { "class": "checkline" }, h("input", { type: "checkbox", checked: s.studyDays.indexOf(d) >= 0, onchange: function (e) {
          var set = s.studyDays.filter(function (x) { return x !== d; });
          if (e.target.checked) set.push(d);
          s.studyDays = days.filter(function (x) { return set.indexOf(x) >= 0; }); save();
        } }), d);
      })),
      field("Lighter day", h("select", { onchange: function (e) { s.lightDay = e.target.value; save(); } },
        h("option", { value: "", text: "None" }), days.map(function (d) { return h("option", { value: d, text: d, selected: s.lightDay === d ? "selected" : null }); })), "Gets about 60% of a normal day's verses."),
      field("Commentary day", h("input", { type: "text", value: s.commentaryDay, onchange: function (e) { s.commentaryDay = e.target.value; save(); } })),
      h("h3", { text: "Study steps" }),
      h("table", { "class": "data" }, h("thead", null, h("tr", null, h("th", { text: "Step" }), h("th", { text: "Sub text" }), h("th", { text: "Competition" }), h("th", { text: "Practice" }))),
        h("tbody", null, s.steps.map(function (st) {
          return h("tr", null,
            h("td", null, h("input", { type: "text", value: st.name, size: 10, onchange: function (e) { st.name = e.target.value; save(); } })),
            h("td", null, h("input", { type: "text", value: st.sub, onchange: function (e) { st.sub = e.target.value; save(); } })),
            h("td", null, h("input", { type: "checkbox", checked: st.competition, "aria-label": st.name + " for competition teams", onchange: function (e) { st.competition = e.target.checked; save(); } })),
            h("td", null, h("input", { type: "checkbox", checked: st.practice, "aria-label": st.name + " for practice teams", onchange: function (e) { st.practice = e.target.checked; save(); } })));
        })))));

    out.push(panel("Check-ins",
      h("div", { "class": "grid2" },
        field("Questions per check-in", num(s, "checkinCount", 1, 50)),
        field("Question order", h("select", { onchange: function (e) { s.order = e.target.value; save(); } },
          [["single-first", "Single-point first, then multi-point, shuffled"], ["shuffle", "Shuffle all"], ["verse", "Verse order"]].map(function (o) {
            return h("option", { value: o[0], text: o[1], selected: s.order === o[0] ? "selected" : null });
          }))),
        field("Timer", h("label", { "class": "checkline" }, h("input", { type: "checkbox", checked: s.timer, onchange: function (e) { s.timer = e.target.checked; save(); } }), "Show a countdown on each question")),
        field("Seconds per question", num(s, "timerSeconds", 5, 120)))));

    var rolesBox = h("div");
    Object.keys(s.roles).forEach(function (r) {
      var ta = h("textarea", { rows: 3, value: s.roles[r].join("\n"), onchange: function (e) { s.roles[r] = e.target.value.split("\n").map(function (x) { return x.trim(); }).filter(Boolean); save(); } });
      rolesBox.appendChild(field(r, ta, "One duty per line."));
      rolesBox.appendChild(h("button", { "class": "btn small ghost", text: "Remove " + r, onclick: function () { if (confirm("Remove the " + r + " role?")) { delete s.roles[r]; save(); render(); } } }));
    });
    var newRole = h("input", { type: "text", placeholder: "Timekeeper" });
    out.push(panel("Roles", rolesBox, h("div", { "class": "row" }, field("New role", newRole),
      h("button", { "class": "btn small", text: "Add role", onclick: function () { var n = newRole.value.trim(); if (n && !s.roles[n]) { s.roles[n] = []; save(); render(); } } }))));

    var fileIn = h("input", { type: "file", accept: "application/json,.json", onchange: function (e) {
      var f = e.target.files[0]; if (!f) return;
      f.text().then(function (txt) {
        var data = JSON.parse(txt);
        if (!data || data.v !== 1 || !data.season) throw new Error("not a Coach backup");
        if (!confirm("Replace what's on this device with this backup? Your current data is kept as a copy on this device first.")) return;
        localStorage.setItem(STORE + ".before-import." + Date.now(), JSON.stringify(state));
        state = data; save(); render();
      }).catch(function (err) { alert("That file couldn't be loaded: " + err.message); });
    } });
    out.push(panel("Backup",
      h("p", { "class": "muted", text: "Coach saves on this device only. Download a backup now and then, and to move to another device." }),
      h("button", { "class": "btn", text: "Download backup", onclick: function () {
        var blob = new Blob([JSON.stringify(state, null, 1)], { type: "application/json" });
        var a = h("a", { href: URL.createObjectURL(blob), download: "pbe-coach-backup-" + today() + ".json" });
        document.body.appendChild(a); a.click(); a.remove();
      } }),
      field("Load a backup", fileIn),
      h("button", { "class": "btn small danger", text: "Start over", onclick: function () {
        if (!confirm("Start over with the default season? Your current data is kept as a copy on this device first.")) return;
        localStorage.setItem(STORE + ".before-reset." + Date.now(), JSON.stringify(state));
        state = defaults(); save(); render();
      } })));
    return out;
  }

  var VIEWS = { home: viewHome, season: viewSeason, lessons: viewLessons, practice: viewPractice, team: viewTeam, testday: viewTestDay, resources: viewResources, settings: viewSettings };

  function start() {
    state = load();
    save();
    window.addEventListener("hashchange", function () { if (route() !== "practice") { practice = null; clearInterval(timerHandle); } render(); });
    render();
    startShared();
  }
  if (document.documentElement.classList.contains("gate-locked")) document.addEventListener("coach-gate-open", start, { once: true });
  else start();
})();
