// Voice for the statue: speaks a script and produces a mouth "openness" level (0..1)
// every frame. It does not try to match real mouth shapes, only the rhythm of speech.
//
// Three sources:
//   speak(text)      browser text-to-speech (Web Speech API), split into sentences
//   playAudio(src)   a recorded voice file; the mouth follows its loudness
//   simulate(text)   silent: animates the mouth for the time the text would take
//
// Events (addEventListener): 'start', 'end', 'sentence' (detail: { index, text }).

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));

export class MaryVoice extends EventTarget {
  constructor() {
    super();
    this.speaking = false;
    this.level = 0;
    this._mode = null;        // 'tts' | 'audio' | 'sim' | null
    this._active = false;     // a syllable stream is running (tts/sim)
    this._rate = 1;
    this._syl = { phase: 1, len: 0.2, peak: 0.7 };
    this._simUntil = 0;
    this._run = 0;            // increments on every new request so stale callbacks are ignored
    this._audio = null;
    this._ctx = null;
    this._analyser = null;
    this._buf = null;
    this.hasTTS = typeof window !== 'undefined' && 'speechSynthesis' in window;
    if (this.hasTTS) {
      // voices load asynchronously in Chrome
      speechSynthesis.getVoices();
      speechSynthesis.addEventListener?.('voiceschanged', () => this.dispatchEvent(new Event('voiceschanged')));
    }
  }

  /** Available browser voices, optionally filtered by a language prefix like 'en' or 'vi'. */
  getVoices(lang) {
    if (!this.hasTTS) return [];
    const all = speechSynthesis.getVoices();
    return lang ? all.filter(v => v.lang.toLowerCase().startsWith(lang.toLowerCase())) : all;
  }

  /**
   * Speak a script with text-to-speech.
   * @param {string} text
   * @param {{lang?: string, voice?: SpeechSynthesisVoice|string, rate?: number, pitch?: number, volume?: number}} [opts]
   * @returns {Promise<void>} resolves when finished or stopped
   */
  speak(text, opts = {}) {
    this.stop();
    const run = ++this._run;
    const sentences = splitSentences(text);
    if (!sentences.length) return Promise.resolve();
    if (!this.hasTTS) return this.simulate(text, opts);

    this._mode = 'tts';
    this._rate = opts.rate ?? 1;
    this._begin();

    const voice = typeof opts.voice === 'string'
      ? speechSynthesis.getVoices().find(v => v.name === opts.voice || v.voiceURI === opts.voice)
      : opts.voice;

    return new Promise((resolve) => {
      this._resolve = resolve;
      let i = 0;
      const next = () => {
        if (run !== this._run) return;
        if (i >= sentences.length) { this._finish(); return; }
        const index = i++;
        const s = sentences[index];
        const u = new SpeechSynthesisUtterance(s);
        if (voice) u.voice = voice;
        u.lang = opts.lang || voice?.lang || document.documentElement.lang || 'en-US';
        u.rate = this._rate;
        u.pitch = opts.pitch ?? 1;
        u.volume = opts.volume ?? 1;
        let started = false;
        // If the engine never starts (no voices installed, blocked autoplay) animate silently instead.
        const watchdog = setTimeout(() => {
          if (run !== this._run || started) return;
          speechSynthesis.cancel();
          this._simulateChunk(s, run).then(next);
        }, 2500);
        u.onstart = () => {
          started = true;
          clearTimeout(watchdog);
          if (run !== this._run) return;
          this._active = true;
          this._newSyllable(true);
          this.dispatchEvent(new CustomEvent('sentence', { detail: { index, text: s } }));
        };
        u.onboundary = (e) => {
          // re-sync the syllable rhythm to real word starts when the engine reports them
          if (run === this._run && e.name !== 'sentence') this._newSyllable(true);
        };
        u.onend = () => {
          clearTimeout(watchdog);
          if (run !== this._run) return;
          this._active = false;
          if (!started) { this._simulateChunk(s, run).then(next); return; }
          next();
        };
        u.onerror = (e) => {
          clearTimeout(watchdog);
          if (run !== this._run) return;
          this._active = false;
          if (e.error === 'interrupted' || e.error === 'canceled') return;
          // e.g. 'not-allowed' before a user click, or 'synthesis-failed': keep the mouth moving anyway
          this._simulateChunk(s, run).then(next);
        };
        speechSynthesis.speak(u);
      };
      // Chrome can be left in a paused state; make sure the queue runs.
      speechSynthesis.cancel();
      speechSynthesis.resume();
      next();
    });
  }

