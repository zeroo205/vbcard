export function getTodayUTC8() {
  const now = new Date();
  const utc8 = new Date(now.getTime() + 8 * 60 * 60 * 1000);
  return utc8.toISOString().slice(0, 10);
}

export function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
    },
  });
}

export async function getUserCardsMap(db, userId) {
  const { results } = await db
    .prepare(
      "SELECT card_id, COUNT(*) AS count FROM user_cards WHERE user_id = ? GROUP BY card_id"
    )
    .bind(userId)
    .all();

  const map = {};
  for (const row of results || []) {
    map[row.card_id] = Number(row.count);
  }
  return map;
}
