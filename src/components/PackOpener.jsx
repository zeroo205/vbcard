import React, {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  ArrowLeft,
  ArrowRight,
  Crown,
  Sparkles,
  Star,
} from "lucide-react";
import {
  CARD_BACK_IMAGE,
  getCardImageSources,
  getCardLevelLabel,
  LANDSCAPE_RATIO_THRESHOLD,
  PACK_ASSETS,
  PACK_LAYER_ASSETS,
} from "../config/cardAssets.js";
import CardFrame from "./CardFrame.jsx";

// 統一盲包外觀（旋轉揀包一律相同外觀，保持盲包驚喜）
const BLIND_PACK_STYLE = PACK_ASSETS[1];

// 全域圖片預載與解碼快取（保留 Image 參考，避免瀏覽器提前清走已解碼點陣圖）
const MAX_CACHED_CARD_IMAGES = 60;
const pinnedImageCache = new Map();
const cardImageCache = new Map();
const preloadPromiseCache = new Map();

function getCardFullImageSources(card) {
  if (!card || typeof card !== "object") {
    return { primary: "", fallback: "" };
  }
  const derived = getCardImageSources(card.image, "full");
  return {
    primary: card.fullUrl || derived.primary,
    fallback: derived.fallback,
  };
}

function setCardCacheEntry(url, img) {
  if (cardImageCache.has(url)) {
    cardImageCache.delete(url);
  }
  cardImageCache.set(url, img);
  while (cardImageCache.size > MAX_CACHED_CARD_IMAGES) {
    const oldestKey = cardImageCache.keys().next().value;
    if (!oldestKey) break;
    cardImageCache.delete(oldestKey);
  }
}

function preloadAndDecodeImage(url, { pin = false } = {}) {
  if (!url || typeof window === "undefined") return Promise.resolve();
  if (pinnedImageCache.has(url)) {
    return Promise.resolve(pinnedImageCache.get(url));
  }
  if (cardImageCache.has(url)) {
    const cached = cardImageCache.get(url);
    if (pin) {
      cardImageCache.delete(url);
      pinnedImageCache.set(url, cached);
    }
    return Promise.resolve(cached);
  }
  if (preloadPromiseCache.has(url)) {
    const pending = preloadPromiseCache.get(url);
    if (pin) {
      return pending.then((img) => {
        if (img) {
          cardImageCache.delete(url);
          pinnedImageCache.set(url, img);
        }
        return img;
      });
    }
    return pending;
  }

  const promise = new Promise((resolve) => {
    const img = new Image();
    img.decoding = "async";
    let settled = false;

    const finish = (ok) => {
      if (settled) return;
      settled = true;
      preloadPromiseCache.delete(url);
      if (ok) {
        if (pin) {
          pinnedImageCache.set(url, img);
        } else {
          setCardCacheEntry(url, img);
        }
      }
      resolve(ok ? img : undefined);
    };

    const triggerDecode = () => {
      if (typeof img.decode === "function") {
        img
          .decode()
          .then(() => finish(true))
          .catch(() => finish(img.naturalWidth > 0));
      } else {
        finish(img.naturalWidth > 0);
      }
    };

    img.onload = triggerDecode;
    img.onerror = () => finish(false);
    img.src = url;

    if (img.complete) {
      if (img.naturalWidth > 0) {
        triggerDecode();
      } else {
        finish(false);
      }
    }
  });

  preloadPromiseCache.set(url, promise);
  return promise;
}

async function preloadCardFullImage(card) {
  const { primary, fallback } = getCardFullImageSources(card);
  if (!primary) return undefined;
  const loaded = await preloadAndDecodeImage(primary);
  if (!loaded && fallback && fallback !== primary) {
    return preloadAndDecodeImage(fallback);
  }
  return loaded;
}

function scheduleIdleTask(cb) {
  if (typeof window === "undefined") return () => {};
  if (typeof window.requestIdleCallback === "function") {
    const id = window.requestIdleCallback(cb, { timeout: 250 });
    return () => window.cancelIdleCallback?.(id);
  }
  const id = window.setTimeout(cb, 48);
  return () => window.clearTimeout(id);
}

const PACK_COUNT = 6;
const STEP_DEG = 360 / PACK_COUNT; // 60°
const CAROUSEL_SCALE = 0.64;
const CAROUSEL_PERSPECTIVE = 900;
const PACK_ZOOM_Y_PCT = 50; // 向下移 50%，只露卡包上半部方便拉撕口
const RESET_EASE = "cubic-bezier(0.22, 1, 0.36, 1)";
const ZOOM_DURATION_MS = 520;
const TEAR_DURATION_MS = 920;
const EMERGE_DURATION_MS = 680;
const SWIPE_DURATION_MS = 460;
const SLIDE_OFFSET_X = 320;
// 翻開階段：左右撥開後當前卡向上輕掀並淡出飛走（唔再疊喺兩側底）
const REVEAL_EXIT_LEFT = {
  x: -SLIDE_OFFSET_X,
  y: -12,
  scale: 0.94,
  rot: -6,
  opacity: 0,
};
const REVEAL_EXIT_RIGHT = {
  x: SLIDE_OFFSET_X,
  y: -12,
  scale: 0.94,
  rot: 6,
  opacity: 0,
};
// 全部翻開後瀏覽模式：單卡左右平順切換（唔重疊，橫直版各自維持原比例）
const BROWSE_NEXT_REST = {
  x: SLIDE_OFFSET_X,
  y: 0,
  scale: 0.96,
  rot: 0,
  opacity: 0,
};
const BROWSE_PREV_REST = {
  x: -SLIDE_OFFSET_X,
  y: 0,
  scale: 0.96,
  rot: 0,
  opacity: 0,
};

// 袋口飄散嘅細小柔和微光塵點
const NATURAL_MOTES = [
  { left: "22%", bottom: "14px", size: "9px", dx: "-18px", dy: "-104px", dur: "0.78s", delay: "0.14s", op: "0.66" },
  { left: "33%", bottom: "6px", size: "12px", dx: "-10px", dy: "-132px", dur: "0.84s", delay: "0.18s", op: "0.76" },
  { left: "46%", bottom: "12px", size: "14px", dx: "4px", dy: "-148px", dur: "0.86s", delay: "0.15s", op: "0.84" },
  { left: "58%", bottom: "4px", size: "11px", dx: "10px", dy: "-126px", dur: "0.80s", delay: "0.20s", op: "0.74" },
  { left: "68%", bottom: "14px", size: "10px", dx: "18px", dy: "-110px", dur: "0.82s", delay: "0.16s", op: "0.68" },
  { left: "78%", bottom: "8px", size: "8px", dx: "22px", dy: "-90px", dur: "0.74s", delay: "0.22s", op: "0.58" },
  { left: "40%", bottom: "22px", size: "7px", dx: "-14px", dy: "-94px", dur: "0.72s", delay: "0.24s", op: "0.60" },
];

const SSR_BURST_STARS = [
  { pos: "-right-7 top-6", size: "h-14 w-14", color: "#67e8f9", core: "#ffffff", delay: "0.42s", dur: "1.05s" },
  { pos: "-left-6 bottom-16", size: "h-11 w-11", color: "#fde047", core: "#fffbeb", delay: "0.58s", dur: "0.95s" },
  { pos: "right-4 -top-6", size: "h-8 w-8", color: "#f9a8d4", core: "#ffffff", delay: "0.50s", dur: "0.85s" },
];

const REVEAL_SPARKLES = [
  { style: { top: "-12px", left: "14%" }, size: "h-4 w-4", dur: "2.2s", delay: "0.2s" },
  { style: { top: "10%", right: "-14px" }, size: "h-3.5 w-3.5", dur: "2.6s", delay: "0.4s" },
  { style: { top: "32%", left: "-16px" }, size: "h-3.5 w-3.5", dur: "2.4s", delay: "0.65s" },
  { style: { top: "52%", right: "-16px" }, size: "h-5 w-5", dur: "2.8s", delay: "0.3s" },
  { style: { bottom: "26%", left: "-14px" }, size: "h-4 w-4", dur: "2.5s", delay: "0.85s" },
  { style: { bottom: "14%", right: "-12px" }, size: "h-3.5 w-3.5", dur: "2.3s", delay: "0.5s" },
];

const SR_SPARKLES = [
  { style: { top: "-10px", right: "18%" }, size: "h-3 w-3", dur: "2.6s", delay: "0.25s" },
  { style: { top: "22%", left: "-12px" }, size: "h-3 w-3", dur: "2.8s", delay: "0.5s" },
  { style: { top: "48%", right: "-12px" }, size: "h-3.5 w-3.5", dur: "2.4s", delay: "0.35s" },
  { style: { bottom: "24%", left: "-10px" }, size: "h-2.5 w-2.5", dur: "2.9s", delay: "0.7s" },
];

// 純函式計算 3D 旋轉卡包每一格位置，確保首幀 render 已經喺正確位置（零閃現大卡包）
// 改用 GPU transform / opacity 驅動反光與遮罩，避免拖曳時重繪 background-position / background-color
function getCarouselSlotLayout(slotIdx, degOffset, radius) {
  const relDeg = slotIdx * STEP_DEG + degOffset;
  const normDeg = (((relDeg + 180) % 360) + 360) % 360 - 180;
  const rad = (normDeg * Math.PI) / 180;
  const x = Math.sin(rad) * radius;
  const z = Math.cos(rad) * radius - radius;
  const projScale = CAROUSEL_PERSPECTIVE / (CAROUSEL_PERSPECTIVE - z);
  const screenX = x * projScale;
  const s = CAROUSEL_SCALE * projScale;
  const ry = -Math.sin(rad) * 26;
  const depthNorm = (Math.cos(rad) + 1) / 2; // 1 = front, 0 = back
  const zIndex = Math.round(depthNorm * 100);
  const foilShiftPct = Math.sin(rad) * 46 * (14 / 24);
  const veilAlpha = Math.min(0.76, (1 - depthNorm) * 0.85) * 0.8;
  const isHidden = depthNorm < 0.08;

  return {
    transform: `translate3d(${screenX.toFixed(1)}px, ${(
      (1 - depthNorm) *
      10
    ).toFixed(1)}px, 0) scale(${s.toFixed(4)}) rotateY(${ry.toFixed(1)}deg)`,
    opacity: "1",
    visibility: isHidden ? "hidden" : "visible",
    zIndex: String(zIndex),
    foilTransform: `translate3d(${foilShiftPct.toFixed(2)}%, 0, 0)`,
    veilOpacity: veilAlpha.toFixed(3),
  };
}

function getMetallicEdgeGradient(rarity) {
  if (rarity === "SSR") {
    return "linear-gradient(180deg, #b45309 0%, #fde68a 24%, #fbcfe8 48%, #fef08a 72%, #b45309 100%)";
  }
  if (rarity === "SR") {
    return "linear-gradient(180deg, #64748b 0%, #f1f5f9 26%, #d8b4fe 52%, #e2e8f0 76%, #475569 100%)";
  }
  return "linear-gradient(180deg, #475569 0%, #e0f2fe 30%, #ffffff 50%, #bae6fd 72%, #475569 100%)";
}

