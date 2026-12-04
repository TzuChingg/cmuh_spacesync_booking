# SpaceSync Booking 全系統細節盤點報告

> 盤點範圍：`gas/` 與 `frontend/` 所有檔案（唯讀掃描，未更動任何程式碼）

---

## 一、資料結構與資料庫 Schema（`gas/Setup.gs` & `gas/Code.gs`）

- **試算表 ID**：`1CiDP3-0H3abltsBQogtAdfHXVPtS4ap-2JRv-lIfnSE`（`gas/Setup.gs:6`）
- **GAS 執行設定（`gas/appsscript.json`）**：
  - `timeZone`: `"Asia/Taipei"`
  - `runtimeVersion`: `"V8"`
  - `webapp.executeAs`: `"USER_DEPLOYING"`
  - `webapp.access`: `"ANYONE_ANONYMOUS"`

`SCHEMA_DEFINITIONS`（`gas/Setup.gs:8-35`）共定義 **7 張工作表**：

| 工作表 | 欄位（Header） | 預設種子資料範圍 | 允許狀態值／格式規則 |
| :--- | :--- | :--- | :--- |
| **Rooms**（10 欄） | `roomId`, `name`, `capacity`, `hasSubRooms`, `subRoomsJson`, `allowOnline`, `restrictedUnit`, `calendarId`, `sortOrder`, `isActive` | 8 間空間：`R01`、`R02`、`R03`、`R04_CLINIC`（12 間分組室，僅 `[3,9,10,11,12]` 為 `open: true`）、`R05`、`R06_SP`、`R07_EBM`、`R08_EXT`（`Setup.gs:73-110`） | `hasSubRooms` / `allowOnline` / `isActive`：布林值；`restrictedUnit`：`''` \| `'SP_ONLY'` \| `'READONLY_CAL'`；`subRoomsJson`：JSON 字串 |
| **Bookings**（23 欄） | `bookingId`, `applyId`, `roomId`, `subRooms`, `date`, `startHour`, `endHour`, `title`, `unit`, `borrowerName`, `empId`, `email`, `phone`, `attendees`, `note`, `status`, `confirmToken`, `tokenExpiresAt`, `keyRequired`, `isUnused`, `gcalEventId`, `createdAt`, `updatedAt` | `SEED_BOOKINGS`（`Setup.gs:255`）：`2026-12-01`～`2027-06-30`，含 `APPROVED` 與 `PENDING`（信箱為 `@example.com`） | `status`：`'PENDING'` \| `'APPROVED'` \| `'UNCONFIRMED'` \| `'REJECTED'` \| `'CANCELLED'` \| `'DELETED'`；`subRooms`：逗號分隔字串（如 `'9,10,11'`）；`startHour` / `endHour`：`7`–`24` 整數 |
| **Staff**（8 欄） | `empId`, `name`, `email`, `role`, `passwordHash`, `isActive`, `createdAt`, `unit` | `SEED_STAFF`（`Setup.gs:249`）：16 筆（`admin01`、`admin02`、`admin03`、`staff01`、`E1001`–`E1012`） | `role`（`Code.gs:1036`）：`'staff'`(1) \| `'admin'`(2) \| `'superadmin'`(3)；`passwordHash`：SHA-256 hex（`empId + ':' + password`） |
| **Holidays**（3 欄） | `date`, `name`, `isHoliday` | `SEED_HOLIDAYS`（`Setup.gs:253`）：132 筆，`2026-12-05`～`2028-01-01` | `isHoliday`：布林值（種子皆為 `true`） |
| **ClosedPeriods**（7 欄） | `closedId`, `roomId`, `startDate`, `endDate`, `startHour`, `endHour`, `reason` | `SEED_CLOSED_PERIODS`（`Setup.gs:251`）：`CL-MAINT-01`（`R01`, `2026-12-20` 7–12 時）、`CL-MAINT-02`（`*`, `2027-02-05`–`02-08` 7–24 時） | `roomId`：`'*'`（全館）或特定 `roomId` |
| **Settings**（3 欄） | `key`, `value`, `updatedAt` | `orgName: '某教學單位'`、`openMonthsCount: '3'`、`minLeadWorkdays: '0'`、`contactExt: '#1234'`、`frontendBaseUrl`、`gcalSyncMode: 'two_way'`、`rev` | 鍵值對字串 |
| **AuditLogs**（7 欄） | `logId`, `timestamp`, `actor`, `action`, `targetId`, `detail`, `clientMeta` | 無種子資料 | 由 `writeAudit_` 寫入 |

