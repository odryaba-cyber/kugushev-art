import type { HallId } from '../types';

/**
 * Процедурный эмбиент для виртуальной галереи.
 *
 * Вся звуковая картина синтезируется средствами Web Audio API: без сэмплов,
 * без сетевых запросов и без внешних зависимостей. Класс не трогает DOM,
 * кроме подписки на visibilitychange, и безопасен при импорте в SSR-окружении.
 */

type FootstepSurface = 'wood' | 'stone';
type AudioState = 'idle' | 'starting' | 'running' | 'unavailable' | 'disposed';
type StartableSource = OscillatorNode | AudioBufferSourceNode;
type AudioContextConstructor = new (options?: AudioContextOptions) => AudioContext;

type PadNote = readonly [midi: number, velocity: number];
type PadChord = readonly [PadNote, PadNote, PadNote, PadNote, PadNote];

interface PadVoice {
  readonly sineOsc: OscillatorNode;
  readonly triangleOsc: OscillatorNode;
  readonly triangleGain: GainNode;
  readonly voiceGain: GainNode;
}

interface PadLayer {
  readonly gain: GainNode;
  readonly voices: PadVoice[];
}

interface DroneVoiceSpec {
  readonly midi: number;
  readonly type: OscillatorType;
  readonly gain: number;
  readonly detune: number;
  readonly pan: number;
  readonly lfoRate: number;
  readonly lfoDepth: number;
}

interface HallProfile {
  // Пэды
  readonly padCutoff: number;
  readonly padLevel: number;
  readonly padTriangle: number;
  readonly padLfoCents: number;
  readonly padCrossfade: number;
  readonly padInterval: number;
  // Дрон
  readonly droneCutoff: number;
  readonly droneLevel: number;
  // Воздух
  readonly airHighpass: number;
  readonly airLowpass: number;
  readonly airLevel: number;
  // Мерцание
  readonly shimmerCutoff: number;
  readonly shimmerLevel: number;
  readonly shimmerDecay: number;
  readonly shimmerMin: number;
  readonly shimmerMax: number;
  readonly shimmerNotes: readonly number[];
  // Мастер-тембр
  readonly masterLowpass: number;
  readonly masterShelfDb: number;
  readonly chords: readonly PadChord[];
}

interface AmbientGraph {
  readonly ctx: AudioContext;
  readonly masterGain: GainNode;
  readonly toneLowpass: BiquadFilterNode;
  readonly toneHighShelf: BiquadFilterNode;
  readonly dryBus: GainNode;
  readonly reverbInput: GainNode;
  readonly padLayers: PadLayer[];
  readonly padFilter: BiquadFilterNode;
  readonly padFilterLfoDepth: GainNode;
  readonly padLevelGain: GainNode;
  readonly airHighpass: BiquadFilterNode;
  readonly airLowpass: BiquadFilterNode;
  readonly airLevelGain: GainNode;
  readonly droneFilter: BiquadFilterNode;
  readonly droneLevelGain: GainNode;
  readonly shimmerFilter: BiquadFilterNode;
  readonly shimmerLevelGain: GainNode;
  readonly footstepNoise: AudioBuffer;
  readonly sources: StartableSource[];
}

// ---------------------------------------------------------------------------
// Настройки звуковой картины
// ---------------------------------------------------------------------------

/** Итоговая «полка» мастер-громкости при volume = 1. */
const BASE_MASTER_GAIN = 0.16;
const ENABLE_FADE = 0.55;
const START_FADE = 2.4;
const VISIBILITY_HIDE_FADE = 0.45;
const VISIBILITY_SHOW_FADE = 0.65;
const MOTION_FADE = 0.7;
const MOTION_GAIN_FACTOR = 0.92;
const MOTION_FILTER_FACTOR = 0.88;

const HALL_PARAM_FADE = 2.4;
const HALL_PAD_CROSSFADE = 6;
const TONE_FADE = 2.4;
const MOTION_TONE_FADE = 1.2;

const PAD_LAYER_COUNT = 4;
const PAD_VOICE_COUNT = 5;
const PAD_RETUNE_TAU = 0.4;
const PAD_NOTE_GAIN = 0.21;
const PAD_NOTE_RAMP_TAU = 0.3;
const PAD_VOICE_PANS: readonly [number, number, number, number, number] = [-0.45, 0.3, -0.12, 0.48, -0.28];

const AIR_TREMOLO_BASE = 0.63;
const AIR_TREMOLO_DEPTH = 0.24;
const AIR_TREMOLO_RATE = 0.043;
const AIR_FILTER_LFO_RATE = 0.019;
const AIR_FILTER_LFO_DEPTH = 160;
const AIR_REVERB_SEND = 0.3;

const DRONE_FILTER_LFO_RATE = 0.015;
const DRONE_FILTER_LFO_DEPTH = 220;
const DRONE_REVERB_SEND = 0.14;

const PAD_FILTER_LFO_RATE = 0.013;
const PAD_REVERB_SEND = 0.55;

const SHIMMER_NOTE_PEAK = 0.16;
const SHIMMER_REVERB_SEND = 0.9;
const SHIMMER_DRY_LEVEL = 0.28;
const SHIMMER_DELAY_TIME = 0.52;
const SHIMMER_DELAY_WET = 0.38;
const SHIMMER_DELAY_FEEDBACK = 0.3;
const SHIMMER_DELAY_LOWPASS = 2600;

const REVERB_RETURN = 0.75;
const REVERB_IMPULSE_SECONDS = 2.8;
const REVERB_HIGHPASS = 110;

const FOOTSTEP_MIN_INTERVAL = 0.25;
const FOOTSTEP_REVERB_SEND = 0.22;

const DRONE_VOICES: readonly DroneVoiceSpec[] = [
  // D2 — основа, слегка «плавает» по громкости.
  { midi: 38, type: 'sine', gain: 0.52, detune: -5, pan: -0.18, lfoRate: 0.026, lfoDepth: 0.085 },
  // A2 — квинта, создаёт биения с D2.
  { midi: 45, type: 'sine', gain: 0.34, detune: 4, pan: 0.22, lfoRate: 0.031, lfoDepth: 0.06 },
  // D3 — треугольник, после lowpass остаётся тёплый обертон.
  { midi: 50, type: 'triangle', gain: 0.15, detune: -3, pan: 0.04, lfoRate: 0.021, lfoDepth: 0.035 },
];

