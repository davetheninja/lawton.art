// Site-wide settings: everything that is the same on every page.

export const site = {
  url: "https://lawton.art",
  name: "Lawton.Art",
  tagline: "The Art of Chris Lawton",
  lang: "en-GB",
  locale: "en_GB",
  author: "Chris Lawton",
  twitter: "@LawtonArtist",
  themeColor: "#111617",

  nav: [
    { title: "Artwork", url: "/artwork/" },
    { title: "Blog", url: "/blog/" },
    { title: "About", url: "/about-lawton-art/" },
    { title: "Academic Work", url: "/academic-work-2002-2010/" },
  ],

  footerNav: [
    { title: "About", url: "/about-lawton-art/" },
    { title: "AI Statement", url: "/home/ai-statement-process-1/" },
    { title: "Tools & Techniques", url: "/home/tools-techniques-process-2/" },
  ],

  social: [
    { title: "Facebook", url: "https://www.facebook.com/LawtonArtGallery" },
    { title: "X (Twitter)", url: "https://x.com/LawtonArtist" },
    { title: "YouTube", url: "https://www.youtube.com/@lawtonart" },
    { title: "Instagram", url: "https://www.instagram.com/lawtonart/" },
  ],

  // The artwork grid gets one filter button per tag used by any artwork,
  // sorted by tag. A tag's label is the tag with a capital first letter,
  // unless it is named here.
  artworkFilterLabels: {
    "2018---2023": "2018–2023",
    "2024--": "2024 onwards",
  },
};
