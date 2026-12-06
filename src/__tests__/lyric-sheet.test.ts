import { describe, expect, it } from "vitest";
import { parseLyricSheet } from "@/lib/lyrics/lyric-sheet";

function parse(sheet: string) {
  let id = 0;
  return parseLyricSheet(sheet, () => `section-${++id}`);
}

describe("Full lyric sheet import", () => {
  it("preserves Yoruba lyrics and reuses a bare Chorus in the arrangement", () => {
    const song = parse("[Verse 1]\r\nOlúwa, a dúpẹ́\r\n\r\nChorus:\r\nA ó máa yìn Ọ́\r\n\r\nVerse 2\r\nÌfẹ́ Rẹ láéláé\r\n\r\nChorus");
    expect(song.sections.map(({ label, body }) => [label, body])).toEqual([
      ["Verse 1", "Olúwa, a dúpẹ́"], ["Chorus", "A ó máa yìn Ọ́"], ["Verse 2", "Ìfẹ́ Rẹ láéláé"],
    ]);
    expect(song.arrangement).toEqual(["section-1", "section-2", "section-3", "section-2"]);
  });

  it("splits unlabeled stanzas at blank lines", () => {
    const song = parse("First line\nSecond line\n\nThird line");
    expect(song.sections.map(({ body }) => body)).toEqual(["First line\nSecond line", "Third line"]);
  });

  it("identifies a missing section before creating a song", () => {
    expect(() => parse("[Verse 1]\nA line\n[Bridge]")).toThrow("Bridge");
  });
});
