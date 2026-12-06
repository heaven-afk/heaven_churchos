"use client";

import { useState } from "react";
import { useSongStore } from "@/store/song.store";
import { useServiceStore, selectActiveItems } from "@/store/service.store";
import { usePresentationStore } from "@/store/presentation.store";
import { dispatch } from "@/actions/presentation.actions";
import { songToPresentationSlides, createSongServiceItem } from "@/lib/lyrics/lyric.service";
import type { Song } from "@/types/content.types";
import { SongEditorModal } from "./SongEditorModal";
import { exportSongBank, parseSongBank } from "@/lib/lyrics/song-bank";
import { NIGERIAN_WORSHIP_SONGS } from "@/config/nigerian-worship";

export function SongLibraryPanel() {
  const songs = useSongStore((state) => state.songs);
  const selectedSongId = useSongStore((state) => state.selectedSongId);
  const selectSong = useSongStore((state) => state.selectSong);
  const query = useSongStore((state) => state.searchQuery);
  const setQuery = useSongStore((state) => state.setSearchQuery);
  const createSong = useSongStore((state) => state.createSong);
  const updateSong = useSongStore((state) => state.updateSong);
  const deleteSong = useSongStore((state) => state.deleteSong);
  const importSongs = useSongStore((state) => state.importSongs);
  const addItem = useServiceStore((state) => state.addItem);
  const items = useServiceStore(selectActiveItems);
  const frozen = usePresentationStore((state) => state.status === "frozen");
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingSong, setEditingSong] = useState<Song | null>(null);
  const [openLyricsImport, setOpenLyricsImport] = useState(false);
  const [songPreset, setSongPreset] = useState<Pick<Song, "title" | "artist"> | null>(null);
  const [bankStatus, setBankStatus] = useState("");

  const search = query.trim().toLowerCase();
  const filtered = songs.filter((song) => [song.title, song.artist, song.author, song.ccliNumber, ...song.sections.map((section) => section.body)]
    .some((value) => value?.toLowerCase().includes(search)));
  const selected = filtered.find((song) => song.id === selectedSongId) ?? filtered[0];

  function showSong(song: Song, live = false, sectionId?: string) {
    const slides = songToPresentationSlides(song);
    const slide = sectionId
      ? slides.find((entry) => entry.id.startsWith(`slide-${song.id}-${sectionId}-`))
      : slides[0];
    if (!slide || (live && frozen)) return;
    dispatch({ type: "SET_SLIDES", slides });
    dispatch({ type: "SET_PREVIEW", slide });
    if (live) dispatch({ type: "SEND_LIVE" });
  }

  function openEditor(song: Song | null, importLyrics = false, preset: Pick<Song, "title" | "artist"> | null = null) {
    setEditingSong(song);
    setOpenLyricsImport(importLyrics);
    setSongPreset(preset);
    setEditorOpen(true);
  }

  async function addStarterPack(path: string, label: string) {
    try {
      const response = await fetch(path);
      if (!response.ok) throw new Error("Song pack unavailable");
      const pack = parseSongBank(await response.json());
      const added = importSongs(pack);
      setBankStatus(added ? `Added ${added} ${label}.` : `The ${label} are already in your library.`);
    } catch {
      setBankStatus(`Could not load ${label}.`);
    }
  }

  return (
    <div className="resource-panel">
      <div className="song-library-heading">
        <h2 className="resource-title">Songs</h2>
        <button id="btn-new-song" className="operator-button" onClick={() => openEditor(null)}>New song</button>
      </div>
      <button className="operator-chip self-start" onClick={() => openEditor(null, true)}>Import lyrics</button>
      <input id="song-search" className="operator-input" aria-label="Search songs" placeholder="Search title or lyrics" value={query} onChange={(event) => setQuery(event.target.value)} />
      <details className="operator-disclosure">
        <summary>Song bank</summary>
        <div className="grid gap-2">
          <label className="field-label" htmlFor="song-bank-import">Import song bank</label>
          <input id="song-bank-import" className="operator-input" type="file" accept=".json,application/json" onChange={async (event) => {
            const file = event.target.files?.[0];
            event.target.value = "";
            if (!file) return;
            try {
              if (file.size > 4_000_000) throw new Error("Choose a song bank under 4 MB.");
              const bank = parseSongBank(JSON.parse(await file.text()));
              const added = importSongs(bank);
              setBankStatus(`Imported ${added} of ${bank.length} songs. Existing song IDs were kept.`);
            } catch (error) {
              setBankStatus(error instanceof Error ? error.message : "Could not import the song bank.");
            }
          }} />
          <button type="button" className="operator-button" onClick={() => {
            const url = URL.createObjectURL(new Blob([exportSongBank(songs)], { type: "application/json" }));
            const link = document.createElement("a");
            link.href = url;
            link.download = "song-bank.json";
            link.click();
            setTimeout(() => URL.revokeObjectURL(url), 1000);
          }}>Export song bank</button>
          <button type="button" className="operator-button"
            onClick={() => void addStarterPack("/song-banks/starter-hymns.json", "starter hymns")}>Add starter hymns</button>
          <button type="button" className="operator-button"
            onClick={() => void addStarterPack("/song-banks/nigerian-yoruba.json", "Nigerian songs")}>Add Nigerian songs</button>
          <p className="resource-description" role="status">{bankStatus}</p>
        </div>
      </details>
      <details className="operator-disclosure">
        <summary>Popular Nigerian worship</summary>
        <p className="resource-description">Choose a title, then import lyrics you have permission to use.</p>
        <div className="song-picker" aria-label="Nigerian worship titles">
          {NIGERIAN_WORSHIP_SONGS.map((song) => (
            <button type="button" key={song.title} onClick={() => openEditor(null, true, song)}>
              <strong>{song.title}</strong>
              <span>{song.artist}</span>
            </button>
          ))}
        </div>
      </details>
      <div className="song-picker" aria-label="Songs">
        {filtered.map((song) => (
          <button key={song.id} aria-pressed={selected?.id === song.id} onClick={() => selectSong(song.id)}>
            <strong>{song.title}</strong>
            {song.artist && <span>{song.artist}</span>}
          </button>
        ))}
        {!selected && <p className="resource-description">No songs found.</p>}
      </div>
      {selected && <>
        <div className="listening-actions">
          <button className="operator-button" onClick={() => showSong(selected)}>Preview</button>
          <button className="operator-button primary" disabled={frozen} onClick={() => showSong(selected, true)}>Go live</button>
        </div>
        <details className="operator-disclosure">
          <summary>Jump to section</summary>
          <div className="flex flex-wrap gap-2">
            {selected.sections.map((section) => (
              <button key={section.id} className="operator-chip" title={section.body.split("\n")[0]}
                onClick={() => showSong(selected, false, section.id)}
                onDoubleClick={() => showSong(selected, true, section.id)}>{section.label}</button>
            ))}
          </div>
        </details>
        <details className="operator-disclosure">
          <summary>Manage song</summary>
          <div className="flex flex-wrap gap-2">
            <button className="operator-button" onClick={() => addItem(createSongServiceItem(selected, items.length))}>Add to service</button>
            <button className="operator-button" onClick={() => openEditor(selected)}>Edit</button>
            <button className="operator-button" onClick={() => {
              if (confirm(`Delete “${selected.title}”?`)) deleteSong(selected.id);
            }}>Delete</button>
          </div>
        </details>
      </>}
      {editorOpen && <SongEditorModal
        isOpen={editorOpen}
        openLyricsImport={openLyricsImport}
        preset={songPreset}
        song={editingSong}
        onClose={() => setEditorOpen(false)}
        onSave={(song) => {
          if (editingSong) updateSong(editingSong.id, song);
          else createSong(song);
          setEditorOpen(false);
        }}
      />}
    </div>
  );
}
