import { type SkyClockView, skyAt, strikesBetween } from "../sky/Sky.js";

/** The loudest each part of the rain gets: its low roar, its body, its hiss and
 * its separate drops. */
const ROAR_VOLUME = 0.075;
const BODY_VOLUME = 0.2;
const HISS_VOLUME = 0.16;
const DROPS_VOLUME = 0.16;
/** Hailstones rattling on what they strike. */
const HAIL_VOLUME = 0.2;
const THUNDER_VOLUME = 0.34;
/** How much of rain and of thunder a roof lets through, and up to what pitch. */
const INDOOR_RAIN = 0.4;
const INDOOR_THUNDER = 0.5;
const ROOF_HERTZ = 850;
const OPEN_HERTZ = 16000;
/** Thunder follows its flash by this long at least, and this much more when far. */
const THUNDER_DELAY = 0.25;
const THUNDER_FAR_DELAY = 2.2;
/** Seconds of noise and of separate drops before each repeats. */
const BED_SECONDS = 6;
const DROPS_SECONDS = 9;
/** Drops a second in the loop of separate drops, and stones in the loop of hail. */
const DROP_RATE = 46;
const STONE_RATE = 34;

interface RainVoice {
  readonly sources: readonly AudioScheduledSourceNode[];
  readonly roar: GainNode;
  readonly body: GainNode;
  readonly hiss: GainNode;
  readonly drops: GainNode;
  readonly stones: GainNode;
  /** Everything passes through the roof, which is open outdoors. */
  readonly roof: BiquadFilterNode;
}

/**
 * Rain, hail and thunder, made from noise: there are no recordings to load. Rain
 * is four voices mixed by how hard it falls: light rain is mostly separate drops
 * over a soft wash, and a storm adds a low roar and a hiss. They are wide in
 * stereo, swell with the wind's gusts and never stay quite still. Hail is a
 * fifth voice, a rattle of hard knocks over the rain it falls through. Snow
 * falls without a sound. Each lightning
 * strike on the world's clock rumbles once, later and quieter the farther it is;
 * a near one cracks first.
 */
export class WeatherAudio {
  private rain: RainVoice | null = null;
  private bed: AudioBuffer | null = null;
  private patter: AudioBuffer | null = null;
  private rattle: AudioBuffer | null = null;
  private rumble: AudioBuffer | null = null;
  /** The clock time thunder has been scheduled up to. */
  private heard: number | undefined;

  constructor(
    private readonly ctx: BaseAudioContext,
    readonly output: AudioNode,
  ) {}

  /** `clock` is the world's, or undefined where there is no sky to hear. */
  update(clock: SkyClockView | undefined, indoors: boolean): void {
    if (!clock) {
      this.stop();
      return;
    }
    const sky = skyAt(clock.seed, clock.time, clock.held, clock.weatherOffset);
    const heard = indoors ? INDOOR_RAIN : 1;
    this.setRain(sky.rain * heard, sky.hail * heard, sky.gust, indoors);
    const weatherTime = clock.time + (clock.weatherOffset ?? 0);
    const from = this.heard ?? weatherTime;
    this.heard = weatherTime;
    for (const strike of strikesBetween(clock.seed, from, weatherTime, clock.held))
      this.thunder(strike.distance, indoors);
  }

  stop(): void {
    this.heard = undefined;
    if (!this.rain) return;
    for (const source of this.rain.sources) source.stop();
    this.rain.roof.disconnect();
    this.rain = null;
  }

  private setRain(level: number, hail: number, gust: number, indoors: boolean): void {
    if (level <= 0.001 && hail <= 0.001 && !this.rain) return;
    this.rain ??= this.startRain();
    const { roar, body, hiss, drops, stones, roof } = this.rain;
    const now = this.ctx.currentTime;
    // A gust is louder and brighter than a lull.
    const amount = level * (0.75 + 0.5 * gust);
    roar.gain.setTargetAtTime(amount * amount * ROAR_VOLUME, now, 0.5);
    body.gain.setTargetAtTime(amount * BODY_VOLUME, now, 0.4);
    hiss.gain.setTargetAtTime(amount ** 1.5 * (0.7 + 0.6 * gust) * HISS_VOLUME, now, 0.3);
    // Separate drops are most of a light rain and are lost in a heavy one.
    drops.gain.setTargetAtTime(Math.sqrt(level) * (1 - 0.35 * level) * DROPS_VOLUME, now, 0.4);
    stones.gain.setTargetAtTime(hail * (0.8 + 0.4 * gust) * HAIL_VOLUME, now, 0.4);
    roof.frequency.setTargetAtTime(indoors ? ROOF_HERTZ : OPEN_HERTZ, now, 0.3);
  }

