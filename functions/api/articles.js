/*
 * Naia-Sagi Blog Grid — catalogue Google Sites Naia Art00.
 * Le catalogue utilise des blocs texte et image séparés.
 * Les champs sont lus dans les paires H3/P et l'image est associée
 * grâce à sa légende "Image principale" / "Main Image".
 */
const SOURCES = {
  fr: [
    { id: "journal", label: "Journal de bord", url: "https://sites.google.com/view/naiaart00/catalogue/GRID-blog/BLOG-gird/FR-blog/FR---Journal-de-bord-blog?authuser=0" },
    { id: "discoveries", label: "Découvertes", url: "https://sites.google.com/view/naiaart00/catalogue/GRID-blog/BLOG-gird/FR-blog/FR---Decouvertes-blog?authuser=0" },
    { id: "divagations", label: "Divagations", url: "https://sites.google.com/view/naiaart00/catalogue/GRID-blog/BLOG-gird/FR-blog/FR---Divagations-blog?authuser=0" }
  ],
  en: [
    { id: "logbook", label: "Logbook", url: "https://sites.google.com/view/naiaart00/catalogue/GRID-blog/BLOG-gird/ENG-blog/ENG---Logbook-blog?authuser=0" },
    { id: "discoveries", label: "Discoveries", url: "https://sites.google.com/view/naiaart00/catalogue/GRID-blog/BLOG-gird/ENG-blog/ENG---Discoveries-blog?authuser=0" },
    { id: "musings", label: "Musings", url: "https://sites.google.com/view/naiaart00/catalogue/GRID-blog/BLOG-gird/ENG-blog/ENG---Musings-blog?authuser=0" }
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

function normalize(value = "") {
  return decode(value).normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[’']/g, "'").replace(/[^a-z0-9]+/gi, " ")
    .trim().toLowerCase();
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

// Google Sites publishes each field as an H3 label followed by its value in a P.
function readFieldPairs(html) {
  const pairs = [];
  const pattern = /<h3\b[^>]*>([\s\S]*?)<\/h3>\s*<p\b[^>]*>([\s\S]*?)<\/p>/gi;
  for (const match of html.matchAll(pattern)) {
    const label = decode(match[1]).replace(/\s*:\s*$/, "").trim();
    pairs.push({
      label,
      valueHtml: match[2],
      value: decode(match[2]),
      position: match.index,
      end: match.index + match[0].length
    });
  }
  return pairs;
}

function isTitleLabel(label) {
  return /^(titre|title)\s*\d*$/i.test(label.trim());
}

function isImageLabel(label) {
  return /^(image\s+principale|main\s+image)$/i.test(label.trim());
}

function extractIdentity(valueHtml, pageUrl) {
  const link = valueHtml.match(/<a\b[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/i);
  if (!link) return null;
  const url = absoluteUrl(link[1], pageUrl);
  const title = decode(link[2]);
  if (!/^https:\/\/(www\.)?naia-sagi\.com\//i.test(url) || !title) return null;
  return { title, url };
}

function readImages(html, pageUrl) {
  const images = [];
  const pattern = /<img\b[^>]*\bsrc=["']([^"']+)["']/gi;
  for (const match of html.matchAll(pattern)) {
    const url = absoluteUrl(match[1], pageUrl);
    if (url) images.push({ url, position: match.index });
  }
  return images;
}

function pairImages(records, pairs, images) {
  const used = new Set();
  for (const pair of pairs) {
    if (!isImageLabel(pair.label) || !pair.value) continue;
    const caption = normalize(pair.value);
    const record = records.find(item => normalize(item.title) === caption);
    if (!record) continue;

    // The corresponding image is the closest preceding unused image in the page HTML.
    let candidate = null;
    for (const image of images) {
      if (image.position < pair.position && !used.has(image.position) &&
          (!candidate || image.position > candidate.position)) candidate = image;
    }
    if (candidate) {
      record.image = "/api/image?url=" + encodeURIComponent(candidate.url);
      used.add(candidate.position);
    }
  }
}

function parseCataloguePage(html, source, lang) {
  const pairs = readFieldPairs(html);
  const images = readImages(html, source.url);
  const records = [];

  for (let i = 0; i < pairs.length; i++) {
    const pair = pairs[i];
    if (!isTitleLabel(pair.label)) continue;
    const identity = extractIdentity(pair.valueHtml, "https://www.naia-sagi.com/");
    if (!identity) continue;

    const fields = {};
    for (let j = i + 1; j < pairs.length && !isTitleLabel(pairs[j].label); j++) {
      const field = pairs[j];
      const key = field.label.toLowerCase().replace(/\s+/g, " ").trim();
      if (/^date$/i.test(key)) fields.date = field.value;
      else if (/^(auteur|author)$/i.test(key)) fields.author = field.value;
      else if (/^description$/i.test(key)) fields.description = field.value;
    }

    records.push({
      lang,
      categoryId: source.id,
      categoryLabel: source.label,
      title: identity.title,
      date: parseDate(fields.date || ""),
      description: (fields.description || "").split(/\s+/).slice(0, 50).join(" "),
      image: "",
      url: identity.url
    });
  }

  pairImages(records, pairs, images);
  return records;
}

async function getText(url) {
  const response = await fetch(url, { headers: HEADERS, redirect: "follow" });
  if (!response.ok) throw new Error("HTTP " + response.status + " pour " + url);
  return response.text();
}

async function buildArticles() {
  const articles = [];
  const errors = [];
  for (const [lang, categories] of Object.entries(SOURCES)) {
    for (const source of categories) {
      try {
        const html = await getText(source.url);
        articles.push(...parseCataloguePage(html, source, lang));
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
