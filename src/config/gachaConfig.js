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
  cards: [
    {
      id: "ssr_001",
      name: "SSR 卡 01",
      rarity: "SSR",
      levelLabel: "SSR 001",
      image: "/cards/ssr_001.jpg",
      eventTag: "",
      active: true,
    },
    {
      id: "sr_001",
      name: "SR 卡 01",
      rarity: "SR",
      levelLabel: "SR 001",
      image: "/cards/sr_001.jpg",
      eventTag: "",
      active: true,
    },
    {
      id: "r_001",
      name: "R 卡 01",
      rarity: "R",
      levelLabel: "R 001",
      image: "/cards/r_001.jpg",
      eventTag: "",
      active: true,
    },
  ],
};
