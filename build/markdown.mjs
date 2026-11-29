// Markdown to HTML, with a few additions for this site:
//
// - An image alone in a paragraph becomes a figure that opens in the lightbox.
// - Links to other sites get rel="noopener".
// - Directives, on lines of their own:
//
//     ::name key="value"      a single block, such as a YouTube video
//
//     :::name key="value"     a block that wraps more Markdown,
//     ...                     closed by a line of three colons
//     :::
//
//   To put one wrapping block inside another, give the outer one more colons
//   (::::callout ... ::::).
//
//   See the `directives` object below for the list.

import MarkdownIt from "markdown-it";
import { esc } from "./html.mjs";
import { figure, youtube, SIZES } from "./images.mjs";

export const md = new MarkdownIt({ html: true, linkify: false, typographer: false });

// ── Rendering context ─────────────────────────────────────────────────────────
// env.page   the page being rendered
// env.pages  every page, for lists such as the artwork grid
// env.state  shared across nested renders: { figures } counts figures so far
// env.sizes  `sizes` for images in the current block

export function render(markdown, env) {
  env.state ??= { figures: 0 };
  return md.render(markdown, env);
}

function renderNested(markdown, env, extra = {}) {
  return md.render(markdown, { ...env, ...extra });
}

// The first figure on a page loads straight away; later ones load lazily.
function nextFigureIsFirst(env) {
  return env.state.figures++ === 0;
}

function contentFigure(url, alt, env, { className = "", caption = "" } = {}) {
  const first = nextFigureIsFirst(env);
  const plain = !className && !env.inGallery;
  const sizes = env.inGallery ? SIZES.gallery : className === "small" ? SIZES.small : SIZES.full;
  return figure(url, { alt, sizes, eager: first && plain, className, caption });
}

// ── External links ────────────────────────────────────────────────────────────
md.renderer.rules.link_open = (tokens, idx, options, env, self) => {
  const href = tokens[idx].attrGet("href") || "";
  if (/^https?:\/\//.test(href) && !tokens[idx].attrGet("rel")) tokens[idx].attrSet("rel", "noopener");
  return self.renderToken(tokens, idx, options);
};

// ── Images alone in a paragraph become figures ───────────────────────────────
md.core.ruler.push("figures", (state) => {
  const tokens = state.tokens;
  for (let i = 0; i < tokens.length - 2; i++) {
    if (tokens[i].type !== "paragraph_open" || tokens[i + 2].type !== "paragraph_close") continue;
    const children = tokens[i + 1].children || [];
    const images = children.filter((c) => c.type === "image");
    const onlyImages = images.length && children.every((c) => c.type === "image" || c.type === "softbreak");
    if (!onlyImages) continue;
    const block = new state.Token("figures", "", 0);
    block.meta = images.map((img) => ({ src: img.attrGet("src"), alt: img.content }));
    tokens.splice(i, 3, block);
  }
});

md.renderer.rules.figures = (tokens, idx, options, env) =>
  tokens[idx].meta.map((f) => contentFigure(f.src, f.alt, env)).join("") + "\n";

// ── Directives ────────────────────────────────────────────────────────────────
function parseArgs(text) {
  const args = { flags: [] };
  for (const m of text.matchAll(/([\w-]+)="([^"]*)"|([\w-]+)=(\S+)|(\S+)/g)) {
    if (m[1]) args[m[1]] = m[2];
    else if (m[3]) args[m[3]] = m[4];
    else args.flags.push(m[5]);
  }
  return args;
}

function lineAt(state, line) {
  return state.src.slice(state.bMarks[line] + state.tShift[line], state.eMarks[line]);
}

