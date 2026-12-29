import React, { useState } from "react";

const RARITY_STYLES = {
  R: {
    wrapper:
      "p-[3px] rounded-xl bg-gradient-to-br from-sky-400/80 via-slate-300/80 to-blue-500/80 shadow-md shadow-sky-950/50",
    inner: "rounded-[9px] bg-slate-900",
    badge:
      "bg-gradient-to-br from-slate-200 to-sky-300 text-slate-900 border border-white/60 shadow-sm",
  },
  SR: {
    wrapper:
      "p-[3px] rounded-xl bg-gradient-to-br from-purple-300 via-fuchsia-500 to-indigo-400 shadow-[0_0_18px_rgba(168,85,247,0.45)]",
    inner: "rounded-[9px] bg-slate-900",
    badge:
      "bg-gradient-to-br from-purple-200 via-fuchsia-400 to-purple-700 text-white border border-purple-200/70 shadow-[0_2px_8px_rgba(168,85,247,0.7)]",
  },
  SSR: {
    wrapper:
      "p-[4px] rounded-xl ssr-border-animated shadow-[0_0_26px_rgba(251,191,36,0.55)]",
    inner: "rounded-[8px] bg-slate-950 ssr-holo-sweep",
    badge:
      "bg-gradient-to-b from-amber-200 via-yellow-400 to-amber-600 text-amber-950 border border-yellow-100 shadow-[0_3px_0_#92400e,0_6px_12px_rgba(245,158,11,0.65)] tracking-wider",
  },
};

export default function CardFrame({ card, count, locked = false, className = "" }) {
  const [imgError, setImgError] = useState(false);
  const style = RARITY_STYLES[card.rarity] || RARITY_STYLES.R;

  return (
    <div className={`relative select-none ${style.wrapper} ${className}`}>
      <div className={`relative aspect-[3/4] w-full overflow-hidden ${style.inner}`}>
        {!imgError ? (
          <img
            src={card.image}
            alt={card.name}
            onError={() => setImgError(true)}
            className={`h-full w-full object-cover transition-transform duration-300 ${
              locked ? "grayscale brightness-40 contrast-75" : ""
            }`}
            loading="lazy"
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center bg-slate-800/90 p-3 text-center text-xs text-slate-400">
            <span className="font-medium text-slate-200">{card.name}</span>
            <span className="mt-1 break-all text-[10px] opacity-70">
              {card.image}
            </span>
          </div>
        )}

        {/* Subtle bottom gradient for readability */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-black/75 via-black/30 to-transparent" />

        {/* Event tag (top-left) */}
        {card.eventTag ? (
          <span className="absolute left-2 top-2 z-10 rounded-full bg-rose-500/90 px-2 py-0.5 text-[10px] font-bold tracking-wide text-white shadow-md backdrop-blur-sm">
            {card.eventTag}
          </span>
        ) : null}

        {/* Duplicate count badge (top-right) */}
        {count && count > 1 ? (
          <span className="absolute right-2 top-2 z-10 rounded-full bg-black/75 px-2 py-0.5 text-xs font-bold text-amber-300 ring-1 ring-amber-400/50 backdrop-blur-sm">
            x{count}
          </span>
        ) : null}

        {/* Card name (bottom-left) */}
        <div className="absolute bottom-2 left-2.5 right-14 z-10 truncate text-xs font-semibold text-white drop-shadow">
          {card.name}
        </div>

        {/* Rarity badge (bottom-right) */}
        <span
          className={`absolute bottom-2 right-2 z-10 rounded-md px-2 py-0.5 text-xs font-black ${style.badge}`}
        >
          {card.rarity}
        </span>
      </div>
    </div>
  );
}
