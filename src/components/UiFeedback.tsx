"use client";

import { useEffect } from "react";

type SoundKind = "type" | "click";
type Theme = "auth" | "home";

let sharedAudio: AudioContext | null = null;

function playTone(kind: SoundKind, theme: Theme) {
  if (typeof window === "undefined") return;
  const AudioContextConstructor = window.AudioContext || (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioContextConstructor) return;

  try {
    sharedAudio ??= new AudioContextConstructor();
    const context = sharedAudio;
    if (context.state === "suspended") void context.resume();

    const now = context.currentTime;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    const login = theme === "auth";
    const start = kind === "type"
      ? (login ? 880 : 610) + Math.random() * (login ? 100 : 75)
      : login ? 420 : 255;
    const end = kind === "type" ? start * 0.82 : login ? 690 : 470;
    const duration = kind === "type" ? 0.035 : 0.105;

    oscillator.type = kind === "type" ? "sine" : login ? "triangle" : "sine";
    oscillator.frequency.setValueAtTime(start, now);
    oscillator.frequency.exponentialRampToValueAtTime(Math.max(80, end), now + duration);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(kind === "type" ? 0.012 : 0.023, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    oscillator.connect(gain);
    gain.connect(context.destination);
    oscillator.start(now);
    oscillator.stop(now + duration + 0.01);
  } catch {
    // Audio is optional; never interrupt a form or button action.
  }
}

export default function UiFeedback({ theme }: { theme: Theme }) {
  useEffect(() => {
    let lastTypeAt = 0;

    const handlePointer = (event: PointerEvent) => {
      const target = event.target;
      if (!(target instanceof Element)) return;
      const control = target.closest("button, a, [role='button']");
      if (!control || control.getAttribute("aria-disabled") === "true" || (control instanceof HTMLButtonElement && control.disabled)) return;
      playTone("click", theme);
    };

    const handleKey = (event: KeyboardEvent) => {
      const target = event.target;
      if (!(target instanceof Element) || event.key.length !== 1 || event.ctrlKey || event.metaKey || event.altKey) return;
      if (!target.closest("input, textarea, [contenteditable='true']")) return;
      const now = performance.now();
      if (now - lastTypeAt < 28) return;
      lastTypeAt = now;
      playTone("type", theme);
    };

    document.addEventListener("pointerdown", handlePointer, true);
    document.addEventListener("keydown", handleKey, true);
    return () => {
      document.removeEventListener("pointerdown", handlePointer, true);
      document.removeEventListener("keydown", handleKey, true);
    };
  }, [theme]);

  return null;
}
