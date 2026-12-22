/*
 * Study Quest page for a Pathfinder, opened from the coach's kid link.
 * The link holds the plan (slot number, blocks, days, pace) and no name.
 * Checkmarks stay in this browser. Nothing is sent anywhere: the player shows a
 * check-in code at practice and the coach scans it.
 */
(function () {
  "use strict";
  var C = window.CoachCore;
  var root = document.getElementById("kid");

  function h(tag, props) {
    var e = document.createElement(tag);
    Object.keys(props || {}).forEach(function (k) {
      var v = props[k];
      if (v === null || v === undefined || v === false) return;
      if (k === "text") e.textContent = v;
      else if (k === "class") e.className = v;
      else if (k.slice(0, 2) === "on") e.addEventListener(k.slice(2), v);
      else if (k === "checked") e.checked = !!v;
      else e.setAttribute(k, v === true ? "" : v);
    });
    for (var i = 2; i < arguments.length; i++) {
      var c = arguments[i];
      if (c === null || c === undefined || c === false) continue;
      (Array.isArray(c) ? c : [c]).forEach(function (x) { if (x !== null && x !== undefined) e.appendChild(typeof x === "string" ? document.createTextNode(x) : x); });
    }
    return e;
  }

  function render() {
    root.textContent = "";
    var plan = C.decodePlan(location.hash);
    if (!plan || !plan.blocks || !plan.blocks.length) {
      root.appendChild(h("section", { "class": "panel" }, h("h2", { text: "This link is incomplete" }),
        h("p", { text: "Ask your coach to send your Study Quest link again." })));
      return;
    }
    var today = C.toISO(new Date());
    var week = Math.max(1, C.seasonWeek(plan.start, today));
    var next = (plan.classes || []).find(function (d) { return d >= today; });
    var steps = plan.steps || [];

    plan.blocks.forEach(function (b) {
      var days = b.days.map(function (d) { return { day: d[0], text: d[1], n: d[2] }; });
      if (b.c) days.push({ day: plan.cday || "Sab./Sun.", text: b.c + " commentary", commentary: true });
      var key = "pbeCoachKid." + plan.k + "." + plan.slot + ".b" + b.i + ".w" + week;
      var grid = [];
      try { grid = JSON.parse(localStorage.getItem(key) || "[]"); } catch (e) { grid = []; }

      var ranges = b.r.map(function (x) { return { book: x[0], ch: x[1], from: x[2], to: x[3] }; });
      var flat = C.flatten(ranges);
      var goal = "";
      if (next) {
        var n = C.versesDueBy(next, plan.start, plan.pace, flat.length);
        if (n > 0) { var last = flat[n - 1]; goal = "Memorize through " + last.book + " " + last.ch + ":" + last.v + " by " + C.parseISO(next).toLocaleDateString(undefined, { month: "short", day: "numeric" }) + "."; }
      }

      var head = h("tr", null, h("th", { text: "Day" }), h("th", { text: "Reading" }),
        steps.map(function (s, i) { return h("th", { "class": "step step-" + (i % 3) }, s[0], h("small", { text: s[1] })); }));
      var body = h("tbody");
      days.forEach(function (d, di) {
        body.appendChild(h("tr", { "class": d.commentary ? "commentary" : null },
          h("td", { "class": "day", text: d.day }),
          h("td", { "class": "reading" }, d.text || "Review", d.n ? h("small", { text: d.n + " verses" }) : null),
          steps.map(function (s, si) {
            return h("td", null, h("input", { type: "checkbox", "aria-label": d.day + " " + s[0], checked: grid[di] && grid[di][si], onchange: function (e) {
              grid[di] = grid[di] || []; grid[di][si] = e.target.checked;
              try { localStorage.setItem(key, JSON.stringify(grid)); } catch (x) {}
            } }));
          })));
      });

      var codeBox = h("div", { hidden: true });
      var section = h("section", { "class": "quest panel" },
        h("div", { "class": "quest-bar" }, h("h2", { text: "My Study Quest" }), h("span", { "class": "block-pill", text: b.n + (b.role === "backup" ? " (backup)" : "") })),
        h("div", { "class": "scroll" }, h("table", { "class": "quest-table" }, h("thead", null, head), body)),
        goal ? h("p", null, h("strong", { text: goal })) : null,
        h("button", { "class": "btn", text: "Show my coach", onclick: function () {
          var bits = C.packBits(grid, days.length, steps.length);
          var code = C.checkinCode(plan.k, plan.slot, b.i, week, bits, days.length, steps.length);
          codeBox.textContent = "";
          var qr = window.qrcode(0, "M"); qr.addData(code); qr.make();
          var q = h("div", { "class": "qr-box", role: "img", "aria-label": "Check-in code" }); q.innerHTML = qr.createSvgTag({ cellSize: 6, margin: 2, scalable: true });
          codeBox.appendChild(h("p", { text: "Show this to your coach. It holds only your checkmarks for this week." }));
          codeBox.appendChild(q);
          codeBox.appendChild(h("p", { "class": "code", text: code }));
          codeBox.hidden = false;
        } }),
        codeBox);
      root.appendChild(section);
    });
    root.appendChild(h("p", { "class": "muted", text: "Week " + week + " of " + (plan.season || "this season") + ". Your checkmarks are saved on this device only, and a new week starts fresh." }));
  }

  function start() { render(); window.addEventListener("hashchange", render); }
  if (document.documentElement.classList.contains("gate-locked")) document.addEventListener("coach-gate-open", start, { once: true });
  else start();
})();