---

## 二、前後端 API 端點規格（`gas/Code.gs` & `frontend/src/services/api.js`）

### 1. 前端呼叫端（`frontend/src/services/api.js`）
- **baseURL**：`import.meta.env.VITE_GAS_API_URL || ''`（L3）。
- **GET / POST**：`gasGet(action, params)` 以 query string 呼叫；`gasPost(action, payload, token)` 以 `Content-Type: text/plain;charset=utf-8` 傳送 JSON `{ action, payload, token }` 避開 CORS Preflight（L29-33）。
- **權限逾期處理**：`gasPost` 若收到 `!json.ok` 且 `error === 'UNAUTHORIZED' || 'SESSION_EXPIRED'`，自動清除 `localStorage` 的 `ss_token`、`ss_user` 並派發 `window` 自訂事件 `ss-auth-expired`（L37-44）。
- **Demo Mock**：`api.js` 僅匯出 `getDemoPublicData()`（L56-112，模擬 `getPublicData` 結構含 7 間空間與 2 筆今日預約），無其他 action mock。

### 2. 後端 `doGet(e)`（`gas/Code.gs:19-32`）

| `action` | 參數 | 權限 | 快取／鎖 | 回傳資料結構 |
| :--- | :--- | :--- | :--- | :--- |
| `getRev`（預設） | `action=getRev` | 公開 | 無 Lock／無清快取 | `{ rev, pendingCount }` |
| `getPublicData` | `action=getPublicData` | 公開 | 無 Lock／讀寫 `PUBLIC_DATA_V1`（TTL 300s） | `{ rev, orgName, openMonthsCount, minLeadWorkdays, contactExt, rooms, bookings, holidays, closedPeriods }` |

### 3. 後端 `doPost(e)`（`gas/Code.gs:58-108`）

#### A. 公開與申請端點
| `action` | 傳入 `payload` | Lock / Cache | 回傳資料結構 / 主要錯誤碼 |
| :--- | :--- | :--- | :--- |
| `submitApply` | `{ roomId, subRooms?, date, startHour, endHour, title, unit, empId, phone, borrowerName?, email?, attendees?, note?, clientMeta? }` | `withLock_` + `bumpRevAndClearCache_` | `{ applyId, keyRequired, status: 'PENDING' }` / `VALIDATION_ERROR`, `STAFF_EMPID_REQUIRED`, `LEAD_TIME_ERROR`, `ROOM_NOT_OPEN`, `ROOM_CLOSED`, `TIME_CONFLICT` |
| `confirmApply` | `{ applyId, token }` | `withLock_` + `bumpRevAndClearCache_` | `{ applyId, status: 'PENDING' }` / `INVALID_STATE`, `TOKEN_INVALID`, `ROOM_CLOSED`, `TIME_CONFLICT` |
| `queryStatus` | `{ applyId, email }` | 無 / 無 | `{ applyId, roomId, subRooms, date, startHour, endHour, title, status, keyRequired, note, updatedAt }` / `NOT_FOUND` |
| `findApplies` | `{ empId?, email?, query? }` | 無 / 無 | `{ list: [...] }` / `VALIDATION_ERROR` |
| `lookupStaffProfile` | `{ empId }` | 無 / 無 | `{ empId, name, email, unit, lastUnit, lastPhone }` / `STAFF_EMPID_REQUIRED` |
| `requestCancel` | `{ applyId?, bookingId?, empId?, email? }` | `withLock_` + `bumpRevAndClearCache_` | `{ cancelled: true, applyId, bookingId }` / `NOT_FOUND`, `INVALID_STATE` |
| `confirmCancel` | `{ applyId, token }` | `withLock_` + `bumpRevAndClearCache_` | `{ applyId, status: 'CANCELLED' }` / `INVALID_STATE`, `TOKEN_INVALID` |
| `login` | `{ empId, password, clientMeta? }` | 無 / 寫 `SESS_<token>`（28800s） | `{ token, user: { empId, name, role } }` / `AUTH_FAILED` |
| `logout` | 頂層 `token` | 無 / 刪 `SESS_<token>` | `{ loggedOut: true }` |
| `sendSetupCode` | `{ empId }` | 無 / 寫 `SETUP_<empId>`（900s） | `{ sent: true }` / `NOT_FOUND` |
| `setPassword` | `{ empId, code, newPassword }` | **無 `withLock_`** / 刪 `SETUP_<empId>` | `{ updated: true }` / `INVALID_SETUP` |

