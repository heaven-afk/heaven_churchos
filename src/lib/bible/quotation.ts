type QuoteRow = [reference: string, normalizedVerse: string];

let corpus: Promise<QuoteRow[]> | undefined;

export async function findLocalQuotation(text: string): Promise<string | null> {
  const spoken = text.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim().split(/\s+/).slice(-25);
  if (spoken.length < 4) return null;
  corpus ??= fetch("/bibles/quote-index.json").then(async (response) => {
    if (!response.ok) throw new Error("Scripture quote index unavailable");
    return await response.json() as QuoteRow[];
  }).catch((error: unknown) => {
    corpus = undefined;
    throw error;
  });
  const rows = await corpus;
  for (let length = Math.min(10, spoken.length); length >= 4; length--) {
    const windows = spoken.slice(length - 1).map((_, index) => spoken.slice(index, index + length).join(" "));
    const distinctive = windows.filter((window) => length >= 5 || window === "let there be light");
    if (!distinctive.length) continue;
    const matches = rows.filter(([, verse]) => distinctive.some((phrase) => ` ${verse} `.includes(` ${phrase} `)));
    if (matches.length === 1) return matches[0][0];
  }
  return null;
}
