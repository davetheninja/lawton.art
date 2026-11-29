// Page templates. Each page's front matter picks a layout:
//
//   page     (default) a plain page
//   artwork  a painting: title, main image, facts, close-ups, notes
//   essay    a piece of academic writing
//   post     a blog post
//   404      the "page not found" page

import { site } from "./site.mjs";
import { esc } from "./html.mjs";
import { dimensions, img, figure, SIZES } from "./images.mjs";
import { md } from "./markdown.mjs";

const abs = (url) => site.url + url;

// Where each layout sits in the breadcrumb trail, below Home.
const SECTIONS = {
  artwork: [{ title: "Artwork", url: "/artwork/" }],
  essay: [{ title: "Academic Work", url: "/academic-work-2002-2010/" }],
  post: [{ title: "Blog", url: "/blog/" }],
};

export function breadcrumbTrail(page) {
  const parents = page.data.breadcrumbs ?? SECTIONS[page.layout];
  if (!parents) return null;
  return [
    { title: "Home", url: "/" },
    ...parents,
    { title: page.data.breadcrumb ?? page.data.title, url: page.url },
  ];
}

// ── Dates ─────────────────────────────────────────────────────────────────────
const MONTHS = ["January", "February", "March", "April", "May", "June", "July",
  "August", "September", "October", "November", "December"];

export function isoDate(timestamp) {
  return String(timestamp).slice(0, 10);
}

export function longDate(timestamp) {
  const [y, m, d] = isoDate(timestamp).split("-").map(Number);
  return `${d} ${MONTHS[m - 1]} ${y}`;
}

// ── JSON-LD ───────────────────────────────────────────────────────────────────
// Python-style separators keep the output readable in view-source.
function json(value) {
  if (Array.isArray(value)) return `[${value.map(json).join(", ")}]`;
  if (value && typeof value === "object") {
    return `{${Object.entries(value).map(([k, v]) => `${JSON.stringify(k)}: ${json(v)}`).join(", ")}}`;
  }
  return JSON.stringify(value);
}

function structuredData(page) {
  const d = page.data;
  const url = abs(page.url);
  const share = shareImage(page);
  const trail = breadcrumbTrail(page);
  const graph = [
    {
      "@type": "WebSite", "@id": `${site.url}/#website`, url: `${site.url}/`, name: site.name,
      publisher: { "@id": `${site.url}/#person` }, inLanguage: site.lang,
    },
    {
      "@type": "Person", "@id": `${site.url}/#person`, name: site.author, url: `${site.url}/`,
      jobTitle: "Digital Artist",
      address: { "@type": "PostalAddress", addressRegion: "Scotland", addressCountry: "GB" },
      sameAs: site.social.map((s) => s.url),
    },
  ];

  const webPage = {
    "@type": d.schema || "WebPage", "@id": `${url}#webpage`, url, name: d.title,
    description: d.description, isPartOf: { "@id": `${site.url}/#website` }, inLanguage: site.lang,
    datePublished: d.published, dateModified: d.modified,
  };
  if (share) webPage.primaryImageOfPage = { "@type": "ImageObject", url: abs(share.url), width: share.width, height: share.height };
  if (trail) webPage.breadcrumb = { "@id": `${url}#breadcrumb` };
  graph.push(webPage);

  if (trail) {
    graph.push({
      "@type": "BreadcrumbList", "@id": `${url}#breadcrumb`,
      itemListElement: trail.map((c, i) => ({ "@type": "ListItem", position: i + 1, name: c.title, item: abs(c.url) })),
    });
  }

  if (page.layout === "artwork") {
    const a = {
      "@type": "VisualArtwork", "@id": `${url}#artwork`, name: d.title, creator: { "@id": `${site.url}/#person` },
      artform: "Digital painting", url, mainEntityOfPage: { "@id": `${url}#webpage` },
      dateCreated: String(d.year),
    };
    if (d.facts?.Media) a.artMedium = d.facts.Media;
    if (share) a.image = abs(share.url);
    graph.push(a);
  }

  if (page.layout === "post" || page.layout === "essay") {
    const a = {
      "@type": page.layout === "post" ? "BlogPosting" : "ScholarlyArticle", "@id": `${url}#article`,
      headline: d.title, author: { "@id": `${site.url}/#person` }, publisher: { "@id": `${site.url}/#person` },
      datePublished: d.published, dateModified: d.modified, mainEntityOfPage: { "@id": `${url}#webpage` },
      inLanguage: site.lang,
    };
    if (share) a.image = abs(share.url);
    graph.push(a);
  }

  return json({ "@context": "https://schema.org", "@graph": graph });
}

