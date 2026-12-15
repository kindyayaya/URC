# Ultimate Raid Collection｜開發規格書 V1.2

2026/12/14 · 取代 V1.0 中已被修正之規格 · 網站版本 V0.1.0-alpha.2

## 01 專案與設計

URC 為固定團非商業數位紀念館。Every Clear Has a Story. 收藏共同攻略歷程、個人成就與隊友回憶。實體小物設計與 QR Code 製作不在範圍；永久網址相容必須維護。繁體中文主、英文輔。古典黑金＋FF14 以太＋成就收藏介面；各副本專屬配色；個人頁參考冒險者銘牌。可採用適用授權允許之官方素材及高度參考官方 UI，保留版權與非官方聲明；不做動畫。第一版先用原創占位美術。

## 02 玩家及收藏識別

- 固團成員人數不固定，路人不建檔、不占展示欄位；管理者指定協力夥伴，可跨副本投稿與給予讚譽，不具收藏資格，不計入團隊通關進度。一般訪客僅瀏覽。
- 每位玩家有唯一永久英文 `playerId`（小寫英數、底線、連字號，不回收），由管理者建立，網址可見、介面無需顯示。玩家使用可中文／英文且唯一的 ID (`displayName`) 進入及署名；可修改暱稱、維護別名，不影響永久代號。特殊代號變更須保留舊代號導向。離團者保留收藏，管理者可個別停用互動或改列協力夥伴。
- 玩家只需首次輸入 ID，後續同一瀏覽器本機資料保留即記憶；提供切換、退出。一般玩家背景匿名 Firebase Auth，無密碼或亂數；是自選身分，不是本人驗證。指定管理者 Google Auth 才有真實管理權限。直接開啟個人紀念網址不會自動切換身分。
- 收藏編號 `URC-AAA-BB-CC`；AAA 為副本縮寫；BB 為通關時職位 MT/ST/H1/H2/D1/D2/D3/D4；CC 同副本同職位兩位數流水號從 01 起、不重分配。每玩家每副本一件主收藏；後續換職通關不改主編號。
- 固定根網址 `https://kindyayaya.github.io/URC/`。一般首頁無參數；副本 `?raid=UWU`；個人收藏館 `?player=xinli`；個人紀念頁與 QR 入口 `?player=xinli&raid=UWU`（xinli 為例）。不得加版本至永久網址。搬遷保留舊入口及參數。`demo=1` 為 alpha 本機演示，不屬正式永久網址。

## 03 副本與出團

- 僅參與固定團出團活動並通關者解鎖；單獨野團通關不列入。每副本由管理者設定預定收藏成員名單，可增減；退出仍保留回憶與既有收藏。全員通關才叫團隊通關；首次通關與團隊通關分別保留，若同場可合併節點。正式通關後的新成員情況由管理者調整，不自動使已解鎖紀錄消失。
- 狀態：LOCKED 尚未開始不可入；IN PROGRESS 開始攻略後可進入；CLEARED 全員通關後開放完整回憶及讚譽。個人已通關即個人解鎖，不必等全員。
- 固定排序：團隊已通關依日期由早至晚；其次攻略中依起始日期；最後尚未攻略依官方推出順序。個人頁沿用相同團隊排列，以個人收藏狀態決定導向。
- 兩階段時間軸：開始攻略至初通關；初通關至全員通關。曆日差計算天數；各階段出團次數分別記錄，不受後續追加職業通關影響。每次出團皆有紀錄，預設重要里程碑、可切完整紀錄，點場次可查回憶。後台新建預設當日日期、下一場次、上次出團配置，進度選填、可標里程碑；紀錄固團及協力夥伴的當次職業與職位，路人不錄。
- 個人通關保存當時角色名、肖像、伺服器（選填）、職業、職位與日期；不追蹤最新遊戲角色資料。每職業只點亮一次，保留首次使用該職業符合資格通關的日期、職位、出團。Job Collection 顯示各職業亮燈；主收藏及永久網址不變。未有真實資料使用明確占位。

## 04 頁面

