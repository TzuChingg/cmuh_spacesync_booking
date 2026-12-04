<template>
  <div class="modes-page">
    <LoadingSpinner v-if="loading" overlay />

    <!-- 頂部說明與模式切換 -->
    <section class="card hero-card">
      <div class="hero-top">
        <div>
          <div class="eyebrow">{{ t('modes.eyebrow') }}</div>
          <h2 class="hero-title">{{ t('modes.title') }}</h2>
          <p class="hero-desc">{{ t('modes.desc') }}</p>
        </div>
        <div class="hero-actions">
          <button class="btn secondary sm" :disabled="loading" @click="loadData({ force: true })">
            {{ loading ? t('common.syncing') : t('common.sync') }}
          </button>
          <span v-if="publicData.rev === 'DEMO'" class="badge warn">{{ t('common.demoBadge') }}</span>
        </div>
      </div>

      <div class="mode-tabs" role="tablist">
        <button
          v-for="tab in MODE_TABS"
          :key="tab.id"
          role="tab"
          class="mode-tab"
          :class="{ active: activeMode === tab.id }"
          @click="activeMode = tab.id"
        >
          <span class="tab-badge">{{ t(tab.tagKey) }}</span>
          <strong>{{ t(tab.titleKey) }}</strong>
          <span class="tab-sub">{{ t(tab.descKey) }}</span>
        </button>
      </div>
    </section>

    <!-- 模式一：智慧條件配對（類 Google Calendar / Airbnb） -->
    <section v-if="activeMode === 'wizard'" class="mode-section">
      <div class="card filter-card">
        <div class="date-nav">
          <button class="btn secondary sm" :disabled="stripStartDate <= earliestDate" @click="shiftStrip(-7)">{{ t('common.prev7') }}</button>
          <input
            type="date"
            class="input date-input"
            :min="earliestDate"
            :value="wizard.date"
            @input="onDatePick('wizard', $event.target.value)"
          />
          <button class="btn secondary sm" @click="goEarliest('wizard')">{{ earliestDate === todayStr ? t('common.today') : t('modes.earliestBtn', { date: earliestDate.slice(5) }) }}</button>
          <button class="btn secondary sm" @click="shiftStrip(7)">{{ t('common.next7') }}</button>
        </div>

        <div class="week-strip">
          <button
            v-for="day in weekStripDays"
            :key="day.date"
            type="button"
            class="strip-day"
            :class="{ active: day.date === wizard.date, 'is-hol': day.isHoliday || day.isWeekend }"
            @click="wizard.date = day.date"
          >
            <div class="sd-top">
              <span class="sd-date">{{ day.date.slice(5) }}</span>
              <span class="sd-wd">({{ day.wdLabel }})</span>
            </div>
            <div class="sd-sub">
              <span v-if="day.holName" class="sd-hol">{{ day.holName }}</span>
              <span v-if="day.holName && day.count > 0"> · </span>
              <span v-if="!day.holName || day.count > 0">{{ t('common.slotsCount', { count: day.count }) }}</span>
            </div>
          </button>
        </div>

        <div class="filter-grid" style="grid-template-columns: repeat(3, minmax(0, 1fr))">
          <div class="fld">
            <label>{{ t('modes.minCapacity') }}</label>
            <select v-model.number="wizard.minCapacity" class="select">
              <option :value="0">{{ t('modes.anyCapacity') }}</option>
              <option :value="10">{{ t('modes.capPlus', { n: 10 }) }}</option>
              <option :value="20">{{ t('modes.capPlus', { n: 20 }) }}</option>
              <option :value="30">{{ t('modes.capPlus', { n: 30 }) }}</option>
              <option :value="50">{{ t('modes.capPlus', { n: 50 }) }}</option>
            </select>
          </div>
          <div class="fld">
            <label>{{ t('modes.duration') }}</label>
            <select v-model.number="wizard.duration" class="select">
              <option :value="1">{{ t('common.hours', { count: 1 }) }}</option>
              <option :value="2">{{ t('common.hours', { count: 2 }) }}</option>
              <option :value="3">{{ t('common.hours', { count: 3 }) }}</option>
              <option :value="4">{{ t('common.hours', { count: 4 }) }}</option>
            </select>
          </div>
          <div class="fld">
            <label>{{ t('modes.period') }}</label>
            <select v-model="wizard.period" class="select">
              <option value="all">{{ t('modes.periodAll') }}</option>
              <option value="morning">{{ t('modes.periodMorning') }}</option>
              <option value="afternoon">{{ t('modes.periodAfternoon') }}</option>
              <option value="evening">{{ t('modes.periodEvening') }}</option>
            </select>
          </div>
        </div>
        <div class="filter-foot">
          <label class="toggle-inline">
            <input v-model="showOfflineRooms" type="checkbox" />
            <span>{{ t('modes.showOffline') }}</span>
          </label>
          <span class="muted-sm">
            {{ t('modes.matchedCount', { count: wizardResults.length }) }}
            <template v-if="isHoliday(wizard.date)"> · <span class="danger-txt">{{ t('modes.holidayWarn') }}</span></template>
          </span>
        </div>
      </div>

      <div v-if="wizardResults.length === 0" class="card empty-card">
        {{ t('modes.noMatch') }}
      </div>

      <div v-else class="wizard-grid">
        <article v-for="item in wizardResults" :key="item.room.roomId" class="card room-match-card">
          <div class="rm-head">
            <div>
              <h3>{{ item.room.name }}</h3>
              <div class="rm-meta">
                <span>{{ t('common.people', { count: item.room.capacity }) }}</span>
                <span v-if="item.room.hasSubRooms">{{ t('modes.hasSubRooms') }}</span>
                <span v-if="!item.room.allowOnline" class="badge warn">{{ t('common.offlineOnly') }}</span>
                <span v-else class="badge ok">{{ t('common.onlineAvailable') }}</span>
              </div>
            </div>
            <div class="slot-count">
              {{ t('modes.slotCount', { count: item.slots.length }) }}
            </div>
          </div>

          <div v-if="item.slots.length === 0" class="no-slot-msg">
            {{ t('modes.noContinuousSlot', { hours: wizard.duration }) }}
          </div>
          <div v-else class="slot-pills">
            <button
              v-for="slot in item.slots"
              :key="slot.startHour"
              class="slot-pill"
              :disabled="!item.room.allowOnline"
              @click="openApplyModal({ roomId: item.room.roomId, date: wizard.date, startHour: slot.startHour, endHour: slot.endHour, subRooms: [] })"
            >
              {{ pad2(slot.startHour) }}:00 - {{ pad2(slot.endHour) }}:00
            </button>
          </div>
        </article>
      </div>
    </section>

    <!-- 模式二：月曆＋右側時段清單（類 Calendly / 掛號系統） -->
    <section v-else-if="activeMode === 'calendly'" class="mode-section calendly-layout">
      <div class="card cal-panel">
        <div class="cal-head">
          <button class="btn secondary sm" @click="shiftMonth(-1)">{{ t('modes.prevMonth') }}</button>
          <h3>{{ t('modes.monthHeader', { year: calYear, month: calMonth + 1 }) }}</h3>
          <button class="btn secondary sm" @click="shiftMonth(1)">{{ t('modes.nextMonth') }}</button>
        </div>

        <div class="cal-weekdays">
          <span v-for="w in WEEKDAYS" :key="w">{{ w }}</span>
        </div>

        <div class="cal-days">
          <button
            v-for="(cell, idx) in calendarCells"
            :key="idx"
            class="cal-cell"
            :class="{
              empty: !cell.dateStr,
              selected: cell.dateStr === calendly.date,
              today: cell.dateStr === todayStr,
              holiday: cell.dateStr && isHoliday(cell.dateStr),
              past: cell.dateStr && cell.dateStr < earliestDate
            }"
            :disabled="!cell.dateStr || cell.dateStr < earliestDate"
            @click="cell.dateStr && cell.dateStr >= earliestDate && (calendly.date = cell.dateStr)"
          >
            <template v-if="cell.dateStr">
              <span class="cal-num">{{ cell.day }}</span>
              <span v-if="isHoliday(cell.dateStr)" class="cal-dot holiday-dot">{{ t('modes.calHoliday') }}</span>
              <span v-else class="cal-free">{{ t('modes.calFree', { count: cell.freeCount }) }}</span>
            </template>
          </button>
        </div>

        <div class="cal-legend">
          <span><i class="dot today-dot"></i> {{ t('modes.calToday') }}</span>
          <span><i class="dot sel-dot"></i> {{ t('modes.calSelected') }}</span>
          <span class="muted-sm">{{ t('modes.calHint') }}</span>
        </div>
      </div>

      <div class="card day-slots-panel">
        <div class="dsp-head">
          <div>
            <h3>{{ t('modes.daySlotsTitle', { date: calendly.date }) }}</h3>
            <p class="muted-sm">{{ t('modes.daySlotsSub') }}</p>
          </div>
          <select v-model="calendly.roomId" class="select room-sel">
            <option value="ALL">{{ t('modes.allOnlineRooms') }}</option>
            <option v-for="r in onlineRooms" :key="r.roomId" :value="r.roomId">{{ r.name }} ({{ t('common.people', { count: r.capacity }) }})</option>
          </select>
        </div>

        <div v-if="isHoliday(calendly.date)" class="warn-box">
          {{ t('modes.holidayBlocked', { date: calendly.date }) }}
        </div>

        <div class="dsp-list">
          <div v-for="entry in calendlyRoomBlocks" :key="entry.room.roomId" class="dsp-room-block">
            <div class="dsp-room-title">
              <strong>{{ entry.room.name }}</strong>
              <span class="muted-sm">{{ t('common.people', { count: entry.room.capacity }) }}</span>
            </div>
            <div v-if="entry.blocks.length === 0" class="muted-sm">{{ t('modes.noFreeBlocks') }}</div>
            <div v-else class="block-buttons">
              <button
                v-for="blk in entry.blocks"
                :key="blk.startHour"
                class="block-btn"
                @click="openApplyModal({ roomId: entry.room.roomId, date: calendly.date, startHour: blk.startHour, endHour: Math.min(blk.endHour, blk.startHour + 2), subRooms: [] })"
              >
                <span class="blk-time">{{ pad2(blk.startHour) }}:00 – {{ pad2(blk.endHour) }}:00</span>
                <span class="blk-tag">{{ t('modes.blockFree', { hours: blk.endHour - blk.startHour }) }}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- 模式三：互動式框選時間條（類 KTV / 共享辦公室） -->
    <section v-else class="mode-section">
      <div class="card filter-card">
        <div class="toolbar-row">
          <div class="date-nav">
            <button class="btn secondary sm" :disabled="stripStartDate <= earliestDate" @click="shiftStrip(-7)">{{ t('common.prev7') }}</button>
            <input
              type="date"
              class="input date-input"
              :min="earliestDate"
              :value="strip.date"
              @input="onDatePick('strip', $event.target.value)"
            />
            <button class="btn secondary sm" @click="goEarliest('strip')">{{ earliestDate === todayStr ? t('common.today') : t('modes.earliestBtn', { date: earliestDate.slice(5) }) }}</button>
            <button class="btn secondary sm" @click="shiftStrip(7)">{{ t('common.next7') }}</button>
          </div>

          <div class="toolbar-left">
            <label class="inline-lbl">{{ t('modes.minCapacity') }}</label>
            <select v-model.number="strip.minCapacity" class="select cap-w">
              <option :value="0">{{ t('modes.anyCapacity') }}</option>
              <option :value="20">20+</option>
              <option :value="30">30+</option>
              <option :value="50">50+</option>
            </select>
          </div>
        </div>

        <div class="week-strip">
          <button
            v-for="day in weekStripDays"
            :key="day.date"
            type="button"
            class="strip-day"
            :class="{ active: day.date === strip.date, 'is-hol': day.isHoliday || day.isWeekend }"
            @click="strip.date = day.date"
          >
            <div class="sd-top">
              <span class="sd-date">{{ day.date.slice(5) }}</span>
              <span class="sd-wd">({{ day.wdLabel }})</span>
            </div>
            <div class="sd-sub">
              <span v-if="day.holName" class="sd-hol">{{ day.holName }}</span>
              <span v-if="day.holName && day.count > 0"> · </span>
              <span v-if="!day.holName || day.count > 0">{{ t('common.slotsCount', { count: day.count }) }}</span>
            </div>
          </button>
        </div>

        <div class="muted-sm">
          {{ t('modes.stripHint') }}
        </div>
      </div>

      <div class="strip-list">
        <article v-for="room in stripRooms" :key="room.roomId" class="card strip-card">
          <div class="strip-head">
            <div>
              <strong>{{ room.name }}</strong>
              <span class="muted-sm" style="margin-left: 8px">{{ t('common.people', { count: room.capacity }) }}</span>
              <span v-if="!room.allowOnline" class="badge warn" style="margin-left: 8px">{{ t('common.offlineOnly') }}</span>
            </div>
            <div class="strip-actions">
              <span class="muted-sm">{{ t('modes.occupancy', { rate: getOccupancyRate(room.roomId, strip.date) }) }}</span>
              <button
                v-if="stripSelection.roomId === room.roomId && stripSelection.startHour !== null"
                class="btn sm"
                @click="confirmStripSelection(room.roomId)"
              >
                {{ t('modes.bookRange', { start: pad2(stripSelection.startHour), end: pad2(stripSelection.endHour) }) }}
              </button>
            </div>
          </div>

          <div class="hour-strip">
            <button
              v-for="h in HOURS"
              :key="h"
              type="button"
              class="hour-cell"
              :class="getHourCellClass(room, h)"
              @click="onHourCellClick(room, h)"
            >
              <span class="h-num">{{ pad2(h) }}</span>
              <span class="h-state">
                <template v-if="getBookingAt(room.roomId, strip.date, h)">
                  {{ getBookingAt(room.roomId, strip.date, h).status === 'PENDING' ? t('modes.statePending') : t('modes.stateBooked') }}
                </template>
                <template v-else-if="isHourSelected(room.roomId, h)">{{ t('modes.stateSelected') }}</template>
                <template v-else>{{ t('modes.stateFree') }}</template>
              </span>
            </button>
          </div>
        </article>
      </div>
    </section>

    <!-- 共用線上申請與預約詳情彈窗 -->
    <BookingModal
      v-if="modalSlot"
      :rooms="publicData.rooms"
      :bookings="publicData.bookings"
      :holidays="publicData.holidays"
      :closedPeriods="publicData.closedPeriods"
      :minLeadWorkdays="publicData.minLeadWorkdays"
      :contactExt="publicData.contactExt"
      :initialSlot="modalSlot"
      @close="modalSlot = null"
      @submitted="loadData({ silent: true, force: true })"
    />

    <BookingDetailModal
      v-if="detailBooking"
      :booking="detailBooking"
      :rooms="publicData.rooms"
      @close="detailBooking = null"
      @updated="loadData({ silent: true, force: true })"
    />
  </div>
