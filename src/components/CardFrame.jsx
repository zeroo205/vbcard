import React, { useEffect, useState } from "react";
import { Lock } from "lucide-react";
import {
  getCardImageSources,
  getCardLevelLabel,
  RARITY_FRAME_CONFIG,
} from "../config/cardAssets.js";

export default function CardFrame({
  card,
  count,
  locked = false,
  compact = false,
  variant = "thumb",
  fitMode = "cover",
  adaptiveAspect = false,
  playRevealFlash = false,
  onOrientationChange,
  onClick,
  className = "",
}) {
  const derived = getCardImageSources(card.image, variant);
  const primary =
    variant === "full"
      ? card.fullUrl || derived.primary
      : card.thumbUrl || derived.primary;
  const fallback = derived.fallback;
  const [imgSrc, setImgSrc] = useState(primary);
  const [imgError, setImgError] = useState(false);
  const [overlayError, setOverlayError] = useState(false);
  const [naturalRatio, setNaturalRatio] = useState(null);
<<<<<<< HEAD
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, active: false });
=======
  const [tilt, setTilt] = useState({
    rx: 0,
    ry: 0,
    fx: 38,
    fy: 30,
    active: false,
  });
>>>>>>> ef2d422 (Change Card Animation)

  useEffect(() => {
    setImgSrc(primary);
    setImgError(false);
    setNaturalRatio(null);
  }, [primary]);

  const frameCfg = RARITY_FRAME_CONFIG[card.rarity] || RARITY_FRAME_CONFIG.R;
  const levelLabel = getCardLevelLabel(card);
  const isSSR = card.rarity === "SSR";
<<<<<<< HEAD
  const isSR = card.rarity === "SR";
  const enableTilt = !locked && !compact;
=======
  const enableTilt = !locked && !compact;
  const showSSRFoil = isSSR && !locked && !compact;
