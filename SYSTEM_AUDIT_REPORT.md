# SpaceSync Booking 全系統細節與操作流程盤點報告

> 盤點基準：最新已驗證版本（含資安收尾、雙語補齊、Bootstrap 5 彈窗、員工密碼驗證、5 狀態分頁與管理員看板直接登記）

---

## 一、資料結構與資料庫 Schema（`gas/Setup.gs` & `gas/Code.gs`）

- **試算表 ID**：`1CiDP3-0H3abltsBQogtAdfHXVPtS4ap-2JRv-lIfnSE`（`gas/Setup.gs:6`）
- **GAS 執行設定（`gas/appsscript.json`）**：`timeZone: "Asia/Taipei"`、`runtimeVersion: "V8"`、`webapp.executeAs: "USER_DEPLOYING"`、`webapp.access: "ANYONE_ANONYMOUS"`

`SCHEMA_DEFINITIONS`（`gas/Setup.gs:8-35`）共定義 **7 張工作表**：

| 工作表 | 欄位（Header） | 預設種子資料範圍 | 允許狀態值／格式規則 |
| :--- | :--- | :--- | :--- |
| **Rooms**（10 欄） | `roomId`, `name`, `capacity`, `hasSubRooms`, `subRoomsJson`, `allowOnline`, `restrictedUnit`, `calendarId`, `sortOrder`, `isActive` | 8 間空間：`R01`、`R02`、`R03`、`R04_CLINIC`（12 間分組室，僅 `[3,9,10,11,12]` 為 `open: true`）、`R05`、`R06_SP`、`R07_EBM`、`R08_EXT` | `hasSubRooms` / `allowOnline` / `isActive`：布林值；`restrictedUnit`：`''` \| `'SP_ONLY'` \| `'READONLY_CAL'` |
| **Bookings**（23 欄） | `bookingId`, `applyId`, `roomId`, `subRooms`, `date`, `startHour`, `endHour`, `title`, `unit`, `borrowerName`, `empId`, `email`, `phone`, `attendees`, `note`, `status`, `confirmToken`, `tokenExpiresAt`, `keyRequired`, `isUnused`, `gcalEventId`, `createdAt`, `updatedAt` | `SEED_BOOKINGS`：`2026-12-01`～`2027-06-30`，含 `APPROVED` 與 `PENDING` | `status`：`'PENDING'` \| `'APPROVED'` \| `'REJECTED'` \| `'CANCELLED'` \| `'DELETED'`（含舊 `'UNCONFIRMED'` 相容）；`subRooms`：逗號字串；`startHour` / `endHour`：`7`–`24` 整數 |
| **Staff**（8 欄） | `empId`, `name`, `email`, `role`, `passwordHash`, `isActive`, `createdAt`, `unit` | `SEED_STAFF`（16 筆）：`admin01`–`admin03`（密碼 `Admin1234!`）、`staff01` 與 `E1001`–`E1012`（密碼 `Staff1234!`） | `role`：`'staff'`(1) \| `'admin'`(2) \| `'superadmin'`(3)；`passwordHash`：`SHA-256(empId + ':' + password)` |
| **Holidays**（3 欄） | `date`, `name`, `isHoliday` | `SEED_HOLIDAYS`（132 筆）：`2026-12-05`～`2028-01-01` | `isHoliday`：布林值 |
| **ClosedPeriods**（7 欄） | `closedId`, `roomId`, `startDate`, `endDate`, `startHour`, `endHour`, `reason` | `SEED_CLOSED_PERIODS`（2 筆）：`CL-MAINT-01`、`CL-MAINT-02` | `roomId`：`'*'`（全館）或特定 `roomId` |
| **Settings**（3 欄） | `key`, `value`, `updatedAt` | `orgName`、`openMonthsCount`、`minLeadWorkdays`、`contactExt`、`frontendBaseUrl`、`gcalSyncMode`、`rev` | 鍵值對字串 |
| **AuditLogs**（7 欄） | `logId`, `timestamp`, `actor`, `action`, `targetId`, `detail`, `clientMeta` | 無種子資料 | 由 `writeAudit_` 寫入 |

