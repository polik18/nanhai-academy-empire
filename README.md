# 南海爭霸

原創架空戰爭題材 RTS。**首頁 `/` 是 V2 滿版 RTS 切片**：可玩單人 AI、四方 AI 混戰；可選海峽、大陸、四島群島三種地形與資源配置，並可建立 2／4／6／8 席真人房間，提供 FFA、2v2、3v3、4v4。多人採 WebRTC RTCDataChannel 點對點傳送戰局資料，由房主瀏覽器模擬；公開 Cloudflare Worker 只交換 WebRTC 建連訊息，不接收玩家指令、不運算戰局。訪客透過 hash 驗證的差量快照同步；不同步時會要求房主補送完整快照。雙設備區網、異地網路 P2P，以及訪客出口 2% 丟包／80±20 ms 延遲下的房間、指令同步均已通過單次驗收；TURN／UDP 受限網路、多小時連線、正式素材與真人長局平衡仍待驗收。另保留 Node／Cloudflare 權威伺服器作為非預設實驗模式，不是公開版玩法。**舊版 `/legacy.html` 保留早期 WebRTC 原型**。三個勢力「健國中學／國語時小／國語實幼」是架空勢力名稱，不採校園題材，各有不同戰略被動能力。

## 執行

```sh
npm install
npm run dev
```

開啟終端顯示的網址。多人戰局由 WebRTC DataChannel 在玩家之間直接傳送；房主瀏覽器負責遊戲模擬。公開版的 Cloudflare Worker 只提供房間訊號與交換 WebRTC offer／ICE 資訊，不處理遊戲狀態或玩家指令；STUN 協助玩家穿越一般 NAT，受限網路可能需要 TURN 中繼。區網測試可在本機啟動 `npm run signal`；GitHub Pages 透過 `VITE_SIGNAL_URL` 連到公開訊號 Worker。Node／Cloudflare 權威伺服器模式是保留的實驗模式，設定 `VITE_AUTH_SERVER_URL` 才會啟用，不屬於公開版預設玩法。`npm run build` 會進行 TypeScript 檢查與正式打包。

Cloudflare Worker 同時包含公開版使用的訊號轉接與非預設的權威模式，兩者使用獨立 Durable Object。以 `npm run signal:worker:dev` 啟動本機 Worker；`npm run test:signal-worker-e2e` 驗收 WebRTC 訊號交換。`npm run test:authority-worker-e2e` 僅驗收實驗用權威模式。登入 Cloudflare 後可執行 `npm run signal:worker:deploy` 發布。Worker 不提供 TURN 中繼。

GitHub Pages 由 `.github/workflows/pages.yml` 執行測試、建置並發布 `dist/`。啟用此工作流程時，Repository Settings → Pages → Build and deployment 的 Source 必須設為 **GitHub Actions**；首次設定後，每次推送 `main` 都會重新部署網站、sitemap、robots 與 favicon。

執行 `CHROME_PATH="/path/to/Chrome" npm run test:perf` 可在 1920×1080 瀏覽器量測 400 單位的普通戰場與 8 席 4v4 高壓交戰，並將當次設備與 FPS／模擬／繪製時間寫入 `docs/performance-report.md`。效能報告只代表報告內記載的設備；發版前應在目標一般桌面重跑。

雙機驗收需先在遠端 Windows 啟動訊號服務 `npm run signal`、Vite 與 Chrome DevTools，並以 SSH 將遠端 5173、8787、9222 轉送至本機相同埠，再執行 `REMOTE_CHROME_CDP_URL=http://127.0.0.1:9222 CHROME_PATH="/path/to/Chrome" npm run test:cross-device`。這會以 Windows 兩個瀏覽器及本機兩個瀏覽器完成房主端模擬的 WebRTC P2P 2v2；最近一次結果與範圍見 `docs/multiplayer-verification-report.md`。

