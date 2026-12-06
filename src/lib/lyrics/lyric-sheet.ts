import type { LyricSection, LyricSectionType } from "@/types/content.types";

const headingPattern = /^\[?\s*(pre[ -]?chorus|verse|chorus|refrain|bridge|intro|outro|interlude|tag|ẹsẹ|ẹsẹ̀|ìdáhùn)(?:\s+(\d{1,2}))?\s*\]?\s*:?[ \t]*$/iu;
const numberedHeading = /^\[?(\d{1,2})\]?[.)]?\s*$/;

function readHeading(line: string): { type: LyricSectionType; label: string } | null {
  const trimmed = line.trim();
  const match = trimmed.match(headingPattern);
  const numbered = trimmed.match(numberedHeading);
  if (!match && !numbered) return null;
  const word = match?.[1].toLowerCase() ?? "verse";
  const number = match?.[2] ?? numbered?.[1];
  const type = (word === "refrain" || word === "ìdáhùn" ? "chorus"
    : word === "ẹsẹ" || word === "ẹsẹ̀" ? "verse"
    : /^pre[ -]?chorus$/.test(word) ? "pre-chorus" : word) as LyricSectionType;
  const name = type === "pre-chorus" ? "Pre-Chorus" : type.charAt(0).toUpperCase() + type.slice(1);
  return { type, label: number ? `${name} ${number}` : name };
}

export function parseLyricSheet(text: string, makeId: () => string) {
  const lines = text.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n").trim().split("\n");
  const labeled = lines.some((line) => readHeading(line));
  const sections: LyricSection[] = [];
  const arrangement: string[] = [];
  let heading: ReturnType<typeof readHeading> = null;
  let body: string[] = [];

  function add() {
    const lyrics = body.join("\n").trim();
    body = [];
    if (!lyrics && !heading) return;
    if (!lyrics && heading) {
      const earlier = sections.findLast(({ label }) => label === heading?.label);
      if (earlier) arrangement.push(earlier.id);
      else throw new Error(`“${heading.label}” has no lyrics. Add its words or remove the heading.`);
      return;
    }
    const label = heading?.label ?? `Verse ${sections.filter((section) => section.type === "verse").length + 1}`;
    const id = makeId();
    sections.push({ id, type: heading?.type ?? "verse", label, body: lyrics, order: sections.length });
    arrangement.push(id);
  }

  for (const line of lines) {
    const next = readHeading(line);
    if (next) {
      add();
      heading = next;
    } else if (!labeled && !line.trim()) {
      add();
    } else {
      body.push(line);
    }
  }
  add();
  if (!sections.length) throw new Error("Paste or select a lyric sheet first.");
  return { sections, arrangement };
}