const HALL_PROFILES: Record<HallId, HallProfile> = {
  atrium: {
    padCutoff: 1900,
    padLevel: 0.42,
    padTriangle: 0.22,
    padLfoCents: 150,
    padCrossfade: 10,
    padInterval: 20,
    droneCutoff: 330,
    droneLevel: 0.16,
    airHighpass: 280,
    airLowpass: 4200,
    airLevel: 0.3,
    shimmerCutoff: 4600,
    shimmerLevel: 0.9,
    shimmerDecay: 1.35,
    shimmerMin: 6.5,
    shimmerMax: 11,
    // D-минорная пентатоника: D5 F5 G5 A5 C6 D6.
    shimmerNotes: [74, 77, 79, 81, 84, 86],
    masterLowpass: 11000,
    masterShelfDb: -1,
    chords: [
      // Dm(add9): D3 A3 E4 F4 A4
      [[50, 1], [57, 0.82], [64, 0.68], [65, 0.74], [69, 0.58]],
      // Bb(maj7): Bb2 F3 D4 F4 A4
      [[46, 0.96], [53, 0.82], [62, 0.7], [65, 0.63], [69, 0.56]],
      // F(add9): F3 C4 G4 A4 C5
      [[53, 0.94], [60, 0.8], [67, 0.66], [69, 0.62], [72, 0.52]],
      // C(add9): C3 G3 D4 E4 G4
      [[48, 1], [55, 0.83], [62, 0.71], [64, 0.66], [67, 0.58]],
    ],
  },
  dark: {
    padCutoff: 650,
    padLevel: 0.46,
    padTriangle: 0.1,
    padLfoCents: 100,
    padCrossfade: 13,
    padInterval: 25,
    droneCutoff: 200,
    droneLevel: 0.23,
    airHighpass: 140,
    airLowpass: 1500,
    airLevel: 0.2,
    shimmerCutoff: 2400,
    shimmerLevel: 0.55,
    shimmerDecay: 1.9,
    shimmerMin: 9.5,
    shimmerMax: 15,
    // Тихие низкие колокольчики: A4 C5 D5 F5 G5.
    shimmerNotes: [69, 72, 74, 77, 79],
    masterLowpass: 6500,
    masterShelfDb: -4,
    chords: [
      // Dm(add9): D2 A2 D3 F3 E4
      [[38, 0.86], [45, 0.78], [50, 0.7], [53, 0.68], [64, 0.42]],
      // Bb(maj7): Bb2 F3 Bb3 D4 A4
      [[46, 0.9], [53, 0.82], [58, 0.68], [62, 0.6], [69, 0.42]],
      // Gm(add9): G2 D3 G3 Bb3 A4
      [[43, 0.92], [50, 0.82], [55, 0.7], [58, 0.66], [69, 0.42]],
      // A9sus4: A2 E3 G3 B3 D4
      [[45, 0.92], [52, 0.82], [55, 0.74], [59, 0.58], [62, 0.55]],
    ],
  },
  blue: {
    padCutoff: 2800,
    padLevel: 0.4,
    padTriangle: 0.28,
    padLfoCents: 180,
    padCrossfade: 11,
    padInterval: 22,
    droneCutoff: 260,
    droneLevel: 0.175,
    airHighpass: 320,
    airLowpass: 5200,
    airLevel: 0.27,
    shimmerCutoff: 5200,
    shimmerLevel: 1,
    shimmerDecay: 1.45,
    shimmerMin: 6,
    shimmerMax: 9,
    // D-минор с добавленной ноной E: F5 G5 A5 C6 D6 E6.
    shimmerNotes: [77, 79, 81, 84, 86, 88],
    masterLowpass: 13000,
    masterShelfDb: 0,
    chords: [
      // Dm9: D3 A3 E4 F4 C5
      [[50, 0.94], [57, 0.82], [64, 0.68], [65, 0.72], [72, 0.5]],
      // Bb(maj7#11): Bb2 F3 D4 E4 A4
      [[46, 0.92], [53, 0.8], [62, 0.68], [64, 0.58], [69, 0.52]],
      // F(add9): F3 C4 G4 A4 D5
      [[53, 0.92], [60, 0.8], [67, 0.67], [69, 0.62], [74, 0.48]],
      // C(add9): C3 G3 D4 E4 C5
      [[48, 0.96], [55, 0.81], [62, 0.7], [64, 0.65], [72, 0.48]],
    ],
  },
};

// ---------------------------------------------------------------------------
// Вспомогательные функции
// ---------------------------------------------------------------------------

function clamp(value: number, min: number, max: number): number {
  return value < min ? min : value > max ? max : value;
}

function randomRange(min: number, max: number): number {
  return min + Math.random() * (max - min);
}

function midiToFrequency(midi: number): number {
  return 440 * 2 ** ((midi - 69) / 12);
}

function isHallId(value: unknown): value is HallId {
  return value === 'atrium' || value === 'dark' || value === 'blue';
}

function getAudioContextConstructor(): AudioContextConstructor | null {
  if (typeof window === 'undefined') return null;

  const legacyWindow = window as Window & { webkitAudioContext?: AudioContextConstructor };
  if (typeof window.AudioContext === 'function') return window.AudioContext;
  if (typeof legacyWindow.webkitAudioContext === 'function') return legacyWindow.webkitAudioContext ?? null;
  return null;
}

function isDocumentHidden(): boolean {
  return typeof document !== 'undefined' && document.hidden;
}

/**
 * Мягко доводит параметр до значения линейной рампой, сохраняя текущее
 * (в том числе промежуточное) значение, если предыдущая автоматизация ещё идёт.
 */
function holdAndRamp(param: AudioParam, target: number, now: number, seconds: number): void {
  const duration = Math.max(0.001, seconds);
  let held = false;

  if (typeof param.cancelAndHoldAtTime === 'function') {
    try {
      param.cancelAndHoldAtTime(now);
      held = true;
    } catch {
      held = false;
    }
  }

  if (!held) {
    try {
      param.cancelScheduledValues(now);
      param.setValueAtTime(param.value, now);
    } catch {
      // Старый/нестандартный движок — ниже попробуем всё равно назначить рампу.
    }
  }

  try {
    param.linearRampToValueAtTime(target, now + duration);
  } catch {
    try {
      param.setValueAtTime(target, now + duration);
    } catch {
      // Если контекст уже закрыт, просто игнорируем.
    }
  }
}

