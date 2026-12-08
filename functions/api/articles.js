/*
 * Naia-Sagi Blog Grid — catalogue Google Sites Naia Art00.
 * Chaque rubrique contient une section par fiche : Titre 1, Date,
 * Auteur, Description, puis l'image et sa légende "Image principale".
 */
const SOURCES = {
  fr: [
    { id: "journal", label: "Journal de bord", url: "https://sites.google.com/view/naiaart00/fr/fr-journal-de-bord" },
    { id: "discoveries", label: "Découvertes", url: "https://sites.google.com/view/naiaart00/fr/fr-d%C3%A9couvertes" },
    { id: "divagations", label: "Divagations", url: "https://sites.google.com/view/naiaart00/fr/fr-divagations" }
  ],
  en: [
    { id: "logbook", label: "Logbook", url: "https://sites.google.com/view/naiaart00/eng/eng-logbook" },
    { id: "discoveries", label: "Discoveries", url: "https://sites.google.com/view/naiaart00/eng/eng-discoveries" },
    { id: "musings", label: "Musings", url: "https://sites.google.com/view/naiaart00/eng/eng-musings" }
  ]
};

const HEADERS = {
  "User-Agent": "Mozilla/5.0 (compatible; NaiaSagiBlogGrid/1.0)",
  "Accept": "text/html"
};

function decode(value = "") {
  return value
    .replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;/g, "'")
    .replace(/&#x27;/gi, "'").replace(/&nbsp;/g, " ")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([\da-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
}

function absoluteUrl(value, base) {
  try { return new URL(value, base).href; } catch { return ""; }
}

// Google Sites places each field label in an H3 and its value in the next P.
function fieldValue(section, label) {
  const escaped = label.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const pattern = new RegExp(
    "<h3\\b[^>]*>[\\s\\S]*?" + escaped +
    "[\\s\\S]*?<\\/h3>\\s*<p\\b[^>]*>([\\s\\S]*?)<\\/p>", "i"
  );
  const match = section.match(pattern);
  return match ? decode(match[1]) : "";
}

function titleAndUrl(section) {
  // The actual article title is the linked value immediately after "Titre 1".
  const pattern = /<h3\b[^>]*>[\s\S]*?Titre\s*1\s*:[\s\S]*?<\/h3>\s*<p\b[^>]*>([\s\S]*?)<\/p>/i;
  const match = section.match(pattern);
  if (!match) return null;
  const link = match[1].match(/<a\b[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/i);
  if (!link) return null;
  const url = absoluteUrl(link[1], "https://www.naia-sagi.com/");
  const title = decode(link[2]);
  if (!/^https:\/\/(www\.)?naia-sagi\.com\//i.test(url) || !title) return null;
  return { title, url };
}

function parseDate(value) {
  if (!value) return "";
  const months = {
    janvier:1, février:2, fevrier:2, mars:3, avril:4, mai:5, juin:6,
    juillet:7, août:8, aout:8, septembre:9, octobre:10, novembre:11,
    décembre:12, decembre:12,
    january:1, february:2, march:3, april:4, may:5, june:6,
    july:7, august:8, september:9, october:10, november:11, december:12
  };
  let match = value.match(/(\d{1,2})\s+([A-Za-zÀ-ÿ]+)\s+(20\d{2})/i);
  if (match) {
    const month = months[match[2].toLowerCase()];
    if (month) return match[3] + "-" + String(month).padStart(2,"0") + "-" + String(+match[1]).padStart(2,"0");
  }
  match = value.match(/([A-Za-z]+)\s+(\d{1,2}),?\s+(20\d{2})/i);
  if (match) {
    const month = months[match[1].toLowerCase()];
    if (month) return match[3] + "-" + String(month).padStart(2,"0") + "-" + String(+match[2]).padStart(2,"0");
  }
  match = value.match(/(20\d{2})-(\d{1,2})-(\d{1,2})/);
  return match ? match[1] + "-" + String(+match[2]).padStart(2,"0") + "-" + String(+match[3]).padStart(2,"0") : "";
}

function imageFrom(section, pageUrl) {
  // In the published Google Sites HTML, the image comes BEFORE its caption.
  // The caption is in the same section and says "Image principale : [article title]".
  const caption = section.match(/Image\s+principale\s*:[\s\S]*?<\/h3>\s*<p\b[^>]*>([\s\S]*?)<\/p>/i);
  const captionTitle = caption ? decode(caption[1]) : "";
  const images = [...section.matchAll(/<img\b[^>]*\bsrc=["']([^"']+)["']/gi)].map(m => absoluteUrl(m[1], pageUrl));
  if (!images.length) return "";

  // A page section normally contains one article image. If several are present,
  // keep the first image from this section, never the page-level og:image.
  return images[0];
}

function parseSection(section, source, lang) {
  const identity = titleAndUrl(section);
  if (!identity) return null;

  const dateText = fieldValue(section, "Date\\s*:");
  const description = fieldValue(section, "Description\\s*:");
  return {
    lang,
    categoryId: source.id,
    categoryLabel: source.label,
    title: identity.title,
    date: parseDate(dateText),
    description: description.split(/\s+/).slice(0, 50).join(" "),
    image: imageFrom(section, source.url),
    url: identity.url
  };
}

async function getText(url) {
  const response = await fetch(url, { headers: HEADERS, redirect: "follow" });
  if (!response.ok) throw new Error("HTTP " + response.status + " pour " + url);
  return response.text();
}

function sectionsFrom(html) {
  return [...html.matchAll(/<section\b[^>]*>[\s\S]*?<\/section>/gi)].map(match => match[0]);
}

async function buildArticles() {
  const articles = [];
  const errors = [];
  for (const [lang, categories] of Object.entries(SOURCES)) {
    for (const source of categories) {
      try {
        const html = await getText(source.url);
        for (const section of sectionsFrom(html)) {
          const article = parseSection(section, source, lang);
          if (article) articles.push(article);
        }
      } catch (error) {
        errors.push({ source: source.url, message: String(error) });
      }
    }
  }

  // Distinct articles published on the same day remain distinct.
  const unique = new Map();
  for (const article of articles) {
    const key = article.lang + "|" + article.url;
    if (!unique.has(key)) unique.set(key, article);
  }
  return {
    articles: [...unique.values()].sort((a, b) => (b.date || "").localeCompare(a.date || "")),
    errors
  };
}

export async function onRequestGet() {
  try {
    const result = await buildArticles();
    return new Response(JSON.stringify({
      articles: result.articles,
      count: result.articles.length,
      errors: result.errors,
      updatedAt: new Date().toISOString()
    }), {
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "public, max-age=10"
      }
    });
  } catch (error) {
    return new Response(JSON.stringify({
      error: "Impossible de récupérer les articles.",
      detail: String(error)
    }), {
      status: 502,
      headers: { "Content-Type": "application/json; charset=utf-8" }
    });
  }
}
