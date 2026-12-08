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
      return Response.json({ step: "catalogue", status: page.status });
    }

    const html = await page.text();
    const tags = [...html.matchAll(/<img\\b[^>]*>/gi)].slice(0, 12).map(match => {
      const tag = match[0];
      const attrs = {};
      for (const attr of ["src", "data-src", "data-original", "srcset"]) {
        const found = tag.match(new RegExp("\\b" + attr + "=[\\\"']([^\\\"']+)", "i"));
        if (found) attrs[attr] = found[1].slice(0, 500);
      }
      return attrs;
    }).filter(item => Object.keys(item).length);

    const imageHostMatches = [...new Set(
      [...html.matchAll(/https?:\\?\/\\?\/[^\\s"'<>]+/gi)]
        .map(match => match[0].replace(/\\\\/g, "").replace(/&amp;/g, "&"))
        .filter(url => /image|googleusercontent|gstatic|sitesv/i.test(url))
        .map(url => {
          try { return new URL(url).hostname; } catch { return ""; }
        })
        .filter(Boolean)
    )].slice(0, 20);

    const siteImageOccurrences = (html.match(/sitesv-images-rt/gi) || []).length;

    return Response.json({
      step: "inspection",
      catalogueStatus: page.status,
      finalPageUrl: page.url,
      htmlLength: html.length,
      imageTagCount: (html.match(/<img\\b/gi) || []).length,
      sampleImageTags: tags,
      imageRelatedHosts: imageHostMatches,
      sitesvImagesOccurrences: siteImageOccurrences,
      message: "Inspection seulement : aucune image n'a été téléchargée."
    }, {
      headers: { "Cache-Control": "no-store" }
    });
  } catch (error) {
    return Response.json({ error: String(error) }, { status: 500 });
  }
}