---

## 二、前後端 API 端點規格（`gas/Code.gs` & `frontend/src/services/api.js`）

### 1. 前端呼叫端（`frontend/src/services/api.js`）
- `gasGet(action, params)`：以 query string 呼叫 GAS Web App URL（`VITE_GAS_API_URL`）。
- `gasPost(action, payload, token)`：以 `Content-Type: text/plain;charset=utf-8` 傳送 JSON `{ action, payload, token }` 避開 CORS Preflight；收到 `UNAUTHORIZED` / `SESSION_EXPIRED` 時自動清除 `ss_token`、`ss_user` 並派發 `ss-auth-expired` 事件。
- `getDemoPublicData()`：僅供非正式環境（`!PROD`）無連線時預覽使用。

### 2. 後端 `doGet(e)` 與 `doPost(e)`（`gas/Code.gs`）

| 端點 (`action`) | 權限／驗證 | Lock / 快取 | 重要規格與近期更新 |
| :--- | :--- | :--- | :--- |
| `getRev` (GET) | 公開 | 無 / 讀設定 | 回傳 `{ rev, pendingCount }` 供前台 20 秒輪詢比對 |
| `getPublicData` (GET) | 公開 | 無 / `PUBLIC_DATA_V1` (300s) | 回傳公開空間／預約／假日／休館；**已嚴格移除 `phone` 與 `email`** |
| `submitApply` | 公開（檢核啟用 `empId`） | `withLock_` + 清快取 | 僅開放 `allowOnline: true` 空間與符合 `minLeadWorkdays` 之日期，建立 `PENDING` |
| `findApplies` | **員工代號＋密碼**（`verifyStaffPassword_`） | 無 / 無 | 強制驗證 `{ empId, password }`，僅回傳該員自己的預約 |
| `requestCancel` | **員工代號＋密碼**（`verifyStaffPassword_`） | `withLock_` + 清快取 | 強制驗證 `{ applyId/bookingId, empId, password }` 且須為本人預約；僅 `APPROVED` 可取消，`PENDING` 不可自行取消 |
| `lookupStaffProfile` | 公開 | 無 / 無 | 依 `empId` 帶入姓名、單位與上次聯絡分機 |
| `login` / `logout` | 公開 | 無 / `SESS_<token>` (8h) | 共用 `verifyStaffPassword_()` 驗證帳密 |
| `saveBooking` / `saveBatchBookings` | `staff`+ | `withLock_` + 清快取 | 直接寫入 `APPROVED`（不限 `allowOnline` / `minLeadWorkdays`），支援 `subRooms` 陣列 |
| `deleteBooking` / `restoreBooking` / `markUnused` / `yieldBooking` | `staff`+ | `withLock_` + 清快取 | 排程管理與 No-show 標記 |
| `getUsageStats` | `staff`+ | 無 / 無 | 月使用統計 |
| `listPendingApplies` | `admin`+ | 無 / 無 | 取得所有 `PENDING` 完整資料 |
| `approveApply` / `rejectApply` | `admin`+ | `withLock_` + 清快取 | **同時支援 `applyId` 或 `bookingId`**，可由管理後台或看板詳情彈窗直接審核／駁回 |
| `rejectExpiredApplies` | `admin`+ | `withLock_` + 清快取 | 一鍵駁回所有過期 `PENDING` |
| `checkImportConflicts` / `commitImport` | `admin`+ | `commitImport` 有鎖與清快取 | CSV 衝突預檢與批次寫入 |
| `manageClosedPeriods` | `admin`+ | `withLock_` + 清快取 | 支援 `op: 'list' \| 'add' \| 'delete'`（已補齊刪除功能） |
| `updateSystemSettings` | `admin`+ | `withLock_` + 清快取 | 更新 `minLeadWorkdays`（0–30）與 `contactExt` |
| `manageStaff` / `getAuditLogs` | `superadmin` | `manageStaff` 有鎖 | 人員管理與操作稽核紀錄 |
| *(已棄用)* `confirmApply` / `confirmCancel` / `sendSetupCode` | `@deprecated` | — | 已移除 `sendEmailSafe_`，保留相容註解 |

