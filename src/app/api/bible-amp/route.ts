import { CANONICAL_BOOKS } from "@/lib/bible/reference-parser";
import { createClient } from "@/lib/supabase/server";

const base = "https://api.youversion.com/v1/bibles/1588";
const notice = { "Cache-Control": "no-store" };

export async function GET(request: Request) {
  const key = process.env.YOUVERSION_APP_KEY;
  const url = new URL(request.url);
  if (!key) return Response.json({ enabled: false }, { headers: notice });

  if (process.env.VERCEL === "1" || !["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)) {
    if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY)
      return new Response(null, { status: 403 });
    const client = await createClient();
    const { data, error } = await client.auth.getUser();
    if (error || !data.user) return new Response(null, { status: 401 });
  }

  const passage = url.searchParams.get("verse");
  const parts = passage?.match(/^(\w{3})\.(\d{1,3})\.(\d{1,3})$/);
  const book = parts && CANONICAL_BOOKS.find((entry) => entry.id === parts[1]);
  if (passage && (!parts || !book || +parts[2] < 1 || +parts[2] > book.chapters || +parts[3] < 1 || +parts[3] > 200))
    return new Response(null, { status: 400 });

  try {
    const upstream = await fetch(passage ? `${base}/passages/${passage}?format=text` : base, {
      headers: { "X-YVP-App-Key": key },
      cache: "no-store",
      signal: AbortSignal.timeout(6000),
    });
    if (!upstream.ok) return new Response(null, { status: upstream.status === 404 ? 404 : upstream.status === 403 ? 403 : 502 });
    const data: { content?: string; copyright?: string; promotional_content?: string; abbreviation?: string } = await upstream.json();
    if (passage && typeof data.content === "string" && data.content.trim())
      return Response.json({ text: data.content }, { headers: notice });
    const attribution = data.copyright?.trim() || data.promotional_content?.trim();
    return Response.json({ enabled: data.abbreviation === "AMP" && !!attribution, attribution }, { headers: notice });
  } catch {
    return new Response(null, { status: 502 });
  }
}
