import React, { useCallback, useEffect, useState } from "react";
import CardFrame from "./CardFrame.jsx";

export default function CardLightbox({ card, count = 0, isNew = false, onClose }) {
  const cardKey = card?.id ?? card?.image ?? null;
  const [orientationState, setOrientationState] = useState({
    cardKey: null,
    isLandscape: false,
  });

  const isLandscape =
    cardKey !== null &&
    orientationState.cardKey === cardKey &&
    orientationState.isLandscape;

  const handleOrientationChange = useCallback(
    (isLand) => {
      if (cardKey === null) return;
      const nextIsLand = Boolean(isLand);
      setOrientationState((prev) =>
        prev.cardKey === cardKey && prev.isLandscape === nextIsLand
          ? prev
          : { cardKey, isLandscape: nextIsLand }
      );
    },
    [cardKey]
  );

  useEffect(() => {
    if (!card) return;
    function onKeyDown(e) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [card, onClose]);

  if (!card) return null;

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex cursor-pointer items-center justify-center bg-black/80 p-4 backdrop-blur-md"
    >
      <div
        className={`relative flex w-full flex-col items-center rounded-2xl border border-white/15 bg-[#120d26]/95 p-4 shadow-[0_24px_60px_rgba(0,0,0,0.75)] transition-all sm:p-5 ${isLandscape ? "max-w-lg" : "max-w-sm"
          }`}
      >
        {/* 高清大圖：自動貼合橫圖或直圖原比例，再點擊一次卡面即可關閉並返回集卡本 */}
        <div className={isLandscape ? "w-full" : "w-64 sm:w-72"}>
          <CardFrame
            card={card}
            count={count}
            isNew={isNew}
            locked={count === 0}
            variant="full"
            adaptiveAspect
            onOrientationChange={handleOrientationChange}
            onClick={(e) => {
              e?.stopPropagation?.();
              onClose();
            }}
          />
        </div>

        <div className="mt-4 w-full text-center">
          {card.eventTag ? (
            <div className="mb-2 inline-flex items-center rounded-full border border-white/15 bg-white/10 px-3 py-0.5 text-xs font-extrabold text-pink-200">
              <span>{card.eventTag}</span>
            </div>
          ) : null}
          <h3 className="text-base font-black text-white">{card.name}</h3>
          <p className="mt-1 text-xs text-slate-300">
            {count > 0 ? `目前擁有 ${count} 張` : "尚未解鎖此小卡"}
          </p>
        </div>
      </div>
    </div>
  );
}
