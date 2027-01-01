/**
 * 卡包封面、卡背與稀有度邊框自訂設定檔
 * --------------------------------------------------
 * 如需更換外觀，只需要將圖片放入對應路徑，或修改此檔案的路徑即可，無須改動動畫與抽卡邏輯。
 */

export const PACK_ASSETS = {
  1: {
    count: 1,
    label: "單張卡包",
    subLabel: "1 CARD PACK",
    coverImage: "/assets/packs/pack-body-foil.jpg",
    gradient: "from-sky-500/85 via-indigo-600/85 to-slate-900/90",
    borderGlow: "border-sky-300/60 shadow-[0_18px_45px_rgba(56,189,248,0.35)]",
  },
  2: {
    count: 2,
    label: "雙張卡包",
    subLabel: "2 CARDS PACK",
    coverImage: "/assets/packs/pack-body-foil.jpg",
    gradient: "from-fuchsia-600/85 via-purple-700/85 to-slate-900/90",
    borderGlow: "border-fuchsia-300/65 shadow-[0_18px_45px_rgba(217,70,239,0.4)]",
  },
  3: {
    count: 3,
    label: "三張卡包",
    subLabel: "3 CARDS PACK",
    coverImage: "/assets/packs/pack-body-foil.jpg",
    gradient: "from-amber-400/90 via-rose-500/85 to-purple-900/90",
    borderGlow: "border-amber-200/80 shadow-[0_20px_55px_rgba(251,191,36,0.45)]",
  },
};

// 可選自訂卡背圖片路徑（若檔案不存在會自動顯示預設 CSS 星空卡背）
export const CARD_BACK_IMAGE = "/assets/packs/card-back.png";

// 卡包分層視覺素材（封面箔面統一沿用 PACK_ASSETS[1].coverImage）
export const PACK_LAYER_ASSETS = {
  topStrip: "/assets/packs/pack-top-strip.jpg",
  centerSeam: "/assets/packs/pack-center-seam.jpg",
  lightRays: "/assets/packs/pack-light-rays.png",
};

// 橫版圖片長闊比門檻（統一供 CardFrame、PackOpener 及 CardLightbox 使用）
export const LANDSCAPE_RATIO_THRESHOLD = 1.05;


/**
 * 各 Level / 稀有度邊框與字樣設定
 * - frameClass: 對應 src/index.css 嘅自訂 CSS 邊框 class（可純 CSS 調整特效）
 * - overlayImage: 可選透明 PNG 邊框圖層路徑（若未放置圖片會自動隱藏，只顯示 CSS 邊框）
 * - defaultLevelLabel: 預設顯示字樣（若卡牌本身有設定 card.levelLabel，會優先使用卡牌自訂字樣，例如 "SR 001"）
 */
export const RARITY_FRAME_CONFIG = {
  R: {
    frameClass: "frame-r",
    badgeClass:
      "bg-gradient-to-b from-white via-sky-100 to-sky-300 text-sky-900 border border-white/80 shadow-[0_2px_8px_rgba(56,189,248,0.45)]",
    overlayImage: "/assets/frames/frame-r.png",
    defaultLevelLabel: "R",
  },
  SR: {
    frameClass: "frame-sr",
    badgeClass:
      "bg-gradient-to-b from-slate-100 via-purple-300 to-violet-600 text-white border border-purple-100/80 shadow-[0_2px_10px_rgba(168,85,247,0.75)]",
    overlayImage: "/assets/frames/frame-sr.png",
    defaultLevelLabel: "SR",
  },
  SSR: {
    frameClass: "frame-ssr",
    badgeClass:
      "bg-gradient-to-b from-amber-100 via-yellow-300 to-amber-500 text-amber-950 border border-yellow-100 shadow-[0_3px_0_#92400e,0_6px_14px_rgba(245,158,11,0.75)] tracking-wider",
    overlayImage: "/assets/frames/frame-ssr.png",
    defaultLevelLabel: "SSR",
  },
};

export function getCardLevelLabel(card) {
  if (!card) return "";
  return (
    card.levelLabel ||
    RARITY_FRAME_CONFIG[card.rarity]?.defaultLevelLabel ||
    card.rarity
  );
}

/**
 * 根據原圖路徑自動推導 WebP 壓縮版路徑（thumbs/ 或 full/），並保留原路徑作 fallback
 * 支援 .jpg / .jpeg / .png / .webp / .jfif 等格式
 */
export function getCardImageSources(imagePath, variant = "thumb") {
  if (!imagePath) {
    return { primary: "", fallback: "" };
  }

  // 外部網址或非 /cards/ 路徑直接返回
  if (/^https?:\/\//i.test(imagePath) || !imagePath.startsWith("/cards/")) {
    return { primary: imagePath, fallback: imagePath };
  }

  const fileName = imagePath.split("/").pop() || "";
  const baseName = fileName.replace(/\.[^.]+$/, "");
  const folder = variant === "full" ? "full" : "thumbs";

  return {
    primary: `/cards/${folder}/${baseName}.webp`,
    fallback: imagePath,
  };
}
