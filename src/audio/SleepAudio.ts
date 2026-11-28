/**
 * Cozy sleep-to-morning melody synthesized cleanly into a stereo AudioBuffer.
 * Part 1 (0–1.25s): gentle music-box lullaby drifting down into night.
 * Part 2 (1.42–3.1s): warm rising sunrise arpeggio resolving to an F-major chord.
 */

export const SLEEP_MELODY_SECONDS = 3.15;

interface Note {
  readonly start: number;
  readonly duration: number;
  readonly hz: number;
  readonly gain: number;
  readonly pan: number;
  readonly timbre: "bell" | "pad";
}

const NOTES: readonly Note[] = [
  // Lullaby phrase (F major, descending gently into rest)
  { start: 0.04, duration: 0.95, hz: 174.61, gain: 0.13, pan: -0.18, timbre: "pad" }, // F3
  { start: 0.04, duration: 0.62, hz: 440.0, gain: 0.21, pan: -0.25, timbre: "bell" }, // A4
  { start: 0.32, duration: 0.62, hz: 392.0, gain: 0.19, pan: -0.08, timbre: "bell" }, // G4
  { start: 0.6, duration: 0.68, hz: 349.23, gain: 0.19, pan: 0.08, timbre: "bell" }, // F4
  { start: 0.88, duration: 0.95, hz: 220.0, gain: 0.12, pan: 0.18, timbre: "pad" }, // A3
  { start: 0.88, duration: 0.82, hz: 261.63, gain: 0.18, pan: 0.22, timbre: "bell" }, // C4

  // Morning awakening phrase (rising pentatonic chime + warm Fmaj9 bloom)
  { start: 1.44, duration: 0.58, hz: 523.25, gain: 0.2, pan: -0.28, timbre: "bell" }, // C5
  { start: 1.66, duration: 0.58, hz: 587.33, gain: 0.2, pan: -0.1, timbre: "bell" }, // D5
  { start: 1.88, duration: 0.72, hz: 698.46, gain: 0.22, pan: 0.1, timbre: "bell" }, // F5
  { start: 2.1, duration: 0.95, hz: 880.0, gain: 0.22, pan: 0.28, timbre: "bell" }, // A5

  // Sunrise chord bloom
  { start: 1.88, duration: 1.22, hz: 174.61, gain: 0.13, pan: -0.2, timbre: "pad" }, // F3
  { start: 1.88, duration: 1.22, hz: 261.63, gain: 0.11, pan: -0.06, timbre: "pad" }, // C4
  { start: 1.94, duration: 1.16, hz: 349.23, gain: 0.1, pan: 0.08, timbre: "pad" }, // F4
  { start: 2.0, duration: 1.1, hz: 440.0, gain: 0.1, pan: 0.2, timbre: "pad" }, // A4
];

function cosineRamp(t: number, width: number): number {
  return t < width ? 0.5 - 0.5 * Math.cos((Math.PI * t) / width) : 1;
}

function timbreSample(timbre: Note["timbre"], omega: number, t: number): number {
  if (timbre === "bell") {
    return (
      Math.sin(omega) +
      0.24 * Math.sin(omega * 2) * Math.exp(-t * 6.5) +
      0.09 * Math.sin(omega * 3) * Math.exp(-t * 11)
    );
  }
  return Math.sin(omega) + 0.18 * Math.sin(omega * 2) + 0.06 * Math.sin(omega * 3);
}

function mixNote(left: Float32Array, right: Float32Array, note: Note, sampleRate: number): void {
  const first = Math.floor(note.start * sampleRate);
  const count = Math.min(left.length - first, Math.floor(note.duration * sampleRate));
  if (count <= 0) return;
  const angle = ((note.pan + 1) * Math.PI) / 4;
  const gainL = Math.cos(angle);
  const gainR = Math.sin(angle);
  const attack = note.timbre === "bell" ? 0.014 : 0.12;
  const release = note.timbre === "bell" ? 0.12 : 0.3;

  for (let i = 0; i < count; i++) {
    const t = i / sampleRate;
    const env = cosineRamp(t, attack) * cosineRamp(note.duration - t, release);
    const decay =
      note.timbre === "bell" ? Math.exp(-t * 3.1) : Math.exp(-Math.max(0, t - attack) * 1.35);
    const sample =
      note.gain * env * decay * timbreSample(note.timbre, 2 * Math.PI * note.hz * t, t);
    const idx = first + i;
    left[idx] = (left[idx] ?? 0) + sample * gainL;
    right[idx] = (right[idx] ?? 0) + sample * gainR;
  }
}

function normalizePeak(left: Float32Array, right: Float32Array, maxAmplitude: number): void {
  let peak = 0;
  for (let i = 0; i < left.length; i++) {
    peak = Math.max(peak, Math.abs(left[i] ?? 0), Math.abs(right[i] ?? 0));
  }
  if (peak <= maxAmplitude) return;
  const scale = maxAmplitude / peak;
  for (let i = 0; i < left.length; i++) {
    left[i] = (left[i] ?? 0) * scale;
    right[i] = (right[i] ?? 0) * scale;
  }
}

/** Synthesize the stereo sleep melody samples for a given sample rate. */
export function renderSleepMelody(sampleRate: number): [Float32Array, Float32Array] {
  const length = Math.max(1, Math.floor(sampleRate * SLEEP_MELODY_SECONDS));
  const left = new Float32Array(length);
  const right = new Float32Array(length);
  for (const note of NOTES) mixNote(left, right, note, sampleRate);
  normalizePeak(left, right, 0.72);
  return [left, right];
}

/** Play the sleep-to-morning melody through the game's effects bus. Returns a stop callback. */
export function playSleepMelody(output: AudioNode): () => void {
  const { context } = output;
  const [left, right] = renderSleepMelody(context.sampleRate);
  const buffer = context.createBuffer(2, left.length, context.sampleRate);
  buffer.getChannelData(0).set(left);
  buffer.getChannelData(1).set(right);

  const source = context.createBufferSource();
  source.buffer = buffer;
  source.connect(output);
  let stopped = false;
  source.onended = () => {
    stopped = true;
    source.disconnect();
  };
  source.start();

  return () => {
    if (stopped) return;
    stopped = true;
    try {
      source.stop();
    } catch {
      // Already ended.
    }
    source.disconnect();
  };
}
