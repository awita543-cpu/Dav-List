"use client";

import { readPrefs, type Prefs } from "./prefs";

export type SoundKind = "click" | "tab" | "open" | "close" | "success" | "error" | "hover" | "toggle";

let ctx: AudioContext | null = null;

function audio(): AudioContext | null {
  try {
    if (!ctx) {
      const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return null;
      ctx = new Ctor();
    }
    if (ctx.state === "suspended") void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

type Tone = { f: number; to?: number; d: number; type?: OscillatorType; at?: number; g?: number };

function play(tones: Tone[], volume: number) {
  const ac = audio();
  if (!ac) return;
  const master = ac.createGain();
  master.gain.value = Math.min(1, volume / 100) * 0.35;
  master.connect(ac.destination);
  const now = ac.currentTime;
  for (const tone of tones) {
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    const start = now + (tone.at ?? 0);
    osc.type = tone.type ?? "sine";
    osc.frequency.setValueAtTime(tone.f, start);
    if (tone.to) osc.frequency.exponentialRampToValueAtTime(tone.to, start + tone.d);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(tone.g ?? 1, start + 0.005);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + tone.d);
    osc.connect(gain);
    gain.connect(master);
    osc.start(start);
    osc.stop(start + tone.d + 0.02);
  }
}

function noise(volume: number, d: number, freq: number) {
  const ac = audio();
  if (!ac) return;
  const buffer = ac.createBuffer(1, Math.floor(ac.sampleRate * d), ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
  const src = ac.createBufferSource();
  src.buffer = buffer;
  const filter = ac.createBiquadFilter();
  filter.type = "bandpass";
  filter.frequency.value = freq;
  filter.Q.value = 6;
  const gain = ac.createGain();
  gain.gain.value = Math.min(1, volume / 100) * 0.9;
  src.connect(filter);
  filter.connect(gain);
  gain.connect(ac.destination);
  src.start();
}

const CLICKS: Record<Prefs["clickSound"], (v: number) => void> = {
  soft: (v) => play([{ f: 620, to: 380, d: 0.07 }], v),
  pop: (v) => play([{ f: 380, to: 900, d: 0.09, type: "triangle" }], v),
  retro: (v) => play([{ f: 880, d: 0.05, type: "square", g: 0.6 }, { f: 1320, d: 0.05, type: "square", g: 0.5, at: 0.05 }], v),
  wood: (v) => noise(v, 0.06, 1400),
};

export function playSound(kind: SoundKind, force = false) {
  if (typeof window === "undefined") return;
  const prefs = readPrefs();
  if (!prefs.sound && !force) return;
  const v = prefs.volume;
  if (v <= 0) return;
  switch (kind) {
    case "click":
      return CLICKS[prefs.clickSound](v);
    case "tab":
      return play([{ f: 520, to: 700, d: 0.06, type: "triangle" }], v);
    case "toggle":
      return play([{ f: 440, to: 660, d: 0.08, type: "triangle" }], v);
    case "open":
      return play([{ f: 330, to: 520, d: 0.12, type: "sine" }, { f: 520, to: 780, d: 0.12, type: "sine", at: 0.06, g: 0.7 }], v);
    case "close":
      return play([{ f: 520, to: 300, d: 0.1, type: "sine" }], v);
    case "success":
      return play([{ f: 660, d: 0.1, type: "triangle" }, { f: 880, d: 0.14, type: "triangle", at: 0.09 }], v);
    case "error":
      return play([{ f: 220, to: 140, d: 0.18, type: "sawtooth", g: 0.6 }], v);
    case "hover":
      return play([{ f: 900, d: 0.025, g: 0.25 }], v);
  }
}
