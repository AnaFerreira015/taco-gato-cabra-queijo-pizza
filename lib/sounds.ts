export type SoundEffect = 'flip' | 'slap' | 'gesture' | 'penalty' | 'start' | 'win' | 'enable';

// Áudio sintetizado localmente, sem downloads ou acesso ao microfone.
export class GameAudio {
  private context: AudioContext | null = null;
  private master: GainNode | null = null;
  private enabled = true;
  private pending: {effect: SoundEffect; time: number} | null = null;
  private primed = false;

  setEnabled(enabled: boolean) {
    this.enabled = enabled;
    if (!enabled) this.pending = null;
    if (this.context && this.master) {
      this.master.gain.setValueAtTime(enabled ? 0.4 : 0, this.context.currentTime);
    }
  }

  // A ativação precisa começar no próprio evento de toque, antes da chamada à API.
  unlock() {
    if (!this.enabled) return;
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
    this.pending = null;
    if (this.context) this.context.onstatechange = null;
    void this.context?.close().catch(() => {});
    this.context = null;
    this.master = null;
  }
}
