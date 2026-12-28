/** Reproducción con Web Audio: volumen, posición en estéreo y límite de voces. */
import { clamp } from './math';
import { recipeOf, renderSound, SAMPLE_RATE, SOUND_IDS, type SoundId } from './synth';

const MAX_VOICES = 26;
/** Cuántas veces a la vez puede sonar un mismo sonido continuo: con más helicópteros que estos, los demás no agregan nada. */
const MAX_LOOPS = 3;

interface Loop {
  id: SoundId;
  source: AudioBufferSourceNode;
  gain: GainNode;
  panner: StereoPannerNode;
}

interface PlayOptions {
  /** De -1 (izquierda) a 1 (derecha). */
  pan?: number;
  volume?: number;
  rate?: number;
}

export class Audio {
  private context: AudioContext | null = null;
  private master: GainNode | null = null;
  private readonly buffers = new Map<SoundId, AudioBuffer[]>();
  private readonly active = new Map<SoundId, number>();
  private readonly lastStart = new Map<SoundId, number>();
  private readonly loops = new Map<object, Loop>();
  private total = 0;
  private level = 0.7;
  private silent = false;

  /** Los navegadores solo permiten sonido después de una acción del usuario. */
  unlock(): void {
    if (this.context) {
      if (this.context.state === 'suspended') void this.context.resume();
      return;
    }
    try {
      const context = new AudioContext({ latencyHint: 'interactive' });
      const limiter = context.createDynamicsCompressor();
      limiter.threshold.value = -14;
      limiter.ratio.value = 8;
      limiter.attack.value = 0.003;
      limiter.release.value = 0.16;
      this.master = context.createGain();
      this.master.connect(limiter).connect(context.destination);
      this.context = context;
      this.applyLevel();
      this.prepare();
    } catch {
      this.context = null; // sin audio disponible, el juego sigue en silencio
    }
  }

  /** Calcula los sonidos por partes para no congelar la pantalla. */
  private prepare(): void {
    const queue = [...SOUND_IDS];
    const work = (): void => {
      const until = performance.now() + 6;
      while (queue.length > 0 && performance.now() < until) this.load(queue.shift()!);
      if (queue.length > 0) setTimeout(work, 0);
    };
    work();
  }

  private load(id: SoundId): AudioBuffer[] {
    let list = this.buffers.get(id);
    if (!list) {
      const context = this.context!;
      list = (recipeOf(id).variants ?? [1]).map((pitch) => {
        const samples = renderSound(id, pitch);
        const buffer = context.createBuffer(1, samples.length, SAMPLE_RATE);
        buffer.getChannelData(0).set(samples);
        return buffer;
      });
      this.buffers.set(id, list);
    }
    return list;
  }

  setVolume(volume: number, muted: boolean): void {
    this.level = clamp(volume, 0, 1);
    this.silent = muted;
    this.applyLevel();
  }

  private applyLevel(): void {
    if (!this.master || !this.context) return;
    this.master.gain.setTargetAtTime(this.silent ? 0 : this.level ** 1.6 * 1.1, this.context.currentTime, 0.015);
  }

  play(id: SoundId, { pan = 0, volume = 1, rate = 1 }: PlayOptions = {}): void {
    const { context, master } = this;
    if (!context || !master || this.silent || this.level === 0 || volume < 0.02 || context.state !== 'running') return;
    const recipe = recipeOf(id);
    const now = context.currentTime;
    const playing = this.active.get(id) ?? 0;
    if (playing >= recipe.voices || this.total >= MAX_VOICES || now - (this.lastStart.get(id) ?? -1) < recipe.gap) return;

    const list = this.load(id);
    const source = context.createBufferSource();
    source.buffer = list[Math.floor(Math.random() * list.length)];
    source.playbackRate.value = rate;
    const gain = context.createGain();
    gain.gain.value = recipe.gain * volume;
    const panner = context.createStereoPanner();
    panner.pan.value = clamp(pan, -1, 1);
    source.connect(gain).connect(panner).connect(master);
    source.onended = () => {
      this.active.set(id, (this.active.get(id) ?? 1) - 1);
      this.total--;
      panner.disconnect();
    };
    source.start();
    this.active.set(id, playing + 1);
    this.lastStart.set(id, now);
    this.total++;
  }

  /**
   * Mantiene un sonido que se repite, como el rotor de un helicóptero. `owner` es quien lo produce. Hay que pedirlo en
   * cada cuadro: si se deja de pedir, al pausar o al terminar, se apaga solo.
   */
  sustain(owner: object, id: SoundId, { pan = 0, volume = 1, rate = 1 }: PlayOptions = {}): void {
    const { context, master } = this;
    if (!context || !master || context.state !== 'running') return;
    const now = context.currentTime;
    let loop = this.loops.get(owner);
    if (!loop) {
      if ([...this.loops.values()].filter((l) => l.id === id).length >= MAX_LOOPS) return;
      const source = context.createBufferSource();
      source.buffer = this.load(id)[0];
      source.loop = true;
      const gain = context.createGain();
      gain.gain.value = 0;
      const panner = context.createStereoPanner();
      source.connect(gain).connect(panner).connect(master);
      source.onended = () => {
        this.loops.delete(owner);
        panner.disconnect();
      };
      source.start();
      loop = { id, source, gain, panner };
      this.loops.set(owner, loop);
    }
    const slide = (param: AudioParam, value: number, time: number): void => {
      param.cancelScheduledValues(now);
      param.setTargetAtTime(value, now, time);
    };
    slide(loop.source.playbackRate, rate, 0.2);
    slide(loop.panner.pan, clamp(pan, -1, 1), 0.08);
    slide(loop.gain.gain, recipeOf(id).gain * volume, 0.07);
    loop.gain.gain.setTargetAtTime(0, now + 0.2, 0.06);
    loop.source.stop(now + 0.7);
  }

  ui(id: 'hover' | 'click' | 'back' | 'pause'): void {
    this.play(id);
  }
}