---

## 三、前端全域狀態與共用架構

- **`usePublicData.js`**：維護響應式 `publicData`（含 `rooms`、`bookings`、`holidays`、`closedPeriods`、`minLeadWorkdays`、`contactExt`、`rev`）、`earliestDate`、`loading`、`apiError`；20 秒快取防抖與請求去重。
- **`useTheme.js`**：`auto` / `light` / `dark` 三態切換（儲存於 `localStorage['ss_theme_mode']`）。
- **`useI18n.js`**：`zh-TW` / `en` 全站雙語切換（儲存於 `localStorage['ss_locale']`，已通過鍵值對稱性與零遺漏檢查）。
- **`App.vue`**：頂部導覽列（`空間看板` / `進度查詢` / `管理後台` + 主題／語系／字級縮放 `0.8`–`1.4`），並以 `ResizeObserver` 動態量測 `--topbar-height` 供時間軸表頭整頁吸頂對齊。
- **`localStorage` 鍵值**：`ss_token`、`ss_user`、`ss_saved_empId`、`ss_theme_mode`、`ss_locale`、`ss_font_scale`（**密碼一律不存入 `localStorage`**）。

---

## 四、目前完整操作流程盤點

### A. 一般員工（`role: 'user'`，須先登入）操作流程

1. **全站登入與個人中心（`App.vue` + `/#/profile` → `ProfileView.vue`）**
   - 未登入前全站顯示統一登入畫面（員工編號＋密碼）；登入後右上角顯示頭像膠囊選單（「`XX 您好 ▾`」），可切換至 **👤 個人資訊**（檢視員代、姓名、單位、角色）與 **🔑 密碼修改**（驗證目前密碼後更新至少 8 碼新密碼），或點擊 **🚪 登出**。

2. **瀏覽空間看板（`/` → `HomeView.vue`）**
   - **今日空間動態（`TodayStatusBar`）**：預設收合，展開可看今日所有預約的進行中／待開始／已結束狀態，點擊開啟詳情。
   - **單日／連續 3 日全教室時間軸（`DateFirstTimeline`）**：
     - 桌面寬螢幕（`>= 1200px`）採整頁吸頂表頭（無雙 Y 軸）；較窄螢幕採框內捲動；手機版（`<= 768px`）顯示卡片流且依期限／整日休館禁用申請按鈕。
     - 屬於自己的預約以**翡翠綠底色**（審核中加左側綠邊）區分；重疊時段自動依起訖邊界切分區段，含審核中案件顯示黃色斜線與「共 N 筆」，展開子空間可見完整明細。
     - 拖曳選取空白時段時，若中間遇到已預約、休館或鎖定格會自動停止延伸（不可跨格）。
   - **單一教室週曆（`RoomFirstWeekGrid`）**：檢視單一空間或單一子空間未來 7 日時段，顯示內容與色彩規則已同步單日時間軸（活動名稱 + 單位／借用人 + 我的預約綠底區分），點擊空格預設帶入 2 小時開啟申請表單。
   - **🔍 快速查空檔（`QuickSearchPanel`）**：點擊首頁按鈕展開，依日期區間與時段篩選可預約教室（已排除 `closedPeriods` 休館時段，且支援 `hasSubRooms` 剩餘子空間判斷），或以關鍵字搜尋活動。
   - **✨ 條件配對找教室（`/#/booking-modes` → `BookingModesView.vue`）**：點擊首頁「✨ 條件配對找教室」按鈕進入，提供「方式一：條件配對精靈（依日期／人數／時長／偏好時段篩選）」、「方式二：月曆＋時段快選」、「方式三：空間條直接框選」三種互動預約模式。

3. **線上送出申請（`BookingModal.vue`）**
   - 僅能選擇 `allowOnline: true` 的空間、`open: true` 的子空間，且日期須 `>= earliestDate`（受 `minLeadWorkdays` 限制）。
   - 自動帶入並鎖定登入者 `empId`（不可冒填他人），失焦可帶入上次單位／分機；檢查休館衝突、空間／子空間衝突與非上班時段鑰匙領取確認；送出時顯示全螢幕 Loading Modal，成立後狀態為 **`PENDING`（審核中）**。