// 計算右側未翻開疊卡嘅分離偏移（令每一張剩餘卡都清晰睇得出數量，左側已翻開卡唔再疊底）
function getStackOffsets(relIndex, behindCount) {
  if (relIndex <= 0) {
    return { x: 0, y: 0, scale: 1, rot: 0, opacity: 1 };
  }
  const maxVisible = Math.min(Math.max(1, behindCount), 9);
  const stepX = behindCount <= 2 ? 18 : Math.max(8, Math.floor(54 / maxVisible));
  const stepY = behindCount <= 2 ? 10 : Math.max(4, Math.floor(26 / maxVisible));
  const rotStep = behindCount <= 2 ? 2 : Math.max(0.8, 7 / maxVisible);
  const scaleStep = behindCount <= 2 ? 0.032 : Math.max(0.012, 0.09 / maxVisible);
  return {
    x: relIndex * stepX,
    y: -relIndex * stepY,
    scale: Math.max(0.82, 1 - relIndex * scaleStep),
    rot: relIndex * rotStep,
    opacity: Math.max(0.76, 1 - relIndex * 0.05),
  };
}

function formatOffsetTransform(o) {
  return `translate3d(${o.x.toFixed(1)}px, ${o.y.toFixed(1)}px, 0) scale(${o.scale.toFixed(4)}) rotate(${o.rot.toFixed(2)}deg)`;
}

function getCardDisplayWidth(metrics, isWide) {
  const ratio = metrics?.ratio;
  const isLandscape = Boolean(metrics?.isLandscape);
  if (typeof ratio === "number" && Number.isFinite(ratio) && ratio > 0) {
    if (isLandscape || ratio > LANDSCAPE_RATIO_THRESHOLD) {
      const maxW = isWide ? 320 : 288;
      const maxH = isWide ? 328 : 288;
      return Math.max(200, Math.min(maxW, Math.round(maxH * ratio)));
    }
    if (ratio >= 0.92 && ratio <= LANDSCAPE_RATIO_THRESHOLD) {
      return isWide ? 268 : 236;
    }
    const maxW = isWide ? 256 : 224;
    const maxH = ratio < 0.72 ? (isWide ? 320 : 280) : isWide ? 341 : 299;
    return Math.max(150, Math.min(maxW, Math.round(maxH * ratio)));
  }
  if (isLandscape) return isWide ? 320 : 288;
  return isWide ? 256 : 224;
}

function CardBackFace({
  showSSRHint = false,
  showLabel = true,
  hasImgError = false,
  onImgError,
  className = "",
}) {
  const [localErr, setLocalErr] = useState(false);
  const backImgFailed = hasImgError || localErr || !CARD_BACK_IMAGE;

  return (
    <div
      className={`group relative aspect-[3/4] w-full select-none overflow-hidden rounded-[8px] border-2 bg-gradient-to-br from-[#1b113a] via-[#2c1555] to-[#0f172a] p-2.5 ${showSSRHint
        ? "border-amber-200/95 shadow-[0_0_24px_rgba(251,191,36,0.45)]"
        : "border-white/95 shadow-[0_14px_30px_rgba(0,0,0,0.5)]"
        } ${className}`}
    >
      {!backImgFailed ? (
        <img
          src={CARD_BACK_IMAGE}
          alt="小卡背面"
          draggable={false}
          loading="eager"
          decoding="async"
          onError={() => {
            setLocalErr(true);
            onImgError?.();
          }}
          className="absolute inset-0 h-full w-full object-cover"
        />
      ) : null}

      <div
        className={`relative z-10 flex h-full w-full flex-col items-center justify-center rounded-[5px] border p-4 text-center ${showSSRHint
          ? "border-amber-200/75 bg-slate-950/35"
          : "border-pink-200/45 bg-slate-950/40"
          }`}
      >
        <div
          className={`flex h-16 w-16 items-center justify-center rounded-full border ${showSSRHint
            ? "border-amber-200/80 bg-amber-300/20"
            : "border-pink-200/45 bg-pink-400/15"
            }`}
        >
          <Sparkles
            className={`h-8 w-8 ${showSSRHint ? "text-amber-200" : "text-pink-100"}`}
          />
        </div>
        {showLabel ? (
          <>
            <div className="mt-4 text-xs font-black tracking-widest text-white uppercase [text-shadow:0_1px_2px_rgba(0,0,0,0.75)]">
              Photo Card
            </div>
            <div
              className={`mt-1 text-[11px] font-bold [text-shadow:0_1px_2px_rgba(0,0,0,0.75)] ${showSSRHint ? "text-amber-200" : "text-pink-100/90"
                }`}
            >
              {showSSRHint ? "✨ 透出淡淡金光..." : "輕觸翻開揭曉"}
            </div>
          </>
        ) : null}
      </div>
    </div>
  );
}

function StarburstSvg({ className = "", color = "#fef08a", coreColor = "#ffffff" }) {
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden="true">
      <path
        d="M50 0 C53 34 66 47 100 50 C66 53 53 66 50 100 C47 66 34 53 0 50 C34 47 47 34 50 0 Z"
        fill={color}
      />
      <path
        d="M50 22 C52 40 60 48 78 50 C60 52 52 60 50 78 C48 60 40 52 22 50 C40 48 48 40 50 22 Z"
        fill={coreColor}
        opacity="0.92"
      />
      <circle cx="50" cy="50" r="5" fill="#ffffff" />
    </svg>
  );
}

function PackTopStrip({
  showSSR = false,
  showTearHint = false,
  isTearing = false,
  topStripErr = false,
  onTopStripErr,
  onTopStripTap,
}) {
  const crimpBg =
    "repeating-linear-gradient(90deg, rgba(255,255,255,0.48) 0px, rgba(255,255,255,0.48) 2px, rgba(0,0,0,0.22) 2px, rgba(0,0,0,0.22) 5px)";

  const borderClass = showSSR
    ? "border-amber-200/95 ssr-pack-glow"
    : "border-emerald-300/70";

  return (
    <div
      onClick={onTopStripTap}
      className={`relative z-30 flex h-11 w-full shrink-0 flex-col justify-between overflow-hidden rounded-t-[4px] border-x border-t bg-emerald-700 bg-gradient-to-b from-emerald-500 via-emerald-600 to-emerald-800 sm:h-12 ${borderClass} ${isTearing ? "pack-header-strip-fly" : ""
        }`}
    >
      {!topStripErr ? (
        <img
          src={PACK_LAYER_ASSETS.topStrip}
          alt=""
          draggable={false}
          loading="eager"
          decoding="async"
          onError={onTopStripErr}
          className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center"
        />
      ) : (
        <div
          className="pointer-events-none relative z-0 h-3 w-full opacity-80"
          style={{ backgroundImage: crimpBg }}
        />
      )}

      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-10"
        style={{
          background:
            "linear-gradient(90deg, rgba(255,255,255,0.3) 0%, rgba(255,255,255,0.08) 14%, transparent 32%, transparent 74%, rgba(0,0,0,0.22) 90%, rgba(0,0,0,0.4) 100%)",
        }}
      />

      <div className="relative z-20 flex flex-1 items-center justify-center text-[10px] font-black tracking-widest text-white uppercase">
        {showTearHint ? (
          <span className="rounded-full bg-slate-950/70 px-2.5 py-0.5 shadow-sm [text-shadow:0_1px_2px_rgba(0,0,0,0.75)]">
            ✂ 沿虛線滑開卡包
          </span>
        ) : null}
      </div>

      <div
        aria-hidden="true"
        className="relative z-20 h-[2px] w-full bg-gradient-to-r from-cyan-200/80 via-white/95 to-emerald-200/85"
      />
    </div>
  );
}

function PackTearBackGlow({
  zoomScale,
  showSSR = false,
  isTearing = false,
  isEmerging = false,
  lightRaysErr = false,
  onLightRaysErr,
}) {
  if (isEmerging) return null;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center overflow-visible"
    >
      <div
        style={{
          transform: `translate3d(0px, ${PACK_ZOOM_Y_PCT}%, 0) scale(${zoomScale})`,
        }}
        className="relative aspect-[3/4.35] w-64 sm:w-72"
      >
        {showSSR ? (
          <div className="ssr-pack-aura absolute -inset-10 rounded-full" />
        ) : null}

        <div className="pointer-events-none absolute inset-x-0 top-11 h-0 overflow-visible sm:top-12">
          {isTearing ? (
            <div
              className={`pack-natural-wash absolute left-1/2 -ml-[230px] -top-[195px] h-[360px] w-[460px] ${showSSR ? "pack-natural-wash-ssr" : ""
                }`}
            />
          ) : null}
          {!lightRaysErr ? (
            <img
              src={PACK_LAYER_ASSETS.lightRays}
              alt=""
              draggable={false}
              loading="eager"
              decoding="async"
              onError={onLightRaysErr}
              className={`pack-rays-fan pointer-events-none absolute bottom-[-54px] left-1/2 h-[260px] w-[162%] max-w-none select-none object-fill sm:bottom-[-64px] sm:h-[300px] ${isTearing
                ? `pack-rays-fan-anim ${showSSR ? "pack-rays-fan-ssr" : ""}`
                : "opacity-0"
                }`}
            />
          ) : null}
        </div>
      </div>
    </div>
  );
}

