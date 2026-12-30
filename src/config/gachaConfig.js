import cardsManifest from "../data/cards.json";

export const GACHA_CONFIG = {
  supertopicUrl: "https://weibo.com/p/1008082bc20024a3c54d7661e727e526d40bb7",
  // 卡包張數機率權重：1 張最高、2 張中等、3 張最少
  packWeights: {
    1: 65,
    2: 25,
    3: 10,
  },
  rarityWeights: {
    SSR: 10,
    SR: 30,
    R: 60,
  },
  cards: cardsManifest,
};
