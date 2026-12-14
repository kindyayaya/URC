> 此 ZIP 已填入 ultimate-raid-collection 的 Web Config，無須再次填寫。請先完成 Authentication、Firestore 與 Rules 設定，再更新 GitHub。Analytics 未啟用。

# Ultimate Raid Collection — V0.1.0-alpha.2

此版沿用 alpha.1 的頁面及永久網址，加入 Firebase Web SDK、Firestore 讀取、玩家匿名驗證及獨立 Google 管理者授權／首次資料初始化。預設設定為 null，仍可本機預覽；未連線、未設定的專案不能視為正式資料庫已建立。

## 1. 建立專屬 Firebase 專案（首次操作）

1. 開啟 https://console.firebase.google.com/ ，新增 URC 專案（建議與 Raid_Exam 分開，不共用資料庫或 Auth）。專案 ID 由 Firebase 確認，可不等於 urc。Google Analytics 非必要，可不啟用。
2. Project overview → 新增 Web App（`</>`），暱稱 URC；不需 Firebase Hosting，仍用 GitHub Pages。
3. Project settings → General → Your apps → SDK setup and configuration → Config，複製 `firebaseConfig` 物件。只需要 Web 設定，不要產生或提供 Service Account 私鑰。
4. Authentication → Get started → Sign-in method，啟用 Anonymous 及 Google。Google provider 設定支援電子郵件。Authentication → Settings → Authorized domains，加入 `kindyayaya.github.io`（不包含 https 或 /urc）；若需要本機測試另加 localhost。不要啟用匿名帳號自動清理（若專案提供此功能），否則長期未使用的匿名 UID 可能失效。
5. Firestore Database → Create database，選擇預設資料庫 `(default)` 與 Standard edition（若詢問），選 Production mode；區域由你確認，建議選亞洲較近且符合後續 Functions 規劃的區域。區域建立後通常不可任意更改。不要用 Test mode。
6. Firestore → Rules：將 `firebase/firestore.rules` 全文貼入並 Publish。此步務必先做。其他專案不要覆蓋規則。
7. Storage 可等 alpha.4 再開啟 Blaze、建立 bucket；若現在先建立，請將 `firebase/storage.rules` 發布，保持禁止所有用戶端讀寫。不要開放測試規則。Blaze 計費及預算警示（非費用上限）之後仍需設定。

## 2. 填寫設定並更新 GitHub Pages

在 `js/firebase-config.js`，以 Firebase Web App 的設定物件取代 null：

```js
window.URC_FIREBASE_CONFIG = {
  apiKey: "由 Console 複製",
  authDomain: "你的專案.firebaseapp.com",
  projectId: "你的專案 ID",
  storageBucket: "由 Console 複製",
  messagingSenderId: "由 Console 複製",
  appId: "由 Console 複製"
};
```

上面只是假設格式，不可直接使用。Web config 是客戶端公開設定，不是管理者密碼；保護資料依賴已發布的 Security Rules。絕不要上傳服務帳號 JSON、私鑰、管理者密碼等。保留 `authDomain` 原值，不要自行改為 GitHub 網域。

將本 ZIP 內所有網站檔案及資料夾覆蓋原 `urc` Repository 根目錄（先備份原版，保持原有目錄與 Pages 設定）；不需 npm 建置。確認 Actions 部署成功後進入：

- https://kindyayaya.github.io/URC/setup.html — 管理者設定頁
- https://kindyayaya.github.io/URC/ — 正式首頁（初始化前會提示尚未初始化）
- https://kindyayaya.github.io/URC/?demo=1 — 完全本機的示範模式，不寫入 Firebase

注意 GitHub Pages 不會自動發布 Firebase Rules。第 1 節第 6 步要在 Firebase Console 完成。也可以使用 Firebase CLI 在此資料夾執行 `firebase deploy --only firestore:rules --project 你的專案ID`（事前確認正確專案）；不需要 CLI 就可操作其餘步驟。

## 3. 設定唯一管理者（不需要傳給 ChatGPT 帳號或密碼）

1. 在 setup.html 按 Google 管理者登入，選擇你自己的 Google 帳號。首次顯示未授權是正常的。
2. 在 Firebase Console → Authentication → Users 確認該 Google 帳號的 UID（設定頁也顯示 UID）。
3. Firestore → Data → Start collection：Collection ID `adminAccess`，Document ID **該 Google 使用者的完整 UID**（不可使用 Email、不可按 Auto-ID），新增欄位 `enabled`，型別 **boolean**，值 **true**。只建立這一筆授權，不給其他人。
4. 回 setup.html，按登出管理者，再登入。應顯示「管理權限驗證成功」。此頁的 Google 驗證與前台匿名驗證分開，重新整理設定頁後需重新選擇管理者 Google 帳號。
5. 按「初始化正式資料」並確認。一次寫入 7 個副本、20 筆 UWU 出團及一筆 `siteMeta/main`；不匯入任何示範玩家、收藏、回憶。若已初始化，不允許重複覆蓋；若既有同 ID 文件亦整批拒絕。若資料庫非空或初始化報錯，先查看 Console，不要刪除現有紀錄。
6. 回首頁，應看到 ALPHA.2｜Firestore 正式資料。UWU 仍為攻略中、45 天初通關、20 場與 6 個里程碑。完成後可登出 setup.html。

