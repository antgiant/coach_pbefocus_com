/*
 * Testing password page for coach.pbefocus.com.
 *
 * This is a curtain, not security: the site's code and content are public on
 * GitHub, and this check runs in the browser. It keeps casual visitors and search
 * engines out while Coach is being tested.
 *
 * The password itself is never stored anywhere. gate-hash.txt holds a SHA-256
 * hash of a fixed salt plus the password. If that file doesn't exist yet, the page
 * offers to make it: it computes the hash here and opens GitHub's "new file" page
 * with the hash filled in, for the repository owner to save.
 *
 * To remove the curtain when Coach goes live: delete this script tag from each
 * page and delete gate-hash.txt.
 */
(function () {
  "use strict";
  var SALT = "pbefocus-coach-testing-v1|";
  var STORE = "pbeCoach.gate";
  var NEW_FILE_URL = "https://github.com/antgiant/coach_pbefocus_com/new/main?filename=gate-hash.txt&value=";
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

  function sha256Hex(text) {
    var data = new TextEncoder().encode(text);
    return crypto.subtle.digest("SHA-256", data).then(function (buf) {
      return Array.prototype.map.call(new Uint8Array(buf), function (b) { return b.toString(16).padStart(2, "0"); }).join("");
    });
  }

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

  function showLogin(hash) {
    whenBody(function () {
      var box = el("div", { id: "gate", role: "dialog", "aria-labelledby": "gate-title" });
      box.appendChild(el("h1", { id: "gate-title" }, "PBE Coach testing site"));
      box.appendChild(el("p", {}, "Coach is still being tested. Enter the testing password to continue."));
      var form = el("form", {});
      form.appendChild(el("label", { "for": "gate-pw" }, "Testing password"));
      var input = el("input", { id: "gate-pw", type: "password", autocomplete: "current-password", required: "" });
      form.appendChild(input);
      var err = el("p", { "class": "gerr", role: "alert" });
      form.appendChild(err);
      form.appendChild(el("button", { type: "submit" }, "Open Coach"));
      form.addEventListener("submit", function (e) {
        e.preventDefault();
        sha256Hex(SALT + input.value).then(function (h) {
          if (h === hash) { try { localStorage.setItem(STORE, hash); } catch (x) {} unlock(); }
          else { err.textContent = "That password didn't match. Try again."; input.select(); }
        });
      });
      box.appendChild(form);
      document.body.prepend(box);
      input.focus();
    });
  }

  function showSetup() {
    whenBody(function () {
      var box = el("div", { id: "gate", role: "dialog", "aria-labelledby": "gate-title" });
      box.appendChild(el("h1", { id: "gate-title" }, "Set the Coach testing password"));
      box.appendChild(el("p", {}, "Coach is locked until a testing password is saved. Pick one below. It stays on this page: only a scrambled version (a hash) goes to GitHub."));
      box.appendChild(el("p", {}, "Then tap Save on GitHub, sign in to GitHub if asked, and tap Commit changes. The site opens with your password about a minute later."));
      var form = el("form", {});
      form.appendChild(el("label", { "for": "gate-new" }, "New testing password"));
      var a = el("input", { id: "gate-new", type: "password", autocomplete: "new-password", minlength: "8", required: "" });
      form.appendChild(a);
      form.appendChild(el("label", { "for": "gate-new2" }, "Type it again"));
      var b = el("input", { id: "gate-new2", type: "password", autocomplete: "new-password", minlength: "8", required: "" });
      form.appendChild(b);
      var err = el("p", { "class": "gerr", role: "alert" });
      form.appendChild(err);
      form.appendChild(el("button", { type: "submit" }, "Make the GitHub link"));
      var out = el("div", {});
      form.addEventListener("submit", function (e) {
        e.preventDefault();
        out.textContent = "";
        if (a.value !== b.value) { err.textContent = "The two passwords don't match."; return; }
        if (a.value.length < 8) { err.textContent = "Use at least 8 characters."; return; }
        err.textContent = "";
        sha256Hex(SALT + a.value).then(function (h) {
          var link = el("a", { "class": "gbtn", href: NEW_FILE_URL + h, target: "_blank", rel: "noopener" }, "Save on GitHub");
          out.appendChild(link);
          out.appendChild(el("p", {}, "Keep the password somewhere safe. If it's lost, delete gate-hash.txt on GitHub and set a new one here."));
        });
      });
      box.appendChild(form);
      box.appendChild(out);
      document.body.prepend(box);
    });
  }

  var base = (document.currentScript && document.currentScript.src) ? new URL("../../gate-hash.txt", document.currentScript.src).href : "gate-hash.txt";
  fetch(base, { cache: "no-store" }).then(function (r) {
    return r.ok ? r.text() : null;
  }).then(function (text) {
    var hash = text && /^[0-9a-f]{64}$/.test(text.trim()) ? text.trim() : null;
    if (!hash) { showSetup(); return; }
    var saved = null;
    try { saved = localStorage.getItem(STORE); } catch (x) {}
    if (saved === hash) unlock(); else showLogin(hash);
  }).catch(function () { showSetup(); });
})();