</template>

<script setup>
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { addDaysLocal, formatLocalDate, getTodayStr } from '../utils/date'
import BookingModal from '../components/BookingModal.vue'
import BookingDetailModal from '../components/BookingDetailModal.vue'
import LoadingSpinner from '../components/LoadingSpinner.vue'
import { useI18n } from '../composables/useI18n'
import { usePublicData } from '../composables/usePublicData'

const { t } = useI18n()
const { publicData, loading, loadData } = usePublicData()

const HOURS = Array.from({ length: 17 }, (_, i) => i + 7) // 07:00 - 23:00 (結束至 24:00)
const WEEKDAYS = computed(() => t('common.weekdays'))

const MODE_TABS = [
  {
    id: 'wizard',
    tagKey: 'modes.tab1Tag',
    titleKey: 'modes.tab1Title',
    descKey: 'modes.tab1Desc'
  },
  {
    id: 'calendly',
    tagKey: 'modes.tab2Tag',
    titleKey: 'modes.tab2Title',
    descKey: 'modes.tab2Desc'
  },
  {
    id: 'strip',
    tagKey: 'modes.tab3Tag',
    titleKey: 'modes.tab3Title',
    descKey: 'modes.tab3Desc'
  }
]

const todayStr = getTodayStr()
const activeMode = ref('wizard')
const showOfflineRooms = ref(false)
const modalSlot = ref(null)
const detailBooking = ref(null)

