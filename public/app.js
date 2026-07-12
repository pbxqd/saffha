/* Reveals the sticky "Book on WhatsApp" bar once the main CTA scrolls out of
   view. Loaded with `defer`, so the DOM is ready when this runs. The page is
   fully functional without it — the bar simply stays hidden. */
(function () {
  var cta = document.getElementById("main-cta");
  var bar = document.getElementById("sticky-bar");
  if (!cta || !bar || !("IntersectionObserver" in window)) return;
  new IntersectionObserver(function (entries) {
    var e = entries[0];
    var passed = !e.isIntersecting && e.boundingClientRect.top < 0;
    bar.classList.toggle("show", passed);
    bar.setAttribute("aria-hidden", String(!passed));
  }, { threshold: 0 }).observe(cta);
})();

/* In-page Kuula scene switch. Section 360 CTAs carry data-kuula-* attributes;
   with JS active, clicking one swaps the main iframe's src, updates the "now
   viewing" label, marks the active CTA, and scrolls to the tour. Self-guarded:
   if the page has no [data-kuula-switch] elements (every page except
   /beit-nhar-4/), this block does nothing. No inline handlers — CSP-safe. With
   JS off, the CTA's real href opens the scene in a new tab instead. */
(function () {
  var ctas = document.querySelectorAll("[data-kuula-switch]");
  if (!ctas.length) return;
  // If the page has scene tabs (/beit-nhar-5/), the enhanced block below owns the
  // CTAs instead — bail so behavior on that page isn't handled twice. Pages
  // without tabs (/beit-nhar-4/) run this simple flow exactly as before.
  if (document.querySelector("[data-kuula-tab]")) return;
  Array.prototype.forEach.call(ctas, function (cta) {
    cta.addEventListener("click", function (e) {
      var frame = document.querySelector(cta.getAttribute("data-kuula-target") || "#tour-360-frame");
      var src = cta.getAttribute("data-kuula-src");
      // No target or src -> let the link fall back to opening in a new tab.
      if (!frame || !src) return;
      e.preventDefault();
      frame.setAttribute("src", src);
      var label = cta.getAttribute("data-kuula-label");
      var now = document.querySelector("[data-kuula-now]");
      if (now && label) now.textContent = label;
      Array.prototype.forEach.call(ctas, function (c) { c.classList.remove("is-active"); });
      cta.classList.add("is-active");
      var sec = document.getElementById("tour-360");
      if (sec) sec.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  });
})();

/* Enhanced Kuula scene switching (/beit-nhar-5/): scene tab chips + section CTAs
   drive the same main iframe, with a loading overlay and a status line that reads
   "جاري تحميل مشهد X..." during the swap, then "أنت تشاهد الآن: Y" once the iframe
   fires its load event. Self-guarded: does nothing unless [data-kuula-tab] exists.
   Changing iframe.src reloads the embed (no official Kuula API is used); the
   loading state just makes that reload feel intentional. No inline handlers. With
   JS off, the section CTAs still open their scene via the fallback href. */
(function () {
  var tabs = document.querySelectorAll("[data-kuula-tab]");
  if (!tabs.length) return;
  var frame = document.getElementById("tour-360-frame");
  if (!frame) return;
  var ctas = document.querySelectorAll("[data-kuula-switch]");
  var status = document.querySelector("[data-kuula-status]");
  var nowTpl = (status && status.getAttribute("data-now-tpl")) || "أنت تشاهد الآن: {name}";
  var loadTpl = (status && status.getAttribute("data-load-tpl")) || "جاري تحميل مشهد {name}...";
  var pendingLoad = null;

  function markActive(list, scene) {
    Array.prototype.forEach.call(list, function (el) {
      var on = el.getAttribute("data-kuula-scene") === scene;
      el.classList.toggle("is-active", on);
      if (el.hasAttribute("aria-pressed")) el.setAttribute("aria-pressed", on ? "true" : "false");
    });
  }

  function activate(scene, src, nowName, loadName, doScroll) {
    if (!src) return false;
    markActive(tabs, scene);
    markActive(ctas, scene);
    var embed = frame.parentNode;
    if (embed) embed.classList.add("is-loading");
    if (status && loadName) status.textContent = loadTpl.replace("{name}", loadName);
    if (pendingLoad) frame.removeEventListener("load", pendingLoad);
    pendingLoad = function () {
      frame.removeEventListener("load", pendingLoad);
      pendingLoad = null;
      if (embed) embed.classList.remove("is-loading");
      if (status && nowName) status.textContent = nowTpl.replace("{name}", nowName);
    };
    frame.addEventListener("load", pendingLoad);
    frame.setAttribute("src", src);
    if (doScroll) {
      var sec = document.getElementById("tour-360");
      if (sec) sec.scrollIntoView({ behavior: "smooth", block: "start" });
    }
    return true;
  }

  Array.prototype.forEach.call(tabs, function (tab) {
    tab.addEventListener("click", function (e) {
      e.preventDefault();
      activate(
        tab.getAttribute("data-kuula-scene"),
        tab.getAttribute("data-kuula-src"),
        tab.getAttribute("data-kuula-now"),
        tab.getAttribute("data-kuula-loading"),
        false
      );
    });
  });

  Array.prototype.forEach.call(ctas, function (cta) {
    cta.addEventListener("click", function (e) {
      var ok = activate(
        cta.getAttribute("data-kuula-scene"),
        cta.getAttribute("data-kuula-src"),
        cta.getAttribute("data-kuula-now"),
        cta.getAttribute("data-kuula-loading"),
        true
      );
      if (ok) e.preventDefault();
    });
  });
})();