  /**
   * Play a recorded voice; the mouth opens with the loudness of the sound.
   * @param {string|Blob|HTMLAudioElement} src
   * @returns {Promise<void>}
   */
  async playAudio(src) {
    this.stop();
    const run = ++this._run;
    let el = src;
    if (!(src instanceof HTMLMediaElement)) {
      el = new Audio();
      el.crossOrigin = 'anonymous';
      el.src = src instanceof Blob ? URL.createObjectURL(src) : src;
    }
    this._ctx ??= new (window.AudioContext || window.webkitAudioContext)();
    if (this._ctx.state === 'suspended') await this._ctx.resume();
    if (!el._marySource) {
      el._marySource = this._ctx.createMediaElementSource(el);
    }
    this._analyser = this._ctx.createAnalyser();
    this._analyser.fftSize = 1024;
    this._buf = new Float32Array(this._analyser.fftSize);
    el._marySource.disconnect();
    el._marySource.connect(this._analyser);
    this._analyser.connect(this._ctx.destination);
    this._audio = el;
    this._mode = 'audio';
    this._begin();
    return new Promise((resolve, reject) => {
      this._resolve = resolve;
      el.onended = () => { if (run === this._run) this._finish(); };
      el.onerror = () => { if (run === this._run) { this._finish(); reject(new Error('Could not play audio')); } };
      el.play().catch((err) => { if (run === this._run) { this._finish(); reject(err); } });
    });
  }

  /** Move the mouth for as long as the text would take to say, without sound. */
  simulate(text, opts = {}) {
    this.stop();
    const run = ++this._run;
    this._mode = 'sim';
    this._rate = opts.rate ?? 1;
    this._begin();
    return new Promise((resolve) => {
      this._resolve = resolve;
      const sentences = splitSentences(text);
      let i = 0;
      const next = () => {
        if (run !== this._run) return;
        if (i >= sentences.length) { this._finish(); return; }
        const index = i++;
        this.dispatchEvent(new CustomEvent('sentence', { detail: { index, text: sentences[index] } }));
        this._simulateChunk(sentences[index], run).then(() => setTimeout(next, 280 / this._rate));
      };
      next();
    });
  }

  stop() {
    this._run++;
    if (this.hasTTS && this._mode === 'tts') speechSynthesis.cancel();
    if (this._audio) { this._audio.pause(); this._audio = null; }
    clearTimeout(this._simTimer);
    if (this.speaking) this._finish();
    this._active = false;
    this._mode = null;
  }

  /** Called every frame by the statue. Returns mouth openness 0..1. */
  update(dt) {
    let target = 0;
    if (this._mode === 'audio' && this._analyser) {
      this._analyser.getFloatTimeDomainData(this._buf);
      let sum = 0;
      for (let i = 0; i < this._buf.length; i++) sum += this._buf[i] * this._buf[i];
      const rms = Math.sqrt(sum / this._buf.length);
      target = clamp((rms - 0.012) * 7);
    } else if (this._active) {
      const s = this._syl;
      s.phase += dt / s.len;
      if (s.phase >= 1) this._newSyllable(false);
      // open quickly, close a little slower: shaped like a spoken syllable
      const p = s.phase;
      const env = p < 0.35 ? Math.sin((p / 0.35) * Math.PI / 2) : Math.cos(((p - 0.35) / 0.65) * Math.PI / 2);
      target = s.peak * Math.pow(Math.max(0, env), 0.8);
    }
    this.level = target;
    return target;
  }

  // ----- internals -----
  _begin() {
    this.speaking = true;
    this.dispatchEvent(new Event('start'));
  }

  _finish() {
    this._active = false;
    const was = this.speaking;
    this.speaking = false;
    this._mode = null;
    const r = this._resolve; this._resolve = null;
    if (was) this.dispatchEvent(new Event('end'));
    r?.();
  }

  _newSyllable(wordStart) {
    const s = this._syl;
    s.phase = 0;
    // roughly 4-6 syllables per second at rate 1
    s.len = (0.13 + Math.random() * 0.11) / this._rate;
    const r = Math.random();
    if (r < 0.14 && !wordStart) s.peak = 0.12 + Math.random() * 0.1;   // closed consonants (m, b, p)
    else if (r < 0.3) s.peak = 0.95 + Math.random() * 0.1;            // open vowels (a, o)
    else s.peak = 0.45 + Math.random() * 0.4;
  }

  _simulateChunk(text, run) {
    const words = text.trim().split(/\s+/).filter(Boolean).length;
    const ms = Math.max(600, (words / 2.6) * 1000 / this._rate);
    this._active = true;
    this._newSyllable(true);
    return new Promise((resolve) => {
      this._simTimer = setTimeout(() => {
        if (run !== this._run) return;
        this._active = false;
        resolve();
      }, ms);
    });
  }
}

/** Splits a script into sentences so long texts speak reliably and pause naturally. */
export function splitSentences(text) {
  return String(text || '')
    .split(/\n+/)
    .flatMap(line => line.replace(/\s+/g, ' ').split(/(?<=[.!?;:…。！？])\s+/))
    .map(s => s.trim())
    .filter(Boolean);
}