// 方式一狀態
const wizard = reactive({
  date: addDaysLocal(todayStr, 3),
  minCapacity: 0,
  duration: 2,
  period: 'all'
})

// 方式二狀態
const now = new Date()
const calYear = ref(now.getFullYear())
const calMonth = ref(now.getMonth())
const calendly = reactive({
  date: addDaysLocal(todayStr, 3),
  roomId: 'ALL'
})

// 方式三狀態
const strip = reactive({
  date: addDaysLocal(todayStr, 3),
  minCapacity: 0
})
const stripSelection = reactive({
  roomId: '',
  startHour: null,
  endHour: null
})

const holMap = computed(() => {
  const m = {}
  ;(publicData.holidays || []).forEach((h) => {
    m[String(h.date).slice(0, 10)] = h.isHoliday === true || String(h.isHoliday).toUpperCase() === 'TRUE'
  })
  return m
})

const earliestDate = computed(() => {
  const need = Number(publicData.minLeadWorkdays ?? 0)
  return need <= 0 ? todayStr : addDaysLocal(todayStr, need)
})

const stripStartDate = ref(addDaysLocal(todayStr, 3))

watch(earliestDate, (minDate) => {
  if (wizard.date < minDate) wizard.date = minDate
  if (calendly.date < minDate) calendly.date = minDate
  if (strip.date < minDate) strip.date = minDate
  if (stripStartDate.value < minDate) stripStartDate.value = minDate
}, { immediate: true })

