import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  BookOpen,
  Check,
  CheckCircle2,
  Link2,
  LogOut,
  Sparkles,
} from "lucide-react";
import { GACHA_CONFIG } from "./config/gachaConfig.js";
import CardFrame from "./components/CardFrame.jsx";
import PackOpener from "./components/PackOpener.jsx";
import CardLightbox from "./components/CardLightbox.jsx";
import { audioManager } from "./utils/audioManager.js";

const STORAGE_KEY = "vbcard_auth";
const CHECKIN_META_KEY = "vbcard_checkin_meta";
const TOTAL_STREAK_DOTS = 7;

function getLocalDateStr(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function getYesterdayDateStr() {
  const now = new Date();
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
  return getLocalDateStr(d);
}

function getLocalTimeStr(date = new Date()) {
  const h = String(date.getHours()).padStart(2, "0");
  const m = String(date.getMinutes()).padStart(2, "0");
  return `${h}:${m}`;
}

function getCheckinMetaKey(weiboId) {
  const safeId = typeof weiboId === "string" ? weiboId.trim() : "";
  return safeId ? `${CHECKIN_META_KEY}_${encodeURIComponent(safeId)}` : "";
}

function readCheckinMeta(weiboId) {
  const key = getCheckinMetaKey(weiboId);
  if (!key) return {};
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function writeCheckinMeta(weiboId, meta) {
  const key = getCheckinMetaKey(weiboId);
  if (!key) return;
  try {
    localStorage.setItem(key, JSON.stringify(meta));
  } catch {
    // 忽略儲存空間限制或無痕模式錯誤
  }
}

function extractSupertopicContainerId(url) {
  if (typeof url !== "string") return "";
  const match = url.match(/100808[a-zA-Z0-9]+/);
  return match ? match[0] : "";
}

const STAR_PARTICLES = [
  { top: "8%", left: "12%", size: "h-1.5 w-1.5", dur: "3.2s", delay: "0s" },
  { top: "14%", left: "82%", size: "h-2 w-2", dur: "4.1s", delay: "0.7s" },
  { top: "28%", left: "24%", size: "h-1 w-1", dur: "2.9s", delay: "1.2s" },
  { top: "36%", left: "90%", size: "h-1.5 w-1.5", dur: "3.8s", delay: "0.4s" },
  { top: "52%", left: "8%", size: "h-2 w-2", dur: "4.5s", delay: "1.5s" },
  { top: "64%", left: "76%", size: "h-1 w-1", dur: "3.1s", delay: "0.9s" },
  { top: "78%", left: "18%", size: "h-1.5 w-1.5", dur: "3.6s", delay: "0.2s" },
  { top: "86%", left: "86%", size: "h-2 w-2", dur: "4.2s", delay: "1.1s" },
];

function StageBackdrop({ revealRarity = null }) {
  const isSSR = revealRarity === "SSR";
  const isSR = revealRarity === "SR";

  return (
    <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-gradient-to-b from-[#090717] via-[#150e2e] to-[#0b1126]">
      {/* 揭曉階段背景漸層平滑變色：SSR 暖金 */}
      <div
        className={`absolute inset-0 transition-opacity duration-700 ease-out ${
          isSSR ? "opacity-100" : "opacity-0"
        }`}
        style={{
          background:
            "radial-gradient(circle at 50% 38%, rgba(251,191,36,0.22) 0%, transparent 62%), linear-gradient(180deg, #1b1207 0%, #34200a 48%, #140d18 100%)",
        }}
      />

      {/* 揭曉階段背景漸層平滑變色：SR 銀紫 */}
      <div
        className={`absolute inset-0 transition-opacity duration-700 ease-out ${
          isSR ? "opacity-100" : "opacity-0"
        }`}
        style={{
          background:
            "radial-gradient(circle at 50% 38%, rgba(192,132,252,0.2) 0%, rgba(226,232,240,0.08) 38%, transparent 66%), linear-gradient(180deg, #141224 0%, #2a1d47 48%, #16182c 100%)",
        }}
      />

      <div
        className="stage-glow-float absolute -left-24 -top-24 h-80 w-80 rounded-full"
        style={{
          background:
            "radial-gradient(circle, rgba(217,70,239,0.22) 0%, transparent 70%)",
        }}
      />
      <div
        className="stage-glow-float absolute -right-24 top-1/4 h-96 w-96 rounded-full"
        style={{
          animationDelay: "2.5s",
          background:
            "radial-gradient(circle, rgba(99,102,241,0.22) 0%, transparent 70%)",
        }}
      />
      <div
        className="stage-glow-float absolute bottom-[-120px] left-1/3 h-80 w-80 rounded-full"
        style={{
          animationDelay: "4.2s",
          background:
            "radial-gradient(circle, rgba(251,191,36,0.16) 0%, transparent 70%)",
        }}
      />

      {STAR_PARTICLES.map((star, idx) => (
        <span
          key={idx}
          style={{
            top: star.top,
            left: star.left,
            "--twinkle-dur": star.dur,
            "--twinkle-delay": star.delay,
          }}
          className={`star-twinkle absolute rounded-full bg-white/80 shadow-[0_0_8px_rgba(255,255,255,0.9)] ${star.size}`}
        />
      ))}
    </div>
  );
}

export default function App() {
  const [weiboIdInput, setWeiboIdInput] = useState("");
  const [pinInput, setPinInput] = useState("");
  const [auth, setAuth] = useState(null); // { weibo_id, pin_code }
  const [userState, setUserState] = useState(null);
  const [cardsMap, setCardsMap] = useState({});
  const [cardsCatalog, setCardsCatalog] = useState(GACHA_CONFIG.cards);

  const [tab, setTab] = useState("draw"); // "draw" | "album"
  const [confirmedCheckin, setConfirmedCheckin] = useState(false);
  const [checkinMeta, setCheckinMeta] = useState({});
  const [pulseConfirm, setPulseConfirm] = useState(false);
  const [flyingDot, setFlyingDot] = useState(null);
  const [visualOverride, setVisualOverride] = useState(null);
  const [rollingStreak, setRollingStreak] = useState(null);
  const iosFallbackCleanupRef = useRef(null);
  const pulseTimerRef = useRef(null);
  const checkboxRef = useRef(null);
  const dotRefs = useRef([]);
  const flyingDotRef = useRef(null);
  const dotBounceAnimRef = useRef(null);
  const streakOldRef = useRef(null);
  const streakNewRef = useRef(null);
  const landingTimerRef = useRef(null);
  const rollTimerRef = useRef(null);
  const [packResult, setPackResult] = useState(null); // { packSize, drawnCards, newFlags, key }
  const [revealRarity, setRevealRarity] = useState(null);
  const [lightboxCard, setLightboxCard] = useState(null);
  const [devPackSize, setDevPackSize] = useState("random"); // "random" | 1 | 2 | 3

  const [loading, setLoading] = useState(false);
  const [initializing, setInitializing] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");

  const activeWeiboId = userState?.weibo_id || auth?.weibo_id || "";
  const isDevTester = Boolean(userState?.isDev);
  const isCheckedInDone = Boolean(userState?.checkedInToday && !isDevTester);
  const isCheckedInUI = isCheckedInDone || confirmedCheckin;

  function clearCheckinAnimations() {
    if (landingTimerRef.current) {
      clearTimeout(landingTimerRef.current);
      landingTimerRef.current = null;
    }
    if (rollTimerRef.current) {
      clearTimeout(rollTimerRef.current);
      rollTimerRef.current = null;
    }
    if (dotBounceAnimRef.current) {
      dotBounceAnimRef.current.cancel();
      dotBounceAnimRef.current = null;
    }
    setFlyingDot(null);
    setVisualOverride(null);
    setRollingStreak(null);
  }

  useEffect(() => {
    setCheckinMeta(activeWeiboId ? readCheckinMeta(activeWeiboId) : {});
    setPulseConfirm(false);
    clearCheckinAnimations();
  }, [activeWeiboId]);

  async function performAuth(weibo_id, pin_code) {
    const res = await fetch("/api/auth", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ weibo_id, pin_code }),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || "登入失敗");
    }
    return data;
  }

  async function refreshCatalog() {
    try {
      const res = await fetch(`/cards/cards.json?t=${Date.now()}`, {
        cache: "no-store",
      });
      if (res.ok) {
        const list = await res.json();
        if (Array.isArray(list) && list.length > 0) {
          setCardsCatalog(list);
        }
      }
    } catch {
      // 網路或靜態檔案暫時失敗時沿用現有卡池
    }
  }

  useEffect(() => {
    refreshCatalog();
    const saved = localStorage.getItem(STORAGE_KEY);
    if (!saved) {
      setInitializing(false);
      return;
    }
    try {
      const parsed = JSON.parse(saved);
      if (parsed?.weibo_id && parsed?.pin_code) {
        performAuth(parsed.weibo_id, parsed.pin_code)
          .then((data) => {
            setAuth({ weibo_id: parsed.weibo_id, pin_code: parsed.pin_code });
            setUserState(data.user);
            setCardsMap(data.user?.isDev ? {} : data.cards || {});
          })
          .catch(() => {
            localStorage.removeItem(STORAGE_KEY);
          })
          .finally(() => setInitializing(false));
      } else {
        setInitializing(false);
      }
    } catch {
      localStorage.removeItem(STORAGE_KEY);
      setInitializing(false);
    }
  }, []);

  // 每次切換到「我的集卡本」分頁時，自動向後端同步最新卡池與已擁有卡片
  useEffect(() => {
    if (tab !== "album" || !auth) return;
    refreshCatalog();
    if (!userState?.isDev) {
      performAuth(auth.weibo_id, auth.pin_code)
        .then((data) => {
          setUserState(data.user);
          setCardsMap(data.cards || {});
        })
        .catch(() => {});
    }
  }, [tab, auth]);

  async function loginWithCredentials(weibo_id, pin_code) {
    setErrorMsg("");
    setLoading(true);
    try {
      const data = await performAuth(weibo_id, pin_code);
      const credentials = { weibo_id, pin_code };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(credentials));
      setAuth(credentials);
      setUserState(data.user);
      setConfirmedCheckin(false);
      setTab("draw");
      // Dev 測試每次登入都由空白集卡本開始，方便睇未抽到卡嘅鎖定效果
      setCardsMap(data.user?.isDev ? {} : data.cards || {});
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleLogin(e) {
    e.preventDefault();
    audioManager.playLogin();
    await loginWithCredentials(weiboIdInput.trim(), pinInput.trim());
  }

  useEffect(() => {
    return () => {
      if (typeof iosFallbackCleanupRef.current === "function") {
        iosFallbackCleanupRef.current();
      }
      if (pulseTimerRef.current) {
        clearTimeout(pulseTimerRef.current);
      }
      if (landingTimerRef.current) {
        clearTimeout(landingTimerRef.current);
      }
      if (rollTimerRef.current) {
        clearTimeout(rollTimerRef.current);
      }
      if (dotBounceAnimRef.current) {
        dotBounceAnimRef.current.cancel();
      }
    };
  }, []);

  // 飛行動點：沿向上微拱嘅二次貝茲曲線飛去目標綠燈圓點
  useEffect(() => {
    if (!flyingDot) return;
    const el = flyingDotRef.current;
    const { startX, startY, endX, endY, targetIdx, fromStreak, toStreak } =
      flyingDot;

    let settled = false;
    let anim = null;

    const finishLanding = () => {
      if (settled) return;
      settled = true;
      if (landingTimerRef.current) {
        clearTimeout(landingTimerRef.current);
        landingTimerRef.current = null;
      }

      setFlyingDot(null);
      setVisualOverride(null);

      if (fromStreak !== toStreak) {
        setRollingStreak({
          from: fromStreak,
          to: toStreak,
          key: flyingDot.key,
        });
      }

      const targetDot = dotRefs.current[targetIdx];
      if (targetDot && typeof targetDot.animate === "function") {
        if (dotBounceAnimRef.current) {
          dotBounceAnimRef.current.cancel();
        }
        const isOverflow = toStreak > TOTAL_STREAK_DOTS;
        dotBounceAnimRef.current = targetDot.animate(
          [
            {
              transform: "scale(1)",
              boxShadow: "0 0 6px rgba(52,211,153,0.75)",
            },
            {
              transform: isOverflow ? "scale(1.5)" : "scale(1.4)",
              boxShadow: isOverflow
                ? "0 0 18px rgba(52,211,153,1), 0 0 8px rgba(167,243,208,0.95)"
                : "0 0 14px rgba(52,211,153,0.95)",
            },
            {
              transform: "scale(1.05)",
              boxShadow: "0 0 6px rgba(52,211,153,0.75)",
            },
          ],
          {
            duration: 280,
            easing: "cubic-bezier(0.22, 1, 0.36, 1)",
          }
        );
      }
    };

    if (el && typeof el.animate === "function") {
      const steps = 11; // 12 個關鍵幀
      const ctrlX = (startX + endX) / 2;
      const ctrlY = Math.min(startY, endY) - 44;
      const keyframes = [];

      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const mt = 1 - t;
        const x = mt * mt * startX + 2 * mt * t * ctrlX + t * t * endX;
        const y = mt * mt * startY + 2 * mt * t * ctrlY + t * t * endY;
        const scale =
          i === 0 ? 1.25 : i === steps ? 0.85 : 1.05 - 0.1 * Math.abs(t - 0.5);
        const opacity = i === 0 ? 0.92 : i === steps ? 0.9 : 1;
        keyframes.push({
          transform: `translate3d(${x}px, ${y}px, 0) scale(${scale})`,
          opacity,
        });
      }

      anim = el.animate(keyframes, {
        duration: 480,
        easing: "cubic-bezier(0.42, 0, 0.2, 1)",
        fill: "forwards",
      });
      anim.onfinish = finishLanding;
    }

    // 後備清理計時器，避免動畫中斷或背景分頁節流導致殘留
    landingTimerRef.current = setTimeout(finishLanding, 560);

    return () => {
      settled = true;
      if (landingTimerRef.current) {
        clearTimeout(landingTimerRef.current);
        landingTimerRef.current = null;
      }
      if (anim) {
        anim.onfinish = null;
        anim.cancel();
      }
    };
  }, [flyingDot]);

  // 連續天數數字垂直捲動切換
  useEffect(() => {
    if (!rollingStreak) return;
    const oldEl = streakOldRef.current;
    const newEl = streakNewRef.current;

    let done = false;
    let oldAnim = null;
    let newAnim = null;

    const finishRoll = () => {
      if (done) return;
      done = true;
      if (rollTimerRef.current) {
        clearTimeout(rollTimerRef.current);
        rollTimerRef.current = null;
      }
      setRollingStreak(null);
    };

    if (
      oldEl &&
      newEl &&
      typeof oldEl.animate === "function" &&
      typeof newEl.animate === "function"
    ) {
      const opts = {
        duration: 300,
        easing: "cubic-bezier(0.22, 1, 0.36, 1)",
        fill: "forwards",
      };
      oldAnim = oldEl.animate(
        [
          { transform: "translate3d(0, 0%, 0)", opacity: 1 },
          { transform: "translate3d(0, -100%, 0)", opacity: 0 },
        ],
        opts
      );
      newAnim = newEl.animate(
        [
          { transform: "translate3d(0, 100%, 0)", opacity: 0 },
          { transform: "translate3d(0, 0%, 0)", opacity: 1 },
        ],
        opts
      );
      newAnim.onfinish = finishRoll;
    }

    rollTimerRef.current = setTimeout(finishRoll, 360);

    return () => {
      done = true;
      if (rollTimerRef.current) {
        clearTimeout(rollTimerRef.current);
        rollTimerRef.current = null;
      }
      if (oldAnim) oldAnim.cancel();
      if (newAnim) {
        newAnim.onfinish = null;
        newAnim.cancel();
      }
    };
  }, [rollingStreak]);

  // 返嚟呼應：若今日未簽到且點擊過「前往超話」並離開超過 3 秒，輕柔高亮右側剔號框
  useEffect(() => {
    const onVisibilityChange = () => {
      if (document.hidden || isCheckedInUI || !activeWeiboId) return;
      const latest = readCheckinMeta(activeWeiboId);
      const today = getLocalDateStr();
      const clickedAt = Number(latest.lastOutboundAt) || 0;
      if (
        latest.lastOutboundDate === today &&
        clickedAt > 0 &&
        Date.now() - clickedAt > 3000
      ) {
        setPulseConfirm(true);
        if (pulseTimerRef.current) {
          clearTimeout(pulseTimerRef.current);
        }
        pulseTimerRef.current = setTimeout(() => {
          setPulseConfirm(false);
          pulseTimerRef.current = null;
        }, 2600);
      }
    };

    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [isCheckedInUI, activeWeiboId]);

  function handleConfirmCheckin() {
    if (isCheckedInDone || confirmedCheckin || !activeWeiboId) return;
    audioManager.playCheckin();

    const today = getLocalDateStr();
    const yesterday = getYesterdayDateStr();
    const nowTime = getLocalTimeStr();
    const prev = readCheckinMeta(activeWeiboId);
    const prevLastDate =
      typeof prev.lastDate === "string" ? prev.lastDate.trim() : "";
    const rawPrevStreak = Number(prev.streak);
    const prevStreak =
      Number.isFinite(rawPrevStreak) && rawPrevStreak > 0
        ? Math.floor(rawPrevStreak)
        : 0;

    let nextStreak = 1;
    if (prevLastDate === today) {
      nextStreak = Math.max(prevStreak, 1);
    } else if (prevLastDate === yesterday) {
      nextStreak = prevStreak + 1;
    }

    const nextMeta = {
      ...prev,
      lastDate: today,
      streak: nextStreak,
      checkinTime:
        prevLastDate === today && prev.checkinTime ? prev.checkinTime : nowTime,
    };

    // 先同步讀取起點（剔號框）同終點（目標綠燈圓點）座標
    const prevVisibleStreak =
      prevLastDate === today || prevLastDate === yesterday ? prevStreak : 0;
    const targetIdx =
      nextStreak <= TOTAL_STREAK_DOTS ? nextStreak - 1 : TOTAL_STREAK_DOTS - 1;
    const prefersReducedMotion =
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const startRect = checkboxRef.current?.getBoundingClientRect();
    const endRect = dotRefs.current[targetIdx]?.getBoundingClientRect();
    const hasValidCoords =
      startRect &&
      endRect &&
      (startRect.width > 0 || startRect.height > 0) &&
      (endRect.width > 0 || endRect.height > 0);

    // 必須即時同步寫入 localStorage，絕不等動畫完結
    writeCheckinMeta(activeWeiboId, nextMeta);

    if (!prefersReducedMotion && hasValidCoords) {
      clearCheckinAnimations();
      setVisualOverride({
        streak: prevVisibleStreak,
        filledDots: Math.min(prevVisibleStreak, TOTAL_STREAK_DOTS),
      });
      setFlyingDot({
        key: Date.now(),
        startX: startRect.left + startRect.width / 2,
        startY: startRect.top + startRect.height / 2,
        endX: endRect.left + endRect.width / 2,
        endY: endRect.top + endRect.height / 2,
        targetIdx,
        fromStreak: prevVisibleStreak,
        toStreak: nextStreak,
      });
    }

    setCheckinMeta(nextMeta);
    setPulseConfirm(false);
    setConfirmedCheckin(true);
  }

  function handleOpenSupertopic(e) {
    if (activeWeiboId) {
      const today = getLocalDateStr();
      const now = Date.now();
      const prev = readCheckinMeta(activeWeiboId);
      const nextMeta = {
        ...prev,
        lastOutboundDate: today,
        lastOutboundAt: now,
      };
      // 必須先將今日日期與時間戳寫入 localStorage，再執行跳轉
      writeCheckinMeta(activeWeiboId, nextMeta);
      setCheckinMeta(nextMeta);
    }

    const originalUrl = GACHA_CONFIG.supertopicUrl || "";
    const containerId = extractSupertopicContainerId(originalUrl);
    const webUrl = containerId
      ? `https://m.weibo.cn/p/index?containerid=${encodeURIComponent(containerId)}`
      : originalUrl;

    const ua = typeof navigator !== "undefined" ? navigator.userAgent || "" : "";
    const isAndroid = /Android/i.test(ua);
    const isIOS = /iPhone|iPad|iPod/i.test(ua);
    const isMobile = isAndroid || isIOS;
    const isInApp = /MicroMessenger|QQ\/|Instagram|FBAN|FBAV|Line/i.test(ua);

    // 桌面瀏覽器：不攔截，直接開啟原本超話連結新分頁
    if (!isMobile) {
      return;
    }

    e.preventDefault();

    // 手機內建瀏覽器：直接轉往網頁版後備連結
    if (isInApp) {
      window.location.href = webUrl;
      return;
    }

    // 無法抽出 containerid 時照開原本 URL
    if (!containerId) {
      window.location.href = originalUrl;
      return;
    }

    // Android 一般瀏覽器：使用 Intent 跳轉微博 App
    if (isAndroid) {
      const intentUrl = `intent://pageinfo?containerid=${encodeURIComponent(
        containerId
      )}#Intent;scheme=sinaweibo;package=com.sina.weibo;S.browser_fallback_url=${encodeURIComponent(
        webUrl
      )};end`;
      window.location.href = intentUrl;
      return;
    }

    // iOS 一般瀏覽器：嘗試喚起微博 App，1800ms 內未離開則轉往後備網頁
    if (typeof iosFallbackCleanupRef.current === "function") {
      iosFallbackCleanupRef.current();
    }

    let finished = false;
    const cleanup = () => {
      if (finished) return;
      finished = true;
      clearTimeout(timerId);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.removeEventListener("pagehide", cleanup);
      if (iosFallbackCleanupRef.current === cleanup) {
        iosFallbackCleanupRef.current = null;
      }
    };

    const onVisibilityChange = () => {
      if (document.hidden) {
        cleanup();
      }
    };

    const timerId = setTimeout(() => {
      if (finished) return;
      cleanup();
      window.location.href = webUrl;
    }, 1800);

    document.addEventListener("visibilitychange", onVisibilityChange);
    window.addEventListener("pagehide", cleanup);
    iosFallbackCleanupRef.current = cleanup;

    window.location.href = `sinaweibo://pageinfo?containerid=${encodeURIComponent(
      containerId
    )}`;
  }

  function handleLogout() {
    clearCheckinAnimations();
    localStorage.removeItem(STORAGE_KEY);
    setAuth(null);
    setUserState(null);
    setCardsMap({});
    setPackResult(null);
    setLightboxCard(null);
    setConfirmedCheckin(false);
    setCheckinMeta({});
    setPulseConfirm(false);
    setErrorMsg("");
  }

  async function handleDraw() {
    if (!auth || loading) return;
    if (!isDevTester && (userState?.checkedInToday || !confirmedCheckin)) return;

    setErrorMsg("");
    setLoading(true);
    setPackResult(null);
    audioManager.playDraw();

    try {
      const payload = {
        ...auth,
        ...(isDevTester && devPackSize !== "random"
          ? { dev_pack_size: Number(devPackSize) }
          : {}),
      };

      const res = await fetch("/api/draw", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        if (data.checkedInToday) {
          setUserState((prev) => ({ ...prev, checkedInToday: true }));
        }
        throw new Error(data.error || "抽卡失敗");
      }

      const drawnCards =
        Array.isArray(data.drawnCards) && data.drawnCards.length > 0
          ? data.drawnCards
          : data.drawnCard
            ? [data.drawnCard]
            : [];

      const seenInPack = new Set();
      const newFlags = drawnCards.map((c) => {
        const isFirst = !(cardsMap[c.id] > 0) && !seenInPack.has(c.id);
        seenInPack.add(c.id);
        return isFirst;
      });

      setPackResult({
        packSize: data.packSize || drawnCards.length || 1,
        drawnCards,
        newFlags,
        key: Date.now(),
      });
      setUserState(data.user);
      refreshCatalog();
      if (isDevTester) {
        setCardsMap((prev) => {
          const next = { ...prev };
          for (const c of drawnCards) {
            next[c.id] = (next[c.id] || 0) + 1;
          }
          return next;
        });
      } else {
        setCardsMap(data.cards || {});
      }
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setLoading(false);
    }
  }

  function handleDevPreviewRarity(mode) {
    if (!isDevTester) return;
    const activeCards = cardsCatalog.filter((c) => c.active);
    const pickByRarity = (rarity) => {
      const pool = activeCards.filter((c) => c.rarity === rarity);
      const list = pool.length > 0 ? pool : activeCards;
      return list[Math.floor(Math.random() * list.length)];
    };

    if (mode === "ALL3") {
      const cards = [pickByRarity("R"), pickByRarity("SR"), pickByRarity("SSR")].filter(
        Boolean
      );
      const seenInPack = new Set();
      const newFlags = cards.map((c) => {
        const isFirst = !(cardsMap[c.id] > 0) && !seenInPack.has(c.id);
        seenInPack.add(c.id);
        return isFirst;
      });
      setPackResult({
        packSize: cards.length,
        drawnCards: cards,
        newFlags,
        key: Date.now(),
      });
      setCardsMap((prev) => {
        const next = { ...prev };
        for (const c of cards) {
          next[c.id] = (next[c.id] || 0) + 1;
        }
        return next;
      });
      return;
    }

    const card = pickByRarity(mode);
    if (card) {
      const isFirst = !(cardsMap[card.id] > 0);
      setPackResult({
        packSize: 1,
        drawnCards: [card],
        newFlags: [isFirst],
        key: Date.now(),
      });
      setCardsMap((prev) => ({ ...prev, [card.id]: (prev[card.id] || 0) + 1 }));
    }
  }

  const totalUniqueCards = cardsCatalog.length;
  const collectedUniqueCount = cardsCatalog.filter(
    (c) => (cardsMap[c.id] || 0) > 0
  ).length;
  const totalOwnedCount = Object.values(cardsMap).reduce((a, b) => a + b, 0);
  const progressPercent =
    totalUniqueCards > 0
      ? Math.round((collectedUniqueCount / totalUniqueCards) * 100)
      : 0;

  const todayStr = getLocalDateStr();
  const yesterdayStr = getYesterdayDateStr();
  const rawSavedStreak = Number(checkinMeta.streak);
  const savedStreak =
    Number.isFinite(rawSavedStreak) && rawSavedStreak > 0
      ? Math.floor(rawSavedStreak)
      : 0;
  const lastDateStr =
    typeof checkinMeta.lastDate === "string" ? checkinMeta.lastDate.trim() : "";
  const displayStreak =
    lastDateStr === todayStr || lastDateStr === yesterdayStr ? savedStreak : 0;
  const shownStreak = visualOverride ? visualOverride.streak : displayStreak;
  const filledDotsCount = visualOverride
    ? visualOverride.filledDots
    : Math.min(displayStreak, TOTAL_STREAK_DOTS);
  const todayCheckinTime =
    lastDateStr === todayStr ? checkinMeta.checkinTime || "" : "";

  const originalSupertopicUrl = GACHA_CONFIG.supertopicUrl || "";
  const supertopicContainerId = extractSupertopicContainerId(originalSupertopicUrl);
  const supertopicFallbackUrl = supertopicContainerId
    ? `https://m.weibo.cn/p/index?containerid=${encodeURIComponent(
        supertopicContainerId
      )}`
    : originalSupertopicUrl;
  const isMobileUa =
    typeof navigator !== "undefined" &&
    /Android|iPhone|iPad|iPod/i.test(navigator.userAgent || "");
  const supertopicHref = isMobileUa ? supertopicFallbackUrl : originalSupertopicUrl;

  if (initializing) {
    return (
      <div className="relative flex min-h-screen items-center justify-center text-sm text-pink-200/80">
        <StageBackdrop />
        <div className="flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-5 py-2.5 backdrop-blur-xl">
          <Sparkles className="h-4 w-4 animate-spin text-amber-300" />
          正在進入舞台...
        </div>
      </div>
    );
  }

  if (!auth || !userState) {
    return (
      <div className="relative flex min-h-screen flex-col items-center justify-center px-4 py-10">
        <StageBackdrop />

        <div className="w-full max-w-sm rounded-3xl border border-white/15 bg-white/[0.07] p-6 shadow-[0_20px_50px_rgba(0,0,0,0.55)] backdrop-blur-2xl">
          <div className="mb-6 text-center">
            <div className="mx-auto mb-3.5 flex h-14 w-14 items-center justify-center rounded-2xl border border-white/30 bg-gradient-to-br from-pink-400 via-amber-300 to-violet-500 text-slate-950 shadow-[0_0_25px_rgba(244,114,182,0.5)]">
              <Sparkles className="h-7 w-7" />
            </div>
            <div className="inline-flex items-center gap-1 rounded-full border border-pink-300/30 bg-pink-400/10 px-2.5 py-0.5 text-[10px] font-semibold tracking-widest text-pink-200 uppercase">
              Idol Photocard Gacha
            </div>
            <h1 className="mt-2 text-xl font-extrabold tracking-tight text-white">
              超話每日簽到抽卡機
            </h1>
            <p className="mt-1 text-xs text-slate-300/80">
              首次輸入將自動建立專屬卡冊，請牢記 4 位數 PIN 碼
            </p>
          </div>

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-200">
                微博暱稱 / ID
              </label>
              <input
                type="text"
                required
                value={weiboIdInput}
                onChange={(e) => setWeiboIdInput(e.target.value)}
                placeholder="輸入您的微博 ID"
                className="w-full rounded-2xl border border-white/15 bg-black/35 px-4 py-3 text-sm text-white placeholder-slate-400/80 transition focus:border-pink-400/70 focus:bg-black/45 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-200">
                4 位數 PIN 碼
              </label>
              <input
                type="password"
                inputMode="numeric"
                pattern="\d{4}"
                maxLength={4}
                required
                value={pinInput}
                onChange={(e) =>
                  setPinInput(e.target.value.replace(/\D/g, "").slice(0, 4))
                }
                placeholder="••••"
                className="w-full rounded-2xl border border-white/15 bg-black/35 px-4 py-3 text-sm tracking-[0.35em] text-white placeholder-slate-400/80 transition focus:border-pink-400/70 focus:bg-black/45 focus:outline-none"
              />
            </div>

            {errorMsg ? (
              <p className="rounded-xl border border-rose-400/30 bg-rose-500/15 px-3.5 py-2.5 text-xs text-rose-200">
                {errorMsg}
              </p>
            ) : null}

            <button
              type="submit"
              disabled={loading}
              className="w-full cursor-pointer rounded-2xl bg-gradient-to-r from-pink-500 via-amber-400 to-orange-400 py-3.5 text-sm font-black tracking-wide text-slate-950 shadow-[0_5px_0_#9d174d,0_12px_24px_rgba(236,72,153,0.4)] transition hover:brightness-105 active:translate-y-[3px] active:shadow-[0_2px_0_#9d174d] disabled:opacity-50"
            >
              {loading ? "驗證中..." : "進入舞台抽卡"}
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="relative mx-auto flex min-h-screen max-w-xl flex-col px-3.5 pb-12 pt-3.5 sm:px-4">
      <StageBackdrop
        revealRarity={tab === "draw" && packResult ? revealRarity : null}
      />

      {/* Glassmorphism Top Bar：抽卡與集卡本圖示移至登出掣左邊 */}
      <header className="mb-3.5 flex items-center justify-between gap-2 rounded-2xl border border-white/15 bg-white/[0.07] px-3 py-2 shadow-[0_8px_28px_rgba(0,0,0,0.35)] backdrop-blur-xl">
        <div className="flex min-w-0 items-center gap-1.5">
          <div className="truncate text-sm font-bold text-white">
            {userState.weibo_id}
          </div>
          {isDevTester ? (
            <span className="shrink-0 rounded bg-amber-400/20 px-1.5 py-0 text-[9px] font-bold text-amber-200">
              DEV
            </span>
          ) : null}
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={() => setTab("draw")}
            title="每日簽到抽卡"
            aria-label="每日簽到抽卡"
            className={`flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl border transition active:scale-95 ${
              tab === "draw"
                ? "border-amber-200/70 bg-gradient-to-br from-pink-500 to-amber-400 text-slate-950 shadow-[0_2px_10px_rgba(244,114,182,0.45)]"
                : "border-white/15 bg-white/5 text-slate-200 hover:bg-white/15"
            }`}
          >
            <Sparkles className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={() => setTab("album")}
            title={`我的集卡本 (${collectedUniqueCount}/${totalUniqueCards})`}
            aria-label="我的集卡本"
            className={`relative flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl border transition active:scale-95 ${
              tab === "album"
                ? "border-amber-200/70 bg-gradient-to-br from-pink-500 to-amber-400 text-slate-950 shadow-[0_2px_10px_rgba(244,114,182,0.45)]"
                : "border-white/15 bg-white/5 text-slate-200 hover:bg-white/15"
            }`}
          >
            <BookOpen className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={handleLogout}
            className="flex h-8 shrink-0 cursor-pointer items-center gap-1 rounded-xl border border-white/15 bg-white/5 px-2.5 text-xs font-medium text-slate-200 transition hover:bg-white/15 active:scale-95"
          >
            <LogOut className="h-3.5 w-3.5" />
            登出
          </button>
        </div>
      </header>

      {tab === "draw" ? (
        <main className="flex flex-1 flex-col items-center">
          {/* 動態打卡與主按鈕區：
              - 連續簽到天數 + 7 粒圓點（位於 ID 列與按鈕列之間）
              - 左「前往超話」（第一步）＋ 右「我今日已簽到」（第二步）
              - 窄螢幕自動堆疊，前往超話在上、我今日已簽到在下 */}
          <div className="w-full rounded-2xl border border-white/15 bg-white/[0.07] p-3 shadow-[0_12px_32px_rgba(0,0,0,0.4)] backdrop-blur-2xl">
            <div className="mb-2.5 flex items-center justify-between gap-2 px-0.5">
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center whitespace-nowrap text-xs font-bold text-slate-100">
                  <span>連續</span>
                  <span
                    className="relative mx-1 inline-flex items-center justify-center overflow-hidden tabular-nums"
                    style={{ height: "1.25em", lineHeight: "1.25em" }}
                  >
                    {rollingStreak ? (
                      <>
                        <span className="invisible" aria-hidden="true">
                          {String(rollingStreak.to).length >=
                          String(rollingStreak.from).length
                            ? rollingStreak.to
                            : rollingStreak.from}
                        </span>
                        <span
                          ref={streakOldRef}
                          aria-hidden="true"
                          className="absolute inset-0 flex items-center justify-center"
                        >
                          {rollingStreak.from}
                        </span>
                        <span
                          ref={streakNewRef}
                          className="absolute inset-0 flex items-center justify-center"
                        >
                          {rollingStreak.to}
                        </span>
                      </>
                    ) : (
                      <span>{shownStreak}</span>
                    )}
                  </span>
                  <span>天</span>
                </span>
                <div
                  className="flex items-center gap-1.5"
                  aria-label={`連續簽到 ${displayStreak} 天`}
                >
                  {Array.from({ length: TOTAL_STREAK_DOTS }).map((_, idx) => {
                    const filled = idx < filledDotsCount;
                    return (
                      <span
                        key={idx}
                        ref={(node) => {
                          dotRefs.current[idx] = node;
                        }}
                        className={`h-2.5 w-2.5 rounded-full transition-all duration-300 ${
                          filled
                            ? "scale-105 border border-emerald-200/80 bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.75)]"
                            : "border border-pink-200/45 bg-transparent"
                        }`}
                      />
                    );
                  })}
                </div>
              </div>
              {isCheckedInUI ? (
                <span className="whitespace-nowrap text-[11px] font-medium text-emerald-200/90">
                  {todayCheckinTime
                    ? `今日 ${todayCheckinTime} 已簽到`
                    : "今日已簽到"}
                </span>
              ) : null}
            </div>

            {isCheckedInDone ? (
              <button
                type="button"
                disabled
                className="flex w-full cursor-not-allowed items-center justify-center gap-1.5 rounded-xl border border-emerald-400/25 bg-emerald-500/15 py-3 text-sm font-bold text-emerald-200"
              >
                <CheckCircle2 className="h-4 w-4 text-emerald-300" />
                今日已完成簽到抽卡
              </button>
            ) : !confirmedCheckin ? (
              <div className="flex flex-row flex-nowrap items-center gap-2">
                <a
                  href={supertopicHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={handleOpenSupertopic}
                  className="inline-flex min-h-[46px] min-w-0 flex-[1_1_0%] items-center justify-center gap-1 whitespace-nowrap rounded-xl border border-amber-200/70 bg-gradient-to-r from-amber-300 via-pink-400 to-fuchsia-400 px-2 py-3 text-xs font-black tracking-wide text-slate-950 shadow-[0_0_18px_rgba(244,114,182,0.45)] transition hover:brightness-105 active:scale-[0.98] sm:gap-1.5 sm:px-3 sm:text-sm"
                >
                  <Link2 className="h-3.5 w-3.5 shrink-0 text-slate-950 sm:h-4 sm:w-4" />
                  去超話
                </a>

                <button
                  type="button"
                  role="checkbox"
                  aria-checked={false}
                  onClick={handleConfirmCheckin}
                  className={`inline-flex min-h-[46px] min-w-0 flex-[2_1_0%] cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border px-2 py-3 text-xs font-bold tracking-wide transition-all duration-200 active:scale-[0.98] sm:gap-2 sm:px-3 sm:text-sm ${
                    pulseConfirm
                      ? "animate-pulse border-amber-300 bg-white/15 text-white ring-2 ring-amber-300/80 shadow-[0_0_16px_rgba(251,191,36,0.45)]"
                      : "border-white/35 bg-white/10 text-white hover:border-pink-300/75 hover:bg-white/15"
                  }`}
                >
                  <span
                    ref={checkboxRef}
                    className="flex h-4 w-4 shrink-0 items-center justify-center rounded-md border border-white/60 bg-transparent text-transparent transition-all duration-200 sm:h-5 sm:w-5"
                  >
                    <Check className="h-3 w-3 scale-0 stroke-[3] transition-transform duration-200 sm:h-3.5 sm:w-3.5" />
                  </span>
                  我今天已簽到
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={handleDraw}
                disabled={loading}
                className="w-full cursor-pointer rounded-xl bg-gradient-to-r from-amber-300 via-pink-400 to-fuchsia-500 py-3 text-sm font-black tracking-wider text-slate-950 shadow-[0_4px_0_#831843,0_10px_24px_rgba(244,114,182,0.4)] transition hover:brightness-105 active:translate-y-[2px] active:shadow-[0_2px_0_#831843] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {loading ? "✨ 正在召喚卡包..." : "✨ 立即抽卡"}
              </button>
            )}

            {/* Dev 測試模式專用：卡包張數 + 指定 Level 預覽測試掣 */}
            {isDevTester ? (
              <div className="mt-2.5 space-y-1.5 rounded-xl border border-amber-300/25 bg-amber-400/10 px-2.5 py-2 text-[11px]">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-amber-200">
                    Dev 卡包測試：
                  </span>
                  <div className="flex gap-1">
                    {[
                      { val: "random", label: "按機率" },
                      { val: 1, label: "1張" },
                      { val: 2, label: "2張" },
                      { val: 3, label: "3張" },
                    ].map((opt) => (
                      <button
                        key={opt.val}
                        type="button"
                        onClick={() => setDevPackSize(opt.val)}
                        className={`cursor-pointer rounded-lg px-2 py-0.5 text-[10px] font-bold transition ${
                          devPackSize === opt.val
                            ? "bg-amber-300 text-slate-950"
                            : "bg-black/30 text-slate-200 hover:bg-black/50"
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 border-t border-amber-300/15 pt-1.5">
                  <span className="font-semibold text-amber-200">
                    指定 Level 預覽：
                  </span>
                  <div className="flex flex-wrap gap-1">
                    {[
                      { mode: "R", label: "試抽 R" },
                      { mode: "SR", label: "試抽 SR" },
                      { mode: "SSR", label: "試抽 SSR" },
                      { mode: "ALL3", label: "全Level 3張" },
                    ].map((item) => (
                      <button
                        key={item.mode}
                        type="button"
                        onClick={() => handleDevPreviewRarity(item.mode)}
                        className="cursor-pointer rounded-lg border border-amber-200/30 bg-black/35 px-2 py-0.5 text-[10px] font-bold text-amber-100 transition hover:bg-amber-300 hover:text-slate-950"
                      >
                        {item.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ) : null}

            {errorMsg ? (
              <p className="mt-2.5 rounded-xl border border-rose-400/30 bg-rose-500/15 px-3 py-2 text-xs text-rose-200">
                {errorMsg}
              </p>
            ) : null}
          </div>

          {/* 抽卡包主舞台：撕開卡包 -> 卡背左右滑動 -> 點擊翻牌 */}
          {packResult ? (
            <PackOpener
              key={packResult.key}
              packSize={packResult.packSize}
              drawnCards={packResult.drawnCards}
              newFlags={packResult.newFlags || []}
              onComplete={() => setPackResult(null)}
              onInspectCard={(card) => setLightboxCard(card)}
              onRevealRarityChange={setRevealRarity}
            />
          ) : (
            <div className="mt-10 flex flex-col items-center text-center text-xs text-slate-300/70">
              <div className="mb-2 flex h-12 w-12 items-center justify-center rounded-2xl border border-white/10 bg-white/5">
                <Sparkles className="h-5 w-5 text-amber-300/80" />
              </div>
              <p>確認超話簽到後即可抽出 1～3 張隨機偶像卡包</p>
              <p className="mt-1 text-[11px] text-slate-400">
                （1 張最常見 · 2 張驚喜 · 3 張稀有大獎）
              </p>
            </div>
          )}
        </main>
      ) : (
        <main className="flex-1">
          {/* Idol Binder Header */}
          <div className="mb-4 rounded-2xl border border-white/15 bg-gradient-to-br from-white/[0.09] via-fuchsia-500/10 to-amber-400/10 p-3.5 shadow-[0_12px_32px_rgba(0,0,0,0.4)] backdrop-blur-xl">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-[10px] font-semibold tracking-wider text-pink-200/80 uppercase">
                  Idol Photocard Binder
                </div>
                <div className="mt-0.5 text-base font-black text-white">
                  @{userState.weibo_id}
                </div>
              </div>
              <div className="text-right">
                <div className="text-[10px] text-slate-300">圖鑑收集進度</div>
                <div className="text-sm font-extrabold text-amber-300">
                  {collectedUniqueCount} / {totalUniqueCards}{" "}
                  <span className="text-[11px] font-medium text-slate-300">
                    (共 {totalOwnedCount} 張)
                  </span>
                </div>
              </div>
            </div>

            <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-black/40 p-[1px]">
              <div
                className="h-full rounded-full bg-gradient-to-r from-pink-400 via-amber-300 to-emerald-300 transition-all duration-500"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
          </div>

          {/* 5 列緊湊細圖網格（固定 aspect-[3/4] 確保橫圖唔打橫） */}
          <div className="grid grid-cols-5 gap-2 sm:gap-2.5">
            {cardsCatalog.map((card) => {
              const count = cardsMap[card.id] || 0;
              return (
                <CardFrame
                  key={card.id}
                  card={card}
                  count={count}
                  locked={count === 0}
                  compact
                  variant="thumb"
                  fitMode="cover"
                  onClick={() => setLightboxCard(card)}
                />
              );
            })}
          </div>
        </main>
      )}

      {/* 點擊放大 Lightbox 預覽視窗 */}
      <CardLightbox
        card={lightboxCard}
        count={lightboxCard ? cardsMap[lightboxCard.id] || 0 : 0}
        onClose={() => setLightboxCard(null)}
      />

      {/* 簽到飛行動點（Portal 到 document.body，避開外層 overflow / backdrop-blur 裁切） */}
      {flyingDot && typeof document !== "undefined"
        ? createPortal(
            <span
              ref={flyingDotRef}
              aria-hidden="true"
              className="pointer-events-none fixed left-0 top-0 z-[9999] -ml-[5px] -mt-[5px] h-2.5 w-2.5 rounded-full bg-emerald-400 shadow-[0_0_12px_rgba(52,211,153,0.95),0_0_4px_rgba(167,243,208,0.9)]"
              style={{
                transform: `translate3d(${flyingDot.startX}px, ${flyingDot.startY}px, 0) scale(1.25)`,
              }}
            />,
            document.body
          )
        : null}
    </div>
  );
}