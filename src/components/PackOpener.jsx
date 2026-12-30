import React, { useEffect, useRef, useState } from "react";
import { ArrowUp, Crown, Sparkles, Star } from "lucide-react";
import {
  CARD_BACK_IMAGE,
  getCardLevelLabel,
  PACK_ASSETS,
} from "../config/cardAssets.js";
import CardFrame from "./CardFrame.jsx";

// 統一盲包外觀（揀包同撕開前一律相同顏色與外觀，保持盲包驚喜）
const BLIND_PACK_STYLE = PACK_ASSETS[1];

function CardBackFace({ onClick }) {
  const [backImgErr, setBackImgErr] = useState(false);

  return (
    <div
      onClick={onClick}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onClick();
        }
      }}
      className="group relative aspect-[3/4] w-full cursor-pointer select-none overflow-hidden rounded-[8px] border-2 border-amber-200/60 bg-gradient-to-br from-[#1b113a] via-[#2c1555] to-[#0f172a] p-2.5 shadow-[0_16px_38px_rgba(0,0,0,0.65)] transition hover:border-amber-200"
    >
      {!backImgErr ? (
        <img
          src={CARD_BACK_IMAGE}
          alt="卡背"
          onError={() => setBackImgErr(true)}
          className="absolute inset-0 h-full w-full object-cover"
        />
      ) : null}

      <div className="relative flex h-full w-full flex-col items-center justify-center rounded-[5px] border border-amber-200/35 bg-black/25">
        <div className="flex h-14 w-14 items-center justify-center rounded-full border border-amber-200/50 bg-gradient-to-br from-amber-300/25 to-pink-400/25 shadow-[0_0_25px_rgba(251,191,36,0.35)] transition group-hover:scale-110">
          <Sparkles className="h-7 w-7 text-amber-200" />
        </div>
        <span className="mt-3 text-[11px] font-extrabold tracking-[0.25em] text-amber-100/90 uppercase">
          Tap to Flip
        </span>
        <span className="mt-1 text-[11px] text-pink-200/80">點擊翻開小卡</span>
      </div>
    </div>
  );
}

function StarburstSvg({ className = "", color = "#fef08a", coreColor = "#ffffff" }) {
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <path
        d="M32 2C34 21 43 30 62 32C43 34 34 43 32 62C30 43 21 34 2 32C21 30 30 21 32 2Z"
        fill={color}
        opacity="0.38"
        transform="scale(1.06) translate(-1.8, -1.8)"
      />
      <path
        d="M32 6C33.8 22.5 41.5 30.2 58 32C41.5 33.8 33.8 41.5 32 58C30.2 41.5 22.5 33.8 6 32C22.5 30.2 30.2 22.5 32 6Z"
        fill={coreColor}
      />
    </svg>
  );
}