const weekStripDays = computed(() =>
  Array.from({ length: 7 }, (_, i) => {
    const dateStr = addDaysLocal(stripStartDate.value, i)
    const wd = new Date(dateStr + 'T00:00:00').getDay()
    const holObj = (publicData.holidays || []).find((h) => String(h.date).slice(0, 10) === dateStr)
    const isHol = holObj ? (holObj.isHoliday === true || String(holObj.isHoliday).toUpperCase() === 'TRUE') : false
    const count = publicData.bookings.filter((b) => b.date === dateStr && b.status !== 'CANCELLED' && b.status !== 'REJECTED').length
    return {
      date: dateStr,
      wdLabel: WEEKDAYS.value[wd],
      isWeekend: wd === 0 || wd === 6,
      isHoliday: isHol,
      holName: isHol ? (holObj?.name || '') : '',
      count
    }
  })
)

function shiftStrip(days) {
  const next = addDaysLocal(stripStartDate.value, days)
  stripStartDate.value = next < earliestDate.value ? earliestDate.value : next
}

function goEarliest(target) {
  stripStartDate.value = earliestDate.value
  if (target === 'wizard') wizard.date = earliestDate.value
  else strip.date = earliestDate.value
}

function onDatePick(target, val) {
  if (!val) return
  const clamped = val < earliestDate.value ? earliestDate.value : val
  if (target === 'wizard') wizard.date = clamped
  else strip.date = clamped
  const endOfStrip = addDaysLocal(stripStartDate.value, 6)
  if (clamped < stripStartDate.value || clamped > endOfStrip) {
    stripStartDate.value = clamped
  }
}