// ── <head> ────────────────────────────────────────────────────────────────────
function shareImage(page) {
  const d = page.data;
  if (!d.image) return null;
  // Social cards use the original file, not a resized copy.
  const { width, height } = dimensions(d.image);
  return { url: d.image, alt: d.image_alt, width, height };
}

function head(page) {
  const d = page.data;
  const title = d.head_title ?? `${d.title} | ${site.name}`;
  const meta = (attr, key, value) => `<meta ${attr}="${key}" content="${esc(value)}">`;

  if (page.layout === "404") {
    return [
      `<title>${esc(title)}</title>`,
      meta("name", "robots", "noindex"),
      meta("name", "theme-color", site.themeColor),
      `<link rel="icon" href="/favicon.ico" sizes="32x32">`,
      `<link rel="stylesheet" href="/assets/css/site.css">`,
    ];
  }

  const url = abs(page.url);
  const share = shareImage(page);
  const article = page.layout === "post" || page.layout === "essay";
  return [
    `<title>${esc(title)}</title>`,
    meta("name", "description", d.description),
    `<link rel="canonical" href="${esc(url)}">`,
    meta("name", "robots", "index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1"),
    meta("property", "og:locale", site.locale),
    meta("property", "og:site_name", site.name),
    meta("property", "og:type", article ? "article" : "website"),
    meta("property", "og:title", d.og_title ?? d.title),
    meta("property", "og:description", d.description),
    meta("property", "og:url", url),
    ...(share
      ? [
          meta("property", "og:image", abs(share.url)),
          meta("property", "og:image:width", share.width),
          meta("property", "og:image:height", share.height),
          meta("property", "og:image:alt", share.alt),
        ]
      : []),
    ...(article
      ? [
          meta("property", "article:published_time", d.published),
          meta("property", "article:modified_time", d.modified),
          meta("property", "article:author", site.author),
        ]
      : []),
    meta("name", "twitter:card", "summary_large_image"),
    meta("name", "twitter:site", site.twitter),
    meta("name", "twitter:creator", site.twitter),
    meta("name", "theme-color", site.themeColor),
    `<link rel="icon" href="/favicon.ico" sizes="32x32">`,
    `<link rel="icon" href="/icon-192.png" type="image/png" sizes="192x192">`,
    `<link rel="apple-touch-icon" href="/apple-touch-icon.png">`,
    `<link rel="preload" href="/assets/fonts/montserrat-alternates-latin-700.woff2" as="font" type="font/woff2" crossorigin>`,
    `<link rel="stylesheet" href="/assets/css/site.css">`,
    `<script src="/assets/js/site.js" defer></script>`,
    `<script type="application/ld+json">${structuredData(page)}</script>`,
  ];
}

// ── Header and footer ─────────────────────────────────────────────────────────
function current(page, url) {
  return page.url === url || (url !== "/" && page.url.startsWith(url)) ? ` aria-current="page"` : "";
}

function header(page) {
  const brand = `<a class="brand" href="/"${current(page, "/")}><span class="brand-name">${esc(site.name)}</span><span class="brand-tag">${esc(site.tagline)}</span></a>`;
  const items = site.nav.map((n) => `<li><a href="${esc(n.url)}"${current(page, n.url)}>${esc(n.title)}</a></li>`).join("");
  return `<header class="site-header">
  ${brand}
  <nav aria-label="Main"><ul role="list">${items}</ul></nav>
</header>`;
}

function footer() {
  const list = (links, rel = "") =>
    links.map((l) => `<li><a href="${esc(l.url)}"${rel}>${esc(l.title)}</a></li>`).join("");
  return `<footer class="site-footer">
  <nav aria-label="Process"><h2>Process</h2><ul role="list">${list(site.footerNav)}</ul></nav>
  <nav aria-label="Social media"><h2>Elsewhere</h2><ul role="list">${list(site.social, ` rel="me noopener"`)}</ul></nav>
  <p class="copyright">© ${new Date().getFullYear()} ${esc(site.author)}. All artwork is the property of the artist.</p>
</footer>`;
}

function breadcrumbs(page) {
  const trail = breadcrumbTrail(page);
  if (!trail) return "";
  const items = trail.map((c, i) =>
    `<li><a href="${esc(c.url)}"${i === trail.length - 1 ? ` aria-current="page"` : ""}>${esc(c.title)}</a></li>`).join("");
  return `<nav class="breadcrumbs" aria-label="Breadcrumb"><ol role="list">${items}</ol></nav>\n`;
}