#### B. 需 `staff` 以上權限（`requireAuth_(token, 'staff')`）
| `action` | 傳入 `payload` | Lock / Cache | 回傳資料結構 / 主要錯誤碼 |
| :--- | :--- | :--- | :--- |
| `saveBooking` | `{ bookingId?, roomId, subRooms?, date, startHour, endHour, title, unit, borrowerName, empId?, email?, phone?, attendees?, note? }` | `withLock_` + `bumpRevAndClearCache_` | `{ bookingId }` / `VALIDATION_ERROR`, `ROOM_CLOSED`, `TIME_CONFLICT` |
| `saveBatchBookings` | `{ items: [...] }` | `withLock_` + `bumpRevAndClearCache_` | `{ createdCount, bookingIds }` / `VALIDATION_ERROR`, `ROOM_CLOSED`, `TIME_CONFLICT` |
| `yieldBooking` | `{ bookingId, startHour, endHour }` | `withLock_` + `bumpRevAndClearCache_` | `{ bookingId, startHour, endHour }` / `NOT_FOUND`, `INVALID_RANGE` |
| `deleteBooking` | `{ bookingId }` | `withLock_` + `bumpRevAndClearCache_` | `{ bookingId, status: 'DELETED' }` / `NOT_FOUND` |
| `restoreBooking` | `{ bookingId }` | `withLock_` + `bumpRevAndClearCache_` | `{ bookingId, status: 'APPROVED' }` / `NOT_FOUND` |
| `markUnused` | `{ bookingId, isUnused }` | `withLock_` + `bumpRevAndClearCache_` | `{ updated: true }` |
| `getUsageStats` | `{ yearMonth? }` | 無 / 無 | `[{ roomId, count, totalHours, unusedCount }, ...]` |

#### C. 需 `admin` 以上權限（`requireAuth_(token, 'admin')`）
| `action` | 傳入 `payload` | Lock / Cache | 回傳資料結構 / 主要錯誤碼 |
| :--- | :--- | :--- | :--- |
| `listPendingApplies` | 無 | 無 / 無 | `status === 'PENDING'` 的完整 `Bookings` 陣列 |
| `approveApply` | `{ applyId, note? }` | `withLock_` + `bumpRevAndClearCache_` | `{ applyId, status: 'APPROVED' }` / `INVALID_STATE`, `ROOM_CLOSED`, `TIME_CONFLICT` |
| `rejectApply` | `{ applyId, reason? }` | `withLock_` + `bumpRevAndClearCache_` | `{ applyId, status: 'REJECTED' }` / `INVALID_STATE` |
| `rejectExpiredApplies` | 無 | `withLock_` + 有駁回才清快取 | `{ rejectedCount, applyIds }` |
| `checkImportConflicts` | `{ rows: [...] }` | 無 / 無 | `[{ index, ok, message? }, ...]` |
| `commitImport` | `{ rows: [...] }` | `withLock_` + 經 `saveBatchBookings_` 清快取 | `{ createdCount, bookingIds }` / `IMPORT_CONFLICT` |
| `syncCalendar` | `{ date? }` | `withLock_` / **無清快取** | `{ synced }` |
| `checkCalendarChanges` | `{ date? }` | 無 / 無 | `[{ roomId, eventCount }, ...]`（檢查 7 天內） |
| `manageClosedPeriods` | `{ op: 'list' }` 或 `{ op: 'add', roomId, startDate, endDate, startHour, endHour, reason? }` | `withLock_` + `add` 時清快取 | 陣列或 `{ closedId }` / `INVALID_OP` |
| `updateSystemSettings` | `{ minLeadWorkdays, contactExt }` | `withLock_` + `bumpRevAndClearCache_` | `{ minLeadWorkdays, contactExt }` / `VALIDATION_ERROR` |