function pad2(n) {
  return String(n).padStart(2, '0')
}

function isHoliday(dateStr) {
  return Boolean(holMap.value[dateStr])
}

function isClosedAt(roomId, dateStr, startHour, endHour) {
  return (publicData.closedPeriods || []).some((c) =>
    (c.roomId === '*' || c.roomId === roomId) &&
    dateStr >= String(c.startDate).slice(0, 10) &&
    dateStr <= String(c.endDate).slice(0, 10) &&
    Number(c.startHour) < endHour &&
    Number(c.endHour) > startHour
  )
}

function getBookingAt(roomId, dateStr, hour) {
  return publicData.bookings.find(
    (b) =>
      b.roomId === roomId &&
      b.date === dateStr &&
      b.status !== 'CANCELLED' &&
      b.status !== 'REJECTED' &&
      b.startHour <= hour &&
      b.endHour > hour
  )
}

function hasConflict(roomId, dateStr, startHour, endHour) {
  if (isClosedAt(roomId, dateStr, startHour, endHour)) return true
  return publicData.bookings.some(
    (b) =>
      b.roomId === roomId &&
      b.date === dateStr &&
      b.status !== 'CANCELLED' &&
      b.status !== 'REJECTED' &&
      b.startHour < endHour &&
      b.endHour > startHour
  )
}

const onlineRooms = computed(() => publicData.rooms.filter((r) => r.allowOnline))

// ===== 方式一：條件配對 =====
const wizardRange = computed(() => {
  const map = {
    all: { start: 7, end: 24 },
    morning: { start: 8, end: 12 },
    afternoon: { start: 13, end: 17 },
    evening: { start: 17, end: 21 }
  }
  return map[wizard.period] || map.all
})

const wizardResults = computed(() => {
  const list = publicData.rooms.filter((r) => {
    if (!showOfflineRooms.value && !r.allowOnline) return false
    return (r.capacity || 0) >= wizard.minCapacity
  })

  return list
    .map((room) => {
      const slots = []
      if (!isHoliday(wizard.date)) {
        for (let h = wizardRange.value.start; h + wizard.duration <= wizardRange.value.end; h++) {
          if (!hasConflict(room.roomId, wizard.date, h, h + wizard.duration)) {
            slots.push({ startHour: h, endHour: h + wizard.duration })
          }
        }
      }
      return { room, slots }
    })
    .sort((a, b) => b.slots.length - a.slots.length || (a.room.capacity || 0) - (b.room.capacity || 0))
})

