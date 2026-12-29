import React, { useEffect, useState } from "react";
import {
  BookOpen,
  CheckCircle2,
  ExternalLink,
  LogOut,
  Sparkles,
  UserCheck,
} from "lucide-react";
import { GACHA_CONFIG } from "./config/gachaConfig.js";
import CardFrame from "./components/CardFrame.jsx";

const STORAGE_KEY = "vbcard_auth";

export default function App() {
  const [weiboIdInput, setWeiboIdInput] = useState("");
  const [pinInput, setPinInput] = useState("");
  const [auth, setAuth] = useState(null); // { weibo_id, pin_code }
  const [userState, setUserState] = useState(null); // { weibo_id, checkedInToday, last_checkin_date }
  const [cardsMap, setCardsMap] = useState({}); // { card_id: count }

  const [tab, setTab] = useState("draw"); // "draw" | "album"
  const [confirmedCheckin, setConfirmedCheckin] = useState(false);
  const [drawnCard, setDrawnCard] = useState(null);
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
    setConfirmedCheckin(false);
    setErrorMsg("");
  }

  async function handleDraw() {
    if (!auth || userState?.checkedInToday || !confirmedCheckin) return;
    setErrorMsg("");
    setLoading(true);
    try {
      const res = await fetch("/api/draw", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(auth),
      });
      const data = await res.json();
      if (!res.ok) {
        if (data.checkedInToday) {
          setUserState((prev) => ({ ...prev, checkedInToday: true }));
        }
        throw new Error(data.error || "抽卡失敗");
      }
      setDrawnCard(data.drawnCard);
      setRevealKey((k) => k + 1);
      setUserState(data.user);
      setCardsMap(data.cards || {});
    } catch (err) {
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

  if (initializing) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-950 text-slate-400">
        載入中...
      </div>
    );
  }

  if (!auth || !userState) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center px-4 py-10">
        <div className="w-full max-w-sm rounded-2xl border border-slate-800 bg-slate-900/80 p-6 shadow-2xl backdrop-blur">
          <div className="mb-6 text-center">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-400 to-rose-500 text-slate-950 shadow-lg shadow-amber-500/20">
              <Sparkles className="h-6 w-6" />
            </div>
            <h1 className="text-xl font-bold tracking-tight text-white">
              超話每日簽到抽卡機
            </h1>
            <p className="mt-1 text-xs text-slate-400">
              首次輸入將自動建立帳號，請牢記您的 4 位數 PIN 碼
            </p>
          </div>

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-300">
                微博暱稱 / ID
              </label>
              <input
                type="text"
                required
                value={weiboIdInput}
                onChange={(e) => setWeiboIdInput(e.target.value)}
                placeholder="輸入您的微博 ID"
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-amber-400 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-300">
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
                placeholder="例如：1234"
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm tracking-widest text-white placeholder-slate-500 focus:border-amber-400 focus:outline-none"
              />
            </div>

            {errorMsg ? (
              <p className="rounded-lg bg-rose-500/15 px-3 py-2 text-xs text-rose-300">
                {errorMsg}
              </p>
            ) : null}

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 py-2.5 text-sm font-bold text-slate-950 shadow-lg shadow-amber-500/20 transition hover:brightness-105 disabled:opacity-50"
            >
              {loading ? "驗證中..." : "進入抽卡機"}
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto flex min-h-screen max-w-2xl flex-col px-4 pb-10 pt-5">
      {/* Top User Bar */}
      <header className="mb-5 flex items-center justify-between rounded-2xl border border-slate-800 bg-slate-900/90 px-4 py-3 shadow-lg">
        <div className="flex items-center gap-2.5 overflow-hidden">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-400/15 text-amber-300">
            <UserCheck className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <div className="text-[11px] text-slate-400">微博 ID</div>
            <div className="truncate text-sm font-bold text-white">
              {userState.weibo_id}
            </div>
          </div>
        </div>

        <button
          onClick={handleLogout}
          className="flex shrink-0 items-center gap-1 rounded-lg border border-slate-700 px-2.5 py-1.5 text-xs text-slate-300 transition hover:bg-slate-800"
        >
          <LogOut className="h-3.5 w-3.5" />
          登出
        </button>
      </header>

      {/* Navigation Tabs */}
      <nav className="mb-6 grid grid-cols-2 gap-2 rounded-xl bg-slate-900 p-1 ring-1 ring-slate-800">
        <button
          onClick={() => setTab("draw")}
          className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-sm font-semibold transition ${
            tab === "draw"
              ? "bg-amber-400 text-slate-950 shadow"
              : "text-slate-400 hover:text-white"
          }`}
        >
          <Sparkles className="h-4 w-4" />
          每日簽到抽卡
        </button>
        <button
          onClick={() => setTab("album")}
          className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-sm font-semibold transition ${
            tab === "album"
              ? "bg-amber-400 text-slate-950 shadow"
              : "text-slate-400 hover:text-white"
          }`}
        >
          <BookOpen className="h-4 w-4" />
          我的卡冊 ({collectedUniqueCount}/{totalUniqueCards})
        </button>
      </nav>

      {tab === "draw" ? (
        <main className="flex flex-1 flex-col items-center">
          {/* Check-in & Draw Panel */}
          <div className="w-full rounded-2xl border border-slate-800 bg-slate-900/75 p-5 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-base font-bold text-white">今日超話簽到任務</h2>
              <span className="rounded-full bg-slate-800 px-2.5 py-0.5 text-[11px] text-slate-300">
                UTC+8 每日重置
              </span>
            </div>

            <a
              href={GACHA_CONFIG.supertopicUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="mb-4 flex w-full items-center justify-center gap-2 rounded-xl border border-amber-400/40 bg-amber-400/10 py-3 text-sm font-semibold text-amber-300 transition hover:bg-amber-400/20"
            >
              <ExternalLink className="h-4 w-4" />
              前往超話簽到
            </a>

            {userState.checkedInToday ? (
              <div className="flex items-center justify-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3.5 text-center text-sm font-medium text-emerald-300">
                <CheckCircle2 className="h-5 w-5 shrink-0" />
                今日已完成，明天 00:00 (UTC+8) 再來
              </div>
            ) : (
              <div className="space-y-4">
                <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-slate-800 bg-slate-950/70 px-3.5 py-3 text-sm text-slate-200">
                  <input
                    type="checkbox"
                    checked={confirmedCheckin}
                    onChange={(e) => setConfirmedCheckin(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-600 accent-amber-400"
                  />
                  <span>我確認今日已在超話完成簽到</span>
                </label>

                <button
                  onClick={handleDraw}
                  disabled={!confirmedCheckin || loading}
                  className="w-full rounded-xl bg-gradient-to-r from-amber-400 via-yellow-400 to-orange-500 py-3.5 text-sm font-extrabold text-slate-950 shadow-lg shadow-amber-500/20 transition hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  {loading ? "抽卡中..." : "立即抽卡 (每日 1 次)"}
                </button>
              </div>
            )}

            {errorMsg ? (
              <p className="mt-3 rounded-lg bg-rose-500/15 px-3 py-2 text-xs text-rose-300">
                {errorMsg}
              </p>
            ) : null}
          </div>

          {/* Drawn Card Reveal */}
          {drawnCard ? (
            <div key={revealKey} className="mt-7 flex flex-col items-center">
              <div className="mb-3 text-xs font-semibold tracking-widest text-amber-300 uppercase">
                恭喜獲得
              </div>
              <div className="w-56 card-reveal-anim">
                <CardFrame card={drawnCard} />
              </div>
            </div>
          ) : null}
        </main>
      ) : (
        <main className="flex-1">
          {/* Album Header for Screenshot Flexing */}
          <div className="mb-5 rounded-2xl border border-amber-400/25 bg-gradient-to-br from-slate-900 via-slate-900 to-amber-950/30 p-4 shadow-lg">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-xs text-amber-300/80">超話簽到卡冊</div>
                <div className="text-lg font-extrabold text-white">
                  @{userState.weibo_id}
                </div>
              </div>
              <div className="text-right">
                <div className="text-xs text-slate-400">收集進度</div>
                <div className="text-base font-bold text-amber-300">
                  {collectedUniqueCount} / {totalUniqueCards}{" "}
                  <span className="text-xs font-normal text-slate-400">
                    (共 {totalOwnedCount} 張)
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Mobile-first Card Grid */}
          <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3">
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
