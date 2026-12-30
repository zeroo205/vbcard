import { GACHA_CONFIG } from "../../src/config/gachaConfig.js";
import { getTodayUTC8, getUserCardsMap, jsonResponse } from "./_utils.js";

function rollPackSize() {
  const weights = GACHA_CONFIG.packWeights || { 1: 65, 2: 25, 3: 10 };
  const entries = [1, 2, 3].map((size) => ({
    size,
    weight: Math.max(0, Number(weights[size] ?? 0)),
  }));
  const totalWeight = entries.reduce((sum, item) => sum + item.weight, 0);

  if (totalWeight <= 0) return 1;

  let roll = Math.random() * totalWeight;
  for (const item of entries) {
    roll -= item.weight;
    if (roll <= 0) {
      return item.size;
    }
  }
  return 1;
}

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

    const devWeiboId = String(context.env?.DEV_WEIBO_ID || "").trim();
    const devPinCode = String(context.env?.DEV_PIN_CODE || "").trim();
    const isDevTester = Boolean(
      devWeiboId &&
        devPinCode &&
        weiboId === devWeiboId &&
        pinCode === devPinCode
    );

    const user = await DB.prepare(
      "SELECT id, weibo_id, pin_code, last_checkin_date FROM users WHERE weibo_id = ?"
    )
      .bind(weiboId)
      .first();

    if (!user || user.pin_code !== pinCode) {
      return jsonResponse({ error: "帳號驗證失敗，請重新登入" }, 401);
    }

    const today = getTodayUTC8();
    if (!isDevTester && user.last_checkin_date === today) {
      return jsonResponse(
        {
          error: "今日已完成，明天 00:00 (UTC+8) 再來",
          checkedInToday: true,
          today,
        },
        409
      );
    }

    const requestedDevSize = Number(body?.dev_pack_size);
    const packSize =
      isDevTester && [1, 2, 3].includes(requestedDevSize)
        ? requestedDevSize
        : rollPackSize();

    const drawnCards = [];
    for (let i = 0; i < packSize; i += 1) {
      const card = drawRandomCard();
      if (!card) {
        return jsonResponse({ error: "目前沒有可抽取的卡牌" }, 500);
      }
      drawnCards.push(card);
    }

    const statements = drawnCards.map((card) =>
      DB.prepare("INSERT INTO user_cards (user_id, card_id) VALUES (?, ?)").bind(
        user.id,
        card.id
      )
    );

    if (!isDevTester) {
      statements.push(
        DB.prepare("UPDATE users SET last_checkin_date = ? WHERE id = ?").bind(
          today,
          user.id
        )
      );
    }

    await DB.batch(statements);

    const cards = await getUserCardsMap(DB, user.id);

    return jsonResponse({
      packSize,
      drawnCard: drawnCards[0],
      drawnCards,
      user: {
        id: user.id,
        weibo_id: user.weibo_id,
        last_checkin_date: isDevTester ? user.last_checkin_date : today,
        checkedInToday: isDevTester ? false : true,
        isDev: isDevTester,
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
