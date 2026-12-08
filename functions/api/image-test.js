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

    if (!page.ok) {
      return Response.json({ step: "catalogue", status: page.status }, { status: 200 });
    }

    const html = await page.text();
    const match = html.match(/<img\\b[^>]*\\bsrc=["']([^"']*sitesv-images-rt[^"']+)["']/i);

    if (!match) {
      return Response.json({
        step: "image-not-found",
        message: "La page du catalogue a été chargée, mais aucune image sitesv-images-rt n'a été trouvée."
      });
    }

    const imageUrl = match[1].replace(/&amp;/g, "&");
    const results = {};

    for (const [label, headers] of [
      ["sans_referer", {
        "User-Agent": "Mozilla/5.0 (compatible; NaiaSagiBlogGrid/1.0)",
        "Accept": "image/avif,image/webp,image/apng,image/*,*/*;q=0.8"
      }],
      ["avec_referer", {
        "User-Agent": "Mozilla/5.0 (compatible; NaiaSagiBlogGrid/1.0)",
        "Accept": "image/avif,image/webp,image/apng,image/*,*/*;q=0.8",
        "Referer": CATALOGUE_URL
      }]
    ]) {
      try {
        const response = await fetch(imageUrl, { headers, redirect: "follow" });
        results[label] = {
          status: response.status,
          contentType: response.headers.get("content-type") || "",
          contentLength: response.headers.get("content-length") || ""
        };
      } catch (error) {
        results[label] = { error: String(error) };
      }
    }

    return Response.json({
      catalogueStatus: page.status,
      imageHost: new URL(imageUrl).hostname,
      tests: results,
      note: "Diagnostic temporaire : aucun contenu d'image n'est conservé."
    }, {
      headers: { "Cache-Control": "no-store" }
    });
  } catch (error) {
    return Response.json({ error: String(error) }, { status: 500 });
  }
}
