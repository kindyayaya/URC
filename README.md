# Ultimate Raid Collection — V0.1.0-alpha.3h1.1

Every Clear Has a Story.｜管理者後台

## Alpha.3h1 → Alpha.3h1.1（出團錄影）

只更新 GitHub 檔案，不需變更規則或初始化。管理後台 → 出團管理 → 影片 HTTPS 網址（每行一個） → 儲存。前台攻略歷程顯示錄影數量；點擊場次後可開啟影片。沒有影片時不顯示影片區塊。出團資料本身為公開資料，錄影連結亦公開；YouTube 不公開影片（知道連結者可看）不等於私人影片。

## Alpha.3 → Alpha.3h1

只更新 GitHub 網站檔案，不需發布規則或初始化資料庫。登入一次後測試 F5、新分頁、關閉瀏覽器再開啟，以及登出後重新開啟。

## 現有專案升級（Alpha.2 已完成初始化與驗收）

實際站址：https://kindyayaya.github.io/URC/ （大寫 URC，永久網址大小寫保留）。

1. 不刪除 Firebase 專案、資料庫或 `adminAccess`，也不再次初始化。建議更新前確認 `siteMeta/main`、`raids`、`sessions` 及 `adminAccess` 仍存在。保留原 alpha.2-configured ZIP 與規則以便回復程式。
2. 到 Firebase Console → Firestore → 規則，完整替換成此包 `firebase/firestore.rules`，按發布。不要使用測試模式或任意公開寫入。規則保留原 Google UID 授權、公開讀取與互動寫入拒絕，新增管理者交易式核心寫入。
3. 解壓 ZIP，將內容上傳 GitHub `URC` repository 的 `main` 根目錄，覆蓋原有檔案；新檔 `admin.html`、`css/admin.css`、`js/admin.js`、`js/admin-model.js` 必須上傳。保留 `.nojekyll`。確認 Actions 部署成功。
4. 開啟 https://kindyayaya.github.io/URC/admin.html ，使用原先授權的 Google 帳號登入。首頁頁尾也有管理後台入口。管理者登入後由 Firebase 持久保留於同一瀏覽器，重新開啟時重新查驗管理權限；公用電腦務必登出。玩家 ID 記憶不受影響。現有 Firebase Web config 已內建，不需 npm、Firebase CLI 或重新設定 Firebase Authentication。
5. 確認總覽讀到原有 7 個副本與 20 場 UWU 出團（若已有自行修改則以正式資料為準）。先用既有 `alpha2-test` 測試修改、前台讀取，未被引用時可用玩家管理中的專用按鈕清除。按 docs/TESTS_ALPHA3.md 驗收新增權限。
6. 若登入失敗，確認 `adminAccess/{原 Google UID}` 的 `enabled` 為 boolean true；若登入成功但儲存拒絕，確認 alpha.3 規則已發布。不要為排錯開放資料庫。管理者身分不會因知道網址而取得。

## 管理工作順序

玩家管理：建立永久代號（小寫英文、數字、_、-）及玩家 ID（中文可）；別名可供登入；停用、轉協力夥伴均保留舊收藏。新建玩家/副本/徽章時拒絕已存在代號。玩家 ID 不是真實身分驗證。

副本管理：編輯名稱、稱號、起始日期、官方推出順序、主色、簡介、封面/主視覺與通關影片 HTTPS 網址。初通關保留已知歷史日期；尚未開始的副本設定開始日期後即解鎖。空值保留未知資料。

副本名單：逐人指定正式收藏成員及互動權限。協力夥伴可列入副本但不計入分母；更動正式名單後要重新確認。歷史收藏不刪除。團隊通關後鎖定正式分母，仍可管理互動權限與非收藏協力夥伴。

出團管理：可選現有場次補日期、進度、里程碑、時長及影片，或自動產生下一場次、台灣當日日期、前次配置。只記錄已知的團員及協力夥伴，最多八位，不強填路人；舊的未知場次保留空值。與個人/團隊通關有關聯的日期及配置不得任意修改。

通關管理：先有攻略起始日、正式收藏成員及出團日期，選玩家、場次、職業、職位、角色名稱及選填伺服器/肖像。若舊場次名單未知，管理者須勾選確認該次確為符合資格的固團出團。依副本、職位分別配發 URC-AAA-BB-CC，01 起；不再配發既有玩家同副本編號。同一職業不重複收藏；追加不同職業保留初通關快照。全員通關須先確認正式名單、所有列入分母的團員有收藏，再主動確認。以最後一位指定成員初通關場次為團隊通關日期及場次。原始快照與收藏編號不提供任意覆寫或刪除；有錯誤須另規劃維護方式。

收藏內容：編輯個人故事、影片、照片連結、語錄、個人天數/場次；不改初通關快照。

徽章管理：通用/副本專屬、名稱、說明、文字占位圖示、分類、排序、啟用/停用。既有徽章範圍不可改；正式圖像及授予在 alpha.5。媒體目前只填 HTTPS 連結，不上傳圖片。

## 安全與限制

- Firebase Web SDK 沿用驗收通過的 13.4.0；管理者與一般匿名玩家使用不同 Auth app，管理者必須 Google 登入且已有 enabled 授權。Firestore 規則不允許客戶端變更 adminAccess。
- 公開核心資料可由任何人讀取，只存公開欄位。私人 IP、UID、管理備註不可放進公開集合。`privateAudit`/`privateNotes` 仍只允許指定管理者讀、所有用戶端寫入拒絕。Alpha.3 尚未收集 IP、未提供私人日誌 UI。
- 管理寫入使用 Firestore transaction，核心變更與 `siteMeta/main.adminRevision` 一起更新；避免兩個管理頁以相同舊版本寫入。無需手動新增此欄，首次儲存自動由 0 變 1。直接從 Console 編輯資料不會自動增加版本；升級後請避免同時用 Console 修改核心資料。資料完整性檢查由管理 UI 執行，不聲稱可防止有管理權限的專案擁有者直接修改資料。
- 不允許一般玩家直接新增、修改、刪除核心文件，也不允許投稿/讚譽直接寫入。除了未引用的 Alpha.2 測試玩家，不開放核心刪除。歷史名單/收藏及編號保留。
- 不需要部署 Storage 或 Functions。Blaze 預算警示非費用上限。完整備份/復原、原始圖片上傳、時光膠囊真實投稿與 IP 90 天稽核、讚譽授予仍為後續版本。
- 先前 alpha.2 八項功能與六項規則測試由使用者回報通過；本版程式測試、資料模型及 SDK 交易模擬通過，但新規則尚未在真實 Firebase 或 Emulator 驗收。Chromium 測試環境阻擋網頁載入，實際桌面/手機 UI 與 Google 授權、交易寫入待上線驗收。

## 測試與文件

Node 22：`node tests/smoke.cjs`、`node tests/cloud-mock.cjs`、`node tests/admin-model.mjs`、`node tests/admin-transaction.cjs`。不會連線正式 Firebase。`docs/TESTS_ALPHA3.md` 為部署後測試。`docs/SPEC_V1.3.md` 為規格更新，舊文件供歷史查閱。`CHANGELOG.md` 為版本紀錄。