// ===== 方式二：月曆＋時段 =====
function shiftMonth(delta) {
  const dt = new Date(calYear.value, calMonth.value + delta, 1)
  calYear.value = dt.getFullYear()
  calMonth.value = dt.getMonth()
}

function countFreeOnlineRooms(dateStr) {
  if (isHoliday(dateStr)) return 0
  return onlineRooms.value.filter((r) =>
    HOURS.some((h) => !getBookingAt(r.roomId, dateStr, h))
  ).length
}

const calendarCells = computed(() => {
  const firstDay = new Date(calYear.value, calMonth.value, 1)
  const startDow = firstDay.getDay()
  const daysInMonth = new Date(calYear.value, calMonth.value + 1, 0).getDate()
  const cells = []

  for (let i = 0; i < startDow; i++) {
    cells.push({ dateStr: '', day: 0, freeCount: 0 })
  }
  for (let d = 1; d <= daysInMonth; d++) {
    const dateStr = formatLocalDate(new Date(calYear.value, calMonth.value, d))
    cells.push({
      dateStr,
      day: d,
      freeCount: countFreeOnlineRooms(dateStr)
    })
  }
  return cells
})

function getFreeBlocksForRoom(roomId, dateStr) {
  if (isHoliday(dateStr)) return []
  const blocks = []
  let curStart = null

  for (const h of HOURS) {
    const busy = Boolean(getBookingAt(roomId, dateStr, h))
    if (!busy && curStart === null) {
      curStart = h
    } else if (busy && curStart !== null) {
      blocks.push({ startHour: curStart, endHour: h })
      curStart = null
    }
  }
  if (curStart !== null) {
    blocks.push({ startHour: curStart, endHour: 24 })
  }
  return blocks
}

const calendlyRoomBlocks = computed(() => {
  const targetRooms =
    calendly.roomId === 'ALL'
      ? onlineRooms.value
      : onlineRooms.value.filter((r) => r.roomId === calendly.roomId)

  return targetRooms.map((room) => ({
    room,
    blocks: getFreeBlocksForRoom(room.roomId, calendly.date)
  }))
})

// ===== 方式三：空間時間條框選 =====
const stripRooms = computed(() =>
  publicData.rooms.filter((r) => (r.capacity || 0) >= strip.minCapacity)
)

function getOccupancyRate(roomId, dateStr) {
  const busyCount = HOURS.filter((h) => Boolean(getBookingAt(roomId, dateStr, h))).length
  return Math.round((busyCount / HOURS.length) * 100)
}

function isHourSelected(roomId, hour) {
  return (
    stripSelection.roomId === roomId &&
    stripSelection.startHour !== null &&
    hour >= stripSelection.startHour &&
    hour < stripSelection.endHour
  )
}

function getHourCellClass(room, hour) {
  const bk = getBookingAt(room.roomId, strip.date, hour)
  if (bk) {
    return bk.status === 'PENDING' ? 'busy pending-stripe' : 'busy approved'
  }
  if (isHourSelected(room.roomId, hour)) {
    return 'selected'
  }
  return room.allowOnline ? 'free' : 'free offline'
}

function onHourCellClick(room, hour) {
  const bk = getBookingAt(room.roomId, strip.date, hour)
  if (bk) {
    detailBooking.value = bk
    return
  }
  if (!room.allowOnline) return

  if (stripSelection.roomId !== room.roomId || stripSelection.startHour === null) {
    stripSelection.roomId = room.roomId
    stripSelection.startHour = hour
    stripSelection.endHour = hour + 1
    return
  }

  const s = Math.min(stripSelection.startHour, hour)
  const e = Math.max(stripSelection.startHour, hour) + 1
  if (hasConflict(room.roomId, strip.date, s, e)) {
    // 若跨過已預約時段，改為重新以本次點擊為起點
    stripSelection.startHour = hour
    stripSelection.endHour = hour + 1
    return
  }
  stripSelection.startHour = s
  stripSelection.endHour = e
}

function confirmStripSelection(roomId) {
  if (stripSelection.roomId !== roomId || stripSelection.startHour === null) return
  openApplyModal({
    roomId,
    date: strip.date,
    startHour: stripSelection.startHour,
    endHour: stripSelection.endHour,
    subRooms: []
  })
}

