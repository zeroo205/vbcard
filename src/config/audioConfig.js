/**
 * BGM 與音效自訂設定檔
 * --------------------------------------------------
 * 如需更換 BGM 或音效，只需要將音檔放入 public/assets/audio/ 對應檔名，
 * 或修改此檔案嘅路徑與音量即可，無須改動抽卡同動畫邏輯。
 *
 * 支援格式：.mp3 / .wav / .ogg / .m4a
 * 注意：若指定路徑未放置音檔，系統會自動改用 Web Audio API 內建合成聲音作為預設值。
 */

export const AUDIO_STORAGE_KEY = "vbcard_sound_enabled";

export const AUDIO_CONFIG = {
  // 預設音量（0.0 ~ 1.0）
  volumes: {
    bgm: 0.28, // 墊底 BGM（微調大聲啲）
    sfx: 0.55, // 一般互動音效（微調細聲啲）
    ssr: 0.9, // 抽出 SSR 驚喜音效
  },

  // 播放 SSR 音效期間，BGM 暫時壓低嘅倍率（ducking）
  ssrDucking: {
    bgmFactor: 0.28, // 壓低到原本 BGM 音量嘅 28%
    holdMs: 1850, // 維持壓低時間（毫秒）
    fadeDownMs: 120,
    fadeUpMs: 650,
  },

  // 翻開 SSR 卡時，SSR 音效緊接翻卡聲嘅延遲（毫秒）
  ssrDelayMs: 150,

  // 自訂音檔路徑（對應 public/assets/audio/）
  files: {
    bgm: "/assets/audio/bgm.mp3",
    login: "/assets/audio/login.mp3",
    checkin: "/assets/audio/checkin.mp3",
    draw: "/assets/audio/draw.mp3",
    packSelect: "/assets/audio/pack-select.mp3",
    packTear: "/assets/audio/pack-tear.mp3",
    cardFlip: "/assets/audio/card-flip.mp3",
    cardSwipe: "/assets/audio/card-swipe.mp3",
    ssrReveal: "/assets/audio/ssr-reveal.mp3",
  },
};