4. **於看板直接取消自己的已核准預約（`BookingDetailModal.vue`）**
   - 系統比對登入者的 `myBookingIds`，僅針對**自己的 `APPROVED` 預約**顯示 **「取消我的預約」** 按鈕，點確認即可取消（不需重輸帳號密碼），並立即刷新看板；`PENDING` 案件維持不可自行撤回。

5. **個人預借教室狀態查詢（`/#/status` → `StatusView.vue`）**
   - 已登入後直接自動載入本人所有預約（不需再輸入員代與密碼），提供 **5 個狀態分類分頁**（含即時筆數，手機版可橫向滑動）：
     - **全部（`all`）**／**審核中（`pending`）**／**已核准（`approved`，尚未結束）**／**已駁回（`rejected`，筆數 > 0 顯示紅色徽章）**／**歷史紀錄（`history`，已取消或已結束）**。
   - 僅未結束的 `APPROVED` 顯示 **「取消預約」**（開啟 Bootstrap 5 確認彈窗送出 `requestCancel`）；已移除「以此條件再次預約」按鈕。

---

### B. 管理員／排程人員（已登入 `ss_token`）操作流程

1. **管理端入口（`/#/admin` → `AdminView.vue`）**
   - 頂部導覽列僅對 `staff` / `admin` / `superadmin` 顯示「管理後台」連結；若一般 `user` 直接輸入網址進入會顯示權限不足提示。

2. **直接在「空間看板」預約與審核（`HomeView.vue` + `BookingModal.vue` + `BookingDetailModal.vue`）**
   - **看板直接登記**：登入後看板解除 `allowOnline: false`、`open: false` 子空間與 `minLeadWorkdays` 限制；點擊任何未休館／未滿額時段開啟表單會顯示 **`🛡️ 管理員直接登記（立即核准）`**，送出直接呼叫 `saveBooking` 寫入 **`APPROVED`**。
   - **看板即時審核／刪除**：點擊看板上的 `PENDING` 預約可直接 **「核准」** 或 **「駁回（填寫原因）」**；點擊 `APPROVED` 預約可直接 **「刪除排程」**，完成後立即刷新看板。

3. **管理後台控制台（`AdminView.vue`）**
   - **待審核案件**：單筆核准／駁回（Bootstrap 5 Modal 帶入當場案件資訊與原因輸入框），以及一鍵清理所有過期未審核申請。
   - **排程管理**：
     - 上方直接登記表單預設**不預選時段**（`startHour`/`endHour` 為 `null`），搭配 07:00–23:00 即時狀態條、**全 12 間子空間**（未開放線上者標註 `（未開放線上）`）、`every` 精準滿額判斷與衝突鎖定送出按鈕。
     - 下方排程列表可依日期篩選／顯示全部，支援「標記未使用 (No-show)」與「刪除」（Bootstrap 5 確認彈窗）。
   - **批次匯入（CSV）**：衝突預檢與批次寫入（皆含全螢幕 Loading 指示）。
   - **休館維護**：檢視、新增與刪除休館時段（皆含 Loading 指示與 Bootstrap 5 刪除確認彈窗）。
   - **使用率統計**：檢視各空間場次／總時數／未使用數並匯出 CSV（`syncCalendar` 目前隱藏備用）。
   - **系統設定**：設定 `minLeadWorkdays`（0–30）與緊急聯絡分機 `contactExt`。

---

## 五、目前保留設計與注意事項

1. **刻意維持之規格**：系統維持不寄信（`sendEmailSafe_` 已移除）、`PENDING` 狀態不可由申請人自行撤回。
2. **`BookingModesView.vue`（`/#/booking-modes`）**：目前可由首頁「✨ 條件配對找教室」按鈕進入（未放頂部導覽列），內部尚未同步套用 `isScheduler` 管理員直接登記與最新休館／子空間微調。
3. **`minLeadWorkdays` 計算**：前後端目前皆採**日曆天**計算（含週末），與前台說明文案一致。
