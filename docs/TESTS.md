# Alpha.2 驗收清單

## 已通過（本機）
- [x] JS module 語法檢查：app.js、firebase-cloud.js、setup.js。
- [x] `node tests/smoke.cjs`：原 alpha.1 四頁、路由、排序、里程碑、記憶、退出、職業亮燈、徽章、資料隔離等回歸。
- [x] `node tests/cloud-mock.cjs`：模擬 SDK 的空資料庫錯誤、Google 授權檢查、一次初始化 27 筆＋設定、不覆寫、不匯入示範、只查 published true、匿名持續性與 Google/匿名隔離。模擬並非 Rules 或雲端測試。

## 實際部署驗收（待使用者操作）
- [ ] 建立獨立 Firebase 專案；啟用 Google、Anonymous；Authorized domains 正確；發布 Firestore Rules。
- [ ] setup.html 顯示正確 projectId；Google 登入後未授權；Console 新增唯一 UID 授權後再次登入成功。
- [ ] 初始化 7 個副本、20 筆出團及 siteMeta/main，重按初始化拒絕；無虛構玩家。
- [ ] 首頁顯示 Firestore 正式資料；UWU 6/20 出團切換；45 天；全員通關未知。刷新後仍讀 Firestore。
- [ ] 新增暫時測試玩家，ID 正確可進入；錯誤 ID 拒絕；匿名 UID 存在；關閉重開記憶、退出後選擇清除；直接個人網址不選身分。刪除暫時測試玩家。
- [ ] demo=1 不連雲端，示範 ID 和正式 ID 隔離；原有版型與網址不變。
- [ ] SDK／設定錯誤時顯示明確失敗而非本機正式假資料。
- [ ] 手機及桌面實際確認。

## Security Rules 驗收（必須在實際專案或 Emulator 驗證，尚未執行）
使用 Firestore Rules Playground（或 Emulator），選擇 get/list/create/update/delete，設定匿名、google.com 與對應 UID。以 Console 建立的暫時資料測試後刪除；不要測試真實 IP 或玩家私密內容。

| 測項 | 預期 |
|---|---|
| 未登入／匿名 get raids/UWU | 允許 |
| 匿名 create/update players、raids、sessions、collections 或 kudos、memories | 拒絕 |
| 匿名 create adminAccess/{自己的UID} | 拒絕 |
| 非授權 Google get privateAudit/測試文件 | 拒絕 |
| 匿名／未登入 get privateAudit/測試文件 | 拒絕 |
| 指定 Google UID get privateAudit/測試文件 | 允許 |
| 指定 Google UID client create privateAudit/測試文件 | 拒絕 |
| 公開已發布 memories/kudos（published=true）get 或條件查詢 | 允許 |
| 未發布 memories/kudos（published=false）get、前台無條件 list | 拒絕 |
| 指定 Google UID get 未發布記憶 | 允許 |
| 管理者在初始化後 update/delete 核心文件 | 拒絕（完整 CRUD 等 alpha.3） |
| 所有人從客戶端上傳 Storage | 拒絕（若已建立 bucket 且發布規則） |

若規則未通過、初始化因規則或配額失敗，不要改成全開測試模式；保留錯誤訊息供修正。

## 本版不驗收為完成
完整管理後台、伺服器提交 API、IP 收集與 TTL、自身封存回憶讀取、封存數量、圖片上傳、徽章提交及去重、備份復原。
