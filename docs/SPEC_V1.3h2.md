# URC V1.3h2 增補規格（基礎規格 V1.3 不變）

- `sessions.strategy`：選填攻略方式。`participants` 可記錄最多32筆唯一的 playerId / job / role 組合，支援同場替補及職業變動。個人備註、錄影者不新增。
- `raids.specialThanks`：名稱及相關 `sessionIds` 陣列，未登錄者去重；不建立玩家 ID、不計收藏分母，不給予互動權限。前台只顯示名稱；公開文件可讀場次關聯。已登錄協力夥伴另由副本名單呈現。管理者可修改名單，名稱更動視為新增名稱，重匯可能再次加入原始名稱。
- `urc-session-import-v1` JSON：raidId、sessions（sessionNumber/date/progress/strategy/isMilestone/videoLinks/participants[{name,job,role}]）；migration 選填 `uwu-20261208` 僅用於本次修正。單次1~80場、每場最多32筆配置。
- 以原版管理交易及 revision 提交批次資料；預覽無寫入。匯入配置取代既有配置但提供差異，影片合併，空白文字保留，原里程碑保留；不建立收藏或更新玩家／名單。
- UWU 修正依2026/12/08重複場次標題更正：保留既有12/09及12/10文件 ID，將編號19與20改成20與21；12/08建立獨立文件 ID。若已有相關通關引用或異常日期／場次則停止。初通關日期仍12/10，45天，21場。其餘原始資料採使用者提供的文字及網址，不擅自補寫個人備註。
