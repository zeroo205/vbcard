import React, {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { Lock } from "lucide-react";
import {
  getCardImageSources,
  getCardLevelLabel,
  LANDSCAPE_RATIO_THRESHOLD,
  RARITY_FRAME_CONFIG,
} from "../config/cardAssets.js";

const RESET_EASE = "cubic-bezier(0.22, 1, 0.36, 1)";
const IDLE_SHEEN_TRANSFORM = "translate3d(-5.45%, -9.09%, 0)";
const IDLE_SHEEN_STYLE = {
  top: "-60%",
  left: "-60%",
  width: "220%",
  height: "220%",
  zIndex: 2,
  opacity: 0,
  transform: IDLE_SHEEN_TRANSFORM,
  backfaceVisibility: "hidden",
  WebkitBackfaceVisibility: "hidden",
  willChange: "transform, opacity",
  background:
    "linear-gradient(128deg, transparent 12%, rgba(255,255,255,0.025) 26%, rgba(255,248,232,0.09) 38%, rgba(255,253,248,0.17) 46%, rgba(255,255,255,0.22) 50%, rgba(236,246,255,0.17) 55%, rgba(218,238,255,0.08) 64%, rgba(255,224,242,0.02) 76%, transparent 88%), linear-gradient(164deg, transparent 6%, rgba(254,232,195,0.07) 28%, rgba(255,255,255,0.015) 50%, rgba(196,228,255,0.075) 72%, transparent 94%), linear-gradient(106deg, transparent 24%, rgba(255,246,226,0.05) 41%, rgba(255,255,255,0.085) 49%, rgba(220,238,255,0.03) 59%, transparent 75%)",
};

// 按實際圖片 URL 記住已讀出嘅真實比例，避免 pop out 首幀閃成直版
const cardRatioCache = new Map();

export default function CardFrame({
  card,
  count,
  isNew = false,
  locked = false,
  compact = false,
  disableTilt = false,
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

  const [sourceState, setSourceState] = useState({
    primary,
    imgSrc: primary,
    imgError: false,
  });

  // primary 改變時於 render 階段即時同步，避免閃一格舊圖或舊比例
  const imgSrc = sourceState.primary === primary ? sourceState.imgSrc : primary;
  const imgError =
    sourceState.primary === primary ? sourceState.imgError : false;

  const frameCfg = RARITY_FRAME_CONFIG[card.rarity] || RARITY_FRAME_CONFIG.R;
  const overlaySrc = frameCfg.overlayImage || "";
  const [overlayErrorSrc, setOverlayErrorSrc] = useState("");
  const overlayError = Boolean(overlaySrc) && overlayErrorSrc === overlaySrc;

  const [ratioState, setRatioState] = useState(() => ({
    src: primary,
    ratio: cardRatioCache.get(primary) ?? null,
  }));

  const naturalRatio =
    (ratioState.src === imgSrc ? ratioState.ratio : null) ??
    cardRatioCache.get(imgSrc) ??
    null;

  const rootRef = useRef(null);
  const imgRef = useRef(null);
  const sheenRef = useRef(null);
  const ambientRef = useRef(null);
  const rafRef = useRef(0);
  const clearTimerRef = useRef(0);
  const activeRef = useRef(false);
  const pointerRef = useRef({ x: 0, y: 0, isTouch: false });
  const onOrientationChangeRef = useRef(onOrientationChange);
  onOrientationChangeRef.current = onOrientationChange;

  useEffect(() => {
    setSourceState((prev) =>
      prev.primary === primary
        ? prev
        : { primary, imgSrc: primary, imgError: false }
    );
  }, [primary]);

  const recordRatio = useCallback((src, naturalWidth, naturalHeight) => {
    if (!src || naturalWidth <= 0 || naturalHeight <= 0) return;
    const ratio = naturalWidth / naturalHeight;
    cardRatioCache.set(src, ratio);
    setRatioState((prev) =>
      prev.src === src && prev.ratio === ratio ? prev : { src, ratio }
    );
    if (onOrientationChangeRef.current) {
      onOrientationChangeRef.current(ratio > LANDSCAPE_RATIO_THRESHOLD, ratio);
    }
  }, []);

  // 若大圖已經喺瀏覽器 cache，喺首幀繪製前同步讀取真實長闊比並回報父元件
  useLayoutEffect(() => {
    const img = imgRef.current;
    if (img && img.complete && img.naturalWidth > 0 && img.naturalHeight > 0) {
      recordRatio(imgSrc, img.naturalWidth, img.naturalHeight);
      return;
    }
    const cachedRatio = cardRatioCache.get(imgSrc);
    if (cachedRatio && onOrientationChangeRef.current) {
      onOrientationChangeRef.current(
        cachedRatio > LANDSCAPE_RATIO_THRESHOLD,
        cachedRatio
      );
    }
  }, [imgSrc, recordRatio]);

  const levelLabel = getCardLevelLabel(card);
  const isSSR = card.rarity === "SSR";
  const enableTilt = !locked && !compact && !disableTilt;
  const showSSRFoil = isSSR && !locked && !compact;
  const waitingAdaptiveRatio = adaptiveAspect && !naturalRatio && !imgError;

  const resetTilt = useCallback((instant = false) => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = 0;
    }
    if (clearTimerRef.current) {
      clearTimeout(clearTimerRef.current);
      clearTimerRef.current = 0;
    }

    const root = rootRef.current;
    const sheen = sheenRef.current;
    const ambient = ambientRef.current;

    if (!activeRef.current && !instant) return;
    activeRef.current = false;
    pointerRef.current.rect = null;
    pointerRef.current.curX = 0.5;
    pointerRef.current.curY = 0.5;

    if (root) {
      if (instant) {
        root.style.transition = "";
        root.style.transform = "";
        root.style.willChange = "";
      } else {
        root.style.transition = `transform 420ms ${RESET_EASE}`;
        root.style.transform = "perspective(1400px) rotateX(0deg) rotateY(0deg)";
        clearTimerRef.current = window.setTimeout(() => {
          if (rootRef.current && !activeRef.current) {
            rootRef.current.style.transform = "";
            rootRef.current.style.willChange = "";
          }
          clearTimerRef.current = 0;
        }, 440);
      }
    }

    if (sheen) {
      sheen.style.transition = instant
        ? ""
        : `transform 420ms ${RESET_EASE}, opacity 320ms ease`;
      sheen.style.transform = IDLE_SHEEN_TRANSFORM;
      sheen.style.opacity = "0";
    }

    if (ambient) {
      ambient.style.opacity = "1";
    }
  }, []);

  useEffect(() => {
    if (!enableTilt) {
      resetTilt(true);
    }
  }, [enableTilt, resetTilt]);

  useEffect(() => {
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      if (clearTimerRef.current) clearTimeout(clearTimerRef.current);
    };
  }, []);

  function applyPointerFrame() {
    rafRef.current = 0;
    const root = rootRef.current;
    if (!root || !enableTilt || !activeRef.current) return;

    const p = pointerRef.current;
    const scrollX = window.scrollX;
    const scrollY = window.scrollY;
    if (!p.rect || p.scrollX !== scrollX || p.scrollY !== scrollY) {
      const nextRect = root.getBoundingClientRect();
      if (!nextRect.width || !nextRect.height) return;
      p.rect = nextRect;
      p.scrollX = scrollX;
      p.scrollY = scrollY;
    }

    const { x, y, isTouch, rect } = p;
    const px = Math.min(1, Math.max(0, (x - rect.left) / rect.width));
    const py = Math.min(1, Math.max(0, (y - rect.top) / rect.height));
    const prevX = typeof p.curX === "number" ? p.curX : 0.5;
    const prevY = typeof p.curY === "number" ? p.curY : 0.5;
    const ease = isTouch ? 0.38 : 0.2;
    const dx = px - prevX;
    const dy = py - prevY;
    const settled = Math.abs(dx) < 0.002 && Math.abs(dy) < 0.002;
    const curX = settled ? px : prevX + dx * ease;
    const curY = settled ? py : prevY + dy * ease;
    p.curX = curX;
    p.curY = curY;

    const rx = (-(curY - 0.5) * 7.5).toFixed(2);
    const ry = ((curX - 0.5) * 7.5).toFixed(2);

    root.style.transform = `perspective(1400px) rotateX(${rx}deg) rotateY(${ry}deg)`;

    if (showSSRFoil) {
      const sheen = sheenRef.current;
      if (sheen) {
        const tx = (((curX - 0.5) / 2.2) * 100).toFixed(2);
        const ty = (((curY - 0.5) / 2.2) * 100).toFixed(2);
        sheen.style.transform = `translate3d(${tx}%, ${ty}%, 0)`;
      }
    }

    if (!settled) {
      rafRef.current = window.requestAnimationFrame(applyPointerFrame);
    }
  }

  function queuePointer(e) {
    if (!enableTilt) return;
    const wasActive = activeRef.current;
    const isTouch = e.pointerType === "touch";
    if (clearTimerRef.current) {
      clearTimeout(clearTimerRef.current);
      clearTimerRef.current = 0;
    }

    const p = pointerRef.current;
    p.x = e.clientX;
    p.y = e.clientY;
    p.isTouch = isTouch;

    if (!wasActive) {
      activeRef.current = true;
      p.curX = typeof p.curX === "number" ? p.curX : 0.5;
      p.curY = typeof p.curY === "number" ? p.curY : 0.5;
      const root = rootRef.current;
      if (root) {
        const rect = root.getBoundingClientRect();
        p.rect = rect.width && rect.height ? rect : null;
        p.scrollX = window.scrollX;
        p.scrollY = window.scrollY;
        root.style.willChange = "transform";
        root.style.transition = "none";
      }
      if (showSSRFoil) {
        const sheen = sheenRef.current;
        if (sheen) {
          sheen.style.transition = "opacity 240ms ease";
          sheen.style.opacity = isTouch ? "0.9" : "0.86";
        }
        const ambient = ambientRef.current;
        if (ambient) {
          ambient.style.opacity = "0";
        }
      }
    }

    if (!rafRef.current) {
      rafRef.current = window.requestAnimationFrame(applyPointerFrame);
    }
  }

  function handlePointerDown(e) {
    if (!enableTilt) return;
    queuePointer(e);
  }

  function handlePointerMove(e) {
    if (!enableTilt) return;
    if (e.pointerType === "touch" && !activeRef.current) return;
    queuePointer(e);
  }

  function handlePointerEnd() {
    if (!enableTilt) return;
    resetTilt(false);
  }

  function handleImageError() {
    setSourceState((prev) => {
      const currentSrc = prev.primary === primary ? prev.imgSrc : primary;
      if (fallback && currentSrc !== fallback) {
        return { primary, imgSrc: fallback, imgError: false };
      }
      return { primary, imgSrc: currentSrc, imgError: true };
    });
  }

  return (
    <div
      ref={rootRef}
      onClick={onClick}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerEnd}
      onPointerCancel={handlePointerEnd}
      onPointerLeave={handlePointerEnd}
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
      className={`group relative select-none ${compact ? "rounded-[6px] p-[2px]" : "rounded-[8px] p-[3.5px]"
        } ${waitingAdaptiveRatio
          ? "pointer-events-none opacity-0"
          : locked
            ? "opacity-75"
            : "opacity-100 transition-opacity duration-200"
        } ${onClick ? "cursor-pointer" : ""} ${frameCfg.frameClass} ${className}`}
    >
      <div
        style={
          adaptiveAspect && naturalRatio
            ? { aspectRatio: String(naturalRatio) }
            : undefined
        }
        className={`relative w-full overflow-hidden bg-slate-950 ${adaptiveAspect && !imgError ? "" : "aspect-[3/4]"
          } ${compact ? "rounded-[4px]" : "rounded-[5px]"
          } ring-1 ring-inset ring-white/30`}
      >
        {!imgError ? (
          <img
            ref={imgRef}
            src={imgSrc}
            alt={card.name}
            draggable={false}
            decoding={variant === "full" ? "sync" : "async"}
            onLoad={(e) => {
              const { naturalWidth, naturalHeight } = e.currentTarget;
              recordRatio(imgSrc, naturalWidth, naturalHeight);
            }}
            onError={handleImageError}
            className={`w-full ${adaptiveAspect && !naturalRatio
              ? "h-auto"
              : `h-full ${fitMode === "contain" && !adaptiveAspect
                ? "object-contain bg-slate-950"
                : "object-cover"
              }`
              } ${locked
                ? "scale-110 blur-md grayscale brightness-[0.26] contrast-125"
                : ""
              }`}
            loading={variant === "full" ? "eager" : "lazy"}
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-b from-slate-800/95 to-slate-950 p-2 text-center text-[10px] text-slate-400">
            <span className="font-semibold text-slate-200">{card.name}</span>
          </div>
        )}

        {/* SSR 自然珍珠光感反光層（純 GPU transform 追蹤滑鼠／觸控，SR 不加亮面） */}
        {showSSRFoil ? (
          <>
            <div className="ssr-prism-grain pointer-events-none absolute inset-0" />
            <div
              ref={sheenRef}
              className="pointer-events-none absolute"
              style={IDLE_SHEEN_STYLE}
            />
            <div
              ref={ambientRef}
              className="pointer-events-none absolute inset-0 z-[2] opacity-100 transition-opacity duration-300"
            >
              <div className="ssr-pearl-ambient absolute" />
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
              className={`flex items-center justify-center rounded-full border border-white/20 bg-black/55 text-slate-200/85 backdrop-blur-sm ${compact ? "h-6 w-6" : "h-10 w-10"
                }`}
            >
              <Lock className={compact ? "h-3 w-3" : "h-4 w-4"} />
            </div>
          </div>
        ) : null}

        {/* 可選透明 PNG 邊框圖層 */}
        {overlaySrc && !overlayError ? (
          <img
            src={overlaySrc}
            alt=""
            draggable={false}
            decoding={variant === "full" ? "sync" : "async"}
            data-card-overlay="true"
            onError={() => setOverlayErrorSrc(overlaySrc)}
            className="pointer-events-none absolute inset-0 z-20 h-full w-full object-fill"
          />
        ) : null}

        {/* 底部文字對比漸層（SR 保留乾淨無亮面） */}
        <div
          className={`pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/35 to-transparent ${compact ? "h-10" : "h-20"
            }`}
        />

        {/* New card badge (top-left) */}
        {isNew && !compact ? (
          <span
            className={`absolute left-2 z-10 rounded-full border border-white/80 bg-gradient-to-r from-rose-500 via-pink-500 to-amber-400 font-black tracking-widest text-white shadow-[0_4px_12px_rgba(244,63,94,0.55)] uppercase ${card.eventTag
              ? "top-8 px-2 py-0.5 text-[9px]"
              : "top-2 px-2.5 py-0.5 text-[10px]"
              }`}
          >
            NEW
          </span>
        ) : null}

        {/* Event tag (top-left) */}
        {card.eventTag && !compact ? (
          <span className="absolute left-2 top-2 z-10 rounded-full border border-white/30 bg-gradient-to-r from-pink-500/90 to-rose-500/90 px-2.5 py-0.5 text-[10px] font-bold tracking-wide text-white shadow-md backdrop-blur-md">
            {card.eventTag}
          </span>
        ) : null}

        {/* Duplicate count badge (top-right) */}
        {count && count > 1 ? (
          <span
            className={`absolute z-10 rounded-full border border-amber-300/60 bg-black/75 font-extrabold text-amber-200 shadow-md backdrop-blur-md ${compact
              ? "right-1 top-1 px-1.5 py-0 text-[9px]"
              : "right-2 top-2 px-2 py-0.5 text-[11px]"
              }`}
          >
            ×{count}
          </span>
        ) : null}

        {/* Level / Rarity badge */}
        <span
          className={`absolute z-10 font-black ${frameCfg.badgeClass} ${compact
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