>>>>>>> ef2d422 (Change Card Animation)

  function handlePointerMove(e) {
    if (!enableTilt || e.pointerType === "touch") return;
    const rect = e.currentTarget.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
<<<<<<< HEAD
    const px = (e.clientX - rect.left) / rect.width - 0.5;
    const py = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({
      rx: Number((-py * 11).toFixed(2)),
      ry: Number((px * 11).toFixed(2)),
=======
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    setTilt({
      rx: Number((-(py - 0.5) * 7.5).toFixed(2)),
      ry: Number(((px - 0.5) * 7.5).toFixed(2)),
      fx: Number((px * 100).toFixed(1)),
      fy: Number((py * 100).toFixed(1)),
>>>>>>> ef2d422 (Change Card Animation)
      active: true,
    });
  }

  function handlePointerLeave() {
    if (!enableTilt) return;
<<<<<<< HEAD
    setTilt({ rx: 0, ry: 0, active: false });
=======
    setTilt({ rx: 0, ry: 0, fx: 38, fy: 30, active: false });
>>>>>>> ef2d422 (Change Card Animation)
  }

  function handleImageError() {
    if (imgSrc !== fallback && fallback) {
      setImgSrc(fallback);
    } else {
      setImgError(true);
    }
  }

  return (
    <div
      onClick={onClick}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      role={onClick ? "button" : undefined}
      tabIndex={onClick ? 0 : undefined}
      onKeyDown={
        onClick
          ? (e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                onClick();
              }
            }
          : undefined
      }
      style={
        enableTilt
          ? {
<<<<<<< HEAD
              transform: `perspective(900px) rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`,
              transition: tilt.active
                ? "transform 90ms ease-out"
                : "transform 360ms cubic-bezier(0.22, 1, 0.36, 1)",
=======
              transform: `perspective(1400px) rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`,
              transition: tilt.active
                ? "transform 110ms ease-out"
                : "transform 420ms cubic-bezier(0.22, 1, 0.36, 1)",
              "--foil-x": `${tilt.fx}%`,
              "--foil-y": `${tilt.fy}%`,
              "--foil-op": tilt.active ? 0.85 : 0.42,
>>>>>>> ef2d422 (Change Card Animation)
            }
          : undefined
      }
      className={`group relative select-none ${
<<<<<<< HEAD
        enableTilt ? "" : "transition-transform duration-300"
      } ${
        compact ? "rounded-[6px] p-[2px]" : "rounded-[8px] p-[3.5px]"
      } ${locked ? "opacity-75" : enableTilt ? "" : "hover:-translate-y-0.5"} ${
=======
        compact ? "rounded-[6px] p-[2px]" : "rounded-[8px] p-[3.5px]"
      } ${locked ? "opacity-75" : ""} ${
>>>>>>> ef2d422 (Change Card Animation)
        onClick ? "cursor-pointer" : ""
      } ${frameCfg.frameClass} ${className}`}
    >
      <div
        style={
          adaptiveAspect && naturalRatio
            ? { aspectRatio: String(naturalRatio) }
            : undefined
        }
        className={`relative w-full overflow-hidden bg-slate-950 ${
          adaptiveAspect && naturalRatio ? "" : "aspect-[3/4]"
        } ${
          compact ? "rounded-[4px]" : "rounded-[5px]"
<<<<<<< HEAD
        } ${isSSR && !locked ? "ssr-holo-sweep" : isSR && !locked ? "sr-holo-sweep" : ""} ring-1 ring-inset ring-white/30`}
=======
        } ring-1 ring-inset ring-white/30`}
>>>>>>> ef2d422 (Change Card Animation)
      >
        {!imgError ? (
          <img
            src={imgSrc}
            alt={card.name}
            onLoad={(e) => {
              const { naturalWidth, naturalHeight } = e.currentTarget;
              if (naturalWidth > 0 && naturalHeight > 0) {
                setNaturalRatio(naturalWidth / naturalHeight);
                if (onOrientationChange) {
                  onOrientationChange(naturalWidth > naturalHeight);
                }
              }
            }}
            onError={handleImageError}
            className={`h-full w-full ${
              fitMode === "contain" && !adaptiveAspect
                ? "object-contain bg-slate-950"
                : "object-cover"
            } ${
              locked
                ? "scale-110 blur-md grayscale brightness-[0.26] contrast-125"
                : ""
            }`}
            loading="lazy"
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-b from-slate-800/95 to-slate-950 p-2 text-center text-[10px] text-slate-400">
            <span className="font-semibold text-slate-200">{card.name}</span>
          </div>
        )}

        {/* SSR 自然珍珠光感反光層（無彩虹粗條，跟傾角微移，SR 不加亮面） */}
        {showSSRFoil ? (
          <>
            <div className="ssr-prism-grain pointer-events-none absolute inset-0" />
            <div className="ssr-pearl-sheen pointer-events-none absolute inset-0" />
            <div
              className={`pointer-events-none absolute inset-0 transition-opacity duration-300 ${
                tilt.active ? "opacity-0" : "opacity-100"
              }`}
            >
              <div className="ssr-pearl-ambient absolute inset-0" />
            </div>
            {playRevealFlash ? (
              <div className="ssr-reveal-flash pointer-events-none absolute inset-0" />
            ) : null}
          </>
        ) : null}

        {/* 未抽到（Locked）深色遮罩與中央鎖頭圖示 */}
        {locked ? (
          <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center bg-slate-950/55">
            <div
              className={`flex items-center justify-center rounded-full border border-white/20 bg-black/55 text-slate-200/85 backdrop-blur-sm ${
                compact ? "h-6 w-6" : "h-10 w-10"
              }`}
            >
              <Lock className={compact ? "h-3 w-3" : "h-4 w-4"} />
            </div>
          </div>
        ) : null}

        {/* 可選透明 PNG 邊框圖層 */}
        {frameCfg.overlayImage && !overlayError ? (
          <img
            src={frameCfg.overlayImage}
            alt=""
            onError={() => setOverlayError(true)}
            className="pointer-events-none absolute inset-0 z-20 h-full w-full object-fill"
          />
        ) : null}

        {/* 底部文字對比漸層（SR 保留乾淨無亮面） */}
        <div
          className={`pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/35 to-transparent ${
            compact ? "h-10" : "h-20"
          }`}
        />

        {/* Event tag (top-left) */}
        {card.eventTag && !compact ? (
          <span className="absolute left-2 top-2 z-10 rounded-full border border-white/30 bg-gradient-to-r from-pink-500/90 to-rose-500/90 px-2.5 py-0.5 text-[10px] font-bold tracking-wide text-white shadow-md backdrop-blur-md">
            {card.eventTag}
          </span>
        ) : null}

        {/* Duplicate count badge (top-right) */}
        {count && count > 1 ? (
          <span
            className={`absolute z-10 rounded-full border border-amber-300/60 bg-black/75 font-extrabold text-amber-200 shadow-md backdrop-blur-md ${
              compact
                ? "right-1 top-1 px-1.5 py-0 text-[9px]"
                : "right-2 top-2 px-2 py-0.5 text-[11px]"
            }`}
          >
            ×{count}
          </span>
        ) : null}

        {/* Card name (bottom-left) */}
        {!compact ? (
          <div className="absolute bottom-2.5 left-2.5 right-16 z-10 truncate text-xs font-bold tracking-wide text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]">
            {card.name}
          </div>
        ) : null}

        {/* Level / Rarity badge */}
        <span
          className={`absolute z-10 font-black ${frameCfg.badgeClass} ${
            compact
              ? "bottom-1 right-1 rounded px-1 py-0 text-[8px] leading-tight"
              : "bottom-2 right-2 rounded-lg px-2 py-0.5 text-[10px]"
          }`}
        >
          {levelLabel}
        </span>
      </div>
    </div>
  );
}