/** Экспоненциальное приближение к цели (для перестройки голосов и частот). */
function glideParam(param: AudioParam, target: number, now: number, timeConstant: number): void {
  try {
    param.cancelScheduledValues(now);
    param.setTargetAtTime(target, now, timeConstant);
  } catch {
    // Контекст мог быть закрыт между тиками планировщика.
  }
}

/**
 * Розовый шум для «воздуха» зала. Независимый для каждого канала,
 * с плавными краями, чтобы петля не щёлкала.
 */
function createAirNoiseBuffer(ctx: BaseAudioContext): AudioBuffer {
  const seconds = 6;
  const length = Math.max(1, Math.floor(ctx.sampleRate * seconds));
  const buffer = ctx.createBuffer(2, length, ctx.sampleRate);

  for (let channel = 0; channel < 2; channel += 1) {
    const data = buffer.getChannelData(channel);
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    let b3 = 0;
    let b4 = 0;
    let b5 = 0;
    let b6 = 0;
    let energy = 0;

    // Фильтр Пола Келлета (аппроксимация розового шума).
    for (let i = 0; i < length; i += 1) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.969 * b2 + white * 0.153852;
      b3 = 0.8665 * b3 + white * 0.3104856;
      b4 = 0.55 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.016898;
      const pink = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.11;
      b6 = white * 0.115926;
      data[i] = pink;
      energy += pink * pink;
    }

    const rms = Math.sqrt(energy / length);
    const scale = rms > 1e-9 ? 0.2 / rms : 1;
    const fadeSamples = Math.max(1, Math.floor(Math.min(ctx.sampleRate * 0.03, length / 4)));

    for (let i = 0; i < length; i += 1) {
      const value = clamp(data[i] * scale, -1, 1);
      let edge = 1;
      if (i < fadeSamples) edge = i / fadeSamples;
      else if (i >= length - fadeSamples) edge = (length - 1 - i) / fadeSamples;
      data[i] = value * edge;
    }
  }

  return buffer;
}

/** Белый шум-«заготовка» для коротких звуков шагов. */
function createWhiteNoiseBuffer(ctx: BaseAudioContext, seconds: number, channels: number): AudioBuffer {
  const length = Math.max(1, Math.floor(ctx.sampleRate * seconds));
  const buffer = ctx.createBuffer(channels, length, ctx.sampleRate);

  for (let channel = 0; channel < channels; channel += 1) {
    const data = buffer.getChannelData(channel);
    let energy = 0;
    for (let i = 0; i < length; i += 1) {
      const value = Math.random() * 2 - 1;
      data[i] = value;
      energy += value * value;
    }
    const rms = Math.sqrt(energy / length);
    const scale = rms > 1e-9 ? 0.34 / rms : 1;
    for (let i = 0; i < length; i += 1) {
      data[i] = clamp(data[i] * scale, -1, 1);
    }
  }

  return buffer;
}

/**
 * Импульс для ConvolverNode: стерео-шум с экспоненциальным затуханием
 * и мягкой атакой. Convolver сам нормализует громкость (normalize = true).
 */
function createReverbImpulse(ctx: BaseAudioContext): AudioBuffer {
  const length = Math.max(1, Math.floor(ctx.sampleRate * REVERB_IMPULSE_SECONDS));
  const impulse = ctx.createBuffer(2, length, ctx.sampleRate);
  const decay = 2.55;

  for (let channel = 0; channel < 2; channel += 1) {
    const data = impulse.getChannelData(channel);
    let lowpassState = 0;

    for (let i = 0; i < length; i += 1) {
      const time = i / ctx.sampleRate;
      const attack = Math.min(1, time / 0.016);
      const envelope = Math.exp(-time * decay) * attack;
      const white = Math.random() * 2 - 1;
      lowpassState += 0.36 * (white - lowpassState);
      data[i] = (lowpassState * 0.82 + white * 0.18) * envelope;
    }
  }

  return impulse;
}

// ---------------------------------------------------------------------------
// AmbientAudio
// ---------------------------------------------------------------------------

export class AmbientAudio {
  private readonly supported: boolean;
  private state: AudioState = 'idle';
  private ctx: AudioContext | null = null;
  private graph: AmbientGraph | null = null;
  private initPromise: Promise<void> | null = null;

  private hall: HallId = 'atrium';
  private enabled = true;
  private volume = 1;
  private moving = false;
  private documentHidden = false;

  private visibilityListenerAttached = false;

  private padTimer: ReturnType<typeof setTimeout> | null = null;
  private shimmerTimer: ReturnType<typeof setTimeout> | null = null;
  private padActiveLayer = 0;
  private padChordIndex = 0;
  private previousShimmerMidi: number | null = null;

  private lastFootstepAt = Number.NEGATIVE_INFINITY;
  private readonly temporarySources = new Set<StartableSource>();

  constructor() {
    this.supported = getAudioContextConstructor() !== null;
  }

  /** Доступен ли Web Audio в этом окружении и не отказал ли запуск. */
  get isAvailable(): boolean {
    return this.supported && this.state !== 'unavailable' && this.state !== 'disposed';
  }

  /**
   * Создаёт и возобновляет AudioContext, запускает генератор.
   * Вызывать из пользовательского жеста. Никогда не бросает исключение наружу:
   * при любой ошибке звук тихо отключается до конца жизни экземпляра.
   */
  async start(): Promise<void> {
    if (this.state === 'disposed' || this.state === 'unavailable') return;

    try {
      if (this.state === 'running') {
        const ctx = this.ctx;
        if (!ctx) return;
        if (ctx.state === 'closed') {
          this.failStartup();
          return;
        }
        // Браузер мог усыпить контекст — повторный start() из жеста будит его.
        if (ctx.state !== 'running') {
          try {
            await ctx.resume();
          } catch {
            return;
          }
        }
        return;
      }

      if (this.state === 'starting') {
        if (this.initPromise) await this.initPromise;
        return;
      }

      this.state = 'starting';
      const init = this.initialize();
      this.initPromise = init;
      try {
        await init;
      } finally {
        if (this.initPromise === init) this.initPromise = null;
      }
    } catch {
      this.failStartup();
    }
  }

