export type SoundEffect = 'flip' | 'slap' | 'gesture' | 'penalty' | 'start' | 'win' | 'enable';

// Um único elemento de mídia conserva a autorização de reprodução entre jogadas.
const clips: Record<SoundEffect, number[]> = {
  flip: [680, 460], slap: [300, 185], gesture: [740, 880],
  penalty: [330, 247, 165], start: [330, 440, 660],
  win: [523, 659, 784, 1047], enable: [660, 880, 660],
};

function makeClip(effect: SoundEffect | 'prime') {
  const notes = effect === 'prime' ? [0] : clips[effect];
  const rate = 24000;
  const length = effect === 'prime' ? 480 : effect === 'flip' || effect === 'slap' ? 1800 : 3600;
  const size = notes.length * length * 2;
  const wav = new DataView(new ArrayBuffer(44 + size));
  const label = (pos: number, text: string) => {
    for (let i = 0; i < text.length; i++) wav.setUint8(pos + i, text.charCodeAt(i));
  };
  label(0, 'RIFF'); wav.setUint32(4, size + 36, true); label(8, 'WAVEfmt ');
  wav.setUint32(16, 16, true); wav.setUint16(20, 1, true); wav.setUint16(22, 1, true);
  wav.setUint32(24, rate, true); wav.setUint32(28, rate * 2, true);
  wav.setUint16(32, 2, true); wav.setUint16(34, 16, true);
  label(36, 'data'); wav.setUint32(40, size, true);
  notes.forEach((note, index) => {
    for (let i = 0; i < length; i++) {
      const envelope = Math.min(1, i / 100) * Math.pow(1 - i / length, 1.5);
      const tone = Math.sin(2 * Math.PI * note * i / rate);
      const sample = effect === 'slap' ? tone * .55 + (Math.random() * 2 - 1) * .45 : tone;
      wav.setInt16(44 + 2 * (index * length + i), 16500 * envelope * sample, true);
    }
  });
  return URL.createObjectURL(new Blob([wav.buffer], {type:'audio/wav'}));
}

// Áudio sintetizado localmente, sem downloads ou acesso ao microfone.
export class GameAudio {
  private context: AudioContext | null = null;
  private master: GainNode | null = null;
  private enabled = true;
  private pending: {effect: SoundEffect; time: number} | null = null;
  private primed = false;
  private media: HTMLAudioElement | null = null;
  private urls = new Map<string,string>();
  private useMedia = false;
  private authorized = false;
  private sequence = 0;

  constructor(private report: (message: string) => void = () => {}) {}

  private previousType: string | null = null;
  private playbackStatus = '';

  // A sessão de mídia é compartilhada pelos dois mecanismos de reprodução.
  private requestPlayback() {
    const unsupported = 'Este navegador não oferece controle do modo silencioso.';
    try {
      const session = (navigator as Navigator & {audioSession?: {type:string}}).audioSession;
      if (!session) { this.playbackStatus = unsupported; return; }
      if (session.type !== 'playback') {
        const previous = session.type;
        session.type = 'playback';
        this.previousType ??= previous;
      }
      this.playbackStatus = session.type === 'playback'
        ? 'O navegador aceitou a sessão de mídia (playback).'
        : 'O navegador não aceitou a sessão de mídia (playback).';
    } catch { this.playbackStatus = 'O navegador bloqueou a configuração da sessão de mídia.'; }
  }

  private releasePlayback() {
    if (this.previousType === null) return;
    try {
      const session = (navigator as Navigator & {audioSession?: {type:string}}).audioSession;
      if (session?.type === 'playback') session.type = this.previousType;
    } catch { /* O navegador pode já ter encerrado a sessão. */ }
    this.previousType = null;
  }

  test() {
    if (!this.enabled) return;
    this.unlock();
    this.report(this.playbackStatus);
    this.play('enable');
  }

  selectMedia(value: boolean) {
    this.useMedia = value;
    this.pending = null;
    this.sequence++;
    this.media?.pause();
    this.authorized = false;
    if (this.master) this.master.gain.value = value || !this.enabled ? 0 : 0.4;
    this.report('');
  }

  private playMedia(effect: SoundEffect | 'prime') {
    const seq = ++this.sequence;
    const failed = () => {
      if (this.sequence !== seq) return;
      this.authorized = false;
      if (effect !== 'prime') {
        this.report('O navegador não iniciou o áudio. Toque em Testar som ou desative o modo de compatibilidade.');
      }
    };
    try {
      const media = this.media ??= new Audio();
      const url = this.urls.get(effect) ?? makeClip(effect);
      this.urls.set(effect, url);
      if (media.src !== url) media.src = url;
      else media.currentTime = 0;
      this.authorized = true;
      void media.play().then(() => {
        if (seq === this.sequence && effect === 'enable') this.report(this.playbackStatus + ' O reprodutor iniciou o som de teste.');
      }).catch(failed);
    } catch { failed(); }
  }

