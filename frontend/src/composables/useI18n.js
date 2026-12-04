import { ref } from 'vue'

const STORAGE_KEY = 'ss_locale'
const saved = localStorage.getItem(STORAGE_KEY)
const locale = ref(saved === 'en' || saved === 'zh-TW' ? saved : 'zh-TW')

const messages = {
  'zh-TW': {
    app: {
      eyebrow: 'SPACESYNC BOOKING',
      title: '智慧空間預約管理系統',
      navHome: '空間看板',
      navModes: '多元預約',
      navStatus: '進度查詢',
      navAdmin: '管理後台',
      themeAuto: '跟隨系統',
      themeLight: '淺色模式',
      themeDark: '深色模式',
      langLabel: 'EN'
    },
    common: {
      loading: '資料載入中，請稍候...',
      syncing: '同步中...',
      refresh: '↻ 重新整理',
      sync: '↻ 同步資料',
      demoBadge: '離線預覽資料',
      people: '{count} 人',
      hours: '{count} 小時',
      onlineAvailable: '可線上申請',
      offlineOnly: '限人工申請'
    },
    today: {
      title: '今日空間動態（{date}）',
      activeCount: '使用中 {count} 場',
      totalCount: '共 {count} 場預約',
      expand: '▼ 展開',
      collapse: '▲ 收合',
      empty: '今日目前無已核准或審核中之預約。',
      pending: '審核中',
      active: '使用中',
      ended: '已結束',
      upcoming: '待開始'
    },
    home: {
      apiTip: 'API 連線提示：',
      apiSubTip: '（可先點擊右側切換離線預覽資料測試完整介面）',
      loadDemo: '載入離線預覽資料',
      dateFirst: '單日全教室 (Date-First)',
      roomFirst: '單一教室週曆 (Room-First)',
      quickSearch: '🔍 快速查空檔',
      applyBtn: '＋ 線上申請',
      legendApproved: '已核准借用',
      legendPending: '申請審核中',
      legendSp: '專用空間（限指定單位）',
      metaInfo: '版本號：{rev} · 開放當月起 {months} 個月'
    },
    modes: {
      eyebrow: 'BOOKING UX LAB · 多元預約方式比較',
      title: '探索更直覺的空間查詢與預約體驗',
      desc: '以下整合市面上常見的三種預約流程，直接串接目前空間與預約資料，點選空檔即可立即開啟申請單。',
      tab1Tag: '方式一',
      tab1Title: '條件配對精靈',
      tab1Desc: '像訂房 / Google 日曆：先填人數與時長，直接列出可約時段',
      tab2Tag: '方式二',
      tab2Title: '月曆＋時段快選',
      tab2Desc: '像 Calendly / 門診掛號：左看整月空檔熱度，右點區間秒約',
      tab3Tag: '方式三',
      tab3Title: '空間條直接框選',
      tab3Desc: '像共享空間 / KTV：每間教室一條時間軸，連點起訖時間',
      date: '借用日期',
      minCapacity: '最低容納人數',
      anyCapacity: '不限人數',
      capPlus: '{n} 人以上',
      duration: '預計借用時長',
      period: '偏好時段',
      periodAll: '全天 (07:00-24:00)',
      periodMorning: '上午 (08:00-12:00)',
      periodAfternoon: '下午 (13:00-17:00)',
      periodEvening: '晚上 (17:00-21:00)',
      showOffline: '同時顯示非線上申請空間（僅供查詢）',
      matchedCount: '符合條件：{count} 間空間',
      holidayWarn: '⚠ 該日為休館／國定假日',
      noMatch: '目前條件下沒有符合的可用空間，建議放寬人數、縮短時長或更換日期。',
      hasSubRooms: '· 含子空間',
      slotCount: '{count} 個可選開始時段',
      noContinuousSlot: '該日所選時段內無連續 {hours} 小時空檔',
      prevMonth: '◀ 上個月',
      nextMonth: '下個月 ▶',
      monthHeader: '{year} 年 {month} 月',
      calHoliday: '休',
      calFree: '{count} 間空',
      calToday: '今日',
      calSelected: '已選取',
      calHint: '數字代表當日仍有空檔的線上空間數',
      daySlotsTitle: '{date} 可預約時段',
      daySlotsSub: '先選教室，再直接點選連續空檔區間即可預約',
      allOnlineRooms: '全部可線上申請空間',
      holidayBlocked: '⚠ {date} 為休館／國定假日，暫不開放線上申請。',
      noFreeBlocks: '當日已無可預約空檔',
      blockFree: '連續空檔 {hours}h · 點此預約',
      stripHint: '操作提示：在同一教室列「點第 1 個空檔設開始，再點第 2 個空檔設結束」即可框選時段；點已預約格可看詳情。',
      occupancy: '使用率 {rate}%',
      bookRange: '預約 {start}:00 - {end}:00',
      statePending: '審核',
      stateBooked: '已借',
      stateSelected: '選取',
      stateFree: '空'
    },
    status: {
      title: '預借教室狀態查詢',
      desc: '輸入您的內部人員信箱，即可查看所有已預約教室與審核狀態。',
      emailPlaceholder: '請輸入內部人員信箱（例：e1001@example.com）',
      queryBtn: '查詢所有預借教室',
      resultCount: '共找到 {count} 筆預借紀錄',
      empty: '查無此信箱的預借紀錄。',
      caseId: '案號：',
      note: '備註：',
      cancelBtn: '取消預約',
      confirmCancel: '確定要取消「{title}」（{date}）嗎？',
      cancelledOk: '已取消預約（{id}）。',
      stApproved: '已核准',
      stPending: '審核中',
      stRejected: '已駁回',
      stCancelled: '已取消'
    },
    admin: {
      loginTitle: '管理端登入',
      empId: '員工編號',
      password: '密碼',
      loginBtn: '登入系統',
      loggingIn: '驗證身分中，請勿操作頁面...',
      pendingTab: '待審核案件',
      scheduleTab: '排程管理',
      importTab: '批次匯入',
      closedTab: '休館維護',
      statsTab: '使用率統計',
      syncCal: '同步日曆',
      logout: '登出'
    }
  },
  en: {
    app: {
      eyebrow: 'SPACESYNC BOOKING',
      title: 'Smart Space Booking System',
      navHome: 'Board',
      navModes: 'Booking Modes',
      navStatus: 'Status',
      navAdmin: 'Admin',
      themeAuto: 'Auto',
      themeLight: 'Light',
      themeDark: 'Dark',
      langLabel: '中文'
    },
    common: {
      loading: 'Loading data, please wait...',
      syncing: 'Syncing...',
      refresh: '↻ Refresh',
      sync: '↻ Sync',
      demoBadge: 'Offline Demo Data',
      people: '{count} ppl',
      hours: '{count} hr',
      onlineAvailable: 'Online Booking',
      offlineOnly: 'Manual Only'
    },
    today: {
      title: "Today's Space Activity ({date})",
      activeCount: '{count} Active',
      totalCount: '{count} Bookings',
      expand: '▼ Expand',
      collapse: '▲ Collapse',
      empty: 'No approved or pending bookings for today.',
      pending: 'Pending',
      active: 'In Use',
      ended: 'Ended',
      upcoming: 'Upcoming'
    },
    home: {
      apiTip: 'API Notice: ',
      apiSubTip: '(Switch to offline demo data on the right to preview)',
      loadDemo: 'Load Demo Data',
      dateFirst: 'Day Overview (Date-First)',
      roomFirst: 'Room Week (Room-First)',
      quickSearch: '🔍 Quick Search',
      applyBtn: '＋ Book Space',
      legendApproved: 'Approved',
      legendPending: 'Pending Review',
      legendSp: 'Restricted Space',
      metaInfo: 'Rev: {rev} · Open {months} months ahead'
    },
    modes: {
      eyebrow: 'BOOKING UX LAB · BOOKING PATTERNS',
      title: 'Explore More Convenient Ways to Search & Book',
      desc: 'Compare three popular booking workflows connected to live space data. Click any open slot to start a booking.',
      tab1Tag: 'Mode 1',
      tab1Title: 'Smart Filter Wizard',
      tab1Desc: 'Like Google Calendar / Airbnb: filter by capacity & duration first',
      tab2Tag: 'Mode 2',
      tab2Title: 'Calendar + Slot List',
      tab2Desc: 'Like Calendly / Clinic booking: monthly availability + quick slots',
      tab3Tag: 'Mode 3',
      tab3Title: 'Interactive Time Strip',
      tab3Desc: 'Like Coworking / KTV: click start & end hours directly on each room bar',
      date: 'Date',
      minCapacity: 'Min Capacity',
      anyCapacity: 'Any',
      capPlus: '{n}+ people',
      duration: 'Duration',
      period: 'Preferred Time',
      periodAll: 'All Day (07:00-24:00)',
      periodMorning: 'Morning (08:00-12:00)',
      periodAfternoon: 'Afternoon (13:00-17:00)',
      periodEvening: 'Evening (17:00-21:00)',
      showOffline: 'Include manual-only spaces (view only)',
      matchedCount: 'Matched: {count} spaces',
      holidayWarn: '⚠ Closed / Holiday',
      noMatch: 'No spaces match your filters. Try adjusting capacity, duration, or date.',
      hasSubRooms: '· Sub-rooms',
      slotCount: '{count} available start times',
      noContinuousSlot: 'No continuous {hours}h slot in this range',
      prevMonth: '◀ Prev',
      nextMonth: 'Next ▶',
      monthHeader: '{year}-{month}',
      calHoliday: 'Closed',
      calFree: '{count} free',
      calToday: 'Today',
      calSelected: 'Selected',
      calHint: 'Number indicates online-bookable rooms with free slots',
      daySlotsTitle: 'Available Slots on {date}',
      daySlotsSub: 'Filter by room and click any continuous free block to book',
      allOnlineRooms: 'All Online-Bookable Spaces',
      holidayBlocked: '⚠ {date} is a holiday / closed day.',
      noFreeBlocks: 'No available slots on this date',
      blockFree: '{hours}h free · Click to book',
      stripHint: 'Tip: Click a free hour as start, then another free hour as end on the same row. Click booked cells for details.',
      occupancy: 'Occupancy {rate}%',
      bookRange: 'Book {start}:00 - {end}:00',
      statePending: 'Pend',
      stateBooked: 'Busy',
      stateSelected: 'Pick',
      stateFree: 'Free'
    },
    status: {
      title: 'My Space Bookings',
      desc: 'Enter your internal staff email to view all your booked rooms and statuses.',
      emailPlaceholder: 'Enter staff email (e.g. e1001@example.com)',
      queryBtn: 'Search All Bookings',
      resultCount: 'Found {count} booking(s)',
      empty: 'No bookings found for this email.',
      caseId: 'ID: ',
      note: 'Note: ',
      cancelBtn: 'Cancel Booking',
      confirmCancel: 'Are you sure you want to cancel "{title}" on {date}?',
      cancelledOk: 'Booking {id} has been cancelled.',
      stApproved: 'Approved',
      stPending: 'Pending',
      stRejected: 'Rejected',
      stCancelled: 'Cancelled'
    },
    admin: {
      loginTitle: 'Admin Sign In',
      empId: 'Employee ID',
      password: 'Password',
      loginBtn: 'Sign In',
      loggingIn: 'Signing in, please wait...',
      pendingTab: 'Pending',
      scheduleTab: 'Schedule',
      importTab: 'CSV Import',
      closedTab: 'Closed Days',
      statsTab: 'Analytics',
      syncCal: 'Sync Calendar',
      logout: 'Sign Out'
    }
  }
}

function syncHtmlLang() {
  if (typeof document !== 'undefined') {
    document.documentElement.lang = locale.value
  }
}

syncHtmlLang()

export function useI18n() {
  function setLocale(next) {
    locale.value = next
    localStorage.setItem(STORAGE_KEY, next)
    syncHtmlLang()
  }

  function toggleLocale() {
    setLocale(locale.value === 'zh-TW' ? 'en' : 'zh-TW')
  }

  function t(path, params = {}) {
    const parts = path.split('.')
    let cur = messages[locale.value] || messages['zh-TW']
    for (const p of parts) {
      cur = cur?.[p]
      if (cur === undefined) break
    }
    if (typeof cur !== 'string') return path
    return cur.replace(/\{(\w+)\}/g, (_, k) => (params[k] !== undefined ? String(params[k]) : `{${k}}`))
  }

  return {
    locale,
    setLocale,
    toggleLocale,
    t
  }
}