  /** Плавно включает/выключает мастер-громкость, не останавливая генератор. */
  setEnabled(enabled: boolean): void {
    const next = Boolean(enabled);
    if (this.enabled === next) return;
    this.enabled = next;
    this.applyMaster(ENABLE_FADE);
  }

  /** Плавно меняет тембр, аккорды и фильтры под зал. */
  setHall(hall: HallId): void {
    if (!isHallId(hall) || hall === this.hall) return;
    this.hall = hall;

    if (this.state !== 'running' || !this.graph) return;

    try {
      this.applyHallTransition();
    } catch {
      // Смена зала не должна ломать прогулку: если контекст уже закрыт — молчим.
    }
  }

  /** Лёгкое приглушение и закрытие верха при ходьбе. */
  setMoving(moving: boolean): void {
    const next = Boolean(moving);
    if (this.moving === next) return;
    this.moving = next;
    this.applyMaster(MOTION_FADE);
    this.applyTone(MOTION_TONE_FADE);
  }

  /** Общая пользовательская громкость 0..1 (по умолчанию 1). */
  setVolume(value: number): void {
    const next = Number(value);
    if (!Number.isFinite(next)) return;
    const clamped = clamp(next, 0, 1);
    if (clamped === this.volume) return;
    this.volume = clamped;
    this.applyMaster(0.35);
  }

  /**
   * Очень тихий шаг: мягкий низкочастотный удар + короткий отфильтрованный шум.
   * Не чаще одного раза в 250 мс. Если контекст не запущен — просто ничего не делает.
   */
  footstep(surface: FootstepSurface = 'wood'): void {
    const graph = this.graph;
    if (!graph || this.state !== 'running' || graph.ctx.state !== 'running') return;

    const now = graph.ctx.currentTime;
    if (now - this.lastFootstepAt < FOOTSTEP_MIN_INTERVAL) return;
    this.lastFootstepAt = now;

    try {
      this.spawnFootstep(graph, surface === 'stone');
    } catch {
      // Шаг — необязательная деталь; ошибка не должна всплывать в UI.
    }
  }

  /** Останавливает ноды, закрывает AudioContext и снимает обработчики. */
  dispose(): void {
    if (this.state === 'disposed') return;
    this.shutdown('disposed');
  }

  // -------------------------------------------------------------------------
  // Запуск и остановка
  // -------------------------------------------------------------------------

  private async initialize(): Promise<void> {
    const Ctor = getAudioContextConstructor();
    if (!Ctor) {
      this.state = 'unavailable';
      return;
    }

    try {
      let ctx: AudioContext;
      try {
        ctx = new Ctor({ latencyHint: 'playback' });
      } catch {
        // Некоторые старые реализации не принимают options.
        ctx = new Ctor();
      }
      this.ctx = ctx;

      // resume() вызывается синхронно в том же жесте, до первого await.
      if (ctx.state !== 'running') {
        await ctx.resume();
      }
      if (this.state !== 'starting') return; // dispose() во время ожидания
      if (ctx.state !== 'running') throw new Error('AudioContext is not running');

      this.documentHidden = isDocumentHidden();
      const graph = this.buildGraph(ctx);
      this.graph = graph;
      this.attachVisibilityListener();
      this.state = 'running';
      this.beginPlayback(graph);
    } catch {
      this.failStartup();
    }
  }

  private beginPlayback(graph: AmbientGraph): void {
    const profile = HALL_PROFILES[this.hall];
    const now = graph.ctx.currentTime;
    const startAt = now + 0.04;

    for (const source of graph.sources) source.start(startAt);

    this.padActiveLayer = 0;
    this.padChordIndex = 0;
    this.tunePadLayer(0, profile.chords[0], now);

    for (let i = 0; i < graph.padLayers.length; i += 1) {
      const layer = graph.padLayers[i];
      if (!layer) continue;
      holdAndRamp(layer.gain.gain, i === 0 ? 1 : 0, now, profile.padCrossfade);
    }

    this.applyMaster(START_FADE);
    this.schedulePadAdvance(profile.padInterval);
    this.scheduleShimmer();
  }

  private failStartup(): void {
    if (this.state === 'disposed') return;
    this.shutdown('unavailable');
  }

  private shutdown(nextState: 'unavailable' | 'disposed'): void {
    this.clearTimers();
    this.detachVisibilityListener();
    this.stopAndDisconnectSources();

    const ctx = this.ctx ?? this.graph?.ctx ?? null;
    this.graph = null;
    this.ctx = null;
    this.temporarySources.clear();

    if (ctx && ctx.state !== 'closed') {
      try {
        void ctx.close().catch(() => undefined);
      } catch {
        // Игнорируем: контекст уже закрывается или закрыт.
      }
    }

    this.state = nextState;
  }

  private stopAndDisconnectSources(): void {
    const all = new Set<StartableSource>();
    if (this.graph) {
      for (const source of this.graph.sources) all.add(source);
    }
    for (const source of this.temporarySources) all.add(source);

    for (const source of all) {
      try {
        source.stop();
      } catch {
        // Источник уже остановлен или ещё не был запущен.
      }
      try {
        source.disconnect();
      } catch {
        // Уже отключён.
      }
    }

    this.temporarySources.clear();
  }

  private clearTimers(): void {
    if (this.padTimer !== null) {
      clearTimeout(this.padTimer);
      this.padTimer = null;
    }
    if (this.shimmerTimer !== null) {
      clearTimeout(this.shimmerTimer);
      this.shimmerTimer = null;
    }
  }

  // -------------------------------------------------------------------------
  // Обработчики и мастер-параметры
  // -------------------------------------------------------------------------

  private attachVisibilityListener(): void {
    if (this.visibilityListenerAttached || typeof document === 'undefined') return;
    document.addEventListener('visibilitychange', this.handleVisibilityChange);
    this.visibilityListenerAttached = true;
  }

