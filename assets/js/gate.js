/*
 * Testing password page for coach.pbefocus.com.
 *
 * Coach uses the shared PBEfocus.com tester pass: tester-gate.js is a copy of
 * pbefocus.com/tester-gate.js (change it there, then copy it here). The right password
 * on any testing site is remembered on every pbefocus.com site, and the menu then lists
 * every testing site. This keeps casual visitors out; it isn't real security, since the
 * repository is public and the check runs in the browser.
 *
 * To open Coach to everyone: remove this script tag from index.html and kid.html.
 */
(function () {
  "use strict";
  var html = document.documentElement;
  html.classList.add("gate-locked");
  var style = document.createElement("style");
  style.textContent =
    "html.gate-locked body > *:not(#gate){display:none !important}" +
    "#gate{max-width:440px;margin:12vh auto;padding:1.5rem;border:1px solid #e5cf98;border-radius:10px;background:#fff;color:#1d1206;font-family:Arial,Helvetica,sans-serif;box-shadow:0 10px 22px rgba(0,0,0,.12)}" +
    "#gate h1{font-size:1.3rem;margin:0 0 .5rem}#gate p{line-height:1.5;margin:.5rem 0}" +
    "#gate label{display:block;font-weight:700;margin:.8rem 0 .3rem}" +
    "#gate input{width:100%;box-sizing:border-box;font-size:1rem;padding:.6rem;border:1px solid #b08a5a;border-radius:6px}" +
    "#gate button,#gate a.gbtn{display:inline-block;margin-top:1rem;padding:.65rem 1.1rem;border:0;border-radius:8px;background:#854d0e;color:#fff;font-weight:700;font-size:1rem;text-decoration:none;cursor:pointer}" +
    "#gate .gerr{color:#9b1c1c;font-weight:700}" +
    "@media (prefers-color-scheme: dark){#gate{background:#1a1008;color:#f5e6d3;border-color:#5a3b1c}#gate input{background:#21140a;color:#f5e6d3;border-color:#8a6a3a}#gate .gerr{color:#ff9b9b}}";
  (document.head || html).appendChild(style);

  function unlock() {
    html.classList.remove("gate-locked");
    var g = document.getElementById("gate");
    if (g) g.remove();
    document.dispatchEvent(new CustomEvent("coach-gate-open"));
  }

  function whenBody(fn) {
    if (document.body) fn(); else document.addEventListener("DOMContentLoaded", fn);
  }

  function el(tag, attrs, text) {
    var e = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) { e.setAttribute(k, attrs[k]); });
    if (text) e.textContent = text;
    return e;
  }

  function showLogin(gate) {
    whenBody(function () {
      var box = el("div", { id: "gate", role: "dialog", "aria-labelledby": "gate-title" });
      box.appendChild(el("h1", { id: "gate-title" }, "PBE Coach testing site"));
      box.appendChild(el("p", {}, "Coach is still being tested. Enter the tester password to continue. You only need it once on this device, for every PBEfocus.com testing site."));
      var form = el("form", {});
      form.appendChild(el("label", { "for": "gate-pw" }, "Tester password"));
      var input = el("input", { id: "gate-pw", type: "password", autocomplete: "current-password", required: "" });
      form.appendChild(input);
      var err = el("p", { "class": "gerr", role: "alert" });
      form.appendChild(err);
      form.appendChild(el("button", { type: "submit" }, "Open Coach"));
      form.addEventListener("submit", function (e) {
        e.preventDefault();
        gate.unlock(input.value).then(function (ok) {
          if (ok) unlock();
          else { err.textContent = "That password isn't right. Ask the person who invited you to test."; input.select(); }
        });
      });
      box.appendChild(form);
      document.body.prepend(box);
      input.focus();
    });
  }

  var src = document.currentScript && document.currentScript.src;
  import(src ? new URL("tester-gate.js", src).href : "./assets/js/tester-gate.js").then(function (gate) {
    if (gate.isTester()) unlock(); else showLogin(gate);
  }).catch(function () {
    whenBody(function () {
      var box = el("div", { id: "gate" });
      box.appendChild(el("h1", {}, "PBE Coach testing site"));
      box.appendChild(el("p", {}, "The password check couldn't load. Reload the page to try again."));
      document.body.prepend(box);
    });
  });
})();
