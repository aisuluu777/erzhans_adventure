// Звук: короткие эффекты синтезируются WebAudio (файлы не нужны), музыка локаций — mp3 из
// public/assets/audio/music_<id>.mp3, если файл указан в MUSIC (музыка — Higgsfield, ElevenLabs Music).
// Во время диалога музыка приглушается.
export const MUSIC = {
  home: 'audio/music_home.mp3',
  city: 'audio/music_city.mp3',
  park: 'audio/music_park.mp3',
  party: 'audio/music_party.mp3',
};

const MUTE_KEY = 'erzhans-adventure-muted';

export default class Audio {
  constructor() {
    this.ctx = null;
    this.music = null;
    this.musicId = null;
    try {
      this.muted = localStorage.getItem(MUTE_KEY) === '1';
    } catch {
      this.muted = false;
    }
  }

  // AudioContext можно создать только после жеста пользователя (клик «Новая игра»)
  unlock() {
    if (this.ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.35;
    this.master.connect(this.ctx.destination);
  }

  setMuted(m) {
    this.muted = m;
    try {
      localStorage.setItem(MUTE_KEY, m ? '1' : '0');
    } catch {
      /* без сохранения настройки */
    }
    if (this.master) this.master.gain.value = m ? 0 : 0.35;
    if (this.music) this.music.muted = m;
  }

  tone(freq, start, dur, type = 'square', vol = 0.25, slideTo = null) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime + start;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g).connect(this.master);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  // короткий «голос» в начале реплики: у каждого говорящего своя высота
  blip(speaker) {
    const base = { narrator: 660, erzhan: 330, levi: 280, spiderman: 520 }[speaker] || 440;
    this.tone(base, 0, 0.06, 'square', 0.08);
  }

  pickup() {
    [784, 988, 1318].forEach((f, i) => this.tone(f, i * 0.06, 0.12, 'square', 0.12));
  }

  quest() {
    [523, 659, 784, 1046].forEach((f, i) => this.tone(f, i * 0.09, 0.2, 'triangle', 0.25));
  }

  locked() {
    this.tone(220, 0, 0.18, 'sawtooth', 0.1, 140);
  }

  wrong() {
    this.tone(196, 0, 0.12, 'square', 0.15);
    this.tone(147, 0.13, 0.22, 'square', 0.15);
  }

  // «задуть свечи»: шипящий выдох (шум через полосовой фильтр)
  blow() {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const dur = 0.9;
    const buf = this.ctx.createBuffer(1, Math.floor(this.ctx.sampleRate * dur), this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.Q.value = 0.7;
    f.frequency.setValueAtTime(1100, t);
    f.frequency.exponentialRampToValueAtTime(380, t + dur);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, t);
    g.gain.exponentialRampToValueAtTime(0.6, t + 0.1);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(f).connect(g).connect(this.master);
    src.start(t);
    src.stop(t + dur);
  }

  fanfare() {
    const notes = [523, 523, 523, 698, 880, 784, 698, 1046];
    notes.forEach((f, i) => this.tone(f, i * 0.13, 0.22, 'triangle', 0.25));
  }

  tick() {
    this.tone(1200, 0, 0.03, 'square', 0.05);
  }

  playMusic(id) {
    if (this.musicId === id) return;
    this.musicId = id;
    this.music?.pause();
    this.music = null;
    const file = MUSIC[id];
    if (!file) return;
    this.music = new window.Audio(`assets/${file}`);
    this.music.loop = true;
    this.music.volume = 0.5;
    this.music.muted = this.muted;
    this.music.play().catch(() => {});
  }

  duck(on) {
    if (this.music) this.music.volume = on ? 0.2 : 0.5;
  }
}
