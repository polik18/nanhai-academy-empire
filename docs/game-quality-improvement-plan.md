# 南海爭霸改善計畫｜整合主計畫與唯一續工入口

更新：2027-01-02。這一節是目前唯一有效的排序、狀態與交付流程；下方日期紀錄保留研究證據，不再各自代表另一條主線。所有狀態以本 repo、GitHub Actions 與 Pages 的精確 SHA 為準。

## 本輪接手卡
- 查證時間：2027-01-02 08:33 UTC。`main`／`origin/main`／Pages 都是 `eb5f61eec723bad8885eea737c0ae70c035a6fc6`；發布 run `53261730538` 成功，公開 HTML 載入 JS `index-B0Q74CPG.js`、CSS `index-D60Ao42O.css`。
- exact-SHA 統一驗收 `53261838813` 仍在執行；npm/service、公開 Pages smoke、Signal Worker、雙端 P2P、snapshot/resync/soak、房間控制、邀請洽談和 AI 局中公開邀請共 17 個 gate 已通過，當前在第 18 項勢力平衡矩陣；核能進程、8 席 Authority、兩個 Cloudflare Worker 和最終 enforce gate 尚未開始。此 SHA 的矩陣尚無結果。
- 真實跨網測試：正常網路的 local host + GitHub runner guest run `53271986453` 成功，檢出雙端 srflx candidate pair 和實際 DataChannel gameplay bytes。UDP 封鎖 guest run `53272157397` 失敗於測試腳本舊文案 matcher；遠端 UI 有明確顯示直連重試用盡、沒有 TURN、封鎖 UDP/NAT 可能無法連線。這是 matcher 不一致證據，尚不是遊戲連線缺陷證據。
- 本機待提交路徑：`tests/cross-network-p2p-guest.mjs` 的 UDP 封鎖錯誤文案 matcher，以及本計畫 checkpoint；matcher 已按目前 UI 文案收斂，尚未執行／發布。`docs/.backups/` 是無關未追蹤資料，排除。當前驗收 run 仍綁定舊 SHA，不會覆蓋此修改。
- 唯一下一步：檢查並提交此 matcher 修正與本 checkpoint，推送 `main` 發布新 SHA；發布成功後先重跑 UDP-blocked 跨網案例，再以新部署 SHA 跑統一驗收。舊 run `53261838813` 保持原 SHA；只有新 SHA 驗收已啟動後才處理舊 run。

## 目前階段
- **整合驗收進行中；跨網測試 matcher 修正待發布。** 本機和 GitHub 的唯一候選仍是 `eb5f61e`；當前統一驗收只證明它自己的 gate，不涵蓋工作樹中的 matcher 修正。任何正式驗收失敗回到實作，修正後發布新 SHA 再驗收。

## 最新公開版回報（2027-01-02）
- Pages 最新成功部署為 `eb5f61eec723bad8885eea737c0ae70c035a6fc6`（deploy run `53261730538`）；公開 HTML 回報 JS `index-B0Q74CPG.js`／CSS `index-D60Ao42O.css`。exact-SHA validation `53261838813` 仍在勢力矩陣；舊 run `53260755074` 已取消，不算驗收結果。整體未完成。
- `7945aa5` 將 10 seeds × 18 場的獨立 balance matches 分散至最多 4 個 Node worker，依穩定 `order` 還原結果順序；seeds、match roster、模擬規則與 bootstrap CI 計算保持相同。候選程式碼已部署，尚無 balance matrix 通過證據。不能把尚未完成的 `npm test` step 記為通過。
- 已在 replacement deploy 與 exact-SHA validation 啟動後取消四筆舊 SHA 驗收：`53242784201`、`53242674455`、`53237238944`、`53230833599`。原 `3391c83` run `53258105965` 已取消；只以當前 `7945aa5` run 作最新候選證據，不混用舊 SHA 結果。`docs/.backups/` 保持排除。
- 公開邀請洽談新回報已有 `7945aa5` 部署後 E2E 歷史案例，但未取得使用者實機角色／視窗／關閉操作細節；自動化 `.tap()` 通過不等於真實手機觸控驗收，不能宣稱實機問題已確證修復。
- P0 0-2～0-4 source recheck：`FACTIONS` 是勢力數值來源，`scripts/update-faction-balance-docs.mjs` 生成 README／平衡報告；首頁地圖與多人／進階選項使用 `<details>` 摺疊；`era-time-hud` 已移到頂部，地圖提示在開戰 10 秒後收起，手機選取血條最小 5px、命令說明 11px。程式路徑存在但沒有作 runtime／390×844 驗收證據；先列為已實作未驗證，不因靜態存在就關閉 P0 gate。

## 本輪接手卡
- 查證時間：2027-01-02（本輪續工）。工作樹 `main` 最新候選 commit `35fa1ef`（main ahead 32，base Pages SHA `290497515e03f89b019c78fb12110c9f8ab42568`）；新增艦載機成功返艦不產生 `deathUnitId` 殘骸特效的 regression draft，尚未執行；`docs/.backups/` 保留不加入。exact-SHA validation `53242784201` 對舊 Pages SHA 的 1–17 步通過，仍在 faction balance matrix；核能、8 席 Authority 與兩個 Worker gate 尚未跑，整體未完成。洽談視窗再次回報：公開版關閉目標仍 34×34px；44×44px touch 候選未發布，裝置／關閉入口未明，不能宣稱已修。本機候選新增 Escape 關閉加入前洽談，沿用同一結束、離開與作廢延遲訊號流程；手機 touch 與 Escape 回歸草稿未執行。P2P handoff source audit 確認 host 每 900ms 向單一 successor 傳 `game.checkpoint()` 全狀態；改用 `checkpointFor(successorTeam)` 會刪掉霧中敵軍、資源與移動狀態，無法讓 successor 接續完整權威模擬，不能當作安全修補。要保證私有戰場狀態又能房主離線續局，需採 Authority 作公開權威或另設明確可接受的信任政策；目前未獲拓撲切換授權，維持 P2P 預設與風險說明。唯一下一步：續做不依賴拓撲變更的 P0 多人可靠性缺口；洽談候選併入整合 RC，部署後對精確 SHA 統一驗收。
- 查證時間：2027-01-02（本輪收工）。本機 `main` 有一筆未推送 RC commit（ahead 1），只含公開邀請洽談關閉觸控目標 44×44px、四個手機洽談關閉動作改用 `.tap()`，以及本計畫紀錄；沒有執行測試／build，也沒有推送。舊 Pages SHA `290497515e03f89b019c78fb12110c9f8ab42568` 的 run `53242784201` 仍在勢力平衡矩陣，其洽談 E2E 只驗證滑鼠 click；完整 exact-SHA run 尚未結束。`docs/.backups/` 不加入。唯一下一步：查看使用者回覆的失效操作（如無回覆，保留未解標記），並續做改善計畫未完的 P0 實作；整體開發收斂後將本機 RC commit 一併發布，再對新部署 SHA 跑 touch 與全套驗收。
- 查證時間：2027-01-02（本輪）。使用者在 `290497515e03f89b019c78fb12110c9f8ab42568` Pages 上再次回報「公開邀請洽談的視窗不會消失」。公開 HTML 目前指向 `assets/index-OBS7NtRp.js`／`assets/index-D0dznFZt.css`，部署成功 run `53242715880`；exact-SHA 統一驗收 `53242784201` 仍在勢力平衡矩陣，洽談 E2E step 已成功。程式內 pre-join ×、離開、接受後一般聊天室 × 都有收起流程；`tests/v2-e2e.mjs` 以模擬 network callback 覆蓋訪客／房主 × 及延遲訊號，但手機案例先前用滑鼠式 `.click()`，未模擬觸控。候選將洽談 × 擴大為 44×44px 觸控目標並加 `touch-action: manipulation`；訪客／房主 ×、離開／結束案例改用 Playwright `.tap()`，皆未執行驗證。`tests/v2-network-e2e.mjs` 的加入後聊天室關閉仍是另外路徑。source review 尚未找到新的確定 runtime 漏路徑，Worker 也沒有自動重連重送洽談。尚未驗證這個實機回報；待下一 RC 發布後，以 exact SHA 跑 touch 關閉測例，再釐清視窗是加入前洽談還是加入後聊天室及哪個操作失效。工作樹僅 `docs/.backups/` 無關未追蹤資料，保持不加入。
- 查證時間：2027-01-02 03:33 UTC；遠端 `main` 已推送 `489727f3ea7a4e76c60fc45650aae0ac51d40d12`，Pages publish run `53242551096` 正在執行；公開資產仍待該 run 部署後回讀確認。此 SHA 含聊天室狀態集中化、連線聊天室 close E2E 及巨神兵 matte cleanup。舊 Pages SHA `61d11f8` 的 exact validation `53237238944` 已通過 unit/service、Pages smoke、Signal Worker join、雙端 P2P、snapshot resync／soak、V2 room controls、公開邀請洽談 E2E 與 AI 中途公開邀請 E2E，仍在勢力平衡矩陣；更舊 `b9d3342` run `53230833599` 亦仍在勢力矩陣，不作為新 SHA 證據。`docs/.backups/` 為無關未追蹤資料，保持未加入。
- 洽談視窗最新追查：使用者在 `61d11f8` Pages 再次回報「公開邀請洽談的視窗不會消失」。`489727f` 已把 `95b8036` connected-room E2E 草稿與 `653c18b` `setRoomChatOpen()` 一起推送；新 SHA 尚未部署／驗收。E2E 以實際多人訊息通知路徑點擊 ×，驗證收起後 incoming message 不重開，以及從通知重開再點 × 可收起。統一函式涵蓋取消入房、房間重置、×、toggle 與公開邀請自動展開，設定 class/native `hidden`、`inert`、`aria-hidden` 和 launcher 狀態。source/diff review 已完成；新 SHA 的 E2E 未執行。此為狀態一致性硬化，尚未證明能重現／消除使用者所見缺陷；仍待確認加入前或加入後路徑。
- 巨神兵 matte cleanup 於 `489727f` 隨整合候選推送，外緣連通紅色清除限定五像素帶，新增相連紅色細節與近邊青銅保留斷言。source/diff review 完成，尚未由新 SHA 測試或遊戲尺度實際圖像驗收。
- 唯一下一步：等待 `53242551096` 發布完成，回讀 Pages HTML 與 JS/CSS 確認 SHA；新部署成功後追蹤精確 `489727f` post-deploy validation，不把舊 SHA 矩陣結果當成新證據。若部署或驗收失敗，讀完整 log，修正、重新發布並驗收新 SHA。`docs/.backups/` 不加入提交。
- 推送狀態：`489727f` 已是 origin/main；目前只有 `docs/.backups/` 未追蹤且排除在外。Pages 部署與新 SHA 驗收仍進行中。

## 目前基準
- **目前 Git／Pages（2027-01-02）**：origin/main 已推送 `489727f`，Pages deploy run `53242551096` 進行中，尚待公開 bundle SHA 回讀；前一公開版 `61d11f8` deploy `53237164945` 成功，該 SHA 的 `53237238944` 仍在勢力矩陣；舊版 `b9d3342` run `53230833599` 也仍在勢力矩陣，不可混用結果。`docs/.backups/` 不得提交。
- **公開邀請洽談視窗（2027-01-02）**：前一個 pre-join 修正已在 `b9d3342` 發布；這次重報對應另一條加入後路徑：接受公開邀請會打開一般聊天室並把標題改為「公開邀請洽談」。source review 發現該聊天室關閉只移除 `.hidden` class，沒有設定原生 `hidden`／`inert`／`aria-hidden`；修正於 `61d11f8` 發布，公開 bundle 確認初始 hidden/inert 標記存在；全程 E2E 尚待該 SHA 統一驗收。此前 pre-join 的 `endPreJoinLocal()` 無條件收起及 race E2E 已存在。
- **公開邀請洽談再次回報未消失（2027-01-02）**：最新 Pages `61d11f8` 的公開 bundle 有加入前與加入後兩個 close 控制；加入後 E2E 已點擊 `#chat-close` 並驗證 `hidden/inert/aria-hidden`，加入前 E2E 已覆蓋訪客與房主點擊 × 及延遲事件。新回報目前未能對應到已覆蓋的具體路徑；先區分視窗、角色、操作（×／離開／接受後）與視窗狀態，再追查遊戲中是否有重開事件或裝置呈現差異。不可宣稱這次重現已修好。
- **AI 民居施工者保留與緊急機場路線清理（2027-01-02）**：`53228226341` 顯示 #212 已通過；#566 失敗的既有斷言只統計初始 `slice(0,3)` 工人，但 `aiBuildBuilding()` 可以從全隊候選挑選保留者，故測量範圍不足以證明實際工地只有一名工人。候選改驗該工地的全隊 builder count，並輸出 house 狀態、原三名工人及全隊 worker 的 building／harvest／target 欄位；若正確全隊測量仍失敗，再依快照修 runtime。尚未驗證。
- **公開多人連線／接手（2027-01-02）**：`06673af` 已發布較清楚的 Pages signaling 錯誤文案、房間建立前 socket close 清理，以及 Worker 斷線接手 ticket grace 倒數 UI；仍未通過 exact-SHA unit／service／多端 E2E，P2P 仍是公開預設且沒有 TURN relay。
- **本輪核能與 CI 候選（2027-01-02）**：`06673af` 同時發布核攔截預測／實戰共用建物致死圈、已綁定攔截 reservation 續租、自由預備隊編入已承諾編隊、施工／A*／焦土／快照與對應測例契約修正；#482 目前只補失敗診斷。全部尚未由新 SHA 驗收。驗收流程按 post-deploy workflow 順序等待：先 npm test，再 Pages／多端 E2E、平衡與核能矩陣；任何失敗都需讀完整日誌、修正、推新 SHA 再驗。
- **投彈前攔截射擊候選（2027-01-02）**：#461 的精確 runtime 缺口是 AI 已派出守點截擊機追蹤尚未越過投彈線的 B-2，但預測器與實際攻擊都以 `guardPoint` 為由延後開火至 countdown；這會浪費整段 ingress 預警時間。現兩處已同步允許對已承諾核航線開火，仍保留預測／實戰共用的己方建築致死圈 hold-fire 判定。#470 另定位為 reservation 續租重複套用初次守點範圍；#474 是自由預備隊不能補入已承諾編隊，兩項候選皆未驗證。另 #480 exact failure 是測例先把截擊機放在射程邊緣 240，下一 tick B-2 前進後距離變 252.2；fixture 現留 225 單位距離，確保檢查的是投射物預判而非失效射程前提。
- **守點 reservation 續租候選（2027-01-02）**：#470 的 source gap 是 `interceptorCanCoverPost()` 對已綁定 B-2 的 reservation 每次 revalidation 仍套初次分派的守點範圍，轟炸機飛出守點 envelope 後便釋放仍有效的攔截任務。現讓只綁定同一 B-2 的既有 reservation 越過守點範圍續租；新的指派仍受原守點區域限制。未驗證。#481 與 #480 是測例在 240 單位射程邊界未留 B-2 一 tick 前飛餘裕，fixture 現內縮到 225，避免先以過期射程狀態中止安全距離斷言。
- **雙 B-2 編隊分配候選（2027-01-02）**：#474 首波六機分配失敗的 source gap 是已承諾編隊只允許與同一守點共址的後續攔截機加入；沒有 guardPoint 的自由預備隊會被錯誤當成跨守點支援而拒絕，即使該 B-2 尚未滿六機。現讓未設守點的自由預備隊可以補入已承諾編隊；仍限制有守點的攔截機只支援同一守點。失敗診斷現包含每機 reservation、位置、轟炸機航線與 reachability 拒絕原因；候選未驗證。
- **核能 AI 長局防空候選（2027-01-02）**：#500 原始失敗精確指出群島地圖一架補回截擊機停在守點半徑 86.8（設計環半徑 207），沒有 target／返航／攔截任務。現行候選在無目標守點分支偵測「落在設計環內側」後，建立持續的徑向外移航點，再接回盤旋；另有內圈替補攔截機須取得設計環航點的回歸草稿。這針對可觀察到的卡位狀態，尚未執行驗證。#500 長局仍需確認整體核能鏈與補兵結果。
- **#482 首波攔截失敗證據補強（候選、未驗證）**：回讀 exact-SHA run `53201082830` 原始失敗區塊，確認只報「first post should commit one interceptor group」，沒有留下當時 B-2 是否帶彈／有 strike order／被判到防守隊伍，或攔截機為何在 reachability gate 被拒。派工 source review 已走過 `aiRespondToNuclearWarning()` 的既有 reservation 重驗、普通 targetId 接續、自由機分配和 group-capacity gate；另外確認普通 auto-acquisition 在 unit loop 中排除已接受 strike order、尚未倒數的 B-2，nuclear response 則在 unit loop 後執行，暫未找到兩者交錯造成漏派的證據；預測與實戰的單位射擊距離同為 `attackRange`，攔截冷卻倍率也同為 0.7，這兩個 gate 目前相符。候選 `tests/v2.test.mjs` 的 failure snapshot 現補 B-2 威脅資格、目標隊伍、航線／燃料、warning team、截擊機冷卻與逐機 reachability；不改防守規則。未執行驗證。**續工排序**：P0 房間接手併發仍須在最終 exact-SHA E2E 驗收，不因 source review 當成完成。
- **本輪 #209／#500／施工／#535／#542／#552／#604／#609／#626／#635／#643／#668／#288／#390 CI 續查（2027-01-02）**：#552 source review 顯示舊末態只有「未在 840 秒觀察窗看到海軍射擊」，不能證明命中邏輯錯誤；#604 已定位為住房工人保留邏輯會在只有一名候選時扣住唯一工人，令已登陸工人無法建外島前哨。現只在至少兩名施工候選時保留，並只從主城所在島的住房可施工工人中挑選，避免把外島工人誤當住房保留者；既有 #604 單工人案例涵蓋唯一工人不可被扣住。#609 的 exact failure 是失船後 55 木、500 食物時，工人恢復先花掉 45 食物，讓之後 500 食物的木材交易失效；若金屬交易因缺少機場預算受擋，經濟就卡住。現將緊急運輸船木材交易移到 `aiTurn()` 開始處，在建築或訓練花費前執行，仍保留機場資源檢查；既有 #609 案例涵蓋此資源序列，未驗證。#626 的精確失敗是在穩定場建完後沒有進度；與 #510/#512/#513 同為 `move(gap=4)` 提早抵達超出施工半徑的幾何缺陷，工作點已由 radius+30 收至 radius+25，未驗證。#635 明確證明 current checkpoint 接受正確雜湊下的未註冊頂層欄位；現加入 current schema registry key-set 拒收，舊 checkpoint 版本遷移路徑維持原本分版規則，未驗證。#643 的根因是死亡 B-2 仍被 `isVisible()` 當成友方視野來源，讓核爆點建築 tombstone 無法對攻擊席隱藏；現視野只由存活單位提供，測例先確認遠端目標在霧中再走真實 B-2 擊落／核爆路徑。#668 的 replay 已先斷言 `replayVerified===true`，所以末態 `stateHash()` 必須等於來源；舊測例卻要求不相等，現修正為相等。#288 將一般步兵放入焦土後仍要求血量完全不變，但模擬會把這類地面兵變成失控變種；此測例改用免疫變種的巨神兵來單獨驗證神父不會走進焦土、仍能治療區外步兵。#390 的 exact failure 來自測例仍要求重同步 pending 欄位不含房號，但目前程式已按 `code+roundId` 防止舊房／舊局請求串入；工作樹測例已對齊欄位並改用 callback 區塊界線檢查傳輸失敗會進中央佇列。以上候選均未驗證。#482 的舊失敗只留下「第一組未形成六機編隊」，缺少攔截機位置、預約及可達性拒絕理由；現補進候選測例失敗診斷，尚未執行。source review 尚無法證明問題位於分組抽調或時間窗，不改弱防線。**P0 洽談房號契約 source audit 已完成**：Node Signal、Node Authority、Signal Worker、Authority Worker 的 start／left producer 都帶 `code`；client 三條接收路徑保留該欄位，main 以目前 `network.code` 配對。測例草稿以 `code+visitorId` 等待 start／left。P2P Worker `peer-left` 實際由專用 handler 處理：先比對目前 sessionId；相同 session 且 RTC channel 仍開啟時先做 3 秒 presence probe，只有探測失敗才關閉 peer 並通知 main；重複 close 再由 session tombstone 去重。因此本次沒有增加 network runtime 改動。未執行測試／E2E／build；開發收斂前不做驗收。P0 斷線接手 source review 確認 Worker 與 client 都使用 20 秒；真人重連會清除該席 disconnectedAt 與所有票券；簽發票券綁定 disconnectedAt，消耗時重新比對時間戳並檢查席位未佔用，重連／再次斷線會令舊票失效。Public Signal Worker 舊 session close 只有在同席沒有其他 guest 時才寫新的離線時間；Node／Authority 沒有這條公開 P2P 票券流程。發現本機 AI 20 秒 timer 可能早於 Worker 的 ticket grace 結束，候選現由 Worker 回傳 `retryAfterMs`；UI 暫停建立按鈕至該期限，清楚提示保護剩餘時間，既有 Worker E2E 目前只斷言保護期內拒發；待統一測試階段再補 deadline assertion 並驗證。此候選未驗證。本輪 #209 source recheck：`aiTurn()` 於時代三無存活機場時先走緊急建場；缺完工機場會納入採集者／普通移動工人與低優先工地 builder，場址逐一經同島、間距、work-point、正式 validator；新工地最多三名有效工人，既有失效工地退款後重搜，180 tick 路線停滯也有 recovery。`tests/hard-ai-expansion.test.mjs` 的 501 秒情境保存經濟短缺與交易、每次建場的 precheck／候選拒絕理由及座標、existing roster、工人路徑和每 5 秒施工進度，足以區分經濟、無工人、無合法點、未抵達與未施工。沒有新 source 證據支持改 AI 門檻或資源數值；#209 仍只能標為 diagnostic-ready，exact-SHA runtime 尚未證明通過。**唯一下一步**：續查 #460／#461 多波核防失敗，靜態對照最新 forecast 與 live phase，僅修可證明的差異，並保留 runtime diagnostics 到最終發布後驗收。
- **唯一下一步**：收集 `8f377d5b` run `53223813359` 與 `b590cd8f` run `53224496533` 的 exact-SHA 終態／failure log；確認已修測例後，對仍失敗的核防、AI 長局和施工案例做 source review，再發布下一候選。單元／服務通過後才進洽談 E2E 與其餘統一驗收；`docs/.backups/` 不得加入 commit。
- 本機候選包含 Authority／檢舉儲存測試 adapter、Authority terminal/resync／death-cache source assertion 更新、兩種 Authority 路徑 producerId 錯誤訊息修正、核能科技 facility fixture、matte 邊界候選、巨神兵逃生及陸上失效 A* 路線修正；`docs/.backups/` 是不相關未追蹤備份，不得加入 commit。模擬候選目前未跑測試或 build。
- **Authority 儲存測試模型候選（未執行）**：exact-SHA run `53196810816` 的 authority storage 案例在 `MemoryStorage.transaction().put(key, value)` 失敗；Cloudflare Durable Object transaction API 支援 key/value 與 entries object 兩種形式，而測試 adapter 只模擬 object 形式。現在 adapter 補齊 key/value 形式及輸入檢查，未跑測試或 build；這是測試替身修正，不代表 Authority persistence runtime 已驗收。
- **檢舉儲存 transaction adapter 候選（未執行）**：`53201082830` 的 #285 明確以 `storage.transaction is not a function` 失敗；`storePreJoinReport()` 使用 production transaction API，測試記憶體儲存只提供直接 `put/list`。現補交易暫存、成功提交與 callback 拋錯時不提交的語意，並支援 key/value 和 entries 寫入。未跑測試／build；此修正只讓測試替身對齊 Worker storage contract，不代表檢舉保存 runtime 已驗收。
- **核能分支科技 facility 交叉斷言候選（未執行）**：exact-SHA #371 的 `upgrade-requirements` 測例仍期待巨神兵工程由核電廠研究，但目前權威科技表規定巨神兵工程與核工程都由鑄造所研究，只有戰略核武由核電廠研究；這也符合 B-2／巨神兵兩條前置拆分決策。現測例改為交叉檢查三者各自 facility，不改科技表。未跑測試／build。
- **Authority 指定 producer 訓練失敗理由候選（未執行）**：exact-SHA #96 的 Node Authority 在 `game.train()` 正確拒絕不存在的 `producerId`，但回覆泛用條件文案；failure reason 原先只傳 unit/team，漏掉 action 的 producerId。現 Node Authority 與 Cloudflare Authority 都把相同 producerId 傳入 `trainFailureReason()`，與 `train()` 一致，已有 Node／Worker E2E 契約斷言。未執行測試、build 或部署。
- **核能重建／巨神兵科技 fixture 候選（未執行）**：#427 核能設施失敗案例除建築自身成本外仍需保留獨立缺失機場預算；現在 fixture 明確斷言 reserve 只有 airfield cost，再以建築成本＋此 reserve 測 affordability，避免把正常的另一目標預留誤判為重複預留。#429 巨神兵研究失敗 fixture 缺少該科技指定的 forge，現補完工鑄造所。只改測例，不改 AI 預算／科技條件。未執行測試或 build。
- **變種 death-cache source assertion 候選（未執行）**：exact-SHA #435 的最後一項 assertion 只匹配 `if (...) {this...` 同一行，但 `src/v2/sim.ts` 將 legacy replay migration 分行排版；主張本身仍是舊 replay v1–v4 續錄必須重設 current checkpoint。現測例允許條件與區塊間空白，不改 runtime。未跑測試／build。
- **陸上失效 A* 航線立即重建候選（未執行）**：exact-SHA #404 回報 stale direct route 被新建築擋住時沒有立刻產生 detour。source review 確認 `move()` 能發現並清除被建築阻斷的陸上 waypoint，但隨後只在「當前一步」撞障礙時啟動 A*；遠處新建築讓直線路徑失效、眼前幾步仍可走時，worker 暫時改成直走，不立即重建。現記錄失效路線旗標並於同 tick 觸發 A*。未跑測試／build；需驗證即時 detour 與移動行為。
- **巨神兵焦土脫困距離候選（未執行）**：exact-SHA #176 巨神兵從爆心 50 單位處脫困實測需 13 秒；#178／#186 測例仍假設舊焦土半徑與固定逃生座標，#188／#189 也以舊逃生時長斷言還原／重播。source review 確認逃生點以完整焦土半徑作為相對單位位移，未扣單位到區心的既有距離。現改為沿 16 個確定方位計算每個所屬焦土圓的最短安全出界距離，保留重疊區向外、非焦土路線及建築／海岸限制；無需逃生的焦土外單位回傳 null。巨神兵仍在焦土內移動時使用 1.35 倍緊急逃生速度，以抵消核震減速造成的逃生延遲，出區後恢復一般速度。案例改為半徑外 340 單位、以「焦土外且東側」檢查而非舊硬編碼座標，checkpoint 延長相同模擬 3 秒。未執行任何測試／build，需統一驗收確認時間、重疊區和 replay/hash。
- **Ceasefire replay 格式斷言候選（未執行）**：exact-SHA #149 斷言停戰案例 replay version 為 3，但目前 `replayData()` 產生 v5；已將該案例改為檢查當前格式 v5，舊版載入相容性由獨立 replay loader 案例負責。未執行測試或 build，需在統一驗收確認。
- **Authority terminal／resync source assertion 候選（未執行）**：同一 run 的 #389／#390 是 source-text assertion 不匹配：terminal `fail()` 分支在關閉前還有 seat-token 清理；`pendingCheckpointResync` 新增 room `code` 用來隔離跨房延遲失敗。現將斷言改為檢查兩種 Authority transport failure handler 均發 terminal state 並關閉，並把 resync 型別斷言同步為 room-scoped 欄位；未改 network runtime、未跑測試／build。需要統一驗收確認靜態 assertion 通過及實際多人流程保持正常。
- **Mutant matte 內部細節保護候選（未執行）**：同一 exact-SHA run 的 #77 顯示距離透明區四格的隔離紅色細節被清除；#459 顯示青銅像素 `[190,150,55]` 被寬鬆亮黃分類刪除。現將紅色邊界距離 flood 限制沿透明／半透明邊緣及已辨識 matte 色傳遞，避免穿過不透明主體；亮黃另要求 G−B > 110，保留青銅細節且仍匹配兩個既有亮黃樣本。未跑測試／build／部署，需由統一驗收確認 matte 去邊與內部細節均符合案例及實際圖集。
- **#209 新 source gaps（候選未驗證）**：施工停滯超過 180 tick 時，未完工緊急機場的自動取消／退款條件原本沒有檢查該隊是否由 AI 控制；人類玩家唯一機場的工人若卡在工作半徑外，也可能被 AI 專用恢復路徑刪除工地。現在該自動取消僅限 AI 隊伍；另修正 AI 在群島重建緊急機場時，先前會解除所有可徵用工人的施工綁定，連遠端島嶼、未入選機場 roster 的工地工人也會被放掉。現在只清除經新機場站址／work-point 驗證並實際入選的 builders，其餘工地保留。既有玩家工地停滯保護維持。未執行驗收；這項修正不代表 #209 長局已解決。
- P2P 不是單一故障原因：公開版由房主瀏覽器模擬，WebRTC DataChannel 傳送遊戲狀態／指令，Worker 做 signaling／邀請等服務；目前不供 TURN relay。NAT、UDP 或防火牆限制會令直連失敗；重連憑證／房間席位和離線接手則另有程式缺口。 本輪決策維持既有 P2P 預設，避免未授權拓撲切換。Pages workflow 不再注入 Authority URL；Worker Authority 僅作候選選項。
- 本機已存在免費 Cloudflare Durable Object Authority 候選及 Pages workflow 設定，但尚未部署到公開 Pages。它可能避開玩家彼此直連，仍需先完成架構、容量／免費額度、權限視野、配額中止與回滾設計，再決定是否作為公開預設。不得購買／升級 TURN、訂閱、開啟按量付費或依賴付費服務；免費服務不足時要清楚失敗。
- `git status` 顯示的候選含程式、測例、素材、文件及 workflow；靜態追查、補測例或 production build 都不能寫成驗收通過。本輪未執行任何測試、E2E、平衡矩陣、build 或部署；洽談關閉、巨神兵渲染、P2P 原席重連窗口及分片錯誤回報改動仍是未驗證候選。 #209 source review 已確認舊 CI 只記 501 秒末態（era 3、無空軍／機場），沒有 era progression、建場資源與施工 timeline；目前未執行診斷候選已補上述時間線；另將每筆施工診斷中完整重複的 A* waypoints 改為固定大小摘要（goal、index、剩餘路點、下一點及繞障標記），避免長路徑使 CI 失敗訊息被大量 JSON 撐大。`aiTurn()` 於時代三優先維護機場、保存建場成本並可回收可用工人；**AI 長局沒有由舊末態證明的唯一根因**，不猜改時代門檻／資源數值，也不放寬測例。另已分離 AI 專用停滯工地恢復與玩家施工：只有 AI 緊急機場可因工人路線長期停滯而自動取消並重新選址，玩家工地不會被此邏輯刪除；這個新發現尚未驗證。 本輪新增公開邀請伺服器端驗名候選：Signal Worker 與 Authority Worker 共用正規化／可辨識名稱規則，拒絕空白、「玩家 N」、「匿名…」及 AI 席位佔位名；本機候選與 Worker E2E 草稿已補驗證，未執行。
- **公開邀請洽談視窗再次回報（2027-01-02）**：使用者仍在 Pages 遇到視窗不消失。`git ls-remote origin refs/heads/main` 確認公開 main 仍為 `a1818ea8e52f9a73cb887d35e2a1f7e5a8dd882d`；該 SHA 的洽談 UI 沒有關閉鈕，而本機候選已有立即收起、取消 pending 連線及拒收延遲舊事件的修正與回歸草稿。這次回報仍是尚未發布候選的線上缺陷證據，不能寫成已修好；跟隨唯一 RC 發布後驗收房主與訪客關閉流程。
- **使用者再次回報洽談視窗不消失（2027-01-02）**：重查仍指向公開 Pages 舊 SHA `a1818ea8…`，該版沒有洽談關閉鈕；本機候選已實作立即收起、取消 pending 連線及防止延遲開啟重現。回歸草稿涵蓋關閉後延遲 `opened`／`message` 不得重開，並補連續開啟新洽談時拒收舊 visitor ID 的訊息。程式現亦核對 `opened` 房號與 pending invite，及每則訊息的 visitor ID。這是尚未發布候選的確認，不代表公開版已修復；依既定流程隨整合 RC 上傳後才測試與驗收。
- **本次 Pages 重複回報（2027-01-02）**：再確認公開 Pages 尚未包含本機 × 關閉候選；另修正一條候選回歸路徑：洽談面板收起時收到同一對話訊息，只追加內容並重設逾時，不再由訊息事件自動展開面板。`tests/v2-e2e.mjs` 草稿補上「隱藏中的 active 洽談收到當前訪客訊息仍保持隱藏」案例，未執行。整合 RC 發布後須對實際 Pages SHA 驗收訪客與房主關閉流程，確認視窗消失且不被延遲訊號或訊息重新打開。
- **使用者再次回報公開邀請洽談視窗不會消失（2027-01-02）**：本次核對 `origin/main` 仍為 `a1818ea8e52f9a73cb887d35e2a1f7e5a8dd882d`，公開版未含本機關閉候選；現行候選的 close handler 先隱藏面板、作廢待開啟序號並關閉訪客洽談，房主端記錄 visitor ID，延遲 `visitor-started`／message 不會重開面板。390×844 訪客與房主競態回歸草稿已存在，未執行。判定為公開舊版尚未修復，而非已發布候選的重現；併入同一 RC，部署後須驗證兩端關閉、延遲事件與隱藏面板收訊。
- **公開洽談關閉跨房延遲事件隔離（2027-01-02）**：追查房主在切換房間後仍可能收到舊房 Worker 延遲 `visitor-started`，既有 visitor ID tombstone 未必涵蓋不同舊訪客 ID。現 Signal／Authority Worker 的 `visitor-started` 與 `visitor-left` 都附房號，`network.ts` 保留房號，`main.ts` 僅接受目前 `network.code`；dismissal tombstone 用房號＋visitor ID 組合鍵，避免每房重用 `v1` 時誤擋新訪客；既有主機端 E2E fixture 已同步事件欄位，並補上「QWERTY 房的 v1 tombstone 不可擋 ASDFGH 房的 v1，舊房 visitor-left 不可關閉新房對話」回歸草稿。只完成 source review／`git diff --check`，未執行測試、build 或部署；需隨 Worker 與 Pages 同版發布後驗收。
- **本輪接手點（2027-01-02）**：已確認 Pages 洽談視窗仍不消失是因發布 SHA `a1818ea8…` 未包含本機關閉候選。廢墟 lifecycle source review 沒找到建築死後同 tick 重複生成節點的路徑；耗盡節點在下 tick 清除，工人已有附近廢墟轉派。巨神兵圖集清理器已改為只清除與透明圖像外緣連通的紅色候選像素，保留圖集內紅色裝甲／飾帶。航母拆除追查找到明確艦載機分支：拆除模式沒有像一般命令那樣取消返艦狀態；即使設了己方建築目標，航母 wing manager 仍逐 tick 用自動集火目標覆寫。候選現切返艦艦載機為出擊並保留玩家拆除目標。航母船體本身仍未找到靜態卡住原因，留待發布後實機診斷。#209 market reserve／trade ordering 沒有證明必然阻塞；保留既有 wallet timeline 診斷。#460 對照預測器與 live update 的單位公平順序、追彈命中時點、攻擊冷卻、B-2 release／egress 與 hold-fire 判斷，沒有找到可證明的差異；目前診斷草稿的失敗訊息仍覆蓋三架攔截、三座目標存活、三次核爆及 explosion event 來源對應。#461 靜態覆核遠距部署點、三波 assignment、reservation 回收、逐秒追擊與 hold-fire，同樣沒有證明 live/forecast 根因；目前候選診斷能記每波命中、拒絕原因／時間、預約、位置、投射物和爆點。舊失敗 SHA 早於這些逐 tick trace，開發期不執行測試，故不推測改攔截數值或放寬 assertion。另修正 Signal Worker／Authority Worker 公開邀請名稱只由客戶端驗證的缺口：新增 `server/public-invite.mjs` 共用清理／辨識規則，兩種 Worker 拒絕匿名及系統佔位名稱；新增單元與 Worker E2E 草稿，未執行。`git diff --check` 通過；未跑測試、build、部署。#458 逐來源覆核：`explodeNuclear()` 的外部呼叫只有載核 B-2 被擊落、已完工核電廠被毀及 B-2 倒數歸零；爆炸造成的連鎖 B-2／核電廠爆炸在同一呼叫內經 pending queue 執行，wrapper 的 event slice 會收進連鎖事件。#458 fixture 只有兩個 B-2／防空塔，無核電廠；兩次 direct blast 分別可由 strike aim 與被擊落 B-2 定位，舊失敗仍只支持觀察窗短於 15 秒，未找到 sim 層缺口。快照協定 v21 與 checkpoint／delta 型別的 current-version 宣告已同步。**唯一下一步**：繼續收斂尚未完成的 #209 AI 長局建場阻塞候選，先把新增 timeline 診斷與 `aiTurn()` 施工排序改動做 source／diff review；公開邀請洽談關閉已在本機候選處理，仍待整合 RC 發布後對精確 Pages SHA 驗收。
- **本輪 N-6 目標感知與素材 matte 收尾候選（2027-01-02）**：變種目標取得現在限制地面／建築 440 單位、海空 220 單位並限同島，避免沿追蹤路徑洩漏霧中遠處目標；新增遠距目標不得鎖定的回歸草稿。素材 source review 發現 WebP／PNG 邊緣有被半透明非 key 像素隔開的紅色殘點；`cleanMutantMattePixels()` 現增加近透明邊緣四像素的紅／洋紅清理，保留遠離透明區的內部紅細節，並將透明 texel RGB 清零避免插值取回 matte 色；`tests/art-matte.test.mjs` 補上不連通外緣紅點與清除色值案例。以原素材 raw RGBA 產生臨時預覽，清理器分別清除 v1 30,193、v2 624 個 alpha 像素；將 renderer 同尺寸四列裁切縮成 49px/frame 並用灰底排列檢視，沒有明顯紅色外框。此為單格縮放預覽，非遊戲 Canvas／地圖背景／連續播放驗收，N-6 美術仍未完成。未執行測試、build、部署。重查 Authority 舊段落與上方決策矛盾，已將舊「公開 Authority 預設」文字標成歷史／被取代。
- **AI 建築施工排序抽離（2027-01-02）**：把 `aiTurn()` 內未完工建築 priority callback 移至 `src/v2/ai.ts` 的 `aiPrioritizeUnfinishedBuildings()`；呼叫端仍負責判定緊急機場條件，純 helper 保留既有排序及穩定 tie order。`tests/ai.test.mjs` 增加 emergency／normal 兩種排序草稿，未執行。未跑測試、build 或部署。
- **分片重組 JSON 失敗回報（2027-01-02）**：P2P 與 Authority 收到完整分片但解析為損毀 JSON／非物件／缺少字串 `type` 時，不再靜默丟棄；以 `invalid-packet` 及分片 ID 回報既有同步失敗處理。`tests/transport.test.mjs` 增加壞 JSON、陣列及有效物件草稿，未執行；未跑 build 或部署。
- **洽談房主關閉回歸草稿（2027-01-02）**：補 `tests/v2-e2e.mjs` 390×844 host 流程：建立房間、開洽談、按 ×、接收重複 `visitor-started`，再覆蓋 `visitor-left` 先於延遲 start；斷言面板不可見且 `aria-hidden=true`。未執行測試、build 或部署。
- **公開 Pages 洽談視窗再次回報（2027-01-01）**：使用者再次確認洽談視窗不會消失。回查 Pages SHA `a1818ea8e52f9a73cb887d35e2a1f7e5a8dd882d` 的 `src/v2/main.ts`，確定公開版沒有 `prejoin-chat-close` 按鈕；訪客端先呼叫 `network.closePreJoinChat()` 才隱藏面板，房主端結束函式也沒有先收起面板。這是公開版仍未含本機關閉候選的直接證據，不是候選已部署後的新失敗。本機候選已加入固定關閉鈕，訪客／房主關閉都先隱藏 UI，再結束連線／通知對方，並阻擋延遲 visitor-started 重顯；仍須隨整合版本發布及最終實機驗收，不提前宣稱修好公開版。
- **最新工作樹覆核（2027-01-02）**：公開 Pages／`origin/main` 仍是 `a1818ea8e52f9a73cb887d35e2a1f7e5a8dd882d`；本機 `main` HEAD `75beb05af66503a00f32f3f994098a38cdcdff5c`，工作樹含近期整合候選。N-6 新 cleanup 只沿紅／洋紅與亮黃 matte 同色連通區域從透明外緣清除；封閉內部細節保留。新增像素回歸草稿，未執行；imagegen 修邊候選已拒絕。測試／Canvas／實際地圖背景／部署均未驗。
- **P0／P2 source 收斂進度（2027-01-02）**：重新逐段檢視 #209 的 emergency-airfield reserve、`aiBuildBuilding()` 工人 eligibility／既有工地重派／站址 fallback 與 `aiTurn()` 未完工建築優先序，靜態程式仍未提供舊失敗的可證根因；診斷候選已保留足以分辨資源、候選站址、工人路線與施工進度的 bounded trace，因此不再猜改平衡或建場門檻。P2 方面將相機鍵盤／畫面邊緣位移計算及 Canvas 觸控手勢狀態／事件接線抽入 `input.ts` 的 `TouchInputController`；`main.ts` 提供核觀測區、小地圖、縮放／平移及 tap 的遊戲 callback，觸控命令判斷仍由 `runTouchTap()` 負責。未執行測試、build 或部署；下一個切片繼續 P0/P1 已知缺口的 source-level 收斂。

## 交付順序（硬性）

1. **研究現況與證據**：先讀精確 Pages SHA、CI 原始失敗、架構與相關 source path；標出已證明根因、待證假設及候選範圍。不要用新測試打斷開發。
2. **整理並凍結 backlog**：把使用者回報、既有改善計畫、未解 CI 失敗與已實作候選去重，明列優先序、依賴、狀態、完成條件；不把候選描述成完成。
3. **完成候選實作**：按下面次序完成所有已能由需求或 source review 明確界定的修正，並做 source-level／diff review；開發期間不執行測試、E2E、矩陣或驗收 build。對只能靠執行才能定因的 CI／網路問題，先備妥能保留因果資料的 diagnostics 和原失敗情境；這代表候選可供驗收，不代表缺陷通過。
4. **形成整合候選並發布**：只在候選實作及靜態 review 收斂後整理提交，production build 僅作 Pages artifact 的必要步驟；發布至 GitHub Pages `main`，記錄 commit SHA、Pages run 與 Worker 版本／部署狀態。每次修正後可發布新候選，最後通過驗收的 SHA 才是唯一正式版本。
5. **發布後統一測試與驗收**：Pages 發佈成功後，對該精確 SHA 跑完整 CI、Playwright smoke、多人／重連／Authority（若採用）／8 席、平衡與核能／群島長局、公開資產和安全檢查；明列需異地網路或實體裝置的證據限制。任何失敗回到第 1–3 步，修正後發布新 SHA，再對新 SHA 完整驗收；不得拿舊 SHA 或不同工作樹結果替代。

## 排序後的開發 backlog

狀態用語：**候選未驗證**＝工作樹有改動或 source review 支持，尚無精確 Pages SHA 驗收；**待實作**＝尚未有完整解法；**待決策**＝先完成架構證據與選擇。全清單在候選發布前不進入統一驗收。

### P0｜多人連線與核心阻塞

| 項目 | 現況／狀態 | 完成條件 |
|---|---|---|
| 公開多人拓撲與連線失敗 | **架構決策已定，候選未驗證**：公開預設維持 Signal Worker + STUN-only P2P 與房主瀏覽器模擬；Cloudflare Workers Free Authority 留作可選候選，不在本 RC 切換。P2P handoff 會傳完整 `game.checkpoint()`，可能暴露迷霧資訊；本機 UI 說明候選現改為房主離線可能中斷且不保證安全接手。Authority Worker 有逐席 checkpoint 與 Worker 模擬路徑，但只在 `VITE_AUTH_SERVER_URL` 配置時使用，尚非 Pages 公開路徑。Cloudflare 官方 Durable Objects Free 上限為每日 100,000 requests、13,000 GB-s duration、100,000 rows written、5,000,000 rows read、每個 SQLite DO 1 GB／帳戶總計 5 GB storage；入站 WebSocket 訊息以 20:1 折算 requests 計費。超額操作可能失敗，日讀寫額度耗盡時 DO 無法啟動直到重置；長局還須把 DO duration 與 WebSocket hibernation／持續遊戲運算納入容量估算，不能只看訊息請求數。[官方額度與限制](https://developers.cloudflare.com/durable-objects/platform/pricing/)、[SQLite DO Free 儲存限制](https://developers.cloudflare.com/durable-objects/platform/limits/)。 | Pages workflow 只注入 signaling URL；正式版缺 signaling 設定時明確停止。支援網路 P2P 可建房、開戰、下令；受限 NAT／UDP 網路明確告知免費直連限制。Authority 不設為預設，不購買 TURN／升級付費。
| 房間流程／公開邀請／暱稱 | **候選未驗證**。房號卡片操作列現將暱稱、公開邀請、準備／開戰與席位狀態置於房號及邀請可見性下方，避免被 QR／分享細節推到卡片底部；公開邀請清單仍在主畫面網路卡片，洽談與加入後操作需最終手機驗收。AI 局中途邀請缺暱稱時有遊戲內輸入窗候選；公開上架目前新增 Signal Worker 與 Authority Worker 服務端驗名，使用共用清理及可辨識規則，阻擋匿名／系統佔位名稱繞過客戶端驗證，相關 Worker E2E 草稿未執行。洽談結束即同步套 native `hidden`／`inert` 並從 DOM 移除面板，關閉 handler 先收起畫面再做連線收尾；重複結束事件也會強制收起。已用開啟序號與目前 socket 身分作廢延遲洽談事件。本次再加固定可見的關閉鈕：訪客會離開並關閉洽談連線，房主會通知對方後結束。房主端任何結束路徑都以房號＋visitor ID 記錄 tombstone，忽略同一洽談延遲到達的舊 `visitor-started`，避免關閉後重現；本次補上訪客先離開、`visitor-left` 先於延遲 `visitor-started` 抵達的事件順序，也會先 tombstone visitor ID，避免洽談窗再次彈出。面板同步設置 `aria-hidden`。訊號送出例外仍會本地收起。另修正訪客在 WebSocket 回覆前關閉只藏面板、pending open 仍可重開的競態：關閉時拒絕 pending Promise、清除逾時計時、關閉 socket 並使 opening sequence 失效。本輪再補房間隔離：Signal／Authority Worker 的 `visitor-started` 帶房號，客戶端只接受與目前房間相符的事件，避免換房後舊房延遲封包重開面板。Node Signal、Node Authority、Signal Worker 與 Authority Worker 的 `pre-join-chat-started`／`pre-join-chat-left` producers 現均帶原洽談房號，client 三條接收路徑保留該 code，main 只接受與目前 `network.code` 相符的事件；本輪把 Node Signal／Authority 與兩種 Worker 的 E2E wait predicate 收斂成 `code+visitorId`，包括 host 離開中的洽談與重複洽談 close。source contract 已覆核，回歸草稿未執行。Pages 基準 `c9474ea` 已包含洽談關閉入口與部分延遲事件隔離；本機未發布候選另補同步 detach、native hidden/inert 與新洽談 reattach，且補訪客／房主 close、延遲事件和重開回歸草稿；服務端驗名／房號事件亦在候選。現有 source path 已讓關閉 handler 先收起畫面，再按角色結束洽談，且 stale visitor/open event 有序號或 tombstone gate；候選未驗證、未發布，不能宣稱修復。 | 房主與加入者均在房間同一操作區完成流程；未填暱名能補填並續辦，取消保留原局；洽談結束後面板立即消失，快速關閉／延遲開啟／延遲 Worker visitor-started 回呼不得把面板重新打開；390×844 首屏與操作不用找遠處控制。 |
| 斷線重連與席位接手 | **候選未驗證，部分已實作**。P2P 舊原玩家仍保留 20 秒重連優先期，之後 AI 接手並廣播狀態。本輪新增 Worker 限時 10 分鐘的一次性席位票券；只有開戰房主可為已註冊、已離線、非封鎖席位簽發。client 把 Worker session ID 綁到 RTC peer；同席新 session 會關閉舊 peer、忽略舊 `peer-left`，並同步取消舊 session 的 presence-probe timer，避免舊計時器干擾新 session 的連線探測。session ID tombstone 留到新 session／房間重置，同一 session 的 RTC／Worker 重複 close 通知只處理一次；Worker 拒絕 stale disconnect report 時，client 顯示拒絕原因。本輪再修 DataChannel 先關閉、RTCPeerConnection 尚可恢復時過早通知離線的路徑：現在先走現有 ICE restart／新 DataChannel 協商；只有 RTCPeerConnection 已 terminal 才正式回報 peer-left，避免可恢復短斷線提前啟動 AI 接手計時。Worker join、token 輪替、指定席及逐席 checkpoint 已 source review；Worker E2E 候選未執行。另補 direct network E2E 草稿：舊 Worker session 的延遲 `peer-left` 不得清除已重連 peer，同一目前 session 的重複 disconnect 通知只處理一次。**本輪再逐段核對 P2P peer/session 與 Worker join/disconnect：舊 session `peer-left` 在收到新 session ID 後會被忽略；同席有效 token 重連會清除該席離線時間與待用票券；若新 session 已存在，舊 session 的離線回報會被拒絕，不會啟動 AI 接手。未找到新的靜態競態缺口，這些分支仍缺 exact-SHA 多端 runtime 證據。** Authority 路徑仍不支援新真人接手。 | 原玩家在 20 秒內能保留原席；超時後 AI 接手。DataChannel 單獨關閉但 PeerConnection 仍可恢復時應重新協商，不提前宣告席位離線；Worker 僅在記錄斷線滿 20 秒後對離線席簽發短效一次性票券，佔用席不能簽發；原玩家先重連會撤銷票券；新玩家只能接指定席，成功後舊 token 失效、同一票券重用遭拒，並以新身份加入。房主與在線玩家得知接手結果；新玩家只收到逐席 checkpoint，不洩漏其他隊伍迷霧狀態。需涵蓋逾期、並發原玩家重連／接手競態、席位雜湊同步、P2P 實機網路與 exact-SHA Pages 驗收。 |
| 快照分片與狀態分歧 | **候選未驗證，既有能力補上失敗回報**。傳輸已有 16 KB 分片、1.3 MB 上限、亂序重組、15 秒 expiry 與失敗後要求完整 checkpoint；完整／delta checkpoint 有逐席雜湊比較及 mismatch 補送。新修正讓有效封包 ID 下的非法 index／total／payload 不再靜默丟棄，會清除該 ID 的 partial assembly 並上報 `invalid-fragment`。 本輪補上重組成功但內容不是帶字串 `type` 的 JSON 封包物件時的 `invalid-packet` 回報，P2P 與 Authority 接收端都轉交既有 transport failure callback，讓進行中來賓／權威連線觸發完整 checkpoint 重同步；尚未執行回歸草稿；錯誤提示會區分格式無效與分片不完整。 | 8 席大型 checkpoint 抵達正確客戶端；截斷／非法分片會報出來源和原因並觸發完整重同步；注入 hash mismatch 可定位 round、tick、seat 並恢復一致。 |
| 歷史 exact-SHA validation failures | **舊 SHA 歷史資料，不代表目前公開版失敗**：run `53201082830` 對 Pages SHA `c9474eabf880c608b7e2dc87307ddcf748db7c3b` 的 `npm test` 為 659/718 pass、59 fail；完整 failure IDs：#29, #33, #77, #88, #90–93, #96, #149, #176, #178, #186, #188, #189, #285, #288, #371, #389, #390, #404, #427, #429, #435, #459, #461, #463, #470, #474, #477, #480–488, #491, #495–497, #500, #505, #506, #510, #512, #513, #535, #542, #552, #604, #609, #626, #635, #643, #668, #680。之後的公開 SHA `2904975` 已在 run `53242784201` 通過 unit／service 與多項 Pages／多人 E2E，現仍等待勢力矩陣及後續核能、8 席 Authority、Worker gate；不能把舊 59 fail 套用到 `2904975` 或本機候選。工作樹含對部分歷史失敗的 runtime／fixture／diagnostic candidates，尚未對整合候選驗證；#482 只有失敗狀態快照，不是根因修復。 | 逐項將 59 個歷史 failure 映射至 source root、測例契約或 diagnostic-only；不得只改斷言／放寬門檻。候選發布後對精確部署 SHA 跑全套，保存原失敗情境、實際狀態與結果。

### P1｜玩家回報、可控性與戰場表現

- **飛行與核武操作**（多項候選未驗證）：B-2 完工後停在機場旁；明確起飛；右鍵只設飛行航點，獨立核打擊模式選定點；飛過釋放走廊才倒數投彈。固定翼交戰不中止飛行，只在機場停靠；返航補彈後恢復原任務。重新逐 tick 追查攻擊分支：固定翼進入攻擊軌道時以 `continuousFlight=true` 呼叫 `move()`，該模式略過一般抵達停步 deadband；現有偵察機案例要求 200 tick 至少 100 tick 留在射程、零停頓且持續開火。程式路徑沒有新的可證明 hover 分支，回歸草稿未執行，不能寫成已驗證。核爆演出要能被攻方看見、全場有可感震動、迷霧不洩漏敵情，建築核毀記憶同步清除；地面焦土禁行、空軍與巨神兵例外，存活地面兵首次進入變異區會轉成失控敵對怪物。變種怪物仍對所有陣營敵對，但目標搜尋現在限制在地面 440 單位、海空 220 單位與同島範圍，避免追蹤霧中遠處目標洩漏位置；回歸案例已新增、尚未執行。v2 圖集 raw-RGBA matte 候選已清理近外緣紅／洋紅像素，49px/frame 灰底裁切預覽未見明顯紅色外框；本輪 imagegen 產生的 4×4 修邊變體仍留紅色外溢且改動部分姿勢，已拒絕、未接入；原始 atlas 的 runtime matte 清理仍待實際 Canvas 多地圖檢視。連續動畫與素材美術未完成。驗收要涵蓋 checkpoint／replay／P2P 或 Authority 一致性與素材實際渲染。
- **巨神兵方向與美術**（`489727f` 已發布、待精確 SHA 驗證）：`nanhai-giant-mech-walk-v3.webp` 文件欄序為東、南、西、北；renderer 走路專用東→0、南→1、西→2、北→3，與圖集欄序相符；idle／攻擊圖集保留自身欄序。步態取格頻率 10 FPS。原始 walk atlas 可見紅色 matte 外溢；本輪兩次 imagegen 清邊仍留下更明顯紅色外溢，均拒絕、未接入。Source review 找到 runtime 專用清理器使用較寬色彩門檻，可能把靠外緣暖色裝甲錯分類為 matte。`489727f` 改用 `cleanKeyColorMattePixels()` 同時處理 idle／walk atlas，限制外緣連通清除至五像素帶，並新增近邊青銅與超帶相連紅細節保留斷言。測試及遊戲尺度 Canvas／地圖背景檢視未做。完成條件仍是四方向步態／轉向一致、紅邊清潔、內部裝甲不透底，並以遊戲尺度在多種地圖背景檢視。
- **經濟與時代**（候選、未驗證）：植樹場已有一時代解鎖、木材／石材成本、完工後建立可再生木材節點（650 初始／1600 上限／每秒 26 再生）、採集與 checkpoint 欄位；AI 會在核心兵營建築後至少建一座，木材庫存低或天然林存量低時建造，天然林剩餘低於 600 時目標兩座，並將未完工建物計入數量避免重複派工。已補 AI 派工可在閒置工人不足時有限接管採集工人（優先設施上限三名），避免所有工人採集時建造請求無人開工；不搶走其他主動命令。還要在發布後驗證 AI 是否能負擔、選址、採集並持續用植樹場供木。現有單位 era gate 已分層解鎖騎兵、火砲、空軍、巨神兵與 B-2；武器相剋與新手預設易仍需多局平衡／入口驗收，升時代不可只看單位標籤。
- **建築與戰鬥表現**（部分候選未驗證）：建築施工以逐步出現表現進度，移除多餘進度條；建築受損程度、火燒／毀壞狀態、戰鬥命中／爆炸特效要清晰且不造成整畫面亮暗閃爍、噪音或控制遮罩消失。建物火焰候選已停用 additive `screen`、透明度固定，僅做 ±3.5% 高度脈動；已配對中度受損 raster 的建築在血量低於 28% 時重新疊加嚴重裂縫、焦痕與坍塌碎片，避免中度受損圖一路固定到瀕毀。續查建築命中路徑：`buildingHitFx()` 與建物火焰都以 `source-over` 繪製；單位命中、炮口、揮砍及海面命中特效的 `screen` 合成都在各自 Canvas `save/restore` 內，未發現攻擊建物會把全畫面合成狀態留髒的 source path。仍需在 Pages 實際攻擊建物確認體感問題是否消失；若仍出現，下一步依實機錄影逐幀定位命中特效與遮罩，而非再猜合成狀態。航母拆除方面，本機候選現讓拆除命令取消返艦艦載機的 return 狀態，並阻止 wing manager 覆寫仍有效的玩家拆除目標；航母船體卡住原因未由靜態來源證明。艦載機返艦已新增成功降落後移除單位且不產生 `deathUnitId` 殘骸特效的回歸草稿（未執行），原 Pages 回報仍未由 source 確認根因；廢墟反覆出現／清除兩次、敵機場廢墟施工停滯、工人清完一處自動清附近廢墟，仍需一起驗證回收不重複且工人不鎖住。`tests/v2.test.mjs` 新增敵方機場專項候選：每種回收材料派一名工人、附近前哨交貨，要求所有節點耗盡且工人不再綁定已毀建築；尚未執行。
- **新手與手機**（部分 source 候選未驗）：首頁開戰主行動清楚，進階設定收合；手機時代／時間／血量常駐，字級與 HUD 不互相擠壓；教學涵蓋升時代、相剋、海運、防空、人口與勝利目標；標準 AI 前五分鐘有可防守接觸。以可重現 viewport／AI 情境定義完成，不把使用者 playtest 列為工程工作。
- **研究／訓練面板狀態一致性**（候選未驗證）：HUD 每 220 ms 更新進度，但研究卡先前只在整個命令面板重建時重算時代、設施、資源與佇列阻擋；滑鼠／鍵盤焦點留在面板時，為避免重建 DOM，卡片會保留舊可用狀態。現在共用 `researchCardState()`，每次 HUD 更新都原位刷新研究卡的可用性、原因、倒數及進度，不打斷焦點；取消／完成卡片保留明確終態。訓練佇列進度原已有即時刷新。需在同一視窗連續涵蓋時代升級、研究開始／暫停／完成／取消、資源變化與訓練出兵，確認無殘留 98%／99% 或過期解鎖文案。
- **戰況即時報導**（候選未驗證）：攻防／摧毀戰報、目前受攻擊單位、全圖倒數核警報與私訊未讀通知已有實作；本輪修正變種怪物仍保留來源 team 作同步時，戰報曾把它當成原隊盟友，現依 `attackerMutated`／`targetMutated` 顯示失控怪物且不發錯誤盟軍受襲警報。攻防事件仍經 `canReceiveBattleAudio()` 的席位視野 gate；核警報僅報倒數、不含落點。尚未跑測試／多人／迷霧實機驗證。 | 攻擊／摧毀事件說清攻擊者、受攻擊單位與結果；核警報與私訊可見且不淹沒操作；變種陣營文案正確；戰報不洩漏迷霧單位／建物／落點，390×844 能找到未讀提示。 |

### P2｜工程地基、安全與效能

- `sim.ts` 拆 movement／AI、`main.ts` 拆 HUD／input，以行為不變為前提；目前 movement 幾何與 AI 時代／出擊門檻已抽出，新增純函式 `aiInterceptorProductionPlan()` 承接核警報時跨席截擊機配額平均分派，並新增 `aiResourceGoalPlan()` 統一合併多個採集／時代／建築資源目標、產生各資源比例短缺並依原穩定順序選出主採集目標；`aiWorkerBaseResourceForRole()` 承接按時代、工人角色、燃料準備與食物門檻決定的基礎採集資源；`aiShouldReserveAirfield()` 承接 era 2 起、可達 era 3 且沒有存活機場時保留全額成本的純規則，`sim.ts` 只負責檢查房間狀態並呼叫 helper。 `aiPrioritizeUnfinishedBuildings()` 現承接未完工設施的既有排序，明確保留緊急機場先施工、核設施／機甲工坊／前哨／港口次序及同優先序穩定性；`tests/ai.test.mjs` 有未執行的純函式案例。另以 `aiChooseConstructionRoster()` 抽出既有工人組合搜尋，保持最大合法人數優先、穩定 ID 排序與遊戲端 work-point validator callback；施工分派及地形驗證仍由 `sim.ts` 管理。`tests/ai.test.mjs` 加入最大合法 roster／無可用位置案例，尚未執行。再以 `aiChooseHarvestNode()` 抽出採集點競爭成本與 ID tie-break，保留海島／本島 penalty 和呼叫端候選篩選；測試草稿覆蓋工人分散與平手排序，尚未執行。另新增 `command-state.ts`，將研究卡阻擋原因、暫停／完成狀態、顯示文案與進度計算移出 `main.ts`；DOM 建卡與原位更新仍在主程式。`input.ts` 現承接鍵盤／邊緣捲動畫面移動意圖到世界座標 delta 的正規化及時間縮放，並以 `TouchInputController` 管理觸控 tap／拖曳／雙指縮放與事件狀態；`main.ts` 提供 renderer 和遊戲操作 callbacks，`runTouchTap()` 的 RTS 命令判斷及 DOM HUD render 仍在主程式。movement.ts 另抽出 `movementSteerAngle()` 共同承接 live 船／空機與核防 forecast 的最短角差限幅，取代 `sim.ts` 內重複角度算式；`movementNextWaypointIndex()` 承接連續到達路點推進，`movementStepToward()` 統一 live move／核防 forecast 的目標圓前緣煞停距離；`movementSafeLookaheadIndex()` 抽出船舶最遠可達前視路點的距離、前向投影、迴轉半徑及通行 callback 排序，碰撞／地形檢查仍由模擬器提供。`movementFalloutStepBlocked()` 再抽出焦土進入／脫離幾何；一般地面不可新進區，已在區內可沿重疊區總侵入量下降的方向脫出，但不能同時跨入新的重疊區；可穿越單位豁免。`tests/movement.test.mjs` 增加上述重疊焦土案例草稿，仍未執行。整體 sim update 與路徑狀態仍留在 `sim.ts`，HUD／input 拆分尚未完成。新增狀態必須納入 checkpoint registry、delta、hash、save/replay migration 及多人協定。另修正 checkpoint／delta TypeScript `version` 型別曾停在 v17、與 runtime v21 不一致：目前 current version 由 `GAME_PROTOCOL_VERSION` literal 衍生，不再在 delta 建構處手寫 v21 cast。
- **素材按局載入（候選已實作、未驗證）**：`src/v2/art-loader.ts` 以共用六張併發上限、單張 20 秒逾時及 high/low priority queue 載入；`main.ts`／`render.ts` 開場只取本局勢力的必要圖集，背景階段按本局勢力與目前時代載入，核能圖集延到任一席進入新能源時代後低優先補載。三張地圖共用地形／景觀圖，不存在獨立地圖圖集；全部素材由 art manifest 或豁免清冊管理。尚未在精確部署 SHA 確認手機陸軍局未下載未用的空軍、核能與節慶圖集，亦未執行孤兒素材測試。
- **先部署、後統驗（workflow 已實作、候選未驗）**：`.github/workflows/pages.yml` 僅安裝依賴、產生 Pages artifact、檢查 metadata 與伺服器機密並部署靜態頁；`.github/workflows/post-deploy-validation.yml` 只在部署成功後觸發，checkout `workflow_run.head_sha`，先比對公開 HTML 與 JS／CSS SHA，再執行 `npm test`、Pages／P2P smoke、多人流程、平衡與 Workers E2E。GitHub repo 目前沒有 Cloudflare deploy secret，故 Worker 不會由 Pages workflow 自動部署；整合 RC 收斂後先由 Wrangler 手動部署 Signal Worker，再做正式 join contract probe，確認成功後才發布 Pages，避免新版 client 遇到舊 Worker 協定。Worker deployment ID/version 與 Pages exact SHA 均須記錄。新候選尚未發布，驗收流程未由該候選實際觸發。TURN 一律不設定憑證；公開 bundle 不含長期密鑰；訊號／Authority 設定缺少時明確停止。
- README、程式 faction 常數和平衡報告以同一來源生成；AI 平衡以多種子、區間與可追溯 SHA 解讀，不以小樣本單場調數值。

## 進入 release candidate 的關閉條件

- P0/P1/P2 的每個明確功能與已證明 source defect 都要完成候選實作及 source/diff review；純 runtime 才能定因的問題（包括 #209 舊 CI 未保留施工時間線）要有原失敗情境與足夠 diagnostics，才可發布收集證據。diagnostic-ready 只表示可進驗收，不得標成缺陷修復或測試通過。
- 逐項狀態可追到程式／素材／workflow 路徑；模擬狀態變更已靜態檢查 deterministic update、checkpoint、replay、hash、save migration 和多人封包契約。仍有明確待實作項目時不得發布；缺少部署後執行證據本身不阻止首個整合候選發布。
- 全部 commit 只含遊戲專案預定內容，形成可追蹤的候選 SHA；不得把「本機已改」或「文件寫完成」當作部署／驗收。
- Pages 該 SHA 發佈成功；公開 HTML 與實際 JS/CSS 資產回讀確認該版本。Authority 若列為採用拓撲，還需對應 Worker 成功部署並記錄其精確版本／相容性。只有該 SHA 的最終統一驗收全部通過，才可宣告唯一正式版完成。

## 最終統一驗收清單（只在 release candidate 發布後執行）

1. CI 單元／服務測試、TypeScript／production build、lint（依 workflow）、Chromium Pages smoke。
2. P2P 或已選 Authority 的雙端連線、邀請、準備、重連、接手、權限視野、房間逾時；8 席與同步／分片／hash 分歧恢復。
3. #209／#458／#460／#461 原始失敗情境；群島運輸／施工；B-2 核任務、截擊與返航；核災 N-1～N-6；建築／廢墟 lifecycle。
4. 固定多種子平衡矩陣、易／標準／困難 AI 節奏；390×844 與桌面主要流程；巨神兵四方向、建築損壞、戰鬥／核爆及迷霧畫面的實際 raster 渲染。
5. Pages 公開資產、設定、無 secrets／無 TURN、Worker Free 配額失敗處理；記錄所有 skipped／需異地設備的檢查，不把局部 smoke 說成整體通過。

## 單一續工規則

- 實作已收斂，下一步提交本輪狀態文件、發布新 SHA，然後才啟動最後統一驗收；不要在此之前啟動其他驗收 run。
- 每次停工只更新本節基準、backlog 狀態、證據和下一個具體改動；下方舊紀錄保留追溯，不再新增平行的「最新摘要」。
- 使用者自行查看公開 Pages；工程計畫不把使用者測試／驗收列作前置工作，也不在 backlog 收斂前要求使用者測試。

---

## 舊版接手卡快照（已由上方主計畫取代；保留原研究細節供追溯）

# 南海爭霸改善計畫｜本輪接手卡（唯一續工入口）

## 最新開發切片（2027-01-01）

- **零付費約束**：不購買／升級 TURN、不訂閱、不接受自動計費；只走免費服務與直連，免費網路受限時明確失敗。
- **新增多人實測回報（待開發，P0，2027-01-01）**：使用者在 GitHub Pages 發現四個相連問題，列入實作 backlog；暱稱補填已有未驗證本地候選，其餘三項待開發。① 房間建立、公開邀請、接受邀請與準備流程分散在頁面不同位置。未驗證本地候選已把 host 分享／邀請與雙方準備／開戰／席位名單放進同一房間卡；guest 進房後顯示席位操作卡、隱藏 host-only 控制與公開邀請清單，進房時自動捲到操作卡。仍待實機確認視覺密度與流程完整性。完成條件：建立者和加入者都能在同一區域完成邀請／接受／準備／開戰，390×844 手機不需捲到遠處找下一步。② AI 對局中途開公開邀請時若沒有暱稱，當下顯示輸入流程，驗證後直接續辦邀請，不得只顯示被拒原因；本地候選在驗證失敗時開啟遊戲內暱稱視窗；空白／預設名稱會留在視窗顯示錯誤，合法稱呼正規化並保存後沿原公開邀請流程續辦，取消保留原 AI 局；尚未驗證。完成條件：空暱稱會進入輸入流程，合法輸入後邀請成功上架，取消則回到原 AI 局且狀態清楚。③ 對戰中斷線後無法回到同一局；完成條件：網路恢復後以原席位／重連憑證回到原局並還原最新 checkpoint，連線中斷與逾時均有明確狀態和可操作重試，不默默把雙人局當成結束。④ 對手離線時提供真人接手窗口；若期限內無人接手，由 AI 接續其隊伍，並即時告知仍在線玩家「對方已離線、目前由誰接手」，真人接手成功時更新通知；完成條件：同一席位不重複控制、原局持續、真人接手／逾時 AI 接手各有可追蹤狀態。目前來源線索：P2P `network.onPeerLeft` 會直接把離線席位加回 `game.setAiTeams()`，沒有真人接手等待窗，且只更新狀態列；訪客收到 `host-left` 未提升事件則直接結束該局。Reconnect 按鈕會以原房號呼叫 join，`network.ts` 會讀該房間保存的 seat token；使用者回報 Pages 仍無法回局，根因尚待精確追查。實作前沿現有 P2P host-authority、房間 token 與 checkpoint/reconnect 協定確認可行路徑；不增加付費 TURN 或帳號服務。與階段 1-1／1-3 合併追蹤，避免重複做兩套重連或接手機制。
- **部署／候選基準（2027-01-01，查核後）**：工作分支為 `main`，HEAD `75beb05af66503a00f32f3f994098a38cdcdff5c`，`origin/main` 與 Pages 最新成功 SHA 為 `a1818ea8e52f9a73cb887d35e2a1f7e5a8dd882d`（publish run `52931534297`）。該 SHA 對應 post-deploy run `52931684469` 已取消；最近完整驗收 run `52929324358` 為 680/684，失敗 #209／#458／#460／#461。候選工作樹目前有 45 個變更路徑，未提交；不可把取消 run 或目前候選靜態修正當通過證據。
- **P1 素材首戰門檻候選（未驗證）**：與 4-2「首屏必要素材解碼完成前不露出幾何備援」對照，原流程把兩張海／空 atlas 留到開戰後低優先背景載入，與下方主計畫的首戰 priority gate 要求矛盾。現在首頁仍不載海空圖；單人、教學、真人 P2P／Authority start checkpoint 及 AI 邀戰開局都在場景顯示前以高優先載入兩張圖，失敗時走既有重試遮罩，避免首幀顯示備援。只靜態追過入口，未執行 browser／network E2E、build 或部署。
- **單人預設難度 source check**：首頁 `<select id="ai-difficulty">` 預選 `easy`，main 初值為 `easy`；單人新局與 AI 邀戰局把選單值傳給 `RTSGame`，教學練習也重設為 `easy`。一般真人局依多人規則使用 `standard`。這修正「預設實際太難」回報的程式來源路徑已存在；未做 runtime 驗收，不把此項擴大成難度平衡證據。
- **P0-2 勢力被動單一來源 source review**：`FACTIONS` 與 `factionBonusDetails()` 位於 `sim.ts`；`scripts/update-faction-balance-docs.mjs` 直接 import 這兩項，並只更新 README 與 `docs/balance-report.md` 各自唯一的 marker block。兩份現行文字均為健國 +10% 護甲、時小 +4% 移速、實幼一般採集 +8%／金屬燃料總 +29.6%／海空傷害 +15%，與 source helper 一致；歷史平衡紀錄另有明確日期，非目前數值真值。沒有第二份程式常數或未標記的目前被動文案。未執行 generator/check，這是靜態比對結果。
- **P0-4 手機常駐資訊 source review**：`beginMatch()`／匯入存檔／重播入口都呼叫 `scheduleMapHelpCollapse()`，10 秒後隱藏提示並顯示可操作 `?`；390px portrait 套用 108px HUD 三列，`#era-time-hud` 固定第一列，選取面板有 `display:grid` 覆寫舊 mobile `display:none`，血條 `min-height:5px`。關鍵命令／資源／戰況小字有 11px mobile override；刪除一條被後續規則覆蓋、容易造成誤判的舊 8px 宣告。來源未見 CSS source-order 遮蔽；390×844 實機排版、擠壓與文字實際可讀性仍未驗收。
- **P0 首頁／零付費連線路徑 source review**：`intro-actions` 的單人對 AI／實戰教學留在主要畫面；地圖及多人／進階選項由預設關閉的 `<details>` 承載，公開邀請／戰績、音訊與多人細項不自動展開。正式版缺 `VITE_SIGNAL_URL`／`VITE_AUTH_SERVER_URL` 時 capture-phase gate 擋下建房、加入、公開配對，邀請前洽談也檢查 Authority；relay-only 由 `rtcConfiguration()` 在 signaling 前拒絕，Worker `/turn-credentials` 不供應憑證。Source test 草稿含 relay-only 零 credential request 與免費直連超時文案斷言；UDP-blocked cross-network fixture 現只接受 direct TCP ICE，TURN relay candidate 明確失敗。未執行或檢查公開 Pages runtime。
- **N-6 變種兵紅邊 runtime cleanup 候選（未驗證）**：原先只檢查原圖一圈透明鄰居，較厚連續 matte 會留下內層紅／黃邊。現改為從透明輪廓種入紅／洋紅與較嚴格黃 matte 的同色連通清除；封閉在角色內的紅色細節不會連到外緣，保留 alpha 原圖不變。新增 `tests/art-matte.test.mjs` 覆蓋厚色邊、黃色邊、封閉內部紅細節與 source immutability，未執行。Canvas 及真實地圖背景仍待發布後目視驗收。
- **N-6 變種兵圖集 v2 候選（已接入 renderer，未驗收）**：新生成原創 RGBA PNG 透明 4×2 圖集，尺寸 1774×887，manifest 已指向 v2；來源與 SHA 已登錄，v1 列為 rollback-only。2027-01-02 imagegen 修邊仍留下可見紅／黃邊並輕微改動角色像素，候選拒絕、不換素材。renderer 改以連通外緣 matte flood 清理；實際 Canvas、遊戲尺寸及多背景尚未驗證。
- **N-6 戰況／死亡／AI 配額候選**：變種命中事件明確帶 `attackerMutated`／`targetMutated`，戰況顯示「變種怪物」，包括變種被攻擊或擊殺。敵方擊殺變種不再經原隊伍回收科技退款；AI 對變種威脅計算反制兵種時也排除原隊伍的變種，避免把怪物算成己方騎兵而少生產反制部隊。人口與一般 AI roster 已明確排除變種。本輪再修正主城淘汰清場：原隊伍主城被毀時保留其已變種的地面怪物，避免按來源隊伍清除；未驗證死亡事件、wallet、軍隊配額、淘汰後持續行為與多人狀態。
- **#209 市場／建場靜態追查**：建場預留、木材兌換、兌換金屬預留與市場啟用條件目前形成可持續補足木／石／金屬的路徑。`aiTurn()` 時代三後先叫機場維護，完工前機場排第一優先，工人池可回收採集／移動／施工工人；`aiBuildBuilding()` 再以完整成本、workpoint、領土／間距 validator 選址。未找到可證明的來源斷點。重新讀 exact-SHA #209 完整 CI log，501 秒末態僅有 era=3／出擊 gate true／無飛機／無機場及可見敵軍；沒有錢包、maintenance calls、site diagnostics 或 worker timeline。候選新增的觀察資料尚未執行，不能臆測根因或宣稱修復。
- **N-6 多人 source review**：`checkpointFor()` 對變種只走當前視野 gate，且 movement route 不列為盟友狀態；battle-event relay 依座標視野判斷接收席，並原樣轉送新變異旗標。未找到「保留原隊伍標籤造成盟友授權／全圖洩漏」的靜態路徑；未跑多人驗證。
- **#209 動態選址 source review**：`aiBuildBuilding()` 至多收 8 個相隔至少 79 的 worker anchors，每個 anchor 測中心點及最多 5×8 個環點；lowland `landSite()` 不重投影 x，只將 y 限在海岸內。spacing／workpoint／正式 validator 拒絕會繼續下一候選，沒有「第一個候選失敗就停止」的可證明早退。固定 HQ anchor 通過開局幾何，但 501 秒前動態建物是否堵完所有候選仍需長局 diagnostics；未找到能支持模擬修改的證據。
- **#458 舊失敗證據與目前候選（來源更正）**：部署 SHA CI 的實際測例是「核警報期間第一組截擊機傷亡時保留剩餘兵力並守住第二條防線」，失敗為核爆事件 1≠2。逐行重查確認 helper 在第二枚警報 setup 中不呼叫 `drainEvents()`，而 `RTSGame.update()` 也不清空事件佇列，因此不是第一枚 setup 事件遺失；第二枚開始 15 秒倒數後舊測例只觀察 220 tick（11 秒），觀察時間不足。候選改為觀察 `NUCLEAR_COUNTDOWN_SECONDS + 1` 秒，並同步記錄 `explodeNuclear()` 呼叫新增事件與來源。此 source/test fixture 修正尚未執行，不能宣稱 #458 通過。
- **Workers Free Authority 容量／錯誤可見性 source review**：Authority 每筆房間儲存先在同一 DO transaction 預留 app row budget，超線會結束房間並清除 seat token；Signal storage mutation 也共用獨立 budget，超線回明確免費停止錯誤。客戶端對已連線房間結束、連線前中斷及一般 close 都不會切到付費路徑。Cloudflare 最新官方文件仍說免費日 rows-written 超線可使帳戶 DO 暫時無法啟動；這種平台層失敗無法由 DO 內部辨因，現有客戶端會明示免費服務中斷且不轉付費。app cap 不等於帳戶總額保證，容量與錯誤畫面仍待部署驗收。
- **#460 三波攔截 static review**：重讀目前候選的 assignment／reservation、攔截命中、爆炸來源 wrapper 及逐 tick drain。`aiRespondToNuclearWarning()` 只把仍存活且帶核彈／有效strike route的 B-2 列為 threat；dead／已取消目標會釋放 reservation；live firing gate 與 forecast 共用傷害、攻擊距離及友軍建築 hold-fire。測例逐波保留六機派遣門檻、命中樣本、精確 blast/source 配對和 tower 存活門檻。未找到新的靜態差異；舊 `strait/0s/x200` runtime root cause 仍未定位，不能宣稱 #460 通過。
- **#461 遠距攔截診斷修正（候選、未執行）**：舊 fixture 在波次間隔／等待核警報期間會累積 hit events，到正式防守窗才 drain，較早命中被錯標成 drain 當下 tick，HP 也讀成當下值。現改成每次 `game.update(.05)` 後立即收 allocator 與戰鬥事件。collector 現保留 reachable 與拒絕理由，按 target/reason/defender 彙總 tick 數、首末 tick、groupSize 和 requiredHits。來源追查發現同 tick 同一 defender/target 可能先記 reachable、後記 capacity-full／committed-post；原診斷 key 會互相覆蓋，現把 reason 加入 key，保留兩種判斷。只修診斷可觀測性，沒改模擬／存活門檻；未執行。
- **#461 遠距續航／deadline source review**：對角測例攔截器沒有 `guardPoint`，三波都由有效 threat roster 動態派遣；live unit loop 在核防禦預約仍指向有效 B-2 時略過普通續航返航，敵機死亡／解除威脅後由 AI response 釋放預約，下一 tick 才恢復返航條件。Forecast 使用同一 B-2 release-fuel threshold、實際倒數與 `.05s` step；未發現「攔截器燃料先到期」或 B-2 預測期限與 live 不一致的可證明路徑。舊跨圖失敗仍缺 runtime timeline，不能宣稱 #461 通過。
- **本輪 #461 群組容量／重新平衡候選修正（未驗證）**：`interceptorGroupSize()` 原本把尚未建立核防 reservation、但 `targetId` 已指向另一架有效 B-2 的所有截擊機算成可用火力。後續波次因此可能用忙碌飛機降低所需命中數；若完全排除這些飛機，又會低估可從超額編隊移交的預備機。現只把本次 defender、同一目標 reservation、無其他 active B-2 assignment 的飛機，以及超額來源編隊中尚未 reservation 鎖定的飛機納入容量預測。射程、傷害、攔截期限及建築安全門檻未改。只完成靜態來源修正，未跑測試；#461 仍未通過或發布。
- **普通指派轉核防 reservation source review**：既有 active B-2 的一般 `targetId` 先經 `canInterceptorReach()` 重算，計入 assignment roster；重新平衡後才補 `nuclearDefenseTargetId`／lease。失去 active threat 時 `releaseNuclearDefenseReservation()` 同時清空 target、lease 與路徑。靜態未見初始化順序或失效 lease 遺留缺口；未跑測試，#461 仍待 runtime timeline。
- **#209 airfield economy source review**：era 3 缺場時 `aiTurn()` 優先嘗試緊急機場；一般採集／訓練保留機場成本，機場施工腳手架存在後解除一次性建場 reserve。市場先補必要木材，`metal-wood` 支出須留下機場金屬，food-metal 目標也包含缺木時的換木成本。靜態未找到必然令 501 秒前不能建場的資源競用斷點；diagnostic candidate 仍需實際長局值確認，不能推定 AI 一定攢足資源或出機。
- **#209 501 秒失敗診斷 source review**：既有困難 AI 案例記錄 `aiTurnCalls`／`airfieldMaintainCalls`、wallet／HQ 區資源、可負擔變化、建場支出、precheck 與站址 rejection histogram、worker eligibility／位置／route、施工點及 5 秒進度。預算阻擋資料按 `unitType + blockedResources` 彙總總次數、首末 tick，並保留最早與最近 4 筆樣本。另發現 `airfieldAttempts` 原僅每 60 秒或成功／affordability 改變時保存；現加上 worker eligibility 與完整 site diagnostics signature 變更觸發保存，避免末段選址拒絕狀態未進摘要。未執行案例；仍需失敗末態確認診斷能區分未派工、reserve 擋支出、選址／validator 全拒與施工停滯，#209 根因與修復未證明。
- **公開 Authority 設定缺失 fail-closed 候選（未驗證）**：正式版設定錯誤現在同時檢查 `VITE_SIGNAL_URL` 與 `VITE_AUTH_SERVER_URL`；Authority URL 缺失時，建立／加入／公開配對按鈕與邀請前洽談都明確停止，避免意外退回 P2P。Pages workflow 已提供兩個 URL，故目前設定不變。`toggleMatchmaking()` 現在依 `VITE_AUTH_SERVER_URL` 優先建立 Workers Free Authority 待命房；本機 AI 模擬繼續，待命房本身保持未開戰，訪客接受後才由 Worker 建立新真人局。無 Authority URL 的開發 fallback 仍使用免費 STUN／P2P。靜態核對 Worker `publish-invite` 只拒絕已真正開戰的房間，未見「本機 AI 已開始」被誤判為 Authority 房已開戰；未驗證實際多瀏覽器流程。
- **Authority AI 等待公開邀戰協定候選（未驗證）**：中途邀請改建 Workers Free Authority 待命房；AI 等邀時本機模擬與指令維持可用。訪客沿 Authority 加入前洽談與入席；房主等待通知經 Worker relay。接受由 Worker 待命房開全新雙人局，不傳 AI 局快照；婉拒會釋放訪客席位、發離席通知並保留公開邀請。滿載／訪客離線拒絕會回邀請狀態；start 拒絕時恢復準備狀態並保留可重試／婉拒視窗。`startRoom()` 以 DO 內序列佇列檢查同時戰局上限。只靜態 review，未跑測試／E2E／build／部署；Workers Free 配額、重啟與多瀏覽器流程未驗證，免費額度耗盡不轉付費。
- **階段 1-1 Authority 連續性 source review（候選、未 runtime 驗證）**：任何 Authority seat 連線時 Worker tick 持續推進；離線 seat 由 `aiTeams(room)` 接手。每 150 ticks（7.5 秒）及終局持久化完整 game/replay/action-dedup。DO restart 依 room index 還原 checkpoint、seat token 與回合，重建每 seat snapshot hash；重新連線時只用原 reconnect token 進入已開戰房，`acceptSeat()` 先更新 AI roster 再傳 `checkpointFor(seat.team)`。沒有 token 的新玩家被拒，避免用舊房號插入戰局。持久化失敗的 action 會回滾 game/replay/dedup，所有寫入錯誤共用 `failRoomForPersistence()` 關閉席位、發 `room-ended` 並移除記憶體房間；disconnect save 也經 `persistRoom()` 走相同 fail-closed callback。未找到來源斷點；房主斷線後 60 秒續局、Worker 實際重啟、免費配額耗盡與逐席視野均未做部署 runtime 驗收。
- **Authority 待命房終止與舊房號候選（未驗證）**：Authority AI 邀請房收到免費額度耗盡 `room-ended` 時，UI 清除應戰／分享邀請／就緒面板與 stale peer 狀態，關閉多人旗標且不開戰場暫停遮罩；本機 AI 局保留可操作，邀請按鈕可重新建立免費房。Worker `joinRoom()` 拒絕沒有原席位 reconnect token 的新加入者加入已開戰房間，原席 token 重連仍可取得當前 seat checkpoint；README 已說明此限制。只靜態 review，未跑測試／E2E／build／部署；需驗證 Worker room-ended 和 token reconnect 的實際流程。
- **#2-2 前五分鐘接敵 source review**：標準 AI 在 `time>=200` 時選 3–4 個既有地面作戰單位巡察，向最近敵 HQ 前進至約 320 單位；一般 HQ 視野半徑為 380，設計上可讓玩家基地先看到這支小隊，且不提前下達全面攻城。Isles 另以本島巡察／運輸前哨處理。此 source path 已存在，未找到新的程式缺口；地形導航、實際 300 秒內接觸與玩家視野仍須候選 runtime 證據。
- **下一個開發工作（#460／#461 多波核打擊防線）**：階段 1-2 snapshot／hash source review 覆蓋分片失敗、hash mismatch、worker 重送與 UI 操作鎖；沒有新傳輸來源缺口，8 席／跨網／Worker restart 仍待 RC 驗收。#209 靜態確認緊急機場與 dead-scaffold refund/retry 路徑；舊失敗 run 缺建場末態，未能證明修復。#458 核爆函式對每個 pending 爆心新增事件，雙 warhead fixture 等過第二個 15 秒倒數且按事件 index 對來源；未發現新產品程式分歧。現追 #460／#461：`aiRespondToNuclearWarning()` 位於本 tick unit movement 後、projectile loop 前；forecast 將既有投射物先推進一 tick 到 post-movement 目標，再按同一 `STANDARD_PROJECTILE_SPEED` 與 `step+4` 命中門檻推演。另確認每個 forecast future tick 都先把模擬 B-2 座標同步到未來當前位置，再計算 `nuclearShockFactor` 與 target speed，未發現沿用初始座標的速度錯估。發現並修正一處 route-stage 預測缺口：live B-2 在轉向點距離不超過 `max(mission turn radius, physical turn radius) × 1.5` 且剩餘續航不高於 60 秒時，會放棄短轉彎，改走 `b2LowFuelRecoveryRoute()` 並結束本 tick；forecast 原本只等 heading alignment，仍沿舊 turn waypoint 推算。現在 `canCloseWithinWarning()` 在相同距離／續航條件下呼叫 `rebuildForecastIngress(true)`，並略過該 tick 的 B-2 移動，與 live recovery 對齊。另修 release tick ordering：live B-2 穿越爆心線後立即建立 15 秒倒數；當截擊機本 tick 排在 B-2 後，live cooldown 會立即依核警報狀態更新。forecast 原本只記 `releaseElapsed`、下一 tick 才建倒數，現於同一 segment crossing 同步寫入預測 countdown／aim，讓後更新的截擊機走相同 cooldown gate。兩處均為 source-based 修正，未跑測試／模擬，#460/#461 未驗。續查 runway capture、turn alignment、ingress passed／near-turn／pass capture、missed-release 與 swept-point release；門檻由 live／forecast 共用 helper 或同值輸入，倒數／停戰延長／impact deadline 目前也未見新的來源差異。這是靜態覆核，不證明 #460/#461 真正攔截成功。已靜態覆核 #461 allocator 的可用編隊容量、reservation 與 required-hit roster；忙碌於其他 active B-2 的截擊機不再當免費火力，尚未鎖定且可自超額編隊移交者才列入候選，未發現需再改分配規則的證據。此結果仍不是 runtime 攔截證明。另 N-6 新透明 4×2 圖集 v2 已接入 manifest，舊素材保留；畫面與 alpha/小尺寸步態未驗。下一步完成其餘開發期未收斂項；#209 候選診斷已補到保存策略，市場換資源靜態未見可證明死鎖。待所有開發完成後，在統一 exact-SHA 驗收中讀取末段診斷，依實際失敗證據修正根因。完整改善、單一 RC、Pages `main` 與 exact-SHA 驗收仍是目標；42 dirty paths 全數保留，不跑測試／E2E／矩陣／smoke／驗收 build。零付費不變：Workers Free／STUN／直連，無 TURN／升級／訂閱／自動計費。

## 20 秒續接摘要

- **本輪 #460/#461 攔截血量預測候選**：三處 reachability／group sizing 曾以基礎 `UNIT.b2.hp` 封頂；實際 B-2 建立血量會乘所屬勢力 armor 與航空科技 1.18，因此健國或有航空科技的 B-2 可能多吃傷害，預測少算 required hits。現在三處共用 `nuclearDefenseHealthTarget()`，以 `min(current hp, maxHp, UNIT.b2.hp × faction armor × aviation factor)` 為可攔截耐久；人工高 HP 警報 fixture 仍封頂到合法設計耐久。只做靜態核對，未跑測試／模擬／build／部署；#460/#461 仍未驗收。
- **完整目標**：完成本文件所有改善與缺陷 → 收斂成唯一候選 → 發布 GitHub Pages `main` → 對同一 deployed SHA 做完整驗收。任一 gate 未通過就回開發，不能宣稱整體完成。
- **查證時間／當前階段**：2027-01-01，開發期；不跑 tests、E2E、平衡矩陣、smoke 或驗收 build，不提交／部署遊戲候選。最新 Pages publish run `52931534297` 成功部署 `a1818ea8e52f9a73cb887d35e2a1f7e5a8dd882d`；最近完整 exact-SHA run `52929324358` 為 680/684，失敗 #209/#458/#460/#461；後續 `52930115901`、`52931684469` 均取消。本機 `main` HEAD `75beb05`，`origin/main` 為 `a1818ea`，工作樹 39 個 dirty entries 全數保留。
- **免費限制**：不啟用或購買 TURN，不訂閱／升級、不接受自動計費。公開多人候選走 Workers Free Authority；額度耗盡就 fail closed 並提示。免費 STUN／直連受限 NAT 可能無法連線，必須如實說明。
- **零付費硬限制**：沒有付費計畫、訂閱、升級、購買 TURN 或自動計費；只用現有免費 Workers Free 與免費 STUN／直連。免費額度／NAT 無法支援時明確回報並 fail closed，不採付費 fallback。Authority DO 跨重啟 UTC 預算為 50,000 列／日（45,000 一般／5,000 清理保留）；固定 global Signal DO 為 30,000 列／日（27,000 一般／3,000 清理保留）。合計 app hard cap 80,000，但帳戶其他 Worker／DO 用量、平台 metadata、requests／CPU 不可由本應用完整觀測；health 明示 `accountQuotaGuarantee:false`。
- **零付費文件一致性覆核**：multiplayer report 原有一條未標歷史的「目前 runtime 驗證 `VITE_ICE_SERVERS`」敘述，與 `rtcConfiguration()` 明確不讀該變數的現況矛盾；已改為歷史行為，並記錄現行只用內建免費 STUN、拒絕 relay-only，Node Authority 只收 STUN 設定。未跑測試或驗證部署 bundle。
- **本輪零付費連線提示候選**：舊 TURN 相容端點回 503 時，錯誤文案曾像是中繼尚未設定；現明確說明依零付費政策不提供 TURN、受限 NAT／封鎖 UDP 可能無法加入，並建議改用其他網路。只做靜態檢閱，未跑測試／驗收；仍未發布。
- **本輪 #458 爆炸事件觀察候選（根因更正）**：exact-SHA run `52929324358` 的失敗為核警報第二線 fixture 預期兩個核爆事件、只觀察到一個（1≠2）。舊 fixture 在 `updateUntilNuclearWarnings()` 讓第二枚開始 15 秒倒數後，只觀察 220 tick（11 秒）；而 `RTSGame.update()` 不清空 `events`，setup 階段已產生事件會留待 `drainEvents()`，所以「setup event 遺漏」不是原始根因。候選已將末段觀察窗延至 15 秒倒數加 1 秒，並以 `explodeNuclear()` wrapper 逐次記錄來源與新增事件；保留原來的兩枚 B-2、兩組防線、命中／爆心／目標 HP 斷言。只做源碼追查，未執行，#458 仍待 exact-SHA 驗收。
- **本輪 #209 已定位死工地分支並修正候選**：失敗 run `52929324358` 的原始日誌只證明 501 秒時 AI 已到時代 3、沒有空軍或機場，無施工診斷。靜態追目前候選找到確定缺陷：未完工機場有正 HP 時 `emergencyAirfield` 為 false；若失去所有合格建造者或無合法施工點，原分支不取消它，AI 會一直卡在該工地。現在改以「尚無完工機場」判定取消並退還未施工材料；既有未執行回歸草稿涵蓋原建造者死亡。已靜態核對 `cancelConstructionInternal()` 會退還未施工成本並清除 worker assignment；下一次 `aiTurn()` 先重試機場，且缺完工機場時可接手其他工地的工人。這證明恢復路徑已接通，沒有證明 500 秒首個空軍目標 gate 通過。尚未執行測試。唯一下一步：沿 #209 `airfieldAttempts` 的 era-3 wallet／affordability 時間線，靜態核對建造預算與市場交易門檻是否能同時補足機場缺料。
- **本輪 #209 資源鏈靜態核對**：機場成本為木 220／石 120／金屬 180；缺機場成本已進入建築 reserve、採集 `resourceGoal`、升時代支出 gate 與市場 `tradeReserve`。市場先檢查木料缺口，再保留機場金屬底額與換木成本；食物換金屬亦保留食物底額。未找到可證明的代碼層資金閉環。新增 optional `aiAirfieldBudgetDiagnosticObserver`，只有當合併 reserve 擋下支出且其後會跌破機場成本底額時回報；501 秒 fixture 收集最多 128 筆到失敗末態，未改購買／建造決策。未執行，真實長局預算原因仍待證據；不能據此宣稱 #209 通過。
- **本輪 #460 wrapper 去重與 forecast/live 移動覆核**：三波測例的外層 `explodeNuclear()` wrapper 在核爆連鎖時會再次看到內層新增事件；來源計數已改以 event object identity 去重。每次 assignment timeline 也直接呼叫共用 `nuclearInterceptWouldThreatenAlliedBuilding()` 記錄 live `unsafeShot`。靜態比較 `advanceDefender()` 與 `move()`：固定翼轉向率、停止距離、攻擊軌道半徑／相位共用同值公式；空中單位不受建築阻擋，`strait/0s/x200` 幾何未見碰世界邊界的明顯分歧。尚未發現可證明的 forecast/live movement mismatch；測例／模擬未執行，#460 根因仍未證明。唯一下一步轉查 #461 對角遠距來襲的 reserve 航程預測與 live 攔截窗口，來源診斷仍未執行。 本輪另靜態對照 `fairOrder`、攔截機 cooldown 遞減、forecast/live 共用 hold-fire predicate、fixed-wing orbit 和 projectile phase；forecast 的預存飛彈先推進一 tick，再與未來 unit phase 後的 homing projectile loop 對齊。未找到新的可證明差異；舊 SHA 缺少 #460 failure timeline，新增候選診斷未跑，仍不可宣稱 #460 通過。
- **本輪 #461 fixture／forecast 靜態候選**：遠距三波測例把 B-2 HP 暫設 1,000,000 以形成警報，卻未在六機分派後還原 `UNIT.b2.hp`；攔截傷害不可能擊落此人工 HP，現於 roster assertion 後恢復正常 HP。曾假設 forecast 比 live 多一個守點 pre-release 擋射條件；續查 live firing 分支確認規則相同（committed nuclear intercept、尚未 countdown、仍在 release 前皆 hold fire），已保留 forecast gate，沒有模擬規則改動。另核對 forecast／live 投射物均追逐目標本 tick 座標、按射速與剩餘距離步進，`step+4` 命中門檻相同；尚未證明 #460 失敗根因。`interceptorGroupSize()`、`canCloseWithinWarning()` 與 reservation commit 使用同一批可用 defender IDs，group size 不超過 6，required-hit 以該 size 重算；未見計數差異。唯一實作候選仍是警報與六機分派後恢復 B-2 正常 HP；只做靜態檢閱與 `git diff --check`，未跑測試／模擬／build／部署；#461 仍未驗收，零付費限制不變。
- **本輪 #460／#461 攔截預測與實際安全圈共用**：靜態逐項核對預測與 live hold-fire 的目標速度上限、彈丸相對閉合速度、額外一 tick 預留、友軍判定及核爆／建築半徑後，將共用條件抽成 `nuclearInterceptWouldThreatenAlliedBuilding()`，兩條路徑傳入各自當前／預測座標。消除未來公式漂移風險；目前未證明這是公開失敗根因，未執行驗證。
- **本輪 #460 reservation 生命週期修正候選**：exact-SHA 首例仍為 `strait / 0 秒間隔 / x=200`，舊 TAP 只有目標存活斷言，沒有分派／爆心資料。逐 tick allocator／爆炸診斷尚未執行，不能把該舊失敗歸因於彈速或 safety gate。另由 live allocator 查到確定的相鄰缺陷：B-2 被擊落或取消後，攔截機保留對已非威脅目標的 18 秒 reservation；若下一波在 lease 到期前進入，整組仍被跳過。現在在每次核防回應先釋放不再屬於 active threat 的 reservation，並在既有雙警報案例加上「首波清除後立即轉守次波」斷言。未執行測試，不能宣稱 #460 首例已修復；開發期不跑測試。
- **本輪 P0 手機 HUD 靜態覆核**：原選取條只在單選時渲染，框選多個單位後雖保留 7px 槽位，卻沒有實際血量填充，和手機「血量常駐可見」目標不符。現改成多選時計算所選單位／建築的總 HP ÷ 總最大 HP，仍保留單選時訓練、拆除與 B-2 倒數條。CSS source order 也確認手機資源／命令／戰況文字及選取小字最後覆寫為 11px，portrait `#era-time-hud` 排在頂列、選取血條設 `min-height:5px`。這只證明宣告存在；未跑測試或手機實機驗收，390×844 仍待完整候選發布。
- **本輪 P1 前期接觸回歸條件收緊**：原「200 秒偵察小隊、300 秒前接敵」案例從 tick 0 起接受任意可見敵軍，可能把開局已在視野內的其他 AI 單位誤計為偵察成果。現只把 200–230 秒實際掛有 patrol 的小隊 ID 收進集合，並要求 200 秒後、300 秒前由同一集合中的單位進入玩家視野；保留 3–5 人派遣與不提早解鎖總攻斷言。未執行測試；需後續確認標準難度兩種核能設定及真人視野結果。
- **本輪 N-6 霧層事件隱私候選**：變種單位保留原隊伍標籤，原隊伍可能因此收到不可見座標的戰鬥、治療、回收等事件與音效。checkpoint 與多人音效現共用 `battle-event-visibility.ts` 的接收席規則：座標事件依當下視野，全圖核警報與來源席核爆結果保留；本機／遠端核爆結果計時也移到視野 gate 之後，避免隱藏核爆改變結果等待狀態。已補未執行回歸草稿：hidden hit／heal／recycle 應濾除、可見 shot／無座標 team warning／global alert／來源席核爆結果應保留，並檢查音效共用 helper 及核爆計時順序。未跑測試或多人實機；僅為候選，N-6 尚未完成驗收。
- **工作樹**：目前遊戲 repo 有未提交程式、計畫、素材與回歸草稿，包含多人／AI／核能候選、N-6 新素材及 `docs/.backups/`；全部保留，不 reset、不混入無關變更。候選尚未收斂。
- **最近實作／下一個 code change**：#209 靜態核對機場優先派工、工人 roster／死工地重選、reserve 與低地雙席資源節點；未找到新可證明死鎖。回歸草稿含保留金屬交易案例和最多 96 筆、每 5 秒採樣施工時間線。#458 event call trace 已核對同步 push／停戰 guard。#460 每個呼叫的所有新核爆 events 都映射到 callId/index/座標/team。#461 現增逐 call event provenance、hit／爆點診斷與原攔截／目標存活門檻；來源配對已改成 team+座標 multiset 一對一計數，避免重複爆點多筆事件共用一筆來源。setup events 保留至 final drain；`update()` 不清 events。全部未執行，不能宣稱 #209/#458/#460/#461 通過。最新 #461 靜態比對找到一處 forecast/live 差異：預測曾在 B-2 飛越 release line 後、模擬核倒數欄位建立前，就套用攔截機緊急冷卻倍率；live loop 只在 `nuclearCountdown` 已存在時加速。現改依 `simulatedTarget.nuclearCountdown` 判斷，避免受核震減速時高估可發射次數。此修正及既有 #461 全量命中／來源斷言尚未執行。續查 #461 B-2 續航閘門：forecast 與 live 共用 `b2MissionReleaseFuelThreshold()`，且都在 pass 前按當下任務航點、朝核爆點剩餘距離及速度加 2 秒轉向裕度；未見可證明差異。reservation 也會在目標不再是 active threat 時立即釋放，每秒重新驗證仍有效的遠距承諾，失去可命中視窗即解除並重分派。這些是靜態對照，尚未證明案例執行通過。更新順序靜態對照：live 為單位迴圈 → 核防分派 → 投射物迴圈；forecast 從本 tick 尚未移動的既有 projectile 起步，先按 live projectile phase 推進一次，再模擬未來 unit/projectile ticks。倒數最後一 tick 的 projectile hit 不計為攔截，與 B-2 在 unit phase 歸零爆炸一致。尚未執行；B-2 death／detonation reservation 靜態對照：`damage()` 在 B-2 死亡時清除彈頭並同步核爆；當 tick 的 allocator 若早於 projectile death，只會保留到下一次 response。下一次有 active threat 時，allocator 先用 active bomber ID 清理舊 reservation，再於同一 pass 重新分派；無威脅期間保留到期不會阻擋新波，因新波觸發 response 時先清理。未見需改模擬的新差異。本輪續讀 #209 `aiEligibleAirfieldBuilder()`、`aiMaintainBuilding()`、`aiBuildBuilding()`、`build()` 與施工 tick：緊急時代三建場會納入採集／移動／施工中的可用工人，清除舊 building assignment 後再走正式 build，工地按 ID roster 算 work point，路線停滯後取消失效工地並重選；靜態未找到可證明的 roster→site→arrival 斷點。新增 N-6 分席座標事件濾霧 regression source 草稿，未執行。本輪核對 failure timeline 已足以區分無合格工人、無合法站址、派工後未抵達、抵達後未施工，沒有證據需要再補欄位。下一步靜態覆核 #458 explosion wrapper 對 B-2 death、倒數歸零、核電廠及連鎖爆炸所有 `explodeNuclear()` 來源和 setup／正式 event drain 覆蓋，再續查其他 failed gate。開發期不跑 tests／E2E／矩陣／smoke／驗收 build，不提交／部署遊戲候選。HEAD `75beb05`、origin/main／Pages `a1818ea`；39 個候選 dirty entries 保留。零付費硬限制不變。
- **玩家回報的建物受擊亮暗候選修正**：`buildingLayers()` 的低耐久火焰原以 Canvas `screen` 混合模式逐幀加亮底圖，且亮度每秒振盪 11 次、幅度 12%；現改用 `source-over`，振盪降為每秒 8 次、幅度 4%，保留火焰／煙霧與輕微自然變化。既有 DEV E2E fixture 會走普通攻擊命令與 `.42` 起火門檻，並採集建築遠端六處畫布亮度；未執行，尚無可證實的 runtime root cause，也未在 GitHub Pages 部署驗收，不能宣稱已修好。
- **核彈地面反制操作提示候選**：模擬允許 `aa-vehicle` 以地面防空火力攻擊 B-2；核警報原只寫「防空部隊」，已改成點名「防空砲車」，讓沒有空軍的玩家能直接找到下令對象。此文案調整沒有驗證實際倒數內可否擊落，仍需地面-only 情境與 deployed SHA 驗收。
- **階段 0–2**：0-2 勢力數值已由 `FACTIONS` 產生文件；首頁開戰按鈕已移至勢力選擇後，地圖與多人／進階設定改為收合候選；手機 HUD、教學和標準 AI 早期偵察已有程式／回歸草稿。均只有靜態證據，部署 runtime gate 尚未驗收。免費 Authority、snapshot 分片／hash、戰績與封鎖仍需逐項完成或取得足夠證據。
- **本輪階段 1-2 同步候選**：Guest 本機 selection 已排除於同步 `stateHash()`，checkpoint 原始完整性 hash／restore 驗證仍保留；Authority WebSocket 收件端已接入既有 transport fragment 組裝器。Worker 分片逾時／衝突會要求完整 checkpoint，超過 1.3M 字元則回報免費上限並關席。續查修正多個同步缺口：已建立 Authority 連線收到 terminal error 會立即關閉 DataChannel／socket；Worker 1009 超限 close reason 即使 error frame 遺失仍分類 terminal；client 的 resync 請求以 room code＋roundId 綁定並中央合併節流，未收到 checkpoint 前每 2.5 秒重送，避免 Worker 節流或終局快照遺失後沒有後續 delta 觸發恢復；接受 checkpoint、結束房間或換至其他房間後取消重送。完整 snapshot／delta 的非法 tick 不再被 guard 靜默丟棄，而是要求重新同步；Worker 另以席位為單位限制 full-resync 每 2 秒一次。Node Authority 原先在 start／snapshot 發送失敗後仍推進每席 delta 基準，現只在 `send()` 成功時記錄基準，避免下一份 delta 以訪客未收到的 checkpoint 為底。Worker restore 會以當前 simulation checkpoint 重建分席 hash history 並清空舊 delta base，重連先送完整的當前協定 checkpoint。P2P host 以 peer 維護同一組 cache；peer-left 逐項清除，重連強制完整 start checkpoint，新回合及 host promotion 清空全部 cache，未找到跨席／跨回合舊基準路徑。另修正 checkpoint hash 契約：restore 對 v8–v19 都驗證收到的原始序列化 state hash，包含 local selection；遷移後 replay 起始 hash 再使用無 selection 的同步 `stateHash()`。handoff 接收／接手端改以還原後 checkpoint hash 比較，避免把帶 UI 選取狀態的完整 handoff checkpoint 誤判損毀。通過 node syntax/diff 靜態檢查，未跑存檔／handoff runtime。Worker close 後撤銷 session/socket、空席改由 AI 接手，舊 socket action 不通過；room-ended UI 清重連 token。均為候選，未跑測試／多人 runtime。
- **本輪 action dedup 靜態覆核**：P2P／Node Authority／Workers Authority 都在套用 action 前驗證 `requestId`、round 並用席位＋round＋ID 查表；Worker 成功與拒絕結果均存進 room checkpoint，存檔失敗回退模擬、replay、停戰與 dedup table；restore 全量驗證並拒絕超過 500 筆。既有測例草稿涵蓋空 ID、FIFO 淘汰、snapshot restore 與 Worker crash-restart；未發現可由程式證明的新缺口。這只是靜態追線，不是執行驗證。
- **階段 1-3 公開戰績重送候選**：訪客與房主以前只送一次席位確認；連線中斷或 ACK 遺失會讓 Worker 永遠等不到該席。現在 host 與 guest 每 2.5 秒重送到收到 Worker 確認／拒絕；斷線清除本機節流，host 與 guest 都由常駐畫面 loop 每 2.5 秒恢復重送。Worker pending／created／duplicate／conflict／reject 回覆帶 room code 與 roundId；客戶端狀態鍵為 `${roomCode}:${roundId}`，避免第二房間的 round 0 被前房間狀態擋掉。Worker 同 round fingerprint 冪等，不同內容拒絕覆寫。已補未執行 source／Worker E2E 草稿。
- **本輪階段 1-3 席位同意候選**：靜態追蹤發現 Worker 重連時會以新 clientId 重算公開戰績同意，可能把「公開邀請前已加入」的席位改成同意。現在首次加入狀態固定記錄在 Worker 房間席位，帶有效 seat token 重連只恢復原同意值；新增「先私下加入、斷線、邀請公開後用新 clientId 重連」的未執行 Worker E2E 回歸草稿。`node --check` 與 `git diff --check` 通過；未跑測試、E2E、build 或部署。
- **本輪階段 1-3 房主接手候選**：房主在公開邀請戰局中斷線、訪客接手後，Worker 原會繼續要求已離席的原房主確認戰績，讓公開記錄長期停在 pending。現在 Worker 接手時清除 `publicMatch`、通知新房主及其他訪客；客戶端停止提交、清除從 checkpoint 還原的舊 host consent 並顯示公開戰績確認已取消。公開戰績確認狀態按 roomCode＋roundId 隔離，rematch 增加 roundId、新房間用新 code，靜態覆核未見跨局重用。新增公開邀請房主接手的 Worker／network E2E 草稿；同時修正 Worker E2E 兩段 handoff 測例混用房間變數名。靜態語法／diff 通過，未執行測試或部署。
- **房主接手 ACK／重送與 epoch 候選（零付費）**：發現 Worker 升任新房主後只送一次 `host-promoted`，沒有等遊戲端成功還原 checkpoint 的確認；若 promotion 或 ACK 遺失，Worker 與客戶端可能永遠停在不同角色。現把 promotion 暫存於新 host 的 Worker attachment，沿用既有免費 `ping` 心跳重送同一訊息；attachment 在每次 Worker 訊息入口以 `deserializeAttachment()` 還原，重啟後會保留 pending promotion。客戶端只在 checkpoint 還原成功後 ACK，重複 promotion 只重送 ACK、不重跑還原；缺失／不一致證據會在角色轉移前拒絕並安全結束。Worker 只接受 round、tick、epoch 與 ready／position hash 全相符的 ACK；其他玩家的 `host-changed` 延至 ACK 成功後才收到，未確認時不切 topology。另發現跨連線延遲的舊 `host-changed` 可把 client 拓撲退回前任；Worker `joined` 現提供目前 leader epoch／peer，seat-token 重連沿 Worker 同一房間席位回傳目前值，客戶端追蹤 epoch 並拒絕舊 epoch。Worker regression 草稿檢查心跳重送、未確認不切換、ACK 後通知及重送停止；network 草稿涵蓋缺失 evidence、舊 epoch 延遲和以高 epoch 重連；Worker E2E 草稿另覆蓋接手後釋放 p2 舊 socket，再以原 seat token 重連取得 p2 與目前 epoch／p1 leader。未執行測試、未部署，不能宣稱房主接手可靠性已驗收。沒有 TURN、訂閱、升級或自動計費變更。
- **N-6 變異怪物候選（開發中、未驗證）**：舊階段 gate 已由「完成全部開發後統一驗收」流程取代，不再暫停 N-6。候選已有首次進入焦土即轉化、玩家控制隔離、跨陣營攻擊、點陣 WebP 動畫與 checkpoint/replay 同步；攻擊距離 220。焦土半徑 320 大於致死半徑 260，重疊爆心保留各自完整圓區，舊 checkpoint 半徑遷移到 320，焦土 cap 128，protocol/local save v21 並讀 v8–v20。舊 replay v1–v4 延用舊焦土半徑、去重、cap 與單位死亡 hash，新 replay 升 v5；Worker 恢復舊 replay 後改從當前遷移 checkpoint 開始續錄，避免輸出混合規則。素材生成紀錄與原始 prompt 已由本機 session artifact 找回，清冊改為 documented original generation；整數 cell crop 已落地。未跑測試／build／deploy；遊戲尺寸動態、生命週期／多人一致性與可存活變異帶仍待統一驗收。
- **本輪靜態核對完成**：raw checkpoint hash 與同步 `stateHash()` 的用途已沿 local save、replay 起點、分席 checkpoint、delta 與 handoff 比對；host promotion 清空各 peer checkpoint/hash/resync cache，下一輪 150ms host loop 因無 previous checkpoint 對每個在線 peer 送 full checkpoint。只代表程式路徑成立，未驗證網路時序。N-6 舊摘要已更正：已有部分變種候選程式與素材，但仍缺生命週期／迷霧／多人／視覺／效能完整覆核，且依目前流程先完成開發，統一驗收留待候選收斂後。
- **首頁首屏靜態覆核**：收合區由 `main.ts` 初始化動態建立；template wrapper 試改已撤回，沒有重複 details。開戰鈕先於地圖／進階設定；只做 source path 確認，尚未驗證 10 秒可達或畫面。
- **免費連線 fail-closed 靜態核對**：P2P ICE 只接受 STUN 並在 relay policy 下拒絕；Authority Worker 持久化失敗終止房間，超傳輸上限會關閉失去同步的席位，client 顯示無付費 fallback。這不證明 Free quota／CPU／8 席容量或實際跨網成功；須保留為 exact-SHA 驗收項。舊 TURN 憑證／relay-only 提案已標成撤銷。
- **手機 HUD 裁切候選**：`.selection-panel #selection-detail` 在 390px 直向可承載較長 B-2／戰鬥說明，原先沒有高度上限，可能把選取面板與 5px 血條向下擠出 bottom HUD。現設為三行左右的捲動區（11px、line-height 1.35），保留清晰血條列；只有 CSS 靜態證據，未做實機／瀏覽器驗收。
- **B-2 瞄準模式生命週期候選**：核打擊模式啟用後，清除選取／改選編隊／B-2 停飛、未裝彈或進入倒數，原本可能留下全域 pending flag；按鈕會隱藏，但地圖左鍵仍被瞄準模式攔截。現於 HUD 刷新時核對唯一選取 B-2 的存活、停放、彈藥與倒數狀態；失效就清 pending，既有 marker toggle 隨之收起。未執行測例或操作驗收。
- **B-2／固定翼命令靜態覆核**：B-2 玩家單位在一般航點流程被排除自動尋敵；只有 `nuclear-strike` 命令建立帶 aim／pass stage 的權威航線，實際移動線段穿越 release corridor 才啟動核倒數。固定翼進入攻擊圈後每 tick 執行 moving orbit waypoint，再依射程／冷卻開火；sortie threshold 才改返航／整補。未發現可證明的空中停住或普通右鍵自動投彈路徑；未做 runtime 操作驗證。
- **Authority 公開戰績候選（未驗證）**：Worker 在公開邀請開戰時保存公開場次與逐席「從公開邀請加入」同意狀態；至少兩名真人、每位非房主真人確由公開邀請加入且所有真人暱稱可辨識，才由 Worker 依 `room.game.winner`／draw 結果寫入最近十場。Authority 歷史併入 `/matches`，Authority 記錄 ID 帶來源命名空間以免與 P2P 房號偶合；合併服務失敗的 502 仍帶允許來源 CORS，讓瀏覽器收到可讀錯誤而不是 CORS 假故障；客戶端收到 `match-recorded` 狀態；非公開房、單人對 AI、匿名或未同意真人不記錄。GET/OPTIONS 與 Origin 白名單受限。未做 Worker runtime、隱私操作與 exact-SHA 驗收；本回合沒有付費服務變更。
- **階段 1-3 靜態防偽／濫用覆核完成（未 runtime 驗收）**：Signal Worker 的公開戰績檢查 room＋round、目前連線 actor 與 Worker 簽發席位 token、登記暱稱、公開邀請時席位同意；各真人席逐一確認相同 fingerprint，重送冪等、不同 fingerprint 拒絕覆寫。踢除同時封鎖房間簽發 seat token 與 clientId；加入前洽談和遊戲聊天各有限流，洽談可檢舉／靜音，遊戲聊天可按席位靜音。靜態 source evidence，未執行 E2E／濫用測例；未證明抵抗全體串通偽造。
- **#209 AI 空軍建置候選（未驗證）**：原 failure 到 501 秒時已 era 3、空軍出擊門檻開啟，但沒有空軍單位也沒有任何空軍場。AI 缺少 era-3 機場時會在其他未完工設施派工前呼叫緊急建場；施工者候選可回收低優先工地、採集者與帶一般移動命令的合資格工人。這輪追完靜態鏈：新工地經共用 `build()` 實付材料、綁工；既有工地最多補足三名工人；建築 update 只在工人進入工地工作半徑後增加 progress；完工機場再由 era-3 空軍訓練迴圈按單位成本與人口上限入列。另發現工人改派只清 `target`，未清 A* route／progress／retry／coast-escape；新建與既有未完工工地兩條施工派工路徑現都清除這些舊移動快取，回歸草稿覆蓋路線清理。`hard-ai-expansion.test.mjs` 保留長局資源、前置拒絕、候選預篩、validator、工點及 worker timeline 診斷。續查找到一個派工資格不一致：有未完工機場但尚無完工機場時，`aiEligibleAirfieldBuilder()` 允許普通移動工人，`constructionWorkers` 卻只在完全無存活機場時納入這些人；若原 builder 離開／陣亡，施工架可能無法接回閒置工人；尚未登船的 ferry-reserved worker 也只在完全沒有活機場時才可回收。現以「era 3+ 且無完工機場」統一 worker eligibility 與候選池，ordinary move／未登船預約都能加入未完工 scaffold，診斷計數同步。這是 source-proven candidate fix，未執行；舊 exact-SHA 未驗證，#209 根因及 360–480 秒接敵仍未證明。
- **#209 機場工點／路線候選（未驗證）**：`constructionWorkPoint()` legacy fast path 漏掉 fallback 已有的同島與既有建物 clearance gate；現以共用 `validWorkPoint()` 檢查 terrain、岸距、焦土、同島與 clearance。另陸上舊 A* 航點可能因新障礙持續失效，現在每 tick 驗目前航點線段並丟棄路線重算。`tests/v2.test.mjs` 有 32 方位×3 slot 工點 invariant 與動態建築阻斷航點案例草稿，未執行；均尚未證明公開 #209 長局失敗已解。
- **#209 最新工人／死工地回復候選（未驗證）**：僅存活、未登船施工者決定工位；無工作點立即釋放；工作半徑外 180 ticks 無 A* 剩餘路程或直線進展才釋放。緊急機場若無合法 roster，或所有工人停滯且沒有其他施工／近期尋路進展者，會取消死工地並全額返還未施工材料，避免重派回同一條死路；玩家手動取消 API 保持兩參數、75% 退款及原 replay action。兩種自動回收原因會持續收進 500 秒診斷快照。這些是 source-based 修正與診斷完善；未執行測試／build，沒有證明 500 秒建成機場或接敵。
- **工程地基 4-1 快照註冊候選（靜態覆核完成，未建置驗證）**：`SNAPSHOT_FIELD_REGISTRY` 用 TypeScript `satisfies Record<keyof ..., true>` 覆蓋 `GameSnapshot` 必填／選填欄位、單位、建築、資源、效果、投射物、事件及目前巢狀佇列／移動／焦土／停戰記錄；增刪型別欄位未同步註冊會造成型別檢查錯誤。回歸草稿檢查代表性實際序列化欄位，並對頂層、實體與巢狀記錄注入未註冊欄位後拒絕 checkpoint。未執行 TypeScript build 或 runtime 測試；舊版本遷移、delta/replay/P2P 相容性仍待統一驗收。
- **#458 截擊分組候選（未驗證）**：GitHub run `52929324358` 的原失敗測例在第二個 B-2 進入完整 15 秒倒數後只觀察 220 tick（11 秒），卻要求兩枚核彈結果都已收集；日誌位置為 `tests/v2.test.mjs:1792`，斷言 `both warheads should produce one blast` 回報 `expected: 2, actual: 1`。目前候選把結果觀察改為 `ceil((NUCLEAR_COUNTDOWN_SECONDS+1)/.05)`（16 秒），並保留兩組目標及保護建物末態斷言，另輸出爆點、B-2 血量／倒數、攔截命中與分派時間線。逐點對照現行 `canCloseWithinWarning()`、live firing、`damage()` 與 `explodeNuclear()`：預測／實際攻擊共用射程、速度、命中與安全半徑；載核 B-2 被擊落會在墜落點引爆，核爆連鎖也會先建立 pending blast 再清除受害 B-2 的核彈狀態。沒有證據顯示第二枚核彈狀態被模擬遺失；舊失敗與 11 秒觀察窗不完整相符。#458 目前是測例觀察窗修正候選，不代表實際分組攔截通過，仍待候選發布後 exact-SHA 驗收。
- **#460 三波核防候選（未驗證）**：原 GitHub failure 僅定位 `strait / 0s warning gap / x=200` 的「all three targets should survive」斷言，沒有每波末態、命中或投射物記錄，不能判定是哪一波致損。候選草稿保存各波 warning tick、18 架指派／預約、每秒 B-2 與攔截機位置、返航／續航、hold-fire 建物、投射物、各 B-2 hit trace、核爆位置和目標 HP。靜態追收集路徑發現 setup drain 原丟掉早期 B-2 hit；現共用 `recordCombatEvents()` 記錄 setup 與正式防守期命中／核爆。診斷另外累計每個 targetId 的總 hit 數，固定列出三波（包含 0 hit）及最多 16 個座標樣本；來源 `damage()` hit event 帶被擊單位 `targetId`／`targetType`，和 bomber ID 對應。核爆只帶爆點座標，診斷以最近 strike aim 標波次、以最近目標和致死半徑判斷受害建築；移除以觀察結束時 B-2 位置推斷爆炸來源的誤導欄位。警報樣本容量為 48：至多 3 個 warning 樣本加 16 個每秒樣本，涵蓋 16 秒觀察窗。診斷快照在 sim 每 tick 起始清空；現 wrapper 在每次 update 返回後讀取並按 target／reason／defender 去重並保留拒絕 tick 數、首次／末次 tick、groupSize、requiredHits 及 defender IDs，避免低頻 timeline 漏掉單 tick 的 `capacity-full`／`committed-post`，也讓時序與編隊估算可直接對照。未執行，不能據靜態診斷宣稱找到損害來源或已修復。補對 live 攻擊段後，`interceptorNuclearOrbit()` 入口／半徑／偏心中心、攔截速度倍率與 turn-radius override、冷卻倍率、hold-fire 包絡、fairOrder 與本 tick 導彈先後均採同一公式或明確模擬同一順序；未發現移動／開火公式差異。另找到可證明的編隊估算差異：單架 reachability forecast 固定按六架火力估 requiredHits，候選只納入尚未承諾與已承諾此 B-2 的存活攔截機、上限六架，避免跨波重複計數。守點成員使用 live 相同的最近防區與 defense-envelope gate；其餘候選依 route／turn／fuel／射程／投射物時序 forecast，固定點迭代縮到可達編隊容量。reachability cache key 區分 groupSize／requiredHits，group-capacity cache 依本波候選 ID 集合失效。固定點迭代已用可達 interceptor 的 `requiredHits` forecast 縮小候選編隊；分派後每架再以穩定 groupSize 驗一次。`groupCapacityCache` 以 bomber＋候選成員 ID 集合區分，`reachabilityCache` key 含容量／requiredHits。此仍是 source candidate；CPU 成本與三波受傷結果待 exact-SHA diagnostics 確認。2027-01-01 續核對遠距 fixture：測例的 hold-fireBuildings 計算與 `nuclearInterceptWouldThreatenAlliedBuilding()` 使用同一個 B-2 無震盪速度上界、閉合速度、距離／閉合時間、每 tick 裕度及建築半徑公式；forecast 與 live fire 也呼叫相同 helper，沒有發現可證明的幾何差異。舊 exact-SHA #461 只回報 strait 的「all three cross-map bombers should be intercepted」，其 SHA 早於逐架命中／allocator rejection diagnostics，現候選診斷未執行，不能推斷根因或宣稱修復。續查發現 reservation 每 1 秒重新判定，死亡 interceptor 不在每 tick 的 live roster，失效 B-2 在下一 response pass 釋放預約；release 後同一 tick 的第二 allocation loop 可再次選擇，fairOrder forecast 使用 `this.tick + round(futureTick/0.05)`，與 unit loop 下一 tick reverse parity 對齊。靜態未找到漏席路徑。
- **#461 遠距離三波候選（未驗證）**：GitHub run `52929324358` 原測例在第三波警報後只觀察 220 tick（11 秒），但要求三架 B-2 全部已被擊落；`NUCLEAR_COUNTDOWN_SECONDS` 為 15 秒。現候選觀察 `ceil((NUCLEAR_COUNTDOWN_SECONDS+1)/.05)`（16 秒），覆蓋最後開始的倒數和逐波結果。從靜態控制流程看，`updateUntilNuclearWarnings()` 會等每架存活 B-2 都進入倒數後才進結果觀察，因此 16 秒足以覆蓋最晚警報的完整倒數；這解釋原先過早斷言，但未證明三架會被實際擊落或目標全數存活。
- **本輪 #461 靜態覆核**：run `52929324358` 的明確失敗是 Strait 下 `all three cross-map bombers should be intercepted`，發生於舊測例警報 setup 後只觀察 240 tick（12 秒），短於最後波完整 15 秒倒數；三波警報依序完成，早波已有額外 setup 時間。現候選結果窗 `ceil((15+1)/.05)=320` ticks，覆蓋最後一波完整倒數。遠距幾何為攔截機 x=25–75，依波位於 y=1900／1900／25；B-2 起點 x=1400、目標 x=1850、y=300／850／1400。`canCloseWithinWarning()` 以追擊／軌道、燃料、射程、投射物和警報期限模擬，但靜態流程不能證明這批遠距單位實際抵達、命中或在爆炸前擊落；也不能只靠 12 秒斷言判定 live 移動錯誤。候選加了命中與逐秒位置診斷，待發布後 exact-SHA trace；#461 仍未驗收。
- **本輪 #209 可證明缺口修正（候選、未驗證）**：緊急機場原有「取消渡船預約、釋放閒置運輸船」處理，但 `aiEligibleAirfieldBuilder()` 無條件排除所有 `boardTargetId` 非空工人，使該回收分支永遠拿不到尚未登船的工人。現在只有 era 3+ 且沒有存活機場的緊急重建會允許回收這類工人；新增未執行案例檢查 worker reservation、ship target 與目的區域一併清除。另補 `existing-site` diagnostic：未完工機場每次續派會回報有效 work point 是否找到、目前／候選工人數及座標；500 秒終態逐名記錄 builder eligibility 及 healer／施工／渡船／避難／恢復狀態。續查發現既有工人名單若因工位變化整組無效，舊邏輯只拒絕加人、不替換失效工人；候選現由既有工人與可用候選中搜尋最多三人的完整有效 roster，必要時釋放失效的原派工與移動快取。再修正市場金屬目標：若木材缺口只能市場進口且 food→wood 不可用，原 food→metal 只補到保留底線（例如 180），但 metal→wood 要先扣 160 並留下 180，AI 就永遠攢不到 340 的換木門檻；候選現把該情況的 food→metal 目標提高到「保留額＋一次換木成本」。續查發現交易順序也會破壞可負擔條件：food→metal 可能先花掉 food→wood 所需食物，wood→energy 也可能先花掉木材缺口；候選已先執行必要木材進口，再做 food→metal 與 wood→energy，並保留金屬底線。免費限制不變：不購買 TURN、不升級或訂閱、不接受自動計費；Workers Free 額度耗盡就明確停止，不走付費 fallback。以上均為 source-based candidate，不證明公開 #209 唯一根因；未驗證。
- **本輪 #209 同一 AI turn 靜態覆核**：era 3 無存活 airfield 時，`aiTurn()` 第一個建築動作就是緊急機場；既有未完工設施排序時 airfield 仍排第一。成功綁上的 worker 會從後續普通 `workers` 集合排除，其他建築 selector 也要求沒有 `buildingId`；受威脅工人處理會跳過施工者。未找到本回合後續派工奪走最後 builder 的路徑。這排除一項候選，不證明 #209 長局已修復。
- **本輪 #458 reservation 生命週期靜態覆核**：核回合每 tick 以存活攔截機重建 `interceptorDefenders`；死亡 B-2 不再進 `activeBombers`，其存活預約者會走 `releaseNuclearDefenseReservation()` 並清 target／路線快取。#458 fixture 的第一組剩一架時仍保留有效 target；第二架警報分派六架完整預備組，分組容量為六且已承諾組不會被回填抽空。沒找到可由 source flow 證明的預約清除／補派缺口。此不證明 runtime 攔截結果；原 11 秒窗被 16 秒候選修正仍待 exact-SHA。
- **本輪 #460 爆炸來源診斷補強（候選、未執行）**：只按爆點離瞄準點遠近會在 B-2 接近目標時含混。`tests/v2.test.mjs` 現同步包裝 `explodeNuclear()`：`damage()` 在載核 B-2 死亡後、引爆呼叫前已將該機 HP 設為 0，記為 `b2-destroyed`；B-2 倒數路徑先清除 countdown 再於保存的 strike aim 引爆，存活 B-2 命中保存 aim 記為 `strike-aim`；其他連鎖來源記 `other-or-chain`。記錄 tick／time／座標／匹配 B-2 狀態，並納入塔存活失敗訊息。此為從呼叫順序推導的測例診斷，未跑測試，尚無實際 failure trace。
- **本輪 #460 wrapper／連鎖靜態覆核**：測例在首個 B-2 進任務前安裝 wrapper；setup 和防守觀察都經 `recordCombatEvents(game.drainEvents())`。wrapper 每次記錄外層引爆呼叫，`explodeNuclear()` 內部 pending chain 可能再產生 event，故不能假設 source/event 一對一；現新增 `unmatchedExplosionEvents`，以原始座標配對並把未配對爆點輸出到目標存活錯誤。run `52929324358` 的 #460 明確失敗在 `strait/0s/x200`「all three targets should survive」，但舊 log 沒有 B-2 命中／爆點逐波狀態。靜態對照 `canCloseWithinWarning()` 與 live fire：兩者都以同盟建物、260 致死半徑、建築半徑及 B-2 上界速度乘相對閉合飛行時間限制射擊；未找到可證明的安全射擊門檻差異。當前錯誤訊息已能列出 strike-aim／b2-destroyed／chain 爆點來源、命中座標及分派時間線，但沒有 runtime trace 前不能判定哪一波受傷原因，也不能宣稱修復。續作 forecast/live 對照發現 `canCloseWithinWarning()` 單架模擬固定用六架攔截火力計算 requiredHits；若可用攔截機少於六，會低估單架／小隊所需命中。初版改用同盟存活總數後，續查發現會把已承諾到其他波次的攔截機重複計入；現改用「未承諾＋已承諾此 B-2」數量作小隊火力上限（最高六），但仍未按每架對此目標的實際可達性過濾。分波剩餘火力與末態仍待 exact-SHA 驗收。
- **P0 Authority 房間清理／單席候選（未驗證）**：Worker 原本只在 `tickRoom()` 清除超過 15 分鐘的空房，但 timer 只為已開戰房間啟動；最後玩家離開尚未開戰房後，清理路徑不再執行，舊房可能佔住免費房間上限。現在 `createRoom()` 在套用 MAX_ROOMS 前，逐房進入相同 room queue、重新檢查連線與最新活動時間，再刪除超時空房的持久化資料與記憶體項目；重連／清理不再交錯，儲存刪除失敗會讓建房失敗，不假裝名額已釋放。另發現同一尚未入席 WebSocket 可同時送往不同房間的 join 或重複 create，繞過 room-scoped queue；現在每 socket 的 create／join 共用 pending gate，直到接受或失敗後釋放。沒有加入常駐空房 timer。
- **P0 reconnect token key 收斂（候選、未驗證）**：舊 client 讀寫 `nanhai-v2-seat-${code}`，但 `roomSeatTokenKey()` 與 E2E 清理用 `nanhai-v2-seat-token-${code}`，因此瀏覽器清儲存案例沒有刪到實際憑證。現在讀取時由舊 key 一次搬到新 key，建立／加入成功後統一寫新 key，房間結束同時清兩代 key；main UI 使用相同清理 helper。既有 E2E 的新 key 現與正式 client 一致。只做 source review 與 `git diff --check`，未跑 Worker／browser 測例、build 或部署，仍需 exact-SHA 統一驗收。
- **Workers Free 容量保護候選**：同一 UTC 日的預算紀錄持久化在 Authority DO storage transaction；每次 storage transaction 原子預留本次 header／變動 chunk／index／delete 列和 meter 自身一列。一般上限 45,000，另 5,000 為房間故障清理保留；`/authority/health` 回報持久化使用量與明示 `accountQuotaGuarantee:false`。達一般線後房間持久化 fail closed，錯誤說明等 UTC 午夜、不切付費。Cloudflare Workers Free 官方限額為 100,000 requests、100,000 rows written、5M rows read、5GB storage、13,000 GB-s／日；配額是帳戶層，Signal DO／其他服務與內部 metadata 未由這個 meter 統計，不能保證帳戶總額不超限。發現 `writeAuthorityRecord()` 原在 transaction callback 外引用 `rowsWritten` 的 scope bug，已修正回傳 transaction result，仍待統一驗收。
- **Signal Worker 共用額度候選**：固定 `SignalLobby idFromName('global')` 已配置獨立跨重啟 UTC 日預算：30,000 app row writes，27,000 一般寫入停止線、3,000 留給清理。預留涵蓋 invite put/delete、match receipt/history/attestation、pre-join rate／reports 與 alarm set/delete；`/health` 明示 app budget 及 `accountQuotaGuarantee:false`。兩個 DO 合計 hard cap 80,000 app row mutations/day，仍不能涵蓋帳戶其他 Worker／DO 用量或平台內部 metadata；預算錯誤會回報免費停止、不切付費。未經 runtime 驗證。
- **本輪 #209 緊急機場重試場址候選（未驗證）**：緊急機場因施工路徑停滯取消後，下一個 AI turn 的場址錨點原先仍固定先試 HQ 偏移點，可能反覆重建同一個不可達工地。現在只在緊急重建時把去重後的合格工人位置錨點排在固定 HQ 點之前，讓重試先搜尋工人可達區域；一般機場及其他建築排序不變。這是基於確定性候選排序的 source 修正，未跑測試／E2E／build／部署，也未證明解決 run `52929324358` 的 #209。
- **本輪 #209 取消／重派靜態覆核**：`cancelConstructionInternal()` 會移除工地、刪除所有相依 `buildingId`，並逐工人清 movement route、progress、retry、coast-escape；工人原建造時 `target` 已設為 null。後續 emergency site scan 只納入存活、未登船、未收容且無其他 recovery assignment 的工人。沒有找到取消後仍被舊工地鎖住的路徑；不代表新場址可達或長局已修。
- **2027-01-01 #209 死工地再恢復候選**：既有未完工 emergency airfield 若原建造者全數陣亡或不再有合格建造者，`pool` 會空；舊邏輯只在 `pool.length > 0` 且找不到合法工位時取消工地，因此死 scaffold 會持續存在、關閉建造資源預留並阻止新場址搜尋。現在兩種情況都取消未完工 emergency scaffold、返還未施工材料並清除殘留 builder 綁定；新增「全數原建造者陣亡」未執行回歸草稿。未跑測試／build／部署，仍未證明 #209 長局解決。
- **2027-01-01 #209 回收診斷與失敗場址靜態核對**：舊 exact-SHA #209 末態明確是 501 秒 era 3、出擊門檻已開，但 AI 沒有空軍單位或任何機場；舊 run 沒保存當時建場／工人狀態，不能從這份摘要斷言根因。現有回收後重選順序先用仍存活工人的位置作 anchor，建築進度只在合法工作半徑內增加；路徑逾時取消後的 worker 已移離工地中心，重建的第一個直接候選因此改用現場位置，不再固定先嘗試 HQ 舊偏移。另修正停滯回收事件：取消前記錄實際存活 assigned builder 與其他 eligible builder 數量，不再硬寫 0，供下一次統一驗收定位空工人池或全員路徑停滯。此靜態推導不證明再次選址可達，也不證明 #209 解決；未執行測試／build／部署。
- **本輪 #460 forecast/live projectile 局部對照**：攔截預測在 response phase 先推進已發射彈一次，對應該 tick 後段的 live projectile loop；預測與 live 都朝當前 B-2 位置移動 `min(speed * dt, distance)`，並用 `distance <= step + 4` 判定命中。live 與 forecast 的 hold-fire 都以 B-2 未受震波減速的速度上界、相對 projectile closing speed 與致死半徑＋建物半徑判斷安全射擊。這只對齊 projectile 位移／碰撞與 hold-fire 公式局部，不證明 B-2 更新順序、命中傷害或三波存活條件一致。
- **本輪 #460 damage／停戰結算覆核**：forecast 與 live 都使用 `calculateDamage()`；live `damage()` 先以停戰 gate 拒絕傷害，再扣 B-2 HP，存活轉死亡時先撤核彈旗標並在當前座標引爆一次。forecast 對停戰期命中不計入有效攔截，投射物仍按 live 邏輯視為已消耗；沒有找到傷害公式或停戰結算的局部差異。預測仍未模擬被擊落 B-2 的連鎖核爆及其對三個受保護目標的二次影響，尚不能據此判斷 #460。
- **2027-01-01 #460 爆炸生命週期靜態覆核**：live `damage()` 只在 B-2 從正 HP 轉為非正 HP 且仍帶彈時撤彈旗並引爆；`explodeNuclear()` 只把 260 半徑內帶彈 B-2／完工核電廠加入連鎖佇列，B-2 旗標在排入前清除，所以不會由後續截擊彈重複引爆。三波測例未建核電廠、Y 間距 550，大於 2×260；來源無法支持跨波鏈爆造成相鄰目標損傷。forecast 的單波致命攔截仍未直接模擬 crash blast，不足以排除單波爆點／邊界情況；未找到新的可證明分歧，未跑測試。
- **2027-01-01 #461 攔截機續航靜態覆核**：`canCloseWithinWarning()` 預測 B-2 的 release fuel threshold；live 攔截機只在仍有有效 `nuclearDefenseTargetId` 指向帶彈、已接令或倒數中的 B-2 時略過一般 sortie 返航門檻，威脅解除後再恢復返航／整補。#461 fixture 的 AI response 會設 reservation 並每 tick 維護，未找到「預測可達但 live 因普通 fuel gate 返航」的來源差異。這不證明 3 地圖遠距離命中或目標存活，也不涵蓋 reservation 斷開的 runtime 時序；未跑測試。
- **本輪 #460 連鎖爆炸 fixture 幾何覆核**：間隔三波案例只建立三座防禦塔與三座防禦機場，沒有核電廠；B-2／目標起始 y 為 300、850、1400，x 由 1400 飛向 1850，`faceB2Target()` 與安全 `b2BestPass()` 都採直接水平進場。相鄰航線相隔 550，超過兩倍 260 致死半徑，來源上沒有跨波 B-2／建物鏈爆路徑可解釋鄰線目標損傷；單波自己的 B-2 crash distance 仍須靠失敗診斷確認。
- **2027-01-01 #460 逐次命中／爆炸診斷候選**：既有三波回歸會記每波攔截次數、命中座標、警報／防守時間線、爆炸來源與最後目標 HP；現補每次 B-2 命中後 HP，以及每次核爆處理後三個目標 HP，區分預測過量分配、同一 B-2 被重複命中與爆點／鏈爆實際傷害。只有測例診斷碼，未執行測試或 live run；不能聲稱解決 #460。
- **Workers Free 儲存寫入靜態覆核**：對 `server/signal-worker/src/**/*.mjs` 全域搜尋 storage put/delete/alarm，Authority 房間 chunk/index/cleanup 由 `authority-storage.mjs` 共用持久預算 transaction；Authority 戰績、Signal 收據／attestation／歷史、pre-join report、邀請、rate bucket、alarm 都在各自 transaction 預留 app budget。未找到漏接預算的 storage mutation。這不涵蓋帳戶其他 Worker／DO、平台 metadata 或 requests／CPU，也不證明 Cloudflare runtime 額度行為；免費 app cap 與 fail-closed 仍待候選完整後 exact-SHA 驗收。
- **2027-01-01 #461 遠距三波診斷摘要候選**：遠距三波 fixture 現在在警報與防守 timeline samples 讀取核攔截可達性診斷，依目標／波次累積各拒絕原因的唯一 defender ID，並在攔截／目標存活失敗訊息中列出摘要；不改分派行為。只作編輯與 `git diff --check`，未執行測試。#209 遠距長局 assertion 同步補 bounded candidate／validator rejection 座標樣本與 accepted site，避免只有計數而無法回頭比對場址幾何；未執行。#209 靜態檢查另確認 A* 停滯使用 route remaining distance，施工 cancellation 只在建造者位於 work radius 外觸發，沒找到繞行造成的 false timeout 證據。#209 新增 lowland 固定 worker→airfield 逐 tick regression 草稿，確認 +30 workpoint、進入 work radius 與施工到 100%；未執行，+30 修正仍待驗證。Cancellation／death footprint 已靜態排除（取消立即 splice；死亡建築在同 tick 從 buildings 移除）。**唯一下一步**：回到 #209 emergency airfield，沿 `aiTurn()` 的時代三門檻、合法場址選擇與 builder 派工，找出可證明的完工期限缺口；若只找到尚待 runtime 證據的猜測，補強失敗診斷而不改模擬。開發收斂前不跑測試／E2E／矩陣／smoke／驗收 build。2027-01-01 核對：本機 main HEAD `75beb05`，origin/main 與 Pages 為 `a1818ea`（publish `52931534297`），工作樹 38 dirty entries 全保留；最後完整 exact-SHA 驗收 `52929324358` 為 680/684，失敗 #209/#458/#460/#461，後續兩 run 取消。完整目標仍是完成計畫、收斂唯一候選、發布 GitHub Pages main，再對同一 deployed SHA 統一驗收。零付費：不買／啟用 TURN、不訂閱／升級、不自動計費；免費額度或 NAT 不支援時明確 fail closed。

2027-01-01 Authority WebSocket 分片收件候選：Worker 使用 `encodeTransportPacket()` 傳送超過單訊息大小的快照時，WebSocket Authority 客戶端也必須先交 `TransportPacketAssembler`；分片失敗仍沿 `onTransportPacketFailure` 要求完整 checkpoint。另超過傳輸總上限時，Worker 回 `snapshot-too-large` 並關閉失去同步能力的席位；客戶端分類為本席終止，避免看似仍可玩的不同步局。只做語法／diff 靜態檢查，沒有測試、build、部署或多人 runtime 證據。

2027-01-01 action dedup 靜態交叉覆核：P2P、Node Authority 與 Worker Authority 都先驗識別碼與 round，再查／記錄去重結果；Worker room checkpoint 包含 versioned 500 筆 table，action persistence failure 回退 table 和 simulation/replay 狀態，restart restore 會拒絕損毀、重複鍵及超上限資料。現有未執行案例覆蓋空 ID、FIFO、序列化還原與 crash-restart 重送，未找到新的程式缺口；因此下一步轉為 1-3 公開戰績席位確認與覆寫防護。此為靜態證據，不宣稱 runtime 驗收。

2027-01-01 公開戰績 ACK 重送候選：房主與訪客原本每回合只送一次 `record-match`；一旦送達後 ACK 遺失，客戶端沒有重送狀態，Worker 就可能永遠等該席。現在每 2.5 秒重送直到收到帶相同 `roundId` 的 Worker 確認／拒絕；斷線清除本機節流，恢復終局 snapshot 或 host 畫面 loop 後可重送。Worker 所有有效 round 回應與 broadcast ack 均附 `roundId`，同 round fingerprint receipt 使重送冪等。新增 main source 與 Worker E2E 回歸草稿，未執行測試／E2E/build/deploy。

2027-01-01 公開戰績丟失 ACK 重送候選：房主與訪客原先只送一次 `record-match`；連線中斷或 ACK 遺失時，Worker 可能永遠等不到該席。現以 roundId 分別追蹤本機最後送出、Worker 確認與拒絕狀態；host 在 RAF loop、guest 在終局 checkpoint 後每 2.5 秒重送到收到 ACK，斷線會清本機節流。Signal Worker 的 pending／created／duplicate／conflict／拒絕回覆帶 roundId；同 round 指紋收據維持冪等，重送不能覆寫不同結果。新增未執行 main source 與 Worker E2E 案例。未跑測試、build、部署。

2027-01-01 公開戰績跨房間 round key 修正候選：client 的 confirmed/rejected/lastSent 原只以 roundId 為鍵；新房間會把 roundId 重設為 0，可能被上一房間的 confirmed set 擋掉。現用 `${network.code}:${roundId}` 分隔房間；Signal Worker 的 match-recorded 所有回覆帶 `code` 與 roundId，main 依 ACK 兩欄更新狀態。source／Worker E2E 草稿補房間身份斷言；未執行測試／E2E/build/deploy。

2027-01-01 公開戰績 guest ACK 重送觸發補正：雖已設 2.5 秒重送，但 guest 只在收到 snapshot 時呼叫提交 helper；終局 snapshot 可能只到一次，ACK 遺失後不會再觸發。現在常駐 `loopBody()` 同時呼叫 host／guest helper，各自依 roomCode＋roundId 節流到 Worker 回覆。source regression draft 明確要求兩角色都在 loop 重送。僅靜態修改，未跑測試／E2E/build/deploy。

> 這張卡是長期專案的持久記憶與唯一續工入口；聊天摘要只能導航，不能代替它。每次開始先讀這張卡，再核對 Git／CI；每次收工把完成、未完成、證據、禁做事項與唯一下一步寫回這裡及 SharedBrain。接手時以本卡為準，不從頭重做，也不把曾討論／曾改過誤認為已完成。下面的舊日期紀錄只作歷史證據，不是目前狀態。


---

## 2026-12-28 至 2027-01-01 研究紀錄與舊版分項計畫（參考；排序以本頁最前方主計畫為準）

此文件是《南海爭霸》改善工作的唯一排序入口。原有版本條目與逐次實測紀錄保留作歷史追溯；本節定義目前各改善計畫的關係、先後順序與決策門。新提案中的週數是單人兼職估算，不作交付承諾。主線完成定義以可重現驗收證據為準；候選程式碼、補上的測例或文件更新都不等同通過。

2026-12-30 最新 Pages 基準：SHA `11b81e8230c0442aef3c5220af4c51500e1db349` 已部署（publish run `52775008560`）；exact-SHA run `52775169637` 失敗，662 項中 635 通過、27 失敗，P2P sync／soak、room、balance、eight-seat 與 Worker 後續 gates 全部跳過。公開資產、Chromium Pages smoke、Signal Worker join contract 與雙端 P2P smoke 通過。放寬到 1.05／1.1 轉彎包絡後仍有 27 項失敗；直接末態證據顯示 B-2 已進入 ingress 幾何範圍，但航向差超過 0.9 rad，仍未進 pass，核警報／截擊案例因而連鎖失敗。本輪候選移除 ingress 航向閘門；進入 pass controller 仍不會投彈，唯一投彈條件仍是實際移動線段穿越爆心 24 單位釋放走廊，miss 後重建航線。此修正未測試、未 build、未提交或部署。TURN endpoint 仍 503、Worker secret 清單為空；#557/#564 群島長局也未解。N-1～N-5 仍是未驗收候選；N-6 依階段 gate 保持未實作。

2026-12-30 exact-SHA 失敗根因續查（候選、未驗證）：#460 的長局末態明確顯示 AI B-2 保留 `nuclearStrikeOrder=true`，但 `target=null`、`targetId=HQ`、`passStage=turn`；`aiTurn()` 將 HQ 再派給已開始核航線的 B-2，清空航點後令狀態機停住。現在已讓有未完成核打擊航線的 AI B-2 跳過一般作戰目標重派。#563/#495 的渡船快照則是外海 `target=null`、cargo 與 pending worker 同時存在；資源渡船同島替代岸點搜尋若拿到安全陸岸但沒有 `coastalPointForIsland()` 海上點，現在改試橢圓島岸外的安全徑向海點，避免船因接近點缺失而釋放預約／失去任務。另修 #465 貿易救援研究順序及 B-2 直接越點、爆心正上方轉向和 ingress 捕捉容差。皆為靜態候選；未執行測試／build／部署，需 exact-SHA 統一驗證確認長局、航線及迷霧同步。

2026-12-30 驗收案例前提修正（候選、未驗證）：#45 的 B-2 在有庫存核彈時抵達機場會走 `nuclearReloadRemaining`，而非 `airServiceRemaining`；案例現在把任一實際整補狀態視為抵達整補流程。#420 的「唯一工人」案例原先仍保留 constructor 配發的四名拓荒者，現在只保留被檢查的工人，才測到唯一工人的機場恢復派工。#546 的固定翼／陸軍登船岸點選擇即使可直接通行也不會建立 A* route；登船分支現在持續保存明確 `unit.target` 岸點，測例檢查實際選定的穩定岸點，不再要求必須出現 route object。均未執行測試；仍須保留原抵達、替代岸點、保留登船預約與不改航的行為門檻。

2026-12-30 B-2 飛越回歸續修（候選、未驗證）：前一輪 12/12 的定向結果對應「先進 turn controller、再進場／飛越」版本；其後把已對準航線直接送往遠端 pass waypoint，並把進場距離由 2.5 倍轉彎半徑擴至 4 倍，形成另一個未發布候選，已知造成倒數、返航及再次出擊回歸。現已恢復 turn controller 作為所有核打擊任務入口，並還原 2.5 倍進場距離。靜態追線另發現續航守衛在 pass 階段仍把整段遠端 waypoint 和額外轉彎預留重複計入；現按 turn／ingress／pass 階段計算剩餘航程，pass 僅保留到釋放走廊的距離及轉彎餘量，避免抵達倒數前被過早召回。未跑測試；核打擊測例仍列入發布後 exact-SHA 統一驗證，涵蓋實際越點、邊界拒絕、警報、攔截、倒數、停戰、續航返航、再次打擊、checkpoint／replay 及拆除任務。

2026-12-30 #107 B-2 拆除返航補彈續接（候選、未驗證）：失敗案例顯示無彈 B-2 因續航不足返場、扣庫存補彈後，原拆除目標未恢復，故兵營一直未被拆除。返航時保存的 `airReturnTarget`／`airReturnTargetId` 現於補彈完成時還原並清除暫存欄位；案例新增轉態斷言，要求補彈完成後、目標仍存活時 B-2 已重新指向原兵營且保留拆除任務。未執行測試；仍須與 #107 原始失敗、已有核彈返航案例及一般 B-2 核任務一起驗證。

2026-12-30 B-2 轉向後航線漂移靜態修正（候選、未驗證）：核警報失敗快照顯示 AI B-2 已進入 `pass` 卻長時間未跨越爆心；回讀 turn-in 幾何與回歸草稿後發現，抵達轉向點時重新按「當前位置到爆心」選 pass，會用轉向點的側向偏移改寫原先依機頭選定的投放線。現在轉向完成後以已轉入的機頭方向重建 ingress，使 turn waypoint 與 release corridor 使用同一方向。對應現有 eastbound turn-in 斷言；未執行測試，仍需驗證 AI 攔截窗口、正上方接令、地圖邊界及續航返航。

2026-12-30 #563 群島接人航點反覆重設（候選、未驗證）：失敗末態有船上工人、岸上待接工人，但船 `target=null` 且沒有路線；靜態追查發現替代岸點會隨安全海域搜尋相位改變，既有航點即使仍在同一預約島，也因新舊岸點距離超過 96 而每次 AI 派工都被清除，可能永遠到不了岸邊。現在同島且尚未到原航點 retry 時保留現行航點，只有該航點實際失敗逾時才換岸；新增兩個相距超過 96 的安全同島航點回歸案例。未執行測試或群島長局，仍需確認船實際抵岸、預約工人登船及外島前哨完成。

2026-12-30 B-2 轉向航點 NaN 根因修正（候選、未驗證）：對照 `b2IngressRoute()` 與 `b2MissionTurnPoint()` 的資料型別，發現前者傳入 `{dx,dy,...}` pass 方向物件，後者卻把它當 `{x,y}` 使用，令大轉向航點含 `NaN`，影響玩家核打擊與 AI B-2 任務。現在 helper 明確接收 `dx/dy` 並用它建立轉向目標；垂直、斜向、反向核航線下令案例及 AI 指派案例都檢查 target 座標有限。`git diff --check` 通過；未執行測試、build 或部署，需在發布後 exact-SHA 核對實際 turn／ingress／pass、倒數和 AI 任務。

2026-12-30 核爆觀測窗靜態隱私覆核：攻方／盟友分席 checkpoint 只保留核爆效果，不附帶爆心地圖背景；Renderer 的固定 HUD 觀測窗以漸層底板重畫純核爆動畫，沒有繪製地形、單位、建築、資源或可下令地圖。非盟友且未看見爆心的效果仍由 `checkpointFor(team)` 過濾，位置無關的震感脈衝另行同步。靜態路徑符合不洩漏設計；仍待 exact-SHA 多席與實際畫面驗證。

2026-12-30 手機選取資訊 P0 靜態修正：`@media(max-width:600px)` 先前把 `.selection-panel` 設為 `display:none`，後續只補欄位網格、血條高度和字級，沒有恢復顯示，因此手機仍看不到選取單位資訊與血條。現已在同一手機規則明確設為 `display:grid`；390×844 排版、未選取時佔位、選取血條可見性仍待 exact-SHA E2E／實機檢查，未執行驗證。

2026-12-30 #28 固定翼射程內飛行續修（候選、未驗證）：原始失敗案例量到 70／200 tick 在武器射程內，位置為偵察機 (1000,900)、靜止步兵 (1000,1000)，己方機場 (600,600)，下達一般攻擊命令。盤旋中心原固定偏向己方機場最多 72 單位；但偵察機最小轉彎半徑接近 180 單位武器射程，該偏移會讓部分軌道落在射程外。中心偏移已限制為 `min(72, gap*0.4, range-orbitRadius-4)`；續查發現單位攻擊盤旋半徑又被 `gap-8` 壓到物理最小轉彎半徑以內（偵察機 172 對 180），飛行器實際弧線因此反覆離開射程。現允許單位目標盤旋半徑用滿武器射程，同時維持不小於最小轉彎半徑；建築攻擊、核電廠安全盤旋與命中冷卻未改。新增回歸案例已改用上述原始座標、機場與一般攻擊命令，逐 tick 驗 100 tick 射程、移動、零停頓及至少三次按冷卻開火；未執行。仍須 exact-SHA 確認 100／100 有效 tick 與零停頓，並確認追擊不同機型／移動目標不退化。

2026-12-30 AI B-2 與玩家核打擊路徑統一（候選、未驗證）：靜態追線發現 AI B-2 接敵時只把敵方建築座標設為一般目標，未初始化玩家專用的 `turn`／`ingress`／`pass` 狀態，因此 AI 可能走直線，而非選可行進場並實際越過釋放走廊。現以相同的 `b2IngressRoute()` 與 `b2MissionTurnPoint()` 建立 AI 航線，保存指定爆心、進場階段及目標席位，並在倒數前發送 `nuclear-detected`；真正越點仍由共用 `segmentCrossesPoint()` 啟動唯一 15 秒倒數。AI 的核打擊目標也先排除沒有足夠雙側通行／轉向空間的爆心，不派機執行不可能的邊角航線。`tests/v2.test.mjs` 已新增 AI 接令、目標席位偵測、倒數前狀態及 checkpoint 還原案例，但尚未執行；需在 AI 長局與多地圖核攔截情境驗證航線、提示權限、警報時序與 checkpoint／replay。

2026-12-30 P0 勢力數值來源靜態覆核：程式被動集中於 `src/v2/sim.ts` 的 `FACTIONS`；`scripts/update-faction-balance-docs.mjs` 由該表生成 README 與 `docs/balance-report.md`，`npm test` 入口先以 `--check` 檢查兩份文件是否同步。因此 0-2 的單一來源實作已存在，這輪不再重複改造；實際同步檢查與新部署 SHA 驗收仍未執行。

### 2026-12-29 exact-SHA 驗收回合：`acba86f8e2fbfc09836a86c6e56c65fff5a73be2`（失敗，修正中）

- GitHub Pages、公開 HTML／JS／CSS 雜湊、Playwright Chromium smoke、Signal Worker join contract 與兩端 P2P 流程均通過；統一驗收的 623 個測試中 568 通過、55 失敗，後續連續性、房間生命週期、平衡及 Worker 矩陣因測試步驟失敗而跳過。這個 SHA 已部署，不代表改善計畫完成。
- 讀取失敗輸出後，確認部分舊測例仍把一般右鍵／目標 ID 當成玩家核打擊指令，並有 authority 測例沒有附上新規定的 `roundId`／`requestId`。目前已把這些案例改成明確核打擊命令或帶齊封包識別欄位，尚未驗證。
- 已修正玩家 B-2 的一般目標保護邏輯誤清除「拆除」任務；AI 人口預留不再把空軍人口槽算進工人訓練，並提早觸發民居建造、把標準難度偵察線推近敵方，以回應 exact-SHA 的人口卡住與 300 秒未接敵證據。以上程式／測例仍是未發布候選。
- 尚未完成驗收的 exact-SHA 失敗包含：核能 AI 生產、標準 AI 接敵、海戰未開火、群島登陸／待登船派工、替代灘頭選擇及 signaling 房主接手。authority ceasefire／reconnect 與八席伺服器 timeout 的舊測例缺少現行 action 必要的 `roundId`／`requestId`；候選已補識別欄位，仍待新 SHA 驗證。signaling 房主接手、authority ceasefire／reconnect 與八席測例的 timeout 候選訊息附等待條件與最後八種封包型別；handoff 測例另改為等待伺服器明確回覆 `handoff-position-accepted`／`handoff-ready-accepted`，不再以一般 ping/pong 推定 handoff 封包有效。P2P 房主關閉 E2E 另啟用本機 handoff trace，先等待 position／ready ACK，失敗時附房主關閉前及接手／剩餘訪客最近 trace 與雙方 role；仍待新 SHA 驗證。開發階段不跑本機測試。
- 逐項回讀 `52484525824` 的 55 個 TAP failure：#32、#45、#88–109、#256、#417、#420–433 是舊 SHA 對玩家 B-2 一般命令仍會觸發核攻擊的期待；候選測例已改用獨立 `nuclear-strike` 命令並覆蓋警報、倒數、攔截、返航與重播，必須等新部署 SHA 才能確認整組回歸。#350 是教學把排入佇列當成已完成訓兵；候選要求三名步兵實際出兵。#385 是固定翼交戰 tick 位移斷言失敗，候選已把盤旋與射程內開火改成連續飛行，仍待驗證。#474 的實際狀態是群島 AI 1400 秒、43/44 人口、資源充足但沒有存活或佇列中的截擊機；靜態追查發現人口觸頂時的民居派工只取閒置工人，候選已讓必要民居可接管正在採集的工人，新增「所有工人帶採集航點時仍能派民居施工者」定向回歸，並補上民居進度／施工者、工人狀態與機場佇列診斷，仍需長局驗證是否恢復空軍生產。其餘 #440、#483、#486、#496、#499、#502、#517、#518、#525、#527 仍屬 AI 生產／接敵／海戰／群島生命週期與長局未解項；候選修正或診斷不算驗收。
- 2026-12-29 海戰失敗靜態續查：回讀 exact-SHA #486 的原始錯誤輸出，800 秒時雙方都在第三時代且各有完工船塢，但 fleet snapshot 只有兩艘運輸船，完全沒有砲艇／快艇／戰艦；因此失敗發生在海軍生產之前，不能歸因於艦艇尋敵或開火。舊輸出未列資源與人口，不能證明具體是哪項預留擋住生產。現在只有在海戰出擊時間已到、尚無任何戰鬥艦且錢包實際付得起時，首艘砲艇才可越過時代、空軍、軍運、外島前哨、核能及木材等軟預留；真實資源不足仍拒絕，海戰接觸建立後恢復原預留。#486 800 秒門檻保留，失敗診斷補人口、上限、資源與船塢佇列。這是針對生產 gate 的候選修正，不代表根因已驗證；未跑測試或平衡矩陣。
- 2026-12-29 #486 砲艇 gate 定向案例已補：在標準 AI 海戰出擊時間、時代一、已有運輸船及完工船塢的條件下，恰好支付砲艇成本時首艘砲艇應進入佇列；金屬少 1 時不得入列；已有一艘戰鬥艦後，下一艘砲艇須恢復策略預留。此案例鎖定軟預留例外只建立第一個海戰接觸且不超出實際付款能力，不代替 800 秒海戰長局；未執行測試。
- 2026-12-29 核能 AI 長局診斷補強：舊 SHA #440 在 strait 3000 秒模擬後 B-2 產量為 0，但錯誤訊息沒有留下人口、核彈庫存、研發、機場佇列或巨神兵支線狀態。現有長局斷言新增上述末態快照，並累積記錄完工機場／核彈／資源是否曾可用、最大人口餘額、首次滿足基本生產條件 tick，以及 AI 是否呼叫 B-2 訓練和拒絕理由；搭配已做的 B-2 人口預留候選，下一次 exact-SHA 失敗可分辨長局末態、短暫可生產窗口、AI 排程 gate 與 `train()` 拒絕。原自然長局條件不變；未跑測試。
- 2026-12-29 #440 B-2 末端訓練 gate 靜態覆核：目前 AI 只有在核能時代、完成戰略核武、有完工機場、庫存有彈且總機數低於 2 架時呼叫 `train('b2')`；仍需完成的巨神兵支線會額外保留資源。程式本身沒有足夠證據指出其中一條 gate 必然錯誤，因此不放寬策略條件；以候選長局記錄的「條件首次同時成立 tick、呼叫與拒絕理由、核彈／人口／機場狀態」定位實際卡點後再修。未執行驗證。
- 2026-12-29 #440 陣亡 B-2 過期計數假說已排除：雖然機數 helper 本身沒有顯式 `hp>0`，但 `update()` 在本 tick AI 決策前已將死單位從 `this.units` 移除，因此 AI 的 B-2、巨神兵與 loaded-bomber 統計不會保留前一 tick 的陣亡殘影。不能把這項表面疑點當作 #440 根因；仍依首次滿足條件 tick 與訓練拒絕診斷定位。
- 2026-12-30 #440 預算 gate 診斷補強：原長局診斷能記下 wallet 與核能目標預留，但不能直接看出 B-2 扣款後是否還通過巨神兵人口、軍運人口、外島前哨、核能目標及木材預留。候選現在在首次符合核心前置時記錄逐資源可用餘額／所需預留、保留人口餘額、軍運／外島 gate，並標出第一次全部預算可訓 tick；僅補診斷，不改 AI 生產決策。尚未執行測試或長局。
- 2026-12-30 #440 門檻診斷精確化：前一版 `firstBudgetReadyTick` 記的是資源／人口安全餘額，不等同實際 AI B-2 入口；當巨神兵尚未待完成時，程式會略過這項預算 gate。靜態對照另發現 AI 的 `b2Count` 已把佇列中的 B-2 算進 fleet target，因此仍有第二個空位時可再排一架；診斷原先額外要求佇列為空，會漏報這個有效入口。現在長局候選按實際機數上限與「巨神兵尚未完成時才需通過預算」條件記錄第一個可進入 `train()` 的 tick，並在末端快照保留 gate 布林值。它仍須與 train 呼叫／拒絕原因對照；未執行長局、未改 AI 策略。
- 2026-12-29 AI 工人被軍事人口預留擠出：舊 SHA #478 的蒼穹紀開局案例顯示，AI 僅有初始人口時仍因預留空軍名額而不能訓練只花食物的工人。靜態追查發現後續核能新增的 B-2／巨神兵預留及群島運輸預留也沒有排除工人；現改為軍事／運輸預留不阻塞工人實際入列，仍由正常人口上限、房屋建造規則保護軍隊規劃。候選回歸包含原 #478 蒼穹紀流程及新增核能 B-2／巨神兵預留情境；未執行測試，核能長局 #440 是否因此恢復 B-2 生產仍待 exact-SHA 驗收。
- 平衡矩陣輸出的 JSON 現包含來源 Git SHA 與工作樹乾淨狀態，讓之後兩組種子結果能追溯到精確程式版本；候選尚未執行矩陣，沒有新增平衡證據。
- 2026-12-30 AI 核能／海戰預算 gate 靜態修正：exact-SHA #460 顯示核時代 AI 有資源卻未啟動必要鍛造場；候選現在在核能金屬回收及可選軍事支出前啟動鍛造場，並允許它接管採集工人以避免施工飢餓。#504 砲艇出擊例外原多傳一個布林參數，導致首艘戰鬥艦仍受海戰預留 gate 阻擋；候選已修正參數位置。沒有放寬實際付款限制或後續艦艇預留；未執行測試、長局、build 或部署，需在 exact-SHA 統一驗收確認兩項失敗是否消失。
- 2026-12-30 #553 群島運輸登船路徑候選修正：較早 SHA 末態為運輸船載 3 名工人、仍有 1 名待登船者，船已在海上但沒有航點。登船單位原用全圖通用海岸查找，可能替島上工人選到相鄰島岸線；候選改為依待登船工人所在島尋找登船岸點。最新 exact-SHA run `52618639307` 的同名 #553 失敗快照則是船載 2 名、另有 2 名待登船者，船在外海且 `target=null`、route/retry 皆空；候選現會依待登船者所在島重建接兵海點航線。續查另一個可確認的停滯分支：船抵達接兵岸後仍保留已抵達的 approach target，後續 `ship.target` early-return 會令船不重新派工；現於接兵岸清除此航點與舊路線並等待預約工人上船。抵岸修正不是最新快照的直接解釋，故根因仍未證明。未執行測試或長局；下一次 exact-SHA 需確認待登船者抵船、船形成航線並完成外島前哨施工。
- 2026-12-30 #489 群島時代升級保底候選：舊 SHA 只有「時代未達三」斷言，沒有末態資源／前哨狀態；靜態程式追查確認升級會在外島前哨尚未完工時一直要求先保留完整前哨成本。候選保留前哨資源到一般準備期結束，也會在前哨施工中繼續保留；若既有總攻時機已到但沒有前哨施工，則放行時代升級，避免運輸／外島路徑卡住後造成永久停滯。這是針對可確認硬 gate 的保底設計，不證明它是 #489 唯一根因；未執行測試或長局。
- 2026-12-30 #489 群島時代升級保底續修（候選、未驗證）：上一版把任何未完工外島前哨都當成正在施工；靜態對照發現條件沒有檢查是否仍有存活、未登船且實際綁定該工地的工人，與「只有施工中才保留前哨預算」的註解不一致。現在總攻時機已到後，只有仍有有效施工工人的未完工前哨會繼續保留資源；無施工者的殘留工地不再永久阻塞時代升級。這是可確認的 gate 過寬，是否解決 #489 仍待 exact-SHA 長局證明。
- 2026-12-30 #520／#535／#536 軍運生命週期候選：#520 船已在目的島卸載範圍仍可能被無關的來源海岸可達性 gate 提前返回；#535／#536 要求船離開接兵島後釋放舊登船預約。候選已把預約判斷移到目的島卸載 gate 前；載貨船按預約工人所在島重建接兵航線，抵岸後清除完成的舊航點並等待登船；船已離開接兵島則解除預約及乘客殘留路線。卸載點按實際乘客偏移、焦土與結構碰撞預檢，備援落點按乘客碰撞半徑避免重疊。這些分支仍需 exact-SHA 驗證；未執行測試、長局或部署。
- 2026-12-30 #520 群島運輸到岸卸載候選（未驗證）：`aiTransportAssault()` 與 `aiExpandIsland()` 現先處理卸載半徑內的交付，只有仍需航行時才要求目的地外海 approach；既有航點不再遮住近岸卸載。安全岸點選擇會先用乘客實際偏移位置檢查島區、岸距、焦土及結構碰撞，避免把船送到無法成組下船的岸段；卸載分配也改為依每對乘客的碰撞半徑排除重疊落點，避免備援落點把單位疊在一起。若合法主灘頭沒有可計算的外海 approach，現再沿島周搜尋同樣容納實際乘客的替代岸點，避免持貨船遇到 `targetSea=null` 就無航線返回；軍運／資源運輸的近岸卸載及其他生命週期仍須 exact-SHA 驗證。卸載在全體找不到安全位置時提示改選海岸，不再誤報為核災阻擋。未新增或執行測試；須在 approach 缺失但已在卸載半徑、建築阻塞岸線、焦土／滿艙拒卸、正常遠航、指定島落點及不同體型乘客的碰撞間距逐項驗收。
- 2026-12-30 #520 卸載岸點空間契約續修（候選、未驗證）：靜態對照發現安全岸點預檢只驗四個初始落點，正式卸載還會沿岸及周圍搜尋 fallback／ring 落點；兩者候選集合不同，可能把可卸載岸段誤判為不安全。現在預檢與正式卸載共用乘客落點候選生成及全艙碰撞分配；外圈搜尋每個探點先用四個直接落點做快速檢查，直接配置失敗的角度各保留一個最近候選，只有最多 180 個方位代表點才展開完整 fallback／ring 搜尋，避免全岸線每個深度都建出所有備援點。未執行測試、長局或效能量測，不能推定已解 Pages #520。
- 2026-12-30 #520 失敗診斷補強（候選、未執行）：重新讀取 Pages exact-SHA 驗收 run `52618639307` 的原始輸出，確認 #520 失敗點是載兵船抵達預選灘頭後，乘客仍未全部落在目標島；舊訊息沒有船座標、船到灘頭距離、乘客落點／島區或警告。現在測例失敗訊息會列出這些資料，方便下一個部署 SHA 分辨航點幾何、卸載前置條件與乘客落點失敗。沒有執行測試，也沒有把定向案例結果當作修復證據。
- 2026-12-30 #520 fixture 幾何對齊（候選、未執行）：軍運候選已讓 AI 按實際 cargo 單位體型選安全灘頭，但 #520 fixture 仍以預設工人尺寸先挑灘頭，再把步兵／其他地面單位放船上，可能令船起點不再是 production planner 為該 payload 選出的合法接近點。現先選定真實乘客，再用其 `type` 清單求灘頭，並保留「接近點在卸載半徑內、全員落在目的島、當 tick 指派主城」斷言。這只修正測例場景一致性；產品卸載是否正常仍待部署 exact-SHA 驗證。
- 2026-12-30 #551 群島運輸船人口預留候選：失敗 fixture 將運輸船設為 0 HP，但現行 `population()` 仍把陣亡單位計入人口，令重建船超出上限。人口統計現只計 HP 大於 0 的單位，死亡時可立即釋放人口槽；實際訓練仍遵守人口上限與所有其他預留。未執行測試或長局，須於 exact-SHA 驗證確認重建登陸船可入列且存活部隊不超上限。
- 2026-12-30 候選 production build：第一次建置發現 #520/#535/#536 軍運候選引用不存在的 `facingCoast` helper；已改用現有 `coastalPointForIsland()` 從出發島尋找朝目標島的安全海岸，找不到時保留 radial 海路 fallback。`npm run build`（TypeScript + Vite）現通過；Vite 仍提示主 JS chunk 超過 500 kB。這只證明候選可編譯／打包，不代表相關軍運回歸或整體 62 個失敗已解；沒有執行測試或部署。
- 2026-12-30 exact-SHA #425／#572／#574／#576 測例遮蔽修正（未執行）：#425 在不同測例作用域引用未宣告 `renderer`，現於測例內讀入 Renderer 原始碼；#572 加回核災半徑常數匯入；#574 將過期的 `packet` 變數 source assertion 改為現行 `p`；#576 將測試目標單位改置於第三方 seat 6，且只對非擁有席檢查不可見性，避免把單位擁有者理應有的視野算成核爆洩漏。這些只修正測例作用域／場景前提，不放寬遊戲行為斷言；仍待部署 SHA 驗收。
- 2026-12-30 exact-SHA #140／#339／#341 協定測例與房主狀態修正（未執行）：#140 重播測例仍要求 v2，現跟進到現行 replay v3；#339 建立不支援的三席容量，現改用支援的四席容量以保留兩名訪客；#341 找到臨時 `reject-peer` 清除訪客但未通知房主的產品缺口，訊號服務現回送帶 `rejected:true` 的 `peer-left`，測例同時確認訪客未被永久封鎖。候選尚未在部署 SHA 驗證。
- 2026-12-30 exact-SHA #140／#339／#341 協定測例與房主狀態修正（未執行）：#140 重播測例仍要求 v2，現跟進到現行 replay v3；#339 建立不支援的三席容量，現改用支援的四席容量以保留兩名訪客；#341 找到臨時 `reject-peer` 清除訪客但未通知房主的產品缺口，訊號服務現回送帶 `rejected:true` 的 `peer-left`，測例同時確認訪客未被永久封鎖。候選尚未在部署 SHA 驗證。

### 2026-12-29 新增玩家回報：B-2 操作、施工畫面與固定翼交戰

這三項併入唯一主線，不另開平行計畫；目前只標記候選，須待最終發布 SHA 的統一驗證關閉。

| 優先 | 改善項目 | 融入位置 | 完成定義 |
|---|---|---|---|
| P0 | 玩家 B-2 生產後停在機場旁；必須明確按「起飛」。一般模式右鍵只指定飛行航點；按下「核打擊」進入明確模式後，桌面左鍵點地面指定爆心（右鍵仍是飛行航點），手機點地面指定爆心。專用「核打擊」模式才下達核攻擊。自動尋敵不得替玩家選爆心。AI 保留其策略行為。 | 階段 0 核能操作止血；以獨立命令模式同步涵蓋 P2P 房主、訪客、checkpoint 與重播。 | 單機及多人逐一確認：訓練完成後 B-2 不移動、未起飛不能接受航線；選取 B-2 時可見一般右鍵飛行與核打擊模式指定爆心的操作提示；普通右鍵到敵軍／建築位置只飛行，攻擊移動也不自動選敵；起飛本身不選目標、不啟動倒數；只有專用核打擊命令指定地點才進入核打擊倒數，重播／快照恢復一致。 |
| P1 | 取消未完工建築專用的施工進度條與百分比提示，避免和建築逐步成形的畫面重複；保留施工模型、施工粒子、耐久資訊與實際施工邏輯。研究、訓練、B-2 補彈等其他佇列進度不在此項移除範圍。 | 階段 0 HUD／畫面簡化。 | 地圖及選取詳情不再出現未完工建築的專用進度條或百分比；建築仍隨進度逐步成形，完工、續建、取消施工行為不變。 |
| P1 | 固定翼在攻擊射程內持續盤旋／飛越交戰，不得停在空中當砲塔；只可在己方機場／航母執行整補停留。 | 階段 0 戰鬥可讀性與空軍控制；核倒數的專用撤離軌跡維持既有規則。 | 以偵察機、轟炸機、截擊機、B-2 各追蹤交戰期間位置：每個有效 tick 持續前進且仍按射程／冷卻攻擊；返航進場後才停止，整補完成後重新出擊。 |

本次候選已落入模擬、HUD 與渲染程式，但尚未測試。單機／多人命令同步、快照註冊和舊 checkpoint 相容性，及固定翼實際交戰位移仍列入此項驗收，不能由原始碼變更推定已修好。

靜態續查另找到 B-2 起飛後仍會沿用一般部隊自動選敵的路徑，可能把附近敵方單位位置取代玩家指定的爆心。控制方式定為一般模式右鍵（含攻擊移動）只飛行；專用「核打擊」按鈕切換明確模式後，桌面左鍵點地面才指定爆心、右鍵仍下達飛行航點，手機仍以觸控點地。選取 B-2 時持續顯示各裝置的飛行與核打擊操作提示；E2E 候選檢查桌機右鍵提示、手機點地提示及手機啟動核打擊後的點地提示。核打擊用獨立命令與序列化狀態，避免右鍵一般命令和核攻擊混用。續查輸入事件時發現 `Esc` 取消核打擊模式後仍會落入同一事件的暫停切換，已改為先取消建造／核瞄準／巡邏等待取消模式，沒有待取消模式才切換暫停；桌面 B-2 E2E 候選補上取消後準星收起、遊戲未暫停、可重新啟用瞄準、模式中的右鍵仍只飛行、左鍵指定核打擊及按鈕顯示取消的斷言，尚未執行。玩家控制的 B-2 現排除自動目標搜尋；AI 保留既有自動攻擊策略。核打擊模式現在會顯示地圖準星，滑鼠準星跟隨指標、觸控準星跟隨按下位置；桌機與手機 E2E 候選加上準星可見斷言。瀏覽器 E2E 候選也覆蓋「起飛按鈕、一般／核打擊模式中的右鍵航點、核打擊模式開啟時左鍵指定地面點建立打擊任務」，並檢查 390×844 觸控版的起飛／核打擊按鈕至少 44px 且點地面可下令；模擬案例覆蓋 checkpoint 與 replay。最新續查補上普通右鍵飛向敵方建築的 simulation 案例，要求目標保持為航點且不啟動核倒數。另新增 P2P sync E2E 候選，讓訪客透過 HUD 對房主模擬中的 B-2 下達起飛、右鍵飛行航點及核打擊瞄準，核打擊落點使用地圖中央地點以避免測試座標越界，並由訪客 checkpoint 回讀確認狀態與房主權威狀態一致；尚未執行。

2026-12-29 續作紀錄：回讀 exact-SHA `52409509231` 的 #513 失敗段落，舊 SHA 只留下「900 秒後沒有外島前哨」的斷言，沒有工人／運輸船／施工拒絕診斷；目前工作樹的回歸案例已加入這些觀測欄位，但尚未在候選 SHA 執行。為產生 Pages artifact 所需的 `npm run build` 已通過（TypeScript 與 Vite），這不是統一驗證；本機與 `origin/main` 仍為 `04c99b194eae5d2b03459de8436f54bce19757c8`，40 個候選路徑尚未提交或發布，測試／E2E 仍延後至部署後 exact-SHA 統一驗證。

建築進度條需求經靜態核對：目前選取面板沒有施工百分比條，`#selection-bars` 顯示的是耐久；地圖上的未完工建築已按進度逐步揭露素材。桌面 E2E 候選守住「無施工百分比／進度條、取消施工功能保留」；本輪再加 390×844 觸控案例檢查相同畫面規則與取消操作，尚未執行，仍待畫面驗收。續查找到研發設施阻擋摘要仍顯示「施工中 N%」，現改成只保留「施工中」並更新對應斷言；未執行測試，施工進度 UI 項仍待 exact-SHA 驗收。

固定翼持續飛行的模擬候選已擴充至偵察機、轟炸機與截擊機，逐 tick 記錄位移並確認仍傷害目標；B-2 核打擊案例也在警報倒數期間追蹤位移與倒數。這些是測例覆蓋補強，不代表程式修正已驗收；尚未執行。

2026-12-29 靜態覆核空軍生命週期：固定翼在攻擊射程內追逐盤旋航點、在無目標時繞待命點移動；只有到達己方機場整補半徑時才設定整補倒數並清空移動目標。無機場時使用空中等待盤旋，不會停在空中。這與「只在機場停留」的規格一致；部署版逐 tick 位置、攻擊冷卻和整補停留仍需統一驗證，狀態維持候選。

#### N-5 焦土通行候選（已接線，未驗證）

- `move()` 原先在地形 domain 判斷前一律呼叫 `blockedByFallout()`，所以空軍及巨神兵也被永久焦土阻擋。現加入通行例外：空軍與巨神兵不受禁區阻擋；一般地面單位仍不能新進入，但已在焦土中的倖存者可以沿降低焦土侵入量的路徑離開。
- 玩家把一般地面部隊直接下令到焦土內會收到明確拒絕原因；純空軍或巨神兵命令可進入。建築 rally 點仍不得設在焦土內，混合編隊若含一般地面部隊則整筆命令拒絕，避免一條命令部分執行而造成不同單位狀態不明。
- 新增候選回歸覆蓋普通步兵拒絕、飛機與巨神兵實際穿越、單一焦土內步兵脫出、普通／攻擊移動繞過重疊焦土，以及已同時困在兩個相交焦土內的步兵朝安全端點脫出。尚未執行測試或長局；導航繞行與核爆現場實際表現仍須在發布後 exact-SHA 統一驗證。

### 2026-12-29 核彈飛越、核災呈現與變異單位（N-1～N-6 候選實作，未驗證）

這組玩家回報併入唯一主線，依賴核爆模擬、迷霧記憶、P2P 事件同步及單位序列化；下列為規格與實作順序，沒有項目已因此驗收。階段 0–2 已有程式候選、仍待部署後統一驗收；N-6 實作收尾現已開始，不代表階段 gates 或整案驗收完成。

| 順序／優先 | 改善項目 | 設計決策 | 可量測完成定義 |
|---|---|---|---|
| N-1／P1 | B-2 飛越爆心再投彈 | 以專用核打擊命令的地點作航線目標；只有 B-2 的實際移動線段沿指定進場方向跨過爆心投放走廊後才觸發投彈與 15 秒全場警報。飛機必須飛過爆心並繼續前進，不可在目標上空或投放線前停住；既有警報倒數期間仍可被攔截，投彈後按撤離邏輯返航。不可用「進入武器射程」或單純到達座標代替越點。 | 對水平、垂直、斜向及反向進場逐 tick 記錄位置；含貼近地圖邊緣的可行雙側航線，證明飛機沿進場方向越過指定爆心後才開始警報／投彈，僅觸發一次、投彈落在玩家指定座標且投彈後持續飛離。若爆心位於地圖角落、任何可行飛行線都無法跨越投放走廊，命令須在起飛前明確拒絕並提示調整爆心。被攔截、停戰及重播／checkpoint 還原保持既有語義。 |
| N-2／P1 | 攻方看完整核爆、不洩漏迷霧情報 | 核爆視覺事件附帶爆炸所屬隊伍；投彈方及房間規則中的盟友，無論爆心落在濃霧、飛機已離開或主鏡頭正看別處，都要能看到從閃光、火球、蘑菇雲到消散的完整演出。為免搶走玩家主鏡頭，在 HUD 加入只供攻方／盟友看的核爆觀測窗（爆點小畫面／戰術畫中畫），跟隨同一同步事件播放至結束；主鏡頭仍可操作。此視覺例外不改變單位、資源、地形或存活建築的視野判定。觀測窗只顯示核爆演出，不顯示爆點附近未揭露的單位、資源、地形或建築，也不提供可點選／下令的地圖視野。主地圖的核爆／焦土地面圖樣仍須依模擬可見半徑建立不透明硬邊遮罩裁切，不可只檢查區域中心或沿用帶柔邊的霧貼圖；單位與建築視野半徑由模擬與 Renderer 共用 helper，科技加成同步套用到硬遮罩及一般 fog layer。全席震感資料須與含爆心座標的戰鬥區資料分離：位置無關的震感時序可同步給所有玩家，但核衝擊區／永久焦土座標只傳給依視野或已揭露警報有權知道的席位。 | 爆心被濃霧覆蓋、B-2 已飛離且主鏡頭在遠處時，攻方及盟友觀測窗仍完整播放至核爆生命週期結束，主鏡頭沒有被搶走；非盟友席位仍依自己的迷霧規則。觀測窗不含可互動地圖、不揭露區域內未確認資訊。核爆結束後，主地圖核衝擊區與焦土圖樣只出現在該席模擬真正可見的半徑內。測試涵蓋中心／邊緣可見性、重疊視野、軟霧邊界、潮翼科技視野加成、觀測窗生命週期和八席快照；所有席位即使看不到區域圖樣仍收到相同起點震感，快照不含未授權爆心座標。 |
| N-3／P1 | 核爆延長並造成全席地震感 | 工作樹候選已將核爆視覺生命週期設為 12 秒；每個參戰席位都從同步核爆事件收到震感，不依賴本地收到可見爆炸特效、玩家視野、鏡頭位置或世界座標距離。震感固定於螢幕座標，所有玩家在任何地圖位置都能感到；包含明確主震、餘震與衰減，總長至少 8 秒（主震約 5 秒、餘震約 3 秒），所有相機使用同一事件起點與振幅曲線。連鎖爆炸可疊加但限制最大振幅；衝擊區達 64 筆上限時，以最新爆心取代最末筆舊區，仍須觸發新震感。保留 `prefers-reduced-motion`，改用全席 HUD 核爆警報／震感指示補足停用位移的情境。上述均為候選，未做執行期驗收。 | 8 席、爆心分別在可見區及視野外時，所有參戰 seat 都在同一核爆事件後收到震感，起始 tick／事件序號一致；近、遠相機、不同縮放及不同世界位置都播放相同至少 8 秒主震／餘震曲線，核爆視覺至少呈現 12 秒並在同一生命週期內完整結束；連鎖爆炸振幅不超過上限；減少動態效果偏好下不位移但全席 HUD 警示仍持續可見。不得因 wall-clock 差異造成重播或 checkpoint 分歧。 |
| N-4／P1 | 迷霧內被核爆摧毀的建築消失 | 模擬已對爆心範圍內建築套用傷害，但渲染器保留的迷霧建築記憶可能繼續畫出舊建築。各席以同步核衝擊區和永久焦土座標，清除實際摧毀半徑內已死亡的建築記憶；只清除建築外觀記憶，不藉此顯示周圍地形、單位或仍存活建物。 | 以敵建築先被看見、再離開視野、最後遭核爆摧毀的案例驗收：記憶中的建築不再出現；半徑外及仍存活建築記憶不變；重新取得視野後按實際存活／廢墟狀態正常呈現。多人各 seat 記憶一致遵守此規則。 |
| N-5／P1 | 核災焦土通行規則 | 工作樹候選已對一般地面單位阻止新進入永久焦土，空軍與巨神兵豁免；焦土內的地面倖存者允許沿降低總侵入量的路徑脫出。玩家直接把普通地面部隊指定到焦土內時會收到拒絕提示；混合編隊命令整批拒絕，並明說沒有任何單位移動，要求玩家分開下令。仍須驗證 A* 尋路、攻擊移動、混合編隊及重疊焦土不會卡在邊界。若單位實際進入可存活變異帶，依 N-6 規則處理。 | 對步兵／車輛、空軍、巨神兵各跑新區域進入、跨區、區內脫出情境：普通地面路徑拒絕進入且會重規劃；空軍與巨神兵可通過；禁區內單位可離開。混合編隊禁區命令明確顯示整批未執行，且所有舊航線保留；路徑被拒絕但沒有實際進入輻射帶的單位不得變異；重疊焦土也不能讓一般地面兵反覆卡在邊界。 |
| N-6／P3（實作候選；階段 0–2 程式候選已有，整體仍待統一驗收） | 被核災區困住或意外闖入的地面部隊變異 | 焦土半徑 320 大於致死半徑 260，建立 260–320 的可存活變異帶；普通地面單位不得被 N-5 路徑主動送入，但若核災區擴大到單位腳下、碰撞／重規劃造成實際跨入，或它在區域形成時已位於變異帶內，存活後第一次實際進入變異帶即轉成特殊變異單位，不設可讓它穿越後毫髮無傷的暴露寬限。致死半徑傷害優先，已死亡單位不變異；空軍與巨神兵免疫。變異者保留原隊伍識別供視覺／統計使用，但以獨立 `hostileToAll` 語義敵對每一方、不可再被任何玩家下令，停止採集、建造與原玩家任務，改按距離與固定 ID 排序攻擊最近存活的任何陣營單位（包括原隊友、敵方、工人與空中／海上單位）；不套用原隊友、盟友或外交免攻擊例外，距離相同時以固定 ID 決勝。需要新增非 SVG 點陣圖／動畫及明確戰鬥數值；不要以臨時幾何圖示替代。 | 逐 tick 驗證被 N-5 擋住且未實際進區的部隊不變異；爆心／焦土擴張落在地面單位位置時，致死半徑外倖存者在第一次有效模擬 tick 變異且只轉換一次，致死半徑內先死亡；空軍／巨神兵不轉換。變異者會攻擊原隊友及其他陣營的最近存活單位、不能被玩家控制，死亡／擊殺／人口不會錯算。至少用三方局面確認它會攻擊原隊友與兩個敵方勢力，並以工人及空中／海上目標覆蓋「見人就打」。checkpoint、重播、P2P hash／席位視野及 AI 尋敵都一致。素材載入與實際尺寸畫面另過美術驗收。 |

**依賴與風險：**先做 N-1 與 N-5 的模擬路徑，再做 N-2／N-3／N-4 的渲染、迷霧記憶和 P2P 事件；N-6 最後進行，不能在階段 0–2 前新增 `mutant` 單位。新單位及共享 `hostileToAll` 會影響 `UnitType`、攻擊目標、同盟判斷、命令權限、人口統計、checkpoint schema、雜湊、重播、素材清冊與 AI；開工前需定義輻射帶邊界、進區 tick 語義、單位屬性及新素材授權。震動須照顧減少動態偏好，迷霧例外只允許爆炸方看見核爆畫面和已確認被毀建築消失，不得成為偵察旁路。

**實作批次與驗收門：**

1. **飛行與禁區規則（N-1、N-5）**：先固定 B-2 飛越爆心才投彈的模擬事件，再完成焦土路徑阻擋／豁免；先驗收單機逐 tick 航線、碰撞與繞行，再驗收 checkpoint、重播及多人命令一致性。
2. **核爆呈現（N-2、N-3）**：核爆觀測窗只播放攻方／盟友可見的爆炸特效，全席震感則同步同一事件起點與時長；兩種資料分流，震感封包不得攜帶或推導爆心座標。驗收時同時檢查遠鏡頭、迷霧、盟友權限、減少動態效果及操作不中斷。
3. **迷霧建物記憶（N-4）**：僅根據已確認摧毀結果刪除爆炸半徑內已毀建物的舊記憶；核爆特效可見不等於取得地圖視野，周邊單位、地形、資源與倖存建築均不得因此曝光。
4. **變異玩法（N-6，延後）**：階段 0–2 的可靠性、新手與節奏 gate 通過後，再新增變異單位、素材和 `hostileToAll` 模擬語義；先通過三方友敵目標選擇、不可操控與存檔同步，再進行平衡及畫面驗收。

以上四批各自留存精確 SHA 的驗收結果；某批的視覺通過不能代替模擬／多人通過，也不能提前解除 N-6 的階段 gate。

#### 2026-12-30 使用者補充：核爆飛越、全席震感與變異觸發的明確規格

這六項已納入上方 N-1～N-6，以下是這次補充後的判定準則，不另開平行任務：

1. **B-2 必須飛越指定爆心才投彈（N-1）**：玩家指定的地點是實際爆心；B-2 沿進場航線飛過該點後才釋放核彈，投彈前不得在爆心上停住或因進入射程提早投彈。實際投放座標須落在指定點的既定投放容差內，之後持續飛離並進入撤離／返航流程。
2. **攻方看到完整核爆、但不取得偵察視野（N-2）**：投彈方及其盟友即使迅速離開、爆心位於迷霧或鏡頭不在爆點，仍能看到核爆特效從起爆到消散結束；視覺事件以核爆生命週期清除。這項例外只畫核爆特效，不揭露區域內單位、地形、資源、存活建物或未確認資訊。
3. **所有參戰玩家都感到地震（N-3）**：核爆同步事件必須送達每一席，無論爆點是否在視野內、鏡頭距離或玩家目前操作位置，都播放相同起點的主震與餘震；持續時間與振幅依 N-3 驗收，減少動態效果設定下改用明顯 HUD 警報。
4. **迷霧中的被毀建築移除記憶（N-4）**：依已同步且確認的核爆摧毀結果清除其半徑內已死亡建築的迷霧記憶，令其不再以舊外觀留在地圖；仍存活建築以及周遭地形、單位與資源仍遵循原有迷霧規則。
5. **焦土阻擋一般地面移動，指定例外（N-5）**：一般地面部隊的玩家命令與自動尋路不得把單位送入核災焦土；飛行單位與巨神兵能穿越，已在焦土內的地面倖存者可尋路離開。這是行軍規則，不取消 N-6 對實際意外暴露的處理。
6. **真正踏入可存活輻射帶才變異（N-6）**：如果焦土擴張、碰撞或其他意外使地面單位實際進入可存活變異帶，該單位立即變異並敵對所有陣營、攻擊最近可攻擊目標；只被路徑規劃擋下、沒有實際進區者不變異。致死區仍先殺死單位，飛行單位及巨神兵豁免。N-6 仍受階段 0–2 完成後才能增加新單位的 gate 約束。

**依賴順序不變：**先完成 N-1／N-5 的模擬與路徑規則，再收斂 N-2～N-4 的多席事件和 fog renderer，最後在 gate 開放後完成 N-6。上述都是候選規格，不表示現有未發布程式已通過執行期、多人或畫面驗收。

2026-12-30 N-3 候選補強：Renderer 原先只採用最新核衝擊作震感，與「連鎖爆炸可累加、振幅封頂」規格不一致。現在依同步衝擊區分別追蹤 pulse age，合成仍有效脈衝並限制鏡頭位移 16px；模擬停止時仍用 Renderer 秒時鐘完成衰減。新增重疊脈衝強度與上限的回歸斷言草稿；尚未執行測試、建置或部署，不能視為 N-3 驗收完成。

2026-12-30 N-5 候選覆蓋補強：新增一般移動與攻擊移動穿越重疊焦土的尋路案例，並要求混合地面／空軍編隊的禁區命令整筆拒絕且不覆寫既有安全航線。這些是未執行的回歸草稿；仍須在候選完成後確認實際繞行、抵達與區內脫離，不能由拒絕命令的單元測試代替。

2026-12-30 N-2 生命週期覆蓋補強：八席分席迷霧案例新增核爆特效的時間序列驗收草稿，確認攻方在 4.6 秒及 11.5 秒仍收到主爆、5.2 秒後短塵浪已清除、12.2 秒主爆清除。測例尚未執行；完整實際畫面仍須在部署版驗收。

2026-12-30 使用者新增核爆需求整合：N-1 明定 B-2 必須沿進場方向飛越指定爆心才可投放；N-2 改採攻方與盟友專用核爆觀測窗，確保飛機飛離、爆點在迷霧或主鏡頭看別處時仍播放完整演出，同時不搶主鏡頭、不洩漏可偵察資訊；N-3 將所有參戰玩家的主震與餘震明定為相同起點、相同曲線，建議至少 8 秒，減少動態效果時以全席 HUD 警報替代位移。N-4～N-6 維持建築記憶清除、一般地面部隊禁入／例外通行、實際意外暴露後變異並敵對全體的規則。變異單位仍須等階段 0–2 gate 開放；這次為計畫規格調整，未新增實作或驗收結果。

2026-12-30 N-2 HUD 核爆觀測窗候選：Renderer 現為投彈方及盟友顯示所有仍在播放的核爆特寫，以依事件數量調整的格狀視窗呈現，獨立於主鏡頭位置與迷霧；視窗只繪製核爆動畫，不渲染地圖、單位、資源或互動目標。輸入也會忽略視窗區域的點擊、拖曳選取、右鍵命令、觸控與縮放，避免把特寫誤當成可操作地圖。主戰場既有穿霧效果仍保留。這是候選程式碼，尚未執行測試、建置或目視驗收；需確認手機小視窗可辨識、多人各席權限正確、核爆結束立即清除，以及大量連鎖時格狀縮圖仍有辨識度。

2026-12-30 N-3 震感延長候選：同步核震時長由 6 秒延至 8 秒，主震衰減與餘震峰值重新配置到 8 秒時間軸；減少動態效果使用的 HUD 警示也跟隨完整 8 秒。12 秒核爆動畫不變。尚未跑多人同步／checkpoint 測試或目視驗收。

2026-12-30 N-2／N-3 分席資料靜態覆核：`checkpointFor(team)` 對所有席位保留不含座標的 `nuclearQuakePulses` 起始時序；帶爆點座標的 `effects` 只在該席為來源盟友或爆點已可見時保留，核衝擊／焦土區另依盟友、已知席位或實際視野過濾。這支持「全場震感不洩漏爆心、觀測窗僅供攻方與盟友」的資料分層設計，但仍須以八席同步與資訊隔離測試驗證。

2026-12-30 N-4 霧層順序保護：靜態覆核確認建築死亡快取先於 fog overlay 繪製，穿霧上層只繪製經隊伍篩選的核爆／塵浪特效。新增 Renderer 繪製順序契約，防止後續改動把死亡建築畫過迷霧；未執行測試或實際視覺驗收。

2026-12-30 N-1 邊界補強：B-2 若在指定爆心 24 單位投放走廊內接到核打擊命令，普通前後側跨線條件可能永遠不成立。候選現在先選擇地圖邊界可用的進場方向，飛到爆心另一側的進場點，再沿同一航線實際越過指定爆心；離開走廊本身不會啟動倒數。路線排序需同時檢查爆心兩側的可飛距離，避免只看出界方向而把進場點選到地圖外；若爆心位於地圖角落、所有實際飛越線都落在飛行邊界外，命令會明確拒絕並提示把爆心移向內側。新增爆心正上方與貼近地圖邊緣接令的回歸草稿，保留玩家指定爆心並只產生一次全場警報。尚未執行測試或部署驗收。

2026-12-30 N-1 進場角度精確化：原先以 32 個固定方向近似爆心兩側可飛距離，狹窄可行角度可能被離散取樣漏掉；命令 gate 現以矩形飛行邊界內的最佳對稱航線距離作精確判定，B-2 已在爆心走廊內時，四個等效最佳方向再依目前機頭方向選最近航向。爆心座標與投放走廊規則不變；未執行測試、build 或部署，N-1 仍未驗收。

2026-12-30 N-1 倒數命令回饋：靜態追查發現已進入核彈倒數的 B-2 仍會接受普通改航命令，但後續模擬會由核撤離路徑覆寫，形成「命令成功但飛機不照做」。現在倒數中的 B-2 從一般命令目標排除，明確提示投彈倒數已鎖定；同編隊其他可命令單位仍可接令，拆除操作保留專用拒絕文案。尚未執行測試、build 或部署。

2026-12-30 N-1 嚴格越點：投放走廊交叉判定原先在 B-2 的移動線段剛好抵達爆心垂直平面（投影為 0）時即可啟動倒數。現在要求線段終點投影嚴格位於爆心另一側，且最近航跡仍須落在 24 單位投放走廊內；剛好碰到平面會等下一個固定 tick 真正飛過才開始全場警報。後續邊界覆核發現若一個 tick 恰好停在平面，下一 tick 從零投影出發也會被舊的嚴格起點條件漏掉，導致整次任務不觸發；現在允許起點位於平面、但終點必須嚴格越到另一側。回歸候選同步覆蓋此 tick 邊界條件。水平、垂直、斜向、從爆心正上方及貼近地圖邊緣的其他案例仍保留。未執行測試、build 或部署。

2026-12-30 N-2 同座標核爆重播生命週期：靜態追 Renderer 發現核爆演出起始時間原只按四捨五入座標保存；同一爆心的後續核爆若在前一場演出仍存在時發生，可能沿用舊起點，令新爆炸提早完成。現按同座標目前最大剩餘時間追蹤；剩餘時間上跳代表新爆炸並重啟完整呈現，暫停時剩餘時間凍結則不重設 wall-clock 演出。加入 late snapshot、同點新爆與暫停三種純邏輯回歸草稿；尚未執行測試、build 或畫面驗收。

2026-12-30 N-5 路徑幾何補強：A* 平滑線段原先每 24 單位取樣，可能漏掉兩個樣本間非常淺的焦土相交，令路徑規劃和逐步碰撞採用不同判定。候選現在對「目前不在該區內」的焦土使用線段至圓心的精確最短距離拒絕穿越；原本已困在焦土中的單位仍沿用單調脫困條件，不會被新檢查封死。新增來源契約回歸草稿；未執行測試、build 或部署，仍待實際尋路驗收。

2026-12-30 N-5 混合編隊拒絕回饋：混合地面／空軍命令點入焦土時維持原子式整批拒絕，避免只讓空軍接令而令編隊散開；候選提示現在明確寫出「任何單位都未移動」並要求分開下令。既有混合編隊回歸案例新增提示斷言；未執行測試或 build。

2026-12-30 N-2 初版中心點篩選已被後續遮罩候選取代：靜態覆核指出只看爆心可見仍會讓範圍邊界伸入未探區，而且沿用霧視覺柔邊會讓區域圖樣殘影透出。現候選另建硬邊視野遮罩並依模擬半徑裁切；單位半徑由 `unitVisionRadius()`、建築半徑由 `buildingVisionRadius()` 供模擬 `isVisible()` 與 Renderer 共用，包含潮翼偵察機 +35% 視野，並同步用於一般 fog layer。全席震感仍從未過濾的同步 `nuclearShockZones` 計算，核爆本體仍只向爆炸方同盟疊加繪製；新增半徑數值案例與 Renderer 接線靜態契約，未執行測試、build 或部署。

2026-12-30 N-2 checkpoint／replay 相容性修正：`Effect.nuclearTeam` 是新增的巢狀快照欄位，若沿用 v9，既有 v9 客戶端可能因未知欄位拒收分席完整快照；舊 replay v1／v2 播到核爆也會因新欄位造成 final hash 不同。候選把 checkpoint／delta 升至 v10、replay 升至 v3；保留 v8／v9 與 replay v1／v2 讀取，v9 禁止夾帶 v10 欄位，跨 v9→v10 走完整快照，舊 replay hash 排除 v10 專屬核爆來源欄位。P2P 房主交接改驗 v10，並新增舊版遷移、錯標版本拒絕、v10 round-trip、v9 fallback、replay v3 及舊 hash 相容回歸草稿。未執行測試或部署。
2026-12-30 N-2 穿霧核爆圖層去重（候選、未驗證）：攻方／盟軍核爆特效原會先在一般戰場層繪製，再於迷霧上層重繪；視野內部分因此疊畫兩次。現在符合穿霧授權的 blast／dust 只由迷霧上層繪製，一般層略過；非攻擊方與一般特效仍依原迷霧可見性顯示。未執行畫面驗收或測試，需 exact-SHA 確認核爆亮度、動畫持續時間及未知區資訊遮罩。
2026-12-30 N-2／N-3 分席座標洩漏候選修正：`checkpointFor()` 不再把所有核衝擊區／焦土座標送給每席；現在用不含位置的同步 quake pulse 供全場震感，帶座標區域只送給當下看見爆心或已知相關核警報的席位，並以不透明的已毀建築 ID 支援迷霧記憶清除。checkpoint 升至 v10，保留 v8／v9 遷移及 replay v1／v2 舊 hash 投影。八席分席案例已補座標權限斷言草稿。這只是候選程式與回歸草稿，未執行驗證、build 或部署；N-2 仍未驗收。

2026-12-30 v10 本機存檔續接：本機 localStorage 原鍵 `nanhai-v2-checkpoint-v9` 仍只在 v9 命名空間讀寫。候選改用 v10 主鍵，讀取時在 v10 鍵缺失或內容無效時回退 v9；v9 成功還原後以遷移後的 v10 checkpoint 寫入新鍵。E2E 草稿鎖定新存檔版本與鍵名，來源回歸草稿鎖定舊鍵讀取／遷移；未執行。

2026-12-30 v3 replay 相容性續接：新重播輸出 v3，沿用 v2 起支援的停戰／AI 隊伍動作；v1／v2 載入時 final hash 依舊欄位形狀計算，忽略 v10 新增的核爆來源欄位，並在 seek／async seek 中保留該相容模式。新增 v3 load 與舊 hash 投影回歸草稿；未執行測試或長局重播。

2026-12-30 checkpoint 協定版本握手：checkpoint 升至 v10 後，P2P 房主會先檢查訪客 `protocolVersion`，不相容或未帶版本的舊客戶端會收到非封鎖式拒絕訊息；版本未確認前不送 start／snapshot／resync，訪客收到錯版 checkpoint 也會明確提示並關閉該連線。斷線重連重新握手；房主接手只為上一個已通過握手的同步席位恢復目前協定狀態。authority client 仍靠 checkpoint 版本檢查明確拒絕舊 Worker 的快照。加入相容性來源契約與 matchmaking 手動封包版本欄位；未執行測試或部署。

### 2026-12-29 核爆需求交互規則補充

本輪新增回報與 N-1～N-6 是同一組核災工作，不另開重複項目。把玩家口述的「飛過才投」明確解讀為 B-2 機體航跡跨越指定爆心投放走廊後，才開始既有投放倒數；README 已同步改成飛越投放線後啟動警報，避免文件仍誤稱進入射程即投彈。核爆演出可由投彈者一方穿透迷霧顯示，但全房間震動事件必須獨立於核爆特效的可見性與相機位置。焦土對移動路徑的封鎖和變異暴露是兩個不同判定：被路徑阻擋而未實際進入者不受暴露；實際留在輻射帶內的地面部隊才依 N-6 轉變。這些規則須以同一固定 tick、事件序號及序列化狀態跨席同步，不能讓渲染端猜測或自行產生遊戲狀態。

2026-12-29 N-1～N-5 已有工作樹候選及定向測試草稿，均未經測試、部署或 exact-SHA 驗收；N-6 受階段 0–2 gate 阻擋，仍為後續設計。N-2 只向爆炸方同盟傳遞帶隊伍標記的核爆／塵浪效果，迷霧上層只重繪這兩類效果；核衝擊／焦土地面圖樣現由依模擬可見半徑的硬邊遮罩裁切，視野科技加成與 `isVisible()` 對齊。N-3 核爆視覺延長至 12 秒，全席從同步核衝擊區推導震感起點；鏡頭震動採平滑主震包絡並在約 2 秒形成第二個餘震峰值，現行完成門檻至少 8 秒。靜態檢查發現舊餘震包絡在 6 秒後已衰至約 0.3 CSS 像素，雖然時間戳仍保留到 8 秒，後段難以感知；候選改用 2.4／3 Hz 低頻震動和較長衰減餘震，並保留 16 CSS 像素合成振幅上限。核爆專用畫面改用既有 2×2 `nanhai-nuclear-blast-animations-v2.webp` 圖集，按 12 秒進度交叉淡化初始閃光、火球、蘑菇雲與煙柱；素材尚未載入時使用 Canvas 後備，同場爆炸在首次顯示時固定素材模式以避免載入中途跳畫；已確認 WebP 含 alpha 且執行檔 SHA-256 與 ART-PROVENANCE 一致；進入新能源時代時會啟動核能素材批次，早於核武可用時載入圖集。普通爆炸仍走原效果。發現 `pulseStartedAt` 會改變版本 9 巢狀快照欄位，舊客戶端可能拒收；已改為 64 區滿載時以新爆心取代最末筆舊區，沿用既有快照形狀並保留全席震感。N-4 依實際核毀半徑清除已死亡建築的迷霧記憶，不刪除半徑外記憶。定向案例檢查減少動態效果與建築記憶邊界；N-1 覆蓋水平、垂直、斜向航線越點。另將 N-2／N-3 分席快照案例擴為 8 席 4v4：攻方同盟可見核爆但不取得霧中敵軍，敵方不得收到核特效，八席均收到相同震動時序。此輪依開發流程未執行測試；候選仍未驗收。

### 2026-12-30 核災六項玩家問題合併修正計畫

本次確認六項回報已歸入 N-1～N-6，維持單一核能工作流，不另建重複 backlog。原始排程曾把 N-6 放在階段 0–2 之後；依長期開發流程，所有候選先完成開發，再進入統一驗收，舊 gate 只作歷史規劃紀錄，不阻擋目前開發。N-1～N-5 仍是未發布、未驗證候選。

1. **N-1 B-2 越過指定爆心才投彈（P1）**：使用玩家明確指定的地面座標作爆心；B-2 必須沿實際飛行軌跡越過該座標的投放走廊，才開始警報／投彈倒數。不得在抵達航點、進入射程或飛到目標前方時提早投放。驗收要覆蓋水平、垂直、斜向航線、從爆心正上方接令、被攔截與倒數期間中止；實際爆點必須仍是指定座標，且同一任務只投一次。
2. **N-2 投彈方看見完整核爆（P1）**：核爆與塵浪效果需帶來源陣營及事件生命週期。投彈方及其盟友即使爆點落於迷霧、飛機已離開或主鏡頭在別處，也由專用核爆觀測窗看見完整閃光、火球、雲柱與消散；不移動主鏡頭，也不洩漏存活敵軍、資源、地形或建物。敵方視野仍照原規則顯示。
3. **N-3 全席長時地震震感（P1）**：每一席都從同一同步核爆事件收到主震及餘震，不受相機離爆點遠近、縮放、迷霧或該席是否看見核爆影響。震動必須作用於玩家整個視窗，遠離爆點的玩家也要明顯感到大地震動；它不得改變模擬座標、命令落點、選取或碰撞判定。建議至少 8 秒，含清楚主震與衰減餘震；重疊爆炸可增強但有振幅上限。減少動態效果設定下停用鏡頭位移，改用持續 HUD 警示，核爆動畫本身完整播放至少 12 秒。
4. **N-4 迷霧中核毀建物移除（P1）**：建築確實被核爆摧毀時，所有曾記住該建築的席位清除其迷霧記憶；未死亡建物與爆炸範圍外記憶不得被清除或暴露。核爆特效的穿霧繪製必須與建築／單位視野資訊分離。
5. **N-5 焦土地面禁行（P1）**：一般地面部隊不得新進入永久核災區，路徑需繞行；空中單位及巨神兵可穿越。核爆時已在區內的地面倖存者必須能脫離，不能被禁行規則困死。攻擊移動、重疊焦土與混合編隊要有明確回饋，且被路徑阻擋、未實際進入的部隊不得累積輻射暴露。
6. **N-6 輻射變異怪物（P3；階段 0–2 完成後）**：核災生成或擴大時，致死半徑外的普通地面倖存者若已在變異帶內，或後續真的跨入變異帶，第一次有效模擬 tick 即轉成一次性的特殊怪物；不要求它在禁區停留數秒，也不把被 N-5 擋下、從未進區的部隊當成暴露。致死傷害先結算，死亡者不變異；空軍及巨神兵免疫。怪物失去玩家控制，對包含原隊友在內的所有陣營敵對，穩定選擇最近的存活目標並見人攻擊。此項需同批完成持久化／重播／P2P 同步、AI 目標判定、擊殺與人口統計，以及授權點陣素材；不得先做外觀再補核心規則。

**交付門檻：**先完成並靜態覆核 N-1、N-3 的投彈與同步震感，再收斂 N-2、N-4 的全席演出與迷霧記憶，接著完成 N-5 的焦土通行規則；所有程式與測例完成後才發布候選，統一驗收必須對準實際部署的 exact SHA。N-6 在階段 0–2 未完成前不開發；現有 N-1～N-5 回歸草稿不可視為通過，部署前也不把新一輪的需求重述當成已解決證據。

**2026-12-30 意外進入核災區語義收斂：**依最新玩家回報，原先「持續暴露達門檻」會讓地面單位短暫穿過變異帶後不變異，與「不小心經過就變種」不符。現改為第一次實際進入存活變異帶的模擬 tick 即轉變；N-5 仍先阻止正常命令與尋路進區，因此只涵蓋核災區擴至腳下、單位原已在區內或其他實際穿越狀況。致死半徑先結算，避免死亡單位生成怪物；變異結果由模擬狀態同步，渲染端不得自行推斷。這項規格修正尚未實作或驗證，且 N-6 階段 gate 不變。

**2026-12-30 六項核爆／核災回報整合：**確認本次六項回報沿用既有 N-1～N-6，沒有新增重複 backlog。N-1 明訂必須沿指定進場方向實際飛越爆心後才能進入投彈倒數；N-2 分離「投彈方看完整核爆動畫」與「地面衝擊區／焦土不得穿透未知迷霧」，區域圖樣改以依模擬視野半徑生成的硬邊遮罩裁切，且覆蓋潮翼科技視野加成；N-3 要求遠離爆心的所有玩家仍收到同起點、至少 8 秒且有主震／餘震層次的全場震感，核爆演出至少 12 秒；N-4 要求核爆確實摧毀的建築即使在迷霧記憶中也移除，同時保留存活建物與半徑外記憶；N-5 封鎖一般地面部隊通行，飛行單位和巨神兵豁免並允許區內部隊脫離；N-6 對第一次實際進入存活輻射帶的地面單位轉變為失控、敵對所有陣營的怪物。現有 N-1～N-5 程式及測例仍屬未驗證候選；N-6 仍受階段 0–2 gate 限制。本輪收斂 N-2 僅針對地面區域圖樣的資訊遮罩，不改投彈方可見的核爆疊加演出；未執行測試、build 或部署。

**2026-12-30 震感門檻統一：**本次重申的「所有玩家、任何位置都感到大地震動」沿用 N-3 現行驗收值：全席同步主震／餘震至少 8 秒，核爆演出至少 12 秒；較早候選紀錄中的「約 6 秒」已過時，不作為通過標準。減少動態效果時以同時長的全席 HUD 警示替代鏡頭位移。這次是規格釐清，並非新增實作或驗收證據。

2026-12-30 N-1 B-2 飛越任務狀態修正（候選，未驗證）：靜態追查發現舊流程在進場對準後刪除 `nuclearAim`，把超越航點留在 `target`；下一 tick 會把該航點當成新的爆心，讓飛越任務重新定向。候選改以持久化 `nuclearPassStage` 區分 ingress／pass，保留玩家指定爆心直到實際跨越投放走廊；checkpoint／delta／多人協定先升至 v11，再因新增 `nuclear-detected` checkpoint event 升至 v12，仍接受 v8–v11 舊存檔遷移。指定地點投彈不再依賴敵方主城仍存活，敵方 HQ 僅決定是否發送目標席位專屬核警報。後續驗收須覆蓋中途 checkpoint 還原後繼續飛越，以及 P2P／Node Authority／Cloudflare Authority 都把偵測通知只送給目標席位盟軍；未執行測試、build 或部署，N-1 仍未驗收。

2026-12-30 固定翼交戰射程修正（候選，未驗證）：exact-SHA #27／#28 的偵察機交戰環受 207 轉彎半徑限制，超過 180 武器射程；偏心盤旋首 10 秒只有約 68 tick 可射擊。一般空中交戰改為以目標為圓心、將環半徑限制在武器有效距離內，仍以連續飛行方式移動；B-2 拆除核電廠維持致死半徑外專用安全環。後續驗收須逐 tick 確認偵察機、截擊機、轟炸機及 B-2 不停在空中且可按冷卻造成傷害；未執行測試、build 或部署，固定翼交戰仍未驗收。

2026-12-30 N-3 震動期間操作座標修正（候選、未驗證）：全畫面核震會以螢幕像素平移世界畫面；原本 `toWorld()` 反算沒有扣掉同一平移量，震動時點擊選取、建造或命令位置會偏離畫面所見。現將渲染使用的震動偏移一併傳入 screen-to-world 反算；縮放錨點、可視世界範圍、雙擊／觸控同類全選與附近移動音效判定共用校正後的視窗邊界。新增含縮放與水平／垂直偏移的純幾何回歸案例，以及瀏覽器候選：實際啟動核震、確認畫面偏移非零、震動期間用滾輪縮放後檢查座標往返，再點選主城。這只補償顯示轉換，不改模擬座標；尚未執行測試或部署驗收。

### 2026-12-29 首頁首屏收斂（候選，未驗證）

- 首頁原本已把地圖和進階選項收合，單人 AI／實戰教學按鈕排在它們之前；進一步把顯示多人模式摘要的頁尾也收進「多人／進階設定」，避免它壓縮開戰按鈕首屏空間。
- 390×844 E2E 候選現在檢查地圖／進階區保持收合、首頁未捲動且兩個開戰入口完整可見。尚未執行 E2E 或畫面驗收。

### 2026-12-29 手機頂部 HUD 四列溢出靜態修正（候選，未驗證）

- 時代／時間列插入頂部 HUD 後，直向手機版實際有品牌、資源、時代時間、操作列四個子項，但 CSS 仍配置三列，操作列落入隱式第四列，可能超出 108px HUD；同段 `.#era-time-hud` selector 拼字錯誤，令時代列定位規則失效。另有資源名稱被直向版覆寫成 8px，低於 11px 手機關鍵文字下限；`max-width:600px` 原先隱藏品牌，讓「品牌與時代同列」規則失去對象。
- 390×844 版面改成品牌與時代／時間同列、資源第二列、操作第三列；列高改為 24/33/43px（加間距後符合內容高度），恢復品牌並把圖示縮至 22px、修正時代列 selector、資源名稱提高至 11px。E2E 候選檢查品牌實際可見、列幾何、資源／命令／戰況控制字級；未執行 E2E 或畫面驗收。

### 2026-12-29 #508 群島替代灘頭搜尋擴大（候選，未驗證）

- 追查四方群島 AI 運輸時確認，`safeTransportLanding()` 在正面灘頭被永久焦土封鎖時只掃來源島朝向的 ±90°，雖然註解稱搜尋全島，實際漏掉背岸半圈。已改為完整 360° 搜尋，仍按與出發方向的角距優先挑選安全落點。
- 新增正面及兩側被焦土帶封鎖、南側背岸仍可用的回歸案例。舊 exact-SHA #499 曾回傳 `{x:2253.99,y:1438.95}`，未達原測例要求的島中心以南 100 單位；覆核候選時發現加大焦土半徑後，斷言被意外放寬成只需越過島中心，現已恢復原 100 單位深南側門檻。案例另走正式運輸卸載流程，檢查四名乘客實際落點都在指定島且不在焦土，並確認外海航點可在 220 單位卸載範圍內。未執行測試或長局；這是可確認的替代灘頭搜尋缺口，不證明它是 #508 四方長局的唯一或主要根因。
- #502 卸載回歸原先把測試運輸船放在 120 單位海岸距離，但 AI 實際依 `navalApproachMargin('transport')` 進場（目前為 60）。案例現使用同一正式船體岸距 helper，並先斷言所選安全灘頭落在 220 單位卸載範圍內，再驗證乘客卸載及接回攻城目標；未執行測試，不能據此判定舊 #502 已解。
- #496 exact-SHA 顯示有待登船部隊時，運輸船航點被改到中央海域 `(1540,980)`，原有效接兵點是 `(490,947.99)`。候選先前只在已有乘客時保留接兵岸等待，漏了零乘客但已有登船預約；現改為只要預約部隊仍在同一接兵岸就保留岸邊停留點，是否已有乘客只影響船是否停在原地或靠岸待命。定向案例現在以「零乘客、有一名預約登船者、船上仍殘留中央海域錯誤航點」直接檢查船停在接兵岸、登船預約保留。未執行測試。
- #525 舊失敗只表示標準 AI 在 840 秒測例內未登上敵島，沒有留下運輸船、待登船者、貨艙、航路／重試、陸軍分布或人口資源狀態。候選失敗訊息現附這些末態欄位及登陸／總攻 gate，下一次 exact-SHA 才能定位卡在造船、接兵、航行或卸載；沒有改動成功門檻，未執行測試。
- #527 舊失敗快照捕捉到陸軍 `unit 125` 在島 1 卻鎖定島 3 的步兵 `unit 174`。島區過濾只套用 AI 新分派的建築目標，已存在的單位鎖定若目標於同一 tick 後段才卸船會殘留；現於 AI 派令與卸船後的 tick 收尾清除已登船或落在另一島的陸軍目標，新增「目標在 AI 回合末被運往另一島」的時序回歸案例。四方長局若再出現跨島鎖定，診斷會保存 tick、來源／目標島、目標登船狀態及移動 route/retry。仍未執行，不能推定四方長局已解。

交付順序沿用專案既定流程：只在發布前執行產生 Pages artifact 必要的 production build；先發布候選，再對已部署的 exact SHA 執行 `npm test`、Playwright smoke、其餘整合矩陣與公開資產檢查。單元測試或 smoke 不得重新成為發布前置門，否則會打亂「先發布、再統一驗證」的交付順序。失敗時回到實作、發布新 SHA、重跑完整驗證。

### 文件分工

- 本文件：唯一主線、優先級、依賴、決策門與完成狀態。
- [`game-feel-usability-art-improvement-plan.md`](./game-feel-usability-art-improvement-plan.md)：介面、手機、操作回饋、視覺與聲音的設計細節；完成狀態回填本主線，不另起平行待辦。
- [`multiplayer-verification-report.md`](./multiplayer-verification-report.md)：網路拓樸、測試樣本、已知限制與部署證據；不是功能計畫，也不把舊 SHA 的通過結果當成本版通過。
- [`balance-report.md`](./balance-report.md) 與 [`human-playtest-protocol.md`](./human-playtest-protocol.md)：分別記錄 AI 量測和真人研究方法；兩者不能互相替代。
- [`nuclear-era-expansion-plan.md`](./nuclear-era-expansion-plan.md)：核能／第五時代的既有詳細設計。階段 0–2 完成前只修正現有核能缺陷與反制，不啟動新增內容。

### 2026-12-28 新提案整合審核

本次提供的《南海爭霸》改善計畫以 GitHub 公開版靜態檢視為基準，沒有讀 repo 內舊計畫，也未做實機驗證。它的 0–4 階段可直接併入下方唯一主線，不另建第二份排序表；提案中的週數僅供估算。以下差異已納入主線決策：

- **先止血與凍結範圍**：階段 0–2 的通過條件關閉前，不排新勢力、兵種、地圖或第五時代；修既有 bug、教學、連線與介面不受此限制。首頁、手機 HUD 和 README 數值要按玩家可觀察結果驗收，不以程式存在相應元件作完成證據。
- **多人架構採免費權威 Worker 作為公開目標**：不再把房主瀏覽器移交作為公開路線。現有 P2P handoff 會把完整 `game.checkpoint()` 交給訪客，可能暴露迷霧狀態；Workers Free SQLite Durable Object 已有逐席視野 checkpoint、房主斷線後繼續模擬及保存失敗時停止對局的路徑。完成前仍須先補上免費權威公開路線的精確部署與雙端驗收；未通過前不得把候選說成已切換。Workers Free 額度耗盡時明確失敗並停止，不升級、不啟用付費服務、不接受自動計費。免費 STUN／直接 P2P 僅作實驗或權威服務不可用時明確提示的限制路徑，不宣稱能穿越所有 NAT。
- **教學和平衡不能只看自動化斷言**：AI 300 秒接觸可由模擬確認；「新手能說出勝利條件與出兵時機」須用真人教學 protocol。先固定 seed、樣本與區間算法，重跑矩陣確認變動可歸因，再決定是否改勢力或核能數字；建議中的 +8–10% 移速、15 分鐘核能門檻、B-2 倒數等都是待評估選項，不視為已批准的數值需求。
- **核能分兩層處理**：階段 0–2 只修新手可控性和現有核能反制，並比較拆分 B-2／巨神兵前置；新增科技／兵種走既有核能專題並受凍結 gate 管理。完成證據需包含沒有空軍的一方實際可執行的反制情境。
- **工程與發布流程以 exact SHA 為準**：保留 `sim.ts`／`main.ts` 行為不變拆分、快照註冊、素材併發／逾時／孤兒清冊及公開 bundle 不含長效 TURN 憑證的安全檢查（服務本身維持停用）。production build 僅作 Pages artifact 前置；整體開發候選收斂後發布，再對該 SHA 跑測試、Playwright smoke、整合矩陣及公開資產檢查。
- **時間和相依關係**：新提案各階段估算有重疊，不可相加當成總工期或交期承諾。實際順序依前置 gate、免費 Workers 額度／容量、真人測試及精確部署 SHA 的結果調整；外部 TURN secrets 與付費 relay 不屬本計畫依賴。

以上審核把提案內容併入唯一主線；每個條目仍沿用本文已記錄的「已實作／候選／已驗收」狀態，不能因計畫文字合併而升級完成狀態。

### 2026-12-29 盲測缺點計畫整合審核

使用者提供 `/Users/huangjianzhe/Downloads/nanhai-improvement-plan.md`。這份資料的強項是記錄玩家實際操作與程式閱讀得到的具體失敗步驟；適合作為需求證據和驗收情境，不能取代本文件的排序、狀態或發布關卡。文首宣稱「44 項任務」，但依 M/T/S/H/V/MU/B/A 編號逐項計數為 50 項，後續引用任務數時以實際 ID 清單為準。它的基準 SHA `04c99b1` 與 2026-12-29 當前工作樹相同，截至 2026-12-29 本機已有 31 路徑候選，故每項仍需以目前程式重查，不能把盲測當成當前版本實測。

| 外部任務 | 融入現有主線 | 決策與邊界 |
|---|---|---|
| M-01、M-03、M-05、M-07 | 階段 0/1：加入失敗可見性、玩家可讀連線診斷及重連 | M-01 的付費 TURN 金鑰與 relay-only gate 已取消；只驗證免費直連路徑會如實顯示受限 NAT 可能失敗，不建立憑證或中繼依賴。 |
| M-02 | 階段 1 的架構決策待辦 | 舊提案的 Worker WebSocket relay spike 已由 Workers Free Authority 公開路線取代；不另外建立逐封包 relay，也不再以 TURN spike 作前置。 |
| M-04、M-08 | 階段 0/1 的加入易用性 | 房間分享連結、空邀請列表指引和洽談限流提示可作為連線成功後的體驗收尾；不阻擋目前的連線止血。配對佇列屬新功能，延後，不與加入失敗修復綁定。 |
| M-06 | 階段 1 免費權威公開路線 | 先確認現行正式 Worker 已含 Authority 與 fail-closed 版本；若需更新，先以 Workers Free 部署 Worker，確認部署結果，再切 Pages build 的公開預設。驗收逐席視野、房主離線續局、配額失敗停止、8 席容量及 Pages 雙端開戰；exact-SHA 通過前保持候選未完成。不得建立付費 TURN／升級／計費服務。 |
| T-01～T-05、S-01～S-03 | 階段 2 新手與狀態一致性 | 採納可操作的目標標記、建造即時回饋、教學視野、結算數據、研究／訓練進度不殘留及單一狀態來源等場景。維持 repo 現行六步「實戰到勝利」教學與真人理解度 protocol；外部文檔中 11 步盲測流程不另變成第二套課程規格。 |
| H-01～H-09、V-01～V-08 | 既有遊戲手感／美術子計畫；主線記狀態 | 有可用的版面與美術觀察，逐項先核對目前 viewport／素材。H-08 戰報驗收需明列即時事件：誰擊破／摧毀、哪個我方單位正在受攻擊、核彈警報、私訊通知；不要把完整聊天內容公開到戰報。V-08 植樹場與農田辨識沿用既有植樹場玩法；工作樹已接上專屬樹苗林插畫到建造卡與地圖建物，不複製既有玩法，仍待渲染尺寸驗收。 |
| MU-01～MU-06 | 階段 4 美術與音訊收尾 | 音樂分層、無障礙音量和版權清冊有用；先完成音訊狀態與來源治理，再排情境曲目。新增原創音樂時沿用本工作階段的音訊工具規範；不把六首曲目列為 P0。 |
| B-01～B-04 | 階段 3 平衡量測與節奏 | 接受固定 5 分鐘資源／人口／時代時間線作基線輸出，納入多種子與信賴區間矩陣；單次盲測不得直接導出經濟倍率。前期接觸已在候選，仍以標準 300 秒內可觀察接敵驗收。 |
| B-05～B-07 | 階段 3 後續設計議題 | 使用者先前要求武器配合時代，故保留為明確需求；但舊單位自動換裝、數值階梯和新外觀會改變戰鬥、平衡及同步資料，不在階段 0–2 未關閉時展開。先量測、定義兵種設計並核對 checkpoint／重播相容策略，再切小項。 |
| A-01～A-04 | 階段 1/4 可靠性與長期 hardening | delta／快照與成本觀測接入現有 P2P／Worker 工作；確定性同步和 WebSocket 封包中繼是架構遷移，等 spike 和封包量證據後再決策。Worker 不承接模擬器。 |

外部文件要求每小項單獨測試、建置、手動盲測與提交，與本主線「完成候選後，只為 Pages artifact 執行 production build；發布後在同一 exact SHA 做完整驗收」的順序衝突，因此不採用它的逐項交付規則。這不降低自動化或真人驗收標準，只統一到現有發布關卡。外部文件的「不要參照其他開發計畫」也不適用於使用者已明確要求的整合工作；本主線仍是唯一排序入口，其餘文件保留細節與原始證據。

### 2026-12-29 外部盲測提案適用性結論

- 這份建議適合當「問題證據與驗收情境」，不適合直接接管排序。它把多人入房失敗、新手教學卡點、面板不同步、版面資訊不足、視覺辨識、時代武器與架構風險拆成可追蹤條目；對照主線後，沒有發現需要另建第二份 backlog 的理由。
- 優先採納其可重現、玩家可見的項目：M-03 房主加入通知、M-05 可操作連線診斷、T/S 教學與狀態一致性、H-08 即時戰報事件欄位、B-01 多種子量測、V-08 植樹場辨識。其盲測紀錄提供起始假設，不代替目前版本或部署版驗收。
- 條件採納架構改動（歷史提案，已被零付費決策取代）：M-02／A-01 的 WebSocket 中繼仍須跨網失敗和封包量證據；房主接手不再作公開路線；M-01 TURN 憑證與 relay-only 真機驗收已取消，禁止建立付費依賴。
- 延後會擴大產品範圍的提案：公共配對佇列、情境配樂完整曲目、舊單位時代換裝與新單位外觀。它們保留在各自子計畫，受階段 gate 管理；不混入連線止血或數值修正。
- 不採納逐條先測試／建置／手動盲測／提交的交付節奏，因為本專案已明確採用「候選完成後發布，再對 exact deployed SHA 統一驗證」。每項仍需測例和可量測完成定義，只統一執行時點。

### 2026-12-29 M-04 房間分享流程候選（未驗收）

- 已在工作樹補上完整房間加入 URL：建房後顯示連結及本機生成的 QR Code，提供複製房號、複製連結；支援 `navigator.share` 的瀏覽器另顯示系統分享按鈕。
- URL 使用 GitHub Pages 目前 pathname 與 `#join=<房號>`，不包含玩家暱稱；開啟連結只預填並展開加入面板，不會在未確認前自動連線。房號仍經既有 `validateRoomCode` 驗證。
- `tests/v2-e2e.mjs` 已補手機瀏覽器候選案例：有效 hash 會填入六碼並保持未連線，無效 hash 會展開加入面板但不填入房號；再模擬剪貼簿權限拒絕與系統 copy fallback 失敗，要求完整 URL 輸入欄自動全選，方便手動複製。尚未執行。
- 這只改善分享與加入入口，不修復 TURN、信令或 P2P 網路可達性。QR 掃描跨裝置加入、GitHub Pages 子路徑與桌機／手機版面都尚未驗收；維持候選狀態。
- 本輪工作樹共 41 個修改／新增路徑；此前 31／33／39 路徑是外部計畫初始整合與房間分享候選階段的快照，不代表目前數量。不得據此宣稱任何 gate 通過。

### 2026-12-29 八席 P2P 大封包傳送候選（未驗收）

- 既有八席瀏覽器流程只驗證小型定向訊息；`tests/transport.test.mjs` 的 285 KB 左右案例只單測編碼／組裝，沒有證明實際 RTC 傳輸會把分片交付第八席。
- `tests/v2-network-e2e.mjs` 先保留八席 RTC 定向 300 KB packet transport 案例；另在實際 8 人 UI 開戰後，由 DEV-only fixture 複製合法單位狀態，生成超過 256 KB 的分席 `GameCheckpoint` 並強制送至第八席，要求第八席實際還原 1,800 筆新增狀態。checkpoint 尺寸須低於 1.3 MB 傳輸上限。
- 這比單純封包重組更接近遊戲同步路徑，但仍是合成單位負載，不代表真實長局分布、效能或 8 席長局已驗收。尚未執行 E2E；後續要以部署 SHA 驗證長局快照、雜湊分歧重同步及封包壓力。

### 2026-12-29 #508 登陸至攻城接續覆蓋候選（未驗收）

- 舊失敗快照裡已有部隊登陸但未形成主城攻擊目標；既有案例分別測「登陸後 AI 指派主城」和「運輸船卸載」，沒有串接兩段生命週期。
- 根因候選是卸載流程把乘客的 `targetId` 清空後立即返回，必須等下一次 AI 回合再重新找攻城目標；長局快照顯示有登陸兵但 0 個主城目標。現在軍運 AI 卸載成功時直接把存活目標 HQ 指派給該批乘客，並清掉舊巡邏／守衛狀態。
- `tests/v2.test.mjs` 新增完整定向流程：載兵軍運船抵達目標島安全接近點、全員卸載至該島，卸載當 tick 即要求乘客取得 HQ `targetId`，再經下一次 AI 回合確認攻擊目標保留。此仍是候選，不能單獨證明四方長局勝利。
- #513 外島前哨靜態續查發現另一個可能的派工循環：工人抵達有可建址的資源島但資源不足時，AI 會立刻把工人重新指派登船，令保留的前哨成本失去就地採集來源；同時，唯一空船可能被軍運攻城角色提早接管。現在船已到該島且建址可用但材料不足時會保留工人在島上採集；只要外島前哨目標仍有效，唯一空船也不會被攻城流程搶走。材料足夠後仍走正常付費建造。這是候選根因修正，尚未執行回歸或長局。
- 尚未執行案例或四方長局；#508 仍未結案。

### 合併後主線與依賴

| 順序 | 主線 | 合併項目 | 關卡／完成證據 |
|---|---|---|---|
| 0 · P0 止血 | 連線、數值來源、首頁起戰、手機資訊、空軍操作及畫面噪音 | 新提案 0-1～0-4；B-2 明確起飛／指定地點核打擊、固定翼交戰持續飛行、取消建築施工進度條；既有免費 STUN／直連狀態提示、勢力常數生成文件、手機 HUD 候選 | 多人以免費直連／STUN 建房、加入、開戰及下指令；TURN relay-only 不列必過，不建立或啟用付費 TURN。連線狀態須如實顯示直連與 TURN 未設定，受限 NAT 可能失敗並列為已知限制；README、程式與報告同源一致；首頁 10 秒內可開局；390×844 時代／時間／血量常駐可見。玩家 B-2 生產後留在機場旁，明確起飛後仍須指定地點才投彈；固定翼在攻擊時持續飛行，只在機場／航母整補停留；建築施工不顯示專用進度條或百分比但仍逐步成形。逐項只以部署候選 SHA 驗收。 |
| 1 · P0 多人 | 持續性、同步診斷、防偽與濫用 | 新提案 1-1～1-3；P2P 分片、hash／重同步、去重持久化、Worker authority checkpoint、公開戰績逐席確認候選 | 公開預設維持 Cloudflare Signal Worker + STUN-only WebRTC P2P，由房主瀏覽器權威模擬；免費 Durable Object Authority 是未採用的可選拓撲，不得在本 RC 靜默切換。P2P handoff 候選會把完整 `game.checkpoint()` 傳給訪客，可能洩漏迷霧狀態，不能發布為房主接手方案；免費 TURN 未設定的受限 NAT／UDP 網路明確告知可能無法連線。Signal Worker 需先於 Pages 發布：GitHub repo 目前沒有 Cloudflare deploy secret，故不設會失敗的自動 deploy job；完整候選收斂後使用已登入 Wrangler 手動部署，記錄 Worker deployment ID/version 並先做正式 Worker join contract probe，再發布 Pages。Worker checkpoint 持久化不等於 P2P 房主移交；Authority 如要改成預設，須另行完成逐席視野、房主離線續局、8 席負載、配額 fail-closed、部署版本及公開 Pages 雙端驗證決策。 |
| 2 · P1 新手與節奏 | 教學會打、前期有接觸 | 新提案 2-1～2-2；六步實戰教學、戰術速讀卡、標準 AI 200 秒小隊接觸候選（群島跨島運輸、同島本地巡察） | 新手可不求助說出勝利條件與出兵時機；標準 AI 300 秒內讓玩家視野實際看見敵方作戰單位（不以 AI 內部目標指派代替）。E2E 只能驗 UI／流程，理解度須按真人 protocol 觀察。 |
| 3 · P1 平衡與核能 | 先建立量測，再改規則 | 新提案 3-1～3-2；多 seed bootstrap 候選、核能現況與防空／地面反制 | 先跑可重現矩陣並報信賴區間，再用結果決定數值；資源 ±8% seed 只量庫存敏感度，不是地形、AI 策略或真人代表樣本。核能工作先完成新手可控性及無空軍反制；新增第五時代／兵種須等階段 0–2 gate 關閉。 |
| 4 · P2 工程與交付 | 維護性、載入、安全、CI | 新提案 4-1～4-3；欄位註冊表、素材清冊／按需載入、正式 bundle 與 Pages workflow | `sim.ts`／`main.ts` 拆分以不改行為為界；快照註冊漏項能被測試攔下；資產清冊完整且只載本局所需；乾淨 CI 執行 tests、build、官方 Chromium smoke，且正式 bundle 無長效 TURN 憑證。 |

### 2026-12-31 目前狀態（歷史快照；最新狀態以最上方接手卡為準）
- 本機 `main`、`origin/main` 與 Pages 最新成功部署同為 `a1818ea8e52f9a73cb887d35e2a1f7e5a8dd882d`；Pages publish run `52931534297` 成功。對應 post-deploy run `52931684469` 已取消。最近完整驗收 `9fcf7d7` run `52928267026` 和 `8c3a22a` run `52929324358` 均為 680/684；兩者實際失敗仍為 #209、#458、#460、#461。不得從取消 run 推定修復有效。
- 工作樹候選共四路徑：本計畫、`src/v2/sim.ts`、`tests/hard-ai-expansion.test.mjs`、`tests/v2.test.mjs`。候選內容包括 #209 機場搶修／接手既有工地施工者、#458 倒數量測窗、#460 B-2 航點恢復與核爆安全攔截、#461 已承諾攔截的燃料門檻；都未執行驗證、未提交、未部署。
- #209 原始失敗在困難 AI 501 秒已達時代三，卻沒有空軍或機場。候選將缺失機場提升到 AI 派工前段，實際支付建造成本，並在合法站位驗證後接手低優先建築的施工者；也讓仍綁在已摧毀／失效機場的工人可參與重建，避免最後一名工人被舊 assignment 鎖住。建場與毀損機場接手案例尚未驗證。
- #458 原始 exact-SHA 錯誤是「兩枚核彈應各爆炸一次」，實際只收到一次；第二架 B-2 警報後只模擬 220 ticks（11 秒），不足以走完 15 秒倒數。候選改為 320 ticks（16 秒），同時保留第一目標被突破、第二目標存活、兩次爆炸與第二組防線斷言。這是量測修正，不是產品通過證據。
- #460 原始失敗在 strait、零間隔、部署 x=200 時至少有一棟目標被核爆摧毀。候選除保留每波攔截分組外，依攔截彈飛行時間預估 B-2 命中時的位置；若墜落核爆會傷及盟軍建築便暫緩開火，待安全後續射。新增定向案例。若攔截點位於目標附近，B-2 墜毀核爆本身會傷害目標，因此不得把「擊落」單獨當作防守成功。產品與案例均未驗證。
- #461 原始跨圖案例要求三架 B-2 都被攔截但失敗。候選使已承諾防空任務的攔截機不受一般返航油量門檻打斷，並保留實際資源／人口限制；新增低續航不中斷案例，並以兩架存活、足額資源的末態驗證補回四架的直接派工案例。尚未驗證跨圖、多波次行為。
- P0／P1 長期待辦仍包含免費直連／STUN 跨網建房開戰、多人房主接手及快照分歧定位、首頁／手機實機驗收、教學和前五分鐘 AI 接敵、多種子平衡矩陣、核能地面反制；付費 TURN relay-only 不在核定範圍。P2 尚有快照欄位註冊、素材按需載入、CI smoke、安全收尾。階段 0–2 gate 未關閉，不做 N-6 變種單位。
- #460 安全攔截條件已靜態對照既有近距離案例：按彈丸飛行距離預留爆心安全空間，新定向案例驗致死圈內不射、圈外恢復射擊；實際彈丸速度與安全預估現共用 `STANDARD_PROJECTILE_SPEED`，避免硬編碼漂移；沒有 runtime 證據。#461 補機派工現有 2 架存活、缺額 4 架的精確資源案例；核對派工旗標後由急迫分支跳過策略預留，`train()` 仍做真實成本與人口限制。新增直接案例，尚未執行。#209 已檢查已失效機場綁定工人的回收 gate，新增「最後工人從死機場接手重建」定向案例；站位仍交原 build validator 判定。候選未驗證。下一步靜態覆核四路徑候選的交互與全局行為，優先檢查 #460 連續攔截安全等待和 #461 補產佇列，再依唯一主計畫收斂更早優先級。僅待辦程式全部實作、review 後才提交／部署 RC，然後對該 exact Pages SHA 統一驗收。
### 目前合併判定與尚缺工作

- **目前候選狀態（2026-12-30）**：本機 `main` 與 `origin/main` 都在 `13541295ef47839d728862086935869ac3f42dda`；工作樹有 20 個產品路徑未提交（完整清單以目前 `git status` 為準）。這批候選尚未建置、提交或發布；近期另補空船與軍用混載船的工人接人預約／航線重建、核工程前置鍛造場預算優先、首個核科技失敗狀態快照、群島民居選址錨點，以及 P2P 房主接手 ready ACK 配對、超時輪替與命令後立即補快照，均未驗證。GitHub Pages 最新已部署 SHA 仍是 `13541295ef47839d728862086935869ac3f42dda`（publish run `52701305620`）；其 exact-SHA 統一驗收 run `52701454066` 在 652 項中 622 通過、30 失敗，artifact、公開頁面雜湊、Chromium smoke、Signal Worker join contract 與雙客戶端 P2P 步驟通過，unit/service 失敗使後續矩陣跳過。候選必須整體發布後再用新的 deployed SHA 重跑，舊 SHA 通過的步驟不等於候選驗收。
- **Pages 驗收順序核對**：`.github/workflows/pages.yml` 在 deploy 前只執行文件／公開資產檢查與 production build；`post-deploy-validation.yml` 才對該 Pages run 的 SHA 執行 `npm test`、P2P／network／browser E2E 與線上 smoke。現況符合「先發布候選，再對同一 deployed SHA 統一驗收」，無需為此改 workflow；需在候選發布時核對 post-deploy workflow 仍以 `workflow_run.head_sha` 綁定部署 SHA。
- **核災 N-1～N-5 靜態接線盤點**：目前來源可找到 B-2 飛越投放走廊、盟軍核爆觀測窗、全席震感與減少動態提示、核爆建築記憶清除、焦土通行例外／脫出等實作路徑。這只證明候選有程式接線；沒有在目前候選 SHA 上執行統一驗收或公開版逐項驗收，五項均維持未驗證。
- **P2 素材首頁預載缺口**：`prepareGameArt()` 在首頁首屏素材解碼後原會立即呼叫 `ensureEarlySeaAirArtLoaded()`，即使尚未開戰也開始下載海空圖；開戰時既有背景批次本來就會排入海空素材。現移除首頁階段請求，讓它延至 `beginMatch()` 後的背景批次；390×844 E2E 候選新增首頁無海空請求、開戰後有海空請求的觀察。未執行 E2E 或網路載入驗收。
- **歷史 TURN 提示候選（已撤銷）**：曾把 HTTP 503 解讀為應設定短效 TURN 憑證；零付費決策後此路徑與 relay-only 驗收已取消，不可執行。現行提示只說明沒有 TURN 中繼、受限 NAT 可能連不上；其餘服務錯誤仍分開提示。
- **核爆 checkpoint 已知失敗證據／候選修正**：`/tmp/nanhai-f684-failed.log` 的 SHA `f68468e` 測例 #451 在 strait／jianguo 對局中，seat 1 的核爆後 checkpoint 還原回傳失敗。靜態追查發現分席過濾可把 `falloutZones`／`nuclearShockZones` 與 `airRaidTeams` 留成空陣列，而還原後的 `snapshotState()` 會省略空的可選欄位，造成重算 hash 不一致；`checkpointFor()` 現在在分席過濾後刪除空欄位。這是對應舊失敗的根因修正候選，未執行案例；仍須確認各席快照可還原且非盟友看不到迷霧內爆點。
- **核災 N-6 狀態更正（2027-01-01）**：舊摘要「來源沒有 mutant／變種單位實作」已過期。現工作樹已有部分候選：每 tick 在可存活焦土轉化地面單位、把變種旗標登錄至 unit checkpoint、排除玩家選取／人口／己方視野、以獨立敵對條件選取與攻擊單位和建築，並有專用素材路徑。這只證明部分程式接線；尚未完整覆核死亡／擊殺／勝負、replay 與多人分席遮罩、重疊焦土效能、素材實際呈現，也沒有執行驗收。N-6 仍維持 P3，階段 0–2 gate 關閉前不擴充；歷史「尚未實作」敘述只作當時紀錄，不代表目前狀態。
- **最新失敗的待收斂範圍**：run `52701454066` 的 30 項失敗包含固定翼射程、B-2 飛越／返航／截擊、核能長局生產、群島運輸與 AI 經濟。其後工作樹已加入多項對應候選（含 B-2 ingress／pass、截擊前偵測事件、軍運 cargo／pending-boarder 生命週期與 AI 機場重建）；未在這個候選上跑驗收，不能判定哪些已關閉。此段為歷史缺陷紀錄；TURN relay-only 已退出核定範圍，不得設定憑證或採購服務。先收斂可在程式內修正的候選，再做 artifact build、整體發布，發布後對該 SHA 統一驗收並核對公開頁面與資產。
- **下一步**：收斂 AI 核能首階段研發、群島民居／外島登陸長局，以及多人房主接手剩餘根因；候選仍需完整實作收斂後才能進 Pages 發布，再對 exact deployed SHA 統一驗收。

### 2026-12-31 最新續接核對

- 最新 GitHub run list 沒有新部署／驗收：Pages SHA 仍為 `a1818ea8e52f9a73cb887d35e2a1f7e5a8dd882d`，publish `52931534297` 成功；`52931684469` 取消；最近完整結果 `52929324358` 為 680/684，失敗 #209/#458/#460/#461。
- 本機 `main` 為 `75beb05af66503a00f32f3f994098a38cdcdff5c`；七條 dirty path：`AGENTS.md`、`docs/game-quality-improvement-plan.md`、`server/signal-worker/src/authority.mjs`、`src/v2/network.ts`、`src/v2/sim.ts`、`tests/hard-ai-expansion.test.mjs`、`tests/v2.test.mjs`。既有變更均保留，未測試／建置／部署。
- 共用持久化入口現讓任何 Authority room write failure 都終止房間、通知連線玩家、拒絕重連並 best-effort 刪除舊 checkpoint；靜態語法檢查通過。AI 緊急空軍場接手工人靜態追線未發現永久遺失：原工地會在後續 AI turn 重新列入 unfinished types；空出施工者後才可再次接手，期間可被優先空軍場佔用。
- #460 靜態對照：`forecastDefenderShot()` 與 live `unsafeNuclearIntercept` 都以目前 B-2 座標、`STANDARD_PROJECTILE_SPEED - movementSpeed(B-2)` 估追彈飛行距離，並比較每棟存活盟軍建築的 `NUCLEAR_LETHAL_RADIUS + BUILDING.radius + projectileFlightDistance`；forecast 與 live 的倒數撤離都使用 `nuclearEgressOrbitAngle()` 及相同每 tick 轉向／移動限制，未找到可證明差異。此為靜態比對，#460 未驗收。
- #461 quota 候選：所有盟軍現役／queue 數仍共同扣抵攔截需求，新增補產槽只按 `alliedAiDefenders`（有完工空軍場且 `trainFailureReason` 通過）分配；未改真實 `train()` 資源／人口 gate。未驗證多盟友席位 quota。
- 下一步靜態追蹤 B-2 警報取消、續航不足返航、倒數結束及死亡四條生命週期，核對 `nuclearDefenseGroupCommitted` 是否只在威脅存活時保留。開發期不跑 tests、E2E、矩陣、smoke 或驗收 build；零付費限制持續生效。

- **2026-12-30 房主訊號中斷時停止舊模擬（候選、未驗證）**：Worker 會在房主訊號 WebSocket 關閉時升任已同步訪客；但舊房主瀏覽器若 RTC 仍連線，原本只顯示訊號服務中斷並讓本機模擬繼續，形成舊主與接手快照分叉。P2P signaling close 現另通知主畫面；進行中舊房主立即暫停模擬、停用「等待戰友歸隊」續跑按鈕，明確說明接手可能未完成並提供另開 AI／離開路徑。網路 E2E 草稿改為只關閉房主 signaling socket、保留舊瀏覽器與 RTC，斷言舊主 tick 停止並由已同步訪客接手。未執行 E2E；仍需 exact-SHA 驗證接手成功、無雙主續跑，以及無可接手快照時的安全終止行為。
- **2026-12-30 房主接手動作快照即時同步（候選、未驗證）**：訪客命令執行後，去重表與遊戲狀態原只在下一個最多 900ms 的週期 handoff checkpoint 一起送給候選新房主；該間隔斷線會讓接手狀態與命令去重結果不一致。現在每筆訪客動作完成並記入去重表後，立即向當選接手候選送完整遊戲 checkpoint、roster、去重表與戰績同意狀態；同一份去重快照同時用於封包與 trace，避免重複複製。網路 E2E 草稿在房主仍在線時由訪客訓練單位，要求房主記錄 `guest-action` checkpoint 且候選收到相同 checkpoint hash，再進入 signaling 中斷接手流程。未執行 E2E；還需衡量高頻命令下完整 checkpoint 的頻寬成本，並在 exact-SHA 驗證動作狀態／去重一致、接手 60 秒門檻與多席穩定性。
- **2026-12-30 #553／#556 工人接船預約續修（候選、未驗證）**：`aiExpandIsland()` 會讓一般資源船與軍用標記船延續 worker 接人行程。AI 渡船在群島外海沒有目前航點、岸上仍有工人預約時，unit movement 先保留預約；不論船上是否還有工人貨物，AI 下一回合都優先重建回預約島的接人航線。若船有明確離開該島的航點、預約工人失效或船艙已滿，仍清除過期預約。候選案例涵蓋船上有 worker cargo 與空船兩種情況；尚未執行測試或長局，需驗證預約保留、接人路線重建、登船與前哨施工，並確認跨島錯誤預約會釋放。

### 歷史基準：exact-SHA `52409509231`（SHA `04c99b194eae5d2b03459de8436f54bce19757c8`）失敗清單

重新讀取 GitHub run 的完整失敗輸出，確認 `npm test` 共 600 項、586 通過、14 失敗。以下只記錄已被 `acba86f8` 取代的舊 SHA 基線，不代表目前部署狀態；該 SHA 的工作樹候選未對當時候選 SHA 重跑。

| 測例 | 舊 SHA 失敗摘要 | 目前處置／驗收狀態 |
|---|---|---|
| `action-feedback` | Node ESM 找不到 extensionless `src/v2/sim` | 候選已改 `.ts` import；未重跑。 |
| #49 素材來源清冊 | `heavy-metal-impact-002.ogg` 缺來源／授權紀錄 | 工作樹已有音效來源文件候選；未重跑。 |
| #241 核能狀態文案 | 舊斷言要求逐級次數，與玩家操作指引不一致 | 候選斷言改驗實際可行動指引；未重跑。 |
| #434、#468、#477、#479 | 核能長局未補回截擊機、群島未生產偵察機、自然開局偵察未成隊、海戰未開火 | 各有資源／派工／偵察隊／首艘戰鬥艦候選修正；AI 長局仍是主要未驗證風險。 |
| #508、#513 | 四方群島未殲滅主城、群島資源島未建立前哨 | 有軍運改派與外島建址／續建候選及診斷；需新 SHA 長局驗證運輸抵岸、卸載、攻城與施工全鏈。 |
| #521 | 測例引用 `ERA_TIME` 未定義 | 候選已補匯入；未重跑。 |
| #530 | 教學行為案例缺三人前提，和預期行為不符 | 候選已補齊前提；未重跑。 |
| #546 | 研究與時代升級併行規格斷言失敗 | 候選已拆開佇列阻擋並保留 checkpoint 同步案例；未重跑。 |
| #575、#586 | 牆軸原始碼鎖定斷言仍查舊實作位置／字串 | 候選斷言已同步共用 helper；未重跑。 |

失敗清單把可由程式／測例局部修正的項目和需完整模擬的 AI 長局分開。下一輪候選發布後，對 exact SHA 重跑全套測試，逐項比對這 14 項與其他部署關卡；舊 SHA 的 586/600 不當作候選驗收證據。

- 多項候選已落在工作樹：分片、重同步診斷、快照註冊、去重表序列化、多種子評估、手機 HUD／教學覆蓋、按需素材、舊圖清理、AI 前期接觸、Worker checkpoint 及公開戰績逐席確認。它們都未經本輪統一驗證，維持「候選／未驗證」狀態。
- **歷史狀態，已被零付費決策取代**：舊紀錄曾把 TURN provider secrets 未設定與 relay-only 成功列為階段 0-1 外部阻塞；目前不建立 secrets、不採購 relay，該驗收已從核定 gate 移除。
- 2026-12-30 P0-1 TURN 提醒可見性補強（候選、未驗證）：靜態追查確認 `status()` 本來就會把 `turnConnectionNotice` 附加到持續顯示的房間狀態，並非被 lobby 覆蓋；另在 P2P 建房／加入成功後加 toast 作即時提醒，權威房間不顯示 P2P TURN 提醒。未執行瀏覽器驗收，需確認 503 提醒可讀、直連成功不誤報為連線失敗，且 relay-only 仍明確拒絕。
- 2026-12-30 #389 固定翼飛行案例與 B-2 進場規格對齊（未執行）：公開失敗只因 4.5 秒觀察窗內 B-2 尚未啟動 10 秒核警報倒數；目前指定爆心任務必須先完成 ingress 與實際越點，故不應要求這段短窗已進入倒數。保留每 tick 非零位移與累積航程門檻，B-2 改檢查觀察窗結束時仍處於指定核任務（ingress／pass／倒數）而非要求提早越點。未執行案例；需 exact-SHA 確認四種固定翼持續飛行，且 B-2 後續仍按完整航線越點投彈。
- **歷史 TURN 狀態（零付費決策前，已撤銷、禁止執行）**：2026-12-29 唯讀查到正式 Worker secrets 為空、`/turn-credentials` 回 HTTP 503；舊紀錄曾提及建立 Realtime TURN key、設定 `TURN_KEY_ID`／`TURN_KEY_API_TOKEN` 與 relay-only 驗收。這些步驟已撤銷，不得執行或再次徵求付費授權；前次錯誤主機名 DNS NXDOMAIN 也不作服務狀態依據。
- 2026-12-29 直接對正式 signaling Worker 做短生命週期 WebSocket 入房探測：建立 2 席房間後，訪客收到 `type=joined`、`peerId=p1`，但回覆沒有 `seatToken`；這正會觸發現行 Pages 客戶端「訊號服務沒有提供有效的房間席位憑證」並中止加入。Cloudflare `wrangler deployments status` 顯示正式 Worker 最新部署仍為 2026-12-18；GitHub Pages workflow 只發布靜態頁，沒有同步發布 signaling Worker。這是已重現的版本契約不一致，不是推測。現行工作樹 Worker 已包含席位 token 回覆；候選發布必須先部署 Worker，再由公開 Pages 對該端點做 create/join 契約探測，確認回傳符合 UUID v4，並完成異地雙端開戰驗收。此處無法證明 STUN／TURN 對所有 NAT 網路可達；TURN 503 仍是獨立問題。
- **2026-12-29 席位憑證熱修已部署並做正式端點探測**：從乾淨 Git commit `04c99b194eae5d2b03459de8436f54bce19757c8` 部署 signaling Worker，Cloudflare version `3ba7a396-8910-41e7-bf37-5cbf26a5a90d`（version 14）。部署初期一個探測仍讀到無 token 的舊回應；再以正式 Pages `Origin: https://polik18.github.io` 重新建房並加入，收到 `peerId=p1` 與合法 UUID v4 `seatToken`，房主亦收到 `peer-joined`。後續公開 Pages 的雙瀏覽器 smoke 也確認兩個隔離瀏覽器 context 可入房、準備、開戰並交換 P2P DataChannel 封包。仍未驗證異地網路／跨網開戰或 relay-only，且 TURN 端點仍回 503。未將 44 個未提交工作樹路徑部署至 Worker。
- 為防止 Pages／Worker 再次版本脫節，`post-deploy-validation.yml` 現新增正式 Signal Worker WebSocket smoke：以 Pages Origin 建臨時房、加入一名訪客，驗證 `p1`、UUID v4 `seatToken` 及房主 `peer-joined`。`npm run test:signal-worker-live-smoke` 已對正式 Worker 執行並通過；GitHub CI 尚未重跑。此檢查會偵測 Worker 契約，不會自動部署 Worker，也不等同跨網 WebRTC 驗收。
- `tests/pages-live-p2p-smoke.mjs` 現新增為第二個部署後關卡：兩個獨立 Chromium context 連上公開 Pages，實際建房／加入／準備／開戰，並檢查兩端 `game-*` DataChannel 都雙向傳送封包；workflow 會以 Playwright 官方 Chromium 執行。已在目前公開 Pages SHA `04c99b194eae5d2b03459de8436f54bce19757c8` 用本機 Chrome 執行並通過（2/2、戰局啟動、兩端有送收封包）。此證據只代表同一主機／網路的瀏覽器互通；正式 Worker 仍顯示 TURN 503，不代表跨 NAT／UDP 限制網路可用。GitHub post-deploy workflow 尚未重跑。
- 現有公開模式仍是房主瀏覽器模擬的 P2P；authority Worker 是另一拓樸。先做架構 spike 和一致性成本比較，再選路，不把兩套模式的局部成果拼成「已完成房主轉移」。
- 戰績逐席同意可以降低單一房主偽造，但若客戶端可串通或偽造最終狀態，仍需簽章、可信權威或可驗證事件鏈；安全完成定義須先選定威脅模型。
- 戰績 Worker 現拒絕缺值、負值、小數與超界 `roundId`，不再把無效回合靜默改成第 0 局；新增 Worker E2E 候選覆蓋四種輸入，尚未執行。這只補強回合識別與冪等邊界，不證明勝負真實性；公開預設 P2P 的客戶端可串通偽造結果仍須由威脅模型明確標註，不能把多席確認稱為密碼學驗證。
- 本輪新增公開戰績 payload validator：非和局必須有合法勝方，和局不得帶勝方，聯盟席位須完整且在房間範圍內，時長須為有限的 0–86400 秒；不再把壞欄位默默改成 FFA、和局或空時長。P2P 建房現在把 FFA／2v2／3v3／4v4 模式送給 Worker，Worker 驗證模式與容量相符，戰績聯盟表必須與該房型完全一致。helper 單元與 Worker E2E 候選覆蓋不匹配房型／容量、壞勝方、負時長及拒收後沒有寫入紀錄，尚未執行。這只封住資料格式／房型宣告缺口，雙席串通仍可編造一致結果，不能宣稱勝負可信。
- 加入前洽談現在除每訊息節流外，也限制同一來源身分對同一房間 10 分鐘最多開啟三次；Cloudflare Worker 以來源 IP 的 SHA-256 摘要為鍵、不保存原始 IP，本機 signaling 以穩定 clientId 為鍵。第四次會明確回傳可重試時間，客戶端立即結束開啟等待並顯示限制原因，不再等連線逾時。洽談面板新增本機靜音（遮蔽既有與後續對方訊息）及檢舉類別；Signal Worker、權威 Worker、本機 signaling 均以參與者角色驗證、每方每位訪客至多一筆且不含訊息內容／原始 IP；Cloudflare Worker 檢舉持續保存 30 天，本機 signaling 仍只寫服務日誌，並回報檢舉編號。新增 `/prejoin-reports` 與 `/authority/prejoin-reports` Bearer 管理憑證唯讀端點，最多回傳 200 筆；Worker E2E 候選涵蓋授權、持續性和欄位最小化，尚未執行。正式 Cloudflare 必須由 owner 設定 `REPORT_REVIEW_TOKEN` Worker secret 才能讀取；沒有公開管理頁，跨房間／跨裝置封鎖與持續性風控仍待完成，不代表階段 1-3 關閉。
- 主線階段 0–2 關閉前凍結新勢力、兵種、地圖與第五時代範圍；既有內容保留，不追溯刪除。每個 gate 要附 exact SHA、測試範圍及失敗紀錄，完成後才推進下一階段。

### 2026-12-28 GitHub Pages 核能房規與升級入口追查（修正分階段發布／候選待驗）

- 先前把核能房規 checkbox 未勾選列為 Pages 根因；後續以已部署 SHA `04c99b194eae5d2b03459de8436f54bce19757c8` 複核，checkbox 已預設勾選並傳入新局，這項舊判斷已過時。房規開啟仍只放寬最高時代，玩家必須逐級到新能源時代，再支付 720 食物、260 石材、480 金屬及 420 能源並等待 36 秒。
- 現在確認另一個操作斷點：玩家選取拓荒者或作戰單位時，命令面板會隱藏「時代」頁；HUD 的「查看核能解鎖」快捷只點擊該分頁，沒有先清除選取，所以快捷不會打開升級入口。本機候選已清除本地選取、直接將分頁狀態設為「時代」並刷新 HUD；新增選取拓荒者後使用快捷仍可看見核能升級卡的 E2E 候選，尚未執行或發布。
- 候選也新增時代頁燃料派工／已研發區域貿易後的木材兌換捷徑及逐項阻擋原因。燃料派工需現代時代、本島有燃料礦與可派拓荒者；核能升級需 420 能源。這些便利路徑尚未經測試或部署，不能宣稱公開版已修復。
- 首頁開戰前的核能說明現在補上能源取得方式：現代時代可採集燃料；也可研發「再生能源」並建風力發電站。README 原把燃料採集時代寫成「火器紀」，已改為現代時代並補充風場來源。文案對應 `sim.ts` 的燃料採集門檻、研究時代與風場解鎖條件；E2E 候選加入說明斷言，尚未執行，未做 UI 驗收。
- 核能規則開關位於摺疊的進階設定；首頁開局摘要現在常駐顯示「核能時代：開啟／關閉」，並隨玩家切換或多人房主同步的規則更新。E2E 候選涵蓋預設、關閉與重新開啟的摘要狀態。另補桌面 1600×900 免捲動斷言：主要開局按鈕與收合地圖入口必須在首屏，進階與地圖設定預設收合；390×844 手機已有對應首屏斷言。測試尚未執行，實際畫面仍待發布後驗收。

### 2026-12-29 核能時代仍無法進入回報（公開版尚未更新）

- 使用者再次回報目前仍無法進入核能時代。以目前可核對的 Pages SHA `04c99b194eae5d2b03459de8436f54bce19757c8` 為準，該版已包含預設勾選的核能房規；本次不再把問題歸因於房規預設關閉。已部署版仍要求逐級升至新能源時代並支付 720 食物、260 石材、480 金屬、420 能源，等待約 36 秒升級；當前工作樹候選新增時代頁燃料派工／木材兌換入口，並保留逐項阻擋原因提示，幫助玩家取得能源與辨認卡點。
- 候選版的新戰局預設開啟房規，但已開始的舊局不會追溯變更。開啟房規後仍須逐級升至新能源時代，再符合核能升級資源且沒有另一項時代升級進行中的條件；科技研究不會阻擋，升級約 36 秒。
- 燃料派工按鈕只在核能房規開啟、已到現代時代、能源不足且出生島有可採集燃料時顯示；木材兌換按鈕需已研發區域貿易。若這兩種能源來源都不可用，時代卡仍應列出實際資源缺額；這一邊界尚待統一驗證。
- 本輪不宣稱核能可達性已修復或驗收；隨完整候選發布後，須以新戰局確認房規、逐級升級、能源取得、升級入口與阻擋原因，納入 exact-SHA 統一驗證。
- 新增模擬回歸候選：在核能房規開啟、資源充足時，從拓荒時代依序開始並完成四次升級直到第五時代；此案例尚未執行，UI 開局選項到房間 checkpoint 的傳遞仍待部署後驗證。
- 新增瀏覽器流程回歸候選：從真實單人開局保留核能房規，經過「時代」頁的四個可操作升級按鈕逐級排程，逐項檢查 queue target 和 HUD 時代文字，直到第五時代；開發專用快轉只跳過升級等待時間，不改核能開關或升級入口。候選尚未執行，不能視為 UI 修復已驗收。
- 核能房規關閉時，首頁說明、戰況 HUD 與時代頁都指引玩家返回主畫面，建立新局並在「多人／進階設定」開啟規則；不能中途切換既有戰局。E2E 開關斷言已按「預設開啟 → 第一次按鍵關閉 → 第二次按鍵開啟」修正順序；尚未執行。
- 本輪把 HUD 與「時代」頁的核能狀態文案收斂到 `nuclear-era-status.ts`，避免同一戰局在不同面板顯示不一致；保留停用、前置時代、阻擋原因、可升級、升級中與已解鎖六種狀態。阻擋資源仍明列目前／需求量，並保留能源取得提示。新增五個純邏輯回歸案例，尚未執行；線上仍須等整體候選部署才會取得預設開啟修正。
- 使用者再次回報目前仍無法進入核能時代。複核程式後沒有發現超出已記錄範圍的新根因：公開版仍是核能房規預設關閉的舊 SHA；候選版已包含新局預設開啟、升級流程及阻擋原因提示。未發布前，GitHub Pages 玩家仍會遇到同一限制；發布後需開新局，並先逐級升至新能源時代、備齊核能升級資源及等待升級完成。
- 追加覆核候選的多人成功回覆字串仍錯誤暗示「研究完成後解鎖」；已改成「研究會繼續進行」，避免與研究／時代佇列並行規則互相矛盾。未跑測試、build 或發布。

### 2026-12-29 關鍵資訊字級補齊（候選；未驗證）

- 資源名稱、命令卡說明、戰況資訊與戰況明細現在在各 viewport 都至少 11px；先前桌面／小螢幕橫向仍有 9–10px，而手機 portrait 覆蓋才達標。
- `tests/v2-e2e.mjs` 的桌面與 390×844 手機斷言現檢查當前畫面每一張可見命令卡說明，不再只取第一張；各 viewport 的資源標籤與戰況字級檢查保留。測試尚未執行，版面高度／命令卡換行仍須在部署後統一驗證。

### 2026-12-29 `main.ts` 觸控輸入計算抽離（候選；未驗證）

- 新增 `src/v2/input.ts`，集中觸控座標、雙指距離／中點、縮放比例、拖移差值、點擊移動門檻，以及鍵盤快捷鍵／方向鍵和畫面邊緣捲動合成的鏡頭意圖；`main.ts` 的 touch 事件與 cameraMove 改呼叫純函式，Canvas／Renderer 副作用和事件綁定仍在主程式。
- 新增 `tests/input.test.mjs` 四個案例，覆蓋縮放比例、中點平移、16px 點擊門檻和兩種鍵盤配置與邊緣捲動合成；未執行。這是輸入模組的行為不變切片，不代表 `main.ts` HUD／輸入拆分完成，後續仍需繼續抽出責任並在發布後驗證觸控／滑鼠操作。
- 新增 `src/v2/hud.ts`，承接核能狀態 HUD 更新、共用 command button DOM／鎖定提示／進度條／觸控後收斂回呼，以及選取面板血量、訓練、拆除與 B-2 倒數標記；`main.ts` 只組合模擬狀態／命令行為並注入回呼或進度數值。新增 `tests/hud.test.mjs` 三個未執行的標記案例。尚未跑瀏覽器驗證；HUD 與 input 的完整模組拆分仍在進行。

### 2026-12-29 Playwright Chromium CI 路徑收斂（候選；未驗證）

- 靜態盤點發現多個 E2E 腳本預設依賴 Windows／macOS Chrome 固定路徑，與乾淨 Linux CI 及計畫的官方 Playwright Chromium 不一致。腳本現在預設使用 Playwright 管理的 Chromium，只在明確設定 `CHROME_PATH` 時覆寫；post-deploy 與手動跨網 workflow 改為安裝 Playwright Chromium，移除 setup-chrome 與傳遞固定 executable path。
- 未執行語法檢查、browser E2E 或 workflow；這些變更仍待 exact-SHA 統一驗證。GitHub Pages 目前仍部署舊 SHA `2a7a8324784df027caeaebc3bf977eceb60a1ec8`，新局核能規則預設開啟的修正尚未發布；官方 Pages 網址可正常回應且引用舊 bundle `main-B7NV7I6m.js`。

### 2026-12-29 模擬器地形與海岸導航抽離（候選；未驗證）

- 將地圖常數、海岸線／島岸幾何、陸海安全點與船體靠岸 clearance 純函數由 `sim.ts` 移到 `movement.ts`。`sim.ts` 保留原有 `MAPS`、`WORLD` 與地形 helper 的匯出介面，並匯入內部海岸導航函式；本次沒有改函式內容或模擬規則。
- `sim.ts` 約減少 180 行。現有地形、海運與核能升級案例仍未跑；此抽離未經 TypeScript/build 驗證，不能標成行為等價已證明，後續仍須按 exact-SHA 統一驗收。

### 2026-12-29 AI 排程政策純函式抽離（候選；未驗證）

- 將 AI 常規總攻、海軍出擊、空軍出擊與群島登陸的時代／難度／地圖時間門檻抽到 `src/v2/ai.ts`；`sim.ts` 保留原 private method 呼叫介面並委派給純函式。AI 核彈機隊目標與防禦指派保留秒數常數也移到此模組。
- 新增 `tests/ai.test.mjs` 覆蓋嚴格時間界線、時代前置、難度與核能房規對群島登陸門檻的影響。測例尚未執行；此抽離不代表 AI 長局或整體 sim／main 拆分完成。

### 2026-12-29 傳輸封包序列化失敗保護（候選；未驗證）

- `encodeTransportPacket` 與 `V2Multiplayer.send` 現在會攔下循環資料造成的 `JSON.stringify` 例外並以拒送回傳，避免單筆無法序列化的命令沿呼叫堆疊拋出、干擾其他遊戲 UI 更新。`undefined` 等非 JSON 值也維持拒送。
- 大型分片封包 ID 現依重組器接受的 16–64 字元英數／連字號格式預先檢查，避免 caller 傳入短 ID 後傳送成功、接收端卻永久丟棄所有片段。
- P2P 與權威傳送現在共用已序列化 JSON 字串再切片，避免先計大小後又重複序列化整份大型快照；單獨呼叫 packet encoder 仍保留安全序列化入口。
- `tests/transport.test.mjs` 新增循環物件、`undefined`、分片 ID 合法性及物件／已序列化輸出等價案例；依開發階段門禁未執行測試、E2E 或 build，需納入發布 exact-SHA 統一驗收。

### 2026-12-29 時代素材切換時的同圖載入競態（候選；未驗證）

- 靜態追查共用美術佇列時發現：同一個 `HTMLImageElement` 已在載入舊時代圖片時，若 Renderer 把它改指向新時代 URL，佇列原本會直接回傳舊工作 promise，讓新 URL 沒有排入載入。這可能使畫面切換到新時代後仍留舊圖或等待錯誤的失敗結果。
- `art-loader.ts` 現在同 URL 仍共用工作；不同 URL 會取消舊工作、恢復事件 handler，再排入新工作。新增回歸候選確認舊請求取消、新 URL 解碼成功且不被舊請求覆寫。未執行測試、E2E、build 或畫面驗收。

### 2026-12-29 Renderer 素材 URL 收斂至清冊（候選；未驗證）

- `render.ts` 原先散落多個 `new URL('../assets/...', import.meta.url)` 和時代圖集動態路徑；現在所有 renderer 素材 URL 都從 `art-manifest.ts` 的 `ACTIVE_GAME_ART_URL_BY_FILE` 取得。按檔名登錄的靜態 `new URL` 保留 Vite 可追蹤的 literal asset path；把圖片 URL 指派給 Image 的載入時機不變。
- `ACTIVE_GAME_ART_URL_BY_FILE` 以 `ActiveGameArtAsset` 作為完整 key 契約，並加入 era building atlas 的檔名表。`tests/art-assets.test.mjs` 增加清冊 key 完整性、URL 尾端檔名與 Renderer 禁止自行建立 URL 的回歸案例；尚未執行 build 或測試，不能標為行為等價已驗證。

### 2026-12-29 Pages 部署後驗收順序修正（候選；未驗證）

- `post-deploy-validation.yml` 原先先執行單元測試與整合 E2E，最後才 build 並核對公開 HTML／JS／CSS。現在順序改為 checkout 觸發部署的 exact SHA 後，先重建 artifact、驗證公開頁與所有 JS／CSS 雜湊，再對該已核對的公開版執行 browser smoke，之後才執行 tests、P2P／Worker E2E 與平衡矩陣。
- 統一驗證另補 3 分鐘本機 P2P DataChannel／快照連續性 soak，以及 8 席 authority browser flow；前者補上短時連續快照觀察，後者實際覆蓋八席準備、開戰與命令同步。依零付費限制，不安排 relay-only TURN 驗收；免費直連的受限 NAT 邊界須清楚提示，長時間斷線／接手機制仍需驗收。
- 此調整保證即使後續驗證失敗，workflow 也先留下 exact-SHA 公開內容與 smoke 結果；工作流程本身尚未執行，不能標為 CI 驗收完成。

### 2026-12-29 多人房間兩小時上限提示（候選；未驗證）

- P2P 訊號服務原於房間兩小時到期只回「房間逾時」，無法辨識是對局限制或網路斷線。開發訊號服務與 Cloudflare Signal Worker 現回相同說明：「房間已結束：已達兩小時上限。請建立新房間，本局不能接續。」README 明列此限制，reconnect 分類回歸案例確認顯示此訊息時標成房間已結束。
- 此變更滿足「可續局或明確提示」的提示分支，沒有實作續局／房主接手；端到端兩小時到期通知仍待部署候選驗證。

### 2026-12-29 權威 Worker checkpoint 雜湊對照（候選已接線；未驗證）

- 權威房客戶端在開戰 checkpoint 與後續成功還原快照／差量後，會回報目前 tick 與狀態雜湊。Worker 按席位保留最多 256 個 tick、每 tick 最多 4 個可接受雜湊，並將雜湊回報限制為每席至少間隔 4 秒。
- 雜湊不符或超出可比對窗口時，Worker 記錄來源、席位、round、tick 與截短雜湊，並向該席補送完整 checkpoint；Worker 重啟還原既有戰局後，先用目前 checkpoint 建立新的暫存比對基準。
- `tests/authority-worker-e2e.mjs` 已加錯誤雜湊注入、分歧定位與完整快照重同步案例。未執行 tests/E2E/build/deploy，不能視為權威房分歧驗收通過。
- 追查時發現 Worker 雜湊比對與 P2P 不一致：P2P 忽略十六進位大小寫，Worker 原本大小寫敏感，且會先對成功比對的報告套用 4 秒分歧限流。候選現將保存與比對都正規化為小寫，成功匹配不消耗分歧限流；Authority E2E 候選先送相同雜湊的大寫形式，再注入錯誤雜湊確認兩條路徑可分辨。尚未執行。

### 2026-12-29 #458 群島四方長局失敗日誌追讀（舊 SHA；候選待驗）

- `gh run view 52295587469 --log-failed` 顯示 Isles 四方局在模擬 1200 秒仍無勝者；team 1 已淘汰，team 0／2／3 主城存活。team 0 與 team 2／3 有多艘軍運船仍載 4 名部隊、位於海上（`landRegion=-1`），路徑為空並有即將到期的重試 tick；多數對應陸軍沒有攻擊目標。這把失敗範圍縮到群島軍運未能完成靠岸／卸載，陸軍留在貨艙而無法攻城。
- 工作樹已加入依 fleet lane 分流，且在海上移動重試後輪試不同登陸方向；這份日誌來自發布 SHA `2a7a832`，只能說明舊版失敗，不能驗證候選是否解決。下一輪 exact-SHA 驗收需核對運輸船是否登島卸載、乘員是否取得敵方目標，以及三座主城是否能被殲滅；若仍失敗，保留每艘船的 route／retry／cargo／目標島診斷再追。

### 2026-12-29 核能 AI 重建已摧毀設施（候選；未驗證）

- AI 原先只檢查核電廠／機甲工坊是否仍在建築陣列，沒有排除 `hp <= 0` 的殘骸；已研究後若其中一棟被摧毀，AI 可能因此不再重建。
- 建造排程與 AI 資源預留現在都只把「存活且完工」的設施視為已完成；已摧毀殘骸會讓核電廠／機甲工坊重新進入 `aiMaintainBuilding`，並把重建費用列為當前目標，不再沿用殘骸造成的資源預留錯誤。`tests/v2.test.mjs` 已新增兩設施共用的摧毀後重建案例，使用剛好足付一份建築成本的資源，鎖定預算判斷與實際開工；尚未執行。此修正不證明 #390 未建成根因相同；長局／build 待 exact-SHA 統一驗證。

### 2026-12-29 #390 群島機甲工坊歷史失敗診斷

- 重新下載並讀取 exact-SHA `52295587469` 的 #390 原始失敗日誌，完整末態是 food 127.64、wood 214.06、stone 1723.16、metal 1349.52、fuel 854.31；均高於機甲工坊完整成本 120 木材、240 石材、540 金屬、180 能源。HQ、forge、nuclear plant 均在 homeRegion 0，未建機甲工坊；10 名工人、工坊施工人數 0，對手已被淘汰。這證明末態資源足額，但舊日誌仍沒有工人島區／指令和候選建地失敗原因，無法區分施工可達性、工人被其他工作占用與先前預留造成的延誤。
- 前一候選曾把無己方建築錨點的工人島座標加入機甲工坊選址，但 `buildFailureReason` 要求一般建築位於己方領土，單有己方工人不會取得領土。此捷徑已移除，回歸案例改確認無前哨的遠島不施工；建立己方前哨後，AI 才能用該島工人施工機甲工坊。
- 已強化預留回歸案例：進入第 4 時代、群島落地窗口已開、同時缺軍用運輸船與外島前哨時，明確要求已研究的機甲工坊預留木材為 0，不能被碼頭／運輸／前哨目標壓過。這鎖定舊版的可確認卡點；原始失敗局是否正好同時缺這三項，仍須下一輪逐局診斷才能證實。
- 外島施工案例也改成讓三名拓荒者都帶著採集目標，確認核能設施派工能從採集工作接手，並仍遵守前哨領土；這覆蓋「工人皆忙採集」的靜態路徑，但沒有取代失敗長局逐局診斷。
- 靜態追查派工排序又發現：挑戰略建築工人先按呼叫端 origin（多半是 HQ）排好，再從工地所在島區取前三名；外島工地沒有按實際工址挑最近的工人。現在未完工與新工地都先保留閒置工人，再按與實際工址距離及 unit id 排序；回歸案例加入外島閒置與採集工人混合，核對確實選閒置者及最近採集者。未跑測試或長局，這只收斂可確認的派工品質問題，不證明 #390 根因已解。
- 長局失敗輸出原有末態 workerOrders、領土／建築島區、`aiCanAffordBuilding`／reserve，以及每次機甲工坊預算、施工點與 `buildFailureReason` 診斷。另新增每 30 秒限量保留的核工程完成後時間線快照，包含工人島區／工作／施工指令、資源預留、可負擔狀態及工坊進度，避免只看到末態而漏掉派工或資源卡住的轉折。未改模擬行為；候選測例與長局未執行，不能宣稱 #390 已修好。

### 2026-12-29 #390 後續 exact-SHA 複驗更正

- exact-SHA run `52409509231` 使用 SHA `04c99b194eae5d2b03459de8436f54bce19757c8`，同名測例「群島一般 AI 對局能在可達位置建成核電廠與機甲工坊」編號 #437 通過。這比先前 `52295587469`（SHA `2a7a832`）的 #390 失敗更新，證明該標準 1v1 群島案例在後續 SHA 已能完成設施建造；整體 run 仍有其他失敗，亦不能外推為所有群島地圖／長局均通過。#390 從目前待修清單移除，保留為已修復場景的歷史根因紀錄。

### 2026-12-28 #414 死亡主城不再保留為總攻目標（已實作；未驗證）

- AI 的全域主城目標搜尋原先沒有排除 `hp <= 0` 的 HQ；被摧毀主城仍留在陣列中作為殘骸，可能令未結束的四方對局持續鎖定失效目標。
- 現在只從存活敵方 HQ 選全域目標，並新增最近 HQ 已毀後步兵必須轉攻下一座存活 HQ 的回歸案例。未跑測試、建置或長局；需併入 exact-SHA 統一驗證，不能據此宣稱 #414 已修復。

## 2026-12-28 發佈候選 TypeScript 與 production build 修正

- 發佈前 `npm run build` 首次檢查發現兩處程式仍呼叫不存在的 `RTSGame.snapshot()`，以及教學步驟的隊伍參數推斷成一般 `number`。改以 `isAiTeam(team)` 查詢 AI 席位，避免為建立戰績或 debug 資訊複製整份 checkpoint；教學 helper 明確使用 `Team`。
- 修正後 `npm run build` 通過 TypeScript 與 Vite production bundling。Vite 仍提示主 JS chunk 約 734 KB、超過 500 KB 建議值；這是最佳化提示，未阻止建置，尚未拆包。
- 這只證明候選能產生 Pages 靜態產物，不代表測試、E2E、Worker、素材或線上遊戲驗收通過。

## 2026-12-28 標準 AI 前期四人偵察接觸（候選；未驗證）

- 標準難度在 200 秒後會挑最多 4 名未受傷兵、未接命令的陸軍，派到敵我主城中段做短距離往返巡邏；接戰依既有視野／自動索敵，沒有提早指定主城或讓全軍總攻。總攻門檻與既有核能防守流程不變。
- 群島標準難度且未開核能時，既有四席運輸調度起點提前至 200 秒，讓同一支小隊能開始渡海；核能局維持原 300 秒登陸起點，並由既有總攻門檻控制主城攻擊。新增直接門檻與 300 秒內接敵案例，尚未執行，不能宣稱遭遇時間已達標；普通裝置、不同出生席位及核能規則仍待統一驗證。
- 後續靜態複核發現非群島偵察條件仍多排除了核能房規；新局預設開核能後會使一般標準局錯過 200 秒小隊接觸。候選已移除此排除，並把回歸案例擴成核能開／關兩種情境；未執行測試，仍待 exact-SHA 統一驗證。
- 量測覆核發現原案例把 AI `targetId` 指向敵人當成「接敵」，玩家可能仍在迷霧中看不到威脅。回歸候選現要求玩家席位 0 在 300 秒內實際看見一名存活、未登船的敵方作戰單位；失敗輸出列該單位座標、型別、可見狀態與偵察隊當下路線。這是玩家可觀察的最低接觸定義，不代表已證明發生交火；案例未執行。

## 2026-12-28 權威 Worker 房間 checkpoint 持久化（候選；未驗證）

- 新增 `server/signal-worker/src/authority-storage.mjs`：每房間版本化 durable record，單一 record 上限 7 MiB；以 UTF-8 安全分塊、SHA-256、byte length 與 chunk count 驗證，透過 Durable Object storage transaction 一起提交 header／chunks／有界房間 index 並清理舊尾塊。讀取也在 transaction 內驗證，缺塊、長度不符、雜湊不符或 JSON 損毀時拒絕還原。DO 啟動只先讀小型 room index，再逐房讀 checkpoint，避免 `storage.list()` 將大量 rooms 的全部 chunks 一次載入記憶體。
- `AuthorityLobby` 現在啟動時讀取並校驗房間 metadata、席位 token、完整 `game.checkpoint()`、停戰狀態、replay recording 和版本化 500 筆 action dedup table；同房間的玩家訊息、重連／斷線及 simulation tick 使用同一序列佇列，避免非同步存檔期間交錯修改遊戲。房間操作即時儲存，每 150 simulation ticks 另存；網路 snapshot 仍每 150ms 推送，durable checkpoint 不再把毫秒誤當 tick 頻繁重寫；終局快照立即落盤。若動作存檔失敗會回退 simulation checkpoint／replay／dedup。
- 新增 `tests/authority-storage.test.mjs` 候選，涵蓋 Unicode 分塊 round trip、縮小記錄後清除舊 chunk、缺塊／損毀 hash 拒收，以及 room index 隨 record 原子新增／刪除；未執行。
- Authority action 現要求有效、最多 128 字元的 `requestId` 與目前 `roundId`；拒絕錯局／空 ID 不執行命令，重送同席同局 ID 會回放原結果。`tests/authority-worker-e2e.mjs` 加入空 ID、舊 round、失敗重送、兩席近同時訓練及成功訓練 ID crash-restart 後重送案例；測例未執行。
- 本機 Wrangler crash-restart 案例開三席並開始同一局，先執行一筆訓練命令，等 checkpoint 間隔跨過至少 150 tick 後直接 SIGKILL Worker（不觸發正常斷線寫入），重啟後用原 reconnect token 回到原席並重送同一 `requestId`；檢查 roundId、tick 不倒退、地圖／勢力恢復且不多出第二筆訓練。此案例只對本機 Wrangler 執行，外部 `AUTHORITY_WORKER_URL` 模式略過；尚未執行，不能當成重啟恢復已通過。
- 保留標準 WebSocket／現有 P2P 公開預設，沒有切換權威模式或採用 hibernation。尚未執行測試、build 或 Worker deploy；SQLite transaction 的 Workers runtime 行為、重啟後席位／replay 恢復、7 MiB 實際上限、8 席後期 payload／CPU、斷線窗口與房間清理都待 exact-SHA 統一驗證。不可宣稱房主離線 60 秒接手或 Worker 重啟恢復已驗收。

## 2026-12-28 #414 長局失敗快照補 AI 時代／軍運門檻（診斷候選；未驗證）

- 重新核對 exact-SHA `52182344377` 的舊失敗快照：隊伍 0 在 1200 秒有 43 名本島陸軍全無目標、唯一運輸船載 4 名工人仍跑外島資源航程；快照沒有列 AI 時代與是否達登陸／總攻門檻，無法區分經濟停滯和軍運交接根因。
- 四方長局失敗輸出現在加列各隊時代、總攻／登陸可用狀態及是否需要軍用運輸船。這只補足下一次失敗的根因證據，沒有修正或驗證 #414；未跑測試、build 或長局。

## 2026-12-28 手機 P0 HUD／地圖提示 E2E 覆蓋（已補案例；未執行）

- 擴充 V2 瀏覽器流程：390×844 檢查頂部同時可見時代與時間、選取部隊後至少 5px 血條，以及 10 秒後地圖提示收合並保留 44px「？」按鈕；再確認觸控可重新展開、收合且 `aria-expanded` 同步。
- 新增計算樣式斷言，要求資源標籤、可見命令卡說明及戰況文字至少 11px；對應 P0-4 最小字級條件，不只檢查 HUD 元件存在。
- 這些斷言補足整合提案 P0-4 的具體 viewport 驗收。尚未執行 E2E 或 build，不代表手機驗收通過。

## 2026-12-28 新手教學補充戰術速讀（已實作；未驗證）

- 六步實戰仍以選工人、採集、建民居、訓步兵、攻擊移動及贏下練習局為主；勝利後接五張可跳過的短卡，補人口上限／民居、升時代、陸軍相剋、運輸船登島與防空避難。依 UI 與程式現況核對人口加成、運輸船 4 人容量及兵種倍率，未加新兵種、地圖或實戰規則。
- 桌面 E2E 候選增加教學卡流程與五卡完整說明斷言；靜態 review 發現速讀卡曾因「已完成」狀態只顯示泛用完成句，已調整為保留可前進狀態並顯示實際教學文字。五張參考卡切換成置中可捲動版型，手機說明字級提高至 13px，教學按鈕保留 44px 觸控高度。尚未執行測試或手機畫面驗收。實戰六步勝利條件不變，整體教學仍待 exact-SHA 統一驗證。

## 2026-12-28 清理未引用舊版遊戲圖檔（候選；未驗證）

- 對照 `src/v2/` runtime 引用後，移除 10 張已被新版取代、沒有執行期引用的 B-2、勢力肖像、船艦、核爆及巨神兵舊圖；保留完整來源敘述，Git 歷史仍可還原。兩張只供首頁響應式主視覺使用的 WebP 明列在 `ART-ASSET-EXEMPTIONS.json`。
- `tests/art-assets.test.mjs` 新增反向清冊門禁：素材目錄每張 PNG/WebP 必須屬於 active game manifest 或有足夠理由的明確豁免，且不接受重複／過期豁免。此測例尚未執行，未做 build 或線上資產比對。

## 2026-12-28 快照欄位註冊契約（候選；未驗證）

- `GameSnapshot` 與其單位／建築／資源／效果／事件等實體型別新增完整欄位註冊表。新增型別欄位卻未登記會直接造成 TypeScript 型別檢查失敗；快照回歸案例另檢查必填頂層欄位都實際序列化，且 payload 的頂層與實體欄位沒有超出登錄表。
- 靜態覆核補出原契約遺漏：建築訓練佇列、載具維修中的艦載機、研究／時代／核彈佇列及移動／焦土快照記錄的內層欄位，原本沒有獨立註冊。現在為這些目前存在的巢狀快照型別建立編譯期欄位註冊，並在快照回歸案例實際放入各類記錄後逐欄檢查。測試尚未執行；checkpoint/replay/P2P schema 相容性仍需統一驗收。
- 未跑測試或 build；完整 checkpoint/replay/P2P schema 相容性仍需統一驗收，這項候選尚未驗證。

## 2026-12-28 命令去重表可序列化快照（候選；未驗證）

- `createActionDedup` 新增版本化 `snapshot()`／`restore()` JSON 介面；還原會先全量驗證，拒收超過上限、重複鍵、非法回合／席位／requestId 或損毀結果，且失敗不會部分覆寫現有表。預設 500 筆 FIFO 上限維持。
- 現行 P2P 房主關頁即結束房間，沒有可跨房主重載的權威房間狀態儲存；所以這個介面目前是安全的可持久化契約，尚未綁到持久儲存或房主移交流程。不可宣稱已完成斷線跨重啟去重；需要與後續房主接管／權威儲存設計一起接線。
- 新增 JSON 往返、損毀整體拒收及 500 筆上限回歸案例；未執行測試或 build。

## 2026-12-28 多種子平衡矩陣與信賴區間（候選；未驗證）

- 平衡評估腳本預設跑 10 個不同的資源庫存情境 seed，每 seed 維持原 18 組勢力／地圖／席位矩陣，共 180 場。每張資源節點的可用及再生庫存由 seed 確定性變動 ±8%，不改模擬規則、勢力加成、AI 或地圖幾何。
- 以 seed 為群組先算每勢力單 seed 勝率，再用固定 seed bootstrap 10,000 次輸出 95% CI，避免將一個環境 seed 裡相依的 18 場當獨立樣本。`--seed`、`--replicates` 可重現同組矩陣或抽另一組種子。
- 新增可選 `--output=<path>` JSON 報告，保存 seed 序列、房規、矩陣／bootstrap 參數、逐局勝負與終局時間、每 seed 勝率及總體信賴區間；可為兩組 seed set 各自留存完整證據。輸出功能尚未執行或驗證。
- 新增 seed 可重現／變動範圍及 bootstrap 區間回歸測例。尚未執行評估或測試；這只量測資源庫存敏感度，不涵蓋地形隨機、AI 策略隨機或真人平衡，不可據未跑的矩陣調整數值。

## 2026-12-28 素材依本局時代／規則分批（候選；未驗證）

- 一般背景清冊現在排除核能素材、季節地圖圖及非當局時代住宅圖；核能仍走規則開啟後的專用批次。世界素材背景批次只預載當局目前各隊時代的建築／住宅圖，之後時代的圖由 Renderer 首次需要時延遲載入。勢力單位圖維持依當局勢力補載；三張地圖目前共用程序化地形與景觀圖集，沒有可按地圖再縮減的獨立素材檔。
- 新增素材清冊回歸斷言，要求一般背景不含核能、時代專用住宅及節慶地圖圖。未跑測試／build；冷快取下載量、時代推進時素材切換、核能關閉與節慶關閉情境仍待 exact-SHA 統一驗證。

## 2026-12-28 群島登陸部隊攻擊同島未偵測主城（候選；未驗證）

- #414 靜態追查發現，群島陸軍只取可見敵方建築與全隊最近敵方主城，再依當前島區過濾。若部隊已登上非全域最近敵島、當地主城仍在視野外且附近軍事建築已清空，陸軍沒有可達目標，會以 `targetId=null` 留在灘頭。
- 現在將存活敵方主城加入同島陸軍目標候選；仍以當前 `landRegionAt` 區域篩選，不會令陸軍跨海追目標。新增遠島主城在視野外、且不是全域最近主城的直接回歸案例。未執行測試／build／四方長局；是否能解除 #414 整體卡局仍待 exact-SHA 驗證。

## 2026-12-28 相剋教學顯示實際傷害倍率（已實作；未驗證）

- 「兵種相剋」卡現在直接讀取模擬器 `COUNTERS`，顯示步兵對騎兵 1.25 倍、弓箭手對步兵 1.35 倍、騎兵對弓箭手 1.45 倍、火炮對建築 1.80 倍。教學和戰鬥規則共用常數，避免日後調整倍率時說明過期。
- E2E 候選增加倍率文案斷言；尚未執行測試、build、E2E 或手機畫面檢查。

## 2026-12-28 P2P 與權威大型封包分片候選（已實作；未驗證）

- 共用傳輸層使用 16,000 字元分片、單包最多 1,300,000 字元；assembler 檢查分片索引與總數、去除相同重送、丟棄衝突片段、15 秒清過期封包，最多保留兩個未完成包。傳輸測例覆蓋舊 256 KB 門檻、亂序與 emoji 跨片還原，並加入三位元組 UTF-8 中文分片 envelope 仍低於 Worker 64 KB frame 的靜態斷言；未執行。
- 新候選把同一分片流程接到權威 Worker 的送出與接收、客戶端 WebSocket／權威 DataChannel 雙向路徑；每個 Worker 收入片段仍低於 64 KB，server 端限制 82 片／秒等值的訊息成本。超出 1.3 MB 上限時會記錄封包類型並回傳可見錯誤，不再靜默拒收。尚未跑 tests、Worker E2E、build 或部署。
- 8 席後期快照實際可達並能完整還原仍未證明；測試必須覆蓋 Worker WebSocket、權威 DataChannel 與 P2P，不可只由共用 assembler 單元測例推論。官方 Worker 接收訊息限制與 Durable Object storage 上限不等於實際送達驗證。[Workers WebSocket limits](https://developers.cloudflare.com/workers/runtime-apis/websockets/) · [Durable Objects limits](https://developers.cloudflare.com/durable-objects/platform/limits/)

## 2026-12-28 正式版多人訊號 URL 缺漏提示（已實作；未驗證）

- GitHub Pages workflow 已在正式建置注入公開訊號 Worker URL；但 V2 客戶端若正式 bundle 漏了 `VITE_SIGNAL_URL`，原先會靜默連回目前網域的 `:8787`，對靜態 Pages 不成立。
- 正式版現在在建立訊號連線、加入前洽談或讀取 Worker API 時明確回報「多人訊號服務尚未設定」；本機開發仍保留 `:8787` 預設。未執行測試或 build，須納入 exact-SHA 統一驗證。

## 2026-12-28 公開戰績相同 roundId 防覆寫（已實作；未驗證）

- Signal Worker 以 Durable Object transaction 同時寫最近十場與七天收據。同一 `roomCode:roundId` 的完全相同內容重送會回成功但不動原紀錄；內容改變則回拒絕，不會替換舊戰績。舊的最近清單項目若尚無收據，首次重送會先補上原內容指紋。
- Worker E2E 加入同 roundId 改勝方／比賽時間的相衝案例，預期拒絕並保留原紀錄；未執行 E2E 或 Worker tests。這只解決重送覆寫，不防房主首次提交偽造勝負或冒名，簽章／席位 token 仍待做。

## 歷史提案（2026-12-28 TURN 憑證與 relay-only；已撤銷，禁止執行）

- 下列文字只保留作為歷史紀錄；不得建立 TURN secret、請求憑證、設定 relay policy、購買服務或把 relay-only 加入驗收。現行實作固定拒絕 TURN／relay，免費 Workers Authority 與 STUN／直連是唯一支援路徑。
- 舊提案曾描述 V2 建房／加入前向 Worker 取 TURN 憑證、縮短 TTL 及 `relay` policy。這些設計已撤銷，不代表目前行為或待辦工作。
- 2026-12-28／29 歷史觀察曾記錄公開端點回 HTTP 503，以及舊 UI 的網路診斷問題；現行零付費邊界已另行修正並記錄，這些舊段落不作為現在的部署／驗收指示。

## 2026-12-28 六步實戰教學候選（已實作；未驗證）

- 教學已由 4 步延伸為選取拓荒者、採集、建造民居、訓練步兵、攻擊移動、摧毀練習主城並看到勝利畫面；每步都顯示目標與完成提示。觸控加入可按的攻擊移動指令鈕。
- 練習局把無 AI 的敵方主城移到玩家附近並設為低耐久，仍由原本模擬勝利判定決定勝負。教學期間延後通用戰果彈窗，避免蓋住最後一步；保留「完成教學」的戰果路徑，並在最後參考卡明示正式勝利目標、提供容易 AI 1v1 練習入口。此入口固定容易難度，沿用地圖與核能選項。
- 攻擊移動教學原只說「點擊練習目標」，桌面玩家可能左鍵點空地而清除選取；現在明示鏡頭置中的敵方主城就是練習目標，並分別寫出桌面右鍵與觸控點擊。切入攻擊移動待命後，按鈕同步顯示「右鍵點練習主城下令」或觸控版下一步提示；E2E 候選鎖定桌面目標文案及按鈕提示，尚未執行。
- 桌面 E2E 候選涵蓋六步實戰、五張參考卡、入口顯示、勝利目標文案，以及按入口後確實進入容易 AI 1v1；均未執行。尚未確認建築重新定位／碰撞、攻擊移動接戰與卡片遮擋；產品未 build、未發布。
- 新手第一波攻勢現在明確要求先等 3 名步兵實際出兵，再對至少三人小隊下達攻擊移動；教學文案提醒不要單兵先深入。新增 helper 回歸斷言三名訓練完成門檻與三人攻擊移動門檻，桌面 E2E 改為連續訓練三名並以雙擊全選小隊；均未執行。`human-playtest-protocol.md` 補上教學後不提示詢問勝利條件與首波出兵時機的固定 rubric，真人理解度仍未研究／驗證。
- 2026-12-30 民居教學完成門檻修正候選：步驟文案教玩家等民居完工以提高人口，但完成條件原先在工地進度大於 0 時便放行；若玩家立即訓練小隊，可能仍受人口上限阻擋。現要求民居 `progress >= 1` 才完成步驟，並明確提示等建築成形；回歸草稿覆蓋 99% 未完工仍不得前進、完工後才可前進。未執行測試／E2E／build，真人理解度仍需按教學 protocol 驗證。

## 2026-12-28 手機關鍵文字提高至 11px（已實作；未驗證擁擠度）

- 手機資源標籤、一般／科技命令卡說明、命令情境與戰況記錄按鈕字級提高至 11px；命令卡說明限三行並增高卡片，避免放大後被裁切。時代、時間與血量常駐候選同步保留。
- 尚未檢查 320–390px 直向、橫向、長中文說明換行、卡片水平捲動與底部 HUD 遮擋；未跑測試、E2E 或 build，待實際畫面收尾時一併調整。

## 2026-12-28 手機 HUD 常駐時代與時間（已實作；未驗證）

- 將既有 `#era-label`／`#time-label` 元件移至頂部 HUD 共用容器，沿用 `updateHud()` 同一份狀態文字，桌面／手機同步更新；手機直向 HUD 增加獨立一行，避免藏在可變動戰況面板。選取面板的血量／工作進度軌原在手機被隱藏，現恢復並保留至少 5px 高度。
- 尚未檢查 390×844、320px 窄寬、橫向、瀏海安全區、地圖提示重疊或 HUD 點擊區；未跑測試、E2E 或 build。以上是已實作候選，畫面驗收仍待後續統一執行。

## 2026-12-28 P2P 命令拒絕空 requestId（已實作；未驗證）

- 主機去重器遇到缺值、純空白、控制字元或超過 128 字元的 requestId 時回傳明確拒絕；現有 `main.ts` 在執行遊戲命令前先讀取去重結果，因此無效封包不會落入模擬。`remember()` 不儲存無效 ID。
- `tests/reconnect.test.mjs` 加入空白、純空白及超長 ID 斷言；未執行測試。去重表 checkpoint／跨房主或重啟持久化尚未做，不能視為完成整項多人可靠性工作。

## 2026-12-28 勢力被動文件改由程式常數生成（已實作；未驗證平衡）

- 新增 `npm run docs:balance`，直接讀取 `src/v2/sim.ts` 的 `FACTIONS`，同步產生 README 與 `docs/balance-report.md` 的目前勢力被動；程式常數是唯一數值來源。
- README 舊列 +2%／+2%／+15%／+61%／+25% 已改為目前實際 +10% 護甲、+4% 移速、+8% 一般採集、+29.6% 金屬燃料、+15% 海空作戰傷害。此命令僅同步文件，不代表矩陣重跑或平衡驗收。
- `npm run docs:balance` 已執行並生成兩份文件；Pages 發佈 workflow 現在會先重跑 generator，再以 `git diff --exit-code -- README.md docs/balance-report.md` 阻擋文件漂移。這項 CI 門禁尚未跑過；未跑測試、build、矩陣或 E2E。
- 2026-12-30 唯讀執行 `node scripts/update-faction-balance-docs.mjs --check` exit 0，確認 README 與平衡報告可由目前 `FACTIONS` 重現；未觸碰文件，亦不代表 Pages CI／矩陣／玩法平衡驗收通過。

## 2026-12-28 首頁主操作前置與進階設定摺疊（已實作；未驗證）

- 首頁把地圖選擇放在獨立、預設關閉的地圖摺疊區；公開邀戰、單／四方、AI 難度、核能開關、多人隊伍、音訊細項與真人大廳放入預設關閉的「多人／進階設定」。單人開戰與實戰教學留在首要操作區。控制項本體移動，保留既有 ID／事件綁定。
- 手機首屏候選將暱稱欄移入進階設定，地圖獨立收合、三張勢力卡改為緊湊並排；E2E 候選要求地圖與進階區預設收合、地圖摘要和兩個開戰入口及三張勢力卡在 390×844 首屏可見。尚未執行，不能宣稱 10 秒可發現性或版面驗收通過。
- 同步移除首頁第三方 site-stats 腳本與沒有實際數值的「瀏覽統計整理中」佔位；核能房規預設已由關閉改為開啟，讓新局可進第五時代，仍可在開戰前取消。
- 尚未檢查 390×844、桌面捲動、展開多人流程、焦點導覽或無障礙樹；沒有跑測試、E2E 或 build。與本輪首頁／地圖提示候選一併待 exact-SHA 統一驗證。

## 2026-12-28 節慶驚喜改為手動開啟（已實作；未驗證）

- 移除首頁季節開始後 450ms 自動彈出；保留右上角 ✦ 按鈕，玩家自行開啟與關閉。符合整合提案首頁止血項。
- 未檢查不同視窗寬度／焦點導覽，未跑測試、E2E 或 build；與地圖操作提示候選及既有候選一併留待統一驗證。

## 2026-12-28 地圖操作提示 10 秒後收合（已實作；未驗證）

- 戰局開始、載入 checkpoint 或載入重播後，完整地圖操作提示延遲 10 秒淡出；留下 44px 可觸控的「？」按鈕，可再次展開並收合。桌面與觸控裝置保留各自提示文案。
- 此為 P0 手機／資訊層級候選，尚未檢查 390×844 真機、窄桌面、橫向、DPR 或讀屏器互動；沒有跑測試、E2E 或 build。納入候選發布後 exact-SHA 統一驗證。

## 2026-12-28 外部改善提案整合路線（研究完成；納入同一主線）

使用者提供的《南海爭霸》改善計畫以公開版靜態檢視為基準，未讀本倉庫既有計畫、未做實機驗證。以下按程式與現有文件核對後整合；週數保留為提案估算，不作交付承諾。所有項目仍由本文件追蹤，細節沿用既有專題文件，避免建立平行 backlog。

### 整合原則與現況修正

- 先完成目前唯一主線的已知回歸與既有美術／玩法候選，再進入本提案新增工作；目前 worktree 尚有未發布程式與素材，最新已部署 SHA 的統一驗收仍有失敗，因此不可把新提案中的階段時程當作本專案目前進度。
- 不新增勢力、兵種或地圖，直到新手、連線與核心玩法可靠性工作收斂。維持 V2 為首頁主版本及既有固定步進、重播、checkpoint、P2P 相容性。
- 目前 AI 難度 UI 與程式預設已是 `easy`／「容易」，符合新提案的預設易；README 與平衡報告目前被動已由 `npm run docs:balance` 從 `FACTIONS` 常數生成，Pages workflow 也設有文件漂移門禁。此項已實作但 CI 門禁尚未驗證；不能直接採用新提案列的估算數字或宣稱矩陣已重跑。
- **TURN 保持停用**：公開 `/turn-credentials` 固定回 HTTP 503 `TURN relay is not configured`，Worker secrets 清單為空。使用者確認零付費，因此不生成／購買 TURN key、不寫 TURN secrets、不做 6 小時憑證或 relay-only gate。P0 多人連線只涵蓋 Workers Free Authority 與免費 STUN／直連；受限 NAT 可能失敗，需明確提示且不轉付費服務。
- Pages workflow 已注入 `VITE_SIGNAL_URL`，正式版缺少此變數的候選防呆已補上：改為顯示明確設定錯誤，不再默默回退靜態 Pages 上不存在的 `:8787`；本機開發預設不變。此項尚未測試或 build。
- **多人架構研究紀錄（已由本頁 2027-01-02 主計畫取代）**：當時曾把 Workers Free SQLite Durable Object authority 列作公開目標；後續核對部署現況、免費額度與使用者零付費約束後，主計畫決定 Pages 暫維持 STUN-only P2P、Authority 保留可選候選，不在缺少明確拓撲變更決策與 exact-SHA 容量／權限驗收前切換。此處只保留研究脈絡，不再作為現行工作要求。
- **2026-12-29 房主接手架構 spike 靜態結論**：`RTSGame.checkpointFor(team)` 會依視野過濾敵方單位、建築、資源點、效果、投射物與事件；分席快照不能當作完整權威狀態直接升主。若將 `checkpoint()` 複寫給一名訪客，接班者會取得迷霧內狀態，破壞現有視野規則；若只複寫 `checkpointFor(team)`，接手模擬缺少敵軍／地圖隱藏狀態，無法保持完整確定性。現有 RTC 訊息沒有 leader epoch 或 fencing，單靠 signaling socket close 也不能區分房主真正離線與 signaling 單獨中斷。故「P2P 訪客直接接任」不符合目前資訊公平與單一模擬權威條件，不能繼續把它當作便宜候選路線。
- **Authority Worker 的可行邊界與免費配額估算**：Worker Durable Object 持有完整 `room.game`，任一玩家仍連線就推進模擬；全員離線才停 tick，房主席位離線不會停止其他席位的權威對局。Cloudflare 官方 Durable Objects pricing（2026-12-30 更新）列 Workers Free SQLite DO 限額：100,000 requests／日（WebSocket 連線各計 1；入站 WebSocket message 以 20:1 折算計費請求；出站 message 與 protocol ping 不計）、100,000 rows written／日、5,000,000 rows read／日、5 GB 儲存與 13,000 GB-s duration／日；超額操作可能失敗，日讀寫額度超過後 DO 無法啟動直到 00:00 UTC 重置，不會因此替 Free 帳戶改成付費。官方來源：[Durable Objects pricing](https://developers.cloudflare.com/durable-objects/platform/pricing/)。
  - `writeAuthorityRecord()` 每次持久化都寫變動 chunk 與 header；初次加入 room index。模擬每 150 ticks（7.5 秒）持久化一次，兩小時最多 960 次／房；玩家 action、ready、join、聊天狀態和邀請狀態也可能觸發 `persistRoom()`。若 1.3 MB transport 上限大小的 checkpoint（不是已量得的實際尺寸）分為約 21 個 64 KiB chunks，再加 header/index 約 23 個 rows／次，8 房跑滿兩小時的理論寫入約 176,640 rows，超過 Free 100,000 rows/day；實際 chunk 數、行為寫入及使用者活躍度仍待 exact-SHA 量測。單一固定 DO ID 讓全部 8 房共用一個序列化模擬／儲存物件；Free duration 不直接乘房數，但 CPU 與 handler 時限仍需驗收。
  - 現有寫入失敗共用 `persistRoom()` fail-closed，關閉本房席位並提示「不會切換到付費服務」；傳輸超上限也會停本席。這能處理已回到應用層的錯誤，不能單靠 source 證明超過帳戶日額度後 Worker/DO 啟動失敗時所有 client 都能看到友善原因。需完成免費額度下的精確 checkpoint／action row-write 量測、負載與失敗可見性驗收；在此之前不切換 Pages 公開預設。公開 P2P handoff 仍會把完整 `game.checkpoint()` 交訪客並暴露迷霧狀態，不能當公開接手路線。
- **Authority Worker 候選邊界**：`wrangler.toml` 已將 AuthorityLobby 建成 SQLite-backed Durable Object；房間 metadata、完整 `game.checkpoint()`、round／席位／房規與 replay recording 有分房間、版本化、校驗分塊及重啟還原候選，單筆 record 上限 7 MiB。這是 Worker 重啟持續性，不是 P2P 房主離線後由訪客接手。SQLite transaction runtime 行為、重啟／重新連線、8 席後期快照大小、checkpoint 寫入成本／CPU、房間負載與跨網路故障案例尚未驗證；通過前不可調整 Pages 公開預設。
- P2P 已有差量快照、hash 驗證與請求完整快照；原本約 256 KB 的硬拒收已加入傳輸層分片。新的靜態覆核發現重組器逾時、佇列擠出與衝突片段仍靜默回 `null`；工作樹現把這些失敗送到網路層，P2P 訪客與 authority 客戶端會節流後要求權威端補送完整快照，其他方向會顯示未完整交付。單測候選覆蓋逾時、衝突與佇列擠出；仍需實際 RTC／authority 端到端驗收、量測後期 checkpoint 和壅塞恢復，未驗證前不宣稱大型戰場已可靠送達。
- `createActionDedup` 已拒絕缺值、空白、控制字元及超長 `requestId`，並提供版本化 JSON 快照匯出／嚴格還原介面及預設 500 筆上限。Authority Worker 現把 table 納入原子 room checkpoint；拒絕與成功結果都可在重送時回放。本機 crash-restart E2E 已加覆蓋但未執行。公開預設 P2P host 仍沒有跨重啟權威 state store，不能把 Worker 接線誤稱為 P2P host migration 已完成。
- 公開戰績仍由房主首次提交，不能證明勝負真實或提交者未冒名；但同一 `roomCode:roundId` 的相同重送已冪等、不同內容會拒絕，Worker E2E 案例已加入但尚未執行。後續只把簽章／席位 token 用於 Worker 可驗證的權限與席位連結，不宣稱匿名 token 能證明玩家真人身分。
- 房間席位 token 已在本機候選中接入 Worker、開發訊號器與 V2 客戶端：token 對應固定席位、踢除會封鎖該 token，並將房間設為停止接受新席位；已有 token 的其他玩家仍可恢復原席，因此清除被踢者的本機資料也不能占用空位。這項安全取捨會禁止房主在踢人後補入新玩家；要恢復招募需另建房。Worker E2E 候選擴為 4 席，檢查無 token 新客仍遭拒、舊有效席 token 可回同一席；另新增同 token 兩條併發重連只有一條能取得原席的競態案例。V2 E2E 也改用留有空席的房間。候選測試尚未執行；舊房間狀態遷移與公開 Worker 部署仍待處理／驗證。
- #414 最新登陸航點候選改為指定島岸搜尋，並以 `landRegionAt`、`isLandAt` 及實際 `coastDistance` 驗證落點，不再只依橢圓半徑估算；新增所有群島島對之陸上／外海航點回歸案例。仍未執行測試或自然四方長局，不能宣稱 #414 已修。
- #414 另補同島目標缺口：當群島 AI 全域最近敵方主城不在部隊所在島時，原有陸軍目標清單可能在當地軍事建築清空後沒有 HQ 可指派；現在把存活敵方 HQ 納入同島篩選，不要求它已進入視野，新增「抵達非首要敵島後攻擊當地主城」及「同島主城未偵測仍須有攻城目標」案例。未跑測試或自然四方長局。
- #414 依 exact-SHA 失敗快照再補唯一運輸船排程：總攻開始時若只剩一艘資源船且船上載工人，停止遠島資源航程、改載工人返本島；卸載後才交給軍運流程，避免 43 名陸軍無目標等待資源航程。靜態追查發現返航／資源送達的落點仍使用全圖最近海岸，可能吸附到鄰島；現在改用指定島岸搜尋。回歸案例已校準為 team 0、1200 秒、43 名本島陸軍、唯一船載 4 名工人並指向外島；檢查返航航點位於海面且最近島為本島、卸載及重新安排滿船 4 名陸軍。未執行；群島長局是否恢復勝利仍待發布後統一驗證。
- Pages CI 維持「部署後對 exact SHA 統一驗證」：Pages build 只產出發佈 artifact；完整單元、E2E、矩陣、Worker 與公開資產比對在部署後執行。當前 Authority Pages 候選已加入雙瀏覽器 `/authority` live smoke，尚未執行。

### 統一階段與依賴

1. **P0 收尾與止血**：先清理當前已知 CI 回歸／AI 群島長局缺陷，完成建築損傷、核災重疊、巨神兵與戰鬥特效候選；接著整理 README 勢力數值單一來源、首頁首要操作、手機常駐資訊。公開多人候選以 Workers Free Authority 為預設，使用 live two-client smoke 驗證；Workers Free 超額時停止並明確提示。保留的 P2P 路徑只在對應本機／跨設備案例驗收，免費 STUN 受限 NAT 可能無法連線；不設定或購買 TURN。首頁採「單人對抗 AI／實戰教學」為首要入口，多人與進階控制可摺疊，但公開邀請功能與無障礙可發現性要保留。
2. **P0 多人可靠性（歷史快照；現行決策見文件首頁）**：本段曾建議 Workers Free SQLite Durable Object authority 作公開預設；該建議已被 2027-01-02 主計畫覆核取代，不能和首頁的 P2P 決策混用。Authority checkpoint、持久化、配額及逐席權限的候選仍保留作可選架構研究，尚未取得公開部署與容量驗收證據。禁止付費 TURN／升級／自動計費；現行 P0 完成條件以文件首頁為準。
3. **P1 新手與前期節奏**：六步教學候選已接入採集、民居、訓兵、攻擊移動與勝利條件，勝利後新增人口、升時代、相剋、海運與防空五張參考卡；候選尚未驗證。最後一張教學卡新增「開始容易 AI 練習」入口，點擊後強制 1v1／容易難度並沿用玩家選定地圖與核能規則；一般「完成教學」仍保留原本結束路徑。桌面 E2E 候選檢查入口顯示與實際進入容易 AI 1v1，尚未執行。標準難度約 200 秒的最多四人偵察／巡邏候選已接入；群島沿用既有運輸流程提早開小隊登陸調度，主城總攻門檻不變。回歸案例要求 300 秒內出現敵軍接戰且不提早攻主城，尚未執行，不能據此認定前五分鐘節奏達標。
4. **P1 平衡與核能**：多種子資源庫存敏感度矩陣與 seed 群組 bootstrap 區間已有未驗證候選；需實際重複執行至少兩組可重現 seed set、保存逐局結果及區間穩定性，再用同一矩陣比較數值。此矩陣不涵蓋真人與地形變化。核能科技鏈候選已拆成兩條：巨神兵工程在核能時代由鑄造所研究，並解鎖機甲工坊／巨神兵；戰略核武仍要求核工程與核電廠。AI 預算同時保留兩支線的當前目標，未執行的回歸草稿檢查玩家前置及 AI 目標預算；AI 自然長局、支線資源競爭與新手可控性仍未驗證。為修復 Pages 新局無法進入核能時代的已知問題，候選已設為新局預設開啟核能規則，保留開戰前關閉選項；此入口仍待發布後確認。已開啟規則的新局仍須逐級升到航空時代，並支付 720 食物、260 石材、480 金屬、420 能源；遊戲內 HUD／升級頁列出阻擋原因及能源取得方式。是否在新手局改採關閉或延後核能，待核能報告與核警報／防空回歸證據評估，不與入口修復混為一項。不可在量測工具未完成前調勢力或核武數值，也不可假設「地面反制」等於無空軍必定能攔截。
5. **P2 工程與載入**：在可靠性工作穩定後拆 `sim.ts`／`main.ts`，先搬移不改行為並保留 snapshot/replay schema；快照欄位註冊契約與序列化回歸案例已有候選，尚未執行。美術按本局勢力、時代、地圖與核能規則載入，加入併發上限、單張逾時及 orphan-art 清單；接在現有 `art-manifest`／provenance 路線上。主流程、遊戲中 lazy 請求與手動重試共用六張全域佇列；每張圖片逾時後只標記該檔失敗，並可明確重試；新增卡住圖片不阻塞同批其他素材及逾時後重試案例，尚未執行。每局背景清冊已排除核能、節慶和非當局時代住宅候選，當局目前時代建築圖才進背景批次，後續時代走 Renderer lazy 載入。素材清冊反向門禁及 10 張未引用舊圖清理已有候選，尚未執行測例；按地圖篩選尚不適用，因三張地圖共用同一組程序化地形／景觀素材。行為不變拆分、P2P/Worker 的載入場景與部署後 Playwright smoke 仍待做，整項未完成。CI smoke 放在 exact-SHA 部署後統一驗證。

### 既有文件對應與驗收歸屬

| 新提案範圍 | 既有依據／落點 | 整合後完成證據 |
|---|---|---|
| 免費多人連線、房主接手、快照、賽果防偽 | `docs/multiplayer-verification-report.md`；`src/v2/network.ts`、`src/v2/reconnect.ts`、Signal Worker | 免費 STUN／直連明確提示限制；Workers Free Authority 實際異地建房／開戰／下令，免費額度或儲存失敗時停止且不切付費；快照分歧可定位；權威模式故障有精確案例；重送賽果不覆寫、被踢席位不能換本機 ID 重入 |
| README 勢力數值、平衡矩陣、核能 | `docs/balance-report.md`、`docs/nuclear-era-expansion-plan.md`、`src/v2/sim.ts` | README／程式／報告共讀單一常數來源；多種子結果附樣本與區間；核能新手與地面反制在矩陣／對抗情境有可執行證據 |
| 首頁、手機 HUD、教學、接觸節奏、預設難度 | `docs/game-feel-usability-art-improvement-plan.md`、`src/v2/main.ts`、`src/v2/tutorial.ts`、`src/v2/style.css` | 390×844 直向的時代／時間／血條常駐、字級門檻與提示收合；教學可完成勝利條件；標準 AI 300 秒前有可觀測首次交戰；首屏入口清楚。現有預設容易已符合提案 |
| 損傷階段、核災與戰鬥特效 | 本文件「美術優化計畫」；`src/v2/render.ts`、`src/v2/art-manifest.ts` 及現有未發布候選 | 建築施工至廢墟階段、重疊核災、密集戰鬥在 DPR／縮放／手機有可讀畫面證據；無重複硬邊、遮擋及圖像缺損 |
| 按需素材、結構拆分、CI／公開 bundle 安全收尾 | `docs/art-load-performance-report.md`、`docs/game-feel-usability-art-improvement-plan.md`、Pages 與 post-deploy workflows | 每局只載所需素材、逾時可恢復、清冊無孤兒；結構搬移不改行為且 schema 漏登記會失敗；部署後精確 SHA 完成全套驗證；公開 bundle 無長效 TURN 憑證或未受保護外部腳本 |

### 本輪靜態研究的待查限制

- 實際 TURN 服務憑證、Worker secrets、預算與網域政策不在 repo 可證明範圍；不得在文件或 bundle 寫入秘密。
- P2P 的 action dedup 目前仍只在 host 記憶體，未綁房主重啟／移交流程；Authority Worker 已把同版 500 筆 snapshot table 接進 durable room checkpoint。8 席後期快照實際尺寸、Worker storage／CPU 成本及公開房間可驗證簽章仍須以真實 runtime 量測；不將 256 KB 門檻本身當作已證明的玩家故障。
- 首頁進階設定摺疊與節慶驚喜改為手動開啟都已在本機候選實作；仍待首頁可發現性、焦點導覽、不同 viewport 與 exact-SHA 統一驗收。
- 本提案為靜態研究，沒有跑 build、測試、E2E、矩陣或實機驗收；所有新列完成定義均待開發完成後，併入 exact-SHA 統一驗證。

## 2026-12-28 巨神兵步態透明度與節奏修整（視覺候選；待統一驗收）

- 依暖色邊緣清除造成裝甲內部透明孔洞的實際圖集截圖，將「附著於裝甲的暖色細節」辨識門檻由 6 個鄰近實心像素降至 2 個；飽和紅色生成邊仍會清除。重新以 4 個步態影格、4 個朝向和 DPR 2 預覽，裝甲內不再出現明顯穿透背景的孔洞，青綠色斑點是原圖迷彩細節。證據 `/private/tmp/nanhai-mech-walk-atlas-review-v2.png`。
- 靜態追查到步態四格每秒循環 2 次，但身體起伏約 1.75 次、落腳塵點 1.5 次，三者會逐漸錯相。現在共用步態循環相位，讓影格（8 FPS）、身體起伏與雙腳塵點一致；未改移動速度。DPR 2 Renderer 時間取樣每 0.125 秒呈現連續四相，腿部交替與落腳點對應，身體無明顯透明孔洞。證據 `/private/tmp/nanhai-mech-gait-review-v2.png`。
- 這是受控 Renderer 時間取樣，未涵蓋實機長時間播放、不同移動速度、多人或其它 DPR；未跑測試／build。程式候選待統一驗收。

## 2026-12-28 Pages build preflight

- 本地 release candidate 的 `npm run build` 首次發現受損素材 manifest 以完整 `BuildingType` 索引四鍵 map 的 TS7053；已先縮窄到 HQ／住宅／兵營／馬廄聯集後載入。重跑 `npm run build` 通過（tsc＋Vite，92 modules）；主 JS chunk 728.46 kB，超出 Vite 500 kB 提示線。此 build 只證明編譯與 bundle 產生，不代表遊戲行為、CI、E2E 或 Pages 已驗收。

## 2026-12-28 戰鬥命中特效去重候選（未驗證）

- 靜態檢視發現單位受擊時，`combatImpactFx()` 另畫五道方向火花，而通用 `hit` 效果已在同一位置畫八道命中火花，造成兩層同時疊加。已移除陸／空／機甲的重複火花層，保留通用命中效果；艦船仍保留獨有水花。
- 艦船水花原在船身／尾流下不易分辨，現改為從船舷外側展開五道扇形水線與亮色水滴端點，並按 Renderer 縮放維持螢幕尺寸；桌面 Renderer DPR 2、1× 中心命中預覽確認水花越出船身、可與命中閃光分辨。最新證據 `/private/tmp/nanhai-combat-hit-review-dpr2-zoom1-centered-v2.png`。尚未檢視不同艦船朝向／命中位置、手機／實機及密集交戰。
- 不改傷害、事件、攻擊冷卻或多人狀態。尚未檢視連續命中、密集交戰、艦船不同朝向與命中位置、手機／實機及多 DPR；候選未跑測試或 build，待統一驗收。

## 2026-12-28 建築輕度損傷畫面候選（未驗證）

- 靜態檢視 `buildingDamageFx()` 發現耐久約 78% 至 62% 時只有內部 wear 累積，裂痕門檻仍關閉，建築會在相當一段受損後才從完好外觀跳到可見損傷。已讓淡裂痕在 wear 2.5% 開始，並以較低初期 alpha 漸進加深；焦痕也從約 68% 耐久逐步顯現。重傷缺件繪製留下低 `globalAlpha`，曾連帶壓淡後續火焰；現已在燃燒層重設透明度，並讓火焰由低於 42% 耐久漸進加強、約 10% 以下達峰值。
- 近景桌面 DEV 截圖確認 72% 主城的裂痕可辨認；第一版仍太淡，現已提高明暗對比與線寬，並把裂紋移到屋頂／正面交界。47%／26% 建築在先前近景能看見較重缺損，施工棚架也能辨認。仍只檢視一種主城的局部近景，尚未檢視全部主要建築材質、DPR 1／2、手機與遠距縮放；本候選未做測試或建置。
- 另生成與原 HQ 同視角的中度損傷點陣變體，已加入 active art／provenance 清冊並設為延遲載入；拓荒時代主城耐久低於 58% 時替換底圖，資產未載入時保留通用受損效果，28% 以下再疊重傷結構損失。47% 耐久的遊戲尺寸桌面截圖確認破瓦與外牆裂損清楚，透明邊在戰場底色上乾淨。這只涵蓋拓荒時代主城一種損傷資產；其他建築、時代、DPR／手機與重傷轉場尚未驗收，未跑測試或 build。
- 已生成拓荒時代住宅中度損傷變體並接入同一延遲載入門檻：住宅耐久低於 58% 時顯示屋瓦缺口、露出椽木和牆面裂縫，資產載入前仍由通用受損效果呈現。47% 耐久桌面遊戲尺寸預覽中，屋頂與外牆破損可辨且未見明顯色邊；只檢視一種住宅、一個縮放，手機／DPR、其它時代與重傷階段尚未審查。
- 另新增拓荒時代兵營中度損傷變體，低於 58% 耐久時使用匹配點陣素材。47% 耐久桌面 DEV 預覽確認屋頂缺口與入口破損在遊戲尺寸可辨，沒有明顯紅色透明邊；其他時代、手機／DPR 與重傷階段尚未審查。
- 再新增拓荒時代馬廄中度損傷變體，低於 58% 耐久時使用匹配點陣素材。47% 耐久桌面遊戲尺寸預覽中屋頂缺口與破欄可辨、未見明顯色邊；只檢視一個縮放，手機／DPR、其他時代與重傷尚未檢視。
- 兵營 24% 耐久桌面 DEV 近景確認重傷破損與橘色火焰可辨；該畫面同時發現並修正受損碎片透明度壓淡火焰的狀態串接。尚未檢視其他可燃建築、遠距縮放、連續火勢、手機或 DPR；未跑測試／build。
- 本輪補入拓荒時代鍛造所中度損傷點陣素材：保留磚石煙囪、鍛爐、屋頂與水輪，加入局部屋瓦破口、外牆裂縫及少量碎瓦。已接入延遲載入與 58% 耐久切換，加入 active art／provenance 清冊；150px 並排小圖確認鍛造所輪廓和破損可辨。完整遊戲場景、手機、DPR、重傷與其他時代尚未檢視；未跑測試／build。
- 再補入拓荒時代弓箭場中度損傷點陣素材：保留三個箭靶、練習場、棚架與圍欄，增加棚架屋頂破損、牆裂及局部圍欄斷裂。同樣接入延遲載入與 58% 耐久切換、active art／provenance；150px 並排預覽確認靶場配置與損傷可辨。完整遊戲場景、手機、DPR、重傷與其他時代仍未檢視；未跑測試／build。
- 再補入拓荒時代防禦塔中度損傷素材：在 110px 並排預覽可辨瞭望樓、屋頂開口與石基裂縫，已接入延遲載入與 58% 耐久切換並更新素材清冊。完整遊戲場景、手機、DPR、重傷與其他時代仍未檢視；未跑測試／build。

## 2026-12-28 核災重疊焦土視覺候選（桌面 DEV 預覽；待統一驗收）

- `drawFalloutFields()` 改用最大半徑空間格索引及並查集分群，並以區域座標／半徑簽章快取連通關係。畫面改成柔化後的連通區焦土底層，再疊很淡的整體色階，避免重疊外緣仍看成多個相交圓弧；模擬資料不變。
- 本機桌面 DEV 預覽用四個連通區檢視過，沒有明顯內部圓圈分界；提高永久焦土底層 alpha 至 0.64 後，總覽可清楚辨認焦土，區內領土弧線被壓暗但仍隱約可見。Renderer 先畫領土範圍、再畫核災場，焦土漸層略加深。施工棚架、約 72%／47%／26% 耐久建築及巨神兵步態曾同框呈現；巨神兵圖集輪廓完整且不透明。DPR 1／2、手機、遠距分群、大量區域及密集實戰尚未檢查，未跑測試或建置。
- 重疊圓連通元件已抽成 `connectedCircleGroups()` 並新增鏈式重疊、相切、分離及索引唯一性回歸案例；未執行測例。視覺候選和 DPR／手機／遠距／大量區域實際畫面仍待統一驗收。

## 2026-12-28 群島科技鏈排程與海軍總攻門檻（候選，未驗證）

- #365 找到可追溯的排程回歸：CI `52147081639` 明確失敗在群島一般 AI 未研究巨神兵工程／建成機甲工坊。歷史 diff 確認 `2b27da5` 把核能優先序由已驗收 `835bce4` 的「核工程 → 巨神兵工程 → 戰略核武」改成先戰略核武再巨神兵工程；同版 `835bce4` 群島標準核能矩陣在 820–898 秒可完成核電廠、機甲工坊與巨神兵。候選已恢復前者順序，這是有來源支持的程式根因修正；當前完整 AI 長局尚未驗證，不能先標為修好。
- 2026-12-28 #414 靜態追查新增可達性缺口：群島陸軍攻城目標原從所有已見敵方建築分配，防守威脅也從全圖指派，均未按所在陸地區域過濾；步兵可能沿陸路追向隔海建築或威脅。候選現只分配同島攻城目標與威脅，並在四方 AI 對局加上跨島陸軍目標斷言；這是靜態根因候選，尚未驗證是否足以讓四方群島對局結束。
- 本輪延續 #414 靜態追查，確認 `aiTransportAssault()` 與 `aiExpandIsland()` 的運輸船候選曾包含 `hp<=0` 的單位；單位陣列保留死亡單位時，沉沒但仍帶 `aiArmyTransport` 的舊船可被排在現役船之前並阻止登陸調度。兩處候選篩選已加入 `hp>0`，軍用接手與資源運輸回歸案例都涵蓋沉船；四方失敗快照也會列出已沉沒運輸船與其舊角色。這是程式可達性缺口的靜態修正，尚未執行測試，也未證明能解決整場四方群島長局。
- #414 指定島靠岸修正再延伸至資源船航路：資源返航、外島送達與派工接駁的海上 approach 現以同一個明確 region 搜尋，與已指定島岸登陸點一致；避免 generic 最近海岸 helper 把航點吸附到鄰島。現有固定案例會檢查返航航點最近島為本島、資源接駁航點落在需求島；未執行測試或自然長局。
- 同一追查再確認軍用船補充判斷、運輸木材預留、存活船總數與唯一軍用船角色整理也曾計入沉船；死船保留 `aiArmyTransport` 時可讓 AI 認為軍用船仍在、停止補充。上述計數與角色整理候選都改成只計 `hp>0`，沉船案例增加「應重新預留替代運輸船」的斷言。未跑測試或自然長局，#414 是否解除仍待驗證。
- 覆核 #358 後，三波核警報測試不再依單位陣列位置辨認波次；每波仍須恰有 6 架，且各波的實際指派單位集合互不重疊，第一波傷亡後的存活預留斷言與最終目標數量也保留。此為加強測試契約的候選，未執行測試。
- 建築遠距畫面續審：DPR 1、Renderer 縮放 68% 同畫面檢視拓荒時代 HQ／住宅／兵營／馬廄的 47% 與 24% 耐久；中度與重度仍能區分，住宅／兵營／馬廄煙火可辨，HQ 不燃，名稱標籤與血條沒有被煙霧遮擋。證據 `/private/tmp/nanhai-damage-dpr1-far-review-v1.png`；此為受控畫布而非完整 UI，其他 DPR、時代、地圖和實機仍待覆蓋。
- 同一情境另以 DPR 2 回看，損傷分級、煙火和標籤／血條可讀性與 DPR 1 一致；證據 `/private/tmp/nanhai-damage-dpr2-far-review-v1.png`。兩張是相同縮放和戰況的受控 Renderer 畫布，不代表完整手機 UI 或其他顯示密度均通過。
- 靜態核對 #413：海軍第一目標、目標分配清單及新生 AI 單位攻主城指派都受 `aiShouldAssault()` 控制；未發現其他繞過總攻門檻的路徑。現有海軍門檻修正保留。
- #414 追查找到一個明確的時程回歸候選：已驗收 T10 的 `66898f6` 群島標準總攻門檻是 840 秒，後續整合 `a9e40a6` 把共用門檻改成 720 秒；但 `d4de222` 的原始說明明確保留群島較長登陸集結時間。已恢復群島 easy／standard／hard 1200／840／780 秒，大陸門檻不變，並新增直接門檻斷言。這項回退待統一驗證；尚不確定是否足以解決 #414。
- 重新讀取 exact-SHA `52147081639` 的 validate job：#414 實際在 `isles` 分支失敗，耗時約 405 秒，確認到 720 秒門檻後仍未產生勝者；該舊版 log 沒有四隊位置／運輸／目標狀態快照。現有本機測試已加 `fourWayState` 失敗診斷，但只能在後續統一驗證執行時取得狀態；不能由舊 log 推斷是運輸或攻城卡住，也不據此猜改 AI。
- 候選審閱發現 #323 的測試曾把 `ship.target===null` 當成無條件通過，會掩蓋未到點就清目標；已收緊為無論目標欄位是否清除，都必須實際到達原投影點 90 內。
- #365 失敗診斷補入各隊資源、研究佇列、鑄造所／核電廠／工坊進度、拓荒者與施工人數、主島區，保留原成功條件不變。#414 四方群島對局根因仍未定位；診斷補入各島兵力分布、陸軍按建築／單位類型的目標分布、各敵方主城被指定的部隊數、運輸船所在島／目的島、軍用運輸標記、貨艙／待登船人數和航點，方便分辨未裝船、航線停滯、沒有主城攻擊指派或登陸後未攻城。兩組都只擴充失敗訊息，不代表修復。此輪未跑測試、建置或驗證，未發布。

## 2026-12-26 目前主線狀態與收尾順序（進行中）

- 最新候選 `91e168af6539971e854098561519dae215770e34` 已提交至 `main` 並發布 Pages（publish run `52146947702` build／deploy 成功）。exact-SHA 驗收 run `52147081639` 的 `npm test` 為 491 過／11 失敗，長 834 秒；原 18 項基線中 8 項已通過，另有 AI 365 新失敗，淨少 7 項。E2E、平衡／核能矩陣、Worker 與公開資產精確比對皆因單元測試失敗而未執行。不可把 Pages 發布成功當成完整驗收。
- 目前 11 項 CI 失敗：315 飛機直線、323 船舶淺岸目標、358／359 核警報編隊與第二防線、364 攔截機損失後回防、365 群島核能鏈的巨神兵工程／機甲工坊、413 群島灘頭時機、414 四方 AI 勝利、451 克制目標評分、462 AI 席位週期、466 A* 鏡像尋路。靜態查明 #315 原斷言在命令點抵達後還繼續取樣；飛機按設計會開始待命盤旋，故已改為飛越建築後立刻取樣。#323 CI 實際值為 `null`，由到達流程清除 `ship.target`，而原斷言要求目標欄位必須仍存在；已改為把清除目標視為抵達並以原投影點衡量距離。#358 CI 回報倖存者 `targetId=null`；核警報編隊在目標被擊落後以 `nuclearDefenseTargetId` 保留編隊、同時清除即時攻擊目標，測試已改檢查保留欄位。#359 核警報前一般自動接戰已設的 B-2 目標曾繞過守點包絡檢查；本機候選已對沿用目標加入守點／倒數可達性重驗，未驗證。#364 原斷言把守點中心當成截擊機停留點，已改檢查設計 207 半徑軌道。#413 CI 顯示 720 秒前已有勝者、陸軍未提前攻主城；海軍目標清單仍包含主城且 360 秒可出擊，已改成主城僅在總攻門檻後成為海軍目標，並新增海軍提前鎖定主城斷言。#451 在單位閒置飛行三 tick 後才跑第 4 tick 的選靶，與斷言聲稱的初始距離情境不一致；已把單位在空場景的 tick 對齊，使選靶於生成位置比較，尚未驗證。#462 實際席位序列正確地通過前兩輪，已改為收齊三輪完整序列。#466 原測試依賴 AI 恰於 tick 122 同時存在路徑，已改用明確鏡像命令與對稱防禦塔，並在路徑存在期間逐段對照 A* 航點；尚未驗證。#414 的失敗診斷增加各主城血量／島區、各隊陸海軍、運輸船與登陸兵力，以區分卡在運輸、登島或攻城。以上測試與模擬候選均不可標成已修；#365／#414 根因仍待追。
- 前一個發布基線為 `7110ae3f343bbe07ddc137bc21550a88fa864a19`，Pages run `51961035135` 成功；九項玩家回報已在該基線完成發布。本機相關測試 72/72、廢墟 1/1、戰鬥指令 9/9，以及桌面／手機 V2 E2E 通過。
- 對該精確 SHA 的全量 CI run `51961134433` 為 484 過／18 失敗；18 個失敗名稱與 v1.783 基線 run `51950825249` 完全相同，沒有本輪新增失敗。CI 因基線失敗停止，尚未執行後續遠端 E2E、矩陣、Worker 與發布資產比對步驟。
- 後續順序：先依最新 11 項失敗訊息逐項修正真正行為缺陷與過時測試前提，完成美術桌面／手機實際畫面審查；再發布新的唯一 SHA，針對 exact SHA 重跑單元、E2E、平衡／核能矩陣、Worker 及公開資產比對。開發收斂後才進入統一驗收。
- 遊戲程式目前仍發布於 `91e168a`；本機 `main` 比 `origin/main` 多一個 `8b20029` 記錄 exact-SHA 驗收結果的文件提交。此工作分支另有本次 #364 斷言修訂尚未提交，不能宣稱已部署或已通過。Renderer 美術候選、AI 鏡像施工點／目標偏好／核警報／群島運輸／住房與 B-2 人口保留／時代升級修正已發布；素材來源追溯與三張早期圖集無損恢復已發布；畫面驗收仍未完成。
- 核警報三波目前已有可序列化的截擊編隊目標保留、10 秒波間預留及守點範圍限制；現有案例涵蓋首組傷亡／B-2 擊落、後續兩組各自六架與 checkpoint 還原。靜態追蹤未發現新的確定根因；舊 CI 358／359 是否已由候選修正解決，仍須候選發布後統一驗證。AI 364 的 `strait` 3000 秒長局未產生 B-2，已找到一般部隊人口支出缺少下一架 B-2 11 人保留的具體缺口並加入候選修正；不可把靜態推論當作行為驗證，也不可改測試期待掩蓋自然 AI 問題。
- 前一個發布基線的 18 項中，348／386／388／401／402／412／453／463 在 `91e168a` 通過；其餘 10 項仍失敗，另新增 365，合計 11 項。#359、#413 已有模擬候選修正；#315、#323、#358、#364、#451、#462、#466 已有測試前提／時序修訂，全部尚未驗證。#365 的原聯合斷言無法指出科技未完成或工坊未完成，已保留相同成功條件並加入每隊時代、科技、工坊進度、結束時間及勝負診斷輸出，沒有放寬期待；#414 群島四方 AI 長局仍未有勝者的根因待追。

## 美術優化計畫（納入目前主線收尾）

### 目標與視覺規範
- 全遊戲以正式點陣素材為主；遊戲美術不新增 SVG 或簡化幾何圖形作為正式呈現。缺素材時沿用同陣營、同時代、相近輪廓的已解碼點陣素材，並保留明確載入／重試狀態。
- 統一三勢力與各時代單位、建築、地形、廢墟的輪廓比例、光源方向、邊緣清晰度、陰影濃度、材質色階及戰場縮放下的可讀性；素材需在實際遊戲尺寸與 DPR 1／2 檢視。
- 效果以地表、物件、投射物、命中、煙塵／火焰、提示 UI 分層；重疊區域採合併或連通群組渲染，避免重複描邊與硬邊圈圈。避免降低單位辨識度、地形辨識度或觸控命中清晰度。

### 執行階段
1. **素材與畫面盤點**：依 `art-manifest`、來源／provenance 和 Renderer 對照現役素材，列出幾何備援、風格不一致、解析度不足、透明邊污染、重複素材及未使用大檔；建立桌面／手機、早期／核能、三勢力的基準截圖清單。
2. **戰場特效**：完成核災／焦土、核爆、常規爆炸、彈道、命中、煙塵與火焰的疊合層級和調色；先檢查密集交戰與多區重疊，再處理單一效果。效果不得遮住單位選取、建築狀態或地形邊界。
3. **建築生命週期畫面**：每種主要建築要能辨認施工中、完好、輕度受損、中度受損、重度受損及摧毀後廢墟。施工外觀隨 `progress` 推進；損壞外觀隨耐久平順加深，包含裂痕、缺件、瓦礫與局部煙塵。可燃建築在重傷時加入受控火焰，依建築材質區分，不讓所有建築一律燃燒；顯示狀態需與模擬耐久一致。
4. **戰鬥特效**：按武器類型設計發射／揮擊、飛行、命中、爆炸與餘煙的連續節奏，涵蓋近戰、箭矢、槍砲、防空攔截、空投炸彈、艦炮、巨神兵及核武。保留可讀的彈道和命中點，控制閃光尺寸、持續時間及重複頻率；密集交戰時合併同區效果、限制粒子數，不遮住單位和建築狀態。特效由既有確定性事件驅動，不改傷害、命中或多人權威規則。
5. **單位與建築圖集**：按遊戲內實際大小檢查巨神兵、空海軍、建築、牆門、神父與廢墟；修正方向格、動畫步態、像素邊緣、alpha 彩邊、底座與選取框對位。牆線需檢查直線、轉角、分岔、門洞與長線拼接。
6. **介面與可讀性**：統一字級層級、數值／狀態色、提示密度、選取特寫、載入進度、核警報與命令回饋；確認手機橫直向與觸控下不被遮擋，顏色不作為唯一狀態提示。
7. **載入與素材成本**：依首屏、首戰、時代升級、核能後期分批載入；校準 WebP／PNG 尺寸及解碼成本，移除未使用輸出；驗證失敗可重試、已載入素材不重複解碼、慢網路不閃回幾何圖。
8. **統一畫面驗收**：開發收斂後以相同地圖、席位、縮放、DPR 和戰況產生前後對照；涵蓋三地圖、三勢力、海陸空、密集爆炸、牆門及核災重疊、建築施工／各損傷階段、手機觸控和冷快取。只把實際畫面檢查通過的素材與效果標成完成。

### 完成條件與下一步
- `art-manifest` 中現役素材均有來源／授權與 provenance；正式遊戲畫面沒有 SVG 或幾何佔位物；無透明彩邊、錯向格、動畫跳格、重複效果描邊或載入閃回；桌面與手機的戰場、單位、特效和 UI 都清晰可辨。
- 本輪進度：一般圖集／專用圖片、礦坑／石礦、防空洞、牆／門，以及載入中的程序化建築都按 `progress` 從地基向上顯現；未完工牆門不再整段蓋暗色遮罩。棚架保留並隨進度升高。建築依 HP 加入裂痕、焦痕、中重傷破損缺口與地面碎片、可燃類低血量火焰與煙霧；建築受擊有短暫閃光／火花，僅當前可見或同盟建築播放。單位受擊加入短促方向火花，海軍單位另有水花。Renderer 視覺層不改模擬傷害或多人權威規則；本輪僅初審一張桌面 DEV 組合情境，完整尺寸、DPR、手機與密集戰鬥驗收仍未完成。
- 本輪另依基線失敗證據修正低地圖右側席位施工點：先映射到對稱座標框求地形／港口施工位置，再映回世界座標，並保留真實世界核災檢查。仍未跑驗證。
- 戰鬥投射物視覺按武器分流：弓箭改為有箭桿、箭頭與尾羽的方向彈體；火炮、武裝船、戰艦、防空驅逐艦、鐵甲艦與航母火力使用加粗發光彈道及亮芯；魚雷艇使用貼水魚雷與泡沫尾跡；截擊機／防空砲車使用帶尾焰的飛彈；一般槍彈維持短促細曳光。一般遠程射擊另新增 0.12 秒、隨朝向偏移的口部閃光；重火器沿用既有後座／炮口焰，轟炸機投彈不套槍口火光。步兵、騎兵與巨神兵近戰命中增加 0.2 秒方向揮擊弧。效果由模擬確定性事件產生，納入效果欄位驗證和快照；不改彈速、命中或傷害。尚未畫面驗收。
- 美術來源盤點核對 repo `src/assets/ART-PROVENANCE.json` 與 v1.816 交接目錄：兩邊都列 45 個 active 檔案；已找回三張早期勢力單位 atlas 的生成 PNG，並恢復與來源可見像素完全相同的 lossless WebP，另 10 個來源 PNG 也已在本機生成輸出中找到；13/13 個原先未追溯素材已連到對應輸出 SHA，C2PA metadata 文字標示 GPT-image／OpenAI Media Service API 且未列 image ingredient。簽章未獨立驗證、原始提示詞未找回，現役衍生圖及透明邊仍待遊戲內驗收。另有 5 個無程式引用的歷史圖檔已從目前工作樹移除（兩張舊建築 atlas、兩張舊單位 PNG、舊牆段），約減少 9.2 MB；可由 Git 歷史還原，不計入 45 個 active 素材。
- 2026-12-27 素材追查：以內建 imagegen 產生並嘗試清理防空洞透明背景候選，兩版都留下大範圍背景霧光／色暈，未達遊戲素材標準；候選保留在 Codex 生成目錄作工作記錄，未複製進 repo、未改現役 `nanhai-shelter-v1.webp`。不可將這次候選標成原創正式素材或據此推定其他 12 項來源。
- 2026-12-28 Renderer 效能續作：戰鬥特效繪製依世界座標視窗裁切畫面外投射物和效果；只略過不可能與 viewport 相交的 Canvas 繪製，不改模擬事件、彈道、傷害或 checkpoint。僅做靜態檢視，尚未對密集戰場做畫面／效能驗收。
- 2026-12-28 巨神兵圖集續作：實際檢視現役 `nanhai-giant-mech-walk-v3.webp` 後確認 walk atlas 仍有紅／黃 alpha 彩邊；imagegen 單純清邊候選也未消除彩邊，因此不採用。Renderer 原先只對非行走圖集做保守彩邊清除，現在將同一算法延伸到 walk atlas，載入完成後各自快取清理結果；沒有改寫源 WebP。靜態檢視已完成，實際尺寸畫面仍未驗收。
- 2026-12-28 單一版本資產清理：確認兩張歷史建築 atlas、兩張歷史單位 atlas 和舊牆段在 `src`、`art-manifest` 均無引用，已從 `src/assets` 移除共 9,198,952 bytes；Git 歷史保留還原來源。未執行正式 build，發布產物影響仍待候選版統一驗證。
- 自動接戰的目標評分補上獨立的克制偏好係數，讓克制目標在距離接近時能勝出；此係數只影響挑選目標，不改傷害倍率。仍未跑驗證。
- 核警報截擊機對裝載核彈的 B-2 保留正常攻擊冷卻，只由移動層補償核災減速，仍未跑驗證。核能 AI 總攻的舊測試曾要求多等十分鐘；依現行設計紀錄恢復核能研發與常規總攻並行，將測試改為核能模式下的難度門檻檢查。
- 群島資源運輸船返航／卸載統一依船隻所在方向選擇目標島岸點，避免初次返航方向與後續固定南岸目標不一致；尚未驗證。
- 基線測試盤點另校正過時／混雜條件：AI 難度門檻與席位輪替測試對齊現行每 10／3／1 秒及總攻 1200／720／480 秒；群島灘頭測試允許 360 秒海軍出擊，改查 720 秒前陸軍不攻主城；飛機／船舶路徑測試排除無關開局敵軍接戰；潮翼偵察視野測試於等待研發後復位偵察機。這些測試修改尚未執行。
- 下一步：13 個原先未追溯 active 素材都已找到相符生成輸出並補入 provenance；武器分類投射物、戰鬥命中特效、建築生命週期效果、核災群組填色、巨神兵 walk atlas 清邊與特效 viewport 裁切已有候選實作。仍需靜態收斂其餘程式候選與 18 個基線失敗，再在實作關閉後統一做桌面／手機畫面、密集戰場效能及精確 SHA 驗收；發佈 Pages 後再對部署版本執行完整驗證。

- 2026-12-28 運輸 AI 靜態續查：重新逐點核對 `aiNeedsArmyTransport`、海軍木材保留、運輸船生產數、島嶼角色指派、`aiTransportAssault` 與資源擴張船選擇，現有候選都只把 `hp>0` 的船算進船數／選船；沉船仍由既有死亡清理流程處理。沒有發現新的、可由靜態程式直接證實的 #414 根因；不得因此宣稱四方對局已修好。陸軍只挑同島可達建築、單艘存活船在空閒後接手軍運、以及整補截擊機回守點仍是待統一驗證候選。中度損傷圖目前涵蓋 HQ、民居、兵營、馬廄、鑄造所、靶場、防禦塔；其他建築沿用進度／耐久驅動的 Renderer 效果，完整遊戲尺寸與密集戰況驗收仍待做。本次僅靜態檢視，未跑測試、建置、E2E 或部署。
- 2026-12-28 回讀 exact-SHA CI `52182344377` 的 #414 原始失敗快照：群島 1200 秒時尚有 team 0／1／3 三座 HQ（1320／1176／1215 HP）；team 0 的 43 名陸軍目標全為 none，唯一船是資源角色、載 4 人且目的島為 2；team 1 的 38 名陸軍有 35 名目標為 none，軍運船空載但正走中央航點；team 3 陸軍當下未在陸地，兩船各載 4 人，軍運船也在航路上。這份證據把待查範圍縮到船隻路線／卸載是否完成及登陸後命令恢復，不支持只靠沉船過濾就判定根因已修；目前新候選仍未在此快照情境驗證。
- 2026-12-28 #414 航路候選：軍用運輸船原先離地圖中心超過 220 就一律先走中央航點，即使到目的岸的直線全在安全水域。`aiTransportAssault` 現逐 32 世界單位取樣直線海廊；全程為海面且船體淨距足夠時直航到岸外點，線段穿越陸地／淺岸時仍走中央 waypoint，近岸脫困邏輯保留。新增同高度島間安全直航回歸案例。此候選只做靜態審查與 diff check，未跑測試、build 或長局；是否縮短到岸時間、能否解決四方勝利仍未證實。
- 2026-12-28 #414 根因候選再縮小：`facingCoast` 曾把目標島外側座標交給全地圖 `coastalPoint`；南北相鄰島間，所謂目標島外海點可能更靠近出發島，於是岸點被吸回出發島。軍運端點現在依指定島自己的 `islandBoundaryRadius` 算 land／sea clearance，不再重新挑全圖最近島；新增南北島測例檢查軍運航點最近的是目標島、且離岸距足夠。它將直接針對「有載兵但未到目標岸」的症狀；只靜態審查，未跑測試或自然長局，尚不能宣稱 #414 已解決。
- 四方群島長局失敗診斷再補運輸船 A* 剩餘航點、路點索引／數量、下一個 waypoint、開水脫困標記、最佳距離／最後進度 tick 與路線重試時間；下次統一驗證可辨識「尚在航行」和「尋路長時間無進度」。這只增加失敗診斷，不代表航線通過或 #414 已解決。
- 2026-12-28 教堂中度損傷圖嘗試：依現役專用教堂圖生成受損屋瓦／石牆版本，再用圖像工具只清理透明邊；兩張候選都殘留明顯紅色彩邊，因此不加入 repo、不改 manifest，現役教堂素材保持原樣。後續重做須先得到無彩邊版本，再按遊戲實際尺寸審查。

## 2026-12-26 玩家回報九項修正（已發布）

- 已完成：核災重疊視覺、巨神兵朝右行走與透明度、預設容易、敵機場廢墟回收、返艦飛機不留屍體、航母拆除自家建築不卡住、廢墟穩定清除、工人接續附近廢墟、B-2 指定地點核打擊與擴大永久核災。
- 核災視覺在 Renderer 依重疊連通群組合併焦土，不新增遊戲美術 SVG；永久焦土半徑擴大，致命爆心半徑維持原規則；巨神兵核爆脫困仍依安全落點篩選。

## 2026-12-26 v1.816 唯一主線發布與驗收

- `/Users/huangjianzhe/Downloads/nanhai-academy-empire-v1.816` 已整合進唯一正式 repo `/Users/huangjianzhe/Git/nanhai-academy-empire` 的 `main`；正式程式碼修正 commit `b6889b1130bcda50fcdcc23e67760376482b9ed4`。Pages run `51947374987` 成功，公開 HTML、JS、CSS 與本機正式 build 完全一致。
- 發布後修正了線上開局遇到勢力圖片延遲時的空 `game` 競態、失敗圖片無法重試，以及首頁預載遮罩阻擋操作；校正 active art 清冊、現役圖集格與 provenance SHA。
- 本機 build、素材測試 15/15、桌面／手機 V2 E2E、八席網路 E2E、公開邀請配對 E2E、P2P 重同步 E2E、signal Worker E2E 與 authority Worker E2E 均通過。Worker 測試使用獨立暫存 persistence，避免本機 Wrangler 歷史資料污染。
- GitHub 部署後全量測試 run `51947479774`：481 通過、18 失敗；18 個失敗名稱全都出現在 v1.783 基線 run `51767761205`，沒有新失敗。全量測試因這 18 項既有失敗而提前結束。
- 18 場勢力平衡矩陣有 1 場群島圖健國中學對國語時小在 30 分鐘仍未決：雙方主城與經濟尚存，軍力停留在各自島上。記為已知群島 AI 擴張／跨島進攻待辦，不歸因於本輪美術或網路修正。核能進度矩陣 54 場未跑完；僅完成第一場後因長耗時中止，不標示為通過。

## 2026-12-26 群島 AI 建核電廠與機甲工坊迴歸二分追查（v1.816 工作樹，開發中，未發布、未統一驗證）

- 追查 A-5／A-10 輪留下的工作樹迴歸：`tests/v2.test.mjs`「群島一般 AI 對局能在可達位置建成核電廠與機甲工坊」在 A-5 輪工作樹失敗（269 秒，機甲工坊來不及建；還原 A-5 四組改動仍敗 366 秒），當時疑源頭在 A-3（v1.794 返航整補鏈）或 A-4（v1.795 待命盤旋）。本輪在 v1.816 工作樹重驗：**該測試已通過，不再重現**——正式測試 `node --test --test-name-pattern="群島一般 AI 對局能在可達位置建成核電廠與機甲工坊" tests/v2.test.mjs` 1 過／0 敗，耗時 400.7 秒；獨立探測腳本（`~/workspace/probes-bisect/probe-isles.mjs`，每 2000 tick 記錄戰局）同軌跡：T0 在 600 秒建成核電廠並開始研究巨神兵工程、800 秒建成機甲工坊、928 秒勝出（T1 全滅），耗時 390 秒。`src/v2/sim.ts` 無 `Math.random`／`Date.now`／`performance.now`，戰局確定性高，兩次通過非運氣。
- **結論**：A-3／A-4 二分無法在已通過的測試上進行——迴歸在 A-5／A-10 紀錄之後、v1.816 之前已被後續改動間接消除，未定位到 A-3 或 A-4 的某一處改動，也未做任何修復（本輪零生產程式改動，只補本筆紀錄）。最可能消除迴歸的後續改動是 A-18／A-19／A-20 的困難 AI 行為（守軍分派、克制擴張、擴張進攻）與 A-6／A-7 的 B-2 倒數／拆除鏈，皆會改變群島 AI 長局軌跡，但**未以逐項還原證實**，列為未證實推測，不可當成定論。
- **驗證**：`npm run build` 通過（tsc＋vite，僅 chunk >500 kB 既有警告）；相關 5 檔共 48 項全過（air-sortie、air-hold-orbit、b2-countdown-return、b2-countdown-egress、combat-orders）。完整 `tests/v2.test.mjs` 未跑（套件過重；HEAD 基線即有 36 項失敗）。
- 仍未驗證：真實瀏覽器遊玩、手機版面、長局與多人；若日後該測試再度失敗，應以當時工作樹重新二分，不要沿用 A-5／A-10 輪的「源頭在 A-3 或 A-4」舊推測。

## 2026-12-26 空軍攻擊盤旋重播雜湊調查（v1.816，開發中，未發布、未統一驗證）

- 實作計畫 20 號遺留（盤點 A-25，A 組最後 1 項），本地工作樹，未推送、未部署。以下只針對本項，不含其他功能、平衡與美術；未動 23 項（v1.784）的斷線狀態機、22 項（v1.786）的大廳流程、26 項（v1.787）的停戰邏輯、20 項（v1.788）的航母編隊（出動／集火／返艦邏輯不動）、21 項（v1.789）的船艦轉向（轉舵／脫困判定不動）、24 項（v1.790）的公開戰績判斷、25 項（v1.791）的開局流程與素材排程，也未動 v1.792–v1.815 各項的邏輯（轟炸機拆除、攻／防／巡邏、返航整補、待命盤旋、B-2 倒數、核電廠結算、拆除／返修點選、牆線、巨神兵、神父、困難 AI、單人 AI 預設困難、公開邀戰聊天室、升級條件顯示與載入文案、戰局中公開邀請）。A-3／A-4／A-5／A-6 的固定翼盤旋、返航、倒數邏輯不動，只動快照／還原／差量如何保存移動表。
- **調查定位（探測實測定位，非猜測；探測腳本在工作樹外 `~/workspace/probes-a25/`）**：(1) 從 tick 0 完整重播是收斂的——轟炸機／偵察機／截擊機攻擊靜止或移動戰艦，三張地圖、150 秒、逐 tick 雜湊皆一致，`replayVerified=true`；中途存檔還原（無航線時）亦一致。分歧只在**中途快照還原**：戰艦 A* 航線進行中還原，還原後第一個 tick 即分歧——原局戰艦沿航線路點走（航向約 0.014），還原局失去航線、改朝目標直航（航向約 -0.109），位置差 x 0.036／y 0.74；追打它的轟炸機因攻擊盤旋中心跟著戰艦走，同一 tick 也分歧（位置差約 0.01）。(2) 根因是四張移動表不在快照內：`movementRoutes`（A* 航線：目標／路點／進度）、`movementProgress`（停滯追蹤：剩餘航線長度／最後進展 tick）、`movementRetryAt`（重試視窗）、`movementCoastEscape`（沿岸脫困方向）。`restoreCheckpoint` 明確把前三張清成空表；第四張甚至不清——還原後沿用還原前遊戲的殘留表，舊船的脫困方向會套到新局同 id 單位身上。(3) 附帶發現：航線目標不是純座標——`move()` 以 `{...p}` 拷貝目的地，而目的地常是單位／建築物件本身（追打艦載機的戰艦，其航線目標就是整份艦載機物件：hp、attackTimer、targetId 全拷進去，隨單位移動而過時）。目標只用 x／y 比對距離，其餘欄位從未被讀取。(4) 附帶發現：快照只在表非空時寫入，航線生滅會改變欄位集合，`diffCheckpoint` 依舊規則回 null、退回完整快照——航母編隊測試（20 項）因此拿不到差量，是本輪修復前就存在的迴歸路徑。
- **修復（只動 `src/v2/sim.ts`）**：(1) `GameSnapshot` 新增四個選填欄位（`movementRoutes`／`movementProgress`／`movementRetryAt`／`movementCoastEscape`，陣列以單位 id 排序）；`snapshotState()` 只在表非空時寫入，無航線的局雜湊不變，舊版 v9 快照與 replay v1 fixture 雜湊不變；`restoreCheckpoint()` 驗證形狀與範圍（目標／路點須在世界內、路點序號在界內、id 不重複、進展 tick 不超過當前 tick；不要求 id 仍在單位列——陣亡單位的殘留航線在原局本就存在，須原樣帶回，否則還原後重算雜湊不符而被拒）後原樣帶回四表，舊版無此欄位的快照視為空表；沿岸脫困表改由快照決定，不再沿用殘留表。(2) 航線目標只存純座標：`move()` 七處 `{...p}` 目標拷貝與快照寫入／還原皆改為 `{x:p.x,y:p.y}`，行為不變（目標只用 x／y 比對）。(3) `diffCheckpoint`／`applyCheckpointDelta`：差量把移動欄位的「缺欄位」視為空表，航線出現／消失仍能以差量傳送（空陣列＝刪欄位）；其他欄位仍沿用舊規則（欄位集合變化退回完整快照）。(4) `checkpointFor(team)`：分席快照的移動表只留己方單位，敵艦航線不外洩（航線目標會洩漏敵艦去向）；己方航線照常帶回。
- **測試**：新增 `tests/air-attack-replay-hash.test.mjs` 7 項全過（完整重播 120 秒逐 tick 一致且終局驗證通過、航線進行中還原後 60 秒逐 tick 一致、重試視窗與沿岸脫困方向還原後 30 秒一致、航線出現／消失皆能以差量傳送並還原、分席快照只留己方航線、舊版無移動表快照仍可還原且表為空、移動表遭竄改拒絕還原）。修復前驗證：`git stash` 還原 `sim.ts` 後同一檔案 5 敗（核心航線還原項在還原後第一個 tick 即分歧），修復後 7 過。相關 15 檔共 136 項全過（air-attack-replay-hash、air-hold-orbit、air-sortie、bomber-demolish、b2-countdown-return、b2-countdown-egress、b2-demolish、carrier-wing、ship-turning、combat-orders、giant-mech-escape、nuclear-plant-detonation、ceasefire、reconnect、signaling；含先前被本輪差量迴歸打斷的 carrier-wing 差量測試，修復後恢復）。其餘測試檔（除 `tests/v2.test.mjs` 與既有漂移的 `tests/art-assets.test.mjs` 外）共 321 項 320 過／1 敗，敗項為 `tests/authority-reconnect.test.mjs` 在並行跑時的偶發逾時（61 秒），單獨重跑 0.5 秒通過，與本項無關（先前各項已有同類偶發紀錄）。`tests/v2.test.mjs` 過濾重播／快照／差量 25 項全過（含 B-2 核爆重播、checkpoint 差量欄位變化退回完整快照、v9／v1 fixture）；v9 初始快照與 v1 重播 fixture 另以腳本確認還原與雜湊驗證皆通過。`npm run build` 通過（tsc＋vite，僅 chunk >500 kB 既有警告）；`git diff --check` 通過。完整 `tests/v2.test.mjs` 未跑（套件過重，先前紀錄 850 秒未跑完；HEAD 基線即有 36 項失敗）。
- **已知限制（未修）**：(1) 分席快照不帶可見敵艦的航線——客端對可見敵艦的模擬仍可能與房主微幅分歧（與既有分席過濾做法一致：分席快照本就不保證敵方行為完整重現），列為後續收斂點。(2) `unitBuckets`／`buildingBuckets` 每 2 tick 重建，還原後重建時用的位置比原局同 tick 的桶子新一個 tick——桶子只影響建築阻擋與擁擠判定，本輪探測未見因此分歧，留待後續觀察。(3) `tests/art-assets.test.mjs` 既有漂移（`PROCEDURAL_BUILDING_ART` 已不在清冊匯出之列）與本項無關，未動；群島一般 AI 對局建成核電廠與機甲工坊測試的工作樹迴歸（源頭疑在 A-3 或 A-4），本項未動 A-3／A-4 的邏輯，迴歸留待後續專門二分追查。
- 仍未驗證：真實瀏覽器遊玩（多人戰局中途加入／斷線重連後戰艦航線行為、手機版面）、長局與多人中的中途快照同步（多船同時有航線、航線生滅頻繁時的差量流量）；統一驗證與發布待全部開發收尾後再做。

## 2026-12-26 戰局進行中公開邀請缺口（v1.815，開發中，未發布、未統一驗證）

- 實作計畫 25 號後續追蹤（盤點 A-24），本地工作樹，未推送、未部署。以下只針對本項，不含其他功能、平衡與美術；未動 23 項（v1.784）的斷線狀態機、22 項（v1.786）的大廳流程（`lobby.ts` 步驟 1–4 與文案不動）、26 項（v1.787）的停戰邏輯、20 項（v1.788）的航母編隊、21 項（v1.789）的船艦轉向、24 項（v1.790）的公開戰績判斷、25 項（v1.791）的開局流程與素材排程（開局稱呼／公開邀戰文案與背景素材分批不動，`opening.ts` 既有函數不改），也未動 v1.792–v1.814 各項的邏輯（轟炸機拆除、攻／防／巡邏、返航整補、待命盤旋、B-2 倒數、核電廠結算、拆除／返修點選、牆線、巨神兵、神父、困難 AI、單人 AI 預設困難、公開邀戰聊天室、升級條件顯示與載入文案）。
- **盤點結果（程式閱讀定位，非猜測）**：公開邀請共四條路徑，前三條已收斂、戰局中一條未收斂。(1) 開局前手動公開（`#publish-invite` 按鈕）：已驗證——`resolveInviteDisplayName`＋`isIdentifiableName`，稱呼不可辨識時拒絕並說明原因；(2) 開局前自動公開（建房時勾選公開邀戰）：已驗證——`validateOpeningChoice`，不可辨識時房間保持不公開；(3) 「先玩 AI，邀請繼續等待」：已驗證——須先公開才能開始，沿用前兩條的結果。未收斂的是 (4) **戰局進行中才按「公開邀請」（`toggleMatchmaking`）**：直接以 `playerNickname()` 上架，未經開局驗證——(a) 空白稱呼時 `playerNickname()` 回傳「玩家」，匿名仍可上架，公開清單顯示「玩家」；(b) 「玩家 2」「匿名玩家」「AI（席位 1）」等佔位名亦直接上架；(c) 只填房號分享區舊邀請暱稱欄時該路徑完全忽略它，仍以「玩家」上架，開局前按鈕則會沿用該欄；(d) 驗證（若有）發生在建房之後——先 `network.create` 才 `publishInvite`，拒絕時已佔用房號；(e) 關閉再開啟（toggle off → on）走同一路徑，同樣未驗證。開戰前後不對稱：開戰前兩條路徑皆驗證，開戰後一條不驗證。另確認：接受應戰後 toggle 按鈕隱藏（`beginMatch` 設 `online&&!matchmakingAiGame` 時隱藏），無另一條戰局中上架路徑；`stopMatchmaking`（取消）不涉及上架，不動。
- **修復**：(1) `src/v2/opening.ts` 新增純函數 `validateMidMatchInvite`（與 25 項 `opening.ts` 同一做法，不 import 其他 src 模組，可由 node 單元測試直接驗證）：沿用 `resolveInviteDisplayName`（開局稱呼優先，舊邀請暱稱欄只在開局稱呼不可辨識時沿用）與 `isIdentifiableName`（與 24 項 `public-record.ts` 同一佔位名規則），拒絕文案與開局前按鈕／`validateOpeningChoice` 同一句話；(2) `src/v2/main.ts` 的 `toggleMatchmaking` 在 `network.create` 之前先驗證——不通過時以 status＋toast 說明原因並更新開局摘要，不建房、不上架；通過時以驗證回傳的 `displayName` 上架，取代原本的 `playerNickname()`。取消路徑（`stopMatchmaking`）、「先玩 AI」路徑與開局前兩條路徑皆不動；24 項戰績判斷與 Worker `record-match` 雙重把關不動。
- **測試**：新增 `tests/mid-match-invite.test.mjs` 6 項全過（空白／非字串稱呼拒絕、七種佔位名皆拒絕、可辨識稱呼通過且上架名稱即開局稱呼、舊邀請暱稱欄沿用規則與兩者皆不可辨識才拒絕、戰局中拒絕文案與開局驗證同一句話、顯示名稱解析與開局前按鈕共用同一函數的交叉檢查）。相關 8 檔共 54 項全過（mid-match-invite、opening、public-record、lobby、prejoin-chat、signaling、reconnect、ceasefire）；`npm run build` 通過（tsc＋vite，僅 chunk >500 kB 既有警告）；`git diff --check` 通過。`tests/v2-matchmaking-e2e.mjs` 維護：公開邀請前先填可辨識稱呼（hostPage 填「房主」、soloPage 填「單人玩家」）——戰局中 toggle 段本就須配合新驗證；hostPage 開局前公開段在 25 項規則下無稱呼本就發不出去，一併補填，遊戲邏輯未動；該 E2E 本機無法跑（Playwright Chromium 未安裝），未執行。完整 `tests/v2.test.mjs` 未跑（套件過重，先前紀錄 850 秒未跑完；HEAD 基線即有 36 項失敗）。`npm run test:signal-worker-e2e` 未跑——本輪未動 Worker，Worker 側行為不變。
- **當時已知限制（已新增未發布候選修正）**：(1) Signal Worker 與 Authority Worker 先前接受任意稱呼並代入「匿名房主」；本輪新增共用伺服器端名稱清理／辨識 helper，兩入口拒絕空白、系統佔位與匿名稱呼，新增 helper 單元與兩種 Worker E2E 草稿，尚未執行、未發布。(2) 戰局中被拒絕的玩家須離開戰局回首頁填寫稱呼後才能公開——戰局中無法回首頁改稱呼，是既有流程限制，未另開戰局中改稱呼的入口。(3) `tests/art-assets.test.mjs` 既有漂移（`PROCEDURAL_BUILDING_ART` 已不在清冊匯出之列）與本項無關，未動；群島一般 AI 對局建成核電廠與機甲工坊測試的工作樹迴歸（源頭疑在 A-3 或 A-4），本項未動 A-3／A-4 的邏輯，迴歸留待後續專門二分追查。
- 仍未驗證：真實瀏覽器遊玩（單人 AI 戰局中匿名按公開邀請被拒絕並看到說明、具名按公開邀請上架且清單顯示該稱呼、關閉再開啟重複驗證、手機版面）、長局與多人中的戰局中公開邀請；統一驗證與發布待全部開發收尾後再做。

## 2026-12-26 升級條件完整顯示＋遊戲內語氣載入文案（v1.814，開發中，未發布、未統一驗證）

- 實作計畫 v1.776①（盤點 A-23），本地工作樹，未推送、未部署。以下只針對本項，不含其他功能、平衡與美術；未動 23 項（v1.784）的斷線狀態機、22 項（v1.786）的大廳流程、26 項（v1.787）的停戰邏輯、20 項（v1.788）的航母編隊、21 項（v1.789）的船艦轉向、24 項（v1.790）的公開戰績判斷、25 項（v1.791）的開局流程與素材排程（開局稱呼／公開邀戰文案與背景素材分批不動），也未動 v1.792–v1.813 各項的邏輯（轟炸機拆除、攻／防／巡邏、返航整補、待命盤旋、B-2 倒數、核電廠結算、拆除／返修點選、牆線、巨神兵、神父、困難 AI、單人 AI 預設困難、公開邀戰聊天室）。升級本身的數值與解鎖邏輯不動（`sim.ts` 的 `ERA_COST`／`ERA_TIME`／`TECHNOLOGIES`／`advanceFailureReason`／`researchFailureReason` 皆未改，`advance()`／`research()` 判定不變）；只改「條件顯示」與「載入文案」。
- **盤點結果（探測實測定位，非猜測；探測腳本在工作樹外 `~/workspace/probes-a23/`）**：時代面板資源行本身已完整（逐項「目前量／需求量／還差多少」、前置時代行、研究佇列以外的阻擋原因），載入狀態文案也已是遊戲內語氣（「各方將領正在入列…」「先鋒部隊正在集結…」，背景補載靜默不顯示進度），「必要圖片、件數、解碼、補齊戰場圖像」等工程術語已不在玩家可見文案中。未收斂的是五處：(1) **核能房規關閉時時代面板自相矛盾**——時代卡片顯示「已達最高時代」，但下方的條件段落仍照列核能升級費用（食物 720／石材 260／金屬 480／能源 420），像還能升級；`eraRequirementText` 沒有 `maxEra` 守衛；(2) **升級耗時開局前看不到**——`ERA_TIME`（14／20／26／36 秒）只在升級進行中才以剩餘秒數出現，開始前條件段落完全不提；(3) **研究佇列阻擋升級時不完整**——`advanceFailureReason` 只說「請等待『補給網』研究完成」，不給剩餘秒數，且資源缺口被這句話蓋掉（探測：錢包已壓到食物 10，原因仍隻字不提資源不足）；(4) **研究卡片只顯示第一項阻擋**——`researchFailureReason` 按時代→時代佇列→研究佇列→設施→資源順序只回第一項，探測：拓荒時代查「戰略核武」只顯示「需要進入核能時代」，核電廠缺失與四項資源缺額（食物還差 20、金屬還差 400、能源還差 520 等）全被蓋掉；設施施工中也只說「尚未完工」，不給施工進度；(5) **開場／首戰載入仍顯示百分比**——`index.html` 開機遮罩「出征準備 · 0%」、戰場載入遮罩初始「戰備 0%」、`loadGameArt` 的 `artProgressLabel`／`bootProgressLabel` 逐幀寫入「將領入列 · 37%」／「先鋒集結 · 62%」，違反 v1.776「移除百分比」。
- **修復**：(1) 新增 `src/v2/upgrade-requirements.ts` 純邏輯（與 25 項 `opening.ts` 同一做法，不 import 其他 src 模組，可由 node 單元測試直接驗證；時代／資源名稱與數值由呼叫端自 `sim.ts` 傳入）：`formatEraRequirements`（沿用舊版資源行格式與升級進行中文案，新增 `maxEra` 守衛——超出本局最高時代時只說「已達目前規則開放的最高時代：X。」且房規關閉時補「本局房規未開啟核能時代。」、新增「升級耗時：N 秒」行、研究佇列阻擋改列研究名稱與約剩秒數）；`researchBlockerSummary`（全部未符合條件以「 · 」串起：時代附目前時代、時代／研究佇列附約剩秒數、設施區分「需要先建造」與「施工中 N%」、每項短缺資源列「還差 N（目前 M／需 K）」，全部符合回空字串）。(2) `src/v2/main.ts` 時代面板改以 `formatEraRequirements` 產生條件段落（卡片小字仍沿用 `advanceFailureReason` 的單一原因，段落才是完整檢視）；研究卡片改以 `researchBlockerSummary` 產生提示與鎖定說明（`ready` 判定與 `sim` 阻擋條件逐項對齊：時代、時代佇列、研究佇列、設施、資源、戰局結束；已研發與進行中沿用舊文案；進行中的卡片仍為停用，修復時順手補上原本 `ready=!hasTech&&!blocker` 會把進行中卡片誤判為可點的缺口）。(3) 載入文案：開機遮罩改為「出征準備中」、戰場載入遮罩初始改為「戰備整備中」、`loadGameArt` 的進度標籤改為「將領入列中…」／「先鋒集結中…」（不帶數字；`<progress>` 視覺進度條與 `aria-valuenow` 保留，失敗文案「集結受阻」與完成文案「將領已入列／先鋒已集結」本就無百分比，不動）；海戰音效預覽「正在載入海戰音效…」→「正在備妥海戰音效…」、失敗「海戰錄音無法載入…」→「海戰音效尚未備妥，請檢查連線後再試一次」；瀏覽統計「載入中」→「整理中」、南海風雲錄「正在讀取戰績…」→「正在翻閱南海風雲錄…」。
- **測試**：新增 `tests/upgrade-requirements.test.mjs` 13 項全過（時代條件齊全／資源缺額逐項、核能房規關閉與已達核能時代不再列費用、研究佇列阻擋附剩餘秒數且仍列資源行、升級進行中文案、戰局結束、研究多重阻擋全部列出並對照 `sim` 單一原因、設施施工中進度、條件齊全為空／佇列阻擋附秒數、與 `sim` 交叉檢查——條件齊全的研究在 `sim` 也可開始、研究進行中摘要點名該研究、時代成本／耗時與研究時間數值一致、載入文案稽核——開場／首戰無百分比、無「補齊戰場圖像／必要圖片／件數」、音效文案為遊戲內語氣）。相關 7 檔共 54 項全過（upgrade-requirements、opening、lobby、prejoin-chat、public-record、reconnect、ceasefire）；`tests/v2.test.mjs` 過濾 5 項全過（時代依序升級、核能時代選用規則、研究／時代升級／訓練需時間、研發需符合時代建築與資源、核工程解鎖核電廠）；`npm run build` 通過（tsc＋vite，僅 chunk >500 kB 既有警告）。完整 `tests/v2.test.mjs` 未跑（套件過重，先前紀錄 850 秒未跑完；HEAD 基線即有 36 項失敗）。`tests/art-assets.test.mjs` 既有漂移（`PROCEDURAL_BUILDING_ART` 已不在清冊匯出之列）與本項無關，未動；群島一般 AI 對局建成核電廠與機甲工坊測試的工作樹迴歸（源頭疑在 A-3 或 A-4），本項未動 A-3／A-4 的邏輯，迴歸留待後續專門二分追查。
- **已知限制（未修）**：(1) 研究卡片仍是單行摘要（時代／設施／資源缺額以「 · 」串起），未如時代面板另立多行逐項段落——卡片格位放不下 15 項科技各自的多行段落，研究耗時（`RESEARCH_TIME` 8–30 秒）也未在卡片列出，開始前玩家只能從研究進行中的剩餘秒數得知。(2) 多人重播傳送進度「接收重播 N%」仍顯示百分比——那是檔案傳送進度，非開場／首戰載入提示，依 v1.776 條文範圍未動。(3) 時代卡片小字仍是 `advanceFailureReason` 的單一原因（段落才是完整檢視），與舊行為一致。(4) 時代面板的「前置時代：X 已完成」是逐級升級下的恆真敘述（前置時代即目前時代），沿用舊文案，未改寫。(5) 升級進行中的「升級進度 N%」保留——那是遊戲內升級進度條，非載入提示。
- 仍未驗證：真實瀏覽器遊玩（玩家實際看到時代面板完整條件、核能房規關閉時不再列核能費用、研究卡片多重阻擋、開場與首戰載入無百分比、手機版面）、長局與多人中的升級面板（多人時代佇列／研究佇列狀態同步）；統一驗證與發布待全部開發收尾後再做。

## 2026-12-26 公開邀戰聊天室（v1.813，開發中，未發布、未統一驗證）

- 實作計畫 v1.754-13、v1.769、v1.776⑧（盤點 A-22），本地工作樹，未推送、未部署。以下只針對本項，不含其他功能、平衡與美術；未動 23 項（v1.784）的斷線狀態機、22 項（v1.786）的大廳流程（步驟 1–4 與 `lobby.ts` 文案不動）、26 項（v1.787）的停戰邏輯、20 項（v1.788）的航母編隊、21 項（v1.789）的船艦轉向、24 項（v1.790）的公開戰績判斷（聊天顯示名稱沿用開局稱呼規則，匿名者仍顯示佔位名，不揭露）、25 項（v1.791）的開局流程與素材排程，也未動 v1.792–v1.812 各項的邏輯（轟炸機拆除、攻／防／巡邏、返航整補、待命盤旋、B-2 倒數、核電廠結算、拆除／返修點選、牆線、巨神兵、神父、困難 AI）。
- **盤點結果（程式閱讀定位，非猜測）**：局內聊天本體已在程式內且通——房間文字聊天（P2P 房主轉送／權威端轉送、訊息 ID 去重、ACK 送達回執、5 秒未確認標示與重試、未讀通知、開戰後聊天室沿用局內，U01a／U01b 已驗）。未收斂的是計畫 v1.723 點名的「加入前先聊」：(1) **公開邀請「進房聊聊」是先加入再聊天**——按鈕立即走完整加入流程（佔席位、計入已連線／已準備人數、房主名單出現該玩家），RTC 建好後才能聊天，順序與「玩家尚未接受對局前即可在邀請情境聊天室交談，接受後才加入戰局」顛倒；(2) **房主端看不到洽談狀態**——`peerLobby()` 沒有洽談旗標，房主名單把洽談者顯示為一般「等待準備」玩家，聊天標題也不區分，房主無法知道對方尚未接受應戰；(3) **AI 等候戰局中的挑戰者無洽談管道**——`matchmakingAiGame` 時挑戰者加入只收到 `matchmaking-wait`，房主只看到應戰提示；(4) **洽談無逾時定義**——洽談者可無限期佔席，房主只能手動踢出（v1.754-6 要求定義逾時、離開及房間狀態變化）。
- **修復**：(1) 新增 `src/v2/prejoin-chat.ts` 純邏輯（稱呼／訊息清理、狀態機、5 分鐘無訊息逾時、一間房一次只談一方、各結束原因文案）；(2) 訊號層新增加入前洽談轉送——本機 `server/signaling.mjs`、Worker `SignalLobby`（`server/signal-worker/src/index.mjs`）、Worker `AuthorityLobby`（`server/signal-worker/src/authority.mjs`）與本機 `server/authority.mjs`：訪客用獨立訊號連線開洽談（不佔席位、不計人數、不建 RTC），訊息雙向轉送，房主可回覆／主動結束，一間房同時只接受一位訪客，開戰後拒開、房主離開訪客收到明確結束通知，訪客離開只通知房主；(3) `src/v2/network.ts` 新增 `openPreJoinChat`／`sendPreJoinChat`／`closePreJoinChat`／`replyPreJoinChat`／`endPreJoinChat` 與 `onPreJoinChat` 事件，房主端三種傳輸（P2P 訊號、權威 DataChannel、權威 WebSocket）皆放行洽談訊號；(4) `src/v2/main.ts` 新增洽談面板（公開邀請清單下方，房主在 AI 等候戰局中收到洽談時移到戰場畫面內）：訪客按「進房聊聊」先洽談，按「接受邀請並加入」才真正加入（沿用既有入房後洽談狀態），按「離開洽談」不佔席位直接離開；房主在同一面板回覆，可「結束洽談」，真正開戰時自動結束洽談；(5) 入房後洽談狀態同步給房主——訪客入房／接受／取消準備時送 `conversation` 旗標，P2P 房主與兩種權威端皆收入名單，房主名單把洽談者顯示為「洽談中 · 尚未接受應戰」。
- **測試**：新增 `tests/prejoin-chat.test.mjs` 6 項全過（稱呼／訊息清理、訊息 ID 與訪客編號格式、狀態機、5 分鐘逾時邊界、各結束原因文案）；`tests/signaling.test.mjs` 新增 2 項全過（本機訊號：不佔席位、雙向傳訊、第二位訪客被拒、離開與房主結束通知、開戰後拒開、房主離開通知）；`tests/signal-worker-e2e.mjs` 新增 Worker 洽談案例（`npm run test:signal-worker-e2e` 通過，含既有 host4／匿名戰績／踢人封鎖）；`tests/authority.test.mjs` 新增 1 項全過（本機權威房：洽談不佔席位、入房洽談狀態同步到房主名單、房主結束通知）；`npm run test:authority-worker-e2e` 通過。相關 9 檔共 50 項全過（prejoin-chat、signaling、lobby、opening、public-record、reconnect、authority-reconnect、ceasefire、authority-ceasefire）；`npm run build` 通過（tsc＋vite，僅 chunk >500 kB 既有警告）。完整 `tests/v2.test.mjs` 未跑（套件過重，先前紀錄 850 秒未跑完；HEAD 基線即有 36 項失敗）。
- **已知限制（未修）**：(1) 洽談一次只談一方——第二位訪客須等上一場洽談結束才能進來，屬刻意設計（房主一次只和一方談），非缺陷。(2) 洽談訊息不留存——關閉面板或離開洽談後記錄即消失，與房間聊天切換房間／離房重置一致。(3) `tests/art-assets.test.mjs` 既有漂移（`PROCEDURAL_BUILDING_ART` 已不在清冊匯出之列）與本項無關，未動；群島一般 AI 對局建成核電廠與機甲工坊測試的工作樹迴歸（源頭疑在 A-3 或 A-4），本項未動 A-3／A-4 的邏輯，迴歸留待後續專門二分追查。
- 仍未驗證：真實瀏覽器遊玩（雙瀏覽器公開邀請先聊再加入、婉拒離開、房主回覆與結束洽談、洽談中房主名單標示、AI 等候戰局中洽談、手機版面）、長局與多人中的洽談（多人同時想洽談、洽談逾時）；`tests/v2-network-e2e.mjs` 本機無法跑（Playwright Chromium 未安裝）；統一驗證與發布待全部開發收尾後再做。

## 2026-12-26 單人 AI 預設困難（v1.812，開發中，未發布、未統一驗證）

- 實作計畫 v1.761（盤點 A-21），本地工作樹，未推送、未部署。以下只針對本項，不含其他功能、平衡與美術；未動 23 項（v1.784）的斷線狀態機、22 項（v1.786）的大廳流程、26 項（v1.787）的停戰邏輯、20 項（v1.788）的航母編隊、21 項（v1.789）的船艦轉向、24 項（v1.790）的公開戰績判斷、25 項（v1.791）的開局流程與素材排程，也未動 v1.792 轟炸機拆除的返航整補幾何、v1.793 攻／防／巡邏的命令狀態邏輯、v1.794 的返航整補鏈、v1.795 的待命盤旋、v1.796／v1.797 的 B-2 倒數返航／撤離、v1.798 的 B-2 常規拆除分支與拆除爆破淨空、v1.799 的核電廠共用引爆結算、v1.800 的拆除點選判定、v1.801 的返修點選判定、v1.802 的牆線段數共用算法、v1.803 的牆線預覽城門美術共用備援、v1.804 的牆線轉角接線與渲染一步直連、v1.805 的牆角渲染與碰撞共用連接軸、v1.806 的巨神兵全身選取、v1.807 的巨神兵核爆脫困、v1.808 的神父治療流程、v1.809 的困難 AI 守軍配置、v1.810 的困難 AI 克制兵種擴張、v1.811 的困難 AI 更快擴張進攻（A-18／A-19／A-20 的困難 AI 行為數值皆不動）。
- **盤點結果（探測實測定位，非猜測；探測腳本在工作樹外 `~/workspace/probes-a21/`）**：首頁難度選單與 JS 預設皆已是困難（HTML `<option value="hard" selected>困難（預設）</option>`、`let aiDifficulty='hard'`），五條開局路徑實測四條已通：P1 單人 1v1（`start()`，online=false）為困難；P2 四方混戰（matchSize=4）為困難；P5 玩家改選標準／容易後單人開局尊重選擇；P4 多人開戰（`launchOnline()`，online=true 且非等邀請局）為標準（多人規則不變，應維持）。唯一未收斂：**P3「先玩 AI，邀請繼續等待」（`startAiWhileWaiting()`）為標準**——該函數先設 `online=true` 才呼叫 `beginMatch`，而 `beginMatch` 的難度表達式 `!online&&aiTeams.length?aiDifficulty:'standard'` 只看 online，把這場只有 AI 對手的單人戰局壓回標準；首頁選單仍顯示困難，玩家無從得知、也無單獨控制。另已確認無缺口：存檔往返——困難存檔的 checkpoint 含 `aiDifficulty:'hard'`，還原後仍為困難且決策週期不變；無難度欄位的舊版存檔依 `?? 'standard'` 還原為標準，是未曾記錄的資料無法復原，屬舊存檔相容 C 組範圍，未另改；實戰教學無 AI 對手（`beginMatch(2,[])`），難度不適用；多人權威端與伺服器端一律標準，不動。
- **修復（只動 `src/v2/main.ts` 一處）**：`beginMatch` 的難度表達式改為 `(!online||matchmakingAiGame)&&aiTeams.length?aiDifficulty:'standard'`——等邀請的 AI 戰局也是單人對 AI，取首頁選擇（預設困難，玩家改選亦尊重）；真正多人開戰（`launchOnline()`，matchmakingAiGame 為 false）仍為標準。`toggleMatchmaking` 戰局中公開邀請不重跑 `beginMatch`，不受影響；`stopMatchmaking` 後戰局沿用建成時的難度；art 未載入時的 `resumePendingArtGatedMatch` 重跑同一 `beginMatch`，旗標不變，行為一致。
- **測試**：新增 `tests/ai-difficulty-default.test.mjs` 8 項全過（首頁預設困難、單人開局接線、等邀請開局接線與修復後表達式、多人開戰仍標準、改選尊重、三難度決策週期困難 10／標準 3／容易 1 次、困難存檔往返保留困難、標準存檔往返與刪欄位破壞雜湊應被拒絕）。相關 6 檔共 53 項全過（ai-difficulty-default、hard-ai-counter、hard-ai-garrison、hard-ai-expansion、opening、lobby）；`npm run build` 通過（tsc＋vite，僅 chunk >500 kB 既有警告）。完整 `tests/v2.test.mjs` 未跑（套件過重，先前紀錄 850 秒未跑完；HEAD 基線即有 36 項失敗）。
- **已知限制（未修）**：無難度欄位的舊版存檔還原為標準（見上）；`tests/art-assets.test.mjs` 既有漂移（`PROCEDURAL_BUILDING_ART` 已不在清冊匯出之列）與本項無關，未動；群島一般 AI 對局建成核電廠與機甲工坊測試的工作樹迴歸（源頭疑在 A-3 或 A-4），本項未動 A-3／A-4 的邏輯，迴歸留待後續專門二分追查。
- 後續狀態（2026-12-30）：v1.812「預設困難」是歷史版本，已被後續「預設容易」要求覆寫。現行工作樹首頁 HTML 選取 `easy`、JS 狀態預設 `easy`；單人局與「先玩 AI、邀請繼續等待」取玩家選擇，真正多人局仍使用標準。E2E 原始碼有首頁預設容易斷言，但尚未執行；公開部署與實機難度仍待最終 exact-SHA 驗收。

## 2026-12-26 困難 AI 更快擴張進攻（v1.811，開發中，未發布、未統一驗證）

- 實作計畫 v1.763（盤點 A-20），本地工作樹，未推送、未部署。以下只針對本項，不含其他功能、平衡與美術；未動 23 項（v1.784）的斷線狀態機、22 項（v1.786）的大廳流程、26 項（v1.787）的停戰邏輯、20 項（v1.788）的航母編隊、21 項（v1.789）的船艦轉向、24 項（v1.790）的公開戰績判斷、25 項（v1.791）的開局流程與素材排程，也未動 v1.792 轟炸機拆除的返航整補幾何、v1.793 攻／防／巡邏的命令狀態邏輯、v1.794 的返航整補鏈、v1.795 的待命盤旋、v1.796／v1.797 的 B-2 倒數返航／撤離、v1.798 的 B-2 常規拆除分支與拆除爆破淨空、v1.799 的核電廠共用引爆結算、v1.800 的拆除點選判定、v1.801 的返修點選判定、v1.802 的牆線段數共用算法、v1.803 的牆線預覽城門美術共用備援、v1.804 的牆線轉角接線與渲染一步直連、v1.805 的牆角渲染與碰撞共用連接軸、v1.806 的巨神兵全身選取、v1.807 的巨神兵核爆脫困、v1.808 的神父治療流程、v1.809 的困難 AI 守軍配置（守軍分派不動）、v1.810 的困難 AI 克制兵種擴張（反制分支不動）。
- **盤點結果（探測實測定位，非猜測；探測腳本在工作樹外 `~/workspace/probes-a20/`）**：v1.763 的數值（決策週期困難 1 秒／標準 3 秒／容易 10 秒、時代節奏 0.78、總攻 480 秒、海軍出擊 240 秒、空軍出擊 360 秒、群島登陸 180 秒）已在基線程式內，P1／P2／P3b／P4／P6／P7 探測皆符合（10 秒內 aiTurn 困難 10／標準 3／容易 1 次；困難總攻 481、海軍 241、空軍 361、登陸 181 秒觸發；時代 1 困難 65／標準 82／容易 174 秒、時代 3 困難 238／標準 298 秒；拓荒者目標困難時代 0 為 9、時代 3 為 11；完整對局困難陸軍首攻 480 秒、工人 60 秒達 11 名、標準 500 秒內無首攻）。兩處行為未收斂：(1) **受威脅據點防禦塔目標不生效**：不死威脅在主城 200 處時困難 60 秒仍只蓋 1 座（目標 3），根因是 aiTurn 工人逃跑迴圈每 tick 刪掉建造者的 `buildingId`，建造者在逃跑半徑內每秒換手、36 秒棄工約 35 次、進度只到 0.27；威脅在 400 處（建造者安全距離外）則 30 秒內達 3 座，目標本身有效。(2) **偵察機巡邏是死碼**：500 秒對局中 `aiReconPatrol` 呼叫 0 次，偵察機 330–480 秒無目標原地閒置、480 秒才取得目標（敵方主城），根因是 aiTurn 最終迴圈的空軍分支對所有空域單位一律 `continue`，其後的偵察巡邏指派（`u.type==='aircraft'`）永遠走不到。另有文字落差：計畫寫「拓荒者目標增加 1 名」，程式困難加成是 +3（相對標準）；若 v1.763 前困難加成已是 +2，則 +1 至 +3 與計畫一致，無法由單一提交歷史驗證，行為單調合理，未改動。
- **修復（只動 `src/v2/sim.ts` 兩處，附中文註解）**：(1) 施工中的拓荒者不參與地面威脅逃跑——aiTurn 工人逃跑迴圈開頭加 `if(worker.buildingId!==undefined)continue`；防禦塔正是為反制該威脅而建，建造者留守 9 秒蓋完才是正確反應；若建造者陣亡，`aiBuildBuilding` 下個 aiTurn 會為未完工建築重派建造者。採集中的拓荒者仍照常逃跑。(2) 偵察機巡邏死碼復活——空軍分支中偵察機在未到出擊時間、或出擊門檻開了但無可見目標且未總攻時，落到下方的巡邏指派（已有巡邏目標則由 `if(u.targetId||u.target)continue` 保留，不重複指派）；攔截機／轟炸機維持舊行為（未到時間繼續待命、無目標時清空命令）。有可見目標或總攻時仍照原分支接敵。
- **複驗**：威脅 200 處防禦塔困難 40 秒內 3 座全完工（標準維持 1 座）；建造者 30 秒內換手 0 次（修復前約 35 次）；完整對局 `aiReconPatrol` 呼叫 25 次（修復前 0 次），首個偵察巡邏在 319 秒，首個空軍目標提前到 402 秒（偵察機攻擊敵方步兵；修復前為 480 秒）。
- **測試**：新增 `tests/hard-ai-expansion.test.mjs` 9 項全過（決策週期、出擊門檻三難度、時代節奏逐步推進界線值、拓荒者目標、受威脅防禦塔困難 3／標準 1、建造者不換手、偵察機巡邏與接敵、攔截機／轟炸機舊行為不變、完整對局陸軍首攻 480 秒與空軍首目標在 360–480 秒間）。相關 29 檔共 252 項全過；`npm run build` 通過（tsc＋vite，僅 chunk >500 kB 既有警告）。過濾 `tests/v2.test.mjs`（困難反制、核能總攻排序、標準海空遭遇戰、總攻優先防禦塔、基地受襲派工建塔、資源短缺提高拓荒者目標、群島灘頭）5 過／2 敗，兩敗皆經 `git stash` 還原乾淨 HEAD 重跑確認為**基線即敗**：核能總攻排序項（容易在 1799.9 秒 `aiShouldAssault` 回傳 true，測試預期 false；`aiShouldAssault` 現行設計註解明言核能研究與常規總攻並行、不另等十分鐘，測試預期的 +600 核能延遲與現行設計矛盾，屬測試過時）；群島灘頭項（標準對局中敵方主城在 840 秒前受損 1232／1320 HP，複製探測定向為 2 艘戰艦在 384 秒起以 44 傷害砲擊沿岸主城，即海軍出擊 360 秒後門檻的既有行為，與本項改動無關）。完整 `tests/v2.test.mjs` 未跑（套件過重，先前紀錄 850 秒未跑完；HEAD 基線即有 36 項失敗）。
- **已知限制（未修）**：(1) 海軍出擊需 3 艘戰鬥艦才成軍攻擊，900 秒閒置對手對局中困難 AI 從未湊滿 3 艘（戰艦訓練會被同回合先跑的陸軍分支佔滿人口額度，屬經濟／人口優先順序問題，非 v1.763 門檻問題；240 秒門檻本身有效但實際海攻時機取決於造艦，長局平衡 B 組可再看）。(2) 計畫「拓荒者目標增加 1 名」與程式困難 +3 的文字落差（見上）。(3) A-13／A-14 留下的銳角交叉殘留與平行牆線 46 歧義未修。另 `tests/art-assets.test.mjs` 既有漂移（`PROCEDURAL_BUILDING_ART` 已不在清冊匯出之列）與本項無關，未動；群島一般 AI 對局建成核電廠與機甲工坊測試的工作樹迴歸（源頭疑在 A-3 或 A-4），本項未動 A-3／A-4 的邏輯，迴歸留待後續專門二分追查。
- 仍未驗證：真實瀏覽器遊玩（玩家實際看到困難 AI 更快擴張進攻、偵察機巡邏、受襲據點快速補塔、手機版面）、長局與多人中的困難 AI 擴張進攻節奏；統一驗證與發布待全部開發收尾後再做。

## 2026-12-26 困難 AI 克制兵種擴張（v1.810，開發中，未發布、未統一驗證）

- 實作計畫 v1.767（盤點 A-19），本地工作樹，未推送、未部署。以下只針對本項，不含其他功能、平衡與美術；未動 23 項（v1.784）的斷線狀態機、22 項（v1.786）的大廳流程、26 項（v1.787）的停戰邏輯、20 項（v1.788）的航母編隊、21 項（v1.789）的船艦轉向、24 項（v1.790）的公開戰績判斷、25 項（v1.791）的開局流程與素材排程，也未動 v1.792 轟炸機拆除的返航整補幾何、v1.793 攻／防／巡邏的命令狀態邏輯、v1.794 的返航整補鏈、v1.795 的待命盤旋、v1.796／v1.797 的 B-2 倒數返航／撤離、v1.798 的 B-2 常規拆除分支與拆除爆破淨空、v1.799 的核電廠共用引爆結算、v1.800 的拆除點選判定、v1.801 的返修點選判定、v1.802 的牆線段數共用算法、v1.803 的牆線預覽城門美術共用備援、v1.804 的牆線轉角接線與渲染一步直連、v1.805 的牆角渲染與碰撞共用連接軸、v1.806 的巨神兵全身選取、v1.807 的巨神兵核爆脫困、v1.808 的神父治療流程、v1.809 的困難 AI 守軍配置（守軍分派與神父排除不動）。
- **盤點結果（探測實測定位，非猜測；探測腳本在工作樹外 `~/workspace/probes-a19/`）**：v1.767 的數值（反制比例 1.7、上限 7、防空上限 8）已在基線程式內，但行為未收斂——**舊的 `score>.6` 門檻（score=counterValue-count×0.7）會在需求目標之前先截斷擴編**：10 名遠處可見騎兵只補 3 名步兵（目標 5）、6 名步兵只補 3 名弓兵（目標 4）、3 名遠處騎兵只補 1 名步兵（目標 2）、2 名遠處騎兵完全不補（目標 1），1.7 比例與 7 名上限只在特大威脅（CV≳4.5，如 20 名騎兵補滿 7 名）或騎兵近襲（主城 520 內繞道補至上限 7）時才生效。已通的部分：8 架轟炸機防空車補滿 8 輛（標準對照 4 輛）、無兵營不訓練不報錯、零資源不產生免費單位、巨神兵威脅無任何反制生產（COUNTERS 表無任何兵種克制巨神兵）、多威脅優先補最高分反制。另有兩處假警報：初版探測全數為 0 是人口上限（基礎 20）被預生成單位堵住，補民居抬高上限後即正常；800 外威脅初版為 0 是超出主城 380 視野、根本不可見，補前方觀察機後才測到門檻效應。
- **修復（只動 `src/v2/sim.ts` 的 aiTurn 反制分支兩處）**：擴編與否改為只看「有沒有克制關係」（`counterValue>0`，choice 物件新增該欄位），再由 `target`（需求比例×上限）決定補到幾名；`score` 仍留作反制兵種排序依據。`count<target` 上限、生產者檢查與資源檢查皆不變，無克制關係的威脅（如巨神兵）仍不生產。
- **測試**：新增 `tests/hard-ai-counter.test.mjs` 13 項全過（遠處 10 騎兵補步兵至 5、6 步兵補弓兵至 4、遠處 3 騎兵至 2、遠處 2 騎兵至 1、20 騎兵至上限 7、8 轟炸機防空車至 8、標準防空 4、標準 10 騎兵至 3、容易 10 騎兵至 2、多威脅先補弓兵至 4、無兵營不訓練、零資源不免費、巨神兵不生產）。探測複驗：P1b 3→5、P12 1→2、P5b 0→1、P3／P9 3→4，其餘探測結果不變。相關 13 檔共 92 項全過；`npm run build` 通過。過濾 `tests/v2.test.mjs`（AI｜困難｜反制｜防空｜騎兵）6.5 分鐘零輸出已砍掉（pattern 命中太多長局 AI 矩陣測試，與 v1.809 相同經驗）；完整 `tests/v2.test.mjs` 未跑（套件過重，先前紀錄 850 秒未跑完；HEAD 基線即有 36 項失敗）。
- **已知限制（未修）**：(1) 單一敵方拓荒者可見時，弓兵克制值 0.15>0 會補 1 名弓兵——依計畫目標公式（下限 1 名）屬合理反應，未另設小威脅豁免。(2) `tests/art-assets.test.mjs` 既有漂移（`PROCEDURAL_BUILDING_ART` 已不在清冊匯出之列）與本項無關，未動。群島一般 AI 對局建成核電廠與機甲工坊測試的工作樹迴歸（源頭疑在 A-3 或 A-4），本項未動 A-3／A-4 的邏輯，迴歸留待後續專門二分追查。
- 仍未驗證：真實瀏覽器遊玩（玩家實際看到困難 AI 依敵軍組成補反制兵、手機版面）、長局與多人中的困難 AI 克制擴張（多威脅同時來襲的編成比例、可反制窗口、多次遭襲後補充）；統一驗證與發布待全部開發收尾後再做。

## 2026-12-26 困難 AI 守軍配置（v1.809，開發中，未發布、未統一驗證）

- 實作計畫 v1.777（盤點 A-18），本地工作樹，未推送、未部署。以下只針對本項，不含其他功能、平衡與美術；未動 23 項（v1.784）的斷線狀態機、22 項（v1.786）的大廳流程、26 項（v1.787）的停戰邏輯、20 項（v1.788）的航母編隊、21 項（v1.789）的船艦轉向、24 項（v1.790）的公開戰績判斷、25 項（v1.791）的開局流程與素材排程，也未動 v1.792 轟炸機拆除的返航整補幾何、v1.793 攻／防／巡邏的命令狀態邏輯（守軍出擊與返點規則不變）、v1.794 的返航整補鏈、v1.795 的待命盤旋、v1.796／v1.797 的 B-2 倒數返航／撤離、v1.798 的 B-2 常規拆除分支與拆除爆破淨空、v1.799 的核電廠共用引爆結算、v1.800 的拆除點選判定、v1.801 的返修點選判定、v1.802 的牆線段數共用算法、v1.803 的牆線預覽城門美術共用備援、v1.804 的牆線轉角接線與渲染一步直連、v1.805 的牆角渲染與碰撞共用連接軸、v1.806 的巨神兵全身選取、v1.807 的巨神兵核爆脫困、v1.808 的神父治療流程（神父治療本體不動，只修 AI 不得編神父入伍）。
- **盤點結果（探測實測定位，非猜測；探測腳本在工作樹外 `~/workspace/probes-a18/`）**：v1.777 的陸域分派公式本體已在程式內且通：重型威脅 10 名守軍分 9:1（巨神兵 9、步兵 1，標準對照 4:3 且上限 7）、多點威脅主城與礦坑各 4 名、近處威脅 4 名、遠處 0 名、騎兵威脅 5 名多於步兵威脅 3 名。殘留兩處未收斂：(1) **神父被編入守軍／出擊部隊**——`defenseUnits`、`landStrikeUnits` 與 aiTurn 套用迴圈皆未排除神父；神父接守軍令後下個 tick 即因 `targetId` 被覆寫、找不到教堂而被治療流程整個刪掉，傷兵治療中斷（實測 5 秒後神父消失、傷兵停在 30 HP）；無威脅時神父也被下出擊令（`targetId` 指向敵方主城）。AI 會建教堂（傷兵 ≥3 或重傷時）、教堂會派神父，故實局會反覆發生。(2) **空中威脅沒有守軍分派**——`threatSites` 只收陸域敵人，防空砲車永遠分不到轟炸機，只能靠每 4 tick 自動接敵；海上威脅同樣無陸軍守軍分派（另走海軍路徑，正確，保留）。另有兩處假警報：防空砲車 t=14 後「凍住」是探測讀到已陣亡單位的舊參照——砲車在 t=15.2 秒被轟炸機炸死（HP -33），守點其實每秒都在更新；B-2 排除在威脅外是刻意設計（另走核警報攔截路徑）。
- **修復（只動 `src/v2/sim.ts` 的 aiTurn 守軍分派四處）**：(1) `defenseUnits`、`landStrikeUnits` 與套用迴圈皆排除 `type==='priest'` 與 `healer`，神父的行動只由教堂治療流程驅動；(2) `threatSites` 納入空域威脅（B-2 除外），只在武器射程可及據點時才算威脅（射程＋150，下限 260，與 `nearbyDefenseThreat` 的空域半徑一致；500 外的轟炸機不拉砲車）；(3) 每名守軍只分派打得到的威脅（`canAttackUnit` 過濾，步兵／弓兵不追轟炸機）；(4) 空中威脅不設守點、防空砲車自由追擊。守點兩種做法皆實測否決：守點跟威脅跑（砲車時速 52 追不上時速 128 的轟炸機，20 秒才打死一架、主城多掉 83 HP）、守點錨在據點（轟炸機以 241 半徑繞主城、大多時間在 205 射程外，60 秒才打死、主城剩 38 HP）；自由追擊與基線自動接敵相同走法，雙轟炸機時分火更均勻（t=10 兩機 61／13，基線 61／205），終局主城傷害相同。
- **測試**：新增 `tests/hard-ai-garrison.test.mjs` 10 項全過（重型 9:1、標準輪流對照、多點分據點、反制分派、神父不受守軍令且存活續治、神父不受出擊令、對空只派砲車自由追擊且不設守點、遠處空威脅不拉砲車、海上威脅不拉陸軍、空襲實戰 60 秒內擊落且主城存活）。相關 26 檔共 210 項全過；`npm run build` 通過。過濾 `tests/v2.test.mjs`（困難｜AI｜防空｜守軍｜garrison｜hard）8.5 分鐘未跑完已砍掉（pattern 命中太多長局 AI 矩陣測試）；完整 `tests/v2.test.mjs` 未跑（套件過重，先前紀錄 850 秒未跑完；HEAD 基線即有 36 項失敗）。
- **已知限制（未修）**：(1) 海上威脅仍不分派陸軍守軍——陸軍打船艦只能靠火砲，海軍艦隊路徑另有分派，本輪不擴大。(2) 單轟炸機空襲的擊殺秒數與主城傷害在不同進攻幾何下雙向波動（幾何一：B 方案 20 秒擊殺、基線 10 秒，主城同為 1034；幾何二：B 方案 5 秒內擊殺、基線 10 秒，主城 1034 比 1117），屬轟炸機繞圈相位雜訊，非系統性劣化；雙轟炸機分火為系統性收益。(3) `tests/art-assets.test.mjs` 既有漂移（`PROCEDURAL_BUILDING_ART` 已不在清冊匯出之列）與本項無關，未動。群島一般 AI 對局建成核電廠與機甲工坊測試的工作樹迴歸（源頭疑在 A-3 或 A-4），本項未動 A-3／A-4 的邏輯，迴歸留待後續專門二分追查。
- 仍未驗證：真實瀏覽器遊玩（玩家實際看到困難 AI 守軍迎擊重型／多點／空襲威脅、手機版面）、長局與多人中的困難 AI 守軍（多次遭襲、守軍陣亡後補充、停戰期間守軍行為）；統一驗證與發布待全部開發收尾後再做。

## 2026-12-26 神父單位治療流程（v1.808，開發中，未發布、未統一驗證）

- 實作計畫 v1.755（盤點 A-17），本地工作樹，未推送、未部署。以下只針對本項，不含其他功能、平衡與美術；未動 23 項（v1.784）的斷線狀態機、22 項（v1.786）的大廳流程、26 項（v1.787）的停戰邏輯、20 項（v1.788）的航母編隊、21 項（v1.789）的船艦轉向、24 項（v1.790）的公開戰績判斷、25 項（v1.791）的開局流程與素材排程，也未動 v1.792 轟炸機拆除的返航整補幾何、v1.793 攻／防／巡邏的命令狀態邏輯（教堂內治療的單位不外出迎敵不受影響）、v1.794 的返航整補鏈、v1.795 的待命盤旋、v1.796／v1.797 的 B-2 倒數返航／撤離、v1.798 的 B-2 常規拆除分支與拆除爆破淨空、v1.799 的核電廠共用引爆結算、v1.800 的拆除點選判定、v1.801 的返修點選判定、v1.802 的牆線段數共用算法、v1.803 的牆線預覽城門美術共用備援、v1.804 的牆線轉角接線與渲染一步直連、v1.805 的牆角渲染與碰撞共用連接軸、v1.806 的巨神兵全身選取、v1.807 的巨神兵核爆脫困。
- **盤點結果（探測實測定位，非猜測；探測腳本在工作樹外 `~/workspace/probes-a17/`）**：神父派發與治療本體已在程式內（教堂 230 內最近傷兵派一名神父、22／秒治療、治滿／傷兵死亡／教堂被毀即撤回、神父被殺教堂重派、兩名傷兵依序受治、受傷拓荒者可治、敵方傷兵與施工中教堂不派神父、傷兵走進 230 內才派神父，皆通）。殘留兩處未收斂，皆會佔住教堂唯一的神父名額：(1) **空軍傷兵**——受傷轟炸機在教堂旁待命盤旋時，神父追著永遠追不上的盤旋航線跑，30 秒零治療，教堂旁另一名受傷步兵 30 秒無人治療；(2) **焦土內傷兵**——神父停在焦土邊緣 30 秒零進展（焦土不扣血，傷兵不會自行死亡解套），教堂同樣被佔住，教堂旁另一名受傷步兵 30 秒無人治療。另有兩處假警報：近岸船艦受治是探測幾何錯誤——`isLandAt('lowland',1000,1500)` 為真，船艦實際停在陸上沙洲，並非神父涉水治船；群島地圖 230 內不存在跨水域陸地對，故跨水域卡住在實戰中無法發生。另發現 v1.755 遺留的過時測試：`tests/v2.test.mjs` 的教堂測試仍找 `unit.healer`，但獨立 `priest` 單位從不設此旗標，該測試在乾淨基線亦失敗。
- **修復（只動 `src/v2/sim.ts` 教堂派發與神父分支兩處，條件兩邊一致）**：派發與治療中皆以同一條件驗證傷兵——陸域（`UNIT[type].domain==='land'`，空軍排除，船艦不列入神父治療）、未登船、未進防空洞、不在焦土、仍在教堂 230 內；任一失效即撤回神父，教堂下一 tick 可為下一個有效傷兵重派。巨神兵為陸域且實測可治（20 秒由 1436 治至 1892），不受影響；受傷拓荒者亦為陸域，可治。
- **測試**：新增 `tests/priest-healing.test.mjs` 12 項全過（步兵治滿撤回、轟炸機不派神父且步兵照常受治、焦土傷兵不派神父且步兵照常受治、傷兵調離教堂範圍後改治留下者、登船／進防空洞／落入焦土皆撤回、巨神兵可治、傷兵死亡或教堂被毀撤回、神父被殺重派治完、舊格式 worker+healer 相容仍能治、拓荒者可治）；另修 `tests/v2.test.mjs` 教堂測試以 `type==='priest'` 找神父，該測試由基線失敗變為通過。探測複驗：轟炸機與焦土傷兵皆不再派神父，教堂旁步兵皆治滿。相關 27 檔共 221 項全過；過濾 `tests/v2.test.mjs`（牧師｜教堂｜神父｜priest｜heal｜治療）1 項通過；`npm run build` 通過。完整 `tests/v2.test.mjs` 未跑（套件過重，先前紀錄 850 秒未跑完；HEAD 基線即有 36 項失敗）。
- **已知限制（未修）**：(1) 治療目標取教堂最近者，而非傷勢最重者——現行設計，神父治滿一名後教堂會為下一名重派。(2) 兩座教堂可能各派一名神父治同一名傷兵（44／秒），治滿後兩名皆撤回，未造成卡住，本輪不另排。(3) `tests/art-assets.test.mjs` 既有漂移（`PROCEDURAL_BUILDING_ART` 已不在清冊匯出之列）與本項無關，未動。群島一般 AI 對局建成核電廠與機甲工坊測試的工作樹迴歸（源頭疑在 A-3 或 A-4），本項未動 A-3／A-4 的邏輯，迴歸留待後續專門二分追查。
- 仍未驗證：真實瀏覽器遊玩（玩家實際看到教堂派神父走向傷兵、治療特效與撤回、手機版面）、長局與多人中的神父治療（多次派發、治療途中停戰開始、治療途中教堂被毀）；統一驗證與發布待全部開發收尾後再做。

## 2026-12-26 巨神兵核爆後脫困（v1.807，開發中，未發布、未統一驗證）

- 實作計畫 v1.756（盤點 A-16），本地工作樹，未推送、未部署。以下只針對本項，不含其他功能、平衡與美術；未動 23 項（v1.784）的斷線狀態機、22 項（v1.786）的大廳流程、26 項（v1.787）的停戰邏輯、20 項（v1.788）的航母編隊、21 項（v1.789）的船艦轉向、24 項（v1.790）的公開戰績判斷、25 項（v1.791）的開局流程與素材排程，也未動 v1.792 轟炸機拆除的返航整補幾何、v1.793 攻／防／巡邏的命令狀態邏輯、v1.794 的返航整補鏈、v1.795 的待命盤旋、v1.796／v1.797 的 B-2 倒數返航／撤離、v1.798 的 B-2 常規拆除分支與拆除爆破淨空、v1.799 的核電廠共用引爆結算、v1.800 的拆除點選判定、v1.801 的返修點選判定、v1.802 的牆線段數共用算法、v1.803 的牆線預覽城門美術共用備援、v1.804 的牆線轉角接線與渲染一步直連、v1.805 的牆角渲染與碰撞共用連接軸、v1.806 的巨神兵全身選取。A-15 留下的敵方巨神兵攻擊指定只認腳底小圓是獨立問題，本項不動。
- **盤點結果（探測實測定位，非猜測；探測腳本在工作樹外 `~/workspace/probes-a16/`）**：v1.756 的逃生邏輯本體已在程式內（`explodeNuclear` 受害者分支：存活且在焦土內的巨神兵拿逃生目標、清目標／拆除旗標／守點／路線），一般幾何全部通：焦土深處（爆心 50 處）4.75 秒走出焦土、焦土邊緣內側（140 處）0.45 秒、焦土外（200 處）不觸發；攻擊／拆除／守衛命令中遇爆皆清除舊命令並脫困（守衛脫困後不回守點）；8 座兵營環繞與 10 段城牆環繞皆 7.1 秒穿出；海峽淺水涉水脫困、地圖邊緣脫困、AI 巨神兵脫困（AI 未覆蓋逃生令，脫困後繼續接 AI 命令）皆通。殘留一處未收斂：**雙爆重定向**——第一次核爆的逃生目標（東側 1814,1000）被第二次核爆的新焦土蓋住時，巨神兵走到新焦土邊緣就停住，300 秒零進展、也不自動接敵（`u.target` 分支先於自動接敵，目標永遠到不了）。另有兩處假警報：地圖邊緣與群島小島初版皆零位移，追查確認是探測幾何錯誤——爆心炸掉敵方主城、對局終局使 `update()` 停止處理；遠離主城重跑後地圖邊緣 6.85 秒脫困。
- **修復（`src/v2/sim.ts`，`explodeNuclear` 內）**：(1) 逃生候選抽成共用 `giantMechEscapePoint(victim, blast)`（原受害者分支邏輯原文搬入，選擇不變）；(2) 連鎖爆全部跑完後重驗一次：移動目標已落入焦土的巨神兵，以蓋住目標的焦土為準重算逃生點，無路時清掉目標、留在焦土外待命與自動接敵；(3) 候選點加「可達」條件——去路方向不得朝向任何身處焦土的爆心（夾角 ≥90°，否則直線去路先深入焦土、第一步即被 `move()` 的穿透遞減規則擋下，A* 首路點又略偏、每 tick 建路刪路零位移；初版重定向正犯此錯，改走正南後才通），直線去路不得切進別處焦土（`segmentDistance`）。兩條件只剔除本來就走不到的候選點，順向逃生的選擇不變。
- **測試**：新增 `tests/giant-mech-escape.test.mjs` 14 項全過（焦土深處／邊緣／焦土外對照、攻擊／拆除／守衛命令中遇爆、建築環繞、城牆環繞、涉水、地圖邊緣、雙爆重定向迴歸、存活建築環繞物理極限對照、checkpoint 還原、重播）。相關 25 檔共 208 項全過；過濾 `tests/v2.test.mjs`（巨神｜核爆｜焦土）8 項全過；`npm run build` 通過。完整 `tests/v2.test.mjs` 未跑（套件過重，先前紀錄 850 秒未跑完；HEAD 基線即有 36 項失敗）。
- **已知限制（未修）**：(1) 完整建築環繞是物理極限——8 座存活兵營（間隙約 22，機身碰撞半徑 40）圍住巨神兵時，逃生目標正確下達但無路可走；對照組證明無核爆時手動移動令同樣穿不出，非逃生邏輯問題。(2) `tests/art-assets.test.mjs` 既有漂移（`PROCEDURAL_BUILDING_ART` 已不在清冊匯出之列）與本項無關，未動。群島一般 AI 對局建成核電廠與機甲工坊測試的工作樹迴歸（源頭疑在 A-3 或 A-4），本項未動 A-3／A-4 的邏輯，迴歸留待後續專門二分追查。
- 仍未驗證：真實瀏覽器遊玩（玩家實際看到巨神兵核爆後自行撤出焦土、雙爆後的重定向、手機版面）、長局與多人中的核爆脫困（多次核爆、脫困途中工坊被毀、脫困途中停戰開始）；統一驗證與發布待全部開發收尾後再做。

## 2026-12-26 巨神兵觸摸全身選取（v1.806，開發中，未發布、未統一驗證）

- 實作計畫 v1.778（盤點 A-15），本地工作樹，未推送、未部署。以下只針對本項，不含其他功能、平衡與美術；未動 23 項（v1.784）的斷線狀態機、22 項（v1.786）的大廳流程、26 項（v1.787）的停戰邏輯、20 項（v1.788）的航母編隊、21 項（v1.789）的船艦轉向、24 項（v1.790）的公開戰績判斷、25 項（v1.791）的開局流程與素材排程，也未動 v1.792 轟炸機拆除的返航整補幾何、v1.793 攻／防／巡邏的命令狀態邏輯、v1.794 的返航整補鏈、v1.795 的待命盤旋、v1.796／v1.797 的 B-2 倒數返航／撤離、v1.798 的 B-2 常規拆除分支與拆除爆破淨空、v1.799 的核電廠共用引爆結算、v1.800 的拆除點選判定、v1.801 的返修點選判定、v1.802 的牆線段數共用算法、v1.803 的牆線預覽城門美術共用備援、v1.804 的牆線轉角接線與渲染一步直連、v1.805 的牆角渲染與碰撞共用連接軸。
- **盤點結果（探測實測定位，非猜測；探測腳本在工作樹外 `~/workspace/probes-a15/`，選取以 `RTSGame` 的 `select`／`selectableUnitAt`／`selectRect`／`selectSameTypeVisible` 實測，圖像以 `render.ts clean()` 同一去背規則量測 `nanhai-giant-mech-animations-v5.webp` 與 `nanhai-giant-mech-walk-v3.webp` 各 16 格）**：計畫 v1.778 描述的修復——模擬選取區涵蓋完整機身、觸控沿用共用 `selectableUnitAt`——已在基線程式內（`git log -S selectableUnitAt` 僅見基線提交 3b478b4），本輪盤點確認全部選取路徑皆通，無需生產程式改動。頭 (0,-165)、胸 (0,-100)、左右臂 (±80,-100)、武器 (90,-60)、腳底 (0,0)、矩形頂緣 (0,-205) 點選皆選中；矩形外 (0,-215)、(110,-100)、(0,45) 皆拒絕；重疊時胸口點選選巨神兵、腳底點選選後生的步兵（遮擋排序與渲染上層一致）；只框頭部的框選可選中；雙擊同兵種時身體在畫面內、中心在畫面外仍全選（中心在畫面外的機身矩形右緣 1608 在視野左緣 1600 內）；敵方巨神兵軀幹點選不選中。素材量測：各姿態可見像素世界座標為 x [-92,+95]、y [-172,+15]（r=48 繪製框 192×192、頂部 -172.8），選取矩形（左右 108、向上 210、向下 38）全數蓋住且留邊；攻擊姿態縮放最大 1.07 時頂部 -184.9 仍在矩形內。點選座標經 `renderer.toWorld` 純仿射轉換進 sim，判定在世界單位下進行、與縮放無關，故無縮放專屬缺口。
- **測試**：新增 `tests/giant-mech-select.test.mjs` 7 項全過（全身各部位點選、矩形外拒絕、共用命中解析、重疊遮擋排序、只框頭部框選、雙擊同兵種身體在畫面內中心在畫面外、敵方軀幹不選中）。相關 8 檔（giant-mech-select、combat-orders、repair-pick、demolish-pick、wall-corner、wall-axes、wall-line-preview、wall-gate-preview）共 69 項全過；過濾 `tests/v2.test.mjs`（巨神）3 項全過；`npm run build` 通過。完整 `tests/v2.test.mjs` 未跑（套件過重，先前紀錄 850 秒未跑完；HEAD 基線即有 36 項失敗）。**生產程式零改動**：`src/v2/sim.ts`、`src/v2/main.ts`、`src/v2/render.ts` 皆未碰。
- **已知限制與後續收斂點（未修）**：(1) 敵方巨神兵攻擊指定仍只認腳底小圓——`command()` 的敵方單位目標拾取為 `D<28`，點敵方巨神兵胸部（-150）會下成移動令（目標點 1500,850、targetId 為空），點腳底才會鎖定攻擊；attack-move 則因自動接敵可自行修正。此為攻擊指定路徑，與本項的選取命中解析不同，且計畫明言滑鼠選取規則不變、巨神兵攻擊邏輯不動，故本輪不擴大範圍，列為後續收斂點。(2) 涉水姿態誤選——涉水時圖像只畫 62% 高度（可見頂部約 -119），選取矩形仍到 -210，點水面上方空白處仍會選中，屬寬鬆命中，未修。(3) 攻擊突進瞬間前緣——攻擊姿態末段突進位移最大約 16.3，武器前緣最遠約 118，略出矩形 108，僅在出拳峰值瞬間可能點不到拳尖，未修。(4) `tests/art-assets.test.mjs` 既有漂移（`PROCEDURAL_BUILDING_ART` 已不在清冊匯出之列）與本項無關，未動。群島一般 AI 對局建成核電廠與機甲工坊測試的工作樹迴歸（源頭疑在 A-3 或 A-4），本項未動 A-3／A-4 的邏輯，迴歸留待後續專門二分追查。
- 仍未驗證：真實瀏覽器遊玩（玩家實際觸控／滑鼠點巨神兵頭／軀幹／武器、重疊單位、雙擊同兵種、不同縮放、手機版面）、長局與多人中的巨神兵選取；統一驗證與發布待全部開發收尾後再做。

## 2026-12-26 牆角渲染與碰撞使用相同連接軸（v1.805，開發中，未發布、未統一驗證）

- 實作計畫 v1.766（盤點 A-14），本地工作樹，未推送、未部署。以下只針對本項，不含其他功能、平衡與美術；未動 23 項（v1.784）的斷線狀態機、22 項（v1.786）的大廳流程、26 項（v1.787）的停戰邏輯、20 項（v1.788）的航母編隊、21 項（v1.789）的船艦轉向、24 項（v1.790）的公開戰績判斷、25 項（v1.791）的開局流程與素材排程，也未動 v1.792 轟炸機拆除的返航整補幾何、v1.793 攻／防／巡邏的命令狀態邏輯、v1.794 的返航整補鏈、v1.795 的待命盤旋、v1.796／v1.797 的 B-2 倒數返航／撤離、v1.798 的 B-2 常規拆除分支與拆除爆破淨空、v1.799 的核電廠共用引爆結算、v1.800 的拆除點選判定、v1.801 的返修點選判定、v1.802 的牆線段數共用算法、v1.803 的牆線預覽城門美術共用備援、v1.804 的牆線轉角接線與渲染一步直連。A-13 留下的銳角交叉殘留（兩線小於約 57° 相交時交會點兩側各留一段空缺）是獨立問題，本項不改重疊門檻。
- **盤點結果（探測實測定位，非猜測；探測腳本在工作樹外 `~/workspace/probes-a14/`，落點以 `RTSGame`＋`runBuildAt` 同一迴圈實測，渲染以錄製式假 canvas 直接呼叫 `building()`，碰撞以 `structureAxes`／`structureDistance` 實測）**：A-13 只收斂了渲染側（一步直連），模擬 `structureAxes` 仍取 90 內所有鄰段，兩側在對角鄰段處看法不同，共 12 處分歧。(1) 軸向分歧——L 轉角鄰段 (914,800) sim 軸 [0°,45°]、渲染 [0°]，南首段 (960,846) sim [45°,90°]、渲染 [90°]；T 分叉西鄰段 (684,800) sim [0°,45°]、東鄰段 (776,800) sim [0°,135°]、南首段 (730,846) sim [45°,90°,135°]，渲染皆單向；十字交會北段 (730,754) sim [135°,90°,45°]、西鄰段 (684,800) sim [0°,135°,45°]，渲染皆單向；斜線（-30°，浮點進位致步數多一格、接點跳段，實測間距 82）中段 sim 軸 [-30°]、渲染 [0°]（鄰段 82 在渲染 54 外、卻在模擬 90 內）。根因：轉角相鄰段把另一臂首段（對角約 65 處）當成連接方向，多出一條 45° 幽靈軸。(2) 距離分歧——開口點 (930,830) 距 (914,800) 的 sim 距離 9.9（擋住）、渲染距離 30.0（開口，步兵淨距 24.54）；(944,830) sim 8.2、渲染 30.0；斜線法向外側點 sim 12.9、渲染 30.0；牆身上的點（轉角段南側／東側線上）兩側皆 0.0 擋住，直線對照組皆一致。(3) 城門主軸拉偏——門線首段 (960,856) sim 主軸 78°、渲染 90°（對角牆 (914,800) 距 72.5，在模擬 90 內拉偏雙角平均）。(4) 端到端——步兵由 (900,870) 前往開口點 (930,830)，修復前停在目標約 15.3 外、600 tick 到不了 10 內；修復後 tick 10 抵達、終點距目標 5。直線牆身對照：步兵 (900,860)→(900,740) 始終繞路、距穿越點最近 27.2，修復前後一致。
- **修復**：`src/v2/sim.ts` 新增共用 helper `fortificationDirectNeighbors(buildings, building)`（一步直連鄰段：同隊牆／門、距離 ≤ 兩段半徑較大者×2＋18，牆 54、門 64）與 `fortificationAxes(building, neighbors)`（雙角平均主軸＋去重連接軸，與舊算法同一公式，僅鄰段集合改為一步直連）；`structureAxes` 改用兩者（門仍只取主軸、牆多向取連接軸、否則取主軸），`structureDistance`／`structureNormal`（逐步碰撞與 A* 尋路皆走這兩者）隨之同步；`src/v2/render.ts building()` 牆／門分支改用同一組 helper，只保留可見性過濾（同隊／可見），多向補畫規則不變（牆多向、門單一主要方向）。斜線間距 82 的段落兩側皆視為無一步鄰段、軸向一致回落 0°，落點邏輯不另修。
- **測試**：新增 `tests/wall-axes.test.mjs` 11 項全過（一步直連門檻排除對角二階鄰段、城門門檻 64 含一步 56、排除對角 72.5；L 轉角／T 分叉／十字交會／直線／斜線各段軸向；城門主軸 90°；對角開口點距離 30.0 且牆身仍擋住；端到端步兵 20 秒內走到開口點、直線牆身仍繞路；`fortificationAxes` 主軸與去重規則與舊算法一致；原始碼鎖定渲染與模擬共用 helper）。另更新 `tests/wall-corner.test.mjs` 的原始碼鎖定（一步直連門檻字串已由渲染移入 sim.ts 共用 helper）。探測複驗：12 處分歧全數收斂為 0（L／T／十字／直線／斜線／城門各段軸向一致，開口點 sim 距＝渲染距＝30.0，門主軸 90°，端到端 tick 10 抵達）。相關 23 檔（wall-axes、wall-corner、wall-line-preview、wall-gate-preview、demolish-pick、repair-pick、combat-orders、carrier-wing、ship-turning、bomber-demolish、b2-demolish、nuclear-plant-detonation、ceasefire、authority-ceasefire、public-record、opening、reconnect、signaling、lobby、air-sortie、air-hold-orbit、b2-countdown-return、b2-countdown-egress）共 187 項全過；過濾 `tests/v2.test.mjs`（牆｜城門｜wall｜gate）2 項全過；`npm run build` 通過（中途修了一個型別錯誤：`fortificationAxes` 參數型別曾要求 `type: 'wall'|'gate'`，但該函數不需 `type` 欄位——牆門區分在呼叫端，已拿掉該欄位）。完整 `tests/v2.test.mjs` 未跑（套件過重，先前紀錄 850 秒未跑完；HEAD 基線即有 36 項失敗）。
- **已知限制（未修）**：(1) 銳角交叉殘留（A-13 已列）：兩線以小於約 57° 相交時交會點兩側各留一段空缺，本項不改重疊門檻。(2) 兩條平行牆線相距 46 時，相鄰段會把對岸段當成直連方向而畫出橫向連接（與修復前相同，未擴大；實為歧義幾何，無法僅由距離區分；本輪渲染與碰撞對此看法一致）。(3) 斜線浮點進位（長度 368.00000000000006 致 `wallLineSegments` 步數多一格、接點跳段，段距 82）：屬 A-11 落點邏輯，本輪只保證兩側軸向一致，未修。(4) `tests/art-assets.test.mjs` 既有漂移（`PROCEDURAL_BUILDING_ART` 已不在清冊匯出之列）與本項無關，未動。群島一般 AI 對局建成核電廠與機甲工坊測試的工作樹迴歸（源頭疑在 A-3 或 A-4），本項未動 A-3／A-4 的邏輯，迴歸留待後續專門二分追查。
- 仍未驗證：真實瀏覽器遊玩（玩家實際沿牆角移動、看到牆接上處真的擋住、開口處真的能通過、手機版面）、長局與多人中的牆角碰撞（多人逐段命令、轉角處拆除後重接、船艦靠牆）；統一驗證與發布待全部開發收尾後再做。

## 2026-12-26 牆線轉角／分叉跟連接方向（v1.804，開發中，未發布、未統一驗證）

- 實作計畫 v1.765（盤點 A-13），本地工作樹，未推送、未部署。以下只針對本項，不含其他功能、平衡與美術；未動 23 項（v1.784）的斷線狀態機、22 項（v1.786）的大廳流程、26 項（v1.787）的停戰邏輯、20 項（v1.788）的航母編隊、21 項（v1.789）的船艦轉向、24 項（v1.790）的公開戰績判斷、25 項（v1.791）的開局流程與素材排程，也未動 v1.792 轟炸機拆除的返航整補幾何、v1.793 攻／防／巡邏的命令狀態邏輯、v1.794 的返航整補鏈、v1.795 的待命盤旋、v1.796／v1.797 的 B-2 倒數返航／撤離、v1.798 的 B-2 常規拆除分支與拆除爆破淨空、v1.799 的核電廠共用引爆結算、v1.800 的拆除點選判定、v1.801 的返修點選判定、v1.802 的牆線段數共用算法、v1.803 的牆線預覽城門美術共用備援。A-14 牆角渲染與碰撞用同一連接軸為不同項目，本項不動 sim.ts 的 `structureAxes`／`structureDistance`／`structureNormal`。
- **盤點結果（探測實測定位，非猜測；探測腳本在工作樹外 `~/workspace/probes-a13/`，落點以 `RTSGame`＋`runBuildAt` 同一迴圈實測，渲染以錄製式假 canvas 直接呼叫 `building()`）**：兩處未收斂。(1) 落點——從既有牆段起筆拉新線，首段被重疊規則擋下，舊 `runBuildAt` 直接 `break`，整條線 0 段：L 轉角（起點＝線末段）、T 分叉（起點＝線中段）、30 度銳角轉角、轉角城門線皆 0 段；十字穿過中段亦會在交會處截斷。起點離轉角 45（剛過 44 重疊門檻）才通，是舊的唯一繞路。(2) 渲染——轉角段本身正確（L 轉角 0°＋90°、T 分叉段 0°＋90°、30 度轉角 0°＋30°），但轉角相鄰段把 90 內、對角約 65 處的二階鄰段也當成連接方向：L 轉角鄰段多畫 44.3°、T 分叉首段畫出三向（135.6°／90°／44.3°），牆身斜插進空地；直線對照組只畫一向。根因：`building()` 的 `connectionAngles` 以 90 內所有鄰段取軸，未區分一步直連與對角二階鄰段。
- **修復**：(1) `src/v2/sim.ts` 新增 `fortificationJoined(type,x,y,team)`——段位是否已落在既有己方牆／門上，門檻與 `buildFailureReason` 的重疊判定一致（兩半徑＋8，嚴格小於；牆－牆 44、門－牆 49、門－門 54），敵方牆段或非牆建築不算已銜接；(2) `src/v2/main.ts runBuildAt`：段位已銜接時跳過不扣費、整條線續建到底（`joined++` 後 `continue`），全線皆接點時提示「沿線已有城牆／城門，無需新增牆段」；敵方牆段或非牆建築仍照舊擋下。此舉與多人權威端行為一致（權威端逐段獨立處理 `game.build`，本就無 `break`）。(3) `src/v2/render.ts building()`：牆／門鄰段只取一步直連者（距離 ≤ 兩段半徑較大者×2＋18：牆 54、門 64），一步 46／56 在內、對角二階鄰段 65.1／79.2 在外；`angle`（主要方向）與 `connectionAngles`（多向補畫）皆以過濾後鄰段計算，門仍只畫單一主要方向，施工進度遮罩、選取框與備援已在每向迴圈內、同步跟隨各方向。
- **測試**：新增 `tests/wall-corner.test.mjs` 11 項全過（`fortificationJoined` 門檻邊界 43 真／44 假、門－牆 48 真／49 假且與 `buildFailureReason` 一致、敵方牆段與非牆建築不算已銜接；端到端 L 轉角 6 建＋1 接、T 分叉 6＋1、30 度銳角 6＋1、轉角城門 4＋1、十字穿過 4＋1、線終點落牆上 1＋1、整條線壓既有牆上 0 建＋11 接且零扣費；一步直連門檻數值、原始碼鎖定 `runBuildAt` 接線與渲染門檻）。探測複驗：P1/P2/P5/P6 由 0 段改為 6/6/6/4 建＋1 接；R1/R2/R4/R5/R6 轉角段皆雙向、相鄰段皆單向、城門首段單一 90°、30 度轉角 0°＋30°；P3（45 偏移起筆）與 P7（拆段原位重建）行為不變。相關 23 檔（wall-corner、wall-line-preview、wall-gate-preview、demolish-pick、repair-pick、combat-orders、carrier-wing、ship-turning、bomber-demolish、b2-demolish、nuclear-plant-detonation、ceasefire、authority-ceasefire、public-record、opening、reconnect、signaling、lobby、air-sortie、air-hold-orbit、b2-countdown-return、b2-countdown-egress）共 176 項全過；`tests/authority-reconnect.test.mjs` 在合併跑與單獨重跑時各有一次「等待伺服器封包逾時」（60 秒），第三次單獨重跑 0.7 秒通過——先前各輪亦有相同偶發紀錄，本輪未動權威伺服器或重連邏輯；另以 `git stash` 對照：HEAD 基線下該檔亦失敗（斷言不同，HEAD 權威端無 roundId 邏輯），與本輪無關。過濾 `tests/v2.test.mjs`（牆｜城門｜wall｜gate）2 項全過；`npm run build` 通過。完整 `tests/v2.test.mjs` 未跑（套件過重，先前紀錄 850 秒未跑完；HEAD 基線即有 36 項失敗）。
- **已知限制（未修）**：(1) 銳角交叉（兩線以小於約 57° 相交，如 45° 斜穿）：交會點兩側第一格距最近既有段僅 35.2（＜44 重疊門檻），會被視為已銜接而跳過，斜線在交會處兩側各留一段空缺；90° 十字、T 分叉與銳角轉角（共用端點）不受影響。根治需放寬牆／門交叉處的重疊門檻或改錨定規則，牽動堆疊防護、AI 建牆與 A-14 碰撞幾何，本輪不擴大範圍，列為後續收斂點。(2) 渲染與模擬的連接軸尚未共用同一 helper：本輪只收斂渲染側（一步直連），sim.ts 的 `structureAxes` 仍取 90 內所有鄰段，兩側在對角鄰段處看法不同，留待 A-14（v1.766）同步。(3) 兩條平行牆線相距 46 時，相鄰段會把對岸段當成直連方向而畫出橫向連接（與修復前相同，未擴大；實為歧義幾何，無法僅由距離區分）。(4) `tests/art-assets.test.mjs` 既有漂移（`PROCEDURAL_BUILDING_ART` 已不在清冊匯出之列）與本項無關，未動。群島一般 AI 對局建成核電廠與機甲工坊測試的工作樹迴歸（源頭疑在 A-3 或 A-4），本項不動 A-3／A-4 的邏輯，迴歸留待後續專門二分追查。
- 仍未驗證：真實瀏覽器遊玩（玩家實際從既有牆上起筆拉轉角／分叉、看到接點銜接無缺口、手機版面）、長局與多人中的牆線轉角（多人逐段命令、轉角處拆除後重接）；統一驗證與發布待全部開發收尾後再做。

## 2026-12-26 牆線預覽用正式城門美術（v1.803，開發中，未發布、未統一驗證）

- 實作計畫 v1.764（盤點 A-12），本地工作樹，未推送、未部署。以下只針對本項，不含其他功能、平衡與美術；未動 23 項（v1.784）的斷線狀態機、22 項（v1.786）的大廳流程、26 項（v1.787）的停戰邏輯、20 項（v1.788）的航母編隊、21 項（v1.789）的船艦轉向、24 項（v1.790）的公開戰績判斷、25 項（v1.791）的開局流程與素材排程，也未動 v1.792 轟炸機拆除的返航整補幾何、v1.793 攻／防／巡邏的命令狀態邏輯、v1.794 的返航整補鏈、v1.795 的待命盤旋、v1.796／v1.797 的 B-2 倒數返航／撤離、v1.798 的 B-2 常規拆除分支與拆除爆破淨空、v1.799 的核電廠共用引爆結算、v1.800 的拆除點選判定、v1.801 的返修點選判定、v1.802 的牆線段數共用算法。A-13 牆線轉角／分叉、A-14 牆角渲染與碰撞皆為不同項目，本項不動。
- **盤點結果（探測實測定位，非猜測；探測腳本在工作樹外 `~/workspace/probes-a12/`，錄製式假 canvas 直接呼叫 `ghost()`／`building()`）**：正式素材路徑其實已通——預覽與落成皆以同一 WebP、同一繪製框（牆 r*3×r*1.5、門 r*3.35×r*2.25，錨點 -height*.76）沿拉線角度繪製，城門在線頭／線中／線尾、斜向 45 度皆正確（實測 rotate 皆為 π/4、段位沿對角線以 56 間距步進）；素材量測：牆 WebP 1160×620 近乎滿版、門 WebP 1496×1009，長寬比與繪製框一致，預覽與落成重疊尺度一致（間距 46／56 小於圖寬 54／77.05）。未收斂的是兩處：(1) 素材尚未解碼的低載入速度路徑——預覽備援每段只有一條細方塊（牆 36×14、門 46×14），城門看不出門柱與門板、與牆無法區分；落成備援則是完整手繪牆／門（牆 54×19 牆身＋5 段磚塊＋勢力色帶、門雙柱 14.72×41.4＋門板 28.52×24.84）；(2) 預覽缺少落成渲染的地面陰影橢圓（實測 ellipse 0 次，落成為每段 1 次）。牆／門素材只在背景低優先批次（`prepareBackgroundWorldArtImages`）與拖曳首幀的 `startLazyArt` 才開始載入，故慢速載入下玩家先看到的正是細方塊備援。時代／勢力不影響判定（牆／門為單一 WebP，無時代／勢力變體）。
- **修復（只動 `src/v2/render.ts`）**：新增共用 `wallGateFallback(type, r, stripColor)`（落成備援原文逐字抽出，幾何不變；牆身色帶由呼叫端傳入），`building()` 與 `ghost()` 共用同一備援，兩邊不可能再分叉；`ghost()` 每段先畫與落成同一幾何的地面陰影橢圓（`(0, r*.56, r*2.05, r*.58)`，預覽透明度 .3），備援路徑的無效位置仍以 `source-atop` 染紅（與正式素材路徑同一做法）。正式建造與碰撞規則不變；未改素材載入優先順序（計畫原文接受「素材尚未解碼時保留矩形備援」，本項是把備援本身做對）。
- **測試**：新增 `tests/wall-gate-preview.test.mjs` 7 項全過（預覽與落成共用備援且細方塊已移除、備援含牆身磚塊與門柱門板、預覽陰影與落成同一幾何、備援無效染紅、正式素材繪製框與落成相同、牆／門 WebP 檔頭有效、城門線段距與段數）。探測複驗：城門預覽備援每段改為陰影＋雙柱＋門板、城牆預覽備援改為陰影＋牆身＋5 磚塊＋色帶，與落成逐項呼叫一致；已解碼預覽每段 drawImage 正式門圖（77.05×51.75）＋陰影 5 次；無效位置備援每段 source-atop 染紅；斜向 45 度旋轉與段位正確。相關 8 檔（wall-gate-preview、wall-line-preview、demolish-pick、repair-pick、combat-orders、carrier-wing、ship-turning、art-loader）共 60 項全過；過濾 `tests/v2.test.mjs`（牆｜城門｜wall｜gate）2 項全過；`npm run build` 通過。完整 `tests/v2.test.mjs` 未跑（套件過重，先前紀錄 850 秒未跑完；HEAD 基線即有 36 項失敗）。
- **已知限制（未修）**：`tests/art-assets.test.mjs` 在工作樹（含本輪改動還原後亦同）無法執行——它 import 的 `PROCEDURAL_BUILDING_ART` 已不在 `art-manifest.ts` 匯出之列，是既有測試與清冊漂移，與本項無關，本輪不動。牆 WebP 繪製框長寬比 2.0 略大於素材 1.87（約 7% 橫向拉伸），預覽與落成一致、屬共用美術屬性，留待美術審查。群島一般 AI 對局建成核電廠與機甲工坊測試的工作樹迴歸（源頭疑在 A-3 或 A-4），本項不動 A-3／A-4 的邏輯，迴歸留待後續專門二分追查。
- 仍未驗證：真實瀏覽器遊玩（玩家實際拖曳含城門的牆線、慢速載入下先看到手繪備援再切換正式美術、看到城門位置與朝向、取消與確認後對照、手機版面）、長局與多人中的牆線預覽（轉角／城門拼接屬 A-13／A-14、多人逐段命令）；統一驗證與發布待全部開發收尾後再做。

## 2026-12-26 長城牆建造預覽 64 段上限（v1.802，開發中，未發布、未統一驗證）

- 實作計畫 v1.781（盤點 A-11），本地工作樹，未推送、未部署。以下只針對本項，不含其他功能、平衡與美術；未動 23 項（v1.784）的斷線狀態機、22 項（v1.786）的大廳流程、26 項（v1.787）的停戰邏輯、20 項（v1.788）的航母編隊、21 項（v1.789）的船艦轉向、24 項（v1.790）的公開戰績判斷、25 項（v1.791）的開局流程與素材排程，也未動 v1.792 轟炸機拆除的返航整補幾何、v1.793 攻／防／巡邏的命令狀態邏輯、v1.794 的返航整補鏈、v1.795 的待命盤旋、v1.796／v1.797 的 B-2 倒數返航／撤離、v1.798 的 B-2 常規拆除分支與拆除爆破淨空、v1.799 的核電廠共用引爆結算、v1.800 的拆除點選判定、v1.801 的返修點選判定。A-12 牆線預覽城門美術、A-13 牆線轉角／分叉、A-14 牆角渲染與碰撞皆為不同項目，本項不動。
- **盤點結果（探測實測定位，非猜測；探測腳本在工作樹外 `~/workspace/probes-a11/`）**：正式送出的段數早已不截斷（`main.ts runBuildAt` 按起終點距離與牆／門半徑算完整段數），唯一未收斂處是預覽（`render.ts ghost`）仍寫死 `Math.min(64, ...)`：短牆（200 單位，6 段）與剛好 64 步距（2944 單位，65 段）預覽與實際一致；超過 64 步距即錯位——2945 單位預覽 65 段、實際 66 段，落點最大誤差 45.3；全地圖橫向 3080 預覽 65 段、實際 68 段，誤差 137.9；全地圖對角線 3651 預覽 65 段、實際 81 段牆（城門 67 段），落點最大誤差 730.2。預覽以全長均分 65 段，段距被拉大（對角線約 57，高於拼接間距 46），故預覽段位與實際落點逐段錯開，預覽標示的段數（65）也與實際建成數不符。
- **修復**：新增共用函數 `wallLineSegments(type, length)`（`src/v2/sim.ts`，回傳 `{spacing, steps, segments}`：間距＝半徑×2＋10，步數＝`ceil(長度／間距)`、零長度為 0 步 1 段，無段數上限），預覽（`render.ts ghost`）與實際落點（`main.ts runBuildAt`）改用同一函數，移除預覽的 64 上限與兩處各自算段數的公式，預覽與實際此後不可能再分叉；預覽標示的段數隨之為真實段數。段數只由起終點距離與牆／門半徑決定，地圖邊界限制線長，不需任意截斷。
- **測試**：新增 `tests/wall-line-preview.test.mjs` 7 項全過（短牆段數與段距、剛好 64 步距、超過 64 步距、全地圖對角線牆段完整且相鄰段距 ≤46 無缺口、末段落在終點、全地圖對角線城門段數、零長度只建一段、端到端 66 段長牆實際落點與預覽逐段一致）。修復後探測複驗 6 案例零錯位。相關 6 檔（wall-line-preview、demolish-pick、repair-pick、combat-orders、carrier-wing、ship-turning）共 51 項全過；過濾 `tests/v2.test.mjs`（牆｜城門｜wall｜gate）2 項全過；`npm run build` 通過。完整 `tests/v2.test.mjs` 未跑（套件過重，先前紀錄 850 秒未跑完；HEAD 基線即有 36 項失敗）。
- **已知限制（未修）**：資源不足時長線中途停止（計畫 v1.781 列為待統一驗證）仍待實測——預覽無法預知逐段扣款後的資源餘額，實際落點迴圈遇資源不足即停，本項只保證預覽與「資源充足時的實際落點」一致。群島一般 AI 對局建成核電廠與機甲工坊測試的工作樹迴歸（源頭疑在 A-3 或 A-4），本項不動 A-3／A-4 的邏輯，迴歸留待後續專門二分追查。
- 仍未驗證：真實瀏覽器遊玩（玩家實際拖曳超長牆線、看到預覽段數與落點與建成一致、取消與確認、手機版面）、長局與多人中的長牆建造（資源不足中途停止、轉角／城門拼接、多人逐段命令）；統一驗證與發布待全部開發收尾後再做。

## 2026-12-26 工坊返修命中對齊建築圖像（v1.801，開發中，未發布、未統一驗證）

- 實作計畫 v1.773（盤點 A-10），本地工作樹，未推送、未部署。以下只針對本項，不含其他功能、平衡與美術；未動 23 項（v1.784）的斷線狀態機、22 項（v1.786）的大廳流程、26 項（v1.787）的停戰邏輯、20 項（v1.788）的航母編隊、21 項（v1.789）的船艦轉向、24 項（v1.790）的公開戰績判斷、25 項（v1.791）的開局流程與素材排程，也未動 v1.792 轟炸機拆除的返航整補幾何、v1.793 攻／防／巡邏的命令狀態邏輯、v1.794 的返航整補鏈、v1.795 的待命盤旋、v1.796／v1.797 的 B-2 倒數返航／撤離、v1.798 的 B-2 常規拆除分支與拆除爆破淨空、v1.799 的核電廠共用引爆結算、v1.800 的拆除點選判定。只動 `src/v2/sim.ts` 一檔與新增 `tests/repair-pick.test.mjs`。
- **盤點結果（探測實測定位，非猜測；探測腳本在工作樹外 `~/workspace/probes-a10/`）**：計畫原稱返修「只接受中心半徑 68」，現況已有寬度修復——`buildingCommandPickRadius` 對機甲工坊取 102（寬 180 的一半加 12 邊界），故水平外緣與頂部中央（可見像素距中心 92.8）本來就通；未收斂的是圖像上緣側邊與頂部角落：圖像矩形頂部 130.8（專用圖 512/768、圖集備援取兩者較大者，與 A-9 拆除同一幾何），點 dx+81、dy-65（距中心 103.9）、dx+95、dy-120、dx0、dy-125 三處皆變成一般移動、巨神兵不返修。點擊座標經 `renderer.toWorld` 純仿射轉換進 sim，判定在世界單位下進行、與縮放無關，故無縮放專屬缺口。探測另抓到一處既有返修鏈死鎖（見修復第 2 點）。
- **修復（`src/v2/sim.ts` 三處）**：(1) `buildingDemolishPickRect` 改名 `buildingImagePickRect`（幾何不變），拆除與返修共用同一圖像矩形；新增 `repairPickHit`；返修候選改為「圓內或矩形內」，仍以中心最近者為目標、等距依建築 ID 排序，工坊須完工（`progress>=1`）且有耐久的條件不變。(2) 返修進場門檻改為 `serviceRadius+1`：`move()` 對陸單位以 gap+1 判定抵達，巨神兵步進 1.5／tick 會停在 D=108.00000000000182（浮點誤差使 108 略大於進場半徑 108），每 tick 都判「未到」卻又不移動、永遠不回血；實測中心點選亦同樣卡死，與出發距離奇偶有關（145 出發可修滿、150 出發永遠卡住），故門檻與 `move()` 的抵達判定對齊。此修復亦惠及 AI 自動返修（共用同一分支）。返修速度、完成提示與存檔狀態不變。
- **測試**：新增 `tests/repair-pick.test.mjs` 9 項全過（圖像頂部中央、上緣側邊、上緣角落與近矩形頂部、水平外緣與下緣回歸、圖像範圍外變移動、相鄰重疊選最近者與等距依 ID 排序、施工中工坊不觸發、滿血不觸發、由圖像頂部下令後走回工坊修滿）。相關 11 檔（repair-pick、demolish-pick、bomber-demolish、b2-demolish、combat-orders、carrier-wing、ship-turning、ceasefire、public-record、opening、reconnect）共 87 項全過；`npm run build` 通過。過濾 `tests/v2.test.mjs`（巨神｜工坊｜返修｜維修｜mech）4 項：3 過／1 敗，敗項為已知工作樹迴歸「群島一般 AI 對局建成核電廠與機甲工坊」（本輪未動 A-3／A-4 邏輯，留待後續專門二分追查；該項耗時約 276 秒，與先前紀錄一致）。完整 `tests/v2.test.mjs` 未跑（套件過重，先前紀錄 850 秒未跑完；HEAD 基線即有 36 項失敗）。
- **已知限制（未修）**：圖像透明邊界仍以矩形包住——矩形角落為透明像素，點角落仍會下令（與 A-9 拆除行為相同，未擴大）；返修點選只覆蓋機甲工坊（唯一返修建築），其他建築不適用。群島一般 AI 對局建成核電廠與機甲工坊測試的工作樹迴歸（源頭疑在 A-3 或 A-4），本項不動 A-3／A-4 的邏輯，迴歸留待後續專門二分追查。
- 仍未驗證：真實瀏覽器遊玩（玩家實際點工坊圖像上緣下返修令、看到巨神兵返廠與完成提示、手機版面）、長局與多人中的返修行為（多次返修、返修途中工坊被毀、返修途中停戰開始）；統一驗證與發布待全部開發收尾後再做。

## 2026-12-26 拆除點選對齊建築圖像（v1.800，開發中，未發布、未統一驗證）

- 實作計畫 v1.768（盤點 A-9），本地工作樹，未推送、未部署。以下只針對本項，不含其他功能、平衡與美術；未動 23 項（v1.784）的斷線狀態機、22 項（v1.786）的大廳流程、26 項（v1.787）的停戰邏輯、20 項（v1.788）的航母編隊、21 項（v1.789）的船艦轉向、24 項（v1.790）的公開戰績判斷、25 項（v1.791）的開局流程與素材排程，也未動 v1.792 轟炸機拆除的返航整補幾何、v1.793 攻／防／巡邏的命令狀態邏輯、v1.794 的返航整補鏈、v1.795 的待命盤旋、v1.796／v1.797 的 B-2 倒數返航／撤離、v1.798 的 B-2 常規拆除分支與拆除爆破淨空、v1.799 的核電廠共用引爆結算。只動 `src/v2/sim.ts` 一檔與新增 `tests/demolish-pick.test.mjs`；工坊返修點選（A-10）仍用舊圓形半徑，本項不動。
- **盤點結果（探測實測定位，非猜測；探測腳本在工作樹外 `~/workspace/probes-a9/`）**：v1.768 的寬度修復其實已在程式內（`buildingCommandPickRadius` 按圖像寬度算圓形半徑，機甲工坊 180 寬取 102、礦坑／石礦 130 寬取 77），水平外緣點選已通，但圖像是以建築中心為錨點向上繪製（圖集錨點 0.88、礦坑／石礦／防空洞 0.78），圓形半徑蓋不住圖像頂部。素材去背（複製 `chroma-key.ts` 的品紅邊緣連通去除）後量測：圖像頂部中央可見像素距中心 60–123 單位，各型 7–24% 可見像素落在圓外；sim 層實測 10 種建築的上緣側邊點選全敗、其中 6 種連頂部中央都失敗（礦坑、石礦、教堂、防空洞、鑄造所、農田），主城頂部拒絕與施工中建築頂部點選則正常。點擊座標經 `renderer.toWorld` 純仿射轉換進 sim，判定在世界單位下進行、與縮放無關，故無縮放專屬缺口；城牆／城門圖像繞連接軸旋轉、實測圓形已蓋住其可見像素（最大可見距離 27.5／42.0，小於半徑 39／50.5），無需另修。
- **修復（`src/v2/sim.ts` 兩處）**：新增 `buildingDemolishPickRect`（與 `render.ts` 的 `buildingSprite`／`building` 同一幾何：圖集正方形 `clamp(radius*2.7, 82, 190)`、礦坑／石礦 130、防空洞 112、教堂寬 `clamp(radius*3.2, 112, 156)`、機甲工坊寬 `clamp(radius*3.6, 150, 200)`，錨點 0.88／0.78，皆含 12 單位邊界；機甲工坊與核電廠另取專用圖與圖集備援兩者中較大的矩形，專用圖高寬比取自素材檔教堂 702/768、機甲工坊／核電廠 512/768）與 `demolishPickHit`；拆除分支改為「圓內或矩形內」才列入候選，仍以中心最近者為目標、再拒絕主城，拆除移動、投彈與核電廠結算不變。圓形保留以覆蓋備援多邊形渲染與施工框架的下緣。
- **測試**：新增 `tests/demolish-pick.test.mjs` 8 項全過（圖像頂部中央、上緣側邊、水平外緣回歸、圖像範圍外拒絕、主城圖像頂部拒絕、相鄰水平／垂直重疊區選最近者、施工中建築頂部、核電廠頂部）。相關 19 檔（demolish-pick、bomber-demolish、b2-demolish、nuclear-plant-detonation、combat-orders、ceasefire、authority-ceasefire、carrier-wing、ship-turning、public-record、opening、reconnect、authority-reconnect、signaling、lobby、air-sortie、air-hold-orbit、b2-countdown-return、b2-countdown-egress）共 143 項全過；`npm run build` 通過。過濾 `tests/v2.test.mjs`（拆除）2 項全過。完整 `tests/v2.test.mjs` 未跑（套件過重，先前紀錄 850 秒未跑完；HEAD 基線即有 36 項失敗）。
- **已知限制（未修）**：圖像透明邊界仍以矩形包住——矩形角落為透明像素，點角落仍會下令（與舊圓形行為相同，未擴大）；不同時代圖集的圖像內容略有差異，但矩形取自繪製幾何本身、各時代皆在同一矩形內，時代不影響判定。群島一般 AI 對局建成核電廠與機甲工坊測試的工作樹迴歸（源頭疑在 A-3 或 A-4），本項不動 A-3／A-4 的邏輯，迴歸留待後續專門二分追查。
- 仍未驗證：真實瀏覽器遊玩（玩家實際在拆除模式點各建築圖像外緣、相鄰建築重疊區、不同縮放下的點選、手機版面）、長局與多人中的拆除點選；統一驗證與發布待全部開發收尾後再做。

## 2026-12-26 核電廠共用引爆結算（v1.799，開發中，未發布、未統一驗證）

- 實作計畫 v1.770（盤點 A-8），本地工作樹，未推送、未部署。以下只針對本項，不含其他功能、平衡與美術；未動 23 項（v1.784）的斷線狀態機、22 項（v1.786）的大廳流程、26 項（v1.787）的停戰邏輯、20 項（v1.788）的航母編隊、21 項（v1.789）的船艦轉向、24 項（v1.790）的公開戰績判斷、25 項（v1.791）的開局流程與素材排程，也未動 v1.792 轟炸機拆除的返航整補幾何、v1.793 攻／防／巡邏的命令狀態邏輯、v1.794 的返航整補鏈、v1.795 的待命盤旋、v1.796／v1.797 的 B-2 倒數返航／撤離、v1.798 的 B-2 常規拆除分支與拆除爆破淨空。
- **盤點結果（探測實測定位，非猜測；探測腳本在工作樹外 `~/workspace/probes-plant-detonation/`）**：v1.770 的共用結算程式早已在 `src/v2/sim.ts` 的 `damage()` 落地（完工核電廠耐久歸零時不論拆除或軍隊傷害都呼叫同一 `explodeNuclear`；`progress>=1` 才引爆），本輪九條觸發路徑全部實測通過，無未收斂案例、**本輪零生產程式改動**：(1) 拓荒者拆除完工核電廠 41 秒拆完、引爆一次、留一處焦土、有拆除完成提示；(2) 敵軍摧毀完工核電廠 10.2 秒引爆一次；(3)(4) 施工未完成核電廠（progress 0.5）被拓荒者拆除或敵軍摧毀皆不引爆；(5) 停戰期間拆除傷害凍結、不引爆，停戰結束後恢復拆除並引爆；(6) 兩座完工核電廠相距 200 連鎖兩爆、兩處焦土；三座相距 200 連鎖三爆、三處焦土；(7) 爆心內已裝載 B-2 連鎖引爆第二枚、B-2 死亡、核彈耗損（庫存不另扣）；(8) 爆心內施工未完成核電廠被炸毀但不連鎖；(9) B-2 核倒數引爆摧毀完工核電廠後連鎖第二爆；另驗拆除中完工（progress 0.9＋施工中拓荒者，拆除期間完工）隨後歸零引爆、拆除＋敵軍混傷收尾仍只爆一次。checkpoint 還原保留焦土、續跑雜湊一致；工人拆除引爆局重播可完整重現並驗證雜湊（`replayVerified=true`；探測初版因原局未 drainEvents、重播起始 checkpoint 未含生成建築而誤判為 false，修正探測方法後通過）。`explodeNuclear` 的停戰攔截、焦土／衝擊區快照驗證（`snapshotState` 含 falloutZones／nuclearShockZones）皆已在程式內，無需另改。
- **測試**：新增 `tests/nuclear-plant-detonation.test.mjs` 14 項全過（上列全部路徑，含 checkpoint 與重播）。相關 18 檔（nuclear-plant-detonation、b2-demolish、bomber-demolish、ceasefire、authority-ceasefire、air-sortie、air-hold-orbit、b2-countdown-return、b2-countdown-egress、carrier-wing、ship-turning、public-record、opening、reconnect、authority-reconnect、signaling、lobby、combat-orders）共 135 項全過——合併跑時 authority-reconnect 偶發「等待伺服器封包逾時」（先前各輪亦有相同偶發紀錄，本輪未動權威伺服器或重連邏輯），單獨重跑 0.8 秒通過。`npm run build` 通過。過濾 `tests/v2.test.mjs`（核爆｜引爆｜拆除模式）6 項全過。完整 `tests/v2.test.mjs` 未跑（套件過重，先前紀錄 850 秒未跑完；HEAD 基線即有 36 項失敗）。
- **已知限制（未修）**：群島一般 AI 對局建成核電廠與機甲工坊測試在工作樹失敗，還原 A-5 四組改動仍敗，源頭疑在 A-3 或 A-4，需後續專門二分追查，本項不動 A-3／A-4 邏輯。同處焦土去重（`explodeNuclear` 內 90 單位內不重複留焦土）為既有規則：B-2 核倒數落點即核電廠時連鎖第二爆與第一爆同點，只留一處焦土，事件仍計兩次。
- 仍未驗證：真實瀏覽器遊玩（玩家實際拆除／摧毀核電廠、看到核爆演出與焦土禁區、手機版面）、長局與多人中的核電廠引爆（多次引爆、拆除途中停戰開始、多人 checkpoint 同步）；統一驗證與發布待全部開發收尾後再做。

## 2026-12-26 B-2 拆除改走常規投彈（v1.798，開發中，未發布、未統一驗證）

- 實作計畫 v1.771（盤點 A-7），本地工作樹，未推送、未部署。以下改動只針對本項，不含其他功能、平衡與美術；未動 23 項（v1.784）的斷線狀態機、22 項（v1.786）的大廳流程、26 項（v1.787）的停戰邏輯、20 項（v1.788）的航母編隊、21 項（v1.789）的船艦轉向、24 項（v1.790）的公開戰績判斷、25 項（v1.791）的開局流程與素材排程，也未動 v1.792 轟炸機拆除的返航整補幾何（move gap 8）、v1.793 攻／防／巡邏的命令狀態邏輯、v1.794 的 `airServiceApproachPoint` 進場點選擇與 B-2 補彈盤旋排除、v1.795 的盤旋半徑／相位／開火門與倒數雙重移動修復、v1.796 的 `move()` 焦土原地轉向／掃描脫困與 `steerToward` 掉頭側選擇、v1.797 的撤離軌道偏移與末段進場閘門。只動 `src/v2/sim.ts` 一檔與新增 `tests/b2-demolish.test.mjs`；核倒數、攔截窗口、爆炸落點、核彈裝載／補彈流程與攔截擊落連鎖引爆規則皆不動。
- **盤點缺口（探測實測定位，非猜測；探測腳本在工作樹外 `~/workspace/probes-b2-demolish/`）**：v1.771 的 B-2 常規拆除分支在程式裡已存在（拆除令設 `demolishTarget`、有彈不啟動核倒數、拆除傷害取轟炸機傷害、投射物走 `bomber` 型），一般情況皆通：有彈／無彈 B-2 拆兵營皆 14.3 秒拆完、無倒數、核彈保留；拆除中續航耗盡返航整補後恢復（37.5 秒拆完）；無彈有庫存時整補後補彈一枚再恢復拆除；有彈攻擊敵方建築仍照常核倒數（4.6 秒啟動、引爆）。殘留兩處未收斂：(1) 有彈 B-2 拆除己方核電廠：24.2 秒拆完，但引發**兩次**核爆、留下兩處焦土，B-2 當場炸死（HP -676）、已裝載核彈耗損。根因是兩條既有規則相撞——核電廠依 v1.770 共用規則引爆（致死半徑 260），而拆除盤旋半徑只有轉彎半徑×1.15＝230（實測引爆時距爆心 201–217），B-2 被自己的拆除爆破炸死，載彈被擊落連鎖引爆規則再引爆第二枚；一道拆除令造成兩次核爆、核彈耗損，違反 v1.771「保留已裝載核彈」。(2) 核倒數進行中下拆除令：命令被接受（回傳 true、掛上 `demolishTarget`），但倒數分支每 tick 把 `targetId` 清空、`continue`，拆除令實際無效、己方兵營無傷；且倒數結束後旗標殘留（`demolishTarget=true`、`targetId=null`），擋住無彈 B-2 的返場補彈判斷（該分支要求 `!demolishTarget`）。探測中另抓到一處假警報：引爆後 B-2 停在 (1384,596) 完全不動——追查確認是探測幾何錯誤，核爆把 111 單位外的敵方主城一併炸毀、對局已終局，`update()` 停止處理；換遠離主城的目標重跑，對照組與 P6 皆正常返場整補、裝回核彈。
- **修復（兩處，皆在 `src/v2/sim.ts`）**：(1) 攻擊盤旋加拆除爆破淨空：有彈 B-2 拆除完工核電廠時，盤旋半徑下限取致死半徑＋70（330），仍在射程內（B-2 射程 320＋核電廠半徑一半＝344）照常投彈；實測盤旋穩定後距核電廠 311、引爆時 311 存活、只爆一次、核彈保留。未完工核電廠（不引爆）與無彈 B-2 不套用——前者無爆破風險，後者沿用 v1.792 一般轟炸機既有規則（拆完被炸死是既有規則）。(2) 核倒數中的 B-2 拒收拆除令：`command()` 的拆除分支把倒數中的 B-2 排除在執行者外，發提示「B-2 核打擊倒數中，無法改派拆除任務。」；全數被排除時命令退回（回傳 false），混合選取時其他部隊照常拆除；倒數完成時另清 `demolishTarget`（防禦性，舊存檔殘留旗標亦不致卡住補彈）。
- **測試**：新增 `tests/b2-demolish.test.mjs` 8 項全過（有彈拆兵營、無彈拆兵營、有彈拆核電廠只爆一次且存活保彈、有彈拆除中返航整補、無彈有庫存拆除中返航補彈、倒數中拒收拆除令且引爆後返場補彈、混合選取排除倒數 B-2、有彈攻敵方建築仍核倒數回歸）。相關 16 檔（b2-demolish、bomber-demolish、air-sortie、air-hold-orbit、b2-countdown-return、b2-countdown-egress、ceasefire、authority-ceasefire、carrier-wing、ship-turning、public-record、opening、reconnect、authority-reconnect、signaling、lobby）共 112 項全過；`npm run build` 通過。過濾 `tests/v2.test.mjs`（核｜B-2｜拆除｜demolish｜nuclear｜轟炸）命中過多長局測試、10 分鐘以上零輸出未跑完，已砍掉（與 v1.796／v1.797 相同經驗：廣泛 pattern 會命中長局 AI 測試）；完整 `tests/v2.test.mjs` 未跑（套件過重，先前紀錄 850 秒未跑完；且 HEAD 基線即有 36 項失敗）。
- **已知限制（未修）**：過渡切角殘留——B-2 由直飛轉入拆除盤旋時會短暫切進致死圈（實測 5–10 秒窗口最小 201，盤旋穩定後 311）；滿血核電廠需 24.5 秒拆除，爆破發生時盤旋早已穩定，故本次修復成立；但若核電廠拆除前已被他人拆到約七成以上，B-2 接手後可能在切角窗口內投下致命一彈而被炸死、核彈連鎖引爆——切角是全機型共用的攻擊盤旋入軌特性，改動會波及所有空軍攻擊，本輪不擴大範圍，列為後續收斂點。空軍攻擊盤旋中的重播雜湊在基線即不同步，本輪未修（盤點 A-25 調查項仍待處理）。群島一般 AI 對局建成核電廠與機甲工坊測試的工作樹迴歸（A-5 輪已定位源頭疑在 A-3 或 A-4，還原 A-5 四組改動仍敗），本項不動 A-3／A-4 的邏輯，迴歸留待後續專門二分追查。
- 仍未驗證：真實瀏覽器遊玩（玩家實際用 B-2 拆除己方建築、看到拒收倒數拆除令的提示、拆除核電廠只爆一次、手機版面）、長局與多人中的 B-2 拆除行為（多次拆除、拆除途中機場被毀、拆除途中停戰開始）；統一驗證與發布待全部開發收尾後再做。

## 2026-12-26 B-2 核倒數期間保持撤離飛行（v1.797，開發中，未發布、未統一驗證）

- 實作計畫 v1.772（盤點 A-6），本地工作樹，未推送、未部署。以下改動只針對本項，不含其他功能、平衡與美術；未動 23 項（v1.784）的斷線狀態機、22 項（v1.786）的大廳流程、26 項（v1.787）的停戰邏輯、20 項（v1.788）的航母編隊、21 項（v1.789）的船艦轉向、24 項（v1.790）的公開戰績判斷、25 項（v1.791）的開局流程與素材排程，也未動 v1.792 轟炸機拆除的返航整補幾何（move gap 8）、v1.793 攻／防／巡邏的命令狀態邏輯、v1.794 的 `airServiceApproachPoint` 進場點選擇與 B-2 補彈盤旋排除、v1.795 的盤旋半徑／相位／開火門與倒數雙重移動修復、v1.796 的 `move()` 焦土原地轉向／掃描脫困與 `steerToward` 掉頭側選擇。只動 `src/v2/sim.ts` 一檔與新增 `tests/b2-countdown-egress.test.mjs`；共用邏輯只碰了 A-5 的末 8 秒進場閘門（加西側進場點條件）與 A-4／A-5 的撤離軌道角（新增 `nuclearEgressOrbitAngle` 包裝 `airOrbitAngle`，原函數不動），皆為本項必須，原因見下。倒數、攔截窗口、爆炸落點及核彈狀態不變，爆炸後仍續接返航／待命流程。
- **盤點缺口（探測實測定位，非猜測；探測腳本在工作樹外 `~/workspace/probes-a6/`）**：倒數期間飛行本身是持續的——201 個 tick 總位移約 1535（單倍速應為 ~1540），零位移只有倒數開始那 tick 與引爆當 tick；探測腳本原本把零位移判為 FAIL 是判定太嚴。真正問題在引爆瞬間位置，三案皆為實測：(1) 無機場時 B-2 繞倒數開始位置盤旋，約一圈後引爆時回到近側——r=150 時引爆時距爆心 140、r=250 時 179、r=337（標準攻擊幾何）時 255，皆被自己的核爆炸死（HP -730）；r=450／600 時 356 才存活；且與 B-2 id 奇偶有關（翻轉 id 後 r=250 存活 383、r=337 存活 442），是相位運氣、不是設計保證。(2) 有機場時修復前掃描全數存活，但 A2（id 翻轉）D=300 時飛行路徑距爆心最近僅 11；S7 從遠側接近時路徑最近 45。落點離整補點越近，撤離軌道越切進致死半徑——軌道以整補點為圓心、半徑 230，落點離圓心不到 490 時軌道切進致死半徑 260。(3) 末 8 秒進場分段把 B-2 拉回爆心：只加偏移軌道時，落點在整補點 100 外的 S2／D=100 幾何引爆時距爆心 76／154，當場炸死；密集掃描更找出失敗帶——落點在整補點東側 D=325–375（正常 id）引爆時 165–220 而炸死，另一起點 (400,500) 時 D=400 僅剩 269（險活），且死的相位隨起點翻轉；D≥400 全活、D=300 因進場跳過而活。根因是西側進場點是掉頭分段：B-2 飛到該點再 180° 掉頭東飛整補點，掉頭包絡可達轉彎直徑 400 外，A-5 閘門只查進場點本身距爆心 300 以上不夠。(4) 倒數中段機場被毀（P1）：剩 5 秒時機場被毀，B-2 被炸死，引爆時距爆心 218。追蹤定位：待命中心設在 B-2 當下位置 (415,1050)，圓心距爆心 587、軌道本身近側 357 安全，但 B-2 正好在圓心，相對相位軌道點讓它從圓心向外螺旋、繞出約 400 半徑的大弧切進爆心 194。
- **修復（三組）**：(1) 撤離軌道圓心防爆偏移（`egressCentre`）：圓心沿「落點→圓心」方向外移，使圓心距落點 ≥ 軌道半徑＋致死半徑＋40（=530），整圈軌道距落點 ≥300；偏移圓心箝制在地圖內（[100,寬−100]×[100,高−100]）；`holdWithoutAirfield` 加可選 `centreOverride` 參數，無機場倒數時傳偏移後的待命中心（不改寫 `airHoldPoint`，爆炸後待命行為不變）。逐 tick 由現有位置確定性算出，不新增狀態欄位。D（整補點距落點）≥530 時偏移為 0，行為不變。(2) 末 8 秒進場分段加兩道閘：落點在整補點致死半徑＋40（=300）內時整段倒數留在偏移撤離軌道上（A-5 閘門外層條件）；西側進場點距爆心 ≤ 致死＋轉彎直徑＋40（=700）時擋下進場、留在偏移撤離軌道上——東側點是瞬時航點（B-2 經過即折回整補點），不套此限，A-3 幾何（D=514，東側點距爆心 437）仍照常預對準，35 秒裝彈不受影響。(3) 倒數最後 5 秒的圓內遠側軌道角（新增 `nuclearEgressOrbitAngle`，包裝 `airOrbitAngle`，原函數不動）：圓內時改用遠離爆心側的軌道角（圓心→遠離爆心方向），先飛到遠側再接正常盤旋；已在遠側（圓心角與遠離爆心方向差 <0.6）時交回正常盤旋、繼續飛行——遠側點是固定點，否則 B-2 到了會卡在 `move()` 到達容差內停駐 2.7 秒不動。只在倒數最後 5 秒（`nuclearCountdown ≤ 5`）生效：前段倒數與停戰凍結（倒數凍在 8 秒以上）完全不受影響，正常盤旋相位不被打亂。
- **回歸與收斂（本輪實測抓到，修好才算數）**：(a) 只加偏移軌道（嘗試 1）時 S2 引爆時距爆心由修復前 639 變為 76、D=100 由 587 變為 154，當場炸死——偏移軌道與末 8 秒進場分段互相拉扯：B-2 倒數開始時航向朝落點，掉頭轉向約 3 秒期間先朝爆心飛（最近 62），之後回到偏移軌道；末 8 秒進場分段又把它拉回整補點附近，從不利方向接近進場點、以轉彎半徑 200 繞進場點打轉，引爆時剛好在圓上最接近爆心處。A-5 閘門只檢查進場點本身與直飛線段，未涵蓋繞點打轉的包絡——修法 (2) 的兩道閘即為此而加。(b) 遠側軌道角若全程整圓生效（第一版），S6 停戰凍結 30 秒迴歸：引爆時距爆心 175 而炸死——整圓觸發在 30 秒停戰盤旋中反覆打斷軌道、打亂進場相位；收緊為深圓內（D < 半徑×0.5）後 S6 恢復（548）但 P3 D=350 正常 id 又死回 165——P3 倒數開始時距圓心 218（在正常盤旋的 D 範圍內），D 閾值分不開「剛進倒數、朝爆心飛的螺旋」與「正常盤旋」（實測正常盤旋距圓心最小 153、P3 螺旋最小 102，窗口窄且時機不對：0.5 閾值觸發太晚）。最終改為時間閘門（最後 5 秒才生效）＋整圓，兩者兼得：P1 978、P3 D=350 正常 id 489、S6 548，全數存活。(c) 遠側點固定點停駐：無機場 r=150 掃描最後 2.7 秒連續零位移——B-2 飛到遠側點後卡在到達容差內不動；加遠側交接（圓心角差 <0.6 交回正常盤旋）後零位移只剩倒數開始與引爆當 tick，全程持續飛行。以上三度來回皆以探測實測確認，非猜測。
- **測試**：新增 `tests/b2-countdown-egress.test.mjs` 7 項全過（基準倒數撤離：持續飛行總位移 >1400、零位移 ≤3、引爆時 ≥300 存活；無機場近處倒數；落點緊貼機場；西側進場點 D=350 兩種盤旋方向；倒數中段機場被毀；停戰凍結倒數：倒數凍結、B-2 持續飛行、停戰結束後引爆時存活；第二次核打擊：兩次引爆皆存活）。相關 13 檔（b2-countdown-egress、b2-countdown-return、air-sortie、air-hold-orbit、combat-orders、bomber-demolish、ceasefire、authority-ceasefire、carrier-wing、ship-turning、lobby、public-record、opening）共 103 項全過；`npm run build` 通過。探測全數存活：probe1 八案 S1–S8（引爆時 337／786／832／669／760／548／700／760，S6 為停戰 30 秒凍結）、probe2 掃描 A／A2／B／B2 全活、probe3 P1–P4 全過、probe4 D=300–600 雙相位全活（最低 431）、probe5 東北向與另一起點全活。過濾 `tests/v2.test.mjs` 具名 8 項（戰略核武製造、轟炸機投彈命中、一般轟炸機待命盤旋、轟炸機待命後接移動令、AI 六架守衛截擊機十秒倒數、B-2 核爆與焦土跨地圖還原、B-2 近距離投彈重播雜湊、核爆廣域衝擊）全過。廣泛 pattern（核｜轟炸｜B-2｜空軍｜機場｜整補｜返航｜盤旋｜倒數）命中過多長局測試、12 分鐘未跑完，已砍掉改跑上述窄集；完整 `tests/v2.test.mjs` 未跑（套件過重，先前紀錄 850 秒未跑完；且 HEAD 基線即有 36 項失敗）。
- **已知限制（基線已有，未修）**：空軍攻擊盤旋中的重播雜湊在基線即不同步，本輪未修（盤點 A-25 調查項仍待處理）。B-2 撤離盤旋在 10 秒倒數內未完全收斂（約需 15 秒，轉彎率物理限制），見 v1.795；倒數開始掉頭轉向期間會短暫朝爆心飛（S1 最近 193、S2 最近 62、S7 最近 46），爆炸尚未發生故不致命，但屬於已知現象。偏移圓心箝制在地圖內，機場／待命中心貼地圖邊緣且落點在另一側的極端幾何，保證會打折扣。群島一般 AI 對局建成核電廠與機甲工坊測試的工作樹迴歸（A-5 輪已定位源頭疑在 A-3 或 A-4，還原 A-5 四組改動仍敗），本項不動 A-3／A-4 的邏輯，迴歸留待後續專門二分追查。
- 仍未驗證：真實瀏覽器遊玩（玩家實際看 B-2 核倒數撤離飛行、落點近機場與機場中段被毀的撤離、停戰凍結倒數、第二次核打擊，手機版面）、長局與多人中的倒數撤離行為（多次核打擊、機場被毀重建、停戰中倒數）；統一驗證與發布待全部開發收尾後再做。

## 2026-12-26 B-2 核倒數返航門檻（v1.796，開發中，未發布、未統一驗證）

- 實作計畫 v1.775（盤點 A-5），本地工作樹，未推送、未部署。以下改動只針對本項，不含其他功能、平衡與美術；未動 23 項（v1.784）的斷線狀態機、22 項（v1.786）的大廳流程、26 項（v1.787）的停戰邏輯、20 項（v1.788）的航母編隊、21 項（v1.789）的船艦轉向、24 項（v1.790）的公開戰績判斷、25 項（v1.791）的開局流程與素材排程，也未動 v1.792 轟炸機拆除的返航整補幾何（move gap 8）、v1.793 攻／防／巡邏的命令狀態邏輯、v1.794 的 `airServiceApproachPoint` 進場點選擇與 B-2 補彈盤旋排除、v1.795 的盤旋半徑／相位／開火門與倒數雙重移動修復。只動 `src/v2/sim.ts` 一檔與新增 `tests/b2-countdown-return.test.mjs`；共用邏輯只碰了 `move()` 的焦土阻擋分支與 `steerToward` 的掉頭方向選擇，皆為本項必須，原因見下。未動 A-6（v1.772，B-2 核倒數期間保持撤離飛行），只驗證倒數結束後的返航／整補接續。倒數本身的守衛（返航門檻分支要求 `nuclearCountdown===undefined`）已在 HEAD，倒數 10 秒準時完成；本輪修的是倒數跨門檻後、爆炸後的返航鏈。
- **盤點缺口（探測實測定位，非猜測；探測腳本在工作樹外 `~/workspace/probes-a5/`）**：倒數進行中航程耗盡、倒數跨返航門檻、倒數結束後返航、停戰凍結倒數時的返航判斷四案，修復前 6 項探測 2 過／4 敗——(P1) 倒數跨返航門檻：倒數 10.0 秒準時完成，但爆炸後 B-2 停在爆心 152 處、航向 -0.78，70 秒不動，整補／補彈全斷；(P4) 續航見底後爆炸同樣卡在焦土邊緣。根因是 `move()` 的轉向進度只存在區域變數 `angle`，船頭只在實際位移時更新，前進一步進焦土被擋下時零位移、航向永遠不動。(P3) 停戰凍結倒數：倒數凍結 30 秒正確、爆炸準時（倒數開始後 41.5 秒），但 B-2 被自己的核爆炸死（HP -730，引爆時距爆心 245、致死半徑 `NUCLEAR_LETHAL_RADIUS`=260），返航鏈全斷。根因是末段進場分段：沿軸線越過整補點 400 後直接折返要 180° 掉頭，迴轉弧向南甩出約兩個轉彎半徑，落點在掉頭側，弧線最南到爆心 67 處。(P5) 無機場倒數跨門檻與 (P6) 倒數期間機場被毀修復前即通過，無需改。另：倒數前的續航返航門檻仍照常生效（續航將盡時直接返航、不啟動倒數），修復前即通過。
- **修復（四組）**：(1) `move()` 焦土阻擋分支加空中單位原地轉向：下一步被焦土擋住而零位移時，以本 tick 的轉舵預算原地轉向目標方位（`u.heading=angle`，不移動、不瞬間轉向）；轉到可飛的方向後下一步即恢復移動。只限空中單位——地面／海上另有各自的脫困路徑，不動。(2) 原地轉向的掃描式脫困：航向已對準目標方位、但第一步仍擦進焦土時（實測：B-2 核爆後返航，A* 航線第一路點在焦土邊緣另一側，24 單位取樣的 `clearDirectSegment` 漏掉射線 3.5–14.7 單位處的 0.15 深入，航線每 tick 重建、航向已收斂、原地轉向不再進展，飛機永遠卡在爆心 150 處），光轉向目標方位不夠——從目標方位往兩側掃描（各 12 格轉舵預算內），找最近的下一步不進焦土的航向：已在該航向一格內就直接飛過去；還遠時從目前航向往該方向轉一格（必須從目前航向起算，否則每 tick 的目標轉向會把進展拉回原地；實測兩側取離焦土較遠者會選回原航向，航向凍在 2.560）。掃描是從同一位置確定性算出，逐 tick 重算即可累積，不必另存狀態。(3) 倒數末 8 秒進場閘門：進場只在致死區外才用，只擋三種真正危險的進場——(a) 進場點就是整補點、且需大角度掉頭（航向與整補點方位差 >1 弧度）、且掉頭包絡（當前位置為圓心、兩倍轉彎半徑）會進致死區；(b) 進場點本身在致死半徑＋40 內；(c) 直飛進場點的線段切進致死半徑＋40。進場點是東西側進場點、且直飛線段安全時照常用；被擋時繼續撤離盤旋（撤離半徑 230，落點在整補點 514 外時最近 284，仍在致死區外）。第一版閘門（飛機距爆心 >700 且進場點距爆心 >300 才用）太寬：A-3 場景西側進場點距爆心 773 卻因飛機在盤旋軌道上距爆心常 ≤700 而整段被擋，B-2 引爆時在 (655,696) 朝東北、未預對準，返航繞大圈 30 秒才進整補，35 秒裝彈來不及，A-3 測試失敗；精煉為上述三條件後 A-3 恢復。(4) `steerToward` 的掉頭側選擇（空軍版，仿 21 項海軍 `chooseTurnSide`）：近 180° 掉頭（|delta|>2.6）且待爆落點（`u.nuclearAim`）在致死包絡內時，往遠離落點的那側（長邊）轉，不走短邊。只擋進場翻轉不夠——撤離盤旋直飛整補點也是同一個 180° 掉頭（實測閘門擋下翻轉後，撤離直飛仍以短邊向南掉頭，Dblast 從 452 一路掉到 124），掉頭側本身必須改。落點只在 B-2 倒數期間存在，其他單位沒有待爆落點，不受影響；掉頭側由落點相對航向決定，逐 tick 重算，轉過北側後短邊方向自然改為北側，方向一致、不會來回擺動。只改掉頭方向，不改轉舵率、不原地轉向。核爆本身的傷害（致死半徑內 1600 傷害）未動，那是既有平衡規則。
- **測試**：新增 `tests/b2-countdown-return.test.mjs` 7 項全過（倒數跨返航門檻：倒數 10.0 秒準時完成、爆炸前不返航、爆炸後整補並裝回核彈；倒數前已越門檻直接返航不啟動倒數；停戰凍結倒數：停戰中凍結、不返航，停戰結束後倒數恢復、爆炸在倒數開始後約 40 秒、爆炸後整補；續航見底後爆炸仍返航整補；無機場倒數跨門檻：爆炸後待命盤旋、不墜毀、不凍結；倒數期間機場被毀：重建機場後整補補彈；焦土邊緣原地轉向：返航機停在爆心 152 處應轉向脫困）。相關 15 檔（b2-countdown-return、air-sortie、air-hold-orbit、bomber-demolish、combat-orders、carrier-wing、ship-turning、ceasefire、authority-ceasefire、reconnect、authority-reconnect、signaling、lobby、public-record、opening）共 106 項全過；`npm run build` 通過。驗證過程中三度來回：原地轉向第一版後 T3（停戰）仍敗於自爆，閘門第一版後 T1／T4 改敗於焦土邊緣 A* 擦邊死鎖，閘門精煉後 T3 又敗於撤離直飛的短邊掉頭，四組修復合併後 7 項與 106 項全過。以名稱過濾跑 `tests/v2.test.mjs` 核｜B-2｜返航｜整補｜焦土｜倒數｜航程｜撤離 32 項：27 過／5 敗；其中 4 敗為基線已有失敗——3 項快的（核警報截擊機衝擊區補償、核能規則十分鐘總攻、群島 AI 運輸船返航）以 `git worktree` 在乾淨 HEAD（3b478b4）重跑同樣全敗，三地圖自然 AI 長局核能鏈（736 秒）在基線亦敗（495 秒）；第 5 敗「群島一般 AI 對局能在可達位置建成核電廠與機甲工坊」（工作樹 269 秒敗於機甲工坊斷言，基線 570 秒通過）是工作樹迴歸，但**不是本項造成**：把本項四組改動全部還原的副本（其餘工作樹內容不變）重跑仍敗（366 秒），故迴歸源頭在 v1.794（A-3）或 v1.795（A-4）——A-2 輪修復後該測試曾通過（371 秒），A-3／A-4 輪皆未以該測試驗證。本項不動 A-3／A-4 的邏輯，迴歸留待後續專門追查。完整 `tests/v2.test.mjs` 未跑（套件過重，先前紀錄 850 秒未跑完；且 HEAD 基線即有 36 項失敗）。
- **已知限制（基線已有，未修）**：空軍攻擊盤旋中的重播雜湊在基線即不同步，本輪未修。撤離盤旋在 10 秒倒數內未完全收斂（約需 15 秒，轉彎率物理限制），見 v1.795。另：撤離盤旋的軌道半徑是相對於整補點 230，落點若離整補點很近（例如目標建築在機場旁），軌道仍可能切進致死半徑——那是撤離軌道本身的設計問題，屬 A-6（v1.772）範圍，本輪未動。
- 仍未驗證：真實瀏覽器遊玩（玩家實際看 B-2 核倒數、停戰凍結倒數、爆炸後返航整補與裝回核彈、手機版面）、長局與多人中的倒數返航行為（多次核打擊、機場被毀重建、停戰中倒數）；統一驗證與發布待全部開發收尾後再做。

## 2026-12-26 固定翼待命盤旋（v1.795，開發中，未發布、未統一驗證）

- 實作盤點 A-4（計畫 v1.757），本地工作樹，未推送、未部署。以下改動只針對本項，不含其他功能、平衡與美術；未動 23 項（v1.784）的斷線狀態機、22 項（v1.786）的大廳流程、26 項（v1.787）的停戰邏輯、20 項（v1.788）的航母編隊、21 項（v1.789）的船艦轉向、24 項（v1.790）的公開戰績判斷、25 項（v1.791）的開局流程與素材排程，也未動 v1.792 轟炸機拆除的返航整補幾何（move gap 8）與 v1.793 攻／防／巡邏的命令狀態邏輯。只動 `src/v2/sim.ts` 一檔與新增 `tests/air-hold-orbit.test.mjs`；共用邏輯只碰了盤旋半徑／相位、攻擊與守衛開火門、核倒數撤離、進場分段四處，皆為本項必須，原因見下。v1.785 只修了一般轟炸機，本輪補偵察機／截擊機／B-2；A-3（v1.794）的返航進場（`airServiceApproachPoint`）與 B-2 補彈盤旋排除是相鄰邏輯，本輪動了前者的 fallback（見回歸），未動後者。
- **盤點缺口（探測實測定位，非猜測；探測腳本在工作樹外 `~/workspace/probes757/`）**：v1.785 的三個根因（盤旋半徑小於轉彎半徑、盤旋點相位由全域時鐘決定、開火被要求先追到移動盤旋點）只對一般轟炸機量測過，其他機型同病——待命盤旋 20–40 秒窗口：偵察機半徑均值 197.5、標準差 59.2（範圍 88–271），截擊機均值 196.2、標準差 64.3，B-2 均值 201.9、標準差 53.9，三者皆未收斂（已修的轟炸機標準差 0、半徑 228.5）；待命後接移動命令三者皆正常（4.3–8.6 秒抵達，`airHoldPoint` 清除）。攻擊盤旋：偵察機首顆命中 1.7 秒、截擊機 20.0 秒摧毀兵營，半徑釘在 180.0／197.5、標準差 0（攻擊盤旋本身已穩，缺口在開火門仍要求追到移動盤旋點）。守衛盤旋 20–40 秒窗口標準差 78.5（偵察機）／97（截擊機）；守衛打站在守點上的靜止敵人：偵察機 11 發、敵人剩 16 HP 未殺死，截擊機殺死，轟炸機只開 1 發、敵人剩 63 HP——轟炸機守衛早已被 v1.785 的半徑下限弄壞（盤旋 228.5 大於射程 220，守自己腳下的目標都打不到）。B-2 核撤離（10 秒倒數）：距整補點半徑均值 258.4、標準差 99.7（51–393）；拆除目標被毀後的待命盤旋標準差 124.9。
- **修復（六組）**：(1) `airOrbitRadius` 的轉彎半徑×1.15 下限改為全部固定翼（原只限轟炸機／艦載機）：偵察機／截擊機 207、B-2 230、轟炸機 241.5。(2) `airOrbitAngle` 的相對相位＋0.35 弧度前置角改為全部固定翼（原其餘機型用全域時鐘相位）。(3) `flyNuclearEgress` 改用 `airOrbitRadius(u,126)` 與 `airOrbitAngle`（原寫死 126 與時鐘相位）。(4) 攻擊盤旋的開火門 `attackPositionReached=true` 改為全部固定翼（原其餘機型須在 1 單位內追到移動盤旋點才開火）。(5) 兩處守衛盤旋半徑取 `Math.min(airOrbitRadius, 武器射程)`：下限修復後偵察機守衛盤旋 197.2 超過射程 180、打不到自己守點上的目標，實測 40 秒只開 1 發、敵人剩 106 HP；設上限後偵察機守衛 13 發殺死靜止與走動目標，截擊機不變（殺死），轟炸機由 1 發進步到 3 發殺死步兵。(6) B-2 核倒數雙重移動（本輪探測抓到，見回歸）：倒數期間 B-2 每 tick 被移動兩次——`flyNuclearEgress()` 加上其後 `if(u.target)` 朝整補點（盤旋中心）直飛——飛機穿過盤旋中心（距整補點最近 2.4）、半徑擺動 22–440、倒數期間移動 3056（速度上限應為 154×10=1540）；修法為倒數分支在 `flyNuclearEgress()` 後 `continue`，只由撤離盤旋移動。修復後待命盤旋 20–40 秒窗口三者標準差皆為 0（偵察機 197.2、截擊機 197.1、B-2 217.5），5 秒窗口標準差 <15 在 8.0 秒（偵察機／截擊機）／11.5 秒（B-2）達成；攻擊首顆命中 1.6–1.7 秒，截擊機摧毀兵營由 20.0 秒進步到 17.6 秒；B-2 拆除目標被毀後待命盤旋收斂到 217.5、標準差 0。
- **回歸與收斂（A-3 測試一度失敗，修好才算數）**：雙重移動修復後，A-3 測試「B-2 核爆後返航：進場點落在焦土裡時改直飛整補點，35 秒內裝回核彈」連續失敗——35 秒預算原是按有 bug 的雙倍速行為校準的：修復前 B-2 倒數結束時正朝整補點直飛（雙重移動的第二段），引爆後 2 秒即進整補；修復後它在撤離盤旋上正切向飛行，引爆後再直飛會以轉彎半徑 200 繞著整補點打轉、35 秒進不了整補（實測距機場 123–277）。試過又還原的兩條路：(a) 西側進場點 500＋`along<-400 即改直飛`：在距西側點 100 處翻回直飛、再翻回西側點，兩次大迴圈多花 12 秒，整補在引爆後 26–27 秒才開始；(b) 倒數末 2／3／4 秒改直飛整補點：三個窗口軌跡完全相同——B-2 整段都在最大轉率右轉，轉彎圓心幾乎就是整補點本身（量測轉彎圓心約在 (802,949)，整補點 (827,950)），轉向無法破圈，4 秒版只是碰巧轉彎圓弧經過整補點附近。真正修法是三件合併：(i) 倒數末 8 秒改走進場分段（東側可用走東側、否則西側），借用倒數時間完成轉向與對準；(ii) 西側進場點由 500 拉近到 250（西側點只是掉頭分段，不必留整段進場跑道；500 時要多飛 250 才掉頭，掉頭半圓又衝過頭 290，裝回核彈要 35.1 秒、超標 0.1 秒）；(iii) `airServiceApproachPoint` 的 `nearFallout` 加上待爆落點虛擬焦土（`u.nuclearAim`，半徑 `NUCLEAR_FALLOUT_RADIUS=150`）——倒數期間焦土尚未生成，東側進場點會被誤判可用，B-2 末段朝爆心方向的東側點飛、引爆時停在距機場 407、距爆心 246 處，返航轉向西側點時朝東南飛到焦土邊緣（距爆心剛好 150），前方一步會進焦土、`move()` 不轉向也不移動、航向卡在 67° 動彈不得；虛擬焦土讓它倒數期間就改往西側點分段（遠離爆心）。另補懸停修正：已到家（距整補點 ≤60）時不分段、繼續盤旋，否則直飛抵達後會在整補點懸停到引爆（實測倒數期間只移動 1138，不到單倍速應有的約 1540）。收斂後 B-2 引爆時正在整補點（距機場 77），整補立即開始，約 24 秒裝回核彈並重新出擊，A-3 測試通過。B-2 撤離盤旋在 10 秒倒數內仍在收斂中（約需 15 秒才穩定，轉彎率 0.77 弧度／秒的物理限制），要求是持續撤離飛行（已滿足），不是倒數內完全收斂；30 秒倒數的探測顯示 15–20 秒窗口標準差 0.1、半徑 217.5。
- **測試**：新增 `tests/air-hold-orbit.test.mjs` 12 項全過（偵察機／截擊機／B-2 待命盤旋收斂、待命後接移動命令抵達且 `airHoldPoint` 清除、偵察機 40 秒內擊殺步兵且首顆命中 ≤5 秒、截擊機 30 秒內摧毀兵營且首顆命中 ≤5 秒、偵察機／截擊機／轟炸機守衛 35 秒內殺死守點上靜止目標、B-2 倒數期間移動在 [1200,2000] 內（雙重移動修復前 3056 會超上限）且引爆發生、B-2 存活）。相關 15 檔（air-hold-orbit、air-sortie、carrier-wing、ceasefire、authority-ceasefire、reconnect、authority-reconnect、lobby、public-record、opening、bomber-demolish、combat-orders、signaling、ship-turning、authority）共 100 項全過；`npm run build` 通過（過程中曾有型別錯誤：分段呼叫傳了可能為 `undefined` 的 `ownAirfield`，補 `ownAirfield&&` 守衛後通過）。以名稱過濾跑 `tests/v2.test.mjs`「戰略核武製造」1 項通過（A-3 輪由基線失敗變為工作樹通過，本輪維持通過）。廣泛 pattern（核｜B-2｜轟炸機｜返航｜整補｜盤旋｜待命）命中過多長局測試、8 分鐘未跑完，已砍掉改跑上述窄集；完整 `tests/v2.test.mjs` 未跑（套件過重，先前紀錄 850 秒未跑完；且 HEAD 基線即有 36 項失敗）。
- **已知限制（基線已有，未修）**：空軍攻擊盤旋中的重播雜湊在基線即不同步，本輪未修（盤點 A-25 調查項仍待處理）。另：`move()` 在焦土邊緣無法原地轉向的死鎖（單位停在焦土邊緣、前進一步會進焦土時航向卡住不動）是本輪探測抓到的潛在問題，本輪靠「待爆落點視為虛擬焦土」避開了觸發路徑，未修 `move()` 本身；若其他單位以同樣幾何停在焦土邊緣仍可能卡住，列為後續收斂點。B-2 撤離盤旋在 10 秒倒數內未完全收斂，見上。
- 仍未驗證：真實瀏覽器遊玩（玩家實際看偵察機／截擊機／B-2 待命盤旋、守衛開火、核倒數撤離與返航補彈，手機版面）、長局與多人中的待命盤旋行為（多次出擊／返航、機場被毀重建、停戰凍結倒數時的撤離盤旋）；統一驗證與發布待全部開發收尾後再做。

## 2026-12-26 固定翼航程返航整補鏈（v1.794，開發中，未發布、未統一驗證）

- 實作盤點 A-3（計畫 v1.754-12、v1.769、v1.776④），本地工作樹，未推送、未部署。以下改動只針對本項，不含其他功能、平衡與美術；未動 23 項（v1.784）的斷線狀態機、22 項（v1.786）的大廳流程、26 項（v1.787）的停戰邏輯、20 項（v1.788）的航母編隊、21 項（v1.789）的船艦轉向、24 項（v1.790）的公開戰績判斷、25 項（v1.791）的開局流程與素材排程、v1.792 轟炸機拆除的返航整補幾何修復（move gap 14→8，未動）、v1.793 攻／防／巡邏的命令狀態邏輯。只動 `src/v2/sim.ts` 一檔與新增 `tests/air-sortie.test.mjs`；共用邏輯只碰了五處「飛向機場整補點」的移動目標與閒置待命盤旋的一處排除條件，皆為本項必須，原因見下。未動 B-2 核倒數返航門檻（v1.775，盤點 A-5）與核倒數撤離飛行（v1.772，盤點 A-6），只驗證倒數結束後的返航／整補接續。
- **盤點缺口（探測實測定位，非猜測；探測腳本在工作樹外 `~/workspace/probes-a3/`）**：修復前 10 項探測 7 過／3 敗，兩處真缺口——(Q1) 重型固定翼近處返航進場死鎖：轟炸機／B-2（轉彎半徑 200–210）從近處以未對準的航向直飛固定整補點時，`move()` 追著該點落入半徑約一圈轉彎半徑的穩定繞圈；8 個進場角度裡轟炸機 4 個、B-2 3 個角度 90 秒都進不了整補，最接近機場中心 129–147（整補半徑 90），返航任務永久凍結，飛機繞自家機場空轉。遠處長直線進場則正常（7–9 秒進整補），偵察機／截擊機（轉彎 180、速度快）近處也正常——問題只在重型機的近處進場幾何，不是整補半徑本身（單純放寬半徑到 120 仍有角度卡在 129–147）。(Q2) B-2 補彈被待命盤旋拖斷：整補完開始補彈後，閒置待命盤旋（半徑 126）立刻把 B-2 拖出補彈半徑 90，補彈只在 90 內倒數，36 秒只進展 1.1 秒，永遠裝不完。其餘 7 案（攻擊跨出擊恢復、返航／整補中新命令、機場毀損／未完工／事後新建、目標整補中被毀、巡邏／守點恢復）修復前即通過，無需改。
- **修復（三組）**：(1) 新增 `airServiceApproachPoint(u,airfield,servicePoint)`：跑道軸線是機場中心到整補點的方向；未對準或還沒越過進場點時，先飛到整補點外 500 處的進場點（夠遠，轉一圈也能對準），再沿軸線直飛整補點；已對準（航向與整補點方位差 <0.8 弧度且在跑道外側）、已越過進場點（沿軸線超過 400）、或離整補點 700 以上時直接飛整補點，遠處進場行為不變。只看當下幾何，不新增狀態欄位，快照／重播不用改。套用於五處飛向整補點的移動：整補中被推離半徑的飛回、返航分支、續航觸發返航的起飛、補彈中離開半徑的飛回、B-2 無彈時的飛往機場。轉向預算就是 `speed/turnRadius`，減速也轉不更緊，所以不用減速進場。(2) 閒置待命盤旋排除正在補彈的 B-2（`nuclearReloadRemaining` 已設定時不盤旋）：補彈時它算已降落，與整補時凍結相同，裝完再恢復盤旋；補彈中離開半徑時仍由補彈分支飛回進場點，不影響。(3) 進場點可達性防護（驗證時抓到，修好才算數，見下）：進場點出界、在永久核災焦土內、或去路穿過焦土時改回直飛整補點（舊行為），去路以 100 單位取樣並留 100 餘裕，因轉彎時的實際路徑會偏離直線約一個轉彎半徑；否則 `move()` 會把飛機永遠卡在地圖邊界／焦土邊緣。
- **回歸與收斂（本輪實測抓到，修好才算數）**：第一版進場點（無可達性檢查）使 `tests/v2.test.mjs:802`「戰略核武製造」仍失敗，但敗因變了：B-2 在機場東邊 600 處引爆核彈後返航，進場點（整補點東 500）正好落在爆心焦土（半徑 150）裡，飛機被 `move()` 的焦土阻擋卡在焦土邊緣 152 處不動，連整補都進不了（追蹤：引爆後 12 秒飛到 (1199,930) 後永久停住）。基線同一測試也敗，但敗因是 Q2：基線 B-2 直飛整補點、6 秒進整補、18 秒開始補彈，補彈卻被待命盤旋拖出 90 半徑，35 秒到時只裝了 2 秒。修法：進場點加可達性防護（見修復 (3)），焦土場景改直飛。收斂後 B-2 直飛整補點、6 秒進整補、18 秒補彈、34 秒裝載完成，該測試在工作樹通過（基線仍敗）。另補回歸測試 `tests/air-sortie.test.mjs` 第 13 項，複製該場景幾何。
- **測試**：新增 `tests/air-sortie.test.mjs` 13 項全過（攻擊跨出擊恢復、返航中改移動令、整補中改攻擊令、整補中機場被毀再重建、機場未完工時待命、無機場閒置待命、目標整補中被毀、巡邏恢復、B-2 補彈裝載、守點恢復、轟炸機／B-2 各 8 個角度近處返航、B-2 核爆後焦土進場點改直飛）。探測 10 項全過；進場掃描修復後 16/16（原 9/16），最差角度 10.9 秒進整補。相關 13 檔（air-sortie、bomber-demolish、combat-orders、carrier-wing、ship-turning、reconnect、authority-reconnect、signaling、lobby、ceasefire、authority-ceasefire、public-record、opening）共 87 項全過；`npm run build` 通過。以名稱過濾跑 `tests/v2.test.mjs` 直接相關 7 項（轟炸機投彈／待命盤旋／固定翼射程／戰略核武製造／群島運輸船返航／戰局重播）：6 過／1 敗；敗項「群島 AI 找不到安全拓展島時會讓資源運輸船返航卸下工人」是船艦卸載問題，在乾淨基線（`git archive HEAD`）亦敗，與固定翼無關。戰略核武製造測試由基線失敗變為工作樹通過（見上）。廣泛 pattern（固定翼／返航／機場／整補／B-2／核彈／待命／盤旋／重播／轟炸機／截擊機／偵察機）命中約 40 項，含多個各 300–600 秒的長局核戰 AI 測試，10 分鐘未跑完，已砍掉改跑上述 7 項窄集；完整 `tests/v2.test.mjs` 未跑（套件過重，先前紀錄 850 秒未跑完；且 HEAD 基線即有 36 項失敗）。
- **已知限制（基線已有，未修）**：空軍攻擊盤旋中的重播雜湊在基線即不同步，本輪未修；B-2 核倒數返航門檻（v1.775）與倒數撤離飛行（v1.772）是後續盤點項目，本輪未動。
- 仍未驗證：真實瀏覽器遊玩（玩家實際看固定翼返航、整補、再出擊，手機版面）、長局與多人中的返航整補行為（多次返航、機場被毀重建、艦載機與機場整補並行）；統一驗證與發布待全部開發收尾後再做。

## 2026-12-26 攻／防／巡邏命令狀態收斂（v1.793，開發中，未發布、未統一驗證）

- 實作盤點 A-2（計畫 v1.754-6、v1.769、v1.776②），本地工作樹，未推送、未部署。以下改動只針對本項，不含其他功能、平衡與美術；未動 23 項（v1.784）的斷線狀態機、22 項（v1.786）的大廳流程、26 項（v1.787）的停戰邏輯、20 項（v1.788）的航母編隊、21 項（v1.789）的船艦轉向、24 項（v1.790）的公開戰績判斷、25 項（v1.791）的開局流程與素材排程，也未動 v1.785 轟炸機盤旋修復與 v1.792 轟炸機拆除的返航整補邏輯。只動 `src/v2/sim.ts` 一檔與新增 `tests/combat-orders.test.mjs`；共用邏輯只碰了戰鬥 tick 的目標解析／接戰分支與 `targetScore` 簽名（放寬為接受建築目標，行為不變），皆為本項必須，原因見下。v1.780 巡邏守備的程式已實作，本輪未重寫指令系統，只收斂其狀態轉移缺口。
- **盤點缺口（探測實測定位，非猜測；探測腳本在工作樹外 `~/workspace/probes-a2/`）**：修復前 9 項探測 2 過／7 敗——(P1) 防禦固著：防空砲車守點 240 外的野戰炮，2.8 秒內完全不打 60 外走近的拓荒者（拓荒者 HP 未損）；(P2) 防禦不返點：無目標的防禦單位 10 秒後仍停在原地，未走回守點；(P3) 行為殘留三案：巨神兵核爆逃生、接拆除命令、進工坊維修後，守點已刪但行為仍掛 `defense`，之後會變成無限追擊（正是 v1.776 點名的問題）；(P4) 巡邏拖延：巡邏野戰炮 1 秒內未接戰路線上射程內的弓箭兵，因線外 185 處的步兵分數較好，每 tick 被取得又被丟棄；(P5) 巡邏點建築不開火：巡邏命令點 285 外的敵方兵營（野戰炮射程 270、開火包絡 287.5），8 秒後兵營 HP 未損——接敵掃描只考慮單位，巡邏丟棄又按武器射程丟棄建築目標，永遠無法重新取得；(P6) 攻擊移動續行通過，無需改。另 `tests/v2.test.mjs:579` 巡邏測試與 `:607` 守衛測試在乾淨基線亦失敗：巡邏掃描半徑 `max(range+18,36)` 取不到 70 外的目標；守衛步兵只在守點 16 內且目標在射程內才開火，60 外的拓荒者實測原地不動，守軍盯著看 80 tick 也殺不掉。
- **修復（六組）**：(1) 新增 `defenseEnvelope(unit)`（武器射程＋空中單位盤旋半徑）與防禦換目標：守軍盯著包絡外目標時，若有包絡內的可見敵人就改打分數最好的那個；沒有包絡內目標時繼續等原目標走近、不清空目標，避免反覆取得又丟棄（保住守衛測試「1 tick 後取得 60 外目標」的行為）。(2) 無目標時返點：地面／海上守軍無目標且距守點 >16 時走回守點（空中守軍仍走既有盤旋分支）。(3) 新增 `clearStandingOrder(unit)`：清守點／巡邏線時行為同步回到攻擊，套用於拆除命令、玩家命令巨神兵進工坊維修、巨神兵核爆逃生、AI 巨神兵自動維修四處；其餘刪守點／巡邏處皆已自行把行為設回攻擊或只涉及拓荒者（行為恆為攻擊），不動。(4) 巡邏接敵收斂：掃描半徑改為 `max(130,range+65)`（與守衛／攻擊移動同），過濾條件加巡邏線距離 ≤180；無單位目標時可取線 180 內、開火包絡（射程＋建築半徑×0.5）內的建築；巡邏丟棄改以掃描半徑為界，取代原本按武器射程丟棄——允許走近接敵，同時以掃描半徑為上限防止無限追擊。(5) 守軍出擊：地面／海上守軍開火只看武器射程，但目標在守區內時可出擊接敵，戰後經既有 `u.target`／返點路徑回守點；教堂療傷中的單位（`aiRecoveryBuildingId`）不參與出擊，維持原地待命。(6) 出擊收斂（回歸修復，見下）：出擊只在目標距守點 ≤64＋武器射程時才發生。
- **回歸與收斂（本輪實測抓到，修好才算數）**：第一版出擊（目標在守區內就追）使 `tests/v2.test.mjs`「群島一般 AI 對局能在可達位置建成核電廠與機甲工坊」由基線通過變為失敗（工作樹連跑兩次皆敗，293／301 秒；基線 574 秒通過）。隔離驗證：工作樹減去全部 A-2 改動的副本通過（360 秒）；僅還原出擊一組的副本亦通過（403 秒），其餘五組保留——確認元兇是出擊：AI 守軍被機動威脅一路引出守區、提早決出勝負，雙方都來不及走核能鏈。修法：出擊加目標距守點 ≤64＋武器射程的條件（守衛測試目標距守點 60、步兵射程 24，60≤88 仍可出擊），守軍只在守點附近接戰，不再遠追。收斂後該群島 AI 測試通過（371 秒），守衛測試亦通過。
- **測試**：新增 `tests/combat-orders.test.mjs` 9 項全過（防禦轉打射程內敵人、只有射程外目標時繼續等、不返點走回、核爆逃生／拆除／維修後行為回攻擊、巡邏立即接戰路線上敵人、巡邏點建築走近開火、攻擊移動擊殺後續行）。探測 9 項全過。相關 12 檔（combat-orders、bomber-demolish、carrier-wing、ship-turning、reconnect、authority-reconnect、signaling、lobby、ceasefire、authority-ceasefire、public-record、opening）共 74 項：批次中 73 過／1 敗，敗項為 `authority-reconnect` 的偶發「等待伺服器封包逾時」（60 秒），單獨重跑 0.9 秒即通過，先前各輪亦有相同偶發紀錄，與本項無關。`npm run build` 通過（中途曾有 3 組型別錯誤：`targetScore` 不接受建築目標、閉包內 `u.patrol`／`u.guardPoint` 收窄失效；放寬簽名並以區域變數承接後通過）。以名稱過濾跑 `tests/v2.test.mjs` 巡邏／守衛／防禦／攻擊移動／核爆攔截／機場／AI／截擊／巨神兵／工坊／教堂／神父 65 項：45 過／20 敗；同一批在乾淨基線（`git archive HEAD`）為 43 過／22 敗——本輪修復了巡邏（:579）、守衛（:607）、群島一般 AI 核電廠三項基線失敗，其餘 20 敗與基線完全相同，無新增失敗。完整 `tests/v2.test.mjs` 未跑（套件過重，先前紀錄 850 秒未跑完；且 HEAD 基線即有 36 項失敗）。
- **已知限制（基線已有，未修）**：其餘 20 敗皆為基線已有失敗，與本項無關，含三勢力測試（潮翼射程：截擊機攻擊盤旋須先飛到盤旋點，1 tick 內開不了火）與 8 項 B-2 攔截 AI 測試、教堂牧師治療、T08 A* 平手排序與多項 AI 長局。空軍攻擊盤旋中的重播雜湊在基線即不同步，本輪未修。
- 仍未驗證：真實瀏覽器遊玩（玩家實際下達防禦／巡邏／攻擊移動命令、看到守軍出擊與返點、手機版面）、長局與多人中的命令行為（多次切換命令、AI 守軍長期表現）；統一驗證與發布待全部開發收尾後再做。

## 2026-12-26 轟炸機拆除己方建築完整任務鏈（v1.792，開發中，未發布、未統一驗證）

- 實作 v1.754-10/11、v1.760、v1.769、v1.776③ 共同指定的轟炸機拆除鏈，本地工作樹，未推送、未部署。以下改動只針對本項，不含其他功能、平衡與美術；未動 23 項（v1.784）的斷線狀態機、22 項（v1.786）的大廳流程、26 項（v1.787）的停戰邏輯、20 項（v1.788）的航母編隊、21 項（v1.789）的船艦轉向、24 項（v1.790）的公開戰績判斷、25 項（v1.791）的開局流程與素材排程，也未動 v1.785 轟炸機盤旋修復的盤旋半徑／相位／開火邏輯與 v1.771 B-2 常規拆除分支、v1.770 核電廠共用引爆結算（只驗證其被轟炸機拆除時同樣觸發）。
- **盤點缺口（實測定位，非猜測）**：命令接收、飛行、投彈命中、拆除結算、完成回饋、核電廠引爆、無機場待命原本都已接好；整條鏈唯一斷點在續航返航整補：轟炸機返航飛到機場旁 (691,604) 後永遠不進整補，拆除任務凍結。根因是幾何死鎖——整補點在機場中心外 `radius+32`（77）處，整補只在 `radius+45`（90）內開始，而 `move()` 的到達容差是 `gap+1`；三處飛向整補點的呼叫都用 `gap=14`，飛機最遠停在 77+15=92 處，超過整補半徑 90。實測：拆除 900 HP 核電廠在 34.2 秒返航後卡住，400 秒未拆完；拆除 430 HP 兵營在剩 5 HP 時返航，同樣卡住。另有一處命令回饋缺口：拒拆主城時只發通用訊息，單元測試與瀏覽器 E2E 預期的「拆除模式只能指定非主城的己方建築」訊息從未發出（基線即失敗）。
- **修復（只動 `src/v2/sim.ts` 兩處）**：三處飛向整補點的 `move(u,airfieldServicePoint,dt,14)` 改為 `dt,8`——最遠停在 77+9=86，必在整補半徑 90 內，留 4 單位餘裕；不改整補半徑、不改 B-2 補彈路徑（其以 gap 5 接近，最遠 83，已在半徑內）、不改艦載機返艦路徑。拒拆主城時改發專屬提示 `拆除模式只能指定非主城的己方建築。`（`alertOnce('demolish-hq',…)`，與無目標／無部隊的通用訊息區分）。
- **測試**：新增 `tests/bomber-demolish.test.mjs` 5 項全過（遠距離拆兵營 35.9 秒、拆完提示、友軍步兵不受濺射、旗標清除後回待命盤旋；拒拆主城訊息、改令取消拆除且進度保留在建築上；拆核電廠經兩次返航整補於 119.3 秒拆完並留下一處焦土；返航中下拆除令整補後恢復並於 73.6 秒拆完；無機場時任務暫存、蓋好機場後恢復拆完）。`tests/bomber-demolish.test.mjs`、`tests/ceasefire.test.mjs`、`tests/carrier-wing.test.mjs`、`tests/ship-turning.test.mjs`、`tests/public-record.test.mjs`、`tests/opening.test.mjs`、`tests/reconnect.test.mjs` 連同本輪共 48 項全過；`npm run build` 通過。以名稱過濾跑 `tests/v2.test.mjs` 轟炸機／固定翼／返航／機場／拆除／重播／待命盤旋 26 項：23 過／3 敗，3 敗（戰略核武製造、國語實幼海空加成、群島 AI 運輸船返航）以 `git archive HEAD` 在乾淨基線重跑同樣全敗，確認為基線已有失敗；原先同批的第 4 敗「拆除模式」在本輪修復後已通過。完整 `tests/v2.test.mjs` 未跑（套件過重，先前紀錄 850 秒未跑完；且 HEAD 基線即有 36 項失敗）。
- **已知限制**：轟炸機拆除重播的結果一致（原局與重播都拆掉建築），但最終狀態雜湊驗證為 false；乾淨基線重跑同一情境亦為 false，確認是已知的空軍攻擊盤旋重播雜湊基線不同步問題（疑似移動路徑表等內部狀態不在快照內），本輪未修。依共用結算，轟炸機拆除完工核電廠會引爆，盤旋在爆心附近的轟炸機與緊貼核電廠的己方步兵同樣會被炸死——這是 v1.770 既有規則，不是本輪改動。
- 仍未驗證：真實瀏覽器遊玩（玩家實際按拆除模式、指定己方建築、看到拆除進度條與完成提示、手機版面）、長局與多人中的拆除行為（多次拆除、拆除途中機場被毀、拆除途中停戰開始）；統一驗證與發布待全部開發收尾後再做。另：24 號留下的 Worker E2E 已由另一路重跑收斂（第二次重跑獲授權通過，exit code 0，含 host4 案例與兩個拒絕案例），見記憶紀錄。

## 2026-12-26 開局稱呼／公開邀戰與素材排程（v1.791，開發中，未發布、未統一驗證）

- 實作 v1.782 第 25 項，本地工作樹，未推送、未部署。以下改動只針對 25 項，不含其他功能、平衡與美術；未動 23 項（v1.784）的斷線狀態機、`src/v2/reconnect.ts`、快照守衛與命令去重，未動 22 項（v1.786）的 `src/v2/lobby.ts` 大廳流程，未動 26 項（v1.787）的停戰邏輯、20 項（v1.788）的航母編隊、21 項（v1.789）的船艦轉向、24 項（v1.790）的 `src/v2/public-record.ts` 判斷規則與 Worker 雙重把關、轟炸機修復（v1.785）的盤旋邏輯。共用邏輯只碰了四處，皆為 25 項必須：`src/v2/main.ts` 的首頁開局區、公開邀請按鈕、建立房間流程與背景素材啟動器，`src/v2/render.ts` 的核能素材優先權參數（預設不變）。
- **盤點缺口（開局流程）**：稱呼與公開邀戰分在兩處、兩個時間點：首頁暱稱欄（`#player-nickname`，標「主堡顯示名稱」）在上方，公開邀戰則是建房後房號分享區的「公開邀請」按鈕＋另一欄邀請暱稱（`#invite-nickname`，可留空），兩欄可以寫不同名字；公開時顯示名稱來源是邀請欄為主、首頁暱稱為輔，空白時再代入「匿名房主」——與 24 項「匿名對局不留公開戰績」衝突，匿名邀請仍會上架顯示在首頁清單。開局時沒有一次問完稱呼與是否公開邀戰的流程。
- **盤點缺口（素材排程）**：背景分批載入的啟動器 `pendingBackgroundArtStart` 在正常流程只在開戰後（`beginMatch`）才被呼叫，首頁選勢力／地圖的閒置時間沒有預載；核能一批走 `ensureNuclearArtLoaded` 的高優先權（`fetchPriority='high'`，`render.ts` 的 `loadNuclearArt` 亦然），後期內容與首戰素材搶載入；勢力去重只靠 `prepareBackgroundUnitArtImages` 內的 `Set`，沒有「只補沒載過的勢力」的狀態，開戰時重跑會重複請求。核能是否載入雖已依 `nuclearEraEnabled` 決定，但規則是在 `prepareGameArt` 賦值時、而非啟動時讀取。
- **開局流程（同一流程問完）**：新增 `src/v2/opening.ts`（純邏輯，不依賴 DOM，可單元測試，與 23／24／26 項同一做法）：`normalizeOpeningNickname`（去空白與角括號、最多 16 字，未填回空字串不代入「玩家」）、`validateOpeningChoice`（公開邀戰時稱呼須可辨識——沿用 24 項佔位名規則：空白、「玩家」「玩家 N」、「匿名…」、「AI（席位 N）」皆不可公開；不公開時稱呼可不填）、`openingChoiceCopy`（一行文案：稱呼＋是否公開邀戰，不含工程術語或背景載入進度）、`resolveInviteDisplayName`（公開邀請顯示名稱只有一個來源：開局稱呼；舊邀請欄位另填了可辨識名稱才沿用，兩者都不可辨識時回空字串，呼叫端不得代入佔位名）。首頁暱稱欄下方新增開局選擇區（`#open-public-invite` 勾選「公開邀戰：建立房間後自動公開邀請」＋一行摘要 `#opening-choice-summary`，選擇記在 `localStorage` 的 `nanhai-open-public-invite`，下次開局沿用）；暱稱輸入時即時刷新摘要並把開局稱呼鏡像到舊邀請欄位，勾選公開邀戰但稱呼不可辨識時摘要行直接說明缺什麼。建立房間成功後，若開局選擇要公開邀戰且稱呼可辨識，自動按下「公開邀請」（不再要玩家建房後再手動公開一次）；稱呼不可辨識時房間保持不公開並以狀態列與提示說明原因。手動按「公開邀請」時亦同樣驗證：顯示名稱不可辨識時不送出邀請、不代入「匿名房主」，以狀態列與提示說明。取消公開邀請的流程不變。
- **素材排程（背景分批真的跑起來）**：`pendingBackgroundArtStart` 改為接受本局參戰勢力與核能規則參數，按 `backgroundBatches` 固定順序分批：海空圖 → 本局勢力單位圖 → 核能（規則開啟才有） → 世界／時代圖；每一批只跑一次，單位圖一批以 `missingBackgroundFactions` 只補尚未載過的勢力（`dedupeMatchFactions` 去重，非法／重複去掉，全數無效回傳健國）。首頁素材就緒後就啟動背景載入（不等開戰，先補己方勢力與世界／時代圖），開戰時 `beginMatch` 再按 `game.factions`（已含訪客勢力）與當下核能規則補齊；進行中又有新請求時先排隊，等當批跑完再跑，不重複請求。核能一批改走低優先權：`ensureNuclearArtLoaded` 與 `render.ts` 的 `prepareNuclearArtImages`／`loadNuclearArt` 新增優先權參數（預設仍為高，僅背景一批傳低），不與首戰素材搶載入；開關核能規則時的手動載入（切換勾選、收到房規）仍走高優先權。全部背景批次仍走 `loadGameArt` 的 `'background'` 階段，畫面不顯示背景載入進度；首幀優先（首頁肖像＋主視覺、首戰核心圖與本局勢力單位圖）與失敗重試流程不變。
- **測試**：新增 `tests/opening.test.mjs` 8 項全過（稱呼正規化、公開邀戰須可辨識稱呼／不公開可不填、開局文案無工程術語、顯示名稱單一來源、勢力去重、只補未載勢力、分批順序、與 public-record／sim.ts 的交叉檢查：佔位名判定與勢力清單一致）。`tests/opening.test.mjs`、`tests/lobby.test.mjs`、`tests/public-record.test.mjs`、`tests/reconnect.test.mjs`、`tests/authority-reconnect.test.mjs`、`tests/signaling.test.mjs`、`tests/ceasefire.test.mjs`、`tests/authority-ceasefire.test.mjs`、`tests/carrier-wing.test.mjs`、`tests/ship-turning.test.mjs`、`tests/art-loader.test.mjs` 連同本輪共 62 項：61 過／1 敗，敗項為 `authority-reconnect` 的偶發「等待伺服器封包逾時」（63 秒），單獨重跑 1 秒即通過，先前各輪亦有相同偶發紀錄，與 25 項無關（本輪未動權威伺服器或重連邏輯）；`npm run build` 通過（過程中曾因 `opening.ts` 跨模組 import 無副檔名在 node 測試下無法解析、改 `.ts` 副檔名後又觸發 TS5097——專案未開 `allowImportingTsExtensions`；最終改為與 23／24／26 項純模組同一做法：`opening.ts` 不 import 其他 src 模組，佔位名規則與勢力清單在模組內自帶、由測試交叉檢查與 public-record／sim.ts 一致，tsconfig 未動）。以名稱過濾跑 `tests/v2.test.mjs` 轟炸機／固定翼 10 項：9 過／1 敗，敗項「國語實幼海空加成」先前各輪已在乾淨基線確認為基線已有失敗，與 25 項無關。打包結果含新版開局文案與 `nanhai-open-public-invite`。`tests/art-assets.test.mjs` 本輪未計入：它在 HEAD 基線即失敗（測試 import 的 `PROCEDURAL_BUILDING_ART` 在 HEAD 的 `art-manifest.ts` 中不存在），與 25 項無關，未修。完整 `tests/v2.test.mjs` 未跑（套件過重，先前紀錄 850 秒未跑完；且 HEAD 基線即有 36 項失敗）。
- 仍未驗證：真實瀏覽器遊玩（首頁一次問完稱呼與公開邀戰、勾選後建房自動公開、稱呼不可辨識時被攔下並看到原因、手機版面、慢速網路下首頁與首戰素材優先載入、核能素材是否確實延後且不搶首戰載入）、戰局進行中才按「公開邀請」的 `toggleMatchmaking` 路徑仍直接用 `playerNickname()` 上架、未經開局驗證（匿名時仍可上架邀請，戰績端仍由 24 項擋下，列為後續收斂點）；統一驗證與發布待全部開發收尾後再做。

## 2026-12-26 匿名對戰不公開留紀錄（v1.790，開發中，未發布、未統一驗證）

- 實作 v1.782 第 24 項，本地工作樹，未推送、未部署。以下改動只針對 24 項，不含 25 項或其他功能、平衡與美術；未動 23 項（v1.784）的斷線狀態機、`src/v2/reconnect.ts`、快照守衛與命令去重，未動 22 項（v1.786）的 `src/v2/lobby.ts` 大廳流程，未動 26 項（v1.787）的停戰邏輯、20 項（v1.788）的航母編隊、21 項（v1.789）的船艦轉向與轟炸機修復（v1.785）的盤旋邏輯。共用邏輯只碰了 `src/v2/main.ts` 的邀請狀態回呼、訪客加入回呼、開戰快照、勝負事件與首頁戰績說明文案，皆為 24 項必須，原因見下。
- **盤點缺口**：公開戰績原本只看房間層級的 `publicMatch`（開戰時邀請是否公開），完全不檢查參賽者。客端 `recordPublicMatch` 只送地圖、名稱字串、勝隊、平局與秒數，沒有任何同意資訊；空白暱稱在 `setPlayerName`／`playerNickname()` 會變成「玩家」／「玩家 N」，伺服器再把空字串記成「匿名玩家」，匿名席位照樣進南海風雲錄。訪客以房號加入（非公開邀請）時也一樣：房主事後公開邀請、開戰，訪客的暱稱與城市（`share-city` 預設勾選）就會被記錄，訪客從未明確同意。Worker 的 `record-match` 只驗 `publicMatch`、地圖與勝隊，名稱只做去控制字元與截斷；城市只依加入當下是否公開＋是否勾選分享決定。Node 版 `server/signaling.mjs` 根本沒有公開邀請／戰績路徑（本機訊號服務只做 RTC 訊號），權威模式（兩套伺服器）也沒有 `record-match`、客端在權威局不送戰績，兩處本來就不記錄，符合 24 項故不動。
- **判斷規則（客端與 Worker 共用）**：新增 `src/v2/public-record.ts`（純邏輯，與 `reconnect.ts`／`lobby.ts`／`ceasefire.ts` 同一做法）：可公開辨識的名稱須非空白且不是系統佔位名——「玩家」「玩家 N」是未填暱稱的預設值，「匿名…」是空白名稱的代稱，「AI（席位 N）」是補位佔位；玩家若真的把暱稱取成這些字樣，為防洩漏一律視為匿名。`assessPublicRecord` 整場一致判斷：至少兩名真人、每名真人都有可辨識名稱且明確同意公開，任一不符整場不送出，不改為只記錄同意者；AI 補位席位不是參賽者，不參與判斷。
- **同意狀態的來源（加入當下，不溯及既往）**：房主在邀請上架時同意公開（`onInviteStatus` 記 `hostPublicConsent`，取消公開即清除）；訪客只在加入當下邀請已公開才算同意，房主在 `onPeerJoined` 以加入當下的公開狀態記一次，斷線重連不重設（23 項重連時邀請早已下架）。開戰時在 `beginMatch` 按席位快照整場同意狀態，結算時依快照判斷，不依當下人數——中途離線由 AI 接手的席位仍以開戰時的同意狀態為準，送出的戰績名稱也依快照的人類席位決定，不因即時 `hostHumans` 變動而把該席改寫成 AI 佔位。再戰（`startNextRound`）會重新快照。房間關閉／返回主畫面／取消公開邀請時清除同意狀態。首頁戰績區文案同步改為只有具名且加入時邀請公開的參賽者才留戰績、匿名對局不留紀錄；`share-city` 勾選框維持既有選項與預設（城市仍逐席依該選項決定），不另改預設。
- **Worker 雙重把關**：`server/signal-worker/src/index.mjs` 的 `join` 在房主狀態記 `clientConsent`（按 clientId，只記第一次加入）與 `seatConsent`（按席位，斷線重連換席位時沿用同一 clientId 的首次同意；空席被新玩家接手時改記新玩家），沒有 clientId 時無法確認同意一律視為未同意。`record-match` 寫入前新增整場檢查：佔位名以外的名稱須全部可辨識且至少兩名真人、每名非 AI 席位須有 `joinedWhilePublic === true`，任一不符整場拒絕並回 `match-recorded ok:false`（房主客端以狀態列與 toast 顯示原因）。城市沿用既有逐席 `publicLocation`（加入當下公開＋勾選分享才有），匿名席位因整場被擋而不會出現。未動邀請清單本身：匿名房主的公開邀請仍會以佔位名顯示在清單上（那是 22／25 項的邀請流程範圍），24 項只管戰績不送出。
- **測試**：新增 `tests/public-record.test.mjs` 7 項全過（佔位名判定、具名＋同意可記錄、任一匿名／未同意整場不記錄、真人不足兩名不記錄、AI 補位不擋整場、真人取 AI 佔位寫法仍視匿名、4 人局缺一不可）。`tests/public-record.test.mjs`、`tests/signaling.test.mjs`、`tests/lobby.test.mjs`、`tests/reconnect.test.mjs`、`tests/authority-reconnect.test.mjs`、`tests/ceasefire.test.mjs`、`tests/authority-ceasefire.test.mjs`、`tests/carrier-wing.test.mjs`、`tests/ship-turning.test.mjs` 連同本輪共 52 項全過；`npm run build` 通過，打包結果含新版戰績說明文案。`tests/signal-worker-e2e.mjs` 已更新：原先用「匿名玩家」當作會通過的戰績名稱，依 24 項改為「第二玩家」並同步改勝方斷言；新增匿名戰績拒絕案例（`ok:false` 且歷史不含「匿名玩家」）與「邀請公開前以房號加入」拒絕案例（事後公開、開戰仍拒絕，歷史不含該訪客）。
- **Worker E2E 尚未跑通，需再取得授權重跑**：`npm run test:signal-worker-e2e` 執行時在新增的 host4 案例失敗——`publish-invite` 回覆沒有 `published:true`（`tests/signal-worker-e2e.mjs:177`），原因是測試設計錯誤：2 席房已有 1 名訪客即為滿房，Worker 既有規則拒絕滿房公開邀請，與 24 項邏輯無關。已把該案例房間改為 4 席（留空席才能公開邀請）並加註原因，但重跑該 E2E 的授權逾時未獲回覆，依指示未重跑；**此處修正未經執行驗證**，需由上層確認授權後再跑一次 `npm run test:signal-worker-e2e`，通過才算 Worker 端收斂。完整 `tests/v2.test.mjs` 未跑（套件過重，先前紀錄 850 秒未跑完；且 HEAD 基線即有 36 項失敗，與 24 項無關）；瀏覽器 E2E（雙瀏覽器公開邀請對戰、匿名／未同意玩家結算後戰績不出現）亦未跑。
- 仍未驗證：真實瀏覽器遊玩（公開邀請對戰結算、具名＋同意者留戰績、匿名或公開前加入者整場不留戰績、手機版面）、權威房公開邀請戰績（目前權威局本來就不送戰績，維持不記錄）、長局與多人中的再戰戰績（roundId 區分沿用既有邏輯）；統一驗證與發布待全部開發收尾後再做。

## 2026-12-26 航母與船艦轉向／脫困（v1.789，開發中，未發布、未統一驗證）

- 實作 v1.782 第 21 項，本地工作樹，未推送、未部署。以下改動只針對 21 項，不含 24、25 或其他功能、平衡與美術；未動 23 項（v1.784）的斷線狀態機、22 項（v1.786）的大廳流程、26 項（v1.787）的停戰邏輯、20 項（v1.788）的航母編隊與轟炸機修復（v1.785）的盤旋邏輯。共用邏輯只碰了 `src/v2/sim.ts` 的 `move()`／`validTerrain()`／A* 尋路，皆為 21 項必須，原因見下。
- **上一輪殘留改動的處理**：上一輪已在 `src/v2/sim.ts` 的 `move()` 寫入標示 v1.789 的 6 處改動（A* 停滯時繞去深水、轉舵預算改以未減速船速計算、岸距轉向限制、近 180° 掉頭兩側各試一步、脫困步伐先試倒退、A* 停滯追蹤改以整條航線剩餘長度為基準），但沒有更新計畫文件、也沒有新增測試檔。檢查後確認這 6 處確為 21 項的、邏輯連貫且未造成新失敗，故**保留為基礎、不還原到 v1.788**，本輪在其上補完缺口、補測試、補本紀錄。
- **根因（實測定位）**：海峽地圖北岸有一處向南凸出的波浪岸線；航母船長 312、轉彎半徑 156，在岸距約 93–117 的水域船頭斜角（約 0.82 弧度）時掃掠淨距約 119–160，已超過岸距。死鎖有三層：其一，前進步伐不合法（往東岸距收斂、往東南岸線法線東傾使淨距漲得比岸距快），倒退則往岸邊走；其二，要轉向東西（低淨距方向）必須掃過船頭朝南（淨距 160）的姿態，轉舵掃掠檢查擋住；其三，船頭只在實際移動時更新（v1.687），船面對著目標卻動不了，下一 tick 算出完全相同的失敗步伐，永遠原地循環。直接航線另有蠕行問題：海岸細節波浪使岸距淨距在一步之內擺動數十單位，船在岸距 110 的水域每步都差 2–4 單位而被判不合法，只能前進一格、倒退兩格（每 3 tick 淨進 0.22 單位）；A* 鄰格也因此全數被封，展開僅 2 格就放棄，連航線都建不出來。
- **本輪補完（3 項）**：(1) 原地迴轉：船艦本 tick 零位移、未抵達、身處近岸區間（岸距小於該船型的 `navalApproachMargin`）且未被建築擋住時，以半速轉舵率原地把船頭轉向與岸線平行的方向（掃掠淨距最小），不移動、不瞬間轉向；只往掃掠淨距不增加的方向轉。觸發條件是「零位移＋近岸」，不是「已在包絡內」——實測死鎖時按當前位置算出的包絡仍為正，擋住步伐的是下一點法線轉動後的掃掠淨距。(2) 沿岸脫困轉向：迴轉時記下脫困方向（`movementCoastEscape`，取前方 48 單位岸距較大的那側），之後每 tick 改朝脫困方向轉向，直到駛出深水（岸距達進場邊界）或逾時 900 tick；否則迴轉爭取到的船頭會被下一 tick 的前進步伐重設回死鎖角度。抵達、換目標、新命令時清除。(3) 岸距寬容 5：`validTerrain()` 海域分支的 `shoreGap>=0` 改為 `>=-5`。clearance 已含 7 單位安全餘裕，寬容 5 後船體掃掠邊緣仍離岸至少 2 單位、船身中心仍在水中（`isLandAt` 另行檢查），不會觸岸或上岸；此寬容同時解開 A* 鄰格封死（東南鄰格差 4.0、西南差 2.8、前進一步差 2.1，皆在寬容內）。
- **測試**：新增 `tests/ship-turning.test.mjs` 6 項全過（航母海峽掉頭向西 623 tick 抵達、沿凸岸東行 314 tick、更貼岸 y=1650 東行 561 tick、南向深水 434 tick、戰艦／裝甲艦掉頭、運輸船東行；抵達前凍結 tick 皆為 0，全程船身中心不入陸）。`tests/ship-turning.test.mjs`、`tests/carrier-wing.test.mjs`、`tests/reconnect.test.mjs`、`tests/authority-reconnect.test.mjs`、`tests/signaling.test.mjs`、`tests/lobby.test.mjs`、`tests/ceasefire.test.mjs`、`tests/authority-ceasefire.test.mjs` 連同本輪共 45 項全過；`npm run build` 通過。`tests/v2.test.mjs` 兩項基線已敗的船艦轉向測試一併修復：海軍轉彎半徑表改為 `UNIT_TURN_RADIUS` 的 v1.774 設計值（運輸船 112→66、砲艇 82→48、快艇 70→41、戰艦 168→98、驅逐艦 184→108、裝甲艦 205→121，並補上航母 156；空軍值與實作一致不動），運輸船每 tick 轉舵上限改為 98/66；另修正測試本身的設計問題：半徑只在尚未對準目標時驗證（對準後每 tick 轉角只是剩餘角，快艇 -45° 轉向第 4 tick 由此虛算出 140，該問題在乾淨基線亦重現）。修復後兩項皆通過。以名稱過濾跑 `tests/v2.test.mjs` 船艦／移動相關 15 項：13 過／2 敗，2 敗（飛機飛越建築、船隻靠岸投影）以乾淨基線（3b478b4）重跑亦敗，確認為基線已有失敗，與 21 項無關。完整 `tests/v2.test.mjs` 未跑（套件過重，先前紀錄 850 秒未跑完；且 HEAD 基線即有 36 項失敗）。
- 仍未驗證：真實瀏覽器遊玩（玩家實際指揮航母掉頭／沿岸航行、狹水道會船）、手機版面、長局與多人中的船艦行為（多次掉頭、艦隊編隊、AI 航母）、群島地圖狹窄水道的航母轉向；統一驗證與發布待全部開發收尾後再做。

## 2026-12-26 航母七機編隊（v1.788，開發中，未發布、未統一驗證）

- 實作 v1.782 第 20 項，本地工作樹，未推送、未部署。以下改動只針對 20 項，不含 21 項（航母與船艦轉向／脫困）、24、25 或其他功能、平衡與美術；未動 23 項（v1.784）的斷線狀態機、`src/v2/reconnect.ts`、快照守衛與命令去重，未動 22 項（v1.786）的 `src/v2/lobby.ts` 大廳流程，未動 26 項（v1.787）的 `src/v2/ceasefire.ts` 停戰邏輯，未動轟炸機修復（v1.785）的盤旋邏輯。共用邏輯只碰了兩處，皆為 20 項必須：`src/v2/sim.ts` 的戰鬥開火（航母本身不再發射抽象投射物）與 `src/v2/art-manifest.ts` 的圖集型別（新單位需補佔位格）。
- **盤點缺口**：原本航母沒有真正的艦載機單位，只有一次抽象投射物（傷害 190、射程 560、冷卻 5 秒、濺射半徑 150）；無編隊單位、無出動／返艦／整補狀態、無集火（只有航母本身的一般目標）、無航母沉沒時的編隊處理、無編隊 UI 狀態。可重用：固定翼出擊系統（出擊秒數、返航、機場整補、待命盤旋，含 v1.785 盤旋修復）、快照／差量同步與重播皆以 `UnitState` 欄位為通用機制、權威伺服器直接 import `src/v2/sim.ts` 不需另寫鏡像。
- **混合式編隊**：待命／整補中的艦載機不是單位，只記在航母身上的 `carrierWingReady`（待命數）與 `carrierWingServicing`（整補佇列，`{slot, remaining}`）；出動後才成為真實單位，新單位型別 `carrier-plane`（時代 4、空域、成本 0、HP 90、傷害 12、射程 260、速度 190、冷卻 2 秒、人口 0，出擊秒數 42、轉彎半徑 170）。常數 `CARRIER_WING_SIZE=7`、`CARRIER_WING_SERVICE_SECONDS=6`（返艦整補）、`CARRIER_WING_REBUILD_SECONDS=30`（戰損重建）。七機齊射約 42／秒，與航母舊抽象投射物約 38／秒接近，未另做平衡調整。
- **出動與集火**：`updateCarrierWings(dt)` 每 tick 一次，僅用 tick／距離／id 等確定性輸入。舊存檔／手動建立、無編隊欄位的航母第一次見到補滿七架待命。集火目標優先：航母 `targetId` 指向的活敵目標（玩家或 AI 指定）即使在射程外也不改打別的，等航母靠近到射程內再出動；無指定目標時，在航母射程（560）內自動選可見敵方單位／建築，以 `COUNTERS.carrier` 計分（越高越優先），同分以距離、id 決定。出動時一次派出全部待命機，依席位 0–6 分配 `carrierSlot`，從航母周圍 48 單位處生成，`carrierState='sortie'`、續航 42 秒。航母改打新目標時，出動中的艦載機一律跟著換目標。相剋：艦載機對艦艇／建築較高（戰艦 1.25、驅逐艦 1.3、鐵甲艦 1.35、航母 1.2、主城 1.2），可被驅逐艦、截擊機、防空塔、防空砲車克制（1.4–1.5）。
- **返艦／整補／戰損／沉沒**：續航預留改以回航母距離計算，將盡時 `carrierState='returning'`，不去機場；靠近航母 75 單位內降落，單位移除，進航母整補佇列 6 秒，整補完轉待命、目標仍在範圍內即重新出擊。航母已沉沒時，返艦中的艦載機改走一般空軍返航（機場／待命盤旋），不直接墜毀；續航到期且航母已沉沒時亦同。被擊落的艦載機不立即重生，席位進整補佇列 30 秒後重建；航母本身也沉沒時不重建。玩家直接對返艦中的艦載機下令時，取消返艦改以出擊狀態執行新命令，續航照常走。航母本身不再發射抽象投射物：攻擊位置到達時只重置冷卻，避免與艦載機火力重複計算。AI 已會在時代 4 生產航母並編入艦隊，編隊管理在 sim 層所以 AI 航母自動受益；AI 通用空軍分派已排除艦載機，不覆寫編隊集火。禁止手動訓練艦載機（`trainFailureReason` 回傳「艦載機由航母攜帶，不需手動訓練。」）。
- **盤旋與美術／UI**：盤旋沿用 v1.785 轟炸機修復：`airOrbitRadius` 對艦載機下限為轉彎半徑×1.15（195.5），`airOrbitAngle` 改以自身相對盤旋中心角度＋前置角決定盤旋點；攻擊盤旋內在射程內即按冷卻開火，不要求先追到移動盤旋點。`SEA_AIR_ATLAS_CELLS` 增加 `'carrier-plane': 7`，沿用截擊機格；`render.ts` 以較小半徑 12 繪製（一般空軍為 18）；航母甲板上按待命數畫小三角（出動／整補中的不畫在甲板上）。`main.ts` 航母訓練提示改為攜帶七架艦載機、進入作戰範圍自動出動、可右鍵指定集火；選取航母時顯示「艦載機 待命 X／出擊 Y／整補 Z」；選取艦載機時飛行狀態包含「返艦整補中」。
- **存檔／快照／重播／多人**：編隊欄位皆為 `UnitState` 選填欄位，快照／差量／重播以通用機制同步；`restoreCheckpoint` 新增驗證：`carrierId` 須為同隊航母、`carrierSlot` 0–6 每艘航母唯一、`carrierState` 僅 `sortie`／`returning`、`carrierWingReady` 0–7、`carrierWingServicing` 席位唯一且剩餘秒數 0–30；待命＋整補＋出動機總數不超過 7。權威伺服器直接 import `src/v2/sim.ts`，不需另寫鏡像。
- **測試**：新增 `tests/carrier-wing.test.mjs` 12 項全過（航母初始七架待命且待命機非單位、艦載機不可手動訓練、射程內自動出動七機且席位唯一、射程外不出動、依目標類型先打運輸船而非戰艦、玩家指定集火後出動機跟著換目標、艦載機攻擊扣血且航母本身不再發射抽象投射物、續航將盡返艦整補 6 秒後重新出擊、航母沉沒時待命編隊隨艦消失且出動機不墜毀、戰損 30 秒重建後恢復七架、快照與差量還原編隊狀態且航母移動命令重播驗證通過、舊存檔航母第一次更新補滿七架待命）。`tests/reconnect.test.mjs`、`tests/authority-reconnect.test.mjs`、`tests/signaling.test.mjs`、`tests/lobby.test.mjs`、`tests/ceasefire.test.mjs`、`tests/authority-ceasefire.test.mjs` 連同本輪共 27 項全過；`npm run build` 通過（修復過程中曾有 2 項型別錯誤：`UNIT_ATLAS_CELLS` 需補艦載機佔位格、戰鬥區塊 TS 窄化使 `u.type==='carrier'` 被判不可能，後者以轉型後比對修復）。以名稱過濾跑 `tests/v2.test.mjs` 航母／空軍／海軍相關 17 項：16 過／1 敗，敗項「國語實幼海空加成」以乾淨基線（3b478b4）重跑亦敗，確認為基線已有失敗，與 20 項無關。完整 `tests/v2.test.mjs` 未跑（套件過重，先前紀錄 850 秒未跑完；且 HEAD 基線即有 36 項失敗）。
- **已知限制（既有問題，非 20 項造成）**：空軍攻擊盤旋中的重播雜湊驗證在乾淨基線即不同步（普通飛機 `aircraft` 攻擊戰艦的重播，原局雜湊 64c80943、重播雜湊 54aa03db，與 20 項改動前後完全相同），疑似移動路徑表等內部狀態不在快照內，超出 20 項範圍未修；本輪重播測試因此只驗證航母移動命令（無空戰），編隊狀態本身以快照／差量還原驗證。
- 仍未驗證：真實瀏覽器遊玩（玩家實際看見七架艦載機、甲板小三角、編隊狀態行）、手機版面、長局與多人中的編隊行為（多次出動／返艦／戰損重建、雙瀏覽器 P2P 同步實戰）、48 秒續航外的新一輪出動；統一驗證與發布待全部開發收尾後再做。

## 2026-12-26 多人一致停戰（v1.787，開發中，未發布、未統一驗證）

- 實作 v1.782 第 26 項，本地工作樹，未推送、未部署。以下改動只針對 26 項，不含其他功能、平衡與美術；未動 23 項（v1.784）的斷線狀態機、`src/v2/reconnect.ts`、快照守衛與命令去重，未動 22 項（v1.786）的 `src/v2/lobby.ts` 大廳流程，未動轟炸機修復（v1.785）的盤旋邏輯。共用邏輯只碰了三處，皆為 26 項必須：`src/v2/sim.ts` 的傷害攔截與重播動作、`src/v2/network.ts` 權威模式訊息白名單（放行停戰通知）、`src/v2/main.ts` 拆除命令的停戰提示。
- **盤點缺口**：原本沒有任何停戰機制：傷害集中在 `src/v2/sim.ts` 的 `damage()`，核爆走 `explodeNuclear()` 直接扣血（繞過 `damage()`），B-2 核倒數在 `update()` 內遞減；提議／投票類流程只有結算後的再戰投票（`RematchProposal`，30 秒逾時），戰局進行中無法提議；權威端有兩套伺服器（`server/authority.mjs` 與 `server/signal-worker/src/authority.mjs`），皆無停戰狀態；存檔／重播沒有停戰欄位。
- **提議與全員同意**：新增 `src/v2/ceasefire.ts`（純邏輯，不依賴 DOM，可單元測試，與 23 項的 `reconnect.ts` 同一做法）：可設秒數 30／60／120／300（預設 60，非法值歸一化），提議者建立時即已同意，選民為「仍在局內的真人席位」（至少 2 人），一人拒絕即告吹，重複／非選民投票無效，30 秒無人回覆自動撤回。戰場選單新增停戰控制列（秒數下拉＋提議／撤回按鈕＋狀態行，只在多人戰局顯示），收到他方提議時跳提示框（同意／婉拒，與再戰提示同一樣式）。
- **權威端與確定性 tick**：只有權威端能把提議變成停戰——P2P 由房主瀏覽器（客端提議先由房主在提示中決定，房主開案時房主即同意，2 人局房主一點頭即全員一致），權威房由伺服器（兩套伺服器皆實作同一邏輯）。生效時權威端以目前 tick 為 `startTick`，`endTick = startTick + 秒數 × 20`（每秒 20 tick），廣播 `ceasefire-started`；各端由快照還原同一區間，倒數是確定性的。
- **停戰期間規則**：`damage()` 開頭攔截，單位／箭塔／投射物／轟炸機投彈／拆除一律不扣血；`explodeNuclear()` 開頭攔截，核爆不發生、不留焦土；B-2 核倒數凍結（飛機仍可移動返航），恢復後才繼續倒數。移動、採集、生產、訓練、升級、聊天照常；拆除命令在客端 `act()`、房主動作處理、右鍵／觸控下令路徑與拆除按鈕四處都先攔下並提示「停戰期間不能拆除建築」。停戰橫幅（藍綠色，置於空襲／核彈橫幅之下）顯示剩餘秒數與規則，到 tick 自動恢復交戰並提示。
- **提議變更、離線／投降、倒數中斷線**：提議者改秒數時舊案作廢、開新案（全員重新投票）；選民離線或投降時進行中的提議作廢（不是改由少數人決定），房主、權威伺服器與投降動作三處都處理；已生效的停戰不受提議作廢影響，斷線者重連後由快照還原剩餘秒數（23 項的重連流程不動）。停戰進行中不能再開新提議；戰局結束時提議自動清除。
- **P2P／權威同步、存檔與重播**：停戰狀態進 `GameSnapshot`（`ceasefire: {startTick, endTick, durationSeconds, proposer}`），快照還原時驗證區間自洽（結束 tick 必須等於開始 tick ＋ 秒數 × 20，否則拒絕快照）；停戰開始／結束時欄位集合改變，差量同步退回整份快照傳送（與 `airRaidActive` 等條件欄位同一做法）。重播新增 `ceasefire` 動作（version 2 才接受，非法秒數拒絕載入），重播後狀態雜湊驗證通過。`src/v2/network.ts` 權威模式白名單放行 `ceasefire-proposal`／`ceasefire-progress`／`ceasefire-cancel`／`ceasefire-started`，否則客戶端收不到伺服器通知。
- **測試**：新增 `tests/ceasefire.test.mjs` 11 項通過（秒數驗證與歸一化、提議／全員同意／拒絕／重複投票、逾時與離線作廢、停戰期間步兵與箭塔零傷害且到 tick 自動恢復、移動照常／拆除無效／投降仍判定勝負、B-2 核倒數凍結、快照與差量還原剩餘秒數一致、重播雜湊驗證通過且非法秒數拒載）；新增 `tests/authority-ceasefire.test.mjs` 1 項（5 個情境）通過（全員同意生效且快照帶停戰區間、拒絕告吹、改秒數開新案、撤回後可再提、提議中投降作廢並判定勝負、停戰中再提議被拒、非法秒數歸一化）。`tests/reconnect.test.mjs`、`tests/authority-reconnect.test.mjs`、`tests/signaling.test.mjs`、`tests/lobby.test.mjs` 連同本輪共 27 項通過；`npm run build`（`tsc --noEmit`＋vite）通過。完整 `tests/v2.test.mjs` 背景執行超過 14 分鐘仍未跑完（與上一輪相同情況：套件過重，850 秒未跑完；且 HEAD 基線即有 36 項失敗）。改以名稱過濾跑與 26 項直接相關的 39 項（重播／快照／投彈／轟炸機／核爆／拆除／投降／checkpoint）：35 過／4 敗，4 敗（巡邏往返、戰略核武製造、拆除模式訊息、國語實幼海空加成）以 `git archive HEAD` 在乾淨基線目錄重跑同樣 4 項亦全敗，確認為基線已有失敗，與 26 項無關。
- 仍未驗證：真實瀏覽器遊玩（雙瀏覽器 P2P 提議／同意／拒絕／改秒數／撤回／離線／投降、權威房實戰）、手機版面（停戰橫幅與選單控制列）、長局中多次停戰；Cloudflare Worker 版權威伺服器為手動鏡像改動，`node --check` 語法通過且 `wrangler dev --local` 可啟動並回應 health，但未部署、未實戰驗證；統一驗證與發布待全部開發收尾後再做。

## 2026-12-26 公開邀請建房介面（v1.786，開發中，未發布、未統一驗證）

- 實作 v1.782 第 22 項，本地工作樹，未推送、未部署。以下改動只針對 22 項，不含 26 或其他功能；未動 23 項（v1.784）的斷線狀態機、`src/v2/reconnect.ts`、快照守衛與命令去重，也未動轟炸機修復（v1.785）的 `src/v2/sim.ts`。
- **盤點缺口**：原本建房、分享、公開、加入、等待區全部擠在首頁同一個 `network-panel`，沒有步驟階層；連線階段與下一步只靠底部一條 `#network-status`，會被大廳、挑戰、斷線等各路訊息覆寫；邀請可見性只有「公開邀請／取消公開邀請」按鈕文字，沒有狀態行；房號輸入沒有事前格式檢查，錯碼要等訊號服務回錯才知道；開戰按鈕被停用時沒說是誰還沒準備；「同意顯示城市」勾選框放在戰績區，與公開按鈕空間上分離。
- **階段列與下一步**：新增 `src/v2/lobby.ts`（純邏輯，不依賴 DOM，可單元測試，與 23 項的 `reconnect.ts` 同一做法）：`lobbyPhase`／`formatLobbyStage` 把流程收斂為步驟 1 還沒建立房間 → 步驟 2 建立／分享／加入（洽談中亦屬此步）→ 步驟 3 等待席位準備 → 步驟 4 全員已準備 → 戰局進行中，一行同時寫明階段、房主／席位（「你是房主」／「你是訪客 · 席位 N」）與下一步。首頁新增 `#lobby-stage`（`role="status"`），由 `renderLobbyControls()`、`onInviteStatus`、返回主畫面與取消應戰時刷新；23 項的斷線文案（transient／timed-out／room-ended）仍由 `setConnectionState()` 負責，不經此處。
- **畫面階層**：首頁標題改為「步驟 1 · 建立或加入真人房間」；加入面板標為「步驟 2 · 加入房間」；房號分享區標為「步驟 2 · 分享房號」；公開邀請清單標題改為「或從公開邀請加入」，明確它是輸房號之外的另一條加入路徑；暱稱欄標明「公開後才會顯示」。
- **邀請可見性**：房號分享區新增 `#invite-visibility`，`inviteVisibilityCopy` 只有兩種寫法——未公開（「只有拿到房號的朋友能加入」）與已公開（「首頁看得到房號與稱呼」，可帶剩餘分鐘）；公開／取消成功回覆時由 `onInviteStatus` 刷新。
- **房號事前檢查與未準備點名**：加入前先跑 `validateRoomCode`（空白、不足／超過 6 碼、含符號都先攔下並說明目前輸入了幾碼；小寫自動轉大寫），不送出挑戰也不動用訊號服務。大廳狀態列在未全員準備時加「尚未準備：A、B」，房主不用逐席對照席位表。
- **測試**：新增 `tests/lobby.test.mjs`（房號檢查、階段推導、階段文案、房主／訪客稱呼、邀請可見性）5 項通過；`tests/reconnect.test.mjs`、`tests/authority-reconnect.test.mjs`、`tests/signaling.test.mjs` 連同本輪共 15 項通過；`npm run build` 通過，打包結果含新階段文案。完整 `tests/v2.test.mjs` 未跑（上一輪紀錄：套件過重，850 秒未跑完；且 HEAD 基線即有 36 項失敗，與 22 項無關）。
- 仍未驗證：真實瀏覽器遊玩（玩家實際建房、分享房號、公開／取消、輸錯房號、等未準備者、手機版面）、雙瀏覽器 P2P 大廳流程、統一驗證與發布待全部開發收尾後再做。

## 2026-12-26 多人暫斷線重返戰場（v1.784，開發中，未發布、未統一驗證）

- 實作 v1.782 第 23 項，本地工作樹，未推送、未部署。以下改動只針對 23 項，不含 22、26 或其他功能。
- **三種斷線狀態區分**：短暫中斷（transient，60 秒內可重連）、重連逾時（timed-out，等待超過 60 秒，空席已由 AI 接手）、房間已結束（room-ended，不可重連）。三種狀態在戰場選單／戰鬥閘門、狀態列與網路品質徽章給玩家不同文案；房間已結束時隱藏「重新連線」按鈕並清除本機席位 token。狀態機與文案集中在新增的 `src/v2/reconnect.ts`（`RECONNECT_TIMEOUT_MS = 60_000`、`classifyRoomError`），可單元測試。
- **席位／身分保留**：P2P 訊號服務（`server/signaling.mjs`）改以 `clientId → peerId` 對照重連，同一玩家回到原席位；多人同時斷線時先重連者不再被分到第一個空席。原席位舊連線還在時由新連線接手，同一席位不會出現兩條連線。權威伺服器（`server/authority.mjs`、`server/signal-worker/src/authority.mjs`）席位重回仍憑 `reconnectToken`；token 指向的席位仍在連線時明確拒絕重複加入（`duplicate-seat`），沒有 token 只拿他人 `clientId` 不得佔用從未有人坐過的空席。
- **回合驗證與舊快照**：權威伺服器每開一局 `roundId` 加一，`start`／`snapshot`／`snapshot-delta`／`battle-audio`／命令回覆都帶 `roundId`；客戶端（`src/v2/main.ts`）在權威與 P2P 兩路都驗證 `roundId`，並以快照守衛（同一回合 tick 單調不減）拒絕舊快照覆寫新局；再戰／新局重置守衛。重連時清除待處理的遠端命令，避免舊命令逾時誤報。
- **重複加入與命令去重**：客戶端建立／加入房間進行中時拒絕第二次並行嘗試；房主對同一席位、同一回合、同一 `requestId` 的命令只執行一次，重送直接回傳第一次結果（`createActionDedup`）。
- **房間已結束通知**：房主離開或房間逾時，P2P 訪客收到明確的 `room-ended`（取代以往容易誤解的 `peer-left`）；權威房間不存在時回傳 `code: 'room-ended'`。既有 `tests/signaling.test.mjs` 房主離開期望已配合更新為 `room-ended`。
- **測試**：新增 `tests/reconnect.test.mjs`（分類、60 秒逾時、快照守衛、命令去重）、`tests/authority-reconnect.test.mjs`（roundId、token 重連、重複加入、冒用 clientId、不存在的房間），並在 `tests/signaling.test.mjs` 新增多人同時斷線重連測試。相關測試與 `npm run build` 通過；完整測試套件結果見本輪回報。瀏覽器 E2E（真實雙瀏覽器斷線／重連、60 秒逾時實測）與統一驗證尚未執行；Cloudflare Worker 版權威伺服器僅以手動鏡像改動，未以 wrangler 驗證。

## 2026-12-26 一般轟炸機生產完成後立即繞圈、無法控制（v1.785，開發中，未發布、未統一驗證）

- 2026-12-26 用戶回報：一般的轟炸機（不是 B-2）製造出來、生產完成後就立即一直不停繞圈圈，完全無法控制。不是打完目標後，也不是下達移動／攻擊命令後才發生。
- 根因（與 v1.757／v1.769／v1.776 相關但非同一處）：其一，轟炸機最小轉彎半徑 210 大於待命盤旋設計半徑 126 與攻擊盤旋約 136，轉彎率永遠追不上移動中的盤旋點，只能在大範圍不規則圓圈中追逐；其二，盤旋點相位由全域時鐘決定，與剛生產的轟炸機位置無關，修復前 30–40 秒量測仍標準差約 125、從未收斂；其三，攻擊開火被「在 1 單位內到達移動中的盤旋點」卡住，射程內目標的首顆炸彈約 7.1 秒才投下（HEAD 基線測試「轟炸機投彈命中後會造成範圍爆炸傷害」因此失敗）。三者疊加，使用者看到的就是生產後無限繞圈、命令與攻擊都沒有反應。
- 修復（僅 `src/v2/sim.ts`，只動一般轟炸機，不動 B-2、其他空軍、平衡與美術，未動 23 項邏輯）：新增 `airOrbitRadius`，轟炸機的盤旋半徑下限為轉彎半徑 ×1.15（241.5）；新增 `airOrbitAngle`，轟炸機改以「自身相對盤旋中心角度＋固定前置角 0.35 弧度」決定盤旋點，套用於待命（有／無機場）、攻擊盤旋與防禦守點盤旋；攻擊盤旋內轟炸機在射程內即按冷卻開火，盤旋只負責讓它持續飛行，不再要求先追到移動中的盤旋點。
- 驗證（本地，未發布）：生產路徑量測，轟炸機約 6–7 秒後收斂到半徑 228 的穩定待命圓（標準差 0），修復前從不收斂；待命 12 秒後下達移動命令可抵達（近處 254 單位約 6.2 秒）；攻擊首顆炸彈改為 0 秒投下，30 秒內摧毀 430 血目標。新增 `tests/v2.test.mjs` 兩項回歸測試（待命盤旋穩定收斂、待命後移動命令可抵達），連同既有投彈測試皆通過；`npm run build` 通過。相關測試對照：`固定翼|防禦|守衛|巡邏|B-2` 模式 11 過／10 敗，與 HEAD 基線完全相同，10 敗皆為基線已有失敗；`tests/reconnect.test.mjs`、`tests/authority-reconnect.test.mjs`、`tests/signaling.test.mjs` 9 過／1 敗，敗項為 authority 重連測試偶發伺服器封包逾時，重跑即通過。完整 `tests/v2.test.mjs` 套件過重，850 秒仍未跑完（被 timeout 中斷，0 項計入），與 23 項時相同情況；以分段模式對照基線無新增失敗。
- 仍未驗證：真實瀏覽器遊玩（玩家實際選取、下令、觀感）、長局與多人對戰中的轟炸機行為、48 秒續航返航整補後的再出擊盤旋；統一驗證與發布待全部開發收斂後再做。

## 2026-12-25 Pages 候選版建置修正與發布回讀（v1.783）

- 首次推送的候選 SHA `a9e40a678c5b77509b77d6da30c016ff4c6a80a7` 之 Pages build 在 TypeScript 檢查失敗：Renderer `unitSprite()` 透過載入備援遞迴呼叫自身，推論回傳型別觸發 TS7023。
- 為遞迴繪圖函式明確標註 `boolean` 回傳型別；沒有改變遊戲流程。修正後 SHA `4ebca1282312fdbc1a4bd8fbbaf85db481c369d2` 的 Pages run `51767341654` build/deploy 均成功；公開首頁、主 JS 和 CSS 均 HTTP 200，主 JS 含本輪遊戲程式文案。
- 目前候選版已公開；因使用者要求暫停新增功能，且既有清單仍有未收斂項，本輪未跑統一測試。v1.781 的長牆建造預覽上限仍列下一輪修正。

## 2026-12-25 暫停新增功能並發布目前候選版；追加多人與航母待辦（v1.782）

- 依使用者最新指示，先停止擴充遊戲功能，將目前已完成的本機開發候選版提交、推送並發布到 GitHub Pages。此發布只代表候選版上線，不代表既有功能已統一測試或驗收；本輪不執行統一測試。
- 以下 7 項依使用者提供順序接在既有開發清單之後，編號 20–26；保留全部既有待辦，不取代目前候選版內容：
  20. **航母七機編隊**：航母攜帶七架可辨識的小型艦載機；敵方目標進入航母有效作戰範圍後，艦載機可自動出動並依射程、目標類型及返艦狀態作戰；玩家可指定集火目標。明確飛機出動、攻擊、返航、整補和重新出擊狀態，並與航母受損／沉沒、存檔、重播及多人同步一致。
  21. **航母與船艦轉向／脫困**：修正航母及其他船艦卡住；船艦以連續、較慢的船體迴轉轉向，不套用飛機繞目標盤旋。保留完整船體掃掠碰撞、近岸安全距離與障礙繞行，避免靠停住或瞬間轉向解決卡船。
  22. **公開邀請建房介面**：重整建立、公開、分享邀請與加入房間的畫面階層和操作回饋，明確顯示連線階段、房主／席位狀態、邀請可見性、房間代碼及下一步，降低建立真人連線的操作歧義。
  23. **多人暫斷線重返戰場**：區分短暫網路中斷、重連逾時和房間已結束；保留身分／席位、回合 ID、權威快照與待處理狀態，重連成功後恢復原戰場；避免重複加入、舊回合快照覆寫新局或錯誤重播命令。需涵蓋 host／guest 與既有 P2P／權威模式。
  24. **匿名對戰不公開留紀錄**：未提供可公開辨識名稱、以匿名參賽的對局不送出公開戰績；有明確同意公開的具名參賽者才依既有隱私選項記錄。多人同局的紀錄條件需以參賽者同意狀態及整局可公開性一致判斷，不洩漏暱稱、城市或匿名席位資料。
  25. **開局稱呼／公開邀戰與素材排程**：首頁開始時清楚詢問玩家稱呼及是否公開邀戰，讓選擇和輸入在同一開局流程完成；同時優先載入首頁及首戰立即會顯示的素材。把核能時代等後期內容排至背景分批載入，按本局規則和參戰勢力去重，不在畫面展示工程術語或背景補載進度。
  26. **多人一致停戰**：提供提議／同意／拒絕和可設定停戰秒數；所有仍在局內的玩家均同意後，權威端以確定性 tick 啟動停戰倒數，期間雙方不能造成傷害或摧毀建築，移動／聊天規則明確；到時自動恢復交戰。需處理提議變更、玩家離線／投降、倒數中斷線，以及 P2P／權威同步、存檔與重播。
- 新增待辦排在既有 v1.776 清單項目之後，依 20–26 順序開發；目前只推送現有候選版，不在本次實作上述新功能。

## 2026-12-25 長城線施工不再截斷 64 段（v1.781，開發中）

- 起點至終點建牆原依牆段間距計算數量，但硬上限 64 段；地圖最長斜線超過該數量時，平均段距會大於牆身拼接間距，留下牆線缺口。
- 移除固定段數上限，按地圖內實際起終點距離及牆／門半徑計算完整段數，保持相鄰間距與既有逐段資源、施工及回報流程。地圖邊界限制線長，不需要任意截斷。
- 發布前覆核發現建造預覽仍保留 64 段上限；候選版的長線預覽可能少畫／疏畫，但正式送出的段數已不截斷。預覽同步修正列為下一輪開發項，故本項仍是未收斂。
- 未測試、建置或實際拉線；全地圖長對角線、資源不足時中途停止、轉角／城門拼接與多人逐段命令待統一驗證。

## 2026-12-25 巡邏守備範圍與清敵返線規則源碼覆核（v1.780，已實作未發布）

- 靜態追蹤 `command()` 到單位更新：攻擊姿態會搜尋較大半徑並追擊；防禦記錄守點，地面單位只在武器射程內攻擊並返回守點；巡邏在雙端點間切換，僅選巡邏線 180 世界單位內且武器射程可及的目標，目標被清除後接回原巡邏線。未看到需要改動模擬規則的缺口，這些本地程式仍未發布／驗證。
- 此項的未完成工作改為收斂發布版本與最終統一驗證，不重寫已存在的指令系統；若統一驗證發現偏離，再按可重現狀態修正。

## 2026-12-25 轟炸彈繪製移除多餘前方線段（v1.779，已實作未發布）

- 覆核目前 Renderer 的 bomber projectile 分支，投彈只畫彈體與地面陰影，沒有多畫前方／下墜線段；攻擊航線由獨立固定翼飛行邏輯處理。此修正已在目前本機程式，使用者仍可能在舊發布版看到線條。
- 尚未發布或驗證投彈方向與實際畫面；待候選版發布後一併檢查不同機型與投彈角度。

## 2026-12-25 觸控依巨神兵完整機身命中選取（v1.778，開發中）

- 模擬選取區已涵蓋巨神兵機身（中心左右 108、向上 210、向下 38 世界單位），但手機／平板 `runTouchTap` 另用單位落腳點周圍 52 倍率像素預先判斷；點到軀幹或頭部時，觸控分支不呼叫模擬的完整選取區，因此看起來只能點腳。
- 新增共用 `selectableUnitAt` 命中解析，供一般選取、同兵種快速選取與觸控點擊沿用同一個遮擋排序和 hitbox；移除觸控專用的中心圓形預判。滑鼠選取規則與巨神兵碰撞範圍不變。
- 未測試、建置或實機操作；巨神兵頭／軀幹／腳點選、重疊單位、雙擊同兵種及不同縮放待功能收斂後統一驗證。

## 2026-12-25 困難 AI 依威脅耐久與反制效率分派守軍（v1.777，開發中）

- 困難 AI 原本只按「每個來襲敵人目前分到幾名守軍」輪流分派，沒有計算敵人耐久、守軍對該兵種的克制效率，也未把敵人距離被威脅據點的遠近納入優先度；重型威脅可能只分到與普通單位相同的守軍數。
- 困難模式現在依候選守軍的單位傷害、反制係數和敵人耐久估算所需人數，結合已分派比例、守軍至敵軍距離及敵軍至受威脅據點距離分配目標；目標與守軍 ID 仍作穩定排序。標準／容易沿用原本輪流分派，多人規則不變，不新增資源或單位。
- 未測試、建置或執行戰鬥模擬；重型敵軍、多點遭襲、守軍兵種組合、不同難度及多人同步待開發收斂後統一驗證。

## 2026-12-25 驗收補充：玩家語氣、指令規則與戰術細節（v1.776，開發中）

- 本次回報在第二個「二」之後仍列出獨立問題；按實際內容拆成 **19 項**追蹤，不因 v1.769 已有相似分類就視為完成。所有本機程式改動仍是未發布開發版，待候選版發布後統一驗證。
- **玩家介面／時代**：開場載入提示改成戰役世界內的說法，移除「必要圖片、件數、百分比、解碼」等工程訊息；非必要圖像只在背景補載，不對玩家顯示「補齊戰場圖像」。時代升級面板列出每個前置條件、需求量、目前量與尚缺數量。完成條件是遊戲訊息可讀、失敗原因具體且升級條件與模擬規則一致。
- **城牆**：以起點至終點畫出連續防線，沿線逐段施工及顯示進度；採用正式點陣素材，含直線、端點、轉角、分岔與城門，不以 SVG 作完成外觀。現有拉線骨架、WebP 牆／門及轉角碰撞已接入；仍要收斂接縫、段距、施工過程外觀與各角型。
- **AI 與指令**：提高 AI 經濟、編隊、反制、目標選擇和多線協同，難度須來自決策及可負擔的兵力，不使用免費資源。攻擊命令持續追擊指定敵人；防禦命令守在指定點，只在守備範圍內交戰；巡邏沿兩點路線往返、只在路線周邊接敵，清敵後回原巡邏線。需保留命令狀態轉移一致性，不讓防禦變成無限追擊。
- **船艦／轟炸機／航程**：船隻縮小轉向弧，沿用船體碰撞和航線脫困約束。轟炸機投彈軌跡移除炸彈前方多餘線段；攻擊全程維持固定翼航線，不可懸停；拆除命令須能轟炸合法己方建築並回報命令狀態。固定翼航程耗盡後返機場、整補後才能再次出擊，涵蓋沒有可用機場時的可見待命規則。
- **拆除／核電廠**：拓荒者要有可用拆除命令，且能拆合法己方建築。完成的核電廠被拓荒者拆除或被任何軍隊摧毀至零耐久，都採相同爆炸結算；施工未完成的核電廠不引爆。v1.770 已改共用結算、v1.771 已修 B-2 常規拆除分支，仍需把一般轟炸機完整命令到命中結算鏈收斂。
- **單位／治療／返修**：巨神兵破壞核電廠後能離開爆坑，整個機體圖像均可選取；教會訓練神父治療受傷單位，不再派拓荒者；受傷機甲可到工坊並按時間修復。巨神兵脫困與工坊返修已有局部實作；全身選取、神父單位／治療流程及返修完成流程仍須落地。
- **多人邀請／核爆**：公開邀請入口以節制的脈動亮光提高辨識度；受邀者接受或拒絕前可進邀請聊天室先交談。核爆使用高解析點陣、多層閃光／衝擊／火球／蘑菇雲及地表反應；主堡被摧毀時先完整播完動畫再顯示勝負。邀請聊天室及核爆素材已各有局部實作，仍需整合狀態和演出時序。
- **優先開發順序**：①改完玩家可見載入文案並確保背景補載靜默、升級條件完整顯示；②收斂攻擊／防禦／巡邏狀態；③完成拓荒者及轟炸機拆除鏈與核電廠共同結算；④固定翼不中斷攻擊、投彈線條及返航整補；⑤船隻轉彎與牆線／美術；⑥巨神兵選取脫困、神父與機甲返修；⑦提升 AI 多線決策；⑧公開邀請聊天室；⑨核爆及終局演出。按項目依賴交錯實作，所有已知開發收斂後發布 Pages，再對該發布版本統一測試。
- **延續開發**：v1.777 已處理困難 AI 多點威脅分派，v1.778 已讓觸控沿用巨神兵完整機身選取區；這兩項仍未發布／驗證。固定翼一般轟炸攻擊／返航、神父治療、邀請互動與其餘項目依本節順序持續開發，驗證留至開發完成後。

## 2026-12-25 B-2 核倒數優先完成後再返航（v1.775，開發中）

- B-2 續航進入返航門檻時，空軍狀態會在核倒數分支之前設定 `airReturning` 並提前結束 tick；若已發射的 10 秒核倒數尚未結束，後續返航分支可能持續截斷倒數更新。
- 已進入核打擊倒數的 B-2 暫緩續航強制返航；倒數及核爆落點照常完成，爆炸後再設定 `airReturning` 並接上機場整補／無機場盤旋流程。倒數前的續航返航門檻仍照常生效。
- 未測試、建置或執行核警報情境；倒數跨返航門檻、攔截、機場損毀、落點、多人與重播同步待統一驗證。

## 2026-12-25 船艦操舵半徑再縮一輪（v1.774，開發中）

- v1.751 已縮小船型操舵半徑；本輪仍按玩家回報的大型船轉向圈過寬，依現有各型數值再下調約 12%：運輸船 76→66、砲艇 54→48、快艇 46→41、戰艦 112→98、驅逐艦 123→108、裝甲艦 138→121、航母 178→156。
- 船體掃掠碰撞、岸距安全包絡、障礙 A* 航線及受阻脫困規則不變；速度與船體尺寸不變。
- 未測試、建置或跑航路；急轉、掉頭、追擊移動目標、窄水道、近岸脫困與航母操舵待全體開發收斂後統一驗證。

## 2026-12-25 機甲工坊返修命令對齊可見圖像（v1.773，開發中）

- 機甲工坊渲染寬 150–200 世界單位，但返修命令原只接受中心半徑 68；點選可見工坊外緣會變成一般移動，巨神兵不會開始返修。
- 返修命令改與拆除命令共用依實際建築繪製寬度計算的命中半徑；有多座工坊重疊時選擇最近者，等距依建築 ID 穩定排序。返修速度、工坊可用條件、完成提示與存檔狀態不變。
- 未測試、建置或發布；待統一驗證各工坊圖像尺寸、重疊建築、返廠路徑、多人命令及返修完成狀態。

## 2026-12-25 B-2 核打擊倒數期間保持撤離飛行（v1.772，開發中）

- B-2 到達核打擊位置後進入 10 秒倒數；倒數更新分支原本只扣時間並清空目標，沒有呼叫移動，因此核彈來襲期間會停在半空。
- 倒數期間現在持續撤離：有可用機場時先飛向整補航點，接近後沿機場周邊固定翼盤旋；沒有可用機場時沿既有待命中心盤旋。倒數、攔截窗口、爆炸落點及核彈狀態不變，爆炸後仍續接返航／待命流程。
- 未測試、建置或播放畫面；待統一驗證倒數中的航跡、攔截、機場摧毀／重建、核爆時序與多人同步。

## 2026-12-25 B-2 拆除改走常規投彈（v1.771，開發中）

- 拆除命令原本會被 B-2 專用核武分支覆蓋：沒有核彈時無條件清除目標；有核彈時抵達射程就啟動核打擊。結果是 HUD 接受拆除命令，B-2 卻不會以拆除方式處理己方建築。
- B-2 執行明確拆除命令時保留己方建築目標，走一般轟炸機炸彈／範圍傷害結算，按一般轟炸機拆除傷害計算，並保留已裝載核彈；拆除期間採固定翼繞行攻擊航線，不停在目標上方。無拆除命令的 B-2 仍只依原有核任務攻擊。核電廠被拆除歸零仍依 v1.770 共用規則引爆。
- 未測試、建置或發布；需於統一驗證涵蓋 B-2 有／無核彈、機場整補後續拆、己方不同建築、核電廠連鎖及改令取消。

## 2026-12-25 核電廠拆除方式共用引爆結算（v1.770，開發中）

- 使用者指出拓荒者拆除己方核電廠不爆、軍隊攻擊摧毀卻會爆；`damage()` 原本把 `demolish && type==='worker'` 當成受控停機特例，導致同一座完工核電廠依執行單位產生不同結算。
- 移除工人拆除豁免：完工核電廠耐久歸零時，不論來源是拓荒者拆除、軍隊攻擊或其他傷害，都呼叫同一核爆流程；未完工核電廠仍不引爆。這取代 v1.756 的工人受控停機規則。
- 尚未測試、建置或發布；核爆連鎖、拓荒者施工狀態、多人同步及終局演出仍留待全體開發收斂後統一驗證。

## 2026-12-25 新增 18 項實測修正條件（v1.769，開發中）

- 這批是新的補充回報，併入同一份工程待辦；保留 v1.754／v1.760 原始紀錄，不以相似標題當成完成。以下完成條件要落到程式和遊戲內回饋，並在發布候選版後統一驗證。
- **玩家介面**：載入文案用戰役／集結語氣，不把檔案、解碼、進度百分比等內部術語當玩家提示；非必要圖像載入完全在背景進行，不顯示「補齊戰場圖像」或背景補載進度。升級面板逐項列前置時代、設施、資源需求、目前數量與差額，不能只顯示籠統失敗原因。
- **建造與拆除**：城牆由兩點形成連續防線，按段施工，含 WebP 牆身、城門和可辨識轉角；拓荒者與轟炸機都能對合法己方建築執行拆除並收到狀態回饋。完成的核電廠不論由拓荒者拆除或軍隊摧毀，耐久歸零都走同一核爆結算；未完工核電廠不引爆。這項新回報取代 v1.756「拓荒者受控拆除不爆」的舊規則。
- **戰術與載具**：攻擊追擊、防禦守點、巡邏只在巡邏線範圍接敵且交戰後回線；船艦轉向縮小迴旋；轟炸機投彈不畫多餘前方線段，攻擊期間持續飛行，目標拆除任務能命中結算；固定翼耗盡出擊航程後回機場整補再出發。
- **對手與單位**：AI 以更好的經濟、反制、集結與目標選擇提高難度；巨神兵核電廠戰後能脫困，整個機體都可點選；教會派神父治療；受傷機甲可返工坊並按時間修復。
- **多人互動與演出**：公開邀請入口做節制的呼吸／閃光提示；受邀者先進房聊天室交談，再自行決定接受或拒絕。核爆使用高解析點陣素材、分層衝擊與地表反應，主堡毀滅要等完整演出後才呈現終局。
- **開發順序**：①收斂升級條件與玩家可見載入；②完成建築點選拆除、拓荒者／轟炸機任務和核電廠規則；③收斂攻防巡邏、船艦轉向、轟炸機不中斷飛行及固定翼返航；④完成牆線與轉角美術；⑤補巨神兵選取／脫困、神父與機甲返修；⑥持續提升 AI；⑦完善公開邀請洽談；⑧整合核爆終局演出。所有工程收斂後發布 Pages，再對同一發布版本統一測試。
- 程式已包含玩家語氣的開局／先鋒集結文案、背景素材補載不更新玩家進度條，以及升級卡的資源現況／差額、前置時代和研究阻擋原因；這些均是本地未發布實作，仍待候選版統一驗證。其餘條件按上列順序持續開發；眼前程式焦點仍是轟炸機指定己方建築的飛行、投彈與拆除結算鏈。

## 2026-12-25 拆除命令點選範圍對齊建築圖像（v1.768，開發中）

- 拆除命令原本所有建築只接受中心半徑 `BUILDING.radius + 18`，但部分點陣圖繪製得更寬：機甲工坊圖像寬 180 世界單位，舊命中半徑只有 68；礦坑／石礦圖寬 130，舊半徑 53。玩家點到可見建築外緣會收到命令失敗，飛機本身未必是受阻原因。
- 新增依 Renderer 實際建築圖像寬度計算拆除點選範圍；先以最近己方建築決定點擊目標，再拒絕主城，避免游標落在主城圖上時誤選附近建築。所有單位共用此命令解析，拆除移動、投彈與核電廠結算不變。
- 未測試、建置或發布；建築相鄰重疊區、圖像透明邊界及不同縮放下的命中仍待統一驗證。

## 2026-12-25 困難 AI 依威脅規模擴編反制兵（v1.767，開發中）

- v1.763 已加快困難 AI 的節奏，但它對可見敵軍的反制兵需求仍封頂五名；可見敵機的防空車上限為六輛，面對大型空軍編隊時反應兵力不足。
- 困難模式反制兵需求比例由 1.35 提至 1.7、單一兵種需求上限由 5 提至 7；對騎兵近襲時沿用相同上限。敵機數量對應防空車上限由 6 提至 8。仍依可見敵軍兵種、陣營克制、存活／排隊兵力、可用兵營與既有資源判斷，不產生免費單位；其他難度與多人規則不變。
- 未測試、建置或發布；多威脅同時來襲的編成比例及可反制窗口待統一驗證。

## 2026-12-25 牆角渲染與碰撞使用相同連接軸（v1.766，開發中）

- v1.765 已讓牆角／分岔補畫多個方向的牆身，但模擬原本仍只按單一平均軸計算牆段距離與法線，會造成畫面有牆、尋路卻可能穿過另一向牆身。
- 模擬現在依相同鄰接軸向求牆段聯集距離，並以最近牆面法線計算船體／單位淨距；轉角多出的畫面牆身同步納入逐步碰撞與 A* 尋路。城門保持單一主要軸，巨神兵／飛機越牆及友軍通行己方門規則不變。
- 未測試、建置或發布；直角／斜向轉角、密集交叉、船艦靠牆與門洞通行待統一驗證。

## 2026-12-25 牆線轉角與分岔依連接方向呈現（v1.765，開發中）

- 單一牆段原本只以相鄰構件平均出一個方向；垂直轉角會互相抵消後退回最近鄰方向，拐角／T 字接點可能缺少另一向牆身。
- Renderer 現在按鄰接牆段的無向軸向去重；直線相鄰段仍只畫一向素材，牆角與分岔會在同一節點補畫各自方向的正式 WebP 牆段。門仍依主要防線方向呈現。施工進度遮罩、選取框與未解碼備援同步跟隨各方向。
- 此版本初步只改渲染；v1.766 接續同步模擬碰撞與尋路幾何。整體尚未測試、建置或發布。

## 2026-12-25 牆線預覽使用正式牆門素材（v1.764，開發中）

- 牆／門拉線時，Canvas 預覽原本用薄矩形表示每一段，完成後才切換成 WebP 實際外觀，預覽與落成樣式不一致。
- 現在沿預覽線按實際段距繪製已接入的牆段／城門 WebP，依拉線角度旋轉；素材尚未解碼時保留原矩形備援，無效位置以受限圖像遮罩染紅。正式建造與碰撞規則不變。
- 未做畫面／觸控驗證、未測試、建置或發布；轉角拼接、連續牆段重疊尺度及低載入速度仍待整體收斂。

## 2026-12-25 困難 AI 加快擴張與攻勢（v1.763，開發中）

- 困難模式雖已成為新單人局預設，但其攻勢與戰略出擊時間仍留有長空檔。困難 AI 決策週期由 1.5 秒縮至 1 秒；時代節奏係數由 0.84 調至 0.78；常規總攻由 600 秒提前至 480 秒，海軍出擊由 300 秒提前至 240 秒，空軍出擊由 450 秒提前至 360 秒，群島登陸由 240 秒提前至 180 秒。
- 困難 AI 拓荒者目標增加 1 名、受威脅據點防禦塔目標增加 1 座，沿用既有資源與施工限制，不提供免費資源；標準／容易及多人規則不變。
- 未測試、建置或發布；攻勢窗口、群島經濟與玩家可反制時間留待開發收尾後統一驗證。

## 2026-12-25 牆段與城門點陣素材狀態覆核（v1.762，開發中）

- 目前程式已在 `art-manifest.ts`、背景預載與 `render.ts` 接入非 SVG WebP 牆段及雙扇城門；它們會依相鄰防禦構件方向旋轉，未載入時保留 Canvas 備援。素材檔已存在且仍是未提交產品工作的一部分。
- 這不代表城牆整項完成：轉角仍由直線段旋轉銜接，尚無專用轉角素材；素材重疊、長線視覺連續性、建造中外觀及碰撞仍待整體收尾後驗證。後續焦點由「補牆段／門素材」修正為「補轉角銜接並收斂牆線外觀」。
- 未測試、建置或發布。

## 2026-12-25 單人 AI 預設提高至困難（v1.761，開發中）

- 最新實測指出單人對手仍偏簡單；先前預設標準難度雖高於舊預設容易，但仍未達到玩家期待。新單人戰局現在預設選擇「困難」，玩家仍可主動改選標準或容易。
- 困難模式沿用既有更密集 AI 回合、較早升級／空海出擊、更快拓展人力與較高反制兵力邏輯，未加入資源作弊或改動多人規則。
- 本輪未測試、建置或發布；AI 對局強度及三種難度差異留待所有開發完成後統一驗證。

## 2026-12-25 再次確認的 18 項實測修正（v1.760，開發中）

- 本次列出的 18 項與 v1.754 已登錄的驗收問題相同，沿用原清單並按同一開發順序追蹤，不新增重複待辦。它們仍屬未發布候選版的工程工作；已有局部程式改動不代表整項完成或已驗證。
- **介面與載入**：玩家文案改用遊戲內語氣；非必要圖像補載保持背景靜默；升級卡列出全部條件、現況與缺額。v1.706／v1.734 已有第一輪介面調整，仍待其他載入來源與升級阻礙收斂。
- **建造與拆除**：城牆採起訖點拉線、沿線逐段施工；非 SVG WebP 牆段與城門已接入，專用轉角銜接仍待收斂；拓荒者拆除、轟炸機拆己方建築與核電廠拆除規則要一致。v1.717 已有線段施工骨架，v1.714／v1.756 已有拆除及核電廠規則；轟炸機實際任務結算仍待收斂。
- **戰術與移動**：攻擊追擊、防禦定點、巡邏只在路線附近接戰且戰後返線；船舶縮小轉彎弧；轟炸機修正投彈拖線、攻擊停滯及拆除；固定翼依航程返機場整補。v1.709–v1.757 已改多段規則，剩餘交戰、轉彎及任務續接案例仍列開發待辦。
- **單位、AI 與對戰**：提高 AI 決策與協同；巨神兵爆坑後脫困且全身可選；教會派神父；受傷機甲返工坊按時間修復；公開邀請提示清楚並提供接受前聊天室。相關程式已有分段實作，仍需補完工坊流程、AI 策略深度及多人狀態收斂。
- **終局演出**：核爆需要完整華麗演出並在主堡毀滅後播完再結算。v1.759 已加入高解析關鍵畫格，仍待演出、音效與結局時序整合。
- **下一步**：延續轟炸機拆除己方建築的完整任務鏈，檢查命令接收、飛行／返航暫存、投彈命中及拆除結算；再依 v1.754 順序處理牆線轉角銜接、單位返修與其他未完成項。開發期間不做統一測試；全部開發收斂後發布 GitHub Pages，再對發布 SHA 統一驗證。

## 2026-12-25 核爆高解析關鍵畫格（v1.759，開發中）

- 新增原創 2×2 核爆關鍵畫格 WebP：引爆閃光、火球、升騰蘑菇雲、冷卻煙雲。來源每格約 627px，是原 4×4 圖集每格約 313px 的兩倍；runtime WebP 約 372 KiB，保留透明通道。
- Renderer 改為四個關鍵畫格於既有 7.2 秒演出中連續交疊淡化，與 Canvas 閃光、衝擊波、地面氣浪、火舌、煙柱及餘燼共同演出。已檢視素材合成於戰場底色的透明邊緣；遊戲內動畫及多人同步尚未驗證。
- v1 圖集保留作為歷史資產，但已從 V2 active manifest 與載入 URL 移除。本輪未測試、建置或發布。

## 2026-12-25 巨神兵核爆後脫困（v1.758，開發中）

- 完工核電廠核爆後，若巨神兵在爆心附近重傷存活，模擬會從爆心外側尋找最近的可行走、非焦土、未被建築堵住的位置，改下撤退航點並清除舊攻擊／拆除路線，避免留在永久焦土內。
- 其他倖存單位的焦土脫困規則不變。本輪未測試、建置或發布；巨神兵核爆遭遇與其他實測項目仍待統一驗證。

## 2026-12-25 固定翼空中待命盤旋（v1.757，開發中）

- 偵察機、截擊機、轟炸機與 B-2 在沒有追擊目標或目前目標遭摧毀後，改以確定性待命航點持續盤旋，不再停在半空。玩家重新下達命令時清除舊待命點；舊有無機場返航待命沿用同一狀態欄位。
- 舊 checkpoint 對 `airHoldPoint` 的驗證已放寬至所有具有限航程的固定翼單位，航點仍須在戰場內。此輪未測試、建置或發布；攻擊航線與返航情境仍待最終統一驗證。

## 2026-12-25 核電廠拆除結算（v1.756，開發中）

- 拓荒者以拆除命令處理己方完工核電廠時，視為受控停機，不觸發核爆；軍事單位以武力摧毀完工核電廠時仍觸發核爆。未完工核電廠不引爆。此規則收斂玩家回報的兩種拆除結果差異。
- 未測試、建置或發布；轟炸機拆除己方建築、空襲返航後續接任務及核爆動畫仍留在開發清單。

## 2026-12-25 神父單位身份與素材（v1.755，開發中）

- 教會自動派出的治療者已改為獨立 `priest` 單位，不再是帶 `healer` 標記的拓荒者；名稱、人口、治療對象、選取／命令限制與教會生產介面已同步調整。舊 checkpoint／replay 仍接受既有 `worker + healer` 格式，讓舊治療者沿用相容邏輯。
- 新增專屬透明點陣 WebP 神父素材並接入 renderer 與 ACTIVE art manifest；更新來源及 provenance 紀錄。遊戲內尺寸、方向觀感、多人同步和存檔重播仍待全體功能開發完成後統一驗證。
- 本輪未執行測試、建置或發布。新增加的 18 項玩家回報仍依 v1.754 開發順序處理。

## 2026-12-25 新增玩家實測改善清單（v1.754，開發中）

使用者新增 18 項實測發現。這些是工程工作清單，不包含使用者驗收安排。先完成現有 18 類修正與新回報的重疊收斂，再依下列相依順序開發；全部功能開發告一段落後才統一測試，部署 Pages 供使用者實測。

### 開發順序

1. **操作與提示完整性**：升級時代卡片清楚列出全部條件、目前達成項與尚缺項；載入提示改成符合世界觀的開場文案，不向玩家展示「補齊戰場圖像」等開發術語，剩餘圖像在背景載入。
2. **命令／拆除／單位狀態**：整理攻擊（追擊）、防禦（定點）、巡邏（只在巡邏範圍交戰、戰後回巡邏線）的命令狀態；拓荒者加入拆除能力；轟炸機拆除己方建築需可生效；統一拓荒者拆除與軍隊攻擊核電廠的爆炸結算，只有軍隊以摧毀方式觸發核電廠大爆炸；修正轟炸機攻擊停滯與炸彈前方多餘線條。
3. **城牆建造與美術**：建造輸入改為拖曳／指定起點終點形成連續牆線，沿線逐段放置牆段並處理角落、門洞、材料不足與地形阻擋；沿用已接入的非 SVG WebP 牆段／城門素材，補齊轉角銜接。
4. **軍種生命週期與尋路**：收斂飛機有限航程及機場返航補給；讓巨神兵摧毀建築後離開廢墟／坑洞碰撞區；保留已做的巨神兵全身點選；船舶縮小轉彎弧度並維持船體岸距避障；教會產生獨立神父單位；機甲受傷後可返工坊，按維修時間逐步恢復生命值。
5. **AI 難度**：提高高難度敵方經濟擴張、軍種搭配、威脅判讀、集結和反制速度，避免只靠資源作弊；依難度設定反應時間、編隊門檻和科技節奏，維持可讀的因果回饋。
6. **大廳邀請互動**：公開邀請入口加入節制的光效提示；加入應戰前的簡短聊天室／談話階段，雙方可聊幾句後再接受或拒絕，並定義逾時、離開及房間狀態變化。
7. **核爆演出**：強化核爆鏡頭構圖、閃光、衝擊波、熱焰、蘑菇雲、地表灼痕及音效層次；主堡被核爆摧毀時保留完整演出時間，再呈現戰果。避免新增 SVG。

### 回報項目對照

- 新增 1、2：玩家提示語氣及背景載入可見性。
- 新增 3：城牆線式建造與非 SVG 素材。
- 新增 4：升級條件／缺少條件可見。
- 新增 5：AI 難度提高。
- 新增 6：攻擊、防禦、巡邏規則及巡邏返線。
- 新增 7：船舶轉彎半徑（與 v1.751 對應，需按實際操作繼續收斂）。
- 新增 8、9：轟炸投彈多餘線段、攻擊中停滯（與 v1.747 部分對應）。
- 新增 10、11：轟炸機拆除己方建築、拓荒者拆除及核電廠爆炸規則。
- 新增 12：固定翼返航整補（與 v1.750 對應，新增航程耗盡及攻擊中返航檢查）。
- 新增 13：公開邀請提示及應戰前聊天室。
- 新增 14、15：巨神兵脫困與全身選取（v1.753 已擴大選取範圍；脫困仍待做）。
- 新增 16：教會神父身份與治療（原先 healer worker 尚未達成；獨立單位與正式美術正在開發）。
- 新增 17：機甲返工坊及耗時修復。
- 新增 18：更完整華麗的核爆演出（與 v1.564 延後勝負流程相連）。

目前只記錄與排定以上工作，未進行測試、建置或發布。此版本不代表項目已完成。

## 2026-12-24 玩家實測改善清單（按回報順序逐項開發）

目前不做統一測試；先完成開發並發布，再集中驗證。依回報順序逐項落實：

1. **船艦岸邊卡住**（本地開發持續收斂，尚未發布／驗證）：修正船隻靠近、沿岸轉向及近岸航點的可通行性；v1.484 讓船在建築緩衝區外優先選安全切線繞行、已進入緩衝區則先向外脫離，同時保留 A* 航線，避免直指障礙或側滑；v1.491 把 A* 船舶航點安全距離改依單位碰撞半徑計算，航母不再沿用一般船的固定小間距；v1.492 一般海岸圖改按碰撞半徑留出距岸空間；v1.494 補齊群島上的核災替代出生點，兩種地圖都按船型碰撞半徑留距岸空間。 v1.525 將船艦失效航線重規劃門檻由 160 tick 降至 60 tick，重新嘗試間隔由 40 tick 降至 10 tick。 v1.565 將海峽／大陸蜿蜒海岸的離岸距改為沿海岸法線計算，命令投影、船體碰撞安全距離及 A* 可通行判定共用同一幾何量。 v1.574 修正無航向海上目標淨距低於航母船體正對岸投影；v1.596 讓 A* 格點淨距按前進航向投影完整船體，避免長船路徑可到中心點但實際轉向撞岸；v1.613 令切線脫困直接沿用碰撞守門找到的完整船體阻擋建築，避免艦艏／艦尾接觸後因舊式船寬篩選找不到障礙者而停滯；v1.653 允許船體已在近岸安全包絡內時，只沿岸距增加方向逐步脫困；v1.655 令繞建築時按選定側的角度進展計算前進，避免船沿切線轉向期間因航點距離未縮短而過早清除路線，中心仍不可進陸地。v1.687 移除「碰撞阻止位移但仍更新船頭角度」的原地轉向分支，船頭只在實際移動時更新；若候選步伐都被擋，沿用航線失效重算與倒退／切線脫困，不再靠原地旋轉改向。v1.688 倒退脫困不再乘上接近航點的減速因子，緊急倒退維持船舶最大航速的 45%，仍受船體碰撞與地形檢查限制，避免航母等慢速船在岸邊每 tick 只退極短距離。 v1.689 船體已進入岸距安全包絡時，倒退候選按實際增加岸距的幅度優先評分，避免只挑轉角最小但幾乎離不開岸邊的方向；安全水域內的正常避障排序不變。v1.700 A* 現在連起點至首個格點的完整掃掠船體也做地形／建築碰撞檢查；起點若在岸距包絡內，原有單調向外脫困規則仍允許有效出邊，避免先建立穿障路線再由逐步 steering 永久拒走。
2. **左下角特寫圖太小且內容錯置**（選取內容已綁定單一物件；桌面／平板放大，尚未發布／驗證）：依實際選取的單位或建築顯示對應格位；切換及多選時清空或更新特寫，不殘留無關內容。 v1.526 修正建築 atlas 4×3 圖集被當作 4×4 裁切；v1.640 修正牆門特寫錯圖並再放大桌面／平板；v1.652 將手機實際生效的特寫由 72×62px 放大至 88×74px。
3. **轟炸機投彈**（本地已接入投彈、範圍傷害與爆炸效果，待其餘開發收斂）：一般轟炸機採用飛越目標並投放炸彈的攻擊流程，呈現投彈與爆炸結果。 v1.527 炸彈加入逐 tick 下降高度、地面陰影和下墜線，並於落地時歸零後結算範圍爆炸。
4. **固定翼飛機不可原地射擊**（本地已接入盤旋攻擊航線，待其餘開發收斂）：空軍攻擊時持續飛行，使用盤旋／通過目標的航線與攻擊動畫，不停在原地當直升機。
5. **巨神兵造型與行走動畫**（高解析姿勢／步態圖集已接入，方向排序已對照來源圖）：現用 base atlas v5 每格 627×627，步態 atlas v3 每格約 313×313；預設 zoom 1.22 下機體高約 234 CSS px、DPR 2 約 468 實體像素，base 解析度足夠，步態來源會放大約 1.5 倍並依 v1.690 固定顯示高度、按比例加寬。已將縮放設為高品質平滑。v1.665 更新姿勢與步態圖集，v1.667 將下載量壓回舊版約 1.05 MiB；v1.679–1.680 兩種重建候選仍停在 1254×1254 且保留外暈，未接入。v1.684 接入 2508×2508 base atlas、每格 627px，核能後期載入不影響開局；新攻擊格為出拳姿勢。v1.660 將暖色外緣保留門檻提高為直接 3×3 至少 4 個實心裝甲鄰點；v1.662 對攻擊週期加上蓄力壓縮、出拳放大與收勢回復。站立圖來源解析度足夠；步態圖在高 DPI 下需放大，解析度是移動姿勢畫質的可能原因之一。v1.698 的升解析生成候選仍為 1254×1254 且保留紅色外暈，未接入。清邊、遊戲倍率觀感和動作收斂待統一驗證。 v1.690 固定巨神兵姿勢顯示高度，步態圖格較寬時只擴寬不縮矮。
6. **AI 敵人更聰明**（本地加入反制生產、空中偵察、海軍集結、群島木材採購、海陸空目標協同、基地應急防禦與資源短缺時擴充勞動力／產能，尚未發布／驗證）：AI 會依當下可見敵軍兵種和數量，評分可用反制單位並按難度補充兵力；防空亦依可見空軍數量配置。新能源時代後會生產一架偵察機，沿跨戰場固定巡邏線探查；海軍需集結三艘作戰艦，或由航母加防空驅逐艦護航，才對可見敵方海軍設施發動艦隊攻擊；每個 AI 回合會重算可見敵艦與設施目標，避免進入總攻階段後新艦單獨直衝主堡。陸軍總攻會優先處理偵察到的防禦塔等軍事設施，轟炸機同步支援相同目標；空軍早期目標限於目前視野。v1.486 讓陸軍按目標重要度、剩餘耐久、分派數與距離分攤可見軍事建築／主堡，不再在有多個目標時無條件讓整軍集中同一處；執行基地防守的部隊不占攻勢編組名額。v1.487 讓達到成隊門檻的艦隊也按同一火力需求邏輯分攤可見港口、機場、防禦塔與主堡，避免整支艦隊過度集中單一目標；遭遇可見敵艦時仍優先攔截敵艦。敵軍接近己方主堡時，AI 會依難度抽調最多 4／7／10 名最近地面部隊短暫攔截可見威脅；現在也會巡查己方主堡、前哨、港口、礦坑、石礦、機場與核能設施周邊可見地面威脅，讓守軍能攔截正在攻擊經濟與軍事據點的敵軍。同時來襲時，守軍會在可見敵軍間分攤追擊目標，避免全軍追同一單位；v1.475 讓 AI 在被威脅的經濟或軍事據點周邊建立防禦塔，不再只把新塔擺在主堡周圍。v1.498 讓 AI 在三名以上重傷作戰單位不在既有教堂治療範圍時，依傷兵群中心擴建教堂；v1.599 讓生命低於 28% 的地面作戰單位撤往友方教堂，生命恢復至 72% 後回到可派遣狀態，單名重傷單位也會觸發教堂建造。多項核心資源同時短缺時會提高拓荒者目標數，最多比時代基準多兩位；工業時代金屬短缺或石材短缺時可擴建第二座相應資源建築；AI 依時代及食物存量調整農場目標，由基本兩座增至最多五座，補充人力與產能仍受人口、資源和可用礦點限制。群島 AI 木材採購目標會依缺少的下一艘海軍單位調整，玩家與 AI 在金屬不足時也可付較高食物成本補木，避免船隻因單一交易貨幣不足而停產。經濟拓展與長局協同仍待改善。 v1.528 加入可見空襲時 AI 拓荒者自動進防空洞、容量不足時就近補建，威脅解除後撤離；無防空洞時拓荒者會躲避可見空軍。
7. **補足音效**（持續開發）：目前有弓箭、近戰、馬蹄、海戰炮擊、船艦命中、巨神兵／加農炮金屬命中、轟炸／航母炸彈爆炸及核爆錄音；v1.465 把 CC0 海戰炮聲接至陸上加農炮射擊，v1.476 加入 Kenney CC0 的重型金屬撞擊、炸彈爆炸與核爆音效。v1.480 新增 CC0 車輛／船艦引擎與固定翼引擎音，v1.497 開始讓鏡頭附近玩家同盟或可見敵軍的車輛、船艦與飛機移動時持續循環播放，並在停止時淡出；每個領域最多一條聲源。v1.579 讓船艦沿用 CC0 車輛引擎時加上低通濾波並放慢播放，與陸上車輛引擎拉開音色；v1.685 把既有 CC0 爆炸素材接到所有非核 blast，包括建築摧毀與艦炮對陸命中，海上艦艇命中、金屬重擊及核爆保留各自聲音。v1.691 將射擊、命中及爆炸的節流改按 420 世界單位戰區分組，遠處交戰不再共用同一個全局計時器；同一戰區仍維持原節流。v1.695 加入 Kenney CC0 三種重型金屬命中變體及三種爆炸變體，與現有樣本按戰鬥事件輪替，減少炮擊、巨神兵命中和爆炸重複同一聲音；核爆及艦艇命中仍走專屬素材。v1.696 核爆改用兩種 CC0 低頻爆炸錄音輪替，維持核爆專屬低頻音色和現有核爆演出時序。v1.697 船艦移動循環與移動指令回饋改用獨立 CC0 引擎錄音，車輛與飛機仍走各自來源；船用速度降低及低通濾波保留。各事件音量、密集混音和船舶引擎聽感仍待收斂。
8. **補足動畫特效**（本地部分開發）：一般爆炸及建築倒塌已加大並加入二次碎片爆點與延長煙塵；v1.461–v1.462 新增建築摧毀後的短暫傾倒、碎片外散和塵煙殘影；巨神兵命中使用大型爆點與上升擴散煙塵；核爆加入閃光、衝擊環、火球及蘑菇雲四段演出。v1.466 為非核大型爆炸新增低位衝擊環及外飛碎片；v1.580 依重型／海空單位剩餘耐久加入持續上升煙霧，危急耐久時另有短促火花，讓受損狀態在血條之外也能辨認。v1.612 普通 hit 在既有外擴環上增加短促中心暖白閃光與八向長短火花；方向由座標確定、不改模擬。完整播放觀感仍待統一驗證。
9. **重武器強化**（本地數值第一輪已調整）：加農炮、鐵甲戰艦、巨神兵、B-2 成本與耐久／傷害已上調；本輪為巨神兵重擊新增大型爆點、煙塵並將戰鬥事件標為重型爆炸。v1.470 為加農炮、砲艇、戰艦、驅逐艦、鐵甲艦與航母新增開火瞬間的短促後座、炮口焰與亮芯，補強重量感與射擊辨識；專屬大體型渲染及命中效果細節仍待收斂。
10. **核彈結束流程**（本地已接入延後結算與四階段演出，尚未發布／驗證）：主堡受核彈命中後將勝負畫面延後 5.6 秒；renderer 依序演出閃光、衝擊環、火球與蘑菇雲，等待期間保留結算結果狀態。多人事件同步、重播一致性與不同鏡頭尺寸的完整播放待統一驗證。 v1.529 改為逐幀檢查終局狀態，演出計時到後補顯勝負畫面；訪客收到終局 checkpoint 也會顯示。 v1.564 讓 Renderer 核爆動畫和本機／多人延後結算共用同一個 5.6 秒時長常數，避免後續調整演出時兩端不同步。
11. **航空母艦終極海軍單位**（本地已接入第一輪規則與美術）：核能時代港口可生產的重型艦艇；巨額資源與人口成本、高耐久、慢速且轉彎半徑大；每次攻擊派出艦載機，命中造成範圍爆炸，並由 AI 生產及納入海軍目標選擇。本輪加大艦體繪製尺寸與選取範圍，艦載攻擊機彈體加大並補上尾焰；AI 海軍需成隊後才攻擊可見的敵方港口、機場、防禦塔或敵艦。仍需平衡和實際畫面收斂。
12. **戰鬥單位屍體**（本地已加入陸海空殘骸繪製及 14 秒淡出，待其餘開發收斂）：殘骸依單位領域呈現，避免遮蔽重要戰場資訊。v1.459 補上巨神兵與 B-2 的倒下圖集姿勢殘骸；兩者原有短暫死亡動畫仍先播放，接續保留可辨識機體並淡出。
13. **城牆與城門**（本地第一輪規則／渲染／建造卡已接入，尚未發布／驗證）：可由拓荒者建造及摧毀；牆段阻擋一般地面部隊，友軍通過己方城門，敵軍受阻；巨神兵與飛機能越過。相鄰構件依配置方向自動對齊水平或垂直防線。v1.531 令實際移動與 A* 尋路按牆段長軸／厚度檢查碰撞，不再只檢查牆中心的小圓半徑；方向沿用相鄰構件的排列。仍待多人／重播和完整移動矩陣驗證。
14. **素材開局載入過慢**（首幀優先、分階段進度、靜態啟動遮罩已開發；目前補強首批與海空單位排程）：玩家回報仍會先看到 SVG／簡化圖，需沿 Renderer fallback 追查完整觸發路徑。首頁就緒後持續顯示首戰素材非阻擋進度卡；開戰等待本局勢力、地表、建築與資源首幀素材解碼。專用航母、B-2、巨神兵、防空車圖尚未就緒時沿用已解碼勢力 atlas 的正式 sprite。v1.682 時代建築 atlas 尚未解碼時沿用基礎建築圖；v1.683 教堂、風場、機甲工廠與核電廠專用圖未到位時，暫用相近且已解碼 atlas sprite，素材完成後切換。v1.684 巨神兵 base atlas 改為 627px／格高解析版本，仍留在核能後期素材批次。v1.686 將只供樹木、枯木等裝飾使用的地景 atlas 移出首戰阻塞清單，保留背景補載並在首次繪製時提升載入優先級。v1.692 開機遮罩與每個載入階段一開始便顯示 0% 和「已解碼 0／總件數」，避免第一張圖完成前退化成不定進度。v1.693 早期船艦與海空俯視圖集從背景載入末段移到現代陸軍／防空／航母素材後、核能與世界裝飾之前，並在建立請求時即指定 high 優先；v1.694 現代陸軍與防空背景圖只載入本局實際參戰勢力，且在建好對局、套用真人勢力後才啟動該批次，避免一開始多載未參戰勢力圖。v1.698 玩家在首頁更換勢力時立即預載其正式兵種 atlas，載入在大廳進行，不等開戰按鈕觸發追加等待。慢網路與冷快取的時間及首次顯示仍待統一驗證。

## v1.481 靜態啟動遮罩避免素材初始化時露出簡化圖（2026-12-25，開發中）

- 新驗收回報記錄：開局素材載入慢時，常先只看見 SVG／簡化圖；除分批載入外，需消除主程式啟動、進度介面尚未建立時的短暫露出窗口。
- 在 `index.html` 加入首屏即生效的靜態啟動遮罩與不定進度提示；主程式完成首頁肖像、主視覺、本局陣營兵種與戰場核心素材下載及解碼後才解除。若素材失敗，原有可重試進度介面接手。
- 繼續沿用首幀優先、首戰放行閘門、背景共用素材批次及後續素材進度條；未執行驗證、建置或發布。

## v1.482 核能單位素材改在背景提前載入（2026-12-25，開發中）

- Renderer 原本直到巨神兵／B-2 首次登場才透過 `startLazyArt` 請求專屬圖集；首次繪製會暫時顯示 Canvas 簡化造型，核能房規開啟的對局尤其容易遇到。
- 開局優先素材解碼並放行戰場後，先載入共用背景素材，再依核能房規開關載入核能圖像；預載使用 Renderer 的實際圖像物件，巨神兵、B-2 與核能建築不會再多建一份圖片物件重複解碼。房規關閉則跳過整批核能素材。
- 仍由背景進度介面提供件數與重試；未做測試、建置或發布。巨神兵圖集本身的紅色邊緣外溢仍未解決。

## v1.483 巨神兵圖集清邊替代稿檢視（2026-12-25，素材仍未完成）

- 以現有 4×4 姿勢圖集作唯一參考，要求固定格位、透明背景與保留動作／朝向的局部清邊編輯；新候選仍出現多處鮮紅外溢，包括待機輪廓與攻擊格，沒有達到可用條件。
- 新候選不接入產品、不覆蓋現行圖集；巨神兵行走圖方向／格位仍按來源對應東、南、西、北，走路每方向四格已接 renderer。素材乾淨邊緣仍待解決，繼續不依賴新美術的工程項。

## v1.484 船艦受建築阻擋時沿安全切線繞行（2026-12-25，開發中）

- 舊的受阻回復直接朝建築外側脫離；船若尚未進入船體緩衝區，這個轉向會增加繞行距離，狹窄岸邊更可能反覆碰撞檢查而無法沿著障礙前進。
- 船體中心仍在安全緩衝區外時，從建築兩側切線方向挑選合法且不碰建築的一步，依目前船首轉向成本及到目標距離排序；若已進入緩衝區，保留向外脫離。兩種情況都保留既有 A* 路線，船首方向仍與位移方向一致。
- 未跑測試或建置；需在最後統一驗證中覆蓋岸邊、建築窄道和大型船轉彎情境。

## v1.485 巨神兵移除低透明度紅色外溢（2026-12-25，開發中）

- 以 FFmpeg 解碼現行 base／walk WebP 並以 RGBA 像素分布診斷：base atlas 9,421 個飽和紅像素中 8,216 個 alpha≤16；walk atlas 282 個中全部 alpha≤16、274 個 alpha≤4。透明背景外的紅色雜邊主要是低透明度殘點，高透明度紅色保留作機身細節。
- Renderer 在 nuclear 開局背景圖集下載／解碼後，以實際巨神兵 base、walk 圖片物件建立記憶體 Canvas，將符合「alpha≤16、紅色高飽和」條件像素設透明；lazy-first-use 路徑也會準備同樣的清理畫布。沒有改寫源圖，也沒有採用紅邊生成替代稿。
- 核能圖集批次新增 walk atlas 的 Renderer 實際圖片物件，避免預載後又由單位第一次移動時重複下載／解碼；核能規則初始開啟、玩家／房主切換，以及多人房規同步開啟都使用去重預載流程，失敗由既有素材重試介面處理。畫面與透明邊緣品質仍待統一驗證；未測試或建置。

## v1.486 AI 陸軍按火力需求分攤可見攻擊目標（2026-12-25，開發中）

- AI 進入總攻後，所有可用陸軍固定鎖定同一個排序第一的軍事建築，目標耐久低或附近已有大批部隊也不會改派，可能造成過度集中並忽略其他已偵察到的目標。
- 每個 AI 回合按單位 ID 固定順序，依候選建築重要度、目標目前耐久相對該單位火力估算的需求人數、已分派部隊數與單位距離分配攻擊目標；候選包含可見軍事建築與既有敵方主堡目標。正執行基地防守的部隊不列入進攻分配。沒有新增模擬狀態或隨機性。
- 目標分配尚未執行戰鬥／平衡驗證、測試或建置；核戰與群島長局仍列開發待辦。

## v1.487 AI 艦隊按火力需求分攤可見海軍目標（2026-12-25，開發中）

- 海軍達到成隊門檻、且目前沒有可見敵艦時，原本每艘船都指定同一個可見港口／機場／防禦塔；設施耐久或已集結火力變化不會調整分工。
- 現在依固定單位 ID 排序，按照目標重要度、剩餘耐久相對單艦火力估算的人數、已分派數及距離分攤可見海軍設施／主堡；遇到可見敵艦的既有攔截規則優先不變。沒有增加模擬欄位或隨機性。
- 尚未跑海軍進攻／平衡驗證、測試或建置。

## v1.488 現代陸軍圖集背景預載並保留真實圖片備援（2026-12-25，開發中）

- 素材驗收新增問題：慢速載入時先看見 SVG／簡化圖；Renderer 對未到位的現代陸軍圖集只在單位第一次繪製才請求，時代升級後可能先顯示幾何 Canvas 備援。
- 開局素材就緒後，將三勢力現代陸軍圖集放入背景載入進度批次，使用 Renderer 真正繪圖的 Image 物件等待下載與解碼；不增加首戰開局等待時間。時代二以上圖集尚未解碼時，沿用已解碼的基本勢力單位圖，避免瞬間退回幾何簡化圖。
- 預載失敗沿用既有背景素材重試介面。尚未跑測試、建置或慢網路驗證，尚未發布。

## v1.489 海空圖集納入背景預載並用真實陣營圖備援（2026-12-25，開發中）

- 船艦與飛機的兩組共用圖集原本只在第一次畫出單位時才開始下載；海空單位初次出場可能先看到幾何 Canvas 簡化圖。
- 背景素材批次現在也預載海空俯視圖與早期船艦圖，使用 Renderer 實際繪圖 Image 並把下載、解碼納入既有進度條；圖集未解碼時先用該單位已載入的基本陣營兵種圖作暫時造型。
- 下載失敗沿用既有素材重試介面。未測試、建置、慢速網路量測或發布。

## v1.490 時代建築與常用世界圖像分階段背景載入（2026-12-25，開發中）

- 時代建築圖集、民居、地表裝飾與礦坑／石礦／防空洞／教堂／風場／廢墟多數沿用首次畫到才載入；玩家升時代或首次建造時仍可能看到簡化備援。
- 戰鬥單位與共用核心圖像背景批次完成後，再用 Renderer 實際圖片物件背景載入時代一至三建築圖集、三組民居、地表裝飾及常用專用建築／廢墟。背景進度分階段更新；此批失敗仍用原有重試入口，核能素材接續原核能規則條件載入。
- 尚未跑測試、建置或慢速網路量測；載入順序與低速網路下的視覺效果待統一驗證。

## v1.491 船艦 A* 航點依船體碰撞半徑留足建築淨距（2026-12-25，開發中）

- 船艦建築繞行 A* 的格點檢查固定使用建築半徑加 25；一般船碰撞半徑為 15，而航母碰撞半徑為 38，因此航母路點可能落入自身實際碰撞範圍，重新觸發受阻回復。
- 格點可通行檢查改為建築半徑＋該艘船碰撞半徑＋10 單位安全餘量。已進入緩衝區時仍允許沿遠離障礙方向脫困。
- 未做導航測試或建置；須在最後統一驗證覆蓋航母、一般艦艇、岸線及窄道。

## v1.492 一般海岸航路依船體尺寸留出距岸空間（2026-12-25，開發中）

- 一般海岸圖的船舶可通行判定固定採岸線外 35 單位；群島判定則使用碰撞半徑加 7。航母碰撞半徑 38，兩種地圖因此採不同安全距離，通常艦艇的固定值也未對齊碰撞定義。
- 一般海岸圖改用該船碰撞半徑加 7 判定距岸淨距，和群島一致；A* 航點、船首前方探測及轉向候選皆共用 `validTerrain` 判定；核爆後受污染出生點搜尋也按船型碰撞半徑避開岸線。
- 尚未做導航測試或建置；待統一驗證覆蓋不同船型與一般海岸／群島。

## v1.493 左下角選取特寫再放大（2026-12-25，開發中）

- 玩家回報左下角單位／建築特寫仍太小；目前桌面／平板特寫框為 104×96 CSS px。
- 桌面／平板調整為 122×108 CSS px，並同步擴大左側欄位，保留獨立的選取名稱、說明與狀態列；手機緊湊 HUD 維持原排版。
- 單一選取素材仍按所選物件類型、陣營與時代顯示，多選時不顯示單一物件特寫。尚未做版面測試或建置。

## v1.494 群島船艦替代出生點留出船體岸距（2026-12-25，開發中）

- v1.492 已讓一般海岸圖的核災替代出生點依船體半徑避岸，但群島分支只排除陸地，沒有確認離岸距離；航母仍可能在淺水岸邊被核災重定位。
- 群島替代出生點現在也要求海岸距離至少為船體碰撞半徑加 7，與一般移動的 `validTerrain` 判定一致。
- 未做核災出生點或船艦移動驗證，未建置。

## v1.495 十二月背景預載聖誕戰場裝飾（2026-12-25，開發中）

- 聖誕驚喜已依台北時間整個十二月自動啟用，但戰場裝飾圖集原本仍等第一幀繪製才載入，節慶樹燈／補給裝飾可能延遲出現。
- 世界素材背景批次現在只在 `christmas-season` 已啟用時加入聖誕戰場圖集，並等待 Renderer 實際圖片解碼；其他月份仍跳過該素材。載入時間列入現有非阻擋進度。
- 未測試日期邊界、背景解碼或建置。

## v1.496 開機遮罩顯示首屏素材實際進度（2026-12-25，開發中）

- 玩家回報素材載入慢，開場時常先看到簡化圖形；既有遊戲內進度條在主程式啟動後才建立，最上層 HTML 開機遮罩仍只有不定進度，遮住了實際圖片下載／解碼計數。
- 靜態開機遮罩改為可更新的百分比與階段說明，接上首頁、本局陣營及首幀核心圖片批次的逐項完成數；下載結束後另顯示首頁肖像解碼、戰場核心解碼與開局就緒階段。後期時代及非首幀素材仍留在背景批次。
- 進度顯示更清楚，但載入時間是否下降仍需慢網路量測；未執行測試、建置或發布。

## v1.497 車船飛機移動時持續播放引擎循環音（2026-12-25，開發中）

- v1.480 已有 CC0 車輛／船艦共用引擎與固定翼引擎素材，但只有下達移動命令時短播約 1.3 秒，部隊仍在行進時沒有連續聲場。
- 音訊解碼後按鏡頭附近、存活且仍有移動目標的玩家同盟或可見敵軍啟停車輛、船艦及飛機循環來源；不同類別各維持一條既有素材來源與播放速率，停止移動／暫停／結束時淡出，不增加新音檔或讓每個單位各自疊音。
- 尚未做聽感或長隊伍混音收斂，未測試、建置或發布。

## v1.498 AI 依傷兵群位置建造野戰教堂（2026-12-25，開發中）

- AI 已有教堂治療機制，但既有建造策略從未建立教堂；多名作戰單位受重傷後，只有既有教堂碰巧在附近才會恢復，AI 會直接以剩餘兵力繼續交戰。
- 若至少三名非工人作戰單位生命低於 72%，且不在完工教堂 230 單位治療範圍內，AI 會依傷兵群中心選址建造教堂；全隊最多兩座，施工沿用既有資源保留及選址流程。
- 尚未跑 AI 戰鬥／經濟矩陣或測試、建置、發布。

## v1.499 首頁與首戰素材分階段載入、船舶停滯路徑復原（2026-12-25，開發中）

- 新驗收回報：開場圖片載入久時，畫面常先只見簡化 SVG／幾何圖。載入進度條可說明狀態，但首頁不必等待戰場圖集才能操作。
- 首頁現在先下載並解碼首頁主視覺與勢力肖像，完成後立即撤下全頁開機遮罩；本局勢力部隊、防空圖及首幀戰場圖另以右下角非阻擋進度條優先載入，按下開戰時仍會等這批素材解碼完成，避免戰場以簡化備援圖開局。後期及共用素材維持開戰後背景補載。
- 船隻若連續 160 個模擬 tick（約 8 秒）剩餘航線長度沒有至少 5 世界單位進展，就清除卡住的 A* 航線，暫停重建 40 tick，讓近岸局部轉向先脫困後再重新尋路；計時不因前視航點切換重設，目標改變及到達時清理追蹤狀態。
- 尚未測試載入流程、慢網路或近岸路徑，未建置、發布。

## v1.500 放大桌面與平板選取特寫（2026-12-25，開發中）

- 目前實際樣式仍是 104×96 CSS px，雖然舊計畫曾記錄放大至 122×108，程式與紀錄不一致；桌面和平板左下特寫仍偏小。
- 特寫框加至 128×116 CSS px，選取欄同步加寬，平板雙欄布局也預留足夠寬度；手機維持緊湊 HUD。
- 尚未做多解析度版面檢查或建置。

## v1.501 AI 拓荒者遭地面威脅時撤離（2026-12-25，開發中）

- AI 原有基地受襲反應只調派作戰部隊與增建防禦塔；可見敵方地面部隊接近時，採集中的拓荒者仍留在資源點。
- AI 拓荒者現在會依附近可見敵軍射程判定危險範圍，合成撤退向量、清除採集任務並朝安全陸地移動；受威脅施工者會先離開工地，避免建造分派立刻把他拉回戰線。威脅解除後回到正常資源分工。
- 尚未跑 AI 情境矩陣、測試或建置。

## v1.502 依兵種領域繪製可辨識戰場殘骸（2026-12-25，開發中）

- 既有一般兵種殘骸都使用相同橢圓剪影；雖會保留 14 秒淡出，但無法辨識留下的是步兵、騎兵、砲車、船艦或飛機。
- 殘骸現在依兵種領域及類型保留不同俯視輪廓：人員帶四肢與頭部、騎兵保留較大坐騎輪廓、砲車／防空車帶車身與炮管、船艦帶船殼與甲板、飛機帶機翼與機身；各自保留 14 秒淡出，巨神兵與 B-2 繼續使用專屬倒下圖集。
- 尚未檢查不同倍率和迷霧下的辨識度，未測試或建置。

## v1.503 巨神兵低透明紅色外溢清理加強（2026-12-25，開發中）

- 重新檢視目前 4×4 巨神兵姿勢圖與 4×4 步態圖，機體輪廓外仍有紅色邊緣雜點。新生成的替代圖集也出現相同紅邊，不採用、不覆蓋原素材。
- Renderer 在所有姿勢移除 alpha≤48 的高飽和紅色邊點；基本姿勢圖集的攻擊／受擊兩排另移除內嵌紅色爆光，改由遊戲既有攻擊動作與戰鬥特效呈現。步態圖其餘較不透明紅色細節保留，原始素材檔不變。
- 尚未檢查不同顯示倍率的清邊效果或建置；整體造型品質與動作收斂仍未完成。

## v1.504 素材首幀後背景載入合併（2026-12-25，開發中）

- 使用者補充實測觀察：素材載入慢時，起始畫面常先顯示簡化圖；需要將立刻使用的素材優先到位，其他素材以明確進度顯示並在背景補載。
- 保留首頁及首幀必要素材下載／解碼閘門；開戰放行後，把共用、現代單位、海空、各時代建築、民居、地表及專用建築圖集合併為一個低優先背景批次，讓它們一起下載並共用進度和錯誤重試。核能圖仍依本局房規在此批次後載入。
- 變更只調整背景素材開始與分批方式，不改首幀必要素材清單；尚未發布，未執行測試或建置。

## v1.505 船舶路徑進度狀態與宣告一致（2026-12-25，開發中）

- 檢視 v1.499 船舶停滯回復的狀態初始化，發現建立追蹤物件時帶入未宣告且無讀取處的 `waypointIndex`；移除多餘欄位，使初始化資料只保存目標、路線距離和最後前進 tick。
- 船舶停滯回復仍以實際剩餘航線距離計進度；觸發重算及岸邊、建築窄道的表現待最後統一驗證。未執行測試或建置。

## v1.506 巨神兵步態加入落腳塵土回饋（2026-12-25，開發中）

- 巨神兵既有四向步態圖集保留使用；移動時新增兩側交替、隨步態相位短暫擴散淡出的落腳塵土，增加每步重量感。這是純 Renderer 表現，不新增或改變模擬狀態。
- 水域涉行不畫塵土，沿用水面漣漪；落腳位置、畫面辨識度與步態節奏待統一視覺驗證。未測試、建置或發布。

## v1.507 AI 空軍按火力需求分派可見目標（2026-12-25，開發中）

- AI 空軍原本各自挑最近的可見敵軍；陸軍及艦隊已有分攤邏輯，空軍仍會把多架飛機集中同一個目標，忽略目標耐久、可用克制火力與已分派飛機數。
- 每回合按單位 ID 固定排序，依目標剩餘耐久相對該機傷害與兵種克制估算需求數，再加上已分派數、建築優先級和距離，分配可見敵軍／軍事建築；沒有新增模擬欄位或隨機性。
- 目標分配行為尚未驗證多人／重播及戰鬥分工；未測試、建置或發布。

## v1.508 AI 艦隊分攤可見敵艦攔截目標（2026-12-25，開發中）

- AI 艦隊攻擊建築時已有火力分配；遇到可見敵艦時每艘船仍獨立追最近目標，容易讓大多數艦艇同時圍攻同一艘船。
- 每回合依固定船艦 ID 順序，參照目標剩餘耐久、艦種克制、已分派火力與距離分配攔截目標；保留海軍出擊時序及能否攻擊空中單位的既有規則，無新增隨機性或模擬欄位。
- 攔截分隊與艦隊戰鬥結果尚未統一驗證；未測試、建置或發布。

## v1.509 船艦繞建築時固定短期切線方向（2026-12-25，開發中）

- 船艦航線遇到建築時，舊脫困邏輯每個模擬 tick 都重新比較兩側切線；船首角度變化可能讓選邊來回切換，無法沿障礙離開。
- 船艦繞同一棟建築時沿用已選的切線側，若該側下一步不合法就重新挑合法側；障礙解除、改遇其他障礙或轉為避開淺水時清除短期側向狀態。這份暫存只存在於現有 A* 路線快取，不新增 checkpoint 欄位或隨機性。
- 岸邊窄道、多障礙連續轉向及大型船仍須最後統一驗證；未測試、建置或發布。

## v1.510 首幀放行後更快啟動背景素材批次（2026-12-25，開發中）

- 整批首幀素材已解碼後，原本使用 idle callback 最多等 2.5 秒，沒有該 API 的瀏覽器則延後 0.9 秒；低優先級背景圖集因此可能長時間尚未開始下載。
- 縮短排程閘值至 350 ms，fallback 延後改為 120 ms；仍在首幀與開局必需素材全部就緒後啟動，背景圖片維持低網路優先級並使用既有非阻擋進度介面。
- 慢網路實際完成時間及遊戲首幀流暢度尚待最後效能驗證；未測試、建置或發布。

## v1.511 海軍移動時依船首繪製分岔尾流（2026-12-25，開發中）

- 船艦素材與 heading 插值已接通，但海面沒有船尾水痕，移動方向及轉向弧線缺少貼近水面的回饋。
- 存活且移動中的海軍單位依渲染用插值船首，在船尾後方繪製兩道柔和分岔水痕；尾流隨船型半徑與時間脈動伸展，只在 Renderer 使用，不寫入模擬或多人狀態。
- 不同船型、縮放倍率、浪紋背景下的可見度和效能尚待統一視覺驗證；未測試、建置或發布。

## v1.512 素材慢載時首屏仍露出簡化圖形（2026-12-25，開發中）

- 玩家驗收補充：素材載入偏慢時，開局常先看到 SVG 簡化圖形；需要用清楚的載入進度，並先載入進場立即會用到的素材，再背景補齊其他時代、單位及裝飾素材。
- 現行已具備首頁／首戰分階段載入、首幀實際圖片解碼閘門、開局素材高優先級與非必要素材背景進度條；本次回報表示實際體感仍未達標，不能只以已有進度介面結案。
- 後續需依首屏／首戰實際使用拆查仍會顯示 SVG 的素材與載入等待鏈，將必要素材留在開局批次、把其餘項目移往背景批次，並讓進度明確反映當前階段。開發收尾前不執行統一測試或建置。

## v1.513 首頁共用勢力肖像圖集只等一次解碼（2026-12-25，開發中）

- 三個勢力選項使用同一張肖像圖集，只以 CSS 裁切不同欄位；開場閘門卻逐張等待三個 `<img>` 解碼，讓同一份圖集重複佔用解碼等待。
- 改成只等待代表圖像完成解碼，再同步確認其餘兩張同 URL 圖像已有有效尺寸；保留三個勢力肖像及首頁開放前的圖像就緒條件。
- 未執行測試、建置、發布；開局素材慢載及 Canvas 幾何備援是否消失仍待統一驗證。

## v1.514 後續時代地表圖集移出首幀必載（2026-12-25，開發中）

- 首幀批次曾要求下載並解碼四種時代共用地表圖集；Renderer 只在工業時代以上使用其 tile，開局時代已有基礎地表圖可直接繪製。
- 開局只預載建築、資源與基礎地表三張核心圖；時代地表圖改由背景世界素材批次載入，並在完成後切換至對應時代材質。失敗重試仍經 Renderer 圖像物件處理。
- 可減少約 357 KiB 的首戰阻塞下載及首幀前的圖集切片／接縫處理；未執行測試、慢網路量測、建置或發布，時代轉換觀感待統一驗證。

## v1.515 首幀核心圖片在請求前設定高優先級（2026-12-25，開發中）

- Renderer 先用一般優先級啟動建築、基礎地表、資源圖請求，開局素材流程之後才把同一批圖片升為高優先；瀏覽器可能已按原優先級排入網路佇列。
- 在 `src` 請求開始前先設定三張首幀核心圖的 `fetchPriority='high'`，保持 Renderer 實際使用圖片物件及既有下載／解碼閘門。
- 未做瀏覽器網路佇列量測、測試、建置或發布；實際慢速網路改善仍待統一驗證。

## v1.516 防空車圖集延後到背景批次（2026-12-25，開發中）

- 開局勢力圖批次把基本兵種圖與防空車圖一起下載、解碼；標準新局首幀不會出現防空車，因此多等了一類後續才可能生產的單位素材。
- 開場只等待本局勢力基本兵種圖；三勢力防空車圖改以低優先級併入首戰後的單位背景批次。收到含既有防空車的多人 checkpoint 時，仍在還原／開戰前補等相關勢力圖，避免既有單位退回簡化繪製。
- 未執行慢網路量測、測試、建置或發布；防空車快速生產與多人 checkpoint 場景留待統一驗證。

## v1.517 開局勢力圖集沿用預載解碼結果（2026-12-25，開發中）

- 開局基本兵種圖已在 `loadGameArt` 使用 Renderer 實際圖像完成解碼，之後又呼叫 `loadImmediateFactionArt` 對同一批圖再等一次 `decode()`；多人 checkpoint 的補載路徑也有相同重複等待。
- 移除第二次解碼閘門，成功的預載結果直接標記勢力圖就緒；必要圖片仍須由 `loadGameArt` 確認下載和解碼成功，含防空車 checkpoint 仍會先納入對應防空圖。
- 未執行測試、慢網路量測、建置或發布；解碼耗時改善待統一效能驗證。

## v1.518 首幀建築／地表／資源圖沿用預載解碼結果（2026-12-25，開發中）

- 三張核心圖已由 `loadGameArt` 在 Renderer 實際圖片物件上完成下載與 `decode()`，流程後段仍呼叫 `decodeOpeningCoreArt()` 重複等待同三張大圖。
- 移除第二道核心圖解碼閘門及重複 `decode()`；首幀就緒仍以 priority 批次對所有核心及開局勢力圖成功下載／解碼為條件，Renderer 原有 `onload` 圖集處理先於預載完成回報。
- 未執行測試、慢網路量測、建置或發布；首幀縮短量待統一效能驗證。

## v1.519 首頁勢力肖像不再於首戰批次後重複解碼（2026-12-25，開發中）

- 首頁素材批次已等待共享肖像圖集解碼，priority 戰場批次完成後仍再呼叫一次肖像 `decode()`；同 URL 的三個勢力裁切也曾逐一等待。
- 移除第二次肖像解碼，只檢查其他裁切 `<img>` 是否完成載入且尺寸有效；首頁素材批次的成功解碼結果作為肖像就緒證據。
- 未執行測試、慢網路量測、建置或發布；首屏解碼耗時改善待統一效能驗證。

## v1.520 素材進度完成後不回退並閃現遮罩（2026-12-25，開發中）

- priority 圖批次已把進度設為 100% 並收起載入層，程式接著又把數字退回 99%、聲稱仍在解首頁肖像；成功路徑也重新顯示遮罩再立即收起。
- 移除已無工作的假進度階段及成功路徑的遮罩重開；肖像若有未載入項目，錯誤分支仍會顯示明確重試層。
- 未執行測試、慢網路量測、建置或發布；載入進度與遮罩轉場待統一 UI 驗證。

## v1.521 巨神兵兩張圖集清除所有高飽和純紅外溢（2026-12-25，開發中）

- 目前銀灰／黃銅／青色機體沒有純紅材質；金橘炮焰的綠色通道較高，不符合高飽和純紅判斷。既有清理只對高透明紅像素全姿勢移除、攻擊／受擊排全數移除，待機／倒下仍可能留較不透明紅色雜邊。
- Renderer 現在對 base 與 walk atlas 兩張實際圖像清除所有符合紅色閾值的像素；原始素材不改寫。imagegen 新候選仍出現更明顯紅邊，已拒絕，沒有接入。
- 未做測試、建置或遊戲畫面驗證；紅色主體細節保留及橘金炮焰辨識需於統一視覺驗證確認。

## v1.522 首戰建築圖集無安全的即時有損壓縮替代（2026-12-25，開發中）

- 首戰最大單張建築圖集為 1.8 MiB VP8L lossless WebP；`cwebp -lossless -z 9` 重編仍為 1,910,110 bytes，沒有實際縮小。
- q95 有損候選縮至約 0.85 MiB，但透明格間出現大量紅／黃邊色溢；near-lossless 80 約 1.57 MiB 且改動 alpha 像素。候選均已移除，不替換遊戲資產。
- 保留原解析與 lossless 來源；載入優化繼續走分批、優先級及解碼等待收斂，不用有損色溢換體積。未做測試、建置或發布。

## v1.523 背景素材依戰場用途分批載入（2026-12-25，開發中）

- 戰場放行後，原背景工作同時請求各勢力現代兵種、防空、海空單位、時代建築、地表及裝飾圖集，圖片多時會競爭頻寬。
- 改成先載入單位／海空圖集，再載入地表、建築及裝飾；非阻擋進度條跨兩批由 0% 接續到 100%，第二批開始不重置，確保先補齊玩家較快會看到的部隊圖像。
- 未跑測試、建置或慢網路量測，尚未發布；進度體感及不同地圖素材是否完整仍待統一驗證。

## v1.524 巨神兵清邊保留攻擊炮焰（2026-12-25，開發中）

- 基本姿勢圖集的攻擊排含橘金炮焰，原本對兩張圖集一律清除高飽和紅像素，可能削掉炮焰的紅色外焰。
- 基本姿勢圖集只在攻擊排保留亮金炮焰核心周圍的紅像素；其他姿勢與步態圖集仍清理高飽和純紅雜邊。圖片源檔沒有改寫。
- 未做遊戲畫面驗證、測試或建置；需確認紅色雜邊減少且炮焰完整保留。

## v1.525 船艦失效航線提早重規劃（2026-12-25，開發中）

- 船艦沿 A* 航線 160 tick 無法縮短剩餘路程才清除舊線，並再等 40 tick 才重試；路線卡在岸邊時會長時間沿舊方向打轉。
- 改為 60 tick 無進展就依船隻目前位置重建航線，重試間隔縮至 10 tick，減少沿岸卡住時的等待。
- 未跑測試、建置或遊戲模擬；狹窄海域、港口外牆及群島近岸的脫困結果仍待統一驗證。

## v1.526 修正建築特寫圖集裁切比例（2026-12-25，開發中）

- 建築美術圖集規格為 4 欄 × 3 列，但左下角特寫沿用單位圖集的 4 × 4 縮放與列位置，可能將相鄰建築裁進特寫。
- 建築特寫改用 400% × 300% 背景尺寸，垂直格位改按 3 列計算；單位圖集維持 4 × 4 裁切。
- 未做畫面驗證、測試或建置；各時代建築特寫格位仍待統一確認。

## v1.527 轟炸機炸彈呈現下墜投放（2026-12-25，開發中）

- 一般轟炸機已有炸彈形投射物與範圍爆炸，但投射物只沿地面座標移動，畫面缺少從空中落下的高度變化。
- 投射物新增可同步／存檔的高度欄位，模擬逐 tick 下降；Renderer 顯示地面投影、下墜線與空中炸彈，命中落地後再結算爆炸。
- 未執行測試、建置或多人／重播檢查；落地視覺和既有存檔相容性待統一驗證。

## v1.467 開局素材拆成首幀優先與背景批次（2026-12-25，開發中）

- 玩家驗收補充：素材載入慢時先看到簡化圖形；進度顯示可以提示等待，但開場非必要圖片不應一併卡住戰場。
- 優先批次限於選單陣營肖像、本局實際開局陣營的兵種／防空圖，以及首幀必要的建築、資源、地形和時代地表圖；仍等 Renderer 實際圖像解碼後才開放首戰。
- 其餘共用圖像於首戰放行後背景載入，右下角顯示不遮擋操作的進度條；未解鎖時代、專用單位、十二月節慶素材仍沿用按需載入。慢網路量測、測試與發布待所有開發收尾。

## v1.468 AI 主堡遭襲時暫時抽調地面守軍（2026-12-25，開發中）

- AI 原本會在主堡 520 單位內看到敵軍時派工建防禦塔，但既有地面軍仍持續攻擊敵方，沒有立即攔截基地附近的可見地面威脅。
- AI 現在依難度選最近的 4／7／10 名存活地面作戰單位防守，直接追擊目前可見且靠近主城的敵方地面部隊；每個 AI 回合更新目標與防守位置。威脅消失後解除這段短程防守命令，回到既有攻勢流程；核能發展期原有守備點仍保留。
- 目標與候選排序使用距離、單位 ID 固定排序，沒有新增模擬欄位。尚未執行測試、攻防矩陣或發布。

## v1.469 巨神兵素材替代稿品質檢視（2026-12-25，素材仍未完成）

- 重新檢視現行高解析基本姿勢圖與步態圖，透明輪廓外仍有紅色邊緣雜點；這不是解析度放大能單獨解釋的問題。
- 以現有姿勢圖為目標產生一版只清邊的替代稿，但紅色外溢反而更明顯，未接入遊戲或覆蓋現有素材。巨神兵乾淨透明邊緣與細節品質仍未完成；保留現行可用圖集，繼續其他遊戲開發。

## v1.470 重武器開火增加後座與炮口焰（2026-12-25，開發中）

- 重型陸海武器雖已有粗亮彈道與大型爆炸，但單位開火時本體缺少機械後座和炮口瞬閃，射擊力量主要靠命中端呈現。
- 加農炮、砲艇、戰艦、驅逐艦、鐵甲艦與航母現在於每次攻擊週期前段短暫向後位移，並在前方繪出暖色炮口焰／亮芯；效果依現有 `attackTimer`、射向和單位半徑計算，不新增模擬同步欄位或隨機值。
- 尚未做畫面收斂、測試或發布。

## v1.471 AI 守軍依多個近城威脅分攤攔截目標（2026-12-25，開發中）

- v1.468 的守軍都追擊離主城最近的一個敵軍；多路同時來襲時，遠一點的敵人可能無人阻擋。
- AI 先按主城距離和單位 ID 排序可見近城地面威脅，再讓抽調守軍按各目標現有分配數、與守軍距離和穩定 ID 分攤追擊。仍受每個難度的守軍上限及 520 範圍限制；沒有新增同步狀態或隨機選擇。
- 尚未執行攻防測試、難度矩陣或發布。

## v1.472 開局預載改用 Renderer 與首頁實際圖片物件（2026-12-25，開發中）

- 首幀優先載入雖已縮小素材批次，但預載器另建 Image 物件；同一 URL 即使共用 HTTP 快取，仍需多份圖片物件完成解碼，Renderer 也要另等自己的實際圖像，增加解碼工作與等待競速面。
- 開場預載現在直接等待 Renderer 的建築／地形／資源及本局陣營兵種／防空圖像，選單肖像則使用首頁已建立的 img。載入器串接既有 onload／onerror 回呼，保留 Renderer 的地形切片和色鍵快取建立；解碼進度改由這些實際使用的圖片回報。
- 舊時代、未出場單位與背景批次沿既有延遲策略。尚未做慢速網路量測、測試、建置或發布。

## v1.473 首幀素材請求提高瀏覽器載入優先級（2026-12-25，開發中）

- 玩家驗收回報：遊戲素材載入偏慢，開局常先看到簡化圖形；素材載入體感仍需改善。這項回報併入素材載入待辦，不以已有進度條視為完成。
- Renderer 實際使用的首幀建築、地形、資源、本局陣營單位與防空圖片設為高請求優先級；首頁陣營肖像也明確要求高優先載入，讓首屏與首戰必需圖片先於非急用素材排程。
- 延續 v1.472 的實際圖片解碼閘門、進度顯示及非必要素材背景載入；慢網路實測、統一測試、建置與發布待開發收尾。

## v1.474 AI 守軍回應經濟與軍事據點周邊威脅（2026-12-25，開發中）

- 原本基地守軍只在敵軍進入主堡 520 單位內時攔截；攻擊前哨、港口、資源建築或核能設施的敵軍可能持續破壞據點而沒有觸發守軍調度。
- AI 現在按可見敵方地面部隊到己方主堡、前哨、港口、礦坑、石礦、機場及核能設施的最近距離辨識威脅，再由現有難度上限內的守軍分攤攔截目標。只讀可見單位與據點，並用距離和單位 ID 固定排序。
- 未執行測試、AI 攻防矩陣或發布。

## v1.475 AI 防禦塔靠近正在受威脅的據點（2026-12-25，開發中）

- v1.474 已讓守軍攔截攻擊資源與軍事據點的敵軍，但防禦塔仍只依主堡方向選址，遠端據點遭襲時缺少就地防線。
- AI 依最近的可見地面威脅據點選塔址，防禦塔沿威脅方向建在該據點附近；保留每個難度既有的局部塔數上限，並由原建造選址流程避開海岸、其他建築及不可施工位置。
- 未執行測試、AI 攻防矩陣或發布。

## v1.476 炸彈命中與核爆加入 CC0 錄音（2026-12-25，開發中）

- 轟炸機與航母投彈原先只有合成爆炸音；核爆也使用合成音，缺少有重量感的錄音辨識。
- 新增 Kenney Sci-Fi Sounds CC0 1.0 的 `explosionCrunch_002.ogg` 用於轟炸機／航母炸彈命中，`lowFrequency_explosion_000.ogg` 用於核爆；另用 Kenney Impact Sounds CC0 1.0 的 `impactMetal_heavy_000.ogg` 表現巨神兵與陸上加農炮重擊。素材本地打包，載入失敗仍沿用原合成備援。來源、SHA-256 與官方頁面 robots 阻擋情況記入 `src/assets/audio/sfx/SOURCES.md`。
- 車輛行進與一般飛機專用聲音仍待補足；未做聽感測試或發布。

## v1.477 群島應急補木增加食物交易選項（2026-12-25，開發中）

- 原有群島木材應急供應只收金屬；當玩家木材不足、金屬也不夠保留船艦或建築成本時，仍會無法下單。AI 的進口木材也只有金屬付款路徑。
- 新增食物換木材交易：未研發區域貿易時，群島每 500 食物換 100 木材；完成研究後每 300 食物換 100 木材。建造卡與海軍訓練卡會先評估金屬方案，金屬不夠時改用食物方案，並保留該建築／船隻原本需要的食物與金屬；市場可手動使用。AI 亦在金屬採購不可行時使用食物方案，保留至少 420 食物與後續發展預算。
- 更新同步命令與重播交易白名單。尚未做單元／多人測試或發布。

## v1.478 巨神兵解析度與開局素材顯示問題續查（2026-12-25，開發中）

- 巨神兵基本姿勢圖集為 1254×1254，4×4 每格約 313×313；renderer 繪製寬約 192 CSS px，DPR 2 時約需 384 實體像素。解析度放大最多造成輕微柔化；目前圖集可見紅色邊緣溢色，第三次 AI 清邊稿仍有此瑕疵，沒有替換素材。下一步需取得乾淨輪廓素材並按遊戲實際倍率收斂。
- 玩家最新回報開局仍會短暫看見 SVG／簡化圖形。既有優先下載、Renderer 解碼閘門及背景進度條尚未排除該首屏症狀；須定位實際 SVG／簡化繪製來源，將它加進優先素材批次或讓遮罩等到對應首幀素材解碼後再收起。
- 未接入生成替代圖；未執行測試、建置或發布。

## v1.479 首頁主視覺併入開局素材解碼閘門（2026-12-25，開發中）

- 既有初始優先批次等待勢力肖像、開局部隊及戰場核心素材，卻沒有等待首頁最顯眼的主視覺 WebP；雖然圖片已設高請求優先級，下載／解碼仍與閘門完成競速。源碼沒有實際 SVG 資產或 inline SVG；單位素材未就緒時會畫 Canvas 幾何備援，與玩家描述的簡化圖形相符。
- 現在從 `<picture>` 讀取當下裝置實際選中的 `currentSrc`，把首頁已建立的同一個 `HTMLImageElement` 放入開局優先批次並等待解碼，避免新增另一份圖片物件；預載器也會依 `currentSrc` 辨識 responsive `<picture>` 已載入的實際來源，不把它誤當成尚未載入而重設 `src`。另等候三個勢力肖像各自的 `<img>` 解碼完成，避免只等同一圖集的第一個 DOM 圖片。首屏閃現可能因此改善；最終來源與呈現結果待統一驗證，尚未測試、建置或發布。

## v1.480 車輛、船艦與飛機移動增加引擎音（2026-12-25，開發中）

- 車輛／飛機行進原本沒有可辨識的錄音；現有船艦炮擊與命中聲不代表船艦移動聲。
- 加入 Kenney Sci-Fi Sounds CC0 1.0 的 `engineCircular_000.ogg` 與 `spaceEngineSmall_000.ogg`。移動命令成功後，地面車輛／巨神兵與船艦分別播放低速引擎音，固定翼播放較高音調引擎音；每次截取 1.3 秒並做短淡出，分領域 1.5 秒限頻，混合編隊依空、海、地面機動單位優先播放一種，避免一個命令疊出多段聲音。來源與 SHA-256 記入音效來源表。
- 尚未聽感收斂、測試或發布；連續移動循環仍是後續音效工作。

## v1.457 開局素材等待 Renderer 圖像解碼（開發中）

- 玩家實測回報低速載入時先出現簡化備援圖形。預載流程已等待獨立預載圖片解碼，但 Renderer 會使用另一組 `Image` 物件，存在副本先解碼完成、實際繪製圖片仍未完成解碼的競速窗口。
- 新增 Renderer 開局核心素材解碼閘門，等待實際建築、地形與資源圖像成功解碼後才標記開局素材就緒；進度遮罩顯示「套用戰場素材」，並在此階段完成後放行。未登場時代、裝飾與專用單位仍按需載入。
- 尚未進入統一測試或慢速網路驗證，需待所有開發項目收斂後一併執行。

## v1.458 巨神兵縮放品質與解析度診斷（開發中）

- 現有基本圖每格約 313×313，renderer 按 192 CSS px 繪製；DPR 2 時約需 384 實體像素，存在約 23% 的輕度放大，解析度會略微影響細節，但不是觀感不佳的唯一原因。Canvas 巨神兵專用繪製已設為高品質圖像平滑，降低放大時的低品質取樣。
- 依現有圖集風格試作兩個高解析替代版本，均有明顯紅色邊緣殘影，未採用；高畫質、透明邊緣乾淨的替代美術仍待完成。未執行測試、建置或發布。

## v1.459 巨神兵與 B-2 死亡後保留機體殘骸（開發中）

- 一般陸海空單位已有 14 秒淡出殘骸，但死亡追蹤明確排除巨神兵與 B-2；兩者短暫死亡演出結束後會直接消失。
- 取消兩種終極單位的殘骸排除，播放原有倒下姿勢演出後，依各自專用圖集繼續繪製 14 秒並逐漸淡出，讓終極單位死亡結果持續留在戰場上。尚未測試或發布。

## v1.460 AI 依時代與食物存量增加農場（開發中）

- 原 AI 農場數量固定兩座；高時代軍隊擴編時即使食物存量偏低，也不會增建食物來源。
- 農場目標依時代提升：拓荒／農業時代基本兩座、工業時代三座、新能源與核能時代四座；食物低於 240 時額外提高一座，最多五座。沿用既有資源保留與建築選址邏輯，避免搶占時代升級預算。
- 尚未執行 AI 經濟回歸、長局測試或平衡驗證。

## v1.461 建築摧毀後播放傾倒與碎片殘影（開發中）

- 建築被摧毀時原本立即從 renderer 清單移除，只剩爆炸與煙塵特效，看不出建築本體倒塌。
- renderer 記錄上一幀可見建築；建築消失後短暫保留其位置、時代及陣營，繪製 0.9 秒壓低傾倒、碎片飛散和擴散塵煙，總殘影約 2.5 秒淡出。未在最後可見時目擊摧毀的敵方建築不顯示死亡演出，維持戰場迷霧規則。
- 尚未執行畫面驗證、測試或發布。

## v1.462 建築摧毀殘影接入逐幀可見狀態（開發中）

- 建築殘影追蹤已接入每局 renderer 生命週期：逐幀保存建築快照、時代和當下是否可見；建築從模擬狀態移除時，只為最後一刻可見的建築建立短期倒塌殘影，換局時清空追蹤。
- 繪製通過獨立 death pass，保留傾倒、碎片與塵煙，避免在正常建築遍歷或霧區記憶中復活已摧毀建築。未執行畫面驗證或測試。

## v1.463 AI 食物短缺時同步調整採集分工（開發中）

- v1.460 已提高低食物存量下的農場目標，但高時代 worker 角色仍只在有升級目標時才把一名後段工人改派採集食物；沒有升級目標時，擴建農場未必帶來相應的採集人力。
- 高時代 AI 現在在食物存量低於 600，或正在籌備升級食物費用時，將一名後段工人的採集目標切到食物；食物恢復後自動回到原有資源角色。沒有改變人口、升級及建築費用保留規則。
- 尚未執行 AI 經濟回歸、長局測試或平衡驗證。

## v1.464 AI 嚴重缺糧時再增加食物採集人力（開發中）

- 食物低於 600 時，高時代 AI 原本多派一名後段工人採食物；低於 240 時雖會提高農場上限，採集人力卻沒有同步再增加。
- 食物低於 240 且可用工人至少八位時，再將一名後段工人改派食物，保留燃料優先角色，並避開人數較少時的主要金屬／石材分工。庫存回升後自動復原。
- 尚未執行 AI 經濟回歸、長局測試或平衡驗證。

## v1.465 已授權重炮素材接入陸上加農炮（2026-12-25，開發中）

- 新原創音效工具仍沒有可呼叫介面；專案已有來源記錄的 CC0 海戰炮聲及船體命中音。
- 陸上加農炮射擊現在可播放既有炮聲錄音，命中海上單位可播放船體命中音；沿用重型音效節流，未載入時保留合成備援；海軍聲音路由不變。
- 尚未做音量混合或不同戰鬥密度聆聽收斂，未執行測試或發布。

## v1.466 重型爆炸補上地面衝擊環與飛散碎片（2026-12-25，開發中）

- 對非核、尺寸達重型門檻的大型 blast，新增貼近地面的橢圓衝擊環及五道外飛碎片軌跡，使用現有爆炸事件位置、尺寸與生命週期；不新增隨機狀態，也不更改核爆 5.6 秒分段演出。
- 尚未做視覺收斂或測試。

## v1.426 船艦靠岸卡住改善（開發中）

- 玩家實測回報船會卡在岸邊。失敗 run `51594478023` 同時證實船進入障礙緩衝區後仍沿指向障礙的航點轉舵，位置固定在 `(1361.1,1891.1)`、航向 `0.303`、距目標 `440.8`；淺水點擊目標也可能落在不可航區。
- 海軍受阻時現在朝建築外側或投影後的安全水域短暫脫離，再沿保留的 A* 航線前進；玩家對水深不足處下達命令時，目標先投影到安全水域。已新增近岸回歸案例，但依開發順序尚未執行測試。
- 其餘十二項列於上方並依序推進。統一測試安排在未完成開發項目完成、發布後。

## v1.427 放大並綁定左下角選取特寫（開發中）

- 桌機 HUD 將特寫畫布從 62×52 放大到 104×96，並擴大選取欄；單位與建築圖集依正確格位放大裁切。特寫節點附上目前選取 ID 和名稱，群組／空選取會清空圖像以免保留不相關內容。
- 尚未逐單位檢視各種圖集素材與響應式版面；統一測試／視覺驗證仍按總開發順序留到最後。

## v1.428 轟炸機實際投彈並沿攻擊航線飛行（開發中）

- 一般轟炸機改為投放可見炸彈，命中時對爆心周圍敵方單位與建築造成遞減範圍傷害並播放大型爆炸效果；投彈彈道速度較炮彈慢。
- 截擊機、偵察機與一般轟炸機進入攻擊射程後沿目標盤旋，保持航向前進並按冷卻時間攻擊；B-2 核打擊流程保持專用。
- 已補充投彈範圍傷害及固定翼持續飛行案例，未執行測試。

## v1.429 巨神兵新增四向四步態透明圖集（開發中）

- 以現行巨神兵造型為參考生成 4×4 透明點陣走路圖集，供四方向、四個步態影格使用；renderer 行走時載入新圖，其他待改動姿勢仍沿用原動畫圖集。
- 新素材 `nanhai-giant-mech-walk-v2.webp` 由內建 imagegen 生成，無 SVG、無外部圖像輸入；原始生成 PNG SHA-256 `0ff75c5908878f5777f03977cc0ce3a55df9c45d59583acf98a8b6caf389486c`，保留解析度轉 WebP 後 SHA-256 `98cc5bb016f4ec6d227f2d4415309bdef437a945f4686c936fd28a934080945e`。行走動畫尚未執行測試與畫面檢視。

## v1.431 巨神兵基本姿勢改用高解析圖集（開發中）

- 對照素材尺寸與 renderer 繪製大小：舊基本姿勢圖集 448×1120，每格 112×112；巨神兵半徑 48，基本姿勢按 192×192 繪製。新走路圖集 1448×1086，每格 362×271，故走路不是同一個低解析來源；姿勢細節仍受舊基本圖限制。
- 新增 1254×1254 透明 4×4 圖集，每格 313×313，包含待機、開火、受擊與倒下四列及四向視角；已接入 renderer 與 HUD 指令卡，取代舊低解析基本姿勢素材。沒有 SVG；原始生成 PNG SHA-256 `dbc7c726d51249810c400453eee3ee8a4a03c115032ee2f3db102e5781bc9c9a`，保留解析度轉 WebP 後 SHA-256 `2a05493e16ebb82abe3801b332a9a87016e24fdb70a6b39612f2a848e2f8cc72`。
- 尚未跑測試、發布或在遊戲場景做實際縮放檢視。走路圖集視角順序與基本姿勢圖集方向標號仍需整體核對。

## v1.432 開局預先載入本局陣營部隊圖（開發中）

- 原核心整備流程有載入進度條，但一般部隊、現代部隊、海空俯視圖與防空車圖集都列為延後載入；單位第一次繪製時才啟動下載，因此先顯示 Canvas 簡化備援圖形。
- 新增依陣營預載一般部隊圖集與防空車專屬圖集；單人及多人開局按實際參戰陣營載入，checkpoint 開局依 checkpoint 內陣營載入。未在開局使用的時代與單位素材仍延後載入。
- 仍需確認 Renderer 圖片元素解碼完成與預載 progress 完成的順序完全一致；未執行測試或視覺驗證。

## v1.433 航空母艦接入核能時代海軍（開發中）

- 新增航空母艦單位：核能時代、港口生產、15 人口、58 秒訓練；成本食物 520、木材 820、石材 260、金屬 1180、能源 860；耐久 1900，低速且轉向半徑 390。
- 航母在長射程攻擊時發射艦載機；命中對半徑 112 內敵軍與建築造成遞減範圍傷害，畫面加入飛機彈體與大型爆炸／煙塵。AI 會在核能時代且資源允許時生產一艘，並列入海軍巡航與敵艦目標評估。
- 新增原創透明俯視航母 PNG 並登錄素材來源／SHA；renderer、港口命令卡與選取半徑已接上。尚未跑測試、發布或做實際遊戲內視覺／平衡檢視。

## v1.434 開局素材依急迫性排序（開發中）

- 原流程在選單圖後先等共用場景圖，之後才載入實際陣營的基本部隊與防空圖，這讓最先出現在戰場上的素材排到較後面。
- 開局改為選單圖 → 參戰陣營基本部隊／防空圖 → 共用戰場圖。進度遮罩逐階段顯示目前載入內容和檔案進度；未參戰陣營、未解鎖時代與節慶素材維持延後載入。
- 已有的預載解碼完成條件保留，避免只完成網路下載但畫面還沒解碼就放行。未執行測試、建置或瀏覽器檢查。

## v1.435 大型單位素材改用高品質 WebP 傳輸（開發中）

- 玩家指出開局慢且素材會晚到。檢查素材檔案發現新巨神兵基本／步態圖和航母圖三張 PNG 合計約 4.9 MiB；保留原始像素尺寸，轉 WebP quality 92 後合計約 1.2 MiB，減少約 75% 傳輸量。
- renderer 與 manifest 改用透明 WebP；保留生成原圖雜湊及 WebP 執行檔雜湊在素材來源紀錄。沒有改成 SVG，也沒有縮小原圖解析度。
- 後期單位素材仍延後載入，配合 v1.434 的陣營優先順序。尚未做視覺驗證、測試或發布。

## v1.436–v1.441 可建造並自動對齊城牆與城門（開發中）

- 新增石牆與城門建造類型、成本、耐久、建造卡和戰場外觀。友軍路徑可穿過己方城門，敵軍無法穿過；牆和門都可被攻擊摧毀，巨神兵越牆、飛機依空中直線路徑通過。
- 每次建造一段構件；相鄰構件依附近同陣營牆／門位置自動判斷水平或垂直並排，允許接出兩種方向的防線。多人／重播兼容仍待統一驗證；未執行測試、建置或視覺驗收。

## v1.437 AI 依可見敵軍組成調整兵種（開發中）

- AI 每回合依照目前視野內敵軍兵種和數量，評估已解鎖且有生產設施的反制單位；計入現役和生產佇列，依難度控制反制兵力目標，並保留時代升級資源。
- 決策採固定兵種次序解決同分，避免不同語系執行環境改變同步模擬結果。尚未執行測試或平衡矩陣。

## v1.438 節慶戰場素材改為首次需要時載入（開發中）

- 聖誕戰場裝飾圖集從核心開局素材移至延後集合；renderer 僅在十二月節慶狀態啟動時請求圖集，非節慶月份不下載。節慶首頁驚喜素材仍維持首頁可用。
- 圖集延遲載入失敗仍沿用可重試的素材錯誤提示。未執行測試或瀏覽器驗證。

## v1.439 核能時代素材改為首次需要時載入（開發中）

- 核能時代房規開關仍決定玩法，但開關開啟時不再在選單／開局預載全部核能建築、科技和終極武器素材。renderer 在核能單位、建築或科技卡首次需要時載入對應資產。
- 失敗素材仍可由既有重試流程重新請求；尚未執行測試、網路節流驗證或發布。

## v1.442 開局部隊與戰場核心素材併行載入（開發中）

- 玩家實測補充：素材慢到時開局常先看到 Canvas 簡化備援圖形，需讓最先登場的單位與戰場素材優先到位。
- 原本選單、陣營部隊、防空、戰場核心素材分批等待；現在保留選單可先開放的階段，之後把本局陣營部隊／防空及共用戰場核心素材合併成同批預載與解碼，避免兩輪串行網路等待。
- 整備進度增加已完成數與百分比。核能、聖誕、未登場時代與專用單位仍走延後載入。尚未做節流網路量測、測試、建置或發布。

## v1.443 巨神兵重擊增加爆點與擴散煙塵（開發中）

- 巨神兵命中改用大型爆點並延長呈現時間；附加確定性上升擴散的多團煙塵，避免重型攻擊和普通近戰共用小型圓環效果。
- 重型命中事件納入 blast 類型以使用現有重型戰鬥回饋；尚未執行測試、建置或戰場畫面驗證。

## v1.444 航空母艦與艦載機攻擊提升辨識度（開發中）

- 航母主體繪製加大約三分之一，單位選取範圍同步擴大；保持海上碰撞半徑原值以免大艦體互相推擠造成航道堵塞。
- 航母攻擊使用更大的艦載機彈體和可見尾焰，強化「由航母派機空襲」的畫面辨識。尚未跑測試、建置或檢視實際場景比例。

## v1.445 核爆增加閃光、衝擊波、火球與蘑菇雲階段（開發中）

- 延續主堡命中後 5.6 秒的結算等待，在同一爆炸事件加入短暫白熱閃光、外擴雙層衝擊環、升起的火球與後段蘑菇雲／煙柱；核爆殘煙以固定位置與時間公式繪製，不使用隨機數影響同步。
- 尚未檢查實際鏡頭縮放、長寬視口、多人同步與重播表現；統一驗證仍留在開發收尾後。

## v1.446 AI 新增固定巡邏線空中偵察（開發中）

- AI 進入新能源時代並完成機場後，維持一架偵察機；按基地方向和飛機 ID 選擇兩條固定對角巡邏線，讓視野沿路掃過戰場。
- 偵察機使用既有 patrol 戰鬥偵測和目標遺失後回線機制；航線由模擬狀態保存，避免另加非確定性的隨機決策。尚未執行測試、長局平衡、建置或發布。

## v1.447 AI 海軍集結後攻擊可見目標（開發中）

- AI 海軍改為先在海上集結，至少三艘作戰艦才出擊；若編隊包含航母，需有防空驅逐艦護航。敵艦只有在 AI 隊伍視野內才會被選為攔截目標。
- 整隊後優先攻擊可見港口、機場、防禦塔，再攻擊敵方主堡；敵艦出現或艦隊整備完成時，解除原海上集結航點。每個選擇使用穩定排序，未加入隨機決策。尚未測試、平衡或發布。

## v1.448 地表裝飾圖移至首幀後背景載入（開發中）

- 從開戰必要素材集合移出地表裝飾圖集，改由 renderer 第一次繪製戰場時發出延後請求；地形材質、建築、資源與本局陣營兵種仍在開局前解碼。
- 圖集抵達後清除地表快取並顯示樹木／裝飾；失敗走既有可重試狀態。未節流量測或視覺驗證。

## v1.449 群島 AI 木材採購對齊下一艘船成本（開發中）

- 原 AI 群島交易只維持 120 木材緩衝；木材略高於 120 但低於可生產船隻成本時，不會買木材，海軍佇列可能持續卡住。
- 交易門檻現在依目前時代尚未達標的海軍目標（運輸船、早期艦艇、戰艦、驅逐艦、鐵甲艦、航母）調整到最高需木量，同時保留船塢、前哨與運輸船既有預留。未改交易匯率；尚未執行長局／交易迴歸、測試或平衡。

## v1.450 首頁與首戰素材合併優先載入（開發中）

- 玩家實測指出開局常先看到簡化圖形。追查發現首頁陣營肖像單獨載完後，才開始載入本局兵種／防空圖與首戰場景素材，形成額外一輪串行等待。
- 將首頁肖像、本局陣營兵種／防空圖和戰場核心素材合併到同一個優先批次；載入進度仍按圖片解碼完成計件，完成此批才放行戰場。首幀之後才會用到的裝飾、未解鎖時代和專用單位素材維持延後載入。
- 尚未量測慢速網路下的首幀時間，未執行測試、建置、發布或瀏覽器檢視。

## v1.451 AI 海空部隊持續依可見目標協同（開發中）

- 追查 AI 海軍目標流程發現：陸軍總攻門檻一到，新產生或暫無命令的船會先進入通用主城攻擊分支，略過海軍的集結／目標規則；既有隊伍也可能保留過期目標。
- 海軍現在在通用總攻分支之前每回合重算目標：優先攻擊目前視野內最近敵艦；沒有敵艦時，集結達標後攻擊依固定優先序選出的可見港口、機場、防禦塔或主堡；未達編隊門檻則回到海上集結點。轟炸機與截擊機改追擊視野內的敵軍單位或軍事設施，不再依全圖隱藏資料挑目標；進入總攻後仍保留主城作最終攻擊目標。排序穩定，不新增模擬狀態或隨機值。
- 尚未執行模擬回歸、長局平衡、測試、建置或發布。

## v1.452 巨神兵重擊增加身體前衝（開發中）

- 現行高解析攻擊格是單一揮擊姿勢，雖然已有大型命中爆點，單位本體在攻擊週期內幾乎靜止。
- renderer 現在依攻擊冷卻進度計算短暫前衝再收回，沿單位朝向位移約半徑三分之一；不改模擬位置、碰撞或同步狀態。
- 嘗試生成多格高解析揮擊圖時，候選邊緣仍帶有紅色殘影，未納入遊戲素材；目前以既有乾淨姿勢圖搭配 renderer 動作改善。未做畫面測試或發布。

## v1.453 AI 陸空總攻共享可見軍事目標（開發中）

- 原流程是地面兵種直接攻主城，空軍各自找視野內敵軍或設施，總攻沒有共用作戰目標。
- 進入總攻後，AI 會用地面突擊群位置排序目前可見的防禦塔、機場、兵營、靶場、馬廄、鑄造所和港口；陸軍與轟炸機／截擊機共同優先攻擊該目標，目標遭摧毀或視野變化後下一個 AI 回合重選。沒有可見設施時回到主城目標。新增一項固定回歸案例，未執行。
- 尚未做混編長局平衡、測試、建置或發布。

## v1.454 AI 依基地威脅方向建造防禦塔（開發中）

- AI 原有反制生產會應對兵種組成，但沒有在可見敵軍已接近主堡時建造地面防禦。
- AI 進入第一時代後，若視野內敵軍距主堡 520 單位以內，會依最近威脅的方向，在主堡外側派工建造防禦塔。簡單與標準難度最多維持一座、困難最多兩座；現有塔計入數量上限。
- 新增基地受威脅的固定回歸案例，未執行；尚未做難度平衡、測試、建置或發布。

## v1.455 AI 多項資源短缺時擴充勞動力（開發中）

- AI 原本採固定時代拓荒者數量，即使食物、木材、石材與金屬同時見底也不會增加採集人手，群島交易／資源目標之外的經濟成長因而缺少彈性。
- 保留原時代人數作基準；至少兩種資源低於當前儲備門檻時加一位目標，四種以上短缺時加兩位，並受人口上限及現有資源門檻約束。現有採集角色按資源儲備缺口重新分配。
- 新增資源短缺時超過固定基準補充工人的回歸案例，未執行；尚未驗證島嶼長局與難度平衡。

## v1.456 工業時代依金屬／石材短缺擴建產能（開發中）

- AI 原本在核能目標以外最多只維持一座礦坑和一座石礦；工業時代庫存低時，即使還有未開採礦點也不會增加來源建築。
- 工業時代金屬低於 420 時允許擴建到兩座礦坑，石材低於 360 時允許擴建到兩座石礦；核能資源目標仍優先保留原有礦坑門檻。每座建築仍需可用礦點、工人、建築費及時代／核能保留資源。
- 新增第二座金屬礦坑的固定案例，未執行；石礦情況與長局產量平衡留待開發收尾。

## v1.440 巨神兵圖集方向映射核對（開發中）

- 檢視實際透明基本姿勢與步態 WebP，並對照 renderer heading-to-cell 映射：基本姿勢正／右／背／左，步態東／南／西／北，各列舉的視角與程式角度一致。
- 素材解析度問題已由新高解析原圖處理；實際場景縮放品質及姿勢動畫觀感留在發布後統一驗證。

## v1.441 城牆構件依鄰接方向轉向（開發中）

- 牆段和城門檢查鄰近同陣營防禦構件的相對位置，renderer 將外觀自動轉成水平或垂直；不新增模擬狀態欄位，建造命令／重播格式維持既有結構。
- 路徑碰撞仍以建築圓形安全半徑計算；實際防線連接密度與多人重播結果待最終統一驗證。

## v1.430 重武器、倒塌回饋、音效路由與戰場殘骸（開發中）

- 加農炮、鐵甲戰艦、巨神兵、B-2 的成本、耐久與傷害上調；一般爆炸及建築摧毀新增較大的爆點、二次爆點與煙塵。
- 一般陸海空戰鬥單位死亡後繪製低對比殘骸，14 秒內逐漸淡出；巨神兵和 B-2 延用既有專屬死亡動畫。
- 現有音效清單只有弓箭、馬蹄、艦炮／艦艇命中及四種刀劍素材；Sound 音效生成工具本 session 未提供，因此沒有新增不相符的替代音檔。
- 尚未開發核爆延後結算、航空母艦及城牆／城門；這三項連同視覺整合仍是主要待辦。依流程不執行測試。

## v1.425 原地轉向限定船艦（2026-12-24）

- `ca1e4ba` 精確驗證 `51593272916` 為 186/196，失敗包含陸軍繞建築、核能長局和群島 AI。共同原因是 v1.424 把受阻時零步長轉向套用到陸軍，讓陸軍路徑受阻後也停住。
- 原地轉向現在只套用海軍；陸軍與其他單位受建築阻擋時清除舊路徑並重新尋路，焦土阻擋仍走既有重尋安全路徑。此修正待推送後由統一雲端驗證。

## v1.424 受阻時保留航路並按轉向上限調整船首（2026-12-24）

- `905394b` 的精確驗證 `51589765263` 再次只在船艦航路案例失敗：`best=440.8`、`stall=1199`、目前航路 `0/2`，第一航點一直是 `(1372,1908)`，`retry=none`。船被建築擋住後，每 tick 都刪除路線並立即重建同一條兩航點 A*，令索引永遠回到 0。
- 原先實作把相同處理套用到陸軍，導致陸軍受建築阻擋時停住；回歸已由 v1.425 限縮為海軍專用。

## v1.423 船艦航路失敗輸出索引與停滯證據（2026-12-24）

- `7280f08` 的精確驗證 `51587229181` 仍只在船艦航路案例失敗，但船已前進到 `1361.1,1891.1`、航向 `0.303`，距目標 440.8；相較 v1.420 的完全停在 1339.9，提早啟動航路有改變行為但尚未完成繞障。
- 擴充既有案例的失敗輸出，記錄最佳目標距離、最長無進展 ticks、目前 A* 航點索引／數量／座標及重試 tick。commit `905394bdceecee74887ed0c6625d9c8e93a5ce8c` 的 Pages workflow `51589635638` 成功；精確驗證 `51589765263` 在同一航路案例失敗並輸出上列路由證據。

## v1.422 船艦在轉向半徑內提早啟動海域尋路（2026-12-24）

- `bd80349` 精確驗證 `51583661490` 仍以同一航路案例失敗：船停在 `x=1339.9`，距障礙中心約 50 單位，航向 `0.013`，距目標 460.1。只允許在緩衝區內朝外脫離仍來得太晚，船已無空間完成轉彎。
- 現在沿船首方向投射「轉向半徑＋船體碰撞半徑＋24」的探測段；若前方地形、建築或核災焦土阻擋，就在真正碰撞前建立 A* 海域航路，讓船提早開始轉向。既有障礙航路案例會覆蓋此行為，尚未重跑。
- 修正已提交為 `7280f08045c162ea154a1f144f85c670fc268046`，Pages workflow `51587084677` 成功；精確驗證 `51587229181` 結果 195/196，唯一失敗仍是船艦航路，船前進後停在建築東南側。SVG 回歸門禁通過；航路待 v1.423 診斷。

## v1.421 將禁用 SVG 加入素材回歸門禁（2026-12-24）

- 新增素材回歸案例，掃描 `src/assets` 與 `public`（含子目錄）拒絕 SVG 檔，並拒絕 V2 主 UI 新增內嵌 SVG；現行遊戲美術維持 WebP、PNG、JPG 點陣素材。
- 只新增測例。commit `33489223c51bf79fc379b1b73a22b68b477e485b` 已推送且 Pages workflow `51585237023` 成功；驗證 `51585386837` 為 195/196，新增 SVG 門禁通過，唯一失敗為船艦繞障。

## v1.420 船艦在障礙緩衝區內可沿安全方向脫離（2026-12-24）

- 精確驗證 `51580130169` 對 SHA `898e409a2df9dda83f6fe40dc11877e15f1b0c52` 的 195 項單元／服務測試為 194 通過、1 失敗；唯一失敗是船繞過建築未抵達，剩餘距離 460.1。船停在建築碰撞緩衝區內時，A* 的 `canOccupy` 將所有仍在緩衝區內的鄰點拒絕，即使鄰點正讓船遠離障礙，因此路由無法起步。
- 初版嘗試允許路由在船已處於建築緩衝區內時，只往遠離障礙的鄰點脫離；但精確驗證 `51583661490` 顯示船仍會卡在障礙前，已由 v1.422 改為提早啟動尋路。
- commit `bd80349c2c597fdd7ec398e5d4cae0e0fa4c1192` 的 Pages workflow `51583530375` 成功；該 SHA 驗證未通過。公開 HTML 與 bundle 均回 200。

## v1.419 戰場 HUD 品牌標誌改用 PNG（2026-12-24）

- 清除 HUD 唯一一段 SVG 標誌，改顯示既有 PNG favicon，並以 E2E 斷言涵蓋標誌格式與圖片來源；其他 SVG 向量 pictogram 樣式保留但目前無 SVG 元素引用。
- commit `798486ca15dfd648f4af26b63a5c1439c4918fcf` 已推送，Pages workflow `51583016510` 成功；尚未跑該 SHA 的統一驗證。舊 SHA `898e409` 的統一驗證已定位出 v1.420 所述船艦失敗。

## v1.418 修正候選驗證暴露的船艦與舊斷言（2026-12-24）

- v1.417 候選 SHA `2b27da584be3147471ebd7a707fc9c0844300457` 已發布到 Pages，公開 HTML、JS、CSS 與 PNG favicon 均 HTTP 200。精確驗證 `51577206285` 的單元／服務測試為 192/195，之後的 E2E、矩陣及 Worker 步驟未執行。
- 三項失敗是：船艦仍未完成障礙航路；核能時程案例引用已拆分的舊 reserve 方法；採集案例把燃料節點初始庫存寫死為 800，與現行起點配置不符。船艦現在以前視點必須位於船首前方為條件，前視距離擴至能支援較大轉彎半徑；後兩項案例已改按現行 API 與節點初值斷言。
- 修正已寫入候選，尚未重新執行；待程式收斂後發布新 SHA，再統一驗證。

## v1.417 每座群島新增第三個木材補給點（2026-12-24）

- 每島木材由兩個採集點增加為三個，初始木材容量由 2700 提高到 3900，三點皆沿用每秒 34 的自然回補；八席地圖仍按玩家數將群島木材回補加倍。新增點設在島內，減少同島兩方共用木材點時因採集競爭而斷掉造船供應的機會。
- 已增回歸案例，逐島核對三個木材點、總容量及回補率；只編寫測例，尚未執行。與核能及船艦候選一併發布後統一驗證。

## v1.416 海船以安全前視航點通過急彎（2026-12-24）

- A* 航路的近距轉角可能比船艦實際轉彎半徑更密，船隻會持續追逐已錯過的航點而繞圈。海船現在最多前看 24 個後續航點，從最遠點往回找第一個可直線通過的航點；每段仍逐點檢查海域、建築與核災禁區，無安全直線時沿原 A* 航點行進。反向搜尋找到首個安全點即停止，避免開闊海面每個候選都重做碰撞檢查。
- 已加入「船艦須完成障礙航路，不能繞圈」回歸案例；僅編寫測例，尚未執行航行驗證。待開發候選收斂後隨整體內容發布並統一驗證。

## v1.415 核武與巨神兵改為並行支線（2026-12-24）

- AI 原本把「巨神兵工程、機甲工坊、巨神兵出廠」設成戰略核武研究的硬前置，導致 B-2 支線被巨神兵生產阻塞。兩種科技現在不再互為前置，研究佇列先排戰略核武、再排巨神兵工程；經濟預算同時保留兩支線尚缺目標。有可用機場時可生產裝彈 B-2，缺少可用機場時不會因此停住巨神兵支線。B-2 訓練可使用自身預留費用而保留另一支線預算，仍受人口上限約束。
- 已增「B-2 與巨神兵支線同時保留下一階段資源」回歸案例，但尚未執行；未跑測試、建置或矩陣。併入整體候選後再發布並統一驗證。

## v1.414 移除 SVG 圖片資產（2026-12-24）

- 遊戲 favicon 改為 256×256 PNG；移除未使用的 SVG 分享封面，Pages 產物檢查改驗證 PNG favicon。既有社群分享封面維持高解析 JPG，聖誕驚喜插畫與戰場裝飾維持 WebP。
- commit `72cb7713bd9b8ba93b24008583f31a703f3bea31` 已發布，Pages run `51571570899` 成功；公開首頁及 PNG favicon 回讀 HTTP 200。統一驗證 `51571717534` 已取消，待開發收尾後重跑。

## v1.413 核能 AI 預算解除機場資源死鎖（2026-12-24）

- `626299f` 發布後的 27 場核能矩陣為：核電廠 14/27、機甲工坊 12/27、巨神兵 10/27、B-2 7/27，未改善 v1.411 基準的 15/27、11/27、11/27、9/27。
- 逐場資源狀態顯示，海峽與低地多場 AI 在金屬僅 25–90、沒有礦場時，仍預留 180 金屬建機場；這同時卡住金屬 bootstrap 礦坑、核工程／核電廠優先鏈。群島已有更多場次走完核能鏈，問題集中於缺金屬時的主線預算。
- 核能關鍵建築與核能資源 bootstrap 不再被未建機場的預留額阻擋；核能優先研究亦可先支付自身費用。新增三個回歸案例覆蓋礦坑、核工程研究與核電廠建造。尚未測試、發布或重跑矩陣。
- 第一輪發布後單元測試 193/194；把礦坑決策前移後，`51563539518` 仍是同一項失敗。對局快照顯示海峽 1v1 兩隊主城都離既有金屬礦脈過遠，主城領土內沒有可建礦坑的位置。
- 現已改為海峽／大陸所有主城起點都配置可達的五類本地資源；2 人局維持原有各資源總量級，資源分到兩隊周邊，取代無法到達的全圖靜態分布。核能 AI 仍會先安排金屬補給礦坑。這些改動已隨 commit `72cb7713` 發布；統一驗證留待整體開發收尾。
- `51566348648` 通過礦坑案例，但同一輪發現木材點靠近後改變既有採集往返時序。海峽／大陸 2 人局木材點現維持原本的較遠旅程，其餘本地資源位置保留；下一版待統一驗證。

## v1.412 核能防空補員優先於第二架 B-2 預留（2026-12-24）

- v1.411 發布後的 `51540953227` 單元／服務測試為 191/193。核能時間案例仍使用舊 300 秒期望；三地圖長局則在海峽 AI 防空全失後，900 秒內未補回六架截擊機。
- 程式檢視發現：核武科技完成後，第二架 B-2 的資源預留可能攔住截擊機補員。現已只在補回攔截機防線時解除這筆 B-2 資源預留，仍保留人口與時代預算；並更新核能延後時程案例為 600 秒。尚未重跑測試。

## v1.411 延長核能 AI 的發展窗口（2026-12-24）

- 已發布版本的 27 場核能對局中，核電廠 15 場、機甲工坊 11 場、巨神兵 11 場、B-2 9 場；海峽與大陸絕大多數對局沒有核警報。標準／困難對局多在舊核能備戰延長期結束後約 25 秒勝負已定，AI 幾乎沒有時間完成後段科技與核武生產。
- 將核能發展未完成時的進攻延後由 300 秒提高至 600 秒，讓 AI 先保留較長的科技、建築與核武生產窗口；矩陣輸出也補上研究佇列、資源庫存、資源建築與已裝載核彈數，便於下一輪對局後定位仍未完成的環節。README 已同步說明十分鐘上限與十二月戰場佈置。尚未執行測試或新矩陣。

## v1.410 十二月節慶佈置延伸至實際戰場（2026-12-24）

- 新增原創透明 WebP 戰場素材圖集；每年十二月 Canvas renderer 會在可用陸地放置點燈樹、補給禮物、港口燈標及花環燈飾，其他月份不出現。全程不新增 SVG 素材。
- 素材已加入 renderer 清冊與來源／雜湊紀錄；仍在開發階段，依既定流程延後統一驗證與 Pages 發布。

## v1.409 修正海空朝向 E2E 素材鍵與聖誕斷言（2026-12-24）

- v1.408 的 Pages 與建置成功；發布後 193 項單元測試及 P2P／八席網路 E2E 通過，但 V2 E2E 追蹤器等待錯誤鍵 `sea-air-*`。Renderer 實際將共用海空圖集預處理為 `sea-modern-*`，導致六類現代船機樣本被錯誤判定為零。
- E2E 追蹤鍵現與實際圖集一致，逾時訊息會列出各類樣本數；更新聖誕故事斷言以符合新文案。本機完整 V2 E2E 通過；正式建置、發布與新 SHA 統一驗證待執行。

## v1.408 聖誕驚喜升級為互動節慶場景（2026-12-24）

- 依使用者明確偏好移除聖誕驚喜中的 SVG；改用原創 WebP 高解析場景插畫，搭配飄雪動態、抵達標籤、三項節慶內容卡及可拆封祝福信。
- 保留台北時間整個十二月自動展開，並新增無 SVG、點開禮物及無障礙狀態檢查；待發布 Pages 後統一驗證。

# 南海爭霸 V2 全專案品質改善計畫

目前進度以最新版本為準；較早日期章節是當時的工程紀錄，不代表現行待辦。

開發與交付順序：先完成遊戲功能與缺陷修正；開發候選完成後先推送 GitHub Pages，供公開版本回讀；最後統一執行測試、建置及工程驗證。GitHub Pages workflow 若有部署必要門檻，須照實記錄其結果。

美術素材規範：遊戲及節慶驚喜的圖像不得使用 SVG；新圖與替換圖使用高品質點陣素材（PNG、WebP 或 JPG），並記錄來源與權利狀態。圖示如需向量造型，使用介面程式繪製，不以 SVG 圖檔交付。

## v1.407 等待海空精靈實際繪製取樣（2026-12-24）

- 海空朝向 E2E 改用等待九種單位各自累積超過 12 筆實際 canvas 繪製取樣，再比對位置與航向；避免固定 1.5 秒在 CI 慢幀／圖像載入時提前取樣。
- v1.406 的單元測試與 P2P E2E 通過，八席 V2 網路 E2E 通過；V2 E2E 在 transport 固定 1.5 秒取樣窗內未累積足夠繪製幀。v1.407 已改為事件條件等待並待發布。

## v1.406 隔離十二月驚喜與通用 V2 E2E（2026-12-24）

- 通用桌面、手機、平板及素材恢復 E2E 使用開發用季節覆寫停用自動驚喜；四項專用聖誕案例保留 12 月 1 日、12 月 31 日、11 月 30 日及 1 月 1 日自動顯示邊界檢查。
- v1.405 精確 SHA `d8801a0a3324811b550dcfc69cb6550be263b35b` 的單元測試與 P2P delta/resync E2E 通過；驗證 `51509726723` 在通用 V2 E2E 的教學按鈕被同一彈窗遮擋。v1.406 將一般 V2 E2E 與專用季節案例分開後 P2P／八席網路均通過；V2 E2E 之海空取樣計時由 v1.407 收斂。

## v1.405 隔離十二月驚喜與多人 E2E 流程（2026-12-24）

- 多人 P2P、網路及配對 E2E 使用開發專用 `test-christmas=off` 參數，讓測例從乾淨大廳狀態開始；聖誕自動驚喜本身仍由季節 E2E 案例驗證。
- v1.404 精確 SHA `cf1205d4babfbcd46c60a9013531517d155dc739` 的 `npm test` 通過；統一驗證 `51506268743` 在 P2P delta E2E 被聖誕彈窗擋住而中止。v1.405 隔離多人流程後 P2P E2E 通過，但通用 V2 E2E 仍受彈窗影響，已由 v1.406 全面隔離。

## v1.404 核警報期間保留後續波次預備隊（2026-12-24）

- 核警報期間不再把未指派截擊機補進已受損的舊組；預備隊留給後續新警報，避免首波傷亡先耗盡第二波的完整編隊。
- v1.403 精確 SHA `24bd6428fabf6717ebfca350a25fcbe52094ff86` 已部署；統一驗證 `51502986328` 的三波編隊案例通過 `npm test`。v1.404 已發布並通過 `npm test`；後續 P2P E2E 發現季節彈窗阻擋測例，v1.405 修正測試起始狀態。

## v1.403 核攔截機保留有效警報指派（2026-12-24）

- 已指派截擊機在目標 B-2 的核警報仍有效時保留原指令；可達性只用於新指派，避免飛行途中被重新分類而拆散編隊。
- v1.402 精確 SHA `ebc7a9a01309dfdf6ddb12c0bcfc8c5f9531fab4` 已部署，統一驗證 `51500869107` 為 192/193；船隻離岸失敗已解決，核警報編隊仍有一項失敗。v1.403 已發布但同一案例仍失敗；v1.404 修正舊組補員抽走後波預備隊的根因。

## v1.402 船隻離岸航點與核攔截編隊保留（2026-12-24）

- 船隻目的地超出地圖時改為先導航至地圖內的最近合法點，避免離岸航點因略超邊界而整段移動遭拒；到達邊界後不會繼續越界。
- 核防空編隊成立後，承諾狀態會保留至該次核警報結束，短暫可達性變化不會拆散後續波次。
- 地圖邊界航點修正已在 SHA `ebc7a9a01309dfdf6ddb12c0bcfc8c5f9531fab4` 發布；統一驗證確認此項通過。核攔截編隊修正不完整，已由 v1.403 繼續處理。

## v1.401 外島前哨優先於運輸船木材預留（2026-12-24）

- v1.400 的前哨修正已解除升時代及額外外島建設預留，但仍沿用 `aiNavalWoodReserve` 中首艘運輸船的 120 木材預留，無法用 200 木材立即支付 90 木材的前哨成本。
- 前哨建設現在跳過整筆海軍木材預留，讓已登陸工人先付費建成採集據點；已隨 commit `c6996529f48bcbba4e5ac13b1f4f91e7e882ede5` 發布。精確 SHA 的統一驗證 `51497711054` 執行 191/193；v1.402 修正後船隻離岸項已通過，核攔截編隊仍待修正。

## v1.399 船艦控制與聖誕驚喜發布（2026-12-24）

- commit `835bce41117dac6b345c3ed9fbb5b1b50eee1b45` 已推送到 `main` 並部署 GitHub Pages；發布 workflow `51494004613` 成功，公開首頁已回傳該版本的 HTML 與新資產 bundle。
- 船艦近距移動減速、轉向與航點捕捉修正，以及台北時間 12 月首頁自動展開聖誕驚喜均已對外發布；地表時代材質及此前候選改動一併發布。
- 精確 SHA 的發布後統一驗證 workflow `51494141041` 已完成，但 `npm test` 以 184/193 通過、9 項失敗結束；後續瀏覽器 E2E、核能矩陣、Worker 及公開資產一致性檢查未啟動。失敗中有五項過期案例期望（來源審查字串、船舶舊轉向半徑、巨神兵對空、五分鐘核能備戰時間及地面對空權限），也揭露船艦近距轉向率、已建立防空編隊保留、外島前哨預算及地圖邊界目標四項程式問題。
- commit `6e90e6237d6203b7e07c92ba2a8bc94dce3da4f4` 已部署；第二輪驗證 `51497035839` 在單元／服務測試中執行約兩分鐘後取消，沒有測試結論。檢查發現外島前哨仍會被「首艘運輸船」木材預留阻擋，已在 v1.401 修正；最新候選需重新發布並完整驗證。

## v1.398 聖誕驚喜於十二月造訪時自動展開（2026-12-24）

- 聖誕驚喜按台北時間在整個十二月有效，現在進入首頁約 0.45 秒後自動顯示；關閉後仍可按節慶星形按鈕重看。節慶文案不再只適用平安夜。
- 12 月 1 日及 31 日案例已改為檢查自動顯示；原始案例待 v1.399 發布後統一驗證。

## v1.397 船艦接近航點時減少繞圈與失控（2026-12-24）

- 船艦轉向半徑調低（運輸船 210、砲艇 195、快艇 205、戰艦 285、驅逐艦 305、裝甲艦 330），維持連續轉向但縮短繞航空間。
- 船艦接近移動目標會逐步降速並提高近距轉向能力；海上 A* 航點依船型使用 24–56 單位捕捉半徑，手動移動命令可在船體附近完成，減少全速越過目的點後繞圈追逐。
- 這是依實際遊玩回報的程式修正；待發布後統一驗證海峽、陸地沿岸與群島航線。

## v1.396 海空勢力美術縮放檢視與發布候選盤點（2026-12-24）

- 手動檢視共用俯視海空素材與三勢力徽記在 0.65、1.22、1.9 倍縮放的畫面；船首／機首仍可辨認，勢力色與徽記在三種尺寸都可辨識，沒有新增素材調整。
- 37 項啟用素材均在 `ART-PROVENANCE.json` 有 SHA、來源狀態及權利狀態；無法以倉庫證據核實的舊素材仍標示未核實。新地表圖集的生成提示與處理方式已記錄。
- 核能 AI、群島資源、海空移動、核警報同步、聖誕驚喜及地表時代材質改動均已納入 v1.399 公開候選；精確 SHA 的驗證狀態見本文件頂端。

## v1.395 參戰者多數時代帶動地表材質（2026-12-24）

- 新增 `nanhai-terrain-era-atlas-v1.webp`，供工業、現代、再生能源與核能四個時代使用。配色由工業偏土褐、現代深綠、再生能源明亮植被，逐步轉為核能時代冷調藍綠；海面沿用原海洋材質，避免只換陸地素材時水域也被錯誤染色。
- 全場以參戰者時代票數最多的時代作為地圖主材質，平票採較早時代；若每人時代都不同，採中位時代。此判定使用所有座位的權威時代狀態，確保多人各端一致，不跟隨單一觀看玩家的主城進度。
- 時代主材質改變時，地面底色、裝飾色與紋理用 2.6 秒平滑混合；快取限於當下混色所需的兩張地圖層。各地面素材在載入時經 40px 窄邊融合以處理平鋪接縫。已手動檢視三種地圖地貌、四時代靜態遊戲畫面及轉換中間幀。未推送 Pages，遊戲驗證留到候選發布後統一執行。

## v1.394 聖誕補給驚喜延長為整個十二月（2026-12-24）

- 首頁聖誕補給驚喜改為依台北時間在 12 月 1 日至 31 日整月自動顯示；1 月 1 日起自動隱藏。
- E2E 原始案例已加入 12 月 1 日、12 月 31 日、11 月 30 日及隔年 1 月 1 日的日期邊界；本輪未執行測試。

## v1.393 核能建築彩邊遊戲尺寸檢視完成（2026-12-24）

- 使用本機遊戲 Renderer 以時代四畫面檢視核能建築圖集。原始大圖可見彩色外緣像素，但實際遊戲縮放下未形成可辨識雜邊，建築輪廓清楚，沒有重畫素材的必要。
- 這是美術畫面檢視，不是遊戲測試；整體遊戲驗證仍待開發候選完成後統一執行。

## v1.392 B-2 機翼補上勢力識別徽記（2026-12-24）

- 手動畫面檢視確認共享海空圖集上的艦艇與一般飛機有勢力色與徽記；獨立 B-2 動畫圖集沒有任何勢力標記，三方混戰時無法由機身辨識歸屬。
- B-2 現在在兩側機翼繪製對應勢力徽記，隨機身轉向一起旋轉；本輪只做畫面檢視，尚未執行遊戲測試。

## v1.391 核能建築圖集彩邊檢視（2026-12-24）

- 原始素材預覽可見核能建築圖集的彩色外緣像素；imagegen 清理候選仍有相同彩邊且改動部分建築細節，因此未接入遊戲。
- 當時尚未完成遊戲內畫面檢視；v1.393 已確認核能圖集彩邊在實際建築尺寸下不構成可見缺陷。

## v1.390 地面非防空兵種不能攻擊空軍（2026-12-24）

- 地面對空單位限制改為只有防空砲車可攻擊空軍；弓兵、野戰炮與巨神兵不再跨空域攻擊。防禦塔、海軍及空軍原有對空規則保留。
- 右鍵指定空中目標時的提示同步指出可用防空砲車、艦艇或空軍迎擊，防禦塔會自動對空。未執行測試；最後統一驗證時需把既有「弓兵可對空」舊期望同步改為防空砲車唯一地面對空兵種。

## v1.389 海域 A* 路由提高窄水道解析度（2026-12-24）

- 船艦 A* 格距由 36 降至 24 單位，尋路展開上限由 1200 提至 1800；較密的航點能在符合離岸碰撞空間的前提下通過窄水道，陸地繞障仍使用原格距與展開上限。
- 沒有執行測試或地圖驗證，留待候選發布後統一檢查狹窄水道、島鏈與尋路耗時。

## v1.388 船艦航路保留離岸碰撞空間（2026-12-24）

- 群島地圖的船艦可通行地形現在要求離岸至少為船體碰撞半徑再加 7 單位；A* 尋路與實際移動共用此判定，避免路徑中心雖在水面、船身仍貼岸穿擦。
- 海峽／大陸地圖沿用既有岸線安全距離；沒有執行測試或地圖驗證，留待發布候選後統一檢查狹窄海峽與近岸轉向。

## v1.387 船艦遇到島岸時使用海域航路搜尋（2026-12-24）

- 船艦下一步被島嶼地形擋住時，現在會進入既有 A* 尋路，建立可通行海域航點並沿航向逐步轉彎；過去只有建築阻擋和巨神兵地形阻擋會觸發該路由，船隻只能嘗試局部避讓，遇到彎曲岸線可能卡住。
- 飛機不受地形阻擋，仍沿指令直線飛行；海空轉向半徑和連續航向不變。沒有執行測試或地圖驗證，留待候選發布後統一檢查不同島形與近岸轉向。

## v1.386 升第五時代燃料短缺時提前研究再生能源（2026-12-24）

- 再生能源優先研究現在涵蓋新能源時代備料期：若 AI 在第四時代燃料不足以升第五時代，會先解鎖風場，僅解除時代升級中的燃料預留並繼續保留食物、木材、石材及金屬費用。
- 這補上燃料 bootstrap 只在升入第五時代後才觸發的入口缺口；尚未執行核能矩陣或測試。

## v1.385 群島前哨預算與木石採集聯動（2026-12-24）

- AI 需要在外島建立前哨時，木材和石材採集目標會納入前哨建造費；前哨一旦開始施工即解除整筆預留，避免已支付後仍重複保留資源。
- 尚未執行測試或群島矩陣；外島建設與採集配置留待候選發布後統一驗證。

## v1.384 群島軍用運輸船預算同步提高木材採集（2026-12-24）

- 群島 AI 開始準備第二艘攻城運輸船時，木材缺口現在包含軍用船建造費；原本保留該船木材卻未按同一額度增加採木工人的問題已修正。
- 尚未執行測試或群島矩陣；造船、登陸與資源供應留待候選發布後統一驗證。

## v1.383 核能燃料不足時優先解鎖再生能源（2026-12-24）

- 第四時代 AI 若下一項核能目標的燃料不足且未研究再生能源，會在一般選修科技前研究再生能源，以便解鎖風場並補足燃料產能；此研究仍保留核能目標所需食物、木材、石材及金屬，只解除短缺的燃料預留。
- 尚未執行測試或核能矩陣；燃料經濟與三地圖核能進程留待候選發布後統一驗證。

## v1.382 素材來源紀錄不把畫面檢視交給驗收者（2026-12-24）

- 素材來源紀錄繼續明確標示無法由 repository history 核實的來源與權利狀態；已生成素材的未完成事項改記為「遊戲內實際尺寸畫面檢視待完成」，留在工程收尾工作中，不指定驗收者負責。
- 本輪只修正文案與工程責任歸屬，沒有執行測試或建置。

## v1.381 核能發展期間避免 AI 過久延後進攻（2026-12-24）

- AI 有未完成核能發展目標時，額外備戰時間由 600 秒縮為 300 秒；核能鏈仍可在戰鬥期間繼續研究、施工及生產，避免一般對局只因核能目標未全數完成而長時間停在防守。
- 歷史 AI 長局曾出現 20 分鐘內沒有勝者；這項時序調整未測試，仍需在統一矩陣確認核能進度與一般勝負節奏的平衡。

## v1.380 核能資源建築保留其他目標材料（2026-12-24）

- AI 為核能目標補建礦場、採石場或風場時，只解除該建築正在補充的金屬、石材或燃料預留；食物、木材等其他核能目標材料仍保留，避免採集建築本身先耗盡後續科技／建築費用。
- 只改核能 AI 建築預算邏輯；尚未執行測試、建置或 AI 長局，留待候選發布後統一驗證。

## v1.379 人口受限時優先保留住宅預算（2026-12-24）

- 高時代 AI 進入人口上限警戒時，房屋不再被港口、運輸船、外島前哨或核能發展木材預留擋住；保留必要機場預算，避免住宅支出又讓空軍建築無法完成。
- 舊 Pages CI 曾指出人口只差三人時 AI 未建住宅。這項預算修正尚未測試；人口、空軍與建築時序留待候選發布後統一驗證。

## v1.378 船隊預算不再鎖住高時代建築與住宅（2026-12-24）

- 歷史 Pages CI 有蒼穹紀 AI 未訓練轟炸機及人口接近上限未擴住宅失敗。來源檢視發現海軍木材預留同時鎖住兩艘砲艇、兩艘快艇、三艘戰艦及後期艦艇完整成本，可能超出 AI 全部現金並阻擋住宅／機場；現在常駐保留港口與一艘資源運輸船，群島軍用運輸船仍另計，戰鬥船由核心建設後的餘額生產。
- 尚未跑測試、建置或長局；高時代經濟與海軍產能留待候選發布後統一驗證。

## v1.377 AI 優先補回工業時代馬廄（2026-12-24）

- 歷史 Pages CI 在 AI 缺少或失去馬廄時，回報單次策略回合未建立馬廄。來源檢視顯示 AI 先支付兵營與靶場，再嘗試被港口木材預留卡住的馬廄；現在馬廄在這兩項建築前處理，仍保留建港木材。
- 尚未執行遊戲測試或建置；歷史失敗是否修復留待發布候選後統一驗證。

## v1.376 部署後比對公開頁面與精確建置產物（2026-12-24）

- 部署後驗證工作流在測試與該 SHA 的 production build 完成後，輪詢公開 Pages；公開 HTML 須與這次檢出的 `dist/index.html` 相同，所有 JS／CSS bundle 也須逐一比對 SHA-256，避免只因部署工作成功就宣稱公開站已更新。
- 此流程尚未推送或執行；會在候選發布後由統一驗證實際核對。

## v1.375 核能金屬短缺時按科技費用保留食物（2026-12-24）

- 核能目標缺金屬時，AI 以食物換金屬不再額外套用固定 420 食物底線；改為只保留當前核能目標及其他必要發展預算。只要交易後仍可支付核能目標，市場就能提供金屬，避免食物已足夠但保留門檻仍阻斷科技鏈。
- 沒有核能目標時仍維持原本 420 食物基本保留；一般時代升級與海島前哨所預算照常保留。
- 尚未執行測試、建置或矩陣；此項與之前的核能 bootstrap 修正一併留待發布候選後統一驗證。工作樹仍有其他未完成開發，尚未推送或部署。

## v1.374 Pages 發布與部署後統一驗證分流（2026-12-24）

- Pages workflow 現在只在 `main` 上安裝依賴、建置網站、檢查發布 metadata 並部署；移除部署前的單元、E2E、平衡與 Worker 測試門禁。
- 新增 `post-deploy-validation.yml`，只在 `Publish GitHub Pages` 成功完成後觸發，並 checkout 該次發布的 `workflow_run.head_sha`；單元／Worker、桌面與多人 E2E、勢力矩陣、核能進程矩陣及發版建置檢查集中在部署後執行。
- workflow 尚未推送，沒有跑測試或部署；遊戲候選仍在開發中，待開發收尾後隨候選發布。

## v1.373 群島 AI 保留軍用運輸船木材額度（2026-12-24）

- AI 的一般建築與非海軍訓練支出現在都先保留船隊目標所需木材；完成的船、佇列中的船會扣減對應缺額，正在支付的船隻只解除該船自己的預留，避免一般建築吃掉建船木材，也避免為船隻重複預留自己的費用。
- 群島資源運輸船與攻城運輸船分開計額：船隊保留一艘資源運輸船，缺少的軍用運輸船另由島嶼作戰預算保留；第一艘資源船已完成或正在排隊時，仍會保留第二艘攻城船的木材，不把任意一艘船視為軍用船。
- 程式已按實際運輸船數保留第二艘軍用船額度；此階段未新增或執行測試，需在開發收尾後由統一驗證覆蓋。

## v1.371 核能 AI 貿易啟動不被科技預留卡住（2026-12-24）

- 核工程需要的金屬短缺且尚未研究區域貿易時，AI 會把貿易研究插到核科技佇列前面；現在這筆解鎖交易也可使用被下一項核能目標預留的食物／石材，否則預留金屬的修正仍可能因副資源餘額不足而無法啟動市場。
- 既有固定案例覆蓋金屬短缺時優先解鎖區域貿易；副資源預留邊界留在統一驗證階段確認。
- 尚未執行測試、建置或 AI 矩陣；此項留待全部開發收尾後統一驗證。

## v1.370 海空俯視單位勢力徽記（2026-12-24）

- 船艦與飛機延續同一套乾淨俯視素材、逐 tick 轉向及跟隨航跡切線的畫面移動；在渲染器新增三種不同勢力的船機底色與徽記：健國金藍盾形標記、時小紫金月相與花瓣、實幼青綠珊瑚五瓣花。海船置中標記、飛機雙翼標記，會隨單位朝向一起旋轉。
- 兩版新生成的紫色／綠色圖集帶有紅色或綠色外緣光暈，因此沒有接入產品；繼續沿用既有清爽俯視圖集，避免把邊緣瑕疵帶進畫面。
- E2E 海空航向追蹤已同步辨識離屏染色 canvas，並略過素材預處理繪圖，避免把預處理座標當成戰場單位位置；此回歸程式尚未執行。
- 本輪只修改渲染程式、回歸追蹤程式與開發紀錄；沒有執行測試、建置或遊戲驗證，留待全部開發收尾後統一處理。

## v1.369 開發佇列與交付順序（2026-12-24）

### 現行工程與驗證待辦（以 v1.398 為準）

1. **核能 AI 一般對局進程 — 程式已實作、待候選發布後驗證**：鑄造所／區域貿易啟動、核能目標食物保留的金屬死鎖、核能資源建築預算、再生能源燃料 bootstrap 及發展期進攻時序修正均已接入。三地圖一般勝負節奏、核能科技與軍備進程要在發布後統一核對。
2. **群島資源與海空行為 — 程式已實作、待候選發布後驗證**：自然資源回補、低木材動態採集、運輸船／前哨預算聯動、飛機越障、船艦海域 A* 航點與離岸安全距離已接入；v1.397 已針對船艦繞圈回報再調整近距導航。三地圖長局經濟、航線和控制仍需發布後驗證。
3. **核戰長局與多人一致性 — 同步／重播程式已接入、待候選發布後驗證**：連續 B-2 波次、攔截機分組與補充、核警報／核爆事件可見性及 replay 回合隔離已有實作；多人、傷亡補充及長局結果待統一驗證。
4. **海空勢力美術 — 開發完成**：俯視船機素材、三勢力標記及 B-2 雙翼徽記已接入；v1.396 已手動檢視 0.65、1.22、1.9 倍縮放，畫面未發現新增美術缺口。
5. **素材來源 — 清冊完成，未知來源明確保留未知**：37 項啟用遊戲素材均有 SHA 與來源／權利狀態。倉庫無法證明的舊素材沒有冒稱已核實；封面已存在並接入。
6. **存檔／重播相容 — 遷移程式已實作、待發布後驗證**：checkpoint v8→v9 與 replay v1 相容路徑已接入；是否能取得真實歷史 v8 匯出樣本仍不確定，現有 fixture 與舊格式邊界待統一核對。
7. **效能、行動版與多人韌性 — 功能接線完成、壓力證據待發布後驗證**：分階段素材載入、小螢幕操作、P2P 基本韌性已接入；120 分鐘高延遲高丟包 profile 未完成，受限 NAT 繼續按產品邊界提示。
8. **次要工程整理 — 非本次發布阻擋項**：無障礙、跨瀏覽器深度覆蓋、模組整理與公開服務維運列在核心玩法候選之後，沒有本次玩家回報指出的待修程式缺陷。

### 交付流程

1. 逐項完成上述程式、美術、資源、相容性與文件開發；本階段不執行測試、建置或遊戲矩陣。
2. 開發候選收斂後，提交並推送 GitHub Pages；核對精確 SHA 的 Pages workflow、公開 HTML 與主要 bundle，確認公開版能取得該候選版本。
3. Pages 更新後進入統一驗證：單元與 Worker 測試、production build、桌機／多地圖／觸控 E2E、核能矩陣、多人／重播及長局工程檢查。若工程檢查發現缺陷，回到開發佇列修正，再重新走發布與受影響驗證。

### 狀態標記

- **已實作、待推送**：核能 AI 鑄造所／貿易 bootstrap、核能金屬短缺時的食物保留、資源建築預算、第四時代與升第五時代備料期燃料不足時的再生能源優先及核能進程中的進攻時序修正、工業馬廄優先建造、必要運輸船與攻城運輸船木材採集預算聯動、外島前哨木石採集聯動、海軍預算解鎖住宅／高時代建築、船艦密集海域 A* 航路、聖誕補給彩蛋與海空俯視素材／轉向改動；尚未推送至 Pages。
- **發布管線已調整、待候選發布**：Pages 現只建置／發布；統一驗證工作流在發布成功後對 exact head SHA 執行。這兩個 workflow 改動尚未推送。
- **待開發**：依本輪實際回報修正船艦近距導航與聖誕驚喜自動展示後，沒有已知的阻擋公開候選的程式功能缺口；驗證發現產品缺陷時再回到開發。
- **待統一驗證**：本輪及後續開發候選的完整測試、建置和工程矩陣；不作為目前開發階段的先行工作。

## v1.368 核能 AI 資源死鎖診斷與解鎖（2026-12-24）

- 54 局一般勝負矩陣顯示：核能開啟組有 52/54 個 AI 席位到第五時代，但只有 18/27 局完成核工程、13/27 局建成核電廠、10/27 局生產 B-2。群島 B-2 為 8/9 局；海峽 0/9、大陸 2/9。
- 海峽標準難度逐 tick 記錄發現金屬在約 270 停滯，工人採完自然金屬節點後無礦坑；核工程又需保留 320 金屬，導致鑄造所（90 金屬）無法建造，而沒有鑄造所便無法研究區域貿易、以食物換金屬。這是核能 AI 發展鏈的實際資源死鎖。
- 已修正：第四時代尚未研發核工程時，核能前置鑄造所列為優先建築，不再被核工程金屬預留阻擋；核工程金屬短缺且缺區域貿易時，AI 將區域貿易提前到一般科技佇列，接通食物換金屬。
- 新增兩段回歸：核能金屬預留下仍會開工鑄造所；已有鑄造所但金屬不足時先研究區域貿易。修改後的 54 局矩陣、完整測試與建置尚待收尾驗證。修改前結果留在 `nuclear-progression-matrix-2026-12-24-before-bootstrap-fix.json`。

## v1.367 聖誕南海補給彩蛋（2026-12-24；季節範圍由 v1.394 擴充）

- 首頁增加節慶彩蛋入口；觸發後顯示動畫 SVG 場景：滿載禮物的補給船航向點燈小島，伴有節慶燈串與煙火，並向玩家送上戰役祝福。原始入口季節範圍為 12 月 24–26 日，已由 v1.394 改為整個十二月。
- 彩蛋只呈現視覺與祝福，不增加資源、兵力或改變勝負；對話框支援 Escape、點擊遮罩和按鈕關閉，並管理鍵盤焦點。`?test-christmas=1/off` 和 `?test-christmas-date=YYYY-MM-DD` 僅供開發伺服器 E2E 控制季節。
- 開發及 E2E 案例已加入；整合驗證尚待核能矩陣完成後集中執行。

## v1.366 核能、海空移動與收尾驗證（2026-12-24）

- 核能第五時代由開局規則控制，規則預設開啟不等於已解鎖；玩家須逐級到新能源時代，再支付 720 食物、260 石材、480 金屬及 420 能源完成升級。開局說明會隨規則勾選狀態更新，UI 及模擬回歸確認預設、明確關閉、前置條件、費用與升級狀態。
- 船艦與飛機改用機首／船首朝上的透明俯視圖集；模擬逐 tick 限制轉向，Renderer 沿航跡曲線插值位置並按曲線切線連續轉向。海船轉彎遇陸地會退回安全路徑，飛機可直線越過建築；一般短程地面單位不能攻擊空軍，防空與其他合適單位仍可攻擊。
- 收尾驗證完成：`npm test` 192/192、`npm run build` 通過、桌面／多地圖／手機／平板 V2 E2E 通過。E2E 覆蓋海空九類單位的俯視素材角度、沿曲線轉彎與實際位移，並檢查核能說明的開關狀態。
- GitHub 操作 skill 已是 v2.6.0（2026-12-24），目前不需要更新。變更仍在本機工作樹；`main` 與 `origin/main` 為 `546af60`，GitHub Pages 尚未包含這批修正。
- 尚待後續開發：不同勢力海空素材外觀差異、核能 AI 長局與多人負載、完整素材權利盤點，以及精確 SHA 的 Pages CI／部署。此處的本機驗證不代表公開站已更新，也不代表遊戲整體完成。

## v1.358 核能入口與海空素材方向盤點（2026-12-24）

- 核能第五時代已在單人新局與房主建立房間時預設開啟；多人訪客採房主規則。玩家仍須依序到新能源時代，再支付 720 糧、260 石、480 金屬、420 燃料並等待升級完成。HUD／時代頁已區分規則關閉、前置時代、資源受阻、可升級、升級中及已解鎖；目前沒有證據顯示入口旗標遺失，整段可達性尚待收尾驗證。
- 船機改用透明俯視素材，船首／機首朝上；前期運輸船、砲艇、快艇與後期艦艇、飛機分開映射。模擬逐 tick 限制轉向，畫面沿同一航向曲線插值，海船轉彎遇陸地改走直線，飛機不受地形阻擋。素材本身的朝向與程式軸線已對齊；不同勢力海空單位目前共用這套素材，失去舊圖集的勢力外觀差異，是否符合預期仍待畫面收尾。
- GitHub 操作 skill 已是 v2.6.0（2026-12-24）；現有推播／Pages exact SHA 門禁涵蓋本專案需要，暫無需更新。當前工作樹修正未推送，遠端與公開站仍停在 `546af60`。
- 本次只做程式、素材映射與文件盤點，未跑測試、建置或瀏覽器畫面驗證。開發收尾待辦：核能一般勝負節奏可達性、海空連續航跡與素材畫面、舊 CI 核警報／AI 失敗案例回歸；確認後再執行集中驗證。

## v1.359 海空圖集改為首次使用載入（2026-12-24）

- 船機共用俯視圖集不再列入開局必要素材，也不在 Renderer 建立時立即下載；首次實際繪製相應單位時才開始載入。
- 已載入失敗的圖集保留既有缺失素材提示與重試流程；完整素材清冊仍包含兩張圖，素材來源與 SHA 管理不變。
- 未跑測試、建置或畫面驗證；下載時機和首次生成單位的備援顯示留待收尾驗證。

## v1.360 權威房核能規則預設一致（2026-12-24）

- `V2Multiplayer.createAuthoritative` 省略核能參數時現在預設開啟，與單人新局及建立房間 UI 一致；呼叫端仍可明確傳 `false` 建立四時代房間。
- UI 已顯式傳入房主選項；此修正補齊網路 API 直接呼叫的預設語意，尚未執行權威房回歸或建置。

## v1.361 開局說明列出核能升級費用（2026-12-24）

- 核能房規旁的說明現在直接列出升第五時代所需食物、石材、金屬與能源，數值讀取同一份 `ERA_COST[4]` 規則常數；仍說明先到新能源時代並完成升級，沒有把房規開啟當作已解鎖。
- 未執行 UI、測試或建置回歸；窄螢幕文字換行留待收尾畫面驗證。

## v1.362 README 同步第五時代成本（2026-12-24）

- 玩家操作說明現在列出核能升級需 720 食物、260 石材、480 金屬及 420 能源，與遊戲規則及開局說明一致。
- 尚未做文件連結／措辭檢查或完整專案驗證。

## v1.363 核能房規說明同步勾選狀態（2026-12-24）

- 核能規則旁說明會依 checkbox 更新：開啟時解釋第五時代前置與成本，關閉時明確說明本局最高到新能源時代及可重新勾選；權威與 P2P 大廳同步房主設定時一併刷新。
- 尚未執行多人房 UI 或螢幕閱讀器回歸。

## v1.364 舊格式大廳封包保留核能預設（2026-12-24）

- 權威 WebSocket／P2P 大廳封包若完全沒有 `nuclearEraEnabled` 欄位，現在向 UI 傳遞 `undefined`，不再誤轉成房主明確關閉；新房預設核能規則保持開啟，封包明確帶 `false` 時仍照常關閉。
- 尚未執行舊格式封包、顯式關閉及同步 UI 回歸。

## v1.365 核警報保留既有截擊編隊（2026-12-24）

- 完整本機測試首次重跑為 189/192；三項失敗都指出新 B-2 警報會抽調已承諾舊目標的截擊機，傷亡後尤其會耗盡後續防線。
- 重分配現在把進入本次警報決策前已成立的編隊視為固定目標；仍存活成員留在原 B-2，預備隊建立新目標編隊。新警報首次配置仍可在同一輪補滿六架。
- 三項定向回歸現為 3/3 通過；完整套件其他 189 項曾通過，完整套件重跑及建置仍待完成。

## v1.357 海空朝向預期改為俯視素材軸線（2026-12-24）

- 把兩項仍按舊斜俯角圖集設方向的既有測試期望，改為新共用俯視素材的船首／機首朝上軸線；涵蓋船艦向東與飛機向南／向東旋轉，也保留三勢力轟炸機檢查。
- 沒有執行測試；是否符合實際素材渲染仍待最後畫面與測試回歸。

## v1.356 核警報預測重用暫存單位（2026-12-24）

- 逐步預估只建立截擊機與 B-2 的本地副本一次，再更新副本座標計算沿途速度；避免每個 0.05 秒步驟重複配置物件，也不改動模擬中的原單位。
- 尚未執行核戰負載或記憶體量測；效能改善幅度留待開發收尾確認。

## v1.355 核警報攔截軌跡按席位決策快取（2026-12-24）

- 同一輪 AI 核防空決策中，重複查詢相同防守單位、B-2 與速度補償組合時共用逐 tick 可達性結果；下一模擬 tick 重新建立快取，仍按最新位置、倒數與衝擊區狀態更新，不跨 tick 保留舊答案。
- 尚未執行多波警報及多人負載回歸；效能與攔截結果留到開發收尾一起驗證。

## v1.354 核警報預測沿途核衝擊速度變化（2026-12-24）

- 攔截預估每個 0.05 秒步驟都按預測座標及預測時刻重算截擊機／防空車與 B-2 速度，納入穿入／離開核衝擊區及衝擊區屆時消退後的速度變化與緊急攔截補償；不再把警報開始位置的速度套用整段倒數。
- 尚未執行核衝擊區內外、多區重疊及返航路徑攔截回歸；留待開發收尾。

## v1.353 核警報預估 B-2 返航轉彎（2026-12-24）

- 核警報開始後 B-2 會立即把 `target` 改為機場服務點並返航；攔截可達性預測現逐步模擬 B-2 朝該服務點轉彎與前進，不再把它當成沿警報開始時的航向持續直飛。無返航點時按實際規則停留。
- 尚未重跑多波警報、不同機場位置、攔截傷亡及 Pages CI；攔截分組修正仍未驗證。

## v1.352 核警報攔截預估逐 tick 模擬轉向（2026-12-24）

- AI 判斷核警報攔截可達性時，現在用模擬器相同的 0.05 秒步長與速度逐步預估：截擊機依轉向半徑限轉，地面防空車則按模擬器立即對準目標。v1.353 再補上 B-2 倒數中的返航轉彎預測。預測取代分段直線公式，且只更新區域變數，不改動戰局單位座標。
- 尚未重跑核警報多波、傷亡替補、遠距攔截及 Pages CI；舊 CI 中的三項攔截分組失敗仍未證明已修正。

## v1.351 飛機初始航向不再沿用船艦離岸方向（2026-12-24）

- 海峽／大陸地圖的新船原本會先朝南離岸，但生成時共用的初始航向也讓飛機先朝南；現在只有海上單位使用離岸方向，飛機依出生位置朝地圖內側定向，減少剛出機場便先側向飛行再轉往目標的路段。
- 尚未執行三地圖飛機起飛、轉向與航點回歸；依開發順序留到收尾。

## v1.350 海上曲線遇岸線時回退（2026-12-24）

- 恢復海上曲線逐影格地形檢查：若 Hermite 轉彎點落到島嶼、岸上或世界邊界外，該影格改沿模擬端點直線插值，朝向同步對準直線，避免船艦視覺穿陸或越界。飛機仍可直線越過障礙物。
- 尚未執行近岸急轉、沿島繞行及地圖邊界畫面回歸；依開發順序留到收尾。
- Pages run `51431334129` 對遠端 SHA `546af60123c4e5379bccf0b2f7511d862298978e` 的既有測試結果為 180/192 通過、12 項失敗：兩項仍期待舊圖集角度、三項核警報分組／可達性、六項 AI 進程／長局，以及一項引擎建構器預設核能規則。此工作樹已把一般 `RTSGame` 預設核能規則改回關閉（新局入口仍明確預設開啟），並把警報預估改成共用實際速度及轉彎弧線；這些修正尚未重跑，不能視為已通過。

## v1.349 海空朝向沿畫面路徑切線轉動（2026-12-24）

- 船艦與飛機的 Renderer 位置使用 Hermite 曲線時，朝向改取同一曲線在當前位置的切線；原先位置沿彎道、機首／船首卻按另一條線性角度轉動，急轉時仍可能看起來側滑。
- 近乎直線時直接沿位移方向朝前，極短位移沿用平滑角度備援，避免零長度切線造成角度跳動。
- 尚未執行連續急轉、轉向中的新命令及不同地圖海空畫面回歸；依開發順序留到收尾。

## v1.348 核警報可達性共用實際移動速度計算（2026-12-24）

- 將單位實際移動速度公式抽成共用計算，核警報可達性沿用同一速度來源，涵蓋勢力機動、科技加成、核爆衝擊與緊急攔截補償；仍保留轉彎半徑弧線及 B-2 轉向期間位移預測，避免估算和模擬採用不同航速。
- 尚未執行衝擊區內外攔截比較與核警報波次回歸；留待開發收尾。

## v1.347 核警報攔截可達性按轉彎弧線估算（2026-12-24）

- 核警報下估算截擊機能否攔截 B-2 時，先按轉彎半徑推算截擊機的轉彎耗時及弧線終點，同時推算 B-2 在這段時間的移動位置，再計算剩餘警報時間內的閉合距離。避免把轉向只當成直線的額外損失而拒絕分組。
- 尚未執行多波 B-2、截擊機傷亡、遠距部署及不同轉向角回歸；留待開發收尾。

## v1.346 核能解鎖提示與海空單位轉向（2026-12-24）

- 核能房規在新單人局與新房預設開啟。把 HUD／時代頁文案調整為明確顯示規則已開啟、逐級升級前置、資源受阻、可升級、升級中及進入第五時代；避免「尚未解鎖」被誤讀為功能未完成。核能時代仍須先到新能源時代並支付升級資源。
- 船艦與飛機戰場素材改用透明俯視圖，船首／機首朝上；前兩時代的木帆船與現代艦艇／飛機分用對應圖集，避免斜俯視模型轉成側躺或早期單位提早現代化。Renderer 的海空位置插值使用起訖航向切線 Hermite 曲線，轉向過程沿弧前進並與模擬座標端點相接。
- 建造／訓練卡與部隊選取預覽同步使用同一套按時代切換的海空圖集，避免戰場已換成俯視單位、操作介面仍顯示舊角度素材。
- 圖片已加入來源及 SHA 清冊。未執行本機測試、建置或畫面回歸；海空轉向與核能升級流程的最後驗證留至開發收尾。

## v1.342 全圖核警報顯示最近落彈倒數（2026-12-24）

- 同時有多架 B-2 投彈時，P2P、Node 權威房及 Worker 權威房的全圖警報都取最短剩餘倒數。原先取最長倒數，會讓其他席位把最近的落彈誤看成更晚；警報仍不包含爆心座標。
- 尚未驗證多枚核彈交錯落下及重連狀態，留待開發收尾。

## v1.343 核警報攔截小隊失員後補足編制（2026-12-24）

- AI 核防空重新盤點既有攔截指派：目標 B-2 不再存活、或依警報剩餘時間已無法追上時，釋放失效指派。重算存活小隊後，先把仍有成員的小隊補回六架，再把其餘截擊機指派新威脅；避免失員後小隊永久維持未滿編，或攔截機繼續追趕來不及命中的目標。
- 尚未執行攔截機傷亡、多目標交錯與 B-2 逃逸時序回歸；留待開發收尾。

## v1.344 核警報可達性估算納入截擊機轉向（2026-12-24）

- AI 判斷截擊機能否在核彈倒數前追上 B-2 時，納入截擊機目前航向與轉向半徑的額外航程，降低把面向反方向、實際來不及抵達的單位列入防線的機率。此條件也用於清除既有失效指派，讓新指派能接手。
- 尚未執行急轉、不同剩餘倒數與高速逃逸目標回歸；留待開發收尾。

## v1.345 B-2 專用圖集使用明確機首軸線（2026-12-24）

- 專用 B-2 動畫圖集的機首朝螢幕上方，已在正式 `unitFacingRotation` 軸線表中明列；B-2 渲染不再借用原為備援輪廓提供的旋轉函式。一般圖集飛機與船艦仍分別沿用自己的前向角。
- 尚未做 B-2 全向朝向及投彈姿態畫面回歸；留待海空畫面收尾。

## v1.341 同盟 AI 依現有防空與生產條件分攤核警報缺額（2026-12-24）

- 核警報下先合併統計同盟 AI 現役及機場佇列中的截擊機，只分配距離聯盟總目標的缺額；多個可生產席位按現有數量由少到多補配，避免機場摧毀或既有兵力不平均後重複造機。席位須有完工機場、符合時代、資源及人口條件才取得本輪生產份額。
- 尚未驗證盟友資源／人口不足、機場新建或摧毀、單一可生產席位及多架 B-2；留待開發收尾。

## v1.340 同盟 AI 只按可用機場分攤急需防空（2026-12-24）

- 核威脅下的聯盟防空總目標只分給有完工機場可即時生產的 AI 席位。沒有完工機場的盟友不會佔用一半產能份額；其機場完工後，後續 AI 回合會重新分配總目標。
- 尚未驗證機場摧毀／新建、盟友資源不足、兩個以上 AI 席位及多架 B-2；留待開發收尾。

## v1.339 同盟 AI 分攤核能防空需求（2026-12-24）

- 同一聯盟面對已知裝彈 B-2 威脅時，核能 AI 依有存活主城的防守 AI 席位拆分聯盟總截擊機目標，不再讓每個盟友各自建立完整的每架六機目標。若聯盟只有一個 AI 防守席位，沿用原總目標；平時及只有自身核武科技的防線目標不變。v1.340 進一步要求席位有完工機場才能分得即時生產份額。
- 目前尚未驗證兩個以上 AI 盟友、席位失去主城後重新分配、資源不足及多架 B-2；留待開發收尾。

## v1.338 新戰局核能規則預設與海空朝向平滑（2026-12-24）

- `RTSGame` 一般建構預設開啟核能規則，對齊新單人局／新建房；明確傳入關閉仍有效。checkpoint 缺少核能規則欄位時繼續依舊相容規則視為關閉，含有 `true` 的存檔仍可進入第五時代。
- 海空圖集前向按領域校正：飛機約 135°、船艦約 150°；兩者都朝左下，但船艏角度比機首更偏水平。移除依縮圖估角而造成的勢力／機型過度細分偏差。Renderer 位置仍沿每個實際模擬移動段插值，船首／機首在該短時段平滑轉向，不再瞬間對準單一線段。
- 朝向只改變畫面呈現，沒有新增模擬狀態或更動 checkpoint／replay hash 欄位；尚未跑測試、建置或畫面回歸，留待開發收尾。

## v1.336 核能 AI 只為自己陣營擴編防空（2026-12-24）

- 多人自由混戰中，核能 AI 依 B-2 的已知目標隊伍、目標單位／主城或核擊座標判斷是否威脅自身或盟友；瞄準第三方的轟炸機不會消耗本陣營防空資源。目標未知時保留 1v1 的保守防守行為。
- 尚未驗證 FFA、2v2／同盟、地面目標與目標隊伍退出等重新分配情境；留待開發收尾。

## v1.335 核威脅下加速並行補充截擊機（2026-12-24）

- 活躍敵方裝彈 B-2 威脅下，AI 會在同一策略回合排入目前可負擔的截擊機缺額，並把訓練分配到佇列較短的完工機場；每次都重新計入已付款資源、人口與佇列，直到達標或遇到限制。
- 尚未驗證多機場生產、核警報倒數、人口上限及核能建設預算競爭；留待開發收尾。

## v1.334 AI 遇敵方核轟炸機即擴充防空（2026-12-24）

- 核能 AI 即使尚未升到第五時代或尚未完成自己的「戰略核武」研究，只要敵方已有裝彈 B-2，便會按活躍威脅提高截擊機生產目標；避免進攻科技／時代成為保護己方免受核擊的前置條件。已有核威脅時，截擊機補充可使用下一時代預留資源；平時仍依自身核武科技維持既定防線數並保留升級預算。
- 修改了 AI 戰略規則，尚未跑威脅數量、資源競爭、陣營分流或警報時限案例；驗證留到開發收尾。

## v1.333 核能 HUD 常駐顯示核武庫存（2026-12-24）

- 進入核能時代後，戰況 HUD 持續顯示戰略核武是否完成研究、核彈庫存、已配置核彈的現役／訓練中 B-2 數量，以及核彈製造剩餘時間；資訊不再依賴玩家選取機場或 B-2 才能看到。
- 僅完成程式與說明接線；開發收尾時再集中驗證窄版 HUD、核武研究前後與多人席位顯示。

## v1.332 核能解鎖狀態提供直達入口（2026-12-24）

- 戰況 HUD 現在依核能狀態提供「查看升級條件」或「前往核能升級」入口；點擊會直接開啟時代頁，降低玩家從狀態提示找到核能升級操作的步驟。房規關閉、升級中及已解鎖時不顯示入口。
- 僅完成程式與說明接線；依開發順序，尚未執行測試、建置或畫面驗證。

## v1.331 空軍短距離轉向不再繞圈（2026-12-24）

- Pages CI 的海空轉向情境重現飛機以大轉彎半徑接近近距離航點時繞圈，朝向持續轉動但沒有按指令往北前進。下調偵察機、轟炸機與 B-2 的轉彎半徑；截擊機保留原半徑以維持遠距攔截表現。
- 瀏覽器回歸航點改到群島開闊水域，保留繞障情境且不再要求船艦穿島直行；本機 V2 E2E 與正式建置通過。待新提交的 Pages CI 與公開網站檢查完成。

## v1.330 瀏覽器施工回歸改用合法動態座標（2026-12-24）

- Pages CI 通過完整測試與 P2P 同步後，V2 瀏覽器 E2E 在固定點建民居時逾時；該點隨瀏覽器鏡頭縮放靠主城過近，命令因此被拒。
- 開發測試鉤子現在依當局地形、領土、碰撞、資源與視窗可見範圍尋找合法建築點；本機 V2 E2E 與建置已通過，Pages CI 需以新 SHA 重跑。

## v1.329 海峽 AI 船隊離岸時不再卡在岸線（2026-12-24）

- 標準 AI 海戰回歸重現船艦長期停在海岸生成點、未能靠近集結點。根因是新船沿全圖中心方向起航，可能直接朝陸地，前進受阻時轉舵候選又全落在岸上。
- 無島嶼海岸圖的船艦現在先朝南方外海離岸，再依任務轉向；群島保留原起航方向，避免破壞島嶼間既有航路。
- 截擊機補充長局已通過；海戰與離岸步進定向回歸仍在執行，完整測試、建置和部署尚未完成。

## v1.328 核能防空補充優先於 B-2 資源預留（2026-12-24）

- 核能長局回歸發現防空全滅後，AI 把金屬與燃料留給下一架 B-2，導致截擊機數量停在 4 架；現在缺額截擊機可優先使用這筆戰略預留並補回防空編制。
- 3 張地圖的長局修正驗證及標準 AI 海戰回歸仍在執行；尚未完成完整測試、建置或部署。

## v1.327 核能擴充計畫同步目前房規預設（2026-12-24）

- 核能擴充計畫最後一項仍寫「房規預設關閉」，與現行新單人局／新建多人房預設開啟不符；已更正為預設開啟且可在開戰前關閉，並保留第五時代仍需逐級升級的說明。
- 核對其他「預設關閉」段落屬原始設計或 checkpoint 舊資料相容描述，首頁已有現行入口覆寫，無需改寫歷史紀錄。

## v1.326 依三勢力素材校正一般轟炸機前向（2026-12-24）

- 逐一檢視三勢力早期／現代單位圖集的一般轟炸機，將前向由原本共用 180° 改為依勢力 160–164°；對齊素材中機首朝左下的實際方向。B-2 使用獨立動畫圖集，不受此設定影響。
- 角度以原始圖集的機首／機尾軸線估讀；尚未用戰場截圖確認實際朝向，仍留到海空畫面收尾回歸。

## v1.325 海空航向只隨實際移動更新（2026-12-24）

- 船艦與飛機只有在模擬器實際移動後才更新航向；因障礙或目標停步時保留前一航向，避障候選方向也不會直接改寫航向，避免原地轉向後再側向移動。
- 仍未執行路徑、碰撞、海空畫面或多人重播驗證；和 v1.323 直線插值變更一起留到開發收尾。

## v1.324 海空插值位置與朝向一致（2026-12-24）

- 移除海空渲染中的 Hermite 曲線及陸地／世界邊界線性回退切換；每個畫面位置沿模擬器實際位移段插值，船機朝向同步對準該段位移，避免曲線跨障礙後位置與旋轉方向不一致而側滑。
- 尚未執行測試、建置或遊戲畫面驗證；海空路徑仍待開發收尾集中驗證。

## v1.323 核能規則與第五時代解鎖提示（2026-12-24）

- 新單人局及新建多人房預設開啟核能規則；規則開啟只代表可逐級升級至第五時代，玩家仍須先進入新能源時代，再手動開始並完成核能升級。戰況 HUD 與時代頁顯示前置未達、升級受阻、可升級、升級中及已解鎖狀態。
- GitHub skill 2.4.0 已含 Pages 精確 SHA 與公開部署驗證流程，無需為本次遊戲改動更新。
- 未執行測試、建置或遊戲畫面驗證；核能進程及 HUD 狀態仍待開發收尾集中驗證。

## v1.322 README 說明核能時代狀態回饋（2026-12-24）

- 玩家操作說明現在明確指出戰況面板與時代頁會顯示前置時代未達、升級受阻、升級中及已解鎖，與目前 UI 一致。
- 尚未確認公開 Pages 已提供這份說明；本地修改仍待開發收尾及部署流程。

## v1.321 核能狀態色同步至時代分頁（2026-12-24）

- 時代分頁的核能狀態說明現在與戰況 HUD 使用相同的狀態值與顏色，涵蓋房規關閉、前置時代不足、受阻、可升級、升級中及已解鎖。
- 尚未做色彩對比、灰階辨識及各狀態版面回歸；留待開發收尾。

## v1.320 核能 HUD 狀態以顏色區分（2026-12-24）

- 核能時代規則關閉、前置時代未達、升級受阻、可升級、升級中及已解鎖各帶有獨立狀態值；戰況 HUD 以不同顏色區分，並保留文字及完整輔助科技術標籤。
- 尚未檢查色彩對比與灰階辨識；開發收尾時和核能狀態分支一起做畫面回歸。

## v1.319 核能 HUD 完整原因提供輔助科技術讀取（2026-12-24）

- 核能升級 HUD 保留精簡可見狀態，並把完整 `advanceFailureReason` 同步到 `aria-label`；觸控裝置不依賴滑鼠提示也能由輔助科技術讀取阻擋原因。
- 尚未做螢幕閱讀器與手機 HUD 畫面回歸；留待開發收尾。

## v1.318 戰況 HUD 顯示核能升級阻擋類別（2026-12-24）

- 玩家已到新能源時代但核能升級尚未開始時，戰況 HUD 直接標示資源不足或升級條件未滿；滑鼠提示顯示 `advanceFailureReason` 的完整說明。條件齊全時提示可到時代頁開始升級。
- 尚未做資源不足、研究中、可升級與手機窄版畫面回歸；留待開發收尾。

## v1.317 海空插值接續沿用曲線位置與切線（2026-12-24）

- 模擬器收到新座標時，Renderer 先前以直線估算當下畫面位置，接著重新建立海空曲線；現在改用正在顯示的同一條曲線取樣位置與切線作為新起點，避免每個模擬步把轉彎中的船機拉回弦線，減少側滑及轉向跳動。
- 模擬與同步狀態未改，海空曲線遇到陸地或世界邊界仍回退至直線。近岸曲線連續性及轉彎畫面尚未驗證；完整檢查留到開發收尾。

## v1.316 依各機型圖集校準海空單位朝向（2026-12-24）

- 重看三勢力早期與現代圖集後，將早期船艦校準到約 159–161°、現代船艦約 160–163°；飛機按年代及機型分開處理，偵察機不再套用健國現代機的 180°，截擊機也不再和轟炸機共用角度。
- Renderer 已有海空曲線位置與切線朝向；本次只改圖集前向校準，沒有改模擬座標、命令或同步狀態。尚未跑測試、建置或畫面回歸，需在開發收尾檢查各勢力直航與急轉。

## v1.315 戰況 HUD 顯示核能時代解鎖狀態（2026-12-24）

- 戰況面板在各時代持續顯示核能規則關閉、尚未解鎖、需先到新能源時代、升級中倒數或已解鎖，玩家不用切到「時代」分頁才能確認核能狀態。
- 尚未做 HUD 窄螢幕版面與各狀態畫面回歸；保留於開發收尾檢查。

## v1.314 插值船艦不得穿過陸地（2026-12-24）

- Renderer 檢查海空曲線採樣位置是否超出世界邊界；海上單位若曲線點落到陸地，該影格退回模擬端點間的直線位置與方向，避免畫面曲線切過島嶼或岸線。
- 尚未以近岸迴轉、島嶼繞行及地圖邊界案例驗證 fallback 連續性；仍留待開發收尾畫面回歸。

## v1.313 急轉時縮短 Hermite 切線（2026-12-24）

- 海空 Renderer 依端點航向與連線夾角縮放 Hermite 切線；若航向和端點連線偏差大，縮短切線避免畫面曲線回頭或大幅越過模擬端點。
- 尚未用急轉、反向與 waypoint 折返案例檢查曲線；畫面回歸仍留待開發收尾。

## v1.312 README 區分核能規則與解鎖（2026-12-24）

- README 把新局預設「開啟核能時代規則」與進入第五時代分開描述，與開局／多人房 UI 的用詞一致；解鎖仍須逐級進入新能源時代並完成升級。
- 尚未驗證 Pages 公開頁面顯示此說明。

## v1.311 同步規則現況中的海空素材說明（2026-12-24）

- 移除 `docs/規則與開發狀態.md` 仍寫所有船艦共用 135° 前向角的舊說明，改記勢力／年代／機型校準及曲線插值；明確保留畫面回歸尚未完成的狀態。
- 尚未跑規則文件中記載的任何測試或建置。

## v1.310 海空插值改沿轉彎切線移動（2026-12-24）

- Renderer 對船艦與飛機使用以起訖航向作切線的 Hermite 插值；螢幕位置沿曲線轉彎，sprite 方向取曲線切線。降低每個模擬步之間直線切角造成的瞬間換向和側滑感；陸軍仍沿用原本線性插值。
- 尚未做長直線、90°折返、障礙繞行、停靠目標或核爆位移畫面檢查；收尾時要核對插值不超出可行水域／地圖界線，並確認 P2P checkpoint 與 replay 一致。

## v1.309 依實際地圖比例收斂轉向半徑（2026-12-24）

- 依 `MAP_SCALE=1.4` 重新估算轉向步長，將轉向半徑只做中度調整：截擊機 100→180、各船型 240–380→260–420、轟炸機 380→440、B-2 280→340。避免急轉，也避免把轉彎速度壓得過慢。
- 尚未執行轉彎路徑回歸或遊戲畫面檢查；後續要覆蓋急轉、折返、靠近攻擊目標及多人 checkpoint／replay 一致性。

## v1.307 依船艦圖格重校前向角（2026-12-24）

- 再看三勢力早期及現代單位圖集的船首位置後，把早期船艦角度調整到約 147–150°，國語實幼現代船艦調到約 145°；健國早期飛機前向角由 150° 調至約 165°。
- 角度來自圖像人工估讀，還沒有戰場截圖對照；仍待開發收尾確認直航、轉彎和各機種。

## v1.306 飛機角度校準保留勢力差異（2026-12-24）

- 飛機機型校準再按實際勢力圖集細分；國語實幼與國語時小飛機沿用圖集約 166–167° 的前向，健國現代機型用約 180°，不再把不同勢力飛機都改成相同 196°。
- 尚未做逐格畫面回歸或建置；後續依渲染截圖確認各機種轉向與位移一致。

## v1.305 開局明確區分核能規則與時代解鎖（2026-12-24）

- 開局選項與多人房狀態改稱「核能時代規則」，並說明規則開啟只允許本局升至第五時代；仍須先到新能源時代，再支付費用完成核能升級。
- 尚未做開局／多人房文字回歸或部署確認。

## v1.304 核能解鎖文案與飛機機型朝向（2026-12-24）

- 核能狀態明確顯示「尚未解鎖」，並按目前時代列出須先升至新能源時代、完成核能升級或等待中的實際狀態；未把房規開啟誤寫成已解鎖。
- 海空單位繪圖現在把機型傳入朝向校準；分開處理早期偵察機／現代飛機與截擊機、轟炸機圖格，避免同勢力內機首角度不同仍套同一角度；另校正國語實幼現代船艦前向角，避免船首偏離實際航向。
- 目前尚未執行畫面回歸、完整測試或建置；收尾時需檢查不同勢力／年代的飛機與船艦直線及轉彎朝向，並覆蓋核能規則關閉、未到新能源、材料不足、可升級及升級中的狀態。

## v1.303 為 AI 席位 replay 命令升版並保留 v1 載入（2026-12-24）

- 新匯出的重播標記為 v2，供 AI 接手／回房造成的席位變更命令使用；載入器同時保留不含該命令的 v1 舊檔支援，避免把新增命令混進固定 v1 schema。
- 尚未跑 replay fixture 或多人 replay 回歸；現有單元測試仍預期 v2 必須拒絕，待開發收尾更新版本相容案例後一併執行。

## v1.302 依圖集細調海空前向角（2026-12-23）

- 逐格再比對後微調國語實幼飛機與勢力早期船艦角度；仍按素材實際前向與勢力／圖集年代套用，不再把所有素材壓成共同角度。
- 尚未做 Canvas 轉向畫面回歸或建置；收尾時需比對各單位在直線和轉彎中的船首／機首與位移。

## v1.301 核能升級提示列出實際阻擋條件（2026-12-23）

- 新能源時代已開啟核能規則時，核能狀態列會直接顯示 `advanceFailureReason` 的資源短缺、研究或升級中原因；只有條件齊全才提示可按鈕升級。
- 尚未執行狀態分支回歸或建置；收尾時需核對資源不足、研究未完成、可升級及升級中狀態。

## v1.300 明確顯示核能時代解鎖狀態（2026-12-23）

- 時代分頁將核能狀態單獨列出，分清本局規則關閉、規則已開但尚待新能源時代、可以升級、升級進行中及已進入第五時代，減少把「尚未到第五時代」誤認為功能未實作。
- 尚未執行時代分頁各狀態回歸、測試或建置；收尾時涵蓋單機與多人房規同步。

## v1.299 防止群島多人補木交易重疊（2026-12-23）

- 同一席位一次只允許一串多人自動補木交易執行；收到全部交易確認後才續行建造／訓練，失敗或逾時釋放鎖定。切換戰局會使舊交易鏈失效，避免兩串購木交錯扣款。
- 尚未執行群島多人回歸或建置；收尾時需覆蓋連點不同船／建築卡、房主拒絕交易、逾時及再戰。

## v1.298 修正海空圖集前向角判定（2026-12-23）

- 直接逐格檢視各勢力早期船艦、現代戰艦與飛機圖後，確認素材前向角會因勢力及圖集年代不同而偏左、左下或接近正左；單一 135° 轉換會令船首／機首偏離實際位移。Renderer 現傳入勢力與時代，套用相應圖集角度；專用 B-2 圖仍使用自己的朝上轉換。
- 尚未跑轉向回歸或建置；開發收尾須涵蓋各勢力、各年代船艦及空軍轉彎畫面與插值路徑。

## v1.297 群島多人補木交易綁定戰局（2026-12-23）

- 多人自動補木改成逐筆等待房主／權威服務確認；所有採購成功後才繼續訓練或選址。失敗、逾時或等待期間切換戰局會停止後續操作，不會把舊戰局交易回覆套用到新戰局。
- 尚未執行群島多人回歸、完整測試或建置；收尾時需覆蓋交易失敗、斷線、切換戰局及連續多筆採購。

## v1.296 群島補木等候多人交易確認（2026-12-23）

- 群島船隻／建築因木材不足而自動採購時，多人房改為逐筆送出金屬換木材交易並等待房主／權威服務回覆；所有交易成功後才送出訓練或進入建築選址。交易失敗或逾時會停止後續操作並報告已完成筆數。
- 尚未執行群島多人回歸、完整測試或建置；收尾時需覆蓋交易失敗、斷線及連續多筆採購。

## v1.295 防止重複要求中止 P2P 重播傳輸（2026-12-23）

- P2P 房客已有待處理要求或正在接收時，阻止再次發送下載要求並更新按鈕狀態；避免房主拒絕第二次要求後，接收端清掉第一份正在傳輸的重播。
- 尚未執行多人回歸、完整測試或建置；開發收尾時需涵蓋重複點擊、逾時與重新下載。

## v1.294 嚴格校驗 P2P 重播分段（2026-12-23）

- 接收端核對總字元數與分段數一致，逐片要求固定大小（最後一片依剩餘長度），重複分段內容不一致即中止。協定資料錯誤會立即提示，不再等 60 秒逾時。
- 尚未執行多人傳輸回歸、完整測試或建置；仍需開發收尾驗證掉線、背壓、亂序／重複與格式損毀情境。

## v1.293 依素材時代校正海空朝向並說清核能解鎖（2026-12-23）

- （已由 v1.298 更正）當時推測拓荒／工業時代舊圖集朝上，並將朝向角綁定時代；後續直接檢視實際素材後確認舊船圖也朝左下，該假設已撤回。
- 時代面板與 README 說明核能開關只開放第五時代上限；仍須逐級完成新能源時代，再發起核能時代升級。這次核對程式後確認新局已預設開啟該規則，核能仍未到達時顯示為尚未解鎖屬正常逐級流程。
- GitHub Skill 2.4.0 已含精確 head SHA 的 Pages workflow 與公開資產驗證流程，無需為本次本地遊戲改動更新通用 Skill。尚未執行測試或建置；海空實際轉彎畫面、各時代所有勢力 sprite 朝向及核能升級完整流程仍待開發收尾回歸。

## v1.292 公開 P2P 多人房主可下載完整重播（2026-12-23）

- 公開版預設 P2P 房間的任一席位可要求房主模擬器匯出多人重播；資料分段傳輸以避開 DataChannel 單封包上限，權威房各席位沿用伺服器匯出流程。下載檔由現有離線重播載入器播放。
- 重播紀錄包含對局中 AI 接手席位變更；房間開戰後第一個 tick 前若有遲到席位資料，也會重設重播起始 checkpoint，讓起始名稱、勢力與 AI 編制吻合原局。
- 本輪僅完成功能與說明接線；功能回歸、完整測試、建置及多人瀏覽器驗證留待開發收尾。

## v1.291 新局預設開啟核能時代並平衡海空轉彎（2026-12-23）

- 單人新局與新建多人房預設啟用核能時代，玩家仍可在開始前取消，使用四時代規則；避免預設新局完全看不到第五時代。
- 2026-12-28 使用者仍回報無法進入核能時代。複查當前候選實際發現主程式與首頁 checkbox 仍預設關閉，故前述「預設啟用」紀錄未反映程式現況；已修正新局預設核能規則為開啟、控制項同步勾選，仍可在開戰前取消。時代面板在新能源時代會列出核能升級的具體資源／研究／佇列阻擋原因。此為未驗證本機候選，GitHub Pages 尚未更新；既有戰局無法熱切換，需用更新版重開新局。
- 船艦轉彎半徑調至 220–380；偵察機 360、轟炸機 380、截擊機 100、B-2 280，分別兼顧船機轉向、核警報攔截及返航補彈時限。渲染朝向仍沿實際位移與船首／機首一致，飛機直線越過建築。
- 海空逐 tick 航向、建築越障、B-2 補彈、AI 核警報攔截與三地圖自然核能長局定向回歸通過。驅逐艦轉彎半徑從 520 收斂至 340 後，完整 CI run `51358729378`（commit `28b13e5`）的單元測試、多人 E2E、production build 與 Pages deploy 均成功；公開頁面載入新雜湊 bundle `main-wdhbXQMK.js`，確認核能時代與海空參數已上線。

## v1.289 讓正式版雜湊素材維持按需載入（2026-12-23）

- Vite 正式素材會帶內容雜湊；素材清冊原先對核能圖及勢力兵種圖用完整檔名比對，會漏掉正式版名稱。現在改按穩定原檔名片段分類，核心清單不會因此把延後素材整批拉回預載。
- 僅做程式碼檢視；未建置確認 Vite 輸出、測試載入策略或量測下載量，這些回歸仍留在開發收尾。

## v1.288 同步 Pages 封面檔名門檻（2026-12-23）

- Pages workflow 原先仍要求 `dist/og-cover.png`，會阻擋新 JPEG 分享封面；部署檔案門檻已改檢查 `dist/og-cover.jpg` 與 HTML 中的 JPEG metadata。
- workflow 尚未執行；精確 SHA 的 build／部署回歸留到開發收尾。

## v1.287 縮小首頁分享封面（2026-12-23）

- 使用者提供的 1344×756 橫式封面改為品質 90 JPEG，Open Graph、Twitter 與 VideoGame metadata 都指向新檔；相較 1.7 MiB PNG，檔案降至約 480 KiB，未裁切或重排構圖。
- 更新素材 SHA／來源清冊；未執行測試、建置或實際社群平台抓取回歸，仍須於收尾確認公開 URL 與不同平台預覽。

## v1.286 校正 P2P 壓力測試缺口（2026-12-23）

- 多人驗收報告已記錄 120 分鐘、2% 丟包的跨網路長測，以及 180±60 ms／8% 丟包的 60 分鐘高壓測試；計畫不再把 120 分鐘一般丟包長測列為缺項。
- 尚缺同一 8% 高壓 profile 的 120 分鐘結果。後續證據須保留精確 app／測試 SHA、ICE 路徑、每 15 秒快照、最大快照年齡及操作送達；目前工作樹另有多人房規與重播接線改動，最終回歸仍須對準完成後版本。

## v1.285 讓專用美術按需載入真正生效（2026-12-23）

- 礦坑、石礦、遺跡、防空洞、教堂與早期風力發電站從核心開局素材清冊排除，避免核心預載器搶先下載；Renderer 首次顯示時才請求這些素材。
- 未執行測試、建置或效能量測。封面素材已存在且接線，首頁／分享版面與尺寸回歸仍待開發收尾。

## v1.286 校正 P2P 壓力測試缺口（2026-12-23）

- 多人驗收報告已記錄 120 分鐘、2% 丟包的跨網路長測，以及 180±60 ms／8% 丟包的 60 分鐘高壓測試；計畫不再把 120 分鐘一般丟包長測列為缺項。
- 尚缺同一 8% 高壓 profile 的 120 分鐘結果。後續證據須保留精確 app／測試 SHA、ICE 路徑、每 15 秒快照、最大快照年齡及操作送達；目前工作樹另有多人房規與重播接線改動，最終回歸仍須對準完成後版本。

## v1.284 嚴格界定 checkpoint v8 遷移欄位（2026-12-23）

- v8 checkpoint 僅接受當年四席快照的根層欄位；含 v9 新欄位的資料即使自稱 v8 也會拒絕。符合格式者仍先核對舊 hash，再補現行預設並正規化輸出為 v9；v8 超過四席及早於 v8 的格式不支援。
- 目前只有由 v9 fixture 移除後加欄位所組成的 v8 合成案例，尚無實際歷史匯出檔 fixture；未執行測試或建置。

## v1.283 專用建築與遺跡美術按需載入（2026-12-23）

- 礦坑、石礦、防空洞、教堂、早期風力發電站及遺跡插畫改為首次出現時才載入；素材錯誤仍能透過遊戲內重試入口復原。
- 本輪未執行測試、建置或效能量測。

## v1.282 後期建築美術按需載入（2026-12-23）

- 工業、現代、再生能源建築圖集與對應民居插畫不再於每場開局背景整批下載；首次顯示相應時代建築時才載入。勢力兵種圖依實際勢力／時代按需載入，核能素材仍依房規預載或需要時載入。
- 按需素材錯誤沿用遊戲內重試提示；本輪未執行測試、建置或效能量測。

## v1.281 核能素材依房規載入（2026-12-23）

- 核能圖集、B-2／巨神兵圖像及核能研究卡片改為房規啟用後載入；未啟用時不加入背景下載。單機切換、權威房規更新及 P2P 房規封包都會觸發載入，缺失素材仍沿用重試流程。
- 首頁／分享封面已接線；海空轉向與封面版面尚待最後畫面回歸。未執行測試或建置。

## v1.280 權威多人重播下載後可由離線載入器播放（2026-12-23）

- 多人重播檔與既有通用 replay v1 loader 使用相同格式；下載後可在結束多人戰局、回到離線戰場選單時載入播放。下載提示及 README 已寫明操作順序，並保留多人戰局進行中不切換 replay 的限制。
- 程式與說明已同步；尚未執行多人重播載入、播放、hash 或測試／建置回歸。

## v1.279 未核實素材連回來源說明（2026-12-23）

- provenance 中 13 項目前找不到生成提示或來源輸入的舊建築、單位、環境與防空洞素材，均連回 `ART-SOURCES.md` 的未核實來源說明；來源與權利狀態維持未核實，沒有推定為原創。
- 這補上清冊追蹤連結，不代表來源或權利審核完成；尚未執行素材門禁或畫面檢查。

## v1.278 README 同步多人重播與素材現況（2026-12-23）

- README 現在區分權威房可下載多人重播檔與遊戲內尚不能匯入／播放多人重播；封面、核能單位及已接入原創素材不再籠統描述為尚未製作。
- 海空畫面回歸、素材來源與整體版面、長局平衡及網路支援邊界仍標為未收尾；未執行測試、建置或遊戲驗證。

## v1.277 把測試與驗證移至開發收尾（2026-12-23）

- 交付順序先完成現行遊戲邏輯、AI／經濟、移動、美術與資料相容開發，再整理來源文件；功能開發收尾後才集中執行單元測試、建置、瀏覽器 E2E、平衡矩陣與多人長測。
- 不再把完整測試或 Pages workflow 放在下一個開發步驟之前；仍保留各工作項目的完成證據門檻，未執行驗證前不標為完成。

## v1.276 校正核能美術與鏡像路徑現況（2026-12-23）

- 核能擴充計畫改為反映已接線的巨神兵 4×10、B-2 4×4 動作圖集與三項研究卡插畫；只保留新版卡片版面及海空轉向的整體畫面回歸未完成。
- 標記品質計畫中的 T08 路徑分岔段落為歷史狀態；v1.41 已修正斜向鄰格索引並加入固定鏡像回歸，不再列為現行工程待辦。未執行測試、建置或遊戲驗證。

## v1.275 海空插值朝向綁定實際位移（2026-12-23）

- 海空單位在渲染插值期間，船首／機首方向改由同一段插值位置的位移向量計算，避免模擬航向先轉、畫面座標仍沿上一方向時出現側滑；單位停住或發生大幅同步校正時沿用模擬航向。
- 這是海空轉向視覺問題的程式修正，尚未執行轉彎路徑畫面回歸、測試或建置。

## v1.274 核能 AI 保留第二架 B-2 編隊預算（2026-12-23）

- 首架裝彈 B-2 已出廠後，核能 AI 的長期資源預算仍保留下一架 B-2 的生產成本；只有核彈庫存可供生產時才保留，避免空軍補產挪用第二架預算。
- 首次核能備戰完成判定維持獨立，雙機編隊補充不延長第一波進攻時程；尚未執行 AI 長局、核彈補給回歸、測試或建置。

## v1.273 核能三項研究加入專屬卡片美術（2026-12-23）

- 核工程、巨神兵工程、戰略核武研究卡改用各自原創插畫；新增 480×480 WebP 素材，沿用核電廠、巨神兵與 B-2 既有視覺，並列入延後載入清冊。
- 卡片版面已加桌機／手機樣式，素材來源、生成提示與 SHA 已登記；尚未執行測試、建置或卡片版面檢查。

## v1.272 AI 建設支出保留群島前哨與運兵船預算（2026-12-23）

- 核能研究優先級只解除核能目標本身的資源保留；運輸船生產只解除該艘運輸船的船隊預算保留。兩種支出仍保留尚缺的群島前哨與另一項船運資金，避免核能／船隻操作挪用拓荒資源。
- AI 建造核能設施、礦坑或石礦時也會各自保留尚缺的群島船運與前哨預算；尚未執行群島 AI 回歸、測試或建置。

## v1.271 舊存檔自然資源依地圖規則回補（2026-12-23）

- checkpoint 中未記錄 `regrowthRate` 的自然資源節點，現在依存檔地圖、資源種類與席位數套用自然回補率；建築產出的節點和廢墟材料仍沿用各自規則。讀取舊 checkpoint 時不改寫原始節點欄位，保留原 checkpoint 雜湊驗證。
- 已補上模擬、耗盡節點提示與滑鼠資訊標籤的共用有效回補率；尚未執行舊存檔／群島回歸、測試或建置。

## v1.267 多人活躍核警報定期同步並清除（2026-12-23）

- P2P 主機及兩種權威伺服器在 B-2 倒數期間每秒重送不含座標的剩餘秒數，讓倒數中重連或漏收初始事件的席位補上警報；威脅解除時發送零秒清除事件。
- 本輪補上活躍狀態追蹤與清除封包；尚未執行多人同步檢查、測試或建置。

## v1.268 首頁與分享預覽使用同一張已提供封面（2026-12-23）

- 桌機／直向手機首頁沿用已提供的橫式／直式主視覺；Open Graph、Twitter 與 VideoGame 結構化資料的封面改為同一張橫式圖，並更新實際尺寸與替代文字。
- 尚未執行瀏覽器版面檢查或部署。

## v1.269 校正 AI 付費建築施工現況（2026-12-23）

- 目前 `aiMaintainBuilding` 與群島 `aiBuildBuilding` 都進入同一資源檢查、建造命令及派工流程；農田、民居、資源建築、港口、機場、核設施與前哨均使用此路徑。HQ、兵營與靶場是所有席位相同的開局配置。
- 因此將「AI 前哨／額外農田仍免費即時建成」從現行缺口校正為歷史狀態；群島經濟與勝負節奏仍未驗證，尚未執行矩陣、測試或建置。

## v1.270 登記首頁封面素材來源狀態（2026-12-23）

- 將首頁直式／橫式封面與 Open Graph PNG 加入素材 provenance，SHA-256 和來源檔案均可追溯；原始提示與權利細節未提供的部分明確保留為未核實。
- 尚未執行素材門禁、測試或建置。

## v1.266 全圖核警報明確顯示剩餘倒數（2026-12-23）

- 座標保密的全圖警報事件現在附帶剩餘倒數秒數，未受直接威脅的席位也會看到明確的核打擊秒數；只有受攻擊方與盟友收到爆心及定位功能。
- 本輪補上通用警報倒數資料與提示文字；尚未執行測試、建置或多人檢查。

## v1.265 核能 AI 空軍擴編保留戰略目標資源（2026-12-23）

- 一般空軍生產即使獲准優先補充編制，也會先保留核能 AI 下一項科技、設施、巨神兵或核彈／B-2 目標的資源；空軍預算豁免不再連帶花掉核能目標預算。
- 本輪調整 AI 生產支出保留規則；尚未執行核能進程矩陣、測試或建置。

## v1.264 核打擊倒數新增不含座標的全圖警報（2026-12-23）

- B-2 開始核打擊倒數時，所有席位收到不含隊伍、落點或座標的通用警報；受攻擊方與盟友仍收到含爆心資訊的精確警報，其他席位不會取得定位按鈕。
- 通用警報已接入本地、P2P、Node 權威伺服器及 signal-worker 權威伺服器事件傳輸；尚未執行多人檢查、測試或建置。

## v1.263 核能 B-2 優先排入較短機場佇列（2026-12-23）

- 核能 AI 在排一般空軍生產前，先將有庫存核彈且未達編隊目標的 B-2 加入目前佇列較短的完工機場，避免首架核轟炸機被一般空軍生產佇列長時間壓後。
- 本輪調整 AI 機場生產順序與多機場選擇；未執行佇列時序、核武經濟長局、測試或建置。

## v1.262 攔截抵達估算共用勢力實際攻擊射程（2026-12-23）

- 攔截估算與戰鬥命中現在共用同一射程函式，會計入國語時小「潮翼偵察」對空軍射程的 15% 加成，避免將實際可命中的截擊機誤判為不可抵達。
- 本輪統一單位實際射程與警報抵達預算；未執行勢力科技攔截矩陣、測試或建置。

## v1.261 無核警報時略過逐步防空重分配（2026-12-23）

- 逐模擬步核警報重分配現在只在核能規則開啟且至少一架已裝彈 B-2 正在倒數時執行，避免一般戰局及無警報時持續掃描 AI 防空隊伍。
- 本輪限制逐步防空處理的觸發範圍；未執行效能或核警報回歸、測試或建置。

## v1.260 缺目標隊伍與爆心時避免推定自家主城（2026-12-23）

- 倒數 B-2 同時缺少 `nuclearTargetTeam` 與鎖定爆心時，推定受攻擊方會排除 B-2 所屬陣營的主城，再選最近存活敵方主城；有明確爆心時仍按爆心最近主城推定。
- 本輪收斂缺欄位狀態的保守推定；未執行存檔、重播或多陣營警報驗證。

## v1.259 缺少核警報隊伍欄位時依爆心推定（2026-12-23）

- 倒數中的 B-2 若缺少 `nuclearTargetTeam`，AI 會依鎖定爆心最近的存活主城推定受攻擊隊伍，再套用同盟過濾；有明確目標隊伍時仍以快照欄位為準。
- 本輪補上缺欄位警報狀態的防空判定回復；未執行 checkpoint 相容性、多陣營警報矩陣、測試或建置。

## v1.258 核警報防空只回應受威脅隊伍與盟友（2026-12-23）

- AI 同盟席位現在只把 `nuclearTargetTeam` 為自己或盟友的倒數中 B-2 納入防空分組；第三方互相交戰時不會跨陣營替人攔截，也不會因其警報改派己方防空。
- 本輪修正自由混戰下核警報的目標隊伍過濾；未執行多人陣營矩陣、測試或建置。

## v1.257 活躍核警報每個模擬步重分配防空兵力（2026-12-23）

- AI 盟軍對活躍 B-2 核警報的目標分配現在在每個固定模擬步更新，不再等容易難度十秒一次的策略回合；警報中出廠或恢復可用的防空單位能更早接任仍可抵達的目標。
- 本輪把警報防空重分配移出策略回合節奏；未執行不同難度出廠時序、攔截窗口矩陣、測試或建置。

## v1.256 核警報抵達估算納入 B-2 逃逸航向（2026-12-23）

- 防空可抵達估算現在按攔截單位與 B-2 的相對閉合速度計算，並讀取 B-2 航向及雙方核衝擊移速；正離開防空單位的轟炸機不再被當成防空單位可單方面追上的靜止目標。
- 本輪修正防空抵達估算中的目標移動；未執行不同航向／衝擊區域／警報倒數矩陣、測試或建置。

## v1.255 防空可抵達範圍依核警報剩餘時間縮小（2026-12-23）

- 截擊機與防空砲車在核警報派遣／重分配時，依各架 B-2 的剩餘投彈倒數重新計算可抵達距離；倒數縮短後不再把來不及抵達的防空單位當成有效覆蓋。
- 本輪讓混編防空目標選擇使用剩餘攔截窗口；未執行倒數邊界、多 B-2 混編攔截、測試或建置。

## v1.254 核警報混編防空合併計算目標覆蓋（2026-12-23）

- 核警報期間，防空砲車選擇及重新平衡目標時會把已分配的截擊機一併計入各 B-2 的防守覆蓋，減少兩類防空兵力各自平均後仍集中覆蓋同一架轟炸機的情況；仍只在實際可抵達範圍內改派。
- 本輪統一混編防空目標覆蓋計數；未執行多 B-2 混編攔截、長局、測試或建置。

## v1.253 核能 AI 依已裝彈 B-2 提前整備防空（2026-12-23）

- 截擊機編制目標現在按敵方存活且已裝彈的 B-2 數量提前提高，每架威脅六架、上限十八架；警報倒數開始後仍會即時派遣已部署防空兵力，避免只在十秒投彈警報後才開始訓練增援。
- 本輪調整核能 AI 的防空整備時序；未執行生產／人口矩陣、混編防空長局、測試或建置。

## v1.252 核能 AI 分流多架 B-2 打擊目標（2026-12-23）

- 多架核能 AI B-2 現在依敵方主城已有轟炸機指派數量分流；數量相同時選距離較近目標，減少多人混戰只集中攻擊單一主城。新出廠及補彈後重新領取任務的 B-2 都走同一分配規則。
- 本輪接通核轟炸機的隊伍目標分流；未執行混戰、核戰長局、測試或建置。

## v1.251 核能 AI 維持雙架 B-2 戰略編隊（2026-12-23）

- 核能 AI 完成首架裝彈 B-2 的發展目標後，會將自有 B-2（含訓練佇列）維持至兩架；有核彈庫存才開訓，庫存不足時沿用既有製彈流程。戰損後按同一目標補充，且不把第二架列為延後主力進攻的核能發展門檻。
- 本輪接通多 B-2 飽和攻擊及戰損補充的生產路徑；未執行長局、混編防空矩陣、測試或建置。

## v1.250 多人戰鬥音效依回合隔離（2026-12-23）

- P2P 即時戰鬥音效封包現在附帶 `roundId`；權威多人音效封包、快照附帶事件及 P2P 房客接收端都先比對當前回合，再播放，避免再戰後前局延遲事件混入新局。
- 本輪補齊音效事件的回合隔離；未執行測試、建置或多人再戰驗證。

## v1.249 核警報期間新完工截擊機加入攔截（2026-12-23）

- AI 每回合都會重新檢查仍在倒數的敵方裝彈 B-2，將警報開始後才訓練完成的截擊機加入可抵達目標分組；也會更新已結束或改變可達性的目標分配。
- 本輪接通活躍警報下的防空增援派遣；未執行 AI 回歸、核能矩陣或建置。

## v1.248 核能 AI 等到 B-2 實際裝彈才結束備戰（2026-12-23）

- AI 的核能發展完成條件改為場上已有實際裝彈的 B-2；單位出廠但尚未取得核彈，或核彈仍在製造佇列，都不會提早解除地面備戰。既有十分鐘發展期限仍會兜底解除延後。
- 本輪修正 B-2 已出廠但未裝彈時提早轉入總攻的判定；未執行核能矩陣、測試或建置。

## v1.247 多個核警報動態補足截擊機編制（2026-12-23）

- 核能科技完成後，AI 平時維持六架截擊機；同時活躍的敵方 B-2 核警報增加時，生產目標按每架威脅六架提高，最多十八架。警報解除後停止以較高目標追加生產，既有防空分組照常運作。
- 本輪補上多波／多架警報下的兵力儲備接線；未驗證生產速度、人口／資源壓力或攔截平衡。

## v1.246 多架 B-2 警報時截擊機與防空砲車分組（2026-12-23）

- AI 受多架 B-2 警報時，截擊機與防空砲車都按可抵達性及各目標現有兵力分組；原有目標過度集中時，會把能在倒數期限內改派的兵力轉向防守較少的 B-2。截擊機每架最多六架，避免一個威脅占滿全隊。
- 本輪補上截擊機對重疊警報的分組調整；未執行測試、建置或 AI 遊戲驗證，核戰反制平衡仍待收尾。

## v1.245 多架 B-2 來襲時防空砲車分配（2026-12-23）

- 困難 AI 的防空砲車會保留仍可攔截的既有 B-2 目標；警報重疊造成分配過度集中時，會把可改派車輛移到十秒內可抵達且防守較少的來襲轟炸機。閒置車輛也按分配數、倒數、距離及單位 ID 排序。
- 本輪改善多目標警報時的防空目標分配；未執行測試、建置或多人／AI 遊戲驗證，整體核戰飽和攻擊平衡仍待收尾。

## v1.244 核能素材來源狀態與待辦校正（2026-12-23）

- 核能建築圖集、巨神兵動畫、B-2 動畫、機甲工坊及核電廠素材均已在 `ART-SOURCES.md` 記錄生成方式／提示與 SHA，且清冊標註沒有外部圖像輸入紀錄。未宣稱視覺審閱或法律權利已確認；其他舊建築圖集仍有未核實來源。
- 修正核能計畫把核能專用素材一概列為來源未核實的過時待辦；未執行測試、建置或畫面驗證。

## v1.243 戰鬥事件音效按席位視野過濾（2026-12-23）

- P2P 與 Node 權威多人傳送的帶座標戰鬥音效事件，現在只送給事件所屬隊伍或看得見事件座標的席位；核警報仍只送受攻擊隊伍及盟友。本地播放與核爆提示沿用同一視野規則，避免霧中交火洩漏位置或動態。
- 本輪收斂核警報、核爆及一般戰鬥音效事件的席位可見性；未執行測試、建置或多人遊戲驗證，留待開發收尾。

## v1.242 多人核爆音效依迷霧過濾（2026-12-23）

- P2P 房主及 Node 權威伺服器的核爆即時事件只會送給爆炸所屬隊伍或已能看見爆心的席位；收件端也套用相同檢查。敵方霧中核爆座標不再透過音效事件旁路洩漏。
- 本輪修正核爆事件的多人可見性；未執行測試、建置或多人遊戲驗證，留待開發收尾。

## v1.241 多人核警報旁路傳送依同盟過濾（2026-12-23）

- P2P 房主音效事件轉送及權威伺服器的音效／快照事件，現在都按收件席位與受攻擊隊伍的同盟關係過濾核警報；不相關敵方席位不再從音效事件封包取得爆心座標。
- 本輪修正兩條 checkpoint 以外的事件傳送旁路；未執行測試、建置或多人遊戲驗證，留待開發收尾。

## v1.240 多人核警報依同盟過濾（2026-12-23）

- checkpoint 現只把核警報事件同步給受攻擊隊伍及盟友；不相關席位不再從事件欄位讀到核爆目標與座標，與敵方 B-2 的迷霧過濾一致。
- 本輪修正多人狀態過濾；未執行測試、建置或多人遊戲驗證，留待開發收尾。

## v1.239 船隻圖集前向角修正（2026-12-23）

- 三勢力陸海空圖集的船首素材實際朝左下約 135°；船隻原設定為 225°，固定差 90°。已修正船隻旋轉基準角，與圖集船首朝向一致。
- 本輪依素材靜態朝向修正角度；未執行測試、建置或遊戲驗證，留待開發收尾。

## v1.238 群島補木提示符合自動接續流程（2026-12-23）

- 建築與船隻卡補木說明改為「完成交易後直接進入選址／加入訓練佇列」，與目前自動接續行為一致。
- 本輪只修正操作提示與開發紀錄；未執行測試、建置或遊戲驗證，留待開發收尾。

## v1.237 海空外觀朝向依模擬航向插值（2026-12-23）

- 海軍與空軍的畫面朝向改為插值模擬器的 `heading`；不再以兩次位置差重新推算方向，避免轉彎或多人快照插值時朝向偏離受轉彎半徑限制的航向。
- 本輪只修正程式與開發紀錄；未執行測試、建置或遊戲驗證，留待開發收尾。

## v1.235 整備等待期間阻止群島補木接續命令（2026-12-23）

- 多人全軍整備暫停命令時，群島補木操作現在會先停止並明確提示，不會在交易未送出時繼續進入建築選址或假稱船隻加入佇列。
- 本輪收斂整備暫停與補木接續流程；未執行測試、建置或多人驗證，留待開發收尾。

## v1.236 核能擴充文件與現況對齊（2026-12-23）

- 核能計畫移除已實作的第五時代成本／時間、核電產能、警報與 B-2 處理等過時未決項目，改列焦土面積平衡、核戰長局矩陣、多人收尾證據及未核實素材來源。
- 僅修正文檔；未執行測試、建置或遊戲驗證，依開發階段安排留待收尾。

## v1.234 群島補木後直接接續建造與船隻訓練（2026-12-23）

- 建築卡完成必要購木後直接進入工地選址；船隻卡則接續加入訓練佇列，免去重新點擊原卡。多人端按順序送出既有交易，再送建造／訓練命令。
- 單機沿用現有交易、建造與訓練流程；本輪未執行測試、建置或多人驗證，留待開發收尾。

## v1.233 群島應急補木按缺額自動分批交易（2026-12-23）

- 建築與船隻卡按實際木材缺額計算交易次數，一次點擊會依序執行足夠筆數，並預留各筆交易金屬及目標項目付款成本；金屬不足時顯示完整短缺。交易後回到原卡繼續建造或訓練。
- 沿用既有 market trade 命令與 replay 記錄；未執行測試、建置或多人遊戲驗證，留待開發收尾。

## v1.232 群島補木阻擋提示列出雙資源缺額（2026-12-23）

- 應急購木金屬預留不足時，建築與船隻卡同時列出木材需求／庫存，以及補木交易與項目付款所需金屬／現有金屬，讓玩家能直接判斷還缺哪一項資源。
- 本輪只補完整缺額資訊；未執行測試、建置或遊戲驗證，留待開發收尾。

## v1.231 群島補木保留船隻與建築金屬成本（2026-12-23）

- 建築與船隻卡的群島應急購木，現在先確認支付金屬交易後仍足以支付該項目的金屬成本；不足時明示交易金額、預留成本與現有金屬，不再把會造成後續付款不足的交易當作可用補木方案。
- 本輪調整補木按鈕門檻與缺額提示；未執行測試、建置或遊戲驗證，留待開發收尾。

## v1.230 核打擊模式持續顯示操作提示（2026-12-23）

- B-2「核打擊」模式開啟時，選取資訊持續顯示點地圖指定爆心及 Escape 取消，不再只依賴會消失的短暫 toast；離開模式後恢復一般任務說明。
- 本輪補上持續操作狀態提示；未執行測試、建置或遊戲驗證，留待開發收尾。

## v1.229 核打擊模式支援桌面左鍵指定（2026-12-23）

- 裝彈 B-2 開啟「核打擊」模式後，桌面左鍵點地面會直接設定爆心，不再誤入框選／選取流程；觸控點地圖、右鍵及 Shift+右鍵指定仍保留。
- 本輪補齊桌面按鈕操作路徑；未執行測試、建置或遊戲驗證，留待開發收尾。

## v1.228 B-2 核打擊加入觸控指定模式（2026-12-23）

- 裝彈 B-2 的單機選取面板新增「核打擊」切換按鈕；開啟後可點地圖指定空地爆心，桌面右鍵指定也保留。Escape 或再次按鈕可取消；切換新戰局會清除待指定狀態。
- 模式會沿用既有 attack-move 命令，因此仍使用相同的多人命令與 replay 路徑；本輪未執行測試、建置或遊戲驗證，留待開發收尾。

## v1.227 B-2 可指定空地核打擊座標（2026-12-23）

- 裝彈 B-2 可用 Shift+右鍵指定無單位／建築的地面座標；飛到核轟炸射程內後啟動十秒倒數、鎖定該爆心並返航。警報按爆心最近存活主城所屬隊伍送出，現有命令可同步與寫入 replay。
- B-2 選取資訊改為提示單位／建築攻擊及 Shift+右鍵地面核擊；本輪未執行測試、建置或遊戲驗證，留待開發收尾。






## v1.226 小地圖標示可見轟炸機威脅（2026-12-23）

- 可見敵轟炸機進入己方建築或未避難工人 520 單位範圍時，小地圖在其位置顯示閃動空襲標記，方便警報期間辨認威脅方位；隱藏於戰爭迷霧的轟炸機不會顯示。
- 本輪接入小地圖威脅標記；未執行測試、建置或畫面驗證，留待開發收尾。


## v1.225 B-2 載彈狀態改為清楚剪影（2026-12-23）

- 裝載核彈且尚未進入投彈倒數的 B-2，現在在機腹顯示帶尾翼的高對比核彈剪影；剪影隨機身一起轉向，空載與掛彈狀態更容易區分。
- 本輪修改 B-2 戰場繪製；未執行測試、建置或畫面驗證，留待開發收尾。


## v1.224 小地圖標示核彈預定爆心（2026-12-23）

- 受攻擊方與盟友在核警報倒數期間，可在小地圖看到閃動的預定爆心標記；標記位置取自 B-2 核警報鎖定座標，警報結束後隨核彈狀態清除。
- 本輪接入小地圖警報標記；未執行測試、建置或畫面驗證，留待開發收尾。


## v1.223 戰場介面大小可調（2026-12-23）

- 戰場選單新增 85% 至 125% 的介面大小滑桿，調整戰場 HUD、操作提示、toast 與警報顯示比例，立即套用並保存在本機；地圖本身不隨介面比例縮放。
- 本輪只接入設定與 HUD 比例；未執行測試、建置或窄畫面版面驗證，留待開發收尾。


## v1.222 保留最近操作與戰況訊息（2026-12-23）

- 戰局中的 toast 現在同步寫入最近訊息紀錄，最多保留 10 則；戰況資訊區加入展開按鈕，文字以 text node 顯示並提供螢幕閱讀器 log 語意。新戰局開始時清空舊訊息，原有短暫 toast 維持不變。
- 本輪修改訊息呈現與保存流程；未執行測試、建置或版面驗證，留待開發收尾。


## v1.221 標準化海空素材旋轉角（2026-12-23）

- 海軍與空軍素材分流後，將 Canvas 旋轉正規化至 −π 至 π，避免等效角度以超出標準區間的數值表示；同步調整既有海軍朝向斷言預期值。
- 未執行測試、建置或畫面驗證，留待開發收尾。

## v1.220 分開海軍與空軍素材前向（2026-12-23）

- 海空圖集單位共用前向角，與圖集內船首和機首相差約 90 度的素材朝向不符。現在海軍按左上方船首、空軍按左下方機首換算 Canvas 旋轉，讓兩類素材都以各自原始方向對齊模擬移動方向。
- 本輪只修改素材朝向換算與開發紀錄；未執行測試、建置或畫面驗證，留待開發收尾。

## v1.219 核警報交代各種爆炸影響範圍（2026-12-23）

- B-2 十秒核警報現在顯示爆心、致命半徑 260、永久焦土半徑 150，以及半徑 1200、持續 30 秒的廣域衝擊；四項數值引用模擬器同一組具名常數。警報可換行，手機畫面保留定位按鈕。
- 本輪只修改警報資訊與核爆半徑常數接線；未執行測試、建置或版面驗證，留待開發收尾。

## v1.218 巨神兵訓練卡說明攻城用途（2026-12-23）

- 巨神兵訓練卡在科技、時代及建築條件解除後，會說明可近戰攻擊單位與建築，並可在淺水涉行；資源不足與科技鎖定提示仍優先顯示實際阻擋原因。
- 本輪只更新玩家提示與計畫記錄；未執行測試或建置，留待開發收尾。

## v1.217 巨神兵可近戰攻擊建築（2026-12-23）

- 巨神兵原本被建築目標解析條件排除，右鍵指定敵方建築後無法持續攻擊；現在可像其他近戰目標一樣接近並以現行攻擊力直接傷害建築，AI 指派主城目標時也能攻城。未額外加入攻城傷害加成。
- 科技說明與 README 已列出攻擊建築能力；本輪未執行測試或建置，留待開發收尾。

## v1.216 巨神兵戰鬥空間與對空承傷規則明確化（2026-12-23）

- 巨神兵以 58 單位近戰範圍直接攻擊陸、海、空單位，最大涉水深度 120，碰撞半徑 40、選取半徑 52；防空砲車對巨神兵使用一般傷害倍率 1.0，不套用對空單位加成。將碰撞與選取尺寸改為具名常數，並明列防空倍率，固定目前規則。
- 本輪只明確化模擬規則常數與設計紀錄；未執行測試或建置，留待開發收尾。

## v1.215 群島高席位木材供應隨島上玩家數擴展（2026-12-23）

- 群島 6／8 席時每座島有兩名玩家共享資源，木材自然回補按席位數加倍至每節點每秒 68；2／4 席維持每秒 34。資源列改讀目前戰局自然節點的實際回補值，舊 checkpoint 也會顯示其保存的節點速率。
- 本輪修改模擬器與資源列；未執行測試或建置，留待開發收尾。

## v1.214 群島木材回補支援雙工人採集（2026-12-23）

- 群島每處自然木材點回補由每秒 24 提高至 34，對齊兩名拓荒者每秒最多 34 的合計採集量，降低常見雙工人採伐下資源持續下降、港口與船隻生產再次停擺的情況。群島仍保留每座島兩處木材點及木材短缺時的應急採購。
- 本輪只修改模擬器回補設定與開發紀錄；未執行測試或建置，留待開發收尾。

## v1.213 核能 AI 延後時間提示對齊（2026-12-23）

- 開戰畫面的核能規則說明由「總攻最多延後五分鐘」修正為十分鐘，並同步修正 V2 E2E 的預期文案及核能擴充計畫，和模擬器 600 秒發展期延後一致。
- 本輪未執行測試或建置；留待開發收尾。

## v1.212 核能 AI 等待首架 B-2 出廠（2026-12-23）

- 首架 B-2 只在生產佇列時，核能 AI 仍維持發展期集結；實際單位出廠後才解除核能目標延後並轉入主攻。軍事備戰判定與下一筆採集／預算目標分開，已付款的 B-2 造價不會重複預留。
- 本輪修正 AI 發展狀態判定；核能進程矩陣、測試、建置及遊戲驗證留到開發收尾。

## v1.211 checkpoint v8 存檔遷移到現行格式（2026-12-23）

- 存檔還原接受 v8 與 v9。v8 僅允許當時支援的 2–4 席狀態；先核對舊快照自身 hash，再補入現行預設欄位並正規化為 v9。多人 checkpoint 差量仍只接受 v9。
- v1 重播可讀取內含 v8 初始 checkpoint 的檔案，但舊版行為未保證能在現行模擬器重現相同終局 hash。只補上有可追溯格式證據的 v8；更早 checkpoint 與非 v1 重播格式仍未宣稱支援。本輪未跑測試、建置或存檔／重播驗證，留待開發收尾。
- 現有格式案例改以移除 v8 當時尚不存在的快照欄位、重算舊格式 hash 後檢查遷移及 v9 匯出；案例尚未執行。

## v1.210 核能 AI 發展期地面部隊集結（2026-12-23）

- 核能規則開啟且 AI 尚未完成核能軍備目標、總攻時間也未到時，陸軍改守在主城附近並只在防區內接戰；達成核能目標或延後門檻到期後，解除集結並進攻敵方主城。
- 海空部隊既有巡邏時程及部隊自衛維持原行為。此輪修改 AI 模擬流程；測試、建置和對局驗證留到開發收尾。

## v1.209 對空兵種採明確白名單（2026-12-23）

- 模擬器改以明確名單決定可攻擊空軍的地面兵種：弓箭兵、野戰炮、防空砲車與巨神兵；新增地面兵種預設不會取得對空能力。海空兵種及防禦塔規則維持既有行為。
- 訓練卡與直接指定敵方空軍的操作提示共用模擬器對空判定，列出可執行反制的兵種。此輪只修改規則與提示，測試、建置和遊戲驗證留到開發收尾。

## v1.208 對齊核能 AI 總攻延後說明（2026-12-23）

- 規則狀態文件依模擬器 `aiShouldAssault()` 現行核能發展緩衝，將總攻最多延後時間由五分鐘修正為十分鐘，並更新最新計畫索引。
- 本版只修正文檔；未執行測試、建置或遊戲驗證。

## v1.207 減少動態效果時停用警報脈動（2026-12-23）

- 系統偏好減少動態效果時，空襲與核警報停用循環脈動；警報內容、倒數與定位操作維持可見可用。
- 本版更新 CSS 與計畫文件；未執行瀏覽器驗證或其他測試。

## v1.206 修正群島木材回補現況文件（2026-12-23）

- `docs/規則與開發狀態.md` 依模擬器現行設定改為群島木材每節點每秒回補 24，並將最新品質計畫索引更新至 v1.206。
- 本版只修正文檔與版本索引；未執行測試、建置或遊戲驗證。

## v1.205 表單與滑桿顯示鍵盤焦點（2026-12-23）

- 文字欄、下拉選單和滑桿加入與按鈕／連結一致的可見鍵盤焦點框，方便定位設定、聊天及重播控制的目前焦點。
- 本版僅更新樣式與計畫文件；未執行瀏覽器驗證或其他測試。

## v1.204 群島建造卡可直接應急補木（2026-12-23）

- 群島建築卡在木材為唯一短缺、拓荒者與時代／科技條件足夠，且可完成金屬換木材交易時，提供直接補木操作；木材仍不足時可重複補給。
- 其他材料不足、沒有可用拓荒者、科技／時代未解鎖或市場條件不符時，維持原有建造卡提示，不觸發應急採購。本版未執行測試、建置或遊戲驗證。

## v1.203 AI 重建遭摧毀的兵營與靶場（2026-12-23）

- AI 若失去兵營或靶場，會按正常建築成本重新興建，派拓荒者施工並等待完工，恢復步兵與弓兵生產線。
- 本版沿用既有 AI 付費施工與續建流程；測試、建置和對局驗證留到開發收尾。

## v1.202 空軍繞核焦土時仍可飛越建築（2026-12-23）

- 空軍遇核焦土時啟動的路徑搜尋只避開焦土與地圖邊界，建築不會被誤當成空中障礙；一般空軍仍沿直線飛越建築與地面部隊。
- 本版只完成模擬移動程式與計畫文件更新；測試、建置和遊戲驗證留到開發收尾。

## v1.201 編隊只收部隊且避免空選取覆蓋（2026-12-23）

- 設定編隊時只記錄目前選取的部隊，避免混選建築造成召回時漏選；沒有選取部隊時提示原因並保留原編隊。
- 本版只完成程式與計畫文件更新；測試、建置與遊戲驗證留到開發收尾。

## v1.200 表單焦點期間停用戰場快捷鍵（2026-12-23）

- 戰場快捷鍵事件略過文字輸入、多行輸入、下拉選單與可編輯內容區，避免鍵盤操作設定或聊天時觸發編隊及其他戰場命令。
- 本版只完成程式與計畫文件更新；測試、建置與遊戲驗證留到開發收尾。

## v1.199 編隊狀態隨戰局切換清除（2026-12-23）

- 新戰局、成功載入單機存檔或重播、返回主畫面時清空舊編隊，避免舊單位 ID 對應到另一局的新部隊；重播期間停用編隊熱鍵。
- 本版只完成程式與計畫文件更新；依開發階段安排，未執行測試、建置或遊戲驗證。

## v1.198 按需兵種素材失敗可見並重試（2026-12-23）

- 按需載入的普通、現代與防空單位圖集若載入失敗，戰場顯示可繼續遊戲的非阻斷提示；玩家可從素材面板重試已請求素材，載入成功後提示自動收起。
- 重試會重新檢查核心／後期素材及已請求的勢力圖集，未使用的圖集仍不會載入。本版未執行測試、建置或效能驗證。

## v1.197 兵種圖集按勢力與時代載入（2026-12-23）

- 開局不再等待三個勢力的普通兵種圖集；普通、現代與防空單位圖像在該勢力兵種實際顯示時才載入，未選用勢力及未到時代的圖集不阻塞戰場啟動。
- 載入重試只重試已請求過的兵種圖集；全勢力圖像仍保留於啟用素材清冊。本版未執行測試、建置或效能驗證。

## v1.196 核警報截擊加速穿越衝擊區（2026-12-23）

- 核警報攔截的 20% 速度加成在核爆衝擊區內原本被 50% 移動效率抵銷成一般速度，與派遣可達距離估算不一致；修正補償倍率，使緊急截擊仍保有 20% 加速。
- 一般單位仍受核爆衝擊區減速；本版未執行核戰矩陣、測試或建置。

## v1.195 補木操作僅在資源短缺時出現（2026-12-23）

- 群島船隻卡只有在模擬器回報資源不足，且唯一短缺資源為木材時，才提供應急購木；人口上限、時代／科技、生產建築等其他條件不符時不會誘導玩家先花金屬。
- 本版未執行測試、建置或遊戲驗證。

## v1.194 編隊熱鍵支援 Mac Command 鍵（2026-12-23）

- 編隊設定同時支援 Ctrl+1–4 與 ⌘+1–4；兩組按鍵都會取消瀏覽器原生分頁切換。戰局選取資訊與暫停選單同步標示兩種快捷鍵。
- 本版未執行測試、建置或遊戲驗證。

## v1.193 編隊快捷鍵留在遊戲分頁（2026-12-23）

- 戰局內以 Ctrl+1–4 設定編隊時取消瀏覽器預設快捷鍵，避免瀏覽器切換分頁並中斷遊戲操作。
- 編隊選取與其他數字鍵行為維持原樣；本版未執行測試、建置或遊戲驗證。

## v1.192 群島船隻缺木時可從訓練卡補給（2026-12-23）

- 群島船隻訓練若只缺木材，且其他訓練資源、建築與科技條件均足夠，訓練卡直接提供應急購木操作；依未研發／已研發匯率扣金屬補木，庫存仍不足時可再次補給，補足後卡片恢復訓練功能。
- 線上房使用既有權威交易命令；其他資源也短缺、沒有足夠金屬或訓練條件未解鎖時，不觸發購木。
- 依開發階段安排，本版未執行測試、建置或遊戲驗證。

## v1.191 船機朝向跟隨實際移動（2026-12-23）

- 海空單位每個模擬步進完成碰撞與邊界修正後，以實際位移回寫航向；停住時保留原朝向。
- 畫面插值期間依該段實際位移朝向繪製船機，只有沒有位移時才沿用航向插值，避免轉彎時機身已轉而座標仍沿舊方向滑動。
- 依開發階段安排，本版未執行測試、建置或遊戲驗證。

## v1.190 核能時代專屬建築圖集與分批素材載入（2026-12-23）

- 第五時代新增獨立 4×3 建築圖集；主城、軍營、訓練場、馬廄、工坊、港口、機場、民居、農田、前哨、防禦塔及風力電廠改用核能時代造型。
- 素材載入分成開局必需與後期時代／專用單位兩批；核心素材到位即可開始，後期素材在背景載入，失敗時顯示可重試提示。尚未執行測試或建置。

## v1.189 相機鍵盤與邊緣平移速度可調（2026-12-23）

- 戰場選單新增相機平移速度滑桿，供鍵盤與畫面邊緣自動平移共用；可在 200–1200 世界單位／秒間調整，變更存在本機設定。鍵盤可在 QWSD 與 IJKL 間切換，方向鍵持續可用；視窗失焦時清除按住鍵狀態。選單開啟時停止鏡頭自動平移，避免背景畫面繼續移動。
- 測試與建置留到開發收尾集中處理。

## v1.188 小地圖拖曳連續移動鏡頭（2026-12-23）

- 小地圖新增滑鼠按住拖曳與觸控拖曳；拖曳點超出小地圖邊框時會夾在地圖邊緣，並持續更新鏡頭中心。
- 點擊跳轉保留原行為；拖曳手勢不會落到戰場選取或一般鏡頭平移。開發階段尚未執行測試、建置或畫面驗證。

## v1.187 隊伍標記避開大型單位本體（2026-12-23）

- 單位的編號／形狀標記移至生命條右側，並按單位尺寸調整標記大小，減少遮住 B-2、巨神兵與其他單位圖像。
- 本階段未執行畫面驗證。

## v1.186 權威多人重播命令紀錄設容量上限（2026-12-23）

- 重播命令日誌上限設為 512 KiB，為初始 checkpoint 與 JSON 封裝預留空間，降低多人重播回應逼近權威 WebSocket 1 MiB 緩衝門檻的風險；達上限時清除該局日誌並停止收錄，避免長局或高頻命令令權威伺服器持續累積記憶體。下載時會回覆明確原因，且不輸出缺少命令的錯誤重播。
- 本階段未執行多人測試、重播或建置。

## v1.185 權威多人戰局可匯出重播（2026-12-23）

- 權威 Node 與 Worker 房間現在保留開戰後的玩家命令紀錄，房間席位可從戰場選單下載含初始 checkpoint、命令序列及匯出當下狀態 hash 的多人重播檔；戰局進行中匯出會形成截至當下的重播。
- 本階段未執行重播、多人測試、建置或 UI 驗證。

## v1.184 多人隊伍以編號與形狀輔助辨認（2026-12-23）

- 單位、建築標籤與主城名稱牌新增隊伍編號和幾何標記；小地圖依隊伍顯示相同形狀，並維持盟友／敵軍明暗區別。不同席位即使選用相同勢力，也可由隊伍編號與形狀辨認，不必只靠顏色。
- 本階段未執行測試、建置或畫面驗證。

## v1.183 權威多人建造拒絕回傳具體條件（2026-12-23）

- Node 與 Worker 權威房在建造失敗時回傳模擬器的具體原因，涵蓋資源缺額、地形／領土位置、工人與特殊建築條件；避免群島建港等操作只顯示通用錯誤。
- 本階段未執行測試、建置或 UI 驗證。

## v1.182 群島建築卡顯示木材短缺與補給率（2026-12-23）

- 建築卡依目前庫存列出逐項資源缺額；群島木材不足時同時顯示目前市場應急匯率，涵蓋港口等需木材的建築前置成本。
- 本階段未執行測試、建置或 UI 驗證。

## v1.181 權威多人訓練拒絕回傳實際缺額（2026-12-23）

- 權威 Node 與 Worker 拒絕訓練時改回傳模擬器的具體失敗原因，包括資源缺額、人口、時代與生產設施條件；群島船隻缺木材時能收到與訓練卡一致的短缺說明。
- 本階段未執行多人測試或建置。

## v1.180 群島船隻木材缺額連到市場匯率（2026-12-23）

- 群島船隻訓練卡在材料不足時顯示逐項資源缺額；木材不足時一併列出目前適用的市場換木材匯率，讓玩家可直接找到補給路徑。
- 本階段未執行測試、建置或 UI 驗證。

## v1.179 核警報只派遣可抵達的防空砲車（2026-12-23）

- AI 接獲 B-2 核警報時，防空砲車只會追擊同一陸域內可於倒數時間接近的目標；若 B-2 已在武器射程內，仍可隔水攔截，避免跨海派兵造成無效追擊。
- 截擊機維持空中攔截規則。本階段未執行核戰測試或平衡矩陣。

## v1.178 選取單位資訊標示不能對空（2026-12-23）

- 選取拓荒者、步兵或騎兵時，耐久資訊旁會直接標示「不能攻擊空軍」，與訓練卡及命令回覆提示保持一致。
- 本階段未執行測試、建置或 UI 驗證。

## v1.177 訓練卡預先提示短程地面兵不能對空（2026-12-23）

- 拓荒者、步兵及騎兵訓練卡直接說明不能攻擊空軍，並提示使用弓兵或防空部隊，讓兵種限制在生產前可見。
- 本階段未執行測試、建置或 UI 驗證。

## v1.176 點選空軍目標時說明短程地面兵限制（2026-12-23）

- 直接點選敵方空軍時，不能對空的短程地面單位會被略過，並收到明確原因及可用對空兵種提示；同編隊可對空單位仍照常接戰。
- 提示附帶目標隊伍；本機由模擬事件顯示，P2P 與權威多人則附在該玩家的命令回覆，避免其他席位收到無關操作回饋。開發階段未執行測試或建置。

## v1.175 應急木材採購接入未研發群島 AI（2026-12-23）

- 群島未研發區域貿易時，AI 可用保留後的金屬支付 240 換取 120 木材；研發後標準匯率為 160 換 100。
- 玩家與 AI 共用相同交易前置條件與模擬器交易／replay 路徑；木材自然回補與枯竭節點續採維持既有機制。本階段未執行經濟平衡驗證。

## v1.174 群島早期加入應急木材採購（2026-12-23）

- 群島玩家不必先研發區域貿易，即可支付 240 金屬換 120 木材；完成區域貿易後採用 160 金屬換 100 木材的標準價格。
- AI 群島經濟也可在保留升級／發展金屬預算後應急採購；市場卡明列付款與取得數量。本階段未執行測試或經濟平衡驗證。

## v1.173 市場新增金屬換木材補船資源（2026-12-23）

- 研發區域貿易後可支付 160 金屬換 100 木材，補足木材短缺時的船隻／建築材料；市場、木材提示、單機、P2P、多人權威與 replay 均接入新交易。
- AI 在木材低於船隊與拓展預留、且扣除交易後仍保有金屬發展預算時，自動以金屬補充木材。本階段未執行測試、建置或經濟平衡驗證。

## v1.172 修正取消操作卡的即時進度刷新（2026-12-23）

- 取消研究、核彈製造、B-2 補彈及訓練時，卡片現在以對應佇列狀態更新倒數、進度條、ARIA 進度與標籤；完成或中斷後將卡片停用並顯示終態。
- 修正只更新一般研發／訓練卡而漏掉取消卡的刷新路徑；本階段未執行測試、建置或瀏覽器驗證。

## v1.171 取消操作卡片持續同步進度（2026-12-23）

- 研究、核彈製造、B-2 補彈及訓練取消卡片接入持續進度刷新；研究設施遺失時顯示暫停，項目完成或中斷時停用過期取消按鈕。
- 更新進度文字、進度條與無障礙讀值；本階段未執行測試、建置或瀏覽器驗證。

## v1.170 核電廠完工後才觸發摧毀核爆（2026-12-23）

- 核電廠只有在完工後被摧毀才引發核爆；施工中的建築被摧毀不觸發核事故。
- 爆炸觸發條件已收窄至完成狀態；本階段未執行測試或建置。

## v1.169 訓練取消與生產建築摧毀退款（2026-12-23）

- 選取生產建築時可取消佇列中的訓練項目；依剩餘訓練時間返還未完成材料的 75%。取消或摧毀機場時，B-2 預留核彈返還庫存。
- 建築生命值歸零後立即停止訓練，避免已摧毀建築仍完成出兵；佇列取消接入單機、P2P／權威多人與 replay。本階段未執行測試、建置或瀏覽器驗證。

## v1.168 研究設施遭摧毀時暫停並可取消研發（2026-12-23）

- 研究所需的完工設施失去後，研究進度停止；研究頁顯示設施缺失與目前進度，並可取消研發，按未完成比例返還材料的 75%。
- 取消研究接入單機、P2P／權威多人命令及 replay；本階段未執行測試、建置或瀏覽器驗證。

## v1.167 B-2 返航補彈加入計時與中斷處理（2026-12-23）

- B-2 回到完工機場後預留一枚核彈並進行 12 秒補彈；選取該機可看到進度與取消按鈕，取消會返還預留彈藥。
- 補彈期間若離開機場服務範圍會暫停並返航；己方完工機場全數失去時中斷補彈並返還核彈。狀態接入 checkpoint、P2P／權威命令與 replay。
- 程式與介面已接線；依開發階段安排，本切片未執行測試、建置或瀏覽器驗證。

## v1.166 核警報可一鍵定位爆心（2026-12-23）

- 持續核警報橫幅新增「定位」按鈕；點擊後鏡頭移至最近一架來襲 B-2 的預定爆心，受攻擊方可直接檢視落點與部署防空。
- 警報定位操作已接線；本階段未執行觸控或瀏覽器驗證。

## v1.165 本機核警報依同盟關係播放（2026-12-23）

- P2P 模擬房主端核警報音效與 toast 套用同一同盟篩選；本機受攻擊隊伍或盟友才播放／顯示，避免把其他戰線的警報當成本方威脅。
- 本機警報受眾篩選已對齊遠端客戶端；本階段未執行多人或音訊驗證。

## v1.164 巨神兵四向動畫跟隨模擬朝向（2026-12-23）

- 渲染器先前只為陸軍初始化一次方向，巨神兵後續移動雖更新模擬 `heading`，四向圖集仍固定使用舊方向；現在陸軍畫面方向每幀讀取最新模擬朝向，讓巨神兵動畫方向隨移動更新。
- 巨神兵方向格接線已修改；本階段未執行動畫或瀏覽器驗證。

## v1.163 核警報音效送達受攻擊方與盟友（2026-12-23）

- 核彈警報加入 P2P 與多人權威房戰鬥事件轉送，播放三聲明確警示音；未遭攻擊的隊伍不播放此警報音效。
- 核警報音效轉送已接線；本階段未執行多人或音訊驗證。

## v1.162 核彈來襲顯示持續倒數警報（2026-12-23）

- B-2 開始十秒投彈倒數時，遭攻擊隊伍及盟友即使尚未看見 B-2，也會收到可持續更新的核警報橫幅，顯示剩餘秒數與落點座標；倒數結束或被攔截後自動隱藏。
- 核警報目標隊伍隨 B-2 倒數狀態同步，迷霧快照只向遭攻擊方及其盟友揭露該架來襲 B-2；本階段未執行多人同步或瀏覽器驗證。

## v1.161 核彈取消提示退款比例並鎖定戰局結束後操作（2026-12-23）

- 製造進度按鈕明確提示取消時返還未完成材料的 75%；戰局結束後拒絕核彈取消命令，避免終局 checkpoint 再被退款操作改動。
- 取消提示與終局狀態防護已更新；本階段未執行測試或多人驗證。

## v1.160 核彈取消接通 P2P 房客命令（2026-12-23）

- P2P 房客送出的核彈取消命令由房主驗證並套用，沿用單機退款與回放事件；先前的取消入口已接通本機及多人權威服務。
- P2P 命令路徑已補上；本階段未執行多人或重播驗證。

## v1.159 核彈製造中斷返還未完成材料（2026-12-23）

- 製造期間機場被摧毀時，核彈佇列自動中斷並按剩餘工時返還未完成材料的 75%；手動取消與機場摧毀共用同一退款計算。
- 機場摧毀中斷流程已接線；本階段未執行核彈製造或戰鬥驗證。

## v1.158 核彈製造可取消並返還未完成材料（2026-12-23）

- 核彈製造進行中可從訓練面板取消；依剩餘工時比例返還未完成部分材料的 75%，完成後即不可取消。取消命令接通單機、多人權威房與重播。
- 核彈製造取消流程已實作；本階段未執行測試、build 或多人驗證。

## v1.157 海空單位畫面朝向與位置同步插值（2026-12-23）

- 海空單位的畫面位置原本會平滑插值，但朝向直接採用最新模擬刻值，轉彎期間可能先轉過頭再沿舊位置插值滑動。現在朝向沿最短角度路徑插值，並與位置共用同一段更新時間；瞬移仍同步校正朝向。
- 這是針對海空單位「旋轉後平行滑行」回報的畫面更新修正；本階段未執行測試、build 或瀏覽器驗證。

## v1.156 觸控選取範圍隨鏡頭縮放（2026-12-23）

- 觸控單點與同兵種全選的命中範圍改為依鏡頭縮放換算世界單位，並保留至少 18 畫素的手指操作範圍；巨神兵使用 52 單位，一般單位使用原本 24 單位選取範圍。
- 空軍移動程式已確認不受建築碰撞阻擋，沿目標方向飛行並依轉彎半徑轉向；地面步兵／騎兵不能攻擊空軍，防空砲車與專門防空單位仍可攻擊；核焦土仍是全域禁飛區。
- 開發階段暫不執行測試、build 或瀏覽器驗證。

## v1.155 巨神兵大型選取命中範圍（2026-12-23）

- 一般單位沿用原選取半徑；巨神兵單點選取與同兵種全選使用 52 單位範圍，觸控的首次點選與雙擊判定同步擴大，讓大型機體不必點中中心才可操作。
- 依使用者要求，開發階段先完成實作與文件；暫不執行測試、build 或瀏覽器驗證。

## v1.154 巨神兵使用大型單位碰撞範圍（2026-12-23）

- 巨神兵以 40 單位自身碰撞半徑參與部隊避讓和建築淨距；一般單位維持 15 單位半徑，減少巨神兵穿過密集部隊或貼穿建築的情況。
- 巨神兵移動避障已修改；尚未執行碰撞或尋路回歸。

## v1.153 B-2 投彈倒數進度條（2026-12-23）

- B-2 處於十秒投彈倒數時，選取面板增加獨立進度條，以填充程度呈現離核爆時間並提供無障礙進度標籤；狀態文字持續顯示剩餘秒數。
- B-2 倒數 UI 已修改；尚未執行核警報或畫面回歸。

## v1.152 B-2 任務狀態顯示實際目標（2026-12-23）

- 選取 B-2 時，狀態欄顯示目標單位／建築名稱或地圖座標、與目標距離、核轟炸射程、核彈裝載狀態及投彈倒數；不再只顯示難辨識的內部目標 ID。
- B-2 任務狀態 UI 已修改；尚未執行核轟炸操作或畫面回歸。

## v1.151 B-2 飛行速度低於一般轟炸機（2026-12-23）

- B-2 飛速由 142 調整為 110，一般轟炸機維持 128；大型高耐久核轟炸機不再比普通轟炸機飛得快。
- B-2 單位速度已修改；尚未執行空戰、航線或核警報回歸。

## v1.150 木材增派遵守核能發展資源優先序（2026-12-23）

- 彈性採木人力以木材、石材、金屬及燃料的相對目標缺口決定優先序；核能發展其他關鍵資源更缺時，船隊木材需求最多只額外改派一人，避免過度擠壓科技與設施資源。
- 核能發展與船隊木材派工優先序已修改；尚未執行資源經濟回歸。

## v1.149 群島木材缺口動態增加採集人力（2026-12-23）

- AI 將船隊預留與當前發展目標的木材成本合併計算缺口，依缺口改派最多兩名彈性工人採木，並優先沿用既有採木者；不再固定只能增加一人。
- 木材缺口人力調度已修改；尚未執行群島資源經濟回歸。

## v1.148 群島目的島只計入本趟運輸工人（2026-12-23）

- 經濟船選擇目的島時只計入船上乘員、待登船者及本趟預定接載工人，不把來源島整組居民當成即將抵達的人力，讓容量評分與實際運輸名單一致。
- 群島目的島負載計算已修改；尚未執行運輸回歸。

## v1.147 群島運輸分散超額採集工人（2026-12-23）

- 群島來源島除缺少目標資源點外，也會依可用同類資源點數量辨識超額採集工人並派船分流；目的島排序會優先選擇同類資源點仍有工人容量的島，船艙只接載本趟指定人員。
- 群島採集負載運輸已修改；尚未執行資源經濟或運輸回歸。

## v1.146 群島 AI 排除焦土資源點（2026-12-23）

- 外島據點需求與運輸來源島缺口排序不再把永久焦土內的資源點視為可採集資源，避免運輸派工誤判焦土島已有資源或資源缺口較低。
- 群島焦土資源可用性判定已修改；尚未執行群島運輸或焦土回歸。

## v1.145 群島 AI 優先完成外島前哨（2026-12-23）

- 外島未完工前哨不再被當成已取得據點；經濟運輸會優先把對應採集工人送往仍在施工的前哨島，讓工人到島後能續派施工並恢復採集。
- 外島前哨需求判定與運輸目的地排序已修改；尚未執行群島施工或運輸回歸。

## v1.144 AI 先續建未完工建築再分配經濟與運輸（2026-12-23）

- AI 回合開始先為己方存活未完工建築補派可用施工工人，再計算採集與群島運輸；核電廠、機甲工坊及前哨優先取得同島施工人力，減少建築在工人被外派後停工。
- 未完工建築續派順序已前移；尚未執行建築施工、群島或核能對局回歸。

## v1.143 AI 補派未完工建築施工人員（2026-12-23）

- AI 發現己方同類建築仍在施工時，會按該建築現有施工人數上限補派可用工人；施工中的建築不重付費用，避免工人陣亡或離開後核能設施與群島前哨永久停工。
- AI 未完工建築續派已修改；尚未執行建築施工、群島或核能對局回歸。

## v1.142 群島運輸優先處理採集缺口較大的來源島（2026-12-23）

- 經濟運輸來源島按當地工人缺少目標資源的數量排序；缺口相同才以船隻距離決勝，避免最近島的小缺口長期壓過較大的資源人力缺口。
- AI 群島來源排序已修改；尚未執行群島對局、測試或建置。

## v1.141 玩家視角 checkpoint 不暴露敵方 AI 採集目標（2026-12-23）

- 完整 checkpoint 保留 AI 工人採集目標供權威模擬與存檔使用；每隊玩家視角 checkpoint 會移除非同盟單位的內部目標，避免看到敵人時連其資源派工意圖也一併公開。
- 霧區快照資料裁切已修改；尚未執行迷霧、checkpoint 或多人驗證。

## v1.140 群島運輸保留資源目標與待登船座位（2026-12-23）

- AI 工人的採集目標寫入單位 checkpoint 狀態；已登船與正在登船的工人仍按原目標選擇外島，不再遺失目標後退回預設食物偏好。
- 群島經濟運輸同時計算已上船及正在登船人數，僅指派剩餘座位，並等既有乘員上船後再啟程，避免多輪 AI 決策超額派員。
- AI 工人目標欄位為可選 checkpoint 欄位，舊狀態缺少時仍按預設值處理；此階段尚未執行存檔、群島對局、測試或建置。

## v1.139 群島攻城運輸預留正在登船的座位（2026-12-23）

- AI 攻城運輸把已指定前往船隻但尚未登船的單位計入容量，後續派員只補足剩餘座位；船隻等候既有乘員完成登船，不再反覆超額指派。
- 攻城船容量預留已修改；尚未執行群島戰局、測試或建置。

## v1.138 攻城乘員登船時清除舊戰鬥命令（2026-12-23）

- 群島攻城運輸接收乘員時會清除舊的巡邏、警戒、攻擊移動及拆除目標狀態，並將戰鬥行為切至攻擊；避免卸船後回到過期命令或繼續離開攻城部隊。
- AI 攻城登船狀態轉換已修改；尚未執行群島戰局、測試或建置。

## v1.137 群島攻城運輸保留既有派工單位（2026-12-23）

- AI 選擇群島攻城乘員時排除已指定登船、已在運輸船上、防空洞內及正在施工的單位，避免攻城運輸改寫既有登船任務或抽走施工人員。
- 攻城運輸乘員候選條件已修改；尚未執行群島戰局、測試或建置。

## v1.136 AI 採集與建築派工保留防空洞工人（2026-12-23）

- AI 採集與建築候選工人均排除已進入防空洞的單位，避免採集角色誤計或建築施工搶走防核躲藏人員。
- AI 工人狀態篩選已補上 shelter 狀態；尚未執行測試、建置或防空洞對局。

## v1.135 AI 建築派工保留登船工人（2026-12-23）

- AI 建築施工只挑選未施工、未搭船、未登船且未擔任醫護的存活工人；正前往運輸船的工人不再被新建築任務抽走，避免清除登船目標並中斷群島資源運輸。
- AI 建築候選工人條件已修改；尚未執行群島對局、測試或建置。

## v1.134 群島採集派工排除非可用工人（2026-12-23）

- AI 資源分工只統計存活、未施工、未登船、未搭船且未擔任醫護的工人；施工與運輸中的單位不再占用採集角色，避免可用採集者數被高估。
- AI 採集人力候選條件已收斂；尚未執行群島對局、測試或建置。

## v1.133 群島運輸目的島避免資源採集過度集中（2026-12-23）

- AI 選外島資源目的地時，會同時計算島上已有同類採集者與本次將運送的人數；同樣可供應目標資源的島嶼中，優先選擇採集負載較低者，降低工人重複擠到同一資源點的機率。
- 群島目的地負載已接入派工排序；尚未執行群島對局、測試或建置。

## v1.132 群島 AI 工人分散採集同類資源點（2026-12-23）

- AI 會把同一陸區內已有採集者數納入資源點選擇成本；當多名工人擠在單一木材點、附近另一木材點仍有庫存時，會分流到較少人採集的節點，避免閒置庫存與船隊木材供應停滯。
- AI 採集節點派工已加入人數成本；尚未執行群島對局、測試或建置。

## v1.131 船機渲染朝向直接跟隨模擬航向（2026-12-23）

- 海空單位視覺朝向改以模擬器逐步轉向後的 `heading` 為唯一來源，不再由插值座標差另算朝向；船機旋轉和實際前進方向共用同一航向，避免座標校正或平滑插值造成側滑觀感。
- 渲染航向接線已修改；尚未執行測試、建置或瀏覽器檢查。

## v1.130 船機大幅位置校正不再扭轉視覺航向（2026-12-23）

- 船與飛機遇到超過 260 單位的大幅同步／狀態位置校正時，視覺航向改採模擬航向，不把校正距離誤判成實際移動方向；一般逐幀移動仍按畫面位移更新朝向，停住時保留上次航向。
- 渲染器插值航向已修改；本階段尚未執行測試、建置或瀏覽器檢查。

## v1.121 焦土內資源與廢墟不再顯示為可用（2026-12-23）

- 渲染與懸停提示會隱藏永久焦土中的資源、枯竭樹木及廢墟回收材料，避免被封鎖節點覆蓋在焦土層上方後仍看似可採集或回收。
- 模擬器提供共用焦土查詢供渲染使用；尚未執行測試、建置或瀏覽器檢查。

## v1.122 群島每座島增加木材採集點（2026-12-23）

- 群島地圖每座島新增第二處木材資源點，與原木材點分開配置；增加可並行採集的庫存與自然回補容量，減少多名工人採木時長期缺木、船隊建造停擺的情況。
- 地圖資源配置已修改；尚未執行測試、建置或地圖檢查。

## v1.123 核能 AI 延後主城總攻以完成戰略目標（2026-12-23）

- 核能規則開啟且 AI 尚未完成第五時代、核能設施、巨神兵與首架 B-2 戰略目標時，主城總攻門檻延後 600 秒，讓 AI 有更長發展窗口；核能目標完成後仍回到各難度原有總攻時間。
- AI 主攻時程已修改；尚未執行核能進程矩陣、測試或建置。

## v1.124 群島木材回補跟上工人採集（2026-12-23）

- 群島自然木材回補由每點每秒 18 提高為 24；配合每座島兩處木材點，降低單工人持續採伐超過自然回補速度造成的長期枯竭。
- 共用地圖資源回補設定已修改；尚未執行採集經濟測試、建置或地圖檢查。

## v1.125 已裝彈 B-2 完成 AI 首架核轟炸機目標（2026-12-23）

- AI 核能目標判定會把現役或生產佇列中已裝載核彈的 B-2 視為已具備首架核轟炸機，不再因核彈已從庫存扣除而錯誤保留再次製造核彈的預算。
- 核能 AI 目標狀態已修改；尚未執行核能進程矩陣、測試或建置。

## v1.126 船機轉彎接近航點時避免滑過（2026-12-23）

- 移動步長會按目前航向計算與目標到達半徑的交點；船機轉彎接近目的地時不再僅依直線距離決定步長，減少跨過航點後持續繞轉或滑行的情況。
- 模擬移動末端步長已修改；尚未執行船機轉向回歸或瀏覽器檢查。

## v1.127 A* 航點直線視距收斂（2026-12-23）

- 陸海 A* 格點路徑會在有限視距內略過可直達的中間航點；每段仍逐點檢查地形、建築與永久焦土，減少不必要的連續折線轉向。飛機一般不因建築尋路，仍可直線越障。
- 路徑航點生成已修改；尚未執行障礙繞行、船機畫面或效能驗證。

## v1.129 同盟 AI 協助攔截核彈來襲（2026-12-23）

- AI 核警報兵力分配改按聯盟判斷敵方 B-2；所有同盟 AI 都會提供防空力量，並共用每架 B-2 最多六架截擊機的編組上限，不會把盟友正在投彈的 B-2 納入敵機佇列。
- 核警報威脅篩選與同盟防守派兵已修改；尚未執行組隊核警報或多人回歸。

## v1.114 群島採集前同島倉庫提示（2026-12-23）

- 已指定外島資源的拓荒者若所在目標島沒有完工主城／前哨，選取資訊會在採集或載貨期間提醒該島無法交貨；無須等到裝滿才顯示存放問題。
- HUD 條件已修改；尚未執行瀏覽器檢查、測試或建置。

## v1.115 群島 AI 前哨成本門檻（2026-12-23）

- 群島 AI 只有在目前資源足以支付前哨成本，或目的島已有本方前哨時，才會啟動拓島運輸；若載工船航途中失去支付條件，會先返航，避免工人被送到沒有同島倉庫且無法開工的島上。
- 模擬器拓島派工與運輸流程已修改；尚未執行測試、建置或群島 AI 對局。

## v1.116 群島前哨共用 AI 預算保留判定（2026-12-23）

- 拓島派工現在沿用 AI 實際建造前哨的同一預算判定；前哨費用若會動用下一時代或核能目標保留資源，AI 會先留在本島，不派工到無法開工的島。
- AI 建築預算計算已抽成共用判定並套用拓島運輸；尚未執行測試、建置或群島 AI 對局。

## v1.117 群島無法立前哨時撤回工人（2026-12-23）

- 已在外島且尚無前哨的 AI 工人會先用共用預算判定嘗試建設；若預算不足或找不到可施工位置，經濟運輸船會接回最多一船工人，載貨後依可支付條件返航或改派。
- 外島前哨判定與撤回派工已修改；尚未執行測試、建置或群島 AI 對局。

## v1.118 核爆焦土阻擋海空並觸發繞行（2026-12-23）

- 永久焦土已納入陸、海、空共同地形阻擋；直線航跡或既有路徑碰到焦土時會重新尋路，無有效路徑時停在原地，避免船機穿越禁區。
- 模擬移動與尋路判定已修改；尚未執行測試、建置或焦土多領域路徑案例。

## v1.119 焦土互動阻擋與資源派工排除（2026-12-23）

- 焦土內不接受部隊移動／集結命令，也不允許運輸船卸客；卸客隊形會搜尋附近安全落點。施工工作點與 AI 採集、礦坑／石礦選址會排除焦土內節點，避免部隊或工人被派往不可進入區域。
- 共用焦土查詢已套用命令、卸船、施工與資源選址；尚未執行測試、建置或焦土交互案例。

## v1.120 焦土附近安全生成單位（2026-12-23）

- 訓練與其他生成流程若出生偏移落在焦土，單位會改在最近符合其陸／海／空地形要求的安全位置生成；找不到近點時再掃描地圖可用位置。
- 單位生成已接入焦土與地形判定；尚未執行測試、建置或生成位置案例。

## v1.113 AI 群島前哨經濟拓展（2026-12-23）

- 群島 AI 不再只在本島缺少某類資源時才派經濟運輸船；達到拓展時程且尚無外島前哨時，會從主島運送工人建立第一座前哨。若工人已在外島但前哨尚未完成，AI 會先嘗試就地施工，不重複運送更多工人。
- AI 派工與前哨施工流程已修改；尚未執行測試、建置或群島 AI 對局。

## v1.112 群島資源同島交貨（2026-12-23）

- 群島工人只會把資源送往同島已完工主城／前哨，避免陸上工人被派往隔海倉庫；若工人帶貨且所在島尚無可用倉庫，選取資訊會提示需要同島主城或前哨。
- 模擬器交貨選擇與 HUD 提示已修改；尚未執行測試、建置或群島操作案例。

## v1.111 AI 採集枯竭節點切換（2026-12-23）

- AI 工人守候的自然回補節點歸零時，會先尋找同一島／陸區仍有庫存的同類資源；有可採節點就改派，沒有才留守等候回補。
- 模擬器派工已修改；尚未執行測試、建置或 AI 對局案例。

## v1.110 共用自然資源回補設定（2026-12-23）

- 地圖自然資源回補速度集中於模擬器共用設定；自然節點更新與資源 HUD 從同一設定讀取，避免採集經濟和提示數值分岔。新增地圖資源種類的回補設定也會直接套用到模擬更新。
- 模擬器與 HUD 已修改；尚未執行測試、建置或遊戲驗證。

## v1.109 再生資源低庫存枯竭外觀（2026-12-23）

- 自然回補節點低於 1 單位時維持枯竭外觀與回補標記，避免資源剛回補出小數量時立即恢復完整樹木／資源圖示，但庫存仍顯示為零。
- 渲染判定已修改；尚未執行瀏覽器檢查、測試或建置。

## v1.108 枯竭木材樹樁顯示修正（2026-12-23）

- 木材節點庫存歸零時現在會進入枯竭顯示分支，改畫樹樁並顯示自然回補符號；原本排除木材的條件令樹樁分支無法執行。
- 渲染判定已修改；尚未執行瀏覽器檢查、測試或建置。

## v1.107 枯竭再生節點地圖標記（2026-12-23）

- 已枯竭但具有自然回補率的地圖資源點會顯示回補符號；玩家可在地圖上辨認可恢復資源，並以懸停提示查看回補速度。
- 渲染與提示已修改；尚未執行瀏覽器檢查、測試或建置。

## v1.106 地圖資源點庫存與回補提示（2026-12-23）

- 滑鼠移到可見資源點時，提示資源名稱與目前庫存；具自然回補率的資源點也顯示枯竭後每秒回補量，便於辨認可再生資源與採集餘量。
- 渲染提示已修改；尚未執行瀏覽器檢查、測試或建置。

## v1.105 群島自然回補島嶼拓展判定（2026-12-23）

- AI 判斷是否值得保留群島前哨／運輸預算時，會把已耗盡但仍自然回補的資源節點視為可拓展資源，不會因節點暫時歸零而放棄該島。
- 模擬器判定已修改；尚未執行測試、建置或群島戰局案例。

## v1.104 群島運輸資源目標對位（2026-12-23）

- AI 群島運輸船選擇登陸島嶼時，會優先考慮乘客各自需要的資源；目的地搜尋也會把已耗盡但持續自然回補的節點列入，避免把工人送到只有其他資源或暫時枯竭資源的島。
- AI 派工程式與工程紀錄已修改；尚未執行測試、建置或戰局案例。

## v1.103 全地圖自然回補提示（2026-12-23）

- 資源列會依地圖顯示自然節點的實際回補量：群島五種資源沿用各自速率，海峽與大陸顯示木材 2.5、能源 1.5／秒。滑鼠提示與無障礙標籤共用相同數值，避免玩家只在群島看得到回補資訊。
- HUD 已修改；未執行測試、建置或遊戲驗證。

## v1.102 全地圖自然燃料續供（2026-12-23）

- 海峽、大陸及多席本地資源區的自然燃料節點現在每秒回補 1.5；群島沿用既有速率。核能時代升級、核電與核武鏈不再只靠有限初始燃料庫存，燃料卡提示同步說明回補方式。
- 模擬器與提示已修改；尚未執行資源經濟或核能進程案例。

## v1.101 自然再生節點採集一致性（2026-12-23）

- 手動採集與 AI 現在依節點正再生速率辨識自然資源，不限群島；已枯竭但會回補的自然樹木也可指定並等待續採。建築附屬輸出節點不當作自然節點處理。
- 模擬器與說明已修改；尚未執行測試、存檔或不同地圖採集案例。

## v1.100 再生節點容量與速率限制（2026-12-23）

- checkpoint 只接受正數容量與正的有限再生速率；沒有 `regrowthRate` 的舊節點仍可正常載入。自然再生判定也要求速率大於零，避免零速率節點讓採集者無限等待。
- 模擬器與存檔檢查已修改；尚未執行存檔回歸或整合驗證。

## v1.99 現行待辦範圍整理（2026-12-23）

- 現行待辦聚焦程式、工程文件、自動化案例、裝置版面與部署工作；舊日期段落保留為當時狀態紀錄，不當作目前待辦。多人房間、訊息與座位等仍是產品功能描述。
- 清理已完成，未改變遊戲功能；未執行測試或建置。

## v1.98 群島資源 HUD 輔助科技術語意（2026-12-23）

- 每張資源卡使用具名群組角色，將資源名稱、目前庫存與群島自然回補速率作為同一段可讀資訊。
- 介面已修改，尚未執行瀏覽器或輔助科技檢查。

## v1.97 群島資源再生 HUD 提示（2026-12-23）

- 群島地圖資源列為五種自然資源加上再生標記；滑鼠提示與無障礙標籤顯示各資源每秒回補量。觸控介面也可直接看出自然節點會回補。
- 介面與說明已修改，尚未執行瀏覽器檢查、測試或建置。

## v1.96 群島枯竭資源手動續採（2026-12-23）

- 手動點選群島已枯竭但有自然再生率的資源節點，仍會指定拓荒者採集；拓荒者前往節點後會等候資源回補。AI 採集與島間運輸共用自然再生節點判定，不會只在木材節點等待。
- checkpoint 保留舊節點相容並拒絕非法再生速率；程式與開發紀錄已修改，尚未執行測試或 UI 驗證。

## v1.95 資源節點再生速率存檔檢查（2026-12-23）

- checkpoint 讀取會拒絕負數或非有限值的節點再生速率，避免壞存檔把自然資源更新帶成負值或非數字；未帶再生速率的舊節點仍相容。
- 程式與開發紀錄已修改；本輪未執行測試、建置或存檔回歸。

## v1.94 群島自然資源枯竭後續採（2026-12-23）

- AI 在群島上會把所有自然再生資源節點都視為可持續採集目標。節點暫時歸零時，採集者留在原節點等待食物、木材、石材、金屬或燃料回補；運輸調度不會再把這類工人誤判成島上缺資源而搬走。
- 程式與開發紀錄已修改；本輪未執行測試、建置或群島經濟情境。

## v1.93 核能升級目標交易門檻（2026-12-23）

- 核能規則開啟且 AI 尚在新能源時代時，燃料／金屬交易門檻現在參照第五時代升級成本；進入核能時代後則參照下一項核能科技、建築或軍備目標。避免庫存已足夠高於一般固定門檻，卻仍不足支付目標成本時停止交易補資源。
- 程式與開發紀錄已修改；本輪未執行測試、建置或進程矩陣。

## v1.92 核能木材／石材短缺分工（2026-12-23）

- 新能源升級或核能目標同時短缺木材、石材時，六名工人的彈性採集者現在比較兩種資源相對於目標成本的短缺比例，再採集缺口較大的資源；群島運輸調度沿用相同的逐工人採集目標。群島木材節點歸零時，採木工人留在自然再生節點等待回補，不會改採其他資源或被運走。
- 程式與開發紀錄已修改；本輪未執行測試、建置或進程矩陣。

## v1.91 B-2 任務操作提示（2026-12-23）

- B-2 選取資訊會依裝彈、投彈倒數、剩餘核彈庫存及製造佇列顯示下一步；玩家說明同步描述裝彈後右鍵指定目標、返航與有庫存時再裝彈的流程。
- 程式與說明已修改；本輪尚未進行 UI 驗證、測試或建置。

## v1.90 核彈製造入口前移到科技解鎖（2026-12-23）

- 研究完成「戰略核武」後即顯示核彈製造卡；若機場不存在或尚未完工，卡片會鎖定並說明需要建造／完成機場。已有機場時沿用庫存、佇列和資源條件回饋。
- 讓核能生產鏈的下一步及阻擋條件在科技解鎖後可見。本輪只改介面入口與開發紀錄，未跑測試、建置或瀏覽器驗證。

## v1.89 核能目標缺礦源時提前建設（2026-12-23）

- AI 在核能目標仍短缺金屬／石材，且尚無對應採集設施時，會依目標成本與礦坑／石礦建造費用提前判斷是否建設；沿用既有資源節點選址、施工和核能預算優先規則。
- 即使庫存尚高於舊有的固定觸發值，也能在不足以支付目標配方時提前補礦源。程式修改尚未通過進程矩陣、測試或建置。

## v1.88 群島五類資源回補（2026-12-23）

- 群島自然資源枯竭後的再生率調整為食物 6、木材 18、石材 2、金屬 2、燃料 1.5／秒；每島既有節點容量不變。建築產生的農田、礦坑、石礦輸出節點維持各自速率，不套用群島自然再生。
- 這會縮短耗盡後補回基本建設與船艦材料的等待時間。本輪尚未執行資源經濟驗證、測試或建置。

## v1.87 核能目標預算優先權（2026-12-23）

- 核能研究、核電廠／機甲工坊建造及核能資源設施優先執行時，不再因預留群島前哨或新增運兵船費用而被擋下；非核能支出仍保留船運／拓荒預算，一旦核能目標前進，預留會按新目標重新計算。
- 此修正針對核能鏈與群島擴張互相占用預算的程式路徑；尚未執行進程矩陣、測試或建置。

## v1.86 核能科技研究順序對齊目標鏈（2026-12-23）

- AI 核能目標鏈先完成核工程、核電廠、巨神兵工程、機甲工坊與巨神兵，再研究戰略核武。調整 AI 核能科技順序，令研究選擇與 `aiNuclearGoalCost()` 的預算目標一致，避免戰略核武先花用巨神兵工程預算。
- 這是程式碼路徑檢視後的修正，尚未跑 AI 進程矩陣或其他測試；實際進程效果待開發收尾驗證。

## v1.85 群島自然木材續採速度（2026-12-23；速率後由 v1.88 擴充）

- 群島自然木材節點再生由每秒 12 提高至 18，超過單一工人每秒 17 的基礎採集速率，使持續派一名工人採木時仍能緩慢回補。每島仍沿用既有資源上限；食物、石材、金屬與燃料再生率不變。
- 港口與一艘初始運輸船合計需 300 木材；此改動提高木材枯竭後持續取得建船材料的速度。本輪尚未執行測試、建置或群島經濟情境驗證。

## v1.84 核能時代升級前採集調度（2026-12-23）

- 核能房規啟用且 AI 進入新能源時代升級窗口後，會依第四時代成本檢查食物、木材、石材與燃料短缺，動態調整一名彈性工人的採集目標；進入核能時代後繼續依核能科技、建築及軍備目標調度。
- 既有 54 局診斷資料顯示，核能規則開啟時海峽與低地 AI 停在新能源時代，群島 AI 雖較常進入核能時代，仍未建核電廠。此修正補上升級前的經濟目標，**尚未執行測試、建置或進程矩陣**；效果需待開發收尾後一併驗證。

## v1.83 交易與核彈製造條件回饋（2026-12-23）

- 市場交易卡依模擬器判定顯示具體鎖定原因，包括戰局已結束、尚未研發區域貿易及支付資源不足；交易失敗提示與多人主機命令回覆使用相同原因。
- 核彈製造卡依模擬器判定顯示具體原因，包括戰略核武科技、核彈佇列、庫存上限、機場狀態及資源不足；單機提示及多人主機回覆共用判定。
- 目前只完成程式與文件修改，本輪不執行測試、建置或遊戲驗證。後續開發項目完成後，再統一安排工程驗證。

## v1.82 升時代與研究失敗原因回饋（2026-12-23）

- 模擬層新增升時代／研發失敗原因，指出缺少資源、時代未解鎖、研究或升級佇列占用、前置建築未建／未完工及已完成科技；本機按鈕與多人房主拒絕回覆使用同一理由。
- 命令卡片會直接顯示無法執行的原因與實際資源缺額，避免只呈現總成本或通用錯誤。UI 與多人行為驗證留待開發收尾集中執行。

## v1.81 核能設施開工後前移資源目標（2026-12-23）

- 核電廠及機甲工坊建造一經付款並進入施工，AI 核能目標即前移到下一科技或軍備，不會把已扣款的建築成本重複保留；遭摧毀或不存在的設施仍回到建造目標。
- 完整驗證留待開發收尾集中執行。

## v1.80 核能研究入列後切換預算目標（2026-12-23）

- AI 核能科技一旦開始研究，下一目標預算立即前移到後續建築或軍備，避免把已付款的研究成本再次當成待籌資源，造成工人錯向與預算保留過頭。
- 回歸案例與完整驗證留待開發收尾集中補做。

## v1.79 群島資源提示與動態船隊經濟（2026-12-23）

- 資源列提示依地圖顯示採集方式；群島上五類自然資源都會緩慢再生，並說明木材回復較快，讓玩家能直接從戰場 HUD 得知資源可續採。
- AI 船隊木材預留按當前時代的目標艦隊計算，已生產／入列單位會抵扣預留；低於預算時增派採木工人，超出一艘運輸船成本後才復位。

## v1.78 核能目標短缺時增派石材採集（2026-12-23）

- 當下一項核能科技、建築或單位所需石材高於現有庫存時，AI 暫將一名金屬採集工人改派石材；採到目標預算後恢復金屬分工，讓核能資源鏈不只依賴固定一名石材工人。
- 回歸案例及整合驗證留待開發收尾集中補做。

## v1.77 群島低木材時動態增派採集工人（2026-12-23）

- AI 木材低於目前時代的港口及目標船隊預算時，暫時把一名金屬採集工人改派採木；船隻已生產或進入佇列後會從預留額扣除，資源超出預算一艘運輸船成本後才恢復原本分工，避免在臨界點反覆換工。
- 回歸案例與整合驗證留待開發收尾集中補做。

## v1.76 核能 AI 交易保留建設預算（2026-12-23）

- AI 以食物換金屬或木材換燃料前，先保留下一時代、核能目標、港口／機場與群島拓荒／運兵所需資源，避免交易拆掉必要研究、設施或船運預算；食物交易後也至少保留 420 食物。
- 核能目標缺食物時，AI 會暫時把額外一名工人改派採集食物；對應回歸案例與整合驗證留待開發收尾集中補做。

## v1.75 群島自然資源與設施輸出分流（2026-12-23）

- 群島自然五資源保留地圖再生率；農田、礦坑、石礦附屬節點只由其來源建築按專屬速率再生，避免同一節點再吃一份群島自然回復。
- 新增固定速率回歸，分別核對農田、礦坑與石礦節點經過一秒模擬的資源增加。此變更尚未納入最後整合驗證。

## v1.74 核能對局總攻與科技進程協調（2026-12-23）

- 核能規則開啟時，AI 若仍缺少核能目標鏈的下一項軍備，就把主城總攻門檻最多延後 300 模擬秒；核電、巨神兵工程、巨神兵、核彈與首架 B-2 準備完成後，立刻回到原本難度總攻時間。未開核能規則不變。
- 核能規則啟用後，新能源時代開始增加燃料採集工人，工人目標由 8 提至 10，支援時代升級、科技、設施與軍備同步發展；戰略設施仍最多由三名同島工人施工。已加入三種難度的延後邊界、核能軍備完成後回復原時程、規則關閉相容及工人／能源分配回歸。完整矩陣與全套建置／測試保留到此輪其他開發收斂後集中執行。
- 開戰入口的核能規則補上 AI 發展期說明，並以 `aria-describedby` 連到核能選項，讓視覺與螢幕閱讀器都能得知總攻最多延後五分鐘。
- 新增 `tests/nuclear-progression-matrix.mjs`，固定產出規則開／關 × 三地圖 × 三勢力 × 三難度，共 54 局的勝負時間、時代、科技、設施、核能單位與核事件資料；矩陣尚未執行。
- 一般勝負條件核能進程矩陣、高傷亡／混編長局、權威 WebSocket 核戰長局、跨網核戰 replay hash 與當前精確 SHA Pages CI 仍待完成。

## v1.73 群島資源續供、飛機越障與對空攻擊規則（2026-12-23）

- 群島五類自然資源枯竭後緩慢再生，木材回復速度提高，減少港口、運輸船與艦艇生產因出生島木材耗盡停擺。核能 AI 維持依階段配置工人、資源交易與優先研究；機甲工坊木材成本下調，令群島一般對局可在正常勝負時間內完成建造。
- 核能 AI 建造核電廠與機甲工坊時，會從同島拓荒者中最多派三人施工，縮短科技解鎖後的完工時間；補上一般勝負條件群島對局的建築進程回歸。
- 飛機沿既定航向飛越建築，不進入地面避障改道；新增穿越建築障礙的直線航跡回歸。
- 工人、步兵與騎兵等短程地面單位不能以手動命令、自動索敵、攻擊移動或投射物命中空中單位；弓兵等遠程單位，以及防空砲車、巨神兵、防禦塔、防空驅逐艦與空軍仍能執行對空攻擊。核爆等範圍傷害維持原規則。
- 程式與回歸案例完成；完整 `npm test` 186/186、production build、`git diff --check` 通過。一般勝負節奏核能進程矩陣與高傷亡／混編長局仍是後續工程項目。

## v1.72 核能長局 AI 進程修正與防線復位（2026-12-23）

- 修正自然 AI 核能目標順序：先完成核工程、核電廠、巨神兵工程、機甲工坊與巨神兵，再推進戰略核武、核彈及 B-2；建造核設施時可使用下一時代預留資源，並在核能目標缺少石材／金屬／燃料時允許對應經濟設施建造。AI 為巨神兵保留人口，核武研究與空軍補員不再互相鎖住預算。
- 修正群島 AI 自然長局核能進程、守點截擊機在轉彎半徑下繞守點不停止的問題；截擊機進入防衛點 80 單位內會停留，受警報時仍可出擊。三地圖自然 AI 長局回歸確認三種核能科技、核電廠、機甲工坊、巨神兵、B-2、核警報／核爆，以及六架截擊機全損後補回並到達守點。
- 一般主城勝負節奏下的 2 規則 × 3 地圖 × 3 勢力 × 3 難度進程矩陣仍待執行；本輪不把 3000 秒高耐久長局外推成一般對局可達。海空單位逐 tick 航向、轉彎半徑與畫面方向連續修正仍有效。
- 本輪三地圖核能長局專項回歸通過；群島一般 AI 對局也能在結束前完成核電廠與機甲工坊。完整 `npm test` 186/186、production build 與 `git diff --check` 通過。尚待：一般勝負條件核能進程矩陣、高傷亡／混編長局、權威 WebSocket 核警報／核爆長局、跨網核戰與 replay hash、當前精確 SHA Pages CI。

## v1.71 核能一般對局可達性與海空航跡收尾（2026-12-23）

- 範圍確認：第五核能時代、巨神兵、B-2（不是 B-52）及其研究、生產、投彈、焦土、AI 與同步主體已存在。單人及建房入口有「核能時代（可選規則，預設關閉）」；未勾選時不會進入第五時代。玩家可在開戰前勾選此規則，房間設定會同步至席位與開戰 checkpoint。
- 一般時長對局的核能可達性仍未證明。兩方 AI 的一般對局約 854–866 模擬秒結束：海峽／大陸停在第三時代，群島到第四時代並開始核工程，但沒有建成核電廠或生產 B-2。這與主城耐久提高至 10 億、跑 3000 秒的自然 AI 測試不同；後者三張地圖均產生核警報與核爆事件，不能代表一般對局節奏。
- 下一步先做預設規則開／關 × 三地圖 × 三勢力 × 三難度的對局進程矩陣，記錄終局時間、到達時代、科技與核能單位／事件；分辨是選項預設與入口提示、經濟／科技鏈，還是主城過早被摧毀造成第五時代不可達。再依結果修正核能可發現性或遊戲進程，並加一般勝負條件下的回歸，避免以無敵主城長局冒充一般可玩性。
- 船機方向跳 90 度後平移的已知原因已處理：各兵種轉彎半徑、逐 tick 航向及沿船首／機首位移均有測試；十種單位 45／90／180 度軌跡測試與九種畫面方向連續 E2E 已通過。後續若再見側滑，先用玩家命令重現並對照世界座標軌跡、Canvas 朝向與素材軸向，不預設已修好其他路徑。
- 目前回歸：完整 `npm test` 183/183、production build、V2 桌面／觸控 E2E、八席 network E2E、核能 P2P sync E2E、權威 WebSocket／WebRTC 8 席 E2E 通過。尚待：一般勝負條件下的核能進程矩陣；高傷亡／混編與超過約 3031 單位攻防；權威 WebSocket 核警報／核爆長局、跨網核戰及 replay hash；當前精確 SHA Pages CI。

## v1.70 核能多波防線與海空轉向驗證（2026-12-23）

- 原始核能需求固定為第五核能時代、巨神兵、B-2 核轟炸機；B-2 不得寫成 B-52。現有科技、核電廠、巨神兵作戰／動畫、B-2 核彈鏈、焦土、AI 和 P2P 事件同步均有程式與回歸覆蓋，這些不是待從零開發的項目。
- 海空移動以逐 tick 航向和各兵種轉彎半徑推進，E2E 取樣檢查畫面方向連續；核警報追擊中的截擊機在核衝擊區維持正常移動和射擊節奏。新增三地圖 × 0／2／4.5 秒波次間隔 × 25／50／100／200／300／400／500／600／700／800／900／1400 部署座標，共 108 組攔截與目標存活案例，最遠 2575 單位；另有三地圖各一組跨圖對角部署，最遠約 3031 單位。對角案例目標存活，但 18 架截擊機全損；另測三地圖 × 2／4.5 秒間隔下首波損失五架後的編隊保留。
- 單純把核警報攔截射程加 40 單位雖減少對角案例傷亡，卻造成 108 組水平矩陣中的 19 組未能攔截；依倒數時間切換射程也無法同時通過水平與對角案例，因此沒有保留射程變更。高傷亡與安全攔截距離仍需重新設計並同時通過兩種矩陣。
- 核能房規在八席權威房 E2E 的 WebSocket 與 WebRTC 傳輸模式均由所有席位收到；`npm run test:authority` 確認八份開戰 checkpoint 都含啟用旗標。這驗證房規與開戰狀態，不等同權威核警報／核爆長局。
- 完整 `npm test` 183/183、production build、V2 桌面／多地圖／觸控 E2E、八席 V2 network E2E、核能 P2P sync E2E、權威 WebSocket／WebRTC 8 席 E2E 通過。
- 尚待：超過約 3031 單位、更多傷亡與防空混編的勝負／建築損害矩陣；權威 WebSocket 核戰長局、跨網核戰及其 replay hash；當前精確 SHA Pages CI。現階段結果不代表全距離飽和攻防已平衡，也不宣稱遊戲整體完成。

## v1.69 海空轉彎半徑與核警報投彈距離（2026-12-23）

- 海空單位原本即使每 tick 限轉角，船舶轉彎半徑仍只有約 29–76 世界單位，飛機約 44–67；部分小於圖像長度，畫面會像急轉後側滑。改成依兵種設定轉彎半徑：船 180–280、偵察機 230、截擊機 75、轟炸機與 B-2 280。B-2 投彈距離由 190 增至 300，令核警報可在目標爆心危險圈外開始。
- 新增十種海空兵種 × 45／90／180 度逐 tick 軌跡測試，量測弧線半徑並確認位移沿機首／船首；瀏覽器 E2E 以 100 毫秒取樣檢查九種船機的畫面朝向連續，沒有瞬間 90 度跳轉。三地圖 × 0／2／4.5 秒、共九組三波核警報案例保留衝擊區減速、把防線部署於外圍 1200 單位內；全圖單波距離攔截另有 30 組測試。
- 完整 `npm test` 180/180、production build、V2 桌面／觸控 E2E、八席 network E2E、核能 P2P sync E2E 及 `git diff --check` 通過。
- 多波情境只證明指定部署；更遠距離在連續核爆衝擊區內、不同傷亡與混編仍待平衡驗證。權威 WebSocket 核戰長局、跨網核戰和當前精確 SHA Pages CI 未完成。

## v1.68 核能多波防線與海空轉向重開（2026-12-23）

- 修正核警報後，AI 截擊機仍被一般舊目標佔用而不接新 B-2 的缺口。新增三地圖三波、間隔兩秒、18 架截擊機實戰回歸；每波各六架，三架 B-2 都被擊落，三個目標存活。完整 `npm test` 179/179、production build、V2 桌面／觸控 E2E、八席 network E2E、核能 P2P sync E2E、權威 WebRTC／WebSocket E2E 及 `git diff --check` 通過。
- 這只證明指定間隔與部署有效；較長間隔、核爆衝擊區重疊、傷亡後防線和高密度來襲的總體結果仍待矩陣驗證。權威 WebSocket／跨網核戰長局和當前精確 SHA Pages CI 也未完成。
- 船機轉向缺陷重開。既有測試覆蓋九種海空單位的一次 90 度改向，但使用者仍回報轉向後側滑；下一輪分別追查模擬位移與航向、渲染插值、圖集／剪影的實際機首軸向，增加 45／90／180 度連續轉向、開闊水域與障礙情境的逐影格檢查，再修正找到的偏差。
- 核能時代主體內容已接入；完成範圍改以攻防可靠度、不同波次與傷亡結果、多人同步和長局行為收尾。項目仍未結案。

## v1.67 核警報傷亡下固定已派編隊（2026-12-23）

- 兩波 B-2 情境發現：第一組六架截擊機傷亡後，第二次警報會再次替舊目標補滿六架，從新警報防線抽走預備兵力。現在每次警報只配置該架新來襲 B-2；已派編隊不會被後續警報重排。新增五架傷亡／第二波測試，確認舊目標剩餘一架保留原任務，第二處六架完整接防。
- 完整 `npm test` 178/178、production build、V2 桌面／多地圖／觸控 E2E、八席 V2 network E2E、核能 P2P sync E2E、權威房 WebRTC／WebSocket 瀏覽器 E2E、`git diff --check` 通過。新增三地圖各三架同時來襲、18 架按六架分組並於倒數內擊落、三處目標存活；海峽兩波傷亡案例中，第一組損失五架後第一目標被核彈命中，第二組六架仍擊落第二架 B-2 並保住目標。這些固定場景覆蓋分派與實際攔截，不代表連續飽和攻防的廣泛勝負平衡。
- 下一段驗證多波來襲、不同初始兵力與替補抵達時間下的全局結果，再查權威 WebSocket 核戰與跨網長局。當前精確 SHA Pages CI 仍無結果。

## v1.66 全圖核能攔截範圍（2026-12-23）

- 六秒警報在 1700 單位外可能來不及攔截，1900 單位需約八秒、2200 單位需約十二秒。現在 B-2 核警報為十秒；截擊機只在追擊正在倒數的裝彈 B-2 時加速 20%，AI 派遣距離估算同步到新警報窗口。
- 三張地圖 × 150 至 2300 單位、共 30 個全圖距離案例，六架截擊機都能擊落 B-2 並保住目標；十二架截擊機另驗證分組攔截兩架同時來襲 B-2。AI 常備編制仍為六架，避免八架配置拖慢群島核能長局。
- 完整 `npm test` 176/176、production build、V2 桌面／多地圖／觸控 E2E、八席 V2 network E2E、核能 P2P sync E2E 及 `git diff --check` 通過。新增全圖距離攔截 replay，確認十秒警報、截擊加速、單次攔截爆炸與終局 hash 一致。連續飽和來襲、傷亡與長局勝負仍待測；本工作樹未提交，當前精確 SHA 的 Pages CI 尚無結果。
- 一般時代固定 AI 矩陣為健國 8/12、國語時小 4/12、國語實幼 5/12、1 場平局，與前一輪 10／2／6 有差異。逐局結果保存為 `docs/balance-matrix-2026-12-23.csv`；因前一輪沒有逐局存檔，先追蹤路徑及兵種決策，暫不調勢力數值。

## v1.65 核警報距離與船機避障轉向（2026-12-23）

- B-2 核警報延長為六秒；AI 仍維持六架常備截擊機，避免八架配置拖慢群島核能長局。三張地圖、150–1200 單位起飛距離都確認六架可在倒數內擊落 B-2；自然 AI 長局能完成核能科技鏈並在防線全損後補回六架。
- 船機避障候選方向現在受每 tick 轉向上限約束；遇上障礙或岸線沒有可行前進方向時，會逐步轉向再繼續走。回歸覆蓋繞建築的船與改向的飛機，檢查實際位移沿船首／機首，不再瞬間轉向後平移。
- 完整 `npm test` 175/175、`npm run build`、V2 桌面／多地圖／觸控 E2E、八席 V2 network E2E 和 B-2／核電廠衝擊區 P2P sync E2E 通過；`git diff --check` 通過。不同障礙密度與長距離核戰仍須更廣驗證；本工作樹尚未提交，當前精確 SHA 的 Pages CI 尚無結果。

## v1.64 Pages E2E 主城拆除拒絕提示（2026-12-23）

- Pages run `50474853951` 對應目前 `HEAD` (`6dc03a3`)；網路 E2E 通過，V2 E2E 在主城拆除拒絕步驟等泛用「操作未完成」提示逾時。模擬器實際送出的明確警告會覆蓋該泛用 toast，測試等錯了文案。
- 單元拒拆警告回歸、完整 `npm test` 173/173、production build、T08 tick 122、Pages 同順序的 V2 network＋desktop E2E，以及 3 分鐘本機 P2P soak（12/12 快照區間、0 次恢復、DataChannel 全程開啟）通過。P2P soak 沒有施加網路延遲／丟包，且工作樹尚未提交；尚無修正後精確 SHA 的 Pages CI 結果。
- 固定 AI 矩陣在工作樹為 10／2／6、`HEAD` 為 11／2／5，18 局只翻轉海峽一局；逐 tick 追蹤在 11 秒看到鏡像工人路徑位置不同，300–600 秒才看到海軍／建築編制差異，尚未證明根因，不依此調勢力數值。

## v1.63 五秒核警報攔截實戰缺口（2026-12-23）

- 深入模擬發現守衛點會清除 AI 已派出的遠距攔截目標；四架截擊機在約 300 單位外也可能來不及於五秒內擊落 B-2。現在已派出的 AI 截擊機／防空車可追擊正在倒數的裝彈 B-2；每架 B-2 的編組提高至六架，核武科技完成後 AI 常備六架截擊機。
- 新增三張地圖五秒實戰攔截回歸，六架守衛截擊機從守區外擊落 B-2；更新雙警報十二架分組、三圖三種警報間隔、27 組 AI 擴編及自然 AI 長局補充部署條件。
- 三張地圖守衛點外五秒擊落回歸、完整 `npm test` 173/173、production build、`git diff --check`、B-2／核電廠衝擊區 P2P sync E2E 及桌面／多地圖／手機／平板 V2 E2E 通過。實測倒數／出發距離和預置兵力仍不是全面核戰平衡；更遠航程、行進受阻、兵力損失、權威 WebSocket 核戰長局與當前 SHA Pages CI 未驗證。

## v1.62 延遲核警報下保留第二處防線（2026-12-23）

- 三圖延遲回歸發現機場與核電廠守點只差約一個截擊機接戰半徑；第一個 B-2 警報兩秒後，第二組會自行追第一架，第二個警報因而缺少預備隊。核電廠守點外移 85 單位，拉開兩組防區。
- 新增海峽／低地／群島 × 0／2／4.5 秒警報間隔，共 9 組情境；驗證第一組保留第一目標，第二組守點待命後攔截第二架，既有防空車保留原有第一目標支援。完整 `npm test` 172/172、production build、`git diff --check` 通過。
- 該矩陣使用固定部署並檢查派令，不代表兩枚核彈都會在所有路程和兵力下被擊落。更多警報間隔、行進受阻、兵力損失、不同 AI 難度與真實戰術的核戰平衡，以及跨網核戰長局、當前 SHA Pages CI 仍待驗證。

## v1.61 權威房主收到開戰快照（2026-12-23）

- 修正開戰 checkpoint 接收條件：P2P 房主仍使用自己已建立的戰局；權威 WebSocket 房主現在會載入伺服器送回的開戰 checkpoint。先前共用接收流程把所有 `host` 都略過，造成權威房主停在等待室，其他玩家已進戰局。
- 修正權威房 E2E 的操作步驟：明確打開加入房間面板並選取兵營，再執行生產指令。8 席 4v4、FFA、房主／訪客斷線重連、私人資源隔離全通過；P2P 多人 E2E 通過。完整 `npm test` 171/171、build、`git diff --check` 通過。
- 本機測試未驗證公開部署、跨 ISP／NAT／TURN 或核戰權威長局；當前 SHA Pages CI 仍無證據，這些項目保留未完成。

## v1.60 AI 對多架 B-2 分組派遣（2026-12-23）

- AI 對每個仍在投彈倒數的 B-2 最多派四架截擊機；已投入的隊伍保留原目標，仍可用的截擊機留待後續警報。防空砲車沿用警報反應，並加入最早有效警報目標的防守。
- 新增兩架 B-2 連續警報／八架截擊機案例，確認每架各有四架攔截；四架防線的既有案例仍全數投入第一個目標。完整 `npm test` 171/171、production build、`git diff --check` 通過。
- 這是兵力分配規則的確定性回歸，不證明實戰擊落率或核戰平衡。仍待覆蓋不同警報間隔、截擊機可達性、損失與防空車混編，以及權威 WebSocket／跨網核戰長局和當前 SHA Pages CI。

## v1.59 核能 AI 預部署與失損後返防（2026-12-23）

- AI 完成「戰略核武」後，四架截擊機分守機場與核電廠，各兩架；核電廠尚未完工時，第二守點暫設於主城。防空守衛不再被一般主城總攻派令抽走；接到 B-2 核警報仍可出動，目標解除後回到守點。
- 三張地圖自然 AI 長局在四架截擊機全損後等待替補完成，確認四架都重新抵達各自守點。當時完整 `npm test` 170/170、`npm run build`、V2 桌機／多地圖／觸控 E2E、B-2／核電廠事故 P2P sync E2E、`git diff --check` 通過。
- AI 逐架分配及多 B-2 飽和攻擊的防守能力、核戰數值平衡、權威 WebSocket／跨網核戰長局與當前 SHA Pages CI 仍待驗證；整體遊戲未結案。

## v1.58 AI 重疊核警報兵力保留（2026-12-23）

- AI 攔截第一架裝彈 B-2 後，如果第二架也發出核警報，原邏輯會讓同一批防空兵力改追新目標。現在已鎖定正在倒數投彈中的敵方 B-2；已被派去攔截者保留原目標，其餘未被占用且在五秒內可抵達的兵力仍可回應新警報。
- 新增兩架 B-2 連續警報回歸，確認兩個警報都送達且已派出的四架截擊機不會離開第一架目標。完整 `npm test` 170/170、build、一般 V2 E2E、核能 P2P sync E2E、`git diff --check` 通過。
- 這只保留既有分派；尚未計算應對每架 B-2 分派多少兵力，也未證明多架飽和攻擊下防守或攻擊公平。AI 預部署與替補返防已在 v1.59 接線；核戰平衡及跨網核戰仍待完成。

## v1.57 海面航點保留與海空轉彎畫面回歸（2026-12-23）

- 使用者回報船機轉向後會側滑。逐步診斷發現海軍命令不論點在海面或陸地，都被改寫成最近海岸點；海面上的轉彎目的地因此縮到岸邊，船隻轉彎過程可能繞圈。現在只有陸地點選才吸附到可航行岸邊；海面航點及海軍集合點保留指定座標。
- 新增六種海軍在群島開闊海面的轉向回歸，逐 tick 驗證實際位移與保存航向一致；瀏覽器 E2E 讓六種船與三種飛機先向東再轉北，檢查世界座標位移及 Canvas 實際船首／機首方向。
- 完整 `npm test` 169/169、`npm run build`、V2 桌機／多地圖／手機／平板 E2E、雙瀏覽器核能 P2P sync E2E 及 `git diff --check` 通過。核能 AI 長局預先部署、多架 B-2 飽和防守、核戰平衡與跨網多人核戰仍未完成。

## v1.56 核能 AI 預備防空編制（2026-12-23）

- 完成「戰略核武」研究後，AI 截擊機目標數由 2 提至 4；更早擴編曾使低地 AI 長局短缺資源、未建出機甲工坊，因此把擴編延至核武科技完成。資源預留使用同一目標。核警報反應矩陣使用四架截擊機；困難 AI 額外派附近防空砲車，81 組全數成功攔截並保住目標。
- 另以 27 組（3 地圖 × 3 AI 勢力 × 3 難度）呼叫實際 AI 決策，確認四架截擊機進入現役／生產佇列統計；逐組模擬四架全損後，AI 會重新排入四架替補。三地圖自然 AI 核能長局也新增四架防線條件。尚未驗證訓練完成時間、巡邏部署或對多架 B-2 的防守平衡。
- 定向測試、三地圖自然 AI 長局及完整 `npm test` 168/168 通過；build 與 `git diff --check` 通過。

## v1.55 AI 核警報防空反應（2026-12-23）

- AI 收到裝彈 B-2 的五秒核警報時，會將預估可於倒數內抵達的附近截擊機及防空砲車改派攻擊 B-2；一般玩家部隊仍保留玩家指令。
- 新增 81 組回歸（3 地圖 × 3×3 攻守勢力 × 3 AI 難度），驗證可用防空單位收到目標指派、B-2 在倒數內於攔截點爆炸、原目標建築存活。完整 `npm test` 167/167 與 build 通過。
- 此為核警報觸發的反應矩陣，尚未驗證 AI 長局是否會自行建置足夠防空兵力、預先部署、選擇不同防空組合或在不利防守局勢下的核戰平衡。

## v1.54 B-2 核爆 replay 矩陣（2026-12-23）

- B-2 近距離核爆 replay 從單一案例擴成 3 地圖 × 3 攻方勢力 × 3 守方勢力 × 2 攻擊席，共 54 局。每局重演玩家指令、核爆恰好一次、永久焦土與暫時衝擊，並逐局驗證最終 replay hash。
- 54 局定向測試與完整 `npm test` 166/166 通過；build、`git diff --check`、P2P 核電廠事故同步 E2E 也通過。v1.55 加入 AI 核警報反應後，完整 `npm test` 已以 167/167 再次通過。

## v1.53 核電廠事故與攔截覆蓋（2026-12-23）

- 以 20 世界單位格距重新掃描三張地圖的可用陸地。半徑 1200 從兩個出生主城計算覆蓋率：海峽兩席各 46.7%、低地各 46.5%、群島 44.3%／43.8%；新增固定回歸要求每圖雙席均介於 40–50%。
- 核電廠被摧毀原本已呼叫共用核爆流程；現在測試明確驗證會建立同位置的 30 秒廣域衝擊並存入 checkpoint。雙瀏覽器 P2P E2E 加入真實模擬傷害觸發核電廠事故，確認訪客收到第二個衝擊區。
- B-2 防空攔截回歸擴成 3 地圖 × 3 攻方勢力 × 3 守方勢力（27 組），驗證四架附近截擊機能在警報窗口擊落裝彈 B-2、守住目標，並在墜機點觸發核爆與廣域衝擊。這是指定兵力的自動化模擬案例，不等同 AI 或真人戰術平衡驗證。
- 定向核能測試、完整 `npm test` 166/166、build、`git diff --check` 與 P2P 核電廠事故同步 E2E 通過。權威 WebSocket 核戰長局、核爆平衡及當前 SHA Pages CI 仍未完成。

## v1.52 核爆廣域短期衝擊（2026-12-23）

- 核爆新增半徑 1200、持續 30 秒的可見衝擊區，按三張地圖先前面積取樣約覆蓋 44–47% 陸地；與半徑 260 的致命傷害及半徑 150 的永久焦土分開。區內移動、攻擊冷卻、採集、施工、訓練、研究、核彈製造及能源產出效率降為 50%。
- 衝擊區納入 checkpoint、replay hash、P2P snapshot／delta，同步用剩餘時間倒數；畫面顯示暫時影響邊界。舊 checkpoint 缺欄位時預設為空，輸入驗證限制數量、座標、半徑及剩餘時間。
- `node --test tests/v2.test.mjs` 122/122、完整 `npm test` 165/165、`npm run build`、`npm run test:v2-p2p-sync-e2e`、`CHROME_PATH='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' npm run test:v2-e2e` 及 `git diff --check` 通過。此切片未完成核爆平衡、核電廠事故的同一廣域衝擊接線或 WebSocket 權威服務測試。

## v1.51 核爆影響面積取樣（2026-12-23）

- 用 20 世界單位格距掃描三張地圖的 `isLandAt` 陸地樣本，從兩席出生主城分別計算半徑覆蓋比例。現行致命傷害半徑 260 覆蓋全圖陸地約 3.9–11.6%；永久焦土半徑 150 約 1.3–3.9%；若短期影響半徑為 520，約 14.2–25%。
- 從出生主城覆蓋全圖一半陸地所需半徑約為海峽／低地 1290、群島 1380–1750。現行核爆沒有此範圍的短期玩法效果，因此「影響半個國家」尚未達成；資料顯示不應把這半幅直接變成傷害或永久封鎖。
- 下一項設計與實作：新增可同步、可存檔／重播的短期衝擊影響，覆蓋接近一半陸地的受影響範圍；致命半徑與永久焦土仍分開計算，並以三張地圖逐格回歸核對可用地與出生點間距。

## v1.50 核能房 P2P 即時焦土同步（2026-12-23）

- 擴充雙瀏覽器 P2P sync E2E：房主在等待室實際開啟核能時代規則後開戰；DEV-only 測試情境讓房主 B-2 進入投彈倒數，由正常模擬 tick 引爆。訪客透過 live checkpoint transfer 收到焦土，並與房主精確比對區域座標／半徑；測試封包同時確認核災資料有經過 P2P snapshot／delta 傳輸。
- `npm run test:v2-p2p-sync-e2e` 通過；`npm run build` 通過。這驗證核能房設定和 P2P live simulation state 的一個端到端場景，未覆蓋權威 WebSocket 服務、跨網長測、多人 replay 或完整反制矩陣。

## v1.49 核爆事件席位 checkpoint 傳輸回歸（2026-12-23）

- 原有 27 組地圖／攻守勢力案例除驗證雙方完整 checkpoint 外，現在也逐席驗證 `checkpointTransfer` 產生的 delta 或 full snapshot 能還原同一筆核爆和永久焦土狀態；補強 authority server 所用傳輸資料層的覆蓋。這不是實際網路長測，也未覆蓋完整核戰 replay。
- 補上席位傳輸回歸，並將核彈製造費用集中為共用常數（不改遊戲數值）；完整 `npm test` 164/164、build、`git diff --check` 及 V2 桌機／多地圖／手機／平板 E2E 通過。核戰多人服務長局、核戰完整 replay、焦土尺度／平衡及當前 SHA Pages CI 仍待完成。

## v1.48 三地圖核能 AI 自然長局打通（2026-12-23）

- 長局診斷證實 AI 會因金屬／燃料交易門檻低於核能鏈成本而停研；核能時代金屬與燃料儲備現依核能建築／科技成本提高。核電廠及機甲工坊原始選址在出生點外側，改為朝基地內側搜尋；核能時代民居預留人口提高至 12，讓 10 人口的巨神兵與 B-2 有生產空間。群島民居搜尋另限制在錨點所在島，避免擴圈跨島派工。
- 新增三張地圖自然經濟長局回歸：各跑 3000 模擬秒，核能房規開啟、原始資源與 AI 經濟、不注入中晚期科技／資源；三圖均完成核工程、巨神兵工程、戰略核武，建成核電廠與機甲工坊並生產巨神兵和 B-2。主城提高耐久只用來隔離殲滅造成的提前結局。
- 驗證：完整 `npm test` 164/164、`npm run build`、`git diff --check`、V2 桌機／多地圖／手機／平板 E2E 通過。
- 核戰多人事件／replay 矩陣、焦土尺度與平衡及當前 SHA Pages CI 仍未完成；整體遊戲維持 active，未提交、未部署。

## v1.47 核能 AI 長局工程路線（2026-12-23）

- 計畫按可交付的程式改動與自動化證據排程，逐項保留工程狀態與剩餘工作。
- 第一階段追通 AI 長局核能鏈：人口與民居擴建、核能科技研究、核電廠施工、巨神兵與 B-2 生產。受控晚期模擬曾到達核能科技、核電廠和 B-2 生產，但原民居搜尋範圍內人口上限會卡住；工作樹已把 AI 民居搜尋由五圈擴至十圈，這項改動尚待回歸驗證。自然長局另曾在金屬耗盡後停滯，需獨立查採礦與資源流，不能以受控注資場景代替。
- 第二階段建立可重跑的核能 AI 長局案例，明確檢查科技前置、建築施工、資源預留、人口、核彈庫存、B-2／巨神兵佇列及完成狀態；修正經案例定位的阻塞後，覆蓋三地圖、三勢力與三種難度。
- 第三階段補核戰反制、焦土跨地圖尺度、多人事件與 checkpoint／replay hash 矩陣；最後才收斂數值並核對當前 SHA 的 CI／發布狀態。
- 計畫維持 active；AI 長局、核戰同步、平衡及 CI 均有未完成條件，不因局部測試或素材接線而宣告完成。

## v1.46 核能 AI 決策矩陣與 B-2 replay hash（2026-12-23）

- 新增核能 AI 決策測試，覆蓋三張地圖 × 三勢力 × 三種 AI 難度；每組都確認核彈製造排程，以及有彈庫存時 B-2 佇列預留／扣除核彈。
- 新增 B-2 近距離投彈 replay：核爆範圍涵蓋投彈機身，核彈只引爆一次；載入 replay 後事件相同且最終 hash 驗證通過。
- 兩項新增案例定向通過；完整 `npm test` 163/163 通過。build 與一般／CPU×3 E2E 沿用本輪前最新產品程式版本的通過結果；本輪只有測試與文件變更。
- 尚待多人網路事件矩陣、多人 replay、實際 AI 長局進入核能時代、攔截／彈藥邊界、焦土尺度與平衡、Pages 當前 SHA CI。

## v1.45 B-2 目標爆心避免重複核爆並擴大同步矩陣（2026-12-23）

- 三地圖 × 三勢力雙方配對回歸發現：B-2 在投彈倒數歸零時先處理目標核爆，之後才清除自身裝彈狀態；若機身在爆心半徑內，會被當成帶彈擊落並多引爆一次。已改為先清除該次 sortie 的彈藥／倒數，再解析爆炸傷害。
- 新測試對 27 個地圖／勢力組合核對事件恰好一次、焦土持久化及攻守雙方 checkpoint 還原；另檢查未裝彈 B-2 墜毀不核爆。完整 `npm test` 161/161、build、`git diff --check`、正常與 CPU×3 E2E 均在最新 sim 修正後通過。CPU×3 視覺取樣窗延長至 1.5 秒，保留所有方向及動畫格判定。
- 核能 AI 難度、多人 replay、B-2 攔截／彈藥邊界、焦土尺度與平衡及當前 SHA Pages CI 仍待完成。

## v1.44 B-2 巡航、投彈、受擊與墜毀動畫接線（2026-12-23）

- 新增透明 4×4 B-2 動作圖集：巡航、核彈釋放、受擊反應、墜毀／殘骸；Canvas 依 B-2 核彈倒數與受傷狀態選格，擊落後保留並播放殘骸動畫。UI 卡片與選取預覽裁切單格。
- 瀏覽器 E2E 直接記錄 `drawImage` atlas source rectangles，覆蓋巡航、核彈釋放、受擊及四個墜毀格；正常速度與 CPU×3 E2E 單獨執行均通過。CPU×3 與長時間 AI 模擬並行時卡在既有 toast 時序；單獨重跑通過。
- 新素材來源 prompt 與 SHA-256 已登錄，透明 alpha 保留；14 項素材測試通過，首載仍低於 13.5 MiB；完整 `npm test` 160/160、最新 `npm run build` 與 `git diff --check` 通過。
- B-2 動作素材已接線，但核彈多人／重播和攔截矩陣、焦土範圍和平衡、跨地圖／勢力／AI 核能矩陣及當前 SHA Pages CI 仍未完成。

## v1.43 海空顯示航向綁定插值移動與巨神兵動畫接線（2026-12-22）

- 海空精靈不再直接用最新模擬 `heading` 旋轉較舊的插值座標；renderer 從相鄰影格實際繪製位置取方向，無位移時保留最近有效方向。這讓機首／船首跟著螢幕上單位實際走過的方向轉，不會先轉到新航向再側滑。
- 新增全部六種船與三種飛機的逐 tick 模擬位移／heading 回歸；瀏覽器 E2E 擷取精靈 Canvas transform，核對九種海空單位的實際機首方向與 renderer 視覺航向。普通與 Chromium CPU 3 倍節流 E2E 均通過。
- 巨神兵改用 4×10 透明動畫圖集：四方向、兩格待機／行走／近戰／受擊／死亡。接入姿勢切換、方向量化、涉水裁切、死亡短暫留場；近戰與受擊列有瀏覽器情境回歸。素材控制在 13.5 MiB 首載預算內。
- 本切片驗證：完整 `npm test` 160/160、`npm run build`、V2 桌機／多地圖／手機／平板及 CPU 3 倍節流 E2E、`git diff --check` 通過。整體仍要完成核能多人／重播／AI／三地圖矩陣、核爆尺度和平衡、B-2 動作素材與完整畫面，以及當前 SHA 的 Pages CI。

## v1.42 海空移動問題重開與核能完成條件收斂（2026-12-22）

- 使用者回報船與飛機移動時會先旋轉約 90 度，再沿側面平行滑行。此回報優先於 v1.35 的模擬層測試；撤回「海空轉向與位移已完成」的判定，將它列為未結案缺陷。先以實際渲染和固定路徑重現，逐幀比對模型位移向量、序列化 `heading`、素材原始前向及 Canvas 旋轉，定位是座標軸、素材朝向、插值或繪圖旋轉哪一層失配。
- 修復驗收改為成對驗證「畫面機首／船首方向」和「相鄰影格實際位移方向」，至少包含四向直行、斜行、航點折轉、追擊改目標、停船／停機；涵蓋所有海空單位圖集及 fallback 素材，並檢查 checkpoint／重播／多人仍保存同一權威航向。只通過模擬位移角度不再足以結案。
- 核能時代按完整功能鏈完成：第五時代房規及舊存檔相容、核電經濟與 AI、巨神兵四向待機／移動／攻擊／受擊／死亡動畫、B-2 方向與投彈／受擊／墜毀呈現、核彈生產裝載／警報／攔截／返航補給、永久焦土及核電廠事故。再跑三地圖、三勢力、AI 難度、多人、checkpoint／重播矩陣與核爆數值平衡；未通過的項目維持未完成。
- 工作順序：先重現並修正海空視覺側滑，同時完成巨神兵動畫素材接線；接著擴大核戰反制、焦土、AI 與同步矩陣；最後調整地圖尺度和平衡並跑當前 SHA 的完整 CI。B-2 名稱固定為 B-2，不得誤寫成 B-52。
- 工作範圍是程式、素材接線、工程文件及自動化驗證；依各項工程證據更新計畫狀態。

## v1.41 T08 鏡像尋路修正與 Pages toast E2E 穩定化（2026-12-22）

- T08 tick 122 路徑分岔根因是 A* 斜向鄰格檢查誤用 `current + oy`；縱向相鄰格應加上 `oy * columns`。已修正並加上以世界中線正規化的堆積平手排序。固定雙 AI 大陸案例逐 tick 檢查 130 ticks 的單位鏡像座標，以及 tick 122 路徑 waypoint 鏡像，通過。
- Pages run `50474853951` 失敗測試在第二次點擊「拆除模式」後沒有等模式回饋就立刻下主城指令。已加同步等待；本機 V2 E2E 正常與 Chromium CPU 3 倍節流各通過。舊 Pages run 本身未重跑。
- 已驗證：完整 `npm test` 158/158、`npm run build`、V2 桌機／多地圖／手機／平板 E2E；`git diff --check` 通過。
- 尚未完成：海空單位實際畫面仍有 90 度轉向後平行滑行回報，v1.42 已重開追查；核能多地圖／多人／重播與數值平衡矩陣、巨神兵完整動畫、當前 SHA 的 Pages CI，以及其他全專案計畫項目。下一步先做海空視覺／位移逐幀一致性，再完成動畫接線並擴大核戰／AI 矩陣。

## v1.40 永久焦土與核電廠事故切片（2026-12-22）

- 核爆會新增半徑 150 的永久焦土；焦土納入 checkpoint、hash、差量／多人全量狀態與重播狀態。陸軍不能通過，建築不能落在區內；畫面持續顯示焦痕邊界。摧毀核電廠會引發核爆並留下焦土。半徑是暫定工程值，仍需地圖尺度與核戰平衡調整。
- 已驗證：完整 `npm test` 157/157、`npm run build`、V2 桌機／多地圖／手機／平板 E2E；定向核戰測試覆蓋 B-2 投彈與墜毀、四架目標附近截擊機擊落 B-2、核電廠事故、焦土禁建、陸軍繞行和 checkpoint 還原。之後的 v1.41 增加 T08 與 E2E 回歸。
- 下一步擴大 B-2 防空反制、焦土下 AI 尋路／施工與跨玩家事件矩陣，再完成巨神兵動畫、核爆平衡及三地圖／三勢力矩陣。Pages run `50474853951` toast timeout 與 T08 tick 122 路徑分岔仍獨立追蹤。

## v1.39 B-2 核彈作戰鏈首個可玩切片（2026-12-22）

- 已加入戰略核武研究、核彈製造庫存、B-2 生產裝載、目標倒數投彈、返航補彈及帶彈墜毀核爆；新增核警報、爆炸視效／音效、AI 製造與生產、存檔及權威多人指令接線。B-2 使用專屬透明美術，保留已交付的機首轉向和有限轉向移動。
- 已驗證：完整 `npm test` 155/155、`npm run build`、V2 桌機／多地圖／手機／平板 E2E 通過，`git diff --check` 通過。B-2 測試涵蓋研究、製造、消耗裝載、核警報、投彈、返航補彈、checkpoint 與帶彈墜毀。
- 這是核心作戰鏈切片，核爆數值仍未平衡；永久焦土、核電廠事故、可玩的攔截反制及完整核警報多人／重播矩陣在 v1.40 繼續完成。巨神兵仍缺正式四向待機／移動、攻擊、受擊、死亡動畫。
- 下一步接永久地形、反制與核能矩陣；既有 Pages run `50474853951` toast timeout 與 T08 tick 122 路徑分岔仍獨立追蹤。

## v1.38 巨神兵作戰鏈階段交付（2026-12-22）

- 核能時代、核工程與核電廠沿用 v1.36–v1.37；本階段接上巨神兵工程、機甲工坊及巨神兵生產。巨神兵可在淺水涉行、不能穿越深水，並可近身攻擊陸、海、空單位；AI 可研究並生產。專屬巨神兵、機甲工坊與核電廠素材已接入渲染和來源清冊。
- 已驗證：`npm run build`、完整 `npm test` 152/152、V2 桌機／多地圖／手機觸控／平板 E2E 通過；新增生產、checkpoint、涉水與近戰回歸。此階段沒有完成巨神兵四向待機／移動、攻擊、受擊、死亡動畫，也沒有加入 B-2、核彈或永久焦土。
- 下一步改為 B-2 與核彈作戰鏈：先定核彈庫存／製造、裝載消耗、單次投彈與返航補給狀態，再接目標航程、預警倒數、攔截、帶彈／無彈墜毀分支及 checkpoint／重播／多人同步。接著完成永久焦土與核電廠事故，最後跑核能房規開關、三張地圖、三勢力、AI、多人和重播矩陣。
- 海空單位的序列化航向、有限轉向和依實際航向渲染已在 v1.35 交付；後續回歸仍須覆蓋四向移動、斜向移動、waypoint 折轉及追擊改目標。
- 仍開啟的既有工程問題：Pages run `50474853951` 的主城拆除拒絕 toast E2E 等待逾時，以及 T08 大陸鏡像 AI 路徑於 tick 122 分岔。兩項保留獨立追蹤，不阻止核能功能切片繼續實作。

## v1.37 核工程與核電經濟切片（2026-12-22）

- 核能時代加入「核工程」科技（核能時代、鑄造所研究），解鎖核電廠建造；完工核電廠每秒產生 1.2 能源。建築面板、選取渲染、AI 研究／建造與存檔還原已接線。此切片沒有加入巨神兵、B-2、核彈或焦土。
- 驗證：`npm run build` 通過、完整 `npm test` 150/150 通過；新增核工程解鎖、核電產能和 checkpoint 還原回歸。

## v1.36 核能時代基礎切片（2026-12-22）

- 已加入預設關閉的核能時代房規、第五階段升級成本／時間與 AI 升級節奏；房主可在等待室切換，P2P 與權威房同步規則且使準備狀態失效。核能開關寫入 checkpoint／差量 hash，無欄位的舊 checkpoint 視為關閉；第五時代升級中的存檔可還原並完成。
- 驗證：`npm run build`、完整 `npm test` 149/149 通過；新增房規同步及 checkpoint 回歸。`test:signal-worker-e2e` 通過。
- 這只是第五時代與房規基礎，不代表核能內容完成。巨神兵、B-2／核彈及永久焦土仍未實作；下一步接巨神兵作戰鏈。

## v1.35 執行順序調整（2026-12-22）

- 海空移動先做成存檔／重播／多人權威狀態可序列化的航向，並以船／機實際航向渲染；海空單位轉向時沿船首／機首移動，遇到岸線或建築時選擇可行航向，避免側向平移。新增航向與 checkpoint 回歸案例；`npm run build`、完整 `npm test` 148/148 通過，包含海軍遭遇、三地圖四方 AI、AI 長局及群島登陸。
- 核能時代不再與移動修正綁成單一大批次。交付順序改為：第五時代選用房規與存檔／多人協定；核能經濟及科技鏈；巨神兵近戰與涉水；B-2、核彈、預警及反制；永久焦土及核電廠事故；最後補齊三張地圖、三勢力、多人與重播回歸。巨神兵與 B-2 名稱沿用既有需求記錄，B-2 不替換成 B-52。
- 自動化檢查固定檢查 deterministic simulation、存檔／差量／重播 hash、海空轉彎位移一致、邊界與建築避障，以及核能房規開關相容。

## v1.34 新問題研究（2026-12-22）

- **核能時代**：在目前 `main` `6dc03a3` 中確認尚未實作。`src/v2/sim.ts` 只有 0–3 四時代，`src/v2/main.ts` 最高時代判斷為 `next<=3`；單位／建築資料和圖集也沒有第五時代內容。`docs/nuclear-era-expansion-plan.md` 是設計規格，不是交付證據。現有規格涵蓋房規、核電經濟、巨神兵、B-2／核彈、永久焦土、checkpoint／replay／P2P 相容，屬大型新功能。
- **船／飛機移動**：已確認 `RTSGame.move` 以目標／航點計算位置，`UnitState` 沒有航向或轉向率；`Renderer.unitSprite` 以最終 goal 即時旋轉海空圖，沒有把 renderer 的 facing 與實際每幀位移向量綁定。遇到尋路 waypoint 或轉向時，圖像可能朝最終目標而座標沿另一向量前進，造成側滑觀感。海空圖集共同假設素材前向為 135°；現有 `unitFacingRotation` 測試只驗公式，沒有驗素材真實前向、路徑折點和畫面位移一致。
- 執行順序新增：先校準各船／飛機素材的真實前向並把朝向和位移同步，加入轉向與不側滑的回歸；核能時代依既有擴充規格分階段實作，先處理第五時代開關、舊存檔預設與多人房規，再實作經濟／科技、單位、核爆地形及持久化。

## v1.33 執行範圍與現況（2026-12-22）

- 執行範圍限於程式、工程文件、自動化檢查與發布流程。
- 品質試玩回饋作為產品背景，不列為本計畫待辦。
- repo `main` 與 `origin/main` 同為 `6dc03a3`，工作樹乾淨。最新 Pages run `50474853951` 失敗，147 項單元測試與八席 network E2E 已過；`test:v2-e2e` 在主城拆除拒絕提示的等待處逾時，部署被跳過。需先修正或穩定該自動化案例並重驗精確 SHA。
- T08 工程診斷仍未結案：大陸鏡像 AI 案例於 tick 122 出現路徑分岔。下一步為固定案例輸出 A* 開放集合、平手排序與路徑節點，再修復能重現的差異。AI 勢力數值不依小樣本逕改。
- 目前品質判定：可玩版本持續開發；本計畫尚未完成，原因是上述 CI 與 T08 工程工作仍開啟。

## v1.32 T08 大陸鏡像路徑偏差階段檢查點（2026-12-19）

- 延續 v1.31 的席位優勢調查，先核對開局地形、建築與資源分布，確認大陸兩側起始配置具鏡像關係。定位到施工工作點固定朝東，以及 AI 建築候選點固定由同一方向掃描，會令兩側工人接近工地的路徑不同；A* 搜尋格網中心也未對齊世界地圖中心，方向相同時的平手探索次序偏向一側。
- 本階段讓施工工作點及 AI 替代建築點依主城所在側鏡像選擇，並將尋路格網置中、優先探索朝向目標的鄰格。新增三個固定測試，涵蓋鏡像農田／碼頭工作點、受阻 AI 農田選址，以及工人繞過對稱障礙的逐 tick 鏡像路徑。三項均通過。
- 驗證：`npm test` 147/147、`npm run build`、`CHROME_PATH=… npm run test:v2-e2e` 通過；AI 難度矩陣 30/30 局分出勝負（容易／標準／困難各 10/10）。18 場勢力矩陣全數分勝負，健國 11/12、時小 2/12、實幼 5/12，終局 20.15–20.45 分鐘。與先前矩陣相比勝場有變動，但固定 AI 小樣本無法證明真人公平，也不據此調整勢力數值。
- 範圍限制：同勢力、雙 AI、大陸、標準難度的延伸鏡像局仍於 tick 122（遊戲時間 6.10 秒）出現路徑分岔：左側路徑經 `(262,954)`、`(262,990)`，右側鏡像路徑略過 `(2818,954)`，由 `(2782,954)` 斜行至 `(2818,990)`；其後單位位置差距增加。因此本階段修正了可獨立重現的施工選點及基本繞障偏差，但尚未結案 T08，亦不能宣稱已消除所有先後手／路徑偏差。
- 下一階段先為延伸案例輸出正規化的 A* 開放集合、平手排序、障礙物與路徑節點診斷，再修正可重現的平手分岔並重跑固定鏡像案例。保留舊版逐局資料，並以多次勢力／席位輪替擴大案例；不得依此小樣本逕改勢力能力值。整體品質改善計畫維持 active。

## v1.31 T08 模擬順序診斷與修正（2026-12-19）

- 找到 AI 決策次序的固定偏置：難度決策間隔為 2／4／10 秒，原程式卻以每個 0.05 秒模擬 tick 的奇偶排序；觸發時落在固定奇偶，AI 多席每次都由同一席先決策。現在以該難度的遊戲時間輪次交替，無新增存檔欄位；新增測試覆蓋容易、標準、困難三種 cadence。
- 修正後驗證：`npm test` 144/144、build、V2 桌機／多地圖／手機觸控／平板 E2E、P2P sync、八席 network 與 matchmaking E2E 通過。30 場 AI 難度矩陣仍全數分勝負（各難度 10/10）；18 場容易 AI 勢力矩陣仍為健國 11/12、時小 3/12、實幼 4/12，0 未決，故此處輪替修正沒有改變該矩陣的總勝負。
- 進一步診斷顯示：容易難度健國對實幼六個地圖／席位配對仍是健國 6/6；標準難度為 3/3，困難為 2/4。標準與困難的「大陸」健國／實幼對照，各兩種席位配置都由第 1 席勝出；此現象在 AI 決策次序修正後仍存在。暫時停用健國 +10% 全單位耐久、鐵壁步兵減傷：只停耐久後健國 5/6，只停鐵壁效果後仍 6/6，兩者同停後 4/6。這是固定腳本、單次席位配對與記憶體內能力消融，指出防禦能力交互及大陸席位值得後續追查，不足以直接調整正式數值，仍需擴充平衡矩陣。完整逐場記錄見 `docs/ai-faction-ablation-2026-12-19.md`。
- 本次修正解決「同席永遠先做 AI 決策」，沒有解決所有模擬先後／位置優勢，也未結案 T08。下一步應檢查大陸鏡像起點與同步戰鬥更新，並以真人輪替樣本驗證；不把座位、地圖或勢力的偏差混為一談。

## v1.30 驗收補充（2026-12-19）

- T10／T08 變更後補跑多人回歸：`npm run test:v2-p2p-sync-e2e` 通過，訪客套用兩筆差量並在重同步後還原完整快照；`npm run test:v2-network-e2e` 通過八席連線、聊天、重連、拒絕開戰、踢人封鎖、離房及 AI 接手；`npm run test:v2-matchmaking-e2e` 通過公開邀請與 AI 中接受／婉拒流程。
- 這些是本機 Chromium／模擬網路案例，不能代表真實跨 ISP、TURN relay 或實體手機驗收。其他未完成條件沿用 v1.29；整體計畫維持 active。

## v1.29 執行狀態（2026-12-19）

- T08 追查勝率口徑：18 場配對中每勢力出賽 12 次，原評估器卻以全部 18 場作百分比分母。已改為 `勝場／該勢力出賽數`，重跑仍為健國 11/12（92%）、時小 3/12（25%）、實幼 4/12（33%），0 未決；同時校正本報告中的歷史矩陣百分比。這修正了統計呈現，不改遊戲規則，也不代表長局平衡已完成。
- 最新固定結果的地圖分布仍是健國在海峽 4 勝、大陸 3 勝、群島 4 勝，時小只在大陸 3 勝，實幼 2 勝／0 勝／2 勝。席位順序已交換一次，但沒有重複種子；後續先分析地圖／AI 決策，真人輪替測試仍是 T08 的必要證據，不依小樣本調整勢力數值。

## v1.28 執行狀態（2026-12-19）

- T08 在群島 AI 資源／運輸修正後重跑 18 場固定 AI 勢力配對：健國 11 勝、時小 3 勝、實幼 4 勝，無未決，終局 20.12–20.45 分鐘。逐局結果已保存至 `docs/balance-matrix-2026-12-19.csv`，平衡報告補充地圖分布與限制。這組與先前 6／5／7 的差異不足以單獨證明數值失衡或改善；不據此直接調陣營加成，需透過多次勢力與席位輪替擴大自動化矩陣。
- 最新難度矩陣仍為 30/30 局分出勝負：容易／標準／困難各 10/10；資料見 `docs/ai-difficulty-matrix-2026-12-19.md`。全套 `npm test` 143/143、`npm run build`、指定 Chrome V2 桌機／多地圖／手機觸控／平板 E2E 通過。
- T10 群島逾時已由固定矩陣修正驗收；但這不代表所有對局經濟均衡，也不能代替 T08 更廣的平衡矩陣。整體品質計畫仍 active，TURN／不同 ISP、舊版存檔相容等工程項目仍待完成。

## v1.27 執行狀態（2026-12-19）

- 解決群島 AI 逾時的資源與運輸阻塞：在花費資源／升時代／訓練前保留外島前哨材料；軍用運輸船優先於新能源空軍預算；資源船航向缺資源工人所在島的海岸。保留正常付費、派工及實際施工。新增三個固定回歸案例。
- 30 場 AI 難度矩陣全數分勝負，容易／標準／困難各 10/10，平均 1,220／851／791 遊戲秒；九場群島配對均無逾時。逐場資料見 `docs/ai-difficulty-matrix-2026-12-19.md` 和 CSV。此矩陣的對手不下命令，只能證明固定局面的 AI 會發展與結束對局，不能證明完整難度或陣營平衡。
- 驗證：完整 `npm test` 143/143、`npm run build`、指定 Chrome 的 `npm run test:v2-e2e` 通過；後者涵蓋桌機、多地圖、手機觸控與平板。五種首頁 viewport 及直／橫主視覺驗收仍有效。
- T10 的群島 AI 固定長局阻塞已修正，但整體 T10 尚需更多經濟情境評估。跨 NAT/TURN、不同 ISP 長測、更多經濟情境和舊版存檔相容仍未完成。全專案計畫保持 active，不可宣稱整款遊戲完成。

## v1.26 執行狀態（2026-12-19）

- 驗收首頁主視覺整合：玩家提供的直式／橫式原圖已在 `src/assets/` 以 `nanhai-home-hero-portrait-v1.webp`、`nanhai-home-hero-landscape-v1.webp` 命名並納入版本控制；`src/v2/main.ts` 以 `<picture>` 依方向載入，`src/v2/style.css` 桌機採圖文並列、直向小螢幕採上下分區，圖片完整保留不裁切。瀏覽器檢查 1600×900、1024×768、844×390 使用橫圖；390×844、768×1024 使用直圖；所有尺寸的圖片均落在版面內、主要操作按鈕可見。素材來源與原始檔名已記在 `src/assets/ART-SOURCES.md`，兩張合計約 0.60 MiB。
- T10 群島資源卡死局部修正：外島前哨不再被軍用運輸船、碼頭或機場預留額度擋住；新增回歸，確認 AI 仍要實付木石並派工施工。此修正移除一項預算死鎖，不代表群島 AI 長局已解決。
- 驗證：`npm test` 141/141、`npm run build`、`CHROME_PATH='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' npm run test:v2-e2e` 均通過。另跑 30 場固定 AI 難度矩陣：容易／標準／困難 AI 勝場各 8/10、9/10、7/10，平均 1,458／1,007／1,275 遊戲秒；6 場群島局到 2,400 秒上限，均未分出勝負。未決局仍須定位採集、擴張及攻城停滯原因；小樣本不作完整平衡結論。
- T10 仍進行中；多人跨網／TURN、不同 ISP 長測、行動版版面與舊版存檔相容等工程項目仍待完成。不得宣稱遊戲或整份改善計畫完成。

## v1.25 執行狀態（2026-12-19）

- 推進 T10 AI 經濟公平施工：一般策略建築、外島前哨均改走扣資源、派工與實際施工；避免 AI 把工人派到另一座島。建造與訓練預算保護升級、機場材料及群島軍用運輸船；避免升級保留值污染共用時代成本。AI 會在金屬／石材偏低時建礦坑／石礦，並把生產佇列人口納入民居預備判斷。
- 修正付費施工後暴露的群島停滯：房屋可從己方前哨選址、工人限於同一陸塊；資源不足不瞬間補建。標準 AI 提早準備登陸船。增加固定回歸涵蓋跨島派工拒絕、材料保留、外島前哨付費施工、現代空軍及群島登陸。
- 驗證：`npm test` 140/140、`npm run build` 通過、`CHROME_PATH='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' npm run test:v2-e2e` 通過；四方 AI 三地圖殲滅、群島 1,400 秒經濟和 840 秒前登陸案例通過。這些是固定模擬與 Chromium 測試，不是完整難度平衡或實體裝置驗收。
- T10 仍未全數結案：尚未重跑完整平衡矩陣與多場次難度矩陣，AI 採集／施工在更多隨機交戰局面的經濟表現仍需驗；整份計畫的 TURN／不同 ISP、更多經濟情境、行動版版面與舊版存檔相容仍未完成。不要宣稱遊戲或全計畫完成。

## v1.24 執行狀態（2026-12-19）

- 擴大 T10 資源船返航回歸：四個群島出生島各跑一局，資源船從海圖中部返航；每席都取得安全海上航點、沿可行航線到達己方島岸，並卸下三名工人。四席固定案例全部通過，避免只驗證 team 1 的岸形。
- 這是返航航路的四席地圖覆蓋，不代表 AI 全局擴張、付費施工或長局勝負已驗收。完整測試與 build 結果沿用 v1.23；本次新增測試以 `node --test --test-name-pattern='群島 AI 找不到安全拓展島時會讓資源運輸船返航卸下工人' tests/v2.test.mjs` 定向通過。

## v1.23 執行狀態（2026-12-19）

- 補完 v1.22 發現的返航停滯：舊路線總把主城另一側的近岸當成卸載點，船繞島後會卡在海岸外。現在依船的來向，在主城所在島選面向船隻的可達岸邊；沒有安全擴張島而載有工人時，資源船返航並於抵岸卸載。新增群島固定模擬，驗證船由海圖中部實際航至主城島、卸下三名工人且解除登船狀態。
- 修正後 `npm test` 136/136、`npm run build` 通過。此回歸證明單一固定場景的返航航路可達，並不代表 T10 全面付費施工、所有出生島／路徑或群島 AI 終局節奏已完成；仍須拓展多席、多來源島與實際長局驗收。
- 保留 v1.22 的首頁直／橫主視覺驗收證據。全專案跨網／TURN、更多裝置尺寸相容與舊版存檔相容仍未完成。

## v1.22 執行狀態（2026-12-19）

- 將玩家提供的橫式與直式主視覺轉為 WebP，依螢幕方向整合到首頁；桌機／橫向使用橫式圖，直式手機和平板使用直式圖，完整保留構圖並使用獨立可捲動的設定面板。兩張圖合計約 0.60 MiB。素材來源清單保留原始檔名、轉檔尺寸與 SHA-256；提供者沒有附上原始生成提示或權利資訊，因此不額外宣稱來源已授權核實。新增素材回歸與桌機、390×844 直式版面 E2E。
- T10 診斷另發現群島 AI 裝載工人的資源船在沒有安全擴張島時可能無返航目標。現在改給返航海路航點，並在抵達主城岸邊後卸下工人；新增回歸覆蓋無安全目的地、返航航點及卸載分支。航點選擇與卸載已由模擬測試覆蓋，但跨島實際移動路徑尚未通過完整模擬驗收，故此為 T10 局部修正，不代表 AI 經濟或運輸已完成。
- 本版 `npm test` 136/136 通過、`npm run build` 通過，`CHROME_PATH=… npm run test:v2-e2e` 通過桌機、多地圖、手機觸控選取／移動／建造及平板觸控選取，並檢查首頁主視覺在桌機和直式手機完整顯示。以上是本機自動驗收，尚未涵蓋實體裝置差異；不同版面與素材品質仍需擴充工程檢查。全計畫仍未完成；跨島多人、外網／TURN、更多裝置尺寸與素材來源檢查仍待工程完成。

## v1.21 執行狀態（2026-12-19）

- 修正 AI 群島岸邊施工卡住：合法工地中心附近若預設東側工作點落在淺岸，施工者會停在工地範圍外。本次新增安全工作點檢查；預設工作點仍可通行時沿用原位置，只有落入不可通行淺岸才依固定方向搜尋替代位置。固定案例證明修正前工地卡在 0%，修正後可到場、完工並解除指派。
- 調整期間完整測試曾發現群島長局 AI 停在工業時代；原因是一般工地也被重新分配站位，打亂 AI 既有採集／登船節奏。已保留原本可行站位後，該回歸恢復通過。最新 `npm test` 134/134、`npm run build` 與 `CHROME_PATH=… npm run test:v2-e2e` 通過；E2E 涵蓋桌面、多地圖、手機觸控選取／移動／建造及平板觸控選取。這些是本機自動驗收，不是實體手機或真人多人測試。
- 這只處理岸邊施工落點，沒有證明 AI 付費施工全面可用，也未解決 T10 群島四方長局的完整勝負節奏；多人跨網／TURN、更多經濟情境、舊版存檔相容與素材工程仍未完成。全計畫尚未完成。

## v1.20 執行狀態（2026-12-19）

- T08 在運輸邏輯更新後重跑 18 場三地圖勢力矩陣：健國 6 勝、時小 5 勝、實幼 7 勝，0 未決，終局 20.10–21.28 分鐘。先前同規模紀錄為 5／6／7 勝、20.10–23.51 分鐘；僅一場勝方差異，樣本不足以認定平衡變好或變差，也不能代表真人對戰。逐局結果已由 `npm run evaluate:balance` 輸出。
- 除此探索矩陣外，v1.19 的 133 項完整測試、production build 與 V2 多裝置模擬 E2E 均通過。T10 全建築付費施工試驗仍在群島 1,200 秒未決，未啟用於產品。

## v1.19 執行狀態（2026-12-19）

- 修正群島軍用運輸船無法接回已登陸部隊：AI 會在尚未抵達的敵島以外，依現有作戰單位數選出集結島；運輸船從該島接兵，再送往目前攻擊目標。修正前固定案例沒有任何單位登船，修正後至少一名部隊接到登船命令。
- 修正運輸船角色重複標記：增援抵達後先保留既有軍用船，清除其他船的軍用旗標，避免多艘船搶同一角色、沒有船可供資源擴張。兩項新增回歸與淺海航點回歸通過；完整 `npm test` 133/133、`npm run build` 通過。四方 AI 三地圖勝負及群島單機登陸測試通過。
- T10 隔離試驗仍未達標：在一次性記憶體覆寫把所有 AI 建築改為付費建造後，群島四方混戰至 1,200 秒仍無勝者（約 1,080 秒淘汰 team 0，另外三座主城存活）。其中仍有多隊資源充足但未結束戰局；不能把運輸流程修正視為 AI 經濟已完成。下一步需找出人口／生產佇列與跨島攻城節奏的交互原因，逐步遷移並重跑長局。

## v1.18 執行狀態（2026-12-19）

- 在 v1.17 運輸船航點修正後重跑 T10 隔離試驗：暫時讓所有 AI 建築建造呼叫改走付費、派工及施工，群島四方混戰至 1,200 秒仍無勝者；team 0 約 1,080 秒淘汰，另三座主城仍存活。此變體只存在於一次性記憶體覆寫，沒有改動遊戲程式或測試上限。
- 船隊追蹤顯示運輸流程確實發生卸載和跨島移動，但仍有多艘運輸船長時間載著工人，攻城隊伍在移除一隊後沒有及時結束對局。運輸淺海航點是已修復的獨立缺陷，並不足以證明 T10 全面付費施工可用；需再查運輸用途衝突、攻擊目標切換和登陸後的主城傷害，再決定施工遷移範圍。

## v1.17 執行狀態（2026-12-19）

- 修復群島 AI 軍用運輸船淺海停滯：原本離岸航點只按島嶼橢圓外推，生成的位置可能仍在 150 單位淺海門檻內；船已抵達時，新目標幾乎等於船的位置，AI 因而重複下達原地航行。現在沿固定方向逐步搜尋可通行水域，要求離岸至少 170 單位；找不到合格點時改走海圖中心。沒有加入隨機路徑或改變戰鬥勝利條件。
- 新增固定淺海案例：修正前因航點與船重合而失敗，修正後航點離船超過 20 單位且海岸距離至少 160。群島灘頭、資源耗盡後外島擴張，以及三張地圖四方 AI 殲滅案例通過；完整 `npm test` 131/131、`npm run build` 通過。
- 完整品質改善計畫仍未完成。T10 的 AI 建築付費施工尚未全面套用；跨網／TURN、更多經濟局面、舊版存檔相容及正式素材工程仍待完成。自動測試通過只結案本次運輸船修正，不代表遊戲計畫已完成。

## v1.16 執行狀態（2026-12-19）

- T10 群島診斷補充：目前首農田正常施工、第二座農田即時建立的基準局在約 1,027 秒由 team 0 獲勝；暫時記憶體覆寫成「所有 AI 農田都付費、每座由兩名工人共同施工」後，四方群島在 1,200 秒仍無勝者，team 0 已淘汰，另外三座主城仍在，其中一座僅 80 耐久。此覆寫未改動或保留在產品程式。多工人縮短工期仍不足以恢復勝負節奏，不能直接採用；下一步要記錄後期登陸、目標席位、各單位實際目標及主城傷害，定位攻城停滯的原因。
- 本次只是單一固定標準難度場景的探索診斷，並非平衡矩陣。全農田付費施工仍未採用，T10 未完成；不得藉此延長回合上限或給 AI 免費資源。

## v1.15 執行狀態（2026-12-19）

- 防空洞 E2E 擴充至 390×844 觸控模擬：實際點選拓荒者、點洞避難、重新選取防空洞並撤出，成功提示均通過。完整 `npm run test:v2-e2e` 通過桌面、多地圖、手機觸控選取／移動／建造、防空洞操作和平板觸控選取。這是 Chromium 觸控模擬；實體裝置差異與多人同步下的防空洞操作仍待工程案例覆蓋。
- 這輪只擴充測試與文件，沒有新增遊戲規則。手機選取拓荒者時，進洞後會自動清除單位選取；點防空洞即可選取建築並使用撤出按鈕，已由觸控 E2E 覆蓋。

## v1.14 執行狀態（2026-12-19）

- 防空洞桌面操作補上瀏覽器 E2E：在固定已完工場景中實際選拓荒者、右鍵進洞，再選防空洞按「撤出避難人員」。測試最初發現單機撤出成功後沒有回饋；現在顯示「已撤出 N 名人員」，失敗時也說明原因。`npm run build` 與 `CHROME_PATH=… npm run test:v2-e2e` 通過，涵蓋桌面、多地圖、手機觸控選取／移動／建造和平板觸控選取。此輪未跑完整 `npm test`；防空洞手機實機及真實多人 UI 仍待驗。
- 測試固定場景只在開發模式建立已完工防空洞，並安排在重播驗證後執行，避免測試佈置污染遊戲重播資料。第一次嘗試在拓荒時代建洞時，卡片正確顯示「工業時代尚未解鎖」，不是建造失效。
- T10 全面付費農田的失敗試驗仍已撤回；四方群島 20 分鐘仍有三隊主城存活，AI 經濟公平施工未結案。完整計畫尚未完成，跨網／TURN、更多平衡矩陣與素材工程仍待完成。

## v1.13 執行狀態（2026-12-19）

- 嘗試把所有 AI 農田都改為付費施工；定向 AI 海空／雙方節奏測試通過，但完整 `npm test` 在「四方 AI 群島混戰」的 20 分鐘模擬上限內未產生勝者。已撤回第二座農田付費變更，回到 v1.12 的程式狀態 `68ef22c`；回退後四方三地圖混戰及第一座農田定向測試通過。沒有延長測試上限或放寬勝利條件。
- T10 尚未完成。後續需查四方群島的經濟停滯，並在不給免費資源／瞬間完工的前提下調整 AI 派工和擴張；民居、第二座農田及時代建築尚未全面走玩家施工流程。

## v1.12 執行狀態（2026-12-19）

- T10 收斂為只讓 AI 第一座農田改走正常扣款、派工與施工；民居與額外農田暫保留現行策略。`68ef22c` 的 `npm test` 130/130、production build、V2 desktop／多地圖／mobile／tablet E2E 通過；18 場固定 AI 矩陣無未決，勝場健國 5、時小 6、實幼 7，終局 20.10–23.51 分鐘。30 場 AI 難度矩陣容易／標準／困難的閒置玩家勝場皆 10/10，平均終局 1,218／904／793 秒；它只核對固定 AI 策略及節奏，不代表所有對局條件下的勝率。相較前一 18 場紀錄（7／4／7、20.28–24.96 分鐘）有明顯樣本變動，不能由單次矩陣推斷平衡改善；需擴大自動化樣本與更多地圖／席位組合。此 commit 尚未推送或部署。
- 更廣的「農田、民居都改付費」試驗造成標準 AI 空軍人口、海空出擊與群島登陸失敗，已撤回；只保留第一座農田切片。不得把窄切片寫成 AI 建造公平性已完成。

## v1.11 執行狀態（2026-12-19）

- T10 將所有 AI 農田／民居立即改為付費施工的試驗未採用：完整 `npm test` 使既有標準 AI 海空／群島節奏案例失敗。v1.12 只保留通過回歸的第一座農田切片；後續要以固定平衡基準逐類遷移。
- 零資源、無工人時 AI 被摧毀建築不得自行復生的回歸已於 v1.10 通過並保留；它與「所有 AI 初始建築改付費施工」是不同工作。

## v1.10 執行狀態（2026-12-19）

- P0-4 新增核心周邊 AI 建築被摧毀後的長週期回歸：將農田、馬廄、碼頭損失寫入並讀回 checkpoint，在零資源、無工人的 AI 戰局跨過 25 秒決策週期，確認建築不會免費自行出現。既有付費、派工、施工中重建案例保留。
- 全計畫尚未完成；此測試只驗證模擬器不憑空重生；跨網路、不同裝置尺寸與遊戲長局情境仍需各自補工程案例。

## v1.9 執行狀態（2026-12-19）

- T04 端到端流程實際使用畫面上可見的資源完成採集，再回到主城完成民居施工；教學切換到採集與建造步驟時會把鏡頭帶到對應位置。新增的空地不算採集、農田不算民居等負向案例仍保留。
- T05 補上暫停時 tick 不變及暫停後拖曳仍保持暫停的 E2E。修正離線重播被單機推進條件放行，以及重播跳轉無視原播放狀態的缺陷。桌面、多地圖、手機觸控及平板 E2E 通過；整份計畫仍未完成，跨網、長時間多人連線及素材／裝置相容情境仍待工程覆蓋。

## v1.8 執行狀態（2026-12-19）

- T04 教學判定已改成逐步確認實際行為：採集只接受拓荒者指向食物／木材資源點；民居步驟只接受民居工地；步兵步驟要求新增步兵或成功入列。單純移動、建農田不能誤過關。桌面及觸控 E2E 保留完整正向流程，新增負向模擬測試。
- P1 存檔列更新為現況：checkpoint v9／replay v1 已有 fixture；截斷與超 8 MiB 上傳、14 類重新計算 hash 的壞 checkpoint、未知版本和可取消長重播跳轉皆有自動驗收。仍未支援舊於 checkpoint v9／replay v1 的格式；跨網、TURN、行動版版面及素材工程仍有待覆蓋情境。

## v1.7 執行狀態（2026-12-19）

- 壞 checkpoint 矩陣擴為 14 類，所有案例重算有效 hash，確認驗證器依結構拒絕而非只靠 hash 不符：單位／建物／資源／地圖 enum、重複 ID、研究與生產佇列、事件／特效／投射物、登船關聯、缺少錢包、非法資源數值與 AI 難度。每次拒絕後目前戰局 hash 保持不變。
- 加上 v9／v1 固定 fixture 測試；上一輪 V2 E2E 已覆蓋截斷 JSON、超過 8 MiB 檔案拒絕及現局保持不變。本輪完整 `npm test` 127/127 通過。尚未涵蓋所有舊版來源樣本和每種邊界組合，存檔安全仍保留後續稽核項目。

## v1.6 執行狀態（2026-12-19）

- 已為 checkpoint v9 遷移與 replay v1 建立固定 fixture：`tests/fixtures/checkpoints/checkpoint-v9-initial.json`、`replay-v1-training.json`。v9 現為舊版輸入格式並遷移成 v10；replay v1 仍可還原／播放到相同 hash。對應候選回歸尚未執行。
- 目前不宣稱支援舊於 v9 的 checkpoint 或 v1 的 replay。完整壞檔矩陣仍待涵蓋截斷檔、錯型別、缺欄位、重複 ID、非法關聯、上限與混合舊資料；現有 fixture 只是現行格式的相容基線。

## v1.5 執行狀態（2026-12-19）

- checkpoint 驗證補齊已知物件陣列：建物佇列、資源節點、特效、投射物、戰鬥事件、AI 難度／隊伍與警報欄位；非法內容即使重新計算成匹配 hash 仍會拒絕，現有戰局維持原樣。重播匯入改用自有列舉鍵檢查，拒絕 `constructor` 等原型屬性作兵種、建築及科技名稱。
- 長重播跳轉新增非同步分批 API；介面收到新拖曳會取消舊跳轉，後續目標從可信起始 checkpoint 重算。新增單元案例與瀏覽器 E2E，覆蓋先跳到 tick 90,000、再改跳 tick 25。
- 本輪 `npm test` 126/126、`npm run build`、`CHROME_PATH=… npm run test:v2-e2e` 通過。存檔／重播仍未結案：各支援版本 fixture、完整截斷／錯型別／缺欄位／未知版本矩陣和舊版相容審查尚待完成；跨網與行動版情境尚未全數覆蓋。

## v1.4 執行狀態（2026-12-19）

- 本次由 `main` 的 `a91a12a` 繼續執行。開發工作仍在進行；目前追蹤 TURN／受限 NAT、跨網長連線、素材品質、部分舊存檔與長重播等工程項目。
- 存檔／checkpoint：上傳檔案已限制 8 MiB、驗證候選狀態後才替換，並在讀檔期間換局時取消舊請求。本次再將 `restoreCheckpoint` 改為先在候選遊戲還原及比對 hash，全部通過後才提交到目前遊戲；補上惡意未知 enum、重複實體 ID、非法建築／資源節點和重新計算正確 hash 的壞檔測試。完整 `npm test` 125/125 與 `npm run build` 通過。
- 尚未完成的存檔／重播工作：各支援版本的固定 fixture、截斷／錯型別／缺欄位／未知版本矩陣、長重播跳轉取消與完整舊檔相容性。不得把本次 checkpoint 修正寫成整個存檔工作已完成。
- 狀態表依程式、固定案例、自動化流程與部署證據逐項更新；未覆蓋的工程情境留在待開發清單。

## v1.3 執行修訂（2026-12-19）

盤點基準更新：`main` HEAD `fee8462`。本節優先於下方 v1.1 原始排序；原檢查表保留作長期品質清單，不代表其每項仍未實作。開始任何工作前，依當前程式、可重跑工程案例與部署證據重新標註「已完成／本機通過／已部署／待開發」。

### 本輪玩家回報與執行順序

| 順序 | 任務 | 驗收重點 |
|---|---|---|
| P0-1 | 單位被建築或地形阻擋時脫困 | 固定地圖、單位、障礙及終點；確認單位不在局部繞行中反覆停滯，命令仍能到達，且多人分席快照／重播一致。一般尋路與港口陸側施工分開重現。 |
| P0-2 | 取消未完工建築 | 工地提供明確取消操作；取消後刪除工地、釋放所有施工者且不改動其他選取。退款規則固定為「未施工部分材料的 75%」，按資源向下取整；完成建築不可取消。存檔、重播及 P2P 均須一致。 |
| P0-3 | 港口施工者卡住 | 只派可到達的陸側工作位置；多位工人分配不同位置、共同推進，不能靠擴大施工半徑假裝抵達。不可達地點須扣款前拒絕。 |
| P0-4 | AI 建築遭摧毀後不免費瞬間重生 | AI 重建需付正常費用、派工並等待施工；已有未完工同類建築時先續建。不能在同一 AI 回合重複產生建築或穿插於主城周圍。 |
| P0-5 | 拆除己方建築 | 用明確的拆除模式，不把普通右鍵移動改成友軍攻擊。主城不可拆；不即時退款，沿用廢墟回收；成功與被拒絕的操作都要在重播中還原。覆蓋單機、P2P、存檔及重播。 |
| P1-2 | 聊天通知與送達確認 | 收合通知、未讀、訊息 ACK、逾時重試、草稿保留；P2P 與 Worker 的跨網錯誤處理及行動版面列入工程驗證。 |
| P1-3 | 多人同房再戰 | 保留原房真人席，雙方同意才建立下一局；拒絕、超時或離線回到原結算，不得掉入單機 AI；每局戰績分別保存。 |

實施原則：先增加能在舊版失敗的固定回歸，再修一個可獨立交付的行為；不先採用完整 16 工位尋路或跨模組重寫。一般移動先用確定性的格點路線繞過連續建築，短期路點留在模擬器本機快取、不進 checkpoint；固定案例通過後，仍要驗證多人恢復、重播和壅塞性能。

### 已知狀態校正

- 施工者死亡後保留進度、其他己方拓荒者可免費接手，已有程式與測試；這不等於已修好一般移動卡路、港口岸側卡路或工地取消。
- 防空洞進出控制的程式分支已存在，但 `renderCommands` 前段可能先返回而遮蔽按鈕；需以實際 UI E2E 驗證，不可只依程式碼存在標為完成。
- AI 部分建築目前由缺少建築的條件直接建立為完工狀態；這是「建築被打掉後長回來」的首要調查方向，應與 P0-4 一起修正及驗收。
- 多人再戰、聊天送達回執及 T01/T02 快照問題，開始前均須在 `fee8462` 重新跑對應重現案例；舊 ZIP 的觀察不能替代目前程式的工程證據。

### v1.2 執行紀錄（2026-12-19）

- P0-1 一般卡路：新增五棟建築障礙牆固定回歸；舊版 2,400 tick 後停在牆前約 437 單位，新路徑 209 tick 抵達，保持建築碰撞淨距。搜尋使用既有建築空間索引並快取路點。新增中途完整 checkpoint 還原及障礙路徑 replay 回歸，還原局和原局逐 tick hash 相同並都抵達終點；多人分席路徑更新／重連仍待確認。
- T02 差量回退：`diffCheckpoint` 現在驗證差量能否重建目標 hash；單位欄位刪除改用完整單位 upsert，無法表示的頂層欄位新增／刪除回傳完整分席快照。傳送端明確區分「無變化」與「必須傳完整快照」，避免把無法產生差量誤當成沒有更新。巡邏轉移動、空襲警報開始／解除及平手欄位新增的回歸通過；`npm test` 125/125、build、P2P sync E2E、matchmaking E2E 本機通過。上一提交 `217779c` 的 Pages run `50425987214` 在 matchmaking E2E 等待整備閘門關閉逾時，本機重跑通過；後續提交 CI 仍須確認。
- U01a 聊天可見性：收合聊天室收到真人訊息時顯示五秒內文通知及未讀數；「查看」會開啟聊天並清除未讀，切換房間／離房會重置狀態，訊息自己的回送不提醒。聊天記錄只在面板開啟時作 live region，通知使用獨立的 polite live region。八席網路 E2E、mobile 大廳版面與 production build 通過。
- 配對 E2E 穩定性：已確認整備恢復測試可能因 Chromium 背景分頁的 `visibilityState` 而正確停在「等待房主回來」。測試在檢驗雙方恢復倒數時明確設為前景；本機修正後重跑通過。Pages run `50427068587` 使用舊測試版仍在同一步失敗，須以後續提交 CI 重驗。
- P0-2 取消施工：已接入單機、P2P 房主命令與重播；只允許取消未完工己方建築，返還未施工材料的 75%（各項向下取整），並釋放工人。固定回歸驗證進度、退款及重播 hash。
- P0-3 港口施工：依舊回報座標 `(370, 1353)` 重現建造被接受但 2,400 tick 後仍為 0%。原因是乾燥陸地施工點超出完工判定半徑。港口採用岸側專用範圍與分散站位後，多工人案例完工；不擴大其他建築的判定半徑。
- P0-4 被摧毀後重建：AI 開局配置維持原值；若 AI 建築被摧毀，會記錄於 checkpoint，後續補建改走正常資源扣除、工人施工和完工時間。程式呼叫盤點確認農田、民居、島嶼前哨及其他開局後擴建亦走同一付費派工入口；開局 HQ／兵營／靶場為所有席位共有配置。群島經濟與勝負節奏仍須獨立完成。
- P0-5 己方建築拆除：已加入明確拆除模式，須選取作戰部隊後按「拆除」，再指定己方非主城建築；一般移動不會誤鎖己方建築，拆毀後沿用原有廢墟回收規則。成功拆除與遭拒的主城拆除均納入重播，避免警示去重狀態造成重播驗證不一致。模擬與桌面 V2 E2E 通過。
- 防空洞選單：修正專屬操作被一般非生產建築分支提前返回遮蔽；已接入選工人後右鍵／觸控點洞進入，以及選取防空洞後撤出。桌機／手機 UI E2E 仍待驗。
- U01b 聊天送達確認：新增唯一訊息 ID、收件端去重與 ACK；P2P 房主按席位彙整送達數，權威 Worker 轉送訊息及 ACK。五秒未確認會標示未確認並提供同 ID 重試；緩衝滿時保留輸入草稿。八席 P2P E2E 驗證 3/3 送達、漏回執後重試、訊息不重複；權威 Worker E2E 驗證八席聊天室及七席回執。測試同時發現並修正 Worker 以不存在的 `member.connected` 欄位判斷連線，改用 WebSocket readyState。`npm test` 125/125、build、P2P sync／network、配對與兩組 Worker E2E 均通過。提交 `2b395bb` 的 Pages run `50430627068` 全部通過並部署；公開首頁 HTTP 200，bundle `main-CxZnZzzy.js` 確認含送達、逾時及重試文案。跨網聊天與行動版操作的剩餘工程情境仍待整理。
- U02 多人同房再戰：多人結算的「再戰一局」現在發出提議並留在原房；訪客發起須房主接受，任何原真人同意婉拒會取消提議，全員同意才重設戰局。新增 `roundId` 隔離開戰快照、差量、指令回覆、暫停／整備及戰績；收到前局延遲封包不會套入新局。原真人席掉線時取消提議，下一局不會把原真人席改成 AI。公開戰績以房間及局次去重，同一房連戰各留一筆。配對 E2E 通過兩局、訪客發起、房主發起、拒絕後留在原結算及再接受；Worker E2E 通過同房多局及同局重送去重。`npm test` 125/125、`npm run build`、`npm run test:v2-matchmaking-e2e`、`npm run test:v2-p2p-sync-e2e`、`npm run test:v2-network-e2e`、`npm run test:signal-worker-e2e` 通過。跨網長時間掉線重連、多隊伍再戰與行動版工程情境仍待覆蓋。此切片尚未部署。
- P1 存檔匯入保護：檔案超過 8 MiB 會在讀取前拒絕；讀取期間若已開始新戰局或離開，丟棄舊請求；候選戰局驗證完成前不替換當前局。V2 E2E 覆蓋有效檔下載／上傳、壞 JSON 和超大檔不污染目前戰局。舊版 fixture、其他格式損壞矩陣、重播長檔可取消跳轉仍待補。
- 配對恢復測試：`50425987214`、`50427068587`、`50428343000` 曾在同一恢復關卡逾時。將可見狀態模擬移到頁面載入前，以隔離 headless 同窗切頁的隱藏分頁事件，並保留後續明確的背景暫停測試；本機兩次通過。提交 `2b395bb` 的 `50430627068` 在 GitHub CI 通過完整房間生命週期、回復、背景暫停及離場案例，該 SHA 已部署。這是測試穩定性修正，不代表完成所有真實瀏覽器與網路環境驗收。
- 驗證記錄：`npm test` 125/125、`npm run build`、V2 桌面／多地圖／手機／平板 E2E、P2P sync／network、配對及 Worker E2E 通過。施工／退款／AI 補建／己方拆除／障礙牆固定案例通過。專項桌面拆除 UI 已驗證可指定己方建築且主城拒絕；WebRTC 長連線、多人路線阻塞與行動版工程情境待安排。

盤點日期：2026-12-18  
原始 v1.1 盤點基準：`main` HEAD `b3d6add`；其 Pages run `50270010819` 當時正在執行。
範圍：V2 公開遊戲、舊版入口、模擬器、P2P／訊號服務、素材、測試與發布流程。

## 品質判斷

目前是可玩的公開版本，使用者已回報品質試玩完成且沒有重大問題。Strict TypeScript、模擬單元測試、桌機／手機瀏覽器 E2E、Worker 測試、跨網 P2P 測試和部署流程已存在；近期古代建築圖集的十二格內容與透明格線已有瀏覽器回歸。

此處為 2026-12-18 的歷史 checkpoint：當時的 CI E2E 失敗後續仍待精確 SHA 重驗；T08 鏡像路徑分岔已由 v1.41 修正並加入固定回歸，不再是現行待辦。現在的工程優先項以本文件頂端最新版本及「優先工作與完成條件」為準。TURN 仍未配置，產品維持明確的不支援提示。

## 優先工作與完成條件

### 執行進度（2026-12-18）

- 首次載入項目已建立冷快取基準，並完成五張大 PNG 的 lossless WebP 改善：V2 啟用圖片由 15.62 MiB 降至 13.10 MiB（減少 16.1%）。390×844、4 倍 CPU、4 Mbps／150 ms 單次模擬需 35.1 秒才完成素材載入；另發現失敗請求會被算成成功，現在有具名失敗提示、重試與回歸。兩項素材回歸合計 12/12、桌機／多地圖／手機／平板 E2E、production build 通過。環境與限制見 `docs/art-load-performance-report.md`。首次載入分批／按勢力時代載入仍未完成。
- 新增分階段載入：先解碼勢力立繪開放選單，其餘戰場圖片背景下載；按開始／教學或收到真人開戰時等待完整素材。相同慢網路模擬兩次選單可操作為 10.340／10.336 秒（原單次 35.082 秒），全套素材約 34.9 秒；卡住戰場圖時仍可操作手機選單的 E2E 通過。依勢力／時代素材載入策略與不同裝置效能量測仍待完成。
- CI `50278391366` 的訓練步兵回歸未通過，未部署。後續確認 command grid 的 pointerup 零延遲重畫可能早於 click，導致卡片被拆除；新增延後 click 450ms 的回歸，換回舊 handler 會穩定失敗，修正後在 4×CPU 降速下通過。修正保留按住期間的卡片，卡片內放開只由 click 完成後重畫；觸控 click 另解除 hover 鎖定。

| 優先 | 工作 | 具體執行 | 完成證據／門檻 | 依賴 |
|---|---|---|---|---|
| P0 | Pages CI V2 E2E 穩定性 | 修正主城拆除拒絕 toast 回歸後，取得當前精確 SHA 的 Pages workflow 全綠證據。 | 最新提交的 Pages workflow 精確 SHA 全綠並完成部署；本機與 CI 對同一情境一致。 | 需提交並由 Pages workflow 執行。 |
| P1 | 核能長局與核戰平衡 | 延伸三地圖自然 AI 長局、十秒全圖攔截、多 B-2 分組和防線補充，檢查連續飽和來襲、兵力損失及長局勝負。 | 第五時代開關、科技／單位／事故、checkpoint／replay／P2P 同步回歸通過；保留多距離和多目標結果，不以單一固定兵力案例代表完整平衡。 | 核戰單位、P2P 同步和 deterministic replay 已接入。 |
| P1 | P2P 韌性與支援邊界 | 既有證據涵蓋 120 分鐘、2% 丟包及 60 分鐘、180±60 ms／8% 丟包；補齊 120 分鐘同等高壓 profile。未配置 TURN 時維持受限 NAT 提示，不把 relay 列為本計畫交付。 | 完成版精確 SHA 下，每 15 秒檢查 DataChannel、ICE、快照新鮮度及操作送達；保存 app／測試 SHA、candidate pair 與最大快照年齡。 | 現有跨網路 runner；不同 ISP 覆蓋另列未驗證。 |
| P1 | 首次載入與行動裝置效能 | 勢力兵種依使用需求載入，後期建築／民居依時代載入，核能素材依房規載入。新開局優先批次現在也必須解碼兩張海空圖集；慢網路下以遮罩進度提示等待，避免首屏船機顯示幾何備援。 | 素材回歸、跨螢幕 E2E、節流效能記錄及 build 通過；載入失敗可辨識並可重試；首屏必要素材解碼完成前不露出對應備援圖形。 | 現有瀏覽器自動化與效能量測工具。 |
| P1 | 正式素材來源資料 | 依 `src/assets/ART-PROVENANCE.json` 盤點啟用素材，記錄來源、外部輸入、尺寸／格位與 SHA；修正缺漏或錯誤標記。 | 啟用素材都有來源狀態；無法核實者明確標為未核實，不宣稱已核實。 | repo 內素材與來源文件。 |
| P1 | 存檔／重播資料完整性 | checkpoint v8→v9 遷移已實作，限舊四席根層 schema 並先驗舊 hash；v9 與 replay v1 有固定 fixture。v8 目前只有合成案例，缺真實歷史匯出 fixture；早於 v8 的 checkpoint 與 replay v1 以外格式不支援。 | 開發收尾時補實際 v8 樣本（若可取得）、hash／壞檔／舊 replay 邊界回歸，再跑本機、桌面與觸控流程。 | 先盤點歷史版本匯出格式及現有 fixture。 |
| P2 | 無障礙與瀏覽器矩陣 | 以可用瀏覽器自動化檢查鍵盤焦點、按鈕名稱、進度條讀值、縮放／減少動態效果、色彩對比與小螢幕聊天室；同步明確列出尚未覆蓋的瀏覽器。 | 已支援矩陣中的每個瀏覽器有可重跑 smoke；核心流程可用鍵盤與觸控完成；未覆蓋平台有明確標記。 | repo 內可用的瀏覽器自動化環境。 |
| P2 | 模組邊界與品質工具 | 先建立現有行為測試，再把 `src/v2/main.ts` 的畫面模板、操作事件、房間流程和戰局生命週期分模組；將模擬器、渲染、網路與 UI 設定明確介面；加入 formatter／lint 與合理的程式碼行長檢查，分階段處理，避免大規模無測試重寫。 | 每次小拆分皆通過完整 unit、Worker、V2 desktop/mobile E2E 和 build；CI 出現格式／lint gate；重構前後遊戲結果、checkpoint 與 replay hash 無非預期差異。 | 現行 Strict TypeScript 與 E2E 是基準；先整理程式碼，不先改戰鬥規則。 |
| P2 | 設計文件與現況同步 | 逐項對照遊戲入口、模擬器、README、規則狀態、設計提案與驗收報告。已發現 AI 難度設計稿保留「預設標準」，但產品依玩家回饋已預設容易；此處已先修正文案。今後功能改預設或限制時同步更新權威狀態和相應驗收文件。 | 關鍵設定（預設難度、多人傳輸／權威邊界、存檔支援、公開資料保留、素材狀態）在 UI、規則文件和驗收報告一致，並記錄最後核對的 commit／Pages run。 | `docs/規則與開發狀態.md` 為現況入口；設計計畫必須標明原始提案與實際現況。 |
| P2 | 公開服務維運 | 為公開邀請、聊天、訊號房間與分享戰績定出輸入長度、速率、過期／踢除、錯誤訊息及隱私資料保留規則；增加服務健康檢查與發布後告警／回復步驟。 | Worker 測試涵蓋濫用與限流邊界；部署有版本回讀和回復說明；玩家資料只收目前產品所需範圍。 | 沿用 Worker 現有邀請期限、限流和 privacy 說明，先盤點再調整。 |

## 建議交付順序

1. 依 v1.369 開發佇列完成核心遊戲邏輯、群島資源、核戰流程、海空勢力美術、素材來源及存檔／重播相容改動；此階段不跑測試、建置或遊戲矩陣。
2. 開發候選收斂後先推送 GitHub Pages，核對 exact SHA workflow 與公開頁面／主要素材，讓公開站呈現該候選。
3. Pages 公開版本更新後，再統一跑單元／Worker 測試、build、V2 桌面／多地圖／觸控 E2E，以及核能矩陣、P2P／多人／重播和長局工程驗證。
4. 任何驗證發現的產品缺陷回到開發佇列處理，修正後重新部署並重跑受影響驗證；TURN 未配置時持續清楚標示受限 NAT 不支援。

## 完成宣告規則

本計畫以工程改動、可重跑自動化證據、素材來源資料與精確 SHA 部署結果記錄 Codex 工作狀態。功能程式碼、單元測試或部署成功各自只證明其對應範圍。未支援的 TURN relay 必須在文件中保持清楚標示。權威工程驗收細節見 `docs/multiplayer-verification-report.md`、`docs/game-feel-usability-art-improvement-plan.md` 與 `docs/規則與開發狀態.md`。

## v1.528 AI 拓荒者空襲避難（2026-12-25，開發中）

- AI 原有拓荒者威脅迴避只看可見地面敵軍；敵方固定翼接近時沒有使用防空洞，也不會安排防空洞施工。
- AI 現在會依可見空軍與拓荒者位置判斷威脅，先把附近拓荒者送入完工防空洞；容量不足且有施工人力時，會在受威脅工人群附近增建，無法立即避難者則按空軍威脅逃離。周圍空軍離開後自動撤出防空洞。
- 未跑測試、建置、AI 對局或重播同步檢查；避難容量、施工優先級與空襲解除時機待統一驗證。

## v1.529 核爆等待期間補顯勝負畫面（2026-12-25，開發中）

- 勝負事件只在抵達時檢查 5.6 秒核爆等待；若當刻仍在演出中便跳過結果畫面，後續沒有重新檢查。多人訪客收到帶終局狀態的 checkpoint 時也未必收到本地 `win` 事件。
- Renderer loop 現在逐幀檢查終局狀態；核爆演出完成後顯示勝負，並涵蓋多人 checkpoint 還原與平手狀態。
- 未跑測試、建置或多人／重播檢查；核爆時間、終局 UI 與權威快照一致性待統一驗證。

## v1.530 重武器命中按目標領域與艦種呈現（2026-12-25，開發中）

- 重武器先前共用火焰爆點，艦船命中缺少水面反應，艦種間也難以看出衝擊差異。
- 命中尺寸依巨神兵、航母、重艦與輕艦分級；海上重擊加水柱和擴散水環，陸上重擊加塵土，並延長重武器主要爆點。新增 splash 效果已納入 checkpoint 效果型別範圍。
- 解析度回查確認 renderer 現在載入 v2：基本姿勢圖每格約 313×313，按約 192×192 繪製；非解析度不足導致放大的主要問題。紅色透明邊與素材細節／畫風仍待處理。
- 開局慢載與先載必要素材已列為第 14 項；v1.523 已把背景載入分為戰鬥單位、再世界／建築兩批並延續進度。仍待慢網路量測與部署。未執行測試、建置或發布。

## v1.531 城牆碰撞貼合實際牆段（2026-12-25，開發中）

- 城牆畫面長約 3.8 倍 radius，但移動及 A* 原本只以中心圓半徑判斷，普通部隊可從牆身或牆段端部穿過。
- 尋路格與逐步移動現在都使用由鄰接牆段推導的水平／垂直線段及半厚度；接近攻擊目標時只放行目標建築本身，避免因目標距牆近而讓路徑穿過其他牆段。沿用既有例外：友軍穿過己方城門，巨神兵及空軍越牆。
- 未跑移動、多人、重播或路徑驗證；密集轉角、斜向防線、牆段施工中與船艦近岸碰撞待統一驗證。

## v1.532 巨神兵紅色透明邊擴大清理範圍（2026-12-25，開發中）

- 素材回查顯示靜止／攻擊圖本身解析度足夠，但現有紅色像素過濾條件過嚴，可能留下低飽和紅暈。
- renderer 記憶體清理現在涵蓋更寬的純紅色範圍；攻擊排靠亮金炮焰核心建立的遮罩仍保留周圍紅光，源 WebP 不變。
- 未執行視覺回歸；須在原背景和不同縮放下確認沒有誤刪黃金裝甲與炮焰，也沒有紅邊殘留。

## v1.533 核能啟用時優先載入巨神兵與核戰素材（2026-12-25，開發中）

- 開局背景批次原本先補齊所有一般單位、世界、建築與裝飾，再開始請求巨神兵、B-2、核電廠及核能建築圖；慢網路下核能圖像可能長時間只顯示 fallback。
- 核能房規開啟時，背景載入改為核能專用素材 → 其他戰鬥單位 → 世界／建築裝飾；三段共用 0–100% 進度，不重設進度。房規關閉仍跳過核能素材。
- 未執行慢網路量測或核戰實機檢視；核能開關在背景載入期間切換的進度連續性待統一驗證。

## v1.534 船艦 A* 邊線檢查近岸切角（2026-12-25，開發中）

- 船艦 A* 尋路只確認相鄰格中心可通行；兩個安全格中心間的斜向邊可能仍切過海岸或障礙物，實際船身遇阻後就反覆避讓／重規劃。
- A* 現在也檢查每條海上格邊的中間路段，海域線段每 12 單位取樣；原位置本身無效時保留第一步脫困空間，其餘路段須完整通過碰撞與地形檢查。路線簡化亦沿用更密的海上取樣。
- 未跑船艦移動或地圖驗證；岸線、近岸建築、窄水道及被困船初始脫困待統一驗證。

## v1.535 航母圖集提早背景解碼（2026-12-25，開發中）

- 航母專用 WebP 只在第一艘航母實際繪製時才由 renderer 請求；即使其他核心素材已完成，第一次出場仍可能先顯示幾何備援。這張圖也用於指揮卡與選取特寫。
- 將 renderer 實際繪製的 `carrierImage` 加進開局放行後的背景戰鬥圖批次，計入載入進度，避免另建 Image 重複解碼；慢網路下仍不阻擋開局。
- 未做航母首次出場和 UI 圖像回歸；下載失敗時的 lazy-art 重試和進度錯誤提示待統一驗證。

## v1.536 航母圖片失敗後可重新請求（2026-12-25，開發中）

- 航母圖已加入背景批次，但背景請求失敗後的通用重試清單漏了 `carrierImage`；玩家按重試仍會留在失敗狀態。
- renderer 的重試圖片清單現在也包含航母專用 WebP，沿用原 Image 物件重新請求並解碼。
- 未執行離線／失敗網路重試流程；載入恢復和 UI 提示待統一驗證。

## v1.537 海空素材在首幀後立即高優先載入（2026-12-25，開發中）

- 驗收回報：素材載入較慢，遊戲剛開始常先看到 SVG／備援圖形。保留開局必需的地形、資源、建築和當局勢力部隊解碼閘門；早期船艦與海空圖在第一幀放行後立即以高優先背景批次下載、解碼，避免等到低優先大批素材後方才請求，也不阻擋首幀開放。
- 其他勢力、後期時代、裝飾和非首幀專用素材仍走後續背景批次，進度分段連續並保留失敗重試提示。未執行測試、建置、慢網路量測或發布；開局遮罩是否覆蓋所有會顯示備援圖形的首屏內容，待統一驗證。

## v1.538 新指令立即取代船艦舊航線（2026-12-25，開發中）

- 海上 A* 航線保留到新目標與舊目標相差超過 48 單位；在窄水道或近岸轉向失敗時，玩家改點相鄰安全位置仍可能沿舊航點繞行。待重試的停滯航線也會沿用舊路徑狀態。
- 有效新指令現在立即清除受命單位的航線、進度追蹤與重試冷卻，下一個模擬 tick 依新目標重新尋路；涵蓋移動、攻擊、巡邏、守衛及拆除指令。
- 未執行船艦路徑、多人同步或 replay 驗證；附近目標連續改令、窄水道脫困和既有航線清除時機待統一驗證。

## v1.539 巨神兵透明邊清理涵蓋較淡紅色外溢（2026-12-25，開發中）

- 現行圖集仍可見紅色外溢；先前清理條件只抓高飽和、低綠低藍的純紅像素，部分邊緣抗鋸齒較淡的紅色仍留下。
- 紅色清理範圍現在涵蓋較低亮度及較高綠／藍通道的紅色像素；炮焰附近亮白金核心遮罩仍保護攻擊火光。
- 本輪重新生成的圖集仍帶紅邊，因此沒有替換原圖；其高光與裝甲可讀性較佳，但不能當成已完成素材。未跑畫面回歸，需確認不同背景／縮放下紅邊減少且灰白甲、金色細節與炮焰未受損。

## v1.540 巨神兵細節圖集 v3 接入（2026-12-25，開發中）

- 新版 1254×1254 透明 4×4 圖集保留待機、攻擊、受擊、倒下列及四向欄位；相較 v2 提高裝甲邊緣與材料明暗辨識度，原 v2 檔案保留作為來源歷史。
- Renderer 現在使用 v3，沿用高解析度縮放及紅色透明邊清理；WebP quality 92／alpha quality 100，檔案約 614 KB。素材來源和 SHA 已記錄在 ART-SOURCES 與 ART-PROVENANCE。
- 尚未以實際 Canvas 縮放檢視清邊後炮焰、裝甲細節和尺寸；未跑測試、建置或發布，待統一視覺驗證。

## v1.541 巨神兵炮焰暖色外溢遮罩（2026-12-25，開發中）

- v3 攻擊格除了紅色外溢，還有明顯黃紅色大片光暈；既有 chroma 清理只刪紅色，外溢黃光會保留並壓住機甲輪廓。
- 記憶體清理新增攻擊格暖色外溢辨識，只保留白金炮口核心周圍的短光暈遮罩；貼近不透明裝甲像素的暖色仍保留，離開機體輪廓的暖紅色外溢設為透明。其他姿勢和步態不受這項攻擊格規則影響。
- 未執行 Canvas 畫面驗證；炮焰核心保留範圍、金色裝甲不誤刪與縮放邊緣待統一視覺回歸。

## v1.542 開發候選已部署，進入統一驗證階段（2026-12-25）

- commit `0cf14ddd0541abf93dd66887fcd1a599003ecb39` 的 Pages workflow `51659665958` 已成功；該 SHA 的 build 與 metadata gate 通過。公開首頁 HTTP 200，頁面 JS 引用巨神兵 v3、早期船艦與海空圖，巨神兵 v3 WebP 公開 HTTP 200。
- 該部署包含船艦新指令清路線、群島補木、核能時代與核爆流程、AI／海空／牆門改動、載入分批，以及聲音、屍體與動畫素材更新。統一單元、服務、桌面／多地圖／觸控、多人同步與重播驗證尚未執行；下一步對已部署候選集中驗證，缺陷回到開發並重新發布。

## v1.543 首屏船機素材納入開局優先批次（2026-12-25，開發中）

- 試玩回報：素材載入慢，開場會先看到向量般的幾何備援；調查發現早期船艦與海空圖集被排在戰場開放後下載。
- 兩張海空圖集已加入 `OPENING_CORE_GAME_ART_URLS`，由開局遮罩進度條先行下載與解碼，再顯示首屏；較後期時代、裝飾和其他陣營素材仍在背景載入。進度標籤同步說明正在準備首屏海空素材。
- 同步修正本局載入候選的航母插畫登錄、巨神兵卡片改指向 v3 高解析圖集，並清理已退役圖集的 provenance 活躍記錄與過時美術回歸定義。
- 前一已部署 SHA `b9ea48f34243eba3423a84a74a151f85d1cc3e9f` 的 unified validation run `51660157540` 失敗：25 項單元／服務案例未通過，E2E 與後續矩陣因此跳過。此修正尚未 build、發布或重跑驗證；先發布新 SHA，再對該 SHA 統一驗證，並處理其餘模擬回歸。

## v1.544 驗證回歸追蹤（2026-12-25，開發中）

- v1.543 的精確 SHA `87f8ae518f212e52a58bf7a95fcf94ceaad1d114` 已由 Pages run `51660875874` 發布，公開 JS bundle 包含兩張首屏海空圖與巨神兵 v3；驗證 run `51660981269` 仍失敗，剩 21 項單元／服務案例未通過，E2E 與平衡矩陣被跳過。
- 素材登錄回歸指出牆與門由 Canvas 連接幾何繪製，非圖集／獨立圖檔。加入明確 procedural-building art 登錄並納入清冊回歸；其餘 20 項涉及巨神兵越牆、靠岸導航、採集／廢墟回收、AI 經濟／海戰／登陸與核戰防空，尚未釐清共同原因。
- 下一步優先沿單位移動與 AI 命令流程追查多項模擬失敗，補完修正後發布新 SHA，再統一跑驗證；目前只完成必要產品 build，沒有本機測試。

## v1.545 移動終點與緊急反制生產修正（2026-12-25，開發中）

- 尋路改用牆／建築實際碰撞線後，工人前往資源節點附近的資源建築或交付點時不一定有 `targetId`；碰撞圈可能阻止最後一段接近。現在僅在命令終點本身落在該建築的停止距離內、且單位正接近時放行最後碰撞圈，其他建築碰撞照常阻擋。
- 困難 AI 遇到主城 520 單位內的可見騎兵時，反制步兵不再被一般升時代／海軍儲備條件攔住；仍須能實際支付兵種成本。巨神兵越牆回歸等待時間調整為符合其 30 速度的行程距離。
- 已完成發布用 `npm run build`；未執行本機測試。這些改動尚未發布。其餘失敗包含靠岸路徑、AI 發展與海戰、核戰截擊，仍待沿各自主因追查。

## v1.546 海軍轉向尺度依艦型收斂（2026-12-25，開發中）

- 船隻靠岸回歸持續失敗；海軍旋回半徑為 195–390 世界單位，使小船反轉需很長航段，貼岸投影目標可導致長時間盤旋。
- 海軍轉向半徑下修並按艇／輕艦／重艦分級（70–245）；逐 tick 曲率仍由船速與半徑共同限制，保留連續轉向，不做瞬間改朝向。
- 下次發布 build 已通過；未執行測試，改動仍在本地。發布後須一起確認靠岸、窄水道、避障與不同船型轉向。

## v1.547 預先快取移動目標建築（2026-12-25，開發中）

- v1.545 為工人抵達建築旁交付／施工增加終點碰撞例外；第一次寫法在每次 A* 候選格上重算哪座建築貼近終點，會放大 AI 長局的尋路成本。
- 每次移動只在起始時判定一次命令終點對應的非牆建築 ID，直行碰撞與 A* 都讀取同一結果；狹窄牆門碰撞與其他建築避障條件不變。
- SHA `5cccb66` 的驗證 run `51662339586` 已執行約 10 分鐘且仍在 unit/service step；SHA `f58130b` 的新驗證 `51663777013` 也進入該步驟。尚未有終態；本地快取修正尚未 build／發布。

## v1.548 首屏素材請求優先於背景（2026-12-25，已部署）

- 進度條與素材分批已存在，但通用預載器建立的 Image 沒有按載入階段指定瀏覽器請求優先權；首屏與背景批次可能在網路排程上競爭。
- 首頁、開局與戰場放行素材設定 high；後續背景及延後素材設定 low。沿用現有 Image 物件與解碼進度，不另建重複圖片，也不改變開局必需素材完成後才進戰場的條件。
- SHA `2eb7226ec5f5d5aa05280c21538cf553ce72d127` 的 Pages run `51664554902` 成功，公開 bundle 已確認 high／low 設定；production build 通過。
- 精確 SHA 統一驗證 run `51664692679` 失敗：單元／服務案例 194/205 通過、11 項失敗；E2E 與後續矩陣未執行。船艦轉向測例仍按舊半徑、近岸行為、AI 反制／經濟及核戰攔截需修正；舊 SHA `5dc4572` run `51664118792` 已取消。

## v1.549 船艦靠岸目標按船體尺寸外移（2026-12-25，開發中）

- 玩家點選岸邊時，所有艦型共用 45 世界單位的海上目標投影；大型船的碰撞半徑更大，近岸停止位置仍可能過於貼近淺水區。
- 船艦移動、巡邏／守衛點、玩家運輸船卸載目標、船廠集合點，以及 AI 群島運輸／登陸航點改用艦型安全距岸值：一般艦艇 60，航母 83；投影後仍按既有海岸幾何及海上可通行檢查。
- production build 通過；沒有執行測試。既有轉向半徑斷言已對齊 v1.546 的艦型半徑，近岸案例與群島海岸回歸仍待統一驗證。

## v1.550 困難 AI 騎兵近城時增加步兵反制名額（2026-12-25，開發中）

- 精確 SHA `2eb7226` 驗證的困難 AI 案例仍未訓練步兵；緊急花費通道已存在，但一般反制目標數剛好等於目前兵力時，近城騎兵威脅仍不會觸發增援。
- 可見騎兵進入主城 520 單位範圍時，困難 AI 的步兵反制目標至少比現有加排隊數多一名（最多五名）；只有能支付步兵成本才立即訓練，普通經濟儲備條件仍用於非緊急反制。
- 尚未執行測試或 build；既有困難 AI 反制案例納入後續統一驗證。

## v1.551 AI 防禦與金屬經濟搶修（2026-12-25，開發中）

- CI 暴露兩個 AI 行為缺口：遭近城威脅時施工派工只看閒置拓荒者，採集中的拓荒者沒有被暫時調度；金屬庫存 400 時，第二礦坑目標已達但舊的低於 300 門檻又擋住建造。
- 敵軍逼近時，AI 會先釋放同島／同陸域最近的可用拓荒者施工防禦塔；工業時代金屬低於 420 時，第二座礦坑條件直接依短缺目標觸發。
- production build 通過；沒有執行測試。防禦塔選址、工人採集恢復、第二礦坑選址及 AI 長局結果待後續統一驗證。

## v1.552 首屏後海空與核能素材請求維持高優先（2026-12-25，開發中）

- 使用者回報開場仍常看到向量感的備援圖。追查載入器發現：海空素材雖先被標成 high，交給通用背景階段後又被覆寫為 low；核能房規啟用時也遭同樣降級。首屏後的背景批次另等待 idle callback，最長延後 350 ms 才起請求。
- 載入器新增明確請求優先參數；早期船機及啟用中的核能專用圖維持 high，其他背景／後期素材保持 low。首屏核心就緒後立即開啟非同步背景批次，讓選單繼續操作而海空圖盡早下載，進度條仍顯示實際解碼進度。
- production build 通過；尚未慢網路量測或發布。需於整體開發候選收斂後，對照首屏幾何備援出現時長、請求優先序與低頻寬進度表現。

## v1.553 核警報中的截擊機加快連續射擊（2026-12-25，開發中）

- 已部署 SHA `2eb7226` 的核攔截案例指出，攔截機在 B-2 十秒投彈倒數內雖已接敵，射擊節奏仍可能太慢，導致後續波次或玩家直控截擊未能及時擊落目標。
- 對正追蹤已裝彈且核倒數中的 B-2 的截擊機，攻擊計時以 1.35 倍速度遞減，並將該次射擊間隔縮短至單位原冷卻的 70%；非核攔截與其他戰鬥節奏不變。
- v1.554 合併 production build 通過；未跑測試或多人／重播檢查。單機攔截、連續波次和核爆時序待統一驗證。

## v1.554 群島軍用運輸航點採實際岸線投影（2026-12-25，開發中）

- 標準 AI 群島局未能在總攻前建立外島灘頭。軍用運輸路線仍以平滑橢圓推算出發海域、卸載陸點及目標海域；實際岸線有自然波動，推算點可能淺水不通行，船因此停在航點外。
- 三種航點改用共用 `coastalPoint` 按實際海岸形狀投影；出發／目標海點按運輸船 60 單位安全距岸，卸載陸點保留 80 單位陸上距岸。路線到中途中心點的避障機制不變。
- production build 通過；未跑測試。須納入統一群島灘頭、裝卸、返航、窄水道及不同起始島檢查。

## v1.555 防禦塔受阻時回退主城周邊選址（2026-12-25，開發中）

- 可見敵軍觸發緊急防禦塔後，AI 先嘗試威脅方向的原始工地及周圍候選；若被既有建築、海岸或領土邊界擋住，原選址錨點可能讓整批候選無效。
- 防禦塔與戰略建築同樣加入主城作為第二選址錨點；受威脅方向建地失敗時，會繼續在主城周圍尋找可建位置，不改變塔的數量目標或資源儲備。
- production build 通過；未跑測試。防禦塔派工與阻塞選址情境待統一驗證。

## v1.556 首頁與首幀素材並行預載（2026-12-25，開發中）

- 使用者再次回報：素材載入慢，剛開始常先看到 SVG／簡化圖，要求記入待改善並優先載入立即會用的素材，其餘素材再慢慢載入。
- 原流程必須等首頁主視覺與陣營肖像解碼完成才開始請求本局陣營單位、建築、地形及資源圖，兩批必要素材串行等待。現在在首頁批次開始時，同步以高優先請求本局首幀必要素材；首頁進度仍只報告首頁圖片，首頁開放後再顯示首幀批次進度，遊戲仍等首幀素材解碼完成才開始。
- 其他時代、非本局勢力、節慶及專用素材仍使用非阻擋背景載入。未測試、未建置、未發布；慢網路首頁可操作時間與首戰 SVG 備援暴露時間待候選收斂後統一量測。

## v1.557 核警報攔截速度與可達性判定一致（2026-12-25，開發中）

- 既有核戰回歸案例顯示攔截機已派遣但未能在投彈倒數內阻止目標；派遣可達性模擬與實際追擊目前使用 1.2 倍速度，仍可能錯估緊急攔截到達時間。
- 抽出核警報截擊速度倍率為 1.4，讓可達性預測與實際追擊採用同一倍率；核警報中的加速射擊節奏維持原值。
- 未測試或建置；間隔波次及跨圖對角核打擊案例待統一驗證。

## v1.558 核能截擊機補員時固定既有防線分組（2026-12-25，開發中）

- 已部署 SHA `2eb7226` 的統一驗證中，三地圖核能長局案例 #103 在截擊機全損並補回六架後，仍未能讓攔截機守住指定哨點。來源邏輯依每次 AI 回合的 ID 排序和當下總數重新切半；生產補員逐架增加時，已在移動的攔截機會被改派另一哨點。
- 現在先保留仍貼近既有哨點的攔截機分組；沒有既有分組的新機，依兩側已分派數量、飛行距離及固定索引依序補到人較少的哨點。核警報接敵時仍保留攔截目標，威脅解除後回到已分配哨點。
- 未執行測試或建置；三地圖核能長局補員案例及核警報期間目標保留待候選收斂後統一驗證。

## v1.559 巨神兵全新造型圖集候選判退（2026-12-25，開發中）

- 重新檢視現用 1254×1254 姿勢 atlas 與 1448×1086 步態 atlas，確認可見缺陷主要是透明邊紅／黃外溢及素材造型收斂，不是原始像素尺寸不足。
- 內建 imagegen 先後產生參考版與全新原創 4×4 巨神兵圖集；參考版沿用舊造型且紅邊仍在，全新造型雖有較清楚的裝甲輪廓，仍帶紅／黃外溢。再要求只清透明邊的編輯稿破壞背景透明與細節，仍殘留彩邊。所有候選留在 generated_images 目錄，不納入遊戲、不覆蓋現用圖集。
- 巨神兵造型、乾淨透明邊、方向步態與遊戲內縮放觀感仍未完成；繼續其他遊戲開發，避免把已知不合格的生成稿當成修正。

## v1.560 巨神兵選取特寫方向對齊並放大桌面顯示（2026-12-25，開發中）

- 檢查左下角巨神兵特寫後，發現其朝向欄位公式與 Renderer 的四方向圖集排序相反；選取時會顯示不符合戰場朝向的側面／背面內容，造成特寫看起來不相干。
- 特寫改採 Renderer 相同的方向欄公式；寬度至少 921px 的桌面 HUD 將特寫從 128×116 放大為 148×134 CSS px，並加寬選取區，保留平板原有版面。
- 未跑畫面檢查、測試或建置；巨神兵不同航向特寫及桌面／平板 HUD 版面待統一驗證。

## v1.561 困難 AI 近城騎兵威脅直接觸發步兵反制（2026-12-25，開發中）

- 已部署 SHA `2eb7226` 的統一驗證案例 #60 顯示困難 AI 看見多名敵方騎兵仍未補充步兵。原本雖提高反制名額，但步兵候選仍須通過一般反制分數 `>0.6`；兩名近城騎兵的克制分數可能低於門檻，緊急名額因此沒有實際訓練。
- 困難 AI 主城 520 單位內出現可見騎兵時，改優先選可用步兵候選並略過一般分數門檻；仍要求步兵生產建築可用、低於最多五名目標且資源足以支付。
- 未執行測試或建置；既有騎兵反制案例及一般反制分數分派待統一驗證。

## v1.562 開局遮罩延續到首戰素材就緒並提供失敗重試（2026-12-25，開發中）

- 新一輪實測回報指出，首頁圖片先完成後，首戰部隊／場景素材仍在下載時，靜態啟動遮罩已被撤下；這段空窗會露出尚未完成的 SVG／Canvas 簡化備援。
- 啟動遮罩現在維持到首頁、本局勢力與首幀戰場圖像都由實際 Renderer 圖片物件解碼完成；同一進度條連續顯示首頁及首戰素材批次。任一必要批次失敗時保留遮罩並提供重新整備按鈕，直接重用既有重試流程。
- 其他素材仍在戰場開放後背景載入，不增加其阻塞；未跑測試、建置或慢速網路量測，發布與首屏完整性待候選收斂。

## v1.563 巨神兵清除半透明暖色邊緣殘影（2026-12-25，開發中）

- 實際檢視現用 v3 姿勢圖與 v2 步態圖，紅、黃彩邊仍明顯；兩個新生成的 4×4 候選也重現相同外溢，未放進產品、未覆蓋原素材。
- Renderer 的記憶體 Canvas 清理增加低透明度暖紅／黃像素條件，只移除 alpha≤112、偏紅且低藍通道的外緣點；飽和紅規則和攻擊炮焰遮罩維持，較高不透明度金色裝甲保留。
- 不改寫 WebP 源檔；未做實際戰場畫面確認或測試，需在不同背景、縮放及攻擊姿勢檢查彩邊是否減少且裝甲／炮焰未受損。

## v1.564 核爆演出與終局等待共用時長（2026-12-25，開發中）

- Renderer 蘑菇雲動畫用 5.6 秒正規化生命週期；主程式本機與多人事件處理另外硬寫 5600ms，後續調整演出可能讓勝負面板提早蓋上效果。
- 匯出單一 `NUCLEAR_BLAST_DURATION_SECONDS`，Renderer 特效時序與本機／遠端結算閘門都取用同一值。沒有改變目前演出長度。
- 未跑測試、建置或多人／重播驗證；仍需確認實際爆炸效果完成後才顯示結算。

## v1.565 船艦距蜿蜒海岸按法線保留船體淨距（2026-12-25，開發中）

- 海峽／大陸圖的 `coastDistance` 舊值是固定 x 的垂直座標差；海岸線彎曲處垂直距離會大於實際最短岸距，船體半徑安全判定可能放行貼岸路點。海面命令投影也使用同一個垂直 margin。
- 非群島海岸距離改以海岸曲線局部法線估算；船艦命令投影與出港點沿法線放置，船體有效地形與 A* 節點皆要求法線淨距至少為該船碰撞半徑加 7。群島海岸演算法維持既有橢圓岸線計算。
- 未跑測試、建置或導航模擬；須在海峽／大陸曲折岸線、不同船型、靠岸攻擊點及港口出港情境統一驗證。

## v1.566 長船體依航向計算岸邊淨距（2026-12-25，開發中）

- 玩家回報船舶仍會卡岸；先前只用船體碰撞半徑代表船寬，未計入艦首／艦尾沿海岸法線伸出的長度，船身斜向或朝岸轉彎時中心點安全仍可能讓船殼貼岸。
- 為各船型加入約半船長資料，按航向與局部海岸法線計算矩形船體的投影淨距；A* 未定航向的節點仍以船寬判定，已定向的直線視線、前探、轉向及脫困步驟則按該段航向檢查。近岸目的地投影提高到可容納船長的距岸位置。
- 尚未執行導航模擬或其他驗證；海峽／大陸、群島、窄道、各船型轉向及港口出港仍列入最後統一驗證。

## v1.567 素材慢載回報持續列為開發項目（2026-12-25，開發中）

- 最新驗收回報：素材載入慢時開局常先顯示 SVG 簡化圖；載入進度條可告知等待狀況，也要先載立即需要的素材，再背景載入後續素材。
- 專案已按首頁、首戰首幀、背景共用、核能及其他時代分批載入，啟動遮罩與進度資訊也已接入；本次回報表示使用體感尚未收斂，因此保留為未完成開發項目，不以已有進度條結案。
- 後續沿首屏素材與實際 SVG 備援來源追查剩餘阻塞／延遲替換，縮短首頁與開局等待並讓進度階段可辨識；未做慢網路量測、測試、建置或發布。

## v1.568 首頁與首戰素材共用實際解碼進度（2026-12-25，開發中）

- 首頁主視覺／勢力肖像及首戰勢力／核心圖像原本分兩次 await；首戰請求雖已並行發出，圖片 decode 與進度計數仍在首頁批次結束後才接手，容易讓開場等待看起來分段且漏報已同步工作的首戰進度。
- 將首頁及首幀必需 URL 合成單一高優先批次，同時等待所有實際圖片解碼並以一條進度列回報總完成數；其餘時代、裝飾與共用圖像仍在戰場開放後背景載入。
- 尚未慢網路量測或畫面驗證；總下載量與實際開場時間變化待統一驗證，仍須追查哪些既有延遲素材會顯示簡化備援。

## v1.569 開局後再載入專用海空圖集（2026-12-25，開發中）

- 兩張海空專用 atlas（早期船與通用海空單位）合計約 966 KiB，原本仍列在首戰遮罩必須解碼的核心批次，雖然新戰局只會立即需要陸軍與開局建築／地形／資源素材。
- 將海空圖集移到開局後第一個高優先背景批次；船艦及飛機在專用圖集載入前沿用已就緒的勢力單位 atlas 正式圖像，專用圖集解碼後再切換到俯視船／機素材。開局阻塞下載移除這兩張圖，並保留背景進度追蹤。
- 尚未量測慢網路開戰時間或檢查實際海空切換畫面；若未就緒時 fallback 也出現簡化圖，需再沿繪製路徑修正。

## v1.570 專用海空素材改用高品質 WebP 傳輸檔（2026-12-25，開發中）

- 兩張已移至開局後背景載入的海空圖集原為透明 PNG，合計約 966 KiB；即使不再阻塞開局，慢網路下專用俯視船機圖仍較晚完成。
- 保留 1254×1254 及透明通道，使用 libwebp q96 建立獨立 WebP 衍生素材並更新載入路徑；來源 PNG 保留作原始美術來源。逐圖並排檢視，船體／機翼輪廓、朝向與小細節沒有可見變動。兩檔合計約 313 KiB，少約 652 KiB（67.5%）。
- 未做遊戲畫面、慢網路或效能驗證；需於最後整體驗證確認首屏進度、背景海空切換、透明邊緣與不同縮放品質。

## v1.571 首頁勢力肖像改用高品質 WebP 傳輸檔（2026-12-25，開發中）

- 首頁必載的三勢力肖像圖集約 1,564 KiB，載入門檻已正確等它解碼，但過大的傳輸檔仍延長首頁與開局準備等待。
- 以 q96 建立 2172×724 透明 WebP 衍生檔，保留 RGB／alpha 細節與既有 CSS 三等分裁切；整圖並排未見五官、髮絲、裝甲或服飾細節改變。傳輸量降至 659 KiB，減少 57.9%；原圖保留並記錄來源、格式與 SHA-256。
- 未確認首頁實際顯示大小、透明邊緣和低網速等待時間；仍待最後整體畫面及效能驗證。

## v1.572 巨神兵高解析替代圖未通過素材檢視（2026-12-25，開發中）

- 針對巨神兵造型與動作不足生成 4×4 新姿勢候選，攻擊格改為四個不同方向與姿勢；整體機甲細節較現稿豐富。
- 原稿與一次清邊修訂都仍有明顯紅／黃外溢光暈，輸出仍約 1280×1280，沒有提高到預期 2048×2048。候選不接入遊戲，不覆蓋現行素材；巨神兵造型、透明邊與解析度疑慮繼續列為未完成開發。
- 同一輪重新整理素材慢載回報：首頁／首戰進度與分階段載入已存在，但玩家實測仍常先看到 SVG／簡化圖；必須沿真實顯示路徑再找出延遲替換來源，並改善首頁可操作時間及首戰正式素材到位速度。尚未慢網路量測、測試、建置或發布。

## v1.573 首戰地景裝飾納入開局必要素材（2026-12-25，開發中）

- Renderer 會在第一幀繪製地景樹木、灌木與枯木，但 landscape atlas 原列背景批次；戰場開放時可能先缺少完整地景素材，之後才補畫。
- 將 landscape atlas（約 303 KiB）移入首幀高優先解碼批次，並從延後／背景清單移除，與本局建築、資源、地表紋理一同由啟動進度遮罩管理。這會稍增開局必載量，但消除地圖裝飾延遲補齊；後期時代及海空素材仍背景載入。
- 尚未驗證地景素材出現時間或總等待變化；玩家回報的 SVG／簡化圖來源仍要繼續追查。

## v1.574 航母近岸目標淨距覆蓋船體投影（2026-12-25，開發中）

- 依目前航向計算的海岸碰撞淨距，航母正對岸時需要半船長 156 + 半船寬 38 + 7 的餘量；但無航向的 command 目標投影曾只留 83／165，目的地可能通過中心點投影卻被移動碰撞守門拒絕，形成近岸滯留。
- 將無航向海上目標的岸距下限改為最壞船體投影，保留一般船原有 60 單位底線；長船／航母按各自半長與半寬計算。尚未跑導航案例或測試，需在群島與蜿蜒海岸統一驗證。

## v1.575 首頁與首戰載入閘門分開（2026-12-25，開發中）

- 原開機遮罩等首頁肖像／主視覺和首戰部隊、建築、地表圖集全部解碼後才開放首頁；首戰圖集較大時，玩家連選勢力與模式的首頁都要一起等。
- 改為先等待首頁主視覺與勢力肖像，使首頁先可操作；同時以高優先請求首戰素材。開戰按鈕、教學及多人 checkpoint 仍透過同一 opening-art 等待閘門，未解碼完成不建立戰場；等待期間顯示首戰素材進度。其他時代及裝飾延後背景載入。
- 尚未量測首頁可操作時間、低網速行為、重試與多人接戰流程；玩家回報的簡化備援來源仍需追查，未跑測試／建置／發布。

## v1.576 首頁背景顯示首戰素材進度（2026-12-25，開發中）

- 首頁與首戰載入分流後，首戰圖集在首頁背景繼續高優先解碼，但原先沒有可見進度；玩家只有點開戰才看到剩餘工作。
- 首戰 priority 批次現在在首頁角落顯示非阻擋進度條與解碼數，完成後自動收起；必要素材失敗仍切回明確錯誤及重新整備按鈕。開戰 gate 保持不變，未就緒不建立戰場。
- 未驗證首頁互動、進度更新、錯誤重試或低網速體感；尚未測試／建置／發布。

## v1.577 等待首戰圖像時合併重複開戰命令（2026-12-25，開發中）

- 首戰 progress 以非阻擋方式顯示後，開戰按鈕仍可操作；短時間重複點擊會建立多個等待者，圖像到位後可能重複初始化戰局。
- 為素材閘門加入單一待啟動戰局請求；後續點擊只更新待啟動設定，不再附加另一個等待者。必要素材失敗時保留待啟動請求，按重新整備並載入成功後接續啟動。
- 尚未驗證重複點擊、素材失敗後重試或線上／教學切換流程；未跑測試／建置／發布。

## v1.578 專用單位圖載入時先顯示正式勢力圖集（2026-12-25，開發中）

- 航母、B-2、巨神兵及防空車的專用圖像延後／背景載入；其單位先出現時，`unitSprite` 回報未繪製，外層 Renderer 便畫低細節 Canvas 幾何備援，造成玩家看到與正式美術差距很大的簡化形狀。
- 專用圖未解碼完成時，暫以已載入勢力圖集中的戰艦、轟炸機或火砲 sprite 繪製；專用素材完成後仍自動切回專屬插畫，下載失敗也保留正式圖集備援，不新增載入阻塞。
- 尚未確認各專用圖與 atlas 替代圖切換外觀、透明邊和尺寸；未跑測試／建置／發布。

## v1.579 船艦引擎循環使用低通音色（2026-12-25，開發中）

- 車輛與船艦移動原本共用 Kenney CC0 車輛引擎 loop，只以播放速度區分，連續移動時船聲仍近似陸上車輛。
- 船艦 loop 改接低通濾波器並保留較慢播放速度；陸上車輛與飛機音源路徑不變，沒有生成或引入新錄音。
- 未做聽感／音量回歸；新船舶及其他戰鬥錄音仍待 Sound 生成工具可用後補充，未跑測試／建置／發布。

## v1.580 重型與海空單位依傷勢顯示煙霧與火花（2026-12-25，開發中）

- 戰鬥單位受傷後原本以血條及短暫命中閃光呈現；離開命中瞬間後，重型載具和飛機沒有持續損傷狀態效果。
- 重型陸海單位、飛機低於 58% 耐久後依血量呈現輕量上升煙霧；低於 22% 時再加上小型火花，全部只由現有單位耐久及 Renderer 時間繪製，不改模擬、重播或多人狀態。
- 未確認不同縮放、背景與多單位同時受損時的可見度／效能；未跑測試／建置／發布。

## v1.581 確保受損煙霧與火花顯示在單位素材上方（2026-12-25，開發中）

- 靜態檢視 v1.580 繪製順序發現，煙霧／火花在正式單位 sprite 前繪製，火花有機會被機體完全遮住，低血量回饋不夠明確。
- 將受損煙霧與火花移到正式 sprite／幾何備援之後繪製，使效果從單位輪廓上方可見；命中火光與槍口焰維持既有順序。
- 尚未確認效果與不同單位輪廓的遮擋關係、尺寸和效能；未跑測試／建置／發布。

## v1.582 巨神兵透明邊候選再次判退（2026-12-25，開發中）

- 以目前姿勢 atlas 為參考重製透明 PNG 候選，輸出仍為 1254×1254，紅／黃外溢邊緣也仍明顯，無法改善來源圖集的解析度與乾淨度問題。
- 候選不接入、不覆蓋現有姿勢圖；既有 Renderer 清邊及原素材保持不變，繼續以程式收斂巨神兵動作並保留美術重做需求。

## v1.583 巨神兵攻擊加入後仰蓄力、前衝與收勢（2026-12-25，開發中）

- 目前攻擊姿勢每次只用一張延伸手臂圖，原有位移在整個攻擊週期對稱前衝回收，缺少蓄力及出擊節奏。
- Renderer 將攻擊位移拆成短後仰蓄力、快速前衝和緩和收勢三段，使現有方向姿勢呈現較明確的重擊重量；不改攻擊命中 tick、冷卻或模擬狀態。
- 未確認不同朝向、畫面縮放及命中時點對齊；未跑測試／建置／發布。

## v1.584 首戰必載圖集減少傳輸量（2026-12-25，開發中）

- 使用者再次回報首局素材載入慢，常先看到 SVG／簡化圖，要求把開場必要素材優先載入並記錄待改善項目。分階段進度與首幀閘門已存在，但建築圖集約 1.91 MB、三勢力單位圖集各約 1.41–1.51 MB，仍讓慢網路首局等待偏長。
- 對四張維持原像素尺寸的首戰圖集以 WebP 品質 96 重新編碼；建築 atlas 由 1,910,110 降至 893,060 bytes，三勢力 atlas 合計由 4,355,646 降至 2,073,046 bytes，首戰這四張由 6,265,756 降至 2,966,106 bytes，減少約 52.7%。圖集格位、alpha 通道及渲染路徑不變，未修改非開場素材。
- 巨神兵 v3 圖集是 1254×1254，四乘四每格約 313×313；對當前戰場單位顯示尺寸而言，解析度不足不是主要問題，現用圖可見的紅／黃透明邊污染更突出。新生成清邊候選仍保留彩邊，因此不納入產品；巨神兵美術品質問題維持未完成。
- 未跑測試、建置、效能量測或發布；圖像可見品質與 alpha 混色需在最後統一驗證。素材慢載仍是開發項目，需繼續收斂其他本局會用到的資源等待與簡化圖替代路徑。

## v1.585 首戰共用地景與資源圖集再壓縮（2026-12-25，開發中）

- v1.584 已降低建築及本局勢力單位圖集，但首戰閘門仍等待地景、資源和海陸紋理三張共用圖像解碼；原圖總量約 931 KiB。
- 這三張圖源本身已是 WebP，q96 反而增加檔案大小；改用 q85 重編並逐張檢視，樹木／礦物主體細節、海陸紋理及圖集排布沒有明顯變化。三檔總量由 931,186 降至 826,150 bytes，減少 105,036 bytes（約 11.3%）。
- 七張首戰必載圖像合計由 7,196,942 降至 3,792,256 bytes（約 -47.3%）；分別保留原像素尺寸、atlas 格位和 alpha。未跑測試、建置、效能量測或發布；不同顯示尺寸的細節保真與慢網路實際等待時間仍待最後驗證。

## v1.586 首頁主視覺減少解碼等待（2026-12-25，開發中）

- 首頁主視覺與勢力肖像解碼完成後才開放首頁；橫式及直式主視覺原合計 625,796 bytes，是首頁可操作前仍須等待的素材。
- 兩張主視覺以 q85 WebP 重新編碼，合計降至 483,864 bytes（減少 141,932 bytes，約 22.7%）；並排檢視標題、人物及艦艇細節沒有明顯退化，原尺寸與 responsive picture 路徑不變。
- 未跑首頁載入量測、測試、建置或發布；手機／桌面實際畫質、低速網路等待與開戰首屏仍待統一驗證。

## v1.587 巨神兵所有姿勢依裝甲連通性清除彩邊（2026-12-25，開發中）

- 現行巨神兵清邊只對站立／受擊／倒地姿勢移除低 alpha 紅邊，暖黃彩邊鄰接判定僅套用攻擊列；其他姿勢外側仍可能露出生成時的紅黃光暈。
- Renderer 改為整張姿勢圖集建立不受紅黃污染的高不透明裝甲像素遮罩，對任何方向／姿勢的半透明暖色外溢檢查是否鄰接裝甲；離開裝甲邊界的彩色像素清除。實心金色裝甲保留，攻擊列槍口焰仍用獨立遮罩保護。
- 尚未檢視清理後實際畫面或不同姿勢細節；沒有改來源圖檔。未跑測試、建置或發布，彩邊是否充分減少且不侵蝕金色結構待最後統一驗證。

## v1.588 巨神兵選取特寫改用正確待機朝向（2026-12-25，開發中）

- 左下角巨神兵特寫使用步行 atlas 的第二列固定圖格，卻套用站立姿勢 atlas 的欄位方向公式；選取特寫可能與戰場朝向不一致，且所有靜止巨神兵都顯示同一種跨步姿勢。
- 新增共享 `giantMechFacingColumn` 方向計算，由 Renderer 依走路／站立 atlas 選用對應格位；左下特寫改顯示站立 atlas 同方向第一列，避免畫面內容和戰場朝向錯置。
- 尚未檢視四個方向特寫畫面；未跑測試、建置或發布，格位裁切與四向對齊待最後統一驗證。

## v1.589 航空母艦出港點預留完整船體淨距（2026-12-25，開發中）

- 船廠生產完成後，所有船型的出港點固定投影 92 單位；航空母艦的無航向最壞船體岸距由 `navalApproachMargin` 算得約 201 單位。航母可能生成在自身的海岸碰撞安全線內，出港時被地形守門阻擋。
- 海軍生產出港點改用各船型 `navalApproachMargin`，與玩家命令、AI 航點及長船體碰撞使用相同的岸距規則；一般船維持 60 左右安全底線，航母依長度拉開出港距離。
- 未跑模擬、測試或畫面檢查；窄島、港口附近建築阻擋與各船型實際出港路徑待最後統一驗證。

## v1.590 船艦岸線脫困目標按完整船體淨距外移（2026-12-25，開發中）

- 海軍移動遇到淺岸時，脫困方向以 `船體碰撞半徑 + 22` 投影安全海域，只代表船寬；航母艦身沿岸法線伸出部分未計入，救援航向仍可能讓轉向中的船殼被同一岸線判定擋住。
- 岸線脫困點改用 `navalApproachMargin` 的最壞方向船體投影，和出港、玩家命令目標及碰撞守門一致；小船使用各自安全底線，航母按長度避岸。
- 未跑導航模擬或測試；淺岸脫困、窄水道以及大型船轉向和建築避障仍待最後統一驗證。

## v1.591 核災避難重生使用完整海軍船體淨距（2026-12-25，開發中）

- 單位出生點落入核災區時，安全重生搜尋另外以「航母 38、其他艦 15」作為岸距 clearance，再額外加 7；這只代表船寬，與出港／岸線脫困的新船體長度淨距函式不一致。
- 海軍安全重生改直接使用 `navalApproachMargin(type)`，避免核災救援流程把長船放回可能觸岸的位置；非海軍出生點不變。
- 未跑核災重生、沿岸地形或導航測試；各船型安全重生與脫困路徑待最後統一驗證。

## v1.592 野戰炮與艦炮音效分流並降低陸炮漏播（2026-12-25，開發中）

- `recordedCannon` 同時包含陸上野戰炮與艦炮，導致野戰炮發射錯播海軍艦炮錄音；所有重炮又共用 1450 ms 全域節流，多炮交戰時陸炮事件容易被吞掉。
- 艦炮維持既有艦炮錄音與 1450 ms 節流；野戰炮改走已有的重型合成炮聲備援，獨立採 420 ms 節流。命中海上目標仍按海軍撞擊音效處理，不新增音源。
- 未做聽感、混戰密度或音量驗證；未跑測試／建置／發布。野戰炮、海軍、轟炸機、屍體與環境音的整體混音待最後統一確認。

## v1.593 AI 將核能與巨神兵設施列為戰略目標（2026-12-25，開發中）

- AI 陸軍、海軍與空軍的可見建築目標只列機場、船塢、塔及一般兵營，核電廠與機甲工坊完全不在目標清單；敵方核能／終極武器生產設施可能長時間不受打擊。
- 三軍的建築目標加入核電廠與機甲工坊，核電廠優先度在機場之後、機甲工坊接續其後，再處理其他軍事建築；空軍按核電廠、機場、機甲工坊各自優先分配攻擊群，仍只選實際可見且存活建築。
- 未跑 AI 對戰或平衡模擬；核能設施遭遇不同地圖／塔防／多軍種集火時的選擇品質待最後統一驗證。

## v1.594 巨神兵來源彩邊再清理並提早載入（2026-12-25，開發中）

- 使用者再次回報巨神兵畫質差，並新增「開局素材載入慢，常先看到 SVG 圖型」待改善項目。檢視 V2 後，遊戲美術路徑未發現 SVG 檔或內嵌 SVG；巨神兵圖集為 1254×1254、每格約 313×313，尺寸不是主要缺陷。慢載時 Canvas 幾何備援及巨神兵的加農炮備援容易被看成簡化向量圖；已存在開局首幀遮罩與階段進度。
- 巨神兵暖色邊清理由低透明暖色擴大到不透明紅／黃候選色，並將裝甲鄰接保護半徑由 3 提至 7 像素，以去除來源圖集明顯外溢邊並保留貼近不受污染裝甲的暖色結構。圖集不放大、不改格位；新生成清邊稿仍帶有同類紅黃暈，未接入。
- 無核能規則的對局在首幀放行後，優先以高網路優先級載入巨神兵待機／攻擊／受擊／死亡主圖，再開始海空與其餘背景素材；步行圖依 v1.600 改於實際移動時請求。核能規則開啟時沿用核能批次。
- 未進行實際縮放畫面或不同背景檢視，暖色清除是否侵蝕金色結構待最後統一驗證；素材低速網路體感、載入進度與 SVG／幾何備援觀感也待最後驗證。未跑測試／建置／發布。

## v1.595 建築倒塌加入火光與上升煙團（2026-12-25，開發中）

- 原建築死亡演出已有縮扁本體、六塊碎片與地面塵圈，缺少撞擊瞬間的火光、飛散火花及持續上升的多層煙團，倒塌視覺變化偏少。
- 在既有 Renderer 死亡動畫加入短促爆燃光、依建築 ID 固定方向的火花線，以及分批浮升的煙團；效果沿用現有 death 計時，只改畫面，不改模擬／重播狀態。
- 尚未檢查不同建築大小、夜景或煙團疊加時的可讀性與效能；未跑測試／建置／發布。

## v1.596 A* 海軍格點依進入航向檢查完整船體（2026-12-25，開發中）

- 海軍 A* `canOccupy` 對格點呼叫無航向地形檢查，`navalHullClearance` 因此只計船寬；實際移動守門會依船長與當前航向算船體投影，造成路徑格點看似可走，長船轉向時仍被岸線碰撞擋住。
- A* 格點改按來源格到候選格的行進角度呼叫船體淨距檢查；對角移動的兩個側格也帶入對應方向，路段仍由既有 sampled direct-segment 檢查確認連續安全。
- 未跑船艦導航案例或測試；載具於窄水道、彎岸、航母及群島路徑的可達性待開發收尾後統一驗證。

## v1.597 手機選取面板顯示加大特寫（2026-12-25，開發中）

- 桌機／平板左下角有 128–148 px 特寫，但窄螢幕媒體規則直接隱藏 `#selection-art`，使手機完全看不到所選單位或建築的特寫，仍不符合跨尺寸顯示辨識圖的目標。
- 手機選取列改成 72×62 px 的可見素材預覽，名稱／細節移至右側；壓低指令卡片高度並將 HUD 上限提高到 46dvh，讓單位、建築 atlas 裁切仍有空間呈現。
- 未檢查窄手機尺寸、B-2 長說明、取消選取按鈕與核打擊控制同時出現時的版面；未跑畫面測試／建置／發布。

## v1.598 重型火炮與艦艇加大並補上炮煙（2026-12-25，開發中）

- 重武器造價、耐久與傷害已有調整，炮口焰及後座也已存在；但野戰炮、戰艦、驅逐艦、鐵甲艦與航母的實際 Renderer 半徑仍偏小，且開火效果只在極短炮口焰階段，缺少炮煙尾韻。
- 增大野戰炮及重型艦艇的繪製半徑，並在炮口閃焰後短暫畫出三團隨航向擴散的煙；只改 Renderer 繪製尺度與視效，不改碰撞、射程、價格或攻擊時序。
- 未檢查同屏密集船隊、選取框／血條、海岸通行與火炮朝向下的重疊；未跑畫面／效能驗證、測試、建置或發布。

## v1.599 AI 重傷地面部隊撤退治療（2026-12-25，開發中）

- AI 原本只會在三名以上部隊低於 72% 且附近沒有教堂時考慮建造教堂，但現有作戰單位不會撤離前線前往教堂；單名重傷單位與正在突擊的殘血兵仍可能戰死，無法利用治療系統。
- 地面 AI 作戰單位低於 28% 耐久時，若有存活友方教堂便固定指定最近教堂及院外停留點，暫停攻勢／防守重新派遣並撤回；治療至 72% 後清除恢復標記並重新加入派遣。若單名重傷單位無可用教堂，也允許既有教堂建造流程提早啟動。新增 checkpoint 可選恢復建築 ID 欄位，舊 checkpoint 可省略。
- 未跑 AI 戰鬥／治療／checkpoint 回歸；撤退中的遭遇戰、教堂遭摧毀及恢復後重新集結待最後統一驗證。

## v1.600 首局素材分級下載並縮短正式圖像等待（2026-12-25，開發中）

- 使用者實測回報首局素材載入太慢，常先看見 SVG 感的簡化圖形，要求開場必要素材立即載入、其餘素材後續載入並可呈現進度。
- 首屏既有載入進度條與開場必要圖像解碼閘門；巨神兵待機／攻擊／受擊／死亡正式圖集在首局共用素材就緒後以高優先權開始載入。巨神兵實際單位開始移動時才請求 4×4 步行圖集，避免開局提前下載尚未要用的步行素材；既有百分比及分批進度繼續回報進度。
- 巨神兵主圖為 1254×1254、每格約 313×313，戰場繪製寬約 192 px，來源像素數足夠且通常是縮小顯示；目前畫質問題較可能來自原始造型細節、清邊或縮放觀感，不是放大低解析圖。新生成候選圖有背景透明度／排版瑕疵，未接入正式素材。
- 尚未跑慢速網路、冷快取、首屏缺圖或移動素材到達前的畫面檢查；進度條真實等待時間與簡化備援圖是否消失待最後統一驗證。未跑測試／建置／發布。

## v1.601 船艦預瞄路點限制轉向角度（2026-12-25，開發中）

- 船艦 A* 路線會向前跳過最多 24 個格點，只檢查目前朝向前方及起點到候選點的直線淨空；候選點雖離得近且直線安全，與船艦當前航向仍可能形成急轉彎，實際船體轉向弧線可能切進岸邊並被碰撞守門反覆擋回。
- 海軍挑選遠端預瞄點時，依各船轉向半徑限制方位變化，使假設轉向弧線相對直線的最大偏移不超過 10 單位；不符合時沿用較近 A* 路點，讓船先逐段轉向再前進。原有直線船體淨空、A* 及障礙繞行保留。
- 未跑彎岸、窄水道、航母或船隊導航案例；路點收斂速度、轉向弧線與岸邊脫困仍待最後統一驗證。未跑測試／建置／發布。

## v1.602 船艦遠端預瞄點依轉向半徑控制弧線偏移（2026-12-25，開發中）

- 固定 0.34 弧度的遠端預瞄角門檻沒有依船種轉向半徑調整；航母大半徑轉向時，同一角度會比小船產生更大的弧線偏移，直線淨空檢查仍可能低估轉彎占用空間。
- 改以各船轉向半徑估算圓弧相對弦線的最大偏移，超過 10 單位即不採用遠端預瞄點，改沿較近 A* 航點逐段轉向。
- 未跑各船型彎岸、窄水道及航母導航案例；弧線近似和路點進度待開發收尾後統一驗證。未跑測試／建置／發布。

## v1.603 海軍建築碰撞納入完整船體朝向（2026-12-25，開發中）

- 海岸地形已用船長與朝向計算船體淨距，但建築、城牆、城門的實際移動守門和 A* 格點仍大多只加船寬半徑。長船中心未碰撞時，船艏／船尾仍可能穿入建築緩衝區，導致路線判為可走但實際移動被擋。
- 建築避障、A* 格點及障礙脫困改按船體長軸投影到建築最近外法線，計算各船型與當前行進朝向的淨距；寬船 A* 也擴大建築 bucket 搜尋範圍，涵蓋長船船首／船尾可能碰到的建築中心。牆門使用最近牆段點估算法線，保留原有友軍城門通行和目標建築接近規則。
- 未跑船體貼牆、建築旁轉向、城門、窄水道或航母案例；不同障礙形狀的法線估算與繞行可達性仍待開發收尾後統一驗證。未跑測試／建置／發布。

## v1.604 首屏地景裝飾圖集延後至戰場背景批次（2026-12-25，開發中）

- 開局必要素材清單仍把 277 KB 地景裝飾圖集放在首幀解碼閘門內；它只提供樹木、灌木等裝飾，不參與首屏地形紋理、資源節點或建築繪製。
- 從首幀必要 URL 與 `prepareOpeningArtImages` 移除地景裝飾 atlas，改由背景世界素材批次沿用 Renderer 的同一張 Image 下載與解碼；背景進度照常計入。首屏仍等待建築、地形紋理、資源圖集和本局陣營部隊。
- 未跑冷快取與慢網路首屏量測；裝飾延後完成前的場景密度及必要素材實際等待時間待最後統一驗證。未跑測試／建置／發布。

## v1.605 巨神兵暖色外溢清理縮到近身裝甲邊緣（2026-12-25，開發中）

- 現用 4×4 主圖在透明外圍仍有明顯紅黃光暈。Renderer 的暖色像素只要 7px 內鄰接裝甲就全部保留，半徑過大，連貼近身體但位於外輪廓的生成光暈也被當成金色裝甲。
- 將暖色保護判定縮為距離裝甲 2px，清除較外側紅黃暈；保留高亮炮焰核心遮罩不變。以現用 atlas 重現 Renderer 清理後合成預覽，四向與站立／攻擊／受擊／倒地輪廓彩邊明顯減少，金色內部線條仍在。
- 清理後四向素材縮至 192×192 px 並合成預覽，外輪廓彩邊仍明顯較少；未在實際戰場、不同背景／縮放、攻擊焰或步行 atlas 中檢視，最終畫質與素材美術品質仍待統一視覺驗證。未跑測試／建置／發布。

## v1.606 延後素材設低優先並按巨神兵實際需求提權（2026-12-25，開發中）

- 延後載入圖像雖已移出首幀閘門，Renderer 首次看到素材仍直接以瀏覽器預設 fetch priority 請求；地景裝飾可能與首屏部隊／地形圖下載競爭，巨神兵步行圖也沒有明確的需求時優先級。
- `startLazyArt` 現在預設以 low 優先級開始，巨神兵主圖和首次移動時才要求的步行 atlas 明確設 high；開局必要素材及海空首批仍沿用高優先設定。
- 未量測低速網路下的請求排程、巨神兵首步態到達時間或背景完成率；冷載入與慢網路等待待最後統一驗證。未跑測試／建置／發布。

## v1.607 首局仍短暫出現簡化 Canvas 備援（2026-12-25，待改善）

- 使用者再次實測回報：遊戲素材載入慢，開局常先看到像 SVG 的簡化圖型；雖然首頁與戰場已有載入進度、首幀核心圖像閘門、素材分批及請求優先級，體感仍未解決，不能把既有機制記成完成。
- V2 美術檔案目前走 WebP 等點陣素材，沒有 SVG 遊戲素材；看起來像 SVG 的內容是 `Renderer.unit()` 在正式圖集尚未解碼時繪製的 Canvas 幾何備援。優先批次目前等待基本建築、地表、資源與本局勢力陸軍圖集；後續海空、時代、地景及專用兵種仍會按需要載入。戰場進入閘門只能保證首批圖像，不代表所有首屏可見圖像及其衍生畫布都已完成。
- 下一步把「首局實際可見素材」和純背景素材再分層：核對開場地圖／陣營／初始單位會用到的完整圖像集合，對必需素材顯示可理解的分項載入進度並等到正式圖像可繪製後才放行；非必要圖像繼續低優先背景載入。修正首次出現單位的備援切換，避免正式素材下載期間讓幾何圖型冒充完成美術。不得以 SVG 替代。
- 尚未完成上述程式調整，也未量測冷快取／慢網路下的進度與首幀；需要的可見圖像清單、首屏等待時間與備援轉換待開發收尾後統一驗證。未跑測試／建置／發布。

## v1.608 地景首幀圖集回到高優先批次並刷新快取（2026-12-25，開發中）

- v1.604 將 277 KB 地景 atlas 移出首幀閘門以縮短等待；但 `terrainBase()` 第一幀就會用它畫樹木等裝飾。另一個實際缺口是：若開局預載先填入 `landscapeAtlas.src`，Renderer 後續的 `startLazyArt()` 會因已有 src 直接返回，沒安裝載入完成時清除地景快取的回呼；已快取的無裝飾地景可能不會及時換成完整圖像。
- 將地景 atlas 加回首局高優先素材清單與 `prepareOpeningArtImages()` 的同一張 Renderer Image；透過 `startLazyArt()` 安裝載入完成回呼，解碼後清除地景快取。正式素材已載入後仍由背景批次對同一張 Image 記錄進度，不建立第二份素材實例。
- 尚未做冷快取／慢網路首屏觀察；多出的約 277 KB 對戰場開放時間的影響、不同地圖地景快取重建與正式素材替換待最後統一驗證。未跑測試／建置／發布。

## v1.609 十二月戰場節慶圖集納入開場進度（2026-12-25，開發中）

- `christmasDressing()` 會在戰場第一幀立刻請求節慶世界 atlas，但原本是 low priority 的延後素材；十二月開局的樹燈、禮物與港口裝飾可能先缺席，之後才突然補上。
- 僅在 `christmas-season` 啟用時，把約 492 KB 節慶世界 atlas 與首局圖像一同列入高優先載入進度，並讓 Renderer 與載入閘門共用同一張 Image；其他月份不增加這筆開場下載。
- 未觀察慢網路節慶開場、進度條時長與後續背景批次同圖解碼行為；待開發收尾後統一驗證。未跑測試／建置／發布。

## v1.610 開場素材進度顯示目前完成的圖像類別（2026-12-25，開發中）

- 原進度只顯示完成張數與百分比，載入慢時無法分辨目前正在補齊首頁肖像、陣營部隊、地表、建築、地景或十二月節慶圖像；這也讓首屏 SVG 感的暫代場景難以對應到還沒到位的素材批次。
- `preloadImageUrls()` 在每張 Image 解碼成功／失敗時回報 URL；開場進度以本機素材檔名分類並顯示最近完成類別、批次張數和百分比。錯誤與背景延後批次仍使用既有提示流程。
- 未做冷載／慢網路實際視覺觀察，也未確認不同瀏覽器的輸出寬度和狀態更新次序；不執行測試／建置／發布，留待統一驗證。

## v1.611 進度分辨解碼完成與素材失敗（2026-12-25，開發中）

- v1.610 進度 callback 回報已完成張數及 URL，但沒有帶上該圖像究竟成功解碼或載入失敗；失敗素材也可能短暫被文案誤標成已解碼。
- callback 一併傳回實際載入結果，狀態分別顯示「已解碼」或「素材載入失敗」；最後的批次錯誤與重試流程不變。
- 尚未觀察多張同時失敗或解碼拒絕時的進度文案及窄螢幕換行；未跑測試／建置／發布，留待開發收尾後統一驗證。

## v1.612 輕型命中加入短促核心閃光與八向火花（2026-12-25，開發中）

- 普通近戰／箭矢命中已有外擴細環與四條等距短火花，密集交戰時容易淹沒在角色輪廓和傷害數字間；重炮類 blast 則已使用獨立的大型爆燃效果。
- Renderer 的 `hit` 保留既有外擴環，補上約 0.32 秒收束的中心暖白閃光與八向長短交錯火花；角度僅由命中座標推導，不使用隨機值，不改傷害、事件或重播狀態。
- 未觀察近戰／箭矢密集交火時的視覺重疊、不同縮放可讀性和同屏效能；未跑測試／建置／發布，留待統一驗證。

## v1.613 船艦切線脫困沿用完整船體碰撞命中（2026-12-25，開發中）

- 海軍沿障礙繞行時，`blockedByBuilding()` 已用船長、船寬、目前航向和障礙外法線發現船殼碰撞；脫困分支卻另用「建築半徑＋船寬」篩一次障礙。航母等長船若只由船艏／船尾碰到建築，第二個篩選可能找不到實際阻擋者，於是退回原航向、步長歸零，等路徑超時後反覆重建。
- 將碰撞檢查重構成回傳實際阻擋建築的同一函式；路徑脫困直接沿用該結果，船艦與一般單位的淨距、目標接近例外及友方城門規則仍由同一守門函式判定。
- 未跑船艦／航母岸邊案例；舊路徑回退、障礙切線方向、建築與牆門繞行待最後統一驗證。未跑測試／建置／發布。

## v1.614 早期海空素材先於核能與後期圖集載入（2026-12-25，開發中）

- 玩家再次回報開場素材下載偏慢，常先看見像 SVG 的簡化圖型；進度條已有，但仍須先把近期會用到的圖片送進瀏覽器請求佇列，再慢慢補齊後期素材。
- 首幀核心與本局勢力素材完成後，背景載入順序改為早期船艦／飛機圖集優先；核能規則開啟時，核能圖集排在早期海空之後。進度分段同步調整，仍不阻塞已可遊玩的戰場。
- 尚未用慢網路觀察首見船艦／飛機正式圖像切換，也未量測背景完成時間；玩家回報的簡化圖型是否完全消失待後續收斂。未跑測試／建置／發布。

## v1.615 可較早使用的兵種圖集先於核能素材（2026-12-25，開發中）

- v1.614 已把船艦／飛機移到核能素材之前，但現行背景批次仍先等待核能圖集，才開始基本現代陸軍、防空車和航母圖集；升至第二／三時代時，較早會用到的單位可能仍依賴舊圖或簡化備援。關閉核能規則時也會多載一張不可用的巨神兵圖。
- 背景優先順序改為早期海空 → 現代陸軍／防空／航母 →（僅核能規則開啟時）核能素材 → 世界裝飾；同步調整總進度區間。
- 未觀察升時代時正式圖集切換、核能關閉時的總載入量或慢網路顯示；未跑測試／建置／發布，留待統一驗證。

## v1.616 群島 AI 不再為核能研發延後總攻（2026-12-25，開發中）

- 既有部署驗證的四方 AI 群島案例在 20 分鐘內沒有勝者；目前 `aiShouldAssault()` 對所有地圖都會在核能發展未完成時加 600 秒，標準難度可把總攻延到 24 分鐘。群島的運輸、登陸與跨島集結已經較慢，再套同一段核能等待會繼續壓縮實際攻城時間。
- 群島 AI 維持原本依難度的總攻時程，核能發展仍照常進行；海峽與大陸保留最多 600 秒的核能準備窗口。
- 未重跑四方 AI 或群島登陸局；需確認不會早於原基準突襲、且 20 分鐘內能完成攻城待最後統一驗證。未跑測試／建置／發布。

## v1.617 巨神兵暖色外溢保護限縮至直接接觸裝甲（2026-12-25，開發中）

- 以現用巨神兵 atlas 作參考及從文字規格新生成的兩張 4×4 候選都仍帶紅／黃外暈，沒有替換現用素材。生成路徑本輪未能提供乾淨透明輪廓。
- Renderer 將暖色像素保留條件從裝甲周圍 2px 收至直接相鄰 1px，炮焰核心遮罩維持原狀；讓貼身金色裝甲線仍能留下，同時多清除一圈遠離機體的外溢像素。
- 尚未檢視 1px 清邊後的實際縮放畫面、步態 atlas 和攻擊炮焰；原創素材品質及動作仍未結案。未跑測試／建置／發布。

## v1.618 野戰炮射擊接回火砲錄音（2026-12-25，開發中）

- 音效來源清冊已有 CC0 海軍火砲錄音，計畫記載它也供陸上野戰炮使用；實際 `GameAudio.play()` 的 shot 映射只涵蓋海軍兵種，野戰炮落入合成音效分支，造成規格與執行不一致。
- 野戰炮射擊現在也播放既有火砲錄音，使用較低播放速度與音量和海上炮聲區分；事件節流維持野戰炮原有間隔。
- 未做實際聽感、密集炮擊混音或音量檢視；未跑測試／建置／發布。

## v1.619 核能戰略設施可調度採集工人施工（2026-12-25，開發中）

- AI 建核電廠／機甲工坊時，`aiBuildBuilding()` 只搜尋沒有目標的工人；若全部工人正採集，既有未完工設施得不到施工者，新工地也不會開工，會拖慢核能科技與終極兵種發展。
- 核能廠與機甲工坊可在閒置工人不足時，改派最近的採集工人補足最多三名施工者；仍避開已在施工、治療／恢復、登船、避難及其他非採集行動中的工人。一般建築仍只使用閒置工人。
- 未重跑核能發展長局或建造施工案例；採集停頓、群島跨島工地與建設速度影響留待最後統一驗證。未跑測試／建置／發布。

## v1.620 首局仍看見簡化圖型，素材載入問題維持未結案（2026-12-25，開發中）

- 使用者再次回報遊戲素材載入慢，常在開局先看到像 SVG 的簡化圖型；可以用進度條讓等待狀態清楚，也要把開局立刻要用的素材先載入，其餘素材延後。現有分階段進度、首屏閘門及早期素材優先順序沒有消除這個問題，不能視為完成。
- v1.620 的順序改動尚未生效：`prepareGameArt()` 先呼叫 `renderer.loadArt()`，共用素材已先設 `src`；只重排後面的 `prepareOpeningArtImages()` 不會改變實際請求順序。v1.621 修正為先由 `loadArt()` 安裝解碼／快取處理器但暫不啟動請求，再讓 opening image 清單實際依本局勢力圖集、建築、地表、資源、地景與十二月場景的順序啟動；重試路徑仍能重載失敗圖片，其他 Renderer 呼叫保留原本立即載入行為。
- 未跑測試、冷快取／慢網路觀察或建置；首屏素材等待、fallback 退場時機與進度條實際表現留待統一驗證。

## v1.621 首屏圖像請求實際依本局部隊優先啟動（2026-12-25，開發中）

- v1.620 重排 `prepareOpeningArtImages()` 的陣列時，追查發現前一行 `renderer.loadArt()` 已先替建築、地表和資源 Image 設定 `src`，所以部隊圖集仍沒有先發出請求；僅整理陣列順序不足以改變瀏覽器佇列。
- `Renderer.loadArt()` 新增可選的延後請求參數：開局流程先安裝建築／地表處理器但不啟動下載，再由首屏清單先啟動本局勢力 atlas，接著啟動首屏共用圖像。預設 Renderer 建構和一般重載仍立即啟動；素材重試會保留失敗圖片重設與重新請求能力。
- 尚未以瀏覽器網路瀑布或慢速網路觀察確認實際優先完成順序，也未檢查所有首次建造／訓練單位是否仍走 Canvas 幾何 fallback；未跑測試／建置／發布，留待統一驗證。

## v1.622 巨神兵新圖集候選仍有紅黃透明彩邊（2026-12-25，開發中）

- 依現行 4×4 姿勢 atlas 製作新高細節候選並要求透明背景、固定格位及乾淨外緣；第一版與要求單獨清理 alpha 外溢的編修版都仍有紅黃光暈／散點，沒有達成使用者回報的畫質需求。
- 兩版候選均未放進遊戲、不覆蓋現役圖集；維持現行素材與 Renderer 清理路徑。巨神兵來源圖品質、各姿勢輪廓與動作連貫仍未解決，後續需要取得無外溢的新原始素材或用現有工具可靠清邊後才能替換。
- 未作遊戲內縮放及戰場畫面檢視；未跑測試／建置／發布，素材品質仍待開發收斂與最後統一驗證。

## v1.623 放大選取特寫並補齊核能時代建築預覽（2026-12-25，開發中）

- 玩家回報左下選取特寫仍太小且偶爾出現不相干內容。追查發現建築預覽圖集 URL 只有拓荒至再生能源時代四項，`game.era===4` 時索引超界；時代民居預覽又取共用建築 atlas，而 Renderer 在對應時代會取獨立民居圖。
- 桌面／平板選取特寫由 128×116／148×134 調至 160×140／192×168；建築選取預覽加入核能時代圖集 URL，並在工業／現代／再生能源時代改用與 Renderer 相同的專用民居圖。一般單位與建築仍依當前單一選取物件對應 atlas 格位，多選會清空預覽。
- 未檢視不同視窗實際版面、圖集裁切或核能時代民居載入狀態；未跑測試／建置／發布，大小與內容對應仍待最後統一驗證。

## v1.624 首頁圖片先完成再啟動戰場圖集請求（2026-12-25，開發中）

- 使用者再次回報開局素材載入慢，常先看見簡化圖型；追查發現 `prepareGameArt()` 在首頁主視覺／勢力肖像解碼前就呼叫 `prepareOpeningArtImages()`，本局部隊、建築、地表、資源與地景圖集已先進入網路佇列，與當前可見首頁素材競爭頻寬。
- 改成先安裝 Renderer 的解碼與快取回呼，但不立即發送戰場圖片請求；首頁主視覺及勢力肖像完成後，才啟動本局首屏所需圖集。首戰素材依舊列入實際解碼閘門與進度，後期圖像仍走背景批次。
- 未做冷快取／慢網路觀察、測試、建置或發布；須於統一驗證時確認首頁可操作時間、首戰進度及簡化圖型退場表現。

## v1.625 啟動進度在首個圖片回報前顯示為準備中（2026-12-25，開發中）

- v1.624 改為首頁素材先載入後，靜態遮罩仍寫著首頁與戰場素材同步準備，和實際請求順序不符；首張圖片回報前，固定 0% 也容易看成進度停滯。
- 啟動遮罩文字改為首頁先載、首頁可操作後再準備首戰素材；首頁素材尚未完成第一筆下載／解碼回報時使用不定進度條，取得真實完成數後再切換到百分比進度。重新整備首頁素材時同樣先清除舊百分比。
- 未做慢網路／失敗重試畫面觀察、測試、建置或發布；載入提示與首戰閘門仍待統一驗證。

## v1.626 背景素材延至實際進入戰局後載入（2026-12-25，開發中）

- 首戰素材解碼完成時，背景海空單位、現代兵種、核能兵種與世界裝飾便立即開始下載；玩家若仍在大廳選模式或等待真人房間，這些非首戰必要圖仍會提早占用連線。
- 首戰必要素材 ready 後只解除大廳／開戰閘門；使用者實際進入戰局時才啟動背景批次，並維持早期海空、其他單位、啟用時核能、世界素材的原有排序與進度區段。重複 beginMatch 呼叫共用一次背景批次。
- 未檢查切回大廳、多人重賽與背景載入失敗重試互動；未跑測試、建置或發布，留待統一驗證。

## v1.627 背景素材失敗後可重跑分段載入隊列（2026-12-25，開發中）

- 背景階段失敗原被標為「後期素材」；按重試只呼叫 Renderer 通用重載，沒有重跑早期海空、單位、核能及世界素材的順序，也不會接續原有背景進度批次。
- 失敗階段改明確標為背景素材；重試時從早期海空批次重查，已解碼圖片直接復用，失敗 Image 重新發出請求，再依原順序接續後續批次。任一段再失敗會重新開放重試，不會把背景隊列永久標成已啟動。
- 未檢查各批次網路錯誤、核能圖重試與進度條恢復觀感；未跑測試、建置或發布，留待統一驗證。

## v1.628 保留背景素材隊列重試回呼（2026-12-25，開發中）

- 追查 v1.627 的重試按鈕接線時發現，`beginMatch()` 呼叫背景載入器後立即把回呼設為 `null`；因此該批若失敗，重試按鈕雖能辨識背景階段，卻沒有函式可重跑隊列。
- 開戰後保留背景隊列回呼，使用 `backgroundArtStarted` 阻止重複啟動；批次失敗會清除啟動旗標，重試可呼叫同一隊列並讓 Renderer 重抓失敗圖。
- 未執行背景故障注入或重試畫面觀察；未跑測試、建置或發布，錯誤恢復留待統一驗證。

## v1.629 船舶近岸淨距使用起伏島岸局部法線（2026-12-25，開發中）

- 船體對島岸的安全淨距按 hull 朝向投影，但 `coastNormalAt()` 只取平滑橢圓梯度；實際島岸另含採樣海灣與岬角，凹凸處的投影方向可能偏離真實岸線，讓船體碰撞守門和路徑判定不一致。
- 島岸局部外法線改由既有帶 shoreline profile 的 signed coast metric 以 2 世界單位中心差分求得，並沿用同一距離定義選最近島岸；平滑海峽／大陸海岸計算法不變，退化點保留橢圓法線 fallback。
- 未做島岸角度／船型移動觀察或導航案例；未跑測試、建置或發布，仍需收斂船艦卡岸問題。

## v1.630 船艦無法前進時沿原船首低速倒退（2026-12-25，開發中）

- 船隻受岸線或建築阻擋時，原有備援只搜尋前進方向可行的轉向候選；若船首正對障礙而所有候選步都碰撞，船體中心與朝向都不變，反覆規劃也可能無法先退回可轉向水域。
- 所有安全前進候選都失效時，船艦嘗試以正常單步 45% 的速度沿船首反向移動；倒退同樣通過船體岸距及建築碰撞判定，成功時保留船首朝向，沒有安全倒退路徑則維持停船。
- 未觀察海岸／建築夾角、多人同步及運輸船倒車畫面；未跑測試、建置或發布，仍待統一導航驗證。

## v1.631 倒退脫困時同步受限轉向（2026-12-25，開發中）

- v1.630 的倒退保持原船首方向，若船隻被岸線卡在需要轉向的位置，可能反覆沿同一方向後退，仍不能繞離障礙。
- 低速倒退現在同時檢查目前受限轉向角及半轉向候選；按原船首轉向預算逐步改變朝向，逐一驗證該船體角度的岸距與建築空間，挑選最靠近航線方向的安全候選。倒車位移與船首角度分開更新。
- 未觀察倒退轉向弧線、狹窄水域與多人同步；未跑測試、建置或發布，仍待統一導航驗證。

## v1.632 AI 備援攻擊目標排除已摧毀建築（2026-12-25，開發中）

- 艦隊／陸軍分攤清單有排除 `hp<=0` 建築，但「沒有分攤目標時」的 `navalObjective`／`armyObjective` 備援列表沒排除；空軍或艦隊可能被重新派去已摧毀建築，無法完成攻擊並錯失其他有效目標。
- 兩個備援清單都改為只收錄 `hp>0` 的可見敵方建築，與各自的目標分攤清單一致。
- 未觀察戰鬥中摧毀最後一棟設施後的重派行為；未跑測試、建置或發布，AI 目標協同待統一驗證。

## v1.633 AI 解除未獲本回合指派的舊守點（2026-12-25，開發中）

- 防守編組每回合最多抽調 4／7／10 名地面戰鬥單位；舊守軍若因威脅移動而未進入本回合最近單位名額，原有 `guardPoint` 仍會排除它參與陸軍總攻，造成守在舊位置且不攻擊新目標。
- 地面防守單位只有獲得本回合新的 `defenseTargets` 指派才保留守點；未獲指派者解除舊 `guardPoint` 並回到一般編組。核能備戰時會接續套用原本的基地集結守點規則。
- 未觀察威脅移動／防守容量變更時的單位重新分派；未跑測試、建置或發布，AI 協同待統一驗證。

## v1.634 收窄巨神兵攻擊炮焰核心保護半徑（2026-12-25，開發中）

- 基本姿勢 atlas 清理器以亮芯周圍半徑 5px 保護攻擊格炮焰；原圖亮芯外仍有紅黃生成光暈，這個圓形遮罩會將部分光暈保留在透明化結果中。
- 保護半徑縮至 3px，保留高亮炮焰中心與較窄抗鋸齒邊，讓其餘紅／黃溢光繼續走既有像素清理。行走圖方向對照已確認為右、下、左、上四向，未改方向排序。
- 尚未以縮放戰場畫面確認炮焰完整度及外暈清除程度；未跑測試、建置或發布，美術效果待統一驗證。


## v1.635 再次追查開局簡化圖與素材優先級（2026-12-25，開發中）

- 玩家再次實測回報：素材載入慢時常先看到 SVG／簡化圖；現有進度條與分批載入仍未消除這個體感問題，需依照素材立即使用時機安排下載及解碼。
- 初步定位 `prepareGameArt` 已把首頁、當局首幀與背景拆批，但原本仍同時啟動多張高優先圖片。現已把首局陣營單位圖集與共用戰場圖集拆成兩段：先下載並解碼當局勢力的單位圖，再開始建築、地景、資源及節慶戰場圖，進度分別走 0–40% 與 40–100%；首幀仍等兩段全部完成才放行。後期／非當局素材繼續背景載入。`unitSprite` 對尚未到位的專用素材及圖集仍保留 Canvas 幾何 fallback，需在後續首次出場載入流程再處理。
- 巨神兵現行 base atlas 為 1254×1254（4×4 格，每格 313×313），walk atlas 為 1448×1086（4×4 格，每格 362×271）；解析度足以支援目前約 192px 顯示尺寸，畫質主因需繼續看邊緣、姿勢圖及繪製裁切，不是單純放大不足。
- 已實作首局素材分級請求與分段進度；未跑測試、建置或發布。


## v1.636 開戰前依目前所選勢力補齊單位圖集（2026-12-25，開發中）

- 根因：首頁啟動時 `prepareGameArt` 只預載當時的預設勢力與建國勢力；玩家在選單改選其他勢力後，單人開戰只等原本的首幀閘門，沒有先等新選勢力的單位圖集，單位首次繪製可能落入 Canvas 簡化 fallback。
- 單人／教學開戰現在在建場前依最新勢力選擇呼叫 `ensureImmediateFactionArt`，缺少的勢力圖集完成下載及解碼後才建立戰場；載入失敗保留待啟動請求供重試。多人 checkpoint 原有全參戰勢力與防空車圖集閘門保留。
- 未跑測試、建置或發布。

## v1.637 巨神兵黃邊保護改按裝甲包覆程度判斷（2026-12-25，開發中）

- 檢視現行 4×4 原圖後，兩版圖像編輯候選都仍保留紅黃外溢，未接入。Renderer 既有暖色外緣清理只要找到一個相鄰實心裝甲像素就會保留該暖色點，外輪廓光暈因此可能被誤判為裝甲細節。
- 改為周圍至少有三個實心裝甲像素才保留暖色細節；炮口亮芯仍由獨立遮罩保護。未做畫面驗證、測試、建置或發布。

## v1.638 船艦倒車脫困按船首角度檢查船體（2026-12-25，開發中）

- 倒車候選先前把船隻位移方向傳給建築碰撞檢查；倒車位移與船首方向相反，長船／航母的船體投影可能因此算反，拒絕可行的脫困點。
- 建築碰撞 helper 新增可選船體朝向；一般前進仍用位移方向，倒車候選明確傳入實際船首角度，與海岸 `validTerrain` 使用同一方向。未跑導航案例、測試、建置或發布。

## v1.639 群島 AI 運輸船固定本趟目的島至卸貨（2026-12-25，開發中）

- AI 每回合會用船上乘客與附近工人重新選目的地；若滿載運輸船抵達目的島時，該島也有待運工人，派工會先進入登船分支並重設下一趟航點，可能跳過當趟卸貨，讓島上資源工人無法落地。
- AI 運輸船現在記住本趟目的島；到達中途點後續航至目的島，抵達後先卸貨並建立／補建前哨，再接受新的工人派送。目的島隨 unit checkpoint 一起保存，並加入範圍與單位類型檢查。未跑群島模擬、測試、建置或發布。

## v1.640 修正牆門特寫錯圖並記錄開場素材等待問題（2026-12-25，開發中）

- 左下角建築特寫先前把城牆映射到防禦塔圖格、城門映射到前哨圖格；現在改為依 renderer 現行外形繪製高解析 Canvas 特寫，分別呈現石牆段與雙柱城門，不再借用其他建築圖格。桌機／平板特寫框同步放大，手機保留小型預覽。
- 使用者本次驗收新增：遊戲素材載入偏慢，開場常先看到 SVG／簡化圖；要求以進度條交代載入狀態，並依立即使用時機優先載入素材，非急用內容延後背景載入。現有首頁／首戰分批、進度條與首幀閘門已存在，但仍未消除回報中的等待體感，因此列為未完成，不視為已有進度條即完成。
- 後續開發應繼續按首次可見時機盤點專用圖及圖集請求，讓本局開場與早期可見單位素材先下載／解碼，避免 fallback 先顯示；其餘後期時代、未出場專用素材再背景補齊。慢網路與冷快取觀察、fallback 退場及進度準確度都留待全體開發收尾後統一測試。
- 本次未跑測試、建置或發布。

## v1.641 提前暖載早期海空素材（2026-12-25，開發中）

- 早期船隻與飛機圖集原本要到 `beginMatch` 後才開始高優先載入，玩家點開戰時才進入網路佇列；若很快生產或接收這些單位，第一次繪製仍可能使用 Renderer 簡化 fallback。
- 現在首頁及首幀必要圖像解碼完成後，立即在選局選單背景啟動早期海空圖集的高優先暖載，讓它們先於玩家開始戰場被請求；開戰後既有背景批次復用同一組 Image。後期勢力／時代素材仍維持延後。
- 這縮短早期海空素材可開始下載的時間，不保證慢網路下已完成解碼；仍需在開發收尾後統一觀察冷快取／慢網路及 fallback 退場。未跑測試、建置或發布。

## v1.642 加強巨神兵黃色外暈清除（2026-12-25，開發中）

- 重新檢視正式 v3 圖集仍見輪廓紅／黃殘留；本輪 imagegen 修圖候選也保留相同外暈，未採用，避免動畫 atlas 的姿勢與格位被生成器改動。
- Renderer 原暖色 fringe 條件要求紅色明顯高於綠色，容易漏掉偏純黃外暈。擴充黃色候選條件，並將裝甲相鄰判定擴為 5×5 內至少 5 個中性實心像素；嵌在裝甲內的暖色細節較可能保留，外輪廓獨立色點會被透明化。炮口亮芯遮罩維持優先保護。
- 尚未實際重繪／縮放比對正式兩張巨神兵 atlas；黃邊清除、金色裝甲細節與炮焰完整度待開發收尾後統一畫面驗證。未跑測試、建置或發布。

## v1.643 船艦繞建築時保留選定的切線側（2026-12-25，開發中）

- 追查局部繞障發現：船只要有一步的預測位移不再碰撞，`bypassDirection` 就立即清除；但 hull 仍可能在同一建築的受限轉向範圍內，下一 tick 又朝 A* 航點切回障礙，重選切線，造成貼建築反覆偏轉。
- 現在保留同一障礙的繞行側，直到船體中心離開「船體淨距＋轉彎半徑＋航點捕捉距」範圍；障礙被摧毀時立即清狀態。新障礙仍可另選側，不改全局航線和正常轉向速度。
- 未執行沿岸／建築夾角移動觀察、多人同步或 replay 驗證；船艦卡岸仍是未完成項目。未跑測試、建置或發布。

## v1.644 倒車脫困的後續建築檢查沿用船首朝向（2026-12-25，開發中）

- `reverseEscape()` 已以船首角度驗證反向候選，但通過後的最後一道 building guard 和前進角度掃描仍以位移方向計算 hull projection；倒車時位移向量與船首相反，可能把船尾誤當船首，導致錯誤否決或接受候選。
- 海上建築守門現在明確收到實際 hull heading；倒車候選仍用自身船首角度，前進轉向候選則逐一用各自前進角度驗證。已處於倒車時若末端檢查仍撞建築，改重選安全倒車點，不混入前進角度掃描。
- 未執行船型／岸角導航觀察、多人同步或 replay 驗證；船艦卡岸仍未收斂。未跑測試、建置或發布。

## v1.645 船艦倒車畫面分離船首與移動方向（2026-12-25，開發中）

- 模擬器倒車時保留船首 heading，船身沿船首反向位移；Renderer 的 motion interpolation 卻把位置弦向量直接當成船首，直線倒車時會令畫面船頭朝船尾方向，轉向倒車時也會用前進切線畫曲線。
- Renderer 現在依位置位移與船體中段 heading 的夾角辨認倒車，曲線切線沿倒退方向插值，輸出的 sprite heading 仍沿船首方向；直線倒車直接插值船體 heading。空軍仍按飛行位移／機頭方向插值。
- 未觀察倒車、倒車轉彎與前進切換的實際畫面；未跑測試、建置或發布，留待全體開發完成後統一驗證。

## v1.646 倒車船艦尾流跟隨實際行進方向（2026-12-25，開發中）

- v1.645 已修正倒車插值保留船首，但船艦尾流仍拿船首角度當行進角度，倒車時會畫在錯的一端。
- Renderer motion sample 現同時回傳船體朝向與位置曲線切線的行進方向；船 sprite 繼續沿 bow heading，尾流改沿 travel heading。新方向快取隨單位死亡清除、換局重設；前進船艦與飛機方向不變。
- 未觀察倒車尾流、前進／倒退切換或畫面插值；未跑測試、建置或發布，留待統一驗證。

## v1.647 城牆與城門摧毀演出改為石造碎裂（2026-12-25，開發中）

- 城牆／城門原先共用民居屋身、三角屋頂的通用倒塌動畫；新增防線被摧毀時會短暫顯示不相干屋頂外形。
- Renderer 現在在建築生命週期快照保存防線排列方向；牆段以不同方向飛散的石塊崩落，城門以門柱／門扇分塊碎裂並揚起石粉。其他建築仍走原有房屋倒塌動畫。
- 未觀察破壞演出尺度、相鄰牆段殘骸辨識與不同鏡頭倍率；未跑測試、建置或發布，統一驗證待開發收尾。

## v1.648 AI 反制選兵改優先考慮可負擔選項（2026-12-25，開發中）

- AI 原先只檢查威脅分數最高的一種反制兵；該兵暫時資源不足時，本回合就放棄生產，即使其他可用反制兵有資源且分數仍達門檻。高難度近城騎兵威脅亦只優先步兵，步兵缺資源時不考慮其他即時可生產選項。
- 現在按反制分數排序後，選第一個達數量目標且當下可負擔的單位；近城騎兵緊急情境仍把步兵排在前面，但步兵不可負擔時會再找其他可負擔反制兵。科技／時代儲備限制保留。
- 未觀察資源短缺下的反制選擇與難度節奏；未跑測試、建置或發布，AI 整體平衡與長局行為待統一驗證。

## v1.649 首戰前解碼早期海空單位圖集（2026-12-25，開發中）

- 使用者驗收再度回報素材載入慢，進場初期常只看到 SVG／簡化圖形，並要求首局即用素材優先，其餘慢慢載入。雖然早期海空圖集已有背景暖載，但它不在開戰閘門內；若玩家很快造船或造飛機，仍可能先看到 fallback。
- 首戰順序調整為本局陣營單位圖集（0–40%）、首幀建築／地表／資源／地景與十二月場景（40–78%）、早期海空圖集（78–100%）。三批都完成圖片解碼後才開放戰場；進場後背景隊列沿用已解碼的海空圖片，現代陣營、核能及其他專用素材繼續延後。
- 未觀察冷快取或慢速連線下進度條及 fallback 實際表現，亦未檢查首戰等待時間；未跑測試／建置／發布，留待全部開發收尾後統一驗證。

## v1.650 量測巨神兵素材解析度與實際繪製尺寸（2026-12-25，開發中）

- 依使用者提出「是否解析度不足放大」，量得 base atlas 1254×1254、4×4 格，每姿勢來源 313×313；walk atlas 1448×1086、每格 362×271。Renderer 以 192 個世界座標單位寬度繪製，預設 zoom 1.22 時約 234 CSS 像素；裝置像素比 2 時約需 468 實體像素，來源格會放大約 1.5 倍。因此一般 1× 顯示不是低解析放大，Retina／高 zoom 確實會放大來源不足。
- 原圖另可見明顯紅黃透明外暈與部分姿勢細節糊化；即使解析度放大能改善輪廓細節，也不會清除外暈。後續需分開處理高解析來源與邊緣品質，勿把單純放大當畫質修復。
- 只完成素材尺寸／繪製倍率盤點，未替換圖集或做新候選；未跑測試／建置／發布。

## v1.651 巨神兵外暈只保留貼近實心裝甲的暖色細節（2026-12-25，開發中）

- 把現行 Renderer 清邊流程離線套到正式 4×4 base atlas 並按每格原尺寸檢視：5×5 鄰域內 5 個實心裝甲點仍把攻擊格外側暖色光暈判為裝甲細節；原始 1254 圖集中外溢很明顯，單純增加解析度不能處理。
- 暖色保護改為只看直接 3×3 鄰域，至少需要 2 個實心裝甲鄰點；亮金炮口核心與 3px 抗鋸齒區仍獨立保護。臨時預覽顯示四向攻擊外側紅暈大幅消失，炮口核心及貼身金色裝甲保留；walk atlas 沒有套用炮口保護。
- 只做素材像素處理預覽，未在戰場倍率檢視全部姿勢與背景顏色；未跑測試／建置／發布，清邊和細節保留待統一畫面驗證。

## v1.652 手機版重新顯示所選單位與建築特寫（2026-12-25，開發中）

- 追查到後置媒體規則已重新顯示手機特寫，實際尺寸是 72×62px；前一條通用手機規則雖寫 display:none，卻被後置規則覆蓋。不能把覆蓋規則誤認成圖像缺席，玩家回報的仍是顯示偏小。
- 清除重複且互相矛盾的通用手機設定，將實際生效的手機特寫放大為 88×74px，左側保留預覽、右側顯示名稱及描述；城牆／城門 Canvas 預覽共用此尺寸，名稱省略過長文字。
- 未檢視不同手機高度、橫向版面與底部 HUD 空間；未跑測試、建置或發布，待統一畫面驗證。

## v1.653 船艦已貼岸時允許逐步增加岸距脫困（2026-12-25，開發中）

- 追蹤船艦近岸守門發現：若緊轉或航線修正後船體落在自己的岸距安全包絡內，`validTerrain` 對下一個小轉向步仍要求一次跨出完整淨距；候選方向都被拒絕時，船可能原地重複碰撞／反向檢查。
- 船心仍在水上且目前船體岸距為負時，允許候選步只要使「海岸距離－當前航向船體投影－安全餘量」嚴格增加即可前進；回到正常淨距後立即恢復原本完整守門。候選船心進入陸地仍一律拒絕，建築、核災和世界邊界限制不變。
- 未觀察沿岸轉向、地圖邊緣、不同船型或航母脫困畫面；未跑測試、建置或發布，待統一導航驗證。

## v1.654 加農炮命中海上目標改用船艦命中音（2026-12-25，開發中）

- 加農炮對海上單位造成重擊時會送出 `blast`、`unitType: cannon`、`targetDomain: sea`；音效選擇原本先命中「加農炮／巨神兵 → 金屬撞擊」，尚未走到「海上重擊 → 船艦命中」，所以已收錄的 CC0 船艦受擊音被遮住。
- 把海上重擊判定移到陸上金屬重擊之前；炮彈命中船艦現在播船艦命中音，陸上加農炮與巨神兵仍播金屬撞擊，轟炸機／航母炸彈仍播爆炸音。
- 未做實際聽感、密集炮擊混音或音量檢視；未跑測試／建置／發布，留待全項目開發完成後統一驗證。

## v1.655 船艦繞障期間按切線角度追蹤航行進展（2026-12-25，開發中）

- 船艦選定建築繞行側後，原停滯計時仍只看剩餘航線距離；沿障礙物切線轉向時距離可能暫時不變，60 tick 到期會過早丟棄剛選好的側向路線。
- 有有效繞行障礙時，追蹤船相對障礙物的方位角；只把沿已選切線側的角度變化計為進展，真正停住 60 tick 仍會觸發近岸路線重規劃。
- 未驗證切線正負方向與不同船型轉向表現；未跑測試、建置或發布，待統一導航驗證。

## v1.656 首戰必要素材並行請求與統一解碼進度（2026-12-25，開發中）

- 首戰勢力兵種、核心場景素材及早期海空圖集原分三批串行請求；每批都要等下載及解碼完成才啟動下一批，慢網路下增加額外等待，也延長簡化備援圖可能出現的時間。
- 首頁就緒後立即啟動三類首幀素材的高優先請求，合併成單一解碼閘門與 0–100% 進度；開戰仍等整批完成，背景素材照原流程後載。
- 未檢查低速網路的時間與畫面；未跑測試、建置或發布，待開發收尾後統一驗證。

## v1.657 船艦繞障航線增加弧度上限（2026-12-25，開發中）

- v1.655 將沿選定側的角度變化計為繞障進度，但若船在障礙物旁持續兜圈，角度仍會逐 tick 變化，60 tick 停滯保護不會觸發。
- 每條障礙物繞行路線累計同側轉角；若未能在 270° 內清出障礙轉向安全範圍，就清除局部航線並延後 10 tick 重規劃。正常進度和 60 tick 真停滯保護仍保留。
- 未驗證大型船避障弧度與連續建物窄道的門檻；未跑測試、建置或發布，待統一導航驗證。

## v1.658 AI 拓荒者也會躲避可見敵艦火力（2026-12-25，開發中）

- AI 拓荒者遇到可見地面或空中敵軍會撤離，但威脅篩選排除了所有海軍；能攻擊陸上單位的敵艦靠近採集工人時，工人仍會留在資源點。
- 將有傷害能力的敵方海軍納入可見威脅，按其射程及 180 單位最低警戒距離加權撤退；無傷害海運單位不會觸發撤離。受威脅時沿用既有清採集任務與找安全陸地流程。
- 未觀察不同海岸距離、艦種射程及多威脅合成下的撤退行為；未跑測試、建置或發布，待統一 AI 驗證。

## v1.659 AI 據點防守納入可見敵艦與非核空軍（2026-12-25，開發中）

- AI 的基地應急防禦只把可見地面敵軍列為威脅；港口、主城或資源據點附近若出現可攻擊建築的敵艦或非核飛機，應急防禦塔邏輯不會啟動。
- 依可見攻擊單位的領域、武器射程與據點類型計算威脅距離；可造成傷害的海空單位納入原有最近工人調建防禦塔流程，排除 B-2 核轟炸機及無傷害單位。
- 未觀察敵艦／飛機與陸地建築相對位置、AI 建塔合法性及不同難度反應；未跑測試、建置或發布，待統一 AI 驗證。

## v1.660 巨神兵外暈清邊提高裝甲鄰接門檻（2026-12-25，開發中）

- 實際檢視 4×4 原圖集仍能看到紅黃去背殘暈；既有執行時清理只要暖色像素在 3×3 內接觸兩個實心裝甲點就會保留，外側殘暈可能被誤認成金色裝甲細節。
- 暖色外緣現在需在直接 3×3 鄰域連到至少四個實心裝甲像素才保留；亮金炮口核心遮罩仍獨立保護。現有生成候選也未能可靠消除外暈，因此未替換正式圖集。
- 尚未實際繪製不同倍率檢查金色裝甲細節損失；未跑測試、建置或發布，待統一視覺驗證。

## v1.661 移動砲車接入車輛引擎提示（2026-12-25，開發中）

- 移動引擎循環及玩家下令後的引擎提示已涵蓋防空車、巨神兵、船艦和飛機，但漏掉同樣以車輪移動的加農炮。
- 將加農炮加入車輛引擎領域判定；玩家命令選中的砲車及鏡頭附近正在移動的砲車都會使用既有車輛引擎音效。
- 未做遊戲內音量／混音聽感檢視；未跑測試、建置或發布，待統一音效驗證。

## v1.662 巨神兵攻擊加入蓄力與出拳伸縮節奏（2026-12-25，開發中）

- 巨神兵圖集攻擊列只有一個延伸姿勢；既有整體位移雖有蓄力、前衝及回收，機體比例仍不變，重擊缺少蓄力壓縮和出拳衝量。
- 攻擊進度前段將機體微幅壓縮，中段放大作為出拳衝量，後段平順回到原比例；與原有前衝／收回曲線共用相同攻擊進度，不改模擬傷害或圖集格位。
- 尚未在四向攻擊、不同鏡頭倍率與移動攻擊狀態觀察比例節奏；未跑測試、建置或發布，待統一動畫驗證。

## v1.663 素材慢載與 SVG／簡化圖露出仍未收斂（2026-12-25，開發中）

- 使用者再次回報遊戲素材載入慢，初期常只看見 SVG／簡化圖；可見進度條、首幀素材優先與其餘背景載入都已存在，但這次實際結果證明目前流程仍沒有完整擋住首次顯示時的缺圖。
- 保留現行首幀高優先並行請求、圖片解碼進度及開戰閘門；後續沿每種首屏／首次解鎖素材的實際 renderer 物件，逐一核對首次繪製時是否已完成解碼，尤其專用單位、後期兵種、地表及建築圖。尚未到位的素材須在首次顯示前優先載入並讓進度持續可見；低急迫素材才排到背景補載，避免以 SVG／幾何簡化圖冒充已完成素材。
- 這次只完成程式流程盤點與問題登錄，尚未定位所有觸發路徑或做修正；未跑測試、建置或發布。開發收尾後統一驗證慢速連線下各素材首次出現畫面。

## v1.664 首次可見的延後素材立即升為高優先（2026-12-25，開發中）

- 追 renderer 的延後素材路徑發現：背景批次先以低優先請求現代單位、建築等素材；若該圖片尚未到位便第一次進入可見鏡頭，`startLazyArt()` 因已存在 `src` 直接返回，沒有提高仍在下載中的可見素材優先權。
- 將一般 renderer 首次使用的延後素材預設為高優先；若圖片已由低優先背景批次開始下載，第一次進入可見繪製仍會把 `fetchPriority` 提升為 `high`。背景批次本身繼續明確使用低優先，未出現在畫面上的內容不搶首屏下載資源。
- 未量測瀏覽器對下載中 `fetchPriority` 變更的實際排程效果，也未檢視慢速連線的素材替代畫面；未跑測試、建置或發布，待開發收尾後統一驗證。

## v1.665 巨神兵待機戰鬥與四向步態圖集更新（2026-12-25，開發中）

- 原 4×4 巨神兵 base／walk 圖集解析度為 1254×1254，每格 313px；高像素密度與放大倍率下仍會放大來源格，且甲片輪廓／步態辨識度尚未達到預期。替代美術無法突破目前生成工具提供的同尺寸限制，因此不宣稱已提升像素解析度。
- 以本專案原有圖集作參考重製透明點陣圖：base atlas 四列為待機、攻擊、受擊、倒地，欄位校正為南、東、西、北；walk atlas 四欄為東、南、西、北、四列為連續步態。改用 WebP quality 92 並接入現有 runtime 清邊，保留舊版檔案及來源紀錄。
- 新圖集已接入 renderer、核能素材清單與素材來源／雜湊資料；原圖仍有攻擊閃光外溢，清邊後的裝甲保留、各方向命中格及行走循環尚未做畫面檢視。未跑測試、建置或發布，待統一視覺驗證。

## v1.666 所有戰果 UI 入口都等待核爆動畫（2026-12-25，開發中）

- 核爆事件已設定 `nuclearResultReadyAt`，主迴圈會等完整核爆動畫後再顯示戰果；但 `updateHud()` 還留著另一段直接顯示勝負的路徑，任何核爆後的 HUD 更新都可能繞過等待閘門，和「先看完完整核爆動畫」要求不一致。
- 移除 `updateHud()` 的重複即時戰果顯示，改呼叫共用 `revealBattleResultIfReady()`；主迴圈與所有 HUD 更新現在都經過相同時間閘門，核爆動畫期間不會因 UI 重繪提前覆蓋戰場。
- 未觀察核爆摧毀主堡、核電廠連鎖核爆、雙方同時滅亡及重播結果畫面；未跑測試、建置或發布，待統一戰鬥收尾驗證。

## v1.667 巨神兵新圖集 WebP 壓縮回到舊版體積（2026-12-25，開發中）

- v1.665 新 base／walk 圖集以 q92 編碼合計約 1.39 MiB，比舊版合計約 1.04 MiB 多約三分之一，會增加核能素材背景載入時間。
- 將兩張新圖改以 WebP q84、alpha q100 編碼；base 約 496 KiB、walk 約 576 KiB，合計約 1.05 MiB，和舊版總傳輸量相近。兩張解碼預覽未見明顯整體細節損失；base 攻擊閃光的暖色外溢仍靠 renderer 清邊處理。
- 尚未在原尺寸遊戲倍率下觀察壓縮細節、透明清邊與實際動畫；未跑測試、建置或發布。

## v1.668 首戰閘門只等待開場會出現的素材（2026-12-25，開發中）

- 使用者驗收再次發現素材載入慢，剛進戰場時常只看到 SVG／簡化備援圖。檢查啟動批次後發現，即使首局開場沒有船艦或飛機，首戰閘門仍等待早期海空圖集解碼，延長開場等待。
- 首戰閘門現在只等本局勢力部隊、首幀地景／地表、建築及資源圖；海空圖集改為開戰後立即高優先背景載入。單位第一次進入可見畫面時，renderer 仍會把同一個載入中的請求升為高優先。後期與未出現在開場的素材不再阻塞首戰。
- 尚未量測慢速連線開場時間，亦未觀察海空單位早期出現時的素材就緒畫面；未跑測試、建置或發布，待開發收尾後統一驗證。

## v1.669 重擊爆點增加拋物線飛散碎塊（2026-12-25，開發中）

- 普通重擊爆炸已有擴散光圈、短促衝擊環、煙塵和直線碎片，但缺少離地飛散後落回地面的塊狀碎片，爆點仍偏平面。
- 非核爆、尺寸至少 30 的重擊加入七塊有固定方位、上升弧線及落地弧度的碎片；方位由爆點座標決定，不使用隨機數或改變模擬狀態。核爆保留專屬四階段演出，不套用一般碎塊。
- 尚未觀察陸海不同爆點、連續重擊密度與低畫格率表現；未跑測試、建置或發布，待特效開發收尾後統一驗證。

## v1.670 巨神兵暖色外暈只保留被裝甲包圍的像素（2026-12-25，開發中）

- 實際查看新 base 圖集原圖仍能看到攻擊格外側大片紅／黃背景溢色；v1.660 的暖色像素在 3×3 範圍內鄰接 4 個實心像素即可保留，仍可能把貼著裝甲輪廓的背景光暈當成甲片。
- Renderer 的暖色保留條件提高到 3×3 內至少 6 個實心裝甲鄰點，並保留獨立亮金炮焰核心遮罩。原始圖集和走路圖來源不變，清邊只寫入遊戲記憶體畫布。
- 依原圖生成的修整候選仍為 1254×1254，未提高解析度且仍帶紅黃外暈，因此不接入。尚未觀察 Renderer 清邊後四向姿勢、細小金色甲片與攻擊炮焰畫面；未跑測試、建置或發布，待巨神兵美術收斂後統一視覺驗證。原始每格約 313px，高 DPI／高縮放的解析度柔化仍需單獨評估。

## v1.671 普通單位命中加入身體中心短閃（2026-12-25，開發中）

- 普通單位原已有受擊亮度變化，但以高透明度實心圓覆蓋本體，遮掉 sprite 細節。檢查原始實作後，修正方向由「新增命中光」調整為保留亮度提示、改良覆蓋方式。
- 以既有 `hitFlash` 驅動 0.24 秒暖白徑向漸層，取代遮蔽本體的實心圓；漸層使用 screen 疊加保留 sprite 紋理，與血量及模擬傷害分離，不改同步狀態。
- 尚未觀察兵群密集交火時的閃光重疊、海空單位與色彩辨識；未跑測試、建置或發布，待戰鬥特效收斂後統一驗證。

## v1.672 命中漸層取代實心遮罩，不重複疊光（2026-12-25，開發中）

- 原受擊圓確認為單位 sprite 之上的實心亮圓；初稿先加入新漸層但仍留下舊圓，會造成兩層亮光並加重遮蔽。
- 移除初稿中位置較早的重複漸層，改在原實心圓位置直接以暖白徑向漸層取代，沿用相同 `hitFlash` 與 0.24 秒時長，只有一層命中亮光。
- 尚未觀察實際戰鬥的單位紋理可讀性、低血量特效重疊及手機畫面；未跑測試、建置或發布。

## v1.673 AI 兵力上限納入所有建築佇列（2026-12-25，開發中）

- AI 的步兵／弓兵 24、騎兵 30、工業時代加農炮 35 上限只計算場上單位，未計入已排入兵營、靶場、馬廄或工坊的訓練。AI 每個決策週期可再排一輪，超出預期隊伍規模並消耗升級與擴建資源。
- 這些上限改依場上單位加所有己方生產佇列計算；同一回合步兵入列後會立即計入弓兵上限判斷，避免雙重越界。工人與海空等其他策略仍由各自既有目標控制。
- 尚未跑 AI 長局與資源／人口矩陣；未測試、建置或發布，待 AI 開發收尾後統一驗證。

## v1.674 首幀後的海空素材改低優先背景載入（2026-12-25，開發中）

- 使用者補充驗收問題：遊戲素材載入慢，開場有時只看得到 SVG／簡化圖；要求記錄並改善素材載入優先級，可用進度條且先載立即會用的素材。
- 現有流程已用進度面板追蹤首幀與背景素材，但陸戰開場後海空圖集仍以高網路優先級立即載入，會與遊戲開始後首次可見的地面兵種／建築素材競爭頻寬。
- 海空圖集背景批次改為低優先；船或飛機首次進入可見繪製時，既有 renderer 路徑會將相同的載入請求升為高優先。首次戰場閘門仍只等待開場必要圖片，其餘素材由既有進度面板繼續顯示補載進度。
- 尚未在限速網路觀察開場與海空單位首次出現；未跑測試、建置或發布，待素材與其他遊戲開發完成後統一驗證 SVG／簡化備援露出與載入進度。

## v1.675 背景補載先排陸軍與防空素材（2026-12-25，開發中）

- v1.674 已把海空圖集降為低優先，但背景批次仍先等待海空圖集整批完成，再開始現代陸軍、防空車、航母、核能及世界素材；低急迫圖集仍會拖住其他後續素材。
- 重排背景批次為現代陸軍／防空／航母、核能（房規開啟時）、時代建築與地景，最後才補載共用海空圖集。把各批進度範圍調整為連續區間；可見單位仍透過 renderer 將自己的下載請求立即升為高優先，不必等背景佇列輪到海空批次。
- 未在限速網路確認背景進度是否連續、載入錯誤重試及海空單位提前出現；未跑測試、建置或發布。

## v1.676 巨神兵攻擊姿勢加入蓄力與收勢段（2026-12-25，開發中）

- 巨神兵現有攻擊列只有一張出拳格，雖然已加前衝、縮放蓄力與回收位移，整個冷卻期間仍持續顯示出拳外形，動作段落不夠清楚。
- 依既有攻擊進度，前 18% 與後 24% 顯示待機姿勢作蓄力及收勢，中間 58% 顯示出拳格；沿用既有縮放、位移和同步攻擊計時，不改圖集格位或傷害規則。
- 未觀察四方向與不同攻擊週期的連續性、畫面比例及多人同步觀感；未跑測試、建置或發布。

## v1.677 AI 兵力上限只計入相符兵種（2026-12-25，開發中）

- 回看 v1.673 後發現新上限 helper 把所有己方單位及所有生產佇列混算；工人、海軍或空軍會占掉步兵／弓兵、騎兵、加農炮的名額，使 AI 可能提早停止生產對應軍隊。
- 上限改成按兵種集合分別計算場上單位與所有建築內相符佇列：步兵＋弓兵共 24、騎兵 30、加農炮 35；步兵入列後仍會即時納入同回合弓兵判斷。
- 未做 AI 長局與混合兵種資源矩陣；未跑測試、建置或發布。

## v1.678 巨神兵出拳姿勢對齊下一次命中（2026-12-25，開發中）

- v1.676 把中段出拳格放在攻擊冷卻的 18%–76%；但遊戲於 attackTimer 歸零時才結算傷害並重設冷卻，該姿勢因此和下一次命中錯開。
- 將巨神兵冷卻前 68% 作為後撤蓄力，中段持續待機姿勢；最後 32% 前衝，最後 18% 顯示出拳格並在計時歸零的下一次打擊處抵達前緣。縮放同步收縮／伸展，仍只讀模擬既有計時，不改傷害時點。
- 尚未觀察單位初次攻擊、連續攻擊節奏及不同遊戲速度的命中同步；未跑測試、建置或發布。

## v1.679 巨神兵高解析候選仍未提高源像素（2026-12-25，開發中）

- 以現用 4×4 圖集作參考產生高解析編修候選；工具仍輸出 1254×1254，與現用圖集同尺寸，攻擊格周圍紅／黃外暈也仍明顯，沒有達到提高源解析度或清除外暈的條件。
- 候選留在生成暫存區，沒有接入遊戲或覆蓋現用素材；目前確認單靠此編修流程不能解決每格約 313px 的 HiDPI 放大柔化問題。
- 巨神兵解析度／外暈仍未完成；未跑測試、建置或發布。後續需以實際遊戲顯示倍率改善清晰度，避免把同尺寸或更差候選當成修正。

## v1.680 文字重建的巨神兵 atlas 仍受生成解析度限制（2026-12-25，開發中）

- 依 v1.679 結果改用文字規格從零產生 4×4 巨神兵圖集，明確要求 2048px 以上；實際輸出仍固定為 1254×1254，攻擊格及輪廓仍有紅黃外暈，動作細節也改變，不能替代現用圖集。
- 搜尋本機 BlenderAgent／專案檔案，未找到南海巨神兵專用 Blender 模型可直接輸出高解析姿勢圖。a3d 工坊環境正常，但建立新模型仍需從零建造與美術收斂，不能把生成候選直接當成解析度修復。
- 兩種 imagegen 路徑都未提高每格約 313px 的有效源解析度；未接入候選、未跑測試／建置／發布。巨神兵畫質仍待以可控的高解析資產或遊戲倍率方案改善。

## v1.681 首頁就緒後顯示首戰素材預載進度（2026-12-25，開發中）

- 玩家回報遊戲素材載入慢，開場常先看到 SVG／簡化圖，提出立即使用素材優先載入、其他素材背景補載，並以進度條呈現等待狀態。
- 原流程首頁圖解碼後會收起 boot loading；首戰必要圖仍在背景解碼，直到按下開戰才顯示阻擋式進度。首頁可操作期間缺少首戰預載狀態，容易讓人以為遊戲已可完整顯示或素材未載入。
- 首頁就緒後保留右下角非阻擋素材卡，顯示首戰開場部隊、建築及地表圖像解碼進度；只有必要圖片實際解碼完成後才收起。點擊開戰仍由既有首幀閘門保證素材就緒，非必要素材繼續背景載入。
- 未跑測試、建置、慢速網路觀察或發布。初期 SVG／簡化備援露出仍須在統一驗證時釐清實際畫面來源；巨神兵解析度候選仍未採用，待能取得更高有效源解析度再改善。

## v1.682 時代建築圖集載入期間保留正式圖像（2026-12-25，開發中）

- 追查 Renderer 實際簡化建築路徑發現：時代升級後會開始延後載入該時代建築 atlas，但圖集尚未解碼時 `buildingSprite()` 回傳失敗，呼叫端因此繪製 Canvas 幾何簡化屋身，即使開場基礎建築 atlas 已就緒。
- 時代 atlas 未就緒時改用已解碼的基礎建築 sprite，正式新時代 atlas 解碼後再自動切換；house 專用時代素材仍優先，未解碼時同樣由可用建築 atlas 顯示。只有基礎圖也不可用時才允許既有 Canvas fallback。
- 未觀察升時代期間建築切換、核能建築及多人回合的實際顯示；未跑測試、建置或發布，統一驗證待全部開發收尾後。

## v1.683 專用建築素材載入期間沿用已解碼 atlas（2026-12-25，開發中）

- Renderer 追查發現教堂與早期風力發電機在專用 WebP 尚未到位時直接 return，機體不顯示；機甲工廠與核電廠則會落入通用 Canvas 幾何建築。這些素材均在建築首次繪製時才開始 lazy load。
- 專用圖尚未解碼時改從已解碼時代建築 atlas 暫用相近正式 sprite：教堂沿用主城格、機甲工廠沿用機場格、核電廠沿用工業設施格；早期風場沿用 atlas 自有風車格。專用圖到位後自動改回正式素材，其他建築正常選用時代圖集。
- 尚未檢視不同時代／專用建築替換前後版面與尺寸；未跑測試、建置或發布，待統一畫面驗證。

## v1.684 巨神兵姿勢 atlas 每格解析度翻倍（2026-12-25，開發中）

- 現用 base atlas 每格 313px，DPR 2／預設倍率下會放大到約 468 實體像素；此前文字重建及原圖編修均未突破 1254×1254，攻擊暖暈仍在。
- 以四張 2×2 高解析生成姿勢表拼成方向格位正確的 2508×2508 4×4 atlas，每格 627px；攻擊列改為清楚的出拳姿勢、受擊與倒下各有獨立姿態。WebP q76 為 963 KiB，舊 base 圖約 495 KiB；巨神兵屬核能後期素材，仍在後期延遲載入清單。切換到新 atlas 並關閉舊版炮口火光保留遮罩，一般暖色／紅邊清理仍保留。
- 源像素已達到 DPR 2 預設 zoom 的取樣需求，但尚未以遊戲倍率檢視甲片、輪廓清理、出拳連續性、記憶體與解碼卡頓；未跑測試、建置或發布，待統一驗證。

## v1.685 建築與陸上艦炮爆點使用現有 CC0 爆炸音（2026-12-25，開發中）

- `sim.ts` 的建築摧毀只送出不帶 unitType 的 `blast` 事件；音效選擇只把轟炸機與航母爆點導向已載入的 `explosion-crunch-002.ogg`，建築爆破和海軍對陸地設施重擊仍落入合成噪音。
- 所有非核 `blast` 事件現在使用既有 CC0 爆炸樣本；海上目標仍先走船艦命中音，加農炮／巨神兵近戰重擊仍保留金屬撞擊音，核爆仍走專用低頻爆炸。沒有新增或合成音檔。
- 尚未聽取建築倒塌、艦炮陸上命中、轟炸及航母攻擊的混音與頻率；未跑測試、建置或發布，統一聽感驗證待全部開發收尾後。

## v1.686 首戰不再等待裝飾地景 atlas（2026-12-25，開發中）

- 首戰素材閘門把地景裝飾 atlas 和核心地表、建築、資源圖一樣列為阻塞素材；該 atlas 只用來畫樹木與枯木，缺少時不妨礙單位、地形或可操作遊戲。
- 移除地景裝飾 atlas 對首戰閘門的依賴；仍由戰場背景補載批次載入，Renderer 首次需要繪製裝飾時會提高同一請求優先級。
- 尚未以冷快取／限速網路量測開戰時間，也未確認裝飾補載完成前的視覺；未跑測試、建置或發布，併入後續統一驗證。

## v1.687 船艦被障礙擋住時不再原地轉向（2026-12-25，開發中）

- 船艦碰撞守門會將無效前進步伐取消為原地停留，但原本的收尾分支仍把船頭設為本 tick 的新轉向角；多 tick 下船可原地轉過大角度，再沿新船頭方向移動，形成不符合船體動態的轉向後平移。
- 移除碰撞停步時的船頭角度更新，海空單位只在實際移動後更新朝向；仍保留有效切線／倒退步伐和失效航線重算。未跑測試或驗證，岸線與建築繞行結果待統一驗證。

## v1.688 緊急倒退不受航點接近減速牽制（2026-12-25，開發中）

- `approachFactor` 會在靠近航點時把一般速度壓低到 28%，`reverseEscape` 原本又以 `stepSpeed` 計算倒退距離，使慢速航母在貼岸／急轉航點附近只以受限速度的 45% 倒退，脫困位移過小。
- 緊急倒退改按單位完整 movement speed 的 45% 計算，航點接近減速仍只作用於正常前進；倒退候選仍須通過船體岸距、建築碰撞與世界邊界檢查。
- 尚未做岸邊場景重現或統一驗證；未跑測試、建置或發布。


## v1.689 近岸倒退脫困優先增加船體岸距（2026-12-25，開發中）

- 近岸守門允許船心仍在水上且船體岸距負值時，以岸距嚴格增加作為脫困條件；`reverseEscape()` 原本在多個安全候選間主要按轉角與擁擠度排序，可能選到只微幅增加岸距的方向。
- 船體仍在岸距安全包絡內時，倒退候選加入按單位倒退距離正規化的岸距增量獎勵；安全包絡外維持既有轉角與擁擠度排序。所有候選仍通過既有船體地形及建築碰撞檢查。
- 未跑測試、建置或發布；不同海岸曲率、航母船身與貼岸脫困結果待統一驗證。


## v1.690 巨神兵步態維持與站立姿勢相同高度（2026-12-25，開發中）

- 現用站立 atlas 每格 627×627，步態 atlas 每格 362×272；Renderer 固定兩者繪製寬度，造成步態高度只有站立的約 75%，巨神兵開始走路時會明顯縮小。
- 改為固定顯示高度並依每格來源長寬比計算寬度，步態保持相同機體高度並允許跨步姿勢自然變寬；攻擊縮放仍同時作用於高寬。
- 本輪 imagegen 清邊候選回到 1254×1254、仍可見外暈且擾動格內姿勢，未採用；目前高解析 v5 保留。尚未觀察遊戲實際顯示比例和動畫切換，未跑測試、建置或發布。


## v1.691 戰鬥音效節流按交戰區分開（2026-12-25，開發中）

- `GameAudio.play()` 原本讓全地圖同類 `hit`／`blast`／`shot` 事件共用一個節流時間；一處戰鬥會抑制另一處同時發生的戰鬥音效，即使事件位置相距很遠。
- 對帶座標的射擊、命中及爆炸改用 420 世界單位網格作節流區域，同區維持原有事件類型與 heavy-weapon 節流間隔；沒有座標的提示及 UI 聲音仍用原全局節流。
- 尚未聽取多區域並行戰鬥混音／音量；未跑測試、建置或發布，待統一音效驗證。

## v1.692 首屏素材載入進度從零件數起顯示（2026-12-25，開發中）

- 開機遮罩原本在首頁第一張圖片解碼前使用不定進度；遊戲內每個圖片批次也只顯示 0%，玩家無法分辨載入是否正常或這批共有幾張素材。
- 開機遮罩先顯示 0% 和 0 件；首頁、首幀與背景圖片批次啟動時，進度顯示已解碼數／總件數及百分比。首幀仍優先等待本局會立即出現在畫面的陣營兵種、建築、地表與資源圖像，後期時代及專用圖像留在背景批次。
- 尚未驗證冷快取／慢網路，也未確認 SVG／幾何備援圖的完整觸發來源；未執行測試、建置或發布。

## v1.693 早期船艦與海空素材提前載入（2026-12-25，開發中）

- 船艦與飛機共用俯視素材原本在核能素材及世界建築／地景背景批次之後才載入；對局已開放時若先訓練船機，會先使用陣營通用單位圖。
- 將早期船艦與海空俯視圖集排到現代陸軍／防空／航母背景批次後、核能和世界素材之前；請求建立時直接設 high 優先，並納入同一進度條的 25%–45% 階段。完整背景進度最後由世界素材批次推進至 100%。
- Renderer 尚保留通用 atlas 作為實際下載期間的暫用圖；仍需繼續追 SVG／幾何備援畫面的來源。未執行測試、建置、慢網路驗證或發布。

## v1.694 背景部隊圖只載入本局參戰勢力（2026-12-25，開發中）

- 現代陸軍與防空素材原本會不分對局載入三個勢力，單／雙方遊戲也下載沒有參戰的勢力圖；背景載入啟動點在建立 `game` 前，因此無法準確取本局勢力。
- 開局後等對局與真人勢力設定完成，再啟動背景批次；現代陸軍與防空圖集以 `game.factions` 去重後載入，航母仍載入共用圖。未參戰勢力素材保留首次實際使用時的高優先 lazy load。
- 未執行測試、建置、慢網路量測或發布；需確認多人 checkpoint 還原後新出現的勢力仍能及時補載。

## v1.695 重型命中與非核爆炸加入錄音變體（2026-12-25，開發中）

- 重型金屬命中原本只使用一個 Kenney CC0 樣本，所有非核爆炸也只用一個爆炸樣本，密集戰鬥容易反覆聽到同一聲音。
- 加入三個重型金屬 impact 與三個 explosionCrunch CC0 變體；重型命中及非核爆炸各按既有戰鬥變化輪流播放，維持原節流、音量類別和事件分區。核爆與船艦命中仍保留專屬樣本。
- 檔案 SHA-256 與來源已記錄在 `src/assets/audio/sfx/SOURCES.md`。尚未聽取音色／混音或跑測試、建置及發布。

## v1.696 核爆低頻錄音加入第二變體（2026-12-25，開發中）

- 核爆事件原本只有一個低頻爆炸錄音；非核爆炸變體不套用至核爆，保持其專屬音色。
- 加入 Kenney Sci-Fi Sounds 的第二個 CC0 低頻爆炸，核爆音效在兩個專屬樣本間輪替；核爆視覺、延後結算時間和事件節流未改。
- 新檔 SHA-256 與來源已記錄在 `src/assets/audio/sfx/SOURCES.md`。尚未聽感檢視、測試、建置或發布。

## v1.697 船艦移動改用獨立引擎循環錄音（2026-12-25，開發中）

- 船舶循環聲原本重用車輛引擎樣本，只靠低通濾波與降速區分，海軍和陸上車輛缺少各自錄音。
- 加入 Kenney Sci-Fi Sounds CC0 的第二個 engineCircular 錄音，海上單位循環與移動指令回饋專用此樣本；車輛、飛機來源不變，海上低通及 0.76 播速保留。
- 新檔 SHA-256／來源已記錄在 `src/assets/audio/sfx/SOURCES.md`。尚未聽感檢視、測試、建置或發布。

## v1.698 首頁更換勢力時預載正式兵種圖集（2026-12-25，開發中）

- 開場預載只涵蓋預設勢力與建國；玩家在大廳改選其他勢力後，該勢力兵種 atlas 會延到開戰流程才載入，造成開始時仍看到簡化造型或等待追加素材。
- 改為選勢力後先等既有首幀批次完成，再於大廳背景載入目前仍被選中的勢力正式單位圖集；快速連選時取消已過期選項的追加載入。開戰既有 ready gate 仍會等待確切參戰勢力圖像。
- 此項直接縮短改選勢力後的開戰追加等待；沒有執行測試、建置或發布，慢網路下的畫面與時間仍待統一驗證。

## v1.699 巨神兵步態圖集解析度根因盤點（2026-12-25，開發中）

- 巨神兵站立／攻擊 atlas 為 2508×2508（627px／格）；步態 atlas 只有 1254×1254（約 313px／格）。預設鏡頭下步態畫面約需 468 個實體像素，高 DPI 顯示時會放大約 1.5 倍，解析度不足可能使移動姿勢比站立更軟。
- 以原步態圖集做點陣升解析候選；工具仍輸出 1254×1254 且保留紅色外暈，沒有替換正式素材，避免把失真的候選接進遊戲。
- 下一步需產出格位完全一致、至少 2508×2508 且邊緣乾淨的步態 atlas，再接入並於最後統一檢視；本輪未執行測試、建置或發布。

## v1.700 船艦 A* 起點邊加入全程船體碰撞檢查（2026-12-25，開發中）

- A* 尋路檢查了起點後的格點邊，卻刻意略過船艦起點到第一個格點的掃掠路徑。此例外可能讓路線首段穿過岸線或建築緩衝區，局部 steering 隨後持續拒絕沿路移動。
- 移除起點邊略過條件，首段也用同一個 `clearDirectSegment()` 檢查船體掃掠、岸線與建築；既有船體已處於安全包絡內時，只准向外的單調脫困條件仍在 `validTerrain`／建築碰撞檢查中生效。
- 未重現場景或跑測試、建置、發布；不同船型與靠岸命令結果待最後統一驗證。

## v1.701 大廳預載早期船艦與飛機圖集（2026-12-25，開發中）

- 海空俯視圖集原本等到建立對局後才由背景佇列開始請求；玩家若很快生產船艦或飛機，專用 atlas 尚未解碼時會先看到陣營通用單位圖。
- 首幀素材完成後即在大廳以低網路優先級預載共用早期海空圖集；背景補載沿用相同 Promise 與 image，不重複發送請求。核心首幀閘門不等待海空圖，其他時代和世界裝飾仍留在後續批次。
- 未量測冷快取或限速網路下的競爭情況，未跑測試、建置或發布；首艦／首架飛機是否消除簡化圖仍待最終統一驗證。
- 實作更新：首幀圖集解碼後即啟動低優先級預載；大廳仍可操作，載入進度卡顯示這批圖像狀態。進入對局時背景佇列等待／沿用同一 Promise 與 Image，不再第二次啟動海空圖集請求。

## v1.702 AI 防空生產納入聯盟總兵力並補足陣亡（2026-12-25，開發中）

- AI 原本只計算自己隊伍的防空車，聯盟內其他 AI 已部署的防空力量未納入需求；同時陣亡防空車仍被計入存量，可能壓住補產。
- 空軍威脅改合併所有同盟 AI 可見的存活敵機；防空車存量改合併同盟 AI 存活車輛和生產佇列，陣亡單位不再占目標數。防空需求上限、難度比例與從己方鍛造場生產的規則維持原值。
- 未跑測試或長局多人 AI 驗證；需在統一收尾時確認 2v2／4v4 的生產分工及視野共享效果。
- 同一套聯盟存量也套用陸海反制兵種（步兵、弓兵、騎兵、加農炮、砲艇、戰艦、防空驅逐艦與截擊機）；盟友已生產及排隊中的存活反制兵會納入目前需求，避免同盟 AI 因各自只看本隊存量而重複補同一兵種。
- 陸海反制威脅也合併同盟 AI 各自可見的存活敵軍，讓一隊能因盟友偵察到的敵方編組提前補反制兵；出擊和目標分派仍由既有各隊視野邏輯控制。

## v1.703 船艦近岸移動檢查轉向中的船體包絡（2026-12-25，開發中）

- 每步近岸守門原本只按候選新船頭角度計算船體沿岸投影；從上一步船頭轉到本步角度時，中間掃過的較大船體投影可能短暫碰岸。
- 實際單步候選若仍在本 tick 位移距離內，沿舊、新船頭間的最短角度弧取樣四個中間角度，以其中最大的船體岸距投影檢查；遠處 A* 格點保持單一航向檢查，避免把整條預算路線都錯誤套入當前轉向角。
- 未跑測試或船型／曲率矩陣驗證；窄島、斜岸與航母轉向需待統一收尾檢查。

## v1.704 首屏素材慢載與 SVG 備援露出列入待修（2026-12-25，開發中）

- 最新驗收回報：遊戲素材載入偏慢，開局常先看到 SVG 圖型。玩家提出可用載入進度提示，並優先解碼開局立即會顯示的素材，其他素材再背景補載。
- 目前程式已有首幀優先佇列與進度卡，但不能據此認定問題已解決；尚未定位實際露出的 SVG 是哪個 UI／Canvas 備援路徑，也沒有冷快取或慢網路下的畫面證據。
- 待續查 SVG／簡化造型的引用與啟用條件，讓首屏必要正式素材完成解碼前明確呈現整備狀態、完成後再開放戰場；非必要素材維持分批背景載入。統一測試仍留到全部開發項目完成後。

## v1.705 實測驗收新增 18 項遊戲體驗修正（2026-12-25，開發中）

### 介面、載入與升級資訊

1. 載入文字改用世界觀內的玩家語言，例如集結／整備／補給，不向玩家顯示「解碼、素材、批次、優先級」等工程術語；數字進度可保留，但標籤要像戰場準備狀態。
2. 「補齊戰場圖像」及非必要圖像載入移至背景靜默執行；不再以卡片或進度條持續展示。只在真正阻塞玩家進入對局或素材失敗需處理時顯示簡短遊戲化訊息。
3. 升級時代畫面顯示完整升級條件、目前數值、需求值，以及尚缺資源／科技／建築等逐項原因；可升級時清楚呈現所需成本與時間。
4. 公開邀請入口提升辨識度與參與意願，以克制、偶發的遊戲內視覺提示吸引注意；玩家回覆應戰前可先進聊天室交談，確認後再加入對局，並保留房間身分與流程一致性。

### 建造、移動與戰鬥規則

5. 城牆由線段下令建造：玩家指定起點與終點，系統沿線逐格配置牆段並逐段施工；加入正式牆／門素材與方向、轉角表現，不以單點放置或 SVG 圖示代替實際建築。
6. 攻擊模式持續追擊可攻擊目標；防禦模式守住指定位置，不主動離開陣位追擊；巡邏按設定路線往返、不追出巡邏範圍，範圍內敵人清除後回到原巡邏線並恢復巡邏。
7. 船舶縮小轉向半徑，同時保留船體掃掠碰撞檢查，不能為了轉得快而穿岸或卡岸。
8. 轟炸機投彈時移除炸彈前方多餘的線條特效，只保留符合彈道與速度的炸彈本體／尾跡效果。
9. 修正轟炸機拆除己方建築無效：明確定義拆除命令的有效目標、投彈傷害與己方建築規則，確保命令回饋和實際結果一致。
10. 修正轟炸機攻擊時偶發停在空中：攻擊期間仍沿可飛行航線通過目標、投彈後持續飛行並轉入下一次攻擊／返航狀態，不產生固定翼懸停狀態。
11. 拓荒者加入拆除功能，提供可辨識的選取命令、拆除進度與取消／完成回饋，依建築所有權及遊戲規則處理材料返還。
12. 統一核電廠被拆除的結果：拓荒者執行拆除與軍隊攻擊己方核電廠走一致的毀損／爆炸規則，避免工作者拆除無爆炸而攻擊拆除卻引爆的矛盾；定義清楚的友軍爆炸傷害結果。
13. 飛機加入續航／燃料或出擊時間限制；達門檻後自動規劃回機廠補給，補給完成才可再次出擊，避免永久滯空與空軍規模無成本累積。
14. 巨神兵摧毀核電廠後，處理爆坑／殘骸地形與單位脫離：不可把機甲留在障礙碰撞體內，攻擊結束後需找合法離開位置並恢復可控移動。

### 單位、美術、AI 與終局演出

15. 巨神兵選取範圍覆蓋完整身體與合理點擊緩衝，而非只有腳部 hit area；不擴大會遮住鄰近單位的非必要區域。
16. 教會治療改由神父角色執行：配置符合時代與陣營的正式神父外觀／動作及治療來源，不能再由拓荒者從教會出來治療。
17. 受傷機甲可返回機甲工坊修復；建立返廠、等待修復、耗時／成本與修復完成再部署狀態，工坊佔用及取消行為需一致。
18. 核爆提升為完整終局級演出：加入可辨識的閃光、衝擊波、火球／雲柱、地表破壞與殘留效果；爆炸視覺完成前不提前顯示勝負結算，且提供效能可控的分層呈現。

### 開發順序

- 第一批：整理載入／升級訊息與公開邀請入口；並修正拆除命令及核電廠拆除規則這類直接操作矛盾。
- 第二批：完成攻擊／防禦／巡邏狀態契約，再處理轟炸機停滯、投彈線條、返航補給及船舶轉向，避免單位狀態互相覆蓋。
- 第三批：完成城牆線段施工、拓荒者拆除、巨神兵碰撞／選取與機甲維修，再製作神父角色與核爆終局演出。
- AI 難度提升需先盤點現有難度參數、經濟與反應策略，明確拉高資源效率、偵察／反制／出擊節奏並保留難度階梯；在上述基本命令語義穩定後實作。
- 仍依既定節奏先開發並發布供實際試玩；統一測試、建置與完整矩陣驗證留到開發收尾。這 18 項尚未實作或驗證。

## v1.706 首批遊戲化介面與防守命令實作（2026-12-25，開發中）

- `src/v2/main.ts`：載入狀態改以「集結兵力／戰場整備／後方補給」呈現；首頁與首戰必要項目保留可讀進度，非必要背景補載不再顯示卡片，補給失敗時仍提供重試。首頁初始遮罩文字同步調整，移除「解碼、素材、背景載入」等工程字眼。
- 時代頁新增常駐條件說明：逐項列出升級資源目前值／需求值、短缺數量及其他阻擋原因；升級進行中顯示進度。
- `src/v2/sim.ts`：陸上防守單位不再追出陣位；敵人已在武器射程內才開火，否則回到指定守點。固定翼仍保留通過／盤旋攻擊，不採懸停方式。
- `src/v2/render.ts`：移除轟炸機炸彈由高空投影至地面的多餘垂直線，保留炸彈與地面陰影。
- 未跑測試、建置、實機或慢網路驗證，也未發布。攻擊追擊、巡邏回線、轟炸機停滯與投彈畫面仍需後續開發和最後統一驗證。

## v1.707 拓荒者／轟炸機拆除與預設 AI 難度上調（2026-12-25，開發中）

- 拆除命令可由拓荒者或作戰部隊執行；選取拓荒者時顯示拆除入口，指定己方非主城後靠近並依工人既有攻擊間隔拆解。運輸船與正在施工的拓荒者仍不接受此命令。
- 轟炸機的拆除投彈現在標記為明確拆除任務；爆炸範圍仍只傷害敵方單位／建築，但會命中指定的己方建築。核電廠血量歸零仍沿同一核爆結算路徑，修正轟炸機拆除己方建築不生效。
- 單人 AI 難度預設由「容易」調為「標準」，並保留容易／困難選項；尚未重調標準與困難 AI 的經濟、反應速度和策略。
- 未跑測試、建置或對局；拆除半徑／進度、核電廠爆炸連鎖及難度差距待統一收尾驗證。

## v1.708 巨神兵全身可選取、船艦縮小轉向半徑（2026-12-25，開發中）

- 巨神兵點選判定由腳邊圓形範圍改為覆蓋整體身高的世界座標矩形；選取框也移至機體周圍，讓頭身點選與選取回饋一致。
- 所有海軍單位轉向半徑再縮約兩成：小艇、運輸船、戰艦、驅逐艦、裝甲艦與航母分別調整；船體掃掠岸距與碰撞守門維持，避免轉彎改善變成穿岸。
- 未跑測試、建置或實機畫面驗證；巨神兵與近岸各型船轉向的實際命中區／路徑安全待統一驗證。

## v1.709 巡邏不追擊並在原路線內交戰（2026-12-25，開發中）

- 巡邏單位只搜尋武器射程內的敵人；若指定目標移出自身射程，立即停止追逐並沿原巡邏目標／端點繼續移動。目標在射程內被擊敗後，也會回到原路線並維持兩端往返。
- 地面防守單位必須回到指定守點 16 世界單位內才會開火；敵人在射程外時持續回防，不追擊。攻擊命令與固定翼攻擊通過／盤旋不受此規則覆蓋。
- 未跑測試、建置、AI／多人同步或實機驗證；巡邏端點接敵、守點附近多目標與守點遭摧毀情境待統一驗證。

## v1.710 固定翼攻擊繞飛避開目標碰撞體（2026-12-25，開發中）

- 轟炸機攻擊停滯的一個程式根因是固定翼進入射程後以固定 78–150 世界單位半徑繞目標；大型建築的建築半徑加飛機碰撞半徑可能大於此值，移動被碰撞守門取消但攻擊分支仍繼續。
- 固定翼繞飛半徑現在不小於目標建築／單位的碰撞外緣加 24／36 世界單位，保留依武器射程計算的攻擊距離與固定翼圓弧運動。
- 未跑測試、建置或實機觀察；建築近旁、單位群阻塞、敵我交戰及核攔截機動仍待統一驗證。

## v1.711 固定翼續航、返場整補與任務恢復（2026-12-25，開發中）

- 偵察機／截擊機／轟炸機分別設定 72／58／48 秒出擊續航；按實際返場路程估算燃料保留量，門檻到達後中止接戰並飛往最近完工己方機場。不可用機場時停止出擊，等候機場可用。
- 抵達機場外緣後停留整補 12 秒，整補期間不攻擊／移動；完成後續航補滿並恢復原移動點或攻擊目標。整補位置比舊 B-2 停靠點更靠近跑道，與機場碰撞距離保留安全間隔。
- 玩家返航期間新下達的任務會取代返場後的舊任務；續航、返航、整補、原目標及移動點納入 unit checkpoint／重播狀態並加上輸入驗證。選取面板顯示剩餘續航、返航／等待機場或整補倒數。B-2 維持原核彈投放後返航補彈流程。
- 未跑測試、建置、回放／多人 checkpoint、不同機場摧毀時序或 AI 長局驗證；機場同時整補數量、真實落地外觀與空戰節奏需待統一收尾評估。

## v1.712 神父治療外觀與巨神兵工坊維修（2026-12-25，開發中）

- 教會治療者在 Renderer 由獨立 Canvas priest sprite 呈現：深色長袍、白領、祭帽、十字杖與祈禱冊，不再畫成戴工帽、帶工具的拓荒者；保留既有醫療 AI 與治療計時。
- 受傷巨神兵右鍵己方完工機甲工坊會設定返廠維修；靠近工坊後每秒恢復 24 HP，完整 1760 HP 約需 74 秒。維修期間停止攻擊並顯示返廠／剩餘維修時間；修滿後清除維修狀態，玩家可重新下令。
- AI 巨神兵生命低於 55% 且有完工工坊時自動返廠；工坊被毀會改用其他己方工坊，沒有可用工坊則解除維修任務並提示。
- 維修工坊 ID 納入單位 checkpoint 狀態與驗證；未跑測試、多人／重播、工坊遭摧毀、不同損傷程度或神父畫面驗證，也未建置／發布。

## v1.713 本次實測清單覆核與後續修正順序（2026-12-25，開發中）

- 使用者再次確認的 18 項實測問題已納入 v1.705 的同一份工程待辦，這次不另開重複票；以 v1.706–v1.712 的程式變更作為目前進度：載入文案／背景補載呈現、升級條件、防守與巡邏、炸彈垂直投影線、拓荒者與轟炸機拆除、標準 AI 預設、巨神兵全身選取、船舶轉向、固定翼攻擊繞飛與返場整補、神父角色外觀、工坊修復已進入實作。
- 尚未以實際遊戲結果確認上述項目已解決；尤其「轟炸機攻擊時仍停空」、「友軍核電廠拆除爆炸一致性」、「守點與巡邏的完整狀態交接」、「拆除進度與取消」、「神父出場來源與動作」、「工坊可達性／修復成本」、「核爆完整演出後結算」仍是未收斂項目。
- 後續順序固定為：先把戰鬥命令狀態（攻擊追擊、防禦定點、巡邏往返與回線）和空軍攻擊／拆除／返航接合完整；接著做牆段線施工與正式非 SVG 美術、拓荒者拆除及核電廠拆除一致性；再處理巨神兵爆坑脫困、神父治療流程和機甲工坊返修收尾；最後完成 AI 強度、公開邀請聊天室、載入背景體驗及核爆終局演出收斂。
- 已寫程式但未發布／驗證的項目仍標記為開發中，不能視為完成。依交付順序先持續開發，達候選版本後發布 GitHub Pages，再對該部署版本統一測試；沒有把玩家驗收列入工程計畫。

## v1.714 拓荒者拆除速率與核電廠爆炸結算（2026-12-25，開發中）

- 拓荒者的普通攻擊只有 4 點傷害，拆除 900 HP 核電廠約需 270 次攻擊；「拆除」目標現在使用每秒 24 HP 的施工速率（依既有 1.2 秒節拍結算，每次 28.8 HP），約 38 秒完成，其他戰鬥傷害不變。
- 拓荒者和軍隊仍呼叫同一 `damage()` 路徑；核電廠生命歸零時共用既有核爆結算，因此差異縮為拆除速度，不再由單位類型改變爆炸結果。
- 未跑測試、建置或遊戲驗證；拆除途中改單位命令、核爆完整演出及勝負結算時序仍待開發與統一驗證。

## v1.715 核災焦土內單位可向外脫困（2026-12-25，開發中）

- 移動地形守門原本將永久焦土區一律視為阻擋；在核電廠近身引爆後，仍存活的巨神兵可能留在爆心內，對外下令也無法移動。
- 移動開始時若單位已在焦土圈內，允許候選步驟嚴格增加與每個既有爆心的距離，並禁止進入新的焦土圈；在圈外時仍完全禁止進入。玩家的移動命令仍不得指定焦土內目的地。
- 未跑測試、建置或實機驗證；多重重疊焦土圈、路徑重算、海空單位及爆心邊界微步需統一驗證。

## v1.716 固定翼攻擊航點限制在戰場範圍（2026-12-25，開發中）

- 固定翼在攻擊射程內會追逐繞飛航點；目標靠近地圖邊緣時，部分繞飛點會落在世界邊界外。`move()` 對邊界外航點夾值後仍回報未抵達，造成飛機留在原位、只持續攻擊。
- 產生固定翼繞飛航點時直接限制到戰場內側 24 世界單位，再交給轉向與移動流程；保持飛機越過地面障礙物及原攻擊射程規則。
- 未跑測試、建置或對局驗證；邊角目標、不同飛機轉向半徑、追逐移動單位及回航路線仍待統一驗證。

## v1.717 城牆／城門兩點定線與逐段施工（2026-12-25，開發中）

- 建造牆／門改成先點起點、再點終點；起點設定後 Canvas 顯示沿線分段預覽，第二點依牆段／門段尺寸配置各段，最多 65 段。桌面與觸控共用同一流程，右鍵／Esc 可取消。
- 牆段施工後可沿鄰接未完工牆段接續；同一批牆線可超出主城原始建造半徑，但每段仍需貼近既有己方牆／門並遵守地形、碰撞、資源與海岸限制。逐段仍走既有 `build` 命令，保存、重播與多人各自沿用原建造事件，不另造不可同步的本機批次狀態。
- 牆線預覽使用 Canvas，不使用 SVG。現有牆體本身維持既有 Canvas 牆段外觀；更高品質的正式牆／門材質與方向細節仍未完成。未跑測試、建置或多人／觸控驗證。

## v1.718 牆段與城門正式點陣美術接入（2026-12-25，開發中）

- 新增透明 WebP `nanhai-wall-segment-v1.webp` 與 `nanhai-gate-segment-v1.webp`，以內建圖像生成製作、裁掉透明留白並收斂外緣暈邊；原始提示詞與 SHA-256 已寫入 `src/assets/ART-SOURCES.md` 和 `ART-PROVENANCE.json`。沒有使用 SVG。
- Renderer 依相連牆段的方向把材質旋轉到線段方向，取代一般顯示時的幾何牆／門；施工期間仍保留舊 Canvas 備援，兩張正式圖像排入低優先度背景載入，首次畫到時也會確保請求。
- 實際素材已解碼檢視透明邊緣；尚未在戰場縮放下檢視段落接縫、轉角、城門比例或建築生命條位置，未跑測試／建置／多人對局，也未發布。

## v1.719 新增實測問題與修正批次（2026-12-25，開發中）

- 使用者新增 19 個編號實測回報，全部納入同一工程清單；本版記錄各項落點和依賴，不將既有程式改動標成完成：
  1. 載入提示改用戰場／集結語氣，移除「必要圖片、素材、百分比細節」等工程感表述。
  2. 開戰後的後續兵力、地景與其他圖像在背景載入，不展示補載進度；只在失敗時顯示不妨礙作戰的補給提示與重試入口。
  3. 城牆以兩點畫線、逐面施工；沿用 v1.717 的施工流程與 v1.718 的非 SVG WebP 牆／門美術，後續收斂段落間距、轉角、朝向和城門位置。
  4. 時代面板列出升級全部條件、現有值、需求值、短缺量和其他阻擋原因，對應 v1.706 的初版介面，仍待完整狀態收尾。
  5. 提高 AI 對手策略與壓力：先盤點經濟、偵察、反制、擴張和出擊節奏，再分難度調整，不能只把「標準」設成預設就算完成。
  6. 戰鬥命令明確分工：攻擊追擊指定敵人；防禦守住定點、不追出；巡邏只在巡邏範圍內交戰，結束後回原巡邏線。依 v1.709 再收斂切換、目標失效和路線恢復。
  7. 船隻縮小轉向半徑並保留岸線／船體避碰，對應 v1.708，待按船型處理剩餘急轉圈問題。
  8. 轟炸機投彈不畫炸彈前方多餘線條，對應 v1.706，待以正式投彈視覺收斂。
  9. 轟炸機執行拆除時能命中指定己方建築，對應 v1.707；須和核電廠的統一爆炸結算一起收尾。
  10. 修正轟炸機攻擊途中停空；在 v1.710 繞開目標碰撞體、v1.716 航點限制的基礎上，納入移動目標、阻塞、任務切換與返航狀態處理。
  11. 拓荒者可拆除指定己方建築，對應 v1.707／v1.714 的拆除入口和速率，仍須整理取消、改令、完成提示與可拆目標規則。
  12. 拓荒者拆核電廠與軍隊攻擊拆核電廠走相同傷害／核爆結算；v1.714 已合流結算路徑，待完整終局演出及部署後核對。
  13. 固定翼出擊需消耗續航，返機場整補後才能再次起飛，對應 v1.711；收尾航程、機場失效和整補狀態呈現。
  14. 公開邀請入口提高可見度並用節制的光效提醒；受邀方在應戰前可先和房主聊天。需沿用既有公開邀請與聊天室，補齊未入房的邀請洽談流程，不把聊天室誤當成已完成。
  15. 巨神兵摧毀核電廠後可從爆坑／焦土地形脫困，對應 v1.715，待不同焦土邊界和路徑恢復收尾。
  16. 巨神兵全身都能點選，對應 v1.708，待點選框、縮放與遮擋情境收尾。
  17. 教會治療單位應以神父外觀出場，對應 v1.712 的 Renderer 外觀；還要追到教會生成與治療對象流程，確認沒有實際生成拓荒者。
  18. 受傷機甲可回己方工坊花時間修復，對應 v1.712；完成可達性、被攻擊／工坊摧毀、維修進度和返場任務交接。
  19. 核爆加入更完整、分階段且能看見結果的高品質動畫，沿用核爆既有觸發與勝負結算；主城被摧毀時須等演出收束後再結算畫面。
- 本輪已落地玩家載入介面調整：首戰部隊集結仍提供必要進度；首戰可進入後，背景批次不再展示補載進度或圖像細項；只有背景補給失敗時才顯示可忽略的訊息與重試按鈕。未發布、未測試。
- 開發批次依賴：先收斂戰鬥命令與空軍任務狀態（6、7–13、15），避免攻擊／返航／巡邏互相覆寫；接著完成城牆建造和素材呈現（3）；再收斂拆除、核電廠結算、工坊／神父／巨神兵互動（9–12、16–18）；另行完成邀請洽談（14）與 AI 難度（5）；核爆演出（19）接在結算流程後。升級條件（4）保留在介面修正批次。
- 本次回報實際為 19 個編號項目（原訊息第二點重複編號，兩點都納入），其中多項已有程式雛形，但全部仍屬開發中；品質驗證、測試和建置仍統一延後至候選版本發布後。

## v1.720 AI 對手決策節奏與反制壓力（2026-12-25，開發中）

- AI 標準難度的策略回合由每 4 秒調為每 3 秒，困難由每 2 秒調為每 1.5 秒；容易仍每 10 秒，保留明顯難度階梯。
- 主城出擊門檻：標準 840→720 秒、困難 780→600 秒；海軍出擊標準 480→360 秒、困難 360→300 秒；空軍標準 660→540 秒、困難 540→450 秒；群島登陸標準 360→300 秒、困難 300→240 秒。
- 看見敵軍後的反制兵種目標係數由標準 0.8→1.0、困難 1.15→1.35，讓 AI 更快補足對已偵察敵軍組成有效的單位；保留現有資源預留和可生產設施條件。
- 這是 AI 難度第一輪加壓，尚未完成經濟效率、偵察覆蓋、地圖多線施壓和分難度策略差異。未執行測試、對局矩陣、建置或發布；候選版本完成後統一做鏡像席位和不同地圖驗證。

## v1.721 核爆動畫全程呈現與勝負延後（2026-12-25，開發中）

- 核爆演出時長由 5.6 秒提升至 7.2 秒，加入雙層地表衝擊波、七向火焰舌、分層火球、加厚蘑菇雲柱與上升餘燼；使用 Canvas 點陣繪製，不用 SVG。
- 修正模擬效果原本只保留 2.4 秒、短於 Renderer 動畫的生命週期，現在模擬事件和畫面共同使用 7.2 秒。
- 結算畫面除原本事件計時外，還逐一等待 Renderer 中每個核爆視覺完成；進入終局時鏡頭移至爆心並縮放至能容納主要爆炸範圍，讓主堡爆炸不會在視野外播放。多人由勝負 checkpoint 接續時，也會依快照內的爆炸效果等完整動畫；完成的爆炸時鐘保留到模擬效果清除，避免背景分頁恢復時重播或提早蓋上結果畫面。
- 尚未目視確認不同縮放、爆心靠近視窗邊界、多點連鎖核爆、多人快照接續與低效能裝置表現；未執行測試／建置／發布。

## v1.722 教會神父身份與 AI 勞動人口分離（2026-12-25，開發中）

- 追查確認 Renderer 已以獨立袍服、祭帽和十字杖繪製神父；模擬也以 `healer` 專用分支移動及治療，不執行採集／施工。
- 修正剩餘身份混用：AI 的拓荒者目標數排除教會生成的 healer，避免治療者佔掉經濟勞動人口額度；checkpoint 驗證只接受 worker-backed healer，治療目標 ID 必須為整數且僅能屬於 healer。
- 未跑測試、建置、多人 checkpoint／重播或遊戲畫面驗證；神父與拓荒者仍共用底層 worker 兵種欄位，之後評估是否需要獨立單位類型再做架構調整。

## v1.723 公開邀請先聊再應戰入口（2026-12-25，開發中）

- 公開邀請卡片改以「進房聊聊」作為入口，並說明可先聊天再決定應戰；成功進房後自動展開聊天室、聚焦輸入欄，等待房主回覆時顯示可先交談的提示。
- 有可加入邀請時，邀請區每 9 秒出現一次短暫、低強度金色光暈；沒有邀請時不播放提示，並尊重系統減少動態效果偏好。
- 這 19 個編號問題仍以 v1.719 為總清單，本次只完成公開邀請第 14 項的入口與聊天室體驗一段；其餘項目照既定批次繼續開發。未測試、建置或發布。

## v1.724 固定翼攻擊環繞速度受飛行能力約束（2026-12-25，開發中）

- 固定翼攻擊分支原本用固定 0.92 rad/s 更新繞目標點；大型建築提高避碰半徑後，繞飛點的切向速度可能高於轟炸機速度或可用轉向速度，造成飛機追逐不了航點，看起來停在半空。
- 現在依實際環繞半徑、單位移動速度和轉向半徑計算角速度，將環繞點切向速度控制在飛機可持續追上的範圍；仍維持固定翼轉彎飛行，不增加懸停攻擊狀態。
- 未跑測試、建置或飛行／目標尺寸矩陣；大型建築、移動單位、返航切換、邊界目標與空戰追擊仍列入候選版本後統一驗證。

## v1.725 重疊核爆焦土的淨脫困路徑（2026-12-25，開發中）

- v1.715 的局部逃離要求單位每一步都遠離所有已包住單位的爆心；連鎖核爆焦土重疊時，幾何方向相衝可能令每一步都被拒絕，巨神兵仍會卡在爆坑。
- 現在禁止單位踏入新的焦土區；已身在一個或多個焦土區時，允許跨區方向短暫接近其中一個爆心，但每一步的焦土總侵入深度必須下降，直到離開全部焦土。
- 未跑測試、建置或重疊爆心路徑驗證；單一爆心脫困、重疊區邊界、不同移速單位及焦土內改令仍待候選版本統一驗證。

## v1.726 困難 AI 經濟人口梯度（2026-12-25，開發中）

- AI 檢視發現困難與標準難度的拓荒者目標數原本完全相同；難度差主要落在決策間隔與出擊時間，經濟採集、建造及生產基礎規模沒有跟上。
- 困難 AI 現在依時代目標比標準難度多維持 2 名拓荒者；容易難度少 1 名且至少保留 4 名，資源短缺時原本的額外人力仍疊加。供應與設施預留規則不變。
- 未測試、建置或跑經濟曲線；食物負擔、採集節點競爭、多人同盟 AI 配額及難度差需候選版本統一驗證。

## v1.727 核爆衝擊的短暫鏡頭震動（2026-12-25，開發中）

- 核爆已有分階段火球、雲柱、衝擊波與餘燼，但戰場鏡頭完全不回應爆風，畫面層次仍像單獨疊上的特效。
- Renderer 現在依每個核爆開始時間加入最多 12 CSS 像素、約 2.8 秒逐步衰減的戰場鏡頭震動；同時發生的爆炸疊加後限制最大振幅，避免震動失控。開啟系統減少動態效果時停用鏡頭震動。
- 未測試、建置或目視檢查不同縮放、同時連鎖爆炸、低幀率及核爆結算畫面；核爆總長度與勝負等待時序未改。

## v1.728 核爆範圍傷害引發核電廠連鎖爆炸（2026-12-25，開發中）

- 核電廠被武器直接摧毀時由共用 `damage()` 觸發爆炸；核爆半徑傷害則直接扣除 1600 耐久，曾漏掉被該波核爆摧毀的完工核電廠，令連鎖演出和傷害中斷。
- 現在核爆半徑傷害擊毀完工核電廠時，會將該廠加入同一連鎖爆炸佇列，沿用每波完整核爆特效、焦土和周圍傷害；未完工核電廠不會引爆。
- 未測試或驗證多廠連鎖、B-2 攔截爆炸與 16 波上限；仍留到候選版本統一驗證。

## v1.729 牆線轉角朝向與戰爭迷霧資訊保護（2026-12-25，開發中）

- 牆段朝向使用鄰接點的無向軸平均；L 形牆在兩個方向相互抵銷時原本回退成水平，令轉角中央段方向不符實際接線。
- 抵銷時改沿確定性的第一個可見鄰接段取向，讓端點／直線以外的轉角不再一律橫放；繪製鄰居僅讀己方／盟友或目前視野內的牆門，避免記憶中的敵方牆段朝向洩露迷霧下鄰接位置。
- 未目視檢查 L／T／十字接點、敵方牆線戰爭迷霧及素材接縫；牆段美術仍待候選版本統一檢視。

## v1.730 困難 AI 提前時代轉型（2026-12-25，開發中）

- 標準與困難 AI 的拓荒／工業／現代／核能時代嘗試升級門檻原本相同，另有的決策節奏與出擊提早不足以形成完整科技壓力。
- 困難難度時代門檻乘以 0.84（約提早 16%）；容易難度原本延遲 90 秒、標準難度原時間保持。每級仍須實際付清成本；群島仍先保留前哨資源，不因提前門檻犧牲擴張。
- 未測試、建置或驗證資源曲線、科技解鎖與核能勝負時點；困難 AI 進度和難度階梯待候選版本統一評估。

## v1.731 航母終極艦載機打擊強度（2026-12-25，開發中）

- 航母原始火力 96、射程 520、5.8 秒一輪；單目標輸出約 16.6／秒，低於工業時代鐵甲戰艦約 39／秒，不符合昂貴第五時代終極海軍武器定位。
- 航母火力調為 190、射程 560、5 秒一輪，炸彈投射速度調慢以呈現遠程艦載機打擊；濺射半徑 112→150，爆炸尺寸 132→184、塵浪 96→138 並延長殘留，強化對密集部隊與建築群的重型打擊。
- 航母原有高昂成本、58 秒訓練、耐久和人口維持；未測試、建置或檢查與鐵甲艦、巨神兵、核武、海軍反制的平衡，留待候選版本統一驗證。

## v1.732 新一輪玩家實測缺陷納入主待辦（2026-12-25，歷史快照已取代）

本節是 19 項回報的歷史整理；目前唯一有效的玩家實測主待辦為 v1.741 的 18 項清單及其後續版本紀錄。請勿以本節舊狀態覆蓋 v1.735 以後的實作。

1. **載入資訊像遊戲內整備，不像開發工具**：把玩家可見文字改成戰場整備／部隊集結語氣；背景補圖完全靜默，只有阻塞開戰或失敗需要處理時才顯示訊息。對應 v1.704–v1.706，使用者回報問題仍存在，需查首頁、戰場與背景批次所有實際顯示路徑。
2. **城牆建造是線段且有正式美術**：沿兩點連線逐格建牆、逐段施工，牆身／門／轉角接縫使用非 SVG 點陣素材。對應 v1.717–v1.719、v1.729；仍待建造操作回饋及多方向素材收斂。
3. **升級條件與短缺項清楚列出**：逐項顯示需求、現有量、缺少量，以及前置建築／科技條件；可升級時列成本和時間。v1.706 有既有介面基礎，需核對各時代與核能房規流程是否完整。
4. **AI 對手提高壓力**：標準與困難都需更快擴張、偵察和協同出擊，保留容易／標準／困難階梯。v1.720、v1.726、v1.730 已分別提高回合頻率、困難經濟及升時代速度；v1.733 移除核武準備對常規首攻的額外等待，核能研發改與常規進攻並行。其他經濟效率、目標應變與攻城節奏尚未完成。
5. **攻擊、防禦、巡邏三種命令互不混淆**：攻擊追擊命令目標；防禦在設定陣位守點；巡邏只在路線範圍交戰，敵人清除後返原線繼續往返。對應 v1.709，仍待狀態切換、目標失效及多單位指令完整收斂。
6. **船舶轉向縮小但不穿障**：減少轉彎所需半徑，同時保留艦體掃掠碰撞、岸線淨距及受阻脫困。對應 v1.708 及 v1.687–v1.703，仍待各船型和近岸航線收斂。
7. **轟炸機投彈不帶多餘前方線條**：保留炸彈本體、必要尾跡及落地陰影，移除投影線。對應 v1.706，需和投彈動畫一起核對。
8. **轟炸機能拆除己方指定建築**：拆除任務明確命中己方目標並持續完成；對應 v1.707、v1.714，仍待取消、改令、爆炸回饋與終局流程收斂。
9. **轟炸機攻擊全程維持飛行**：攻擊航點避開目標碰撞體，轉彎速度符合機體能力，移動目標、阻塞、任務切換與返航均能離開舊航點。對應 v1.710、v1.716、v1.724，仍待不同目標和任務轉換收斂。
10. **拓荒者能拆除己方建築**：提供清楚命令入口、工作進度、取消／改令／完成回饋和可拆建築規則。對應 v1.707、v1.714，相關操作收尾仍未完成。
11. **核電廠拆除結果一致**：拓荒者拆除與軍隊攻擊拆除統一走相同損毀／核爆規則；明確處理友軍爆炸範圍、焦土、連鎖和勝負延後。對應 v1.714、v1.728，仍待完整演出及操作流程收斂。
12. **飛機出擊後返機場整補**：各機種按續航自動返回可用機場，補給等待後才能再出擊；無機場時保持安全待命。對應 v1.711，仍待機場摧毀、排隊整補、AI 航線及多人狀態收斂。
13. **公開邀請先聊再決定是否應戰**：邀請入口清楚且以克制偶發光效提示；玩家尚未接受對局前即可在邀請情境聊天室交談，接受後才加入戰局。v1.723 目前是在成功進房後才自動開聊天室，尚未滿足「加入前先聊」；需補邀請洽談階段與房間身分保護。
14. **巨神兵不會卡在核爆坑內**：核電廠被摧毀、焦土重疊或碰撞更新後，機甲能找合法位置離開並繼續受控。對應 v1.715、v1.725，仍待爆坑邊界和命令恢復收斂。
15. **巨神兵全身可點選**：頭、身與腳都能選取，選取框符合顯示尺寸且不吞掉旁邊單位點擊。對應 v1.708，仍待縮放與遮擋收斂。
16. **教會生成並呈現神父治療者**：治療者需為教會產生的神父單位與相符動作，不沿用拓荒者身份；產生、選取、AI 人口統計與同步身份一致。對應 v1.712、v1.722，仍待生命週期與不同客戶端畫面收斂。
17. **受傷機甲回工坊花時間維修**：返廠、等待修理、修復速率／成本、工坊被毀或無法到達、完成後重新部署規則一致。對應 v1.712，仍待操作狀態與維修排程收斂。
18. **核爆演出提升到終局級**：非 SVG Canvas 點陣分層呈現閃光、衝擊波、火球、雲柱、地表破壞、餘燼和鏡頭反應；結算需等待所有連鎖爆炸演出完成。對應 v1.721、v1.727、v1.728，仍待全畫面可見、低效能裝置及連鎖核爆收斂。

### 開發批次

- 先完成玩家看得到的載入／升級訊息，以及邀請「進場前交談」狀態；同步收斂工作者與轟炸機拆除的回饋／核電廠規則。
- 再完成攻擊／防禦／巡邏的狀態契約，連同固定翼攻擊、返航整補及近岸轉向狀態交接。
- 接著收斂城牆線施工／點陣素材、巨神兵脫困和點選、教會神父與機甲返修。
- 持續強化 AI 經濟、偵察、反制與出擊；核爆演出及勝負結算最後收斂。
- 仍處開發階段：先把所有已知功能做完並發布可玩的候選版本，統一測試留在發布後集中處理。

## v1.733 AI 核能研發與常規首攻並行（2026-12-25，開發中）

- 大陸／海峽地圖的 AI 首次常規總攻原本在難度時間門檻外，若核能研發仍待完成，會再多等 600 秒；標準難度因此可能在已經能編組時仍長時間沒有攻勢。
- 移除核能研發對常規首攻的附加等待。AI 仍須進入至少工業時代並按容易 1200 秒、標準 720 秒、困難 600 秒的既有門檻出擊；核能科技、B-2 與核武目標保留原研發流程並行發展。
- 尚未跑測試、建置或對局；常規首攻時機、核武準備與難度差異待所有開發完成後統一驗證。

## v1.734 背景圖像靜默補載與升級阻礙完整呈現（2026-12-25，開發中）

- 背景圖集與首次使用時才請求的圖像載入失敗，原本會在戰場右下角打開「後方補給」錯誤卡和重試按鈕，讓玩家以為戰場仍有可見整備工作。
- `src/v2/main.ts` 對 background／deferred／lazy 圖像錯誤隱藏玩家可見卡片與進度，延遲重試整批背景圖像最多四次；正常開局必要素材仍保留整備提示與阻塞保護。超過重試次數時沿用已解碼圖像／既有 renderer 備援，不中斷對局。
- 升級條件文字保留每項資源的現有量／需求量，並同時顯示前置時代、所有短缺資源和研究／戰局等阻礙；不再只顯示第一個原因而隱去其他缺口。
- 未跑測試、建置或慢網路畫面檢查；背景補載重試及不同時代升級提示納入發布後統一驗證。

## v1.735 公開邀請洽談後再接受或婉拒（2026-12-25，開發中）

- 公開邀請原本會開啟大廳聊天室，但加入者的操作仍顯示一般「準備開戰／取消準備」，無法明確分辨尚在洽談或已接受邀戰；取消入口也只寫「取消應戰」。
- 邀請洽談期間聊天室標題顯示「先聊聊，再決定是否應戰」，狀態提示尚未接受；準備按鈕改為「接受邀請並準備」，已勾選後可取消準備；取消入口改為「婉拒邀請並離開」，會結束連線、關閉洽談面板並保留可重新選對手的狀態。一般手動加入房間流程不變；開戰後清除洽談狀態並恢復一般聊天室標題。
- 未執行多人測試、建置或瀏覽器驗證；需在統一驗證覆蓋公開邀請、多人聊天、婉拒離房、接受開戰及權威房／P2P 房流程。

## v1.736 拆除目標狀態與完成回饋（2026-12-25，開發中）

- 拓荒者拆除已有命令，但選取單位只顯示固定拆除速率，看不到目前目標、目標剩餘耐久或接近／施工狀態；改下其他命令會清除拆除任務，但提示只說新命令已下達。
- 選取正在拆除的拓荒者／作戰單位時，顯示目標建築、前往或拆除狀態、目標目前耐久與剩餘值，並以點陣進度條顯示目標受損程度；此條代表建築總受損，不冒稱只由拆除任務造成的精確工作進度。正常移動、攻擊、巡邏或守衛改令時明確提示拆除已取消。
- 單位直接拆除及轟炸機拆除投彈摧毀指定建築時，送出完成提示；其他爆炸範圍內建築不會誤報完成。尚未加入拆除專屬施工起始耐久，因此單位加入前已有的損傷也會反映在受損條上。
- 未執行單位／轟炸機拆除、多人回報、核電廠連鎖或 replay 驗證；仍需收斂專屬工作進度、改令恢復及不同客戶端完成訊息。

## v1.737 拆除工作專屬進度存檔（2026-12-25，已實作待發布）

- v1.736 的進度條以建築總損傷近似拆除進度；目標在接單前已受損時，畫面會錯誤顯示拆除工作已提前完成一部分。
- 建築狀態新增可選 `demolishStartHp`／`demolishWork`：第一次有單位接手時記錄當下耐久，只有拆除任務本身造成的傷害會累計工作進度；同一任務增派單位沿用原基準，取消後重新接手則重設。狀態納入 checkpoint／重播快照；舊存檔沒有欄位時照舊相容。
- HUD 標示「拆除進度」和目標剩餘耐久，進度條的無障礙標籤同步更新。仍需處理不同客戶端完成訊息、取消後重新接手、轟炸機投彈中的改令，以及核電廠連鎖／勝負延後；未跑測試或建置。

## v1.738 開局集結訊息改為戰場語氣（2026-12-25，已實作待發布）

- 開局阻塞素材的進度列原本直接列出 `完成／總數`，首頁肖像失敗也用「尚未就緒、重新整備」，容易讓玩家感覺在看載入器而不是遊戲。
- 改為「將領入列」「先鋒集結」及單純百分比，失敗時描述為指揮所／部隊集結受阻，提供「重新集結」；不再顯示逐檔計數。背景圖像補載仍隱藏進度、錯誤卡與重試按鈕，繼續靜默重試。
- 未跑測試、建置或慢網路檢查；需在候選版本統一確認首頁、開戰阻塞和背景補載三條顯示流程。

## v1.739 固定翼環繞攻擊持續飛行（2026-12-25，已實作待發布）

- v1.724 已限制繞飛角速度，但攻擊位置的到達判定仍有 8 世界單位寬的停留區；每 tick 環繞航點只移動少量時，飛機可反覆被判定已抵達而不追航點，仍持續射擊，看起來像懸停。
- 固定翼現在以 1 單位到達容差持續追蹤移動中的環繞點，抵達當 tick 才能攻擊。靠近地圖邊緣的環繞座標採鏡射折返，避免 clamp 將一段弧線壓成固定邊界點。
- 未跑測試、飛行矩陣或畫面檢查；大目標、地圖邊緣、核災區、移動目標及返航接手待發布候選版統一驗證。

## v1.740 核爆加入 16 格點陣動畫（2026-12-25，已實作待發布）

- 既有核爆已包含閃光、火球、衝擊波、雲柱、餘燼與鏡頭震動，並由結果畫面等待 7.2 秒演出結束；主要畫面仍以 Canvas 幾何雲層為主，缺少連續、帶材質的爆炸影格。
- 新增原創透明 4×4 PNG 核爆圖集，依 7.2 秒核爆生命週期播放 16 格，疊加在既有 Canvas 效果上；核能規則載入時一併高優先序預載，保留既有衝擊波、焦土、連鎖爆炸及結算等待。來源與 SHA-256 已登錄 `ART-SOURCES.md` 與 `ART-PROVENANCE.json`。
- 未跑測試、建置或渲染檢查；需於統一驗證確認爆心錨點、四格裁切、透明邊緣、低幀率、多重連鎖、核爆勝負等待，以及 asset preload failure fallback。

## v1.741 新增實測回報納入工程待辦（2026-12-25，開發中）

以下按系統依賴整理使用者新增的 18 項實測問題；每項都要完成實作並納入候選版本，驗證留到候選版發布後統一進行。

1. **載入訊息符合遊戲語氣**：v1.738 將必要素材進度改成將領／先鋒集結語氣，v1.742 再移除重複的百分比小字並區分必要集結與背景補載；仍需盤點其他玩家可見載入路徑，不曝光素材下載、解碼或補載工作。
2. **非必要圖像靜默背景補齊**：v1.734 隱藏背景補載卡與錯誤提示，v1.742 讓 background／deferred 批次完全不更新玩家載入介面並保留靜默重試；後續新增非必要圖像不得回報為玩家可見工作。
3. **牆線施工品質收尾**：v1.717 已完成兩點定線、逐段施工預覽與下令；v1.746 將整條牆圖換成可旋轉拼接的單段透明 WebP，v1.729 已處理段向及迷霧資訊。仍需收斂段間距、轉角、牆門接縫、施工排隊和遊戲內尺寸。
4. **升級時代顯示完整條件**：v1.734 列出前置時代、各資源現有／需求量及研究阻礙；v1.743 將各資源改為逐行現有／需求／短缺，並顯示升級目標與倒數。仍需收斂核能關閉、不同阻礙和手機版面的完整狀態。
5. **提高 AI 對手壓力**：v1.726／v1.730 已調整難度人口與困難 AI 升級節奏，既有反制和多兵種分工仍需補足；整合經濟擴張、偵察、基地防守、成隊出擊、科技與資源短缺復原，讓提高難度來自更完整策略而非單純作弊數值。
6. **統一攻擊、防禦、巡邏行為**：攻擊持續追擊指定敵軍；地面防禦守在指定陣位；v1.744 讓固定翼圍繞守點巡航且只打射程內目標，不追擊，AI 專用核攔截仍可追擊；巡邏沿設定線段往返，範圍內威脅清除後回原線。仍需收斂命令切換、目標死亡、碰撞、船艦及多人／重播狀態。
7. **縮小船艦轉彎半徑**：v1.751 在已縮小的操舵半徑上再按船型調緊約 10–20%，小艇反應更快、大型船保留較寬弧線；船體掃掠岸距與近岸脫困守門不變。仍須發布後統一確認急轉、掉頭、移動航點、狹水道及航母轉向。
8. **移除轟炸投彈多餘線條**：v1.527 已有炸彈下墜與落地效果；清除炸彈前方殘留直線，只保留炸彈本體、必要短尾跡、地面陰影和爆炸回饋。
9. **修復 B-2 拆除己方建築無效**：v1.737 已加入指定目標拆除基準與 HUD 工作進度；追查轟炸機的目標陣營篩選、投彈落點、任務命中與完成事件，確保可拆己方合法建築並明確回報完成／被改令取消。
10. **拓荒者拆除入口與規則收尾**：v1.737 已有工人拆除工作基準與進度；v1.745 讓攜帶資源的拆除工人先拆目標、完成後再返倉。仍需收斂操作入口、可拆類型、目標失效、改令取消、多人事件和完成提示。
11. **統一核電廠拆除引爆規則**：目前拓荒者和軍隊均經共用 `damage()`，完工核電廠耐久歸零時呼叫同一核爆流程；v1.745 移除工人滿載返倉對拆除命令的前置延誤。玩家回報的工人拆核電廠演出差異仍待候選版本驗證，並收斂友軍傷害、連鎖、勝負延後與網路權威事件。
12. **飛機返機場整補後再出擊**：v1.711 已有續航返航第一輪；v1.750 加入 B-2 續航、存活機場篩選和全機場失效時的定點環繞待命，機場重建後續返航整補。仍需補足燃料／整補倒數、機場容量與排隊，涵蓋 AI 航線及任務交接。
13. **公開邀請更醒目並可先談**：v1.735 已加入進房洽談及聊天入口；v1.752 在大廳「公開邀請」按鈕與邀請清單同步加入克制週期光效，並支援減少動態偏好。仍需收斂接受／婉拒狀態、洽談中房間身分變化及多人邀請流程。
14. **巨神兵離開核爆坑**：v1.725 已改善重疊焦土的一般脫困規則；進一步讓巨神兵在核電廠坑洞、焦土和大型機體碰撞疊加時取得可行退出路徑，離坑後保留玩家下達命令的能力。
15. **巨神兵全身可選取**：v1.753 將點選與框選範圍覆蓋整幅機體，重疊點選依畫面繪製層次優先，視窗內同類全選也將可見機體納入；仍需統一確認各姿態、縮放與鄰近單位遮擋。
16. **教會治療者以神父呈現**：v1.722 已確認 healer 使用獨立神父外觀、治療分支與 AI 人口排除；補齊產生、行走、受傷、選取、多人同步和存檔身分流程，確保教會不再產生拓荒者扮演治療者。
17. **機甲回工坊花時間修復**：v1.712 已有返廠維修第一輪；收斂返廠路線、工坊內等待及修復速率／成本，處理工坊遭毀、滿載或不可達、玩家改令與 AI 受傷撤退，完成後才重新部署。
18. **核爆升級為完整點陣演出**：v1.740 已加入原創透明 4×4 PNG 序列，按既有 7.2 秒時間軸疊加播放；再把爆心、火球擴張、雲柱、衝擊波、地面毀傷和連鎖爆炸層次接得一致，結果畫面等完整演出結束後才顯示，並保留素材未載入時的程序式備援。

### 此批開發順序

- 先收斂載入／升級玩家文案、牆線施工與正式點陣素材，以及攻擊／防禦／巡邏的命令狀態契約。
- 再收斂 B-2 與拓荒者拆除、核電廠引爆一致性；同批處理 B-2 持續飛行、投彈線條及飛機返航整補。
- 接續縮小船舶轉彎半徑、巨神兵坑洞脫困與全身選取、神父生命週期及機甲工坊維修。
- 持續補強公開邀請洽談與 AI 策略，最後整合核爆圖集及多層連鎖終局演出；既有 v1.740 圖集仍是未發布候選素材。
- 目前全案仍在開發：不執行測試或驗收；完成已知開發後發布 GitHub Pages 候選版本，再統一驗證部署版本。

## v1.742 背景補載完全退出玩家載入介面（2026-12-25，開發中）

- 開局首幀必要素材等待原先借用 `art-background-loading` 樣式，名稱與背景批次責任混淆；背景批次雖已隱藏載入卡，仍會更新隱藏 DOM 的「後方補給」和逐檔數字，讓後續維護容易再把它顯示給玩家。必要素材等待期間的小字也重複顯示百分比，語氣像進度工具。
- 必要素材等待改用獨立 `art-priority-loading` 狀態，以「指揮所已整備，先鋒正趕赴戰場」等戰場文案說明；進度列只呈現階段名稱與百分比。background／deferred 批次不再寫入玩家載入卡、進度、文字或錯誤狀態；失敗維持背景重試，lazy 失敗也不打斷戰局。
- 未跑測試、建置或慢網路檢查；待全部開發完成、發布候選版後，統一驗證開局必要素材阻塞與背景靜默補載。

## v1.743 升級條件逐項列出短缺（2026-12-25，開發中）

- 原升級說明把多項資源現有量／需求量、前置時代和短缺塞在同一段窄文字；玩家需自行對照數字，升級進行中也只泛稱條件與百分比。
- 改為逐行顯示每種資源的「現有 / 需求」及足額／還差數量，再列前置時代與非資源阻礙；升級進行中顯示目標時代、進度百分比和約剩秒數。以左側標記及保留換行改善掃讀。
- 未跑測試、建置或版面檢查；各時代、核能關閉、研究佇列與手機寬度等狀態留待候選版本發布後統一驗證。

## v1.744 固定翼防守守點巡航、不追擊（2026-12-25，開發中）

- 地面防守命令已守住陣位，但固定翼單位沿用一般攻擊追擊：敵機進入周邊搜索後，飛機會離開守點追向射程外目標；無目標時也會抵達守點後停止移動。
- 固定翼守衛改為持續繞固定守點飛行；只對當下武器射程內目標開火，不向射程外目標靠近。AI 已承諾攔截核轟炸機的攔截任務維持追擊，不受一般守點巡航規則限制。軌道依模擬時間、單位 ID、機速及轉彎半徑確定，未新增隨機決策或狀態欄位。
- 未跑測試、對局、多人／重播或飛行視覺檢查；地面守點、固定翼守點、移動目標與核轟炸機專用攔截待候選版本發布後統一驗證。

## v1.745 拓荒者接令後優先完成拆除（2026-12-25，開發中）

- 拓荒者帶有採集物時，拆除命令會先被一般返倉卸貨分支攔下；即使已有己方建築拆除目標，也要完成返倉後才會進入拆除流程，增加指令後等待並讓核電廠拆除看起來沒有生效。
- 已接到有效拆除目標的拓荒者略過一般返倉卸貨分支，先照拆除工作傷害目標；建築拆完或目標失效後再恢復送回手上資源。核電廠仍由共用建築耐久歸零路徑引發核爆，未改核能判定。
- 未跑拆除情境、測試、建置或爆炸回歸；攜帶資源、目標失效、核電廠完成爆炸與多人狀態待候選版本發布後統一驗證。

## v1.746 城牆美術改用單段拼接素材（2026-12-25，開發中）

- 舊 `nanhai-wall-segment-v1.webp` 畫面實際是一整條含多組垛口和射孔的長牆；renderer 把整張縮小後套到每一座牆建築，使單段建造畫面像一座被壓扁的連續城牆。
- 新增透明單段石牆 `nanhai-wall-segment-v2.webp`（1160×620，alpha WebP，233,646 bytes），每段兩個垛口、正面石塊與平直接端；沿相鄰牆線旋轉拼接。ACTIVE 素材清單、FORTIFICATION URL、renderer、來源與 provenance 均改指向 v2，保留兩點線段下令／逐段施工規則；不使用 SVG。
- 未執行建置、測試或遊戲內畫面檢查；不同縮放、連續直線、L／T 轉角、城門相接及碰撞尺寸待候選版本統一驗證。

## v1.747 轟炸投彈移除線狀筆畫（2026-12-25，開發中）

- 玩家回報 B-2 投彈時炸彈前方仍出現不自然線條。現有投射物除了炸彈本體與陰影，還用描邊線段畫尾翼；B-2 機腹掛載彈另有一條高亮縱向描線，兩者都容易讀成炸彈前方拖線。
- 投射物尾翼改成短實心面片，移除機腹掛彈的縱向高亮線；保留彈體輪廓、下墜位置、地面陰影和落地爆炸表現。
- 未執行測試、建置或畫面檢查；候選版本統一確認 B-2 投彈各角度沒有殘留線跡，並檢視彈體辨識度與落地效果。

## v1.748 巡邏單位交戰後接回原巡邏線（2026-12-25，開發中）

- 巡邏單位在端點附近接敵時，原路線航點可能已清空；威脅死亡後，沒有移動目標可接續，單位會留在交戰位置而非回到巡邏線。
- 交戰目標失效且巡邏狀態仍有效時，若目前沒有活動航點，恢復朝向原巡邏線目前應到達的端點行進；到點後沿既有方向交替巡邏。沒有新增隨機性或存檔欄位。
- 未執行測試、建置或對局檢查；候選版本統一驗證兩端接敵、目標被擊殺／失去視野、交戰中改令、陸海單位和重播同步。

## v1.749 返航整補中的拆除任務保留可見目標（2026-12-25，開發中）

- 轟炸機進入返航／整補後，拆除任務 ID 暫存於 `airReturnTargetId`；選取面板只讀 `targetId`，因此把仍有效、整補後會接續的己方建築誤顯示成「目標已摧毀或失效」。
- 面板現在同時解析當前攻擊目標與返航後目標；飛機整補期間顯示「返航整補後拆除」，並保留目標建築、工作進度及剩餘耐久。投彈拆除仍走既有建築命中與拆除旗標路徑。
- 未執行測試、建置、對局或核電廠拆除檢查；待統一驗證涵蓋一般轟炸機立即拆除、低續航返航後續作、目標遭摧毀／取消、核電廠爆炸及多人命令同步。

## v1.750 無機場時固定翼保持待命航線（2026-12-25，開發中）

- 固定翼已具續航計時與返航整補；若返航時己方機場全毀，單位會被鎖在 `airReturning`，清空移動目標後停在空中。返航搜尋也可能在建築清理前一 tick 選到耐久歸零機場。
- 可用機場現在必須完工且耐久大於零；B-2 也納入 108 秒續航，選取 HUD 顯示剩餘續航。無機場時飛機記錄一個可序列化的待命中心，沿模擬時間與單位 ID 決定的環繞航線持續飛行，不再停在空中；己方機場重建後清除待命點、返航整補並恢復暫存任務。新增可選 `airHoldPoint`，舊快照／重播缺少欄位時相容，並納入狀態合法性檢查。
- 未執行測試、建置、續航矩陣或多人重播檢查；候選版本統一驗證返航時間、機場被毀／重建、飛行待命、整補與原任務接續。

## v1.751 船艦操舵弧度再收緊（2026-12-25，開發中）

- v1.687 已移除碰撞阻擋時原地轉向，之後 `UNIT_TURN_RADIUS` 也由 195–390 世界單位降低至 46–198；但玩家仍回報船艦轉彎圈過大。當前模型以半徑限制每 tick 船首角速度，並據此設定航點捕捉距離及避障前視距。
- 依船型再次收緊半徑：運輸船 90→76、砲艇 66→54、快艇 56→46、戰艦 132→112、驅逐艦 145→123、裝甲艦 162→138、航母 198→178。完整船體掃掠碰撞、岸距安全包絡、A* 航點及受阻脫困規則保留。
- 未執行測試、導航矩陣、對局或建置；待候選版統一驗證急轉、掉頭、追逐移動航點、窄道、近岸脫困與航母。

## v1.752 大廳公開邀請入口定時提示（2026-12-25，開發中）

- 既有公開邀請清單在有可加入房間時只讓清單外框微亮；首頁頂端「公開邀請」入口沒有狀態提示，玩家可能看不到目前有人開房。
- 邀請回讀成功後，同步切換清單與頂端入口的 `has-invites` 狀態。頂端按鈕每 9 秒短暫泛金光，平時維持清楚文字與邊框；減少動態偏好下改用靜態柔光提示。回讀失敗時清除兩處提示，避免保留過期狀態。邀請卡及「進房聊聊」原流程不變。
- 未執行多人邀請測試、瀏覽器檢查或建置；待統一驗證空清單／有邀請／讀取錯誤、減少動態偏好、手機 HUD 及接受前聊天流程。

## v1.753 巨神兵全身點選與框選優先層次（2026-12-25，開發中）

- 巨神兵的選取區雖已高於腳底，但點選候選仍以距離單位錨點（腳底）排序；手臂／軀幹位置若同時碰到附近小單位的點選區，較近錨點可能搶走點擊。矩形框選和雙擊同類全選也只看單位錨點，機體上半身在畫面內、腳底在畫面外時會漏掉。
- 巨神兵點選區擴至左右各 108、錨點上方 210 至下方 38；點選重疊時按實際單位繪製順序優先。框選改按全身矩形與選取框相交判定；雙擊同類全選也會納入全身與視窗相交的可見機體。沒有改變其他單位的選取尺寸或模擬狀態。
- 未執行點選／框選測試、建置或遊戲畫面檢查；候選版統一確認待機、行走、攻擊／受擊姿態、不同縮放、遮擋與單位重疊。

## v1.754 防空洞 3D 美術候選審查（2026-12-28，候選未採用）

- 以 Blender 製作原創防空洞模型和透明底預覽，並與現役 `nanhai-shelter-v1.webp` 同列比較；模型、預覽與並排審查圖留在 `/Users/huangjianzhe/BlenderAgent/nanhai_shelter_20261228/`，沒有匯入遊戲素材目錄。
- 並排結果顯示現役素材在植被、沙包、金屬構件、燈光和細節層次明顯較完整；新候選雖輪廓清楚，但美術品質下降，因此不替換現役防空洞圖。
- 防空洞素材來源與其他未核實圖像的來源問題仍未解決；這次原創候選僅供比較，不能作為現役素材來源證據。未執行遊戲建置、測試或執行期視覺驗證。

## v1.755 核警報截擊機遵守原防線守點（2026-12-28，開發中）

- 已發布 SHA 的 AI 359 失敗指出第一處警報會抽走第二處防線。來源檢視確認核警報分派只按預警倒數內可否抵達來選截擊機，沒有套用既有 `guardPoint` 防守包絡；一般守點交戰雖有包絡限制，核警報特例繞過了它。
- 有守點的截擊機現在只會被分派至自身防守包絡內的 B-2，再沿用既有倒數可達性判定；沒有守點的自由截擊機仍可跨區響應。尚未執行測試或對局，三地圖第二防線、多波警報、核警報存檔／checkpoint 與實際戰場行為都待候選驗證。

## v1.756 防空洞比例修正 3D 候選審查（2026-12-28，候選未採用）

- 依原模型邊界重做沙包與屋頂植被位置，避免先前候選物件超出模型尺度；原創 Blender 場景、預覽及與現役圖並排結果保留於 `/Users/huangjianzhe/BlenderAgent/nanhai_shelter_20261228/`。
- 並排檢視仍顯示候選缺少現役圖的網狀偽裝、豐富植被、沙包排列與材質層次；不替換現役素材。防空洞來源未核實問題仍未解除，未匯入 repo，也未進行遊戲尺寸驗收。

## v1.757 資源圖集 3D 原創候選審查（2026-12-28，候選未採用）

- 依現役五欄資源圖集尺寸製作透明 PNG 與可編輯 Blender 場景，輸出位於 `/Users/huangjianzhe/BlenderAgent/nanhai_resource_atlas_20261228/`；與現役圖集並排檢視，逐格核對食物、木材、石材、金屬與燃料。
- 五格定位修正後皆可見，但原創候選的物件尺寸偏小、木材細節不足，石材過曝且金屬／燃料造型較弱；現役圖集材質細節與縮小辨識度更好，因此不替換、不匯入 repo。
- 資源圖集來源仍未核實，13 個未核實 active 圖檔的待辦數量不變。未執行 build、測試或遊戲內畫面驗收。

## v1.758 AI 時代升級優先於新科技排程（2026-12-28，開發中）

- CI 402 實際在「AI 應先發展高階軍種」斷言失敗。靜態來源確認 `advance()` 會拒絕仍有研究佇列的升級，而 AI 原先每個決策回合先排新研究、後嘗試升級；研究連續完成與接續時，容易讓應升級的 AI 一直落後時代。
- 現在在排新科技前先檢查既有時代門檻、資源與群島前哨保留條件；若成功啟動升級，該回合不再排新研究。難度門檻、資源成本與 `advance()` 規則維持原狀。尚未執行測試、建置或自然 AI 長局驗證。

- 2026-12-28 素材來源續查：在 Codex image-generation archive 找回13 個原先未追溯素材的相符生成 PNG 均已找到，清冊補上輸出 ID、SHA 與 C2PA 文字 metadata 摘要；簽章未獨立驗證，提示詞未找回。三張早期勢力單位圖集恢復為可見 RGB 與來源完全相同的舊版 WebP，近期壓縮版有 4.7–5.9/255 平均偏差。建築／資源／現代單位原始 PNG 的棋盤提示是烘焙背景；現役 WebP 已做透明處理。並排工具在 alpha=0 區域畫出的灰白橫帶不是遊戲殘線；下一步檢查實際 Canvas 合成、彩邊與遊戲尺寸，不重做遮罩。

- 2026-12-28 AI 364 靜態續查：既有 CI `51961134433` 明確失敗在 `strait: AI 長局應生產 B-2`（全局 3000 秒後的 B-2 訓練事件數為 0；該測試用時約 522 秒）。失敗日誌沒有核彈庫存、人口／人口上限、住宅施工或機場狀態快照。現行 AI 在有庫存、已完成機場、低於兩架 B-2 且可支付人口／資源時呼叫 `train()`；核時代住房預留為 23 人。追查發現一般部隊人口上限只保留未生產巨神兵 12 人，巨神兵已排隊／完成後沒有繼續替下一架 B-2 保留 11 人；一般部隊可能填滿人口空位。現已加入下一架 B-2 的 11 人口 reserve，和巨神兵 reserve 一起阻止常規部隊佔用。此為依程式路徑找到的候選根因修正，尚未跑測試或建置；長局是否恢復生產仍未證實。

- 2026-12-28 牆段 alpha 邊緣抽查：原圖視覺化中可見的紅黃像素 alpha 為 0；分別合成深色與淺色底時沒有可見彩邊。將巨神兵保守清邊算法套用到牆段的離線候選會挖掉多處石材紋理，已判退，沒有改牆／門 Renderer 或圖檔。牆線接縫、轉角、門洞與實際戰場縮放仍待統一畫面驗收。

- 2026-12-28 AI 364 人口保留續修：核時代人口檢查原先在 `priorityNuclear` 支出時整體跳過，可能讓優先攔截機／核防衛訓練消耗預留給下一架 B-2 的 11 人口。現在核優先支出仍可使用尚未排隊巨神兵的 12 人保留，但無法佔用 B-2 機隊保留；購買 B-2 本身使用自己的保留槽。僅靜態檢查，未驗證長局或建置。


## 2026-12-28 早期建築重傷火效與結構層（候選；待裝置畫面審查）

- 桌面 DEV 近景回讀住宅 `house` 24%（53/220 HP）；Renderer damage Fx 呼叫兩次、火焰實心色填滿四次，證實火焰分支有執行。原住宅火焰錨點落在房身中下段，和門廊細節混在一起；煙霧中心在屋瓦上，難以分辨。
- 住宅火焰已移到屋頂外緣並加大亮度／黃芯；兵營／馬廄火焰也移到屋頂／棚架邊。煙霧改為三團柔邊灰煙，離開瓦面並沿火源側上升，避免遮住血條主要區域。HQ、住宅、兵營、馬廄已有匹配中度損傷 WebP 的建築，在重傷時不再疊通用裂痕／焦痕／多邊形缺件，以免覆蓋原素材形成齒輪狀硬邊；依然疊火焰／煙霧。桌面 24% 近景確認四種建築破損輪廓可辨；住宅煙火分離清楚，兵營火焰清楚、煙霧較淡；馬廄有火效，HQ 為不燃類型不顯火。
- 視覺證據：`/private/tmp/nanhai-house-severe-review-v18.png`、`/private/tmp/nanhai-barracks-severe-review-v4.png`、`/private/tmp/nanhai-hq-severe-review-v1.png`、`/private/tmp/nanhai-stable-severe-review-v2.png`。桌面近景 24% 耐久已檢視四種建築；另以 390×844、DPR 2 的 Renderer 畫布模擬檢視住宅 24%，屋瓦缺損與火焰可辨，煙霧調整後可見且未遮住建築標籤。手機畫布證據為 `/private/tmp/nanhai-house-mobile-dpr2-390x844-review-v6.png`；這不是完整手機 UI 或實機驗收。兵營煙霧在桌面仍較淡；其他 DPR、遠距、其他時代及中度轉重度轉場未審。未執行測試、build、E2E 或對局，產品候選未發布。
- 下一步：檢視其他 DPR／遠距／時代的建築畫面與中度轉重度轉場，收斂剩餘已知工程項目及素材來源阻塞，再發布 Pages 並對 exact deployed SHA 統一驗證。


## 2026-12-28 exact-SHA 部署驗證追蹤（39dfb08）
- Pages workflow `52182233221` 已成功 build/deploy；驗證 workflow `52182344377` checkout 的 SHA 與部署 SHA 均為 `39dfb08cda6db74ee5ab064938a993eda72e73f3`。
- `npm test` 完成 502 項：498 通過、4 失敗，總耗時約 21 分 28 秒。失敗為 #358 三波核警報重傷後編隊、#359 多處守點核警報分派、#364 長局全損後補回截擊機的守點盤旋，以及 #414 群島四方混戰 1200 秒未產生勝者。其餘 E2E、平衡／核能矩陣、Worker、build 與公開資產比對均因測試失敗而略過。
- #359 診斷輸出確認 12 架截擊機中，第一防線的 3 架接敵，另外 3 架因自身 `guardPoint` 約 401 單位外而保留第二線；發布版測試曾按單位 ID 切組並期待 6 架全去第一線。本機未驗證測試候選已改依守點角色確認第一線接敵、第二線保留，再確認第二波由第二線回應。#358 發布版測試亦曾將陣列位置當固定編隊；本機候選移除該位置假設，仍保留每波六架指派及存活編隊斷言。
- #364 失敗於 lowland 補員守點盤旋半徑；部署 log 未輸出實際單位座標／返航狀態，需補精確診斷後定位是否為返航狀態、地圖邊界或軌道抵達邏輯。#414 雖未再報跨島陸軍目標，但 1200 秒時只剩隊伍 0、1、3 主城存活，部分兵力沒有有效陸軍目標，軍用運輸未形成可持續登陸；同島目標篩選候選尚未解決勝利卡住。
- 本次失敗只屬精確 SHA 的統一驗證結果；未執行 E2E、平衡矩陣、Worker 與線上資產雜湊比對。後續須修正四項、重新 build／部署新 SHA，再跑完整 exact-SHA 驗證；不得宣稱改善計畫完成。
- 後續靜態審查已把 #358／#359 回歸斷言改為依目前目標／守點角色檢查，不再把單位陣列索引當成固定編隊；#364 失敗訊息新增單位位置、守點、返航／整補狀態與盤旋距離，供下一次 exact-SHA log 定位。這些只改測試斷言／診斷，未跑測試，不能算修復；#364 盤旋行為與 #414 群島攻城仍待根因修正。

- 2026-12-28 #364 依據整補狀態路徑找到產品候選修正：AI 截擊機在核警報出擊後返場，完成機場服務原本恢復舊攻擊航點／目標；若仍保有 `guardPoint`，現在服務完成時恢復守點座標並清除舊任務目標。這符合截擊機返航後回到核防線的狀態契約；未跑測試／建置，待新候選統一驗證。
- 2026-12-28 #364 加入一個快速、針對性回歸案例：帶舊攻擊目標的核防線截擊機完成整補後，必須恢復守點並清掉舊目標；長局斷言也會輸出偏離軌道的單位狀態。#414 四方混戰失敗快照再補錢包、碼頭佇列、每座島的陸軍位置／命令及運輸貨艙類型，區分軍用船不足、貨物未卸與登陸後沒有攻城命令。只新增回歸／診斷，未執行測試。
- 重新讀取 exact-SHA `52182344377` 的 #364 失敗，確認失敗條件是「所有存活截擊機都必須當刻在設計盤旋半徑」，但自然長局抽樣沒有排除合法的返航／整補、飛往守點或核警報攔截狀態。回歸現在只把未處於這些任務狀態的飛機要求留在軌道，並在失敗訊息列出完整位置與命令；這是依命令生命週期收斂驗收契約，不證明返航／守點行為已通過。未執行測試。
- 2026-12-28 #414 運輸角色候選修正：群島總攻後若只剩一艘運輸船，而且沒有乘客／待登船者、沒有保存中的資源目的島且沒有現行航點，讓它接手既有軍用船角色並開始運送可用陸軍；仍在載貨或執行航程時不搶船，且資源運輸流程在唯一船空閒後不再立刻排新一趟工人派送。新增四方單船案例，確認唯一閒置船會開始登陸任務。此候選意在避免沒有第二艘船時永遠無軍用船；未跑測試／自然對局，是否能解決 #414 未證實。
- 2026-12-28 #414 延伸到唯一資源船的路程：上一個 exact-SHA 失敗快照有 AI 陸軍全數 `target:none`、唯一船正載 4 人跑資源任務並指向地圖中央的狀態。靜態追查確認資源船在南北島垂直距離超過 500 時無條件先繞中央；軍用船已有「直線取樣確認整段安全海面才略過中央」邏輯。現在把同一安全海廊判定抽成共用函數，資源船只有遇陸地／淺岸才保留中央 waypoint，另加南北相鄰島資源運送回歸案例。這縮短已知會占住唯一船的安全直航，不會中斷載貨或越過島岸；只做靜態審查，未跑測試／長局，#414 仍未驗證。
- 2026-12-28 #414 卸載路徑候選修正：`unloadTransport()` 會拒絕焦土內指定點，且乘客周圍只嘗試有限落點；此前軍用與資源 AI 都固定重用第一個海岸點。新增安全灘頭搜尋：正面岸線被永久焦土遮住時，改在同一島尋找焦土外、可卸載的岸線；軍用船的外海航點跟隨替代灘頭，資源運輸仍保留明確目的島。新增焦土遮住正面灘頭的回歸案例。這是靜態根因候選，尚未證實失敗快照曾落在焦土內，未跑測試／建置／自然長局，#414 仍未解決。

## 2026-12-28 快照分歧診斷與重同步候選（未驗證）

- P2P 與 Authority 客端遇到全量快照無法還原、delta 無法重建或驗收失敗時，現在回報原因、tick、hash 前綴與來源並要求完整重同步；不再只靜默丟棄。P2P 房主狀態列會顯示分歧原因與 tick/hash。
- Authority Worker 對重同步請求輸出結構化 `[snapshot-integrity]` 記錄，含房間、席位、round、原因、tick 與 hash 前綴。Worker E2E 候選帶入失敗診斷欄位並斷言 log 可定位席位／round／tick；尚未執行。
- 快照 guard 現先以 `canAccept()` 檢查，只有 checkpoint 還原成功才 `commit()` tick；回歸候選確認還原失敗不會先推進 guard，允許相同分歧 tick 的完整重送進入還原。測例尚未執行。
- 正常過期或倒退的快照仍由 guard 忽略，避免把正常舊封包變成重同步循環。未驗證 P2P 故障注入、Worker 生產日誌格式、8 席後期分歧或 exact-SHA 行為；不代表多人可靠性驗收通過。

## 2026-12-28 公開戰績逐席確認與暱稱綁定候選（未驗證）

- RTC signaling join 現帶入玩家目前暱稱；Worker 首次分配房間席位時記錄該暱稱，帶有效席位 token 重連時沿用原登記值，不接受更名覆寫。公開戰績的每個真人 guest 名稱必須逐席吻合 Worker 登記，已登記真人不得用 AI 佔位名稱繞過；沒有登記真人的席位只可標示 AI 佔位。
- 每位真人只能由自己的房主連線或 Worker 簽發的 guest seat token 提交該席位確認；Worker 以原子 transaction 暫存逐 round 證明，所有必要真人席位的規範化結果 fingerprint 相同才寫入歷史。客端只在自行還原終局 checkpoint 後提交；房主單獨提交不會寫紀錄。
- Worker E2E 候選檢查單席暫存不寫入、全席相同結果才入庫、房主冒用 guest 名稱／自身公開名稱、重連更名、把真人藏成 AI 與相同 roundId 覆寫均遭拒。測例未執行；離線真人無法回來確認時該場不公開，需納入 exact-SHA 流程驗收。

## 2026-12-28 新版改善提案整合與 exact-SHA 750083f 驗證狀態

- 新提案 0–4 階段已映射到本文件唯一主線：0 為連線／數值／首頁／手機止血，1 為多人持續性與防偽，2 為教學與前期節奏，3 為平衡與核能反制，4 為工程、素材與交付。UI 細節、多人證據、平衡方法與核能設計仍各自留在既有專題文件；不要另開平行排序清單。
- 當時採用的整合決策（已於 2027-01-01 更新多人路線）：0–2 gate 關閉前凍結新增勢力／兵種／地圖／第五時代工作；原決策為公開 P2P、先評估房主接手與 TURN relay-only，現已被 Workers Free authority 公開目標及零付費限制取代；平衡仍先量測再調值。
- 需要保留的限制：P2P 與權威 Worker 是不同拓樸，不能以 Worker 已存快照宣稱房主轉移完成；逐席戰績同意不等於密碼學防偽；資源庫存 seed 的信賴區間不代表地形、AI 隨機或真人勝率。新提案的單人兼職週數只作粗估。
- Pages workflow `52234862843` 已發布 SHA `750083fe3bad8f0ab913a2a8a68170ee0a47c38f`；exact-SHA 驗證 `52234966334` 的 `npm test` 為 525/538 通過、13 項失敗，後續 E2E、矩陣、Worker、build 與公開資產檢查未執行。失敗涵蓋素材清冊與時機斷言過期、三項 signaling 逾時、AI 防空／核能長局／海運與登陸、早期接觸、四方群島勝利等。故 750083f 是已發布但未驗證候選，整體計畫仍未完成。
- 後續修復必須依 exact-SHA 失敗逐項判定為產品缺陷或失效測試前提；不可只改斷言掩蓋遊戲行為。修復候選發布後，對新 SHA 重跑完整統一驗證。
- 靜態對照已確認素材 URL 數（43）小於 active asset inventory（52）是延遲載入設計，原本要求兩者數量相等的斷言過嚴；已改為檢查 eager URL 去重且都屬於 active inventory。標準、非核能群島登陸門檻是 200 秒，原測試仍期待 300 秒；已改為核能關閉 200/201 秒、核能開啟 300/301 秒邊界。這兩項是驗收前提修正，尚未重跑測試，不代表其他 11 項已處理。
- 後續靜態追查：signaling 重連案例改用服務簽發 `seatToken` 回原席，保留滿房／鎖房／踢出檢查；群島兩個攻城目標案例補上 `era[2]=1`，對齊 `aiShouldAssault` 的時代前置；前期偵察驗收接受 3–4 人，符合新手節奏提案的 3–5 人範圍。這些測試修改未執行。
- #381 候選修正：普通 AI 回合原可覆寫正在攔截倒數中 B-2 的防空砲車目標，現在保留仍有效的核警報攔截目標。#434 候選修正：從來源島近岸出發時先向外水域拉開，再檢查直接海廊，避免錯誤繞中央。#387 候選修正：截擊機離守點超過設計盤旋半徑 36 單位時先飛回盤旋圈，再恢復環繞。#441 測例把船放在已返航且仍可登船的來源島岸外位置。以上仍待實際驗證。#449 群島四方長局未結束仍是明確未解缺陷。
- #449 靜態追查發現軍用運輸船載兵途中若原目標主城被其他隊伍摧毀，舊 `ship.target` 會因 cargo 分支直接 return 而繼續前往舊島；現候選把目的島記在 `aiTransportDestinationRegion`，HQ 目標換島時清除舊航點並重新求路，卸載後清除目的島欄位。新增原 HQ 消滅後改航的回歸案例。`git diff --check` 通過；尚未執行、未證明能解決四方長局。

## 2026-12-28 exact-SHA 60b382c43a5d65710b07b0a1dfb3b6531e9ea85b 驗證失敗與修正候選

- Pages workflow `52241290784` 已成功發布 `60b382c43a5d65710b07b0a1dfb3b6531e9ea85b`；exact-SHA 驗證 `52241433737` 已完成但失敗。`npm test` 報告三項失敗：signaling 有效席位重連沒有接手仍開啟的舊 socket、lowland 補回截擊機未回到守點盤旋圈、群島四方長局未形成勝利；後續驗收步驟因此略過。
- signaling 根因是 server 在已確認 seat token 對應席位仍有人連線時直接拒絕；候選現先把新 socket 登記為席位 owner，再關閉舊 socket，利用 `closeRoom` 的 socket 身分檢查避免舊 close event 刪除新席位或送出假離席通知。原多人重連案例覆蓋接手行為。
- 截擊機長局快照顯示替補機仍有守點、無攻擊目標，距守點約 340，超過設計盤旋半徑；候選在無目標且偏離盤旋圈時，建立持久的守點座標移動命令，抵達後再恢復盤旋。沒有改盤旋半徑或長局斷言。
- 四方長局快照顯示運輸船的 `aiTransportDestinationRegion` 已等於當前目的島，但 `ship.target` 仍落在另一座島；只比較目的島欄位不足以清除過期航點。候選另檢查接近島岸的現有航點是否指向錯島，保留地圖中央中繼點與來源岸外撤離航點，並新增「目的島欄位正確但實際航點錯島」回歸案例。
- 以上是程式根因修正候選；未在本機跑測試。下一步按發布流程執行 artifact build、發布新 SHA，並對新部署 SHA 重跑完整驗證。整體主線仍未完成。
- 候選已提交並推送：`11857296bd4d5f745a5b2d2d5cc729d7ebe061bc`（`fix: repair exact-SHA Nanhai regressions`）。`npm run build` 通過，Pages workflow `52245942808` 成功；GitHub Pages deployment API 回報同一 SHA，公開首頁 HTTP 200 並載入新 JS `assets/main-MZ9gWtCq.js` 與 CSS `assets/main-BXw70nwB.css`。exact-SHA 統一驗證 `52246071678` 結束：`npm test` 539/540 通過，唯一失敗是群島四方 AI 長局 #451；因此後續 E2E、network E2E 與 smoke 未執行。診斷快照顯示一隊主城仍在、無可用軍隊且木材 55.58；運輸船重建與島嶼拓展預留可能同時阻斷工人訓練，形成無法自行復原的經濟死鎖。此為待新 SHA 驗證的根因假說。

## 2026-12-28 即時戰況速報（已實作，尚未發布）

- 現有「最近訊息」只收錄 toast，戰鬥 hit／blast 事件沒有保留受擊目標，固定 HUD 因此看不到「誰攻擊誰」。為避免改變會進入 replay hash 的模擬事件格式，畫面端依現有命中座標辨識受擊方隊伍與單位／建築類型；速報顯示攻擊方隊伍與兵種、受擊方隊伍與目標類型。敵方正在傷害我方單位時，同時顯示短暫警報；同一攻擊目標 6.5 秒內合併，避免每次傷害刷屏。
- 戰況速報會列入 B-2 全圖核警報與核彈警告；多人事件沿用現有可見範圍過濾和 P2P 事件轉送。收到房間聊天時保留既有聊天室未讀通知，並同步列入戰況速報。
- 新增桌面 E2E 的受擊／核警報速報案例，以及多人房間聊天訊息列入速報案例；目前遊戲只有房間聊天，沒有玩家對玩家私訊功能，因此速報能通知新房間訊息，不能代表新增私訊能力。此批桌面與網路 E2E 尚未執行。
- 另加群島 AI 木材枯竭回復測試：運輸船失去且可用木材不足時，放寬運輸船、外島前哨、空軍基地與海軍木材預留，讓 AI 優先補採集工人；時代與人口限制仍保留。根因仍待新 SHA 完整驗證確認。
- 第一個新版 `9e6e5629e6c46ad722dd7b0c3f1540a84e7c01b3` 已發布；Pages workflow `52249988592` 成功，公開頁 HTTP 200。exact-SHA 驗收 `52250116270` 失敗：540/541 通過；新增工人復原測試通過，但群島四方長局仍在 1200 秒未分出勝負。第二候選 `bd4fa3652b8e836eba8698b473272d384c933555` 的驗收 `52253923329` 也失敗：540/541 通過。精簡快照顯示隊伍 0 有 47 名地面部隊、木材 2951、金屬 1085、港口存活，卻沒有運輸船；其他隊伍也多數把部隊留在本島。這提示運輸船人口名額競爭可能是下一個卡點，但當時快照尚未記錄人口上限。
- 第三候選預留一艘群島軍用運輸船的人口名額，避免其他單位先用完上限；新增近人口上限回歸案例，失敗診斷顯示人口／上限和各建築數量。production build 通過，Pages workflow `52258049530` 發布 SHA `32f5139ce056c6c9ed3d8e0ca8b596783b99234e`，公開首頁 HTTP 200。
- exact-SHA 驗收 `52258164611` 失敗：542 項中 541 通過；新的人口保留案例通過，但 #451 群島四方長局仍在 1200 秒沒有勝者。快照剩 team 0／1 主城；兩隊有運兵船載兵或接兵中，航路仍在求解／前往集結點，大部分地面兵仍在本島。後續 E2E、矩陣及 Worker 驗收因此跳過。運輸人口名額不是唯一卡點，跨島運兵週期／航路與長局時限仍須定位。
- 下一步以本輪運輸船位置、目標、航路索引與進度時間拆解四方長局；修正後發布新 SHA，重跑完整驗收。完整驗收通過前，整體主線與即時戰況速報都未算完成。

## 2026-12-28 群島 AI 第二艘運輸船並行軍運（實作中，未驗證）

- 四方長局失敗快照顯示多數陸軍仍留在本島，而 AI 每回合都會將軍用船角色收斂成一艘；第二艘船即使已閒置也繼續留給資源運輸。這是與觀察相符的運輸吞吐量候選原因，尚未證明是唯一根因。
- 已改為在群島前哨建立、總攻時機到達後，讓沒有乘客、待登船部隊、資源目的地、目標或導航路線的第二艘閒置船加入軍運；既有第二艘軍用船出航後會保留角色，避免下一個 AI 回合被降回資源船。AI 依船隻 ID 分別派遣兩艘船，第一艘登船中的單位不會重複交給第二艘。
- exact-SHA 驗證 `52264045345` 對 `f8c67baf8a388c7e8c23ccd4f2142b9a0977010d` 完成失敗：544 項中 542 通過，兩項失敗。新並行接兵與保護工人航程的兩項案例通過；舊「未到總攻時只保留一艘軍用船」案例因過早保留兩個已標記角色而失敗；四方長局 #453 仍未在 1200 秒勝利。後續 E2E／矩陣／Worker／公開資產步驟因此跳過。
- #453 快照中 team 1 兩艘空船都在同一中央航點附近、仍未接到 33 名本島陸軍；team 0 只餘一艘載 4 名陸軍的船，主島仍有 36 名未派遣部隊。這顯示第二艘船角色保留的條件要限定在總攻已開始且前哨完成；若海岸阻隔，兩艘軍運船也需要分流中央中繼點，避免聚在同一航點。這是依快照形成的候選根因，仍待新 SHA 驗證。
- 新候選收緊為只有總攻已開始且前哨安全時才保留兩艘軍運；受海岸阻隔的雙船會採左右分流的安全中繼點，並加一項不同航點回歸案例。尚未執行測試／build／長局。
- 即時戰況速報已在前一候選中實作攻擊者／受擊目標、受攻擊警報、核彈警報與房間聊天新訊息；目前產品沒有一對一私訊，不能把房間聊天通知描述成私訊功能。速報的 E2E 尚待統一驗收。
- 下一步完成靜態審查、production build、Pages 發布，再對新 SHA 跑 exact-SHA 統一驗收；若 #453 仍失敗，依船隻座標／航點／路徑進度續定位，不放寬 1200 秒勝利條件。

## 2026-12-28 長局畫面復原、植樹場、武器時代與轟炸機改派（候選待驗）

- 遊戲進行中渲染例外現在會重設主 Canvas 狀態並繼續排下一幀，避免一次錯誤永久停止畫面迴圈；四張戰場迷霧緩衝降為半解析度，像素緩衝記憶體約降至原本四分之一。戰鬥音效的取樣、合成音與噪音聲部設 32 個同時播放上限，避免大戰鬥堆疊成刺耳噪音。這些是對「攻打後遮罩消失／不能控制／噪音」的穩定性候選，尚未在使用者原裝置重現或驗證。
- 新增第一時代植樹場：完工後生成可採集木材節點，木材上限 1600、再生速率每秒 26；拓荒者照一般採集流程工作。建築使用現有世界建物繪製路徑加樹列造型，尚未有獨立高解析素材。
- 轟炸機返航／整補期間收到玩家新命令會取消當次返航，取得按目的地距離計算的短續航緩衝；緩衝耗盡仍按既有規則返航。新增對應回歸候選。
- 時代面板現在列出每一時代可用的武器方向（弓步兵、騎兵／鍛刃、火砲、轟炸機／截擊機、巨神兵／B-2），並保留既有時代解鎖及科技效果；沒有新增單位或修改戰力數值。
- **歷史多人診斷（零付費決策前，已撤銷）**：當時 signaling `/health` 回 200、`/turn-credentials` 回 503 且 secrets 為空；舊紀錄曾把 Realtime TURN key／Worker secret／relay-only 驗收當修復路線。該路線已撤銷，不能照此執行。現行多人限制以文件頂端零付費硬政策及目前連線實作為準。
- 新增植樹場木材再生／採集與轟炸機返航中改派的回歸測試。`npm run build` 已通過（Vite chunk size 提醒沿用現況）；自動化測試與 Pages exact-SHA 驗收尚未執行；上一 SHA `242d57f` exact-SHA 驗證 544/545 通過，唯一舊失敗仍為群島四方 AI 長局船隻登陸停滯。

## 2026-12-28 c016e00 exact-SHA 失敗與修正版（待重發）

- exact-SHA run `52274298140` 對 `c016e00dc21b5f618205cd8a7384de21a2526595` 失敗：541 通過、6 失敗。四個音效測例因 mock source 不支援 `addEventListener`；改用 AudioNode 原生 `onended` 後，四項針對測例通過。
- 植樹場測例發現真實缺陷：世界清理只保留農田／礦坑／石礦的來源節點，植樹場木材節點每次 `update()` 都被刪除。現把植樹場加入資源建築保留清單；針對性測例確認木材可再生並採收入庫。
- 轟炸機返航中改派回歸通過。#456 群島四方長局仍是唯一遊戲邏輯失敗，快照與 `242d57f` 的雙船受阻狀態一致；未改勝利時間門檻。修正版針對植樹場與四個音效案例的本機定向測試通過，`npm run build` 通過；尚未部署／exact-SHA 驗收。

## 2026-12-28 群島運輸船脫困點落陸修正（候選待驗）

- #456 快照中的受阻路線座標（x≈2262, y≈1350；x≈2279, y≈1357）經 map geometry 實測都在右下島陸地，船隻本身位於近岸海面。`move()` 的深水脫困掃描只用 `coastDistance >= margin`，未排除島上點，且未確保到點的直線航段可航，因而把陸地座標當成深水 waypoint。
- 現在候選只接受非陸地、達船身岸距且全段海面安全的脫困點；若沿船頭方向找不到則退回既有海上岸點搜尋。新增用上述失敗座標與航向重建的回歸案例，確認 waypoint 在海上且達最低岸距。該定向案例通過，`npm run build` 通過；整場 4-way Isles 長局未重跑。
- `c97fcca` exact-SHA run `52279242760` 為 546/547 通過；所有此次新功能測例通過，唯一失敗 #456 促成此修正。此新候選 build 已通過，尚未部署／完整 exact-SHA 驗證。

## 2026-12-28 e561fd7 exact-SHA 結果與 remaining 群島停滯（未通過）

- Pages run `52284628190` 成功部署 SHA `e561fd7972a85a4b30707a6dfa276908acad32cc`；exact-SHA run `52284752332` 失敗：547 通過、1 失敗（#457 四方 AI 混戰）。植樹場、轟炸機改派、音效上限及「近岸脫困點不得落陸」新回歸均通過；E2E、Worker、平衡矩陣及公開資產後續步驟因唯一測試失敗被略過。
- 航點落陸缺陷已消失，但新快照顯示 team 0 與 team 3 仍有約 40–43 名陸軍／載兵運輸船未形成主城攻擊。team 0 船 id 1188 載 4 名兵，x887/y454，目標 x1101/y473、重試 tick 12008；team 3 船 id 1012 載 4 名兵，x1888/y924、目的區 0，舊深水重試 goal x2123/y1240。群島長局仍未解，需繼續追蹤船隊目前航向、未卸載與目標切換；不可把本輪四個使用者需求測例通過等同全流程完成。

## 2026-12-28 後續修正（未發布、未驗證）

- 遊戲影格防護擴大到整個 frame：目前 render 有 catch，但 `game.update()`、戰況事件處理或 HUD 例外仍可能讓 RAF 永久停止。新 wrapper 發生單次例外後保留 RAF 並讓後續影格嘗試復原；連續三幀失敗才暫停模擬，保留畫面／HUD／控制面板並提示重新整理；新局、載入存檔或重播會解除保護。尚未執行測試或實機重現。
- 群島 AI 船隊的中心／分流中途點現在必須是開水、達運輸船淨距，且船到點的整段海域走廊可航；過期失敗的中途航點會清除，改走真正登陸航點。新增相應回歸候選，尚未執行。這針對 #457 快照中船隻停在中途航點的狀態；四方長局仍未重跑，不能宣稱已解。
- 多人重連失敗訊息不再無條件聲稱「此版本未設定 TURN」；依加入前短效憑證是否載入，分別指出 TURN 未設定或可能被網路／連接埠封鎖。直接 ICE 仍保留，避免把所有網路都強制依賴 relay。
- **歷史 Cloudflare 狀態（零付費決策前，已撤銷）**：當時 Worker `/turn-credentials` 回 503、沒有 secrets；舊紀錄提到 Realtime Admin、TURN key 與 Worker secret。此配置路線及 relay-only 驗收已撤銷，現在不得建立 key／secret 或啟用付費中繼；跨 NAT 的限制照實說明。
- `npm run build` 通過，產生 Vite Pages artifact（主要 JS 約 741 KB，保留既有 500 KB chunk 提醒）；單元測試、Playwright、Worker、跨網 relay 與四方群島長局尚未執行。這是本機建置證據，不代表功能驗收。
- **玩家再次回報建物受擊整屏亮暗（2027-01-01）**：重查 Render 後確認各建物繪製都受 `save/restore` 保護，每幀也明確重設 global alpha／composite／filter／shadow；命中特效使用 `source-over`。剩餘候選火焰雖已停止 `screen` 混合，仍有透明度正弦振盪，現固定火焰 alpha，僅讓高度 ±3.5% 脈動。這降低多處燃燒的同步亮暗變化，但未跑 renderer／遊戲畫面驗證，公開 Pages 仍舊 SHA，不能宣稱已排除。
- **歷史驗收規劃（已被零付費決策取代）**：當時曾把 TURN relay 列入 #457 驗收；現在 relay-only 與 TURN 不在核定範圍，禁止設定憑證或付費服務。其他功能仍依目前候選 exact SHA 驗收。

## 2026-12-28 建物攻擊全畫面明暗回報（候選）

- 玩家回報：GitHub Pages 對戰中只要攻擊建物，整個畫面會亮暗變化，造成不適。時鐘呼叫鏈已核對：`main.ts` 將 `requestAnimationFrame` 毫秒值除以 1000 後傳入 `Renderer.render()`，Renderer 的受擊時間戳、`buildingHitFx()` 衰減與 `trackBuildingDeaths()` 清理門檻均使用秒。建物命中特效使用低亮度、0.22 秒、`source-over` 合成；建物命中記錄在 0.36 秒清除；單位 hit flash 與海軍水花分別使用 0.24／0.18 秒衰減，三者不需做毫秒換算。每幀也重設 alpha／合成／filter／shadow／line dash，避免繪圖狀態跨幀污染整張戰場。公開版整屏亮暗回報仍未完成視覺驗收，不宣稱已排除。
- `tests/v2.test.mjs` 保留重武器打建築應只有局部火花、對部隊仍保留爆炸特效的模擬效果案例；Renderer 時鐘來源斷言已改成檢查 RAF 毫秒在入口轉秒後，所有特效共用秒時鐘。尚未執行，亦未做 Pages 版本視覺驗收。
- 2026-12-29 時鐘稽核更正：前兩筆把 Renderer 時鐘誤認為毫秒，並因此錯誤記錄單位效果與建物清理門檻需要改成毫秒。沿呼叫鏈確認 `main.ts` 傳入 `time/1000`，故 `unitHitTime`、`buildingHitAt`、`buildingHitFx()` 與清理門檻本來就在秒時鐘上；`.24`、`.18`、`.22`、`.36` 均為秒制。已撤回錯誤的毫秒判斷與由此衍生的改動，不把此稽核描述成公開版整屏閃爍已修復。
- 2026-12-30 全畫面亮暗回歸量測候選：新增 DEV-only 一點傷害建物 fixture；E2E 對命中點以外的六個 Canvas 邊緣樣點取平均亮度，要求受擊前後差值小於 8。這能捕捉整張戰場被提亮／壓暗，同時允許建物周圍的局部火花；測例尚未執行，閾值與公開 Pages 畫面仍待 exact-SHA 驗收。
- 2026-12-30 建物繪製狀態隔離候選：`Renderer.building()` 現以外層 `save()`／`finally restore()` 包住一般素材、礦坑／石礦、防空洞、牆門與提前返回分支，避免任一建築繪製或受擊素材路徑把透明度、混色、濾鏡、陰影或裁切狀態留給同影格後續畫面。這是針對全畫面亮暗回報的防護修正，不代表根因已證實或視覺問題已排除；DEV-only 六點亮度 E2E 與公開 Pages 實際畫面仍待候選發布後統一驗收。
- 當時此畫面修正已有 `npm run build` 通過紀錄；完整 `npm test` 與上一個部署 SHA 的 exact-SHA Actions 狀態只代表 2026-12-28 當時進度，不作為目前候選的驗收證據。
- 盤點同批需求：植樹場建築、木材來源保留／再生／採集測例已存在；單位已有時代解鎖欄位與步兵、弓兵、騎兵、火炮、空軍、機甲分級；轟炸機有待命後移動及返航／整補時改派案例。這些既有程式仍須由當前統一驗收確認。
- 多人跨網依賴仍未解除：公開 `/turn-credentials` 回 HTTP 503 `TURN relay is not configured`。在有效 TURN key 與 Worker secret 到位之前，不能宣稱 relay-only 跨網連線已修好。

## 2026-12-28 核能 AI 工坊預留修正（實作中、未發布）

- 上一個已完成 exact-SHA 驗收的 `b321ee7` 有三項失敗，其中一項顯示 Isles AI 已研究巨神兵工程、資源足以支付機甲工坊，但工坊未開工，10 名工人皆未建造。程式追查到港口、運輸船與外島前哨的木材預留仍可能壓過已研究完成的核能設施。
- `aiBuildingReserve` 現將已研究且未完成的核能設施列為較高優先級，連首次港口預留也不再卡住已研究工坊；港口與運輸建設可在工坊支出後續恢復。此邊界來自「港口預留可能讓工坊不能建、港口自身又預留運輸木材」的循環候選；工坊足額木材測例已改成不放港口，直接檢查此情況。
- 群島核能長局失敗訊息補上機甲工坊預算／預留、碼頭進度、所有己方建築的島區／座標／進度，以及每名工人的所在島、採集、攜帶、移動目標與佔用狀態；下一輪失敗輸出可判斷預算、派工或建地／島區問題。此診斷與預算候選尚未隨新 SHA 驗收，不能當作長局根因已判明。
- exact-SHA run `52295587469` 的 #390 實際末態已回讀：1003 秒由 team 0 勝出；team 0 已研究巨神兵工程、核電廠完成、10 名工人，但木材僅 214 且沒有機甲工坊。team 1 已被淘汰（主城所在區域回報 -1、沒有工人）；因此「預留阻擋」不足以解釋所有案例。候選現在在巨神兵工程完成且工坊尚未存在時，把額外木材採集名額提高到最多 4 名，並按更小木材缺額區間增加採集人數；下一次長局診斷也列出木材工人數。這是根據末態木材不足而採取的待驗資源優先調整，不代表已證實只有此根因。
- 後續對照工坊費用（120 木材）與該末態（214 木材），確認採木加派本身不足以解釋沒有工地。先前記錄的「為沒有己方建築錨點的工人島加入工人座標」與實際程式／回歸案例不符，已撤回該根因描述：群島的戰略建築仍須位於己方領土，單有工人不能取代前哨領土；`aiBuildBuilding` 已將完工前哨納入建址錨點，案例先確認無前哨時不得建造，再確認建立前哨後能用島上工人開工。這只證明明確前哨情境的派工，不證明 #390 長局根因已解；仍須從失敗時 `workerOrders`、領土／建築島區、預算和 `buildFailureReason` 證據定位。
- 靜態比對發現 `aiBuildBuilding` 的候選站位預篩額外要求建築半徑總和再加 42 單位，但正式 `buildFailureReason` 對一般建築只要求 75 單位、對主城 105 單位；群島建築密集時，AI 可能因此略過正式規則允許的工地。候選抽出 `minimumBuildingSpacing`，讓 AI 預篩和正式判定共用同一距離；新增主城／一般建築／城牆間距契約，以及把候選工地固定在 120 單位、要求 AI 實際開工的行為回歸。未執行測試或長局，不能宣稱 #390 長局已解。
- 同一輪也修正補回的截擊機剛分配守點時可能停在守點中心、尚未收到盤旋航點的狀態：AI 現會直接給出守點外的下一個軌道目標，長局斷言明確區分「目前在軌道」和「正前往軌道」。直接派工案例現以兩個守點各有三架既有守軍、補員機在機場守點中心且 target 為空的情境呼叫 AI，要求補員取得設計半徑軌道目標，同時既有機場三架與核電廠三架不被重新分組；尚未執行。這是更貼近 #389 守軍補員狀態的候選覆蓋，仍非 exact-SHA 修復證據。
- #458 船隊快照中的失敗 retry goal 與船上 target 相同，正是目標島登陸接近點路由失敗的證據。候選現於匹配的失敗重試後依確定性 tick phase 輪試目標島 8 個方位的可用登陸點；定向案例使用真正的 `coastalPointForIsland` 登陸海上接近點作為失敗目標，並在來源島保留未登船部隊，確保能走到重試分支；檢查新目標離開失敗岸段超過 48 單位。這仍是待驗修正，不宣稱 #458 長局已解。
- 靜態追查發現，重試候選先檢查安全落地點，之後才計算該點的海上接近點；若候選落地點靠地圖邊界或地形限制而沒有合法 approach，原分支會選中它，後續 `aiTransportAssault` 直接 return，下一回合便重新挑回原本失敗岸段。現在只有落地點與 `coastalPointForIsland(..., 'sea', transportMargin)` 都有效才採用該方向；單船重試案例新增「替代方向須可計算安全外海接近點」斷言。未執行案例或群島長局，不能視為 #458 已修好。
- #458 新增的多船卡岸風險：多艘軍運船若在同一 tick 失敗，純 tick phase 會替它們選到相同新岸段。候選現在把 fleet lane 加入八方位 phase，讓同時重試的船從不同方向開始找可用灘頭；新增兩船同時失敗後必須前往相異、且仍屬目標島外海的回歸案例。未執行測試或長局，仍不能宣稱 #458 已解。
- #389 守點失敗明細是替補截擊機在守點中心 5 單位處、沒有 target；候選直接給守點外軌道航點。#458 明細是多艘軍運船攜兵並在登陸接近點留下相同 retry goal；候選改為重試目標島另一個安全岸段，且定向案例補上來源島未登船軍隊前提。以上均未在候選 SHA 執行驗證。
- 本輪記錄當時工作樹為 7 檔；後續候選已擴為 20 個路徑（19 個已修改、1 個新增 smoke script）。本輪 `node --check tests/v2.test.mjs` 與 `git diff --check` 通過；尚未跑候選測試、build 或部署。下一步繼續完成可由本機處理的 P0／P1 實作 backlog，之後才做 Pages 發布候選與 exact-SHA 統一驗收；不可放寬測試時間或勝利條件。

## 2026-12-28 戰況私訊與建物受擊亮度（候選、未驗證）

- **修正前一筆初步判斷**：核對實際呼叫鏈後確認，`requestAnimationFrame` 的毫秒時間先在 `main.ts` 除以 1000，Renderer 接收的是秒。`trackBuildingDeaths()` 與 `buildingHitFx()` 直接使用這個秒時鐘，`buildingHitFx()` 按 0.22 秒淡出，命中紀錄在 0.36 秒清理；單位 hit flash 與海軍水花則按 0.24／0.18 秒淡出。此前「Renderer 原樣收到毫秒」、「這些效果混用毫秒／秒」及「把 `.36` 改成 `360`」的說明皆不正確，已更正；公開版整屏閃爍仍待部署後視覺確認。
- 2026-12-29 核爆呈現時鐘續查：`Renderer.render()` 接收秒，但核爆震感 wall-clock 補算、`fx()`、建物受損動畫與施工特效的呼叫端又除以 1000；候選已統一為秒。進一步確認核爆結束遊戲時主迴圈停止模擬更新，若特效進度依賴 `effect.time` 就會凍在初始畫面；候選改由 Renderer 秒時鐘推進完整 12 秒演出，且在鏡頭裁切前登記所有爆點，避免同場遠端核爆讓結算等待逾時。`v2.test.mjs` 來源契約已補這兩項靜態不變條件；未執行，仍須部署後 exact-SHA 驗收核爆收尾、至少 8 秒全席震感、同時多爆點及局部受擊畫面。
- 新增房間席位對席位私訊候選：聊天收件下拉選單、私訊標記／通知、戰況速報通知與未送達狀態；P2P host 只轉送目標席位，Authority Worker 只傳送給寄件者和收件者。加入與重連封包攜帶暱稱，Worker 以已清理的席位暱稱作為聊天及戰局身份，不採信聊天封包自報名字；席位暱稱存入 room checkpoint，舊 checkpoint 會使用玩家席位預設名稱。房間名單變更時會更新已開啟的收件對象清單。
- 已在 Worker E2E 與 P2P network E2E 加入私訊投遞／非收件者不應收到內容／戰況提示案例。按 Nanhai 開發門禁，候選期間不跑測試、E2E 或 build；測例未執行，使用者看到的整屏亮暗成因與修正效果也尚未經線上部署確認。
- 本機工作樹目前 23 個候選路徑（22 個已修改、1 個新增 smoke script），含既有 AI、分片、私訊、核能入口、建物命中特效、frame recovery、TURN 診斷、多種子矩陣與 exact-SHA post-deploy Pages smoke。此前通過 Node 語法、workflow YAML 與 `git diff --check`；本次聊天限流的兩個 `.mjs` 檔 `node --check` 及 `git diff --check` 通過，未跑任何測試、E2E、build 或部署。此批仍未提交、未發布，完整改善主線未完成。
- 使用者回報無法進入核能時代。靜態追查確認此前新局規則預設關閉、`maxEra=3`，且選項不易發現；候選已把新單人局與新建房預設改為開啟，首頁 checkbox 同步勾選並保留開戰前關閉選項。規則開啟仍須逐級升至新能源時代、支付第五時代成本並完成升級；時代面板顯示資源／研究／佇列阻擋原因。README 已同步新預設。尚未驗證或部署，既有戰局不熱切換。
- 使用者再次回報目前無法進入核能時代。確認 GitHub Pages 最新成功部署仍是舊 SHA `2a7a8324784df027caeaebc3bf977eceb60a1ec8`，不含上述預設開啟修正；因此舊版新局可能仍以四時代房規啟動。候選版的新局核能規則預設開啟，且時代 HUD／面板可顯示關閉房規、前置時代、資源不足、研究佇列或升級中的具體狀態。已開始的舊局不能在中途切換房規；需完成候選發布並以新局確認，這是發布驗收阻擋，尚未宣稱修好。
- 廢墟續工靜態追查發現，共用同一廢墟材料節點的多名工人中，只有取走最後材料的工人會轉派；其他工人保留已刪除節點 ID 後停止。現在工人遇到失效採集目標時會接續到 360 單位內最近的剩餘廢墟材料，避免多工人清理需要再次下令。`git diff --check` 通過，尚未做遊戲內驗證。
- 2026-12-28 渲染恢復續查：發現 `loopBody()` 的 render 內層 catch 清畫布後，函式尾端無條件將 `consecutiveFrameFailures` 清零，持續繪圖例外永遠不會達到三次安全暫停門檻。現在改為成功 render 才清零，失敗連續累加並在第三次暫停模擬、保留 HUD／控制面板。尚未執行 E2E 或實機攻擊驗證。
- 私訊 Worker 路由再加識別碼上限防護：超過 128 字元的 messageId 現在拒收，不再截斷成同一識別碼造成私訊 ACK／路由碰撞。靜態檢查通過，尚未執行 Worker E2E。
- README 的核能規則入口說明已同步為新局預設開啟、開戰前可關閉，避免文件與程式候選相反。
- TURN preflight 在一般 `all` 模式原本拿到 HTTP 503 後靜默返回，雖仍試 STUN，玩家看不到服務缺少中繼。現在記住失敗原因並附在多人連線狀態，清楚說明會嘗試 STUN、需要 TURN 的網路仍可能無法連線；README 已同步。`relay` 嚴格模式仍會在開房／加入前停止。未跑測試或實際跨網 relay 驗收。
- 平衡矩陣現在要求輸出記錄明確房規：新增 `--nuclear=true|false`／`BALANCE_NUCLEAR`，首行列出核能規則，避免隱含呼叫 `RTSGame` 預設值與真實新局房規脫節。平衡報告把 12/23 固定結果標成當時四時代歷史數據，並給出新預設房規命令；未執行多種子矩陣。
- `test:pages-smoke` 可驗 production `dist` 或 `PAGES_SMOKE_URL` 公開頁；post-deploy workflow 先做 exact-SHA HTML／資產比對，再跑 live browser smoke，失敗時上傳診斷截圖。按發佈順序，Pages workflow 只保留 docs consistency、production build、artifact metadata 與 deploy；已移除會阻擋發布的 `npm test` 和本機 smoke，統一驗收全部留在 exact-SHA post-deploy workflow。腳本不依賴本機 Chrome 路徑；workflow 尚未實際執行，本輪未跑測試、build 或 smoke。
- 依 lockfile 執行 `npm ci` 成功、audit 顯示 0 vulnerabilities；確認 Chromium 安裝命令使用的 `playwright-core` CLI 與 `--with-deps` 參數存在。workflow 失敗時會上傳 `test-results/` 診斷截圖。這些不代表測例或 workflow 已實際通過。
- 14:28 UTC 唯讀重查 GitHub Actions：Pages 最新成功 run `52295435219` 部署 SHA 仍為 `2a7a8324784df027caeaebc3bf977eceb60a1ec8`；公開 Worker `/turn-credentials` 仍回 HTTP 503 `TURN relay is not configured`。
- 再查目前首屏流程：核能開關位於「多人／進階設定」摺疊區；規則預設已勾選且開局會傳入模擬，但該修正只在本機候選，尚未到 Pages。`v2-e2e` 原本在摺疊區未展開時就等待公開邀請卡片；已補上明確展開操作，保留手機首屏「摺疊」斷言。未執行 E2E。
- 房主轉移 spike 的靜態證據：訪客每 150ms 收房主 RTC 快照且本機持有最後 checkpoint；但公用 SignalLobby 在房主 WebSocket close 時直接關閉全部訪客訊號 socket。訊號斷線也可能發生於 RTCDataChannel 仍存活時，因此不可僅憑 Worker socket close 提升訪客，否則會形成雙主；接手觸發至少需等客戶端確認 host peer channel 失效，並由 Worker 協調單一 epoch／新 host 拓撲。目前沒有任何 takeover 協定或 exact-SHA 60 秒驗收。
- P0 手機文字覆核發現後置 `@media` 又把資源名稱縮至 8px、命令卡說明縮至 9px，覆蓋原本已有的 11px E2E 門檻。現在在樣式表末端固定手機資源名稱、命令說明、命令上下文及戰況訊息至少 11px；保留原 computed-style 斷言並移除重複斷言。尚未執行 E2E 或檢視實際卡片折行，字級可讀性與版面仍待候選統一驗收。
- **歷史連線紀錄（零付費決策前，已撤銷）**：當時 parser 曾使用 `VITE_ICE_SERVERS` 錯誤訊息，後已改為通用 ICE JSON 格式；當時 `/turn-credentials` 回 503，舊結論曾稱跨 NAT 仍需 TURN secret。該付費依賴已撤銷，現行只用免費 STUN／直連，受限 NAT 可能失敗。
- 以 origin remote `polik18/nanhai-academy-empire` 核對 GitHub Actions，確認 `main` 與 Pages 最新成功 SHA 仍為 `2a7a8324784df027caeaebc3bf977eceb60a1ec8`；該 SHA exact-SHA `52295587469` 為 546/549，三項仍是 #389 截擊機補位守點、#390 Isles 機甲工坊、#458 Isles 四方長局。後續瀏覽器／多人／矩陣步驟未跑；這是舊部署證據，不代表本機候選結果。
- 加入前洽談與權威房聊天新增每席 8 則／10 秒、訊息至少間隔 600ms 的節流；P2P 房主也會拒收訪客的過快訊息，發送端保留訊息並顯示等待秒數；洽談超限會在對話面板提示且不關閉連線。加入 `createChatRateLimit` 的視窗／席位單元案例、Worker 洽談快速連發案例，以及權威房聊天限流案例。只做 Node 語法檢查與 `git diff --check`，未執行測試或 E2E；同 clientId 重新連線或清除本機身份仍可重開洽談，尚非強身份封鎖機制。

## 2026-12-28 核能入口回報與房內靜音候選（未發布）

- 使用者再次回報 Pages 目前仍無法進入核能時代。根因狀態維持：線上部署是舊 SHA `2a7a8324784df027caeaebc3bf977eceb60a1ec8`；本機候選已將新局核能規則預設開啟，並會在 HUD／時代頁說明房規、前置時代、資源短缺、研究佇列或升級倒數。規則在戰局開始時固定，既有局不能切換；因此尚未解決線上使用者問題，需候選發布後新開局確認。
- 聊天候選新增每房間本機席位靜音：被靜音訊息以占位字顯示、後續通知／未讀／戰況速報不再跳出，並可解除後還原本地可見歷史。靜音不阻斷 P2P／Worker 轉送，也不跳過接收 ACK，避免破壞投遞確認；加入未執行的多人 E2E 案例。
- 未跑測試、E2E、build 或發布。候選工作樹仍為 23 路徑，完整改善計畫未完成；下一步繼續收斂實作，再依既定順序發布及對已部署 SHA 統一驗收。

## 2026-12-28 手機字級選擇器靜態修正（候選未驗證）

- 工作樹覆核發現先前重複的 11px 手機規則有一個無效的 `.#command-grid` 選擇器，已改為 `#command-grid`。樣式表尾端另有一條有效的 11px 命令說明規則，因此不把這項更正描述成已證實的實際字級回歸。
- 未跑 E2E、build 或手機畫面檢視；390×844 computed-style 與實際折行仍等候候選發布後統一驗收。產品候選仍 23 個路徑、未提交／發布。

## 2026-12-29 P2P 快照雜湊回報與分歧重同步（候選未驗證）

- 預設公開 P2P 路徑現由訪客在接受 checkpoint／delta 後每 5 秒重算本機狀態雜湊並回報房主；房主保存每席最近 256 個 tick、同 tick 最多 4 個快照雜湊，以對應傳輸延遲與同 tick 命令變化。
- hash 不一致或 tick 已超出比對窗口時，記錄席位、tick、期望／實際 hash 和原因，並補送完整快照。每席至少間隔 4 秒才接受下一筆 hash 回報，避免用診斷封包反覆觸發完整快照。
- `tests/v2-network-e2e.mjs` 新增單次竄改訪客 hash、房主定位 tick 並重同步的案例；只靜態檢視程式路徑，未跑測試、E2E、build 或部署。此項仍是候選，不能宣稱 8 席後期 hash 分歧驗收完成；權威 Worker 的獨立 hash 對照仍待補齊。

## 2026-12-29 核能升級能源指引（候選未驗證）

- 即時重查 GitHub Actions 與公開首頁：Pages 最新成功部署仍為 SHA `2a7a8324784df027caeaebc3bf977eceb60a1ec8`（run `52295435219`），公開首頁目前載入 `assets/main-B7NV7I6m.js`；新局預設開啟核能規則的工作樹修正尚未上線。舊版可在開戰前勾選「核能時代規則」並重開新局；既有局不能中途切換。
- 候選核能入口已預設開啟，並列出房規、前置時代、資源和佇列阻擋；能源不足時由 `upgrade-requirements.ts` 純函數說明可派工人採集燃料礦，或研發「再生能源」後建風力發電站。新增對應單元案例；此變更只作靜態檢視，未執行測試、E2E、build 或部署。
- Cloudflare `cf auth login --no-browser` 已兩次提供裝置授權碼，兩次都在 5 分鐘內逾時；沒有建立 TURN 憑證或變更 Worker。公開 `/turn-credentials` 仍需帳號 owner 完成最新授權後配置，relay-only 仍未驗證。

## 2026-12-29 單一 V2 發布入口整併（候選未驗證）

- 落實使用者先前要求「只保留先進版本」：Vite build 不再輸出 `legacy.html`；刪除舊頁面、舊版 `src/main.ts`／`src/network.ts` 與只測舊頁面的 `tests/e2e.mjs`；通用 `test:e2e` 改指向現行 V2 E2E，TURN bundle 案例也只檢查 V2 客戶端。V2 戰場選單與 README 不再導向或說明舊版。
- 本機訊號服務仍保留，因為 V2 網路 E2E 會用它作開發測試服務；這不是第二個遊戲入口。Pages build 與 exact-SHA workflow 已加 `dist/legacy.html` 不得存在的 artifact guard；刪除舊入口的候選尚未 build／測試，須於候選發布後核對公開 Pages 不含 legacy 頁面或舊版 bundle，並執行 V2 E2E。
- 靜態引用盤點再移除 V2 CSS 中已無對應 DOM 的 `.legacy-link` 樣式，並把多人驗收報告改為歷史描述「已移除的舊原型」，避免文件暗示仍有第二個發佈入口。`pages-smoke` 對公開 Pages URL 新增 `legacy.html` 必須回 404 的斷言；Pages build 仍有 `dist/legacy.html` artifact guard。checkpoint 舊版欄位的 `legacy` 相容名稱保留，仍屬存檔遷移，不是舊遊戲入口；此檢查未執行。

## 2026-12-29 核能時代仍無法進入（候選未發布）

- 使用者再次回報目前仍無法進入核能時代。本次靜態覆核未發現比既有部署落差更直接的新根因：工作樹候選新局預設開啟核能房規，並會顯示逐級升級、研究佇列與資源短缺條件；公開 Pages 仍服務 `2a7a8324784df027caeaebc3bf977eceb60a1ec8`，不含候選修正。
- 因此線上玩家問題仍未解決；不把本機候選描述為已修好。舊版暫行方式為開戰前啟用「核能時代規則」並重新開局；既有戰局不能熱切換。待完整候選發布後，以新局和 exact deployed SHA 統一驗收。
- 本輪候選加強升級前提示：處於前置時代時，戰況 HUD 與「時代」頁都會先列第五時代的完整資源門檻及燃料／風力發電兩種能源來源；新增 `nuclear-era-status.test.mjs` 回歸案例，未執行。此提示改善準備資訊，不改升級成本或解鎖規則。

## 2026-12-29 核能時代升級可與研究並行（候選未發布）

- 追查玩家仍無法升核能時代的操作阻擋時，發現任何進行中的科技研究都會鎖住時代升級；研究與升級是兩個獨立佇列，沒有必要互斥。
- 已移除時代升級對研究佇列的阻擋；資源不足、規則最高時代、既有時代升級中與戰局結束仍照常阻擋。時代頁現在提示研究會與升級並行，並保留資源缺額資訊。
- 靜態更新單元測試案例，涵蓋研究不中斷且時代升級可排入；依開發流程未執行測試、E2E、build 或部署。Pages 仍未包含本機候選，因此線上問題尚未解決，待候選完成後發布並以新局驗證。

## 2026-12-29 工程地基：牆門幾何純邏輯抽離（候選未驗證）

- 將牆／城門直連鄰段篩選、共同軸向計算，以及預覽／實際落點共用的線段數計算移到無 DOM、無模擬狀態依賴的 `src/v2/fortification.ts`；`sim.ts` 保留半徑供應薄層，既有 render 與碰撞呼叫介面不變。
- 這是 `sim.ts` 拆分中的行為不變切片，沿用既有 `wall-axes`／`wall-corner` 案例；未執行測試、build 或部署，後續仍需靜態檢查與候選發布驗收。

## 2026-12-29 時代條件狀態文案回歸補正（候選未驗證）

- 移除研究佇列硬阻擋後，時代條件摘要的「是否已齊」判斷必須只把戰局結束與資源不足視為阻擋；研究佇列是同步進行的資訊提示。靜態覆核發現戰局結束且資源充足時會同時顯示「可以開始升級」，現已修正狀態判定並補案例。
- 未執行測試、build 或部署；需在候選 exact-SHA 驗收時確認遊戲內文案與升級操作一致。

## 2026-12-29 AI 時代推進與研究佇列並行（候選未驗證）

- 移除玩家升級的研究佇列阻擋後，AI turn 還留有舊的 `!researchQueue` 條件，會在研究進行時跳過已符合門檻的時代升級。現已移除此過時 gate，仍保留既有時代升級佇列 guard；新增一般升級與新能源升至核能時代時，研究不中斷、升級同步排入的案例。
- 尚未執行案例或 AI 長局，不將核能進程或 #390 長局問題描述為已解；待候選驗收。
- 新增 P2P 端到端候選：房主替訪客席位備妥新能源時代、足額資源與進行中的再生能源研究；訪客實際按「進入核能時代」後，檢查成功提示、主機升級佇列及研究佇列都保留。此案尚未執行；只在 `import.meta.env.DEV` 暴露準備／讀取狀態 helper，不改正式遊戲入口。

## 2026-12-29 `main.ts` action feedback 純邏輯抽離（候選未驗證）

- 將 action label 與成功回覆從 `main.ts` 移到 `src/v2/action-feedback.ts`，保持原有命令用語，並把核能時代升級回覆明確寫成研究同步繼續。
- 新增 `tests/action-feedback.test.mjs`，覆蓋時代升級、單位／科技／建築名稱及拆除、攻擊移動、防空洞回覆；尚未執行測試或 build。這是 `main.ts` 拆分的一個純函式切片，UI／網路流程仍待 exact-SHA 驗證。

## 2026-12-29 Pages artifact 憑證名稱掃描（候選未驗證）

- Pages build 現在在上傳 artifact 前搜尋 `TURN_KEY_ID`、`TURN_KEY_API_TOKEN`、`REPORT_REVIEW_TOKEN` 與 `VITE_ICE_SERVERS=` 靜態賦值，命中即阻止部署，避免伺服器憑證或靜態 TURN 設定進入公開檔案。
- 未執行 production build 或 workflow；須在發布候選時確認掃描不誤判並且會拒絕受控注入樣本。公開 TURN 服務仍因 secrets 未設定回 503，這項 artifact 掃描不代表 relay 可用。

## 2026-12-29 Runtime 音效孤兒清冊補齊（候選未驗證）

- 圖片反向清冊原只盤點根目錄 PNG／WebP；現在 `GameAudio` 匯出實際使用的 `BATTLE_SAMPLE_URLS`，`tests/art-assets.test.mjs` 直接比對 `audio/sfx/` 內所有 runtime 音訊格式，未引用音效、重複 URL 或缺檔都會失敗，並要求每個音效都有來源／授權紀錄。比對使用執行期 URL 值，不靠重複解析原始碼字串。
- 未執行素材測試或 build；只覆蓋遊戲 runtime 圖片與音效，來源說明和 JSON provenance 仍是管理資料，不當作下載素材。

## 2026-12-29 Cloudflare TURN production readiness（歷史提案，已撤銷；禁止執行）

- 這是零付費決策前的舊提案，已由 owner 撤銷。不得建立 TURN key、設定 Worker secrets、啟用 relay、試用免費額度後轉付費，或安排 relay-only 驗收；不得再向 owner 詢問是否授權付費服務。
- 現行核定路線只用 Workers Free Authority 與免費 STUN／直接 P2P。免費額度或能力不足時 fail closed、告知玩家並停止，不升級、不訂閱、不自動計費。`/turn-credentials` 固定 503 是預期停用狀態。

## 2026-12-29 v9 checkpoint 未註冊欄位拒收（候選未驗證）

- 靜態核對發現 v9 checkpoint 的編譯期欄位註冊表會覆蓋本機型別，但外部 checkpoint runtime 驗證只對 v8 使用頂層 allow-list；帶有效雜湊的未知 v9 欄位會先通過頂層檢查，之後可能被還原路徑忽略。
- 現在 v9 runtime allow-list 直接取自 required／optional snapshot registry，未知頂層欄位會在任何狀態變更前拒收；又將相同註冊表檢查套用至單位、建築、資源、佇列與快照記錄等結構。新增未知單位／佇列欄位案例及格式錯誤移動表案例，避免檢查本身對畸形陣列拋錯；未執行測試或 build。

## 2026-12-29 P2P 房主接手名單完整性（候選未驗證）

- 靜態覆核接手 checkpoint 入口發現，訪客會把格式錯誤的 roster 項目靜默過濾；若其餘名單仍包含自身，候選仍可回覆 ready，升任後卻可能漏掉無法重新連線的玩家。另未核對 peer ID 與 team 編號相同。
- 新增完整 roster 驗證：任何席位格式錯誤、重複、超過本局席位數、peer/team 不一致、勢力無效或暱稱超長，整份 checkpoint 都拒收；round／epoch／tick 與 host team 也要求安全整數及合法範圍。`tests/host-handoff.test.mjs` 新增完整／錯席／重複／壞勢力／壞項目回歸案例。
- 晉升時再比較 checkpoint roster 去掉新房主後的 peer 集合，必須與 signalling server 回報的存活 guest 集合完全一致；缺席、多出或重複席位均拒絕，避免只重建部分連線。
- `host-promoted` 網路入口不再先 filter／Set 去重 guest 名單；非法 ID、重複 peer、自身 peer 或超過 7 位直接拒收並顯示明確狀態，讓上層完整 roster 集合比對可以看見原始差異。
- 因 signalling 已先把該 socket 轉成新 host，若 promotion 封包名單不合法，客戶端現在顯示房間中止、停止自身網路角色並關閉 socket，避免 server 已換主而瀏覽器仍以 guest 身分留在局內。
- promotion header（晉升席位、team、epoch、round、tick）有任一格式／席位不符時也走同一個安全中止；E2E 候選改用獨立 probe 測非法 roster 與錯席訊息，不破壞後續正常接手情境。
- action dedup 快照改先還原到隔離的新表；等 checkpoint 與公開戰績同意資料都驗證完成才保存 pending handoff，避免壞 consent 封包先覆寫現役 guest 的去重狀態。
- 公開戰績同意快照改用共用 validator 拒絕重複／錯席／超範圍的 team，避免還原為 `Map` 時重複席位被靜默覆蓋；相關單元案例已加入但未執行。
- 僅靜態檢查程式碼，未跑測試、E2E、build 或部署；接手 spike 仍未驗收，完整改善計畫保持 active。

## 2026-12-29 加入前檢舉持續保存與受保護查詢（候選未驗證）

- Signal Worker 與 Authority Worker 現將加入前洽談檢舉寫入各自 Durable Object，保留 30 天；只保存檢舉 ID、房間代碼、訪客識別、檢舉人角色、分類與時間，不保存聊天內容或原始 IP。
- 新增唯讀 `GET /prejoin-reports` 與 `GET /authority/prejoin-reports`，須提供 `Authorization: Bearer <REPORT_REVIEW_TOKEN>`，最多回傳 200 筆。未設 Worker secret 時回 503，錯誤憑證回 401，不能由遊戲前端讀取。Cloudflare production secret 尚未配置；需帳號 owner 執行 `wrangler secret put REPORT_REVIEW_TOKEN --config server/signal-worker/wrangler.toml`，再以安全管理環境查閱。
- Signal Worker E2E 候選新增無憑證／錯憑證／錯誤 HTTP method、兩端檢舉持續保存及欄位最小化斷言；Authority Worker E2E 候選涵蓋權威訪客與房主檢舉查詢。依候選開發流程尚未執行測試、build、發布或 production secret 設定。
- 下一步繼續收斂階段 0–2 尚未完成項目；目前整體候選未達可發布 RC，核能入口也仍未上線。

## 2026-12-29 核能時代能源兌換捷徑（候選未驗證）

- 新增時代面板「木材兌換能源」按鈕：玩家已研發區域貿易、且下一時代能源不足時，按缺額與現有木材計算可兌換次數，一次補足可支付的能源；單人與線上房間都透過既有交易動作執行，不改核能升級成本或市場匯率。
- 保留「派工採集能源」作為燃料礦途徑；市場兌換提供另一個可見入口，避免玩家在時代頁看見能源不足後還需自行切到市場並逐次操作。
- `tests/v2-e2e.mjs` 新增能源短缺時一次兌換、檢查木材與能源餘額的瀏覽器案例。依候選流程，未執行測試、E2E、build 或部署；核能時代實際可達性仍未驗收，Pages 亦未包含目前工作樹。

## 2026-12-29 群島 AI 空軍失敗診斷（候選未驗證）

- 上次 exact-SHA 測試 #468 在群島長局未找到 AI 偵察機；原斷言只有單位名稱，不能分辨人口、資源、機場存活／施工或生產佇列哪個條件卡住。
- `tests/v2.test.mjs` 現在在空軍存活斷言失敗時輸出時代、時間、人口上限、資源、訓練阻擋原因、空軍存活／佇列數與機場狀態；不放寬既有兵種存活要求。尚未執行測試，因此 AI 空軍缺陷仍未解。
- 續查機場施工路徑發現，群島地圖的預設機場建址在主城島外側；舊 `landSite()` 以全圖投影，可能把工地吸到另一島，而施工派工只接受工地所在島的工人。現在群島 AI 機場會加入主城錨點、把所有候選鎖在主城島，並新增離岸偏移建址的回歸案例。這是對應可見建築選址與派工條件的根因候選，尚未跑測試、長局或部署；#468 仍未驗證。
- 人口預留補齊後的靜態追查發現，AI 在人口接近上限時會要求建民居，但民居仍被第一艘運輸船木材預留擋住，可能使新增空軍人口空間延後。現在一旦住房流程已觸發，民居建造不再保留該筆船隻木材；其他建築／單位消費仍保留運輸預算。尚未執行 AI 長局，也未證明這就是 #468 的末態原因。

## 2026-12-29 群島軍運換目標清除舊重試（候選未驗證）

- #508 快照中的軍運船可見目標與 `movementRetryAt.goal` 不一致，且其前一個敵方主城可能已被淘汰。軍運船在載兵目的島改變時，現在同步清除舊 A* 路線、進度、重試鎖與沿岸脫困方向，再建立新航點。
- 移動核心現在也會在每次新目的地與保存的重試目標相差超過 48 單位時清除舊重試鎖；這直接處理失敗快照顯示的「目前航點／舊 retry goal 不一致」。新增一般單位移動命令回歸案例，檢查改目的地後舊鎖已清除。
- `tests/v2.test.mjs` 的「原目標主城消滅後會改航」案例新增舊重試鎖，並斷言換島後不保留它。這修補可疑的跨目標狀態殘留，仍不足以證明四方長局會勝出；未執行測試或長局。
- 回讀 exact-SHA `52409509231` 的 #508 完整快照：1200 秒時隊伍 2、3 仍有 13／9 名陸軍已登陸，但主城攻擊目標為 0；隊伍 2 兩艘船分別有「1 名乘客＋3 名待登船者」及空船，皆位於海上並指向地圖中央，其中空船的 retry goal 與當前 waypoint 不一致；隊伍 3 的載員船也仍在跨島航程。這證明 stale retry 清理只是其中一環，尚須確認跨島航路的 waypoint 推進、登船完成與登陸後攻城命令如何卡住，#508 仍未解。
- 依照「已載客但待登船者仍掛在同一船」狀態補上裝船生命週期處理：運輸船仍在待登船者所在島岸時停住並保留登船指派；船已離岸則解除無法完成的舊指派，讓後續 AI 回合重新編隊。回歸案例覆蓋「先有一名乘客上船、三名仍在同岸」時等待，以及把船移到外海後釋放三人的預約。這改善一艘船拆分同批部隊的狀態，但未證明中心航點、跨海航路或 #508 長局已通過；未執行測試／長局。
- 曾假設地圖中央 waypoint 可能被正規化島岸距離誤判；重新對照四島座標與 `.55` 門檻後，此假設不成立，已撤回該候選修改。中央航點和 retry goal 不一致仍需由航路狀態轉移本身定位；不把先前猜測列為修復。
- 續查 `move()` 入口確認：每次套用新目的地前都會比較保存的 retry goal；兩者相距超過 48 單位時會刪除舊重試鎖。因此 #508 快照的 retry／目前航點不一致，單獨不足以證明船被該鎖卡住。較直接的可見異常仍是載員船已在海上航行，但三名單位保留同船登船預約；本候選的岸邊等待／離岸釋放處理針對這個生命週期矛盾。四方勝利仍須以長局和完整失敗快照驗證，不能以清掉 retry 或補登船案例代替。
- 續查一般登船更新又找到一個未被舊案例覆蓋的跨島條件：它只檢查船附近是否有海岸，沒有確認海岸是否和陸軍同島；運輸船改靠另一島時，原島陸軍可能繼續追一個不可達登船點。候選現在以船最近島區與陸軍所在島區比對，不同島就解除舊登船預約，讓下一輪 AI 重新編隊；新增「錯島岸邊仍在海岸距離內」回歸案例。未執行測試或四方長局，#508 仍未驗收。

## 2026-12-29 核能時代仍無法進入（公開版回報，候選未驗證）

- 使用者在 GitHub Pages 再次實際回報無法進入核能時代。唯讀查 GitHub Actions，最新成功 Pages publish 為 run `52409381319`、SHA `04c99b194eae5d2b03459de8436f54bce19757c8`；最新驗收 run `52409509231` 有失敗，不能把首頁 smoke 通過等同整輪完成。
- 目前公開 SHA 已允許科技研究與時代升級併行，且新局核能規則預設開啟；這兩點不是本次尚未發布候選的新修正。工作樹候選新增能源不足時的燃料礦派工及已研發區域貿易後的木材兌換捷徑，也顯示具體資源缺額；候選尚未測試、建置或發布，不能視為線上已修好。
- 追查選取狀態後確認一項可重現的入口缺陷：選取拓荒者／非主城建築時，`updateCommandContext()` 會隱藏「時代」分頁；手機版又隱藏右側 info panel，讓其中的核能捷徑也不可見。候選現在將「時代／研究／市場」全局分頁保留在所有選取情境，並加上桌面「選工人仍可開時代」及 390×844 手機「選工人仍可升核能」E2E 案例；尚未執行。
- 這項修正定位並處理了入口消失的 UI 根因，但不能證明玩家遇到的所有升級阻擋皆由此造成。候選仍需對 exact deployed SHA 驗收逐級升級、研究佇列併行、能源採集／兌換及多人訪客升級；資源短缺和多人同步若仍失敗，要從該局實際 HUD／事件再定位。

## 2026-12-29 #508 軍運目的島切換清除完整導航狀態（候選；未驗證）

- 在既有「舊目標島已失效後重選敵方島」邏輯上，新增完整契約案例，同時預置舊 A* route、movement progress、未到期 retry lock 與 coast escape heading；改派到仍存活敵方主城後，要求四種舊導航狀態全數清除並建立新目的島航點。
- 此案例補足原先只覆蓋重試鎖的斷言；沒有執行測試或長局，不能視為 #508 已解。

## 2026-12-29 已摧毀機場仍被 AI 當成可用（候選未驗證）

- 靜態追查發現，一般訓練入口只檢查生產建築存在且完工，未檢查建築 HP；同一更新週期內若機場已歸零，AI 機場檢查也可能仍把它當成有效設施。這是明確程式缺陷，但目前尚無證據證明它造成 #468 群島空軍長局失敗。
- 訓練條件與實際佇列落點已改成只接受存活且完工的生產建築；AI 預算、機場訓練與重建條件同步要求機場存活。新增案例直接跑 AI 回合，覆蓋死機場拒絕訓練佇列與 AI 建立替代機場；未執行測試／長局，仍待 exact-SHA 驗證。

## 2026-12-29 #468 機場施工不能只等閒置工人（候選未驗證）

- 靜態追查 #468 的群島 AI 空軍建置路徑發現，核能設施可從採集工人補足施工人手，機場卻只挑閒置工人；若航空時代到來時工人全在採集，機場建造或重建可能沒有施工者。這是另一條合理卡點，尚無候選長局日誌證明它就是原始失敗原因。
- 現將機場列為優先設施：閒置工人不足時按距離徵調採集者，最多三人施工；群島機場仍限制在主城島。定向案例把所有工人設為採集中，要求 AI 能派工並在有工人的島上開工。
- 未執行測試、長局、build 或部署；#468 仍待 exact-SHA 重驗，不能宣稱修復。

## 2026-12-29 核能 HUD 可讀性補齊（候選未驗證）

- 核能時代狀態與「查看升級條件／前往核能升級」按鈕原本只有 9px，低於手機關鍵文字 11px 的計畫門檻，且狀態正是玩家判斷核能入口是否開啟的資訊。
- 狀態與按鈕字級已提高至 11px；桌面與手機 E2E 候選都新增字級斷言。未跑 E2E 或 build，仍需檢查小螢幕版面是否因此擠壓 HUD，並於 exact-SHA 驗證。

## 2026-12-29 核能時代美術按需載入（候選未驗證）

- 核能素材原本會在大廳同步房規時預載，也會跟一般背景素材一起啟動。移除兩處大廳預載，現在只在實際戰局任一席位進入新能源時代後，低優先載入核能圖集；進入核能時代前有完整載入機會。
- `updateHud()` 會在時代升級完成時觸發這批素材，重試仍沿用背景素材重試路徑。此項處理核能素材載入時機，不代表核能升級資源／玩法阻擋已在公開版修好。
- 未執行測試、E2E、build 或發布；候選仍待整體實作完成後統一驗收。

## 2026-12-29 首頁核能房規移入進階設定（候選未驗證）

- 首頁已有「多人／進階設定」摺疊區，但核能規則 checkbox 仍散落在主操作區。現將核能房規移入該摺疊區，預設勾選和既有新局／房間同步邏輯不變；核心開戰按鈕仍留在首頁主視線內。
- 多人與跨設備 E2E 候選在操作地圖、隊伍、房規、暱稱或房間時，現在先展開對應設定摺疊區，保留真實操作路徑的覆蓋。
- 「多人／進階設定」摺疊標題現在同步顯示核能時代房規開啟／關閉狀態；使用者可在不展開細項時確認目前預設可升至第五時代。E2E 候選補上初始與切換狀態斷言。
- 未跑測試、E2E 或 build；需在 Pages 候選上確認 10 秒內開戰路徑與核能房規設定可發現性。

## 2026-12-29 新能源時代 AI 空軍人口預留（候選未驗證）

- 靜態追查群島長局空軍訓練阻擋時發現，AI 會保留空軍資源，卻沒有保留航空人口；前期運輸船、陸軍或其他單位可能先佔滿人口，使偵察機、截擊機和轟炸機一直無法進入訓練佇列。
- 新能源時代的非航空生產現在會為尚缺的偵察機、截擊機與轟炸機目標預留人口；軍運船與緊急拓荒者恢復、核警報攔截仍保留優先權，驅逐艦不再挪用空軍人口預留。新增 AI 回合案例：先把人口填至空軍剛好可容納的上限，保留一艘運輸船，再檢查三種飛機是否都能排入佇列。

## 2026-12-29 即時戰況受擊目標精確化（候選、未驗證）
- 戰鬥事件現在攜帶受擊目標 ID、隊伍、單位／建築類型；即時戰況優先用實際目標產生「誰攻擊誰」及「我方／盟軍目標正遭攻擊」報導。目標已在同 tick 摧毀並移出模擬陣列時，事件快照仍能精確報出被摧毀者，避免多個單位或建築聚集時由最近座標猜錯目標。舊版事件仍走座標相容路徑。
- 核警報與收到私訊的速報沿用既有事件／聊天通知入口。此變更尚未跑測試或 E2E，候選部署前仍須跟其餘計畫項目一併驗收。
- 未執行測試、E2E、build 或長局；這是由程式控制流定位的候選修正，尚未證明 GitHub Pages 的群島空軍與核能升級問題已解決。

## 2026-12-29 教學攻擊移動回歸前提補齊（候選未驗證）

- 六步教學的攻擊移動步驟要求三名步兵實際接受命令；既有模擬案例在訓練判定後只派一名士兵，與步驟完成條件不一致。
- 回歸案例現在建立三名步兵並對全隊下達攻擊移動，再要求教學 helper 判定完成。沒有降低產品教學門檻；未執行測試或 E2E，仍待候選統一驗證。

## 2026-12-29 核能時代分頁仍被命令面板短路（候選未驗證）

- 再檢查核能入口控制流時發現：雖然 `updateCommandContext()` 已保留「時代／研究／市場」分頁，`renderCommands()` 仍會在選取作戰單位、施工中建築、B-2 補彈、避難所或非生產建築時提前 return，導致玩家點了全局分頁卻只看到選取物件的提示或取消操作，核能升級卡沒有渲染。
- 已將這些選取專屬短路限制在建造／訓練等局部操作；玩家切到時代、研究或市場時照常渲染全隊操作。桌面 E2E 候選覆蓋選取拓荒者、非生產鍛造坊、作戰單位、施工中民居、避難所及補彈 B-2 後仍能看到核能升級卡；完整候選仍尚未執行。
- `git diff --check` 通過；未執行測試、E2E、build 或部署。公開 Pages 仍是 `04c99b194eae5d2b03459de8436f54bce19757c8`，該修正未上線，不能宣稱線上問題已解。

## 2026-12-29 群島空載軍運船改派過期接兵島（候選未驗證）

- 讀取 exact-SHA 四方群島長局的完整失敗快照，確認一艘無載員軍用運輸船仍指向已過期接兵島航點，另一艘滿載軍運船則仍在執行登陸航程。AI 已改選目前兵力最多的集結島，但空船路徑只要已有 `target` 就提前返回，沒有驗證航點是否仍指向目前的接兵島。
- 空載且沒有待登船單位的軍運船現在會比對既有島岸航點與當前集結島；不一致時清掉目標、航路、移動進度、重試鎖及脫困方向，重新前往集結島。已載員或有登船者的航程保持原任務，避免登船中改派。
- 新增群島 AI 回歸候選，要求舊接兵島航點被替換且舊重試鎖被清掉；有效接兵保留案例現讓船與待登船部隊位於同一來源島。舊 fixture 把步兵放在主城島、船卻設在另一島，測到的是過期登船指派釋放，並非有效登船時不應改派；兩種情境分開由各自案例驗證。尚未執行測試或四方長局；#508／群島勝利仍未驗證。

## 2026-12-29 #513 群島資源島前哨失敗診斷（候選未驗證）

- exact-SHA `52409509231` 的 #513 失敗只報「AI 應在資源島建前哨並使用運輸登陸」，沒有留下船隻是否到達、工人是否卸載、施工是否開始等狀態。靜態追查發現資源目標已選定島區，但舊建址用通用 `landSite`，可能把施工點投影到更近的另一座島；工作樹改用該目的島專用投影，對應修正此區域錯配假設，但尚無證據證明已修復失敗。
- 現在失敗訊息會記錄前哨座標／進度／施工工人、每名工人的島區與登船／採集／施工命令、運輸船目的島／航點／貨物／待登船者、每次 AI 前哨建造呼叫的島區／工人／餘額，以及正式建造檢查拒絕原因；同時保留首次前哨是否扣資源並派工。未執行案例或長局；此變更只補診斷，不把 #513 標記為已修。
- 再追卸載流程時發現，AI 送達目標島後，`unloadTransport()` 的乘客偏移與 fallback 仍用全圖投影，沒有保證每名工人落在 AI 選定島。現在 AI 卸載傳入目標島區，主落點、fallback 與逐名乘客候選都要求該區；玩家手動卸載仍可選任何島。新增指定島四名乘客卸載案例，測試與群島長局尚未執行，不能標記 #513 已修。
- 續查前哨生命週期時發現，擴張決策、目的島排序與卸載後建前哨判斷有數處只查建築仍在陣列，未排除 `hp<=0`。現已統一只把存活前哨視為據點；這可讓被摧毀的前哨重新進入擴張／重建判斷。尚未執行回歸或長局，不能據此宣稱 #513 已修。
- 再檢查建造進度後發現，存活但未完工的前哨也曾被視為「已拓展」，使 `aiNeedsIslandFoothold()` 停止保留建造資源，卸載後檢查也跳過續建派工。現在只有完工前哨算已建立；待續建區優先取得島上工人，兩條卸載路徑若該島尚無完工前哨也會再次呼叫 AI 建築派工。島嶼運輸／資源候選也排除已指派建築、登船、治療、避難或重傷恢復中的工人，避免運輸覆蓋正在施工的命令。未驗證重派工、資源預留與多島選擇，#513 仍未結案。
- 本輪續查一般前哨施工錨點時，補上「以指定島上可派工工人的位置追加前哨搜尋錨點，且沿用該島專用 land projection」；原先只以資源點／呼叫位置展開候選，可能需多次投影才能落到可施工領土半徑內。新增反向島端 origin 的精確案例，要求工地留在工人島、距施工者不超過 180 並實際指派建造。此為選址健壯性改善，不宣稱已證明是 `52409509231` 失敗的唯一根因；未跑測試或長局，#513 仍未結案。
- 續查跨島續建交接發現，已有遠島未完工前哨時，載工人船的目的仍可能受資源節點匹配結果支配；若目的島沒有符合乘員採集類型的可用節點，工人會被資源路徑送返或改送別島，前哨無法續建。現在載工人船在沒有剩餘登船預約時，先把航程改到存活的遠島未完工前哨，再走既有指定島卸載與派工；唯一運輸船的軍用預留分支也不再把這趟續建航程改回主城。新增目的島節點全移除且船上仍有工人的定向候選案例；未執行測試或長局，#513 仍未結案。
- 續查該改派分支時發現，它改變 `aiTransportDestinationRegion` 並清空 `ship.target`，卻保留上一趟資源航線的 A* route、movement progress、retry lock 與 coast escape heading。現在前哨改派會清除這四種過期導航狀態；既有無匹配資源節點案例補上四項殘留斷言。這是目的地切換狀態一致性修正，尚未執行測試或群島長局；#513 仍未結案。
- 回讀舊 exact-SHA #513 日誌確認，失敗只印「900 秒內沒有外島前哨」，看不到船的航行階段。現候選失敗摘要再列每艘船的 A* 目標／下一航點／進度／重試鎖／岸邊脫困方向，能區分船未到岸、過期導航卡住與工人未成功施工；這是診斷補強，不是修復證據。尚未執行測試或長局，#513 仍未結案。
- 續查未完工前哨重派時發現，原條件只比對 `aiTransportDestinationRegion`；欄位雖指向前哨所在島，`ship.target` 仍可能是另一座島，令船沿過期航點前進。現在同時核對可判定島區的目標座標，發現不符就清除整組導航狀態；定向案例覆蓋「目的欄位正確、航點島區錯誤」。此候選尚未執行測試／長局，#513 仍未結案。
- 再核對遠島卸載後的建造派工，發現 `aiBuildBuilding('outpost')` 只使用閒置工人；若已登陸工人全在採集，建址失敗後會被重新派去登船，讓前哨施工一直起不來。現在群島前哨也列為優先設施，可徵調同島採集者，最多三人施工；群島以外的 outpost 行為不變。此為對應現有派工缺口的候選修正，未執行定向案例或長局，#513 仍未結案。

## 2026-12-29 #479 標準 AI 海軍遭遇戰失敗診斷（候選未驗證）

- exact-SHA `52409509231` 的 #479 失敗顯示 800 秒內沒有海戰射擊，當時快照只列存活戰鬥艦且為空，無法區分 AI 提早獲勝、碼頭／運輸／船艦未生產或船隻已沉沒。現有候選已把標準 AI 海軍出擊門檻由三艘調為首艘戰鬥艦。
- 測例失敗輸出現在附時間、勝負、時代、HQ／碼頭進度與佇列，以及含運輸船和沉船的全體海軍位置／命令。未執行測例或海峽長局；門檻調整與實際遭遇仍待 exact-SHA 驗證。

## 2026-12-29 核能建築中度損傷美術（候選未驗證）

- 為補齊 V 系列「建築建造中與損壞狀態可辨識」及既有建物損傷美術覆蓋，新增核電廠與機甲工坊的匹配中度損傷 WebP。兩張皆以專案既有原圖為唯一視覺參考，加入能在小尺寸看出的裂痕、破窗與局部屋頂破損，並保留原建築輪廓。
- 兩張圖已加入 `BUILDING_DAMAGE_ART`、active asset URL／來源／SHA 清冊；只有第四時代建築生命值低於 58% 時切換，不覆蓋其他時代圖；載入期間保留完整原圖，素材到齊後不再疊加通用裂痕污漬。
- 目前只完成靜態素材檢視與程式接線；未執行測試、E2E、build 或 Pages 發布。仍需在統一 exact-SHA 驗收檢查 58% 切換、建造遮罩、兩種後期建築的縮放與透明邊緣。

## 2026-12-29 植樹場與農田外觀區隔（候選未驗證）

- V-08 確認植樹場玩法已存在，但建造卡和地圖都沿用農田圖集格。新增專屬透明 raster 插畫：圍欄內的樹苗行、林務小屋與木料，與農田穀物剪影分開；並在透明邊緣清除紅色溢色。
- 新圖已接入建造命令卡、選取面板和地圖施工／完工 sprite，並納入 `art-manifest.ts`、來源與 SHA provenance；未改木材產出或建造規則。
- 目前只完成靜態圖像檢視與接線，未執行測試、build 或 Pages 發布。統一驗收需檢查卡片與地圖的大小可讀性、建造遮罩和小尺寸透明邊緣。

## 2026-12-29 #477 前期偵察小隊被防守分派吃掉（候選未驗證）

- 對照失敗案例與目前 `aiTurn()` 發現，偵察候選原先排除所有已進入 `defenseTargets` 的陸軍；附近敵軍一出現，所有可用兵可能先被標記為守軍，令 200 秒小隊實際人數為 0。
- 現在從仍未鎖定特定敵人的步兵中按前線距離選最多 4 人，並在一般威脅守軍指派前套用偵察巡邏；其餘單位保留原防守目標。新增／既有 #477 案例要求核能開關兩種規則都派 3–4 人，300 秒前可觀察接戰且不提早攻主城。
- 未執行測試、長局、build 或部署。接下來需以 exact-SHA 驗證小隊數量、威脅來襲時防區餘兵、核能開關兩種流程及前 300 秒實際接敵。

## 2026-12-29 #477 正常開局偵察接觸驗收補強（候選未驗證）

- 原有小隊案例會預先生成 4 名步兵，能精準檢查 AI 派令與防守保留，但不能證明標準 AI 從一般開局能在 200 秒附近形成小隊。
- 新增正常開局模擬候選：不手動補兵，分別跑核能規則開／關，要求 200–230 秒之間曾有 3–5 名巡邏單位，並在 300 秒前有可觀察接敵；同時確認沒有提前進入主城總攻。
- 只補強驗收涵蓋，尚未執行測試或實機長局。若 exact-SHA 驗收不過，需根據實際兵力與接敵 tick 修 AI 生產／派令，不得刪除此自然開局門檻或以手動生成單位替代。

## 2026-12-29 戰況即時報導補上摧毀事件覆蓋（候選未驗證）

- H-08／先前玩家要求的即時戰況已能記錄受攻擊單位、核彈警報與收件人的私訊；戰鬥事件也攜帶攻擊者、目標 ID／陣營／類型，供戰報辨認目標。
- 既有瀏覽器案例只驗證受擊與核警報，未證明擊破事件能報出攻擊方和被摧毀建物。本輪新增 DEV 情境，透過模擬 `damage()` 真正摧毀敵方民居，再要求即時戰況顯示「我方步兵摧毀……民居」；不是直接塞入預期文案。
- 另有多人 E2E 候選覆蓋私訊只送達收件人、收件人看到即時通知且內容進入戰況紀錄。所有候選尚未執行，不能標成 H-08 已驗收；仍需確認多人同步、盟軍視野、訊息隱私與多事件節流。

## 2026-12-29 多人重複席位錯誤提供可操作處置（候選未驗證）

- Signal Worker、Node Authority 與 Cloudflare Authority 在席位憑證仍被舊連線占用時，現在回覆一致說明：席位可能由另一分頁／尚未結束的連線使用，玩家應切回原分頁，或等連線釋放後重試。duplicate 安全分類與拒絕第二個連線的行為保持不變。
- reconnect 單元案例與 Signal Worker 併發重連案例已更新為檢查可操作文案；尚未執行。這處理同瀏覽器多分頁共享 `localStorage` 席位憑證時的診斷，不代表跨網路 P2P／TURN 連線問題已修復。

## 2026-12-29 M-03 房主端加入嘗試可見性（候選；未驗證）

- Node signaling 與 Cloudflare Signal Worker 在房間存在時，向房主送出不含暱稱、clientId、seat token 或地點的「有人正在嘗試加入」訊息；加入因房間已滿、戰局鎖定／已開始、封鎖或席位衝突而失敗時，回報伺服器固定產生的原因。不存在的房號不會通知任何房主。
- 嘗試與失敗通知各自以每房間 2 秒節流，避免重複訊息互相壓掉並降低刷屏；房主仍需從正式 `peer-joined` 事件確認加入成功。
- 客戶端將通知放在大廳連線狀態列；成功／失敗均不公開加入者識別資料。Node 與 Worker 測試已加滿房失敗時房主收到原因的斷言，但未執行測試、build、E2E 或部署，仍是候選。


## 2026-12-29 M-05 大廳連線診斷置頂（候選；未驗證）

- `network-status` 原本位於多人面板底部；已移至 `lobby-stage` 下方，作為可換行、較高對比的狀態列，讓新建房、加入失敗與 M-03 房主通知留在操作區頂部。
- 連線成功時既有 `status()` 會以新房間狀態取代先前錯誤；TURN 提示仍附在連線狀態內容，不改憑證取得或連線拓樸。訊號逾時、無效席位憑證和 TURN 未設定會顯示可行動的中文，技術錯誤留在 `console.warn`；此項只改善大廳可見性，戰局中斷仍走既有 reconnect／network-quality UI。
- `tests/v2-e2e.mjs` 已加手機 viewport 版面斷言，檢查連線狀態列落在階段提示與房間操作按鈕之間；並用延後中的建房／加入流程確認操作開始即以等待狀態覆蓋舊錯誤。測例未執行。
- M-03 Node 與 Worker 測試目前也斷言一般加入嘗試不含訪客識別資料，並檢查滿房失敗原因送達房主；測例未執行。未跑 build、E2E 或部署；狹窄手機視窗與戰局中連線提示仍待 exact-SHA 統一驗收。


## 2026-12-29 M-07 P2P ICE 重試退避擴充（候選；未驗證）

- P2P ICE 重啟原為最多 2 次且每次等 15 秒；現在最多 5 次，使用 2／4／8／15／15 秒退避，狀態訊息顯示目前嘗試次數。協商例外也掛回同一個 peer timer，避免留下無法取消的額外 timeout；成功恢復仍由既有 recovery hook 清除重試計時器並歸零。
- 延長後最長會比舊邏輯多等待約 15 秒才交由 AI 接手，目標是給短暫與抖動網路更多恢復機會；此取捨仍要由跨網路驗收衡量。TURN 未配置時不會因此變成可用，relay-only 門檻也未降低。
- 更新重試耗盡診斷情境的測例初始次數至 5；未跑測試、E2E、build 或部署。


## 2026-12-29 M-06 房主接手 gate 靜態查核

- 主房每 900 ms 對指定後繼者送 checkpoint 與 tick／hash 位置；信令房主離線時只接受最近 2.5 秒內的 ready 與 position，且要求相同 round、epoch、hash、後繼席位，ready tick 落在 position ±40 內。接手候選還需通過 checkpoint 還原、狀態 hash、行動去重表、公開戰績同意與完整席位名單驗證。
- 目前沒有公開 Pages 房主關頁案例能指出失敗在封包延遲、快照不同步、驗證拒絕或新主重建連線；因此本輪不擅自放寬門檻。Node Signal 房主在已開戰時離線，現在會和 Cloudflare Worker 一樣明講沒有可用完整接手快照；Node 正常接手整合案例已覆蓋相同 checkpoint hash 的 position／ready 才提升 p1。受控診斷候選已補上，詳見下方 M-06 續記；仍未執行測試或故障注入，M-06 未驗收。

## 2026-12-29 M-06 受控接手診斷候選（未驗證）

- 僅在網址加 `?handoff-debug=1` 時，瀏覽器才記錄房主 checkpoint／position 送出、後繼者收到與拒絕階段、ready 送出、訊號服務 promotion 證據及 checkpoint 還原結果。診斷保留最多 256 筆，存在該瀏覽器分頁的 `sessionStorage`，並可從 DevTools 的 `window.__handoffDiagnostics` 讀取；不記房間碼、暱稱或席位 token。
- Node Signal 與 Cloudflare Signal Worker 的 `host-promoted` 訊息增列 position／ready tick、兩邊 state hash、訊息年齡及 ready 相對 position 的有號毫秒差；客戶端只把這些欄位當診斷資料，不用來放寬任何安全 gate。Node、Worker 與瀏覽器 network E2E 候選都加入欄位斷言，尚未執行。正常事件可核對 tick 差與 hash 是否一致，失敗事件會指出停在快照形狀、後繼者選擇、checkpoint 還原、去重表、同意資料或 promotion 驗證哪一層。
- 2026-12-29 續查 exact-SHA signaling timeout：Node Signal 已回覆 position／ready ACK，但 Cloudflare Signal Worker 只保存訊息、沒有回 ACK，導致兩個信令端的診斷與回歸契約不一致。現在 Worker 對已保存的兩類訊息都回傳 round／tick／epoch／hash，並在 Worker E2E 斷言回覆內容與保存值完全相同；尚未執行。
- 再查客戶端消費路徑時發現 ACK 型別雖已列入訊號聯合型別，`handleSignal()` 卻沒有處理，服務端回覆會被忽略。現在客戶端驗證 ACK 的 round／tick／epoch／hash 與 position successor 欄位，再透過 `onHandoffAck` 接到只在 `?handoff-debug=1` 記錄的 position／ready accepted 時間序列；network E2E 候選檢查兩種有效 ACK 被回報、無效 hash 被忽略。尚未執行。
- 尚未跑測試、故障注入、build 或部署；資料形狀與跨 Node／Worker 行為要在發布後統一驗證。M-06 仍未驗收，下一步用受控雙端案例取得實際時間序列，再依證據決定是否調整 gate。

## 2026-12-29 摧毀前哨退出遊戲服務（候選未驗證）

- 靜態盤點建物 `hp<=0` 到正式清除之間的短暫狀態時，發現殘骸仍會提供戰爭迷霧視野、建築領土與拓荒者資源交付點；AI 的主城／戰略建築選址也會把已摧毀建物當錨點。現在視野、領土、資源 depot 與 AI 建築錨點均只採用存活且完工的相關建物；殘骸仍保留既有回收與碰撞生命週期。
- 新增群島案例，要求已摧毀外島前哨不再揭露地圖、不接收資源，也不能授予該島建築領土。這是靜態找到的生命週期缺口修正，不宣稱已解 #513 全長局。
- 尚未執行測試、群島長局、build 或 Pages 發布；候選需在統一 exact-SHA 驗收確認並檢查殘骸回收流程沒有被牽動。

## 2026-12-29 Node Authority 重複操作去重（候選未驗證）

- 對照外部盲測提案階段 1-2（空 requestId 拒絕、重複操作去重）與現有三條權威路徑後，發現 P2P 房主與 Cloudflare Authority 已使用 `createActionDedup(500)`，Node Authority 的 `action` 分支仍會直接套用重送封包，且未拒絕空 requestId。這可能造成重複訓練／建造，也令三種部署路徑行為不一致。
- Node Authority 現以每房間 500 筆去重表處理 action：缺少／無效 requestId 與舊 round 會在套用前拒絕；同席位、同 round 重送會回傳第一次結果，不再次執行；成功與失敗結果都會記錄。`tests/authority-e2e.mjs` 加入相同訓練封包重送一次，以及移除 requestId 的封包注入案例，分別以資源只扣一次／不扣資源及注入確實發生作斷言。
- 尚未執行 E2E、測試、build 或部署；本項只是候選，需跟全計畫一併對 exact deployed SHA 驗收。外部文件要求「500 筆可持久化」不等於 Node Authority 已持久化，該路徑目前是實驗性記憶體服務；若要讓它承擔正式權威服務，再另定持久化和重啟恢復需求。

## 2026-12-29 P2P 先直連、失敗後才取 TURN 憑證（歷史候選；已被零付費政策取代，不可執行）

- 當時候選會在 ICE restart 時向 Worker 取短效 TURN 憑證；相關 browser mock、relay-only 分支與憑證重試邏輯均已撤銷，不得恢復或部署。現在 ICE restart 只走免費 STUN／直連，受限 NAT 可以失敗。
- 舊候選的 E2E／TURN-only 說明僅是歷史記錄，不再是目前測試預期或發布門檻；目前設定 helper 拒絕 TURN URL 與 relay policy，Worker 相容端點固定回 503。

## 2026-12-29 P2P TURN 暫時失敗後退避重試（歷史候選；已被零付費政策取代，不可執行）

- 靜態追查目前候選時發現，TURN 端點第一次回 503 後，`turnCredentialsAttempted` 會永久阻止同一房間再次取憑證。若 Worker 短暫故障後恢復，後續 ICE restart 仍只用 STUN，直到房間重建。
- 現改為失敗後按 5 秒起步、指數增加、上限 120 秒的退避節奏重試；併發 peer 仍共用同一請求，成功取得 TURN 後清除失敗次數。直連與 STUN fallback 照常運作，明確 relay-only 仍在憑證不可用時拒絕建房／加入。
- `tests/v2-network-e2e.mjs` 新增 Worker 第一次回 503、後續回成功短效憑證的離線情境，確認同一房間可重新取得憑證並加入 RTC 設定；未執行該案例、完整 E2E、build 或線上 TURN 實測。

## 2026-12-29 私訊戰報只顯示通知（候選未驗證）

- 對照外部 H-08 與使用者要求後發現，即時戰報雖有私訊通知，卻把私訊前 72 字也寫進戰報列表。現改成只記「收到某玩家的私訊」；內容仍只在收件人的聊天室與本機通知顯示。
- `tests/v2-network-e2e.mjs` 將既有私訊案例改為驗證戰報有通知、沒有私訊正文；未執行 E2E 或部署。

## 2026-12-29 exact-SHA #546 研究與時代升級併行失敗定位（候選未驗證）

- 回讀 run `52409509231` 的失敗堆疊後確認，#546 不是存檔 round-trip 失敗；第一個失敗斷言是研究 `logistics` 已進行時 `game.advance()` 回傳 `false`，而規格要求研究與時代升級使用獨立佇列。
- 目前工作樹的 `advanceFailureReason()` 已不再以研究佇列作升級阻擋，`tests/v2.test.mjs` 也要求研究／升級同時排入並在 checkpoint 還原後各自保留進度。這與該舊 SHA 失敗相對應，但候選仍需統一驗收，未宣稱 #546 已通過。

## 2026-12-29 #508 釋放待登船部隊時清除舊導航（候選未驗證）

- 延續 #508 快照中「運輸船已離岸，但仍有陸軍保留該船登船指派」的狀態，靜態檢查發現解除預約時只清了 `boardTargetId` 與可見目標，沒有清除陸軍追向舊船位置的 A* 航線、進度、retry lock 及岸邊脫困方向。
- 船已離開接兵島時，現在一併刪除這四項單位移動狀態；新增定向候選斷言確保三名滯留部隊釋放後不再帶著舊導航狀態。沒有執行測試或群島長局，#508 仍未驗收。

## 2026-12-29 #508 空船離岸也釋放滯留登船預約（候選未驗證）

- 續查同一生命週期時發現，前述解除邏輯只在船上已有乘客時執行；空船離岸但仍有 pending boarders 會繞過清理，讓部隊繼續追蹤不可能登上的舊船。
- 現在只要尚有待登船部隊就判斷其是否仍與船在同一接兵島岸；只有「已有乘客且船仍在接兵岸」需要等候，其餘離岸狀態都會解除登船指派並清除單位舊目標、A* 路線、進度、重試鎖與岸邊脫困方向。一般逐 tick 登船檢查遇到船過遠、滿艙、失船或錯島，也會同步清掉部隊的舊導航；候選案例分別覆蓋空船離岸、錯島、失船、滿艙與離岸過遠。空船同時會放棄舊攻擊島目標和自己的舊導航，轉回接兵流程。
- 未執行測試、群島長局、build 或部署；#508 仍未驗收。

## 2026-12-29 #508 到期重試座標與當前中繼航點不同（候選未驗證）

- exact-SHA `52409509231` 的群島四方失敗快照中，軍運目的島仍為 team 3，但船的目前目標是地圖中央中繼點，保存的到期 retry goal 卻是另一座標。既有換岸恢復只在 retry goal 與 `ship.target` 相同時觸發，可能漏掉「同一戰略目的島、上一段航路已失敗、當前航點已更新」的情況。
- 現在只要軍運船的重試已到期且戰略目的島沒有改變，就讓它清除舊航點並輪試目標島另一個安全岸段；原有不同目的島改派流程仍照常清除舊導航狀態。新增 retry goal 與目前航點不同的定向回歸案例。
- 這是依舊 SHA 快照定位的候選修正；未執行測試、群島長局、build 或部署，不能宣稱 #508 已解。

## 2026-12-29 exact-SHA 失敗對照續查

- 從驗收 run `52409509231` 的原始錯誤堆疊確認：#241 失敗是文案斷言仍要求「逐級完成前三次」而當時實際文案只說逐級升至新能源時代；目前候選測例已改驗玩家可行動文案。#521 是 `ERA_TIME` 漏匯入、#530 是教學攻擊移動只派一名步兵，候選分別已補匯入與三人前提；#546 的研究／升級併行阻擋也已在候選修正。
- #575／#586 的舊 SHA 斷言把抽出的牆體連接 helper 當成仍位於 `sim.ts`；目前候選測例改讀 `fortification.ts` 並鎖住實際共用 helper 與 render 接線。這些皆為工作樹候選對應舊 SHA 失敗，不代表新 SHA 測試通過；此輪未執行測試、build、E2E 或部署。

2026-12-29 B-2 指令輸入再修正：一般模式右鍵固定為飛行航點；按「核打擊」後桌面左鍵指定爆心，右鍵仍維持飛行航點，手機以按鈕後點地面指定爆心。這讓移動與戰略核攻擊使用不同滑鼠鍵，減少誤投；Esc／按鈕可取消，地圖瞄準標記與操作提示同步說明。靜態覆核另發現核打擊按鈕的 title 還留著舊右鍵說明，現已改為左鍵瞄準／右鍵航點，並加入桌面 E2E 文案斷言。群島背岸測例幾何再收斂：焦土中心移到島中心以北 500，半徑 630；舊北半圈與兩側航段需被禁區封住，南側仍留有安全空間。當時曾將斷言放寬成只需越過島中心；後續對照 exact-SHA #499 失敗座標，已恢復島中心以南 100 單位門檻，見本節 #499 記錄。候選程式、README、測例與計畫已更新，尚未執行或發布。


2026-12-29 固定翼位移根因候選：`move()` 預設 `gap+1` 抵達容差套用到每 tick 更新的盤旋航點，可能在航點附近停一 tick。新增 `continuousFlight` 參數供固定翼交戰、守點、無機場待命與核撤離盤旋略過抵達短路；若 B-2 已在爆心射程內、起始航點沒有帶來位移，核倒數成立後同 tick 立即呼叫撤離航路；若該 tick 已向爆心前進則不再多走一次，避免雙倍位移。既有逐 tick 案例擴至 B-2。未跑測試，需 exact-SHA 逐 tick 驗證。


2026-12-29 標準 AI 偵察接觸候選：exact-SHA #483 的 300 秒無接觸堆疊，顯示舊比例式 patrol anchor（即使推近至 0.78）仍未保證進入敵方活動半徑。現依敵主城距離把巡邏線放在主城外約 `max(180, HQ 半徑 + 120)`，並保留小隊規模與 720 秒總攻門檻；既有兩種核能房規的 300 秒接觸案例可驗此行為。未執行。

2026-12-29 美術載入根因候選：`main.ts` 開局呼叫 `renderer.loadArt(retry,false,false)`，刻意延後地形時代圖集請求；但該路徑原本也跳過 `terrainEraAtlas.onload` 註冊。之後背景批次雖載入 `nanhai-terrain-era-atlas-v1.webp`，四張地表切片不會建立，時代地表轉換一直退回基本地表。現在回呼獨立於請求時機註冊，並處理瀏覽器快取下已完成的圖像；一般時代的美術載入時機不變。`git diff --check` 通過；未執行測試、build 或發布，須在統一 exact-SHA 驗收確認時代地表切片和轉換呈現。

2026-12-29 背景素材再減載：礦坑、石礦、防空洞、教堂、風力發電站、植樹場、遺跡、牆與門已有可見時才呼叫 `startLazyArt()` 的渲染路徑，原本仍被 `prepareBackgroundWorldArtImages()` 無條件加入每局背景批次。現移除這 9 個重複預載入口，首次實際出現時仍由原 lazy path 載入；尚未執行素材測試或瀏覽器網路觀察，須確認背景 batch 不再請求未出現的專用建築圖。

2026-12-29 固定翼待命盤旋補漏：逐分支覆核發現攻擊盤旋已傳入 `continuousFlight=true`，但守點盤旋與一般待命盤旋仍走預設到達死區，每 tick 新航點恰好靠近時仍可能停頓。兩處現改用連續飛行移動；偵察機／截擊機／B-2 待命盤旋案例增加逐 tick 零位移斷言，另加偵察機在射程內攻擊不停止的定向案例。未跑測試，須於 exact-SHA 驗收確認盤旋半徑、移動、交火及整補未退化。

2026-12-29 固定翼射程與盤旋半徑矛盾：偵察機（攻擊盤旋下限 207、武器射程 180）、轟炸機（241／220）可能離開射程後切回普通目標追逐，抵達 deadband 時產生停頓。現讓固定翼在接近射程前就進入持續攻擊航線；航線中心依固定 unit id 在目標旁偏移，飛機穩定盤旋期間會反覆掠過武器射程，只有 tick 結束時仍在射程內才開火。核電廠拆除的安全盤旋半徑保留，不採用偏移。定向測例要求偵察機多次進入射程且射程內零停頓；尚未執行，須 exact-SHA 驗證命中率、航線可讀性、目標移動與核電廠安全。

2026-12-29 地形時代圖集改為首次使用載入：`nanhai-terrain-era-atlas-v1.webp` 原在所有戰局的 `CORE_GAME_ART_URLS` 及世界背景批次內，即使沒有進入後續時代也下載。現在從共用批次排除；Renderer 首次實際繪製 era>0 地表時才呼叫 lazy loader，原有 onload 切片回呼與 fallback 地表保留。素材清冊候選新增「不得列入一般背景」斷言；未執行測試或網路面板驗收，須確認第一時代局不請求該圖、升級後可載入並切換地表。

2026-12-29 B-2 小地圖瞄準邊界：核打擊模式下，桌面小地圖左鍵原把螢幕座標直接換成主地圖座標，可能把游標位置錯當爆心；手機則先被小地圖平移分支攔截，沒有提交落點或提示。現在桌面／手機在小地圖點擊時都保留核打擊瞄準、不提交落點也不平移鏡頭，提示玩家到主戰場點落點；主地圖點擊仍提交核攻擊。E2E 候選新增 1280×800 桌面及 390×844 手機小地圖案例，確認不會提交錯誤核打擊。未執行 E2E、build 或發布。

2026-12-29 B-2 多人指令 pending 回饋：訪客端的「起飛」與「核打擊」之前把 `act()` 的非同步送出當成同步成功，會先顯示「已起飛／已下達」再等待房主結果。現在多人路徑交由共用 action pending／accepted／rejected 回饋，只有離線單機在模擬命令實際成功後才顯示已起飛或核打擊航線已下達；核打擊命令確認後才播放移動回饋。靜態續查發現 `feedbackAtDestination()` 原先仍在房主 ACK 前顯示標記並播命令音效，現改到 accepted callback 內；單機也只在 `game.command()` 成功後顯示／播放。尚未執行 P2P E2E，需驗證成功、拒絕、逾時三種狀態文案。

2026-12-29 P2P 房主快照發送失敗提示：房主每 150 ms 對訪客送 checkpoint；訪客暫時無法收包時，原路徑會留下舊 checkpoint 並重試，但遊戲內沒有明確告知同步滯後。現在各席分別 5 秒節流，短時間多席失敗會合併成一則具名提示；恢復成功會撤掉尚未顯示的過期提示，但保留該席節流窗，避免收發抖動洗版。下一個週期仍以未更新的 checkpoint 為基準重試；成功送達才更新每席快照基準。八席 P2P E2E 候選現會攔下兩席 delta 發送並要求同一提示列出兩名訪客，然後復原正常 transport；尚未執行，需確認多席通知完整、恢復連線後 delta/full resync 收斂且提示不洗版。

2026-12-29 P2P 私訊可見範圍修正（候選、未驗證）：訪客對訪客私訊原會顯示在房主聊天室；房主發出的私訊也原本廣播到所有訪客，再由非收件端丟棄。現在房主只在自己是收件者／群聊時顯示收到內容，房主發私訊只傳給指定席位；訪客私訊仍只由房主轉送到指定席位，ACK／送達狀態維持按收件席計算。多人 E2E 候選覆蓋訪客私訊不出現在房主與其他訪客，以及房主私訊只送達指定訪客，尚未執行。P2P 房主仍會收到訪客私訊的明文 relay 封包且目前沒有端對端加密，因此此修正限制遊戲 UI 顯示與非收件訪客投遞，不能宣稱能防止房主檢視封包；若需該保護，仍需可信身分綁定的金鑰交換／加密協定。

2026-12-29 #483 標準 AI 300 秒接敵診斷補強：現有候選已在 200 秒附近派 3–4 人小隊並依敵主城距離設定前線巡邏點，但若新 exact-SHA 仍未接敵，原失敗訊息只輸出 `firstContact=null`。現在失敗時附當下所有存活 AI 陸軍的座標、巡邏起終點、目標 ID／位置、攻擊移動與運輸狀態，可直接區分沒有成隊、未抵達前線或抵達後未取得敵人目標。未執行測試或長局，未放寬 300 秒門檻。

2026-12-30 #483 巡邏幾何矛盾修正（候選、未驗證）：靜態核對發現偵察中心距敵主城 180 單位、端點偏移 42 單位，會進入既有 250 單位主城防區外門檻。現在 standoff 改為 320，讓巡邏端點預期落在 250–380 單位之間：不貼城，仍在主城 380 單位視野內；派令案例增加兩個界線同時成立的斷言。未執行測試，300 秒接敵長局仍未驗證。

2026-12-29 #440 B-2 生產 gate 證據再補強：長局測例原記錄完整完成機場、核彈、成本與人口的歷史最高值，以及最初基本就緒 tick；若零次 `train('b2')`，仍缺少同一 tick 的 B-2 數量、是否有巨神兵待完成、佇列狀態與核能資源預留。現在記錄所有核能核心前置同時成立的 tick 數、首／末次門檻快照、B-2 數量、巨神兵支線狀態、`trainFailureReason()`、wallet 與 `aiNuclearGoalReserve()`。未改 AI gate 或長局條件；未執行測試／build。

2026-12-29 P2P 私訊 delivery bookkeeping 有界化（候選、未驗證）：訪客對訪客私訊不再產生房主聊天室列後，完成的 host relay delivery 之前不會被聊天列淘汰。現在完成投遞會移出待送達 map，保留最多 500 筆輕量完成回執，讓相同來源重試能回傳原 ACK 而不重送；新 pending delivery 也以 500 筆硬上限淘汰最舊項目，避免離線收件者令房間記憶體無界增加。重複 messageId 需符合原來源、席位、內容與收件人，否則拒絕。聊天室 reset 會清除兩種紀錄。network E2E 候選重送同一私訊 ID，要求原 ACK 保留、收件者只顯示一列；尚未執行 E2E／負載驗證。

2026-12-30 v10 協定拒絕生命週期補強：舊版／錯版連線的 `reject-peer` 必須是暫時拒絕，不能像「踢出」一樣封鎖同一訪客或消耗房間席位。Node signaling 測例與 Cloudflare Signal Worker E2E 候選現在都驗證：錯版訪客收到原因、房主收到離席，該訪客修正版本後可用同一 clientId 重新加入並取得 p1。測例尚未執行；房主實際握手、重連及錯版 snapshot 行為仍待候選發布後統一驗收。
2026-12-30 v10 相容拒絕的斷線備援：若 WebSocket signaling 在拒絕當刻已斷線，單靠 `reject-peer` 無法通知訪客；現在房主亦在既有 P2P DataChannel 傳 `protocol-rejected`，訪客即時顯示原因並停止舊連線，signaling route 則在可用時同步釋放席位。兩路通知避免只解除快照重送卻讓訪客卡在等待狀態；來源契約已補，尚未 E2E 驗證斷開 signaling、保留 DataChannel 的情境。
2026-12-30 v10 拒絕備援測例補齊：`tests/v2-network-e2e.mjs` 加入 closed-signaling／live-peer 情境，驗證相容拒絕仍透過 DataChannel 送出指定原因與 peerId；Node signaling 與 Cloudflare Worker 的重新加入案例保留。此瀏覽器案例仍未執行，P2P 斷線競態與席位回收尚未驗收。

## 2026-12-30 核爆航線、迷霧與變種單位專項（新需求；候選未驗證）

### 目標與順序

- 先完成 B-2 投彈航線和全席核爆演出的可讀性，再修焦土／迷霧呈現與通行規則，最後才加入變種單位。變種是新增作戰單位與 AI 行為，排在階段 0–2 的連線、新手和節奏門檻之後；在此前不得藉此擴增兵種。
- 這六項同時涵蓋模擬、Renderer、戰爭迷霧、多人 checkpoint／replay、AI 尋路與平衡，須沿用權威模擬結果，不能只做本機特效或畫面遮罩。

### N-1 B-2 必須飛越目標再投彈（P1）

- B-2 接受核打擊指令後，建立可行的進場航線；飛機必須由爆心一側持續飛越到另一側，進入爆心後方的釋放窗口才可投彈。炸彈落點仍須是玩家指定爆心（依既有落彈／延遲規則處理），不能把「接近爆心」「抵達一般航點」或越線前的射程判定當成投彈條件。遭攔截、被改令、返航或取消任務時不得誤觸發。
- 航程／續航需與投彈航線一起判定。靜態追查確認一般固定翼的「續航將盡即返航」分支先於 B-2 進場分支執行；若任務途中觸及返航預留門檻，核打擊航線會被返航流程截走。候選現於接令時估算目前位置至進場點、投放線、轉向餘裕和後續 10 秒核警報所需飛行時間；返航／整補中的 B-2 或已不足以完成投放線的機體會拒絕，飛行中若續航下降至無法完成飛越，也會取消任務並返航。核打擊倒數開始後沿用既有撤離返航流程。估算與真實固定翼航跡仍待逐 tick 驗收；目前尚未證明這是公開 SHA 上失敗的唯一根因。
- AI 已指派的敵方建築目標需在一般返航檢查前提升為核打擊任務，套用相同的動態越點續航門檻；不能只修玩家專用指令而留下 AI B-2 被返航流程搶先接管的路徑。
- 目標點靠近地圖邊界、已有焦土、航線受阻或航機正處盤旋時，要選擇合法掠過方向；若沒有可行進場，明確拒絕並保留飛機，不可在原地投彈。
- 完成定義：逐 tick 案例證明飛機先穿過爆心平面、進入後方釋放窗口、再生成唯一炸彈；爆炸落點在指定座標容差內。從不同方位、爆心起始位置、改令、攔截與地圖邊界均不會提前或重複投彈。checkpoint／replay 還原後，進場階段和單次投彈結果一致。

### N-2 攻擊方在迷霧下仍看完整核爆（P1）

- 爆心局部的核爆演出應對投彈方及其盟軍持續可見至演出結束，即使爆點位於未探索或已被戰爭迷霧覆蓋區，也不因 B-2 飛離而中止。用短期核爆事件視覺授權／爆點事件呈現，不揭露該區存活單位、未受損建物或核爆結束後的地形視野；授權只涵蓋演出圖層，不能點選、下令或取得小地圖情報。
- 其他玩家依原有視野規則看到核爆；全席的大地震動只回饋衝擊，不帶出爆點座標、敵軍位置或迷霧內狀態。演出結束即撤銷暫時可見授權。
- 完成定義：爆點在已探索迷霧和未探索區時，投彈方與盟軍完整看到爆炸直到結束，之後迷霧恢復；非攻擊方不能因震動畫面、事件封包、UI 或 replay 得到額外戰術資訊。

### N-3 核爆演出延長並讓所有玩家感到地震（P1）

- 核爆視覺需持續足以呈現閃光、衝擊、火球、雲柱和餘燼的完整時間軸；避免因 B-2 離場、遠端爆點、終局停模擬或頁面切鏡令演出被跳過或凍結。連鎖爆炸各自完整播放，結算不得早於最後一波演出結束。
- 每個玩家的戰場鏡頭都收到全域震感，與鏡頭距離和目前視野無關；振幅有上限、重疊爆炸不無限疊加，支援減少動態效果並提供不依賴動畫的 HUD／邊框提示。震動不平移模擬單位、不影響操作座標或戰術資訊。
- 完成定義：至少 8 秒的全席震感、核爆演出至少 12 秒或經演出評審確認的完整時間軸；低幀率、終局、同時多爆及連鎖爆炸下均能播完。桌機與手機的減少動態設定均可理解核爆已發生。

### N-4 焦土內被摧毀建物立即清除迷霧記憶（P1）

- 建築被核爆摧毀後，不論觀察者當下是否看見爆點，都不得繼續以戰爭迷霧的舊記憶顯示該建築；爆心涵蓋範圍內已被摧毀的建築要從所有玩家的現況與霧中記憶移除。採用可驗證的建物 ID 清除／摧毀結果，不可藉此揭露區內未受損建物、單位、資源或完整爆炸範圍情報。
- 完成定義：攻擊方、盟軍和敵方在視野內／外都不再顯示已摧毀建築的迷霧殘影；其他未摧毀且未被看見的建築及單位仍保持隱藏；checkpoint、replay 和重連後一致。

### N-5 焦土阻擋一般地面部隊，飛行單位與巨神兵例外（P1）

- 一般陸軍不得進入核爆焦土；正常移動、攻擊移動、追擊、AI 尋路、運輸船卸載與建造落點均套用同一權威規則。飛行單位可越過，巨神兵明確保留通行例外。若單位因核爆／焦土擴張、碰撞、舊存檔或其他非玩家可預期狀況已在區內，仍需有明確的受困脫出規則，不能永久卡死；此規則不能成為穿越焦土的常規捷徑。
- 完成定義：玩家命令、AI、路徑重算、卸載與 checkpoint 還原都不能讓一般陸軍穿入；飛機和巨神兵可通過；重疊焦土內的單位可找到合法出口，邊界微步不會反覆卡住。

### N-6 被焦土污染的地面部隊變種（P3；階段 0–2／玩法／平衡 gate）

- 一般地面單位只有在非預期地實際進入可存活核災帶時才變種；例如核災範圍擴張到單位腳下、碰撞／舊 checkpoint／路徑競態造成實際越界。一般玩家命令及 AI 尋路仍由 N-5 擋下，不能用被拒絕的命令或只在邊界徘徊觸發變種。第一次權威模擬 tick 確認單位中心進入可存活核災帶，即立即轉化，不設可穿越後不受影響的污染寬限；致死區傷害優先，已死亡單位不變種。飛行單位與巨神兵免疫。
- 變種後永久解除原玩家控制與隊伍歸屬，視為獨立敵對陣營；對所有玩家／陣營的可達單位與建築皆可敵對並主動攻擊，不保留原主免疫或盟友例外。須有清楚外觀、攻擊／受擊狀態、目標選擇和可預測的消滅／終止條件。限制重疊焦土與密集部隊造成的生成量，納入效能及平衡評估。
- 轉化、歸屬解除、怪物狀態、目標與傷害事件須由權威模擬同步，納入快照、去重、重連、replay 和勝負判定；不得由各客戶端自行推導不同變種結果。
- 完成定義：敵我地面單位第一次被權威模擬確認實際進入可存活核災帶時，於同一 tick 轉化一次；正常玩家命令與 AI 路徑仍不能把它們送進區內，僅遭阻擋者不轉化；致死區先死亡，飛機／巨神兵不轉化。轉化後不接受舊玩家控制、不分敵我主動攻擊所有陣營；多人各端、重連、checkpoint 和 replay 結果一致，密集或重疊焦土不造成重複轉化及 tick 失控。變種單位的攻擊／生存數值先經多種子平衡矩陣再定稿。

### 依賴與驗收門

- 先 N-1 與 N-3，接著 N-2／N-4，再 N-5，最後在階段 0–2 完成並通過 AI／平衡測量後做 N-6。N-2、N-4 共用核爆事件與迷霧資訊邊界設計；N-5 必須先於 N-6，避免以變種規則掩蓋尋路穿越 bug。
- 驗收需加入單人逐 tick、雙端／多人迷霧資訊邊界、遠端爆點、重疊焦土、AI 尋路、飛行與巨神兵例外、checkpoint／replay 及減少動態效果案例。每個門檻在同一部署 SHA 上驗證，未跑的案例維持候選，不得標成完成。

2026-12-30 核爆需求規格補充：明確規定 B-2 必須穿過爆心並進入後方釋放窗口才生成炸彈，炸彈仍落在指定爆心；攻方／盟軍的迷霧例外僅播放核爆圖層，不給區域操作或情報；核爆摧毀的建築須從所有玩家霧中記憶移除，但不能順帶揭露其他目標。另將一般部隊禁入焦土與意外暴露變種拆成兩個規則：常規命令／AI 尋路不能進入；若非預期狀況令地面單位實際進入可存活核災帶，第一次權威 tick 立即變種，只有遭阻擋或擦過邊界者不變種；致死區先殺死單位。變種脫離原控制後成為對所有陣營皆敵對的獨立怪物。此規格只釐清 N-6 觸發，不代表解除階段 0–2 gate 或已有實作／驗收證據。

2026-12-30 N-4 迷霧殘影再補漏（候選、未驗證）：核爆摧毀建築時，分席快照用不含座標的 building ID tombstone 清除記憶；但一般建築死亡動畫另由 renderer 的上一幀可見狀態追蹤，仍可能在 tombstone 到達後短暫把已核毀建築位置畫回迷霧。現使核爆 tombstone 同時清除既有死亡動畫，並阻止該 ID 新增一般死亡動畫；常規可見區域的戰鬥摧毀動畫保留。未執行測試或多人迷霧案例，仍需 exact-SHA 驗證敵方視野內外、重連與普通摧毀動畫。

2026-12-30 N-4 Renderer 回歸案例補強（候選、未驗證）：原案例驗證了 tombstone 快照與清除 helper，但沒有真的走過 Renderer 的「看見建物→離開視野→收到核毀 tombstone」生命週期。`tests/v2-e2e.mjs` 現以實際 Renderer 記憶 Map 驗證建築先被記住、離開視野後仍保留、tombstone 到達後記憶消失且預存死亡動畫被清除；同一核衝擊區內另保留一棟仍存活建築的迷霧記憶，避免過度清除。未執行 E2E，還需同 exact SHA 驗證一般摧毀動畫與多席資訊邊界不回歸。

2026-12-30 N-2 Renderer 觀測窗 E2E 草稿（候選、未驗證）：現以實際 Renderer 建立視野外、鏡頭外的大型核爆，分別檢查攻方觀測窗出現、無關敵席不收到觀測窗、轟炸機離開後演出仍播放至 12 秒生命週期結束並關閉。此案例驗證本機視覺生命週期，不替代八席分席快照資訊邊界、畫面品質及手機畫面驗收；未執行 E2E。

2026-12-30 核災六項需求整合：本次再次確認 N-1 至 N-6 均留在唯一改善主線，不另開平行計畫。N-1 明定炸彈只在 B-2 飛越爆心後方釋放窗口時生成；N-2 讓投彈方／盟友在飛機離場、爆點被霧遮住或主鏡頭遠離時仍看到完整核爆特效，視覺授權不提供地圖情報；N-3 對所有玩家提供與位置無關、同起點且持續至少 8 秒的主震／餘震，核爆演出至少 12 秒；N-4 以不含爆心座標的建築摧毀 ID 清除所有席位的霧中殘影；N-5 禁止一般地面部隊進入焦土，飛行單位與巨神兵通行，並為已在區內者提供脫出路徑；N-6 僅在地面部隊實際進入可存活變異帶後觸發，變異者解除玩家控制且無視原隊友／盟友關係攻擊最近存活單位。N-6 維持 P3、階段 0–2 完成後才實作；六項均未因本次計畫更新而升級為已驗收。

2026-12-30 Pages artifact build 靜態阻擋修正：首次 `npm run build` 找到 chat 收件席位 `Team` 型別、`network.onPacket` 的 `unknown` guard 順序與固定翼目標聯集半徑三項 TS 錯誤，已修正；建置另揭露 portrait HUD selector 寫成 `.#top-hud`，已改成有效 `#top-hud`。第二次 production build 通過（145 modules），CSS parser warning 已消失；仍有既存 733.79 kB JS chunk warning，屬後續 P2 bundle 分割／載入工作。這是 Pages artifact 前置，不是測試或統一驗收；尚未提交、部署或驗證 UI／玩法。

2026-12-30 N-1 B-2 續航判定一致性候選：失敗基線中多個 B-2 案例停在「倒數未啟動／任務取消」。靜態追查發現下令時以「飛至進場點、完成爆心飛越及轉向餘裕」檢查剩餘續航；開始模擬後卻以「到爆心距離 + 固定 1100」作另一個返航門檻，兩者對同一航線估算不一致，可能造成指令先接受、下一 tick 又被取消。現將運行中門檻改為按同一 ingress／pass 航線計算，飛越階段則沿用至釋放窗口的距離；保留續航不足時返航與爆心飛越後才投彈規則。未執行測試、build 或發布，需在 exact-SHA 逐 tick 驗證不同方位、邊界、改令、攔截與返航情境。

2026-12-30 N-1 航線計算共用化：再核對接令預檢、每 tick 續航保護與正式進場建點時，三處各自重複了同一 pass-distance 幾何。現抽成共用 `b2IngressRoute()` 回傳 pass、進場點及越點距離，三處共用同一幾何結果，避免後續其中一支改動造成「接受後被取消」或預估航線與實際航線不同。仍未執行測試、build、發布或 exact-SHA 驗收。
2026-12-30 N-1 既定進場側狀態分流（候選、未驗證）：近爆心接令的進場候選需區分兩種飛機狀態：已在投放方向後方且航向對準者可直接續飛；尚需重新定位者則必須到達進場轉向範圍，不能只用爆心後方 24 單位門檻過早切換。現有候選增加這兩條判定，並新增「爆心後方 160 單位且已對準」的單步回歸案例，要求直接進入 pass、繼續朝爆心飛且保留指定爆心。案例未執行；正上方、多方位、地圖邊界與攔截情境仍須一併 exact-SHA 驗收。
2026-12-30 #28 固定翼攻擊量測門檻維持（候選、未驗證）：exact-SHA 輸出顯示偵察機在 10 秒觀察窗有 72 tick 位於射程內，低於原訂 100 tick；逐 tick 停頓數當時為 0。先前曾把要求降到 60 tick，這會放寬原本「多次飛入射程開火」的完成標準，現已撤回並恢復 100 tick。產品候選把一般攻擊盤旋半徑下限改為物理最小轉彎半徑，目標是使飛行軌跡能保持在武器射程內；未執行測試，仍須由新 SHA 證明 100 tick 與 0 停頓同時成立。
2026-12-30 #520 群島卸載後 HQ 派令案例隔離與診斷（候選、未驗證）：原始失敗只證明卸載後再次呼叫 AI 時沒有單位繼續鎖定指定 HQ；但測例保留目的島敵軍與其他建物，AI 可依正常優先規則轉打當地威脅／設施。現在該案例只保留目的島存活 HQ 作為本地戰略目標，並移除目的島守軍，再檢查真實卸載和下一回合 HQ 派令；不改 AI 優先策略。若仍失敗，錯誤快照會列出出擊門檻、所有存活 HQ 的島區，以及每名登陸單位的島區、行為、守點／治療任務、返船狀態與目標，可定位是島區判定、AI 出擊 gate 或單位任務攔截。未執行測試，仍須 exact-SHA 確認，其他群島登陸／運輸長局失敗保持未解。
2026-12-30 #90／#91 B-2 未引爆診斷補強（未執行）：基準倒數案例 #89 已通過，但無機場近距離與落點貼機場案例只輸出泛化的「未引爆」，沒有 B-2 最後位置、航向、核任務階段、續航與返航狀態。現在兩例失敗訊息附上模擬末態，下一次 exact-SHA 可區分進場未越點、續航提前取消與倒數／撤離卡住；沒有改核爆或撤離行為，也沒有執行測試。
2026-12-30 #90／#91 近爆心航線假設覆核（未驗證）：曾把反向進場擴到 1.5 個 B-2 轉彎半徑，但靜態幾何覆核顯示這會讓已朝爆心前進的飛機也先繞到後方，撤回擴張；正式選向仍只在已進入爆心釋放走廊時把 ingress 放到機頭前方。另 #435／#436 截擊失敗原本沒留下下令是否接受、B-2 末態或事件序列；候選測例現附 command accepted、座標／航向、任務階段、續航與事件快照。未執行測試；新 exact-SHA 若仍失敗，依末態判定是接令拒絕、飛越未完成、先被擊落或警報未送達，再修實際根因。
2026-12-30 核警報／攔截測例時間窗校正（候選、未驗證）：B-2 現須完成 ingress 和實際飛越才啟動十秒警報；#435–#448 多個截擊案例原先固定只等 7 秒，無法代表全圖航線抵達爆心所需時間。現在共用等待器最多等 30 秒，直到實際 `nuclearCountdown` 啟動再量十秒攔截；#435 的人工截擊機也改為警報後才接令，避免在警報開始前先擊落轟炸機。未改 10 秒攔截門檻，未執行測試；需 exact-SHA 確認警報必須由真實飛越觸發、被攔截時目標仍存活且爆點落在墜機處。
2026-12-30 #95 第二次核打擊前提分段（未執行）：公開失敗只指出全程出現一枚核爆，案例未單獨證明 B-2 撐過第一次爆炸、完成補彈或第二道命令被接受。現把「第一次爆炸後存活並補彈」、「明確二次命令接受」和「第二次倒數／爆炸」分開斷言，失敗附 B-2 HP、位置、返航／整補、續航、核彈庫存與任務目標。這是根因診斷與必要前提拆分，未改模擬規則、未跑測試；下一次 exact-SHA 再依首個失敗階段修產品。
2026-12-30 #115 多次返航拆除覆蓋校正（候選、未驗證）：原始失敗中核電廠最終已拆除且共用核事故結算到達，但觀察到 1 次返航，低於測例的 2 次要求。候選原把核電廠耐久設為一般值 2.5 倍，仍不足以保證兩次以上返航；現提高到 6 倍，讓目標明確長於兩個出擊架次，專門驗證多次返航、整補及恢復拆除生命週期。不改產品建築耐久、轟炸傷害或返航門檻。未執行測試；須確認兩次返航／整補、最終拆除及單次核事故都成立，若 300 秒內未拆完則再依實際末態調整案例時限。
2026-12-30 N-1 固定翼進場轉向門檻候選修正（未驗證）：原候選要求 B-2 在 ingress 入口處已朝 pass 對準；但近爆心接令會把入口放在機頭前方，要求飛機同時追入口、又先轉向相反方向，形成轉向死循環。現保留「爆心後方且已對準」直通特例；其他航線到達進場轉向包絡後即可切入 pass，並確保爆心前仍有超過一個 B-2 轉彎半徑的跑道，讓固定翼在實際飛越前完成轉向。正上方案例改驗切入後仍有轉向距離、離開走廊不提前警報，且只有實際穿越爆心才啟動倒數。沒有跑測試、build 或部署；須 exact-SHA 驗證正上方、多方位、地圖邊界、續航取消與攔截。
2026-12-30 B-2 下游失敗診斷補強（未驗證）：公開基線 #421 的 B-2 回機場未重新裝彈與 #422 未跨過爆心都只回傳單一布林斷言，無法區分飛行末位、航向、目標、任務階段、續航／返航或整補狀態。兩項失敗訊息現在附帶相應末態欄位；#421 另輸出 airfield service timer、核彈 reload timer 與剩餘庫存，且先斷言飛機在引爆後存活，再量測返航補彈，避免把爆炸擊落與整補卡住混作同一缺陷。下次 exact-SHA 可沿實際狀態判定是 N-1 進場、撤離、機場服務、核彈庫存或測例前提問題；沒有改變模擬規則，也沒有執行測試/build/deploy。

2026-12-30 多人命令失敗回饋候選（未驗證）：權威多人端執行遠端單位命令失敗時，原本一律把泛化文案放進 action-result，即使模擬器已為該次命令產生了具體 warning。新增回饋只從本次命令產生的同隊 warning 取原因；玩家明確命令的拒絕事件會重複發送，但警告去重集合仍保留，其他模擬警告去重行為不變。涵蓋 B-2 未起飛／未裝彈、航線不可達與焦土阻擋等多人操作回饋；已起飛的 B-2 再按起飛也回傳「目前沒有停在機場等待起飛的 B-2」。單元測例草稿驗證首次／重複拒絕皆帶隊伍與明確原因，P2P E2E 草稿由訪客連續兩次對停放 B-2 下令並檢查兩次都收到正確提示。`git diff --check` 通過；沒有執行測試、build 或部署，須在 exact-SHA 多人回歸確認訊息與本機端一致。

2026-12-30 #46 B-2 爆後整補診斷候選（未執行）：公開基線只證明爆炸後 35 秒內沒有重新裝彈，未指出時間落在自家核爆擊落、返航、機場進場、整補或補彈哪一段。該測例現先在核爆事件後立即斷言 B-2 存活，再驗 35 秒內補彈；後續補彈失敗快照附爆炸 tick、單位存活旗標／HP、距爆心、飛機座標／航向／目標、續航、返航狀態、機場服務計時、補彈計時及庫存。未更動整補規則，沒有執行測試。新 SHA 若仍失敗，可依末態先修實際卡住的階段，不猜測性縮短服務／補彈時間。

2026-12-30 #389 B-2 倒數未啟動診斷候選（未執行）：公開基線的固定翼持續飛行案例顯示四種飛機總位移足夠，但 B-2 未進入 10 秒核警報倒數。原斷言沒有說明它是尚在 ingress、飛越未穿釋放走廊、航線被取消或已進入返航；現在錯誤訊息附座標／航向、指定爆心、航線階段、核任務／倒數、返航、剩餘續航與總位移。這一輪先補取證，不延長觀察窗、不放寬飛越條件、也未改產品行為；待新 SHA 精確定位首個失敗階段再修正。

2026-12-30 #429 邊界核打擊診斷候選（未執行）：公開基線只指出 x=20 的近邊界爆心在 160 秒模擬後未開始倒數，沒有飛機末態可分辨垂直 pass、轉向包絡、地圖邊界或續航哪一項失效。失敗訊息現在附 B-2 末位／航向／目標、爆心、ingress/pass 階段、任務狀態、返航與續航；不改可飛邊界，也不放寬角落目標的拒絕條件。新 SHA 若仍失敗，依真實航跡再修正，未執行測試。

2026-12-30 #553 群島工人渡船候選續修（未驗證）：公開 exact-SHA 末態曾出現工人渡船載有乘客、仍保留待登船工人，但船沒有航點。`aiExpandIsland()` 原本只按單一安全落點計算對應外海接近點；該岸段沒有合法外海點時，貨船分支會留下乘客與預約、卻沒有可執行航線。現先保留直接岸點，再沿同一指定島周圍最多八個方向搜尋可容納乘客的備援落點及外海接近點，找到後恢復接人／交付路線。未跑測試或長局；需在 exact-SHA 驗證有乘客加待登船者、岸段受阻、替代岸點與正常卸載全流程。

2026-12-30 #543 群島登陸容量檢查候選（未驗證）：exact-SHA 失敗快照出現軍運船已載 3 名騎兵，另有 1 名騎兵待登船；AI 選灘頭時原只把船上 cargo 傳入 `safeTransportLanding()`，因此可能選到只容納 3 人的岸點，之後無法完成完整卸載。現改以 cargo 與 pending boarders 的合併名單檢查落點，並新增定向案例斷言規劃收到兩名乘客類型。未執行測試或長局；仍須 exact-SHA 驗證完整載員可卸載、原有可行岸點不退化，且 #543 長局不再有待登船者與船無航點的末態。

2026-12-30 #28 固定翼攻擊單位射程內弧線候選（未驗證）：基準偵察機 10 秒只有 72 tick 位於 180 單位射程內，且沒有停頓；攻擊環半徑等於轉彎半徑，讓目標中心距離長時間貼在武器射程邊界。現對單位目標使用由單位／目標 ID 決定的穩定 48 單位環心偏移，環半徑仍維持物理轉彎半徑，讓每圈增加射程內弧線；不依飛機即時座標重算環心，避免環心追著飛機移動。建築攻擊與 B-2 拆核電廠安全環不變。未執行測試；須 exact-SHA 證明 10 秒至少 100 tick 在射程內且 0 停頓，並檢查移動目標、不同固定翼與追擊穩定性。

2026-12-30 #489 群島長局渡船診斷補強（候選、未驗證）：公開失敗末態為 1400 秒仍在第二時代；三名工人保留同一船的登船預約，一名工人已在海上船艙，但舊錯誤快照完全未列運輸船航點／目的島／A* 路線。現將船的位置、目標、目的島、cargo、待登船人數、重試時刻與路線加入失敗快照，下一個 exact-SHA 可直接辨認渡船是否仍無航點，並檢驗 #553 備援岸段與 #489 時代升級保底是否把工人困在運輸循環。未執行長局或測試；不改升級門檻。

2026-12-30 #504 首艘砲艇優先入列補上實作（候選、未驗證）：計畫已記載「一般經濟支出前先用真實 `train()` 入列」，但目前程式只有在 AI 回合後段做預留例外，前面可能先花掉剛好足夠的船費；現於島嶼派工及其他訓練／經濟支出前先處理首艘戰鬥艦，仍要求到海戰時間、已有運輸船及完工船塢，且由 `train()` 驗真實資源、人口與時代。若群島尚缺外島前哨，先保留必要擴島預算，延後走原後段例外。把後段例外改為具名 `navalCombat` option，避免再因位置參數錯誤失效；已存在戰鬥艦仍走一般預留。未執行測試或長局，需確認恰好可付款時入列、少一單位金屬時拒絕、後續艦艇受原預留限制。

2026-12-30 H-08 即時戰況私訊驗收覆核：既有 `tests/v2-network-e2e.mjs` 已實際送出 guest-to-guest 私訊，驗證僅指定收件席收到、房主與其他訪客看不到，且收件席戰況只顯示私訊通知、不含正文。這條多人 E2E 尚未執行；毋須另加重複單機注入案例，仍待 exact-SHA 驗收。

2026-12-30 B-2 越點倒數失敗續修（候選、未驗證）：Pages exact-SHA `13541295ef47839d728862086935869ac3f42dda` 的 652 項測試有 30 項失敗；#90–92 與 #422/#427/#430 末態顯示 B-2 已進入 `pass`，卻未跨越爆心走廊。靜態覆核發現 ingress 可以在飛機接近 entry 轉向包絡、但機頭尚未對準 release pass 時直接切到 `pass`；固定下游航點因而可能先把飛機帶離爆心通道。現要求 `reachedTurnInEnvelope` 同時滿足位置／進場側幾何與航向對齊；未對準時先飛固定 turn-in 點，對準後再進 entry／pass。未跑新驗收；需確認指定爆心能實際越點、無機場及貼近機場倒數可完成、邊界爆點保持可飛性，並確保截擊仍有完整警報窗口。

2026-12-30 B-2 轉向完成後固定航線（候選、未驗證）：續查 turn→pass 狀態時，程式先用安全 pass 選出 turn-in 點，但到達後再以「飛機當下座標指向爆心」重算方向，側向偏移可能把已選航線改成另一條甚至無足夠雙側空間的直線。現改為到達 turn waypoint 後，依完成轉向時的機頭方向建立固定 ingress entry；後續由 ingress entry 與爆心形成唯一 release corridor，只有實際越過該走廊才開始倒數。續航守衛在 ingress 階段也改用目前保存的 entry 到爆心的實際距離，避免依另一個臨時計算方向估算通過距離。新增側向偏移案例，要求東向機頭的 ingress 仍保持水平、尚未越點不開始倒數；案例未執行，也未改核打擊命令或協定 schema。

2026-12-30 #554 群島軍運人口槽優先序續修（候選、未驗證）：exact-SHA 末態為建造清單沒有替代運輸船，定向案例中的人口只留一艘船的空間。AI 原本先嘗試排首艘砲艇，替代軍用運輸船要到較後段才入列；人口槽／資源競爭時會丟失群島登陸必需船。現在在一般戰鬥艦預留前，若 `aiNeedsArmyTransport()` 成立且有完工船塢，先呼叫正式 `train('transport')`；仍由 `train()` 驗證真實費用、人口、時代與船塢。回合後段的第二艘運輸船目標與一般保留規則不變。未跑新驗收；需確認替代軍運船能入列、真實人口不足時不超上限，並在有軍運需求時不讓砲艇佔掉唯一船位。

2026-12-30 #28 固定翼交戰射程修正續修（候選、未驗證）：exact-SHA #28 仍只記到 70 個射程內 tick；先前主線提過的 48 單位偏移沒有落在 `1354129` 的實際交戰程式。候選曾改為最多 72 單位固定偏向己方機場（無機場則主城），但其後 10 秒量測仍只有 72／100 tick 在射程內。現依盤旋半徑與武器射程餘裕再限制偏移：`min(72, gap*0.4, range-orbitRadius-4)`，射程餘裕小於 4 時偏移歸零；建築攻擊與核電廠拆除安全環不變。未跑新驗收；需確認完整 10 秒至少 100 tick 在射程內、射程內位移始終大於零，並覆核移動目標與無機場盤旋。

2026-12-30 #28 攻擊盤旋角速度續修（候選、未驗證）：公開失敗 #28 的 70/200 射程內 tick 表明僅把盤旋半徑降到偵察機轉彎半徑仍不足。靜態公式覆核發現移動盤旋點只以機速 68% 旋轉，但飛機以全速追點，兩者角速度不匹配會讓機體過衝並擴大實際飛行環。單位攻擊環現以實際 `movementSpeed / max(orbitRadius, turnRadius)` 設角速度，不再套固定 0.68／0.78 折減；所需角速度不會高過飛機可用轉彎率。未執行測試；仍須 exact-SHA 證明偵察機 10 秒至少 100 tick 在 180 射程內且 0 停頓，並覆核其他機型、移動目標、建築攻擊與核電廠拆除安全環。

2026-12-30 #522 群島登陸部隊目標保留續修（候選、未驗證）：exact-SHA 在卸載 tick 後先給部隊敵方主城目標，但下一個 AI 回合把仍存活的登陸部隊重新納入渡船接兵群，末態顯示 `boardTargetId` 指回運輸船。現保留仍存活且敵對的既有主城目標，不讓主城攻擊中的陸軍被一般總攻目標覆寫；海運來源群組也排除已有有效主城目標的陸軍。未跑新驗收；需確認落地部隊保留攻城指令、目標主城被摧毀後可重新編組，且未指定主城目標的待運部隊仍能正常登船。

2026-12-30 #546／#553 待登船預約清理候選（未驗證）：公開長局末態顯示渡船載 3 名騎兵、岸上仍有 1 名預約者，而船已在外海且沒有目標。靜態覆核發現 stale reservation 檢查只看船目前離岸距離；船已有航點前往預約者所在島時，距岸超過 160 仍可能清掉預約，讓航行中的乘客失去登船指令。現保留明確航向接兵島的預約，船改派離島／前往其他島後仍釋放；同島短暫空航點等待沿用原流程。這是可確認的生命週期漏洞，但目前失敗末態不能證明它就是 #546 的唯一根因。未跑測試或長局；需確認待登船者在船抵岸前保留預約並成功上船、船離開接兵島後釋放過期預約，且不改壞工人渡運 handoff。

2026-12-30 #46 B-2 核爆返航裝彈時程候選（未驗證）：exact-SHA 末態顯示爆炸後 35 秒，B-2 已在機場內、核裝載計時剩 2.85 秒；回讀流程確認先等 12 秒一般空軍整補，再等 12 秒核彈裝載，兩項工作被序列化。現對返航且有庫存核彈的空 B-2，在同一 12 秒機場服務窗併行加油與裝彈；仍先扣一枚庫存，完成後才恢復滿續航與帶彈狀態。沒有可用核彈時沿用一般整補；未跑新驗收，須確認 35 秒案例完成、庫存恰扣一枚、checkpoint／replay 與無核彈返航不回歸。

2026-12-30 #491 群島 AI 住房工人被渡船預約鎖住（候選、未驗證）：靜態追查發現 `aiBuildBuilding()` 對所有建築都排除有 `boardTargetId` 的工人；在 AI 先安排島際渡運、而人口觸頂需要民居時，未上船的預約工人也無法施工，可能形成空間不足與工人缺席的循環。住房可徵用未上船的預約工人；續查發現施工候選原只收閒置工人與採集工人，預約工人若正在走向岸點（`target` 非空、`harvestId` 為空）仍會漏掉。現將所有未登船的住房預約工人納入候選，再清除其預約和舊移動目標；只有該工人是船上唯一待登船者且船沒有乘客時，才清掉空船的過期目的地與路線。其他設施仍保留渡船預約優先；載有乘客或仍有其他預約者時不清船的既有任務。未跑測試或群島長局；需確認正在走岸點的預約工人也能開工、空船預約清除後可重新派工，且載客渡運與外島前哨不回歸。

2026-12-30 TURN 外部設定覆核（歷史紀錄，已被零付費政策取代）：當時公開 Worker secrets 為空，`/turn-credentials` 回 503。舊紀錄中的設定 `TURN_KEY_ID`／`TURN_KEY_API_TOKEN` 與 relay-only 驗收建議已撤銷；不得建立 key、設定 secret 或啟用 relay。

2026-12-30 #546 群島軍運滿載加候船者備援登陸候選（未驗證）：同一失敗末態為軍運船載 3 名騎兵、另有 1 名待登船者；目前登陸點以四人完整編隊檢查，若沒有同時容納四人的安全落點，已有 cargo 也會被 `!landing` 提前卡住。現保留先找四人落點；只有完整編隊無解、但船上實際 cargo 可安全卸載時，才釋放岸上預約與其舊導航狀態，優先送達已載部隊，候船者留給下一次接運。若安全登陸點沒有 `coastalPointForIsland()` 對應航點，另試同島徑向外海點，僅接受距落點不超過卸載上限 220 的配對。未跑測試或長局；須確認四人落點可用時仍全員同行、只能容納 cargo 時不再海上空等、cargo 自身也無安全落點時不強行卸載。

2026-12-30 #546 群島軍運失敗快照再補觀測（候選、未驗證）：現有失敗輸出只計算 cargo-only 安全落點，未和當前船上貨物＋岸上候船者的完整 manifest 並排，亦未列待登船單位位置／島區與船離岸距離。`#546` 失敗診斷現在同時輸出最近敵 HQ 目標、滿編落點、cargo-only 落點、對應海上 approach、待登船者導航與船的 coast distance；可辨別是容量／落點 gate、候船路徑、船調度或失去目標。只補診斷，未改軍運決策、未跑測試；需新 exact-SHA 才能確認候選登陸修正。

2026-12-30 #436／#437 核警報攔截前置缺口續修（候選、未驗證）：公開 exact-SHA 的 strait 案例中，B-2 在 ingress 期間於 x≈304 被擊落，`nuclearCountdown=null`，但帶彈墜毀仍立即引爆；舊警報只在飛越釋放走廊時才建立。現於接受有效核打擊命令時，依最近敵方主城先送目標席位「已偵測核打擊航線、倒數尚未開始」警報；AI 防空指派也納入已承諾的 B-2 航線，讓攔截可在投彈前發生。AI 執行的核任務也在鎖定爆心時發出同一警報；目標席位快照會攜帶已被警報揭露的敵方 B-2 任務與位置，其他席位仍受既有迷霧篩選；目標席位另有持續警報 banner，可定位 B-2 攔截位置，正式倒數開始後定位改為爆心。玩家改派或續航不足取消任務時，會收到航線中止訊息並清掉未投彈的目標席位標記。真正越點時仍另啟 10 秒引爆倒數。未驗證多人事件隱私、AI 追擊可達性、敵方 B-2 被攔截後的 checkpoint／replay，以及舊測例對「必須先看到 10 秒倒數」的假設；需將驗收改為允許 ingress 攔截，不可藉改測例放寬越點與墜毀爆炸規則。未跑測試、建置或部署。
2026-12-30 #436／#437／#440 AI 攔截時序續修（候選、未驗證）：覆核 `52701454066` 失敗輸出與目前工作樹後，確認客戶端核打擊命令已先送 `nuclear-detected`，但 AI 防空函式和每 tick 入口仍只接受 `nuclearCountdown` 已開始的 B-2；早期警報因此沒有讓 AI 提前派截擊機。現讓已確認的 `nuclearStrikeOrder` 也進入 AI 威脅分派，並讓已指派攔截單位在倒數前維持目標和核攔截速度。攔截可達性現依 B-2 到投放點／當前航點的剩餘距離和轉彎包絡估算前置時間，受剩餘出擊續航限制；不再把倒數前威脅固定當作只剩 10 秒。#437 候選測例檢查早期派令；#440 全圖距離案例允許 B-2 在倒數前被擊落，否則仍須進入正常 10 秒倒數。未執行測試或長局；需確認早期攔截、正式倒數與墜毀引爆、取消任務釋放、第二波分組及 replay 一致。

2026-12-30 #553 工人渡船重試路徑候選（未驗證）：長局曾出現 `cargo=1 worker`、同島 `pendingBoarders=1`、船在外海 `target=null` 的末態。現有回接分支在有 `movementRetryAt` 時會每次 AI 派工都清除導航並重設同一個直接岸點；這可能讓船反覆打斷移動引擎的重試等待，無法抵達預約工人。現在相同目標的未到期 retry 會保留原航線與 retry 狀態；直接航線 retry 到期仍卡住時，略過原直接岸點、改從同島周邊輪替搜尋安全備援接近點，再重新規劃。未跑測試或長局；需確認可重試時等待引擎原 retry、逾時能換岸點並抵達、預約工人成功登船且不影響正常島間交付。

2026-12-30 #556 工人渡船外海無目標末態續查（候選接線、未驗證）：公開失敗快照為船上 1 名工人、出生島岸上 1 名預約者，船在外海且 `target`／route／retry 都為空。現行 worker-trip 分支會按預約者島重建接人航點；若已有直接岸點的 retry 到期仍無法接近，會跳過該岸點並輪替安全備援 approach。靜態程式路徑可覆蓋此快照，不能證明導航實際可達；需驗收船離岸時建立路線、retry 到期後換 approach、岸上工人登船，並確認載貨交付完成後不被接人任務永久佔住。

2026-12-30 #556 外海 worker cargo 座標判島補漏（候選、未驗證）：重讀失敗末態後發現，已登船工人的座標會在外海隨船移動，`landRegionAt(worker.x,worker.y)` 因而是海域 `-1`；先前 handoff 判斷要求 cargo 座標仍在預約島，會在 AI 重建航線前錯誤清掉岸上預約。現在 AI 工人渡船只要仍有工人 cargo、岸上預約者有效，且船尚無航點，就保留預約交由 `aiExpandIsland()` 重建接人航線；已有明確航點離開預約島時仍依 stale-route 規則釋放。回歸候選將已登船工人座標同步到外海船位，再要求預約保留並生成返接路線；未執行測試或群島長局。

2026-12-30 核攻擊偵測事件與投彈倒數事件分離（候選、未驗證）：航線偵測、任務取消與真正投彈倒數原先共用 `nuclear-warning`，會讓警報數量與核爆配對統計把一次攻擊算成兩次倒數警報。前置航線通知改用獨立 `nuclear-detected`，並納入事件快照驗證、盟軍可見性、多人轉送、戰況記錄與提示；靜態追線發現 Cloudflare Authority 與 Node Authority 都漏了新事件的權限過濾／relay whitelist，現已同步補上。因事件也可能留在 checkpoint，checkpoint／delta／multiplayer protocol 從 v11 升至 v12，P2P／authority 可拒絕舊版即時封包，v8–v11 本機舊存檔仍可載入並遷移；`nuclear-warning` 僅保留給正式 10 秒投彈倒數。未跑測試或部署；需核對單次任務偵測／倒數各一筆、取消任務不產生假倒數、三種多人路徑盟軍可見且非目標席位依迷霧過濾，以及 v11 存檔遷移與 v12 checkpoint round-trip。

2026-12-30 #549 群島陸軍跨島建物鎖定續修（候選、未驗證）：公開 exact-SHA 末態有島 0 的 `aa-vehicle` 仍鎖定島 2 的兵營，且沒有軍運航線。先前每 tick 清理只處理跨島陸軍單位，沒有清理建築目標；另外總攻期間保留既有敵主城目標也未檢查主城與陸軍是否同島。現在每 tick 對地面單位／建物目標都套同島 gate，總攻保留的主城目標也只在本島時有效；總攻最後備援目標對群島地面單位也只選本島建物，沒有本島目標時不再回退到全圖建物。軍運系統仍負責跨島投送，落地後再由本島目標分派接手。未跑測試或長局；需確認遠島目標會被清除且不會在下一個 AI 回合重設、登陸後本島軍隊會接續攻擊，且島內現有攻城鎖定不被清掉。

2026-12-30 checkpoint v12 本機存檔遷移補漏（候選、未驗證）：新核偵測事件已把 checkpoint／多人協定升至 v12，但本機儲存鍵仍標成 v11，且遷移清單漏掉 v11 鍵。現改用 `nanhai-v2-checkpoint-v12` 作新鍵，將 v11／v10／v9 列為舊鍵；checkpoint 測例新增 v11（不含 v12 專屬偵測事件）遷移到 v12 與事件 round-trip，E2E 草稿檢查新存檔寫入 v12 鍵。未執行測試或瀏覽器驗收；仍需確認 v11 舊存檔還原後寫入 v12、新存檔不回寫舊鍵。

2026-12-30 B-2／拆除定向測試候選修正：首輪 `node --test tests/b2-countdown-egress.test.mjs tests/bomber-demolish.test.mjs` 為 9/12；B-2 又以「先轉向、再進場」階段處理返航後背向目標的狀態，checkpoint／multiplayer protocol 升至 v13，舊 v12 舊存檔仍遷移，但 v12 不接受新的 turn 階段。turn-in waypoint 取自實際轉彎弧，完成後重新設定 ingress；核打擊仍必須實際穿越 24 單位釋放走廊。最新定向套件 12/12 通過，涵蓋無機場近處、機場旁落點、西側進場、第二次核打擊，以及多次返航拆除。checkpoint v8–v12 遷移／v13 round-trip／P2P 協定測例另 3/3 通過；尚未跑全套測試、build、E2E 或部署，仍未進 RC。

2026-12-30 N-3 全席震感後段補強（候選、未驗證）：雖然位置無關的核震事件存續 8 秒，原鏡頭振幅由兩個快速衰減脈衝構成，後半段已低到玩家幾乎感覺不到，時間資料通過但體感未達規格。現加入約 5.3 秒的次餘震及貫穿剩餘時間窗的低頻震動尾音，保留 16 像素振幅上限、重疊脈衝合成及減少動態替代提示；單元驗收草稿取 6.5–7.9 秒的峰值振幅，Renderer E2E 草稿則透過開發專用 age hook 將同步事件定位到 6.5 秒並讀取實際畫面偏移。沒有執行測試或瀏覽器驗收；仍需在桌機／手機及同時多爆下檢查完整 8 秒體感、操作座標補償和減少動態提示。

2026-12-30 #419 機場重建最後工人派工驗收補強（未執行）：原定向測例只檢查死亡機場後出現新工地，沒有驗證唯一工人正忙於採集時是否在該 AI 回合優先接手。現將唯一工人設為有採集節點且帶移動目標，並要求 `aiTurn()` 後該工人實際綁定新機場工地，確保案例覆蓋重新派工前的緊急建築優先序。未執行測試、長局或 build；仍需部署 exact-SHA 確認機場完工及空軍恢復生產。

2026-12-30 #553／#556 空船工人接人預約補漏（候選、未驗證）：前一輪只保留「有工人貨物＋岸上預約」的外海渡船；若工人已下船或船艙變空，單位更新會在 AI 重建航線前把外海、無航點的岸上預約清除。現在 AI 群島運輸船只要仍有同島岸上 worker 預約且沒有航點，就先保留到下一次 AI 派工；空船分支也會優先按預約島重建接人航線，並沿用 retry 到期後輪替安全 approach 的規則。新增空船外海預約案例草稿，要求 `update()` 後預約仍在、AI 派工後航點指回預約島；未執行測試或長局，仍需驗證登船、外島前哨完成及軍運交接不回歸。

2026-12-30 #456 核能長局首個失敗門修正與診斷補強（候選、未驗證）：讀取 `52701454066` 的完整失敗清單後，確認 strait 案例先在「核工程未完成」斷言失敗；這不證明 B-2 生產 gate 是當前阻塞點。原測例在此斷言先退出，後面的 B-2 readiness／training 診斷永遠不會輸出；現在核科技鏈斷言附上時代與升級佇列、研究佇列、科技、資源、人口、工人派工、鍛造場及核能設施狀態。靜態對照另發現 forge 被標為核工程前置優先建築，卻仍受渡船、外島前哨及首艘海戰艦的木材／資源預留；現在 forge prerequisite 可直接使用自身建造成本，不必先滿足低優先支線預留，且回歸案例把木材壓到 forge 剛好可負擔。根因對應仍待 exact-SHA 驗證；未執行測試。

2026-12-30 #491 群島人口滿載時民居選址補強（候選、未驗證）：公開失敗快照在 1400 秒、人口 122／124 時有 13 間已完工民居、資源充足及多名可派工工人，但仍沒有新民居工地，轟炸機因人口不足未能入列。該快照不能單獨證明是選址失敗；住房搜尋原只加入離主城最近四名工人的錨點，可能漏掉更外圍工人附近的合法空間，現改為遍歷所有主島可派工工人的錨點，正式建造規則與主島限制不變。新增定向測例草稿，令前四名工人附近候選不可用、第五名外圈工人位置可施工，並要求搜尋真的抵達該錨點；未執行測例，仍需 exact-SHA 確認人口壓力下能開工並完成民居、空軍入列，且不把住宅放到外島或焦土。

2026-12-30 #546 群島陸軍登船路徑穩定化（候選、未驗證）：候船單位的路徑逾時後，舊邏輯會再次用船的位置選回同一個島岸點，可能重複規劃同一條不可達路徑；船駛向接兵島時，船體位置變化也會令乘客反覆改追另一個岸點。現在明確指向候船島的船以穩定海上接近航點選擇乘客岸點；只有同一岸點的 movement retry 到期後，才按 tick／unit phase 輪替同島其他安全岸點，不同岸點會清除舊 retry 並重新規劃，沒有可替代岸點時保留原點。新增候選案例要求目的航點穩定時乘客不因船體移動改岸點，以及 retry 逾時後換點、仍在原島且登船預約不丟失；未執行測試或群島長局，仍須確認實際抵岸與登船且一般運輸不抖動。

2026-12-30 #546/#553 軍用混載船接人預約補漏（候選、未驗證）：既有工人運輸接續條件要求船上所有貨物與預約乘客都是工人；軍用船若已載陸軍、又有工人登船預約，會被群島資源運輸管理略過，軍運攻擊派令則可能覆寫或不建立接人航線。現改為任何仍有效的岸上 worker reservation 優先恢復 pickup route，且保留「純工人貨物」在尚無岸上預約時的資源交付接續。新增混載軍用船回歸案例，檢查航線回到預約島、乘客預約與已載士兵保留、軍運攻擊派令不覆寫接人航線。未執行測試或長局；仍須驗證同島登船、目的島卸載和 assault handoff 不互相卡住。

2026-12-30 P2P 房主接手配對確認時序補強（候選、未驗證）：原房主每 900 ms 換送新 checkpoint hash 和 position，但 Worker 只在訪客 ready 與最新 position hash 相同時接手；較慢的客端可能收到 checkpoint 後、送出 ready 前，房主就已把 position 推到下一個 hash，造成快照／ready 雖到達卻永遠不能配對。現在房主等目前候選對該 checkpoint 的 ready ACK，確認後才發布下一個 checkpoint；無論封包未能送達或送達後未確認，逾 2.5 秒都輪到下一位連線真人；只有一位候選時則以新視窗重試。待確認期間若又完成訪客命令，會標記待補快照，收到目前 ACK 後立即補送最新戰局與去重表。Node signaling 與 Cloudflare Worker 都把 ready ACK 回報給訪客及房主；房主只接受 peer／round／epoch／hash／tick 一致的 ACK。新增候選輪替與 signaling host ACK 案例。未執行測試或雙瀏覽器 E2E；仍需驗證慢速 ready、首選候選離線／未回覆後次選 60 秒接手、checkpoint 連續性、去重表及多席 roster。


2026-12-30 exact-SHA run `52762211102`（SHA `4596c85096f38e54ee411a493a74b865da2527e8`）結果：Pages build、公開頁面 Chromium smoke、Signal Worker join contract、雙端 P2P smoke 通過；單元測試 662 項中 640 通過、22 失敗，後續 gates 跳過。失敗集中在 B-2 進場／飛越與續航返航、核警報攔截、核能 AI 資源鏈及群島運輸長局。失敗末態顯示部分 B-2 在距中心線超過釋放走廊時已進入 pass，航跡偏離後無法啟動倒數；候選現收緊 pass 啟動條件至 24 單位中心線及 0.25 rad 航向差，正上方接令的初始掉頭跑道從 2 倍增至 4 倍轉彎半徑。此修正尚未測試、build、提交或發布，22 項失敗仍未關閉。


2026-12-30 52762211102 失敗後候選續修（未驗證）：B-2 進入 pass 的前置條件收緊為距線不超過 24、航向差不超過 0.25 rad，正上方接令先留 4 個轉彎半徑完成掉頭；另將標準難度偵察接觸巡邏中心外移至 420 單位，讓偏移端點仍在 HQ 視野內但避開 360 單位自動接敵距離；群島房屋建址錨點限制在呼叫來源島，避免遠島請求轉而在 HQ 島建屋。這些是依精確失敗末態與既有地圖規則做的候選改動，均未跑測試或 build；22 項失敗仍未關閉，下一次完整驗收需重新跑全部 gates。


2026-12-30 52762211102 失敗群組續修（候選、未驗證）：核能 AI 在金屬不足時雖先排 trade，仍會被運輸木材預留擋住研究；現允許核能主線／bootstrap trade 不受該木材軟預留阻擋。群島 worker ferry 的「到接人岸」判斷原只看海岸距離，可能在離預約工人超過實際登船 230 單位時清除航點；現要求每位預約工人都在登船距離內才算已到岸，並保留同島有效航點直到 retry 到期。這些調整尚未測試或 build；核能／運輸長局與其餘 exact-SHA 失敗仍未關閉。

2026-12-30 #90 B-2 偏離釋放線後追錯航點續修（候選、未驗證）：exact-SHA 末態中的飛機位於指定爆心沿舊 pass 前進約 634 單位、橫向偏差約 286，舊釋放航點距爆心約 600；它已越過航點投影卻未穿越 24 單位爆心走廊，仍追舊點而無法重新對準。現在 pass 階段在「沿原線超過航點 24 單位且橫向偏差仍超過 24」時清除舊移動路線，按當前位置重建 turn-in／ingress，重新執行真正飛越；不跳過爆心釋放檢查，也不在擦邊時投彈。未執行測試或 build；需在 exact-SHA 核對 #90、正上方接令、地圖邊緣及兩次核打擊，並確認失敗後不會在 turn／pass 間反覆重算。

2026-12-30 #511 早期海空接觸驗收時間窗修正（候選、未驗證）：精確失敗為 HQ 1200 降至 912，但測例跑到 800 秒才讀最終血量；標準 AI 的主城總攻門檻是 720 秒，因此該斷言混合了門檻後的正常總攻傷害，不能證明早期海空接觸傷害主城。現改在每個模擬 tick 記錄 `time<=720` 的最低 HQ HP，原有海戰／空戰出擊時間斷言保留。曾提議把接觸巡邏中心從 320 外移至 420，但公開基線的 #508 已證明 320 位置能在 300 秒內接敵；目前撤回 420 程式候選，避免為修正終點血量斷言而改變已通過的接觸幾何。未執行測例；仍須確認 720 秒前 HQ 滿血且海空接觸成立，另保留門檻後正常總攻行為。

2026-12-30 #496 群島長局失敗診斷補強（候選、未驗證）：exact-SHA 只回報沒有外島前哨，原斷言沒有保留當時的資源、工人／登船預約、運輸船航點與 retry、島區及建築佇列，無法區分「沒啟動外拓」「渡船卡住」或「前哨建址／派工失敗」。現將測例既有 `eraState` 快照附到失敗訊息，下一次 exact-SHA 會輸出這些狀態；不改外拓或渡船行為。未執行測例；仍需先從新末態定位根因，再修復並驗證前哨完工。

2026-12-30 #95 B-2 第二次核打擊任務消失診斷補強（候選、未驗證）：基線只留下首次裝彈位置與最後位置，無法判定 96 秒續航是在 pass／轉向迴圈耗盡、被 sortie reserve 提前取消，或返航後重新整補。現在從第二道命令接受後每 2 秒記錄位置、航向、turn／ingress／pass、目標、倒數、返航、整補及剩餘續航；不改飛行行為。未執行測例；下一次 exact-SHA 用軌跡先定位，再處理第二次核打擊不引爆根因。

2026-12-30 B-2 已對準 pass 續航預留校正（候選、未驗證）：靜態對照命令預檢與每 tick sortie guard，發現 pass 階段雖已通過「位於 24 單位中心線且航向差 ≤0.25 rad」的對準閘門，卻仍額外預留 1.5 個轉彎半徑；這會在飛越前把已對準的直線 pass 取消，和「足夠續航即可飛越，倒數後由核撤離接手」規則不一致。現在已對準 pass 只需剩餘續航足以到達釋放走廊再加 2 秒，turn／ingress 仍保留轉彎餘量；下令預檢採相同的走廊距離算法，未對準航線仍需完整 turn／ingress/pass 預算。未執行測試；需確認 #90／#95／#96–#108、無機場、續航邊界及第二次出擊均不提前取消，且沒有 B-2 燃料見底後卡在無限 pass。

2026-12-30 exact-SHA `52771502669` 失敗後 B-2 進場續修（未驗證）：662 項中 634 通過、28 失敗。B-2 egress、返航、再出擊與 AI 警報案例多筆末態仍在 `ingress`，直接原因是進場切換閘門要求距中心線 24 內、航向誤差 0.25 rad 內和距 entry 0.32 轉彎半徑內；固定翼繞 entry 的弧線可能永遠達不到三條件同時成立。現放寬到 1.05 轉彎半徑橫向包絡、1.1 半徑 entry／along 包絡與 0.9 rad 航向差；此閘門只允許進入 pass controller，不能投彈，投彈仍必須由實際移動線段穿越指定爆心 24 單位走廊觸發。既有 miss recovery 會在越過遠端 pass waypoint 且仍錯過走廊時重新轉入。未執行測試或 build；需驗收全部 B-2 倒數／停戰／續航／機場摧毀／第二擊及攔截案例。其餘失敗仍包括 AI 攔截／核能防空補充，以及 baseline 已失敗的群島四方戰與外島前哨長局，不能用本次 B-2 修正推定通過。

2026-12-30 exact-SHA `52775169637` 續修（未驗證）：新 SHA `11b81e8230c0442aef3c5220af4c51500e1db349` 的 662 項為 635 通過、27 失敗；與前版相比只少 1 項。#90、#437 末態證明放寬後仍停在 `ingress`，例如 B-2 heading `2.906` 與 pass 方向差約 2.26 rad；剩餘航向閘門 `<=0.9` 是直接阻擋條件。現在候選移除 `headingDelta` 進場限制，讓固定翼在轉彎包絡內接手 pass 控制，再由逐段 swept intersection 決定是否投彈，漏過走廊時照舊重新 turn／ingress。#428/#431 也仍未開始倒數，需一併驗證正上方掉頭、地圖邊界與續航；#557/#564 群島長局仍失敗。未執行測試或 build。

2026-12-30 exact-SHA `52778944208` 後續候選（未驗證）：B-2 飛越鎖定爆心建築例外已加上，且 `b2CanStartReleasePass` 現接受剛好位於走廊半徑邊界的起點（`along <= -radius`）；釋放仍由實際移動線段穿越爆心走廊決定。新增回歸案例草稿。診斷補強則在攔截器 checkpoint 失敗時列出原／還原預約 ID 與期限，在 AI 防空數量失敗時輸出現役／佇列、資源、人口、時代與科技，並在群島外島前哨失敗快照加入 tick 與運輸船現座標。候選尚未跑測試、build 或重新部署；上次 SHA 仍是 651/662，B-2 核警報／攔截案例和 #557/#564 群島長局未解，TURN endpoint 回 503。

2026-12-30 失敗日誌續查（候選診斷補強、未驗證）：從 exact-SHA run `52778944208` 確認 #443/#446/#448–#450/#453 多在警報倒數未開始時失敗，#438 最後的攔截爆點／目標存活 assertion 也缺末態；#452 是 checkpoint 後攔截器預約窗；#461 是自然長局現役＋佇列不足六架。新增共同 B-2 mission snapshot（座標、實際航向、鎖定 pass 方向、turn/ingress/pass、瞄準點、航點、續航、返航、路徑進度、攔截器預約及警報事件）到這些失敗訊息。#564 快照確定船 81 載 4 名工人朝 map-center waypoint 但長期沒有路徑進度；後續加入中繼航線逾期後改派實際島岸 approach，避免永遠追逐中間點。未跑本機測試或 build，未推送／部署。

2026-12-31 B-2 固定飛越方向候選（未驗證）：核對 `command()` 與 turn→ingress 交接發現，B-2 到轉向點後以當下機頭重新呼叫 `b2IngressRoute()`，可能把下令時已選定的直線 pass 翻向另一側，增加一段無必要繞行，並讓近距截擊在釋放前摧毀飛機。現新增 checkpoint 可序列化的 `nuclearPassHeading`，由玩家／AI 首次下令鎖定，轉向完成時沿用；miss recovery 才明確選新 heading，釋放、取消與返航時清除。新增近距目標「轉向後仍按原方向飛越」案例，並擴充 AI strike checkpoint heading assertion。尚未執行測試、build 或部署；需檢查 #90/#438/#443/#446–#453、跨 checkpoint、miss recovery、續航及三地圖完整驗收。

2026-12-31 TURN 設定進度（歷史紀錄，已被零付費政策取代）：當時沒有建立 TURN key 或 Worker secret；舊建議「取得 Realtime Admin 權限後建立 key、部署及 relay-only 驗收」已撤銷，不得執行。當前 Worker 端點固定拒絕 TURN，瀏覽器只使用免費 STUN／直連。

2026-12-31 群島 worker ferry 中繼卡住續修（候選、未驗證）：#564 末態顯示運輸船長期追 map-center 中繼且進度時間戳不前進。當 center target 的剩餘路線無進度達 180 ticks（9 秒），或同一 center navigation retry 到期，現在清除舊路徑並改派實際 destination island 的海上 approach，讓 A* 以真正卸載點重算；仍保留抵達中繼 220 單位內後正常接續島岸航點。新增定向案例模擬已過期中繼路徑，檢查改派 approach、清掉舊 route、工人仍留船。未跑測試或 build，仍待 #564／#557 exact-SHA 長局及卸載／前哨完工驗收。

2026-12-31 B-2 pass heading 協定升版（候選、未驗證）：新增可序列化的 `nuclearPassHeading` 後，靜態檢查發現協定仍標 v13，舊客戶端可能無法理解新增快照欄位。現將 checkpoint、delta 型別／版本、多人體驗握手及本機儲存鍵升至 v14；保留 v13 checkpoint 載入，但拒絕 v13 內出現的 v14 heading 欄位，並保留 v8–v13 存檔遷移。同步更新 unit 與瀏覽器 E2E 的協定／儲存鍵斷言草稿，尚未執行測試、build 或部署；仍需驗證新舊客戶端握手拒絕、v13 本機存檔遷移及 B-2 heading 經 v14 checkpoint 還原一致。

2026-12-31 B-2 邊界 pass 漏投恢復續修（候選、未驗證）：`nuclearPassHeading` 雖已保存，但 pass 階段原先仍從地圖邊界裁切後的 release waypoint 反推航線；近邊界時該向量會旋轉，導致已按鎖定投放線前進的飛機被誤判為越過航點而漏投。現在進度／cross-track／miss 判斷都依 checkpoint 中的鎖定 heading，漏投時仍以新任務航線重新選向；舊 v13 遷移快照沒有 heading 時才由舊航點推算。新增近邊界且航點方向被裁切的狀態案例，尚未執行；須驗證正常越點、真正漏投後重新轉向、邊界核爆點及 v13 中途存檔遷移。

2026-12-31 B-2 checkpoint 航向輸入界限（候選、未驗證）：新同步欄位還原時先前只檢查有限數值；現在沿用一般單位 heading 的合理量級上限，拒絕絕對值超過 `1000π` 的 `nuclearPassHeading`，並加入重算快照 hash 後的拒收案例草稿。正常命令產生的角度仍為 `[-π,π]`。未跑測試／E2E/build；v14 checkpoint、協定握手及遠端快照仍待 exact-SHA 統一驗收。

## 2026-12-31 核爆／核災區體驗與地面規則（新增需求，未實作驗收）

本批需求接在 B-2 明確起飛、定點飛越投放與核爆呈現之後。先完成 B-2 航線與既有核警報／攔截驗收，再做爆炸可視性、全球震感、建築清除、核災區路徑規則，最後做變種單位；不要把演出完成當成模擬規則完成。

1. **B-2 飛越爆心才投彈（P0，收斂既有工作）**：投放由實際移動線段穿越指定爆心的釋放走廊觸發；飛機抵達航點、接近、攻擊建築或被迷霧遮蔽都不能代替飛越。玩家與 AI、所有航向、邊界可飛航線、續航取消、checkpoint 還原及漏投重飛都要共用規則。完成定義：每個測例在穿越前倒數未開始、穿越後恰好開始一次；無效角落目標清楚拒絕；三地圖多波次核警報與攔截矩陣通過。

2. **投彈方核爆視覺穿透迷霧（P1）**：保存爆心與爆炸開始時間，讓發射方在核爆完整演出期間持續看見爆炸及衝擊波；使用 presentation-only 覆蓋，不新增視野、不解鎖單位／建築情報，也不把落點送給無關席位。完成定義：發射方即使飛機離開視野仍看完完整特效；其他席位遵守其正常迷霧／警報規則；checkpoint／重連不重播、不延長演出。

3. **全球核震感（P1）**：核爆事件同步觸發所有玩家攝影機震動，不以攝影機到爆心距離為條件；震幅有清楚起落及上限，不改模擬座標、命令輸入、碰撞或多人狀態雜湊。完成定義：爆點遠端與近端的各席位都收到同一時序震動，持續時間與核爆演出對齊；同一事件不重複觸發，偏好設定可降低或關閉純畫面震動。

4. **迷霧中的爆區建築照常毀損並清掉舊影像（P0）**：爆炸傷害由權威模擬按座標判定，不能依攻擊方是否看見建築；受爆區建築摧毀後，各席位移除該處過期的迷霧記憶，不洩漏爆區外單位或建築。完成定義：視野內／外同半徑建築結果一致，爆區外記憶保留，checkpoint、P2P 與權威模式收斂一致。

5. **核災區阻擋地面部隊（P0）**：永久焦土加入命令驗證、陸地尋路、AI 攻擊／巡邏、運輸卸載及逃逸路徑的通行檢查；飛行單位與巨神兵可通過。遇無可行路徑時明確保留安全位置並回報，不允許單位卡在區內。完成定義：地面單位不會因直接命令、A* 路徑、登陸或 AI 追擊穿越焦土；空軍與巨神兵照常通過；多人狀態一致。

6. **誤入核災區的地面部隊變種並敵視所有陣營（P1）**：與第 5 項分開處理。一般命令與尋路先阻擋；只有被擊退／特殊位移、舊存檔載入或核災區擴張等已在區內的地面單位才觸發一次轉化，避免以可行走方式穿越禁區。新增中立突變單位類型與專用美術／音效、存檔／同步欄位及「任何陣營皆可攻擊」的敵我規則；空軍與巨神兵不轉化。完成定義：轉化不重複、不保留原隊伍盟友免疫；敵我雙方都會成為其目標；checkpoint／重連／回放結果一致；測試涵蓋邊界進入、焦土擴張、已轉化單位及兩種例外。

**驗收順序與閘門**：先以定向模擬測試完成第 1、4、5 項，再驗證多人事件與視覺層第 2、3 項，最後新增單位後重跑同步／回放及全套核能攔截矩陣。上述六項目前都不得標為完成；B-2、AI 多波次與既有 exact-SHA 失敗仍以各自測試結果為準。

2026-12-31 本機驗證紀錄：B-2 飛越定向案例 9/9 通過，`npm run build` 通過；三項多波次／AI 核防線測試仍失敗，包含邊界場景未觸發第一波核警報、後續波次攔截編隊未能保全，以及 AI 第二波警報未觸發。補入失敗診斷的投放線幾何後，`strait/0s/x25` 在 6.10 秒由 ingress 轉 pass 時，沿線 −428、偏線 56、航向差 2.35 rad；30 秒末仍在 ingress，沿線 −82、偏線 227、航向差 −2.638 rad，目標進場點投影已在飛機後方約 413。這說明寬鬆 turn-radius 捕捉會在飛機反向／嚴重偏線時放行，而延後漏投重算至遠端航點又會讓 B-2 停在航點；兩種單獨改法都不能保留。測試失敗訊息現在包含沿線、偏線、航向差與航點剩餘距離。另修正 forward-runway 特例：只有飛機實際飛離轉向點至少 3.5 個 B-2 轉彎半徑，才可直接接 pass；原本只檢查航點離爆心距離，會把「航點就是目前位置」誤判成已飛完跑道。這使新的轉向／進場定向案例通過，但沒有解決邊界多波次案例。把攔截預約由 10 秒延長到 30 秒亦未使後兩波存活，已撤回；失敗不是單靠延長保留時間可解。下一步需把「轉向完畢且可控地進入釋放線」做成明確幾何捕捉，而非只用到 entry 的距離閘門。工作樹程式仍有未提交候選修改；公開 `main`／Pages 仍為 `4304c4eaf58ae4310af7e90eb278a0f91cf438ac`，本輪沒有推送。

2026-12-31 B-2 進場對準與偏線恢復（實作候選、未驗收）：靜態追查發現固定翼可能越過 entry 仍偏離 24 單位釋放走廊，或接近 entry 時大幅背向鎖定投放線。前者會清除舊導航快取並依飛機當前位置重算 pass heading／turn-in；後者在距 entry 2.5 個當前轉彎半徑內先切換到半徑一致的轉向弧，對準原通過線後再進場。公開 `4304c4e` 的 B-2 正上方接令失敗另定位出 runway guard 把「目前離終點的距離」當成「已飛離轉向點距離」，剛下令時反而最容易觸發。現在依目標相對爆心的鎖定通過線投影辨識前向跑道；只有抵達跑道終點（已進入移動捕捉範圍）才安裝第二段掉頭／對準弧，完成後再進場捕捉。核彈仍只由實際掃掠線段越過爆心觸發。AI 初始 turn-in 與每 tick 飛行也統一使用邊界轉彎半徑。新增越過 entry 偏線、近 entry 大角度背向兩個狀態案例，並強化正上方接令測例在 pass 入口量航向差；尚未驗證多波次警報／攔截，也未跑統一測試/build；仍是未發布候選。

2026-12-31 B-2 轉向弧交接續修（候選、未驗證）：部署後驗收 #90 顯示無機場撤離任務跑滿 60 秒仍留在 `turn` 階段；檢查發現固定翼沿轉向弧接近 waypoint 時可能永遠進不了 24 單位的精確距離門檻。候選改用「距航點不超過 1.5 個任務轉彎半徑，且航向與鎖定 pass 差不超過 1.5 rad」交接進場；forward-runway 特例仍先沿跑道到捕捉範圍，再安裝第二段掉頭弧。新增該卡住狀態測例草稿；未執行測試、build 或部署，不能判為修復。部署基準仍是 `4304c4e`，exact-SHA run `52801247470` 為 658/672 通過、14 失敗；公開版未改動。

2026-12-31 B-2 #90 捕捉包絡校正（候選、未驗證）：再核對 turn 捕捉門檻時發現一般地圖的任務轉彎半徑只有 24，但機體物理轉彎半徑是 200；上一候選的 1.5 倍任務半徑僅 36，無法捕捉 #90 的末態（距航點約 279）。現在一般 turn waypoint 與 forward-runway 終點都以 `max(任務半徑, 機體物理半徑) × 1.5` 作捕捉範圍；一般 turn 仍要求相對鎖定 pass 航向差不超過 1.5 rad，forward-runway 捕捉後安裝第二段掉頭弧。新增兩種包絡案例草稿。僅靜態覆核與 `git diff --check`，未跑測試/build/deploy；修改仍是候選，不能宣稱 #90 已解。

2026-12-31 Isles #555 登船預約過早釋放（候選、未驗證）：部署失敗案例把運輸船放在本島約 200 單位岸距，乘客已預約，但船沒有目標航點；原 stale guard 以岸距大於 160 直接清除預約，未走到 210 單位可登船岸點搜尋。候選只在「船仍位於乘客所在同一座島、岸距不超過 230」時保留無航點預約；鄰島與更遠船仍按 stale 規則清除。這與同島可達岸點候選尺度對齊；案例要求替代岸點在 210 內，並新增鄰島無航點船仍清除舊預約的反例草稿。未跑測試/build/deploy，#555 未驗收。

2026-12-31 Isles #573 目的島岸點重試續修（候選、未驗證）：長局末態顯示 worker ferry 已離開中心中繼，卻長期持有目的島 sea approach 及 coast escape 狀態；失敗快照當時 progress 已不存在、retry 尚差 8 ticks 到期，但 coastEscape 已停滯 190 ticks。現在目的島航點在 retry 到期、progress 180 ticks 無進度，或 coastEscape 存續 180 ticks 任一條件成立時，排除舊航點後沿目的島搜尋替代安全海上接近點，並清掉舊 A*／progress／retry／coastEscape；沒有替代點時保留 destination region，下一 AI 回合再挑。新增按「無 progress、retry 尚未到期、coastEscape 已停 190 ticks」重現末態的換岸案例，並要求 cargo 留船；未跑測試／長局/build/deploy，#573 未驗收。
2026-12-31 #456 checkpoint 丟失攔截機診斷分層（候選、未驗證）：Pages 原始失敗日誌確認 `restoreCheckpoint()` 回傳成功，但還原後以 ID 查找時奇數 ID 的三架攔截機不存在；不是保留單位上預約欄位變成 null。程式靜態路徑是完整複製 `snapshotState().units`，且還原後整體狀態雜湊必須相同，暫無可支持的修補根因。回歸案例現先斷言 full checkpoint 的首波六個單位 ID 與 reservation 欄位，再斷言還原後單位清單與欄位，將快照生成及還原分層定位。未執行測試；下一輪候選驗收須先看新增的 checkpoint payload 斷言是否失敗，不能先假定是還原器。

2026-12-31 Pages exact-SHA 失敗盤點：GitHub Actions run `52825452662` 對公開基準 `07dfc7e323b3f61a3cb4fcfd9bce8167cd93cd99` 執行 678 項測試，655 通過、23 失敗；後續 gate 因此跳過。失敗為 #95、#429、#430、#432、#436、#442、#443、#445、#448、#451–#461（核打擊／攔截）、#470（自然長局攔截機補充）、#559/#560/#578（群島登船／前哨）。#95 的原始末態顯示第二次打擊 B-2 在 `(685.3,602.8)` 持續停在 `turn` waypoint `(661.5,643.7)`，heading `-2.785`，約 86 秒未移動，剩餘續航降至 13.2 秒後取消任務返航；這是實際行為缺口，不是測例時間太短。#461 的自然長局末態為 2 架攔截機、佇列空、尚有 29 人口與 689 金屬／404 燃料，指出防線補充被其他預留規則卡住。#578 末態則是四名工人留船、船長期朝中心 waypoint `(1540,980)`、無路徑進度且岸逃狀態停滯 190 ticks。現有工作樹已針對這些根因加入 B-2 寬轉向捕捉／明確 runway 階段與 heading 鎖定、核防守補機預留旁路、群島安全登船岸點與停滯換岸重試；#559/#560 還調整了失敗基線指出不成立的測例岸距／地圖 fixture。這些都仍是候選，沒有新的測試或 exact-SHA 證據，不能把 23 項標為已解；下一個可發布 SHA 必須重跑完整 678 項與後續多人、平衡、核能、八席及 Worker gates。

2026-12-31 #473 核能長局人口卡住補查（候選、未驗證）：部署末態顯示人口只剩 2 格、B-2 需保留 11 格，AI 多次呼叫訓練但全被人口上限拒絕；住房排程卻在任何未完工民居已有一名施工者時停止呼叫建造邏輯，而該邏輯本身可把未完工民居補派至三名工人。候選移除這個過早停止條件，並新增近人口上限且已有一名施工者時應補足三人的回歸案例。此根因由程式控制流可確認，但是否消除 #473 仍需下一個公開 SHA 的完整測試與核能長局驗收；未執行本機測試、build 或部署。

2026-12-31 exact-SHA run `52878948260`（`d45d6ad7b29a022204d4f5bdb1add30f6c171332`）補出回歸：低油量時固定原通過 heading 後，#90 無機場撤離及 #95 第二次打擊由前版通過退回未能進入核倒數；#90 末態在 ingress `(1058,1613)`，aim `(1000,1000)`，尚有 33 秒續航。候選撤回這個鎖航向變更，恢復依目前位置重算進場；#438 邊界案仍需在下一次完整驗收確認。#95 原錯誤診斷曾輸出整段約 300 筆航跡，可能遮住後續 TAP 結果；現在改記錄前 5／後 8 筆與總數，確保完整失敗清單可讀。此 run 的公開頁、Chromium、Signal Worker join、雙端 P2P smoke 通過；unit/service step 失敗，後續 gates 跳過，不能視為整套驗收結果。候選未再部署。

2026-12-31 exact-SHA run `52881609896`（`d8793127e954cdd11bfba698eaa1abd29488179f`）完整跑出 683 項：662 通過、21 失敗；公開頁、Chromium、Signal Worker join、雙端 P2P smoke 全通過。#90／#95 低油量修正後恢復通過；#108 B-2 在核爆後已死亡（末態 HP -757，距返航機場約 1,087），#205 困難 AI 三塔未全完工，B-2 路線 #428/#429 的實際 `runway` stage 與舊測例期待 `turn` 不符，#430 失敗快照是無效的手造航向／航點組合，#438 邊界投放仍因續航不足返航，核攔截與自然核長局 #444–#480 多數未收到倒數，#473 仍在 82/84 人口、B-2 訓練全被人口 gate 擋下，#562/#581 群島登船／前哨未完成。新加的 #515 住房補派測例過度要求恰好三人，實際 AI 另派工後為兩人；下輪改成至少補派一名並把長局民居、工人狀態列入失敗快照。下一候選修訂 #428/#429 為依 `runway` 清場語意驗收、重建 #430 一致幾何 fixture，並補 #108 爆炸當刻位置與 #205 工地／施工者診斷；完整 683 項 TAP 已可讀，尚未通過完整驗收。


2026-12-31 #460 攔截 forecast 時序修正（候選、未驗證）：`aiRespondToNuclearWarning()` 在當前 tick 的單位更新後執行，但 forecast 第一步代表下一個 live tick；先前使用當前 tick parity 與當前時間估算移動速度、震波攻擊計時及空中盤旋相位。候選改用 `futureTick` 推算下一個模擬 tick，對齊 defender／B-2 更新順序與盤旋相位。`node --check src/v2/sim.ts`、`git diff --check` 通過；未跑測試、build、部署或 Pages 驗收，不能宣稱 #460 已修好。零付費方案維持免費 STUN／直接 P2P，受限 NAT 明確提示；不啟用付費 TURN。

2026-12-31 零付費多人文件口徑收斂：README 與多人驗收報告現在明確表示不提供付費 TURN，relay-only／受限 NAT 中繼不列 release gate；多小時與不同 ISP／地區覆蓋仍是未完成驗收。報告中的 provisioning 章節改成歷史研究，不再保留建立 key／寫 secrets 的操作步驟。`git diff --check` 通過；未跑測試、build 或部署。

2026-12-31 #460 projectile forecast 精度續修（候選、未驗證）：舊 forecast 以一個固定相對速度估算投射物命中時間，無法反映 B-2 航線轉彎後每 tick 改變的追蹤方向。現改為保存預測彈體位置，在 defender 與 B-2 完成該 tick 移動後，按正式 projectile loop 使用 470 速度追蹤 B-2，並沿用 `distance <= step + 4` 命中容差與爆炸前 deadline。固定相對速度仍只作保護建築 hold-fire 的保守位移上界。`node --check src/v2/sim.ts`、`git diff --check` 通過；未跑測試/build/deploy，#460 仍未驗收。

2026-12-31 #460 停火包絡核震邊界（候選、未驗證）：逐 tick projectile forecast 已對齊實際追蹤方式後，再核對安全停火距離；原估算沿用當下 `movementSpeed()`，若 B-2 位於剩餘時間較短的核震區，彈體飛行途中核震可能結束、B-2 回復正常速度，原包絡會低估墜機位置。forecast 與 live hold-fire 現改用 B-2 依勢力 mobility 計算的無震速度上界；非核震狀態數值與既有估算相同。語法／diff 靜態檢查通過，未跑測試/build/deploy；三地圖三波仍待驗收。

2026-12-31 #460 上界常數收斂（候選、未驗證）：forecast 與 live hold-fire 先前各自重複計算 B-2 無核震速度；現在共用 `nuclearBomberSpeedUpperBound(team)`，由單位基礎速度、地圖尺度及勢力 mobility 產生同一上界，避免後續調整只改到其中一條路徑。只做靜態語法／diff 檢查，未跑測試/build/deploy。

2026-12-31 #460 既有追蹤彈歸屬檢查（設計限制，後續證據已推翻）：`Projectile` 快照原本只有 `targetId`／`fromTeam`，沒有來源單位 ID；`canCloseWithinWarning()` 因此不把既有在途彈歸給單一 interceptor。後續按正式 update 順序確認 AI 警報回應在當前 tick 投射物更新之前，故當前 tick 已發射的彈體必須納入。候選已新增可選 `sourceUnitId`，登錄並驗證 checkpoint 欄位，協定升至 v16；對盟友彈體保留來源，對可見敵方彈體剝除來源避免洩漏，再按來源逐架預測在途彈。v15 舊存檔仍可遷移，含 v16 欄位卻標為 v15 的存檔拒收。僅做語法與 diff 靜態檢查，未跑測試／build／部署，#460 未驗收。多人服務仍維持零付費硬限制：免費 STUN／直連；不得配置付費 TURN、訂閱或可能自動計費服務。

2026-12-31 #460 停戰命中 deadline 修正（候選、未驗證）：靜態比對 `damage()` 與 projectile loop 確認停戰中的投射物碰撞會被消耗，但 `damage()` 直接返回；B-2 的核倒數也在停戰中凍結。forecast 原本可能把停戰中的命中當有效火力，並用未延後的爆炸 deadline。候選現在於當前 tick 丟棄停戰命中、未到期的追蹤彈可跨停戰保留，並依 `ceasefire.endTick` 推算有效命中 tick 與倒數延後；預投彈航線則在預估 release tick 後計算剩餘停戰延遲。`node --check src/v2/sim.ts`、`git diff --check` 通過；未跑測試、build、部署。最新 Git／Pages 仍為 `75beb05`／`a1818ea`，最新完整驗收仍 680/684；16 條 dirty paths 保留。

2026-12-31 #460 傷害與死亡邊界靜態覆核（候選、未驗證）：把 `damage()` 與核攔截 `requiredHits` 原本重複的 COUNTERS、勢力、科技及目標防禦計算抽成 `calculateDamage()`，讓每機火力門檻直接使用正式結算值。逐項核對 B-2 HP 840、截擊機 24×1.5＝36、六機各 4 發共 864；B-2 被擊落會在 projectile impact 當 tick 以飛機位置引爆，而倒數歸零在同 tick projectile loop 之前結算，forecast 已用前一個 0.05 秒步截止。live／forecast 同樣以無震速度上界和追彈距離 hold fire，未找到能讓己方建築落入致死半徑的靜態反例。`node --check src/v2/sim.ts`、`git diff --check` 通過，未跑測試／build／部署；#460 仍待 exact-SHA 驗收。下一步移至 #461：追查 strait 三波案例中已承諾 roster 是否與 live 可達／射擊一致。

2026-12-31 #461 committed target 靜態分歧修正（候選、未驗證）：原始 exact-SHA #461 只證明 strait 三波跨圖案例未能擊落全數 B-2，沒有逐機 runtime trace。程式追蹤發現一般 combat auto-acquisition 每 4 ticks 會直接改寫 interceptor `targetId`，即使 `nuclearDefenseTargetId` 已承諾另一架；AI response 只在 tick 尾端重設目標，不能阻止該 tick 的短暫錯目標／射擊。現讓一般自動索敵略過具有核防預約的 interceptor；AI strategy pass 已有同樣 reservation exclusion。`node --check src/v2/sim.ts`、`git diff --check` 通過；未跑測試／build／部署。下一步核對 B-2 被擊落後 10 秒 reservation expiry 與 4.5 秒波次交接。

2026-12-31 #460 protocol-v16 接線靜態覆核：`main.ts` 的本機存檔鍵為 v16，保留 v8–v15 載入遷移；P2P hello、peer 版本表、開始快照、接手快照均拒絕非 v16 活動房間；checkpoint delta 與 base checkpoint 都要求 v16。`sourceUnitId` 已列入 projectile snapshot registry、驗證整數 ID，v15 帶入該新欄位會拒收；分席快照只向盟友保留彈丸來源，敵方可見彈丸會移除來源 ID。`node --check src/v2/sim.ts`、`node --check src/v2/main.ts`、`git diff --check` 通過。接線靜態檢查不等於 #460/#461 測例通過；下一步回到 #460 三波失敗案例追第一個靜態可證分歧，不執行測試/build/deploy。

2026-12-31 #460 三波攔截續查：對照 `aiRespondToNuclearWarning()` 預測與 `update()` live 路徑，確認目前候選在直接追擊的射程門檻、interceptor 核防加速、攻擊盤旋半徑／偏心中心、冷卻遞減、hold-fire 安全包絡、飛機更新相對次序及 guided projectile 速度／碰撞容差使用相同值或更保守上界。此為局部靜態對照，尚未逐項證明 `move()` 所有邊界／航點狀態等價，也未定位 #460 失敗根因；沒有基於猜測改玩法。下一步只追 B-2 release／runout／orbit 狀態轉換及核爆觀察窗。未跑測試/build/deploy。

2027-01-01 #460 B-2 pass-miss 時序候選修正：live B-2 在每 tick 移動前檢查 `b2MissionMissedRelease()`；forecast 原在 B-2 移動後才檢查，會沿舊 release waypoint 多走一個預測 tick。現將 miss 判斷移到 forecast 的 B-2 movement 前，並放在依 `fairOrder()` 決定的 interceptor 更新之後／之前相應位置；命中本 tick 的 B-2 仍按原順序處理。這是 forecast 精度修正，尚無證據證明它單獨解決三波失敗。`node --check src/v2/sim.ts`、`git diff --check` 通過；未跑測試/build/deploy。下一步核對 runway／turn／ingress／pass 交接及 pass miss 後當 tick 轉換是否完整一致。

2027-01-01 #460 ingress re-turn handoff 候選修正：live B-2 在接近 ingress 但 heading delta >1.2 且燃料充足時，改建 runway／turn waypoint 後立即結束當 tick；forecast 原卻繼續移動向舊 ingress，且可能在 heading delta 1.2–1.5 時直接捕捉 release pass。候選現與 live 一樣 rebuild 航點並跳過 B-2 本 tick 移動；後續仍按 fairOrder 更新 interceptor。移除已不用的 `forcedTargetDestination`。`node --check src/v2/sim.ts`、`git diff --check` 通過；未跑測試/build/deploy，這些時序差異仍不證明三波失敗已解決。下一步比對倒數末 8 秒的安全機場進場分支及其對 forecast 的影響。

2027-01-01 #460 countdown 末段返場 forecast 候選：live 倒數最後 8 秒會在安全時從 runout/orbit 切到 `airServiceApproachPoint()`，舊 forecast 一直留在 egress orbit。抽出 `safeNuclearServiceApproach()` 讓 live／forecast 共用安全幾何，forecast 在有效倒數 ≤8 秒時沿可用 approach 點移動，並納入 B-2 countdown 的 ceasefire freeze；`advanceTargetToward()` 對齊 gap=8 到達門檻與近爆心大轉彎避讓。語法／diff check 通過，未跑測試/build/deploy；這仍未證明 #460 三波通過。下一步靜態覆核 stop gap、轉向避讓及停戰 tick 算法。

2027-01-01 #460 runout threshold handoff 候選修正：`b2NuclearEgressRunout()` 的可見 waypoint 在投放軸 runout threshold 外 80 單位，而 live `flyNuclearEgress()` 到 threshold 即結束 runout；forecast 原等 waypoint capture 才進 orbit／返場。現在 forecast 按投放航向的 `along >= runout` 在 B-2 下一次 unit update 前切入 egress，runout 仍以 farther waypoint 為靠近目的地；無機場時在 live 真正離開 runout 的 tick 以當前位置建立並鎖定 hold centre，不再用 waypoint 估計。直接飛向 orbit centre 改用 live gap=`orbitRadius*.72` stop-distance 模型。`node --check src/v2/sim.ts`、`git diff --check` 通過；未跑測試/build/deploy，不能宣稱 #460 三波已通過。下一步逐 tick 覆核此 handoff 與安全返場候選。

2027-01-01 #460 egress movement 靜態覆核：`safeNuclearServiceApproach()` 沿用 live 進場點／blast proximity／turn diameter／segment clearance 判斷；`advanceTargetToward()` 對照 live `move()` 的 `gap+1` 早停、forward/lateral stop-distance、B-2 turn budget 及倒數近爆心避轉。runout along threshold 在模擬 B-2 movement 前檢查，跨閾值後下一 tick 才切換，符合 live `flyNuclearEgress()` 的 return 次序。只作靜態對照，未證明 #460 三波通過；`node --check src/v2/sim.ts`、`git diff --check` 通過，未跑測試/build/deploy。下一步追 `strait/0s/x200` hold-fire 與有效攔截時間窗。

2027-01-01 #460 orbit phase 差異撤回（靜態覆核更正）：雖然 live 與 forecast 傳入 `airOrbitAngle()` 的 `baseAngle` 表達式符號不同，但 helper 目前完全不使用 `baseAngle`，而是由單位相對圓心的當前位置計算角度；對預測位置沒有影響。已撤回一行無效程式修改，前筆所稱逆向盤旋 phase 根因作廢。接著比對 live `move()`：interceptor 是 air domain，`canTraverseFallout()` 直接允許、`blockingBuilding()` 對 air 回傳 null，A* blocker gate 不成立；盤旋中心、半徑、turn budget、stop distance、world clamp 與航向更新都與 forecast 對應。讀取既有 exact run `52929324358`，#460 僅回報 `strait/0s/x200` 目標存活 assertion 失敗，該 SHA 沒有命中／射擊時間線。當時工作樹測例已有 assignment timeline 與 hit/projectile count，但缺逐架攻擊狀態；後續已補 attackTimer、距離／射程、停火建物及在途彈位置診斷（詳下一筆）。零付費連線維持硬限制。未執行測試/build。

2027-01-01 #460 runtime failure snapshot 補強（診斷候選）：三波分組案例每秒 checkpoint 現記錄每架 interceptor 的 attackTimer、與指派 B-2 的距離／是否在 240 射程內、依 live relative-speed safety envelope 會觸發的友軍建物 ID，以及該機尚在途 projectile 座標；保留既有 bomber／reservation／hit timeline。geometry 用同一個 470 projectile speed、B-2 faction mobility、260 lethal radius、building radius 和 0.05 秒 tick 上界。`node --check tests/v2.test.mjs` 與 `git diff --check` 通過，沒有執行測試或 build；診斷內容尚未由 runtime failure 驗證。

2027-01-01 #209／#461 cross-diff 靜態覆核：失去存活空軍場時材料 reserve 用於重建空軍場；存活完工場存在時 reserve 關閉，警報補產可略過核能／空軍未來名額 reserve，但仍受實際資源與人口 cap 限制。新 B-2 核航線、玩家取消、續航取消、倒數爆炸均重置 B-2 的 `nuclearDefenseGroupCommitted`；攔截器 reservation 是另一欄位並由 warning expiry／目標失效路徑釋出，兩項候選未發現共享旗標或交叉清除風險。另修正多人報告：舊 TURN key／relay-only provisioning 文字標為歷史、從目前待辦與 release gates 移除，保持零付費硬限制。這些是靜態覆核，沒有測試／部署證據。下一步靜態覆核 #460 protocol v16 的 `sourceUnitId` 在 checkpoint、差量與分席遮罩中的相容／隱私路徑。

2027-01-01 #460 protocol v16 source attribution 靜態覆核：projectile registry 與 delta 都列入 `sourceUnitId`；checkpoint restore 接受舊 v8–v15 無此欄位資料並拒絕錯標舊版本卻帶新欄位；本機 key、P2P hello、start/handoff checkpoint 和 resync 都要求 v16。`checkpointFor(team)` 保留友軍彈來源，只對可見敵彈剝除來源，隱藏敵彈連彈體都不送。現新增一個未執行的分席快照案例覆蓋 friendly／visible enemy／hidden enemy 三種情形。`node --check tests/v2.test.mjs` 與 `git diff --check` 通過；沒有測試/build/deploy 證據。另將 multiplayer verification report 中的歷史 TURN provisioning／relay-only instructions 收斂成「已拒絕、不屬目前待辦」，不再要求 key、secrets 或付費 relay。

2027-01-01 #209 施工餓死假設覆核（靜態）：無存活機場時，緊急機場維護先於一般未完工建築處理，最多補到 3 名施工者；已綁失效機場的工人可重派，其他建築不會挑走仍綁定工地的工人。沒有找到機場工人被其他工地反覆搶走的路徑，因此不作猜測性改動。長局根因仍需從完整驗收診斷判定是資源、合法工地、workpoint 或移動路徑。零付費限制仍為硬門檻：多人只用免費 STUN／直連，不建立 TURN 付費依賴。

2027-01-01 零付費 ICE 入口收斂（候選未驗證）：靜態審查發現匯出的 `resolveRtcConfiguration()` 雖非正式連線路徑，仍接受 TURN URL 與 `relay` policy；正式 `rtcConfiguration()` 已不讀 `VITE_ICE_SERVERS`，且 Worker `/turn-credentials` 固定 503。現在 helper 只接受 STUN URL、拒絕 relay policy，網路 E2E 斷言同步改為拒絕 TURN／relay。另把多人驗收報告中一條「設定 TURN 後才可通」的歷史說法修成目前零付費邊界，並將改善計畫內舊 TURN 憑證／relay 建議標明已撤銷、不可執行。`node --check tests/v2-network-e2e.mjs`、`git diff --check` 通過；未執行測試/build/deploy。下一步回到 #460 forecast／live 對照，繼續找可證明的三波攔截差異；候選全部收斂前不發布、不驗收。

2027-01-01 #460 fairOrder 順序來源收斂（候選未驗證）：forecast 原自行重寫正反 roster 比較，雖與 `fairOrder()` 當前公式一致，仍可能日後漂移。新增 `fairOrderIndexBefore()` 並讓 forecast 使用它；補奇／偶 tick 測例直接比較 helper 與 `fairOrder()`。`node --check tests/v2.test.mjs`、`git diff --check` 通過；未跑 test/build/deploy，不能宣稱三波修復。

2027-01-01 Pages 發布前測試閘門（候選未驗證）：現行 workflow 原在 Pages 已發布後才於 exact-SHA validation 跑 `npm test`，失敗無法阻擋上線。已把 `npm test` 移至 Pages build job、artifact 上傳與 deploy 之前；部署後仍保留公開 HTML／資產 hash、Playwright smoke、live P2P、快照與矩陣驗收。移除 post-deploy 重複的 `npm test`，讓同一 commit 的單元／服務測試只跑一次。尚未觸發 Actions，未驗證 YAML/CI 執行結果；目前不部署此候選。

2027-01-01 #460 forecast step 對齊（靜態）：`src/v2/main.ts` 用 accumulator 每次呼叫 `game.update(.05)`；`RTSGame.update()` 把 dt 上限設為 .1，但正式主迴圈固定送 .05，#460 forecast 亦用 `.05`。因此 variable-dt 不構成目前線上路徑的 tick 差異。尚未找到 hold-fire／到位時序根因；下一步只對照 live fixed-wing attack-orbit branch 與 forecast 的射擊窗口，未跑測試/build/deploy。

2027-01-01 #460 攻擊盤旋幾何共用化（候選、未驗證）：新增 `interceptorNuclearOrbit()`，讓 live 攻擊與攔截預測共用進場半徑、盤旋半徑與偏心中心計算；截擊機對 B-2 以外的攻擊路徑保留既有公式。靜態核對兩端使用相同的單位碰撞半徑、射程及最近己方完工機場／HQ 參考點。`node --check`（sim 與相關測例）、`git diff --check`、兩個 Pages workflow YAML parse 通過；沒有執行測試/build/deploy，不能宣稱 #460 三波驗收已通過。零付費維持硬限制：只用免費 STUN／直連，不啟用 TURN、訂閱或可能自動計費的服務。下一步需先完成開發候選，再按既定發布流程用 exact Pages SHA 驗證。

2027-01-01 #460 停戰後投放預測 deadline 對齊（候選、未驗證）：靜態比對 `projectileImpactDeadline()`、forecast 的 `while` 上界與 live B-2 倒數結算時序時，發現 pre-countdown route 若在停戰中越過 release corridor，deadline helper 會延長到停戰後，但 forecast loop 仍在 `releaseElapsed + 15s` 停止。現讓 forecast loop 上界取同一 impact deadline（加回其爆炸 tick），避免模擬在有效攔截窗結束前提早停止。這個分支不等同於無停戰的原始 #460 failure，不能據此宣稱三波案例已修好；未跑測試／build／部署。下一個靜態動作是驗算 ceasefire release tick offset 與 live freeze tick 數。

2027-01-01 Pages validation 順序核對：工作樹中的 Pages workflow 只負責 production build、artifact 與 secret scan 後發布；post-deploy workflow 會先比對公開 HTML／資產與同一 SHA，再執行 `npm test` 和其餘 unified gates。已把 `npm test` 放在公開 SHA 比對後、瀏覽器 E2E 前，避免單元測試失敗時仍把後續昂貴 E2E 當成有效驗收。workflow 只做 YAML 語法審閱，未觸發 Actions、未部署；公開 SHA 仍 `a1818ea8e52f9a73cb887d35e2a1f7e5a8dd882d`，最後完整驗收 run `52929324358` 仍 680/684，失敗 #209/#458/#460/#461。保持零付費：只用免費 STUN／直連，不建立付費 relay 或自動計費服務。

2027-01-01 #460 ceasefire deadline offset 靜態覆核：live `startCeasefire()` 以 `endTick=startTick+durationTicks`，update 先遞增 tick、在 `tick>=endTick` 清停戰，再進單位 loop；forecast 從目前 tick 的 unit loop 尾端開始，故未來凍結 tick 數為 `max(0,endTick-currentTick-1)`。若 release 位於未來第 N tick，release 後凍結數正是 `max(0,endTick-currentTick-N-1)`，與 `releaseCeasefireDelay` 使用的 `ceasefireTicksUntilEnd-round(releaseElapsed/.05)-1` 相同。release 當 tick 先完成 B-2 航線、下一 tick 才扣倒數；有效最後命中 tick仍比爆炸 tick早一格，forecast loop 上界以 `impactDeadline+stepSeconds` 包含爆炸 tick但不把該 tick命中算成功。此為公式／順序靜態證據，未跑測試或 runtime；#460 原始無停戰案例仍未定位根因。下一步轉回 #209，核對長局診斷能否區分機場 reserve、工人和合法站點失敗。

2027-01-01 #209 未完工空軍場奪工優先序修正（候選、未驗證）：長局 diagnostics 已能記每次 airfield maintain 的 affordability、precheck、候選地點／拒絕原因、validator／workpoint、工人任務與 route、site progress 和 wallet；每分鐘與狀態轉折保留樣本，無需重複加欄位。追 `aiTurn()` 發現 emergency call 先建 airfield 後，`unfinishedTypes` 卻仍將 nuclear-plant、mech-yard、outpost 排在 airfield 前；在核能／外島設施佔用施工者時可能延誤唯一空軍場。現令 era 3 以上且沒有完工 airfield 時，unfinished airfield 排第一；預算 reserve 仍維持「工地已存在便不重扣材料」，worker assignment 和正式施工規則不變。尚待靜態追查同一 turn 的後續奪工路徑；未跑測試/build/deploy，不能宣稱 #209 修復。

2027-01-01 #209 同一 AI turn 工人路徑覆核與回歸案例（候選、未驗證）：`unfinishedTypes` 先依 priority 呼叫 `aiMaintainBuilding()`；airfield 分支綁工後，後續採集 worker 清單排除 `buildingId`，其他建築的 `eligibleWorker()` 也不接手 airfield 工人，故未找到同 turn 後續奪工分支。新增 `tests/hard-ai-expansion.test.mjs` 案例：era 3、unfinished airfield／nuclear plant／mech-yard／outpost 並列、三名可用 worker，要求三人都先綁 airfield。未跑測試，需在部署後 exact-SHA 統一驗收。

2027-01-01 #458 exact failure fixture 與候選觀察窗靜態比對：run `52929324358` 的已部署 SHA `8c3a22a` 在第二個 B-2 開始完整 warning 後只觀察 `220×0.05=11` 秒，短於共用 `NUCLEAR_COUNTDOWN_SECONDS=15`，故 1/2 explosion 不能證明第二枚武器未結算。未發布候選改為 `ceil((15+1)/.05)=320` ticks；failure run 精確 fixture 與候選計時已核對，尚無新 runtime 證據。

2027-01-01 #209 priority fixture 靜態路徑核對：新測例清除 AI workers 後建立三名 idle builder、era 3、unfinished airfield／nuclear-plant／mech-yard／outpost，再呼叫完整 `aiTurn()`；unfinished list 含四項，`emergencyAirfieldIncomplete` 讓 airfield 排第一，三名 worker 由 airfield 的三 builder slots 綁定。之後其他 unfinished facility 的 `eligibleWorker()` 和 resource worker list 都排除已有 `buildingId` 的三人。僅 source-flow review，未執行測例。

2027-01-01 #460 三波 fixture 波次時間修正（候選、未驗證）：原 `warningGap=0` 先等第一架 B-2 到倒數才生成第二架；實際警報間隔混入每架 ingress 時間，並非零間隔。現改成按指定 launch gap 發出三架 strike order，再共同等待各架 warning；記錄實際 warning tick 並要求相鄰間隔與設定差異不超過 0.75 秒。setup 中保持 B-2 1e6 HP，避免尚未全數警報時首波已被擊落；全部 warning／六機分組確認後一併恢復標準 HP，統一開始 12 秒防線觀察。setup 期間仍收集爆炸事件，hit samples 只從統一觀察期開始。這改善 0／2／4.5 秒案例定義，不代表產品攔截已修好；未跑測試/build/deploy。

2027-01-01 #460 live／forecast tick 順序靜態核對：`RTSGame.update()` 先按 `fairOrder(units)` 執行單位更新；截擊機在其 turn 扣 cooldown、移動並建立 projectile，B-2 在其 turn 扣核倒數，之後 `aiRespondToNuclearWarning()` 執行預約，最後 `fairOrder(projectiles)` 追蹤並結算命中。forecast 將既有彈在當前已完成的單位 loop 後先推進一次；未來逐 tick 按 `fairOrderIndexBefore()` 決定兩機先後，再將當 tick 新彈推進到 B-2 更新後位置，並把 B-2 爆炸 tick 排除在有效命中 deadline 外。此 source-flow review 沒找到次序差異，沒有 runtime 等價證據。未跑測試/build/deploy。下一步對照 live `interceptorNuclearOrbit()` 軌道進場／移動呼叫與 forecast 對應路徑。

2027-01-01 #460 攻擊軌道 live／forecast 靜態比對：兩邊共用 `interceptorNuclearOrbit()`；都以 unit target 的 weapon range 作射程 gap、最近己方完工機場（否則 HQ）作偏心中心方向、`airOrbitAngle()` 依目前模擬位置產生軌道點，並以 orbit radius 作固定翼 turn-radius override 持續飛行。forecast 使用預測位置重算入口與中心，符合 live 每 tick 重算；未發現可證明的軌道幾何差異。未跑測試/build/deploy；下一步核對 hold-fire 安全包絡和 projectile 首 tick 位移。

2027-01-01 #460 hold-fire／導引彈首 tick 靜態比對：live 與 forecast 使用同一 `nuclearBomberSpeedUpperBound()`、`STANDARD_PROJECTILE_SPEED`、building radius、致死半徑與 `+dt` 安全餘量；彈體按來源單位取回，保留各自 speed，對移動後 B-2 使用 homing 距離，首 tick 與後續 tick 都以同一 `distance <= step + 4` 判定。更新順序確認 forecast 在 AI 回應時先補做本 tick projectile update，之後每步等雙方依 fairOrder 移動完再追彈。未找到可證明的 hold-fire／首步差異；未跑測試/build/deploy。下一步比對 `requiredHits`、`calculateDamage()`、B-2 HP 歸零引爆與六機群組合計門檻。

2027-01-01 #460 damage gate 靜態比對：forecast 的 `requiredHits` 呼叫同一 `calculateDamage()`，包含 interceptor 對空倍率、勢力空軍傷害被動及 aviation 科技；`damage()` 每發也呼叫它，對載核 B-2 HP 歸零時即時引爆。六架分攤使用 `ceil(當前 HP／(6×每發傷害))`，各架個別模擬至該份額，總火力下界覆蓋當前 HP；HP 又限制在 B-2 最大值。AA 車走獨立輔助派遣，不佔 interceptor 六機 quota，因此它的 `requiredHits=1` 不會替代六架攔截組。未找到可證明的傷害／死亡結算差異；未跑測試/build/deploy。下一步核對預測內六機分配和實際 reservation／傷害累積是否一致，並保留原 #460 runtime root cause 未定位狀態。


2027-01-01 #460 reservation／火力分配靜態發現（待判因）：`aiRespondToNuclearWarning()` 對 active target 的 `nuclearDefenseTargetId` 只續期並增加 assignment count，不重跑 `canCloseWithinWarning()`；新派遣與超額轉組才會檢查可達／命中預測。這是候選診斷點，尚未證明會使已承諾 interceptor 錯過爆炸 deadline，也未證明解除能改善攔截，因此先追有效射窗變化與 quota 後果，不改 reservation policy。GitHub 最新 Actions 仍只有 2026-12-31 已知 run；無新 exact-SHA 驗收證據。未跑測試/build/deploy。

2027-01-01 #460 reservation 假設回對公開失敗 log：`gh run view 52929324358 --log-failed` 顯示只在 `strait/0s/x200` 的「all three targets should survive」assertion 失敗，沒有 interceptor assignments、warning ticks、hit trace 或 B-2 末態；因此無法用該次 run 判定 reservation 是否失效或短缺。現工作樹候選 fixture 已加入逐波 assignment／warning tick／每架攔截狀態及逐目標 hit trace，後續 exact-SHA 失敗才有證據測 reservation 假設。當前 `main` 最新仍是 2026-12-31 publish `52931534297`、validation `52931684469` cancelled；未有候選 run。未跑測試/build/deploy。


2027-01-01 #460 分組假設收斂：檢視 exact failing SHA `8c3a22a` 的 `tests/v2.test.mjs`，第 1、2、3 波各自的 `targetId===bomber.id` 六機 assert 均在最後 target-survival assert 之前；公開 failure log 明確落在 target-survival assertion，並非分組數量 assertion。這排除「初始六機名額沒有分到」作為該次直接 failure，不能排除已分組攔截機射擊失敗、目標附近擊落造成連帶爆炸，或 B-2 自然投放後引爆。候選新錯誤輸出已有每波 hit samples、爆炸座標與 tower HP，可在下一次 exact-SHA failure 分辨。仍無候選 runtime run；未跑測試/build/deploy。


2027-01-01 #460 爆點來源診斷補強（未執行）：三波失敗訊息現在列出 tower ID／座標／HP；每個核爆點到最近 tower（含是否在致死半徑內）、最近 B-2 末位、最近 `nuclearAim` 的距離；並保留逐目標攔截 hit samples、assignment timeline 和 mission state。可用「爆點貼近 B-2 末位」與「爆點貼近核瞄準點」辨識攔截引爆／正常落點引爆的候選模式，仍不把座標關係當作已驗證因果。`node --check tests/v2.test.mjs`、`git diff --check` 通過；沒有執行測試/build/deploy。


2027-01-01 #460 failure assertion 順序補充：exact-SHA 測例先通過 `bombers.every(unit=>unit.hp<=0)`，接著才在 target-survival assertion 失敗；因此最終時刻三架 B-2 都已死亡，不能單靠該條件判定它們全是由攔截擊落（自然投彈後仍存活的 B-2 也可能在觀察窗稍後被打死）。失敗確定涉及至少一棟 tower HP 歸零，爆炸發生時點／來源仍缺 hit timeline；新診斷同時輸出爆點對核瞄準點、B-2 末位與 tower 的距離，可區分時間線候選。


2027-01-01 #460 爆點／命令落點診斷修正：自然倒數引爆會在發送 explosion event 前刪除單位 `nuclearAim`，所以不能事後從 B-2 讀瞄準點。三波 fixture 現在於下達 strike order 時保存各波 `strikeAim`，失敗訊息以此不變的命令落點計算每個爆點距離；同時列 nearest tower／B-2 末位。這使自然落點爆炸與攔截擊落位置可作直接幾何比對，不依賴已清除單位欄位。`node --check tests/v2.test.mjs`、`git diff --check` 通過，沒有跑測試/build/deploy。

2027-01-01 #460 locked reservation 修正（候選、未驗證）：`aiRespondToNuclearWarning()` 現在每次續期既有攔截預約前也呼叫相同 `canInterceptorReach()` forecast；B-2 仍在活動名單但已無法在引爆期限前命中時，先釋放 reservation，再讓 AI 正常評估可用防線。若原組已無任何可用分配，清除 `nuclearDefenseGroupCommitted`，使下一次回應能重新分組，不把空組永久保留。考量回應每個 `.05s` 模擬 tick 都會執行，增加 1 秒 reservation revalidation 間隔，重用近期有效判斷，不在每 tick 重跑整段 B-2 forecast。新增未執行的單機 fixture，預約設定為距 1 秒重評估界線內，覆蓋遠距期限失效、攔截機 target 清除與空組解除。最新完整公開失敗仍為 run `52929324358` 的 #209/#458/#460/#461；其後 publish success、validation cancelled，沒有候選驗收。只作 source-flow review，未跑測試/build/deploy；本修正是否解決 #460 必須由後續部署 exact-SHA 統一驗收證明。

2027-01-01 #209 緊急軍運市場支出靜態核對：逐項追 `aiTurn()` 的金屬換木／食物換木、食物換金屬、木材換能源與 `train()` 直達路徑。緊急金屬換木使用 `aiCanSpendWithoutBlockingAirfield()`；一般交易 guard 以 `tradeReserve` 保留機場木、石、金屬。食物換木例外雖不檢查該 helper，但 `BUILDING.airfield.cost.food` 為 0，不會侵蝕機場預算，故未保留額外 guard，也不把它列為根因。此為靜態覆核，未證明 #209 長局失敗已修好；仍需後續 exact-SHA 驗收診斷。

2027-01-01 #461 exact failure 回看：run `52929324358` 的第一個 #461 失敗是 12 秒觀察窗結束時 `bombers.every(unit=>unit.hp<=0)` 為 false；沒有 hit、彈體或末態位置資料，不能從該次 run 判定是哪一波、哪個攔截器或航線步驟造成漏攔。未發布候選已擴充逐架攔截狀態、逐目標 hit samples 與每秒 assignment timeline；目前沒有新 runtime evidence，未再改核防政策。後續 exact-SHA run 必須保留這些失敗診斷，才能把程式根因和測例時窗區分開。

2027-01-01 #209 ferry-reserved builder static gap（candidate, unverified）：`aiBuildBuilding()` 的 emergency airfield reclaim flow called `releaseFerryReservation()`, but `aiEligibleAirfieldBuilder()` rejected every worker with a `boardTargetId`, making the reclaim path unreachable for unboarded ferry reservations. Eligibility now permits that worker only when era 3+ has no surviving airfield; the existing release flow clears worker reservation and unused transport target/destination. Added an unexecuted regression draft. This proves a code-path gap, not the unique cause of run `52929324358`; no test/build/deploy was run.

2027-01-01 #209 same-turn priority review: `aiTurn()` requests emergency airfield construction before other unfinished sites, then sorts unfinished airfield first. Workers bound to that site are excluded from the later ordinary worker pool; other building assignment requires an unbound worker, and threat evacuation skips builders. No same-turn path was found that steals the last airfield builder after assignment. Static exclusion only; #209 remains unverified.

2027-01-01 #458 reservation lifecycle review: `aiRespondToNuclearWarning()` rebuilds its defender set from living units each tick; a defender whose reserved B-2 dies is released through `releaseNuclearDefenseReservation()` with target and navigation caches cleared. The surviving first-post defender remains committed while the second warning receives a fresh six-plane group; committed-group capacity and reserve allocation show no static path that drains the second line in this fixture. No runtime claim; the original 11-second observation window remains a separate test-timing defect.

2027-01-01 #460 synchronous blast-source instrumentation (candidate, unexecuted): the test now wraps `explodeNuclear()` and records an exact-position B-2 already at hp<=0 as `b2-destroyed`, or a still-living bomber whose saved command aim matches the call as `strike-aim`, with tick/time/position/countdown. This follows `damage()` and countdown call order and is included in the tower-survival failure text; no test, build, or deployment was run, so no actual cause is claimed.

2027-01-01 #460 wrapper-chain coverage static review: `explodeNuclear()` can enqueue secondary nuclear blasts internally, so one wrapped call is not guaranteed to match every emitted event. The test now retains raw source coordinates and reports nuclear events with no wrapper-coordinate match as `unmatchedExplosionEvents`; setup and observation drains both pass through the same recorder. Static source coverage only; no runtime trace or tests.


2027-01-01 零付費／施工 UI 靜態盤點：再次固定多人服務硬限制為 Workers Free＋免費 STUN／直連，禁止付費 TURN、升級、訂閱與自動計費；現有 Worker 額度／持久化失敗路徑採 fail-closed 並回報免費限制，不發現付費 fallback。首頁靜態結構已把單人／教學 CTA 放在進階設定之前；施工選取面板只有施工／停工文字與耐久顯示，未渲染建造百分比條，保留必要的訓練／拆除進度。上述僅 source 靜態證據，未作畫面或連線驗收。`git diff --check` 通過；不跑 tests、E2E、build、部署，遊戲候選不提交。下一步依階段 0–2 backlog 找一個可證明尚未完成的 P0 玩家可見／連線缺口，先做實作並保持零付費。


2027-01-01 Worker Free 初次連線失敗清理修正（候選未驗證）：建立／加入錯誤或 20 秒逾時時，UI 原會收到明確錯誤，但 authority WebSocket／DataChannel、RTC peer 或心跳可能留存至下一次重試。`src/v2/network.ts` 現於 WebSocket 與 WebRTC signalling 的初次請求 fail／timeout 路徑呼叫完整 `close()`，清心跳並關閉 channel、peer、socket；已成功建立後的 action error 不走此初始失敗清理分支。`git diff --check` 通過，未跑 tests／E2E／build／部署，沒有付費服務變更。下一步靜態盤點階段 0–2 下一個具體未完 P0 缺口；全計畫仍未完成。


2027-01-01 Worker Free 初次連線提前斷線回饋（候選未驗證）：延續建立／加入 fail／timeout 清理後，發現 Authority socket 若在握手完成前直接 close，兩種 transport 原本只更新斷線狀態，pending Promise 仍等到 20 秒 timeout。現於未 settled 的 socket close 立即 reject、完整清理，並提示免費權威服務中斷且沒有付費 fallback；已建立房間後的 disconnect 路徑不變。`git diff --check` 通過，未跑 tests／E2E／build／部署。下一步仍是階段 0–2 source audit 找下一個具體 P0 缺口，整體尚未完成。


2027-01-01 正式版 signaling 設定啟動提示（候選未驗證）：`signalUrl()` 雖會在實際呼叫時因 production 缺少 `VITE_SIGNAL_URL` 丟錯，但使用者進入首頁時原看不到設定錯誤。現在啟動即把明確錯誤寫到多人設定說明與 network status，並顯示 toast；文案指出需修部署設定且不會改用付費服務。公開 Pages workflow 已設定 `VITE_SIGNAL_URL`，正常部署路徑不受影響。`git diff --check` 通過；未跑測試／E2E／build／部署。下一步依主線續查階段 0–2 P0 缺口。


2027-01-01 Worker Authority 房主離線路徑 source audit：`dropNow()` 清除斷線 socket、在進行中戰局重設 AI seats、持久化房間並繼續 timer；重新以原 reconnect token 加入會經席位驗證後收到目前 `checkpointFor(team)`，而不是舊端的 pre-disconnect checkpoint。既有未執行 Worker E2E 草稿檢查 guest tick 前進、成功下指令及原房主回來取得較新 checkpoint。這是靜態程式／案例存在證據，不代表 runtime 通過或 60 秒驗收。下一步依頂端接手卡追 Worker checkpoint 持久化失敗、重連及席位恢復的 fail-closed 邊界。


2027-01-01 Worker checkpoint 清理重試候選（未驗證）：Worker Free durable storage 達 1 GB 時，Cloudflare 官方文件指出寫入失敗但讀取及 DELETE 仍可用；目前 `failRoomForPersistence()` 已刪除 room record／index，但原本只嘗試一次。現在對冪等 `deleteAuthorityRecord()` 最多重試 3 次，間隔 25／50ms；三次仍失敗會記錄 attempts/error，並仍從記憶體移除房間、關閉席位。這降低短暫 transaction failure 留下 stale checkpoint 的機率，不宣稱 storage 持續不可用時能保證 durable delete。僅 `git diff --check`；未跑測試／E2E／build／部署。下一步追 client token 清除和 offline seat restore。


2027-01-01 Authority terminal room token 清除候選（未驗證）：`room-ended` Worker packet、Authority persistence／oversize terminal socket close，以及 join error 分類為 `room-ended` 時，現在刪除該房間 `nanhai-v2-seat-${code}` reconnect token；`duplicate-seat` 不清 token，以保留原分頁恢復資格。靜態確認三條 Authority terminal transport path 均清除，P2P room-ended 不碰 Authority token。離線席位若未收到 terminal message 且三次 durable delete 仍失敗，Worker 重啟後可能讀到舊記錄，瀏覽器端無法單方面消除此風險；不宣稱 stale recovery 已完全排除。未跑測試／E2E／build／部署，`git diff --check` 通過。下一步轉查 8 席 checkpoint 分片／resync 的重啟與逐席基準。


2027-01-01 Worker 8-seat checkpoint/resync source audit：restore 會對每席從當前 `game.checkpointFor(team)` 重建 snapshot hash history，且不恢復舊 `lastSnapshots`／delta base；重連 seat 先收到 full `start` checkpoint。傳輸 assembler 對 pending limit、assembly 超長、衝突 duplicate、total 不一致與 TTL 過期記 failure；client callback 會排隊 resync，worker 每席 2 秒限流，client 2.5 秒重送，接受 full checkpoint 或 delta 後 `noteHostSnapshot()` 清除重送。snapshot sender 只在 `send()` 成功後更新該席 delta base。此為 source-level一致性追蹤，沒有 8-seat runtime/負載證據，也未發現可證明的同步缺口。未跑測試、E2E、build、部署；下一步審公開戰績防偽／逐席同意威脅模型。

2027-01-01 Authority 公開戰績 Worker 產生候選（未驗證）：先前公開戰績只走 P2P 席位 attestation，Worker Authority 局不會進公開歷史。現在 Authority 保存公開邀請開戰旗標、開戰時間、邀請暱稱與各真人席是否由有效公開邀請加入；結算時由 Worker 讀實際 winner/draw，至少兩真人且所有真人具名並符合公開加入同意才寫最近十場，匿名、私房／單人 AI 或未同意席位略過。`/matches` 聚合 Signal 與 Authority 記錄，客戶端轉送 match-recorded 狀態；已加非法勝方索引防護、GET/OPTIONS 方法限制、Authority 專屬戰績 ID namespace 與合併錯誤 502 CORS header。靜態覆核確認 Worker restore 保留逐席同意／公開場次欄位，roundId 隨每次 start 遞增；Authority 房型沒有原房再戰入口。只做 source review 與 `git diff --check`，未跑測試／E2E／build／部署，亦未新增付費服務。公開戰績 consent restore、roundId 與 API 聚合的靜態覆核完成；唯一下一步：續做階段 0–2 的開發收尾，優先修正可由 source 明確證明的免費連線／首頁／手機 P0 缺口，再依 gate 對單一 SHA 做完整驗收。

2027-01-01 階段 0–2 source recheck：Pages workflow 以 `VITE_AUTH_SERVER_URL`＋WebSocket 指向同一 Worker，README 說明當前公開 Pages 仍是 P2P、候選未部署；TURN 固定停用，不存在付費 fallback。首頁 DOM 由勢力選擇後先顯示單人／教學 CTA，再動態收合地圖與多人／進階設定；手機 portrait HUD 有 era/time、資源標籤、selection panel 與 5px bars，後段 CSS cascade 把資源／命令說明／戰況等行動文字覆寫到至少 11px，地圖提示有 10 秒收合。教學含 6 步核心目標與人口／升時代／相剋／海運／防空延伸課；standard AI 非群島在 200 秒起派小隊巡察，尚不能由 source 證明 300 秒內必定接敵。此輪沒有找到可確證的新 P0 source gap；不以靜態證據宣稱畫面、連線或教學 runtime 完成。只 `git diff --check`，未跑 tests／E2E／build／deploy。唯一下一步改為 #460 live interceptor path 與 forecast 對照。


2027-01-01 Isles 標準難度早期接觸缺口與候選：階段 2-2 要求標準 AI 於 300 秒內遭遇敵軍；source review 發現既有約 200 秒小隊巡察明確排除 `isles`，而標準核能開啟的主攻時點為 300 秒。候選在時代一且 200 秒後，以運輸船送不超過四名陸軍至敵方島嶼，在主攻時點前設短距離巡邏；已落地巡邏後停止重複派遣，原主攻門檻不變。只確認候選程式結構與 `git diff --check`，未執行 runtime／測試／build／部署；目前不能宣稱 300 秒內必定接敵。唯一下一步是覆核早期運輸船角色分派、登船來源與抵達後巡邏狀態，保持零付費。


2027-01-01 Isles 早期渡船選擇缺口候選修正：靜態追 `aiTransportAssault()` 發現 early scout 呼叫無 preferred ship 時仍固定取 `transports[1]`；若它承載 worker／boardTarget，方法立即 return，未嘗試另一艘閒置 hull，可能讓 200 秒巡察無法出發。earlyScout 現只考慮沒有 worker reservation 的船，先取 army-role 船，否則取無 target／destination／navigation route／passenger 的閒船；一般主攻既有選船流程不變。`git diff --check` 通過，未跑測試／E2E／build／部署；接敵仍未 runtime 驗證。唯一下一步續查登船、抵岸與巡邏路徑，維持零付費。


2027-01-01 Isles 早期接觸 source path 覆核：無工人預約的軍運船或閒船可選作早期偵察運輸；`aiTransportAssault()` 以最多四名陸軍設定 `boardTargetId`，pending boarders 保留接客岸點，裝船後依既有安全海路導航；`unloadTransport()` 清除 embarked/board 狀態，呼叫端把乘客設為遠端 HQ 前短距離巡邏。模擬移動流程會沿 patrol line 尋找可見敵方單位／建築並往返巡邏；主攻時間到前另有 gate，不提前向 HQ 總攻。只完成靜態追線與 `git diff --check`，不證明路程時限或接敵結果；未跑測試／E2E／build／部署。唯一下一步回到階段 0–2 明確 source gap 收尾，保持零付費。

2027-01-01 手機 HUD／最新失敗接手覆核：重新查 Pages publish/validation runs，最後完整 run 仍是 `52929324358`，680/684、#209/#458/#460/#461；`52930115901` 與 `52931684469` 均取消，Pages `a1818ea`，本機 HEAD `75beb05`、工作樹 33 路徑未提交。直向 HUD 的時代時間列、5px 血條與 11px 關鍵字級均有後段 CSS 規則；沒找到新可證明的 P0 source gap，尚無 viewport 畫面證據。#460 再對照預測／live 路徑：六機 capacity、單機 projectile hit forecast、commit reservation、guard post 前置 hold-fire 與 live 攻擊入口可對上；未找到新確證差異，舊三波 runtime failure 根因仍未定位。續看 #209，`aiTurn()` 在時代三且無存活機場時先呼叫 emergency airfield，未完工機場排序優先，且候選保留機場成本；這些只是條件與呼叫順序，未證明升時代、合法場址、派工與完工能在 500 秒前完成。只作 source review，未跑測試／E2E／build／部署，無新服務或費用變更。唯一下一步核對 #209 時代三時間、場址／派工與完工期限，保持零付費。
2027-01-01 #209 名目時間鏈覆核：`ERA_TIME[1..3]` 為 14／20／26 秒，hard `eraPace=.78`，三時代 advance deadline 為 65／150／270 秒乘 pace；若每次準時啟動且資源充足，era 3 約 237 秒，airfield 15 秒施工＋aircraft 9 秒訓練，名目首機約 261 秒，早於 361 秒空軍出擊門檻。`aiNeedsAirfieldReserve()` 從 era 2 起保留 220 wood／120 stone／180 metal，era 3 前 advancement 會檢查保留額；但此估算不證明資源節點可達、合法場址存在、升級實際啟動或建造進度完成。下一步靜態追資源角色、場址拒絕與 builder route；未跑測試/build/deploy。

2027-01-01 #209 機場 deterministic work-point 候選補齊（未驗證）：初建選址原按採集狀態／距離驗工人 slot，但 live unit loop 會按 worker ID 排序，候選順序不一定相同；可能選址檢查通過後，實際工人分到不同／無效 work point。現在初建驗證將候選按 ID 排序；未完工續派也對既有＋候選的完整 ID roster 重算，僅當全員 work point 非空才綁派，維持最多三位 builder。這封住 slot order 不一致與新派工無工位；尚未驗證 A* route 抵達、工地逐 tick 進度或 #209 長局。僅 `git diff --check`，未跑測試/build/deploy；下一步追 route 與工作進度。


2027-01-01 階段 4-2 素材載入／清冊 source audit：`art-loader.ts` 已有全域六張併發上限與每張 20 秒逾時，逾時會釋放工作槽並推進佇列；單局／首頁清冊盤點見 61 個 `src/assets` 檔案，56 個在 `art-manifest.ts` 有 runtime 清冊提及，兩張首頁 hero 明確列入 `ART-ASSET-EXEMPTIONS.json`，另三個是 provenance／source／exemption 文件。此為靜態證據，沒有網路冷快取、局別素材請求或畫面驗收；不能宣稱 4-2 完成。未跑測試／E2E／build／部署，零付費不變。下一步按頂端唯一續工入口收斂階段 0–2 的明確 source gap。


2027-01-01 Isles 早期巡察兵力資格一致性修正（候選未驗證）：`earlyIslesScoutActive` 原用 home-island 陸軍總數判定「已有三名可登船偵察兵」，但 `aiTransportAssault()` 的 `sourceGroup` 會排除 mutated 與 shelter 內單位，也排除已鎖定敵方主城的軍隊；計數口徑較寬可能在實際可載兵力不足時觸發運輸分支。現計數同步排除變種、避難中、已有 enemy-HQ target 的單位，與軍運來源 eligibility 對齊。僅 source consistency review／`git diff --check`，未跑測試／E2E／build／部署，300 秒內接敵仍未證明。零付費不變。


2027-01-01 群島同島席位早期接觸缺口修正（候選未驗證）：八席群島每島有兩席；AI 和最近敵方 HQ 同島時，軍運方法因 `homeRegion===targetRegion` 直接結束，而既有標準早期 patrol 又排除整張 Isles 地圖，故沒有任何本地偵察路徑。現為同島敵方 HQ 啟用本島 3–4 名作戰單位短巡察，跨島對局仍走運輸船；巡察線保持在 AI 側，AI 未到原主攻時點前，巡邏目標選擇明確排除敵方 HQ。非 Isles 的既有前進點公式保留。只做 source-flow review／`git diff --check`，未跑測試／build／部署；300 秒實際可見接敵尚未證明。零付費限制不變。


2027-01-01 #209 工地抵達／進度 source audit：施工 loop 每 tick 依完整 ID-sorted builder roster 重算 work point；point 遇建物／焦土失效時不派 `move()`，但初建與續派已有完整 roster 的非空工位 gate。陸軍航線下一段被新障礙阻擋會清除並重建 A*；無路時 `movementRetryAt` 設為 20 ticks 後重試。工地只在工人進入建築半徑 +30（dock +55）後累加逐 builder 進度。未發現可由 source 證明的永久 route cooldown／進度斷路；仍無 #209 runtime 長局證據。只做靜態追線，未跑測試／E2E／build／部署。下一步依上方接手卡分段覆核 `aiTurn()` 到機場完工與飛機入列的 failure diagnostics；零付費不變。


2027-01-01 #209 fail log 與診斷候選修正：唯讀讀取 GitHub run `52929324358` 的 failed log，#209 斷言是 501 秒時 AI 已 era 3／airSortie=true，但 `airUnits=[]`、`airfields=[]`，原 log 沒有機場施工階段原因。現有 diagnostics 包裝器曾用過窄於 production `aiBuildBuilding()` 的 `constructionWorkers` predicate，會漏算緊急機場可回收的一般移動工人；已對齊 emergencyAirfield 下所有 eligible workers，並在 failure state 加 `eraQueue`。`git diff --check` 通過；未執行測試／E2E／build／部署。這只改善下次診斷品質，沒有證明遊戲故障已修。下一步追 airfield reserve 到實際資源採集入帳路徑，全程零付費。


2027-01-01 #209 資源採集／回倉 source audit：非群島雙席初始化為每個起始席建立 food／wood／stone／metal／fuel 節點；AI 以缺口分配 `aiResourceTarget`，在同陸域選對應節點，工人攜帶滿 50 或目標改變時找同陸域已完工 HQ／outpost，抵達才增加 wallet。靜態沒有找到可證明的 reserve→target→harvest→deposit 死路。長局診斷快照缺少 worker 已攜帶數量及資源種類，現新增 `carrying`／`carryResource` 欄位，以分辨採集和回倉卡點。只做 source review 與 `git diff --check`，未跑測試／E2E／build／部署；不代表 #209 通過。下一步轉查 #458 原失敗的一次爆炸缺口，零付費不變。

2027-01-01 #209 靜態期限與資源節點盤點：名目 hard era 3 約 237 秒、airfield＋aircraft 約 261 秒；低地雙席每席建立 food／wood／stone／metal／fuel 節點，AI 依資源缺口選採集目標，同陸域採集並回完工 HQ／outpost 入帳。工地支付後解除同額一次性建場預留是正確的；未找到可證明永久資源／派工／工地進度斷路。此為 source audit，不是 500 秒 runtime 通過；#209 worker eligibility 仍待部署 exact-SHA 驗收。下一步 #460 三波 forecast/live/逐波 reservation 靜態覆核，零付費，不跑測試／build／部署。

### 2027-01-01 N-6 存活變異帶半徑修正（候選，未驗證）

- Source audit 發現原 `NUCLEAR_FALLOUT_RADIUS=200` 小於 `NUCLEAR_LETHAL_RADIUS=260`；爆炸時會進變異判定的地面單位都先被 instant-kill，故不存在可存活變異帶。焦土候選改為半徑 320，形成 260–320 倖存環；巨神兵逃生候選半徑綁定 `NUCLEAR_FALLOUT_RADIUS`。續查又發現落在舊焦土附近的新爆炸會被錯誤去重，令新區域消失；候選現只合併同座標爆心的知情陣營，重疊但不同中心各保留完整圓區，供模擬與 renderer 合併遮罩。
- v8–v19 存檔原始 hash 仍驗證，之後將既有焦土半徑遷移到 320。重疊區域、128 焦土上限與舊存檔語義變更使 `GAME_PROTOCOL_VERSION` 升至 20；v19 key 及 v8–v19 舊 key 均保留遷移。靜態覆核發現 replay v1–v3 必須保留舊焦土規則，否則載入時升半徑及播放中使用新爆炸去重會改變 final hash；舊 replay 現保留舊焦土半徑／去重／64 cap，新錄製 replay 升 v4。Worker 恢復舊 replay 不延長舊動作軌跡，而以已遷移的目前 checkpoint 重新開始錄製，避免跨規則 hash。只更新既有版本期望，未執行測試；需統一驗收覆蓋 260/320 邊界、重疊焦土、超過 64 區、巨神兵逃生、N-5 阻擋、變種跨陣營攻擊、舊存檔／replay 遷移及多席相容。
- 變異生命週期 source review：`population(team)` 明確排除 `mutated`，勝負只依存活主城，不會由變種替原隊伍保留人口或勝負資格；變種死亡走共用 HP 歸零與移除流程。目前沒有獨立擊殺統計／kill counter，所以不存在需維護的擊殺計數，戰鬥事件保留原隊伍識別並帶目標隊伍／型別。這是程式路徑核對，不等於畫面或 runtime 驗收。
- 變種素材清冊與裁切覆核：renderer 以整數像素邊界裁切 4×2 sprite cell，避免 1774×887 素材每格 443.5px 時由小數 source rectangle 造成相鄰影格取樣。本機 session 紀錄找回 2026-12-31 生成完成事件、原始透明 PNG、完整文字 prompt 與沒有 referenced image input 的工具呼叫；素材 provenance 現標為 `documented-original-generation`／`no-external-image-input-recorded`，並登記原始 PNG 和 runtime WebP SHA-256。素材來源阻擋已解除；遊戲尺寸觀感及走路／攻擊 loop 連續性仍未驗收，沒有呼叫新的生成服務。
- #460 forecast／live source compare：逐段核對 `attackRange()`、1.4 攔截移速、0.7 攻擊冷卻、`interceptorNuclearOrbit()` 入口／盤旋與火力、470 速度追蹤彈體、實際 tick 內飛機更新順序，以及友軍建築 hold-fire 的致死半徑＋投射物位移上界；未找到可證明的邏輯差異。唯讀 GitHub run `52929324358` 確認測試 SHA `8c3a22a` 的 #460 只有 `strait/0s/x200` 目標存活 assertion，當時沒有目前候選的逐席 reservation／位置／hit/explosion trace。當前測例已保留 assignment timeline 與命中／爆點診斷，未執行。不能宣稱 #460 已修；後續留 exact-SHA gate，開發轉到 Workers Free Authority 的持久化／容量 fail-closed 路徑。
- 2027-01-01 Workers Free Authority 容量／錯誤可見性 source audit：依 Cloudflare 官方 Durable Objects pricing 2026-12-30 文件，Free SQLite DO 限額為每日 100K requests、100K rows written、5M rows read、5GB storage、13K GB-s；入站 WebSocket message 按 20:1 折算，出站 message 不計；讀寫日額度超限後 DO 無法啟動至 UTC 00:00。程式每 7.5 秒 checkpoint、玩家 action 等也會持久化；`writeAuthorityRecord()` 只替換變動 chunk，但每次至少更新 header。既有 1.3MB／8 房／兩小時約 176,640 row writes 是 transport 上限情境，非實際 checkpoint 量測。`persistRoom()` storage failure 已 fail closed；補足 Authority WebSocket 已建立後非預期斷線文案，明示免費服務停止且不轉付費。仍未證明每日負載容量或 quota-caused DO startup failure 的 UX；未跑 tests／build／deploy，零付費。
- 2027-01-01 免費 P2P 連線失敗提示候選：relay-only 設定拒絕與 P2P 重試耗盡共用明確說明，指出目前只有免費 STUN 直連、沒有 TURN、不切換付費服務；受限 NAT／封鎖 UDP 可能無法連線，建議改用另一個網路重試。這只改善失敗診斷與下一步，不能讓受限網路變成可直連；未跑測試／build／deploy，`git diff --check` 通過。#209 根因與完整改善計畫仍未完成，下一步續查唯一接手卡上的 #209，不把提示文案當成多人連線驗收。
2027-01-01 N-6 最近目標重選（候選、未驗證）：模擬原先只在變異者的現有目標死亡或失效時才重新搜尋；如果更近的存活單位／建物出現，怪物仍會追舊目標，與「見人就打、攻擊最近目標」不符。現改為每個模擬 tick 依實際距離重選最近的可攻擊存活目標，距離相同以 entity ID 決勝；沒有目標則清除舊追擊點。用單次掃描取代候選陣列建立與排序，保留相同的穩定選擇規則。目標變更時同步清除舊 A* route、進度、重試與沿岸脫困快取，確保立刻朝新目標重算路徑。候選仍受群島同陸域、未登船、建築完工與可攻擊條件限制。未跑測試／build／部署；待統一驗收覆蓋靠近新目標時切換、舊路線重置、等距 ID 決勝、無目標後新目標出現及多人 checkpoint/replay 一致性。

2027-01-01 #209 摧毀中工地釋放工人（候選、未驗證）：施工者更新原先只要求所屬建築 `progress<1`，未檢查 `hp>0`；遭摧毀而仍留在 `buildings` 陣列的未完工工地會繼續持有 worker 的 `buildingId`，工人每 tick 對死工地移動並 `continue`，永遠不回到一般派工。現要求施工工地仍存活；死工地或失效 assignment 會清掉 `buildingId` 與舊 route/progress/retry/coast-escape cache，讓工人可重新派工，支援緊急機場重建。未跑測試／build／部署；待驗收包含未完工工地遭摧毀後 worker 可回收、舊路線清除、正常工地施工不受影響及 AI 500 秒機場重建。

2027-01-01 N-6 變異時清除舊移動狀態（候選、未驗證）：單位轉化會清除玩家目標與工作欄位，但原本留下 checkpoint 序列化的 movement route、progress、retry 與 coast-escape 狀態。現在轉化當 tick 一併清除四種快取，確保沒有敵人時變異者不保留原命令的移動狀態，之後出現新目標才依變異 AI 重建路線。待驗收涵蓋轉化前各類路線狀態、零目標時 checkpoint 不含舊路徑、多席與 replay hash 一致。未跑測試／build／部署。

2027-01-01 #209 工地卡住工人與 AI 機場重試修正（候選、未驗證）：工人若仍綁定未完工工地，但動態障礙讓 `constructionWorkPoint()` 找不到合法工作點，或工作點存在但 A* 長時間找不到／走不到路徑，舊分支仍保留 `buildingId`，工人會永久跳過一般 AI 派工；建築進度只計算進入工作半徑的 builder。現只用存活且未登船的工人計算穩定工作槽；無合法工作點就解除指派；在工地工作半徑外追蹤工作點距離，180 ticks 無進展便解除指派並清除 route/progress/retry/coast-escape 快取。位於工作半徑內的工人不啟動停滯逾時，避免施工中被誤釋放。若 emergency airfield 有可派工人但完全找不到合法 roster，取消該緊急工地並全額返還未施工材料，讓後續 AI 回合重選位置；若合法工作點存在但所有施工者都停滯，也只在沒有任何其他 builder 位於工作半徑／近期 A* 有進展時取消工地，避免逾時釋放後被反覆派回同一個死路。既有建場診斷回呼分別標記 `abandoned-no-work-point` 與 `abandoned-after-route-stall`；長局診斷收集器會在 AI 建場 wrapper 之外持續記錄這兩種回收事件。AI 自動取消不記成玩家 replay action；玩家手動取消仍沿用 75% 退款，一般取消也清除舊路徑快取。未跑測試／build／部署；仍需驗收不可達工地回收、材料退款、正常長途施工不中斷、動態封路重派及 #209 500 秒 AI 機場重建。

2027-01-01 #209 工人停滯計時防繞路誤判（候選、未驗證）：只看工作點直線距離會把繞過建築但仍沿 A* 前進的工人誤判為卡住。現在僅為有建造指派的地面單位追蹤剩餘 waypoint 路程，並讓施工回收計時採用 move() 更新後的 route progress；其他地面尋路不增加這項逐 tick 路程計算。只有工人處在施工半徑外、route／直線都連續 180 ticks 無進展才釋放。另確認 unit update 發生於 `runningAi` 區段外，故內部取消明確關閉玩家 replay action 記錄；仍需最終 hash/runtime 驗證。未跑測試／build／部署。

2027-01-01 N-6 迷霧離視野誤生殘骸修正（候選、未驗證）：Renderer 原先把任何從分席 `game.units` 消失的單位都當成死亡；敵軍或變種離開該玩家視野後會被快取成屍體，日後視野回到舊位置可能錯誤顯示死亡痕跡。現在只有可見敵軍消失或友軍死亡才進殘骸快取，隱藏敵軍／變種不記死亡；殘骸繪製也沿用隱藏變種視野遮罩。新增 source regression 草稿核對這條 guard。免費限制不變，未引入付費服務；未跑測試／build／deploy。待統一驗收涵蓋敵軍／變種離開與重返視野、可見死亡仍留殘骸、變種友軍身分與多人分席一致性。

2027-01-01 N-6 迷霧殘骸修正覆核與收斂（候選、未驗證）：覆核發現上一版用單位最後可見座標呼叫 `isVisible()` 仍不足以區分「敵軍在霧中消失」與「敵軍可見死亡」，而且追蹤器必須明確收到目前 seat。Renderer 現在只為本席友軍、非變種單位建立單位屍體／巨神兵／B-2 死亡動畫 cache；敵軍與變種離開分席快照時不會再被猜成死亡，可見戰鬥爆炸仍由 filtered effect 顯示。source regression 草稿已改驗證三種 cache 的 team gate 與呼叫參數。代價是可見敵軍不再保留持續屍體／專屬死亡動畫；若要恢復需另加可驗證且不破壞 replay/hash 的分席死亡證據。只做 `git diff --check`，未跑測試／build／部署；全程零付費。


2027-01-01 N-6 分席可見死亡證據候選（未驗證）：加入 optional `Effect.deathUnitId`，一般摧毀與核爆致死特效帶被摧毀單位 ID；Renderer 只接受本席當下可見的 death effect ID，從而保留可見敵軍／變種的屍體及巨神兵／B-2 專屬死亡動畫，同時拒絕以分席快照缺席推測死亡。checkpoint/local key 升 v21，讀取 v8–v20 舊快照；舊 replay v1–v4 的 final hash 計算移除新欄位，新 replay 升 v5，避免改寫歷史 hash。Worker resume 舊 replay 於 v4 以前本已重開；現所有 v1–v4 resume 都重開於當前遷移 checkpoint。新增未執行 source regression 草稿；未跑測試／build／部署。下一步 source audit v20 checkpoint restore 與 replay v4 legacy hash 分支，零付費。


2027-01-01 N-6 death evidence 相容性 source audit（候選、未驗證）：`checkpointFor(team)` 會先以 impact point 當下視野過濾普通 death effects；host-local renderer 也自行套同一可見判斷。v20 checkpoint 先驗原始 hash、禁止攜入 v21 `deathUnitId`，再按既有遷移匯出 v21；local save key v21 並保留 v20 key migration。replay v1–v4 的 final hash remove 新欄位，seek sync/async 傳遞同一 legacy flag，Worker restore v1–v4 重新開始錄製於遷移後 checkpoint；新 v5 hash 保留 ID。已補 source regression drafts，未執行 tests／build／deploy。下一步回 #209 emergency-airfield failure diagnostics 的 eligibility／site／assignment source 分支，保持零付費。

2027-01-01 零付費 TURN 設定邊界修正（候選、未驗證）：公開 Pages 的 P2P 已只讀免費 STUN，但 Node Authority 的 `AUTHORITY_ICE_SERVERS` 仍可接受任意 URL；外部設成 `turn:` 就會讓該相容路徑嘗試 TURN，和專案硬性零付費政策不一致。現解析設定時只接受 `stun:`／`stuns:` URL，任何 TURN 或混合清單都 fail closed；新增 Worker-independent Node Authority integration regression 草稿，預期檢查 TURN offer 收到明確拒絕。未執行測試／build／deploy；沒有啟用或購買服務，也沒有付費 fallback。免費直連的 NAT 限制及 Workers Free 帳戶總用量仍須如實標示。

2027-01-01 #458 核爆來源分辨診斷候選（未驗證）：靜態核對 `damage()` 中有彈 B-2 致死會呼叫 `explodeNuclear()`，倒數歸零也會呼叫同一函式；停戰時傷害忽略且倒數凍結，沒有找到「清除核彈卻未呼叫核爆」的來源分支。原 exact-SHA run 只回報預期兩次核爆事件、實際一次，沒有保存直接呼叫來源。原 regression 草稿包裝 `explodeNuclear()` 記錄每次 call 的 tick、座標、已知席位、來源、ceasefire 狀態及呼叫前後核爆事件數，不改驗收斷言；未跑測試／build／deploy。只有 call trace 不足以定位，擴充欄位可區分未呼叫、guard 阻擋和呼叫未產生事件。下一步轉靜態追 #209 工地／工人派工與 501 秒出擊期限，不以測例放寬宣告通過。

2027-01-01 #209/#458 靜態續查：低地雙席 fixture 明確為各席建立 food／wood／stone／metal／fuel 起始節點，市場需要 trade 科技；新 reserve 測例明確開啟該科技，未見資源通道 deadlock。#209 長局診斷新增最多 96 筆、5 秒採樣的 airfield work timeline，含 wallet shortfall、scaffold progress、worker radius／route／target；另新增 280 metal→340→metal-wood 留 180 的未執行交易回歸。#458 追到 `explodeNuclear()` 的 event 在同步呼叫內 push，wrapper 能直接捕捉；停戰則不產生事件，無新 source 根因。只做靜態 review 與 `git diff --check`；未跑 tests／build／deploy。38 個遊戲 dirty entries 保留；零付費限制不變。下一步查 #460 三波案例的 event setup drain 與 allocator/source 對應。

2027-01-01 #460 核爆事件來源診斷修正：原 fixture 每次 `explodeNuclear()` 呼叫只記一筆呼叫來源，再以爆點座標回配 `drainEvents()`；若一次呼叫產生多個連鎖核爆事件，次要 event 會顯示 unmatched。現於 wrapper 呼叫返回後切片所有新產生的 nuclear-explosion events，逐 event 記錄 callId、eventIndex、精確座標與 team，unmatched 對應改用 event 欄位並加入來源筆數一致斷言；不改模擬或攔截門檻。只做靜態編輯與 `git diff --check`，未執行 tests／E2E／build／部署。下一步核對 setup／防守事件 drain 邊界及 #461 遠距 fixture 共用收集契約。

2027-01-01 #460/#461 事件窗口續查：`drainEvents()` 只在明確呼叫時清空 queue，`update()` 不會清核爆事件。#460 對每個 update 後 collectSetupEvents、正式倒數期逐 tick drain；#461 setup 事件留隊列至正式 16 秒觀察窗逐 tick drain，故未發現窗口漏收。#461 原先只留 hit／allocator trace、沒有核爆事件和來源；現加每呼叫逐 event provenance、event/source count assertion、nearest target/wave diagnostics，且保留原本「全 B-2 被攔、全部目標存活」門檻。未執行。`git diff --check` 通過；工作樹 38 dirty entries 保留；零付費。下一步靜態比對 #461 遠距 interception forecast/live fire 的續航、返航和 hold-fire 分支。

2027-01-01 #460/#461 核爆來源配對收斂：來源／drain event 使用 team+精確座標 multiset 一對一配對，不用 `some()`，並對 unmatched event 保留 assertion，避免相同座標事件錯誤共用一筆來源。#461 setup events 經 source wrapper 記錄，仍留 `game.events` 到正式逐 tick drain；#460 setup 與正式窗都主動收集。未跑驗證；`git diff --check` 通過。下一步比對 #461 remote interception forecast/live 的續航／返航、射程、飛彈與友軍建物 hold-fire 分支。

2027-01-01 #461 攔截冷卻 forecast/live 差異修正（候選、未驗證）：`canCloseWithinWarning()` 原在預測 B-2 越過投放線後即視為核警報加速冷卻；live loop 只在 B-2 `nuclearCountdown` 欄位建立後套用倍率，受核震減速時可能讓預測多算可發射次數。現改檢查逐 tick 更新的 `simulatedTarget.nuclearCountdown`，並註解 fairOrder 下欄位建立時序。未執行測試／E2E／build／部署；零付費限制不變。下一步續比對 #461 的返航續航、射程、投射物更新與 hold-fire。


2027-01-01 #461 續航與 reservation 靜態對照（候選、未驗證）：forecast/live 共用 `b2MissionReleaseFuelThreshold()`，都依當下核打擊航點／飛越剩餘距離及速度估算返航門檻；reservation 在 B-2 不再構成 active threat 時立即釋放，存續時約每秒重驗，可達性失效即解除。未見新的可證明差異；沒有執行測試／E2E／build／部署。下一步比對 unit/projectile update order 與同 tick hit、B-2 death／核爆結算。零付費。


2027-01-01 #461 同 tick 結算順序靜態對照（候選、未驗證）：live 順序為 units → `aiRespondToNuclearWarning()` → projectile loop；forecast 先把仍在 queue 的既有 projectile 推到本 tick unit phase 後位置，再模擬後續命中。forecast 不將核倒數截止 tick 的 projectile hit 算成攔截，與 B-2 在 units phase 倒數歸零先爆炸一致。未跑任何測試／build／部署；下一步查 B-2 death／detonation 後 reservation release/reassignment。零付費。


2027-01-01 #461 B-2 death 後 reservation 釋放對照（未驗證）：B-2 在 projectile phase 死亡時，當 tick 已完成的核防 allocator 可能留舊 reservation 到下一 tick；下一個有 active threat 的 response 先以 active bomber ID 集合釋放舊 reservation，再在同一 pass 分派，無威脅時的 lease 不阻止後續新波。未找到需改模擬的差異；未跑測試／E2E／build／部署。下一步靜態覆核 #461 fixture 遠距幾何與 hold-fire 觸發範圍。零付費。

2027-01-01 N-6 變種 sprite 邊緣目視檢查（美術未完成）：實際預覽 `nanhai-mutant-animations-v1.webp` 可見影格外沿有紅色／洋紅色碎邊。依 imagegen 技能以原 atlas 做兩次清理、一次全新 4×2 atlas 候選；輸出預覽仍出現紅色外溢，另有候選出現大型紅黃背景污染。候選只留在生成工作區，沒有複製到 repo、沒有改素材清冊或替換原圖。現有 v1 保留；N-6 素材需另外取得真正乾淨透明邊、八姿勢一致且與格位對齊的候選後再接入。未跑任何遊戲測試／build／部署。

2027-01-01 N-6 座標事件霧層過濾擴充（候選未驗證）：續查發現 `heal`／`recycle` 等座標事件也沿用來源隊伍標籤，上一版只列 hit／blast／shot／hoof 仍不完整。分席事件與多人音效接收現改為任何具備有限 x/y 的事件一律要求接收席位當下可見；無座標隊伍事件照舊，nuclear-global-alert 與來源席位的核爆結果通知保留。只做靜態編輯和 `git diff --check`，未跑測試／多人實機／build／部署；N-6、完整改善計畫仍 active。零付費硬限制不變。

2027-01-01 #461 遠距幾何續查：測例診斷中的 holdFireBuildings 與 live／forecast 共用 helper 逐項一致，未發現公式差異。GitHub run `52929324358` 的 #461 failure 僅有 strait「all three cross-map bombers should be intercepted」，該 SHA 尚無當前逐架命中／allocator rejection diagnostics；本地候選從未執行。不能由靜態吻合證明可攔截。接手卡下一個 code change 轉為靜態追查同 run #209 的 500 秒空軍未接敵失敗：`aiTurn()` emergency-airfield call → `aiMaintainBuilding()` site / worker roster / assignment / arrival chain；只在找到具體斷點時修 sim。仍在開發期，未跑 tests／E2E／build／部署，零付費。

2027-01-01 #209 emergency airfield source review：沿 `aiTurn()` emergency call、`aiEligibleAirfieldBuilder()`、`aiMaintainBuilding()`／`aiBuildBuilding()`／`build()`、worker `buildingId` 更新、施工 work-point 與 180-tick route-stall recovery 查核。緊急時代三且無存活機場時，建場候選允許採集／移動／舊工地工人；改派前清 assignment，正式 build 重綁；worker 每 tick 重新計算按 ID 的 work point，逾 180 tick 無 route progress 會釋放／取消死工地並由下一 AI turn 搜尋新 site。此流程未顯示確定斷點，#209 exact-SHA runtime 根因仍未定位，不做未證明的數值改動。另新增 N-6 `checkpointFor()` hidden hit／heal／recycle 過濾及核警報／來源席核爆保留回歸草稿，source-level 檢查多人音效 gate；未執行。只 `git diff --check`，未跑測試／build／deploy；零付費。本輪核對 #209 長局診斷：每次關鍵 airfield attempt 彙總 eligible/construction worker 數、candidate／prefilter／validator rejection 與 accepted site；unfinished scaffold 每次 emergency maintain 記按 ID builder roster、work point、位置／route／movement progress；5 秒 timeline 記 in-range／assigned／progress。能分辨無工人、無合法站址、派工未抵達及抵達未施工；目前沒有證據顯示必須再加欄位。新增 N-6 shared event visibility helper 與 hidden nuclear result timing gate；回歸草稿未執行。下一步 source-review #458 核爆 wrapper 對 B-2 death、countdown、連鎖爆炸及 setup／正式 drain 的全來源覆蓋；不把 #209/#458 舊失敗說成已驗收。

2027-01-01 N-6 視野政策收斂候選：將 `checkpointFor()` 與 `canReceiveBattleAudio()` 的每席事件政策抽至共用 `src/v2/battle-event-visibility.ts`，避免兩條資料路徑各自漂移；本機與遠端 `nuclearResultReadyAt` 現在都在可見性接受後才更新，隱藏核爆不再改變結果等待時間。未執行 regression；只 `git diff --check`。

2027-01-01 #209 failure diagnostics coverage review：`airfieldAttempts` 保存 builder eligibility／construction roster count 及 site prefilter／validator rejection／accepted site；施工建築存在時每次 AI 維護記 builder ID、work point、距離、route progress；5 秒 work timeline 記 assigned、in-radius 與 progress。靜態覆核涵蓋無工人、無合法站址、已派未抵達及已抵達未施工四條診斷分支，未發現需新增觀察欄位；#209 根因仍沒有 runtime 證據。下一步檢查 #458 explosion wrapper 對所有核爆產生分支與事件 drain 覆蓋。39 dirty entries 保留，零付費。


2027-01-01 #458 核爆全來源與事件索引覆核：`explodeNuclear()` 僅由 B-2 被擊落、B-2 倒數歸零、已完工核電廠被摧毀三條入口呼叫；一次呼叫內同步展開核彈／核電廠連鎖爆炸，停戰 guard 會直接不產事件。#458 wrapper 能在每次呼叫返回後擷取本次新增核爆事件，並用物件 identity 去重；但 `eventIndex` 原以完整佇列起點加「過濾後核爆序號」估算，非核爆事件交錯時會錯位。現改存每個事件在完整 `game.events` 佇列中的真實索引。只做 source review／`git diff --check`，未跑 tests／E2E／build／部署，#458 仍未驗收；零付費限制不變。下一步靜態覆核 #461 三波遠距 fixture 幾何與 hold-fire 範圍。


2027-01-01 中途公開邀請失敗回報修正候選：`toggleMatchmaking()` 原本忽略 `network.publishInvite()` 的同步送出結果；若 Authority／P2P socket 在建立後失效，會照樣顯示邀請上架，並保留半開連線狀態。現在只有送出回傳成功才進入「公開邀請等待」狀態；同步送出失敗或建房例外均先清本機等待旗標、關閉殘留房間連線並顯示失敗原因，不涉及付費服務。只靜態檢查，未跑測試／E2E／build／部署；`git diff --check` 通過前待確認。下一步續查 #461 三波遠距攔截的 forecast/live 幾何和 hold-fire 觸發。


2027-01-01 單人預設難度 source check：首頁 AI 難度選單預選 `easy`，main 初值亦為 `easy`；`beginMatch()` 對單人／AI 邀戰把目前選單值傳入模擬，教學練習明確重設為容易，多人普通局則按房間規則使用 standard。未找到預設被覆寫成 hard 的來源，不改難度數值；未執行遊戲驗收，不能據此宣稱不同難度平衡成立。

2027-01-01 公開邀請洽談視窗關閉競態候選：房主關閉洽談時，Worker 先前排隊的 `visitor-started` 仍可能稍後到達；原 handler 無條件建立新洽談並顯示面板，造成視窗關閉後又出現。現在房主結束洽談時記錄該 visitor ID，延遲事件到達會被忽略；清單最多保留 64 個近期 ID。既有 visitor 端開啟序號防護與連線關閉保留。只做 source review／`git diff --check`，未跑 tests／E2E／build／部署；候選仍待最終 exact-SHA 統一驗收。下一步仍是 #461 三波遠距 fixture 幾何與 hold-fire 範圍覆核。

2027-01-01 #461 原始失敗輸出與目前守火規則複核：唯讀 GitHub Actions run `52929324358` 確認測試 SHA `8c3a22a` 只在 `strait` 的「all three cross-map bombers should be intercepted」assertion 失敗，沒有 hit／assignment／hold-fire runtime diagnostics。現 fixture 的 y=1900 在 `WORLD.height=1960` 內；測例 hold-fire 範圍與 `nuclearInterceptWouldThreatenAlliedBuilding()` 的 relative-speed + dt 包絡一致，forecast 和 live firing 共用該 predicate。沒有新證據支持改規則或放寬斷言，#461 保持未解、未驗證。下一個靜態工程動作：續查 #209 `aiTurn()` emergency-airfield 呼叫到 `aiBuildBuilding()` 選址、工人派工、抵達及施工進度的閉環，僅在 source 可證明斷點時修正。未執行測試／E2E／build／部署；零付費約束不變。


2027-01-01 P0 原席接手 session race 候選：Worker `peer-joined` 已提供每次連線 session ID，`peer-left` 亦帶該 ID；原 client 在 signaling 路徑有 map，但 RTC failure／DataChannel close／restart exhaustion 只回報 peer ID，延遲舊 `peer-left` 也可能對新 peer 做 probe/close。現在 `Peer` 保存自己的 session ID；同席新 session 先關閉舊 peer再建新連線，舊 session signal 與目前 map 不符時忽略；所有 RTC close callback 回傳建立 peer 時的 session ID，Worker 可拒絕陳舊離線回報。只做 source review／`git diff --check`，未跑測試／E2E／build／部署。peer/session map 的 close、replacement、stale signal、duplicate close 與 main pending AI takeover callback 已覆核；接手票券 consume／token rotation、Worker stale-session ack、host AI 席位同步與逐席 checkpoint 靜態對照完成；目前沒有新的可證 source gap。下一步回到 P1 玩家缺陷 backlog，先核對核爆怪物 N-6 的事件觸發與生存／目標狀態跨 checkpoint/replay 一致性。零付費限制不變。


2027-01-01 P0 session map duplicate-close 收斂候選：RTC close 可先通知主程式，Worker 隨後送回同 session `peer-left`；刪掉 session map 會讓第二個回報重新啟動 AI 接手計時。現在保留每席 session tombstone 到新 session／房間重置；`notifyPeerLeft()` 忽略和當前 session 不符的 callback，並對同 session 離線通知去重。新 session 連線時清除該席 tombstone。只做 source review／`git diff --check`，未跑 tests／E2E／build／部署。下一步檢查 Worker 一次性接手票券的 join／token rotation 與 ack 狀態；零付費限制不變。


2027-01-01 P0 stale disconnect ack 顯示候選：Worker 已在發現新 session 仍連線時回 `seat-disconnected-accepted ok:false`，但 V2 client 原本未處理此訊息。現在 network 解析 `ok/team/peerId/sessionId/message`，main 將拒絕原因送至可見 status/toast，說明離線狀態沒有套用。沒有改 Worker 判定、AI 接手寬限或付費網路。只做 source review／`git diff --check`，未跑 tests／E2E／build／部署；下一步覆核一次性票券 consume、原玩家回席與 AI takeover 同步順序。


2027-01-01 P0 席位接手完整 source review：一次性 ticket 在 Worker join 中先驗 ticket expiry／disconnect generation／occupied seat，成功後更新 seat token、消耗該席票券並清除 disconnect timestamp；重用票券不能再取得有效 member。新 session 事件到 host 後移除 AI seat，開戰 checkpoint 透過 `sendPeerCheckpoint()` 呼叫 `game.checkpointFor(team)`，沿用逐席視野限制。stale `seat-disconnected-accepted ok:false` 現由 client 顯示原因；同 session close event 去重並保留 tombstone。只做 source review／`git diff --check`，未跑 tests／E2E／build／部署。P0 session race 候選未驗證；下一個實作切片轉 P1 N-6 核災變異怪物：追觸發、盟敵 target selection、checkpoint/replay 欄位流，修正可證明差異。零付費不變。

2027-01-01 公開邀請洽談視窗關閉競態修正（候選、未驗證）：訪客在洽談 WebSocket 尚未回覆時按 ×，原流程只隱藏面板，沒有取消 pending socket／遞增 opening sequence；Worker 稍後回覆會讓 `openPreJoinChat()` 再次顯示已關閉視窗。現在關閉時若有 pending open，呼叫 `closePreJoinChat()` 並以 `endPreJoinLocal()` 使該次序號失效；network 會拒絕 pending Promise、清除逾時計時並關閉 socket。已開啟洽談仍沿原本離開／房主結束流程。尚未跑測試、瀏覽器、build 或部署；修正需在 Pages exact-SHA 驗收。

2027-01-01 Pages 再回報公開邀請洽談視窗不會消失：比對目前 `origin/main` 的程式，公開版沒有洽談窗右上角關閉鈕；訪客離開與房主結束流程也先執行網路操作，再隱藏面板，若網路操作中斷便可能留在畫面。本機未發布候選已補關閉鈕、先隱藏 UI 並以 `finally` 收尾連線，且保留 pending-open 序號取消與房主忽略已關閉訪客的延遲事件防護；目前沒有發現候選仍漏掉的關閉路徑。公開版尚未更新，不能宣稱線上已修好；隨整合候選發布後，需對 exact SHA 驗收訪客離開、房主關閉及延遲訊號三條路徑。

2027-01-02 使用者再次回報 Pages 公開邀請洽談視窗不會消失。以 GitHub API 核對 Pages 最新成功部署仍為 SHA `a1818ea8e52f9a73cb887d35e2a1f7e5a8dd882d`（run `52931534297`）；本機 `main` HEAD `75beb05af66503a00f32f3f994098a38cdcdff5c` 的關閉候選沒有上線。這次回報與「已修候選未部署」一致，沒有證據顯示需再造第二套程式修補。維持待發布項；發布後在 exact SHA 驗收：訪客按 ×、房主按 ×、網路結束事件延遲、Worker 延遲 `visitor-started`，面板都必須收起且舊事件不得重開。未執行測試、build 或部署。

2027-01-01 AI 植樹場工人派遣補強（候選、未驗證）：AI 已能提出植樹場建造需求，但非優先設施只選閒置工人，當所有拓荒者都在採集時可能一直沒有施工者。現在將植樹場納入資源優先設施：閒置工人不足時可有限接管採集者，沿用最多三名建築工人及既有站址／可施工篩選，不搶走其他主動命令。未跑測試／build／部署；須於發布 exact SHA 後統一驗證 AI 經濟和建造閉環。

2027-01-01 N-6 變種圖集邊緣再次覆核：工作樹使用中的 `nanhai-mutant-animations-v2.png` 仍可見紅／洋紅色外溢。以原圖做兩次 imagegen 精確邊緣清理，新候選仍留下紅黃碎邊；不接入 repo、不更新 manifest，保留 v2 作目前候選。此切片沒有可接受的素材修正；N-6 美術仍未完成，需取得乾淨透明邊候選後才替換並做遊戲尺寸目視審查。未跑測試／build／部署。

2027-01-01 #461 與 N-6 source follow-up：#461 遠距三波案例候選已在每個 update 捕捉 allocator reachability rejection，並記錄 warning spacing、reservation、武器距離、hold-fire 建築、projectile／hit、核爆呼叫來源和目標存活狀態；source review 沒有找到可證明的 forecast/live 差異，舊部署失敗仍需以發布候選診斷，暫不改數值。N-6 再核對焦土轉化例外、失控目標掃描、HP／人口／勝負、movement cache 清除、checkpoint 與分席可見性；source path 可接通，沒發現新的程式斷點。現有 v2 圖集和兩次 imagegen 清邊結果仍有色邊，因此美術項保持未完成、不替換素材。未跑測試／build／部署；唯一 release candidate 尚未形成。

2027-01-01 N-6 渲染色邊候選補強：可見紅／洋紅外框有部分像素不符合既有嚴格紅 key（藍色通道較高），所以在透明輪廓相鄰像素新增較寬的紅／洋紅判定；只清邊界像素，內部布料／裝甲不受新條件影響。素材本身未替換；需在發布後實際遊戲尺寸確認邊緣乾淨且沒有挖洞。只做 source review／`git diff --check`，未執行測試、build 或部署。

2027-01-02 艦載機返航消失／誤留屍體候選：Renderer 原本把所有「上一幀為 returning、目前已從 units 移除」的 carrier-plane 都當作正常回收，因此也略過了真正被擊落的返航艦載機。`damage()` 已為死亡單位產生帶 `deathUnitId` 的可見效果；現在只有返航消失且沒有可見死亡 ID 才略過屍體快取，確定死亡仍可留下殘骸。只做 source review／`git diff --check`，未跑測試／build／部署；發布後統一驗收須分別涵蓋正常回收無屍體、返航途中被擊落有屍體及迷霧不可見死亡不洩漏。

2027-01-02 巨神兵透明本體與廢墟回收 lifecycle source review：廢墟節點由 `dead` building array 產生一次；同一 tick 在建立廢墟前先清掉耗盡節點，之後沒有保存死建築可於下 tick 再生成的來源。採集者耗盡節點後已轉同一廢墟其他材料或 360 單位內最近廢墟，未見明確漏派工分支。Renderer 先前對整個巨神兵 atlas 無條件清符合紅色閾值像素，內部紅色裝甲／飾帶也可能被清透明。現改以透明外緣 flood-fill 只清外緣連通的紅色 matte，保留內部圖像；只做 source review／`git diff --check`，未執行測試、build 或部署。下一動作追 `src/v2/sim.ts` 航母拆除目標命中／返航目標狀態清理。

2027-01-02 航母艦載機拆除命令覆蓋候選：拆除專用命令將返艦中的 carrier-plane 設為 sortie，但之前漏了這個重置；且 `updateCarrierWings()` 每 tick 會把所有 sortie plane 的 `targetId` 換成航母敵方 auto-focus，覆蓋玩家對己方建築的 demolition target。現候選在拆除命令轉換返航 plane，編隊管理器保留 `demolishTarget` plane 的玩家目標。source trace 對 carrier hull 和己方 building projectile 路徑沒有發現靜態卡死分支；船體回報仍要在發布後實機診斷。未跑測試／E2E／build／部署。

2027-01-02 #209 resource gate 與 #458 核爆觀測 source review：#209 era-3 emergency-airfield 直接按建造成本判斷負擔，不額外疊 reserve；交易先處理缺木，金屬交易會保留 airfield／era metal，未找到固定 market threshold 死鎖，保留 wallet timeline 診斷。#458 兩枚 B-2 案例在第二架進入完整 15 秒倒數後，迴圈持續到倒數結束再多 1 秒；每次 `explodeNuclear()` wrapper 同步捕獲新 `nuclear-explosion` event 並按 event object identity 去重。Source review 沒發現 assertion 只靠縮短窗口或把未完成倒數當失敗；未執行該測例，不能宣稱通過。

2027-01-02 #460 核攔截預測／即時模擬 source review：逐項對照 `canCloseWithinWarning()` 與 live unit/projectile update 的公平更新順序、現存飛彈先行一步、攻擊距離／冷卻、B-2 release miss／egress 轉向、攔截 hold-fire 共用 predicate，未找到可證明的不一致。測例 assertion 保留全部 B-2 被擊落、三座目標存活、三次核爆及爆炸來源事件對應。舊 CI SHA 的失敗沒有逐 tick diagnostics；開發期依交付順序不執行測試，故不改攔截數值或放寬門檻，將精確根因留待新 RC 發布後取得 trace。未跑測試、build 或部署；下一個 source slice 為 #461 地圖對角三波案例。

2027-01-02 #461 遠距三波核防 source review：案例從 x=25–75、y=1900／25 部署 18 架攔截機，對付 x=1400 起飛、分三波的 B-2；每波由 `aiRespondToNuclearWarning()` 建立 6 架編組。逐項對照編組來源、預約期限與失效重分派、post gate、追擊／軌道速度和投射物命中診斷，未找到可證明 live/forecast 差異。舊 SHA 只觀察 12 秒，短於 15 秒核倒數；候選改觀察到 16 秒，但仍不能用時間窗推定必定擊落。逐 tick diagnostics 未執行；不改編隊容量、移速或斷言。四個舊 CI failure 的根因只能在完整 RC 發布後的 exact-SHA trace 確認。未跑測試、build 或部署；下一步收斂計畫內未完成的實作候選並盤點 47 個路徑。

2027-01-02 RC 資產清單初步盤點：兩張 `*-edge-preview.png` 只在工作樹存在，無 renderer／manifest／來源紀錄引用；`tests/art-assets.test.mjs` 的靜態契約要求每個根目錄 PNG/WebP 必須 active 或明確 exempt。已移除這兩張衍生預覽，避免它們被誤當正式素材或阻擋清冊。保留有明確 provenance 的 mutant v2 active atlas，v1 仍按 rollback-only exemption；未跑測試。路徑數由 47 降為 45；下一步盤點剩餘候選與 backlog 關閉條件。

2027-01-02 P0 傳輸分片／房主接手 source review：各傳輸入口共用 `TransportPacketAssembler`，失效／衝突／超限／逾時會帶 peer 與原因上報；guest／authority guest 收到組裝失敗後定期要求主控補送完整 checkpoint。房主離線接手需 Worker 比對新主指定的 round、tick、epoch、position／ready hash 與 roster，客戶端成功還原 checkpoint 後 ACK，Worker 才通知其他席位更新主控；重送 promotion 走冪等 ACK。靜態未找到可證明的封包錯誤漏處理或雙主續跑分支。Worker E2E、8 席大快照、異地 P2P 皆未執行；此項只算 source review，不能標完成。下一步繼續盤點剩餘 45 個候選路徑並收斂 P0→P1→P2。

2027-01-02 N-6 變種既有程式 source audit（gate 尚未開）：普通地面單位首次進入焦土會轉成 `cavalry + mutated`，清除原工作／守點狀態；空軍、巨神兵、已登船與死亡單位略過。checkpoint 將 mutated 單位按視野分席；擊殺事件、原陣營淘汰保留與人口排除已有接線。另有待決設計風險：目標掃描對同島地面單位／建築沒有感知半徑，而只限制海空目標距離；玩家可能藉可見變種的追蹤路線推測霧中目標。這不是已證明的 checkpoint 同步 bug；記作 N-6 gate 開啟後的感知半徑／迷霧驗收項。依現行排序不在 P0–P2 完成前擴充變種玩法。未跑測試或 build。

2027-01-02 公開邀請洽談面板再次回報「不會消失」：目前本機候選的關閉按鈕會同步隱藏面板；訪客離開／房主結束先收 UI 再關連線，pending open 會取消序號，房主也以 room code + visitor ID 忽略舊事件。沒有從候選 source review 證明新的本機漏路徑。此回報仍對應公開 Pages 尚未包含候選修正；不能把它當成已上線修好。併入唯一 RC，部署後再釐清並驗收兩端關閉、pending 連線取消、延遲 visitor-started/visitor-left；開發期不跑驗收測試。