md.block.ruler.before("fence", "directive", (state, startLine, endLine, silent) => {
  if (state.sCount[startLine] - state.blkIndent >= 4) return false;
  const first = lineAt(state, startLine);
  const container = first.match(/^(:{3,})([\w-]+)\s*(.*)$/);
  const leaf = !container && first.match(/^::()([\w-]+)\s*(.*)$/);
  if (!container && !leaf) return false;
  if (silent) return true;

  let next = startLine + 1;
  let content = "";
  if (container) {
    // Close on a line of the same number of colons. Use more colons on the
    // outer block to nest one container in another.
    const fence = container[1];
    let depth = 1;
    for (; next < endLine; next++) {
      const text = lineAt(state, next);
      if (text.startsWith(fence + ":")) continue;
      if (new RegExp(`^${fence}[\\w-]`).test(text)) depth++;
      else if (new RegExp(`^${fence}\\s*$`).test(text) && --depth === 0) break;
    }
    if (depth !== 0) throw new Error(`Unclosed ${fence}${container[2]} on line ${startLine + 1}`);
    content = state.getLines(startLine + 1, next, state.sCount[startLine], true);
    next++;
  }

  const m = container || leaf;
  const token = state.push("directive", "", 0);
  token.meta = { name: m[2], args: parseArgs(m[3]), content };
  token.map = [startLine, next];
  state.line = next;
  return true;
}, { alt: ["paragraph", "reference", "blockquote", "list"] });

md.renderer.rules.directive = (tokens, idx, options, env) => {
  const { name, args, content } = tokens[idx].meta;
  const handler = directives[name];
  if (!handler) throw new Error(`Unknown directive "${name}" in ${env.page?.source}`);
  return handler(args, content, env) + "\n";
};

const IMAGE_LINE = /^!\[([^\]]*)\]\(([^)\s]+)\)\s*$/;

const directives = {
  // :::gallery — figures side by side.
  gallery: (args, content, env) =>
    `<div class="gallery">${renderNested(content, env, { inGallery: true })}</div>`,

  // :::figure [small] — an image on the first line, a caption on the lines after it.
  figure: (args, content, env) => {
    const [first, ...rest] = content.trim().split("\n");
    const m = first.match(IMAGE_LINE);
    if (!m) throw new Error(`:::figure must start with an image, in ${env.page?.source}`);
    const caption = rest.map((l) => l.trim()).filter(Boolean).map((l) => md.renderInline(l, env)).join("<br/>");
    return contentFigure(m[2], m[1], env, { className: args.flags.join(" "), caption });
  },

  // ::youtube id="…" title="…" [image="/images/…"]
  youtube: (args, content, env) => {
    nextFigureIsFirst(env);
    return youtube(args);
  },

  // :::video-grid — a grid of ::youtube videos.
  "video-grid": (args, content, env) => `<div class="video-grid">${renderNested(content, env)}</div>`,

  // :::callout — a boxed aside.
  callout: (args, content, env) => `<aside class="callout">${renderNested(content, env)}</aside>`,

  // :::aside — a plain aside.
  aside: (args, content, env) => `<aside>${renderNested(content, env)}</aside>`,

  // :::notes — footnotes and references, set in small type.
  notes: (args, content, env) => renderNested(content, env).replace(/<p>/g, '<p class="note">'),

  // :::hgroup [lede] — a heading with a short line above or below it. The line
  // is styled as an eyebrow, or as a lede with the `lede` flag.
  hgroup: (args, content, env) => {
    const cls = args.flags.includes("lede") ? "lede" : "eyebrow";
    return `<hgroup>${renderNested(content, env).replace(/<p>/g, `<p class="${cls}">`)}</hgroup>`;
  },

  // :::buttons — one link per line, shown as buttons.
  buttons: (args, content, env) => {
    const links = content
      .split("\n")
      .map((l) => l.trim().replace(/^[-*]\s+/, ""))
      .filter(Boolean)
      .map((l) => {
        const m = l.match(/^\[(.+)\]\((\S+)\)$/);
        if (!m) throw new Error(`:::buttons expects [Label](url) lines, got "${l}" in ${env.page?.source}`);
        return `<a class="button" href="${esc(m[2])}">${md.renderInline(m[1], env)}</a>`;
      });
    return `<p class="buttons">${links.join("")}</p>`;
  },

  // ::artwork-grid — every artwork, newest first, with filter buttons.
  "artwork-grid": (args, content, env) => env.lists.artworkGrid(env),

  // ::post-list [heading=h2] — every blog post, newest first.
  "post-list": (args, content, env) => env.lists.postList(env, args.heading || "h3"),
};
