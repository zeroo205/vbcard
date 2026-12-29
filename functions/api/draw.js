import { GACHA_CONFIG } from "../../src/config/gachaConfig.js";
import { getTodayUTC8, getUserCardsMap, jsonResponse } from "./_utils.js";

function drawRandomCard() {
  const activeCards = GACHA_CONFIG.cards.filter((c) => c.active);
  if (activeCards.length === 0) {
    return null;
  }

  const poolByRarity = {};
  for (const card of activeCards) {
    if (!poolByRarity[card.rarity]) {
      poolByRarity[card.rarity] = [];
    }
    poolByRarity[card.rarity].push(card);
  }

  const availableRarities = Object.keys(poolByRarity);
  const weights = availableRarities.map((rarity) => ({
    rarity,
    weight: Math.max(0, Number(GACHA_CONFIG.rarityWeights[rarity] ?? 0)),
  }));

  const totalWeight = weights.reduce((sum, item) => sum + item.weight, 0);

  let chosenRarity;
  if (totalWeight <= 0) {
    chosenRarity =
      availableRarities[Math.floor(Math.random() * availableRarities.length)];
  } else {
    let roll = Math.random() * totalWeight;
    for (const item of weights) {
      roll -= item.weight;
      if (roll <= 0) {
        chosenRarity = item.rarity;
        break;
      }
    }
    if (!chosenRarity) {
      chosenRarity = weights[weights.length - 1].rarity;
    }
  }

  const rarityCards = poolByRarity[chosenRarity];
  return rarityCards[Math.floor(Math.random() * rarityCards.length)];
}

export async function onRequestPost(context) {
  try {
    const { DB } = context.env;
    const body = await context.request.json();
    const weiboId = String(body?.weibo_id || "").trim();
    const pinCode = String(body?.pin_code || "").trim();

    if (!weiboId || !/^\d{4}$/.test(pinCode)) {
      return jsonResponse({ error: "請先登入有效帳號" }, 400);
    }

    const user = await DB.prepare(
      "SELECT id, weibo_id, pin_code, last_checkin_date FROM users WHERE weibo_id = ?"
    )
      .bind(weiboId)
      .first();

    if (!user || user.pin_code !== pinCode) {
      return jsonResponse({ error: "帳號驗證失敗，請重新登入" }, 401);
    }

    const today = getTodayUTC8();
    if (user.last_checkin_date === today) {
      return jsonResponse(
        {
          error: "今日已完成，明天 00:00 (UTC+8) 再來",
          checkedInToday: true,
          today,
        },
        409
      );
    }

    const drawnCard = drawRandomCard();
    if (!drawnCard) {
      return jsonResponse({ error: "目前沒有可抽取的卡牌" }, 500);
    }

    await DB.batch([
      DB.prepare("INSERT INTO user_cards (user_id, card_id) VALUES (?, ?)").bind(
        user.id,
        drawnCard.id
      ),
      DB.prepare(
        "UPDATE users SET last_checkin_date = ? WHERE id = ?"
      ).bind(today, user.id),
    ]);

    const cards = await getUserCardsMap(DB, user.id);

    return jsonResponse({
      drawnCard,
      user: {
        id: user.id,
        weibo_id: user.weibo_id,
        last_checkin_date: today,
        checkedInToday: true,
      },
      cards,
      today,
    });
  } catch (err) {
    return jsonResponse(
      { error: "抽卡失敗，請稍後再試", detail: err?.message },
      500
    );
  }
}