跨網路 P2P smoke 可在本機 Chrome 執行 `CHROME_PATH="/path/to/Chrome" npm run test:cross-network-p2p`。本機瀏覽器會先在公開 Pages 建立真人房間，再派送 `.github/workflows/cross-network-p2p.yml`，由 GitHub Actions 的異地 Chrome 加入、準備並執行訓練指令；測試核對 DataChannel 封包、雙端遊戲狀態與 ICE candidate pair。這需要本機 `gh` 已登入並有 Actions 派送權限，僅是驗收工具，不是公開遊戲的執行依賴。預設為一般網路；`P2P_NETWORK_PROFILE=lossy` 會在 GitHub 暫時性測試 runner 的出口加入 80±20 ms 延遲與 2% 丟包，測完即移除。`npm run test:v2-p2p-sync-e2e` 會以本機兩個瀏覽器驗證 P2P 差量快照、要求重同步及完整快照恢復。需要 TURN 時，在 Vite 建置環境設定 `VITE_ICE_SERVERS='[{"urls":"turn:turn.example.com:3478","username":"...","credential":"..."}]'`。這些值會打包到公開瀏覽器，請只使用限時、可輪替的短期憑證，不能放 TURN 長期共用密鑰。`VITE_ICE_TRANSPORT_POLICY=relay` 會強制只走 TURN，適合驗收中繼；預設 `all` 會由瀏覽器挑選直連或中繼路徑。設定格式錯誤或 relay 模式缺少 TURN 時，遊戲會顯示具體設定錯誤。TURN 服務與短期憑證需由部署者提供；目前尚無 TURN 連線驗收紀錄。

## V2 操作

