# V2 首次載入素材基準

盤點日期：2026-12-18  
程式基準：工作樹衍生自 `b3fadca`，素材轉檔尚未提交。  
測量環境：Apple M2 Max、12 logical cores、32 GiB RAM、Chrome headless；Vite localhost、全新 browser context、CDP cache disabled。

## 結果

| 項目 | 轉檔前 | 轉檔後 |
|---|---:|---:|
| V2 啟用遊戲圖片 | 26 張 | 26 張 |
| 素材清冊檔案大小合計 | 16,379,930 bytes（15.62 MiB） | 13,736,030 bytes（13.10 MiB） |
| 本次轉換的五張 PNG | 9,106,420 bytes | 6,462,520 bytes |
| 五張圖減少 | — | 2,643,900 bytes（29.0%） |
| 全部啟用圖片減少 | — | 2,643,900 bytes（16.1%） |
| 本機冷快取到素材進度層隱藏 | 未量 | 536 ms（轉檔後單次） |
| 390×844 DPR 3、4 倍 CPU、4 Mbps 下行／150 ms 冷載入 | 未量 | 35,082 ms（轉檔後單次） |
| 模擬手機載入素材回應 | 未量 | 59 個、13,751,690 bytes、0 HTTP／網路失敗 |

轉換項目：勢力立繪、三張古代兵種圖集、教堂插畫。採 lossless WebP；alpha byte 逐像素相同，alpha 大於 8 的像素 RGB 逐像素相同。透明度 0–8 的 RGB 可能被編碼器正規化。原 PNG 的 SHA-256 與成品 SHA-256 記錄在 `src/assets/ART-SOURCES.md`，成品逐檔 hash 同步到 `src/assets/ART-PROVENANCE.json`。

本機冷載入期間共觀察到 59 個 `/src/assets/` 回應、13,751,690 bytes，全部 HTTP 200，涵蓋圖片以外的素材。Chromium 網路模擬下遮罩維持約 35 秒；期間未觀察到 HTTP 或 network failure。此值只代表 localhost、headless Chrome 與 M2 Max，不等同真實手機表現；536 ms 與 35,082 ms 均為單次量測，需多輪取中位數及低階手機／真實網路數據後，才可設定正式載入時間門檻。

## 回歸

- `node --test tests/art-assets.test.mjs`：10/10 通過；包含啟用素材來源 hash、格式、PNG/WebP 頭與 13.5 MiB 素材下載預算。
- `node --test tests/art-loader.test.mjs`：請求失敗與 decode 失敗都不會誤報成功；載入進度逐張更新。
- `CHROME_PATH='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' npm run test:v2-e2e`：桌機、多地圖、手機觸控選取／移動／建造及平板觸控選取通過；所有圖格與遊戲素材解碼驗證通過。
- V2 E2E 主動阻擋勢力立繪請求，確認錯誤訊息、進度未顯示 100%，解除阻擋後按重試能完成載入並進入遊戲。
- `npm run build`：TypeScript 與 Vite production build 通過。

下一步：量測實體手機冷載入；按開局必要素材、所選勢力與目前時代分批載入其他素材，減少首次載入必須下載和解碼的內容。尚未拆分素材預載佇列；目前玩家仍須等待全部 26 張啟用圖像完成預載。

## 分階段選單載入（基於 aaa7b70，2026-12-18）

選單先載入並解碼勢力立繪，備妥後即可選勢力、調音量與操作房間；其餘戰場圖在背景下載。Renderer 的圖片請求延至立繪完成後才開始，避免爭用下載頻寬。開始單人、教學或收到多人開戰時，仍須等待完整戰場圖解碼；失敗提示與重試保留。此階段仍下載全套戰場素材，尚未依當局勢力／時代裁減。

重跑命令：`CHROME_PATH='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' node tests/art-load-benchmark.mjs`。設定與前一輪一致：390×844 DPR3 觸控、4×CPU、4 Mbps 下行／2 Mbps 上行、150ms latency、cold cache、localhost Vite。

| 指標 | 先前單次 | 分階段第 1 次 | 分階段第 2 次 |
|---|---:|---:|---:|
| 選單可操作 | 35,082 ms（等待所有素材） | 10,340 ms | 10,336 ms |
| 全套戰場素材備妥 | 35,082 ms | 34,921 ms | 34,917 ms |
| 素材回應／bytes | 59／13,751,690 | 59／13,751,690 | 59／13,751,690 |
| 圖片請求失敗 | 0 | 0 | 0 |

兩次模擬的選單等待縮短約 70.5%；不能推論實體手機有相同改善。測量時本機未啟動的 invites／matches 與外部統計端點有失敗，benchmark 另列 serviceFailures，沒有將服務失敗算成圖片成功。數據屬瀏覽器模擬，仍缺實體手機樣本。

V2 E2E 額外阻擋主建築圖集回應，確認手機選單可操作、按教學後顯示載入遮罩且不露出未備妥戰場，解除阻擋後順利開局；原有斷圖／重試、桌機、多地圖、手機及平板回歸也通過。TypeScript／production build 與素材單元 12/12 通過。

分階段切片的首次 CI `50278391366` 在既有步兵訓練 E2E 失敗，未部署。調查找到 command grid 的 pointerup 計時器會在延後的 click 到達前移除原按鈕。新增 pointerup→等待 450ms→click 回歸；將 handler 換回舊碼時，該測試因原按鈕已斷開 DOM 而失敗。修正後 4×CPU 的桌機／多地圖／手機／平板 E2E 通過；保留完整發布門禁，不以本機通過取代 Pages 驗收。