  private startRain(): RainVoice {
    const { ctx } = this;
    this.bed ??= noiseBuffer(ctx, BED_SECONDS);
    this.patter ??= dropsBuffer(ctx, DROPS_SECONDS, DROP_RATE, 0.3);
    this.rattle ??= dropsBuffer(ctx, DROPS_SECONDS, STONE_RATE, 0, 0.45);
    const roof = ctx.createBiquadFilter();
    roof.type = "lowpass";
    roof.frequency.value = OPEN_HERTZ;
    roof.Q.value = 0.5;
    roof.connect(this.output);
    const sources: AudioScheduledSourceNode[] = [];
    const loop = (buffer: AudioBuffer) => {
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.loop = true;
      // Not always from the same place in the loop.
      source.start(0, Math.random() * buffer.duration);
      sources.push(source);
      return source;
    };
    const bed = loop(this.bed);
    /** One band of the noise at a level that drifts by `sway` of itself. */
    const band = (type: BiquadFilterType, hertz: number, q: number, sway: number, rate: number) => {
      const filter = ctx.createBiquadFilter();
      filter.type = type;
      filter.frequency.value = hertz;
      filter.Q.value = q;
      const drift = ctx.createGain();
      const lfo = ctx.createOscillator();
      lfo.frequency.value = rate;
      const depth = ctx.createGain();
      depth.gain.value = sway;
      lfo.connect(depth).connect(drift.gain);
      lfo.start();
      sources.push(lfo);
      const gain = ctx.createGain();
      gain.gain.value = 0;
      bed.connect(filter).connect(drift).connect(gain).connect(roof);
      return gain;
    };
    const drops = ctx.createGain();
    drops.gain.value = 0;
    loop(this.patter).connect(drops).connect(roof);
    const stones = ctx.createGain();
    stones.gain.value = 0;
    loop(this.rattle).connect(stones).connect(roof);
    return {
      sources,
      roar: band("lowpass", 360, 0.5, 0.1, 0.07),
      body: band("bandpass", 1250, 0.55, 0.14, 0.13),
      hiss: band("highpass", 4600, 0.5, 0.2, 0.19),
      drops,
      stones,
      roof,
    };
  }

  private thunder(distance: number, indoors: boolean): void {
    const { ctx } = this;
    this.rumble ??= rumbleBuffer(ctx, 6);
    const start = ctx.currentTime + THUNDER_DELAY + distance * THUNDER_FAR_DELAY;
    const length = 2.6 + distance * 1.6;
    const peak = THUNDER_VOLUME * (1 - 0.6 * distance) * (indoors ? INDOOR_THUNDER : 1);
    const source = ctx.createBufferSource();
    source.buffer = this.rumble;
    source.playbackRate.value = 0.7 + Math.random() * 0.4;
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    // Near thunder cracks before it rolls; far thunder only rolls.
    filter.frequency.setValueAtTime(900 - 600 * distance, start);
    filter.frequency.exponentialRampToValueAtTime(110, start + 0.6);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(peak, start + 0.06);
    // It rolls: two or three swells on the way down.
    let at = start + 0.06,
      level = peak;
    for (let roll = 0; roll < 3 && at < start + length - 0.8; roll++) {
      at += 0.25 + Math.random() * 0.3;
      gain.gain.exponentialRampToValueAtTime(level * (0.3 + 0.15 * Math.random()), at);
      at += 0.15 + Math.random() * 0.2;
      level *= 0.5 + 0.25 * Math.random();
      gain.gain.exponentialRampToValueAtTime(level, at);
    }
    gain.gain.exponentialRampToValueAtTime(0.0008, start + length);
    source.connect(filter).connect(gain).connect(this.output);
    source.start(start, Math.random());
    source.stop(start + length + 0.1);
    source.onended = () => gain.disconnect();
    if (distance < 0.45 && !indoors) this.crack(start, peak * (1 - distance / 0.45));
  }