| 頁面 | 內容與行為 |
|---|---|
| 一般首頁 | 品牌、統計、所有副本、攻略狀態、收藏者入口。攻略中與全員通關可進入副本。 |
| 個人收藏館 | 依最近一次歷史通關肖像（可用占位）、個人收藏進度、累積讚譽；個人已通關進個人紀念頁，個人未通關但攻略已開始進副本頁，未開始鎖定。 |
| 副本紀念頁 | 主視覺、初通關及全員通關里程碑、兩階段天數與出團次數、完整出團、固定團收藏成員、通關影片、共同回憶、團隊紀念品展示（若有）。 |
| 個人通關紀念頁 | 典藏證書、角色及稱號、初通關日期、編號、職業亮燈、個人心得/影片/照片/語錄/天數與次數（選填）、讚譽；不顯示實體紀念品照片。 |

所有頁提供返回首頁或相關團隊／個人頁，空選填區可隱藏，無效網址／讀取錯誤可回首頁。電腦與手機 RWD，圖片延遲載入。管理後台簡潔。

## 05 回憶及讚譽

### Memory Capsule
攻略期間可極簡投稿心得，標題分類不強制，圖片影片選填亦可單獨投稿；自動帶入玩家、副本與日期。預設最新出團，可補登或不指定。所有指定固團及協力夥伴可投稿，不要求當日出席；依場次自動標示當日參與、職業與職位，或未參與（未指定場次則不判定）。攻略期間可看自己投稿及封存數量；管理者日常前台相同，需時可經真正 Google 登入後台查看全部。全員通關後解封、可繼續投稿，解封前可改刪自己的原文，解封後原始封存內容保留，可追加回顧；管理者可修正錯誤或移除不適當內容。依照片、影片、迷因、語錄、故事篩選，支援場次關聯，精選功能後續完善。

### Kudos
全員通關後才開放。給予對象為該副本固團成員；固團及指定協力夥伴可給予；不自我讚譽、署名玩家 ID、徽章可複選、留言選填，即時發布。同副本同給予者同接收者同徽章最多一次，不同副本可再次給予；不設排行榜或等級。通用與副本專屬徽章並存，通用可跨副本累積，右上角數字顯示次數（參考使用者圖，僅數字呈現、不限制圖案造型），點擊看給予者及留言。徽章名稱、美術及清單後續決定。

## 06 媒體、權限、隱私與備份

- GitHub Pages 原生 HTML/CSS/JS；核心資料集中 Firestore，日常管理不重新部署。Firebase Auth 管理者 Google／一般玩家匿名技術驗證。Firebase Storage 啟用 Blaze，圖片選取/拖曳/貼上，自動壓縮於瀏覽器，靜態優先 WebP，長邊 1920 px、目標 300 KB、上限 500 KB、每次最多 5 張，不儲存原圖；費用警示（非支出上限）。影片使用外部 YouTube 等 HTTPS 連結、可指定起始時間、不上傳原影片。
- 核心資料只能由指定 Google 管理者透過實際後端授權修改。一般玩家 ID 冒名及跨裝置無法驗證本人；匿名 UID 用於操作來源及安全限制，不等同真實玩家。封存屬介面儀式，不能保證隱私。正式實作需受控提交服務、欄位/內容大小與頻率、檔案格式/大小、狀態及徽章去重檢查、管理者清理；不可開放任意公開寫入。一般玩家修改刪除只能基於受限來源及規則，無法保證跨裝置本人權限，需在實作時驗證策略。
- 投稿、讚譽與留言 IP 由可信任 Cloud Functions 等後端自動取得，與公開紀念資料分開儲存，只有指定管理者經後端授權可查（包括 API 限制）。保存 90 天並設定到期清除，不納入永久備份；不主動記錄一般瀏覽 IP、不自動封鎖或限制同 IP 登入；首次互動前簡短告知。IP/匿名 UID 僅輔助追查，不能證實本人；平台可能另有安全日誌。alpha.1 尚未啟用此功能。
- 後台管理副本、玩家、出團、里程碑、通關、職業追加收藏、回憶、徽章及讚譽；完整 ZIP 匯出 JSON＋圖片＋外部媒體連結與設定，匯入復原前完整性與版本檢查、確認避免誤覆蓋（V0.2.0 後）；影片原始檔另存，GitHub 保留程式。

## 07 Firestore 邏輯資料模型

以下為主要欄位方向，實際文件路徑、索引、交易、Security Rules 及投稿服務於 alpha.2 確認；本機 JSON 先以同名陣列實作。空值與假資料分離。`createdAt`/`updatedAt` 正式版使用伺服器時間，必要私密資料獨立集合。