function PackTearFrontOverlay({
  zoomScale,
  showSSR = false,
  topStripErr = false,
  onTopStripErr,
}) {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center overflow-visible"
    >
      <div
        style={{
          transform: `translate3d(0px, ${PACK_ZOOM_Y_PCT}%, 0) scale(${zoomScale})`,
        }}
        className="relative aspect-[3/4.35] w-64 sm:w-72"
      >
        <PackTopStrip
          showSSR={showSSR}
          isTearing
          topStripErr={topStripErr}
          onTopStripErr={onTopStripErr}
        />

        <div className="pointer-events-none absolute inset-x-0 top-11 h-0 overflow-visible sm:top-12">
          <div
            className={`pack-natural-seam absolute left-1/2 -ml-[145px] -top-[28px] h-[56px] w-[290px] ${showSSR ? "pack-natural-seam-ssr" : ""
              }`}
          />

          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[160px] overflow-visible">
            {NATURAL_MOTES.map((mote, i) => (
              <div
                key={i}
                style={{
                  left: mote.left,
                  bottom: mote.bottom,
                  width: mote.size,
                  height: mote.size,
                  "--mote-dx": mote.dx,
                  "--mote-dy": mote.dy,
                  "--mote-dur": mote.dur,
                  "--mote-delay": mote.delay,
                  "--mote-op": showSSR
                    ? String(Math.min(1, Number(mote.op) + 0.12))
                    : mote.op,
                  background: showSSR
                    ? "radial-gradient(circle closest-side, rgba(255,255,255,0.96) 0%, rgba(254,240,138,0.62) 44%, transparent 100%)"
                    : "radial-gradient(circle closest-side, rgba(255,255,255,0.92) 0%, rgba(224,242,254,0.48) 46%, transparent 100%)",
                }}
                className="pack-natural-mote absolute -translate-x-1/2 rounded-full"
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function FoilPackVisual({
  imgErrs = {},
  onAssetError,
  showSSR = false,
  showAura = true,
  showTearHint = false,
  hideTopStrip = false,
  isTearing = false,
  isDropping = false,
  showCenterFoil = false,
  initialFoilTransform = "translate3d(0%, 0, 0)",
  initialVeilOpacity = "0",
  foilRef,
  veilRef,
  tearBarRef,
  tearSparkRef,
  onTopStripTap,
}) {
  const crimpBg =
    "repeating-linear-gradient(90deg, rgba(255,255,255,0.48) 0px, rgba(255,255,255,0.48) 2px, rgba(0,0,0,0.22) 2px, rgba(0,0,0,0.22) 5px)";

  const bodyCoverSrc = BLIND_PACK_STYLE.coverImage;
  const bodyImgFailed = Boolean(imgErrs.bodyFoil) || !bodyCoverSrc;
  const borderClass = showSSR
    ? "border-amber-200/95 ssr-pack-glow"
    : BLIND_PACK_STYLE.borderGlow;

  return (
    <div className="relative flex h-full w-full flex-col">
      {!isTearing && !isDropping && !hideTopStrip ? (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-0 rounded-[4px] bg-emerald-950"
        />
      ) : null}

      {showAura && showSSR && !isDropping ? (
        <div
          aria-hidden="true"
          className="ssr-pack-aura pointer-events-none absolute -inset-8 -z-10 rounded-full"
        />
      ) : null}

      {!isDropping && !hideTopStrip ? (
        <>
          <PackTopStrip
            showSSR={showSSR}
            showTearHint={showTearHint}
            isTearing={isTearing}
            topStripErr={Boolean(imgErrs.topStrip)}
            onTopStripErr={() => onAssetError?.("topStrip")}
            onTopStripTap={onTopStripTap}
          />

          {!isTearing ? (
            <div className="relative z-40 h-0 w-full shrink-0">
              <div
                className={`w-full border-t-[2px] border-dashed ${showSSR
                  ? "animate-pulse border-amber-200"
                  : "border-white/80"
                  }`}
              />
              <div
                ref={tearBarRef}
                aria-hidden="true"
                style={{
                  transform: "scaleX(0)",
                  transformOrigin: "left center",
                  opacity: 0,
                }}
                className="pointer-events-none absolute -top-[2.5px] left-0 h-[4px] w-full rounded-full bg-gradient-to-r from-amber-200 via-white to-cyan-200 shadow-[0_0_12px_rgba(255,255,255,0.9)]"
              />
              <div
                ref={tearSparkRef}
                aria-hidden="true"
                style={{
                  transform: "translate3d(0px, 0, 0) scale(0.6)",
                  opacity: 0,
                  background:
                    "radial-gradient(circle closest-side, rgba(255,255,255,0.98) 0%, rgba(253,224,71,0.72) 48%, transparent 100%)",
                }}
                className="pointer-events-none absolute -top-[9px] -left-[9px] h-[18px] w-[18px] rounded-full"
              />
            </div>
          ) : null}
        </>
      ) : (
        <div className="h-11 w-full shrink-0 sm:h-12" />
      )}

      {isTearing || isDropping ? (
        <div
          aria-hidden="true"
          className="pack-holo-lip pointer-events-none absolute inset-x-0 top-11 z-30 h-[5px] sm:top-12"
        />
      ) : null}

      <div
        className={`relative z-20 flex min-h-0 w-full flex-1 flex-col items-center justify-between overflow-hidden rounded-b-[4px] border-x border-b bg-emerald-950 bg-gradient-to-br ${BLIND_PACK_STYLE.gradient} ${borderClass} ${showSSR && !isDropping ? "ssr-sheen-clean" : ""
          } ${isTearing || isDropping ? "border-t-0" : "-mt-px"}`}
      >
        {!bodyImgFailed ? (
          <img
            src={bodyCoverSrc}
            alt="卡包"
            draggable={false}
            loading="eager"
            decoding="async"
            onError={() => onAssetError?.("bodyFoil")}
            className="absolute inset-0 h-full w-full object-cover object-center"
          />
        ) : null}

        {!imgErrs.centerSeam ? (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 left-1/2 z-[5] w-[11%] -translate-x-1/2 overflow-hidden border-x border-white/35"
          >
            <img
              src={PACK_LAYER_ASSETS.centerSeam}
              alt=""
              draggable={false}
              loading="eager"
              decoding="async"
              onError={() => onAssetError?.("centerSeam")}
              className="h-full w-full object-cover object-center"
            />
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/25 via-transparent to-black/25" />
          </div>
        ) : null}

        {isTearing ? (
          <div
            aria-hidden="true"
            className={`pack-natural-spill pointer-events-none absolute inset-x-0 top-0 z-30 h-20 ${showSSR ? "pack-natural-spill-ssr" : ""
              }`}
          />
        ) : null}

        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-10"
          style={{
            background:
              "linear-gradient(90deg, rgba(255,255,255,0.34) 0%, rgba(255,255,255,0.10) 10%, transparent 25%, transparent 72%, rgba(0,0,0,0.16) 87%, rgba(0,0,0,0.42) 100%)",
          }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-3 z-10 w-3 bg-gradient-to-r from-white/25 to-transparent"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 right-2.5 z-10 w-2.5 bg-gradient-to-l from-black/28 to-transparent"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 z-10 h-5 bg-gradient-to-b from-black/22 to-transparent"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 z-10 h-6 bg-gradient-to-t from-black/32 to-transparent"
        />

        {showCenterFoil ? (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-10 overflow-hidden"
          >
            <div
              style={{
                width: "160%",
                left: "-30%",
                background:
                  "linear-gradient(112deg, transparent 22%, rgba(255,255,255,0.08) 38%, rgba(255,255,255,0.4) 50%, rgba(212,240,255,0.16) 58%, transparent 74%)",
              }}
              className="pack-center-foil-anim absolute -inset-y-6"
            />
          </div>
        ) : (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-10 overflow-hidden"
          >
            <div
              ref={foilRef}
              aria-hidden="true"
              style={{
                width: "240%",
                left: "-70%",
                backgroundImage:
                  "linear-gradient(112deg, transparent 36%, rgba(255,255,255,0.034) 44%, rgba(255,255,255,0.168) 50%, rgba(212,240,255,0.067) 55%, transparent 64%)",
                transform: initialFoilTransform,
              }}
              className="pointer-events-none absolute inset-y-0"
            />
          </div>
        )}

        <div className="flex-1" />

        {bodyImgFailed ? (
          <div className="relative z-10 mx-4 flex flex-col items-center rounded-xl border border-white/30 bg-slate-950/55 px-5 py-4 text-center shadow-lg">
            <Sparkles className="h-8 w-8 text-amber-200" />
            <div className="mt-1.5 text-sm font-black tracking-widest text-white uppercase">
              Idol Pack
            </div>
          </div>
        ) : null}

        <div className="flex-1" />

        <div className="relative z-10 w-full">
          <div className="h-px w-full bg-white/35" />
          <div
            className="h-3.5 w-full bg-emerald-950"
            style={{ backgroundImage: crimpBg }}
          />
        </div>
      </div>

      {veilRef ? (
        <div
          ref={veilRef}
          aria-hidden="true"
          style={{
            backgroundColor: "rgb(2, 6, 23)",
            opacity: initialVeilOpacity,
          }}
          className="pointer-events-none absolute inset-0 z-50 rounded-[4px]"
        />
      ) : null}
    </div>
  );
}

function FlipRevealCard({
  card,
  isNew = false,
  initialFlipped = false,
  skipRevealAnim = false,
  initialMetrics = null,
  isWide = false,
  canGoNext = false,
  nextCardRef = null,
  prevCardRef = null,
  nextRestOffset = null,
  exitLeftOffset = REVEAL_EXIT_LEFT,
  exitRightOffset = REVEAL_EXIT_RIGHT,
  isBrowsing = false,
  swipeActionsRef = null,
  cardBackErr = false,
  onCardBackErr,
  onFlip,
  onInspectCard = null,
  onMetricsChange,
  onDismissNext,
}) {
  const [flipped, setFlipped] = useState(initialFlipped);
  const [detectedMetrics, setDetectedMetrics] = useState(initialMetrics);

  const cardWrapRef = useRef(null);
  const dragDirRef = useRef(null);
  const pointerStateRef = useRef({
    active: false,
    pointerId: null,
    startX: 0,
    startY: 0,
    startTime: 0,
    dx: 0,
    dy: 0,
    mode: "idle",
  });
  const rafRef = useRef(0);
  const swipeTimerRef = useRef(0);
  const suppressClickRef = useRef(false);
  const suppressTimerRef = useRef(0);
  const transitioningRef = useRef(false);

  const isSSR = card.rarity === "SSR";
  const isSR = card.rarity === "SR";
  const resolvedMetrics = useMemo(() => {
    const ratio =
      (typeof detectedMetrics?.ratio === "number" && detectedMetrics.ratio > 0
        ? detectedMetrics.ratio
        : null) ??
      (typeof initialMetrics?.ratio === "number" && initialMetrics.ratio > 0
        ? initialMetrics.ratio
        : null);
    const isLandscape =
      ratio !== null
        ? ratio > LANDSCAPE_RATIO_THRESHOLD
        : Boolean(initialMetrics?.isLandscape) ||
          Boolean(detectedMetrics?.isLandscape);
    if (!isLandscape && ratio === null) return null;
    return { isLandscape, ratio };
  }, [initialMetrics, detectedMetrics]);
  const cardDisplayWidth = flipped
    ? getCardDisplayWidth(resolvedMetrics, isWide)
    : null;
  const edgeGradient = getMetallicEdgeGradient(card.rarity);

  const flipClass =
    flipped && !skipRevealAnim
      ? isSSR
        ? "flip-swing-ssr"
        : isSR
          ? "flip-swing-sr"
          : "flip-swing-r"
      : "";
  const idleDelay = skipRevealAnim
    ? "0s"
    : isSSR
      ? "0.86s"
      : isSR
        ? "0.64s"
        : "0.48s";
  const popDelay = skipRevealAnim
    ? "0s"
    : isSSR
      ? "0.88s"
      : isSR
        ? "0.60s"
        : "0.40s";

  useEffect(() => {
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      if (swipeTimerRef.current) clearTimeout(swipeTimerRef.current);
      if (suppressTimerRef.current) clearTimeout(suppressTimerRef.current);
    };
  }, []);

  const onMetricsChangeRef = useRef(onMetricsChange);
  onMetricsChangeRef.current = onMetricsChange;
  const onDismissNextRef = useRef(onDismissNext);
  onDismissNextRef.current = onDismissNext;

  const reportMetrics = useCallback((isLand, ratio = null) => {
    const hasValidRatio =
      typeof ratio === "number" && Number.isFinite(ratio) && ratio > 0;
    const nextIsLand = hasValidRatio
      ? ratio > LANDSCAPE_RATIO_THRESHOLD
      : Boolean(isLand);

    setDetectedMetrics((prev) => {
      const resolvedRatio = hasValidRatio ? ratio : prev?.ratio ?? null;
      const lockedIsLand =
        resolvedRatio !== null
          ? resolvedRatio > LANDSCAPE_RATIO_THRESHOLD
          : Boolean(prev?.isLandscape) || nextIsLand;
      if (
        prev &&
        prev.isLandscape === lockedIsLand &&
        prev.ratio === resolvedRatio
      ) {
        return prev;
      }
      return { isLandscape: lockedIsLand, ratio: resolvedRatio };
    });

    if (onMetricsChangeRef.current) {
      onMetricsChangeRef.current(nextIsLand, hasValidRatio ? ratio : null);
    }
  }, []);

  const handleCardOrientation = useCallback(
    (isLand, ratio = null) => {
      reportMetrics(Boolean(isLand), ratio);
    },
    [reportMetrics]
  );

  function resetSideCards(animated = true) {
    const tr = animated
      ? `transform 360ms ${RESET_EASE}, opacity 320ms ease`
      : "none";
    const nextEl = canGoNext ? nextCardRef?.current : null;
    const prevEl = canGoNext && isBrowsing ? prevCardRef?.current : null;
    const hasDistinctPrev = Boolean(prevEl && prevEl !== nextEl);

    if (nextEl && nextRestOffset) {
      const restTarget =
        isBrowsing && !hasDistinctPrev && dragDirRef.current === "right"
          ? BROWSE_PREV_REST
          : nextRestOffset;
      nextEl.style.transition = tr;
      nextEl.style.transform = formatOffsetTransform(restTarget);
      nextEl.style.opacity = String(restTarget.opacity);
      nextEl.style.zIndex = "17";
    }
    if (hasDistinctPrev) {
      prevEl.style.transition = tr;
      prevEl.style.transform = formatOffsetTransform(BROWSE_PREV_REST);
      prevEl.style.opacity = String(BROWSE_PREV_REST.opacity);
      prevEl.style.zIndex = "16";
    }
    if (animated) {
      dragDirRef.current = null;
    }
  }

  function interpolateOffset(from, to, p) {
    const t = Math.max(0, Math.min(1, p));
    return {
      x: from.x + (to.x - from.x) * t,
      y: from.y + (to.y - from.y) * t,
      scale: from.scale + (to.scale - from.scale) * t,
      rot: from.rot + (to.rot - from.rot) * t,
      opacity: from.opacity + (to.opacity - from.opacity) * t,
    };
  }

  function applyDragFrame() {
    rafRef.current = 0;
    const el = cardWrapRef.current;
    const st = pointerStateRef.current;
    if (!el || !st.active) return;

    const dx = st.dx;
    if (dx === 0) {
      el.style.transition = "none";
      el.style.transform = "translate3d(0, 0, 0)";
      el.style.opacity = "1";
      resetSideCards(false);
      return;
    }

    const dir = dx < 0 ? "left" : "right";
    if (!canGoNext) {
      const raw = dx * 0.2;
      const resisted = dir === "left" ? Math.max(-34, raw) : Math.min(34, raw);
      el.style.transition = "none";
      el.style.transform = `translate3d(${resisted.toFixed(1)}px, 0, 0) rotate(${(resisted * 0.06).toFixed(2)}deg)`;
      el.style.opacity = "1";
      resetSideCards(false);
      return;
    }

    dragDirRef.current = dir;
    const centerOffset = { x: 0, y: 0, scale: 1, rot: 0, opacity: 1 };
    const progress = Math.min(1, Math.abs(dx) / 220);
    const exitTarget = dir === "right" ? exitRightOffset : exitLeftOffset;
    const activeCur = interpolateOffset(centerOffset, exitTarget, progress);
    el.style.willChange = "transform, opacity";
    el.style.transition = "none";
    el.style.transform = formatOffsetTransform(activeCur);
    el.style.opacity = String(activeCur.opacity);

    const nextEl = nextCardRef?.current;
    const prevEl = isBrowsing ? prevCardRef?.current || nextEl : nextEl;
    const incomingEl = isBrowsing && dir === "right" ? prevEl : nextEl;
    const otherEl =
      isBrowsing && incomingEl
        ? incomingEl === prevEl
          ? nextEl && nextEl !== prevEl
            ? nextEl
            : null
          : prevEl && prevEl !== nextEl
            ? prevEl
            : null
        : null;

    if (otherEl) {
      const otherRest =
        otherEl === nextEl ? BROWSE_NEXT_REST : BROWSE_PREV_REST;
      otherEl.style.zIndex = "16";
      otherEl.style.transition = "none";
      otherEl.style.transform = formatOffsetTransform(otherRest);
      otherEl.style.opacity = String(otherRest.opacity);
    }

    const entryStart = isBrowsing
      ? dir === "right"
        ? BROWSE_PREV_REST
        : BROWSE_NEXT_REST
      : nextRestOffset;
    if (incomingEl && entryStart) {
      const nextCur = interpolateOffset(entryStart, centerOffset, progress);
      incomingEl.style.zIndex = isBrowsing ? "19" : "17";
      incomingEl.style.transition = "none";
      incomingEl.style.transform = formatOffsetTransform(nextCur);
      incomingEl.style.opacity = String(nextCur.opacity);
    }
  }

  function triggerSwipeNext(direction = "left") {
    if (transitioningRef.current || !canGoNext) return;
    transitioningRef.current = true;
    const dir = direction === "right" ? "right" : "left";
    const el = cardWrapRef.current;
    const nextEl = nextCardRef?.current;
    const prevEl = isBrowsing ? prevCardRef?.current || nextEl : nextEl;
    const incomingEl = isBrowsing && dir === "right" ? prevEl : nextEl;
    const otherEl =
      isBrowsing && incomingEl
        ? incomingEl === prevEl
          ? nextEl && nextEl !== prevEl
            ? nextEl
            : null
          : prevEl && prevEl !== nextEl
            ? prevEl
            : null
        : null;
    const exitTarget = dir === "right" ? exitRightOffset : exitLeftOffset;

    if (el) {
      el.style.willChange = "transform, opacity";
      el.style.transition = `transform ${SWIPE_DURATION_MS}ms ${RESET_EASE}, opacity 320ms ease`;
      el.style.transform = formatOffsetTransform(exitTarget);
      el.style.opacity = String(exitTarget.opacity);
    }
    if (otherEl) {
      const otherRest =
        otherEl === nextEl ? BROWSE_NEXT_REST : BROWSE_PREV_REST;
      otherEl.style.zIndex = "16";
      otherEl.style.transition = "none";
      otherEl.style.transform = formatOffsetTransform(otherRest);
      otherEl.style.opacity = String(otherRest.opacity);
    }
    if (incomingEl) {
      if (isBrowsing && dragDirRef.current !== dir) {
        const entryStart =
          dir === "right" ? BROWSE_PREV_REST : BROWSE_NEXT_REST;
        incomingEl.style.transition = "none";
        incomingEl.style.transform = formatOffsetTransform(entryStart);
        incomingEl.style.opacity = String(entryStart.opacity);
        void incomingEl.offsetWidth;
      }
      incomingEl.style.zIndex = isBrowsing ? "19" : "17";
      incomingEl.style.transition = `transform ${SWIPE_DURATION_MS}ms ${RESET_EASE}, opacity 320ms ease`;
      incomingEl.style.transform = "translate3d(0px, 0px, 0) scale(1) rotate(0deg)";
      incomingEl.style.opacity = "1";
    }
    dragDirRef.current = null;

    swipeTimerRef.current = window.setTimeout(() => {
      swipeTimerRef.current = 0;
      if (onDismissNextRef.current) onDismissNextRef.current(dir);
    }, SWIPE_DURATION_MS - 15);
  }

  const triggerSwipeNextRef = useRef(triggerSwipeNext);
  triggerSwipeNextRef.current = triggerSwipeNext;

  useEffect(() => {
    if (!swipeActionsRef) return undefined;
    const api = {
      next: (direction = "left") => triggerSwipeNextRef.current(direction),
    };
    swipeActionsRef.current = api;
    return () => {
      if (swipeActionsRef.current === api) {
        swipeActionsRef.current = null;
      }
    };
  }, [swipeActionsRef]);

  function handlePointerDown(e) {
    if (transitioningRef.current || pointerStateRef.current.active) return;
    if (suppressTimerRef.current) {
      clearTimeout(suppressTimerRef.current);
      suppressTimerRef.current = 0;
    }
    suppressClickRef.current = false;
    pointerStateRef.current = {
      active: true,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      startTime: performance.now(),
      dx: 0,
      dy: 0,
      mode: "idle",
    };
  }

  function handlePointerMove(e) {
    const st = pointerStateRef.current;
    if (!st.active || st.pointerId !== e.pointerId || transitioningRef.current) return;
    const dx = e.clientX - st.startX;
    const dy = e.clientY - st.startY;
    st.dx = dx;
    st.dy = dy;

    if (
      st.mode === "idle" &&
      Math.abs(dx) > 16 &&
      Math.abs(dx) >= Math.abs(dy) * 0.9
    ) {
      st.mode = "swipe";
      suppressClickRef.current = true;
      try {
        e.currentTarget.setPointerCapture?.(e.pointerId);
      } catch {
        // ignore capture errors on synthetic pointers
      }
    }

    if (st.mode === "swipe" && !rafRef.current) {
      rafRef.current = window.requestAnimationFrame(applyDragFrame);
    }
  }

  function finishPointer(e, canceled = false) {
    const st = pointerStateRef.current;
    if (!st.active) return;
    if (e && st.pointerId !== null && e.pointerId !== st.pointerId) return;
    st.active = false;
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = 0;
    }

    const { dx, mode, startTime } = st;
    const dt = Math.max(1, performance.now() - startTime);
    const vx = dx / dt;

    if (mode === "swipe") {
      if (suppressTimerRef.current) clearTimeout(suppressTimerRef.current);
      suppressTimerRef.current = window.setTimeout(() => {
        suppressClickRef.current = false;
        suppressTimerRef.current = 0;
      }, 320);

      if (!canceled && canGoNext) {
        if (dx <= -72 || (vx < -0.36 && dx < -28)) {
          triggerSwipeNext("left");
          return;
        }
        if (dx >= 72 || (vx > 0.36 && dx > 28)) {
          triggerSwipeNext("right");
          return;
        }
      }
    }

    const el = cardWrapRef.current;
    if (el) {
      el.style.transition = `transform 360ms ${RESET_EASE}, opacity 320ms ease`;
      el.style.transform = "translate3d(0, 0, 0)";
      el.style.opacity = "1";
    }
    resetSideCards(true);
  }

  const canInspect = flipped && Boolean(onInspectCard);

  function handleCardClick() {
    if (transitioningRef.current) return;
    if (suppressClickRef.current) {
      suppressClickRef.current = false;
      return;
    }
    if (!flipped) {
      setFlipped(true);
      if (onFlip) onFlip();
      return;
    }
    if (onInspectCard) {
      onInspectCard(card);
    }
  }

  const hitCursorClass = !flipped
    ? "cursor-pointer"
    : canGoNext
      ? "cursor-grab active:cursor-grabbing"
      : canInspect
        ? "cursor-pointer"
        : "cursor-default";

  return (
    <div
      ref={cardWrapRef}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={(e) => finishPointer(e, false)}
      onPointerCancel={(e) => finishPointer(e, true)}
      style={{ touchAction: "pan-y" }}
      className="relative flex h-full w-full items-center justify-center select-none"
    >
      <div
        data-card-hit="true"
        role={!flipped || canInspect ? "button" : undefined}
        tabIndex={!flipped || canInspect ? 0 : undefined}
        aria-label={
          !flipped ? "翻開小卡" : canInspect ? "放大預覽小卡" : undefined
        }
        onClick={!flipped || canInspect ? handleCardClick : undefined}
        onKeyDown={
          !flipped || canInspect
            ? (e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                handleCardClick();
              }
            }
            : undefined
        }
        style={{
          ...(cardDisplayWidth ? { width: `${cardDisplayWidth}px` } : {}),
          WebkitTapHighlightColor: "transparent",
        }}
        className={`perspective-1200 relative z-10 ${hitCursorClass} ${cardDisplayWidth ? "" : "w-56 sm:w-64"}`}
      >
        {!flipped && isSSR ? (
          <div
            aria-hidden="true"
            className="ssr-card-aura pointer-events-none absolute -inset-6 -z-10 rounded-full"
          />
        ) : flipped && (isSSR || isSR) ? (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -inset-8 -z-10 rounded-full opacity-80"
            style={{
              background: isSSR
                ? "radial-gradient(circle closest-side, rgba(251,191,36,0.34) 0%, rgba(244,114,182,0.12) 56%, transparent 100%)"
                : "radial-gradient(circle closest-side, rgba(192,132,252,0.25) 0%, rgba(226,232,240,0.10) 56%, transparent 100%)",
            }}
          />
        ) : null}

        {flipped && !skipRevealAnim && isSSR ? (
          <div className="pointer-events-none absolute inset-0 z-30">
            {SSR_BURST_STARS.map((st, i) => (
              <div
                key={`burst-${i}`}
                style={{
                  "--burst-delay": st.delay,
                  "--burst-dur": st.dur,
                }}
                className={`starburst-burst-anim absolute ${st.pos}`}
              >
                <StarburstSvg
                  className={st.size}
                  color={st.color}
                  coreColor={st.core}
                />
              </div>
            ))}
          </div>
        ) : null}

        {flipped && (isSSR || isSR) ? (
          <div className="pointer-events-none absolute inset-0 z-20">
            {(isSSR ? REVEAL_SPARKLES : SR_SPARKLES).map((sp, i) => (
              <div
                key={`tw-${i}`}
                style={{
                  ...sp.style,
                  "--sparkle-dur": sp.dur,
                  "--sparkle-delay": sp.delay,
                }}
                className="reveal-sparkle-star absolute"
              >
                <StarburstSvg
                  className={sp.size}
                  color={
                    isSSR
                      ? i % 2 === 0
                        ? "#fde047"
                        : "#f9a8d4"
                      : "#d8b4fe"
                  }
                  coreColor={isSSR ? "#fffbeb" : "#f8fafc"}
                />
              </div>
            ))}
          </div>
        ) : null}

        {flipped && isNew ? (
          <div
            style={
              skipRevealAnim
                ? { opacity: 1, transform: "rotate(-6deg)" }
                : { "--pop-delay": popDelay }
            }
            className={`pointer-events-none absolute -left-2.5 -top-2.5 z-40 rounded-full border-2 border-white bg-gradient-to-r from-rose-500 via-pink-500 to-amber-400 px-2.5 py-0.5 text-[10px] font-black tracking-widest text-white shadow-[0_4px_12px_rgba(244,63,94,0.55)] uppercase ${skipRevealAnim ? "" : "badge-pop-in"
              }`}
          >
            NEW
          </div>
        ) : null}

        <div
          style={skipRevealAnim ? { transform: "rotateY(180deg)" } : undefined}
          className={`preserve-3d pointer-events-none relative w-full ${flipClass}`}
        >
          <div
            aria-hidden="true"
            style={{
              left: "calc(100% - 2.5px)",
              width: "5px",
              top: "6px",
              bottom: "6px",
              transform: "rotateY(90deg)",
              background: edgeGradient,
            }}
            className="pointer-events-none absolute"
          />

          <div
            aria-hidden="true"
            style={{
              left: "-2.5px",
              width: "5px",
              top: "6px",
              bottom: "6px",
              transform: "rotateY(-90deg)",
              background: edgeGradient,
            }}
            className="pointer-events-none absolute"
          />

          <div
            style={{
              transform: "translate3d(0, 0, 2.5px)",
              willChange: "transform",
            }}
            className={`backface-hidden w-full ${flipped ? "pointer-events-none absolute inset-0" : ""
              }`}
          >
            <CardBackFace
              showSSRHint={isSSR}
              showLabel
              hasImgError={cardBackErr}
              onImgError={onCardBackErr}
            />
          </div>

          <div
            style={{
              transform: "rotateY(180deg) translate3d(0, 0, 2.5px)",
              willChange: "transform",
            }}
            className={`backface-hidden w-full ${flipped ? "relative" : "absolute inset-0"
              }`}
          >
            <div className={flipped ? "card-idle-tilt-wrap" : ""}>
              <div
                style={flipped ? { "--idle-delay": idleDelay } : undefined}
                className={flipped ? "card-idle-tilt" : ""}
              >
                <CardFrame
                  card={card}
                  variant="full"
                  adaptiveAspect
                  disableTilt
                  playRevealFlash={flipped && !skipRevealAnim && isSSR}
                  onOrientationChange={handleCardOrientation}
                  className="w-full"
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function PackOpener({
  packSize = 1,
  drawnCards = [],
  newFlags = [],
  onComplete,
  onInspectCard = null,
  onRevealRarityChange,
}) {
  const [phase, setPhase] = useState("selecting");
  const [imgErrs, setImgErrs] = useState({});
  const [selectedSlot, setSelectedSlot] = useState(0);
  const [activeIndex, setActiveIndex] = useState(0);
  const [flippedIndices, setFlippedIndices] = useState({});
  const [justFlippedIndex, setJustFlippedIndex] = useState(null);
  const [cardMetricsMap, setCardMetricsMap] = useState({});
  const [isWide, setIsWide] = useState(() =>
    typeof window !== "undefined"
      ? window.matchMedia("(min-width: 640px)").matches
      : false
  );

  const angleRef = useRef(0);
  const slotRefs = useRef([]);
  const foilRefs = useRef([]);
  const veilRefs = useRef([]);
  const carouselRafRef = useRef(0);
  const carouselPendingAngleRef = useRef(0);
  const carouselDragRef = useRef({
    active: false,
    pointerId: null,
    startX: 0,
    startAngle: 0,
    lastX: 0,
    lastTime: 0,
    velocity: 0,
    moved: false,
  });
  const carouselMovedTimerRef = useRef(0);

  const tearStartXRef = useRef(null);
  const tearPointerIdRef = useRef(null);
  const tearDraggedRef = useRef(false);
  const tearDragResetTimerRef = useRef(0);
  const tearRafRef = useRef(0);
  const tearPendingRef = useRef({ pct: 0, fromLeft: true });
  const tearBarRef = useRef(null);
  const tearSparkRef = useRef(null);
  const heroPackRef = useRef(null);

  const nextCardRef = useRef(null);
  const prevCardRef = useRef(null);
  const swipeActionsRef = useRef(null);

  const phaseTimerRef = useRef(0);
  const drawnCardsRef = useRef(drawnCards);
  drawnCardsRef.current = drawnCards;
  const onRevealRarityChangeRef = useRef(onRevealRarityChange);
  onRevealRarityChangeRef.current = onRevealRarityChange;

  const hasSSR = drawnCards.some((c) => c.rarity === "SSR");
  const radius = isWide ? 205 : 162;
  const zoomScale = isWide ? 1.28 : 1.22;

  const handleAssetError = useCallback((key) => {
    setImgErrs((prev) => (prev[key] ? prev : { ...prev, [key]: true }));
  }, []);

  const initialCarouselSlots = useMemo(
    () =>
      Array.from({ length: PACK_COUNT }, (_, i) =>
        getCarouselSlotLayout(i, 0, radius)
      ),
    [radius]
  );

  useEffect(() => {
    if (typeof window === "undefined") return;
    const mq = window.matchMedia("(min-width: 640px)");
    const onChange = (e) => setIsWide(e.matches);
    mq.addEventListener?.("change", onChange);
    return () => mq.removeEventListener?.("change", onChange);
  }, []);

  const drawSignature = useMemo(
    () =>
      drawnCards
        .map((c, i) => `${i}:${c?.id ?? ""}:${c?.rarity ?? ""}`)
        .join("|"),
    [drawnCards]
  );
  const resetKey = `${packSize}:${drawSignature}`;

  // Tier 1 + Tier 2 預載與解碼：先載入卡包分層素材及卡背，再於空閒時分批預載今包所有小卡大圖（與 CardFrame 優先次序一致）
  useEffect(() => {
    let cancelled = false;
    let cancelIdle = () => {};

    const coreUrls = Array.from(
      new Set(
        [
          BLIND_PACK_STYLE.coverImage,
          PACK_LAYER_ASSETS.topStrip,
          PACK_LAYER_ASSETS.centerSeam,
          PACK_LAYER_ASSETS.lightRays,
          CARD_BACK_IMAGE,
        ].filter(Boolean)
      )
    );

    const seenPrimary = new Set();
    const cardsToPreload = [];
    for (const card of drawnCardsRef.current) {
      const { primary } = getCardFullImageSources(card);
      if (primary && !seenPrimary.has(primary)) {
        seenPrimary.add(primary);
        cardsToPreload.push(card);
      }
    }

    const loadBatch = async (cards, batchSize = 2) => {
      for (let i = 0; i < cards.length; i += batchSize) {
        if (cancelled) return;
        const slice = cards.slice(i, i + batchSize);
        await Promise.all(slice.map((c) => preloadCardFullImage(c)));
        if (cancelled) return;
        if (i + batchSize < cards.length) {
          await new Promise((res) => {
            cancelIdle = scheduleIdleTask(res);
          });
        }
      }
    };

    Promise.all(
      coreUrls.map((u) => preloadAndDecodeImage(u, { pin: true }))
    ).then(() => {
      if (cancelled || cardsToPreload.length === 0) return;
      cancelIdle = scheduleIdleTask(() => {
        loadBatch(cardsToPreload, 2);
      });
    });

    return () => {
      cancelled = true;
      cancelIdle();
    };
  }, [resetKey, drawSignature]);

  // Tier 3 優先預載：進入放大/撕包/抽卡階段或切換卡位時，即時優先解碼當前同前後幾張小卡大圖
  useEffect(() => {
    if (phase === "selecting") return;
    const cards = drawnCardsRef.current;
    if (!cards.length) return;
    const targets = [activeIndex, activeIndex + 1, activeIndex + 2];
    if (cards.length > 1) {
      targets.push((activeIndex - 1 + cards.length) % cards.length);
    }
    const seen = new Set();
    for (const idx of targets) {
      const card = cards[idx];
      if (!card) continue;
      const { primary } = getCardFullImageSources(card);
      if (primary && !seen.has(primary)) {
        seen.add(primary);
        preloadCardFullImage(card);
      }
    }
  }, [phase, activeIndex, drawSignature]);

  useLayoutEffect(() => {
    if (phaseTimerRef.current) {
      clearTimeout(phaseTimerRef.current);
      phaseTimerRef.current = 0;
    }
    if (carouselMovedTimerRef.current) {
      clearTimeout(carouselMovedTimerRef.current);
      carouselMovedTimerRef.current = 0;
    }
    if (tearDragResetTimerRef.current) {
      clearTimeout(tearDragResetTimerRef.current);
      tearDragResetTimerRef.current = 0;
    }
    if (carouselRafRef.current) {
      cancelAnimationFrame(carouselRafRef.current);
      carouselRafRef.current = 0;
    }
    if (tearRafRef.current) {
      cancelAnimationFrame(tearRafRef.current);
      tearRafRef.current = 0;
    }
    setPhase("selecting");
    setImgErrs({});
    setSelectedSlot(0);
    setActiveIndex(0);
    setFlippedIndices({});
    setJustFlippedIndex(null);
    setCardMetricsMap({});
    angleRef.current = 0;
    carouselDragRef.current = {
      active: false,
      pointerId: null,
      startX: 0,
      startAngle: 0,
      lastX: 0,
      lastTime: 0,
      velocity: 0,
      moved: false,
    };
    tearStartXRef.current = null;
    tearPointerIdRef.current = null;
    tearDraggedRef.current = false;
  }, [resetKey]);

  useEffect(() => {
    if (!onRevealRarityChange) return;
    if (phase === "stack" && flippedIndices[activeIndex]) {
      onRevealRarityChange(drawnCards[activeIndex]?.rarity || null);
    } else {
      onRevealRarityChange(null);
    }
  }, [phase, activeIndex, flippedIndices, drawnCards, onRevealRarityChange]);

  useEffect(() => {
    return () => {
      if (phaseTimerRef.current) {
        clearTimeout(phaseTimerRef.current);
        phaseTimerRef.current = 0;
      }
      if (carouselMovedTimerRef.current) {
        clearTimeout(carouselMovedTimerRef.current);
        carouselMovedTimerRef.current = 0;
      }
      if (tearDragResetTimerRef.current) {
        clearTimeout(tearDragResetTimerRef.current);
        tearDragResetTimerRef.current = 0;
      }
      if (carouselRafRef.current) {
        cancelAnimationFrame(carouselRafRef.current);
        carouselRafRef.current = 0;
      }
      if (tearRafRef.current) {
        cancelAnimationFrame(tearRafRef.current);
        tearRafRef.current = 0;
      }
      onRevealRarityChangeRef.current?.(null);
    };
  }, []);

  const applyCarouselLayout = useCallback(
    (degOffset, animated = false) => {
      for (let i = 0; i < PACK_COUNT; i += 1) {
        const slotEl = slotRefs.current[i];
        if (!slotEl) continue;
        const layout = getCarouselSlotLayout(i, degOffset, radius);

        slotEl.style.transition = animated
          ? `transform 560ms ${RESET_EASE}`
          : "none";
        slotEl.style.transform = layout.transform;
        slotEl.style.opacity = "1";
        slotEl.style.visibility = layout.visibility;
        slotEl.style.zIndex = layout.zIndex;

        const foilEl = foilRefs.current[i];
        if (foilEl) {
          foilEl.style.transition = animated
            ? `transform 560ms ${RESET_EASE}`
            : "none";
          foilEl.style.transform = layout.foilTransform;
        }

        const veilEl = veilRefs.current[i];
        if (veilEl) {
          veilEl.style.transition = animated ? "opacity 480ms ease" : "none";
          veilEl.style.opacity = layout.veilOpacity;
        }
      }
    },
    [radius]
  );

  useLayoutEffect(() => {
    if (phase === "selecting") {
      applyCarouselLayout(angleRef.current, false);
    }
  }, [phase, applyCarouselLayout]);

  const handleCardMetricsChange = useCallback((idx, isLand, ratio = null) => {
    setCardMetricsMap((prev) => {
      const existing = prev[idx];
      const hasValidRatio =
        typeof ratio === "number" && Number.isFinite(ratio) && ratio > 0;
      const resolvedRatio = hasValidRatio ? ratio : existing?.ratio ?? null;
      const lockedIsLand =
        resolvedRatio !== null
          ? resolvedRatio > LANDSCAPE_RATIO_THRESHOLD
          : Boolean(existing?.isLandscape) || Boolean(isLand);
      if (
        existing &&
        existing.isLandscape === lockedIsLand &&
        existing.ratio === resolvedRatio
      ) {
        return prev;
      }
      return {
        ...prev,
        [idx]: {
          isLandscape: lockedIsLand,
          ratio: resolvedRatio,
        },
      };
    });
  }, []);

  function snapCarouselTo(targetAngle) {
    if (carouselRafRef.current) {
      cancelAnimationFrame(carouselRafRef.current);
      carouselRafRef.current = 0;
    }
    angleRef.current = targetAngle;
    applyCarouselLayout(targetAngle, true);
  }

  function handleCarouselPointerDown(e) {
    if (phase !== "selecting" || carouselDragRef.current.active) return;
    if (carouselMovedTimerRef.current) {
      clearTimeout(carouselMovedTimerRef.current);
      carouselMovedTimerRef.current = 0;
    }
    carouselDragRef.current = {
      active: true,
      pointerId: e.pointerId,
      startX: e.clientX,
      startAngle: angleRef.current,
      lastX: e.clientX,
      lastTime: performance.now(),
      velocity: 0,
      moved: false,
    };
  }

  function handleCarouselPointerMove(e) {
    if (phase !== "selecting") return;
    const st = carouselDragRef.current;
    if (!st.active || st.pointerId !== e.pointerId) return;

    const dx = e.clientX - st.startX;
    if (Math.abs(dx) > 8) {
      st.moved = true;
      try {
        e.currentTarget.setPointerCapture?.(e.pointerId);
      } catch {
        // ignore
      }
    }

    const now = performance.now();
    const dt = Math.max(1, now - st.lastTime);
    st.velocity = (e.clientX - st.lastX) / dt;
    st.lastX = e.clientX;
    st.lastTime = now;

    const nextAngle = st.startAngle + dx * 0.42;
    angleRef.current = nextAngle;
    carouselPendingAngleRef.current = nextAngle;

    if (!carouselRafRef.current) {
      carouselRafRef.current = window.requestAnimationFrame(() => {
        carouselRafRef.current = 0;
        applyCarouselLayout(carouselPendingAngleRef.current, false);
      });
    }
  }

  function handleCarouselPointerUp(e) {
    if (phase !== "selecting") return;
    const st = carouselDragRef.current;
    if (!st.active) return;
    if (e && st.pointerId !== null && e.pointerId !== st.pointerId) return;
    st.active = false;
    st.pointerId = null;
    if (carouselRafRef.current) {
      cancelAnimationFrame(carouselRafRef.current);
      carouselRafRef.current = 0;
    }
    if (!st.moved) return;

    const momentum = st.velocity * 95;
    const targetSnap =
      Math.round((angleRef.current + momentum) / STEP_DEG) * STEP_DEG;
    snapCarouselTo(targetSnap);

    if (carouselMovedTimerRef.current) {
      clearTimeout(carouselMovedTimerRef.current);
    }
    carouselMovedTimerRef.current = window.setTimeout(() => {
      carouselDragRef.current.moved = false;
      carouselMovedTimerRef.current = 0;
    }, 120);
  }

  function handlePackSlotClick(slotIdx, { fromKeyboard = false } = {}) {
    if (phase !== "selecting") return;
    if (!fromKeyboard && carouselDragRef.current.moved) return;

    const relDeg = slotIdx * STEP_DEG + angleRef.current;
    const normDeg = (((relDeg + 180) % 360) + 360) % 360 - 180;

    if (Math.abs(normDeg) > 16) {
      snapCarouselTo(angleRef.current - normDeg);
      return;
    }

    if (carouselRafRef.current) {
      cancelAnimationFrame(carouselRafRef.current);
      carouselRafRef.current = 0;
    }

    setSelectedSlot(slotIdx);
    setPhase("zooming");

    for (let i = 0; i < PACK_COUNT; i += 1) {
      const slotEl = slotRefs.current[i];
      if (!slotEl) continue;

      if (i === slotIdx) {
        slotEl.style.transition = `transform ${ZOOM_DURATION_MS}ms ${RESET_EASE}, opacity 300ms ease`;
        slotEl.style.transform = `translate3d(0px, ${PACK_ZOOM_Y_PCT}%, 0) scale(${zoomScale}) rotateY(0deg)`;
        slotEl.style.opacity = "1";
        slotEl.style.visibility = "visible";
        slotEl.style.zIndex = "150";
      } else {
        const otherRel = i * STEP_DEG + angleRef.current;
        const otherNorm = (((otherRel + 180) % 360) + 360) % 360 - 180;
        const pushDir = otherNorm >= 0 ? 1 : -1;
        slotEl.style.transition = `transform ${ZOOM_DURATION_MS}ms ${RESET_EASE}, opacity 280ms ease`;
        slotEl.style.transform = `translate3d(${pushDir * 240}px, 18px, 0) scale(0.45) rotateY(${-pushDir * 35}deg)`;
        slotEl.style.opacity = "0";
      }

      const veilEl = veilRefs.current[i];
      if (veilEl && i === slotIdx) {
        veilEl.style.transition = "opacity 320ms ease";
        veilEl.style.opacity = "0";
      }
    }

    if (phaseTimerRef.current) clearTimeout(phaseTimerRef.current);
    phaseTimerRef.current = window.setTimeout(() => {
      phaseTimerRef.current = 0;
      setPhase("sealed");
    }, ZOOM_DURATION_MS);
  }

  function updateTearVisual(pct, fromLeft = true) {
    const bar = tearBarRef.current;
    const spark = tearSparkRef.current;
    const packW = heroPackRef.current?.offsetWidth || 256;
    if (bar) {
      bar.style.transformOrigin = fromLeft ? "left center" : "right center";
      bar.style.transform = `scaleX(${pct.toFixed(3)})`;
      bar.style.opacity = pct > 0.02 ? "1" : "0";
    }
    if (spark) {
      const sparkX = fromLeft ? pct * packW : (1 - pct) * packW;
      spark.style.transform = `translate3d(${sparkX.toFixed(1)}px, 0, 0) scale(${(
        0.6 +
        pct * 0.85
      ).toFixed(2)})`;
      spark.style.opacity = pct > 0.02 ? "1" : "0";
    }
  }

  function triggerTear() {
    if (phase !== "sealed") return;
    tearStartXRef.current = null;
    tearPointerIdRef.current = null;
    tearDraggedRef.current = false;
    if (tearDragResetTimerRef.current) {
      clearTimeout(tearDragResetTimerRef.current);
      tearDragResetTimerRef.current = 0;
    }
    if (tearRafRef.current) {
      cancelAnimationFrame(tearRafRef.current);
      tearRafRef.current = 0;
    }
    setPhase("tearing");
    updateTearVisual(1, true);
    if (phaseTimerRef.current) clearTimeout(phaseTimerRef.current);
    phaseTimerRef.current = window.setTimeout(() => {
      phaseTimerRef.current = 0;
      setPhase("emerging");
      phaseTimerRef.current = window.setTimeout(() => {
        phaseTimerRef.current = 0;
        setPhase("stack");
      }, EMERGE_DURATION_MS);
    }, TEAR_DURATION_MS);
  }

  function handleTearPointerDown(e) {
    if (phase !== "sealed" || tearPointerIdRef.current !== null) return;
    if (tearDragResetTimerRef.current) {
      clearTimeout(tearDragResetTimerRef.current);
      tearDragResetTimerRef.current = 0;
    }
    tearPointerIdRef.current = e.pointerId;
    tearStartXRef.current = e.clientX;
    tearDraggedRef.current = false;
    try {
      e.currentTarget.setPointerCapture?.(e.pointerId);
    } catch {
      // ignore
    }
  }

  function handleTearPointerMove(e) {
    if (phase !== "sealed" || tearStartXRef.current === null) return;
    if (e.pointerId !== tearPointerIdRef.current) return;
    const dx = e.clientX - tearStartXRef.current;
    const dist = Math.abs(dx);
    if (dist > 6) tearDraggedRef.current = true;
    const pct = Math.min(1, dist / 95);
    if (pct >= 1) {
      triggerTear();
      return;
    }
    tearPendingRef.current = { pct, fromLeft: dx >= 0 };
    if (!tearRafRef.current) {
      tearRafRef.current = window.requestAnimationFrame(() => {
        tearRafRef.current = 0;
        updateTearVisual(
          tearPendingRef.current.pct,
          tearPendingRef.current.fromLeft
        );
      });
    }
  }

  function handleTearPointerUp(e) {
    if (phase !== "sealed") return;
    if (
      e &&
      tearPointerIdRef.current !== null &&
      e.pointerId !== tearPointerIdRef.current
    ) {
      return;
    }
    tearStartXRef.current = null;
    tearPointerIdRef.current = null;
    if (tearRafRef.current) {
      cancelAnimationFrame(tearRafRef.current);
      tearRafRef.current = 0;
    }
    updateTearVisual(0, true);
    if (tearDraggedRef.current) {
      if (tearDragResetTimerRef.current) {
        clearTimeout(tearDragResetTimerRef.current);
      }
      tearDragResetTimerRef.current = window.setTimeout(() => {
        tearDraggedRef.current = false;
        tearDragResetTimerRef.current = 0;
      }, 120);
    }
  }

  function handleTopStripTap() {
    if (phase !== "sealed" || tearDraggedRef.current) return;
    triggerTear();
  }

  function handleDismissToNext(direction = "left") {
    if (drawnCards.length <= 1) return;
    const allOpen = drawnCards.every((_, idx) => Boolean(flippedIndices[idx]));
    if (!allOpen && !flippedIndices[activeIndex]) return;
    const step = allOpen && direction === "right" ? -1 : 1;
    const nextIdx = allOpen
      ? (activeIndex + step + drawnCards.length) % drawnCards.length
      : activeIndex + 1;
    if (!allOpen && nextIdx >= drawnCards.length) return;
    setJustFlippedIndex(null);
    setActiveIndex(nextIdx);
  }

  if (phase === "selecting" || phase === "zooming") {
    const isZooming = phase === "zooming";

    return (
      <div className="mt-4 flex w-full flex-col items-center overflow-x-clip">
        <div
          className={`mb-2 inline-flex items-center rounded-full border border-transparent px-3 py-1 text-xs font-bold tracking-wider text-pink-100/90 transition-opacity duration-300 ${isZooming ? "opacity-0" : "opacity-100"
            }`}
        >
          左右旋轉揀選一個卡包 · 點擊中間開啟
        </div>

        <div
          className={`relative flex h-[392px] w-full max-w-md items-center justify-center overflow-hidden sm:h-[436px] ${isZooming ? "pack-half-mask" : ""
            }`}
        >
          <div
            onPointerDown={handleCarouselPointerDown}
            onPointerMove={handleCarouselPointerMove}
            onPointerUp={handleCarouselPointerUp}
            onPointerCancel={handleCarouselPointerUp}
            style={{
              touchAction: "pan-y",
              perspective: "1200px",
              transformStyle: "flat",
            }}
            className="relative flex h-full w-full cursor-grab items-center justify-center active:cursor-grabbing"
          >
            {Array.from({ length: PACK_COUNT }).map((_, i) => {
              const initLayout = initialCarouselSlots[i];
              return (
                <div
                  key={i}
                  ref={(el) => {
                    slotRefs.current[i] = el;
                  }}
                  style={{
                    transform: initLayout.transform,
                    opacity: 1,
                    visibility: initLayout.visibility,
                    zIndex: initLayout.zIndex,
                  }}
                  onClick={() => handlePackSlotClick(i)}
                  role="button"
                  tabIndex={0}
                  aria-label="選擇卡包"
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      handlePackSlotClick(i, { fromKeyboard: true });
                    }
                  }}
                  className="pack-carousel-slot absolute aspect-[3/4.35] w-64 cursor-pointer select-none sm:w-72"
                >
                  <FoilPackVisual
                    imgErrs={imgErrs}
                    onAssetError={handleAssetError}
                    showSSR={isZooming && i === selectedSlot && hasSSR}
                    initialFoilTransform={initLayout.foilTransform}
                    initialVeilOpacity={initLayout.veilOpacity}
                    foilRef={(el) => {
                      foilRefs.current[i] = el;
                    }}
                    veilRef={(el) => {
                      veilRefs.current[i] = el;
                    }}
                  />
                </div>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  if (phase === "sealed" || phase === "tearing") {
    const isTearing = phase === "tearing";

    return (
      <div className="mt-4 flex w-full flex-col items-center overflow-x-clip">
        <div
          className={`mb-2 inline-flex items-center rounded-full border border-transparent px-3 py-1 text-xs font-bold tracking-wider transition-opacity duration-200 ${isTearing
            ? "opacity-0"
            : hasSSR
              ? "text-amber-200"
              : "text-pink-100/90"
            }`}
        >
          {hasSSR ? "✨ 卡包隱約透出微光，沿虛線滑開！" : "沿虛線左右滑開卡包"}
        </div>

        <div className="relative flex h-[392px] w-full max-w-md flex-col items-center sm:h-[436px]">
          {/* 隱藏預熱卡背圖層：放喺不透明卡包後方，確保進入 emerging 前 GPU 紋理已經就緒 */}
          {!imgErrs.cardBack && CARD_BACK_IMAGE ? (
            <img
              src={CARD_BACK_IMAGE}
              alt=""
              aria-hidden="true"
              draggable={false}
              loading="eager"
              decoding="async"
              onError={() => handleAssetError("cardBack")}
              className="pointer-events-none absolute bottom-4 left-1/2 z-0 h-28 w-20 -translate-x-1/2 object-cover opacity-[0.01]"
            />
          ) : null}

          <PackTearBackGlow
            zoomScale={zoomScale}
            showSSR={hasSSR}
            isTearing={isTearing}
            isEmerging={false}
            lightRaysErr={Boolean(imgErrs.lightRays)}
            onLightRaysErr={() => handleAssetError("lightRays")}
          />

          <div className="pack-half-mask pointer-events-none absolute inset-0 z-20 flex items-center justify-center overflow-hidden">
            <div
              style={{
                transform: `translate3d(0px, ${PACK_ZOOM_Y_PCT}%, 0) scale(${zoomScale})`,
              }}
              className="pointer-events-auto relative flex items-center justify-center"
            >
              <div
                ref={heroPackRef}
                onPointerDown={phase === "sealed" ? handleTearPointerDown : undefined}
                onPointerMove={phase === "sealed" ? handleTearPointerMove : undefined}
                onPointerUp={phase === "sealed" ? handleTearPointerUp : undefined}
                onPointerCancel={phase === "sealed" ? handleTearPointerUp : undefined}
                style={phase === "sealed" ? { touchAction: "none" } : undefined}
                className={`perspective-1200 relative aspect-[3/4.35] w-64 select-none sm:w-72 ${phase === "sealed"
                  ? "pack-float-anim cursor-grab active:cursor-grabbing"
                  : ""
                  }`}
              >
                <FoilPackVisual
                  imgErrs={imgErrs}
                  onAssetError={handleAssetError}
                  showSSR={hasSSR}
                  showAura={false}
                  showTearHint={phase === "sealed"}
                  hideTopStrip={isTearing}
                  isTearing={isTearing}
                  isDropping={false}
                  showCenterFoil={phase === "sealed"}
                  tearBarRef={tearBarRef}
                  tearSparkRef={tearSparkRef}
                  onTopStripTap={handleTopStripTap}
                />
              </div>
            </div>
          </div>

          {isTearing ? (
            <PackTearFrontOverlay
              zoomScale={zoomScale}
              showSSR={hasSSR}
              topStripErr={Boolean(imgErrs.topStrip)}
              onTopStripErr={() => handleAssetError("topStrip")}
            />
          ) : null}
        </div>
      </div>
    );
  }

  // emerging 與 stack 共用同一套卡疊 DOM，消除退包結束時整疊卡背卸載重建嘅卡頓閃跳
  const isEmerging = phase === "emerging";
  const currentCard = drawnCards[activeIndex];
  const behindCount = Math.max(0, drawnCards.length - 1 - activeIndex);
  const allFlipped =
    drawnCards.length > 0 &&
    drawnCards.every((_, idx) => Boolean(flippedIndices[idx]));
  const isCurrentFlipped = Boolean(flippedIndices[activeIndex]);
  const canGoNext = allFlipped
    ? drawnCards.length > 1
    : isCurrentFlipped && activeIndex < drawnCards.length - 1;
  const nextIdx =
    drawnCards.length <= 1
      ? null
      : allFlipped
        ? (activeIndex + 1) % drawnCards.length
        : activeIndex < drawnCards.length - 1
          ? activeIndex + 1
          : null;
  const prevIdx =
    allFlipped && drawnCards.length > 1
      ? (activeIndex - 1 + drawnCards.length) % drawnCards.length
      : null;
  const isCurrentSSR = currentCard?.rarity === "SSR";
  const isCurrentSR = currentCard?.rarity === "SR";
  const skipCurrentRevealAnim =
    isCurrentFlipped && justFlippedIndex !== activeIndex;
  const stampBase = skipCurrentRevealAnim
    ? 0
    : isCurrentSSR
      ? 0.98
      : isCurrentSR
        ? 0.68
        : 0.48;

  const nextRestOffset =
    nextIdx === null
      ? null
      : allFlipped
        ? BROWSE_NEXT_REST
        : getStackOffsets(1, behindCount);
  const exitLeftOffset = allFlipped ? BROWSE_PREV_REST : REVEAL_EXIT_LEFT;
  const exitRightOffset = allFlipped ? BROWSE_NEXT_REST : REVEAL_EXIT_RIGHT;

  const sideIndices = [];
  if (allFlipped) {
    if (nextIdx !== null) sideIndices.push(nextIdx);
    if (prevIdx !== null && prevIdx !== nextIdx) sideIndices.push(prevIdx);
  } else {
    for (
      let idx = activeIndex + 1;
      idx <= Math.min(drawnCards.length - 1, activeIndex + 9);
      idx += 1
    ) {
      sideIndices.push(idx);
    }
    sideIndices.sort((a, b) => b - a);
  }

  return (
    <div className="mt-4 flex w-full flex-col items-center overflow-x-clip">
      <div
        className={`mb-2 inline-flex items-center gap-1.5 rounded-full border border-pink-300/35 bg-pink-400/15 px-3 py-1 text-xs font-bold text-pink-100 transition-opacity duration-200 ${isEmerging ? "pointer-events-none opacity-0" : "opacity-100"
          }`}
      >
        <Sparkles className="h-3.5 w-3.5 text-amber-300" />
        {drawnCards.length > 1
          ? allFlipped
            ? onInspectCard
              ? "全部翻開晒！左撥下一張・右撥上一張 · 點擊放大"
              : "全部翻開晒！左撥下一張・右撥上一張"
            : isCurrentFlipped
              ? onInspectCard
                ? "左右撥開睇下一張 · 點擊放大預覽"
                : "左右撥開，揭曉下一張小卡"
              : "點擊卡背翻開小卡"
          : isCurrentFlipped
            ? onInspectCard
              ? "小卡已翻開 · 點擊放大預覽"
              : "小卡已翻開"
            : "點擊卡背翻開小卡"}
      </div>

      <div className="relative flex w-full max-w-md flex-col items-center">
        <div
          className={`relative z-10 flex h-[304px] w-full max-w-sm items-center justify-center sm:h-[346px] ${isEmerging ? "card-stack-emerge pointer-events-none" : ""
            }`}
        >
          {currentCard ? (
            <>
              {sideIndices.map((idx) => {
                const rel = idx - activeIndex;
                const isImmediateNext = nextIdx !== null && idx === nextIdx;
                const isImmediatePrev =
                  allFlipped &&
                  prevIdx !== null &&
                  idx === prevIdx &&
                  idx !== nextIdx;
                const offset = allFlipped
                  ? isImmediatePrev
                    ? BROWSE_PREV_REST
                    : BROWSE_NEXT_REST
                  : getStackOffsets(rel, behindCount);
                const sideCard = drawnCards[idx];
                const isSideFlipped = allFlipped || Boolean(flippedIndices[idx]);
                const sideWidth = isSideFlipped
                  ? getCardDisplayWidth(cardMetricsMap[idx], isWide)
                  : null;

                return (
                  <div
                    key={`${sideCard.id}-side-${idx}`}
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 flex items-center justify-center"
                  >
                    <div
                      ref={
                        isImmediateNext
                          ? nextCardRef
                          : isImmediatePrev
                            ? prevCardRef
                            : undefined
                      }
                      style={{
                        transform: formatOffsetTransform(offset),
                        opacity: offset.opacity,
                        zIndex: allFlipped
                          ? isImmediatePrev
                            ? 16
                            : 17
                          : 18 - Math.abs(rel),
                        transition: allFlipped
                          ? "none"
                          : `transform ${SWIPE_DURATION_MS}ms ${RESET_EASE}, opacity 320ms ease`,
                        ...(sideWidth ? { width: `${sideWidth}px` } : {}),
                      }}
                      className={`relative ${sideWidth ? "" : "w-56 sm:w-64"}`}
                    >
                      {isSideFlipped ? (
                        <CardFrame
                          card={sideCard}
                          variant="full"
                          adaptiveAspect
                          disableTilt
                          onOrientationChange={(isLand, ratio) =>
                            handleCardMetricsChange(idx, isLand, ratio)
                          }
                          className="w-full"
                        />
                      ) : (
                        <CardBackFace
                          showSSRHint={false}
                          showLabel={false}
                          hasImgError={Boolean(imgErrs.cardBack)}
                          onImgError={() => handleAssetError("cardBack")}
                          className="border-slate-100/95 shadow-[2px_4px_10px_rgba(0,0,0,0.45)]"
                        />
                      )}
                    </div>
                  </div>
                );
              })}

              <div className="relative z-20 flex h-full w-full items-center justify-center">
                <FlipRevealCard
                  key={`${currentCard.id}-${activeIndex}`}
                  card={currentCard}
                  isNew={Boolean(newFlags[activeIndex])}
                  initialFlipped={isCurrentFlipped}
                  skipRevealAnim={skipCurrentRevealAnim}
                  initialMetrics={cardMetricsMap[activeIndex] || null}
                  isWide={isWide}
                  canGoNext={canGoNext}
                  nextCardRef={nextCardRef}
                  prevCardRef={prevCardRef}
                  nextRestOffset={nextRestOffset}
                  exitLeftOffset={exitLeftOffset}
                  exitRightOffset={exitRightOffset}
                  isBrowsing={allFlipped}
                  swipeActionsRef={swipeActionsRef}
                  cardBackErr={Boolean(imgErrs.cardBack)}
                  onCardBackErr={() => handleAssetError("cardBack")}
                  onFlip={() => {
                    setFlippedIndices((prev) => ({
                      ...prev,
                      [activeIndex]: true,
                    }));
                    setJustFlippedIndex(activeIndex);
                  }}
                  onInspectCard={onInspectCard}
                  onMetricsChange={(isLand, ratio) =>
                    handleCardMetricsChange(activeIndex, isLand, ratio)
                  }
                  onDismissNext={handleDismissToNext}
                />
              </div>
            </>
          ) : null}
        </div>

        {isEmerging ? (
          <div
            aria-hidden="true"
            className="pack-half-mask pointer-events-none absolute inset-x-0 top-0 z-30 flex h-[392px] items-center justify-center overflow-hidden sm:h-[436px]"
          >
            <div
              style={{
                transform: `translate3d(0px, ${PACK_ZOOM_Y_PCT}%, 0) scale(${zoomScale})`,
              }}
              className="relative flex items-center justify-center"
            >
              <div className="perspective-1200 pack-drop-support pointer-events-none relative aspect-[3/4.35] w-64 select-none sm:w-72">
                <FoilPackVisual
                  imgErrs={imgErrs}
                  onAssetError={handleAssetError}
                  showSSR={hasSSR}
                  showAura={false}
                  showTearHint={false}
                  hideTopStrip
                  isTearing={false}
                  isDropping
                  showCenterFoil={false}
                />
              </div>
            </div>
          </div>
        ) : null}

        <div
          className={`flex w-full flex-col items-center transition-opacity duration-200 ${isEmerging ? "pointer-events-none opacity-0" : "opacity-100"
            }`}
        >
          {currentCard ? (
            <div className="mt-3 flex min-h-[78px] flex-col items-center gap-1.5 text-center">
              {isCurrentFlipped ? (
                <>
                  <div className="flex items-center justify-center gap-1">
                    {isCurrentSSR ? (
                      <>
                        <Crown
                          style={
                            skipCurrentRevealAnim
                              ? { opacity: 1 }
                              : { "--stamp-delay": `${stampBase.toFixed(2)}s` }
                          }
                          className={`h-4 w-4 fill-amber-300 text-amber-200 ${skipCurrentRevealAnim ? "" : "rarity-stamp-in"
                            }`}
                        />
                        {[0, 1, 2].map((i) => (
                          <Star
                            key={i}
                            style={
                              skipCurrentRevealAnim
                                ? { opacity: 1 }
                                : {
                                  "--stamp-delay": `${(
                                    stampBase +
                                    0.1 +
                                    i * 0.09
                                  ).toFixed(2)}s`,
                                }
                            }
                            className={`h-3.5 w-3.5 fill-amber-300 text-amber-100 ${skipCurrentRevealAnim ? "" : "rarity-stamp-in"
                              }`}
                          />
                        ))}
                      </>
                    ) : isCurrentSR ? (
                      [0, 1].map((i) => (
                        <Star
                          key={i}
                          style={
                            skipCurrentRevealAnim
                              ? { opacity: 1 }
                              : {
                                "--stamp-delay": `${(stampBase + i * 0.1).toFixed(
                                  2
                                )}s`,
                              }
                          }
                          className={`h-3.5 w-3.5 fill-violet-200 text-violet-100 ${skipCurrentRevealAnim ? "" : "rarity-stamp-in"
                            }`}
                        />
                      ))
                    ) : (
                      <Star
                        style={
                          skipCurrentRevealAnim
                            ? { opacity: 1 }
                            : { "--stamp-delay": `${stampBase.toFixed(2)}s` }
                        }
                        className={`h-3.5 w-3.5 fill-sky-200 text-sky-100 ${skipCurrentRevealAnim ? "" : "rarity-stamp-in"
                          }`}
                      />
                    )}
                  </div>

                  <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs font-bold text-white">
                    <span className="text-amber-300">
                      {getCardLevelLabel(currentCard)}
                    </span>
                    <span className="text-white/40">•</span>
                    <span>{currentCard.name}</span>
                  </div>
                </>
              ) : (
                <span
                  className={`mt-1 text-xs transition-colors ${isCurrentSSR
                    ? "font-bold text-amber-100/95"
                    : "text-slate-300/85"
                    }`}
                >
                  {isCurrentSSR ? "✨ 感應到強大光芒..." : "輕觸卡背揭曉小卡"}
                </span>
              )}

              {canGoNext ? (
                <div className="mt-1 flex items-center justify-center gap-2">
                  {allFlipped ? (
                    <>
                      <button
                        type="button"
                        onClick={() => swipeActionsRef.current?.next?.("right")}
                        className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-pink-300/35 bg-pink-400/15 px-3 py-1 text-[11px] font-bold text-pink-100 transition hover:bg-pink-400/25"
                      >
                        <ArrowLeft className="h-3.5 w-3.5 text-amber-200" />
                        上一張
                      </button>
                      <button
                        type="button"
                        onClick={() => swipeActionsRef.current?.next?.("left")}
                        className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-pink-300/35 bg-pink-400/15 px-3 py-1 text-[11px] font-bold text-pink-100 transition hover:bg-pink-400/25"
                      >
                        下一張
                        <ArrowRight className="h-3.5 w-3.5 text-amber-200" />
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => swipeActionsRef.current?.next?.("left")}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-pink-300/35 bg-pink-400/15 px-3.5 py-1 text-[11px] font-bold text-pink-100 transition hover:bg-pink-400/25"
                    >
                      <ArrowLeft className="h-3.5 w-3.5 text-amber-200" />
                      左右撥睇下一張
                      <ArrowRight className="h-3.5 w-3.5 text-amber-200" />
                    </button>
                  )}
                </div>
              ) : null}
            </div>
          ) : null}

          {drawnCards.length > 1 ? (
            <div className="mt-1 flex items-center gap-2">
              <div className="flex gap-1.5">
                {drawnCards.map((c, idx) => {
                  const isFlipped = Boolean(flippedIndices[idx]);
                  const dotClass =
                    idx === activeIndex
                      ? "w-5 bg-amber-300"
                      : isFlipped
                        ? allFlipped
                          ? "w-2 bg-white/80 hover:bg-white"
                          : "w-2 bg-white/75"
                        : "w-2 bg-white/35";
                  if (allFlipped) {
                    return (
                      <button
                        key={`${c.id}-dot-${idx}`}
                        type="button"
                        onClick={() => {
                          setJustFlippedIndex(null);
                          setActiveIndex(idx);
                        }}
                        aria-label={`第 ${idx + 1} 張`}
                        className={`h-2 cursor-pointer rounded-full transition-all ${dotClass}`}
                      />
                    );
                  }
                  return (
                    <span
                      key={`${c.id}-dot-${idx}`}
                      aria-label={`第 ${idx + 1} 張`}
                      className={`h-2 rounded-full transition-all ${dotClass}`}
                    />
                  );
                })}
              </div>
              <span className="text-xs font-bold text-slate-200">
                {activeIndex + 1} / {drawnCards.length}
              </span>
            </div>
          ) : null}

          {onComplete ? (
            <button
              type="button"
              onClick={onComplete}
              className="mt-4 cursor-pointer rounded-full border border-white/20 bg-white/10 px-5 py-1.5 text-xs font-bold text-white transition hover:bg-white/20"
            >
              收好小卡
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
}
