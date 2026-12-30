import React, { useEffect, useState } from "react";
import {
  BookOpen,
  CheckCircle2,
  ExternalLink,
  LogOut,
  Sparkles,
  Star,
  UserCheck,
} from "lucide-react";
import { GACHA_CONFIG } from "./config/gachaConfig.js";
import CardFrame from "./components/CardFrame.jsx";

const STORAGE_KEY = "vbcard_auth";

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

function StageBackdrop() {
  return (
    <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-gradient-to-b from-[#090717] via-[#150e2e] to-[#0b1126]">
      {/* Stage spotlight glows */}
      <div className="stage-glow-float absolute -left-24 -top-24 h-80 w-80 rounded-full bg-fuchsia-500/20 blur-[95px]" />
      <div
        className="stage-glow-float absolute -right-24 top-1/4 h-96 w-96 rounded-full bg-indigo-500/20 blur-[110px]"
        style={{ animationDelay: "2.5s" }}
      />
      <div
        className="stage-glow-float absolute bottom-[-120px] left-1/3 h-80 w-80 rounded-full bg-amber-400/15 blur-[100px]"
        style={{ animationDelay: "4.2s" }}
      />

      {/* Twinkling starlight particles */}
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
  const [userState, setUserState] = useState(null); // { weibo_id, checkedInToday, last_checkin_date }
  const [cardsMap, setCardsMap] = useState({}); // { card_id: count }

  const [tab, setTab] = useState("draw"); // "draw" | "album"
  const [confirmedCheckin, setConfirmedCheckin] = useState(false);
  const [drawnCard, setDrawnCard] = useState(null);
  const [isOpeningPack, setIsOpeningPack] = useState(false);
  const [revealKey, setRevealKey] = useState(0);

  const [loading, setLoading] = useState(false);
  const [initializing, setInitializing] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");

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

  useEffect(() => {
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
            setCardsMap(data.cards || {});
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

  async function handleLogin(e) {
    e.preventDefault();
    setErrorMsg("");
    setLoading(true);
    try {
      const weibo_id = weiboIdInput.trim();
      const pin_code = pinInput.trim();
      const data = await performAuth(weibo_id, pin_code);
      const credentials = { weibo_id, pin_code };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(credentials));
      setAuth(credentials);
      setUserState(data.user);
      setCardsMap(data.cards || {});
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setLoading(false);
    }
  }

  function handleLogout() {
    localStorage.removeItem(STORAGE_KEY);
    setAuth(null);
    setUserState(null);
    setCardsMap({});
    setDrawnCard(null);
    setIsOpeningPack(false);
    setConfirmedCheckin(false);
    setErrorMsg("");
  }

  async function handleDraw() {
    if (!auth || userState?.checkedInToday || !confirmedCheckin || loading) return;
    setErrorMsg("");
    setLoading(true);
    setDrawnCard(null);
    setIsOpeningPack(true);

    try {
      const [res] = await Promise.all([
        fetch("/api/draw", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(auth),
        }),
        new Promise((resolve) => setTimeout(resolve, 680)),
      ]);
      const data = await res.json();
      if (!res.ok) {
        if (data.checkedInToday) {
          setUserState((prev) => ({ ...prev, checkedInToday: true }));
        }
        throw new Error(data.error || "抽卡失敗");
      }
      setIsOpeningPack(false);
      setDrawnCard(data.drawnCard);
      setRevealKey((k) => k + 1);
      setUserState(data.user);
      setCardsMap(data.cards || {});
    } catch (err) {
      setIsOpeningPack(false);
      setErrorMsg(err.message);
    } finally {
      setLoading(false);
    }
  }

  const totalUniqueCards = GACHA_CONFIG.cards.length;
  const collectedUniqueCount = GACHA_CONFIG.cards.filter(
    (c) => (cardsMap[c.id] || 0) > 0
  ).length;
  const totalOwnedCount = Object.values(cardsMap).reduce((a, b) => a + b, 0);
  const progressPercent =
    totalUniqueCards > 0
      ? Math.round((collectedUniqueCount / totalUniqueCards) * 100)
      : 0;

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
    <div className="relative mx-auto flex min-h-screen max-w-xl flex-col px-4 pb-12 pt-4">
      <StageBackdrop />

      {/* Glassmorphism Top Bar */}
      <header className="mb-4 flex items-center justify-between rounded-2xl border border-white/15 bg-white/[0.07] px-3.5 py-2.5 shadow-[0_8px_28px_rgba(0,0,0,0.35)] backdrop-blur-xl">
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-pink-300/30 bg-gradient-to-br from-pink-400/25 to-amber-300/25 text-amber-200 shadow-inner">
            <UserCheck className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <div className="text-[10px] font-medium tracking-wider text-pink-200/75 uppercase">
              Weibo ID
            </div>
            <div className="truncate text-sm font-bold text-white">
              {userState.weibo_id}
            </div>
          </div>
        </div>

        <button
          onClick={handleLogout}
          className="flex shrink-0 cursor-pointer items-center gap-1 rounded-xl border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:bg-white/15 active:scale-95"
        >
          <LogOut className="h-3.5 w-3.5" />
          登出
        </button>
      </header>

      {/* Segmented Navigation Tabs */}
      <nav className="mb-5 grid grid-cols-2 gap-1.5 rounded-2xl border border-white/15 bg-white/[0.06] p-1.5 backdrop-blur-xl">
        <button
          onClick={() => setTab("draw")}
          className={`flex cursor-pointer items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-bold transition sm:text-sm ${
            tab === "draw"
              ? "bg-gradient-to-r from-pink-500 to-amber-400 text-slate-950 shadow-[0_4px_14px_rgba(244,114,182,0.4)]"
              : "text-slate-300 hover:bg-white/5 hover:text-white"
          }`}
        >
          <Sparkles className="h-4 w-4" />
          每日簽到抽卡
        </button>
        <button
          onClick={() => setTab("album")}
          className={`flex cursor-pointer items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-bold transition sm:text-sm ${
            tab === "album"
              ? "bg-gradient-to-r from-pink-500 to-amber-400 text-slate-950 shadow-[0_4px_14px_rgba(244,114,182,0.4)]"
              : "text-slate-300 hover:bg-white/5 hover:text-white"
          }`}
        >
          <BookOpen className="h-4 w-4" />
          我的卡冊 ({collectedUniqueCount}/{totalUniqueCards})
        </button>
      </nav>

      {tab === "draw" ? (
        <main className="flex flex-1 flex-col items-center">
          {/* Check-in & Draw Glass Card */}
          <div className="w-full rounded-3xl border border-white/15 bg-white/[0.07] p-5 shadow-[0_16px_40px_rgba(0,0,0,0.45)] backdrop-blur-2xl">
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Star className="h-4 w-4 fill-amber-300 text-amber-300" />
                <h2 className="text-base font-extrabold text-white">
                  今日超話簽到任務
                </h2>
              </div>
              <span className="rounded-full border border-white/15 bg-white/10 px-2.5 py-0.5 text-[10px] font-semibold text-pink-100">
                UTC+8 每日重置
              </span>
            </div>

            <a
              href={GACHA_CONFIG.supertopicUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="mb-4 flex w-full items-center justify-center gap-2 rounded-2xl border border-pink-300/35 bg-gradient-to-r from-pink-500/20 to-violet-500/20 py-3 text-sm font-bold text-pink-100 shadow-inner transition hover:border-pink-300/60 hover:from-pink-500/30 hover:to-violet-500/30 active:scale-[0.98]"
            >
              <ExternalLink className="h-4 w-4 text-pink-300" />
              前往超話簽到
            </a>

            {userState.checkedInToday ? (
              <div className="flex items-center justify-center gap-2 rounded-2xl border border-emerald-400/30 bg-emerald-500/15 px-4 py-4 text-center text-sm font-semibold text-emerald-200 backdrop-blur">
                <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-300" />
                今日已完成，明天 00:00 (UTC+8) 再來
              </div>
            ) : (
              <div className="space-y-4">
                <label className="flex cursor-pointer items-center gap-3 rounded-2xl border border-white/15 bg-black/25 px-4 py-3 text-sm text-slate-100 transition hover:bg-black/35">
                  <input
                    type="checkbox"
                    checked={confirmedCheckin}
                    onChange={(e) => setConfirmedCheckin(e.target.checked)}
                    className="h-4 w-4 rounded border-white/30 accent-pink-400"
                  />
                  <span>我確認今日已在超話完成簽到</span>
                </label>

                <button
                  onClick={handleDraw}
                  disabled={!confirmedCheckin || loading}
                  className="w-full cursor-pointer rounded-2xl bg-gradient-to-r from-amber-300 via-pink-400 to-fuchsia-500 py-4 text-base font-black tracking-wider text-slate-950 shadow-[0_6px_0_#831843,0_14px_30px_rgba(244,114,182,0.45)] transition hover:brightness-105 active:translate-y-[4px] active:shadow-[0_2px_0_#831843] disabled:cursor-not-allowed disabled:opacity-40 disabled:shadow-none disabled:active:translate-y-0"
                >
                  {loading ? "✨ 卡包發光中..." : "✨ 立即抽卡（每日 1 次）"}
                </button>
              </div>
            )}

            {errorMsg ? (
              <p className="mt-3 rounded-xl border border-rose-400/30 bg-rose-500/15 px-3.5 py-2.5 text-xs text-rose-200">
                {errorMsg}
              </p>
            ) : null}
          </div>

          {/* Pack Opening Glow / Card Reveal Stage */}
          {isOpeningPack ? (
            <div className="mt-8 flex flex-col items-center">
              <div className="pack-glow-anim flex aspect-[3/4] w-52 flex-col items-center justify-center rounded-2xl border-2 border-amber-200/70 bg-gradient-to-br from-fuchsia-600/80 via-violet-700/80 to-amber-500/70 p-4 text-center backdrop-blur-xl">
                <Sparkles className="h-10 w-10 animate-pulse text-amber-200" />
                <span className="mt-3 text-xs font-extrabold tracking-widest text-white uppercase">
                  Opening Pack...
                </span>
              </div>
            </div>
          ) : null}

          {drawnCard && !isOpeningPack ? (
            <div key={revealKey} className="relative mt-8 flex flex-col items-center">
              {/* Expanding stage halo behind card */}
              <div className="halo-expand-anim pointer-events-none absolute top-10 h-60 w-60 rounded-full bg-gradient-to-tr from-amber-300/40 via-pink-400/40 to-violet-400/40 blur-2xl" />

              <div className="mb-3 inline-flex items-center gap-1.5 rounded-full border border-amber-300/40 bg-amber-400/15 px-3.5 py-1 text-xs font-extrabold tracking-widest text-amber-200 uppercase shadow">
                <Sparkles className="h-3.5 w-3.5" />
                恭喜獲得偶像小卡
              </div>
              <div className="card-reveal-anim w-56 sm:w-60">
                <CardFrame card={drawnCard} />
              </div>
            </div>
          ) : null}
        </main>
      ) : (
        <main className="flex-1">
          {/* Idol Binder Header */}
          <div className="mb-5 rounded-3xl border border-white/15 bg-gradient-to-br from-white/[0.09] via-fuchsia-500/10 to-amber-400/10 p-4 shadow-[0_12px_32px_rgba(0,0,0,0.4)] backdrop-blur-xl">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-[11px] font-semibold tracking-wider text-pink-200/80 uppercase">
                  Idol Photocard Binder
                </div>
                <div className="mt-0.5 text-lg font-black text-white">
                  @{userState.weibo_id}
                </div>
              </div>
              <div className="text-right">
                <div className="text-[11px] text-slate-300">圖鑑收集進度</div>
                <div className="text-base font-extrabold text-amber-300">
                  {collectedUniqueCount} / {totalUniqueCards}{" "}
                  <span className="text-xs font-medium text-slate-300">
                    (共 {totalOwnedCount} 張)
                  </span>
                </div>
              </div>
            </div>

            {/* Collection Progress Bar */}
            <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-black/40 p-[1px]">
              <div
                className="h-full rounded-full bg-gradient-to-r from-pink-400 via-amber-300 to-emerald-300 transition-all duration-500"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
          </div>

          {/* Mobile-first Photocard Grid */}
          <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 sm:gap-4">
            {GACHA_CONFIG.cards.map((card) => {
              const count = cardsMap[card.id] || 0;
              return (
                <CardFrame
                  key={card.id}
                  card={card}
                  count={count}
                  locked={count === 0}
                />
              );
            })}
          </div>
        </main>
      )}
    </div>
  );
}
