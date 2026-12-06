import type { BibleVerse } from "@/types/bible.types";

/** Interpret YouVersion's verse markers in an inert template. Never render provider HTML. */
export function readYouVersionVerses(html: string, book: string, chapter: number): BibleVerse[] {
  const template = document.createElement("template");
  template.innerHTML = html;
  const lines = new Map<number, string[]>();
  let current: string[] | undefined;
  let lastVerse = 0;

  function visit(node: Node) {
    if (node.nodeType === Node.TEXT_NODE) {
      if (current) current.push(node.textContent ?? "");
      return;
    }
    if (node instanceof Element) {
      if (node.matches("script, style, .yv-vlbl")) return;
      if (node.matches(".yv-v[v]")) {
        const match = node.getAttribute("v")?.match(/^(\d+)(?:[a-z]|-\d+)?$/i);
        const verse = match ? Number(match[1]) : 0;
        if (verse >= lastVerse && verse > 0 && verse <= 200) {
          current = lines.get(verse) ?? [];
          lines.set(verse, current);
          lastVerse = verse;
        } else {
          current = undefined;
        }
      }
      if (node.matches("div, p, br")) current?.push(" ");
    }
    node.childNodes.forEach(visit);
    if (node instanceof Element && node.matches("div, p")) current?.push(" ");
  }

  visit(template.content);
  return [...lines].flatMap(([verse, fragments]) => {
    const text = fragments.join("").replace(/\s+/g, " ").trim();
    return text ? [{ book, chapter, verse, text }] : [];
  });
}