#### D. 需 `superadmin` 權限（`requireAuth_(token, 'superadmin')`）
| `action` | 傳入 `payload` | Lock / Cache | 回傳資料結構 / 主要錯誤碼 |
| :--- | :--- | :--- | :--- |
| `manageStaff` | `{ op: 'list' \| 'add' \| 'toggle', ... }` | `withLock_` / **無清快取** | 人員列表、`{ added }` 或 `{ updated: true }` / `INVALID_OP` |
| `getAuditLogs` | `{ limit? }`（預設 `100`） | 無 / 無 | 最近 `limit` 筆 `AuditLogs`（反序） |

---

## 三、前端全域狀態與共用核心邏輯（`composables/` & `router/` & `App.vue`）

### 1. 響應式狀態與 Computed
- **`frontend/src/composables/usePublicData.js`**：
  - `publicData`（`reactive`）：`rev: '-'`、`orgName: '某教學單位'`、`openMonthsCount: 3`、`minLeadWorkdays: 0`、`contactExt: ''`、`rooms: []`、`bookings: []`、`holidays: []`（初始物件無 `closedPeriods` 鍵，載入後由 `Object.assign` 補入）。
  - `earliestDate`（`computed`）：`minLeadWorkdays <= 0 ? todayStr : addDaysLocal(todayStr, need)`（**以日曆天計算，非工作日**）。
  - `loading`（`ref(false)`）、`apiError`（`ref('')`）。
- **`frontend/src/composables/useTheme.js`**：
  - `themeMode`（`'auto' | 'light' | 'dark'`）、`systemDark`（監聽 `prefers-color-scheme: dark`）、`effectiveTheme`（`computed`）。
- **`frontend/src/composables/useI18n.js`**：
  - `locale`（`'zh-TW' | 'en'`，預設 `'zh-TW'`）。
- **`frontend/src/App.vue`**：
  - `themeIcon`、`themeLabel`、`fontScale`（`0.8`–`1.4`）、`topbarRef`、`topbarHeight`（由 `ResizeObserver` 動態寫入 `--topbar-height`）。

### 2. `localStorage` 儲存鍵值
- `ss_token`：管理端登入 Token（`AdminView.vue`、`api.js`）
- `ss_user`：管理端使用者 JSON（`AdminView.vue`、`api.js`）
- `ss_saved_empId`：申請／查詢記住的員工編號（`BookingModal.vue`、`StatusView.vue`）
- `ss_theme_mode`：深淺色模式（`useTheme.js`）
- `ss_locale`：語系設定（`useI18n.js`）
- `ss_font_scale`：字級縮放比例（`App.vue`）
- *(遺留無效鍵)* `BookingModal.vue:402` 仍有 `localStorage.removeItem('ss_apply_profile')`

### 3. 快取、輪詢與錯誤退回機制
- `usePublicData.js` 設 `CACHE_TTL_MS = 20000`（20 秒）與 `inFlightPromise` 請求去重。
- 實際定時輪詢位於 `HomeView.vue:175-181`：每 `20000` ms 呼叫 `gasGet('getRev')`，若 `rev` 變動且非 `'DEMO'` 則背景靜默重載 `loadData({ silent: true, force: true })`。
- **離線／錯誤退回**：僅在 `!import.meta.env.PROD && publicData.rooms.length === 0` 時自動退回 `getDemoPublicData()`；正式環境（`PROD`）則顯示 `.danger-banner` 與重載按鈕。
- **路由表（`frontend/src/router/index.js`）**：`createWebHashHistory()`，包含 `/`（`HomeView`）、`/booking-modes`（`BookingModesView`）、`/status`（`StatusView`）、`/admin`（`AdminView`），無 404 fallback 與路由守衛。
- **日期工具（`frontend/src/utils/date.js`）**：`formatLocalDate`、`getTodayStr`、`addDaysLocal` 皆採本地時區純日曆天計算，無假日跳過邏輯。

---

## 四、所有頁面與彈窗元件的細部互動與防呆規則

