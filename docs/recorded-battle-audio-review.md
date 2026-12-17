# 戰鬥錄音素材檢視

日期：2026-12-17

## 已核對的候選素材

OpenGameArt「Battle at sea」作者 Thimras 將整組音效標示為 CC0，描述包含帆船炮火、海面落彈、船體中彈、木材碎裂與沉船；頁面也把單檔分別列為 CC0。

| 素材 | 用途候選 | 格式／長度 | 狀態 |
|---|---|---|---|
| `cannon_fire_1.ogg` | 戰艦、武裝帆船與魚雷艇開火 | Vorbis、48 kHz、約 3.58 秒、約 180 KB | 已整合於 `feat/naval-recorded-sfx`，瀏覽器載入回歸通過；真人聽感待驗收 |
| `cannon_hit_ship_short.ogg` | 船艦命中海上單位 | Vorbis、48 kHz、約 3.40 秒、約 241 KB | 已整合於 `feat/naval-recorded-sfx`，只對海上目標播放；真人聽感待驗收 |

來源頁面：[OpenGameArt — Battle at sea](https://opengameart.org/content/battle-at-sea)。授權頁列出 CC0；來源及授權也記錄在 `src/assets/audio/sfx/SOURCES.md`。素材已放入分支並打包至瀏覽器資產。

## 整合方式與驗收

- 炮火全艦隊節流為每 1.45 秒最多一次，船艦對海上單位命中音效每 1.15 秒最多一次，避免多艘船交火時音效連續堆疊。攻擊陸上建築仍用原有合成爆炸聲。
- 命中事件帶受擊目標的領域標記，音效只在目標為海上單位時播放艦體撞擊錄音；測試覆蓋海上與陸上目標。
- `npm run build`、`node --test tests/audio.test.mjs`、目標領域模擬回歸及 Chrome V2 E2E 通過；E2E 確認兩個 Ogg 資產由遊戲本站載入成功。完整測試套件尚未執行。
- 使用本機瀏覽器解碼，不改變 WebRTC DataChannel 玩家直連與房主瀏覽器模擬架構。

## 目前限制

整合已完成，但尚未做真人聽感／混音驗收；來源長度與頁面文字不足以證明音色適合所有玩家。此前嘗試的音訊檢視工具無法感知音訊內容。需在一般與高密度海戰中確認音量、辨識度及重疊感後，才算完成聲音品質驗收。
