import { readFile } from "node:fs/promises";
import { afterEach, expect, it, vi } from "vitest";
import { findLocalQuotation } from "@/lib/bible/quotation";
import { findSpokenReferences } from "@/lib/listening/matches";
import { exportSongBank, parseSongBank } from "@/lib/lyrics/song-bank";

afterEach(() => vi.unstubAllGlobals());

it("finds Genesis 1:3 from a quote without a book or verse number", async () => {
  const index = await readFile("public/bibles/quote-index.json", "utf8");
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(index)));
  await expect(findLocalQuotation("In the beginning God said let there be light")).resolves.toBe("Genesis 1:3");
  expect(findSpokenReferences("some twenty four verse thirteen")).toEqual(["Psalms 24:13"]);
});

it("round trips starter songs and rejects a bank with broken arrangements", async () => {
  const starter: unknown = JSON.parse(await readFile("public/song-banks/starter-hymns.json", "utf8"));
  const songs = parseSongBank(starter);
  expect(parseSongBank(JSON.parse(exportSongBank(songs)))).toEqual(songs);
  expect(() => parseSongBank({ format: "song-bank", version: 1, songs: [{ ...songs[0], arrangement: ["unknown"] }] })).toThrow("arrangement");
});
