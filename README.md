# Ultimate Raid Collection — V0.1.0-alpha.1

本版是可部署的靜態介面原型，不是已串接 Firebase 的正式紀念館。原生 HTML / CSS / JavaScript，無需 npm、建置工具或 Firebase 設定即可部署。

## GitHub Pages 部署（Windows / GitHub 網頁介面）

1. 將交付的 ZIP 解壓縮。確認解壓後可看到 `index.html`、`404.html`、`.nojekyll`、`assets/`、`css/`、`js/`、`data/`。
2. 登入 kindyayaya GitHub，建立或使用名為 `urc` 的 Repository。若用免費 Pages，一般需公開 Repository。請勿上傳未取得同意的玩家資料或私人媒體。
3. 將 ZIP 內的網站檔案及資料夾直接上傳到 Repository 根目錄（不要再包一層 `urc_alpha1`）。保留相對路徑；若網頁上傳忽略 `.nojekyll`，可在 GitHub 新增同名空檔。
4. 到 Settings → Pages → Build and deployment；Source 選 Deploy from a branch，Branch 選 `main`，Folder 選 `/ (root)`，Save。
5. 等 GitHub 顯示部署成功，開啟 `https://kindyayaya.github.io/urc/`。若已存在同名 Repository，先確認備份現有內容。

本版未替你建立 Repository、設定 GitHub 或部署，因此以上網址仍為預計網址。Pages 實際部署設定以 GitHub 介面為準。

## 本機預覽

請勿直接雙擊 index.html（ES module / JSON fetch 可能被 file:// 限制）。安裝 Python 後，在解壓目錄開啟 PowerShell：

```powershell
py -m http.server 8000
```

瀏覽器開啟 `http://localhost:8000/`，結束時按 Ctrl+C。

## 正式資料與示範模式

- `data/archive.json` 是目前已知的真實紀錄：UWU 2026-10-26 開始、2026-12-10 初通關、20 次出團、6 個已知里程碑；未知日期、成員、職業、照片、影片、全員通關資料保留空值。
- 因全員通關日期和正式收藏成員名單未確認，UWU 暫列 IN PROGRESS，不冒認為團隊 CLEARED。
- `data/demo.json` 是純虛構資料，只有 `?demo=1` 時使用；示範模式每頁皆標示，身分記憶與正式資料分開。沒有真實玩家 ID 可用，請用示範模式測試。
- 首頁頂端「進入示範模式」→ 右上「收藏者入口」→ 輸入 `測試團員 ST`（含中間空格）→ 保持記住身分勾選。其他可用 ID：`測試團員 MT`、`測試團員 H1`、`測試團員 D1`、`測試團員 D2`、`測試協力夥伴`。
- 測試 URL（部署後才能使用）：
  - 首頁 `/urc/`
  - UWU `/urc/?raid=UWU`
  - 示範首頁 `/urc/?demo=1`
  - 示範個人收藏館 `/urc/?player=demo-st&demo=1`
  - 示範個人紀念頁 `/urc/?player=demo-st&raid=UWU&demo=1`
- **不要印製任何示範網址 QR Code。** 正式永久網址不帶 `demo=1`，待真實代號與資料確認後才發行。
- 從個人頁直接開啟不會自動冒用該玩家身分；只在輸入 ID 後才記憶。直接按「團隊收藏」可暫時查看團隊首頁；退出個人模式會清除該模式的記憶。

## 本版功能及限制

已實作四頁、固定參數路由、卡片排序、歷史紀錄顯示、里程碑/完整出團切換、職業亮燈及詳情、讚譽累計數字及詳情、回憶分類/場次詳情、玩家 ID 入口、本機記憶與退出、RWD CSS、錯誤提示。時光膠囊與讚譽的投稿介面僅供預覽，送出與上傳按鈕停用，不會寫入資料。未實作 Google 登入、匿名驗證、Firestore、Storage、Cloud Functions、IP 收集、管理者後台、真正封存或備份復原。

第一版原創幾何圖形、文字職業代碼及暫定徽章為占位，未打包官方圖片。鎖定卡片包含國際服截至 2026-12 的七個絕本；非 UWU 名稱採常用簡稱，DMU 使用英文名稱，並未宣稱繁中服已開放全部副本。正式翻譯及素材後續可替換。

## 測試

有 Node.js 可執行 `node tests/smoke.cjs`。此為模擬 DOM/儲存環境的程式層測試，不等於實際瀏覽器驗收。詳見 `docs/TESTS.md`。本次環境 Chromium 導覽受管理政策限制，實際排版、觸控及 GitHub Pages 部署尚未驗收。

## 檔案維護

- `index.html`：唯一頁面入口。
- `css/site.css`：共用視覺與 RWD。
- `js/app.js`：路由、UI、讀取資料、身分記憶。
- `data/archive.json`、`data/demo.json`：正式占位及示範資料，八個主要集合的本機結構。
- `docs/SPEC_V1.1.md`：最新版規格（取代舊 V1.0 決策）。
- `CHANGELOG.md`：版本紀錄。
- `tests/smoke.cjs`：本機邏輯測試。

資料來源：UWU 由使用者提供；國際服絕本與職業清單參考 https://ffxiv.consolegameswiki.com/wiki/Raid 、 https://www.icy-veins.com/ffxiv/dancing-mad-ultimate-guide-and-overview 、 https://press.it.square-enix.com/FINAL-FANTASY-XIV-DAWNTRAIL-JOB-ACTIONS-TRAILER-UNVEILS-NEW-JOB-ACTIONS-FOR-21-JOBS-INCLUDING-NEW-VIPER-AND-PICTOMANCER 。