### 1. 頁面（`frontend/src/views/`）
- **`HomeView.vue`**：整合 `TodayStatusBar`、`QuickSearchPanel`、`DateFirstTimeline` / `RoomFirstWeekGrid`、`BookingModal`、`BookingDetailModal`；輪詢 `getRev` 自動更新。
- **`BookingModesView.vue`**：提供 `wizard`（條件配對）、`calendly`（月曆＋時段）、`strip`（時間條框選）三模式。
  - 三模式皆以 `earliestDate` 夾緊日期下限；`wizard` 與 `calendly` 遇假日清空可預約時段；`strip` 點到預約開詳情、框選衝突時重置起點。
- **`StatusView.vue`**：輸入 `empId` 呼叫 `findApplies`（自動存入 `ss_saved_empId`）；僅 `status === 'APPROVED'` 顯示取消按鈕（呼叫 `requestCancel`）；「再次預約」開啟 `BookingModal` 並帶入原空間／時段／子空間／聯絡資訊（不帶原日期）。
- **`AdminView.vue`**：監聽 `ss-auth-expired` 自動登出；分頁包含 `pending`（含過期判斷 `isPendingExpired` 與一鍵清理）、`schedule`（07:00–23:00 即時狀態條 + 子空間多選 + 直接登記）、`import`（CSV 預檢衝突與批次寫入）、`closed`（休館列表與新增）、`stats`（月統計與日曆同步）、`settings`（最低提前天數 `0–30`、連絡分機）、`staff`（superadmin）、`audit`（superadmin）。
  - 直接登記防呆：`newBk.startHour`/`endHour` 預設為 `null`，切換空間／日期／送出後自動清空；下拉選單鎖定不可用小時；無選擇時段、時段衝突（`hasScheduleSlotConflict`）或子空間全滿時禁用「＋ 直接登記」。

### 2. 彈窗與共用元件（`frontend/src/components/`）
- **`BookingModal.vue`**：
  - **Props**：`rooms`, `bookings`, `holidays`, `closedPeriods`, `minLeadWorkdays`, `contactExt`, `initialSlot`；**Emits**：`close`, `submitted`。
  - **防呆規則**：`date` `< earliestDate`（`isTooSoon`）阻擋；`closedConflict` 阻擋；非子空間 `hasRoomConflict` 阻擋；子空間透過 `occupiedSubIds` 鎖定已借出項目並自動踢除衝突勾選，送出時驗證至少選 1 間；週末／假日／`startHour === 7`／`endHour > 17` 強制顯示 `keyConfirmed` 勾選框；送出中或完成畫面禁止點擊遮罩關閉。
- **`BookingDetailModal.vue`**：
  - **Props**：`booking`, `rooms`；**Emits**：`close`。顯示狀態徽章、子空間清單、領鑰匙提醒與未使用標記。
- **`DateFirstTimeline.vue`**：
  - **Props**：`rooms`, `bookings`, `holidays`, `closedPeriods`, `selectedDate`, `earliestDate`, `minLeadWorkdays`；**Emits**：`update:selectedDate`, `select-slot`, `view-booking`。
  - **規則**：單日／連續 3 日切換；`>= 1200px` 採整頁吸頂表頭（`top: var(--topbar-height)`），`< 1199px` 改為框內捲動；主空間與展開子空間格子檢查 `!allowOnline || isLeadLocked || closedReasonAt`；手機版（`<= 768px`）改顯示預約卡片流。
- **`RoomFirstWeekGrid.vue`**：
  - **Props**：`rooms`, `bookings`, `closedPeriods`, `selectedDate`, `earliestDate`, `minLeadWorkdays`；**Emits**：`select-slot`, `view-booking`。
  - **規則**：單一空間 7 日格子，空格需符合 `allowOnline && date >= earliestDate && !closedReasonAt`，點擊預設帶入 2 小時；未接收 `holidays` 故不標註國定假日。
- **`QuickSearchPanel.vue`**：
  - **Props**：`rooms`, `bookings`, `earliestDate`；**Emits**：`select-slot`。支援條件找空檔或關鍵字搜尋預約。