function openApplyModal(slot) {
  modalSlot.value = { ...slot }
}

onMounted(() => {
  loadData()
})
</script>

<style scoped>
.modes-page {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.hero-top {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  flex-wrap: wrap;
  gap: 12px;
  margin-bottom: 14px;
}
.eyebrow {
  font-size: 11px;
  letter-spacing: 0.18em;
  color: var(--accent);
  font-weight: 700;
}
.hero-title {
  margin: 4px 0;
  font-size: 20px;
}
.hero-desc {
  margin: 0;
  font-size: 13.5px;
  color: var(--ink-soft);
}
.hero-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

.mode-tabs {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 10px;
}
.mode-tab {
  text-align: left;
  background: var(--surface-elevated);
  color: var(--ink);
  border: 1px solid var(--line);
  border-radius: 10px;
  padding: 12px 14px;
  cursor: pointer;
  display: flex;
  flex-direction: column;
  gap: 4px;
  transition: border-color 0.15s ease, background 0.15s ease;
}
.mode-tab:hover {
  border-color: var(--accent);
}
.mode-tab.active {
  background: rgba(255, 204, 113, 0.12);
  border-color: var(--accent);
}
.tab-badge {
  font-size: 11px;
  font-weight: 700;
  color: var(--accent);
}
.tab-sub {
  font-size: 12px;
  color: var(--ink-soft);
  line-height: 1.4;
}

.filter-card {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.filter-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 12px;
}
.fld {
  display: flex;
  flex-direction: column;
  gap: 5px;
}
.fld label {
  font-size: 12.5px;
  color: var(--ink-soft);
  font-weight: 600;
}
.filter-foot {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
  padding-top: 8px;
  border-top: 1px solid var(--line);
}
.toggle-inline {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  color: var(--ink-soft);
  cursor: pointer;
}
.muted-sm {
  font-size: 12.5px;
  color: var(--ink-soft);
}
.danger-txt {
  color: var(--danger);
}

.wizard-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(340px, 1fr));
  gap: 12px;
  margin-top: 14px;
}
.room-match-card {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.rm-head {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 8px;
}
.rm-head h3 {
  margin: 0 0 4px;
  font-size: 16px;
}
.rm-meta {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  font-size: 12.5px;
  color: var(--ink-soft);
}
.slot-count {
  font-size: 12px;
  color: var(--accent);
  font-weight: 700;
  white-space: nowrap;
}
.slot-pills {
  display: flex;
  flex-wrap: wrap;
  gap: 7px;
}
.slot-pill {
  background: var(--surface-elevated);
  color: var(--ink);
  border: 1px solid var(--line);
  border-radius: 8px;
  padding: 6px 10px;
  font-size: 12.5px;
  font-weight: 600;
  cursor: pointer;
}
.slot-pill:hover:not(:disabled) {
  border-color: var(--accent);
  color: var(--accent);
}
.slot-pill:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}
.no-slot-msg, .empty-card {
  color: var(--ink-soft);
  font-size: 13px;
  text-align: center;
  padding: 18px;
}

/* 方式二：月曆＋時段 */
.calendly-layout {
  display: grid;
  grid-template-columns: 380px minmax(0, 1fr);
  gap: 14px;
  align-items: start;
}
.cal-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 12px;
}
.cal-head h3 {
  margin: 0;
  font-size: 16px;
}
.cal-weekdays, .cal-days {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  gap: 4px;
}
.cal-weekdays span {
  text-align: center;
  font-size: 12px;
  color: var(--ink-soft);
  padding-bottom: 6px;
}
.cal-cell {
  min-height: 52px;
  background: var(--surface-elevated);
  border: 1px solid var(--line);
  border-radius: 8px;
  color: var(--ink);
  padding: 4px;
  cursor: pointer;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
}
.cal-cell.empty {
  background: transparent;
  border-color: transparent;
  cursor: default;
}
.cal-cell.past {
  opacity: 0.45;
}
.cal-cell.today {
  border-color: var(--booked-line);
}
.cal-cell.selected {
  background: rgba(255, 204, 113, 0.18);
  border-color: var(--accent);
}
.cal-num {
  font-size: 13px;
  font-weight: 700;
}
.cal-free {
  font-size: 10px;
  color: var(--ok);
}
.holiday-dot {
  font-size: 10px;
  color: var(--danger);
}
.cal-legend {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-top: 10px;
  font-size: 12px;
}
.dot {
  display: inline-block;
  width: 10px;
  height: 10px;
  border-radius: 50%;
  margin-right: 4px;
}
.today-dot { background: var(--booked-line); }
.sel-dot { background: var(--accent); }

