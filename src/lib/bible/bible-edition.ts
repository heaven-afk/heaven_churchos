import type { BibleTranslation, BibleVerse } from "@/types/bible.types";
import { CANONICAL_BOOKS } from "./reference-parser";

export interface BibleEdition {
  translation: BibleTranslation;
  books: Record<string, Record<string, BibleVerse[]>>;
}

function record(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

export function parseBibleEdition(input: unknown): BibleEdition {
  if (!record(input) || !record(input.translation) || !record(input.books))
    throw new Error("Choose a Bible edition JSON file with translation and books.");
  const { id, name, language, attribution } = input.translation;
  if (typeof id !== "string" || !/^[A-Z0-9_-]{2,16}$/.test(id) ||
      typeof name !== "string" || !name.trim() || name.length > 120 ||
      typeof language !== "string" || !/^[a-z]{2,3}(-[a-z0-9]{2,8})*$/i.test(language) ||
      typeof attribution !== "string" || !attribution.trim() || attribution.length > 320)
    throw new Error("Edition metadata needs an uppercase ID, name, language and publisher attribution.");

  const books: BibleEdition["books"] = {};
  for (const [id, source] of Object.entries(input.books)) {
    const book = CANONICAL_BOOKS.find((entry) => entry.id === id);
    if (!book || !record(source)) throw new Error(`Invalid book: ${id}.`);
    const chapters: Record<string, BibleVerse[]> = {};
    for (const [key, sourceVerses] of Object.entries(source)) {
      const chapter = Number(key);
      if (!/^[1-9]\d*$/.test(key) || chapter > book.chapters || !Array.isArray(sourceVerses) || !sourceVerses.length)
        throw new Error(`Invalid chapter: ${id} ${key}.`);
      let previous = 0;
      chapters[key] = sourceVerses.map((entry: unknown) => {
        if (!record(entry) || typeof entry.verse !== "number" || !Number.isInteger(entry.verse) ||
            entry.verse <= previous || entry.verse > 200 || typeof entry.text !== "string" ||
            !entry.text.trim() || entry.text.length > 4000)
          throw new Error(`Invalid or unordered verse: ${id} ${key}.`);
        previous = entry.verse;
        return { book: id, chapter, verse: entry.verse, text: entry.text.trim() };
      });
    }
    if (Object.keys(chapters).length) books[id] = chapters;
  }
  if (!Object.keys(books).length) throw new Error("This edition contains no verses.");
  return { translation: { id, abbreviation: id, name, language, attribution, isPublicDomain: false }, books };
}
