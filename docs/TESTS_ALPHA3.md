# Alpha.3 驗收清單

## 自動測試（本機）
- PASS Node 原前台四路由、ID 記憶、出團 6/20、職業與徽章展示、示範隔離。
- PASS SDK 模擬公開讀取、匿名驗證、Google 隔離、初始化拒絕覆寫。
- PASS 管理資料模型：新增與同名拒絕、暫時玩家清除、名單/協力夥伴分母、場次、初通關編號遞增、職業追加、全員通關、HTTPS 驗證、徽章範圍。
- PASS 管理交易 mock：已授權管理者、過期 revision、文件存在衝突、合併更新、禁止私密集合寫入、未授權拒絕。
- NOT RUN 真實 Firebase/Emulator Rules；Chromium UI 嘗試被環境 ERR_BLOCKED_BY_ADMINISTRATOR 阻擋。以下需部署驗收。

## 部署後（不要在正式資料庫建立假的通關紀錄）
1. 正式首頁 ALPHA.3，UWU 原始 20 筆出團、6 里程碑、45 天仍在；玩家本機記憶仍有效。
2. admin.html：未登入無管理表單；原 Google 管理者登入、總覽與八個模組可開啟。若方便使用其他 Google 帳號，驗證不能開啟管理控制台。
3. 既有 Alpha2測試玩家：用玩家管理選取該玩家，增加別名如「Alpha3驗收」後儲存。確認 Firestore `siteMeta/main.adminRevision` 自動增加，首頁可用別名登入；再移除別名。若此前沒有測試玩家，建立 `alpha2-test`/`Alpha2測試` 供測試。
4. 開兩個管理頁，先在 A 儲存測試玩家別名；B 未重新讀取即儲存應顯示版本過期。B 重新讀取後才可儲存。最後清除測試別名，退出前台測試身分；確認無引用後用專用按鈕刪除測試玩家。
5. 依 Alpha.2 的規則測試區重測：公開 `get /raids/UWU` 允許；匿名 `update /players/alpha2-test`、`delete /raids/UWU`、`get /privateAudit/test` 均拒絕；未授權 Google `get /privateAudit/test` 拒絕；指定 Google `get /privateAudit/test` 允許；匿名或未授權 Google `create /adminAccess/<測試UID>` 拒絕。個別管理者 update 核心文件也應拒絕，因為規則要求同一交易內 revision 前進；真正管理者寫入測試以第 3 項後台操作為準。
6. 以真實資料正式建立團員、名單、補場次、登錄初通關。先核對日期與實際角色，未確認資料不要填寫。不用為驗收虛構正式收藏。只有確認所有指定成員清過才按團隊通關。
7. 電腦及手機檢查管理頁表單、列表、選擇器、錯誤提示；原有四頁及示範模式仍正常。

## 後續
Alpha.4 再部署 Storage、受控 Cloud Functions、投稿與私密 IP 稽核及 TTL；Alpha.5 讚譽。不能用此版的公開資料讀取規則推論後續互動已安全。
