/*
 * Cloudflare Pages Function — récupération des articles publics Google Sites.
 * Important : l'extraction HTML est volontairement prudente. Les structures
 * Google Sites peuvent évoluer ; testez le résultat avant mise en production.
 */
const SOURCES = {
  fr: [
    { id: "journal", label: "Journal de bord", url: "https://www.naia-sagi.com/blog/fr/journal-de-bord" },
    { id: "discoveries", label: "Découvertes", url: "https://www.naia-sagi.com/blog/fr/decouvertes" },
    { id: "divagations", label: "Divagations", url: "https://www.naia-sagi.com/blog/fr/divagations-blog" }
  ],
  en: [
    { id: "logbook", label: "Logbook", url: "https://www.naia-sagi.com/blog/eng/logbook" },
    { id: "discoveries", label: "Discoveries", url: "https://www.naia-sagi.com/blog/eng/discoveries" },
    { id: "musings", label: "Musings", url: "https://www.naia-sagi.com/blog/eng/musings" }
  ]
};
const HEADERS = { "User-Agent": "Mozilla/5.0 (compatible; NaiaSagiBlogGrid/1.0)", "Accept": "text/html" };

function decode(s="") {
  return s.replace(/&amp;/g,"&").replace(/&quot;/g,'"').replace(/&#39;/g,"'")
    .replace(/&nbsp;/g," ").replace(/&#(\d+);/g,(_,n)=>String.fromCodePoint(+n))
    .replace(/&lt;/g,"<").replace(/&gt;/g,">").replace(/<[^>]*>/g," ").replace(/\s+/g," ").trim();
}
function abs(url, base) { try { return new URL(url, base).href; } catch { return ""; } }
function linksFrom(html, base) {
  const out = [];
  const re = /<a\b([^>]*?)href=["']([^"']+)["']([^>]*)>([\s\S]*?)<\/a>/gi;
  let m;
  while ((m = re.exec(html))) {
    const href = abs(m[2], base), title = decode(m[4]);
    if (!href || !title) continue;
    // Accepter le domaine avec ou sans www : Google Sites peut produire les deux formes.
    let parsed;
    try { parsed = new URL(href); } catch { continue; }
    if (parsed.protocol !== "https:" || !["www.naia-sagi.com", "naia-sagi.com"].includes(parsed.hostname)) continue;
    if (/^(FR|ENG|All Posts|Tous les articles|Journal de bord|Découverte|Découvertes|Divagation|Divagations|Logbook|Discoveries|Musings)$/i.test(title)) continue;
    if (/google\.com|patreon\.com|contact|newsletter|about-me/i.test(href)) continue;
    if (href.replace(/\/$/,"") === base.replace(/\/$/,"")) continue;
    out.push({ url: href, title });
  }
  return [...new Map(out.map(x=>[x.url,x])).values()];
}
function imageFrom(html, base) {
  const m = html.match(/<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)/i)
    || html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image["']/i)
    || html.match(/<img[^>]+src=["']([^"']+)/i);
  return m ? abs(m[1], base) : "";
}
function meta(html, key) {
  const esc = key.replace(/[.*+?^${}()|[\]\\]/g,"\\$&");
  const a = html.match(new RegExp(`<meta[^>]+(?:name|property)=["']${esc}["'][^>]+content=["']([^"']*)`, "i"));
  const b = html.match(new RegExp(`<meta[^>]+content=["']([^"']*)["'][^>]+(?:name|property)=["']${esc}["']`, "i"));
  return decode((a||b||[])[1] || "");
}
function dateFrom(html) {
  const text = decode(html.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi," "));
  const patterns = [
    /\bDate\s*:\s*(\d{1,2})\s+([A-Za-zÀ-ÿ]+)\s+(\d{4})/i,
    /\bPublication date\s*:\s*([A-Za-z]+)\s+(\d{1,2}),?\s+(\d{4})/i
  ];
  let m = text.match(patterns[0]);
  if (m) {
    const months = {janvier:1,fevrier:2,février:2,mars:3,avril:4,mai:5,juin:6,juillet:7,août:8,aout:8,septembre:9,octobre:10,novembre:11,décembre:12,decembre:12};
    const month = months[m[2].toLowerCase()];
    if (month) return `${m[3]}-${String(month).padStart(2,"0")}-${String(+m[1]).padStart(2,"0")}`;
  }
  m = text.match(patterns[1]);
  if (m) {
    const months = {january:1,february:2,march:3,april:4,may:5,june:6,july:7,august:8,september:9,october:10,november:11,december:12};
    const month = months[m[1].toLowerCase()];
    if (month) return `${m[3]}-${String(month).padStart(2,"0")}-${String(+m[2]).padStart(2,"0")}`;
  }
  // Dates affichées par Google Sites sur les pages de liste.
  const iso = text.match(/\b(20\d{2})[-/](\d{1,2})[-/](\d{1,2})\b/);
  return iso ? `${iso[1]}-${String(+iso[2]).padStart(2,"0")}-${String(+iso[3]).padStart(2,"0")}` : "";
}
async function getText(url) {
  const r = await fetch(url, { headers: HEADERS, redirect: "follow" });
  if (!r.ok) throw new Error(`HTTP ${r.status} pour ${url}`);
  return await r.text();
}
async function buildArticles() {
  const all = [];
  for (const [lang, categories] of Object.entries(SOURCES)) {
    for (const category of categories) {
      let listing;
      try { listing = await getText(category.url); } catch { continue; }
      const candidates = linksFrom(listing, category.url);
      for (const item of candidates) {
        try {
          const html = await getText(item.url);
          // Une page n'est un article que si elle porte la signature officielle.
          if (!html.includes("*** Naia Sagi")) continue;
          const title = meta(html, "og:title") || (html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)||[])[1] || item.title;
          const description = meta(html, "og:description") || meta(html, "description");
          all.push({
            lang, categoryId: category.id, categoryLabel: category.label,
            title: decode(title).replace(/\s*[|–-]\s*Naia-Sagi.*$/i,""),
            description: description.slice(0,260), image: imageFrom(html,item.url),
            date: dateFrom(html), url: item.url
          });
        } catch { /* une page inaccessible ne bloque pas les autres articles */ }
      }
    }
  }
  // Conserver la première rubrique qui a référencé l'article.
  // Les rubriques sont parcourues dans l'ordre défini dans SOURCES ;
  // un doublon ne doit pas écraser la rubrique initialement détectée.
  const unique = new Map();
  for (const article of all) {
    const key = article.lang + "|" + article.url;
    if (!unique.has(key)) unique.set(key, article);
  }
  return [...unique.values()].sort((a,b)=>(b.date||"").localeCompare(a.date||""));
}
export async function onRequestGet({ request }) {
  const origin = request.headers.get("Origin") || "";
  const allowed = /^https:\/\/(www\.)?naia-sagi\.com$/.test(origin);
  const headers = {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "public, max-age=900",
    "Access-Control-Allow-Origin": allowed ? origin : "https://www.naia-sagi.com",
    "Vary": "Origin"
  };
  try {
    const articles = await buildArticles();
    return new Response(JSON.stringify({ articles, updatedAt: new Date().toISOString(), count: articles.length }), { headers });
  } catch (e) {
    return new Response(JSON.stringify({ error: "Impossible de récupérer les articles.", detail: String(e) }), { status: 502, headers });
  }
}
