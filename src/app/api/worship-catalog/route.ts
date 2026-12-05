import type { CatalogSong } from "@/types/listening.types";

export function GET() {
  return Response.json({ enabled: Boolean(process.env.WORSHIP_CATALOG_URL) });
}

function isCatalogSong(value: unknown): value is CatalogSong {
  if (!value || typeof value !== "object") return false;
  const song = value as Partial<CatalogSong>;
  return typeof song.title === "string" && song.title.trim().length > 0 && song.title.length <= 160 &&
    typeof song.artist === "string" && song.artist.length <= 160 &&
    typeof song.lyrics === "string" && song.lyrics.trim().length > 0 && song.lyrics.length <= 16_000 &&
    typeof song.attribution === "string" && song.attribution.trim().length > 0 && song.attribution.length <= 320;
}

export async function POST(request: Request) {
  const endpoint = process.env.WORSHIP_CATALOG_URL;
  if (!endpoint) return Response.json({ error: "Online catalog is disabled." }, { status: 503 });
  const requestUrl = new URL(request.url);
  if (request.headers.get("origin") !== `${requestUrl.protocol}//${request.headers.get("host") ?? requestUrl.host}`)
    return new Response(null, { status: 403 });

  const body = await request.text();
  if (body.length > 1024) return new Response(null, { status: 413 });
  try {
    const input: { query?: unknown } = JSON.parse(body);
    if (typeof input?.query !== "string" || input.query.length > 200 || input.query.trim().length < 4)
      return new Response(null, { status: 400 });
    const url = new URL(endpoint);
    if (url.protocol !== "https:") throw new Error("Expected HTTPS catalog");
    url.searchParams.set("q", input.query.trim());
    const key = process.env.WORSHIP_CATALOG_TOKEN;
    const response = await fetch(url, {
      headers: key ? { Authorization: `Bearer ${key}` } : {},
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) throw new Error("Catalog request failed");
    const result: unknown = await response.json();
    if (!Array.isArray(result)) throw new Error("Expected a song list");
    return Response.json(result.filter(isCatalogSong).slice(0, 4).map(
      ({ title, artist, lyrics, attribution }) => ({ title, artist, lyrics, attribution }),
    ));
  } catch {
    return Response.json({ error: "Online catalog is unavailable." }, { status: 502 });
  }
}
