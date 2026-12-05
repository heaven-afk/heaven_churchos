import type { Song, LyricSection, LyricSectionType } from "@/types/content.types";

const sectionTypes = new Set<LyricSectionType>([
  "verse", "chorus", "bridge", "intro", "outro", "pre-chorus", "interlude", "tag", "custom",
]);

function record(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("Invalid song bank entry.");
  return value as Record<string, unknown>;
}

function field(value: unknown, max: number) {
  if (typeof value !== "string" || !value.trim() || value.length > max) throw new Error("Check the song bank’s titles, IDs and lyric fields.");
  return value;
}

export function exportSongBank(songs: Song[]) {
  return JSON.stringify({ format: "song-bank", version: 1, songs }, null, 2);
}

export function parseSongBank(value: unknown): Song[] {
  const bank = record(value);
  if (bank.format !== "song-bank" || bank.version !== 1 || !Array.isArray(bank.songs) || bank.songs.length > 500)
    throw new Error("Choose a version 1 song bank with up to 500 songs.");
  const now = new Date().toISOString();
  const seen = new Set<string>();
  return bank.songs.map((raw: unknown): Song => {
    const song = record(raw);
    const id = field(song.id, 120);
    if (seen.has(id)) throw new Error("The bank contains duplicate song IDs.");
    seen.add(id);
    if (!Array.isArray(song.sections) || !song.sections.length || song.sections.length > 100)
      throw new Error("Every song needs between 1 and 100 lyric sections.");
    const sections: LyricSection[] = song.sections.map((value: unknown, order) => {
      const section = record(value);
      const type = field(section.type, 20) as LyricSectionType;
      if (!sectionTypes.has(type)) throw new Error("Unknown song section type.");
      const body = typeof section.body === "string" && section.body.length <= 16000 ? section.body : field(section.body, 16000);
      const slides = Array.isArray(section.slides) ? section.slides.map((slide: unknown) => field(slide, 4000)) : undefined;
      return { id: field(section.id, 120), type, label: field(section.label, 160), body, slides, order };
    });
    const ids = new Set(sections.map((section) => section.id));
    if (ids.size !== sections.length || !Array.isArray(song.arrangement) || song.arrangement.length > 500 ||
        !song.arrangement.every((entry) => typeof entry === "string" && ids.has(entry)))
      throw new Error("A song arrangement refers to missing or duplicate sections.");
    const optional = (key: string) => typeof song[key] === "string" ? (song[key] as string).slice(0, 160) : undefined;
    return {
      id, title: field(song.title, 160), artist: optional("artist"), author: optional("author"),
      ccliNumber: optional("ccliNumber"), sections, arrangement: song.arrangement,
      createdAt: optional("createdAt") ?? now, updatedAt: optional("updatedAt") ?? now,
    };
  });
}
