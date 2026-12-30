import React, { useState } from "react";

const RARITY_STYLES = {
  R: {
    wrapper:
      "p-[3px] rounded-2xl bg-gradient-to-br from-sky-200 via-white/95 to-sky-400 shadow-[0_10px_24px_-6px_rgba(56,189,248,0.45),0_2px_6px_rgba(0,0,0,0.5)]",
    inner: "rounded-[13px] bg-slate-900 ring-1 ring-inset ring-white/40",
    badge:
      "bg-gradient-to-b from-white via-sky-100 to-sky-300 text-sky-900 border border-white/80 shadow-[0_2px_8px_rgba(56,189,248,0.45)]",
  },
  SR: {
    wrapper:
      "p-[3.5px] rounded-2xl bg-gradient-to-br from-purple-300 via-slate-100 to-violet-500 shadow-[0_12px_28px_-4px_rgba(168,85,247,0.55),0_0_18px_rgba(192,132,252,0.35)]",
    inner:
      "rounded-[12.5px] bg-slate-950 ring-1 ring-inset ring-purple-200/50",
    badge:
      "bg-gradient-to-b from-slate-100 via-purple-300 to-violet-600 text-white border border-purple-100/80 shadow-[0_2px_10px_rgba(168,85,247,0.75)]",
  },
  SSR: {
    wrapper:
      "p-[4px] rounded-2xl ssr-border-animated shadow-[0_14px_34px_-4px_rgba(251,191,36,0.65),0_0_28px_rgba(244,114,182,0.45)]",
    inner:
      "rounded-[12px] bg-slate-950 ssr-holo-sweep ring-1 ring-inset ring-amber-100/60",
    badge:
      "bg-gradient-to-b from-amber-100 via-yellow-300 to-amber-500 text-amber-950 border border-yellow-100 shadow-[0_3px_0_#92400e,0_6px_14px_rgba(245,158,11,0.75)] tracking-wider",
  },
};

export default function CardFrame({ card, count, locked = false, className = "" }) {
  const [imgError, setImgError] = useState(false);
  const style = RARITY_STYLES[card.rarity] || RARITY_STYLES.R;

  return (
    <div
      className={`group relative select-none transition-transform duration-300 ${
        locked ? "opacity-75" : "hover:-translate-y-0.5"
      } ${style.wrapper} ${className}`}
    >
      <div className={`relative aspect-[3/4] w-full overflow-hidden ${style.inner}`}>
        {!imgError ? (
          <img
            src={card.image}
            alt={card.name}
            onError={() => setImgError(true)}
            className={`h-full w-full object-cover transition-transform duration-500 ${
              locked
                ? "grayscale brightness-35 contrast-75"
                : "group-hover:scale-[1.03]"
            }`}
            loading="lazy"
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-b from-slate-800/95 to-slate-950 p-3 text-center text-xs text-slate-400">
            <span className="font-semibold text-slate-200">{card.name}</span>
            <span className="mt-1 break-all text-[10px] opacity-65">
              {card.image}
            </span>
          </div>
        )}

        {/* Glossy photocard top-left sheen */}
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-br from-white/20 via-transparent to-transparent opacity-60" />

        {/* Bottom gradient for card title & badge contrast */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-black/85 via-black/35 to-transparent" />

        {/* Event tag (top-left) */}
        {card.eventTag ? (
          <span className="absolute left-2 top-2 z-10 rounded-full border border-white/30 bg-gradient-to-r from-pink-500/90 to-rose-500/90 px-2.5 py-0.5 text-[10px] font-bold tracking-wide text-white shadow-md backdrop-blur-md">
            {card.eventTag}
          </span>
        ) : null}

        {/* Duplicate count badge (top-right) */}
        {count && count > 1 ? (
          <span className="absolute right-2 top-2 z-10 rounded-full border border-amber-300/60 bg-black/70 px-2 py-0.5 text-[11px] font-extrabold text-amber-200 shadow-md backdrop-blur-md">
            ×{count}
          </span>
        ) : null}

        {/* Card name (bottom-left) */}
        <div className="absolute bottom-2.5 left-2.5 right-14 z-10 truncate text-xs font-bold tracking-wide text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]">
          {card.name}
        </div>

        {/* Rarity badge (bottom-right) */}
        <span
          className={`absolute bottom-2 right-2 z-10 rounded-lg px-2 py-0.5 text-[11px] font-black ${style.badge}`}
        >
          {card.rarity}
        </span>
      </div>
    </div>
  );
}
