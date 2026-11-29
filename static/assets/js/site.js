// Progressive enhancements. Every feature works as a plain link without this file.

// Artwork filter: show the buttons only when JS can drive them.
document.querySelectorAll(".art-filter").forEach((bar) => {
  const items = bar.nextElementSibling.querySelectorAll("li");
  bar.hidden = false;
  bar.addEventListener("click", (e) => {
    const btn = e.target.closest("button");
    if (!btn) return;
    const f = btn.dataset.filter;
    bar.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b === btn)));
    items.forEach((li) => { li.hidden = f !== "*" && !li.dataset.tags.split(" ").includes(f); });
  });
});

// YouTube facade: load the privacy-enhanced player only after a click.
document.addEventListener("click", (e) => {
  const a = e.target.closest("a[data-yt]");
  if (!a) return;
  e.preventDefault();
  const f = document.createElement("iframe");
  f.src = `https://www.youtube-nocookie.com/embed/${a.dataset.yt}?autoplay=1&rel=0`;
  f.title = a.querySelector(".yt-title")?.textContent || "YouTube video";
  f.allow = "autoplay; encrypted-media; picture-in-picture; fullscreen";
  f.allowFullscreen = true;
  a.replaceChildren(f);
  a.removeAttribute("href");
});

// Lightbox for images linked to their full-size file.
const box = document.createElement("dialog");
box.className = "lightbox";
box.innerHTML = '<button type="button">Close</button><a target="_blank" rel="noopener">Open full resolution</a><img alt="">';
document.body.append(box);
box.querySelector("button").addEventListener("click", () => box.close());
box.addEventListener("click", (e) => { if (e.target === box || e.target.tagName === "IMG") box.close(); });
document.addEventListener("click", (e) => {
  const a = e.target.closest("a[data-lightbox]");
  if (!a || e.metaKey || e.ctrlKey || e.shiftKey) return;
  e.preventDefault();
  const img = box.querySelector("img");
  img.src = a.dataset.lightbox;
  img.alt = a.querySelector("img")?.alt || "";
  box.querySelector("a").href = a.href;
  box.showModal();
});
