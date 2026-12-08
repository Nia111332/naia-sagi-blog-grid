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
    const marker = "sitesv-images-rt";
    const snippets = [];
    let cursor = 0;

    while (snippets.length < 5) {
      const index = html.indexOf(marker, cursor);
      if (index < 0) break;
      snippets.push({
        before: html.slice(Math.max(0, index - 350), index),
        match: html.slice(index, index + 650)
      });
      cursor = index + marker.length;
    }

    const counts = {
      imgTags: (html.match(/<img\\b/gi) || []).length,
      imageBackgrounds: (html.match(/background-image/gi) || []).length,
      imageUrlWords: (html.match(/imageUrl|image_url|imageUri|image_uri/gi) || []).length,
      sitesvOccurrences: (html.match(/sitesv-images-rt/gi) || []).length,
      escapedSitesvOccurrences: (html.match(/sitesv-images-rt/g) || []).length
    };

    return Response.json({
      step: "image-markup-inspection",
      catalogueStatus: page.status,
      htmlLength: html.length,
      counts,
      snippets,
      message: "Extraits limités autour des références d'images pour identifier leur format."
    }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return Response.json({ error: String(error) }, { status: 500 });
  }
}