const SSR_BURST_STARS = [
  { pos: "-right-7 top-6", size: "h-14 w-14", color: "#67e8f9", core: "#ffffff", delay: "0.34s", dur: "1.05s" },
  { pos: "-left-6 bottom-16", size: "h-11 w-11", color: "#fde047", core: "#fffbeb", delay: "0.48s", dur: "0.95s" },
  { pos: "right-4 -top-6", size: "h-8 w-8", color: "#f9a8d4", core: "#ffffff", delay: "0.40s", dur: "0.85s" },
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

function getMetallicEdgeGradient(rarity) {
  if (rarity === "SSR") {
    return "linear-gradient(180deg, #b45309 0%, #fde68a 24%, #fbcfe8 48%, #fef08a 72%, #b45309 100%)";
  }
  if (rarity === "SR") {
    return "linear-gradient(180deg, #64748b 0%, #f1f5f9 26%, #d8b4fe 52%, #e2e8f0 76%, #475569 100%)";
  }
  return "linear-gradient(180deg, #475569 0%, #e0f2fe 30%, #ffffff 50%, #bae6fd 72%, #475569 100%)";
}

function FlipRevealCard({ card, isNew = false, onCardClick, onFlip }) {
  const [flipped, setFlipped] = useState(false);
  const [settled, setSettled] = useState(false);
  const [isLandscape, setIsLandscape] = useState(false);
  const isSSR = card.rarity === "SSR";
  const isSR = card.rarity === "SR";

  useEffect(() => {
    if (!flipped || settled) return;
    const ms = isSSR ? 920 : isSR ? 700 : 540;
    const timer = setTimeout(() => setSettled(true), ms);
    return () => clearTimeout(timer);
  }, [flipped, settled, isSSR, isSR]);

  function handleTap() {
    if (!flipped) {
      setFlipped(true);
      if (onFlip) onFlip();
    } else if (onCardClick) {
      onCardClick(card);
    }
  }

  const showLandscapeSize = flipped && isLandscape;
  const edgeGradient = getMetallicEdgeGradient(card.rarity);
  const flipClass = flipped
    ? settled
      ? "rotate-y-180"
      : isSSR
        ? "flip-swing-ssr"
        : isSR
          ? "flip-swing-sr"
          : "flip-swing-r"
    : "";
  const popDelay = isSSR ? "0.72s" : isSR ? "0.52s" : "0.36s";
  const stampBase = isSSR ? 0.78 : isSR ? 0.58 : 0.42;

  return (
    <div className="relative flex flex-col items-center">
      {/* SSR/SR 翻牌後柔和氛圍光暈（純 radial-gradient，無 blur/filter 防黑底） */}
      {flipped && (isSSR || isSR) ? (
        <div
          className="pointer-events-none absolute -inset-8 -z-10 rounded-full opacity-80"
          style={{
            background: isSSR
              ? "radial-gradient(circle, rgba(251,191,36,0.34) 0%, rgba(244,114,182,0.12) 44%, transparent 72%)"
              : "radial-gradient(circle, rgba(192,132,252,0.25) 0%, rgba(226,232,240,0.10) 45%, transparent 72%)",
          }}
        />
      ) : null}

      <div
        className={`perspective-1200 relative ${
          showLandscapeSize ? "w-72 sm:w-80" : "w-56 sm:w-64"
        }`}
      >
        {/* 拍 1：SSR 爆發型大粒十字星芒（純 SVG，無 drop-shadow filter） */}
        {flipped && isSSR ? (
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
            style={{ "--pop-delay": popDelay }}
            className="badge-pop-in pointer-events-none absolute -left-2.5 -top-2.5 z-40 rounded-full border-2 border-white bg-gradient-to-r from-rose-500 via-pink-500 to-amber-400 px-2.5 py-0.5 text-[10px] font-black tracking-widest text-white shadow-[0_4px_12px_rgba(244,63,94,0.55)] uppercase"
          >
            NEW
          </div>
        ) : null}

        {/* 3D 翻轉主體＋左右金屬厚度側邊條 */}
        <div
          onAnimationEnd={(e) => {
            if (flipped && e.target === e.currentTarget) {
              setSettled(true);
            }
          }}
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

          {/* 卡背（位於 Z = +2.5px） */}
          <div
            style={{ transform: "translateZ(2.5px)" }}
            className={`backface-hidden w-full ${
              showLandscapeSize ? "pointer-events-none absolute inset-0" : ""
            }`}
          >
            <CardBackFace onClick={handleTap} />
          </div>

          {/* 卡面（位於 Z = -2.5px，翻到 180deg 後正向面朝玩家） */}
          <div
            style={{ transform: "rotateY(180deg) translateZ(2.5px)" }}
            className={`backface-hidden w-full ${
              showLandscapeSize ? "relative" : "absolute inset-0"
            }`}
          >
            <div className={settled ? "card-idle-tilt-wrap" : ""}>
              <div className={settled ? "card-idle-tilt" : ""}>
                <CardFrame
                  card={card}
                  variant="full"
                  adaptiveAspect
                  playRevealFlash={flipped && isSSR}
                  onOrientationChange={setIsLandscape}
                  onClick={handleTap}
                  className="w-full"
                />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 拍 3：底部逐粒蓋印稀有度星級／皇冠＋卡片名稱 */}
      <div className="mt-3 flex min-h-[42px] flex-col items-center gap-1.5 text-center">
        {flipped ? (
          <>
            <div className="flex items-center justify-center gap-1">
              {isSSR ? (
                <>
                  <Crown
                    style={{ "--stamp-delay": `${stampBase.toFixed(2)}s` }}
                    className="rarity-stamp-in h-4 w-4 fill-amber-300 text-amber-200"
                  />
                  {[0, 1, 2].map((i) => (
                    <Star
                      key={i}
                      style={{
                        "--stamp-delay": `${(stampBase + 0.1 + i * 0.09).toFixed(2)}s`,
                      }}
                      className="rarity-stamp-in h-3.5 w-3.5 fill-amber-300 text-amber-100"
                    />
                  ))}
                </>
              ) : isSR ? (
                [0, 1].map((i) => (
                  <Star
                    key={i}
                    style={{
                      "--stamp-delay": `${(stampBase + i * 0.1).toFixed(2)}s`,
                    }}
                    className="rarity-stamp-in h-3.5 w-3.5 fill-violet-200 text-violet-100"
                  />
                ))
              ) : (
                <Star
                  style={{ "--stamp-delay": `${stampBase.toFixed(2)}s` }}
                  className="rarity-stamp-in h-3.5 w-3.5 fill-sky-200 text-sky-100"
                />
              )}
            </div>
            <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs font-bold text-white">
              <span className="text-amber-300">{getCardLevelLabel(card)}</span>
              <span className="text-white/40">•</span>
              <span>{card.name}</span>
            </div>
          </>
        ) : (
          <span className="mt-1 text-xs text-slate-300/80">
            {isSSR ? "✨ 感應到強大光芒..." : "輕觸卡背揭曉小卡"}
          </span>
        )}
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
  // "selecting" -> "sealed" -> "tearing" -> "pulling" -> "cards"
  const [phase, setPhase] = useState("selecting");
  const [packImgErr, setPackImgErr] = useState(false);
  const [dragProgress, setDragProgress] = useState(0);
  const [pullOffset, setPullOffset] = useState(0);
  const [activeIndex, setActiveIndex] = useState(0);
  const [flippedIndices, setFlippedIndices] = useState({});

  const dragStartX = useRef(null);
  const pullStartY = useRef(null);
  const carouselRef = useRef(null);

  const hasSSR = drawnCards.some((c) => c.rarity === "SSR");

  useEffect(() => {
    setPhase("selecting");
    setPackImgErr(false);
    setDragProgress(0);
    setPullOffset(0);
    setActiveIndex(0);
    setFlippedIndices({});
    if (onRevealRarityChange) onRevealRarityChange(null);
  }, [drawnCards, packSize, onRevealRarityChange]);

  useEffect(() => {
    if (!onRevealRarityChange) return;
    if (phase === "cards" && flippedIndices[activeIndex]) {
      onRevealRarityChange(drawnCards[activeIndex]?.rarity || null);
    } else {
      onRevealRarityChange(null);
    }
  }, [phase, activeIndex, flippedIndices, drawnCards, onRevealRarityChange]);

  useEffect(() => {
    return () => {
      if (onRevealRarityChange) onRevealRarityChange(null);
    };
  }, [onRevealRarityChange]);

  function handleSelectPack() {
    setPhase("sealed");
  }

  function triggerTear() {
    if (phase !== "sealed") return;
    setPhase("tearing");
    setTimeout(() => {
      setPhase("pulling");
    }, 520);
  }

  function handleTearPointerDown(e) {
    if (phase !== "sealed") return;
    dragStartX.current = e.clientX;
    setDragProgress(0);
  }

  function handleTearPointerMove(e) {
    if (phase !== "sealed" || dragStartX.current === null) return;
    const delta = Math.abs(e.clientX - dragStartX.current);
    const pct = Math.min(100, Math.round((delta / 95) * 100));
    setDragProgress(pct);
    if (pct >= 80) {
      dragStartX.current = null;
      triggerTear();
    }
  }

  function handleTearPointerUp() {
    if (phase !== "sealed") return;
    dragStartX.current = null;
    setDragProgress(0);
  }

  function handlePullPointerDown(e) {
    if (phase !== "pulling") return;
    pullStartY.current = e.clientY;
  }

  function handlePullPointerMove(e) {
    if (phase !== "pulling" || pullStartY.current === null) return;
    const rawUp = pullStartY.current - e.clientY;
    if (rawUp <= 0) {
      setPullOffset(0);
      return;
    }
    const damped = Math.min(165, Math.round(rawUp * 0.78));
    setPullOffset(damped);
    if (damped >= 115) {
      pullStartY.current = null;
      setPhase("cards");
    }
  }

  function handlePullPointerUp() {
    if (phase !== "pulling") return;
    pullStartY.current = null;
    if (pullOffset < 115) {
      setPullOffset(0);
    }
  }

  function handleScroll() {
    const el = carouselRef.current;
    if (!el) return;
    const width = el.clientWidth || 1;
    const idx = Math.round(el.scrollLeft / width);
    setActiveIndex(Math.max(0, Math.min(drawnCards.length - 1, idx)));
  }

  function scrollToIndex(idx) {
    const el = carouselRef.current;
    if (!el) return;
    const clamped = Math.max(0, Math.min(drawnCards.length - 1, idx));
    el.scrollTo({ left: clamped * el.clientWidth, behavior: "smooth" });
    setActiveIndex(clamped);
  }

  // 階段 1：完全盲包選擇（3 個相同外觀、相同顏色、無任何張數或編號提示）
  if (phase === "selecting") {
    const slots = [
      { id: 0, tilt: "-rotate-6 translate-y-2" },
      { id: 1, tilt: "rotate-0 -translate-y-1 z-10" },
      { id: 2, tilt: "rotate-6 translate-y-2" },
    ];

    return (
      <div className="mt-6 flex w-full flex-col items-center">
        <div className="mb-4 text-xs font-bold tracking-wider text-pink-100/90">
          請揀選一個卡包
        </div>

        <div className="flex items-center justify-center gap-2 py-4 sm:gap-4">
          {slots.map((slot) => (
            <button
              key={slot.id}
              type="button"
              onClick={handleSelectPack}
              aria-label="選擇卡包"
              className={`group relative aspect-[3/4.35] w-24 cursor-pointer select-none overflow-hidden rounded-[4px] border-2 bg-gradient-to-br transition duration-300 hover:-translate-y-3 hover:scale-105 hover:border-amber-200 sm:w-28 ${BLIND_PACK_STYLE.gradient} ${BLIND_PACK_STYLE.borderGlow} ${slot.tilt}`}
            >
              {!packImgErr && BLIND_PACK_STYLE.coverImage ? (
                <img
                  src={BLIND_PACK_STYLE.coverImage}
                  alt="盲包"
                  onError={() => setPackImgErr(true)}
                  className="absolute inset-0 h-full w-full object-cover"
                />
              ) : null}

              {/* 頂部壓紋封口 */}
              <div
                className="relative z-10 h-2.5 w-full opacity-75"
                style={{
                  backgroundImage:
                    "repeating-linear-gradient(90deg, rgba(255,255,255,0.45) 0px, rgba(255,255,255,0.45) 2px, rgba(0,0,0,0.2) 2px, rgba(0,0,0,0.2) 4px)",
                }}
              />
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-white/20 via-transparent to-black/40" />

              <div className="relative z-10 flex h-[calc(100%-1.25rem)] items-center justify-center p-2">
                <Sparkles className="h-6 w-6 text-amber-200 transition group-hover:scale-125" />
              </div>

              {/* 底部壓紋封口 */}
              <div
                className="relative z-10 h-2.5 w-full opacity-75"
                style={{
                  backgroundImage:
                    "repeating-linear-gradient(90deg, rgba(255,255,255,0.45) 0px, rgba(255,255,255,0.45) 2px, rgba(0,0,0,0.2) 2px, rgba(0,0,0,0.2) 4px)",
                }}
              />
            </button>
          ))}
        </div>
      </div>
    );
  }

  // 階段 2 & 3：直接放大到中央（無 # 編號或張數提示）+ 滑動撕開 + 向上抽出小卡
  if (phase === "sealed" || phase === "tearing" || phase === "pulling") {
    const isPulling = phase === "pulling";

    return (
      <div className="mt-6 flex flex-col items-center">
        <div
          onPointerDown={
            phase === "sealed" ? handleTearPointerDown : handlePullPointerDown
          }
          onPointerMove={
            phase === "sealed" ? handleTearPointerMove : handlePullPointerMove
          }
          onPointerUp={
            phase === "sealed" ? handleTearPointerUp : handlePullPointerUp
          }
          onPointerCancel={
            phase === "sealed" ? handleTearPointerUp : handlePullPointerUp
          }
          className={`relative aspect-[3/4.35] w-64 select-none touch-none sm:w-72 ${
            phase === "sealed"
              ? "pack-float-anim cursor-grab active:cursor-grabbing"
              : isPulling
                ? "cursor-ns-resize"
                : ""
          }`}
        >
          {/* 頂部壓紋封口＋虛線撕開位 */}
          {!isPulling ? (
            <>
              <div
                className={`relative z-30 flex h-12 w-full flex-col justify-between overflow-hidden rounded-t-[3px] border-x-2 border-t-2 bg-gradient-to-r ${BLIND_PACK_STYLE.gradient} ${
                  hasSSR
                    ? "border-amber-200/90 ssr-pack-glow"
                    : BLIND_PACK_STYLE.borderGlow
                } ${phase === "tearing" ? "pack-tear-top-anim" : ""}`}
              >
                <div
                  className="h-3 w-full opacity-75"
                  style={{
                    backgroundImage:
                      "repeating-linear-gradient(90deg, rgba(255,255,255,0.48) 0px, rgba(255,255,255,0.48) 2px, rgba(0,0,0,0.22) 2px, rgba(0,0,0,0.22) 5px)",
                  }}
                />
                <div className="flex flex-1 items-center justify-center text-[10px] font-black tracking-widest text-white uppercase">
                  ✂ 沿虛線左右滑動撕開
                </div>
                {dragProgress > 0 ? (
                  <div
                    className="h-1 bg-amber-300 transition-all"
                    style={{ width: `${dragProgress}%` }}
                  />
                ) : (
                  <div className="h-0.5" />
                )}
              </div>

              {/* 虛線撕開位（SSR 時柔和香檳金微光） */}
              <div
                className={`relative z-30 border-t-[2.5px] border-dashed ${
                  hasSSR
                    ? "animate-pulse border-amber-200"
                    : "border-amber-200/85"
                }`}
              />
            </>
          ) : (
            <div className="h-12 w-full" />
          )}

          {/* 卡包內部露出嘅小卡頂邊（pulling 階段純淨透明背景，無 backdrop-blur/filter 避免黑塊） */}
          {isPulling ? (
            <div
              className="pointer-events-none absolute inset-x-4 top-8 bottom-4 z-10 transition-transform duration-75"
              style={{
                transform: `translateY(-${24 + pullOffset}px)`,
              }}
            >
              <div
                className={`h-full w-full rounded-[8px] border-2 bg-gradient-to-br from-[#1b113a] via-[#2c1555] to-[#0f172a] p-2 shadow-[0_12px_28px_rgba(0,0,0,0.65)] ${
                  hasSSR ? "border-amber-200 ssr-pack-glow" : "border-amber-200/75"
                }`}
              >
                <div className="flex h-full w-full flex-col items-center rounded-[5px] border border-amber-200/35 pt-4">
                  <Sparkles className="h-6 w-6 text-amber-200" />
                  <span className="mt-1 text-[10px] font-bold tracking-widest text-amber-100/90 uppercase">
                    Pull Up
                  </span>
                </div>
              </div>
            </div>
          ) : null}

          {/* 卡包主體封面（SSR 時只喺內側做乾淨流光與邊光） */}
          <div
            className={`relative z-20 flex h-[calc(100%-3rem)] w-full flex-col items-center justify-between overflow-hidden rounded-b-[3px] border-x-2 border-b-2 bg-gradient-to-br ${BLIND_PACK_STYLE.gradient} ${
              hasSSR
                ? "border-amber-200/90 ssr-pack-glow ssr-sheen-clean"
                : BLIND_PACK_STYLE.borderGlow
            }`}
          >
            {!packImgErr && BLIND_PACK_STYLE.coverImage ? (
              <img
                src={BLIND_PACK_STYLE.coverImage}
                alt="卡包"
                onError={() => setPackImgErr(true)}
                className="absolute inset-0 h-full w-full object-cover"
              />
            ) : null}

            {/* 立體包裝鋁箔高光與兩側暗面 */}
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-white/25 via-transparent to-black/45" />
            <div className="pointer-events-none absolute inset-y-0 left-3 w-3.5 bg-gradient-to-r from-white/25 to-transparent" />
            <div className="pointer-events-none absolute inset-y-0 right-2 w-2.5 bg-gradient-to-l from-black/35 to-transparent" />

            <div className="flex-1" />

            {isPulling ? (
              <div className="relative z-10 flex flex-col items-center rounded-xl border border-amber-200/40 bg-slate-950/80 px-4 py-2.5 text-center">
                <ArrowUp className="h-5 w-5 animate-bounce text-amber-300" />
                <span className="mt-0.5 text-xs font-black tracking-wide text-white">
                  向上滑動抽出小卡（共 {drawnCards.length || packSize} 張）
                </span>
                <div className="mt-1.5 h-1 w-24 overflow-hidden rounded-full bg-white/20">
                  <div
                    className="h-full bg-amber-300 transition-all"
                    style={{
                      width: `${Math.min(100, Math.round((pullOffset / 115) * 100))}%`,
                    }}
                  />
                </div>
              </div>
            ) : (
              <div className="relative z-10 mx-4 flex flex-col items-center rounded-xl border border-white/30 bg-slate-950/60 px-5 py-4 text-center shadow-lg">
                <Sparkles className="h-8 w-8 text-amber-200" />
                <div className="mt-1.5 text-sm font-black tracking-widest text-white uppercase">
                  Idol Pack
                </div>
              </div>
            )}

            <div className="flex-1" />

            {/* 底部鋁箔壓紋封口 */}
            <div className="relative z-10 w-full">
              <div className="h-[1.5px] w-full bg-white/25" />
              <div
                className="h-3.5 w-full bg-black/30 opacity-80"
                style={{
                  backgroundImage:
                    "repeating-linear-gradient(90deg, rgba(255,255,255,0.42) 0px, rgba(255,255,255,0.42) 2px, rgba(0,0,0,0.25) 2px, rgba(0,0,0,0.25) 5px)",
                }}
              />
            </div>
          </div>
        </div>
      </div>
    );
  }

  // 階段 4（cards）：左右滑動 Carousel + 隱形左右點擊熱區 + 點擊卡背翻牌
  return (
    <div className="mt-6 flex w-full flex-col items-center">
      <div className="mb-2 inline-flex items-center gap-1.5 rounded-full border border-pink-300/35 bg-pink-400/15 px-3 py-1 text-xs font-bold text-pink-100">
        <Sparkles className="h-3.5 w-3.5 text-amber-300" />
        {drawnCards.length > 1
          ? "左右滑動或輕點兩側切換小卡，點擊卡背翻開"
          : "點擊卡背翻開小卡"}
      </div>

      <div className="relative w-full max-w-sm">
        {/* 左側完全透明隱形點擊熱區 */}
        {drawnCards.length > 1 && activeIndex > 0 ? (
          <button
            type="button"
            onClick={() => scrollToIndex(activeIndex - 1)}
            aria-label="上一張"
            className="absolute inset-y-0 left-0 z-20 w-12 cursor-pointer bg-transparent focus:outline-none"
          />
        ) : null}

        {/* 右側完全透明隱形點擊熱區 */}
        {drawnCards.length > 1 && activeIndex < drawnCards.length - 1 ? (
          <button
            type="button"
            onClick={() => scrollToIndex(activeIndex + 1)}
            aria-label="下一張"
            className="absolute inset-y-0 right-0 z-20 w-12 cursor-pointer bg-transparent focus:outline-none"
          />
        ) : null}

        <div
          ref={carouselRef}
          onScroll={handleScroll}
          className="no-scrollbar flex w-full snap-x snap-mandatory overflow-x-auto scroll-smooth py-6"
        >
          {drawnCards.map((card, idx) => (
            <div
              key={`${card.id}-${idx}`}
              className="flex w-full shrink-0 snap-center justify-center px-4"
            >
              <FlipRevealCard
                card={card}
                isNew={Boolean(newFlags[idx])}
                onCardClick={onInspectCard}
                onFlip={() =>
                  setFlippedIndices((prev) => ({ ...prev, [idx]: true }))
                }
              />
            </div>
          ))}
        </div>
      </div>

      {/* 頁數指示 */}
      {drawnCards.length > 1 ? (
        <div className="mt-1 flex items-center gap-2">
          <div className="flex gap-1.5">
            {drawnCards.map((_, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => scrollToIndex(idx)}
                aria-label={`第 ${idx + 1} 張`}
                className={`h-2 rounded-full transition-all ${
                  idx === activeIndex
                    ? "w-5 bg-amber-300"
                    : "w-2 bg-white/30 hover:bg-white/50"
                }`}
              />
            ))}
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

