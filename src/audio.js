// WebAudio SFX + John's tracks (OGG with MP3 fallback via canPlayType).
// First user gesture calls Snd.start() to unlock playback. M toggles mute.
//
// MUSIC: John's battle track only (never the Wadget soundtrack).
// audio/<name>.ogg + audio/<name>.mp3 into the repo and set the names below, e.g.
//   const MUSIC = { title: 'audio/title', fight: 'audio/fight' };
// The OGG/MP3 pick (canPlayType), first-key unlock, fades and M-to-mute are already wired.
const MUSIC = { title: 'audio/battle', fight: 'audio/battle' }; // John's track (OGG + MP3 fallback)
const Snd = {
  ctx: null, muted: false, ready: false, unlocked: false,
  titleAud: null, gameAud: null, musicMode: 'title',
  start() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
    } else {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    this.ready = !!this.ctx;
    this.unlocked = true;
    this._makeTracks();
    this._kickMusic();
  },
  _pick(base) {
    const a = document.createElement('audio');
    const ogg = a.canPlayType('audio/ogg; codecs="vorbis"') || a.canPlayType('audio/ogg; codecs="opus"');
    return ogg ? base + '.ogg' : base + '.mp3';
  },
  _makeTracks() {
    if (this._made) return; this._made = true;
    const make = (base) => {
      if (!base) return null;
      const a = new Audio(this._pick(base));
      a.loop = true;
      a.preload = 'auto';
      a.volume = 0;
      return a;
    };
    this.titleAud = make(MUSIC.title);
    // same file for title and fight: one looping element, never restarted between screens
    this.gameAud = MUSIC.fight === MUSIC.title ? this.titleAud : make(MUSIC.fight);
  },
  setScene(mode) {
    this.musicMode = (mode === 'title' || mode === 'end') ? 'title' : 'game';
  },
  _kickMusic() {
    if (!this.unlocked || this.muted) return;
    const a = this.musicMode === 'title' ? this.titleAud : this.gameAud;
    if (a && a.paused) {
      const p = a.play();
      if (p && p.catch) p.catch(() => {});
    }
  },
  update(dt) {
    if (!this.titleAud && !this.gameAud) return;
    const fade = 1.4;
    const tracks = this.gameAud === this.titleAud
      ? [[this.titleAud, this.musicMode === 'title' ? 0.4 : 0.5]]
      : [[this.titleAud, this.musicMode === 'title' ? 0.46 : 0], [this.gameAud, this.musicMode === 'game' ? 0.42 : 0]];
    for (const [a, vol] of tracks) {
      if (!a) continue;
      const target = (!this.muted && this.unlocked) ? vol : 0;
      if (a.volume < target) a.volume = Math.min(target, a.volume + dt * fade * Math.max(target, 0.4));
      else if (a.volume > target) a.volume = Math.max(target, a.volume - dt * fade * 0.5);
      if (target > 0.01 && a.paused && this.unlocked && !this.muted) {
        const p = a.play();
        if (p && p.catch) p.catch(() => {});
      }
      if (target <= 0 && a.volume < 0.02 && !a.paused) a.pause();
    }
  },
  setMuted(m) {
    this.muted = m;
    if (m) {
      if (this.titleAud) this.titleAud.pause();
      if (this.gameAud) this.gameAud.pause();
    } else {
      if (!this.unlocked) this.start();
      else this._kickMusic();
    }
  },
  toggleMute() { this.setMuted(!this.muted); return this.muted; },
  _out() { if (!this.ctx || this.muted) return null; if (this.ctx.state === 'suspended') this.ctx.resume(); return this.ctx; },
  tone(freq, dur, type = 'square', vol = 0.08, slide = 0) {
    const c = this._out(); if (!c) return;
    const o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, c.currentTime);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, slide), c.currentTime + dur);
    g.gain.setValueAtTime(vol, c.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + dur);
    o.connect(g); g.connect(c.destination); o.start(); o.stop(c.currentTime + dur + 0.02);
  },
  noise(dur, vol = 0.1, freq = 800, type = 'lowpass') {
    const c = this._out(); if (!c) return;
    if (!this._nb) { this._nb = c.createBuffer(1, c.sampleRate * 2, c.sampleRate); const d = this._nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    const n = c.createBufferSource(); n.buffer = this._nb;
    const f = c.createBiquadFilter(); f.type = type; f.frequency.value = freq;
    const g = c.createGain(); g.gain.setValueAtTime(vol, c.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + dur);
    n.connect(f); f.connect(g); g.connect(c.destination); n.start(0, Math.random()); n.stop(c.currentTime + dur + 0.05);
  },
  whoosh(p = 1) { this.noise(0.16, 0.12, 1500 * p, 'bandpass'); this.tone(480 * p, 0.12, 'sine', 0.03, 170 * p); },
  hit(big) { this.noise(big ? 0.24 : 0.12, big ? 0.32 : 0.2, 1100, 'lowpass'); this.tone(big ? 110 : 180, big ? 0.24 : 0.12, 'square', 0.08, 45); this.noise(0.06, 0.12, 3200, 'highpass'); },
  metal() { this.tone(1150 + Math.random() * 300, 0.2, 'triangle', 0.05, 700); this.noise(0.07, 0.12, 2800, 'highpass'); },
  hurt() { this.tone(230, 0.25, 'sawtooth', 0.09, 70); this.noise(0.14, 0.18, 700); },
  roll() { this.noise(0.22, 0.08, 500, 'lowpass'); },
  slam() { this.noise(0.8, 0.42, 220, 'lowpass'); this.tone(50, 0.8, 'sine', 0.34, 24); this.noise(0.3, 0.15, 1800, 'bandpass'); },
  boom() { this.noise(1.2, 0.45, 180, 'lowpass'); this.tone(40, 1.2, 'sine', 0.35, 20); },
  zap() { this.tone(1400, 0.14, 'sawtooth', 0.035, 300); },
  laser() { this.tone(900, 0.5, 'sawtooth', 0.05, 2200); this.noise(0.5, 0.06, 3000, 'bandpass'); },
  orbGo() { this.tone(300, 0.12, 'square', 0.035, 900); setTimeout(() => this.tone(600, 0.1, 'square', 0.03, 1200), 70); },
  orbBack() { this.tone(900, 0.12, 'square', 0.03, 300); },
  orbDie() { this.noise(0.25, 0.14, 1500, 'bandpass'); this.tone(500, 0.2, 'square', 0.04, 80); },
  chitter() { this.tone(2200 + Math.random() * 800, 0.03, 'square', 0.012); },
  overcharge() { this.tone(120, 0.9, 'sawtooth', 0.09, 1600); this.noise(0.9, 0.2, 2400, 'bandpass'); setTimeout(() => this.boom(), 420); },
  fury() { this.tone(70, 1.6, 'sawtooth', 0.16, 35); this.tone(140, 1.4, 'sawtooth', 0.08, 900); this.noise(1.6, 0.3, 600, 'lowpass'); this.noise(1.2, 0.15, 3000, 'bandpass'); },
  roar(long) { const d = long ? 2.4 : 1.1; this.noise(d, 0.28, 380, 'lowpass'); this.tone(66, d, 'sawtooth', 0.12, 34); this.tone(98, d * 0.9, 'square', 0.05, 50); },
  qte() { this.tone(880, 0.1, 'square', 0.05); setTimeout(() => this.tone(1320, 0.14, 'square', 0.05), 90); },
  qteOk() { this.tone(660, 0.1, 'triangle', 0.07, 1320); },
  step() { this.noise(0.12, 0.2, 120, 'lowpass'); },
  pickup() { this.tone(700, 0.08, 'sine', 0.05, 1400); },
  win() { this.tone(392, 0.3, 'triangle', 0.08); setTimeout(() => this.tone(523, 0.3, 'triangle', 0.08), 220); setTimeout(() => this.tone(784, 0.8, 'triangle', 0.08), 440); },
  lose() { this.tone(220, 1.0, 'sawtooth', 0.07, 50); },
  ui() { this.tone(660, 0.08, 'square', 0.04, 990); },
};
export default Snd;