- 首頁的「實戰教學」會進入無 AI 練習戰場；依序實際選取拓荒者、下達採集指令、建造民居及訓練步兵。每一步完成前不會解鎖下一步，隨時可以結束教學並繼續練習。
- 左鍵選單位／拖曳框選，右鍵移動、採集或攻擊；按住 Shift 再右鍵可下達攻擊移動命令，部隊沿途攻擊可見敵軍並繼續前進；選取部隊後按 P 再右鍵可在目前位置與點選位置間巡邏；按 G 再右鍵可守住指定位置並反擊守區敵軍；先選拓荒者，再從「建造」面板選建築並點選地點。拓荒者每趟最多運送 50 單位，須運回主城或前哨才會入帳。
- 農田可再生食物，讓長局經濟持續運作；金屬與燃料礦點比一般資源採集快，起始金屬及礦點儲量也已提高。拓荒者每趟最多運送 50 單位，須運回主城或前哨才會入帳；金屬用於進階兵種、建築與研發，燃料需進入火器紀後才能開採。群島上的每座島都配置五類資源，拓荒者只會尋找所在島上的資源。AI 會在出生島資源耗盡後以運輸船登陸、建立外島前哨並繼續開採。
- 建造時，選取的拓荒者會走到工地施工；單人可完成，多人會加快進度，施工期間不能被派去採集或移動。樹林採伐後會緩慢再生；選取生產建築可查看訓練進度，建造或招募條件不足時會顯示缺少的資源或前置條件。戰鬥聲依步兵、弓兵、騎兵與重型武器提供不同音色。
- 戰場比原版放大 40%，可用滾輪縮放；同一兵種在畫面內雙擊一名己方單位，可一次選取所有可見的同型部隊。選取軍營／兵營／港口／機場後訓練，佇列會放在該建築；選取建築後在地圖按右鍵設定集合點，新兵完成後會自行前往。選取作戰部隊可按「攻擊／防禦／巡邏」切換行為；巡邏需再右鍵指定路線終點。
- 「訓練」面板生產兵種；「時代」面板升級後開放騎兵、武裝帆船、炮兵、戰艦及空軍。蒼穹紀港口可訓練防空驅逐艦，擅長反制空軍但怕轟炸機，能讓海戰有明確的艦隊搭配選擇。偵察機視野較遠，截擊機克制轟炸機，轟炸機擅長打擊主城與艦艇，防禦塔可反制空軍；「研究」面板可研發補給網、鍛刃工藝、堡壘結構、船體加固與升力翼型，需符合時代、建築和資源條件。
- 三勢力被動：健國中學單位與建築護甲 +2%；國語時小部隊移速 +2%；國語實幼採集 +15%，金屬與燃料總採集效率 +61%，海軍及空軍傷害 +25%。這組數值由 18 場固定 AI 對戰矩陣初步篩檢，仍需真人長局持續調整；完整記錄見 [`docs/balance-report.md`](docs/balance-report.md)。
- 港口可訓練運輸船。運輸船靠岸後，選擇陸軍並右鍵點船即可登船，每艘最多載四名；選擇運輸船後右鍵點岸上地點卸載。運輸船沉沒時乘員也會損失。
- 兵種有軟性相剋：弓箭兵克制步兵、騎兵突襲弓兵與炮兵、炮兵攻城、飛行器打擊艦船與炮兵、防禦塔對飛行器傷害較高；兵種數值尚待長局平衡。
- 方向鍵或 W／S／Q／D 移動視角，滾輪縮放，A 全選軍隊，Ctrl+1–4 設編隊，1–4 呼叫編隊；右上角可切換全螢幕與聲音。
- 主城能量歸零即戰敗；沒有旗台計時勝利。
- 戰爭迷霧會隱藏友軍視野外的敵軍與建築；拓荒者能在火器紀解鎖後採集燃料。戰場選擇提供海峽、大陸、四島群島三種地形與起始／資源配置；群島的四塊陸地需以海軍運輸往返。
- 開始戰役前可選單人 1v1／四方 AI。建立真人房間時可選自由混戰、2v2、3v3 或 4v4，分享 6 碼房號；2v2 固定 4 席、3v3 固定 6 席、4v4 固定 8 席。大廳逐席顯示隊伍、勢力、連線、準備與即時延遲；玩家選勢力後輸入房號加入，所有已連線玩家須按「準備開戰」，房主才可開始，多人更換勢力會取消該玩家的準備狀態。權威伺服器模式下空席由伺服器 AI 接手，斷線後可從戰場選單回到原席並載入最新快照；瀏覽器房主模式則由房主負責模擬，關閉房主頁面會終止該局。
- 戰場選單可將戰局 checkpoint 儲存在此瀏覽器，或匯出／載入單人重播 JSON。重播支援暫停、0.5×／1×／2×／4×速度與時間軸跳轉，播放結尾會核對模擬狀態雜湊；多人重播尚未支援。

## 背景音樂

背景音樂預設播放專案內的《The March of Kings》MP3（使用者已確認擁有使用權），瀏覽器無法播放時會以 Web Audio 合成曲替代；戰鬥音效由獨立 Web Audio 音訊匯流排合成。戰場選單可分別調整音樂與音效音量，設定會保存在目前瀏覽器。

## 舊版兩人連線（`/legacy.html`）

在另一個終端執行 `npm run signal`，兩位玩家分別開啟 `/legacy.html`。一人按「建立房間」，把 6 碼房號傳給對方；另一人輸入房號並按「加入」。雙方的遊戲指令與狀態透過 **RTCDataChannel** 傳遞，WebSocket 僅負責建房和交換連線資訊。

`npm run signal` 預設綁定本機迴路埠 `8787`，適合同機測試。區網測試可設定 `HOST=0.0.0.0` 後啟動訊號服務與 Vite；雙設備區網 2v2 已通過，紀錄見多人驗收報告。跨 NAT／外網需配置 HTTPS/WSS 與 `VITE_SIGNAL_URL`、`VITE_ICE_SERVERS`（STUN/TURN）；目前尚未完成跨 NAT 與 TURN 中繼驗收。