// ── Page bodies ───────────────────────────────────────────────────────────────
const ABOUT_ARTWORK = `<aside class="callout"><h3>About this Artwork</h3><p>All of these portraits of animals were hand painted in digital media. No ai generation. No auto-painting.</p><p class="buttons"><a class="button" href="/home/ai-statement-process-1/">AI Statement</a><a class="button" href="/home/tools-techniques-process-2/">Tools &amp; Techniques</a></p></aside>`;

function artworkBody(page, content) {
  const d = page.data;
  const alt = d.alt ?? d.heading;
  const facts = Object.entries(d.facts || {})
    .map(([k, v]) => `<dt>${esc(k)}</dt><dd>${md.renderInline(String(v), { page })}</dd>`).join("");
  const gallery = (d.gallery || [])
    .map((url) => figure(url, { alt, sizes: SIZES.gallery })).join("");
  return [
    `<hgroup><h1>${esc(d.heading)}</h1><p class="eyebrow">${esc(String(d.year))}</p></hgroup>`,
    figure(d.hero, { alt, eager: true }),
    `<section class="facts"><h2>Information</h2><dl>${facts}</dl></section>`,
    gallery ? `<div class="gallery">${gallery}</div>` : "",
    content.trim(),
    ABOUT_ARTWORK,
  ].filter(Boolean).join("\n");
}

function postBody(page, content) {
  const d = page.data;
  return `<p class="meta">Posted <time datetime="${isoDate(d.published)}">${longDate(d.published)}</time> by ${esc(site.author)}</p>${content.trim()}`;
}

const BODY_CLASS = { artwork: "kind-artwork", essay: "kind-essay", post: "kind-post", page: "kind-page" };

export function renderPage(page, content) {
  let body;
  if (page.layout === "artwork") body = artworkBody(page, content);
  else if (page.layout === "post") body = postBody(page, content);
  else body = content.trim();

  const wrapper = ["artwork", "essay", "post"].includes(page.layout) ? "article" : "div";
  const classes = [BODY_CLASS[page.layout], page.url === "/" ? "home" : null].filter(Boolean).join(" ");

  return `<!doctype html>
<html lang="${site.lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
${head(page).join("\n")}
</head>
<body${classes ? ` class="${classes}"` : ""}>
<a class="skip" href="#main">Skip to content</a>
${header(page)}
<main id="main">
${breadcrumbs(page)}<${wrapper} class="content">
${body}
</${wrapper}>
</main>
${footer()}
</body>
</html>
`;
}

// ── Lists built from other pages ──────────────────────────────────────────────
export const lists = {
  artworkGrid(env) {
    // Highest `order` first, so a new painting takes the next number up.
    const artworks = env.pages.filter((p) => p.layout === "artwork")
      .sort((a, b) => (b.data.order ?? 0) - (a.data.order ?? 0));
    const tags = [...new Set(artworks.flatMap((p) => p.data.tags || []))].sort();
    const label = (t) => site.artworkFilterLabels[t] ?? t.charAt(0).toUpperCase() + t.slice(1);
    const buttons = [{ tag: "*", label: "All" }, ...tags.map((t) => ({ tag: t, label: label(t) }))]
      .map((b, i) => `<button aria-pressed="${i === 0}" data-filter="${esc(b.tag)}" type="button">${esc(b.label)}</button>`).join("");
    const items = artworks.map((p) => {
      const title = p.data.card_title ?? p.data.title;
      return `<li data-tags="${esc((p.data.tags || []).join(" "))}"><a href="${esc(p.url)}">` +
        img(p.data.thumbnail, { alt: title, sizes: SIZES.grid }) +
        `<span>${esc(title)}</span></a></li>`;
    }).join("");
    return `<div aria-label="Filter artwork" class="art-filter" hidden="" role="group">${buttons}</div><ul class="art-grid" role="list">${items}</ul>`;
  },

  postList(env, heading) {
    const posts = env.pages.filter((p) => p.layout === "post").sort(newestFirst);
    const items = posts.map((p) => {
      const d = p.data;
      const category = d.category ? ` · ${esc(d.category)}` : "";
      return `<li><a href="${esc(p.url)}">` + img(d.thumbnail, { alt: "", sizes: SIZES.card }) +
        `<${heading}>${esc(d.card_title ?? d.title)}</${heading}></a>` +
        `<p class="meta"><time datetime="${isoDate(d.published)}">${longDate(d.published)}</time>${category}</p>` +
        `<p>${md.renderInline(d.excerpt || "", env)}</p></li>`;
    }).join("");
    return `<ul class="post-list" role="list">${items}</ul>`;
  },
};

function newestFirst(a, b) {
  return String(b.data.published).localeCompare(String(a.data.published));
}
