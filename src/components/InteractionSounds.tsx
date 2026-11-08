"use client";

import { useEffect, useRef } from "react";

type SoundKind = "click" | "type";

export default function InteractionSounds() {
  const audioRef = useRef<AudioContext | null>(null);
  const enabledRef = useRef(true);

  useEffect(() => {
    enabledRef.current = window.localStorage.getItem("nexcore-sfx") !== "off";

    function play(kind: SoundKind) {
      if (!enabledRef.current) return;

      const AudioContextConstructor = window.AudioContext ||
        (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioContextConstructor) return;

      try {
        const context = audioRef.current ?? new AudioContextConstructor();
        audioRef.current = context;
        if (context.state === "suspended") void context.resume();

        const oscillator = context.createOscillator();
        const gain = context.createGain();
        const now = context.currentTime;
        const isClick = kind === "click";

        oscillator.type = isClick ? "sine" : "triangle";
        oscillator.frequency.setValueAtTime(isClick ? 1040 : 690, now);
        oscillator.frequency.exponentialRampToValueAtTime(isClick ? 760 : 520, now + (isClick ? 0.032 : 0.022));
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(isClick ? 0.018 : 0.011, now + 0.003);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + (isClick ? 0.045 : 0.028));
        oscillator.connect(gain);
        gain.connect(context.destination);
        oscillator.start(now);
        oscillator.stop(now + (isClick ? 0.048 : 0.03));
      } catch {
        // Audio is an optional enhancement; never interrupt the UI if a browser blocks it.
      }
    }

    function handleClick() {
      play("click");
    }

    function handleKeydown(event: KeyboardEvent) {
      if (event.ctrlKey || event.metaKey || event.altKey || event.key.length !== 1) return;
      const target = event.target;
      if (!(target instanceof HTMLElement)) return;
      const isTextField = target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target.isContentEditable;
      if (isTextField) play("type");
    }

    function syncSetting() {
      enabledRef.current = window.localStorage.getItem("nexcore-sfx") !== "off";
    }

    document.addEventListener("click", handleClick, true);
    document.addEventListener("keydown", handleKeydown, true);
    window.addEventListener("nexcore:sfx-change", syncSetting);
    window.addEventListener("storage", syncSetting);

    return () => {
      document.removeEventListener("click", handleClick, true);
      document.removeEventListener("keydown", handleKeydown, true);
      window.removeEventListener("nexcore:sfx-change", syncSetting);
      window.removeEventListener("storage", syncSetting);
      if (audioRef.current) void audioRef.current.close();
      audioRef.current = null;
    };
  }, []);

  return null;
}
