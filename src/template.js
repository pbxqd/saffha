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
      <a class="row" href="${esc(l.url)}"${external ? ` target="_blank" rel="noopener"` : ""}>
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
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
${FONT}
<style>
:root{
  --bg:${t.bg || "#faf7f2"};
  --ink:${t.ink || "#26221b"};
  --muted:#8b8172;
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

  <a class="cta" id="main-cta" href="${esc(waHref)}" target="_blank" rel="noopener">
    ${ICONS.whatsapp} Book on WhatsApp <i lang="ar" dir="rtl">· احجز عبر الواتساب</i>
  </a>
  ${c.replyNote ? `<p class="reply-note">${esc(c.replyNote)} · <span lang="ar" dir="rtl">${esc(c.replyNoteAr)}</span></p>` : ""}

  <nav class="links" aria-label="Business links">${linkRows}</nav>

  <section class="info">${infoItems}</section>

  <footer>
    <p class="powered">Powered by <a href="https://saffha.com" target="_blank" rel="noopener">Saffha</a></p>
    <p class="lines">One page for every business · <span lang="ar" dir="rtl">صفحة واحدة تجمع كل روابط عملك</span></p>
  </footer>
</div>

<div class="bar" id="sticky-bar" aria-hidden="true">
  <div class="bar-inner">
    <a class="cta" href="${esc(waHref)}" target="_blank" rel="noopener">
      ${ICONS.whatsapp} Book on WhatsApp <i lang="ar" dir="rtl">· احجز الآن</i>
    </a>
  </div>
</div>

<script>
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
</script>
</body>
</html>`;
}

/* ---------- saffha.com directory / landing ---------- */

export function renderIndex(clients) {
  const rows = clients
    .map(
      (c) => `
    <a class="row" href="/${esc(c.slug)}/">
      <span class="tx"><b>${esc(c.name)}</b><i lang="ar" dir="rtl">${esc(c.nameAr)}</i></span>
      <span class="city">${esc(c.city)}</span>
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
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
${FONT}
<style>
:root{--bg:#faf7f2;--ink:#26221b;--muted:#8b8172;--accent:#96613a;--line:#e6dfd2;--surface:#fffdf9}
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
