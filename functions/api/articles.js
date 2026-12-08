/*
 * Naia-Sagi Blog Grid — source des articles : catalogue Google Sites Naia Art00.
 * Chaque page de rubrique contient des fiches avec titre, date, description,
 * lien vers l'article original et image principale.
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

function textAfterLabel(html, label) {
  const escaped = label.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const pattern = new RegExp(
    "<h3\\b[^>]*>[\\s\\S]*?" + escaped +
    "[\\s\\S]*?<\\/h3>\\s*<p\\b[^>]*>([\\s\\S]*?)<\\/p>", "i"
  );
  const match = html.match(pattern);
  return match ? decode(match[1]) : "";
}

function parseDate(value, lang) {
  if (!value) return "";
  const months = {
    janvier:1, février:2, fevrier:2, mars:3, avril:4, mai:5, juin:6,
    juillet:7, août:8, aout:8, septembre:9, octobre:10, novembre:11,
    décembre:12, decembre:12,
    january:1, february:2, march:3, april:4, may:5, june:6,
    july:7, august:8, september:9, october:10, november:11, december:12
  };
  let m = value.match(/(\d{1,2})\s+([A-Za-zÀ-ÿ]+)\s+(20\d{2})/i);
  if (m) {
    const month = months[m[2].toLowerCase()];
    if (month) return m[3] + "-" + String(month).padStart(2,"0") + "-" + String(+m[1]).padStart(2,"0");
  }
  m = value.match(/([A-Za-z]+)\s+(\d{1,2}),?\s+(20\d{2})/i);
  if (m) {
    const month = months[m[1].toLowerCase()];
    if (month) return m[3] + "-" + String(month).padStart(2,"0") + "-" + String(+m[2]).padStart(2,"0");
  }
  m = value.match(/(20\d{2})-(\d{1,2})-(\d{1,2})/);
  return m ? m[1] + "-" + String(+m[2]).padStart(2,"0") + "-" + String(+m[3]).padStart(2,"0") : "";
}

function extractImage(section, pageHtml, pageUrl) {
  // L'image principale est dans le bloc distinct portant le libellé "Image principale".
  const imageBlock = section.match(/<h3\b[^>]*>[\s\S]*?Image principale[\s\S]*?<\/h3>[\s\S]*?<img\b[^>]*\bsrc=["']([^"']+)["']/i);
  if (imageBlock) return absoluteUrl(imageBlock[1], pageUrl);
  // Repli sur la métadonnée de la page, uniquement lorsqu'elle contient une seule fiche.
  const og = pageHtml.match(/<meta\b[^>]*property=["']og:image["'][^>]*content=["']([^"']+)["']/i);
  return og ? absoluteUrl(og[1], pageUrl) : "";
}

function parseSection(section, pageHtml, source, lang) {
  const linkMatch = section.match(/<a\b[^>]*href=["'](https:\/\/www\.naia-sagi\.com\/[^"']+)["'][^>]*>([\s\S]*?)<\/a>/i);
  if (!linkMatch) return null;

  const url = absoluteUrl(linkMatch[1], source.url);
  const title = decode(linkMatch[2]);
  if (!url || !title) return null;

  const dateText = textAfterLabel(section, "Date\\s*:");
  const description = textAfterLabel(section, "Description\\s*:");
  const image = extractImage(section, pageHtml, source.url);

  return {
    lang,
    categoryId: source.id,
    categoryLabel: source.label,
    title,
    date: parseDate(dateText, lang),
    description: description.split(/\s+/).slice(0, 50).join(" "),
    image,
    url
  };
}

async function getText(url) {
  const response = await fetch(url, { headers: HEADERS, redirect: "follow" });
  if (!response.ok) throw new Error("HTTP " + response.status + " pour " + url);
  return response.text();
}

function sectionsFrom(html) {
  return [...html.matchAll(/<section\b[^>]*>[\s\S]*?<\/section>/gi)]
    .map(match => match[0]);
}

async function buildArticles() {
  const articles = [];
  const errors = [];

  for (const [lang, categories] of Object.entries(SOURCES)) {
    for (const source of categories) {
      try {
        const html = await getText(source.url);
        for (const section of sectionsFrom(html)) {
          const article = parseSection(section, html, source, lang);
          if (article) articles.push(article);
        }
      } catch (error) {
        errors.push({ source: source.url, message: String(error) });
      }
    }
  }

  // Déduplication par langue + URL : deux articles publiés le même jour restent distincts.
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
