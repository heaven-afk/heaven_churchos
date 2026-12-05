"use client";

import { useEffect, useRef, useState } from "react";
import type { ListeningRecognition, RecognitionConstructor, SpeechResultEvent } from "@/types/listening.types";

export function useServiceListening(onPhrase: (phrase: string) => void) {
  const [status, setStatus] = useState("Microphone off");
  const [active, setActive] = useState(false);
  const [interim, setInterim] = useState("");
  const session = useRef<ListeningRecognition | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const callback = useRef(onPhrase);
  useEffect(() => { callback.current = onPhrase; }, [onPhrase]);

  function stop() {
    clearTimeout(timer.current);
    const recognition = session.current;
    session.current = null;
    recognition?.abort();
  }

  useEffect(() => stop, []);

  function start() {
    stop();
    const browser = window as Window & {
      SpeechRecognition?: RecognitionConstructor;
      webkitSpeechRecognition?: RecognitionConstructor;
    };
    const Recognition = browser.SpeechRecognition ?? browser.webkitSpeechRecognition;
    if (!Recognition || !window.isSecureContext) {
      setStatus("Microphone recognition needs a supported browser on HTTPS or localhost. You can type below.");
      return;
    }
    const recognition = new Recognition();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = "en-NG";
    session.current = recognition;
    const connect = () => {
      if (session.current !== recognition) return;
      try {
        recognition.start();
      } catch {
        stop();
        setActive(false);
        setStatus("Could not start listening. Check the browser microphone and try again.");
      }
    };
    recognition.addEventListener("start", () => {
      if (session.current === recognition) setStatus("Listening");
    });
    recognition.addEventListener("result", (event) => {
      if (session.current !== recognition) return;
      const { resultIndex, results } = event as SpeechResultEvent;
      const partial = [];
      for (let index = resultIndex; index < results.length; index++) {
        const result = results[index];
        const phrase = result[0]?.transcript.trim();
        if (!phrase) continue;
        if (result.isFinal) callback.current(phrase);
        else partial.push(phrase);
      }
      setInterim(partial.join(" "));
    });
    recognition.addEventListener("error", (event) => {
      if (session.current !== recognition) return;
      const { error } = event as Event & { error?: string };
      if (error === "no-speech") return;
      stop();
      setActive(false);
      setStatus(`Listening stopped${error ? ` (${error})` : ""}. Check microphone access or type below.`);
    });
    recognition.addEventListener("end", () => {
      if (session.current !== recognition) return;
      setInterim("");
      setStatus("Reconnecting microphone…");
      timer.current = setTimeout(connect, 400);
    });
    setActive(true);
    setStatus("Starting microphone…");
    connect();
  }

  function toggle() {
    if (!session.current) return start();
    stop();
    setActive(false);
    setInterim("");
    setStatus("Microphone off");
  }

  return { active, status, interim, toggle };
}
