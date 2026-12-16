# 南海爭霸效能實測

- 日期：2026-12-16T10:26:55.665Z
- 設備：Apple M2 Max，12 logical cores，32 GiB RAM
- 軟體：Chrome (Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) HeadlessChrome/159.0.0.0 Safari/537.36)；Node v26.8.2
- 畫面：1920×1080，devicePixelRatio=1
- 每場先暖機 60 frame，再統計 300 frame；同一瀏覽器工作階段逐場量測。
- 高壓局使用 8 席 4v4 對立聯盟，400 單位集中交戰，單位生命值提高以避免量測期間大規模淘汰。
- 測量值：FPS 為 requestAnimationFrame 間隔；render 為 Canvas 呼叫耗時；simulation 為每次 50ms 模擬更新耗時。

| 場景 | 單位數 | 平均 FPS | p95 frame ms | 平均 render ms | p95 render ms | p95 simulation ms |
|---|---:|---:|---:|---:|---:|---:|
| 400 units, low combat | 400→400 | 60.00 | 16.70 | 1.88 | 2.30 | 2.50 |
| 400 units, 8-seat 4v4 combat | 400→400 | 60.00 | 16.70 | 1.90 | 2.30 | 3.50 |

結果只代表此設備與 headless Chrome；其他一般桌面仍需實測。
