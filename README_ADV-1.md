# URC V1.1.4｜Firebase 後端更新包

配對前端：URC V1.1.4 website。開發基準為 V1.1.1 ADV-1 後端、V1.1.3 網站作業版本。本包含完整的 Functions 原始碼以便 Firebase CLI 部署，但**只更新下列五支 Functions**。未部署、未接觸正式 Firebase 資料；無一次性資料遷移、無 Firebase 專案初始化、無安全規則改動。ADV-1 與 CORE-1 既有契約版號維持不變。

## 部署前（先保護正式資料）

1. 從現行正式網站下載完整備份 ZIP，確認沒有缺圖。保留目前網站及 Firebase Functions 原始碼。
2. 將此包解壓至獨立資料夾，不直接覆蓋現有原始碼。由此資料夾執行：
   
       node check-base.cjs "你的現行 Firebase 原始碼目錄"

   BASE-SHA256.json 對應先前交付的 V1.1.1 ADV-1 後端函式與規則。如果出現 DIFFERENT 或 MISSING，請先確認實際差異、整合較新的正式程式後再部署；不得直接覆蓋。比對通過只證明原始碼一致，不代表已驗證雲端部署版本。
3. 確認 Firebase CLI 已登入具部署權限的帳號，並以 firebase projects:list 核對專案 ultimate-raid-collection（與前端設定相符）。建議先進行 Firebase Emulator / 測試專案驗證。Node.js runtime 為 24。

## 部署順序

先在解壓後的後端根目錄執行：

    npm install --prefix functions
    firebase deploy --only "functions:urcAdventureList,functions:urcAdventureWrite,functions:urcAdventureImage,functions:urcCoreAdmin,functions:urcBackup" --project ultimate-raid-collection

只部署上述五支；不使用不帶 --only 的全量 deploy。不部署 Firestore／Storage rules，不修改登入帳號、可寫名單或既有檔案。若前次 ADV-1 尚未部署，不能直接使用此更新指令，先核對現有後端與安全規則。

後端部署成功後，將配對網站包解壓，將其 60 個網站檔案（包含 .nojekyll）上傳至原 GitHub Pages 根目錄，保留既有專案設定。不要上傳本後端包至 GitHub。不要執行 setup.html 初始化。

## 改動範圍

- 冒險手帳：副本名稱提示、同分類精確／正規化別名辨識、管理者合併前預覽與明確確認。Google 管理者先在 admin.html 登入後，同一瀏覽器開啟 ?view=adventure，才會看到「合併副本」按鈕（後端重新檢查 adminAccess）。
- 合併只允許同分類有效頁面。來源頁保存 redirectTo、名稱成為目標別名；原始場次保留歷史證據，不再公開列示，目標按日期合併、同日只計一次。保留心得及作者、刪除狀態、個人職業歷史、初通關標記與既有圖片。同日同人顯示以保留頁的原職位／職業為準。原始圖片不移動、不刪除；目標場次可引用經驗證的歷史圖片路徑。合併後每場超過 5 張圖時整筆阻擋，尚無照片刪除介面。
- 合併預覽摘要由後端產生；確認時驗證預覽憑證，若資料已變則停止，要求重做預覽。同筆 Firestore 交易更新目標、來源重導、場次及心得關聯、冪等回執；不受理跨分類、已重導頁或循環重導。既有 requestId 回執保留。
- 攻略夥伴：同一完整場次的實際配置優先（首次全員通關，否則最近完整出團），缺乏完整場次時可於後台「副本名單」設定代表配置。只新增可選 raids.fellowshipLineup；不修改個人通關、證書、職業收藏或團隊完成事件。職位重複、名單不全、職業定位不符均拒絕。
- 既有 adventureWriters 名單維持；以永久玩家 ID 為文件 ID、enabled Boolean。玩家仍只能修改自己的心得，伺服器自動署名。Google 管理者經 adminAccess 授權。
- 冒險頁新增可選 aliases/redirectTo；siteMeta/main 新增可選 adventureNameRevision，用於名稱變更的交易協調。既有頁面與場次 ID 規則不變。備份保留原始資料與重導，核對歷史圖片來源，拒絕用舊備份回溯合併。原備份容量 400 文件、300 張圖、JSON 4 MiB 等限制未調整，合併保留歷史文件也計入筆數。

## 驗證

本次已在隔離測試驗證語法、真實函式處理器（模擬 Firestore / Storage、實際 WebP 編碼）、前端選擇／排序事件邏輯，以及 ZIP 備份匯出、讀取及模擬復原。未進行正式 Firebase、真實 Firestore Emulator / Rules、整合網站實際瀏覽器驗收。正式環境請先備份並以少量實際紀錄驗收，不灌入假資料。

安裝 functions 依賴後可重新執行（將前端路徑替換成解壓的網站資料夾）：

    node tests/adventure.cjs "你的前端/js/backup.js"
    node tests/adventure-merge.cjs "你的前端/js/backup.js"
    node tests/frontend.cjs "你的前端/js/adventure.js"
    node tests/fellowship.cjs "你的前端/data/archive.json"

驗收順序：確認網站版本 V1.1.4、冒險手帳讀取正式資料、B 版 1 秒翻頁、截圖辨識與職位排序、攻略夥伴、名稱選擇及管理者合併預覽；真實需要合併時才確認寫入。比對合併前後場次、心得與圖片，並再次下載完整備份。
