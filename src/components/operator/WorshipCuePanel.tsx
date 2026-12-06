"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useWorshipListening } from "@/hooks/useWorshipListening";
import { useSongStore } from "@/store/song.store";
import { usePresentationStore } from "@/store/presentation.store";
import { dispatch } from "@/actions/presentation.actions";
import { songToPresentationSlides, splitSectionIntoSlides } from "@/lib/lyrics/lyric.service";
import { matchLyricSlide, recentLyricPhrase } from "@/lib/listening/matches";
import type { CatalogSong } from "@/types/listening.types";
import type { PresentationSlide } from "@/types/presentation.types";
import { LiveCaption } from "./LiveCaption";

export function WorshipCuePanel() {
  const songs = useSongStore((state) => state.songs);
  const frozen = usePresentationStore((state) => state.status === "frozen");
  const [phrase, setPhrase] = useState("");
  const [captions, setCaptions] = useState("");
  const [identified, setIdentified] = useState("");
  const [online, setOnline] = useState(false);
  const [available, setAvailable] = useState(false);
  const [remote, setRemote] = useState<{ query: string; songs: CatalogSong[] } | null>(null);
  const [message, setMessage] = useState("");
  const [manualLyrics, setManualLyrics] = useState("");
  const [manualTitle, setManualTitle] = useState("");
  const previous = useRef("");
  const listener = useWorshipListening(({ caption, transcript }) => {
    if (caption) setCaptions((prior) => caption === "[Chants]" && prior.split("\n").at(-1) === caption
      ? prior : [prior, caption].filter(Boolean).join("\n").slice(-12000));
    if (!transcript) return;
    previous.current = recentLyricPhrase(`${previous.current} ${transcript}`, 14).slice(-240);
    setPhrase(previous.current);
  });
  const library = useMemo(() => songs.map((song) => ({
    song, slides: songToPresentationSlides(song),
  })), [songs]);
  const matches = useMemo(() => library.flatMap(({ song, slides }) => {
    const match = matchLyricSlide(phrase, slides);
    const title = song.title.toLowerCase();
    const titleMatched = title.length >= 4 && (phrase.toLowerCase().includes(title) || identified.toLowerCase() === title);
    return slides.length && (match || titleMatched) ? [{ song, slides, index: match?.index ?? 0, length: match?.length ?? 1 }] : [];
  }).sort((a, b) => b.length - a.length).slice(0, 3), [library, phrase, identified]);

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/worship-catalog", { signal: controller.signal })
      .then(async (response) => {
        if (response.ok) {
          const result: { enabled: boolean } = await response.json();
          setAvailable(result.enabled === true);
        }
      }).catch(() => {});
    return () => controller.abort();
  }, []);

  const searchQuery = (identified.trim() || recentLyricPhrase(phrase, 9, 4)).slice(0, 200);
  useEffect(() => {
    if (!online || !searchQuery) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setMessage("Searching online…");
      setRemote(null);
      try {
        const response = await fetch("/api/worship-catalog", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: controller.signal,
          body: JSON.stringify({ query: searchQuery }),
        });
        if (!response.ok) throw new Error("Online lyrics catalog is unavailable.");
        const results: CatalogSong[] = await response.json();
        if (controller.signal.aborted) return;
        setRemote({ query: searchQuery, songs: results });
        setMessage(results.length ? "" : "No online matches for this phrase.");
      } catch {
        if (!controller.signal.aborted) setMessage("Online lyrics catalog is unavailable.");
      }
    }, 750);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [online, searchQuery]);

  function present(slides: PresentationSlide[], index: number, live: boolean) {
    const slide = slides[index];
    if (!slide || (live && frozen)) return;
    dispatch({ type: "SET_SLIDES", slides });
    dispatch({ type: live ? "SEND_LIVE" : "SET_PREVIEW", slide });
  }

  function lyricSlides(title: string, lyrics: string, attribution: string) {
    return splitSectionIntoSlides(lyrics).map((text, index): PresentationSlide => ({
      id: `worship-${title}-${index}`,
      text,
      subtext: [title, attribution].filter(Boolean).join(" · "),
      layout: "full-screen",
      background: { id: "default-black", type: "color", name: "Black", value: "var(--color-type-black)" },
    }));
  }

  function actions(slides: PresentationSlide[], index: number) {
    return <div className="listening-actions">
      <button className="operator-button" disabled={!slides.length} onClick={() => present(slides, index, false)}>Preview</button>
      <button className="operator-button primary" disabled={frozen || !slides.length} onClick={() => present(slides, index, true)}>Go live ↗</button>
    </div>;
  }

  const manual = lyricSlides(manualTitle.trim(), manualLyrics, "");
  return (
    <div className="resource-panel">
      <div>
        <h2 className="resource-title">Song Cue</h2>
        <p className="resource-description">Match sung words to your library and cue the closest lyric slide.</p>
      </div>
      <LiveCaption active={listener.active} status={listener.status} text={captions} onToggle={() => {
        if (!listener.active) previous.current = "";
        listener.toggle();
      }} />
      <details className="operator-disclosure">
      <summary>Search by title or lyric phrase</summary>
      <label className="field-label" htmlFor="worship-phrase">Lyric phrase</label>
      <textarea id="worship-phrase" className="operator-input" rows={2} maxLength={240} value={phrase} onChange={(event) => {
        setPhrase(event.target.value);
        setRemote(null);
        setMessage("");
      }} placeholder="Type at least four consecutive words" />
      <label className="field-label" htmlFor="identified-song">Song title</label>
      <input id="identified-song" className="operator-input" value={identified} maxLength={160} onChange={(event) => setIdentified(event.target.value)} />
      </details>
      {matches.map(({ song, slides, index }) => (
        <section className="scripture-result" key={song.id}>
          <h3>{song.title}</h3>
          <p className="listening-transcript">{slides[index].text}</p>
          {actions(slides, index)}
        </section>
      ))}
      {phrase.trim() && !matches.length && <p className="resource-description">No saved lyrics match these words yet.</p>}
      <section className="listening-card">
        {available && (
          <label className="field-label flex items-center gap-2">
            <input type="checkbox" checked={online} onChange={(event) => {
              setOnline(event.target.checked);
              setRemote(null);
              setMessage("");
            }} />
            Search the connected lyrics catalog
          </label>
        )}
        {online && <p role="status" className="resource-description">{message}</p>}
        {(online && remote?.query === searchQuery ? remote.songs : []).map((song, index) => {
          const slides = lyricSlides(song.title, song.lyrics, song.attribution);
          const start = matchLyricSlide(phrase, slides)?.index ?? 0;
          return <section className="scripture-result" key={`${song.title}-${song.artist}-${index}`}>
            <h3>{song.title}</h3>
            <p className="resource-description">{song.artist} · {song.attribution}</p>
            <p className="listening-transcript">{slides[start]?.text}</p>
            {actions(slides, start)}
          </section>;
        })}
        {!available && <p className="resource-description">Online lyrics need a connected catalog. Saved songs and pasted lyrics are available here.</p>}
      </section>
      <details className="translation-note">
        <summary>Cue lyrics you have permission to display</summary>
        <label className="field-label" htmlFor="worship-title">Title and credit</label>
        <input id="worship-title" className="operator-input" maxLength={160} value={manualTitle} onChange={(event) => setManualTitle(event.target.value)} />
        <label className="field-label" htmlFor="worship-lyrics">Lyrics</label>
        <textarea id="worship-lyrics" className="operator-input" rows={5} maxLength={16000} value={manualLyrics} onChange={(event) => setManualLyrics(event.target.value)} />
        {actions(manual, 0)}
      </details>
    </div>
  );
}
