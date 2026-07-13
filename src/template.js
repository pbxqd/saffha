/**
 * Saffha page templates.
 * renderClientPage(client) -> full HTML for one client page.
 * renderIndex(clients)     -> the saffha.com directory page.
 *
 * Design intent: calm, flat, boutique-hotel feel. One warm accent color,
 * hairline dividers instead of cards, no gradients or decorative effects.
 * Everything is self-contained (inline CSS/SVG) so pages stay fast
 * and deploy anywhere as plain static files.
 */

const esc = (s = "") =>
  String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/* ---------- inline icon set (thin stroke, quiet) ---------- */

const stroke = (paths, extra = "") =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}${extra}</svg>`;

const ICONS = {
  whatsapp: `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/></svg>`,
  map: stroke(`<path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/>`),
  instagram: stroke(`<rect x="2.5" y="2.5" width="19" height="19" rx="5.5"/><circle cx="12" cy="12" r="4.2"/>`, `<circle cx="17.4" cy="6.6" r="1.1" fill="currentColor" stroke="none"/>`),
  tour: stroke(`<path d="M20.49 15a8.5 8.5 0 1 1-.99-8.36"/><path d="M21 4v4.5h-4.5"/><circle cx="12" cy="12" r="2.2"/>`),
  tag: stroke(`<path d="M20.59 13.41 12 22l-8.59-8.59A2 2 0 0 1 3 12V4a1 1 0 0 1 1-1h8a2 2 0 0 1 1.41.59L22 12.17a2 2 0 0 1-1.41 3.41z" transform="translate(0 -1)"/><circle cx="7.5" cy="7.5" r="1.3"/>`),
  gallery: stroke(`<rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="8.7" cy="8.7" r="1.6"/><path d="m21 15.5-4.8-4.8L5.5 21"/>`),
  phone: stroke(`<path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6A19.79 19.79 0 0 1 2.12 4.18 2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.34 1.85.57 2.81.7A2 2 0 0 1 22 16.92z"/>`),
  home: stroke(`<path d="M3 10.5 12 3l9 7.5V20a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 20z"/><path d="M9.5 21.5v-7h5v7"/>`),
  family: stroke(`<path d="M16.5 21v-1.8a3.6 3.6 0 0 0-3.6-3.6H5.6A3.6 3.6 0 0 0 2 19.2V21"/><circle cx="9.25" cy="7.6" r="3.6"/><path d="M22 21v-1.8a3.6 3.6 0 0 0-2.7-3.48"/><path d="M15.7 4.12a3.6 3.6 0 0 1 0 6.97"/>`),
  pool: stroke(`<path d="M2 16c1.7-1.4 3.3-1.4 5 0s3.3 1.4 5 0 3.3-1.4 5 0 3.3 1.4 5 0"/><path d="M8.5 13V5.2A2.2 2.2 0 0 1 10.7 3h.3"/><path d="M15.5 13V5.2A2.2 2.2 0 0 1 17.7 3h.3"/><path d="M8.5 6.5h7M8.5 10h7"/>`),
  parking: stroke(`<rect x="3" y="3" width="18" height="18" rx="4"/><path d="M9.5 17V7h3.5a3 3 0 0 1 0 6H9.5"/>`),
  location: stroke(`<path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/>`),
  palm: stroke(`<path d="M12.5 9.5c-1 3.5-1.3 7.5-1 12"/><path d="M12.5 9.5C11 7 8.5 6 5.5 6.8c1.6-2.8 4.6-3.6 7-2.1"/><path d="M12.5 9.5C13 6.6 15.2 4.8 18.4 5c-2-2.3-5-2.4-6.9-.4"/><path d="M12.5 9.5c2.6-1.2 5.4-.6 7.3 1.6-2.9.7-5.5 0-7.3-1.6z"/><path d="M12.5 9.5c-2.7-1-5.3-.3-7 1.9 2.8.6 5.3-.1 7-1.9z"/>`),
  chevron: stroke(`<path d="m9 5 7 7-7 7"/>`),
  chevronR: stroke(`<path d="m15 5-7 7 7 7"/>`),
  star: `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="m12 2 2.9 6.26L22 9.27l-5 4.87L18.18 22 12 18.56 5.82 22 7 14.14l-5-4.87 7.1-1.01L12 2z"/></svg>`,
  check: stroke(`<path d="m5 12.5 4.5 4.5L19 6"/>`),
  pin: stroke(`<path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/>`),
  bell: stroke(`<path d="M6 9a6 6 0 0 1 12 0c0 5 2 6 2 6H4s2-1 2-6z"/><path d="M10.5 20a1.8 1.8 0 0 0 3 0"/>`),
  doc: stroke(`<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/><path d="M9 13h6M9 17h4"/>`),
  bed: stroke(`<path d="M3 8v11M3 12h18a0 0 0 0 1 0 0v7M21 19v-4a3 3 0 0 0-3-3H8"/><path d="M7 12V9.5A1.5 1.5 0 0 1 8.5 8H12v4"/>`),
  calendar: stroke(`<rect x="3" y="4.5" width="18" height="16.5" rx="2.5"/><path d="M3 9h18M8 2.5v4M16 2.5v4"/><path d="m9 14.5 2 2 4-4"/>`),
  play: stroke(`<circle cx="12" cy="12" r="9"/><path d="M10 8.5v7l6-3.5z" fill="currentColor" stroke="none"/>`),
};

const FONT = `<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link href="https://fonts.googleapis.com/css2?family=Tajawal:wght@400;500;700&display=swap" rel="stylesheet">`;

/* ---------- client page ---------- */