.dsp-head {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  flex-wrap: wrap;
  gap: 10px;
  margin-bottom: 14px;
}
.dsp-head h3 {
  margin: 0 0 2px;
}
.room-sel {
  width: auto;
  min-width: 210px;
}
.warn-box {
  padding: 10px 12px;
  border-radius: 8px;
  border: 1px solid var(--danger);
  color: var(--danger);
  margin-bottom: 12px;
  font-size: 13px;
}
.dsp-list {
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.dsp-room-block {
  padding-bottom: 12px;
  border-bottom: 1px solid var(--line);
}
.dsp-room-block:last-child {
  border-bottom: none;
  padding-bottom: 0;
}
.dsp-room-title {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 8px;
}
.block-buttons {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.block-btn {
  background: var(--surface-elevated);
  border: 1px solid var(--line);
  border-radius: 8px;
  padding: 8px 12px;
  color: var(--ink);
  cursor: pointer;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 2px;
}
.block-btn:hover {
  border-color: var(--accent);
}
.blk-time {
  font-size: 13.5px;
  font-weight: 700;
}
.blk-tag {
  font-size: 11px;
  color: var(--accent);
}

/* 共用 7 日快捷條（與空間看板一致） */
.toolbar-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
}
.date-nav {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}
.date-input {
  width: auto;
}
.week-strip {
  display: grid;
  grid-template-columns: repeat(7, minmax(84px, 1fr));
  gap: 6px;
  overflow-x: auto;
}
.strip-day {
  background: var(--bg);
  color: var(--ink);
  border: 1px solid var(--line);
  border-radius: 8px;
  padding: 7px 6px;
  text-align: center;
  cursor: pointer;
}
.strip-day.active {
  background: var(--accent);
  color: var(--accent-ink);
  border-color: var(--accent);
  font-weight: 800;
}
.strip-day.is-hol:not(.active) .sd-top {
  color: var(--danger);
}
.sd-top {
  font-size: 13px;
  font-weight: 700;
}
.sd-sub {
  font-size: 11.5px;
  opacity: 0.85;
  margin-top: 2px;
}
.sd-hol {
  color: var(--danger);
  font-weight: 700;
}
.strip-day.active .sd-hol {
  color: var(--accent-ink);
}

/* 方式三：時間條框選 */
.bar-toolbar {
  flex-direction: row;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
}
.toolbar-left {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}
.inline-lbl {
  font-size: 13px;
  color: var(--ink-soft);
  font-weight: 600;
}
.date-w { width: 155px; }
.cap-w { width: 90px; }

.strip-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
  margin-top: 12px;
}
.strip-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 10px;
}
.strip-actions {
  display: flex;
  align-items: center;
  gap: 10px;
}
.hour-strip {
  display: grid;
  grid-template-columns: repeat(17, minmax(0, 1fr));
  gap: 4px;
}
.hour-cell {
  border: 1px solid var(--line);
  border-radius: 6px;
  padding: 6px 2px;
  background: var(--surface-elevated);
  color: var(--ink);
  cursor: pointer;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
}
.hour-cell.free:hover {
  border-color: var(--accent);
}
.hour-cell.offline {
  background: repeating-linear-gradient(
    -45deg,
    var(--disabled-bg),
    var(--disabled-bg) 5px,
    var(--disabled-stripe) 5px,
    var(--disabled-stripe) 7px
  );
  color: var(--ink-soft);
  opacity: 0.75;
  cursor: not-allowed;
}
.hour-cell.busy.approved {
  background: var(--booked-bg);
  border-color: var(--booked-line);
  color: var(--booked-ink);
}
.hour-cell.selected {
  background: var(--accent);
  border-color: var(--accent);
  color: var(--accent-ink);
}
.h-num {
  font-size: 12px;
  font-weight: 700;
}
.h-state {
  font-size: 10px;
}

@media (max-width: 960px) {
  .mode-tabs, .filter-grid, .calendly-layout {
    grid-template-columns: 1fr;
  }
  .hour-strip {
    grid-template-columns: repeat(6, minmax(0, 1fr));
  }
}
</style>
