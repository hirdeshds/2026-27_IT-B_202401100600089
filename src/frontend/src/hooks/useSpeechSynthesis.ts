"use client";

import { useCallback, useEffect, useState } from "react";

export function useSpeechSynthesis() {
  const [isSpeaking, setIsSpeaking] = useState(false);

  const cancel = useCallback(() => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore
      }
    }
    setIsSpeaking(false);
  }, []);

  const speak = useCallback(
    (
      text: string,
      callbacks?: { onStart?: () => void; onEnd?: () => void }
    ) => {
      const clean = (text || "").trim();
      if (
        !clean ||
        typeof window === "undefined" ||
        !("speechSynthesis" in window)
      ) {
        setIsSpeaking(false);
        callbacks?.onEnd?.();
        return;
      }

      try {
        window.speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(clean);
        const voices = window.speechSynthesis.getVoices();
        if (voices.length > 0) {
          const preferred =
            voices.find((v) => v.lang.toLowerCase().startsWith("en")) || voices[0];
          if (preferred) utterance.voice = preferred;
        }
        utterance.rate = 1.0;
        utterance.pitch = 1.0;

        utterance.onstart = () => {
          setIsSpeaking(true);
          callbacks?.onStart?.();
        };
        utterance.onend = () => {
          setIsSpeaking(false);
          callbacks?.onEnd?.();
        };
        utterance.onerror = () => {
          setIsSpeaking(false);
          callbacks?.onEnd?.();
        };

        window.speechSynthesis.speak(utterance);
      } catch {
        setIsSpeaking(false);
        callbacks?.onEnd?.();
      }
    },
    []
  );

  useEffect(() => {
    return () => {
      cancel();
    };
  }, [cancel]);

  return {
    isSpeaking,
    speak,
    cancel,
  };
}
