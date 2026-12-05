"use client";

import { useEffect, useRef } from "react";

export function LiveCaption({ active, status, text, interim, onToggle }: {
  active: boolean; status: string; text: string; interim?: string; onToggle: () => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const element = box.current;
    if (element && active) element.scrollTop = element.scrollHeight;
  }, [text, interim, active]);

  return <section className="listening-card">
    <div className="caption-toolbar">
      <div>
        <h3>Live captions</h3>
        <p className="resource-description" role="status">{status}</p>
      </div>
      <button type="button" className="caption-mic" aria-pressed={active}
        aria-label={active ? "Stop listening" : "Start listening"} title={active ? "Stop listening" : "Start listening"} onClick={onToggle}>
        {active ? <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="7" y="7" width="10" height="10" rx="1" fill="currentColor" /></svg> :
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
            <rect x="9" y="3" width="6" height="12" rx="3" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3m-3 0h6" />
          </svg>}
      </button>
    </div>
    <div className="caption-box" ref={box} tabIndex={0} aria-label="Live transcript">
      {text || (!interim && <span>Words appear here when the microphone is listening.</span>)}
      {interim && <span>{text ? "\n" : ""}{interim}</span>}
    </div>
  </section>;
}