  setEnabled(enabled: boolean) {
    this.enabled = enabled;
    if (!enabled) {
      this.releasePlayback();
      this.pending = null;
      this.sequence++;
      this.media?.pause();
      this.authorized = false;
      this.report('');
    }
    if (this.context && this.master) {
      this.master.gain.setValueAtTime(enabled && !this.useMedia ? 0.4 : 0, this.context.currentTime);
    }
  }

  // A ativação precisa começar no próprio evento de toque, antes da chamada à API.
  unlock() {
    if (!this.enabled) return;
    this.requestPlayback();
    if (this.useMedia) {
      if (!this.authorized) this.playMedia('prime');
      return;
    }
    try {
      if (!this.context || this.context.state === 'closed') {
        const Audio = window.AudioContext || (window as Window & {webkitAudioContext?: typeof AudioContext}).webkitAudioContext;
        if (!Audio) return;
        const ctx = new Audio();
        const master = ctx.createGain();
        master.gain.value = 0.4;
        master.connect(ctx.destination);
        this.context = ctx;
        this.master = master;
        this.primed = false;
        ctx.onstatechange = () => {
          if (ctx !== this.context) return;
          if (ctx.state !== 'running') this.primed = false;
          else this.flush();
        };
      }
      const ctx = this.context;
      // Inclui o estado interrupted do WebKit após interrupções do aparelho.
      if (ctx.state !== 'running') void ctx.resume().then(() => this.flush()).catch(() => {});
      if (!this.primed) {
        const silent = ctx.createBufferSource();
        silent.buffer = ctx.createBuffer(1, 1, ctx.sampleRate);
        silent.connect(ctx.destination);
        silent.onended = () => silent.disconnect();
        silent.start();
        this.primed = ctx.state === 'running';
      }
    } catch { /* Uma nova interação permite tentar novamente. */ }
  }

  resumeIfNeeded() {
    if (!this.enabled || document.hidden) return;
    if (this.media || this.context) this.requestPlayback();
    if (this.context && this.context.state !== 'running' && !document.hidden) this.unlock();
  }

  private flush() {
    if (this.context?.state !== 'running') return;
    const pending = this.pending;
    this.pending = null;
    if (pending && performance.now() - pending.time < 750) this.play(pending.effect);
  }

  play(effect: SoundEffect) {
    if (!this.enabled || document.hidden) return;
    this.requestPlayback();
    if (this.useMedia) { this.playMedia(effect); return; }
    const ctx = this.context;
    const master = this.master;
    if (!ctx || !master) return;
    if (ctx.state !== 'running') {
      this.pending = {effect, time: performance.now()};
      this.unlock();
      return;
    }
    const now = ctx.currentTime;
    const tone = (frequency: number, duration: number, offset = 0, end = frequency, type: OscillatorType = 'sine') => {
      const source = ctx.createOscillator();
      const gain = ctx.createGain();
      source.type = type;
      source.frequency.setValueAtTime(frequency, now + offset);
      source.frequency.exponentialRampToValueAtTime(end, now + offset + duration);
      gain.gain.setValueAtTime(0.001, now + offset);
      gain.gain.exponentialRampToValueAtTime(0.3, now + offset + 0.006);
      gain.gain.exponentialRampToValueAtTime(0.001, now + offset + duration);
      source.connect(gain);
      gain.connect(master);
      source.onended = () => { source.disconnect(); gain.disconnect(); };
      source.start(now + offset);
      source.stop(now + offset + duration);
    };
    const noise = (duration: number, cutoff: number, level: number) => {
      const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * duration), ctx.sampleRate);
      const samples = buffer.getChannelData(0);
      for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = cutoff;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(level, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
      source.connect(filter); filter.connect(gain); gain.connect(master);
      source.onended = () => { source.disconnect(); filter.disconnect(); gain.disconnect(); };
      source.start(now); source.stop(now + duration);
    };
    try {
      switch (effect) {
        case 'flip': noise(0.09, 4200, 0.35); tone(560, 0.065, 0, 340); break;
        case 'slap': noise(0.14, 2400, 0.8); tone(170, 0.12, 0, 55, 'triangle'); break;
        case 'gesture': tone(650, 0.065, 0, 800); break;
        case 'penalty': tone(280, 0.18, 0, 170, 'triangle'); tone(170, 0.22, 0.16, 90, 'triangle'); break;
        case 'start': [330, 440, 660].forEach((f, i) => tone(f, 0.18, i * 0.12)); break;
        case 'win': [523, 659, 784, 1047].forEach((f, i) => tone(f, i === 3 ? 0.5 : 0.22, i * 0.13)); break;
        case 'enable': tone(660, 0.12); tone(880, 0.15, 0.09); break;
      }
    } catch { /* Ignora dispositivos de áudio indisponíveis. */ }
  }

  close() {
    this.releasePlayback();
    this.sequence++;
    this.media?.pause();
    this.media?.removeAttribute('src');
    this.media = null;
    this.urls.forEach(url=>URL.revokeObjectURL(url));
    this.urls.clear();
    this.pending = null;
    if (this.context) this.context.onstatechange = null;
    void this.context?.close().catch(() => {});
    this.context = null;
    this.master = null;
  }
}
