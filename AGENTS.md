# 南海爭霸長期開發規則

## 任務持續性

- 這是持續中的完整改善專案；除非使用者明確取消或縮小範圍，不得把最近一個 bug 當成整個任務，也不得因對話摘要或換 session 重設目標。
- 每次開始先讀 `docs/game-quality-improvement-plan.md` 最前面的「本輪接手卡」，再核對 `git status`、目前 branch／HEAD、`origin/main`、Pages 最新部署 SHA 與最近完整驗收結果。把接手卡當唯一續工入口；聊天記憶、摘要和後面歷史條目都不能取代它。接手卡必須記「查證時間、exact-SHA run、失敗項目」；唯一下一步若不在最新失敗項目內，視為過期，先依 Git／CI 證據改卡，禁止照舊動工。
- 先執行接手卡寫明的唯一下一個工程動作，讀相關程式和既有差異後繼續開發。只問進度、抱怨時間或表示擔心遺忘，都不代表暫停專案。
- 一次只維護 `docs/game-quality-improvement-plan.md` 這份 repo 權威 backlog；每個項目明確標示候選／未發布／待驗收／已驗收，實作或診斷不能標成通過。收工更新最新 SHA、未提交路徑、目前階段和唯一下一個具體改動；下一步必須指到檔案／函式／問題，不可只寫「繼續最高優先級」或「再研究」。
- 長專案每完成一個切片就先更新接手卡，再做下一切片。接手卡若沒有具體下一步，先從 Git 差異與最高優先未完成項選定一件並寫入，不靠重讀整份長計畫恢復脈絡。

## 開發與交付門禁

- 完整目標是收斂改善計畫內所有已知功能與缺陷，形成單一 release candidate，發布 GitHub Pages `main`，再對該部署的 exact SHA 做統一驗收。不可把舊部署、部分 smoke 或單項修正稱為整體完成。
- 開發期間不執行 tests、E2E、平衡矩陣、smoke 或驗收 build。所有已知實作和靜態 review 收斂後，才提交／發布；production build 僅作 Pages 發布前置。發布成功後才執行 exact-SHA 統一驗收；失敗即回開發階段，修正、再發布、再驗收。
- 使用者詢問進度、時間或提醒長期性時，回答要引用目前 checkpoint 的實際狀態，並在沒有明確暫停指示時，接著做下一個可執行的工程項目，不以計畫／狀態文字代替開發。

## 開始作業

先讀 `docs/game-quality-improvement-plan.md`；遵循 `browser-rts-game-dev` skill 與其中記錄的架構約束。每次完成工作或重大狀態變更，同步更新 SharedBrain `_Project_State.md` 和 `_AI_Brain_History.md`。