  private detachVisibilityListener(): void {
    if (!this.visibilityListenerAttached) return;
    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', this.handleVisibilityChange);
    }
    this.visibilityListenerAttached = false;
  }

  private readonly handleVisibilityChange = (): void => {
    this.documentHidden = isDocumentHidden();

    const graph = this.graph;
    if (this.state !== 'running' || !graph) return;

    if (!this.documentHidden && graph.ctx.state !== 'running') {
      try {
        void graph.ctx.resume().catch(() => undefined);
      } catch {
        // Без жеста браузер может не дать возобновить контекст — это не фатально.
      }
    }

    this.applyMaster(this.documentHidden ? VISIBILITY_HIDE_FADE : VISIBILITY_SHOW_FADE);
  };

  private applyMaster(seconds: number): void {
    const graph = this.graph;
    if (!graph) return;

    const target =
      this.enabled && !this.documentHidden
        ? BASE_MASTER_GAIN * this.volume * (this.moving ? MOTION_GAIN_FACTOR : 1)
        : 0;

    holdAndRamp(graph.masterGain.gain, target, graph.ctx.currentTime, seconds);
  }

  private applyTone(seconds: number): void {
    const graph = this.graph;
    if (!graph) return;

    const profile = HALL_PROFILES[this.hall];
    const now = graph.ctx.currentTime;
    const lowpass = profile.masterLowpass * (this.moving ? MOTION_FILTER_FACTOR : 1);

    holdAndRamp(graph.toneLowpass.frequency, lowpass, now, seconds);
    holdAndRamp(graph.toneHighShelf.gain, profile.masterShelfDb, now, seconds);
  }

  /** Смена зала: параметры уходят к новым значениям длинными рампами. */
  private applyHallTransition(): void {
    const graph = this.graph;
    if (!graph) return;

    const profile = HALL_PROFILES[this.hall];
    const now = graph.ctx.currentTime;

    this.clearPadTimer();
    this.applyTone(TONE_FADE);

    holdAndRamp(graph.airHighpass.frequency, profile.airHighpass, now, HALL_PARAM_FADE);
    holdAndRamp(graph.airLowpass.frequency, profile.airLowpass, now, HALL_PARAM_FADE);
    holdAndRamp(graph.airLevelGain.gain, profile.airLevel, now, HALL_PARAM_FADE);

    holdAndRamp(graph.droneFilter.frequency, profile.droneCutoff, now, HALL_PARAM_FADE);
    holdAndRamp(graph.droneLevelGain.gain, profile.droneLevel, now, HALL_PARAM_FADE);

    holdAndRamp(graph.padFilter.frequency, profile.padCutoff, now, HALL_PARAM_FADE);
    holdAndRamp(graph.padLevelGain.gain, profile.padLevel, now, HALL_PARAM_FADE);
    holdAndRamp(graph.padFilterLfoDepth.gain, profile.padLfoCents, now, HALL_PARAM_FADE);

    holdAndRamp(graph.shimmerFilter.frequency, profile.shimmerCutoff, now, HALL_PARAM_FADE);
    holdAndRamp(graph.shimmerLevelGain.gain, profile.shimmerLevel, now, HALL_PARAM_FADE);

    for (const layer of graph.padLayers) {
      for (const voice of layer.voices) {
        holdAndRamp(voice.triangleGain.gain, profile.padTriangle, now, HALL_PARAM_FADE);
      }
    }

    // Старый аккорд уходит, новый въезжает в свободный слой.
    const layerCount = graph.padLayers.length;
    if (layerCount > 0) {
      const nextLayer = (this.padActiveLayer + 1) % layerCount;
      this.tunePadLayer(nextLayer, profile.chords[0], now);

      for (let i = 0; i < layerCount; i += 1) {
        const layer = graph.padLayers[i];
        if (!layer) continue;
        holdAndRamp(layer.gain.gain, i === nextLayer ? 1 : 0, now, HALL_PAD_CROSSFADE);
      }

      this.padActiveLayer = nextLayer;
      this.padChordIndex = 0;
    }

    this.previousShimmerMidi = null;
    this.schedulePadAdvance(profile.padInterval);
    this.scheduleShimmer();
  }

  // -------------------------------------------------------------------------
  // Пэды и их планировщик
  // -------------------------------------------------------------------------

  private tunePadLayer(layerIndex: number, chord: PadChord, when: number): void {
    const graph = this.graph;
    if (!graph) return;
    const layer = graph.padLayers[layerIndex];
    if (!layer) return;

    for (let i = 0; i < layer.voices.length; i += 1) {
      const voice = layer.voices[i];
      const note = chord[i];
      if (!voice || !note) continue;

      const frequency = midiToFrequency(note[0]);
      glideParam(voice.sineOsc.frequency, frequency, when, PAD_RETUNE_TAU);
      glideParam(voice.triangleOsc.frequency, frequency, when, PAD_RETUNE_TAU);
      glideParam(voice.voiceGain.gain, note[1] * PAD_NOTE_GAIN, when, PAD_NOTE_RAMP_TAU);
    }
  }

  private schedulePadAdvance(delaySeconds: number): void {
    this.clearPadTimer();
    if (this.state !== 'running' || !this.graph) return;

    this.padTimer = setTimeout(() => {
      this.padTimer = null;
      if (this.state !== 'running' || !this.graph) return;

      if (this.graph.ctx.state !== 'running') {
        this.schedulePadAdvance(2);
        return;
      }

      try {
        this.advancePad();
      } catch {
        this.schedulePadAdvance(2);
      }
    }, Math.max(0.1, delaySeconds) * 1000);
  }

  private clearPadTimer(): void {
    if (this.padTimer !== null) {
      clearTimeout(this.padTimer);
      this.padTimer = null;
    }
  }

  private advancePad(): void {
    const graph = this.graph;
    if (!graph) return;

    const profile = HALL_PROFILES[this.hall];
    const layerCount = graph.padLayers.length;
    if (layerCount === 0) return;

    const now = graph.ctx.currentTime;
    const nextLayer = (this.padActiveLayer + 1) % layerCount;
    const nextChordIndex = (this.padChordIndex + 1) % profile.chords.length;

    this.tunePadLayer(nextLayer, profile.chords[nextChordIndex], now);

    for (let i = 0; i < layerCount; i += 1) {
      const layer = graph.padLayers[i];
      if (!layer) continue;
      holdAndRamp(layer.gain.gain, i === nextLayer ? 1 : 0, now, profile.padCrossfade);
    }

    this.padActiveLayer = nextLayer;
    this.padChordIndex = nextChordIndex;
    this.schedulePadAdvance(profile.padInterval);
  }

  // -------------------------------------------------------------------------
  // Мерцание
  // -------------------------------------------------------------------------

  private scheduleShimmer(delaySeconds?: number): void {
    if (this.shimmerTimer !== null) {
      clearTimeout(this.shimmerTimer);
      this.shimmerTimer = null;
    }
    if (this.state !== 'running' || !this.graph) return;

    const profile = HALL_PROFILES[this.hall];
    const wait = delaySeconds ?? randomRange(profile.shimmerMin, profile.shimmerMax);

    this.shimmerTimer = setTimeout(() => {
      this.shimmerTimer = null;
      if (this.state !== 'running' || !this.graph) return;

      if (this.graph.ctx.state !== 'running') {
        this.scheduleShimmer(2);
        return;
      }

      if (!this.documentHidden) {
        try {
          this.playShimmerNote();
        } catch {
          // Пропускаем ноту, планировщик продолжает работать.
        }
      }

      this.scheduleShimmer();
    }, Math.max(0.1, wait) * 1000);
  }

  private playShimmerNote(): void {
    const graph = this.graph;
    if (!graph) return;

    const profile = HALL_PROFILES[this.hall];
    const notes = profile.shimmerNotes;
    if (notes.length === 0) return;

    const ctx = graph.ctx;
    let noteIndex = Math.floor(Math.random() * notes.length);
    if (notes.length > 1 && notes[noteIndex] === this.previousShimmerMidi) {
      noteIndex = (noteIndex + 1 + Math.floor(Math.random() * (notes.length - 1))) % notes.length;
    }
    const midi = notes[noteIndex] ?? 74;
    this.previousShimmerMidi = midi;

    const fundamental = midiToFrequency(midi);
    const time = ctx.currentTime + 0.03;
    const registerAttenuation = midi >= 84 ? 0.72 : 1;
    const peak = SHIMMER_NOTE_PEAK * randomRange(0.62, 0.9) * registerAttenuation;
    const attack = randomRange(0.035, 0.08);
    const decay = profile.shimmerDecay * randomRange(0.85, 1.15);
    const stopAt = time + attack + decay * 6.5 + 0.25;

    const envelope = ctx.createGain();
    envelope.gain.setValueAtTime(0, time);
    envelope.gain.linearRampToValueAtTime(peak, time + attack);
    envelope.gain.setTargetAtTime(0, time + attack, decay);

    const panner = ctx.createStereoPanner();
    panner.pan.value = randomRange(-0.5, 0.5);
    envelope.connect(panner);
    panner.connect(graph.shimmerFilter);

    // Основной тон + октавный синус + октавный треугольник: мягкий «колокольчик».
    const partialSpecs: readonly [OscillatorType, number, number, number][] = [
      ['sine', fundamental, 1, randomRange(-2, 2)],
      ['sine', fundamental * 2, 0.16, randomRange(3, 7)],
      ['triangle', fundamental * 2, 0.085, randomRange(-6, -2)],
    ];

    const oscillators: OscillatorNode[] = [];
    const partialGains: GainNode[] = [];

    for (const [type, frequency, level, detune] of partialSpecs) {
      const oscillator = ctx.createOscillator();
      oscillator.type = type;
      oscillator.frequency.value = frequency;
      oscillator.detune.value = detune;

      const partialGain = ctx.createGain();
      partialGain.gain.value = level;

      oscillator.connect(partialGain);
      partialGain.connect(envelope);

      oscillators.push(oscillator);
      partialGains.push(partialGain);
    }

    let endedCount = 0;
    let cleanedUp = false;
    const cleanup = (): void => {
      endedCount += 1;
      if (endedCount < oscillators.length || cleanedUp) return;
      cleanedUp = true;

      for (const oscillator of oscillators) {
        this.temporarySources.delete(oscillator);
        try {
          oscillator.disconnect();
        } catch {
          // Уже отключён.
        }
      }
      for (const gain of partialGains) {
        try {
          gain.disconnect();
        } catch {
          // Уже отключён.
        }
      }
      try {
        envelope.disconnect();
      } catch {
        // Уже отключён.
      }
      try {
        panner.disconnect();
      } catch {
        // Уже отключён.
      }
    };

    for (const oscillator of oscillators) {
      oscillator.onended = cleanup;
      this.temporarySources.add(oscillator);
    }
    for (const oscillator of oscillators) {
      oscillator.start(time);
      oscillator.stop(stopAt);
    }
  }

  // -------------------------------------------------------------------------
  // Шаги
  // -------------------------------------------------------------------------

  private spawnFootstep(graph: AmbientGraph, stone: boolean): void {
    const ctx = graph.ctx;
    const now = ctx.currentTime + 0.01;
    const level = randomRange(0.8, 1.15);

    const panner = ctx.createStereoPanner();
    panner.pan.value = randomRange(-0.32, 0.32);

    const wetSend = ctx.createGain();
    wetSend.gain.value = FOOTSTEP_REVERB_SEND;
    panner.connect(graph.dryBus);
    panner.connect(wetSend);
    wetSend.connect(graph.reverbInput);

    // Низкочастотный удар: синус с быстрым спуском частоты.
    const thump = ctx.createOscillator();
    thump.type = 'sine';
    const thumpStart = stone ? randomRange(125, 160) : randomRange(92, 122);
    const thumpEnd = stone ? randomRange(80, 100) : randomRange(56, 72);
    const thumpAttack = 0.008;
    const thumpDecay = stone ? randomRange(0.032, 0.042) : randomRange(0.058, 0.07);

    thump.frequency.setValueAtTime(thumpStart, now);
    thump.frequency.exponentialRampToValueAtTime(thumpEnd, now + (stone ? 0.06 : 0.1));

    const thumpGain = ctx.createGain();
    const thumpPeak = (stone ? randomRange(0.085, 0.108) : randomRange(0.112, 0.14)) * level;
    thumpGain.gain.setValueAtTime(0, now);
    thumpGain.gain.linearRampToValueAtTime(thumpPeak, now + thumpAttack);
    thumpGain.gain.setTargetAtTime(0, now + thumpAttack, thumpDecay);
    thump.connect(thumpGain);
    thumpGain.connect(panner);

    // Короткий шумовой «шорох»: bandpass + lowpass, разные для дерева и камня.
    const noise = ctx.createBufferSource();
    noise.buffer = graph.footstepNoise;

    const band = ctx.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.value = (stone ? randomRange(1150, 1550) : randomRange(500, 650));
    band.Q.value = stone ? 0.95 : 0.7;

    const noiseLowpass = ctx.createBiquadFilter();
    noiseLowpass.type = 'lowpass';
    noiseLowpass.frequency.value = (stone ? randomRange(2500, 3200) : randomRange(1000, 1300));
    noiseLowpass.Q.value = 0.5;

    const noiseGain = ctx.createGain();
    const noiseAttack = 0.004;
    const noiseDecay = stone ? randomRange(0.028, 0.036) : randomRange(0.038, 0.05);
    const noisePeak = (stone ? randomRange(0.036, 0.046) : randomRange(0.048, 0.063)) * level;

    noiseGain.gain.setValueAtTime(0, now);
    noiseGain.gain.linearRampToValueAtTime(noisePeak, now + noiseAttack);
    noiseGain.gain.setTargetAtTime(0, now + noiseAttack, noiseDecay);

    noise.connect(band);
    band.connect(noiseLowpass);
    noiseLowpass.connect(noiseGain);
    noiseGain.connect(panner);

    let endedCount = 0;
    let cleanedUp = false;
    const cleanup = (): void => {
      endedCount += 1;
      if (endedCount < 2 || cleanedUp) return;
      cleanedUp = true;

      for (const source of [thump, noise] as const) {
        this.temporarySources.delete(source);
        try {
          source.disconnect();
        } catch {
          // Уже отключён.
        }
      }
      for (const node of [thumpGain, band, noiseLowpass, noiseGain, panner, wetSend] as const) {
        try {
          node.disconnect();
        } catch {
          // Уже отключён.
        }
      }
    };

    thump.onended = cleanup;
    noise.onended = cleanup;
    this.temporarySources.add(thump);
    this.temporarySources.add(noise);

    thump.start(now);
    thump.stop(now + 0.32);

    const noiseOffset = Math.random() * 0.55;
    noise.start(now, noiseOffset, 0.27);
    noise.stop(now + 0.29);
  }

  // -------------------------------------------------------------------------
  // Сборка графа
  // -------------------------------------------------------------------------

  private buildGraph(ctx: AudioContext): AmbientGraph {
    const profile = HALL_PROFILES[this.hall];
    const sources: StartableSource[] = [];

    const addLfo = (target: AudioParam, rate: number, depth: number): GainNode => {
      const oscillator = ctx.createOscillator();
      oscillator.type = 'sine';
      oscillator.frequency.value = rate;

      const depthGain = ctx.createGain();
      depthGain.gain.value = depth;

      oscillator.connect(depthGain);
      depthGain.connect(target);
      sources.push(oscillator);
      return depthGain;
    };

    // --- Мастер-шина ------------------------------------------------------
    const masterGain = ctx.createGain();
    masterGain.gain.value = 0; // до start() и во время плавного fade-in тишина

    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -14;
    compressor.knee.value = 14;
    compressor.ratio.value = 3;
    compressor.attack.value = 0.025;
    compressor.release.value = 0.35;

    const dryBus = ctx.createGain();
    dryBus.gain.value = 1;
    const reverbInput = ctx.createGain();
    reverbInput.gain.value = 1;
    const sumBus = ctx.createGain();
    sumBus.gain.value = 1;

    const toneHighpass = ctx.createBiquadFilter();
    toneHighpass.type = 'highpass';
    toneHighpass.frequency.value = 28;
    toneHighpass.Q.value = 0.5;

    const toneLowpass = ctx.createBiquadFilter();
    toneLowpass.type = 'lowpass';
    toneLowpass.frequency.value = profile.masterLowpass * (this.moving ? MOTION_FILTER_FACTOR : 1);
    toneLowpass.Q.value = 0.45;

    const toneHighShelf = ctx.createBiquadFilter();
    toneHighShelf.type = 'highshelf';
    toneHighShelf.frequency.value = 5200;
    toneHighShelf.gain.value = profile.masterShelfDb;
    toneHighShelf.Q.value = 0.5;

    // --- Реверберация -----------------------------------------------------
    const reverbHighpass = ctx.createBiquadFilter();
    reverbHighpass.type = 'highpass';
    reverbHighpass.frequency.value = REVERB_HIGHPASS;
    reverbHighpass.Q.value = 0.5;

    const convolver = ctx.createConvolver();
    convolver.normalize = true;
    convolver.buffer = createReverbImpulse(ctx);

    const reverbReturn = ctx.createGain();
    reverbReturn.gain.value = REVERB_RETURN;

    dryBus.connect(sumBus);
    reverbInput.connect(reverbHighpass);
    reverbHighpass.connect(convolver);
    convolver.connect(reverbReturn);
    reverbReturn.connect(sumBus);

    sumBus
      .connect(toneHighpass)
      .connect(toneLowpass)
      .connect(toneHighShelf)
      .connect(compressor)
      .connect(masterGain)
      .connect(ctx.destination);

    // --- Воздух зала ------------------------------------------------------
    const airSource = ctx.createBufferSource();
    airSource.buffer = createAirNoiseBuffer(ctx);
    airSource.loop = true;
    sources.push(airSource);

    const airHighpass = ctx.createBiquadFilter();
    airHighpass.type = 'highpass';
    airHighpass.frequency.value = profile.airHighpass;
    airHighpass.Q.value = 0.5;

    const airLowpass = ctx.createBiquadFilter();
    airLowpass.type = 'lowpass';
    airLowpass.frequency.value = profile.airLowpass;
    airLowpass.Q.value = 0.4;

    const airTremoloGain = ctx.createGain();
    airTremoloGain.gain.value = AIR_TREMOLO_BASE;

    const airLevelGain = ctx.createGain();
    airLevelGain.gain.value = profile.airLevel;

    airSource.connect(airHighpass).connect(airLowpass).connect(airTremoloGain).connect(airLevelGain);
    airLevelGain.connect(dryBus);

    const airSend = ctx.createGain();
    airSend.gain.value = AIR_REVERB_SEND;
    airLevelGain.connect(airSend);
    airSend.connect(reverbInput);

    addLfo(airTremoloGain.gain, AIR_TREMOLO_RATE, AIR_TREMOLO_DEPTH);
    addLfo(airLowpass.detune, AIR_FILTER_LFO_RATE, AIR_FILTER_LFO_DEPTH);

    // --- Низкий дрон ------------------------------------------------------
    const droneFilter = ctx.createBiquadFilter();
    droneFilter.type = 'lowpass';
    droneFilter.frequency.value = profile.droneCutoff;
    droneFilter.Q.value = 0.6;

    const droneLevelGain = ctx.createGain();
    droneLevelGain.gain.value = profile.droneLevel;

    for (const spec of DRONE_VOICES) {
      const oscillator = ctx.createOscillator();
      oscillator.type = spec.type;
      oscillator.frequency.value = midiToFrequency(spec.midi);
      oscillator.detune.value = spec.detune;

      const voiceGain = ctx.createGain();
      voiceGain.gain.value = spec.gain;

      const panner = ctx.createStereoPanner();
      panner.pan.value = spec.pan;

      oscillator.connect(voiceGain).connect(panner).connect(droneFilter);
      addLfo(voiceGain.gain, spec.lfoRate, spec.lfoDepth);
      sources.push(oscillator);
    }

    droneFilter.connect(droneLevelGain);
    droneLevelGain.connect(dryBus);

    const droneSend = ctx.createGain();
    droneSend.gain.value = DRONE_REVERB_SEND;
    droneLevelGain.connect(droneSend);
    droneSend.connect(reverbInput);

    addLfo(droneFilter.detune, DRONE_FILTER_LFO_RATE, DRONE_FILTER_LFO_DEPTH);

    // --- Пэды -------------------------------------------------------------
    const padFilter = ctx.createBiquadFilter();
    padFilter.type = 'lowpass';
    padFilter.frequency.value = profile.padCutoff;
    padFilter.Q.value = 0.65;

    const padHighpass = ctx.createBiquadFilter();
    padHighpass.type = 'highpass';
    padHighpass.frequency.value = 95;
    padHighpass.Q.value = 0.5;

    const padLevelGain = ctx.createGain();
    padLevelGain.gain.value = profile.padLevel;

    const padFilterLfoDepth = addLfo(padFilter.detune, PAD_FILTER_LFO_RATE, profile.padLfoCents);

    padFilter.connect(padHighpass).connect(padLevelGain);
    padLevelGain.connect(dryBus);

    const padSend = ctx.createGain();
    padSend.gain.value = PAD_REVERB_SEND;
    padLevelGain.connect(padSend);
    padSend.connect(reverbInput);

    const padLayers: PadLayer[] = [];
    const firstChord = profile.chords[0];

    for (let layerIndex = 0; layerIndex < PAD_LAYER_COUNT; layerIndex += 1) {
      const layerGain = ctx.createGain();
      layerGain.gain.value = 0;
      layerGain.connect(padFilter);

      const voices: PadVoice[] = [];

      for (let voiceIndex = 0; voiceIndex < PAD_VOICE_COUNT; voiceIndex += 1) {
        const note = firstChord[voiceIndex] ?? [50, 0.5];
        const frequency = midiToFrequency(note[0]);

        const sineOsc = ctx.createOscillator();
        sineOsc.type = 'sine';
        sineOsc.frequency.value = frequency;
        sineOsc.detune.value = 4;

        const triangleOsc = ctx.createOscillator();
        triangleOsc.type = 'triangle';
        triangleOsc.frequency.value = frequency;
        triangleOsc.detune.value = -6;

        const triangleGain = ctx.createGain();
        triangleGain.gain.value = profile.padTriangle;

        const voiceGain = ctx.createGain();
        voiceGain.gain.value = note[1] * PAD_NOTE_GAIN;

        const panner = ctx.createStereoPanner();
        panner.pan.value = PAD_VOICE_PANS[voiceIndex] ?? 0;

        sineOsc.connect(voiceGain);
        triangleOsc.connect(triangleGain);
        triangleGain.connect(voiceGain);
        voiceGain.connect(panner);
        panner.connect(layerGain);

        sources.push(sineOsc, triangleOsc);
        voices.push({ sineOsc, triangleOsc, triangleGain, voiceGain });
      }

      padLayers.push({ gain: layerGain, voices });
    }

    // --- Колокольчиковое мерцание ----------------------------------------
    const shimmerFilter = ctx.createBiquadFilter();
    shimmerFilter.type = 'lowpass';
    shimmerFilter.frequency.value = profile.shimmerCutoff;
    shimmerFilter.Q.value = 0.45;

    const shimmerLevelGain = ctx.createGain();
    shimmerLevelGain.gain.value = profile.shimmerLevel;

    shimmerFilter.connect(shimmerLevelGain);

    const shimmerDry = ctx.createGain();
    shimmerDry.gain.value = SHIMMER_DRY_LEVEL;
    shimmerLevelGain.connect(shimmerDry);
    shimmerDry.connect(dryBus);

    const shimmerSend = ctx.createGain();
    shimmerSend.gain.value = SHIMMER_REVERB_SEND;
    shimmerLevelGain.connect(shimmerSend);
    shimmerSend.connect(reverbInput);

    // Короткий delay с затухающей обратной связью; эхо уходит только в реверб.
    const shimmerDelay = ctx.createDelay(1.2);
    shimmerDelay.delayTime.value = SHIMMER_DELAY_TIME;

    const delayWet = ctx.createGain();
    delayWet.gain.value = SHIMMER_DELAY_WET;

    const delayFeedback = ctx.createGain();
    delayFeedback.gain.value = SHIMMER_DELAY_FEEDBACK;

    const delayFeedbackFilter = ctx.createBiquadFilter();
    delayFeedbackFilter.type = 'lowpass';
    delayFeedbackFilter.frequency.value = SHIMMER_DELAY_LOWPASS;
    delayFeedbackFilter.Q.value = 0.5;

    shimmerLevelGain.connect(shimmerDelay);
    shimmerDelay.connect(delayWet);
    delayWet.connect(reverbInput);
    shimmerDelay.connect(delayFeedback);
    delayFeedback.connect(delayFeedbackFilter);
    delayFeedbackFilter.connect(shimmerDelay);

    return {
      ctx,
      masterGain,
      toneLowpass,
      toneHighShelf,
      dryBus,
      reverbInput,
      padLayers,
      padFilter,
      padFilterLfoDepth,
      padLevelGain,
      airHighpass,
      airLowpass,
      airLevelGain,
      droneFilter,
      droneLevelGain,
      shimmerFilter,
      shimmerLevelGain,
      footstepNoise: createWhiteNoiseBuffer(ctx, 1, 1),
      sources,
    };
  }
}