export function renderClientPage(c) {
  const t = c.theme || {};
  const waHref = `https://wa.me/${c.whatsapp}?text=${encodeURIComponent(c.whatsappMessage || "")}`;

  const linkRows = (c.links || [])
    .map((l) => {
      const external = /^https?:/.test(l.url);
      return `
      <a class="row" href="${esc(l.url)}"${external ? ` target="_blank" rel="noopener noreferrer"` : ""}>
        <span class="row-ic">${ICONS[l.icon] || ICONS.map}</span>
        <span class="row-label">${esc(l.label)}</span>
        <span class="row-ar" lang="ar" dir="rtl">${esc(l.labelAr)}</span>
        <span class="row-chev">${ICONS.chevron}</span>
      </a>`;
    })
    .join("");

  const infoItems = (c.features || [])
    .map(
      (f) => `
      <div class="info-item">
        <span class="info-ic">${ICONS[f.icon] || ICONS.home}</span>
        <span class="info-en">${esc(f.label)}</span>
        <span class="info-ar" lang="ar" dir="rtl">${esc(f.labelAr)}</span>
      </div>`
    )
    .join("");

  const ogTitle = `${c.name} — ${c.nameAr} | ${c.city}`;
  const ogDesc = `${c.tagline}. ${c.description}`;

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(ogTitle)}</title>
<meta name="description" content="${esc(ogDesc)}">
<meta name="theme-color" content="${esc(t.bg || "#faf7f2")}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Saffha">
<meta property="og:title" content="${esc(ogTitle)}">
<meta property="og:description" content="${esc(ogDesc)}">
${c.og?.url ? `<meta property="og:url" content="${esc(c.og.url)}">` : ""}
${c.og?.image ? `<meta property="og:image" content="${esc(c.og.image)}">` : ""}
<meta name="twitter:card" content="summary_large_image">
${c.og?.url ? `<link rel="canonical" href="${esc(c.og.url)}">` : ""}
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
${FONT}
<style>
:root{
  --bg:${t.bg || "#faf7f2"};
  --ink:${t.ink || "#26221b"};
  --muted:#7a7061;
  --accent:${t.accent || "#96613a"};
  --line:#e6dfd2;
  --surface:#fffdf9;
  --wa:#1daa61;
}
*{box-sizing:border-box;margin:0;padding:0}
html{-webkit-text-size-adjust:100%}
body{
  font-family:"Tajawal",system-ui,-apple-system,"Segoe UI",sans-serif;
  background:var(--bg);color:var(--ink);line-height:1.55;
  animation:appear .35s ease both;
}
@keyframes appear{from{opacity:0}}
@media (prefers-reduced-motion:reduce){body{animation:none}.bar{transition:none}}
a{text-decoration:none;color:inherit;-webkit-tap-highlight-color:transparent}
.page{
  max-width:440px;margin:0 auto;
  padding:0 22px calc(env(safe-area-inset-bottom) + 96px);
}
/* ---------- header ---------- */
header{padding:calc(env(safe-area-inset-top) + 44px) 0 26px}
.loc{
  display:flex;align-items:center;gap:6px;
  font-size:13px;font-weight:500;color:var(--muted);
  letter-spacing:.04em;
}
.loc svg{width:14px;height:14px;color:var(--accent)}
h1{font-size:29px;font-weight:700;letter-spacing:-.01em;margin-top:8px}
.ar-name{font-size:17px;font-weight:500;color:var(--accent);margin-top:1px}
.tagline{font-size:15px;color:var(--ink);margin-top:12px}
.desc{font-size:14px;color:var(--muted);margin-top:2px;max-width:36ch}
/* ---------- photo area ---------- */
.photo{
  margin-top:4px;aspect-ratio:16/10;border-radius:14px;
  background:#ede5d5;border:1px solid var(--line);
  display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;
  color:var(--muted);
}
.photo svg{width:34px;height:34px;color:var(--accent);opacity:.55}
.photo span{font-size:13px}
/* ---------- primary CTA ---------- */
.cta{
  display:flex;align-items:center;justify-content:center;gap:10px;
  margin-top:22px;padding:16px;
  background:var(--wa);color:#fff;border-radius:12px;
  font-size:16.5px;font-weight:700;
}
.cta:active{background:#189655}
.cta svg{width:22px;height:22px;flex:none}
.cta i{font-style:normal;font-weight:500;font-size:14.5px;opacity:.95}
.reply-note{margin-top:10px;font-size:12.5px;color:var(--muted);text-align:center}
/* ---------- links ---------- */
.links{
  margin-top:28px;
  background:var(--surface);
  border:1px solid var(--line);border-radius:14px;
  overflow:hidden;
}
.row{
  display:flex;align-items:center;gap:13px;
  padding:15px 16px;
}
.row + .row{border-top:1px solid var(--line)}
.row:active{background:#f6f0e6}
.row-ic{flex:none;color:var(--accent);display:grid;place-items:center}
.row-ic svg{width:20px;height:20px}
.row-label{flex:1;min-width:0;font-size:15px;font-weight:500}
.row-ar{font-size:12.5px;color:var(--muted)}
.row-chev{flex:none;color:#c9c0af;display:grid;place-items:center}
.row-chev svg{width:14px;height:14px}
/* ---------- info row ---------- */
.info{
  margin-top:30px;padding:18px 0;
  border-top:1px solid var(--line);border-bottom:1px solid var(--line);
  display:grid;grid-template-columns:repeat(4,1fr);gap:6px;
  text-align:center;
}
.info-item{display:flex;flex-direction:column;align-items:center;gap:5px}
.info-ic{color:var(--accent)}
.info-ic svg{width:21px;height:21px}
.info-en{font-size:12px;font-weight:500;line-height:1.3}
.info-ar{font-size:11px;color:var(--muted);line-height:1.3}
/* ---------- footer ---------- */
footer{margin-top:34px;text-align:center;color:var(--muted)}
footer .powered{font-size:12px;letter-spacing:.08em;text-transform:uppercase}
footer .powered a{font-weight:700;color:var(--accent)}
footer .lines{margin-top:5px;font-size:12.5px}
/* ---------- sticky bar ---------- */
.bar{
  position:fixed;left:0;right:0;bottom:0;z-index:20;
  background:var(--bg);border-top:1px solid var(--line);
  transform:translateY(110%);transition:transform .25s ease;
}
.bar.show{transform:translateY(0)}
.bar-inner{
  max-width:440px;margin:0 auto;
  padding:10px 22px calc(env(safe-area-inset-bottom) + 10px);
}
.bar .cta{margin-top:0;padding:14px;font-size:15.5px}
</style>
</head>
<body>
<div class="page">
  <header>
    <p class="loc">${ICONS.map} ${esc(c.city)} <span lang="ar" dir="rtl">· ${esc(c.cityAr)}</span></p>
    <h1>${esc(c.name)}</h1>
    <p class="ar-name" lang="ar" dir="rtl">${esc(c.nameAr)}</p>
    <p class="tagline">${esc(c.tagline)}</p>
    <p class="desc">${esc(c.description)}</p>
  </header>

  <figure class="photo" id="gallery">
    ${ICONS.palm}
    <span>Photos coming soon · <span lang="ar" dir="rtl">الصور قريباً</span></span>
  </figure>

  <a class="cta" id="main-cta" href="${esc(waHref)}" target="_blank" rel="noopener noreferrer">
    ${ICONS.whatsapp} Book on WhatsApp <i lang="ar" dir="rtl">· احجز عبر الواتساب</i>
  </a>
  ${c.replyNote ? `<p class="reply-note">${esc(c.replyNote)} · <span lang="ar" dir="rtl">${esc(c.replyNoteAr)}</span></p>` : ""}

  <nav class="links" aria-label="Business links">${linkRows}</nav>

  <section class="info">${infoItems}</section>

  <footer>
    <p class="powered">Powered by <a href="https://saffha.com" target="_blank" rel="noopener noreferrer">Saffha</a></p>
    <p class="lines">One page for every business · <span lang="ar" dir="rtl">صفحة واحدة تجمع كل روابط عملك</span></p>
  </footer>
</div>

<div class="bar" id="sticky-bar" aria-hidden="true">
  <div class="bar-inner">
    <a class="cta" href="${esc(waHref)}" target="_blank" rel="noopener noreferrer">
      ${ICONS.whatsapp} Book on WhatsApp <i lang="ar" dir="rtl">· احجز الآن</i>
    </a>
  </div>
</div>

<script src="/app.js" defer></script>
</body>
</html>`;
}

/* ---------- hospitality page (Arabic-first, RTL) ---------- */

export function renderHospitalityPage(c) {
  const t = c.theme || {};
  const waHref = `https://wa.me/${c.whatsapp}?text=${encodeURIComponent(c.whatsappMessage || "")}`;

  const hrefFor = (l) => {
    if (l.anchor) return l.anchor;
    switch (l.type) {
      case "whatsapp": return waHref;
      case "map": return c.mapUrl || "#";
      case "tour": return c.tourUrl || "#";
      case "phone": return `tel:${c.phone || ""}`;
      case "instagram": return c.instagramUrl || c.instagram || "#";
      case "booking": return c.bookingUrl || "#";
      case "almasara": return c.almasaraUrl || "#";
      default: return l.url || "#";
    }
  };

  // Action tiles. First item with primary:true becomes the full-width dominant
  // tile and carries id="main-cta" (watched by /app.js for the sticky bar).
  let primaryUsed = false;
  const tiles = (c.quickLinks || [])
    .map((l) => {
      const href = hrefFor(l);
      const external = /^https?:/.test(href);
      const isPrimary = l.primary && !primaryUsed;
      if (isPrimary) primaryUsed = true;
      const cls = ["tile", `acc-${l.accent || "neutral"}`, isPrimary ? "tile-wide tile-primary" : ""]
        .filter(Boolean)
        .join(" ");
      return `
        <a class="${cls}"${isPrimary ? ` id="main-cta"` : ""} href="${esc(href)}"${external ? ` target="_blank" rel="noopener noreferrer"` : ""}>
          <span class="tile-ic">${l.img ? `<img class="tile-logo" src="${esc(l.img)}" alt="" width="26" height="26" loading="lazy" decoding="async">` : ICONS[l.icon] || ICONS.map}</span>
          <span class="tile-body">
            <b class="tile-label">${esc(l.label)}</b>
            ${l.help ? `<span class="tile-help">${esc(l.help)}</span>` : ""}
          </span>
          <span class="tile-chev">${ICONS.chevronR}</span>
        </a>`;
    })
    .join("");

  const trust = (c.trust || [])
    .map((x) => `<div class="trust-card"><b>${esc(x.value)}</b><span>${esc(x.label)}</span></div>`)
    .join("");

  // The hero photo lives in the top hero only. If a lower section points at the
  // same image, render it as a clean placeholder tone instead of duplicating it.
  const heroImg = c.hero?.image || "";
  // Optional scene list (tour.scenes): drives the scene tab chips and the loading/
  // status flow on the enhanced 360 section. Only pages that define it (i.e.
  // /beit-nhar-5/) get tabs; without it, everything below stays byte-identical.
  const sceneList = Array.isArray(c.tour?.scenes) ? c.tour.scenes : [];
  const hasScenes = sceneList.length > 0;
  // Official Kuula Player API mode (tour.useApi): only /beit-nhar-6/. When on, the
  // iframe is marked data-kuula-api and tabs/CTAs carry data-kuula-post-id so
  // /app.js can call KuulaPlayerAPI.load(frameId, postId) instead of swapping
  // iframe.src. Gated, so pages without it stay byte-identical.
  const useApi = hasScenes && c.tour?.useApi === true;
  const sections = (c.sections || [])
    .map((s) => {
      const usePhoto = s.image && s.image !== heroImg;
      // Optional per-section 360 link: a small, subtle pill button. Its href is a
      // real Kuula scene URL that opens in a new tab when JS is off. With JS on,
      // /app.js reads the data-kuula-* attributes to swap the main iframe in place
      // instead. It's a plain <a> (no iframe, no script) and only rendered when the
      // section provides kuulaUrl, so sections without it — and every existing
      // page — stay byte-identical.
      // When the page has scenes, the CTA also carries scene/now/loading data so a
      // click activates the matching tab and drives the loading status (gated, so
      // pages without scenes keep the exact same CTA markup).
      const sc = hasScenes ? sceneList.find((v) => v.src === s.kuulaUrl) : null;
      const sceneAttrs = sc
        ? ` data-kuula-scene="${esc(sc.key)}" data-kuula-now="${esc(sc.now || s.title)}" data-kuula-loading="${esc(sc.loading || sc.tab || s.title)}"${useApi && sc.postId ? ` data-kuula-post-id="${esc(sc.postId)}"` : ""}`
        : "";
      const sectionCta = s.kuulaUrl
        ? `
        <a class="feat-360" href="${esc(s.kuulaUrl)}" target="_blank" rel="noopener noreferrer" data-kuula-switch data-kuula-target="#tour-360-frame" data-kuula-src="${esc(s.kuulaUrl)}" data-kuula-label="${esc(s.title)}"${sceneAttrs}>${ICONS.tour}<span>${esc(s.ctaLabel || "شاهد هذا المكان 360")}</span></a>`
        : "";
      return `
      <article class="feat">
        <div class="feat-img tone-${esc(s.tone || "warm")}"${usePhoto ? ` style="background-image:url('${esc(s.image)}')"` : ""} role="img" aria-label="${esc(s.title)}"></div>
        <h3>${esc(s.title)}</h3>
        <p>${esc(s.text)}</p>${sectionCta}
      </article>`;
    })
    .join("");
  // Inject the pill CSS only when at least one section has a 360 link.
  const hasSectionKuula = (c.sections || []).some((s) => s.kuulaUrl);
  const sectionKuulaStyle = hasSectionKuula
    ? `<style>
.feat-360{display:inline-flex;align-items:center;gap:7px;margin-top:11px;padding:8px 13px;border-radius:999px;font-size:13px;font-weight:600;color:#1c7683;background:var(--surface);border:1px solid var(--line);text-decoration:none}
.feat-360 svg{width:16px;height:16px;flex:0 0 auto}
.feat-360:active{background:#eef4f5}
.feat-360.is-active{background:#eef4f5;border-color:#bcd7db;color:#155e69}
.tour-now{font-size:13px;color:var(--muted);margin:2px 0 12px;padding:0 2px}
.tour-now b{color:var(--ink);font-weight:700}
</style>
`
    : "";

  const facilities = (c.facilities || [])
    .map((f) => `<li>${ICONS.check}<span>${esc(f)}</span></li>`)
    .join("");

  const rooms = (c.rooms || [])
    .map((r) => `<li><span class="dot"></span>${esc(r)}</li>`)
    .join("");

  const highlights = (c.highlights || [])
    .map((h) => `<li>${ICONS.check}<span>${esc(h)}</span></li>`)
    .join("");

  const condRows = (arr) =>
    (arr || [])
      .map((x) => `<div class="cond"><span class="cond-l">${esc(x.label)}</span><span class="cond-v">${esc(x.value)}</span></div>`)
      .join("");
  const pricesTimes = condRows(c.pricesTimes);
  const conditions = condRows(c.conditions);

  const r = c.ratings || {};
  const og = c.og || {};

  // 360 tour: card + button link. If no URL, the card is a non-link (no dead "#").
  const tourUrl = c.tour?.url || c.tourUrl || "";
  const tourExternal = /^https?:/.test(tourUrl);
  const tourLinkAttrs = tourUrl
    ? ` href="${esc(tourUrl)}"${tourExternal ? ` target="_blank" rel="noopener noreferrer"` : ""}`
    : "";
  const tourPreviewStyle = c.tour?.preview ? ` style="background-image:url('${esc(c.tour.preview)}')"` : "";

  // Premium 360: when tour.embedUrl is set, the section shows a responsive,
  // rounded Kuula iframe (no third-party script) with the external button kept
  // as a fallback. When it's absent, the section renders exactly as before
  // (preview card + button), so pages without an embed stay byte-identical.
  const tourEmbed = c.tour?.embedUrl || "";
  // Optional "tall" layout (tour.embedLayout === "tall"): a taller, mobile-first
  // immersive embed sized by clamp() instead of aspect-ratio. Absent this flag,
  // the embed renders exactly as before (aspect-ratio card), so existing pages
  // stay byte-identical.
  const tourTall = Boolean(tourEmbed) && c.tour?.embedLayout === "tall";
  // In-page scene switching: when the page has both the main embed and per-section
  // 360 links, the iframe gets a stable id and a "now viewing" label that /app.js
  // updates as CTAs are clicked. Gated so pages without section links (all existing
  // pages) render byte-identically.
  const tourSwitch = Boolean(tourEmbed) && hasSectionKuula;
  const frameId = tourSwitch ? ` id="tour-360-frame"` : "";
  // Marker that puts /app.js into Kuula Player API mode (only /beit-nhar-6/).
  const apiAttr = useApi ? ` data-kuula-api="true"` : "";
  // Official Kuula Player API script (api.js only, NOT embed.js), loaded on the API
  // page only. Placed before /app.js so KuulaPlayerAPI is defined first. CSP allows
  // https://static.kuula.io in script-src.
  const kuulaApiScript = useApi
    ? `<script src="https://static.kuula.io/api.js"></script>\n`
    : "";
  // Enhanced scene-switching (only /beit-nhar-5/): scene tab chips above the iframe
  // + a full-text status line that shows a loading message during the swap. Gated
  // on tour.scenes, so /beit-nhar-4/ and every other page stay byte-identical.
  const tourScenes = Boolean(tourEmbed) && hasScenes;
  const sceneTabs = tourScenes
    ? `
    <div class="scene-tabs" role="tablist" aria-label="مشاهد الجولة">${sceneList
        .map(
          (v, i) =>
            `<button type="button" class="scene-tab${i === 0 ? " is-active" : ""}" data-kuula-tab data-kuula-scene="${esc(v.key)}" data-kuula-src="${esc(v.src)}" data-kuula-now="${esc(v.now)}" data-kuula-loading="${esc(v.loading || v.tab)}"${useApi && v.postId ? ` data-kuula-post-id="${esc(v.postId)}"` : ""} aria-pressed="${i === 0 ? "true" : "false"}">${esc(v.tab)}</button>`
        )
        .join("")}</div>`
    : "";
  const sceneTabsStyle = tourScenes
    ? `<style>
.scene-tabs{display:flex;flex-wrap:wrap;gap:8px;margin:6px 0 12px;padding:0 2px}
.scene-tab{font:inherit;font-size:13px;font-weight:600;color:var(--muted);background:var(--surface);border:1px solid var(--line);border-radius:999px;padding:8px 14px;cursor:pointer;transition:background .15s,color .15s,border-color .15s}
.scene-tab.is-active{background:#eef4f5;border-color:#bcd7db;color:#155e69}
.tour-embed.is-loading{position:relative}
.tour-embed.is-loading::after{content:"";position:absolute;inset:0;background:rgba(0,0,0,.35)}
.tour-embed.is-loading::before{content:"";position:absolute;top:50%;left:50%;width:34px;height:34px;margin:-17px 0 0 -17px;border:3px solid rgba(255,255,255,.4);border-top-color:#fff;border-radius:50%;z-index:1;animation:kspin .8s linear infinite}
@keyframes kspin{to{transform:rotate(360deg)}}
@media (prefers-reduced-motion:reduce){.tour-embed.is-loading::before{animation:none}}
</style>
`
    : "";
  const tourNowLabel = tourScenes
    ? `
    <p class="tour-now" data-kuula-status data-now-tpl="أنت تشاهد الآن: {name}" data-load-tpl="جاري تحميل مشهد {name}...">أنت تشاهد الآن: ${esc(sceneList[0].now)}</p>`
    : tourSwitch
    ? `
    <p class="tour-now">أنت تشاهد الآن: <b data-kuula-now>الجولة الكاملة</b></p>`
    : "";
  const tourEmbedStyle = tourTall
    ? `<style>
.tour-embed{width:100%;height:clamp(520px,72vh,720px);margin:14px 0 16px;border-radius:var(--radius);overflow:hidden;border:1px solid var(--line);background:#000;box-shadow:0 10px 30px rgba(30,40,35,.14)}
.tour-embed iframe{width:100%;height:100%;border:0;display:block}
</style>
`
    : tourEmbed
    ? `<style>
.tour-embed{position:relative;width:100%;aspect-ratio:4/3;margin:14px 0 16px;border-radius:var(--radius);overflow:hidden;border:1px solid var(--line);background:#000;box-shadow:0 10px 30px rgba(30,40,35,.14)}
.tour-embed iframe{position:absolute;inset:0;width:100%;height:100%;border:0;display:block}
@media(min-width:520px){.tour-embed{aspect-ratio:16/9}}
</style>
`
    : "";
  const tourIframe = tourTall
    ? `<iframe${frameId}${apiAttr} title="جولة 360 لبيت نهار للضيافة" width="100%" frameborder="0" allow="xr-spatial-tracking; gyroscope; accelerometer" allowfullscreen scrolling="no" loading="lazy" referrerpolicy="strict-origin-when-cross-origin" src="${esc(tourEmbed)}"></iframe>`
    : `<iframe${frameId}${apiAttr} src="${esc(tourEmbed)}" title="جولة 360 لبيت نهار للضيافة" loading="lazy" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe>`;
  const tour360Section = tourEmbed
    ? `  <section id="tour-360" class="tour-premium">
    <div class="sec-head"><h2>${esc(c.tour?.title || "شاهد المكان بجولة 360")}</h2></div>
    ${c.tour?.text ? `<p class="tour-note">${esc(c.tour.text)}</p>` : ""}${sceneTabs}
    <div class="tour-embed">
      ${tourIframe}
    </div>${tourNowLabel}
    <a class="cta tour-btn" href="${esc(tourUrl || "#")}"${tourUrl && tourExternal ? ` target="_blank" rel="noopener noreferrer"` : ""}>${ICONS.tour} ${esc(c.tour?.button || "فتح جولة 360")}</a>
  </section>`
    : `  <section id="tour-360">
    <div class="sec-head"><h2>${esc(c.tour?.title || "شاهد المكان بجولة 360")}</h2></div>
    ${c.tour?.text ? `<p class="tour-note">${esc(c.tour.text)}</p>` : ""}
    ${tourUrl ? `<a class="tour-card"${tourLinkAttrs} aria-label="${esc(c.tour?.button || "فتح جولة 360")}">` : `<div class="tour-card">`}
      <div class="tour-preview"${tourPreviewStyle} role="img" aria-label="معاينة جولة 360">
        <span class="tour-ring">${ICONS.tour}<b>360°</b></span>
      </div>
    ${tourUrl ? `</a>` : `</div>`}
    <a class="cta tour-btn" href="${esc(tourUrl || "#")}"${tourUrl && tourExternal ? ` target="_blank" rel="noopener noreferrer"` : ""}>${ICONS.tour} ${esc(c.tour?.button || "فتح جولة 360")}</a>
  </section>`;

  return `<!doctype html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(og.title || c.name)}</title>
<meta name="description" content="${esc(og.description || c.positioning || "")}">
<meta name="theme-color" content="${esc(t.bg || "#faf7f2")}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Saffha">
<meta property="og:title" content="${esc(og.title || c.name)}">
<meta property="og:description" content="${esc(og.description || c.positioning || "")}">
${og.url ? `<meta property="og:url" content="${esc(og.url)}">` : ""}
${og.image ? `<meta property="og:image" content="${esc(og.image)}">
<meta property="og:image:secure_url" content="${esc(og.image)}">
<meta property="og:image:type" content="${esc(og.imageType || "image/jpeg")}">
<meta property="og:image:width" content="${esc(String(og.imageWidth || 1200))}">
<meta property="og:image:height" content="${esc(String(og.imageHeight || 630))}">
<meta property="og:image:alt" content="${esc(og.imageAlt || og.title || c.name)}">` : ""}
${og.locale ? `<meta property="og:locale" content="${esc(og.locale)}">` : ""}
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(og.title || c.name)}">
<meta name="twitter:description" content="${esc(og.description || c.positioning || "")}">
${og.image ? `<meta name="twitter:image" content="${esc(og.image)}">` : ""}
${og.url ? `<link rel="canonical" href="${esc(og.url)}">` : ""}
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
${FONT}
<style>
:root{
  --bg:${t.bg || "#faf7f2"};
  --ink:${t.ink || "#26221b"};
  --muted:#7a7061;
  --accent:${t.accent || "#96613a"};
  --line:#e6dfd2;
  --surface:#fffdf9;
  --wa:#1daa61;
  --radius:16px;
}
*{box-sizing:border-box;margin:0;padding:0}
html{-webkit-text-size-adjust:100%;scroll-behavior:smooth}
body{
  font-family:"Tajawal",system-ui,-apple-system,"Segoe UI",sans-serif;
  background:#ece5d8;color:var(--ink);line-height:1.7;
  animation:appear .35s ease both;
}
@keyframes appear{from{opacity:0}}
section[id]{scroll-margin-top:16px}
@media (prefers-reduced-motion:reduce){
  html{scroll-behavior:auto}
  body{animation:none}
  .bar,.tile{transition:none}
  .tile:hover,.tile:active{transform:none}
}
a{text-decoration:none;color:inherit;-webkit-tap-highlight-color:transparent}
.page{
  max-width:460px;margin:0 auto;background:var(--bg);min-height:100dvh;
  padding-bottom:calc(env(safe-area-inset-bottom) + 88px);
}
section{padding:0 20px}
.sec-head{display:flex;align-items:center;gap:9px;margin:34px 0 14px}
.sec-head h2{font-size:19px;font-weight:700}
.sec-head::after{content:"";flex:1;height:1px;background:var(--line)}
/* ---------- hero ---------- */
.hero{padding-top:env(safe-area-inset-top)}
.hero-photo{
  width:100%;aspect-ratio:4/3;max-height:62vh;
  background-color:#2f4a54;                 /* clean fallback if photo is missing */
  background-size:cover;background-position:center;background-repeat:no-repeat;
  border-radius:0 0 22px 22px;
  box-shadow:0 8px 22px rgba(30,40,35,.12);
}
.hero-info{padding:18px 20px 0}
.hero-info h1{font-size:27px;font-weight:700;line-height:1.3;color:var(--ink)}
.hero-info .htag{font-size:16px;font-weight:500;color:var(--accent);margin-top:3px}
.hero-info .hloc{display:flex;align-items:center;gap:6px;font-size:13.5px;color:var(--muted);margin-top:10px}
.hero-info .hloc svg{width:15px;height:15px;color:var(--accent);flex:none}
.hero-rate{display:flex;align-items:center;gap:10px;margin-top:14px;flex-wrap:wrap}
.hero-rate .pill{
  display:inline-flex;align-items:center;gap:6px;
  border-radius:999px;padding:6px 12px;font-size:13px;font-weight:600;
}
.pill-score{background:var(--accent);color:#fff}
.pill-score b{font-weight:800}
.pill-score svg{width:14px;height:14px;color:#fff}
.hero-meta{font-size:12.5px;color:var(--muted)}
/* ---------- primary CTA ---------- */
.cta{
  display:flex;align-items:center;justify-content:center;gap:10px;
  padding:16px;background:var(--wa);color:#fff;border-radius:12px;
  font-size:16.5px;font-weight:700;
}
.cta:active{background:#189655}
.cta svg{width:22px;height:22px;flex:none}
/* ---------- action tiles ---------- */
.tiles{
  display:grid;grid-template-columns:1fr 1fr;gap:12px;
  padding:20px 20px 0;
}
.tile{
  position:relative;display:flex;align-items:center;gap:11px;
  min-height:76px;padding:13px 14px;
  background:var(--surface);border:1px solid var(--line);border-radius:16px;
  overflow:hidden;
  transition:transform .16s ease, box-shadow .16s ease, border-color .16s ease;
}
.tile::before{
  content:"";position:absolute;inset-block-start:0;inset-inline:0;height:3px;
  background:var(--tile);opacity:.9;
}
.tile:hover{transform:translateY(-2px);box-shadow:0 8px 20px rgba(30,40,35,.10);border-color:var(--tile)}
.tile:active{transform:scale(.98)}
.tile-ic{
  flex:none;width:42px;height:42px;border-radius:12px;display:grid;place-items:center;
  background:var(--tint);color:var(--tile);
}
.tile-ic svg{width:22px;height:22px}
.tile-logo{width:26px;height:26px;object-fit:contain;display:block}
.tile-body{flex:1;min-width:0;display:flex;flex-direction:column}
.tile-label{font-size:15px;font-weight:700;line-height:1.35}
.tile-help{font-size:12px;font-weight:400;color:var(--muted);line-height:1.4;margin-top:1px}
.tile-chev{flex:none;color:#c9c0af;align-self:center}
.tile-chev svg{width:15px;height:15px}
/* full-width primary (WhatsApp) */
.tile-wide{grid-column:1 / -1}
.tile-primary{
  min-height:72px;background:var(--wa);border-color:var(--wa);color:#fff;
}
.tile-primary::before{display:none}
.tile-primary .tile-ic{background:rgba(255,255,255,.18);color:#fff}
.tile-primary .tile-help{color:rgba(255,255,255,.9)}
.tile-primary .tile-chev{color:rgba(255,255,255,.85)}
.tile-primary:hover{box-shadow:0 10px 24px rgba(31,170,89,.28);border-color:var(--wa)}
.tile-primary:active{background:#189655}
/* per-tile accent identities (icon chip tint + top strip + hover border) */
.acc-wa     {--tile:#1daa61;--tint:#e4f4ea}
.acc-gold   {--tile:#b98a34;--tint:#f5ecd7}
.acc-teal   {--tile:#1f8a99;--tint:#e0eef0}
.acc-map    {--tile:#c05a3c;--tint:#f6e5dd}
.acc-neutral{--tile:#96613a;--tint:#f1e7db}
.acc-slate  {--tile:#5c6672;--tint:#e9ebee}
.acc-navy   {--tile:#2a4a86;--tint:#e3e8f2}
.acc-sand   {--tile:#a86f34;--tint:#f3e8d6}
.acc-pink   {--tile:#b5518f;--tint:#f6e3ef}
/* ---------- 360 tour card ---------- */
.tour-note{font-size:14px;color:var(--muted);margin:-6px 0 12px;padding:0 2px}
.tour-card{display:block;background:var(--surface);border:1px solid var(--line);border-radius:16px;overflow:hidden;margin-top:0;transition:box-shadow .16s ease}
a.tour-card:hover{box-shadow:0 8px 22px rgba(30,40,35,.12)}
a.tour-card:active{transform:scale(.995)}
.tour-preview{
  position:relative;aspect-ratio:16/9;background-color:#1f6b74;
  background-size:cover;background-position:center;background-repeat:no-repeat;
  display:grid;place-items:center;
}
.tour-preview::after{content:"";position:absolute;inset:0;background:rgba(15,30,34,.26)}
.tour-ring{
  position:relative;z-index:1;
  display:flex;flex-direction:column;align-items:center;justify-content:center;gap:0;
  width:76px;height:76px;border-radius:50%;color:#fff;
  background:rgba(20,35,40,.42);border:1.5px solid rgba(255,255,255,.9);
  -webkit-backdrop-filter:blur(2px);backdrop-filter:blur(2px);
  transition:background .16s ease;
}
a.tour-card:hover .tour-ring{background:rgba(20,35,40,.56)}
.tour-ring svg{width:25px;height:25px}
.tour-ring b{font-size:12px;font-weight:700;letter-spacing:.02em}
.tour-btn{
  margin-top:12px;padding:12px;font-size:14.5px;
  background:var(--surface);color:#1c7683;border:1px solid var(--line);
}
.tour-btn svg{width:19px;height:19px}
.tour-btn:active{background:#eef4f5}
@media (prefers-reduced-motion:reduce){a.tour-card:active{transform:none}}
/* ---------- trust ---------- */
.trust{display:grid;grid-template-columns:repeat(4,1fr);gap:9px;margin-top:30px}
.trust-card{
  background:var(--surface);border:1px solid var(--line);border-radius:13px;
  padding:13px 6px;text-align:center;
}
.trust-card b{display:block;font-size:19px;font-weight:700;color:var(--accent)}
.trust-card span{display:block;font-size:11.5px;color:var(--muted);margin-top:2px;line-height:1.35}
/* ---------- about ---------- */
.about p{font-size:15px;color:#3a352c}
/* ---------- feature sections ---------- */
.feat{margin-top:22px}
.feat-img{
  aspect-ratio:16/10;border-radius:var(--radius);border:1px solid var(--line);
  background-size:cover;background-position:center;background-repeat:no-repeat;
}
.tone-sea{background-color:#c6d2d3}
.tone-warm{background-color:#e6d9c3}
.tone-green{background-color:#ccd4c1}
.feat h3{font-size:16.5px;font-weight:700;margin-top:12px}
.feat p{font-size:14.5px;color:var(--muted);margin-top:3px}
/* ---------- facilities ---------- */
.facilities{list-style:none;display:flex;flex-wrap:wrap;gap:8px;margin-top:4px}
.facilities li{
  display:inline-flex;align-items:center;gap:6px;
  background:var(--surface);border:1px solid var(--line);border-radius:999px;
  padding:8px 13px;font-size:13.5px;font-weight:500;
}
.facilities svg{width:15px;height:15px;color:var(--accent);flex:none}
/* ---------- rooms ---------- */
.rooms{
  list-style:none;background:var(--surface);border:1px solid var(--line);
  border-radius:14px;overflow:hidden;
}
.rooms li{display:flex;align-items:center;gap:11px;padding:14px 16px;font-size:15px;font-weight:500}
.rooms li + li{border-top:1px solid var(--line)}
.rooms .dot{width:7px;height:7px;border-radius:2px;background:var(--accent);flex:none}
/* ---------- highlights ---------- */
.highlights{list-style:none;display:grid;grid-template-columns:1fr 1fr;gap:9px;margin-top:4px}
.highlights li{
  display:flex;align-items:center;gap:8px;
  background:var(--surface);border:1px solid var(--line);border-radius:12px;
  padding:11px 12px;font-size:13.5px;font-weight:500;
}
.highlights svg{width:15px;height:15px;color:var(--accent);flex:none}
/* ---------- panel (tour / prices / location) ---------- */
.panel{
  background:var(--surface);border:1px solid var(--line);border-radius:14px;
  padding:18px;margin-top:4px;
}
.panel h3{font-size:16.5px;font-weight:700}
.panel p{font-size:14.5px;color:var(--muted);margin-top:5px}
.panel .cta{margin-top:14px}
.cond{display:flex;justify-content:space-between;gap:12px;padding:11px 0;font-size:14px}
.cond + .cond{border-top:1px solid var(--line)}
.cond-l{color:var(--muted);flex:none}
.cond-v{font-weight:500;text-align:left}
/* ---------- footer ---------- */
footer{margin-top:36px;padding:24px 20px calc(env(safe-area-inset-bottom) + 8px);text-align:center;border-top:1px dashed rgba(20,65,58,.18)}
footer .powered{font-size:12px;letter-spacing:.06em;text-transform:uppercase;color:var(--muted)}
footer .powered a{font-weight:700;color:var(--accent)}
footer .lines{margin-top:5px;font-size:13px;color:var(--muted)}
/* ---------- sticky bar ---------- */
.bar{
  position:fixed;left:0;right:0;bottom:0;z-index:20;max-width:460px;margin:0 auto;
  background:var(--bg);border-top:1px solid var(--line);
  transform:translateY(120%);transition:transform .25s ease;
}
.bar.show{transform:translateY(0)}
.bar-inner{padding:10px 20px calc(env(safe-area-inset-bottom) + 10px)}
.bar .cta{padding:14px;font-size:15.5px}
/* ---------- desktop: center the mobile layout as an elegant card ---------- */
@media (min-width:520px){
  body{padding:26px 0}
  .page{min-height:auto;border-radius:22px;overflow:hidden;box-shadow:0 18px 50px rgba(30,40,35,.16)}
}
</style>
${tourEmbedStyle}${sectionKuulaStyle}${sceneTabsStyle}</head>
<body>
<div class="page">
  <header class="hero">
    <div class="hero-photo"${heroImg ? ` style="background-image:url('${esc(heroImg)}')"` : ""} role="img" aria-label="${esc(c.name)}"></div>
    <div class="hero-info">
      <h1>${esc(c.name)}</h1>
      <p class="htag">${esc(c.heroTagline || "")}</p>
      <p class="hloc">${ICONS.pin} ${esc(c.location || "")}</p>
      <div class="hero-rate">
        <span class="pill pill-score">${ICONS.star} <b>${esc(r.score || "")}</b> ${esc(r.scoreLabel || "")}</span>
        <span class="hero-meta">${esc(r.count || "")} تقييم · ${esc(r.locationLabel || "")} ${esc(r.location || "")}</span>
      </div>
    </div>
  </header>

  <nav class="tiles" aria-label="روابط سريعة">${tiles}</nav>

  <section class="trust-wrap"><div class="trust">${trust}</div></section>

  <section>
    <div class="sec-head"><h2>عن المكان</h2></div>
    <div class="about"><p>${esc(c.about || "")}</p></div>
  </section>

${tour360Section}

  <section>${sections}</section>

  <section id="facilities">
    <div class="sec-head"><h2>المرافق والخدمات</h2></div>
    <ul class="facilities">${facilities}</ul>
  </section>

  <section id="rooms">
    <div class="sec-head"><h2>أنواع الغرف</h2></div>
    <ul class="rooms">${rooms}</ul>
  </section>

  <section>
    <div class="sec-head"><h2>أبرز ما أعجب الضيوف</h2></div>
    <ul class="highlights">${highlights}</ul>
  </section>

  <section id="prices-times">
    <div class="sec-head"><h2>الأسعار والتواقيت</h2></div>
    <div class="panel">${pricesTimes}</div>
  </section>

  <section id="conditions">
    <div class="sec-head"><h2>الشروط</h2></div>
    <div class="panel">${conditions}</div>
  </section>

  <section>
    <div class="sec-head"><h2>الموقع</h2></div>
    <div class="panel">
      <p>${esc(c.location || "")} — قريب من شاطئ صحار والخدمات.</p>
      <a class="cta" href="${esc(c.mapUrl || "#")}" target="_blank" rel="noopener noreferrer">${ICONS.map} افتح الموقع على الخريطة</a>
    </div>
  </section>

  <footer>
    <p class="powered">Powered by <a href="https://saffha.com" target="_blank" rel="noopener noreferrer">Saffha</a></p>
    <p class="lines">صفحة واحدة تجمع كل روابط عملك</p>
  </footer>
</div>

<div class="bar" id="sticky-bar" aria-hidden="true">
  <div class="bar-inner">
    <a class="cta" href="${esc(waHref)}" target="_blank" rel="noopener noreferrer">${ICONS.whatsapp} احجز عبر واتساب</a>
  </div>
</div>

${kuulaApiScript}<script src="/app.js" defer></script>
</body>
</html>`;
}

/* ---------- saffha.com directory / landing ---------- */

export function renderIndex(clients) {
  const rows = clients
    .map(
      (c) => `
    <a class="row" href="/${esc(c.slug)}/">
      <span class="tx"><b>${esc(c.name)}</b><i>${esc(c.nameAr || c.nameEn || "")}</i></span>
      <span class="city">${esc(c.city || "")}</span>
    </a>`
    )
    .join("");

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Saffha — one page for every business | صفحة</title>
<meta name="description" content="Saffha — one professional page for all your important business links. صفحة واحدة تجمع كل روابط عملك.">
<meta name="theme-color" content="#faf7f2">
<link rel="canonical" href="https://saffha.com/">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
${FONT}
<style>
:root{--bg:#faf7f2;--ink:#26221b;--muted:#7a7061;--accent:#96613a;--line:#e6dfd2;--surface:#fffdf9}
*{box-sizing:border-box;margin:0;padding:0}
body{font-family:"Tajawal",system-ui,sans-serif;background:var(--bg);color:var(--ink);line-height:1.55}
.wrap{max-width:440px;margin:0 auto;padding:64px 22px 48px}
h1{font-size:28px;font-weight:700}
h1 span{color:var(--accent);font-weight:500}
.tag{margin-top:4px;font-size:15px;color:var(--ink)}
.tag-ar{font-size:13.5px;color:var(--muted)}
.label{margin:38px 0 10px;font-size:12px;letter-spacing:.1em;text-transform:uppercase;color:var(--muted);font-weight:700}
.list{background:var(--surface);border:1px solid var(--line);border-radius:14px;overflow:hidden}
.row{display:flex;align-items:center;gap:12px;padding:15px 16px;text-decoration:none;color:inherit}
.row + .row{border-top:1px solid var(--line)}
.row:active{background:#f6f0e6}
.tx{flex:1}
.tx b{display:block;font-size:15px;font-weight:700}
.tx i{font-style:normal;font-size:12.5px;color:var(--muted)}
.city{font-size:12.5px;color:var(--muted)}
.foot{margin-top:28px;font-size:12.5px;color:var(--muted);text-align:center}
</style>
</head>
<body>
<div class="wrap">
  <h1>Saffha <span lang="ar" dir="rtl">صفحة</span></h1>
  <p class="tag">One page for every business</p>
  <p class="tag-ar" lang="ar" dir="rtl">صفحة واحدة تجمع كل روابط عملك</p>
  <p class="label">Demo pages</p>
  <div class="list">${rows}</div>
  <p class="foot">saffha.com · Sohar, Oman</p>
</div>
</body>
</html>`;
}
