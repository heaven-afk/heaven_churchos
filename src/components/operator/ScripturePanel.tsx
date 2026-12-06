"use client";

import { useEffect, useRef, useState } from "react";
import { bibleProvider } from "@/providers/bible/web.provider";
import { parseScriptureReference } from "@/lib/bible/reference-parser";
import {
  passageToPresentationSlides,
  createScriptureServiceItem,
} from "@/lib/bible/scripture.service";
import { dispatch } from "@/actions/presentation.actions";
import { useServiceStore } from "@/store/service.store";
import type { BiblePassage, BibleTranslation } from "@/types/bible.types";
import { useServiceListening } from "@/hooks/useServiceListening";
import { findSpokenReferences } from "@/lib/listening/matches";
import { LiveCaption } from "./LiveCaption";

const QUICK_PASSAGES = ["John 3:16-18", "Psalm 23", "Romans 8:28", "Gen 1:1-5"];

export function ScripturePanel({ preacher = false }: { preacher?: boolean }) {
  const [query, setQuery] = useState(preacher ? "" : "John 3:16-18");
  const [references, setReferences] = useState<string[]>([]);
  const transcript = useRef("");
  const [captions, setCaptions] = useState("");
  const [quote, setQuote] = useState<string | null>(null);
  const [editionStatus, setEditionStatus] = useState("");
  const listener = useServiceListening((phrase) => {
    setCaptions((prior) => [prior, phrase].filter(Boolean).join("\n").slice(-12000));
    const previous = transcript.current;
    transcript.current = `${previous} ${phrase}`.slice(-360);
    const existing = new Set(findSpokenReferences(previous));
    const detected = findSpokenReferences(transcript.current).filter((ref) => !existing.has(ref));
    if (detected.length) {
      setReferences((prior) => [...new Set([...detected.reverse(), ...prior])].slice(0, 6));
    }
  });
  useEffect(() => {
    if (!preacher || !captions) return;
    let cancelled = false;
    const timer = setTimeout(() => {
      void bibleProvider.findQuotation(captions.slice(-360)).then((match) => {
        if (!cancelled && match) setQuote(match);
      }).catch(() => {});
    }, 300);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [captions, preacher]);
  const [translation, setTranslation] = useState("KJV");
  const [translations, setTranslations] = useState<BibleTranslation[]>([]);
  const [result, setResult] = useState<{ key: string; passage: BiblePassage } | null>(
    null
  );
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [retry, setRetry] = useState(0);
  const currentService = useServiceStore((s) => s.currentService);
  const setCurrentService = useServiceStore((s) => s.setCurrentService);
  const addItem = useServiceStore((s) => s.addItem);
  const key = `${translation}:${query}`;
  const passage = result?.key === key ? result.passage : null;
  const selectedTranslation = translations.find((t) => t.id === translation);
  const attributedPassage = passage && selectedTranslation && !selectedTranslation.sourceUrl
    ? { ...passage, attribution: selectedTranslation.attribution }
    : passage;

  useEffect(() => {
    void bibleProvider.getTranslations().then(setTranslations);
  }, []);
  useEffect(() => {
    let cancelled = false;
    const timer = setTimeout(async () => {
      setLoading(true);
      setError("");
      try {
        const spoken = preacher ? findSpokenReferences(query) : [];
        const parsed = parseScriptureReference(query) ??
          (spoken.length === 1 ? parseScriptureReference(spoken[0]) : null);
        if (!parsed?.isValid) {
          if (!cancelled) setResult(null);
          return;
        }
        const chapter = parsed.isFullChapter
          ? await bibleProvider.getChapter(parsed.bookId, parsed.chapter, translation)
          : null;
        const passage = chapter
          ? {
              reference: `${parsed.bookName} ${parsed.chapter}`,
              translation,
              attribution: chapter.attribution,
              verses: chapter.verses,
            }
          : await bibleProvider.getPassage(
              parsed.bookId,
              parsed.chapter,
              parsed.startVerse,
              parsed.endVerse,
              translation
            );
        if (!cancelled) setResult({ key, passage });
      } catch (cause) {
        if (!cancelled) {
          setResult(null);
          setError(
            cause instanceof Error
              ? cause.message
              : "Unable to load Scripture. Please try again."
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }, 150);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query, translation, key, retry, preacher]);

  const prepare = (live = false) => {
    if (!attributedPassage) return;
    const slides = passageToPresentationSlides(attributedPassage);
    dispatch({ type: "SET_SLIDES", slides });
    dispatch({ type: live ? "SEND_LIVE" : "SET_PREVIEW", slide: slides[0] });
  };
  const add = () => {
    if (!attributedPassage) return;
    let service = currentService;
    if (!service) {
      const now = new Date().toISOString();
      service = {
        id: crypto.randomUUID(),
        title: "Sunday Service",
        date: now.split("T")[0],
        items: [],
        organizationId: "org-default",
        isSynced: false,
        createdAt: now,
        updatedAt: now,
      };
      setCurrentService(service);
    }
    addItem(createScriptureServiceItem(attributedPassage, service.items.length));
    prepare();
  };

  return (
    <div className="resource-panel">
      <div>
        <h2 className="resource-title">{preacher ? "Preacher’s Mode" : "Find Scripture"}</h2>
        <p className="resource-description">
          {preacher ? "Listen for spoken references, then choose a passage to review." : "Search a reference, preview it, then take it live."}
        </p>
      </div>
      {preacher && (
        <>
          <LiveCaption active={listener.active} status={listener.status} text={captions} interim={listener.interim} onToggle={() => {
            transcript.current = "";
            listener.toggle();
          }} />
          <div className="flex flex-wrap gap-2" aria-label="Detected Scripture">
            {references.map((ref) => <button className="operator-chip" key={ref} onClick={() => setQuery(ref)}>{ref}</button>)}
            {quote && !references.includes(quote) && <button className="operator-chip" onClick={() => setQuery(quote)}>Possible quotation · {quote}</button>}
          </div>
        </>
      )}
      <label className="field-label" htmlFor="bible-translation">
        Bible translation
      </label>
      <select
        id="bible-translation"
        className="operator-input"
        value={translation}
        onChange={(e) => setTranslation(e.target.value)}
      >
        {translations.map((t) => (
          <option key={t.id} value={t.id}>
            {t.abbreviation} · {t.name}
          </option>
        ))}
      </select>
      <label className="field-label" htmlFor="scripture-query">
        Reference
      </label>
      <input
        id="scripture-query"
        className="operator-input"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="John 3:16–18 or Psalm 23"
        autoComplete="off"
        spellCheck={false}
      />
      <div className="flex flex-wrap gap-2">
        {QUICK_PASSAGES.map((q) => (
          <button key={q} className="operator-chip" onClick={() => setQuery(q)}>
            {q}
          </button>
        ))}
      </div>
      <div aria-live="polite" aria-busy={loading}>
        {error ? (
          <div className="operator-notice" role="alert">
            {error}{" "}
            <button className="operator-chip" onClick={() => setRetry((n) => n + 1)}>
              Retry
            </button>
          </div>
        ) : !passage ? (
          <p className="resource-description">
            {loading
              ? "Loading Scripture…"
              : "Enter a book, chapter and optional verse range."}
          </p>
        ) : null}
      </div>
      {passage && (
        <section className="scripture-result">
          <div className="flex items-start justify-between gap-2">
            <h3>{passage.reference}</h3>
            <span className="operator-chip">
              {translation} · {passage.verses.length} verses
            </span>
          </div>
          <div className="scripture-verses" lang={selectedTranslation?.language}>
            {passage.verses.map((v) => (
              <p key={v.verse}>
                <sup>{v.verse}</sup> {v.text}
              </p>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button
              id="btn-stage-scripture"
              className="operator-button"
              onClick={() => prepare()}
            >
              Preview
            </button>
            <button id="btn-add-scripture" className="operator-button" onClick={add}>
              + Add to service
            </button>
          </div>
          <button
            id="btn-live-scripture"
            className="operator-button primary"
            onClick={() => prepare(true)}
          >
            Take Scripture live ↗
          </button>
        </section>
      )}
      {selectedTranslation && (
        <p className="resource-description">
          {selectedTranslation.attribution}{" "}
          {selectedTranslation.sourceUrl && <a href={selectedTranslation.sourceUrl} target="_blank" rel="noreferrer">
            Source &amp; license ↗
          </a>}
        </p>
      )}
      <details className="translation-note">
        <summary>Load another Bible edition</summary>
        <p>
          Choose a licensed JSON edition of Amplified, The Message, NIV or another translation.
          Imported editions stay in this tab until you reload. The bundled Bibles are available locally.
        </p>
        <label className="field-label" htmlFor="bible-edition">Licensed edition file</label>
        <input id="bible-edition" className="operator-input" type="file" accept=".json,application/json"
          onChange={async (event) => {
            const file = event.target.files?.[0];
            event.target.value = "";
            if (!file) return;
            try {
              if (file.size > 20_000_000) throw new Error("Choose a Bible edition file under 20 MB.");
              const edition = bibleProvider.importEdition(JSON.parse(await file.text()));
              setTranslations(await bibleProvider.getTranslations());
              setTranslation(edition.id);
              setRetry((value) => value + 1);
              setEditionStatus(`${edition.name} loaded.`);
            } catch (cause) {
              setEditionStatus(cause instanceof Error ? cause.message : "Unable to read the edition.");
            }
          }} />
        <p role="status">{editionStatus}</p>
        <a href="/bibles/LICENSES.md" target="_blank" rel="noreferrer">
          Bible sources and permissions ↗
        </a>
      </details>
    </div>
  );
}
