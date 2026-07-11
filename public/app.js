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
