const IMAGE_URL = "https://sites.google.com/sitesv-images-rt/APXyLQc0UklrLQvQrZ1CqOSozCx2rFmNk7wrWAkvVpgk0vXeN3-TrPB6JHBieIt-D8vYsu_8kFgIQllWM3JGl5RtVdWSkZxzZU3XA7QdEWu0roFc32OnKgtEsK183YFSOGF893jE5n3mGg3CUVY8tZjFmO3P6fWirYPHvW99B24FDs3oMbzME-r6oWdXmmOuPtx4mAuL5zewCoojAc3e8vvF97yIepzTSvCoYEVRBJeHLVE=w1280";

export async function onRequestGet() {
  const response = await fetch(IMAGE_URL, {
    headers: {
      "User-Agent": "Mozilla/5.0 (compatible; NaiaSagiBlogGrid/1.0)",
      "Referer": "https://sites.google.com/view/naiaart00/"
    },
    redirect: "follow"
  });

  if (!response.ok) {
    return new Response("Google Sites image fetch failed: HTTP " + response.status, {
      status: 502,
      headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" }
    });
  }

  return new Response(response.body, {
    headers: {
      "Content-Type": response.headers.get("Content-Type") || "image/jpeg",
      "Cache-Control": "no-store"
    }
  });
}
