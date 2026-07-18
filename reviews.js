/* Silvercord reviews: loads approved reviews and handles new submissions.
   Display uses JSONP (a <script> tag) and submission uses a no-cors POST,
   so everything works from a static GitHub Pages site with no backend. */
(function () {
  "use strict";

  var CONFIG = window.SILVERCORD_CONFIG || {};
  var ENDPOINT = CONFIG.reviewsEndpoint || "";
  var CONFIGURED = ENDPOINT && ENDPOINT.indexOf("PASTE_") === -1;

  // Sample reviews shown before any real ones exist (clearly flagged).
  var SAMPLES = [
    {
      name: "A. Buchanan", role: "Product Lead, Fintech", company: "",
      quote: "Bukola brought calm, structure, and honesty to a release that was under real pressure. She found the risks that mattered and explained them so the whole team could act. We shipped with genuine confidence.",
      rating: 5, linkedin: "", sample: true
    },
    {
      name: "R. Okoro", role: "Engineering Manager", company: "",
      quote: "Working with Bukola raised the standard of our whole team. She did not just test our product, she taught us to test better ourselves. Practical, patient, and always focused on the person using what we build.",
      rating: 5, linkedin: "", sample: true
    }
  ];

  // ---- rendering -------------------------------------------------
  function initials(text) {
    var parts = (text || "").trim().split(/\s+/).filter(Boolean);
    if (!parts.length) return "★";
    if (parts.length === 1) return parts[0].charAt(0).toUpperCase();
    return (parts[0].charAt(0) + parts[parts.length - 1].charAt(0)).toUpperCase();
  }

  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function stars(n) {
    n = Math.max(0, Math.min(5, parseInt(n, 10) || 0));
    var star = '<svg viewBox="0 0 24 24"><path d="M12 2l3 6.5 7 .9-5 4.8 1.2 7L12 18l-6.4 3.2L6.8 14l-5-4.8 7-.9z"/></svg>';
    if (!n) return "";
    return '<div class="stars">' + new Array(n + 1).join(star) + "</div>";
  }

  function card(r) {
    var flag = r.sample ? '<span class="sample-flag">Sample</span>' : "";
    var who = esc(r.name || "");
    var role = esc(r.role || "");
    if (r.company) role = role ? role + ", " + esc(r.company) : esc(r.company);
    var nameLine = who
      ? (r.linkedin
          ? '<a class="name" href="' + esc(r.linkedin) + '" target="_blank" rel="noopener">' + who + "</a>"
          : '<div class="name">' + who + "</div>")
      : "";
    return (
      '<div class="review">' + flag + stars(r.rating) +
      '<p class="quote">"' + esc(r.quote) + '"</p>' +
      '<div class="who"><div class="avatar">' + esc(initials(who || role)) + "</div>" +
      "<div>" + nameLine + '<div class="role">' + role + "</div></div></div></div>"
    );
  }

  function render(list, isSample) {
    var grid = document.getElementById("review-grid");
    var empty = document.getElementById("reviews-empty");
    if (!grid) return;
    if (!list || !list.length) {
      grid.innerHTML = "";
      if (empty) empty.style.display = "block";
      return;
    }
    if (empty) empty.style.display = "none";
    grid.innerHTML = list.map(card).join("");
    if (isSample) {
      var note = document.createElement("p");
      note.className = "review-note";
      note.style.marginTop = "10px";
      note.textContent = "The reviews above are sample placeholders showing the layout. Real reviews will appear here automatically once approved.";
      grid.parentNode.insertBefore(note, grid.nextSibling);
    }
  }

  // ---- load approved reviews via JSONP ---------------------------
  function loadReviews() {
    if (!CONFIGURED) { render(SAMPLES, true); return; }
    var cb = "scReviews_" + Date.now();
    var done = false;
    window[cb] = function (data) {
      done = true;
      if (data && data.length) render(data, false);
      else render(SAMPLES, true);
      cleanup();
    };
    var s = document.createElement("script");
    s.src = ENDPOINT + (ENDPOINT.indexOf("?") === -1 ? "?" : "&") + "callback=" + cb;
    s.onerror = function () { render(SAMPLES, true); cleanup(); };
    function cleanup() {
      if (s.parentNode) s.parentNode.removeChild(s);
      try { delete window[cb]; } catch (e) { window[cb] = undefined; }
    }
    setTimeout(function () { if (!done) { render(SAMPLES, true); cleanup(); } }, 8000);
    document.body.appendChild(s);
  }

  // ---- submit a new review (no-cors POST) ------------------------
  function initForm() {
    var form = document.getElementById("review-form");
    if (!form) return;
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var err = document.getElementById("rf-error");
      err.style.display = "none";

      var name = form.name.value.trim();
      var role = form.role.value.trim();
      var quote = form.quote.value.trim();
      var email = form.email.value.trim();
      var consent = form.consent.checked;

      if (!name || !role || !quote || !email) {
        return fail(err, "Please fill in your name, role, review, and email.");
      }
      if (!consent) {
        return fail(err, "Please tick the permission box so I can display your review.");
      }

      var btn = document.getElementById("rf-submit");
      btn.disabled = true;
      btn.textContent = "Sending...";

      var data = new URLSearchParams();
      data.append("name", name);
      data.append("credit", form.credit.value);
      data.append("role", role);
      data.append("company", form.company.value.trim());
      data.append("showCompany", form.showCompany.checked ? "Yes" : "No");
      data.append("quote", quote);
      data.append("rating", form.rating.value);
      data.append("linkedin", form.linkedin.value.trim());
      data.append("email", email);
      data.append("consent", "Yes");

      if (!CONFIGURED) {
        // Setup not finished yet: still show the client a friendly confirmation.
        return showThanks(form);
      }

      fetch(ENDPOINT, { method: "POST", mode: "no-cors", body: data })
        .then(function () { showThanks(form); })
        .catch(function () {
          btn.disabled = false;
          btn.textContent = "Submit review";
          fail(err, "Something went wrong sending your review. Please try again, or reach out via the Connect link.");
        });
    });
  }

  function fail(el, msg) { el.textContent = msg; el.style.display = "block"; return false; }

  function showThanks(form) {
    form.style.display = "none";
    var t = document.getElementById("rf-thanks");
    if (t) t.style.display = "block";
  }

  // ---- go --------------------------------------------------------
  document.addEventListener("DOMContentLoaded", function () {
    loadReviews();
    initForm();
  });
})();