## 4. 驗收一般玩家身分記憶

正式玩家名單尚未建立。可先在 Firestore Console 建一筆明確標示的暫時測試玩家（驗收後刪除；不建立收藏、不使用正式 QR）。

集合 `players`，Document ID `alpha2-test`，欄位如下：

| 欄位 | 型別 | 值 |
|---|---|---|
| playerId | string | alpha2-test |
| displayName | string | Alpha2測試 |
| memberType | string | member |
| active | boolean | true |

在正常首頁（無 demo）輸入 `Alpha2測試`，保持記住此瀏覽器勾選。成功後進入個人館，頂端顯示匿名驗證已連線；重新整理、關閉再開瀏覽器仍應記住。Firebase Authentication → Users 應有匿名使用者。退出個人模式只清除玩家選擇，保留匿名技術 UID 供後續追查；再選 ID 可重用。取消記憶時玩家身分及匿名連線使用工作階段持續性。不同瀏覽器、清除資料會重新識別。ID 自選不證實本人；直接開個人永久網址不自動選身分。

驗收後：退出測試身分，於 Firestore Console 刪除該暫時測試文件即可。不必刪除匿名帳號。正式成員管理後續由 alpha.3 實作。

## 5. 權限及未完成事項

- 公開頂層資料 `players/raids/raidMembers/collections/sessions/badgeDefinitions` 只能放可公開的內容；所有文件欄位皆可能被讀取，不可放真實 IP、匿名 UID、私人備註或秘密。私有集合 `privateAudit`、`privateNotes` 僅指定 Google UID 可讀。其他網路使用者、匿名使用者、非授權 Google 使用者不可讀。Firebase/Google Cloud 專案管理權限也應僅由你控制。
- `memories` 與 `kudos` 前台只查詢 `published == true`；尚未發布資料不公開。alpha.2 尚未提供自己的封存投稿及封存數量之受控讀取功能。後續由服務端處理真實投稿及解封，不能只靠前端隱藏。
- 一般玩家的所有 Firestore 客戶端寫入皆拒絕；管理者僅允許首次初始化副本、出團與網站設定，其他 CRUD 仍需使用 Firebase Console 或等 alpha.3。未開放 Storage 上傳。
- IP 90 天紀錄、受控提交 Cloud Functions、節流、圖片壓縮上傳、回憶及讚譽寫入皆**尚未啟用**，留待 alpha.4/5。未來 IP 必須由可信後端取得，禁止客戶端自填；私有資料不進入公開集合或永久備份。
- 設定 null 時是明確本機預覽。設定完成卻讀取失敗時，不以本機資料掩蓋問題；示範模式仍可使用。所有 URL 及 demo 資料與上一版相容。
- 已通過本機回歸及 SDK 模擬測試；未取得你的 Firebase 專案設定，未進行真實 Auth/Firestore 或 Security Rules 模擬器驗證，也未替你部署規則。請依 `docs/TESTS.md` 實際驗收，勿誤認已通過正式安全測試。

## 檔案與測試

- `js/app.js`：沿用四頁、永久網址、身分記憶及 UI。
- `js/firebase-config.js`：唯一需填入的 Web SDK 設定檔。
- `js/firebase-cloud.js`：Firebase CDN SDK 13.4.0、正式資料讀取、匿名與 Google Auth、初始化。
- `setup.html`、`js/setup.js`：首次連線管理工具（非完整後台）。
- `firebase/firestore.rules`、`firebase/storage.rules`：安全規則；需另外發布。
- `data/archive.json`、`data/demo.json`：真實初始紀錄、虛構示範，彼此隔離。
- `docs/SPEC_V1.2.md`、`docs/TESTS.md`、`CHANGELOG.md`：文件。
- 可使用 `node tests/smoke.cjs`、`node tests/cloud-mock.cjs` 進行本機回歸及模擬測試。

官方參考：https://firebase.google.com/docs/web/setup 、 https://firebase.google.com/docs/auth/web/anonymous-auth 、 https://firebase.google.com/docs/auth/web/google-signin 、 https://firebase.google.com/docs/auth/web/auth-state-persistence 、 https://firebase.google.com/docs/firestore/security/rules-conditions 、 https://firebase.google.com/docs/firestore/security/rules-query 。
