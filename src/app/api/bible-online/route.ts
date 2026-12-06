import { CANONICAL_BOOKS } from "@/lib/bible/reference-parser";
import { createClient } from "@/lib/supabase/server";

const base = "https://api.youversion.com/v1/bibles";
const notice = { "Cache-Control": "no-store" };
const ampEdition = { id: "AMP", version: 1588, name: "Amplified Bible", sourceUrl: "https://www.lockman.org/" };
const nivEditions = [
  { id: "NIV", version: 111, name: "New International Version", sourceUrl: "https://www.biblica.com/" },
  { id: "NIVUK", version: 113, name: "New International Version (Anglicized)", sourceUrl: "https://www.biblica.com/" },
];

export async function GET(request: Request) {
  const key = process.env.YOUVERSION_APP_KEY;
  const url = new URL(request.url);
  if (!key) return Response.json({ editions: [] }, { headers: notice });

  if (process.env.VERCEL === "1" || !["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)) {
    if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY)
      return new Response(null, { status: 403 });
    const client = await createClient();
    const { data, error } = await client.auth.getUser();
    if (error || !data.user) return new Response(null, { status: 401 });
  }

  const onlineEditions = process.env.YOUVERSION_ALLOW_NIV === "1" ? [ampEdition, ...nivEditions] : [ampEdition];
  const passage = url.searchParams.get("passage");
  const edition = onlineEditions.find((item) => item.id === url.searchParams.get("edition"));
  const parts = passage?.match(/^(\w{3})\.(\d{1,3})(?:\.(\d{1,3})(?:-(\d{1,3}))?)?$/);
  const book = parts && CANONICAL_BOOKS.find((entry) => entry.id === parts[1]);
  if (passage && (!edition || !parts || !book || +parts[2] < 1 || +parts[2] > book.chapters ||
      (parts[3] && (+parts[3] < 1 || +parts[3] > 200)) ||
      (parts[4] && (+parts[4] < +parts[3] || +parts[4] > 200))))
    return new Response(null, { status: 400 });

  try {
    const read = (path: string) => fetch(`${base}/${path}`, {
      headers: { "X-YVP-App-Key": key },
      cache: "no-store",
      signal: AbortSignal.timeout(6000),
    });
    if (!passage || !edition) {
      const catalog = await Promise.allSettled(onlineEditions.map(async ({ id, version, name, sourceUrl }) => {
        const response = await read(String(version));
        if (!response.ok) return null;
        const data: { copyright?: string; promotional_content?: string } = await response.json();
        const attribution = data.copyright?.trim() || data.promotional_content?.trim();
        return attribution ? { id, name: `${name} (online)`, abbreviation: id, language: "en", isPublicDomain: false, sourceUrl, attribution } : null;
      }));
      const editions = catalog.flatMap((item) => item.status === "fulfilled" && item.value ? [item.value] : []);
      return Response.json({ editions }, { headers: notice });
    }
    const upstream = await read(`${edition.version}/passages/${passage}?format=html&include_notes=false&include_headings=false`);
    if (!upstream.ok) return new Response(null, { status: upstream.status === 404 ? 404 : upstream.status === 403 ? 403 : 502 });
    const data: { content?: string } = await upstream.json();
    if (typeof data.content === "string" && data.content.trim())
      return Response.json({ html: data.content }, { headers: notice });
    return new Response(null, { status: 502 });
  } catch {
    return new Response(null, { status: 502 });
  }
}
