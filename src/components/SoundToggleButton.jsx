import React, { useEffect, useState } from "react";
import { Volume2, VolumeX } from "lucide-react";
import { audioManager } from "../utils/audioManager.js";

/**
 * 固定浮動喺右下角嘅全站聲音開關 Icon Button（控制 BGM＋所有音效）
 */
export default function SoundToggleButton() {
  const [enabled, setEnabled] = useState(() => audioManager.isEnabled());

  useEffect(() => {
    audioManager.init();
    return audioManager.subscribe((next) => setEnabled(next));
  }, []);

  return (
    <button
      type="button"
      onClick={() => audioManager.toggle()}
      title={enabled ? "關閉聲音" : "開啟聲音"}
      aria-label={enabled ? "關閉聲音" : "開啟聲音"}
      aria-pressed={enabled}
      className={`fixed bottom-5 right-5 z-50 flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border shadow-[0_8px_24px_rgba(0,0,0,0.45)] backdrop-blur-xl transition active:scale-95 ${
        enabled
          ? "border-amber-200/75 bg-gradient-to-br from-pink-500/85 to-amber-400/90 text-slate-950 shadow-[0_0_20px_rgba(251,191,36,0.4)] hover:brightness-105"
          : "border-white/20 bg-[#141028]/75 text-slate-200 hover:border-white/35 hover:bg-[#1e173a]/85"
      }`}
    >
      {enabled ? (
        <Volume2 className="h-5 w-5" />
      ) : (
        <VolumeX className="h-5 w-5" />
      )}
    </button>
  );
}
