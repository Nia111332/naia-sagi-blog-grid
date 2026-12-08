// Temporary diagnostic: compare Google Sites image fetch with and without a catalogue Referer.
export async function onRequestGet() {
  const origin = "https://naia-sagi-blog-grid-pages.pages.dev";
  try {
    const catalogueResponse = await fetch(origin + "/api/articles", {
      headers: { "Accept": "application/json", "Cache-Control": "no-cache" }
    });
    if (!catalogueResponse.ok) {
      return Response.json({ error: "Catalogue API unavailable", status: catalogueResponse.status }, { status: 502 });
    }
    const data = await catalogueResponse.json();
    const article = (data.articles || []).find(item => item.image);
    if (!article) return Response.json({ error: "No article image URL found" }, { status: 404 });

    const headers = { "User-Agent": "Mozilla/5.0 (compatible; NaiaSagiBlogGrid/1.0)" };
    const [plain, withReferer] = await Promise.all([
      fetch(article.image, { headers, redirect: "follow" }),
      fetch(article.image, {
        headers: {
          ...headers,
          "Referer": "https://sites.google.com/view/naiaart00/"
        },
        redirect: "follow"
      })
    ]);
    const result = {
      article: article.title,
      imageHost: new URL(article.image).hostname,
      withoutReferer: {
        status: plain.status,
        contentType: plain.headers.get("content-type"),
        finalUrl: plain.url
      },
      withCatalogueReferer: {
        status: withReferer.status,
        contentType: withReferer.headers.get("content-type"),
        finalUrl: withReferer.url
      },
      note: "Diagnostic only; this endpoint does not display or store the image."
    };
    return Response.json(result, {
      headers: { "Cache-Control": "no-store" }
    });
  } catch (error) {
    return Response.json({ error: String(error) }, { status: 502 });
  }
}
