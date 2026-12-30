import { getTodayUTC8, getUserCardsMap, jsonResponse } from "./_utils.js";

export async function onRequestPost(context) {
  try {
    const { DB } = context.env;
    const body = await context.request.json();
    const weiboId = String(body?.weibo_id || "").trim();
    const pinCode = String(body?.pin_code || "").trim();

    if (!weiboId) {
      return jsonResponse({ error: "請輸入微博 ID" }, 400);
    }
    if (!/^\d{4}$/.test(pinCode)) {
      return jsonResponse({ error: "PIN 碼必須為 4 位數字" }, 400);
    }

    let user = await DB.prepare(
      "SELECT id, weibo_id, pin_code, last_checkin_date FROM users WHERE weibo_id = ?"
    )
      .bind(weiboId)
      .first();

    let isNewUser = false;

    if (!user) {
      const insertResult = await DB.prepare(
        "INSERT INTO users (weibo_id, pin_code) VALUES (?, ?)"
      )
        .bind(weiboId, pinCode)
        .run();

      const newId = insertResult.meta?.last_row_id;
      user = {
        id: newId,
        weibo_id: weiboId,
        pin_code: pinCode,
        last_checkin_date: null,
      };
      isNewUser = true;
    } else if (user.pin_code !== pinCode) {
      return jsonResponse({ error: "PIN 碼錯誤，請重新確認" }, 401);
    }

    const today = getTodayUTC8();
    const cards = await getUserCardsMap(DB, user.id);
    const devWeiboId = String(context.env?.DEV_WEIBO_ID || "").trim();
    const devPinCode = String(context.env?.DEV_PIN_CODE || "").trim();
    const isDev = Boolean(
      devWeiboId &&
        devPinCode &&
        weiboId === devWeiboId &&
        pinCode === devPinCode
    );

    return jsonResponse({
      user: {
        id: user.id,
        weibo_id: user.weibo_id,
        last_checkin_date: user.last_checkin_date,
        checkedInToday: isDev ? false : user.last_checkin_date === today,
        isDev,
      },
      cards,
      isNewUser,
      today,
    });
  } catch (err) {
    return jsonResponse(
      { error: "伺服器錯誤，請稍後再試", detail: err?.message },
      500
    );
  }
}
