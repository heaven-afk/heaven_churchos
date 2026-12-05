import { CANONICAL_BOOKS, parseScriptureReference } from "@/lib/bible/reference-parser";
import type { PresentationSlide } from "@/types/presentation.types";

const SMALL = "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen".split(" ");
const TENS = "twenty thirty forty fifty sixty seventy eighty ninety".split(" ");
const belowHundred = `(?:${TENS.join("|")})(?:[ -](?:${SMALL.slice(1, 10).join("|")}))?|(?:${SMALL.join("|")})`;
const spokenNumber = new RegExp(
  `\\b(?:(?:${SMALL.slice(1, 10).join("|")}) hundred(?: (?:and )?(?:${belowHundred}))?|${belowHundred})\\b`,
  "gi",
);

function normalizeNumbers(text: string) {
  return text.replace(spokenNumber, (phrase) => {
    let value = 0;
    for (const word of phrase.toLowerCase().split(/[ -]/)) {
      if (word === "hundred") value *= 100;
      else if (SMALL.includes(word)) value += SMALL.indexOf(word);
      else if (TENS.includes(word)) value += (TENS.indexOf(word) + 2) * 10;
    }
    return String(value);
  });
}

const bookCorrections = new Map([
  ["mathew", "Matthew"], ["johns", "John"], ["mark's", "Mark"], ["luke's", "Luke"],
  ["psalm", "Psalms"], ["salm", "Psalms"],
  ["1 corinthian", "1 Corinthians"], ["2 corinthian", "2 Corinthians"],
  ["1 thessalonian", "1 Thessalonians"], ["2 thessalonian", "2 Thessalonians"],
  ["revelations", "Revelation"], ["acts of the apostles", "Acts"],
]);
const numberCorrections = new Map([
  ["won", "1"], ["to", "2"], ["too", "2"], ["for", "4"],
  ["fore", "4"], ["ate", "8"],
]);
const bookNames = [...new Set([...CANONICAL_BOOKS.map((book) => book.name),
  ...bookCorrections.keys(), "song of songs", "song of solomon",
])].map((name) => name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).sort((a, b) => b.length - a.length);
const numberToken = `(?:\\d+|${[...numberCorrections.keys()].join("|")})\\b`;
const verseLabel = "(?:and\\s+)?verses?\\s+(?:number\\s+)?";
const referencePattern = new RegExp(
  `\\b(?<book>${bookNames.join("|")})[ ,]+(?:chapter\\s+(?:number\\s+)?(?<spokenChapter>${numberToken})|(?<chapter>\\d+)\\b)` +
  `(?:(?:\\s*[:.,]\\s*|[ ,]+${verseLabel})(?<spokenVerse>${numberToken})|\\s+(?<verse>\\d+)\\b)?` +
  `(?:(?:\\s*[-–]\\s*|\\s+(?:through|thru|to)\\s+)(?<end>${numberToken}))?`,
  "gi",
);

export function findSpokenReferences(transcript: string): string[] {
  const normalized = normalizeNumbers(transcript)
    .replace(/\b(first|second|third)\s+/gi, (match, ordinal: string) =>
      ({ first: "1 ", second: "2 ", third: "3 " })[ordinal.toLowerCase()] ?? match)
    .replace(/\s*[,.;]\s*(?=(?:chapter|verses?)\b)/gi, " ")
    .replace(/\bsome(?=\s+\d+\s+verses?\s+)/gi, "Psalm")
    .replace(/’/g, "'");
  const refs = new Set<string>();
  for (const { groups } of normalized.matchAll(referencePattern)) {
    if (!groups) continue;
    const canonicalNumber = (value = "") => numberCorrections.get(value.toLowerCase()) ?? value;
    const book = bookCorrections.get(groups.book.toLowerCase()) ?? groups.book;
    const chapter = canonicalNumber(groups.spokenChapter ?? groups.chapter);
    const verse = canonicalNumber(groups.spokenVerse ?? groups.verse);
    const end = verse ? canonicalNumber(groups.end) : "";
    const query = `${book} ${chapter}${verse ? `:${verse}` : ""}${end ? `-${end}` : ""}`;
    const ref = parseScriptureReference(query);
    if (ref?.isValid && ref.startVerse >= 1) {
      refs.add(`${ref.bookName} ${chapter}${verse ? `:${verse}` : ""}${end ? `-${end}` : ""}`);
    }
  }
  return [...refs];
}

const segmenter = new Intl.Segmenter(undefined, { granularity: "word" });

export function recentLyricPhrase(input: string, limit: number, minimum = 1) {
  const tokens = Array.from(segmenter.segment(input)).filter((word) => word.isWordLike);
  if (tokens.length < minimum) return "";
  return input.slice(tokens[Math.max(0, tokens.length - limit)].index).trim();
}

function words(input: string) {
  const normalized = input.toLowerCase().normalize("NFD")
    .replace(/(\p{Script=Latin})\p{M}+/gu, "$1").normalize("NFC");
  return Array.from(segmenter.segment(normalized)).filter((word) => word.isWordLike).map((word) => word.segment);
}

export function matchLyricSlide(transcript: string, slides: PresentationSlide[]) {
  const heard = words(transcript).slice(-24);
  let best: { index: number; length: number } | undefined;
  for (const [index, slide] of slides.entries()) {
    const lyric = ` ${words(slide.text).join(" ")} `;
    for (let length = Math.min(heard.length, 12); length >= 4; length--) {
      if (best && length <= best.length) break;
      if (heard.some((_, start) => start + length <= heard.length &&
        lyric.includes(` ${heard.slice(start, start + length).join(" ")} `))) {
        best = { index, length };
        break;
      }
    }
  }
  return best;
}
