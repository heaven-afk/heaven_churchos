"use client";

import { useKeyboard } from "@/hooks/useKeyboard";
import { useEffect, useState } from "react";
import { useSongStore } from "@/store/song.store";
import { useAuthStore } from "@/store/auth.store";
import { useServiceStore } from "@/store/service.store";
import { useUIStore } from "@/store/ui.store";
import type { ProgramPictureInPicture } from "@/types/listening.types";
import { ServicePanel } from "./ServicePanel";
import { ControlPanel } from "./ControlPanel";
import { TopBar } from "./TopBar";

/**
 * OperatorShell — the root layout for the operator workstation.
 *
 * Layout:
 * ┌─────────────────────────────────────────────┐
 * │ TopBar                                      │
 * ├─────────────┬────────────────┬──────────────┤
 * │ ServicePanel│   children     │ ControlPanel │
 * │  (left)     │   (centre)     │  (right)     │
 * ├─────────────┴────────────────┴──────────────┤
 * │ OutputMonitor (bottom strip)                │
 * └─────────────────────────────────────────────┘
 *
 * EmergencyControls are embedded in the TopBar so they're always visible.
 */
export function OperatorShell({ children }: { children: React.ReactNode }) {
  const tab = useUIStore((state) => state.controlPanelTab);
  const setTab = useUIStore((state) => state.setControlPanelTab);
  const mode = tab === "preacher" || tab === "worship" ? tab : "studio";
  const [pictureError, setPictureError] = useState("");
  // Register global keyboard handler once at the shell level
  useKeyboard();
  useEffect(() => {
    void useSongStore.persist.rehydrate();
  }, []);
  useEffect(() => {
    let cancelled = false;
    const restore = async () => {
      await useAuthStore.getState().initAuth();
      const organization = useAuthStore.getState().organization;
      if (!cancelled && organization)
        await useServiceStore.getState().loadServices(organization.id);
    };
    void restore();
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div
      className="operator-shell flex h-dvh flex-col overflow-hidden"
      style={{ background: "var(--color-bg-base)" }}
    >
      <TopBar />
      <nav className="studio-mode-bar" aria-label="Workstation mode">
        <div className="studio-mode-switch">
          <button id="mode-studio" type="button" aria-pressed={mode === "studio"} onClick={() => setTab("songs")}>Studio</button>
          <button id="mode-preacher" type="button" aria-pressed={mode === "preacher"} onClick={() => setTab("preacher")}>Preacher’s Mode</button>
          <button id="mode-worship" type="button" aria-pressed={mode === "worship"} onClick={() => setTab("worship")}>Worship Cue</button>
        </div>
        <a className="operator-chip studio-popout" href="/presentation?target=congregation" target="program-monitor"
          onClick={async (event) => {
            const picture = (window as Window & { documentPictureInPicture?: ProgramPictureInPicture }).documentPictureInPicture;
            const url = event.currentTarget.href;
            setPictureError("");
            if (!picture || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
            event.preventDefault();
            if (picture.window) return picture.window.focus();
            try {
              const output = await picture.requestWindow({ width: 480, height: 270 });
              const frame = output.document.createElement("iframe");
              frame.src = url;
              frame.title = "Live program";
              frame.style.cssText = "display:block;width:100vw;height:100vh;border:0";
              output.document.title = "Live program";
              output.document.body.style.margin = "0";
              output.document.body.append(frame);
            } catch {
              setPictureError("Picture-in-picture could not open. Open the program in a new tab.");
            }
          }}>Picture-in-picture ↗</a>
        {pictureError && <span className="resource-description" role="status">{pictureError}{" "}
          <a href="/presentation?target=congregation" target="_blank" rel="noreferrer">Open program ↗</a>
        </span>}
      </nav>

      <div className="operator-workspace flex flex-1 overflow-hidden">
        <ServicePanel />
        <main
          className="min-w-0 flex-1 overflow-hidden"
          role="main"
          aria-label="Presentation preview"
        >
          {children}
        </main>
        <ControlPanel />
      </div>

    </div>
  );
}