| 集合 | 主要欄位 |
|---|---|
| players | playerId, displayName, aliases, urlAliases, memberType, active, joinedAt；私密備註另存 |
| raids | raidId, nameZh, nameEn, clearTitle, releaseOrder, collectionOrder（可選）, status, startDate, firstClearDate/Session, teamClearDate/Session, theme/accent, coverImage, heroImage, description, clearVideo |
| raidMembers | raidId, playerId, joinedDate, collectionEligible, status, notes（依可見性分離） |
| collections | collectionId, raidId, playerId, firstClear{characterName,server,job,role,portrait,clearDate,clearSession}, jobClears[{job,role,clearDate,clearSession}], personalStory, clearVideo, gallery, quotes, personalDays, personalSessionCount, createdAt, updatedAt |
| sessions | sessionId, raidId, sessionNumber, date, duration, participants[{playerId,job,role}], progress, isMilestone, videoLinks, notes, createdAt, updatedAt |
| memories | memoryId, raidId, sessionId, playerId, content, category, images, videoLinks, isFeatured, createdAt, updatedAt, 追加回顧資料；匿名 UID 與 IP 稽核依權限另存 |
| badgeDefinitions | badgeId, nameZh, nameEn, description, icon, category, scope, raidId, sortOrder, active |
| kudos | kudosId, raidId, senderId, receiverId, badgeIds, message, createdAt, updatedAt；伺服器執行去重 |

## 08 UWU 與 Roadmap

正式 UWU：絕神兵破壞作戰／The Weapon's Refrain (Ultimate)；通關稱號「破壞絕 究極武器之人」；2026-10-26 起、2026-12-10 初通關、45 天、20 場。已知里程碑：10/26 1st 進火神；10/31 4th 進土神；11/17 9th 進二運；11/21 11th 進三運；12/09 19th 家長會；12/10 20th 初通關。原始提報8人，不等於正式收藏名單；全員日期、團員資料、其餘場次與影片皆待補，不假設 CLEARED。alpha.1 展示國際服絕本清單供收藏擴充，非 UWU 翻譯與繁中服開放狀態待正式校對。

| 版本 | 功能 |
|---|---|
| V0.1.0-alpha.1 | 已交付本機資料四頁、永久網址、RWD CSS、ID 記憶、職業亮燈、回憶／讚譽預覽；程式層測試通過，實際瀏覽器部署驗收待做。 |
| alpha.2 | Firebase 串接、一般匿名技術驗證、管理者 Google Auth、權限與受控後端、IP 稽核設計。 |
| alpha.3 | 管理後台、玩家與協力夥伴、副本、出團、里程碑、個人／職業通關。 |
| alpha.4 | 時光膠囊真實投稿、壓縮上傳、影片、場次、回顧、解封及 IP 紀錄。 |
| alpha.5 | 通用與專屬徽章、留言、去重、即時發布及管理。 |
| beta.1 → V0.1.0 | 整合測試與核心功能正式上線；含權限、費用、媒體、永久網址及手機驗收。 |
| V0.2.0+ | 完整備份復原、完整徽章美術、精選回憶、進階圖片管理；不做動畫。 |

每版交付完整 ZIP、部署說明、測試清單、變更紀錄、已知問題及更新規格。未實作項目不可標示已完成。

## 09 V1.2 實作增補（alpha.2）

