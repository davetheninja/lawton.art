# lawton.art

The website of digital artist Chris Lawton. Every page is a Markdown file in
`content/`. A small build script turns them into plain static HTML in `dist/`.

```
content/   one Markdown file per page
static/    copied into the site as-is: images, CSS, JS, fonts, icons, robots.txt
build/     the build script, page templates and site settings
dist/      the built site (not committed)
```

## Building

You need Node 20 or newer and [Task](https://taskfile.dev).

```sh
task build    # build the site into dist/
task serve    # preview on http://localhost:8080; rebuilds when you save a file
task clean    # remove dist/
```

Without Task: `npm ci`, then `node build/build.mjs` or `node build/serve.mjs`.

## Pages and URLs

A file's path is its URL:

| File                                | URL                      |
| ----------------------------------- | ------------------------ |
| `content/index.md`                  | `/`                      |
| `content/about-lawton-art.md`       | `/about-lawton-art/`     |
| `content/artwork/index.md`          | `/artwork/`              |
| `content/artwork/aloof-red-fox.md`  | `/artwork/aloof-red-fox/`|
| `content/404.md`                    | `/404.html`              |

A page can set `url:` to live elsewhere. The blog posts do this to keep their
old WordPress addresses, such as `/2023/12/thoughts/welcome-to-the-blog/`.

## Front matter

Each file starts with YAML between `---` lines. Every page has:

| Field         | What it is for                                                       |
| ------------- | -------------------------------------------------------------------- |
| `title`       | Page name: the `<title>` (plus "\| Lawton.Art"), social cards, breadcrumbs |
| `description` | Search result and social card description                            |
| `image`       | Social card image, e.g. `/images/2024/05/RedFox-Cover-2019.jpg`      |
| `image_alt`   | Social card image description                                        |
| `published`   | First published, e.g. `2023-09-11T09:54:21+00:00`                   |
| `modified`    | Last changed; also the sitemap's `lastmod`                           |

Optional on any page:

| Field         | What it is for                                                       |
| ------------- | -------------------------------------------------------------------- |
| `layout`      | `artwork`, `essay` or `post`; plain page if left out                 |
| `head_title`  | The whole `<title>` text, replacing "title \| Lawton.Art"            |
| `url`         | Publish at this URL instead of the one from the file path            |
| `schema`      | Schema.org page type, such as `AboutPage`; `WebPage` if left out     |
| `breadcrumbs` | Breadcrumb links between Home and this page, as `title`/`url` pairs  |
| `breadcrumb`  | This page's name in the breadcrumbs, if not `title`                  |

Artworks, posts and essays get their breadcrumbs (Artwork, Blog, Academic Work)
without setting them.

### Artwork pages (`layout: artwork`)

The template lays out the heading, main image, facts, close-ups and the "About
this Artwork" box. The Markdown under the front matter is the artist's note.

| Field        | What it is for                                                   |
| ------------ | ---------------------------------------------------------------- |
| `heading`    | The big heading on the page                                      |
| `year`       | Shown under the heading                                          |
| `alt`        | Image description for the painting, if not `heading`             |
| `hero`       | The main image                                                   |
| `facts`      | The Information list, in order. Values can contain Markdown links |
| `gallery`    | Close-up images                                                  |
| `thumbnail`  | Image in the artwork grid                                        |
| `card_title` | Name in the artwork grid, if not `title`                         |
| `tags`       | Filter tags for the artwork grid                                 |
| `order`      | Position in the artwork grid, highest first. Give a new painting the next number up |

The grid shows one filter button per tag. Tag labels are the tag with a capital
letter; set others in `build/site.mjs`.

### Blog posts (`layout: post`)

Posts live in `content/blog/` and set `url:`. For the blog list they also take
`thumbnail`, `excerpt`, `category` (optional) and `card_title` (optional).

## Writing Markdown

Ordinary Markdown works, and so does HTML where Markdown has nothing to offer,
such as `<sup>` footnote marks. Links to other sites get `rel="noopener"`.

### Images

Point at the original image. The build finds its resized copies (named
`<name>-<width>w.webp`, next to the original) and writes the responsive markup.
An image on a line of its own becomes a figure that opens full size:

```md
![Aloof Red Fox](/images/2024/05/2019-RedFox-Main.jpg)
```

### Directives

Lines starting with colons add the site's own blocks. Blocks that wrap other
Markdown close with `:::`. To put one inside another, give the outer one more
colons.

```md
:::gallery
![Close-up one](/images/2024/05/a.jpg)

![Close-up two](/images/2024/05/b.jpg)
:::

:::figure small
![Image 001](/images/2024/05/eyes.jpg)
**Image 001 — Eyes**
Each line after the image is a line of the caption
:::

::youtube id="nSVF2pp-H9g" title="My Friend Fatso - Timelapse"

::::callout
### About this Artwork

Some text.

:::buttons
[AI Statement](/home/ai-statement-process-1/)
[Tools & Techniques](/home/tools-techniques-process-2/)
:::
::::
```

| Directive         | Makes                                                         |
| ----------------- | ------------------------------------------------------------- |
| `:::gallery`      | Images side by side                                           |
| `:::figure`       | An image with a caption; add `small` for a small one          |
| `::youtube`       | A video that plays on click; `image="…"` sets the thumbnail   |
| `:::video-grid`   | A grid of `::youtube` videos                                  |
| `:::callout`      | A boxed aside                                                 |
| `:::aside`        | A plain aside                                                 |
| `:::buttons`      | One `[Label](url)` per line, shown as buttons                 |
| `:::hgroup`       | A heading with a short line above or below it; `lede` for a lede instead of an eyebrow |
| `:::notes`        | Footnotes and references in small type                        |
| `::artwork-grid`  | Every artwork with filter buttons                             |
| `::post-list`     | Every blog post, newest first; `heading=h2` for larger titles |

## Publishing

Every push to `main` builds the site on GitHub Actions and publishes it as a
release named `site-<date>-<commit>`, with the built files in `site.tar.gz`.
The server checks for a new release every five minutes and switches to it, so
a merged change is live a few minutes later. To roll back, pin an older
release with `task vps:deploy-site REF=<release>` in
`davetheninja/infrastructure`; `REF=latest` goes back to following new
releases.
