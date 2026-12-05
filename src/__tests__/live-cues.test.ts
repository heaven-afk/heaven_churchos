import { describe, expect, it } from "vitest";
import { findSpokenReferences, matchLyricSlide, recentLyricPhrase } from "@/lib/listening/matches";
import { WebBibleProvider } from "@/providers/bible/web.provider";
import { songToPresentationSlides } from "@/lib/lyrics/lyric.service";

describe("Live cues", () => {
  it("detects spoken references, ranges, number words and numbered books", () => {
    expect(findSpokenReferences("Turn to John chapter three, verse sixteen through eighteen. Then First Corinthians thirteen four."))
      .toEqual(["John 3:16-18", "1 Corinthians 13:4"]);
    expect(findSpokenReferences("Psalms one hundred and nineteen verse one hundred five"))
      .toEqual(["Psalms 119:105"]);
    expect(findSpokenReferences("John 48:16. We spoke to John yesterday.")).toEqual([]);
  });

  it("corrects common transcription errors only in Scripture reference positions", () => {
    expect(findSpokenReferences("Mathew chapter five, verse ate through ten. First Corinthian thirteen verse for."))
      .toEqual(["Matthew 5:8-10", "1 Corinthians 13:4"]);
    expect(findSpokenReferences("Salm twenty three and verse won. Acts of the Apostles chapter to verse for."))
      .toEqual(["Psalms 23:1", "Acts 2:4"]);
    expect(findSpokenReferences("Matthew ate with John. I spoke to Mark for a while.")).toEqual([]);
  });

  it("cues the matching slide within the song arrangement", () => {
    const slides = songToPresentationSlides({
      id: "song", title: "Amazing Grace", arrangement: ["a", "b"], createdAt: "", updatedAt: "",
      sections: [
        { id: "a", type: "verse", label: "Verse 1", body: "Amazing grace, how sweet the sound" },
        { id: "b", type: "verse", label: "Verse 2", body: "Through many dangers, toils and snares" },
      ],
    });
    expect(matchLyricSlide("we sang through many dangers toils and snares today", slides)?.index).toBe(1);
    expect(matchLyricSlide("sweet the sound", slides)).toBeUndefined();
    const yoruba = [{ ...slides[0], text: "Olúwa ni olùṣọ́ àgùntàn mi" }];
    expect(matchLyricSlide("oluwa ni oluso aguntan mi", yoruba)?.index).toBe(0);
    expect(recentLyricPhrase("我们一起唱歌赞美主", 9, 4)).toBeTruthy();
  });

  it("reads imported edition text through BibleProvider and never fills missing verses from another version", async () => {
    const bible = new WebBibleProvider();
    const edition = {
      translation: { id: "TEST", name: "Operator test edition", language: "en", attribution: "Test data" },
      books: { JHN: { "3": [{ verse: 16, text: "Fixture only" }] } },
    };
    bible.importEdition(edition);
    expect((await bible.getPassage("John", 3, 16, undefined, "TEST")).verses[0].text).toBe("Fixture only");
    await expect(bible.getPassage("John", 3, 16, 17, "TEST")).rejects.toThrow("unavailable");
    expect(() => bible.importEdition({ ...edition, translation: { ...edition.translation, id: "KJV" } })).toThrow("bundled");
  });
});
