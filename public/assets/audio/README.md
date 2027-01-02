# 自訂音檔資料夾（BGM & SFX）

你隨時可以用自己嘅音檔覆蓋預設合成聲音。只需要將檔案命名如下放入本資料夾即可（支援 `.mp3` / `.wav` / `.ogg` / `.m4a`；如使用其他副檔名，請同步更新 `src/config/audioConfig.js`）：

- `bgm.mp3` — 背景音樂（低音量循環播放）
- `login.mp3` — 點擊登入音效
- `checkin.mp3` — 點擊確認簽到音效
- `draw.mp3` — 點擊立即抽卡音效
- `pack-select.mp3` — 選中卡包音效
- `pack-tear.mp3` — 撕開卡包音效
- `card-flip.mp3` — 翻開小卡音效
- `card-swipe.mp3` — 左右撥卡切換音效
- `ssr-reveal.mp3` — 抽出 SSR 驚喜音效

> 如果某個檔案不存在，系統會自動沿用 Web Audio API 內建預設合成聲，唔會報錯。
