# 南海爭霸長期開發規則

## 任務持續性

- 這是持續中的完整改善專案；除非使用者明確取消或縮小範圍，不得把最近一個 bug 當成整個任務，也不得因對話摘要或換 session 重設目標。
- 每次開始先讀 `docs/game-quality-improvement-plan.md` 最上方的「長期專案接手 checkpoint」，再核對 `git status`、目前 branch／HEAD、`origin/main`、Pages 最新部署 SHA 與最近完整驗收結果。checkpoint 是續接索引，Git 與原始 CI／部署紀錄是證據來源。
- 先從唯一改善計畫找最高優先、可實作的下一項，讀相關程式和既有差異後繼續開發。只問進度、抱怨時間或表示擔心遺忘，都不代表暫停專案。
- 一次只維護 `docs/game-quality-improvement-plan.md` 這份 repo 權威 backlog；每個項目明確標示候選／未發布／待驗收／已驗收，實作或診斷不能標成通過。收工更新最新 SHA、未提交路徑、目前階段和唯一下一個具體改動。

## 開發與交付門禁

- 完整目標是收斂改善計畫內所有已知功能與缺陷，形成單一 release candidate，發布 GitHub Pages `main`，再對該部署的 exact SHA 做統一驗收。不可把舊部署、部分 smoke 或單項修正稱為整體完成。
- 開發期間不執行 tests、E2E、平衡矩陣、smoke 或驗收 build。所有已知實作和靜態 review 收斂後，才提交／發布；production build 僅作 Pages 發布前置。發布成功後才執行 exact-SHA 統一驗收；失敗即回開發階段，修正、再發布、再驗收。
- 使用者詢問進度、時間或提醒長期性時，回答要引用目前 checkpoint 的實際狀態，並在沒有明確暫停指示時，接著做下一個可執行的工程項目，不以計畫／狀態文字代替開發。

## 開始作業

先讀 `docs/game-quality-improvement-plan.md`；遵循 `browser-rts-game-dev` skill 與其中記錄的架構約束。每次完成工作或重大狀態變更，同步更新 SharedBrain `_Project_State.md` 和 `_AI_Brain_History.md`。