權威 Worker 長時間斷線／重連壓測執行 `npm run test:authority-soak`，預設持續 5 分鐘並反覆重連 8 席對局中的原席；可用 `AUTHORITY_SOAK_MS` 調整時長，或設定 `AUTHORITY_WORKER_URL` 對公開 Worker 測試。此測試不涵蓋跨 NAT、TURN 中繼或封包遺失。

跨網路 WSS 權威對戰 smoke 執行 `npm run test:cross-network-wss`：本機建立臨時房間，並以 `gh` 派送 GitHub Actions Linux runner 從外部網路加入房間、訓練單位並驗證權威資源快照。這只驗收非預設實驗模式，不代表公開版 P2P 已通過外網測試；需要已登入且可派送此 repo Actions 的 GitHub CLI。

## 舊版連線原型（`/legacy.html`）

- 三陣營選擇、採集書本／材料／點心、建造工坊、訓練單位、移動與對抗電腦。
- 佔領中央旗台或拆除對手主基地即可獲勝。
- 左鍵選單位、Shift + 左鍵多選、拖曳框選、右鍵移動／攻擊／採集。

## 里程碑

- [x] P0 規則與三陣營初版數值
- [x] P1 可玩單機垂直切片（仍待實際玩家測試與調平衡）
- [x] P2 WebSocket 訊號服務 + WebRTC RTCDataChannel 1v1 舊版原型（Chrome 雙分頁 E2E 通過）
- [x] V2 滿版單機戰役切片、四時代資料、陸海空基礎兵種、傷害數字、近戰命中特效與本機背景音樂
- [x] V2 2／4／8 席房間、房主權威模擬、RTCDataChannel、訪客指令及視野裁剪快照（八席同機開戰與第八席指令同步 E2E 通過）
- [x] 2v2 隊伍、盟友視野共享與聯盟勝利判定
- [x] P2P／權威房間全員準備狀態與未準備拒絕開戰
- [x] 訪客離線後由 AI 接手，玩家可重回原房間還原權威快照（四遊戲頁 E2E 通過）
- [x] 8 席權威伺服器、指令驗證、AI 補位與席位重連；八瀏覽器 4v4 E2E 通過
- [x] GitHub Pages 公開版採 WebRTC RTCDataChannel 玩家直連；Cloudflare Worker 僅提供建連訊號
- [x] 兩台實體設備區網 2v2、ICE 連線與 DataChannel 封包驗收
- [x] Mac 與 GitHub Actions 外部網路 WSS 權威對戰；遠端玩家收到權威勝負快照
- [x] 異地網路 WebRTC P2P/STUN 驗收（Mac ↔ GitHub Actions Chrome，`srflx/srflx`、指令同步）；TURN／受限 NAT 中繼尚未驗收
- [x] 本機及公開 Cloudflare Worker 各完成 5 分鐘 8 席 soak：各 20 次原席重連、tick／資源隔離／對局存續驗收
- [x] 異地 P2P 輕度網路壅塞驗收（訪客出口 2% 丟包、80±20 ms delay；單次通過）
- [ ] 多小時公網連線、UDP 受限 NAT／TURN 與不同網路環境壓測
- [x] 基礎五項科技、陸海空兵種軟性相剋與防空塔規則（需持續平衡）
- [x] 單人指令重播匯出／載入與狀態雜湊核對
- [x] 基本登陸運輸、四人載量與沉船乘員損失
- [x] 單人重播暫停、0.5×／1×／2×／4×播放、時間軸跳轉與結尾雜湊驗證
- [ ] 擴充並完成海空軍單位線、正式素材與真人長局平衡

V2 目前仍是持續開發中的可玩版本，不宣稱最終規模已完成：區網與一組異地 P2P 路徑（含輕度延遲／丟包）已驗收；TURN／受限 NAT、多小時穩定度、不同 ISP／地區覆蓋、真人長局平衡、正式素材與完整海空軍單位線仍待完成。權威伺服器和跨網路 WSS 留作非預設實驗模式，不是公開遊戲依賴。所有圖形目前由程式繪製，未使用任何正式校徽或建築照片。
