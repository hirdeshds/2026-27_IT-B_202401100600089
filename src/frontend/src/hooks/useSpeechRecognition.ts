"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export interface SpeechResultItem {
  isFinal: boolean;
  transcript: string;
}

/**
 * Pure helper to process browser SpeechRecognition results from `resultIndex`
 * without duplicating previously finalized segments.
 */
export function reduceSpeechResults(
  existingFinal: string,
  results: SpeechResultItem[],
  resultIndex: number
): { finalTranscript: string; interimTranscript: string } {
  const newFinals: string[] = [];
  const interims: string[] = [];

  const start = Math.max(0, resultIndex);
  for (let i = start; i < results.length; i++) {
    const item = results[i];
    const text = (item?.transcript || "").trim();
    if (!text) continue;
    if (item.isFinal) {
      newFinals.push(text);
    } else {
      interims.push(text);
    }
  }

  let updatedFinal = existingFinal.trim();
  for (const chunk of newFinals) {
    if (!updatedFinal) {
      updatedFinal = chunk;
    } else if (!updatedFinal.endsWith(chunk)) {
      updatedFinal = `${updatedFinal} ${chunk}`;
    }
  }

  return {
    finalTranscript: updatedFinal,
    interimTranscript: interims.join(" ").trim(),
  };
}

interface BrowserSpeechRecognition {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((ev: { resultIndex: number; results: ArrayLike<{ isFinal: boolean; 0?: { transcript?: string } }> }) => void) | null;
  onerror: ((ev: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

function getSpeechRecognitionCtor(): (new () => BrowserSpeechRecognition) | null {
  if (typeof window === "undefined") return null;
  const win = window as unknown as {
    SpeechRecognition?: new () => BrowserSpeechRecognition;
    webkitSpeechRecognition?: new () => BrowserSpeechRecognition;
  };
  return win.SpeechRecognition || win.webkitSpeechRecognition || null;
}

export interface UseSpeechRecognitionOptions {
  silenceThresholdMs?: number;
  onSilenceTimeout?: () => void;
}

export function useSpeechRecognition(options?: UseSpeechRecognitionOptions) {
  const silenceThresholdMs = options?.silenceThresholdMs ?? 3000;
  const onSilenceTimeoutRef = useRef<(() => void) | undefined>(options?.onSilenceTimeout);
  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);
  const wantListeningRef = useRef(false);
  const restartCountRef = useRef(0);
  const restartTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const silenceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const startRef = useRef<() => void>(() => {});
  const finalRef = useRef("");
  const interimRef = useRef("");

  useEffect(() => {
    onSilenceTimeoutRef.current = options?.onSilenceTimeout;
  }, [options?.onSilenceTimeout]);

  const [supported] = useState<boolean>(() => getSpeechRecognitionCtor() !== null);
  const [isListening, setIsListening] = useState(false);
  const [finalTranscript, setFinalTranscript] = useState("");
  const [interimTranscript, setInterimTranscript] = useState("");
  const [error, setError] = useState<string | null>(null);

  const clearRestartTimer = useCallback(() => {
    if (restartTimerRef.current) {
      clearTimeout(restartTimerRef.current);
      restartTimerRef.current = null;
    }
  }, []);

  const clearSilenceTimer = useCallback(() => {
    if (silenceTimerRef.current) {
      clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = null;
    }
  }, []);

  const stop = useCallback(() => {
    wantListeningRef.current = false;
    clearRestartTimer();
    clearSilenceTimer();
    const rec = recognitionRef.current;
    recognitionRef.current = null;
    if (rec) {
      try {
        rec.onresult = null;
        rec.onerror = null;
        rec.onend = null;
        rec.stop();
      } catch {
        // Ignore stop errors
      }
    }
    interimRef.current = "";
    setIsListening(false);
    setInterimTranscript("");
  }, [clearRestartTimer, clearSilenceTimer]);

  const start = useCallback(() => {
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      setError("Speech recognition is unavailable in this browser. Type your answer below.");
      return;
    }
    if (recognitionRef.current) return;

    wantListeningRef.current = true;
    setError(null);

    try {
      const rec = new Ctor();
      rec.continuous = true;
      rec.interimResults = true;
      rec.lang = "en-US";

      rec.onresult = (ev) => {
        restartCountRef.current = 0;
        const items: SpeechResultItem[] = [];
        for (let i = 0; i < ev.results.length; i++) {
          const r = ev.results[i];
          items.push({
            isFinal: Boolean(r?.isFinal),
            transcript: r?.[0]?.transcript || "",
          });
        }
        const reduced = reduceSpeechResults(finalRef.current, items, ev.resultIndex || 0);
        finalRef.current = reduced.finalTranscript;
        interimRef.current = reduced.interimTranscript;
        setFinalTranscript(reduced.finalTranscript);
        setInterimTranscript(reduced.interimTranscript);

        clearSilenceTimer();
        if (
          onSilenceTimeoutRef.current &&
          reduced.finalTranscript.trim().length > 0 &&
          !reduced.interimTranscript
        ) {
          silenceTimerRef.current = setTimeout(() => {
            if (
              wantListeningRef.current &&
              finalRef.current.trim().length > 0 &&
              !interimRef.current.trim()
            ) {
              onSilenceTimeoutRef.current?.();
            }
          }, silenceThresholdMs);
        }
      };

      rec.onerror = (ev) => {
        const code = ev?.error || "";
        if (code === "not-allowed" || code === "service-not-allowed") {
          wantListeningRef.current = false;
          setError("Microphone permission denied for speech recognition. Type your answer below.");
        } else if (code === "audio-capture") {
          if (restartCountRef.current >= 2) {
            wantListeningRef.current = false;
            setError("Microphone is busy or unavailable for speech recognition. Check Windows mic settings, click Retry Mic, or type your answer below.");
          }
        } else if (code === "network") {
          setError("Speech recognition network error. You can continue typing your answer.");
        } else if (code === "no-speech") {
          // Non-fatal silence timeout; handled cleanly on end
        }
      };

      rec.onend = () => {
        recognitionRef.current = null;
        setIsListening(false);
        setInterimTranscript("");

        if (wantListeningRef.current && restartCountRef.current < 5) {
          restartCountRef.current += 1;
          clearRestartTimer();
          restartTimerRef.current = setTimeout(() => {
            if (wantListeningRef.current) {
              startRef.current();
            }
          }, 300 * restartCountRef.current);
        }
      };

      rec.start();
      recognitionRef.current = rec;
      setIsListening(true);
    } catch {
      recognitionRef.current = null;
      setIsListening(false);
      setError("Could not start speech recognition. Type your answer below.");
    }
  }, [clearRestartTimer, clearSilenceTimer, silenceThresholdMs]);

  const resetTranscript = useCallback(() => {
    clearSilenceTimer();
    finalRef.current = "";
    interimRef.current = "";
    setFinalTranscript("");
    setInterimTranscript("");
  }, [clearSilenceTimer]);

  const setTranscriptManually = useCallback((value: string) => {
    finalRef.current = value;
    setFinalTranscript(value);
  }, []);

  const getCombinedTranscript = useCallback(() => {
    const f = finalRef.current.trim();
    const i = interimRef.current.trim();
    if (f && i) return `${f} ${i}`;
    return f || i;
  }, []);

  useEffect(() => {
    return () => {
      stop();
    };
  }, [stop]);

  useEffect(() => {
    startRef.current = start;
  }, [start]);

  return {
    supported,
    isListening,
    finalTranscript,
    interimTranscript,
    error,
    start,
    stop,
    resetTranscript,
    setTranscriptManually,
    getCombinedTranscript,
  };
}