- alpha.1 使用者回報測試完成。alpha.2 保留原頁面及永久網址；Firebase Web 設定由 `js/firebase-config.js` 提供，null 為本機預覽，正式雲端失敗不靜默回退；示範模式永遠本機。SDK 版本固定 13.4.0。
- Firestore 八集合維持原名；另外 `siteMeta/main` 保存 schemaVersion 與 jobGroups。正式文件 ID：players=playerId、raids=raidId、raidMembers=raidId+playerId（須唯一）、collections=collectionId（後續伺服器保證玩家與副本唯一）、sessions=sessionId、badgeDefinitions=badgeId、memories=memoryId、kudos=kudosId（後續伺服器保證三方唯一／徽章去重）。初始化只建立 raids、sessions、siteMeta，不含未知玩家或示範資料。其他集合由後續 CRUD／提交服務建立。
- 玩家只首次輸入 ID，背景匿名驗證、記住瀏覽器；離開個人模式清除玩家代號，技術匿名 UID 保留，不等同玩家身份。Google 管理者獨立 Auth app、alpha.3h1 起瀏覽器持久登入（開啟後台重新查驗授權，公用電腦須登出）；登入不等於管理權限，僅 Firebase Console 建立 `adminAccess/{UID}` 的 enabled=true 且 Google provider 才授權。adminAccess 不能由客戶端修改；專案 IAM 亦須由本人控制。
- `setup.html` 為首次初始化工具，不是完整管理後台；全批次拒絕覆寫，已初始化不能重複操作。alpha.2 規則允許前台讀公開核心集合，公開回憶與讚譽只查 published=true；禁止一般玩家所有直接寫入，管理者僅首次建立核心 seed。公開文件不得存私人備註、匿名 UID、IP。封存尚未實作自身與數量讀取；後續由受控服務處理。
- `privateAudit`、`privateNotes` 目前只允許指定管理者讀取，客戶端寫入拒絕。未來 Cloud Functions 使用伺服器 UID、可信連線 IP、伺服器時間、投稿 ID、操作種類、expiresAt（90 天）等，在權限及節流檢查後提交；TTL 及刪除機制在 alpha.4/5 啟用並驗證。IP 不進永久備份；TTL 清除可能有延遲，後續後台不得顯示已過期資料。未實作 IP 收集、Functions 或 Storage 上傳，Storage 規則預設全拒絕。
- 本機原功能回歸與 SDK 模擬測試通過；實際 Firebase 連線與 Rules 測試待專案設定，不能宣稱已完成安全驗收。alpha.3 先處理管理後台，再 alpha.4/5 實作互動服務。完整 ZIP 部署與驗收清單見 README、docs/TESTS。

## 10 V1.3 實作增補（alpha.3）

- 使用者已回報 alpha.2 八項功能及六項安全規則均通過、Blaze 已啟用、正式資料已初始化、唯一 Google 管理者已授權。正式站址以已部署的大寫 `https://kindyayaya.github.io/URC/` 為準；原小寫路徑非實際網址。此版更新文件及 404 返回網址，不改查詢參數路由。
- 新增 `admin.html`、管理總覽、玩家、副本、名單、出團、通關、收藏展示、徽章定義八模組；保持管理者獨立 Google Auth 與原 `adminAccess` 權限。使用現有 Firebase config，無重新初始化或資料遷移。一般前台不需重新輸入 ID。
- `raidMembers` 文件 ID = `raidId__playerId`；加入 `interactionAllowed` 供後續互動服務；`collectionEligible` 決定分母。協力夥伴不列入分母，可保存名單與互動權限。確認名單後才計算全員通關；團隊完成後禁止改動正式分母，保留歷史。個人初通關及職業追加須有對應場次、日期、職業/職位，未知舊名單需管理者確認。每副本/職位自動分配 01–99 且不回收。初通關快照及職業首次紀錄不開放任意覆寫或刪除；展示內容獨立編輯。
- 管理寫入使用 transaction 與 `siteMeta/main.adminRevision` 版本檢查，同時更新 timestamp，不需手動建立 revision。規則要求指定 Google 管理者且同一交易中 revision 前進，原 `adminAccess` 禁止客戶端寫入。管理 UI 負責業務欄位驗證，Console/IAM 可繞過客戶端規則，不能與後台同時編輯而期待版本自動同步。
- 暫時測試玩家 `alpha2-test` 可由後台在未被核心資料引用時專門刪除，其他正式資料暫不提供刪除。媒體僅接受 HTTPS 連結，文字徽章圖示占位；圖片真實上傳、回憶、讚譽與 IP 後端仍未啟用。
- 本版 Node 回歸、模型與 SDK 模擬測試通過。未執行真實 Firebase 或 Emulator 規則測試，Chromium 受環境限制，正式頁面與新規則需部署驗收。下一版 alpha.4 啟用時光膠囊及安全投稿後端。

## Alpha.3h1.1 補充：出團錄影

- 每場出團既有 `sessions.videoLinks` 支援一或多個 HTTPS 影片連結，管理後台每行輸入一個。攻略歷程標記錄影數量，當日紀錄顯示觀看入口，未填則隱藏。與時光膠囊解封無關，連結為公開出團資料；影片觀看仍依平台權限。批次匯入規劃納入此欄位，尚未實作。
