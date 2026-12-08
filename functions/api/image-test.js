const CATALOGUE_URL = "https://sites.google.com/view/naiaart00/fr/fr-journal-de-bord";

export async function onRequestGet() {
  try {
    const page = await fetch(CATALOGUE_URL, {
      headers: {
        "User-Agent": "Mozilla/5.0 (compatible; NaiaSagiBlogGrid/1.0)",
        "Accept": "text/html"
      },
      redirect: "follow"
    });

    if (!page.ok) return Response.json({ step: "catalogue", status: page.status });

    const html = await page.text();
    const imageTags = html.match(/<img\b[^>]*>/gi) || [];
    const imageTag = imageTags.find(tag => /sitesv-images-rt/i.test(tag));
    if (!imageTag) {
      return Response.json({
        step: "image-not-found",
        imgTagCount: imageTags.length,
        sitesvOccurrences: (html.match(/sitesv-images-rt/gi) || []).length,
        nearbyMarkup: (() => {
          const i = html.indexOf("sitesv-images-rt");
          return i < 0 ? "" : html.slice(Math.max(0, i - 250), i + 700);
        })(),
        message: "Aucune balise img contenant l'adresse Google Sites n'a été détectée."
      }, { headers: { "Cache-Control": "no-store" } });
    }

    const srcMatch = imageTag.match(/\bsrc=["']([^"']+)["']/i);
    if (!srcMatch) {
      return Response.json({ step: "src-not-found", imageTag });
    }

    const imageUrl = srcMatch[1].replace(/&amp;/g, "&");
    const attempts = [];

    for (const withReferer of [false, true]) {
      try {
        const headers = {
          "User-Agent": "Mozilla/5.0 (compatible; NaiaSagiBlogGrid/1.0)",
          "Accept": "image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8"
        };
        if (withReferer) headers["Referer"] = CATALOGUE_URL;

        const response = await fetch(imageUrl, { headers, redirect: "follow" });
        const contentType = response.headers.get("content-type") || "";
        const buffer = await response.arrayBuffer();
        attempts.push({
          referer: withReferer,
          status: response.status,
          contentType,
          bytesReceived: buffer.byteLength,
          finalUrl: response.url
        });
      } catch (error) {
        attempts.push({ referer: withReferer, error: String(error) });
      }
    }

    return Response.json({
      step: "cloudflare-image-fetch-test",
      catalogueStatus: page.status,
      imgTagCount: imageTags.length,
      imageUrl,
      attempts,
      message: "Test de récupération côté Cloudflare, avec et sans en-tête Referer."
    }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return Response.json({ error: String(error) }, { status: 500 });
  }
}
