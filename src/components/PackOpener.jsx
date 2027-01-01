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
  getCardLevelLabel,
  PACK_ASSETS,
} from "../config/cardAssets.js";
import CardFrame from "./CardFrame.jsx";

// 統一盲包外觀（旋轉揀包一律相同外觀，保持盲包驚喜）
const BLIND_PACK_STYLE = PACK_ASSETS[1];

// 卡包分層視覺素材（放置於 public/assets/packs/）
const PACK_LAYER_ASSETS = {
  topStrip: "/assets/packs/pack-top-strip.jpg",
  centerSeam: "/assets/packs/pack-center-seam.jpg",
  bodyFoil: "/assets/packs/pack-body-foil.jpg",
  lightRays: "/assets/packs/pack-light-rays.png",
};

const PACK_COUNT = 6;
const STEP_DEG = 360 / PACK_COUNT; // 60°
const CAROUSEL_SCALE = 0.64;
const CAROUSEL_PERSPECTIVE = 900;
const PACK_ZOOM_Y_PCT = 50; // 向下移 50%，只露卡包上半部方便拉撕口
const RESET_EASE = "cubic-bezier(0.22, 1, 0.36, 1)";
const ZOOM_DURATION_MS = 520;
const TEAR_DURATION_MS = 920;
const EMERGE_DURATION_MS = 680;
const SWIPE_DURATION_MS = 320;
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
  const opacity = 0.28 + 0.72 * Math.pow(depthNorm, 1.55);
  const zIndex = Math.round(depthNorm * 100);
  const shift = Math.sin(rad) * 46;
  const veilOp = Math.min(0.65, (1 - depthNorm) * 0.72);

  return {
    transform: `translate3d(${screenX.toFixed(1)}px, ${(
      (1 - depthNorm) *
      10
    ).toFixed(1)}px, 0) scale(${s.toFixed(4)}) rotateY(${ry.toFixed(1)}deg)`,
    opacity: opacity.toFixed(3),
    zIndex: String(zIndex),
    foilTransform: `translate3d(${shift.toFixed(1)}%, 0, 0)`,
    veilOpacity: veilOp.toFixed(3),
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

function getImageMetricsFromEl(containerEl) {
  if (!containerEl) return null;
  const imgs = Array.from(containerEl.querySelectorAll("img"));
  let bestImg = null;
  let bestArea = 0;
  for (const img of imgs) {
    if (
      img.complete &&
      img.naturalWidth > 0 &&
      img.naturalHeight > 0 &&
      Math.max(img.naturalWidth, img.naturalHeight) >= 120
    ) {
      const area = img.naturalWidth * img.naturalHeight;
      if (area > bestArea) {
        bestArea = area;
        bestImg = img;
      }
    }
  }
  if (!bestImg) return null;
  const ratio = bestImg.naturalWidth / bestImg.naturalHeight;
  return {
    isLandscape: ratio > 1.02,
    ratio,
  };
}

function getCardDisplayWidth(metrics, isWide) {
  const ratio = metrics?.ratio;
  const isLandscape = Boolean(metrics?.isLandscape);
  // 依圖片本身寬高比貼合舞台安全範圍（橫圖橫版、直圖直版、方圖方版，避免爆框或裁走）
  if (typeof ratio === "number" && Number.isFinite(ratio) && ratio > 0) {
    if (isLandscape || ratio > 1.05) {
      const maxW = isWide ? 320 : 288;
      const maxH = isWide ? 328 : 288;
      return Math.max(200, Math.min(maxW, Math.round(maxH * ratio)));
    }
    if (ratio >= 0.92 && ratio <= 1.05) {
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
  className = "",
}) {
  const [backImgErr, setBackImgErr] = useState(false);

  return (
    <div
      className={`group relative aspect-[3/4] w-full select-none overflow-hidden rounded-[8px] border-2 bg-gradient-to-br from-[#1b113a] via-[#2c1555] to-[#0f172a] p-2.5 ${showSSRHint
        ? "border-amber-200/95 shadow-[0_0_24px_rgba(251,191,36,0.45)]"
        : "border-white/95 shadow-[0_14px_30px_rgba(0,0,0,0.5)]"
        } ${className}`}
    >
      {!backImgErr && CARD_BACK_IMAGE ? (
        <img
          src={CARD_BACK_IMAGE}
          alt="小卡背面"
          draggable={false}
          onError={() => setBackImgErr(true)}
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
            <div className="mt-4 text-xs font-black tracking-widest text-white uppercase drop-shadow">
              Photo Card
            </div>
            <div
              className={`mt-1 text-[11px] font-bold drop-shadow ${showSSRHint ? "text-amber-200" : "text-pink-100/90"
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
    : "border-emerald-200/35";

  return (
    <div
      onClick={onTopStripTap}
      className={`relative z-30 flex h-11 w-full flex-col justify-between overflow-hidden rounded-t-[4px] border-x border-t bg-gradient-to-b from-emerald-500 via-emerald-600 to-emerald-800 sm:h-12 ${borderClass} ${isTearing ? "pack-header-strip-fly" : ""
        }`}
    >
      {/* 綠色壓紋封頭貼圖（載入失敗自動退回 CSS 壓紋底） */}
      {!topStripErr ? (
        <img
          src={PACK_LAYER_ASSETS.topStrip}
          alt=""
          draggable={false}
          onError={onTopStripErr}
          className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center"
        />
      ) : (
        <div
          className="pointer-events-none relative z-0 h-3 w-full opacity-80"
          style={{ backgroundImage: crimpBg }}
        />
      )}

      {/* 立體圓筒明暗 */}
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
          <span className="rounded-full bg-slate-950/45 px-2.5 py-0.5 shadow-sm drop-shadow-[0_1px_2px_rgba(0,0,0,0.75)] backdrop-blur-[1px]">
            ✂ 沿虛線滑開卡包
          </span>
        ) : null}
      </div>

      {/* 封頭底緣白藍亮線（貼近實物撕口線條） */}
      <div
        aria-hidden="true"
        className="relative z-20 h-[2.5px] w-full bg-gradient-to-r from-cyan-200/80 via-white/95 to-emerald-200/85"
      />
    </div>
  );
}

// 撕開卡包後方嘅無遮罩自然柔光＋扇形彩虹光束（位於卡包主體後面，絕無方形硬邊）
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
        {/* SSR 柔和香檳金呼吸光暈（獨立於遮罩之外，邊緣零裁切） */}
        {showSSR ? (
          <div className="ssr-pack-aura absolute -inset-10 rounded-full" />
        ) : null}

        {/* 撕開瞬間：向上扇形彩虹光束＋自然環境漫射光 */}
        {isTearing ? (
          <div className="pointer-events-none absolute inset-x-0 top-11 h-0 overflow-visible sm:top-12">
            {/* 外層空氣感大範圍散射光暈 */}
            <div
              className={`pack-natural-wash absolute left-1/2 -ml-[230px] -top-[195px] h-[360px] w-[460px] ${showSSR ? "pack-natural-wash-ssr" : ""
                }`}
            />
            {/* 向上扇形彩虹光束貼圖（置中＋遮罩羽化消除方形邊界） */}
            {!lightRaysErr ? (
              <img
                src={PACK_LAYER_ASSETS.lightRays}
                alt=""
                draggable={false}
                onError={onLightRaysErr}
                className={`pack-rays-fan pointer-events-none absolute bottom-[-54px] left-1/2 h-[260px] w-[162%] max-w-none -translate-x-1/2 select-none object-fill sm:bottom-[-64px] sm:h-[300px] ${showSSR ? "pack-rays-fan-ssr" : ""
                  }`}
              />
            ) : null}
          </div>
        ) : null}
      </div>
    </div>
  );
}

// 撕開卡包前方嘅無遮罩圖層：飛走綠色封頭＋橫向閃電切光＋裂口過渡圖＋微光塵點
function PackTearFrontOverlay({
  zoomScale,
  showSSR = false,
  topStripErr = false,
  onTopStripErr,
  tearRipErr = false,
  onTearRipErr,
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
        {/* 向右上方翻掀飛走嘅綠色壓紋封頭（唔受 pack-half-mask 裁切） */}
        <PackTopStrip
          showSSR={showSSR}
          isTearing
          topStripErr={topStripErr}
          onTopStripErr={onTopStripErr}
        />

        {/* 袋口縫隙柔光＋飄散微光塵點（移除多餘裂口圖與橫向切光帶） */}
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
  initialFoilTransform = "translate3d(-12%, 0, 0)",
  initialVeilOpacity = "0",
  foilRef,
  veilRef,
  tearBarRef,
  tearSparkRef,
  onTopStripTap,
}) {
  const crimpBg =
    "repeating-linear-gradient(90deg, rgba(255,255,255,0.48) 0px, rgba(255,255,255,0.48) 2px, rgba(0,0,0,0.22) 2px, rgba(0,0,0,0.22) 5px)";

  const bodyCoverSrc = BLIND_PACK_STYLE.coverImage || PACK_LAYER_ASSETS.bodyFoil;
  const bodyImgFailed = Boolean(imgErrs.bodyFoil) || !bodyCoverSrc;
  const borderClass = showSSR
    ? "border-amber-200/95 ssr-pack-glow"
    : BLIND_PACK_STYLE.borderGlow;

  return (
    <div className="relative h-full w-full">
      {/* 旋轉揀包／放大時嘅 SSR 光暈 */}
      {showAura && showSSR && !isDropping ? (
        <div
          aria-hidden="true"
          className="ssr-pack-aura pointer-events-none absolute -inset-8 -z-10 rounded-full"
        />
      ) : null}

      {/* 頂部綠色壓紋封頭（tearing 時移去無遮罩圖層飛走，呢度保留佔位避免袋身跳位） */}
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

          {/* 虛線撕開位＋即時滑動切口光條 */}
          {!isTearing ? (
            <div className="relative z-40 h-0 w-full">
              <div
                className={`w-full border-t-[2px] border-dashed ${showSSR
                  ? "animate-pulse border-amber-200"
                  : "border-white/80"
                  }`}
              />
              {/* 切割進度條（純 scaleX GPU 動畫，零 layout 重算） */}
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
        <div className="h-11 w-full sm:h-12" />
      )}

      {/* 撕開後改用細彩虹反光邊，避免鋁箔撕口貼圖產生硬邊與斷裂 */}
      {isTearing || isDropping ? (
        <div
          aria-hidden="true"
          className="pack-holo-lip pointer-events-none absolute inset-x-0 top-11 z-30 h-[5px] sm:top-12"
        />
      ) : null}

      {/* 卡包主體封面 */}
      <div
        className={`relative z-20 flex h-[calc(100%-2.75rem)] w-full flex-col items-center justify-between overflow-hidden rounded-b-[4px] border-x border-b bg-gradient-to-br sm:h-[calc(100%-3rem)] ${BLIND_PACK_STYLE.gradient} ${borderClass} ${showSSR && !isDropping ? "ssr-sheen-clean" : ""
          } ${isTearing || isDropping ? "border-t-0" : ""}`}
      >
        {/* 鋁箔潑墨袋身底圖 */}
        {!bodyImgFailed ? (
          <img
            src={bodyCoverSrc}
            alt="卡包"
            draggable={false}
            onError={() => onAssetError?.("bodyFoil")}
            className="absolute inset-0 h-full w-full object-cover object-center"
          />
        ) : null}

        {/* 直立銀白 ACAN 中縫條（喺金屬掃光層底下，旋轉時反光會自然掃過中縫） */}
        {!imgErrs.centerSeam ? (
          <div
            aria-hidden="true"
            style={{
              WebkitMaskImage:
                "linear-gradient(to bottom, transparent 0%, #000 5%, #000 95%, transparent 100%)",
              maskImage:
                "linear-gradient(to bottom, transparent 0%, #000 5%, #000 95%, transparent 100%)",
            }}
            className="pointer-events-none absolute inset-y-0 left-1/2 z-[5] w-[11%] -translate-x-1/2 overflow-hidden border-x border-white/35 shadow-[0_0_10px_rgba(0,0,0,0.3)]"
          >
            <img
              src={PACK_LAYER_ASSETS.centerSeam}
              alt=""
              draggable={false}
              onError={() => onAssetError?.("centerSeam")}
              className="h-full w-full object-cover object-center"
            />
          </div>
        ) : null}

        {/* 撕開後袋內向上溢出映亮封口嘅柔光 */}
        {isTearing ? (
          <div
            aria-hidden="true"
            className={`pack-natural-spill pointer-events-none absolute inset-x-0 top-0 z-30 h-20 ${showSSR ? "pack-natural-spill-ssr" : ""
              }`}
          />
        ) : null}
        {/* 僅當弧形袋口 PNG 載入失敗時，退回原有彩虹反光幼邊 */}
        {(isTearing || isDropping) && imgErrs.openLip ? (
          <div
            aria-hidden="true"
            className="pack-holo-lip pointer-events-none absolute inset-x-0 top-0 z-30 h-[5px]"
          />
        ) : null}

        {/* 立體枕頭鋁箔體積陰影與兩側高光脊線 */}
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

        {/* 旋轉／居中動態鋁箔反光掃帶（純 GPU translate3d） */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-10 overflow-hidden"
        >
          <div
            ref={foilRef}
            style={{
              width: "160%",
              left: "-30%",
              background:
                "linear-gradient(112deg, transparent 22%, rgba(255,255,255,0.08) 38%, rgba(255,255,255,0.4) 50%, rgba(212,240,255,0.16) 58%, transparent 74%)",
              transform: initialFoilTransform,
              opacity: showCenterFoil ? undefined : 0.42,
            }}
            className={`absolute -inset-y-6 ${showCenterFoil ? "pack-center-foil-anim" : ""
              }`}
          />
        </div>

        {/* 旋轉景深遮罩層（取代高耗能 filter: blur） */}
        {veilRef ? (
          <div
            ref={veilRef}
            aria-hidden="true"
            style={{ opacity: initialVeilOpacity }}
            className="pointer-events-none absolute inset-0 z-20 bg-slate-950/60"
          />
        ) : null}

        <div className="flex-1" />

        {/* 僅喺袋身底圖載入失敗時顯示後備標誌，避免遮住 ACAN 中縫 */}
        {bodyImgFailed ? (
          <div className="relative z-10 mx-4 flex flex-col items-center rounded-xl border border-white/30 bg-slate-950/55 px-5 py-4 text-center shadow-lg">
            <Sparkles className="h-8 w-8 text-amber-200" />
            <div className="mt-1.5 text-sm font-black tracking-widest text-white uppercase">
              Idol Pack
            </div>
          </div>
        ) : null}

        <div className="flex-1" />

        {/* 底部鋁箔壓紋封口 */}
        <div className="relative z-10 w-full">
          <div className="h-[1.5px] w-full bg-white/30" />
          <div
            className="h-3.5 w-full bg-black/30 opacity-85"
            style={{ backgroundImage: crimpBg }}
          />
        </div>
      </div>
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
  nextRestOffset = null,
  exitLeftOffset = REVEAL_EXIT_LEFT,
  exitRightOffset = REVEAL_EXIT_RIGHT,
  isBrowsing = false,
  swipeActionsRef = null,
  onCardClick,
  onFlip,
  onMetricsChange,
  onDismissNext,
}) {
  const [flipped, setFlipped] = useState(initialFlipped);
  const [detectedMetrics, setDetectedMetrics] = useState(initialMetrics);

  const cardWrapRef = useRef(null);
  const cardFrameBoxRef = useRef(null);
  const dragDirRef = useRef(null); // "left" | "right" | null
  const pointerStateRef = useRef({
    active: false,
    pointerId: null,
    startX: 0,
    startY: 0,
    startTime: 0,
    dx: 0,
    dy: 0,
    mode: "idle", // "idle" | "swipe"
    startedOnCard: false,
  });
  const rafRef = useRef(0);
  const swipeTimerRef = useRef(0);
  const transitioningRef = useRef(false);

  const isSSR = card.rarity === "SSR";
  const isSR = card.rarity === "SR";
  // 合併外部已記錄嘅比例同即時偵測結果，防止 remount 時重設返直版
  const resolvedMetrics = useMemo(() => {
    const isLandscape =
      Boolean(initialMetrics?.isLandscape) ||
      Boolean(detectedMetrics?.isLandscape);
    const ratio =
      (typeof detectedMetrics?.ratio === "number" && detectedMetrics.ratio > 0
        ? detectedMetrics.ratio
        : null) ??
      (typeof initialMetrics?.ratio === "number" && initialMetrics.ratio > 0
        ? initialMetrics.ratio
        : null);
    if (!isLandscape && ratio === null) return null;
    return { isLandscape: isLandscape || (ratio !== null && ratio > 1.02), ratio };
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
    };
  }, []);

  const onMetricsChangeRef = useRef(onMetricsChange);
  onMetricsChangeRef.current = onMetricsChange;

  const reportMetrics = useCallback((isLand, ratio = null) => {
    const hasValidRatio =
      typeof ratio === "number" && Number.isFinite(ratio) && ratio > 0;
    const nextIsLand =
      Boolean(isLand) || (hasValidRatio && ratio > 1.02);

    setDetectedMetrics((prev) => {
      const lockedIsLand = Boolean(prev?.isLandscape) || nextIsLand;
      const resolvedRatio = hasValidRatio ? ratio : prev?.ratio ?? null;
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

  // 快取圖片未必重新觸發 onLoad，掛載後即時讀取實際 naturalWidth / naturalHeight
  useLayoutEffect(() => {
    const metrics = getImageMetricsFromEl(cardFrameBoxRef.current);
    if (metrics) {
      reportMetrics(metrics.isLandscape, metrics.ratio);
    }
  }, [card.id, reportMetrics]);

  const handleCardOrientation = useCallback(
    (isLand) => {
      const metrics = getImageMetricsFromEl(cardFrameBoxRef.current);
      if (metrics) {
        reportMetrics(metrics.isLandscape || Boolean(isLand), metrics.ratio);
      } else {
        reportMetrics(Boolean(isLand), null);
      }
    },
    [reportMetrics]
  );

  const handleImgLoadCapture = useCallback(
    (e) => {
      const img = e.target;
      if (
        img &&
        img.tagName === "IMG" &&
        img.naturalWidth > 0 &&
        img.naturalHeight > 0 &&
        Math.max(img.naturalWidth, img.naturalHeight) >= 120
      ) {
        const ratio = img.naturalWidth / img.naturalHeight;
        reportMetrics(ratio > 1.02, ratio);
      }
    },
    [reportMetrics]
  );

  function resetSideCards(animated = true) {
    const tr = animated
      ? `transform 280ms ${RESET_EASE}, opacity 260ms ease`
      : "none";
    const nextEl = canGoNext ? nextCardRef?.current : null;
    const restTarget =
      isBrowsing && dragDirRef.current === "right"
        ? BROWSE_PREV_REST
        : nextRestOffset;
    if (nextEl && restTarget) {
      nextEl.style.transition = tr;
      nextEl.style.transform = formatOffsetTransform(restTarget);
      nextEl.style.opacity = String(restTarget.opacity);
      nextEl.style.zIndex = "17";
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
    const entryStart = isBrowsing
      ? dir === "right"
        ? BROWSE_PREV_REST
        : BROWSE_NEXT_REST
      : nextRestOffset;
    if (nextEl && entryStart) {
      const nextCur = interpolateOffset(entryStart, centerOffset, progress);
      nextEl.style.zIndex = isBrowsing ? "19" : "17";
      nextEl.style.transition = "none";
      nextEl.style.transform = formatOffsetTransform(nextCur);
      nextEl.style.opacity = String(nextCur.opacity);
    }
  }

  function triggerSwipeNext(direction = "left") {
    if (transitioningRef.current || !canGoNext) return;
    transitioningRef.current = true;
    const dir = direction === "right" ? "right" : "left";
    const el = cardWrapRef.current;
    const nextEl = nextCardRef?.current;
    const exitTarget = dir === "right" ? exitRightOffset : exitLeftOffset;

    if (el) {
      el.style.willChange = "transform, opacity";
      el.style.transition = `transform ${SWIPE_DURATION_MS}ms ${RESET_EASE}, opacity 240ms ease`;
      el.style.transform = formatOffsetTransform(exitTarget);
      el.style.opacity = String(exitTarget.opacity);
    }
    if (nextEl) {
      if (isBrowsing && dragDirRef.current !== dir) {
        const entryStart =
          dir === "right" ? BROWSE_PREV_REST : BROWSE_NEXT_REST;
        nextEl.style.transition = "none";
        nextEl.style.transform = formatOffsetTransform(entryStart);
        nextEl.style.opacity = String(entryStart.opacity);
        // 強制 reflow 確保由對應方向滑入而唔會橫越畫面閃跳
        void nextEl.offsetWidth;
      }
      nextEl.style.zIndex = isBrowsing ? "19" : "17";
      nextEl.style.transition = `transform ${SWIPE_DURATION_MS}ms ${RESET_EASE}, opacity 240ms ease`;
      nextEl.style.transform = "translate3d(0px, 0px, 0) scale(1) rotate(0deg)";
      nextEl.style.opacity = "1";
    }
    dragDirRef.current = null;

    swipeTimerRef.current = window.setTimeout(() => {
      swipeTimerRef.current = 0;
      if (onDismissNext) onDismissNext();
    }, SWIPE_DURATION_MS - 15);
  }

  useEffect(() => {
    if (!swipeActionsRef) return undefined;
    swipeActionsRef.current = {
      next: triggerSwipeNext,
    };
    return () => {
      if (swipeActionsRef.current) {
        swipeActionsRef.current = null;
      }
    };
  });

  function handlePointerDown(e) {
    if (transitioningRef.current) return;
    pointerStateRef.current = {
      active: true,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      startTime: performance.now(),
      dx: 0,
      dy: 0,
      mode: "idle",
      startedOnCard: Boolean(e.target?.closest?.("[data-card-hit]")),
    };
  }

  function handlePointerMove(e) {
    const st = pointerStateRef.current;
    if (!st.active || transitioningRef.current) return;
    const dx = e.clientX - st.startX;
    const dy = e.clientY - st.startY;
    st.dx = dx;
    st.dy = dy;

    if (
      st.mode === "idle" &&
      Math.abs(dx) > 12 &&
      Math.abs(dx) >= Math.abs(dy) * 0.85
    ) {
      st.mode = "swipe";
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

  function finishPointer(canceled = false) {
    const st = pointerStateRef.current;
    if (!st.active) return;
    st.active = false;
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = 0;
    }

    const { dx, dy, mode, startTime, startedOnCard } = st;
    const dt = Math.max(1, performance.now() - startTime);
    const vx = dx / dt; // px/ms

    if (!canceled && mode === "idle" && Math.hypot(dx, dy) < 12) {
      if (!startedOnCard) return;
      if (!flipped) {
        setFlipped(true);
        if (onFlip) onFlip();
      } else if (onCardClick) {
        onCardClick(card);
      }
      return;
    }

    if (!canceled && mode === "swipe" && canGoNext) {
      // 無論向左撥定向右撥，統一係切換去下一張
      if (dx <= -72 || (vx < -0.36 && dx < -28)) {
        triggerSwipeNext("left");
        return;
      }
      if (dx >= 72 || (vx > 0.36 && dx > 28)) {
        triggerSwipeNext("right");
        return;
      }
    }

    // Spring back
    const el = cardWrapRef.current;
    if (el) {
      el.style.transition = `transform 280ms ${RESET_EASE}, opacity 240ms ease`;
      el.style.transform = "translate3d(0, 0, 0)";
      el.style.opacity = "1";
    }
    resetSideCards(true);
  }

  return (
    <div
      ref={cardWrapRef}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={() => finishPointer(false)}
      onPointerCancel={() => finishPointer(true)}
      style={{ touchAction: "pan-y" }}
      className="relative flex h-full w-full items-center justify-center select-none"
    >
      <div
        data-card-hit="true"
        style={cardDisplayWidth ? { width: `${cardDisplayWidth}px` } : undefined}
        className={`perspective-1200 relative z-10 cursor-pointer ${skipRevealAnim ? "" : "transition-[width] duration-500 "
          }${cardDisplayWidth ? "" : "w-56 sm:w-64"}`}
      >
        {/* 未翻開 SSR 卡微光呼吸提示／翻開後 SSR·SR 氛圍光暈（緊貼卡片大小） */}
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

        {/* 拍 1：SSR 爆發型大粒十字星芒 */}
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

        {/* SSR/SR 周邊輕量十字閃星 */}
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

        {/* 拍 2：首次抽中彈出左上角 NEW 徽章 */}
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

        {/* 3D 翻轉主體＋左右金屬厚度側邊條 */}
        <div
          style={skipRevealAnim ? { transform: "rotateY(180deg)" } : undefined}
          className={`preserve-3d relative w-full ${flipClass}`}
        >
          {/* 右側金屬厚度邊 */}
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

          {/* 左側金屬厚度邊 */}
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

          {/* 卡背（位於 Z = +2.5px）：翻開後即刻改為 absolute，避免 aspect-[3/4] 鎖死卡面高度 */}
          <div
            style={{ transform: "translateZ(2.5px)" }}
            className={`backface-hidden w-full ${flipped ? "pointer-events-none absolute inset-0" : ""
              }`}
          >
            <CardBackFace showSSRHint={isSSR} showLabel />
          </div>

          {/* 卡面（位於 Z = -2.5px，翻到 180deg 後正向面朝玩家）：翻開後一律由卡面自然比例撐高 */}
          <div
            ref={cardFrameBoxRef}
            onLoadCapture={handleImgLoadCapture}
            style={{ transform: "rotateY(180deg) translateZ(2.5px)" }}
            className={`backface-hidden w-full ${flipped ? "relative" : "absolute inset-0"
              }`}
          >
            <div className={flipped ? "card-idle-tilt-wrap" : ""}>
              <div className={flipped ? "card-idle-tilt" : ""}>
                <CardFrame
                  card={card}
                  variant="full"
                  adaptiveAspect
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
  onInspectCard,
  onRevealRarityChange,
}) {
  // "selecting" -> "zooming" -> "sealed" -> "tearing" -> "emerging" -> "stack"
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

  // Carousel refs（純 GPU 操作，拖動期間零 React re-render）
  const angleRef = useRef(0);
  const slotRefs = useRef([]);
  const foilRefs = useRef([]);
  const veilRefs = useRef([]);
  const carouselDragRef = useRef({
    active: false,
    startX: 0,
    startAngle: 0,
    lastX: 0,
    lastTime: 0,
    velocity: 0,
    moved: false,
  });

  // Sealed tear refs
  const tearStartXRef = useRef(null);
  const tearDraggedRef = useRef(false);
  const tearBarRef = useRef(null);
  const tearSparkRef = useRef(null);
  const heroPackRef = useRef(null);

  // Stack preview & swipe action refs
  const nextCardRef = useRef(null);
  const swipeActionsRef = useRef(null);

  // Timers
  const phaseTimerRef = useRef(0);

  const hasSSR = drawnCards.some((c) => c.rarity === "SSR");
  const radius = isWide ? 205 : 162;
  const zoomScale = isWide ? 1.28 : 1.22;

  const handleAssetError = useCallback((key) => {
    setImgErrs((prev) => (prev[key] ? prev : { ...prev, [key]: true }));
  }, []);

  // 初始 3D 環狀位置直接喺 render 階段計算，避免首幀閃出疊埋一齊嘅大卡包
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

  useLayoutEffect(() => {
    if (phaseTimerRef.current) clearTimeout(phaseTimerRef.current);
    setPhase("selecting");
    setImgErrs({});
    setSelectedSlot(0);
    setActiveIndex(0);
    setFlippedIndices({});
    setJustFlippedIndex(null);
    setCardMetricsMap({});
    angleRef.current = 0;
  }, [drawnCards, packSize]);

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
      if (phaseTimerRef.current) clearTimeout(phaseTimerRef.current);
      if (onRevealRarityChange) onRevealRarityChange(null);
    };
  }, [onRevealRarityChange]);

  const applyCarouselLayout = useCallback(
    (degOffset, animated = false) => {
      for (let i = 0; i < PACK_COUNT; i += 1) {
        const slotEl = slotRefs.current[i];
        if (!slotEl) continue;
        const layout = getCarouselSlotLayout(i, degOffset, radius);

        slotEl.style.transition = animated
          ? `transform 460ms ${RESET_EASE}, opacity 420ms ease`
          : "none";
        slotEl.style.transform = layout.transform;
        slotEl.style.opacity = layout.opacity;
        slotEl.style.zIndex = layout.zIndex;

        const foilEl = foilRefs.current[i];
        if (foilEl) {
          foilEl.style.transition = animated
            ? `transform 460ms ${RESET_EASE}`
            : "none";
          foilEl.style.transform = layout.foilTransform;
        }

        const veilEl = veilRefs.current[i];
        if (veilEl) {
          veilEl.style.transition = animated ? "opacity 420ms ease" : "none";
          veilEl.style.opacity = layout.veilOpacity;
        }
      }
    },
    [radius]
  );

  // useLayoutEffect 同步執行於繪製前，保證尺寸變化或重返揀包畫面都零閃現
  useLayoutEffect(() => {
    if (phase === "selecting") {
      applyCarouselLayout(angleRef.current, false);
    }
  }, [phase, applyCarouselLayout]);

  const handleCardMetricsChange = useCallback((idx, isLand, ratio = null) => {
    // 鎖定每張卡已確認嘅橫版狀態與原圖寬高比，避免 remount 時被重設成直版或放大裁切
    setCardMetricsMap((prev) => {
      const existing = prev[idx];
      const hasValidRatio =
        typeof ratio === "number" && Number.isFinite(ratio) && ratio > 0;
      const lockedIsLand =
        Boolean(existing?.isLandscape) ||
        Boolean(isLand) ||
        (hasValidRatio && ratio > 1.02);
      const resolvedRatio = hasValidRatio ? ratio : existing?.ratio ?? null;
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

  const handleSideImgLoadCapture = useCallback(
    (idx, e) => {
      const img = e.target;
      if (
        img &&
        img.tagName === "IMG" &&
        img.naturalWidth > 0 &&
        img.naturalHeight > 0 &&
        Math.max(img.naturalWidth, img.naturalHeight) >= 120
      ) {
        const ratio = img.naturalWidth / img.naturalHeight;
        handleCardMetricsChange(idx, ratio > 1.02, ratio);
      }
    },
    [handleCardMetricsChange]
  );

  function snapCarouselTo(targetAngle) {
    angleRef.current = targetAngle;
    applyCarouselLayout(targetAngle, true);
  }

  function handleCarouselPointerDown(e) {
    if (phase !== "selecting") return;
    carouselDragRef.current = {
      active: true,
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
    if (!st.active) return;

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
    applyCarouselLayout(nextAngle, false);
  }

  function handleCarouselPointerUp() {
    if (phase !== "selecting") return;
    const st = carouselDragRef.current;
    if (!st.active) return;
    st.active = false;
    if (!st.moved) return;

    const momentum = st.velocity * 95;
    const targetSnap =
      Math.round((angleRef.current + momentum) / STEP_DEG) * STEP_DEG;
    snapCarouselTo(targetSnap);
  }

  function handlePackSlotClick(slotIdx) {
    if (phase !== "selecting" || carouselDragRef.current.moved) return;

    const relDeg = slotIdx * STEP_DEG + angleRef.current;
    const normDeg = (((relDeg + 180) % 360) + 360) % 360 - 180;

    // 點側邊卡包 -> 先旋轉到正中央
    if (Math.abs(normDeg) > 16) {
      snapCarouselTo(angleRef.current - normDeg);
      return;
    }

    // 點正中央卡包 -> Seamless Zoom 到卡包上半部（方便拉撕口）
    setSelectedSlot(slotIdx);
    setPhase("zooming");

    for (let i = 0; i < PACK_COUNT; i += 1) {
      const slotEl = slotRefs.current[i];
      if (!slotEl) continue;

      if (i === slotIdx) {
        slotEl.style.transition = `transform ${ZOOM_DURATION_MS}ms ${RESET_EASE}, opacity 300ms ease`;
        slotEl.style.transform = `translate3d(0px, ${PACK_ZOOM_Y_PCT}%, 0) scale(${zoomScale}) rotateY(0deg)`;
        slotEl.style.opacity = "1";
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
    if (phase !== "sealed") return;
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
    const dx = e.clientX - tearStartXRef.current;
    const dist = Math.abs(dx);
    if (dist > 6) tearDraggedRef.current = true;
    const pct = Math.min(1, dist / 95);
    updateTearVisual(pct, dx >= 0);
    if (pct >= 1) {
      tearStartXRef.current = null;
      triggerTear();
    }
  }

  function handleTearPointerUp() {
    if (phase !== "sealed") return;
    tearStartXRef.current = null;
    updateTearVisual(0, true);
  }

  function handleTopStripTap() {
    if (phase !== "sealed" || tearDraggedRef.current) return;
    triggerTear();
  }

  function handleDismissToNext() {
    if (drawnCards.length <= 1) return;
    const allOpen = drawnCards.every((_, idx) => Boolean(flippedIndices[idx]));
    if (!allOpen && !flippedIndices[activeIndex]) return;
    const nextIdx = allOpen
      ? (activeIndex + 1) % drawnCards.length
      : activeIndex + 1;
    if (nextIdx >= drawnCards.length) return;
    setJustFlippedIndex(null);
    setActiveIndex(nextIdx);
  }

  // 階段 1 & 2：3D 旋轉揀選盲包 + Zoom 到卡包上半部
  if (phase === "selecting" || phase === "zooming") {
    const isZooming = phase === "zooming";

    return (
      <div className="mt-4 flex w-full flex-col items-center overflow-x-clip">
        <div
          className={`mb-2 text-xs font-bold tracking-wider text-pink-100/90 transition-opacity duration-300 ${isZooming ? "opacity-0" : "opacity-100"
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
            style={{ touchAction: "pan-y" }}
            className="perspective-1200 relative flex h-full w-full cursor-grab items-center justify-center active:cursor-grabbing"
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
                    opacity: initLayout.opacity,
                    zIndex: initLayout.zIndex,
                  }}
                  onClick={() => handlePackSlotClick(i)}
                  role="button"
                  tabIndex={0}
                  aria-label="選擇卡包"
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      handlePackSlotClick(i);
                    }
                  }}
                  className="absolute aspect-[3/4.35] w-64 cursor-pointer select-none sm:w-72"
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

  // 階段 3 & 4 & 5：只露上半部撕包 -> 橫向切光＋扇形彩虹光束 -> 卡包下降同時疊卡扇形升起
  if (phase === "sealed" || phase === "tearing" || phase === "emerging") {
    const isTearing = phase === "tearing";
    const isEmerging = phase === "emerging";
    const cardCount = drawnCards.length || packSize;
    const behindCount = Math.max(0, cardCount - 1);

    return (
      <div className="mt-4 flex w-full flex-col items-center overflow-x-clip">
        <div
          className={`mb-2 text-xs font-bold tracking-wider transition-opacity duration-200 ${isTearing || isEmerging
            ? "opacity-0"
            : hasSSR
              ? "text-amber-200"
              : "text-pink-100/90"
            }`}
        >
          {hasSSR ? "✨ 卡包隱約透出微光，沿虛線滑開！" : "沿虛線左右滑開卡包"}
        </div>

        <div className="relative flex h-[392px] w-full max-w-md flex-col items-center sm:h-[436px]">
          {/* 後方無遮罩光層（SSR 光暈＋向上扇形彩虹光束，絕無方形硬邊） */}
          <PackTearBackGlow
            zoomScale={zoomScale}
            showSSR={hasSSR}
            isTearing={isTearing}
            isEmerging={isEmerging}
            lightRaysErr={Boolean(imgErrs.lightRays)}
            onLightRaysErr={() => handleAssetError("lightRays")}
          />

          {/* emerging 階段：對齊 stack 舞台高度，令疊卡升起完畢後無縫交接 */}
          {isEmerging ? (
            <div className="card-stack-emerge pointer-events-none relative z-10 flex h-[304px] w-full items-center justify-center sm:h-[346px]">
              <div className="relative flex w-56 items-center justify-center sm:w-64">
                {Array.from({ length: Math.min(behindCount, 9) })
                  .map((_, i) => i + 1)
                  .reverse()
                  .map((k) => {
                    const offset = getStackOffsets(k, behindCount);
                    return (
                      <div
                        key={`emerge-bg-${k}`}
                        aria-hidden="true"
                        style={{
                          transform: formatOffsetTransform(offset),
                          opacity: offset.opacity,
                          zIndex: 18 - k,
                        }}
                        className="absolute inset-0 flex items-center justify-center"
                      >
                        <CardBackFace
                          showSSRHint={false}
                          showLabel={false}
                          className="border-slate-100/95 shadow-[4px_6px_14px_rgba(0,0,0,0.52)]"
                        />
                      </div>
                    );
                  })}

                <div className="relative z-20 w-full">
                  {drawnCards[0]?.rarity === "SSR" ? (
                    <div
                      aria-hidden="true"
                      className="ssr-card-aura pointer-events-none absolute -inset-6 z-0 rounded-full"
                    />
                  ) : null}
                  <CardBackFace
                    showSSRHint={drawnCards[0]?.rarity === "SSR"}
                    showLabel
                    className="relative z-10"
                  />
                </div>
              </div>
            </div>
          ) : null}

          {/* 卡包主體圖層（獨立底部漸隱遮罩，維持只露上半部） */}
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
                  : isEmerging
                    ? "pack-drop-support pointer-events-none"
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
                  isDropping={isEmerging}
                  showCenterFoil={phase === "sealed"}
                  tearBarRef={tearBarRef}
                  tearSparkRef={tearSparkRef}
                  onTopStripTap={handleTopStripTap}
                />
              </div>
            </div>
          </div>

          {/* 前方無遮罩撕開圖層：飛走綠色封頭＋橫向閃電切光＋裂口過渡圖＋微光塵點 */}
          {isTearing ? (
            <PackTearFrontOverlay
              zoomScale={zoomScale}
              showSSR={hasSSR}
              topStripErr={Boolean(imgErrs.topStrip)}
              onTopStripErr={() => handleAssetError("topStrip")}
              tearRipErr={Boolean(imgErrs.tearRip)}
              onTearRipErr={() => handleAssetError("tearRip")}
            />
          ) : null}
        </div>
      </div>
    );
  }

  // 階段 6（stack）：
  // 1. 無論向左撥定向右撥，統一係切換去下一張小卡
  // 2. 全部翻開晒之後，撥去下一張會循環返第 1 張（亦可用下方圓點跳轉任意卡）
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

  // 收集要預先渲染嘅側邊卡：
  // - 未全部翻開：只渲染右側剩餘未翻開卡背（最多 9 張，由遠至近排列）
  // - 全部翻開後：預先渲染下一張（循環）於畫面外，左右撥動都會由對應方向滑入
  const sideIndices = [];
  if (allFlipped) {
    if (nextIdx !== null) sideIndices.push(nextIdx);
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
      <div className="mb-2 inline-flex items-center gap-1.5 rounded-full border border-pink-300/35 bg-pink-400/15 px-3 py-1 text-xs font-bold text-pink-100">
        <Sparkles className="h-3.5 w-3.5 text-amber-300" />
        {drawnCards.length > 1
          ? allFlipped
            ? "全部翻開晒！左右撥都可切換下一張"
            : isCurrentFlipped
              ? "左右撥開，揭曉下一張小卡"
              : "點擊卡背翻開小卡"
          : isCurrentFlipped
            ? "輕觸小卡可放大細睇"
            : "點擊卡背翻開小卡"}
      </div>

      {/* 統一垂直置中嘅舞台（橫直版切換唔會跳位；翻開後唔再疊底） */}
      <div className="relative flex h-[304px] w-full max-w-sm items-center justify-center sm:h-[346px]">
        {currentCard ? (
          <>
            {/* 未翻開階段：右側剩餘卡背疊卡；全部翻開後：預先準備下一張（跟返原圖比例） */}
            {sideIndices.map((idx) => {
              const rel = idx - activeIndex;
              const offset = allFlipped
                ? BROWSE_NEXT_REST
                : getStackOffsets(rel, behindCount);
              const isImmediateNext = nextIdx !== null && idx === nextIdx;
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
                    ref={isImmediateNext ? nextCardRef : undefined}
                    style={{
                      transform: formatOffsetTransform(offset),
                      opacity: offset.opacity,
                      zIndex: allFlipped ? 17 : 18 - Math.abs(rel),
                      transition: `transform ${SWIPE_DURATION_MS}ms ${RESET_EASE}, opacity 240ms ease`,
                      ...(sideWidth ? { width: `${sideWidth}px` } : {}),
                    }}
                    className={`relative ${sideWidth ? "" : "w-56 sm:w-64"}`}
                  >
                    {isSideFlipped ? (
                      <div
                        onLoadCapture={(e) => handleSideImgLoadCapture(idx, e)}
                        className="w-full drop-shadow-[0_10px_20px_rgba(0,0,0,0.42)]"
                      >
                        <CardFrame
                          card={sideCard}
                          variant="full"
                          adaptiveAspect
                          onOrientationChange={(isLand) =>
                            handleCardMetricsChange(idx, isLand)
                          }
                          className="w-full"
                        />
                      </div>
                    ) : (
                      <CardBackFace
                        showSSRHint={false}
                        showLabel={false}
                        className="border-slate-100/95 shadow-[4px_6px_14px_rgba(0,0,0,0.52)]"
                      />
                    )}
                  </div>
                </div>
              );
            })}

            {/* 當前最頂層可互動小卡（點擊翻牌／左右撥動統一去下一張／輕觸已翻開卡面放大） */}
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
                nextRestOffset={nextRestOffset}
                exitLeftOffset={exitLeftOffset}
                exitRightOffset={exitRightOffset}
                isBrowsing={allFlipped}
                swipeActionsRef={swipeActionsRef}
                onCardClick={onInspectCard}
                onFlip={() => {
                  setFlippedIndices((prev) => ({
                    ...prev,
                    [activeIndex]: true,
                  }));
                  setJustFlippedIndex(activeIndex);
                }}
                onMetricsChange={(isLand, ratio) =>
                  handleCardMetricsChange(activeIndex, isLand, ratio)
                }
                onDismissNext={handleDismissToNext}
              />
            </div>
          </>
        ) : null}
      </div>

      {/* 固定於卡片舞台下方嘅資訊與左右撥按鈕 */}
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
              <button
                type="button"
                onClick={() => swipeActionsRef.current?.next?.("left")}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-pink-300/35 bg-pink-400/15 px-3.5 py-1 text-[11px] font-bold text-pink-100 transition hover:bg-pink-400/25"
              >
                <ArrowLeft className="h-3.5 w-3.5 text-amber-200" />
                左右撥睇下一張
                <ArrowRight className="h-3.5 w-3.5 text-amber-200" />
              </button>
            </div>
          ) : isCurrentFlipped ? (
            <span className="mt-0.5 text-[11px] text-slate-300/75">
              輕觸小卡可放大細睇
            </span>
          ) : null}
        </div>
      ) : null}

      {/* 進度指示（全部翻開後先可以點選跳轉瀏覽其他卡） */}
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
  );
}
