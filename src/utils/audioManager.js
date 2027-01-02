import { AUDIO_CONFIG, AUDIO_STORAGE_KEY } from "../config/audioConfig.js";

/**
 * 統一管理 BGM 與音效嘅單例模組
 * - 支援自動偵測 public/assets/audio/ 自訂音檔，若唔存在就自動 fallback 去 Web Audio 合成聲
 * - 預設靜音（Mute），並將開關狀態保存喺 localStorage
 * - 分頁切到背景時自動暫停 BGM，返嚟自動恢復
 * - 播放 SSR 音效期間自動 ducking BGM
 */

function readInitialEnabled() {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(AUDIO_STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

class AudioManager {
  constructor() {
    this.enabled = readInitialEnabled();
    this.ctx = null;
    this.bgmGain = null;
    this.sfxGain = null;
    this.noiseBuffer = null;

    // 已解碼嘅自訂音效快取：key -> AudioBuffer | null (null 代表唔存在/載入失敗，用合成聲)
    this.bufferCache = new Map();
    this.bufferLoading = new Map();
    this.assetsChecked = false;

    // BGM 播放狀態
    this.bgmCustomAudio = null; // HTMLAudioElement（自訂 bgm.mp3）
    this.bgmCustomStatus = "unknown"; // "unknown" | "ready" | "missing"
    this.bgmSynthTimer = null;
    this.bgmStep = 0;
    this.bgmRunning = false;
    this.duckTimer = null;
    this.ducking = false;

    // 訂閱者（畀 React UI 同步狀態）
    this.listeners = new Set();

    // 延遲解鎖同頁面隱藏監聽
    this.visibilityBound = false;
    this.unlockBound = false;
    this.ssrTimeout = null;
  }

  subscribe(listener) {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  notify() {
    for (const fn of this.listeners) {
      try {
        fn(this.enabled);
      } catch {
        // ignore listener errors
      }
    }
  }

  isEnabled() {
    return this.enabled;
  }

  ensureContext() {
    if (typeof window === "undefined") return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();

      this.bgmGain = this.ctx.createGain();
      this.bgmGain.gain.value = AUDIO_CONFIG.volumes.bgm;
      this.bgmGain.connect(this.ctx.destination);

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = 1;
      this.sfxGain.connect(this.ctx.destination);
    }

    if (this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }

    this.bindGlobalListeners();
    return this.ctx;
  }

  bindGlobalListeners() {
    if (typeof document === "undefined") return;

    if (!this.visibilityBound) {
      this.visibilityBound = true;
      document.addEventListener("visibilitychange", () => {
        if (document.hidden) {
          this.pauseBgm();
        } else if (this.enabled) {
          this.ensureContext();
          this.startBgm();
        }
      });
    }

    // 如果用戶上次開咗聲音，重新載入頁面後喺第一次互動自動解鎖 AudioContext 同開 BGM
    if (!this.unlockBound) {
      this.unlockBound = true;
      const unlockOnce = () => {
        if (!this.enabled) return;
        this.ensureContext();
        this.preloadCustomAssets();
        if (!document.hidden) {
          this.startBgm();
        }
      };
      window.addEventListener("pointerdown", unlockOnce, { passive: true });
      window.addEventListener("keydown", unlockOnce, { passive: true });
    }
  }

  init() {
    this.bindGlobalListeners();
  }

  setEnabled(next) {
    const enabled = Boolean(next);
    this.enabled = enabled;
    try {
      window.localStorage.setItem(AUDIO_STORAGE_KEY, enabled ? "1" : "0");
    } catch {
      // ignore storage errors
    }

    if (enabled) {
      this.ensureContext();
      this.preloadCustomAssets();
      if (typeof document === "undefined" || !document.hidden) {
        this.startBgm();
      }
      // 開聲嗰一下播一粒輕巧提示音，畀用戶即時知道已經開咗
      this.playSfx("packSelect", { volumeScale: 0.55 });
    } else {
      this.stopBgm();
      if (this.ssrTimeout) {
        clearTimeout(this.ssrTimeout);
        this.ssrTimeout = null;
      }
    }

    this.notify();
  }

  toggle() {
    this.setEnabled(!this.enabled);
    return this.enabled;
  }

  getNoiseBuffer(ctx) {
    if (this.noiseBuffer && this.noiseBuffer.sampleRate === ctx.sampleRate) {
      return this.noiseBuffer;
    }
    const length = Math.floor(ctx.sampleRate * 1.2);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buffer;
    return buffer;
  }

  async loadAudioBuffer(key) {
    if (this.bufferCache.has(key)) return this.bufferCache.get(key);
    if (this.bufferLoading.has(key)) return this.bufferLoading.get(key);

    const url = AUDIO_CONFIG.files[key];
    if (!url) {
      this.bufferCache.set(key, null);
      return null;
    }

    const promise = (async () => {
      try {
        const res = await fetch(url, { method: "GET", cache: "force-cache" });
        if (!res.ok) {
          this.bufferCache.set(key, null);
          return null;
        }
        // Vite SPA dev server 對唔存在檔案會回傳 index.html (200 text/html)，必須檢查 content-type
        const contentType = (res.headers.get("content-type") || "").toLowerCase();
        if (
          contentType.includes("text/html") ||
          contentType.includes("application/json")
        ) {
          this.bufferCache.set(key, null);
          return null;
        }
        const arrayBuffer = await res.arrayBuffer();
        const ctx = this.ensureContext();
        if (!ctx) {
          this.bufferCache.set(key, null);
          return null;
        }
        const decoded = await ctx.decodeAudioData(arrayBuffer.slice(0));
        this.bufferCache.set(key, decoded);
        return decoded;
      } catch {
        this.bufferCache.set(key, null);
        return null;
      } finally {
        this.bufferLoading.delete(key);
      }
    })();

    this.bufferLoading.set(key, promise);
    return promise;
  }

  async checkCustomBgm() {
    if (this.bgmCustomStatus !== "unknown") return this.bgmCustomStatus === "ready";
    const url = AUDIO_CONFIG.files.bgm;
    if (!url) {
      this.bgmCustomStatus = "missing";
      return false;
    }
    try {
      const res = await fetch(url, { method: "HEAD", cache: "force-cache" });
      const contentType = (res.headers.get("content-type") || "").toLowerCase();
      if (
        !res.ok ||
        contentType.includes("text/html") ||
        contentType.includes("application/json")
      ) {
        this.bgmCustomStatus = "missing";
        return false;
      }
      const audio = new Audio(url);
      audio.loop = true;
      audio.preload = "auto";
      audio.volume = this.getTargetBgmVolume();
      this.bgmCustomAudio = audio;
      this.bgmCustomStatus = "ready";
      return true;
    } catch {
      this.bgmCustomStatus = "missing";
      return false;
    }
  }

  preloadCustomAssets() {
    if (this.assetsChecked) return;
    this.assetsChecked = true;
    this.checkCustomBgm();
    const sfxKeys = [
      "login",
      "checkin",
      "draw",
      "packSelect",
      "packTear",
      "cardFlip",
      "cardSwipe",
      "ssrReveal",
    ];
    for (const key of sfxKeys) {
      this.loadAudioBuffer(key);
    }
  }

  getTargetBgmVolume() {
    const base = AUDIO_CONFIG.volumes.bgm;
    return this.ducking ? base * AUDIO_CONFIG.ssrDucking.bgmFactor : base;
  }

  applyBgmGain(target, durationMs = 200) {
    if (this.bgmCustomAudio) {
      // 平滑淡入淡出 HTMLAudioElement 音量
      const start = this.bgmCustomAudio.volume;
      const startTime = performance.now();
      const step = (now) => {
        if (!this.bgmCustomAudio) return;
        const p = Math.min(1, (now - startTime) / Math.max(16, durationMs));
        this.bgmCustomAudio.volume = Math.max(
          0,
          Math.min(1, start + (target - start) * p)
        );
        if (p < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    }
    if (this.bgmGain && this.ctx) {
      const now = this.ctx.currentTime;
      this.bgmGain.gain.cancelScheduledValues(now);
      this.bgmGain.gain.setValueAtTime(this.bgmGain.gain.value, now);
      this.bgmGain.gain.linearRampToValueAtTime(
        Math.max(0.0001, target),
        now + Math.max(0.02, durationMs / 1000)
      );
    }
  }

  duckBgm() {
    if (!this.enabled) return;
    this.ducking = true;
    const { bgmFactor, holdMs, fadeDownMs, fadeUpMs } = AUDIO_CONFIG.ssrDucking;
    this.applyBgmGain(AUDIO_CONFIG.volumes.bgm * bgmFactor, fadeDownMs);
    if (this.duckTimer) clearTimeout(this.duckTimer);
    this.duckTimer = window.setTimeout(() => {
      this.duckTimer = null;
      this.ducking = false;
      if (this.enabled) {
        this.applyBgmGain(AUDIO_CONFIG.volumes.bgm, fadeUpMs);
      }
    }, holdMs);
  }

  async startBgm() {
    if (!this.enabled || this.bgmRunning) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    this.bgmRunning = true;
    const hasCustom = await this.checkCustomBgm();
    if (!this.enabled || !this.bgmRunning) return;

    if (hasCustom && this.bgmCustomAudio) {
      this.bgmCustomAudio.volume = this.getTargetBgmVolume();
      this.bgmCustomAudio.play().catch(() => {
        // 如果自訂檔案播放失敗，fallback 去合成 BGM
        this.startSynthBgm();
      });
    } else {
      this.startSynthBgm();
    }
  }

  pauseBgm() {
    this.bgmRunning = false;
    if (this.bgmCustomAudio) {
      try {
        this.bgmCustomAudio.pause();
      } catch {
        // ignore
      }
    }
    if (this.bgmSynthTimer) {
      clearInterval(this.bgmSynthTimer);
      this.bgmSynthTimer = null;
    }
  }

  stopBgm() {
    this.pauseBgm();
    this.ducking = false;
    if (this.duckTimer) {
      clearTimeout(this.duckTimer);
      this.duckTimer = null;
    }
  }

  // 柔和夢幻嘅預設合成 BGM（五聲音階音樂盒＋暖 Pad 和弦，低音量循環）
  startSynthBgm() {
    if (this.bgmSynthTimer || !this.enabled) return;
    const chords = [
      [261.63, 329.63, 392.0, 493.88], // Cmaj7
      [220.0, 261.63, 329.63, 392.0], // Am7
      [174.61, 220.0, 261.63, 329.63], // Fmaj7
      [196.0, 246.94, 293.66, 392.0], // G6
    ];
    const sparkleNotes = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5];

    const tick = () => {
      if (!this.enabled || !this.bgmRunning || (typeof document !== "undefined" && document.hidden)) {
        return;
      }
      const ctx = this.ctx;
      if (!ctx || ctx.state !== "running" || !this.bgmGain) return;

      const step = this.bgmStep;
      this.bgmStep += 1;
      const now = ctx.currentTime;

      // 每 4 拍（約 2.8 秒）換一次柔和墊底和弦
      if (step % 4 === 0) {
        const chord = chords[Math.floor(step / 4) % chords.length];
        chord.forEach((freq, idx) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = idx === 0 ? "sine" : "triangle";
          osc.frequency.setValueAtTime(freq, now);

          gain.gain.setValueAtTime(0.0001, now);
          gain.gain.linearRampToValueAtTime(idx === 0 ? 0.14 : 0.06, now + 0.45);
          gain.gain.exponentialRampToValueAtTime(0.0001, now + 2.75);

          osc.connect(gain);
          gain.connect(this.bgmGain);
          osc.start(now);
          osc.stop(now + 2.85);
        });
      }

      // 輕巧稀疏嘅音樂盒點綴音符
      if (step % 2 === 1 || step % 4 === 0) {
        const freq = sparkleNotes[(step * 3 + Math.floor(step / 4)) % sparkleNotes.length];
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(freq, now + 0.05);

        gain.gain.setValueAtTime(0.0001, now + 0.05);
        gain.gain.linearRampToValueAtTime(0.09, now + 0.08);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.95);

        osc.connect(gain);
        gain.connect(this.bgmGain);
        osc.start(now + 0.05);
        osc.stop(now + 1.0);
      }
    };

    tick();
    this.bgmSynthTimer = window.setInterval(tick, 700);
  }

  playBuffer(buffer, volume = 0.8) {
    const ctx = this.ctx;
    if (!ctx || !this.sfxGain) return;
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const gain = ctx.createGain();
    gain.gain.value = Math.max(0, Math.min(1.5, volume));
    src.connect(gain);
    gain.connect(this.sfxGain);
    src.start(ctx.currentTime);
  }

  playSfx(key, options = {}) {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const baseVolume =
      key === "ssrReveal" ? AUDIO_CONFIG.volumes.ssr : AUDIO_CONFIG.volumes.sfx;
    const volume = baseVolume * (options.volumeScale ?? 1);

    const cached = this.bufferCache.get(key);
    if (cached) {
      this.playBuffer(cached, volume);
      return;
    }

    // 首次未載入完成前，即時用合成聲播出（零延遲），並喺背景預載自訂音檔
    if (!this.bufferCache.has(key)) {
      this.loadAudioBuffer(key);
    }
    this.playSynthSfx(key, volume, options);
  }

  playSynthSfx(key, volume, options = {}) {
    const ctx = this.ctx;
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;

    switch (key) {
      case "login": {
        // 點擊登入：溫柔迎接嘅上揚雙音
        const notes = [523.25, 783.99];
        notes.forEach((freq, i) => {
          const t = now + i * 0.08;
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = "triangle";
          osc.frequency.setValueAtTime(freq, t);
          gain.gain.setValueAtTime(0.0001, t);
          gain.gain.linearRampToValueAtTime(0.24 * volume, t + 0.02);
          gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.34);
          osc.connect(gain);
          gain.connect(this.sfxGain);
          osc.start(t);
          osc.stop(t + 0.36);
        });
        break;
      }

      case "checkin": {
        // 點擊確認簽到：輕快完成叮聲
        const notes = [659.25, 987.77];
        notes.forEach((freq, i) => {
          const t = now + i * 0.06;
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = "sine";
          osc.frequency.setValueAtTime(freq, t);
          gain.gain.setValueAtTime(0.0001, t);
          gain.gain.linearRampToValueAtTime(0.22 * volume, t + 0.015);
          gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.28);
          osc.connect(gain);
          gain.connect(this.sfxGain);
          osc.start(t);
          osc.stop(t + 0.3);
        });
        break;
      }

      case "draw": {
        // 點擊立即抽卡：召喚卡包嘅輕巧星光上揚音
        const notes = [587.33, 739.99, 880.0, 1174.66];
        notes.forEach((freq, i) => {
          const t = now + i * 0.045;
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = "triangle";
          osc.frequency.setValueAtTime(freq, t);
          gain.gain.setValueAtTime(0.0001, t);
          gain.gain.linearRampToValueAtTime(0.18 * volume, t + 0.015);
          gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);
          osc.connect(gain);
          gain.connect(this.sfxGain);
          osc.start(t);
          osc.stop(t + 0.32);
        });
        break;
      }

      case "packSelect": {
        // 選中卡包：清脆嘅雙音亮鈴
        const osc1 = ctx.createOscillator();
        const osc2 = ctx.createOscillator();
        const gain = ctx.createGain();
        osc1.type = "triangle";
        osc2.type = "sine";
        osc1.frequency.setValueAtTime(587.33, now);
        osc1.frequency.exponentialRampToValueAtTime(880, now + 0.09);
        osc2.frequency.setValueAtTime(1174.66, now + 0.04);

        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(0.24 * volume, now + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.28);

        osc1.connect(gain);
        osc2.connect(gain);
        gain.connect(this.sfxGain);
        osc1.start(now);
        osc2.start(now + 0.04);
        osc1.stop(now + 0.3);
        osc2.stop(now + 0.3);
        break;
      }

      case "packTear": {
        // 撕開卡包：鋁箔包裝撕裂噪聲 + 微亮火花尾音
        const noise = ctx.createBufferSource();
        noise.buffer = this.getNoiseBuffer(ctx);
        const filter = ctx.createBiquadFilter();
        filter.type = "bandpass";
        filter.Q.value = 1.6;
        filter.frequency.setValueAtTime(1600, now);
        filter.frequency.exponentialRampToValueAtTime(5200, now + 0.18);
        filter.frequency.exponentialRampToValueAtTime(2800, now + 0.42);

        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(0.48 * volume, now + 0.03);
        gain.gain.setValueAtTime(0.42 * volume, now + 0.14);
        gain.gain.exponentialRampToValueAtTime(0.22 * volume, now + 0.24);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.46);

        noise.connect(filter);
        filter.connect(gain);
        gain.connect(this.sfxGain);
        noise.start(now);
        noise.stop(now + 0.48);

        // 輕微裂口「啪」一聲
        const snap = ctx.createOscillator();
        const snapGain = ctx.createGain();
        snap.type = "sine";
        snap.frequency.setValueAtTime(420, now);
        snap.frequency.exponentialRampToValueAtTime(135, now + 0.06);
        snapGain.gain.setValueAtTime(0.22 * volume, now);
        snapGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.07);
        snap.connect(snapGain);
        snapGain.connect(this.sfxGain);
        snap.start(now);
        snap.stop(now + 0.08);

        // 撕開後微弱嘅光芒尾音
        const shimmer = ctx.createOscillator();
        const shGain = ctx.createGain();
        shimmer.type = "sine";
        shimmer.frequency.setValueAtTime(1046.5, now + 0.18);
        shimmer.frequency.exponentialRampToValueAtTime(1567.98, now + 0.48);
        shGain.gain.setValueAtTime(0.0001, now + 0.18);
        shGain.gain.linearRampToValueAtTime(0.12 * volume, now + 0.26);
        shGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.56);
        shimmer.connect(shGain);
        shGain.connect(this.sfxGain);
        shimmer.start(now + 0.18);
        shimmer.stop(now + 0.58);
        break;
      }

      case "cardFlip": {
        // 翻卡聲：輕脆紙卡彈開 + 短促清響
        const noise = ctx.createBufferSource();
        noise.buffer = this.getNoiseBuffer(ctx);
        const filter = ctx.createBiquadFilter();
        filter.type = "highpass";
        filter.frequency.setValueAtTime(1200, now);
        filter.frequency.exponentialRampToValueAtTime(3400, now + 0.09);

        const nGain = ctx.createGain();
        nGain.gain.setValueAtTime(0.0001, now);
        nGain.gain.linearRampToValueAtTime(0.32 * volume, now + 0.015);
        nGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);

        noise.connect(filter);
        filter.connect(nGain);
        nGain.connect(this.sfxGain);
        noise.start(now);
        noise.stop(now + 0.12);

        const osc = ctx.createOscillator();
        const oGain = ctx.createGain();
        osc.type = "triangle";
        osc.frequency.setValueAtTime(320, now + 0.01);
        osc.frequency.exponentialRampToValueAtTime(760, now + 0.08);
        oGain.gain.setValueAtTime(0.18 * volume, now + 0.01);
        oGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
        osc.connect(oGain);
        oGain.connect(this.sfxGain);
        osc.start(now + 0.01);
        osc.stop(now + 0.16);
        break;
      }

      case "cardSwipe": {
        // 左右撥卡聲：輕柔滑動風聲（左/右微調頻率）
        const isRight = options.direction === "right";
        const noise = ctx.createBufferSource();
        noise.buffer = this.getNoiseBuffer(ctx);
        const filter = ctx.createBiquadFilter();
        filter.type = "bandpass";
        filter.Q.value = 1.9;
        filter.frequency.setValueAtTime(isRight ? 700 : 1200, now);
        filter.frequency.exponentialRampToValueAtTime(isRight ? 1600 : 620, now + 0.16);

        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(0.28 * volume, now + 0.045);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.19);

        noise.connect(filter);
        filter.connect(gain);
        gain.connect(this.sfxGain);
        noise.start(now);
        noise.stop(now + 0.21);
        break;
      }

      case "ssrReveal": {
        // 抽出 SSR：上升星光琶音 + 金屬璀璨長音
        const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98, 2093.0];
        notes.forEach((freq, i) => {
          const t = now + i * 0.065;
          const osc = ctx.createOscillator();
          const overtone = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = "triangle";
          overtone.type = "sine";
          osc.frequency.setValueAtTime(freq, t);
          overtone.frequency.setValueAtTime(freq * 2, t);

          const isLast = i === notes.length - 1;
          gain.gain.setValueAtTime(0.0001, t);
          gain.gain.linearRampToValueAtTime(
            (isLast ? 0.24 : 0.18) * volume,
            t + 0.018
          );
          gain.gain.exponentialRampToValueAtTime(
            0.0001,
            t + (isLast ? 1.35 : 0.58)
          );

          osc.connect(gain);
          overtone.connect(gain);
          gain.connect(this.sfxGain);
          osc.start(t);
          overtone.start(t);
          osc.stop(t + (isLast ? 1.4 : 0.62));
          overtone.stop(t + (isLast ? 1.4 : 0.62));
        });

        // 暖金和弦底襯
        const pad = [523.25, 783.99, 1046.5];
        pad.forEach((freq) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = "sine";
          osc.frequency.setValueAtTime(freq, now + 0.25);
          gain.gain.setValueAtTime(0.0001, now + 0.25);
          gain.gain.linearRampToValueAtTime(0.09 * volume, now + 0.45);
          gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.85);
          osc.connect(gain);
          gain.connect(this.sfxGain);
          osc.start(now + 0.25);
          osc.stop(now + 1.9);
        });
        break;
      }

      default:
        break;
    }
  }

  // 對外語意化 API
  playLogin() {
    this.playSfx("login");
  }

  playCheckin() {
    this.playSfx("checkin");
  }

  playDraw() {
    this.playSfx("draw");
  }

  playPackSelect() {
    this.playSfx("packSelect");
  }

  playPackTear() {
    this.playSfx("packTear");
  }

  playCardFlip() {
    this.playSfx("cardFlip");
  }

  playCardSwipe(direction = "left") {
    this.playSfx("cardSwipe", { direction });
  }

  playCardReveal(rarity) {
    this.playCardFlip();
    if (rarity === "SSR" && this.enabled) {
      this.duckBgm();
      if (this.ssrTimeout) clearTimeout(this.ssrTimeout);
      this.ssrTimeout = window.setTimeout(() => {
        this.ssrTimeout = null;
        this.playSfx("ssrReveal");
      }, AUDIO_CONFIG.ssrDelayMs);
    }
  }
}

export const audioManager = new AudioManager();
