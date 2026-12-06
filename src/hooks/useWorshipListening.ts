"use client";

import { useEffect, useRef, useState } from "react";
import type { SongTranscription } from "@/types/listening.types";

const CLIP_MS = 4_000;
const FORMATS = ["audio/webm;codecs=opus", "audio/ogg;codecs=opus", "audio/mp4"];

export function useWorshipListening(onCaption: (transcription: SongTranscription) => void) {
  const [status, setStatus] = useState("Microphone off");
  const [active, setActive] = useState(false);
  const session = useRef<AbortController | null>(null);
  const callback = useRef(onCaption);
  useEffect(() => { callback.current = onCaption; }, [onCaption]);
  useEffect(() => () => session.current?.abort(), []);

  async function start() {
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setStatus("Listening requires microphone access on HTTPS or localhost. You can enter lyrics below.");
      return;
    }
    const mimeType = FORMATS.find((type) => MediaRecorder.isTypeSupported(type));
    if (!mimeType) {
      setStatus("This browser cannot record a supported audio format.");
      return;
    }

    const controller = new AbortController();
    const { signal } = controller;
    session.current = controller;
    setActive(true);
    setStatus("Starting microphone…");
    function finish(message: string) {
      if (signal.aborted) return;
      controller.abort();
      session.current = null;
      setActive(false);
      setStatus(message);
    }

    try {
      const availability = await fetch("/api/worship-transcription", { signal });
      const setting: { enabled: boolean } | null = availability.ok ? await availability.json() : null;
      if (!setting?.enabled) {
        finish("Automatic listening needs a connected transcription service. You can enter lyrics below.");
        return;
      }

      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const release = () => stream.getTracks().forEach((track) => track.stop());
      if (signal.aborted) {
        release();
        return;
      }
      signal.addEventListener("abort", release, { once: true });
      stream.getAudioTracks().forEach((track) => track.addEventListener("ended", () => finish("Microphone disconnected."), { once: true }));

      // Avoid asking the transcription model to guess at silent clips.
      let heardSignal = false;
      let meter: AudioContext | undefined;
      if (typeof AudioContext !== "undefined") {
        meter = new AudioContext();
        const analyser = meter.createAnalyser();
        meter.createMediaStreamSource(stream).connect(analyser);
        const samples = new Float32Array(analyser.fftSize);
        const interval = setInterval(() => {
          if (heardSignal || meter?.state !== "running") return;
          analyser.getFloatTimeDomainData(samples);
          heardSignal = samples.some((sample) => Math.abs(sample) >= 0.012);
        }, 70);
        signal.addEventListener("abort", () => {
          clearInterval(interval);
          void meter?.close().catch(() => {});
        }, { once: true });
        void meter.resume().catch(() => {});
      }

      let pending: Blob | null = null;
      let busy = false;
      let failures = 0;
      let retryTimer: ReturnType<typeof setTimeout> | undefined;
      signal.addEventListener("abort", () => clearTimeout(retryTimer), { once: true });

      function recover(rateLimited = false) {
        if (signal.aborted) return;
        if (++failures > 2) {
          finish(rateLimited ? "Transcription quota reached. Wait a moment, then start again."
            : "Transcription is unreachable. Check the connection, then start again.");
          return;
        }
        setStatus(rateLimited ? "Transcription is busy. Waiting to retry…" : "Connection interrupted. Reconnecting…");
        retryTimer = setTimeout(() => {
          retryTimer = undefined;
          void transcribe();
        }, rateLimited ? 8000 : 2000 * failures);
      }

      async function transcribe() {
        if (signal.aborted || busy || retryTimer || !pending) return;
        const clip = pending;
        pending = null;
        busy = true;
        try {
          const response = await fetch("/api/worship-transcription", {
            method: "POST", body: clip, signal,
          });
          if (!response.ok) {
            if (response.status === 429 || response.status >= 500) recover(response.status === 429);
            else if (response.status === 403) finish("Microphone transcription is unavailable for this session. Reopen the operator workspace.");
            else finish("The microphone clip could not be processed. Check your browser and try again.");
            return;
          }
          const result: SongTranscription = await response.json();
          if (!signal.aborted) {
            failures = 0;
            setStatus("Listening · language detected automatically");
            if (result.caption || result.transcript) callback.current(result);
          }
        } catch {
          recover();
        } finally {
          busy = false;
          void transcribe();
        }
      }

      const recorder = new MediaRecorder(stream, { mimeType, audioBitsPerSecond: 48_000 });
      let timer: ReturnType<typeof setTimeout>;
      const record = () => {
        if (signal.aborted) return;
        heardSignal = false;
        recorder.start();
        timer = setTimeout(() => recorder.stop(), CLIP_MS);
      };
      recorder.addEventListener("dataavailable", ({ data }) => {
        if (signal.aborted || !data.size || (meter?.state === "running" && !heardSignal)) return;
        pending = data;
        void transcribe();
      });
      recorder.addEventListener("stop", () => {
        try {
          record();
        } catch {
          finish("Recording could not continue. Check the microphone and try again.");
        }
      });
      recorder.addEventListener("error", () => finish("The browser could not record microphone audio."));
      signal.addEventListener("abort", () => {
        clearTimeout(timer);
        if (recorder.state !== "inactive") recorder.stop();
      }, { once: true });
      record();
      setStatus("Listening · language detected automatically");
    } catch {
      finish("Could not start listening. Check your connection and microphone permission.");
    }
  }

  function toggle() {
    if (!session.current) {
      void start();
      return;
    }
    session.current.abort();
    session.current = null;
    setActive(false);
    setStatus("Microphone off");
  }

  return { active, status, toggle };
}