  /** The tearing start of a near strike: brief, and soft enough not to startle. */
  private crack(start: number, peak: number): void {
    const { ctx } = this;
    this.bed ??= noiseBuffer(ctx, BED_SECONDS);
    const source = ctx.createBufferSource();
    source.buffer = this.bed;
    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.Q.value = 0.7;
    filter.frequency.setValueAtTime(2400, start);
    filter.frequency.exponentialRampToValueAtTime(500, start + 0.3);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(peak * 0.55, start + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0008, start + 0.34);
    source.connect(filter).connect(gain).connect(this.output);
    source.start(start, Math.random() * (BED_SECONDS - 1));
    source.stop(start + 0.4);
    source.onended = () => gain.disconnect();
  }
}

/** Seconds at each end of a loop that are blended into one another. */
const SEAM = 0.05;

/**
 * Pink noise in stereo, each ear its own: rain is all around, not in the middle.
 * It loops without a click.
 */
function noiseBuffer(ctx: BaseAudioContext, seconds: number): AudioBuffer {
  const length = Math.floor(ctx.sampleRate * seconds);
  const seam = Math.floor(ctx.sampleRate * SEAM);
  const buffer = ctx.createBuffer(2, length, ctx.sampleRate);
  for (let channel = 0; channel < 2; channel++) {
    const samples = buffer.getChannelData(channel);
    const tail = new Float32Array(seam);
    // Paul Kellet's filter: white noise falling 3 dB an octave.
    let b0 = 0,
      b1 = 0,
      b2 = 0;
    for (let i = 0; i < length + seam; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99765 * b0 + white * 0.099046;
      b1 = 0.963 * b1 + white * 0.2965164;
      b2 = 0.57 * b2 + white * 1.0526913;
      const pink = (b0 + b1 + b2 + white * 0.1848) * 0.22;
      if (i < length) samples[i] = pink;
      else tail[i - length] = pink;
    }
    // What would have followed the end fades out under the start.
    for (let i = 0; i < seam; i++) {
      const k = i / seam;
      samples[i] = (samples[i] as number) * Math.sqrt(k) + (tail[i] as number) * Math.sqrt(1 - k);
    }
  }
  return buffer;
}

/**
 * Separate drops, each a few thousandths of a second: most tick on something
 * hard, some plop into water with a rising note. Many are quiet and a few are
 * near, and each lands somewhere between the ears. Drops that run past the end
 * continue at the start, so the loop has no seam. `plops` is the share that
 * land in water; `pitch` lowers the ticks and lets them ring longer, which
 * makes a hailstone's knock of a raindrop's tick.
 */
function dropsBuffer(
  ctx: BaseAudioContext,
  seconds: number,
  perSecond: number,
  plops: number,
  pitch = 1,
): AudioBuffer {
  const rate = ctx.sampleRate;
  const length = Math.floor(rate * seconds);
  const buffer = ctx.createBuffer(2, length, rate);
  const left = buffer.getChannelData(0),
    right = buffer.getChannelData(1);
  const count = Math.floor(seconds * perSecond);
  for (let drop = 0; drop < count; drop++) {
    const start = Math.floor(Math.random() * length);
    const plop = Math.random() < plops;
    const hertz = plop ? 480 * 3 ** Math.random() : 1700 * pitch * 3.6 ** Math.random();
    const decay =
      (plop ? 0.007 + 0.012 * Math.random() : (0.002 + 0.005 * Math.random()) / pitch) * rate;
    const rise = plop ? 0.6 + Math.random() : -0.15;
    const loud = (0.05 + 0.6 * Math.random() ** 4) * (plop ? 0.8 : 1);
    const pan = Math.random() * Math.PI * 0.5;
    const span = Math.floor(decay * 6);
    let phase = Math.random() * 6.283;
    for (let i = 0; i < span; i++) {
      const t = i / decay;
      // A plop's note climbs as its bubble closes; a tick is roughened by noise.
      phase += (6.283 * hertz * (1 + rise * Math.min(1, t / 3))) / rate;
      const rough = plop ? 0 : (Math.random() - 0.5) * 1.6;
      const sample = Math.sin(phase + rough) * Math.exp(-t) * Math.min(1, i / 8) * loud;
      const at = (start + i) % length;
      left[at] = (left[at] as number) + sample * Math.cos(pan);
      right[at] = (right[at] as number) + sample * Math.sin(pan);
    }
  }
  return buffer;
}

/** Noise summed over time, for a low rumble. */
function rumbleBuffer(ctx: BaseAudioContext, seconds: number): AudioBuffer {
  const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * seconds), ctx.sampleRate);
  const samples = buffer.getChannelData(0);
  let last = 0;
  for (let i = 0; i < samples.length; i++) {
    last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02;
    samples[i] = last * 3.5;
  }
  return buffer;
}