- **`TodayStatusBar.vue`**：
  - **Props**：`rooms`, `bookings`；**Emits**：`view-booking`。預設收合，展開顯示今日預約列表並依目前小時區分進行中／已結束樣式。
- **`LoadingSpinner.vue`**：
  - **Props**：`text`, `overlay`, `modal`。

---

## 五、潛在風險、寫死參數（Hardcoded）與未接通／不一致處

1. **未接通與缺漏功能**：
   - **導覽列缺少 `/booking-modes`**：`router/index.js` 與 `useI18n.js`（`app.navModes`）皆已定義，但 `App.vue` 導覽列未渲染此入口。
   - **信箱驗證／通知全面停用**：`Code.gs:1114` 的 `sendEmailSafe_` 為空殼，導致 `sendSetupCode` 無法寄出驗證碼、`setPassword` 無法透過郵件完成；`confirmApply`、`confirmCancel`、`dailyCleanupJob` 屬於未走到的舊兩階段流程。
   - **休館時段無法刪除**：`AdminView.vue` 與 `Code.gs`（`manageClosedPeriods_`）皆僅實作「列表」與「新增」，無刪除或修改功能。
   - **`Settings` 部分欄位未接通**：`openMonthsCount` 在前端與 `submitApply_` 皆未實際限制可申請月份上限；`frontendBaseUrl` 與 `gcalSyncMode` 在 `Code.gs` 未被讀取。

2. **前後端／元件間邏輯不一致與漏檢**：
   - **`QuickSearchPanel.vue` 空檔搜尋漏檢**：`availableResults`（L96-115）未檢查 `closedPeriods`（休館）、`holidays`（假日）、`hasSubRooms`（子空間部分可用），且最多寫死搜尋 `14` 天。
   - **`BookingModesView.vue` 漏檢**：模式二未呼叫 `isClosedAt` 檢查休館；模式三時間條樣式未標示休館／期限鎖定；模式一未支援子空間部分可借。
   - **`DateFirstTimeline.vue` 手機版與拖曳細節**：手機版卡片流無空檔視圖且未阻擋 `< earliestDate` 的「申請」按鈕；`buildDayMeta` 計數未排除 `CANCELLED`/`REJECTED`；桌面版 `onDragEnter` 未阻擋跨過已預約或休館格。
   - **後端欄位型別與權限細節**：
     - `queryStatus_` 與 `listPendingApplies_` 的 `subRooms` 回傳逗號字串，與 `getPublicData_`/`findApplies_` 回傳 `number[]` 不一致。
     - `getPublicData_` 註解稱過濾電話，但實際仍回傳 `phone`（`Code.gs:169`）。
     - `minLeadWorkdays` 前後端皆以**日曆天**計算而非工作日。
     - `setPassword_` 未包 `withLock_`；`restoreBooking` 未檢查時段衝突與同步日曆；`saveBooking_` 編輯模式與 `yieldBooking_` 未同步更新 Google Calendar；`saveBatchBookings_` 未檢查同批次內部的互撞且無失敗回滾。
     - `findApplies_` 與 `requestCancel_` 為公開端點，僅憑 `empId` 或 `email` 即可查詢或取消已核准預約。

3. **i18n 缺漏與寫死文字／參數**：
   - **大量未 i18n 化**：`AdminView.vue` 的排程管理／匯入／休館／統計介面與提示訊息幾乎全為寫死繁中；`BookingModal.vue`（查詢員工提示、子空間提示等）、`DateFirstTimeline.vue`（手機版按鈕、`(不開放)`、`(審核中)`、子空間`休館`等）、`StatusView.vue`（錯誤 fallback）、`api.js`、`usePublicData.js`、`App.vue`（`aria-label`）、`LoadingSpinner.vue`（`Loading...`）仍有零散硬編碼文字。
   - **登入頁測試帳密提示**：`AdminView.vue:10, 12` 寫死 `placeholder="admin01"` 與 `placeholder="Admin1234!"`。
   - **寫死時間與預設值**：`HOURS` 固定 `7..23`、`isKeyRequired_` 規則（週末／假日／`7` 點／`>17` 點）、輪詢間隔 `20000` ms、`CACHE_TTL_SEC = 300`、`SESSION_TTL_SEC = 28800`。
