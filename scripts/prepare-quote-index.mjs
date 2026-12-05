import { readFileSync, writeFileSync } from "node:fs";

const books = JSON.parse(readFileSync("src/data/bible/books.json", "utf8"));
const rows = books.flatMap(({ id, name }) => {
  const chapters = JSON.parse(readFileSync(`public/bibles/KJV/${id}.json`, "utf8"));
  return Object.values(chapters).flatMap((verses) => verses.map(({ chapter, verse, text }) => [
    `${name} ${chapter}:${verse}`,
    text.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim(),
  ]));
});
writeFileSync("public/bibles/quote-index.json", JSON.stringify(rows));
