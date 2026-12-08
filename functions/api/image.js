// Proxy des images publiques du catalogue Google Sites.
// Le navigateur charge l'image depuis notre propre domaine ; Cloudflare la récupère côté serveur.
export async function onRequestGet({ request }) {
  const requestUrl = new URL(request.url);
  const source = requestUrl.searchParams.get("url");

  if (!source) {
    return new Response("Paramètre url manquant.", { status: 400 });
  }

  let imageUrl;
  try {
    imageUrl = new URL(source);
  } catch {
    return new Response("URL invalide.", { status: 400 });
  }

  // Limite stricte : seules les images générées par Google Sites sont autorisées.
  if (
    imageUrl.protocol !== "https:" ||
    imageUrl.hostname !== "sites.google.com" ||
    !imageUrl.pathname.startsWith("/sitesv-images-rt/")
  ) {
    return new Response("Source d'image non autorisée.", { status: 403 });
  }

  try {
    const upstream = await fetch(imageUrl.toString(), {
      headers: {
        "User-Agent": "Mozilla/5.0 (compatible; NaiaSagiBlogGrid/1.0)",
        "Accept": "image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8",
        "Referer": "https://sites.google.com/view/naiaart00/"
      },
      redirect: "follow"
    });

    if (!upstream.ok) {
      return new Response("Google Sites a refusé l'image (HTTP " + upstream.status + ").", {
        status: upstream.status,
        headers: { "Cache-Control": "no-store" }
      });
    }

    const headers = new Headers();
    headers.set("Content-Type", upstream.headers.get("Content-Type") || "image/jpeg");
    headers.set("Cache-Control", "public, max-age=3600");
    headers.set("Access-Control-Allow-Origin", "*");

    return new Response(upstream.body, { status: 200, headers });
  } catch (error) {
    return new Response("Erreur lors de la récupération de l'image.", { status: 502 });
  }
}
