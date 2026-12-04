<template>
  <section class="card">
    <div class="toolbar">
      <div class="date-nav">
        <button class="btn secondary sm" :disabled="stripStartDate <= todayStr" @click="shiftStrip(-7)">{{ t('common.prev7') }}</button>
        <input
          type="date"
          class="input date-input"
          :min="todayStr"
          :value="selectedDate < todayStr ? todayStr : selectedDate"
          @input="onDateInput($event.target.value)"
        />
        <button class="btn secondary sm" @click="goToday">{{ t('common.today') }}</button>
        <button class="btn secondary sm" @click="shiftStrip(7)">{{ t('common.next7') }}</button>
      </div>

      <div class="span-switch">
        <button class="btn sm" :class="daySpan === 1 ? '' : 'secondary'" @click="daySpan = 1">{{ t('timeline.singleDay') }}</button>
        <button class="btn sm" :class="daySpan === 3 ? '' : 'secondary'" @click="daySpan = 3">{{ t('timeline.span3') }}</button>
      </div>
    </div>

    <!-- 未來 7 天快捷日期條 (不顯示已過去的日期) -->
    <div class="week-strip">
      <button
        v-for="day in weekStripDays"
        :key="day.date"
        class="strip-day"
        :class="{
          active: day.date === selectedDate,
          'in-range': visibleDateSet.has(day.date) && day.date !== selectedDate,
          'is-hol': day.isHoliday || day.isWeekend
        }"
        @click="$emit('update:selectedDate', day.date)"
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

    <div class="hint" style="margin-bottom: 10px">
      {{ t('timeline.dragHint') }}
    </div>

    <!-- 桌面版：Date-First 單日 / 連續 3 天全教室時間軸 -->
    <div class="timeline-wrap hide-mobile" @mouseup="endDrag" @mouseleave="cancelDrag">
      <table class="timeline-table">
        <thead>
          <tr>
            <th class="room-col sticky-col">{{ t('timeline.spaceHeader') }}</th>
            <th v-for="h in hours" :key="h" class="hour-col">{{ pad2(h) }}:00</th>
          </tr>
        </thead>
        <tbody>
          <template v-for="dInfo in visibleDays" :key="dInfo.date">
            <!-- 統一的日期橫幅列（單日與連續 3 天畫面一致） -->
            <tr class="date-divider-row">
              <td colspan="18" class="date-divider-cell" :class="{ 'is-hol': dInfo.isHoliday || dInfo.isWeekend }">
                <strong>{{ dInfo.date }}{{ t('timeline.weekdayWrap', { wd: dInfo.wdLabel }) }}</strong>
                <span v-if="dInfo.date === todayStr" class="badge ok" style="margin-left: 8px">{{ t('common.today') }}</span>
                <span v-if="dInfo.holName" class="badge danger" style="margin-left: 8px">{{ dInfo.holName }}</span>
                <span v-else-if="dInfo.isWeekend" class="badge warn" style="margin-left: 8px">{{ t('common.holiday') }}</span>
              </td>
            </tr>

            <template v-for="room in rooms" :key="dInfo.date + '-' + room.roomId">
              <tr :class="{ 'sp-row': room.restrictedUnit === 'SP_ONLY' }">
                <td class="room-col sticky-col">
                  <div class="room-name">{{ room.name }}</div>
                  <button
                    v-if="room.hasSubRooms"
                    class="expand-btn"
                    @click="toggleExpand(dInfo.date, room.roomId)"
                  >
                    {{ isExpanded(dInfo.date, room.roomId) ? t('timeline.collapseSub') : t('timeline.expandSub') }}
                  </button>
                </td>
                <template v-for="cell in buildRowCells(dInfo.date, room.roomId, null)" :key="cell.key">
                  <td
                    v-if="cell.booking"
                    :colspan="cell.span"
                    class="bk-cell"
                    :class="{
                      'pending-stripe': cell.hasPending || cell.booking.status === 'PENDING',
                      'sp-cell': room.restrictedUnit === 'SP_ONLY',
                      'my-cell': cell.hasMine
                    }"
                    @click="handleBookingCellClick(dInfo.date, room, cell)"
                  >
                    <div class="bk-title">
                      <span v-if="cell.overlapCount > 1" class="multi-badge">{{ t('timeline.multiBadge', { count: cell.overlapCount }) }}</span>
                      {{ cell.booking.title }}
                      <span v-if="cell.booking.status === 'PENDING'">{{ t('timeline.pendingTag') }}</span>
                    </div>
                    <div class="bk-meta">
                      {{ (room.hasSubRooms && cell.overlapCount > 1) ? t('timeline.subDetailHint') : `${cell.booking.unit} · ${cell.booking.borrowerName}` }}
                    </div>
                  </td>
                  <td
                    v-else
                    class="slot-cell"
                    :class="{
                      'slot-disabled': !(isStaffMode || room.allowOnline) || isLeadLocked(dInfo.date) || Boolean(closedReasonAt(room.roomId, dInfo.date, cell.hour)),
                      'slot-selected': isCellSelected(dInfo.date, room.roomId, null, cell.hour)
                    }"
                    :title="cellDisabledTitle(room.roomId, dInfo.date, cell.hour)"
                    @mousedown="(isStaffMode || room.allowOnline) && !isLeadLocked(dInfo.date) && !closedReasonAt(room.roomId, dInfo.date, cell.hour) && startDrag(dInfo.date, room.roomId, null, cell.hour)"
                    @mouseenter="!isLeadLocked(dInfo.date) && !closedReasonAt(room.roomId, dInfo.date, cell.hour) && onDragEnter(dInfo.date, room.roomId, null, cell.hour)"
                  >
                    <span v-if="closedReasonAt(room.roomId, dInfo.date, cell.hour)" class="closed-mini">{{ t('timeline.closedMini') }}</span>
                  </td>
                </template>
              </tr>

              <!-- 展開 OSCE 子空間 -->
              <template v-if="room.hasSubRooms && isExpanded(dInfo.date, room.roomId)">
                <tr v-for="sub in parseSubRooms(room)" :key="`${dInfo.date}-${room.roomId}-${sub.id}`" class="sub-row">
                  <td class="room-col sticky-col sub-name">
                    ↳ {{ sub.label }}
                    <span v-if="!sub.open" class="sub-closed">{{ t('timeline.notOpen') }}</span>
                  </td>
                  <template v-for="cell in buildRowCells(dInfo.date, room.roomId, sub.id)" :key="cell.key">
                    <td
                      v-if="cell.booking"
                      :colspan="cell.span"
                      class="bk-cell"
                      :class="{
                        'pending-stripe': cell.hasPending || cell.booking.status === 'PENDING',
                        'my-cell': cell.hasMine
                      }"
                      @click="$emit('view-booking', cell.booking)"
                    >
                      <div class="bk-title">
                        <span v-if="cell.overlapCount > 1" class="multi-badge">{{ t('timeline.multiBadge', { count: cell.overlapCount }) }}</span>
                        {{ cell.booking.title }}
                        <span v-if="cell.booking.status === 'PENDING'">{{ t('timeline.pendingTag') }}</span>
                      </div>
                      <div class="bk-meta">{{ cell.booking.unit }}</div>
                    </td>
                    <td
                      v-else
                      class="slot-cell"
                      :class="{
                        'slot-disabled': !(isStaffMode || sub.open) || isLeadLocked(dInfo.date) || Boolean(closedReasonAt(room.roomId, dInfo.date, cell.hour)),
                        'slot-selected': isCellSelected(dInfo.date, room.roomId, sub.id, cell.hour)
                      }"
                      :title="cellDisabledTitle(room.roomId, dInfo.date, cell.hour)"
                      @mousedown="(isStaffMode || sub.open) && !isLeadLocked(dInfo.date) && !closedReasonAt(room.roomId, dInfo.date, cell.hour) && startDrag(dInfo.date, room.roomId, sub.id, cell.hour)"
                      @mouseenter="!isLeadLocked(dInfo.date) && !closedReasonAt(room.roomId, dInfo.date, cell.hour) && onDragEnter(dInfo.date, room.roomId, sub.id, cell.hour)"
                    >
                      <span v-if="closedReasonAt(room.roomId, dInfo.date, cell.hour)" class="closed-mini">{{ t('timeline.closedMini') }}</span>
                    </td>
                  </template>
                </tr>
              </template>
            </template>
          </template>
        </tbody>
      </table>
    </div>

    <!-- 手機版：支援單日 / 連續 3 天卡片流 -->
    <div class="mobile-cards">
      <div class="m-filter-bar">
        <button
          type="button"
          class="chip sm-chip"
          :class="{ active: !mobileOnlyAvailable }"
          @click="mobileOnlyAvailable = false"
        >
          {{ t('timeline.filterAll') }}
        </button>
        <button
          type="button"
          class="chip sm-chip"
          :class="{ active: mobileOnlyAvailable }"
          @click="mobileOnlyAvailable = true"
        >
          {{ t('timeline.filterAvailable') }}
        </button>
      </div>

      <div v-for="dInfo in visibleDays" :key="'m-' + dInfo.date" class="m-day-group">
        <div class="m-day-banner" :class="{ 'is-hol': dInfo.isHoliday || dInfo.isWeekend }">
          {{ dInfo.date }}{{ t('timeline.weekdayWrap', { wd: dInfo.wdLabel }) }}
          <span v-if="dInfo.holName">{{ dInfo.holName }}</span>
        </div>
        <div v-for="room in mobileFilteredRooms(dInfo.date)" :key="dInfo.date + '-m-' + room.roomId" class="m-card">
          <div class="m-card-head">
            <span class="m-room-title">{{ room.name }}</span>
            <span class="badge" :class="mobileRoomStatus(room, dInfo.date).cls">
              {{ mobileRoomStatus(room, dInfo.date).text }}
            </span>
          </div>
          <div v-if="bookingsForRoom(dInfo.date, room.roomId).length === 0" class="m-empty">{{ t('timeline.mobileEmpty') }}</div>
          <div
            v-for="bk in bookingsForRoom(dInfo.date, room.roomId)"
            :key="bk.bookingId"
            class="m-item"
            :class="{ 'pending-stripe': bk.status === 'PENDING', 'm-item-mine': myBookingIds.has(bk.bookingId) }"
            @click="$emit('view-booking', bk)"
          >
            <div class="m-time">
              {{ pad2(bk.startHour) }}:00 - {{ pad2(bk.endHour) }}:00
              <span v-if="bk.subRooms && bk.subRooms.length" class="m-sub">
                ({{ bk.subRooms.map(id => t('detail.subPrefix') + pad2(id)).join(', ') }})
              </span>
            </div>
            <div class="m-title">
              {{ bk.title }}
              <span v-if="bk.status === 'PENDING'">{{ t('timeline.pendingTag') }}</span>
            </div>
            <div class="m-meta">{{ bk.unit }} · {{ bk.borrowerName }}</div>
          </div>
          <div v-if="mobileRoomStatus(room, dInfo.date).canApply" class="m-card-foot">
            <button
              type="button"
              class="btn sm m-apply-btn"
              @click="$emit('select-slot', { roomId: room.roomId, date: dInfo.date, startHour: 9, endHour: 11, subRooms: [] })"
            >
              {{ t('timeline.mobileApplyNow') }}
            </button>
          </div>
        </div>
      </div>
    </div>
  </section>
</template>

<script setup>
import { computed, reactive, ref, watch } from 'vue'
import { addDaysLocal, getTodayStr } from '../utils/date'
import { useAuth } from '../composables/useAuth'
import { useI18n } from '../composables/useI18n'

const { t } = useI18n()

const props = defineProps({
  rooms: { type: Array, required: true },
  bookings: { type: Array, required: true },
  holidays: { type: Array, default: () => [] },
  closedPeriods: { type: Array, default: () => [] },
  selectedDate: { type: String, required: true },
  earliestDate: { type: String, default: () => getTodayStr() },
  minLeadWorkdays: { type: Number, default: 0 }
})

const { isScheduler: isStaffMode, myBookingIds } = useAuth()

function isLeadLocked(dateStr) {
  if (isStaffMode.value) return false
  return Boolean(props.earliestDate && dateStr < props.earliestDate)
}

function closedReasonAt(roomId, dateStr, hour) {
  const hit = (props.closedPeriods || []).find((c) =>
    (c.roomId === '*' || c.roomId === roomId) &&
    dateStr >= String(c.startDate).slice(0, 10) &&
    dateStr <= String(c.endDate).slice(0, 10) &&
    Number(c.startHour) <= hour &&
    Number(c.endHour) > hour
  )
  return hit ? (hit.reason || t('timeline.closedDefault')) : ''
}

function isRoomFullDayClosed(roomId, dateStr) {
  return hours.every((h) => Boolean(closedReasonAt(roomId, dateStr, h)))
}

function cellDisabledTitle(roomId, dateStr, hour) {
  const closed = closedReasonAt(roomId, dateStr, hour)
  if (closed) return t('timeline.closedTooltip', { reason: closed })
  if (isLeadLocked(dateStr)) return t('timeline.leadTooltip', { days: props.minLeadWorkdays })
  return ''
}

const emit = defineEmits(['update:selectedDate', 'select-slot', 'view-booking'])

const hours = Array.from({ length: 17 }, (_, i) => i + 7)
const weekdayNames = computed(() => t('common.weekdays'))
const todayStr = getTodayStr()
const daySpan = ref(1)
const stripStartDate = ref(props.selectedDate >= todayStr ? props.selectedDate : todayStr)
const expandedRooms = reactive({})
const dragState = ref(null)
const mobileOnlyAvailable = ref(false)

function isHourBookableForRoom(room, dateStr, hour) {
  if (closedReasonAt(room.roomId, dateStr, hour)) return false
  const hits = bookingsForRoom(dateStr, room.roomId, null).filter((b) => b.startHour <= hour && b.endHour > hour)
  if (hits.length === 0) return true
  if (!room.hasSubRooms) return false
  const subs = parseSubRooms(room)
  const targetSubs = isStaffMode.value ? subs : subs.filter((s) => s.open)
  if (targetSubs.length === 0) return false
  const occSet = new Set()
  let hasWholeRoom = false
  hits.forEach((b) => {
    if (!b.subRooms || b.subRooms.length === 0) hasWholeRoom = true
    else b.subRooms.forEach((id) => occSet.add(id))
  })
  if (hasWholeRoom) return false
  return targetSubs.some((s) => !occSet.has(s.id))
}

function mobileRoomStatus(room, dateStr) {
  if (isLeadLocked(dateStr)) {
    return { cls: 'warn', text: t('timeline.badgeLeadLocked', { days: props.minLeadWorkdays }), canApply: false }
  }
  if (isRoomFullDayClosed(room.roomId, dateStr)) {
    return { cls: 'danger', text: t('timeline.badgeClosed'), canApply: false }
  }
  if (!(isStaffMode.value || room.allowOnline)) {
    return { cls: 'offline-badge', text: t('timeline.badgeOffline'), canApply: false }
  }
  const hasFreeHour = hours.some((h) => isHourBookableForRoom(room, dateStr, h))
  if (!hasFreeHour) {
    return { cls: 'danger', text: t('timeline.badgeFull'), canApply: false }
  }
  return { cls: 'ok', text: t('timeline.badgeAvailable'), canApply: true }
}

function mobileFilteredRooms(dateStr) {
  if (!mobileOnlyAvailable.value) return props.rooms
  return props.rooms.filter((r) => mobileRoomStatus(r, dateStr).canApply)
}

watch(() => props.selectedDate, (val) => {
  if (val < todayStr) {
    emit('update:selectedDate', todayStr)
    return
  }
  const endOfStrip = addDaysLocal(stripStartDate.value, 6)
  if (val < stripStartDate.value || val > endOfStrip) {
    stripStartDate.value = val
  }
})

const holidayLookup = computed(() => {
  const m = {}
  props.holidays.forEach((h) => {
    const ds = String(h.date).slice(0, 10)
    m[ds] = {
      isHoliday: h.isHoliday === true || String(h.isHoliday).toUpperCase() === 'TRUE',
      name: h.name || ''
    }
  })
  return m
})

function addDays(dateStr, days) {
  return addDaysLocal(dateStr, days)
}

function buildDayMeta(dateStr) {
  const wd = new Date(dateStr + 'T00:00:00').getDay()
  const hol = holidayLookup.value[dateStr]
  const count = props.bookings.filter(
    (b) => b.date === dateStr && b.status !== 'CANCELLED' && b.status !== 'REJECTED'
  ).length
  return {
    date: dateStr,
    wdLabel: weekdayNames.value[wd],
    isWeekend: wd === 0 || wd === 6,
    isHoliday: hol ? hol.isHoliday : false,
    holName: hol && hol.isHoliday ? hol.name : '',
    count
  }
}

const weekStripDays = computed(() =>
  Array.from({ length: 7 }, (_, i) => buildDayMeta(addDays(stripStartDate.value, i)))
)

const visibleDays = computed(() => {
  const base = props.selectedDate >= todayStr ? props.selectedDate : todayStr
  return Array.from({ length: daySpan.value }, (_, i) => buildDayMeta(addDays(base, i)))
})

const visibleDateSet = computed(() => new Set(visibleDays.value.map((d) => d.date)))

function onDateInput(val) {
  if (!val) return
  const clamped = val < todayStr ? todayStr : val
  emit('update:selectedDate', clamped)
}

function goToday() {
  stripStartDate.value = todayStr
  emit('update:selectedDate', todayStr)
}

function shiftStrip(days) {
  const next = addDays(stripStartDate.value, days)
  const clamped = next < todayStr ? todayStr : next
  stripStartDate.value = clamped
  emit('update:selectedDate', clamped)
}

function pad2(n) {
  return String(n).padStart(2, '0')
}

function isExpanded(dateStr, roomId) {
  return Boolean(expandedRooms[dateStr + '-' + roomId])
}

function toggleExpand(dateStr, roomId) {
  const k = dateStr + '-' + roomId
  expandedRooms[k] = !expandedRooms[k]
}

function parseSubRooms(room) {
  try {
    return JSON.parse(room.subRoomsJson || '[]')
  } catch {
    return []
  }
}

function bookingsForRoom(dateStr, roomId, subRoomId = null) {
  return props.bookings.filter((b) => {
    if (b.roomId !== roomId || b.date !== dateStr) return false
    if (subRoomId !== null && Array.isArray(b.subRooms) && b.subRooms.length > 0) {
      return b.subRooms.includes(subRoomId)
    }
    return true
  })
}

function buildRowCells(dateStr, roomId, subRoomId) {
  const list = bookingsForRoom(dateStr, roomId, subRoomId)
  const cells = []
  let h = 7
  while (h < 24) {
    const matches = list.filter((b) => b.startHour <= h && b.endHour > h)
    if (matches.length > 0) {
      let nextChange = 24
      matches.forEach((m) => {
        if (m.endHour > h && m.endHour < nextChange) nextChange = m.endHour
      })
      list.forEach((b) => {
        if (b.startHour > h && b.startHour < nextChange) nextChange = b.startHour
      })
      const span = Math.max(1, nextChange - h)
      const pendingMatch = matches.find((m) => m.status === 'PENDING')
      const displayBooking = (subRoomId !== null && pendingMatch) ? pendingMatch : matches[0]
      cells.push({
        key: `${dateStr}-${h}-bk-${displayBooking.bookingId}`,
        booking: displayBooking,
        hasPending: matches.some((m) => m.status === 'PENDING'),
        hasMine: matches.some((m) => myBookingIds.value.has(m.bookingId)),
        overlapCount: matches.length,
        span,
        hour: h
      })
      h += span
    } else {
      cells.push({ key: `${dateStr}-${h}-empty`, booking: null, hasPending: false, overlapCount: 0, span: 1, hour: h })
      h += 1
    }
  }
  return cells
}

function handleBookingCellClick(dateStr, room, cell) {
  if (room.hasSubRooms && cell.overlapCount > 1) {
    expandedRooms[dateStr + '-' + room.roomId] = true
    return
  }
  emit('view-booking', cell.booking)
}

function startDrag(dateStr, roomId, subRoomId, hour) {
  dragState.value = { date: dateStr, roomId, subRoomId, start: hour, current: hour }
}

function onDragEnter(dateStr, roomId, subRoomId, hour) {
  if (!dragState.value) return
  if (dragState.value.date !== dateStr || dragState.value.roomId !== roomId || dragState.value.subRoomId !== subRoomId) return
  if (isLeadLocked(dateStr)) return
  const minH = Math.min(dragState.value.start, hour)
  const maxH = Math.max(dragState.value.start, hour)
  const list = bookingsForRoom(dateStr, roomId, subRoomId)
  for (let h = minH; h <= maxH; h++) {
    if (closedReasonAt(roomId, dateStr, h)) return
    if (list.some((b) => b.startHour <= h && b.endHour > h)) return
  }
  dragState.value.current = hour
}

function isCellSelected(dateStr, roomId, subRoomId, hour) {
  if (!dragState.value) return false
  if (dragState.value.date !== dateStr || dragState.value.roomId !== roomId || dragState.value.subRoomId !== subRoomId) return false
  const minH = Math.min(dragState.value.start, dragState.value.current)
  const maxH = Math.max(dragState.value.start, dragState.value.current)
  return hour >= minH && hour <= maxH
}

function endDrag() {
  if (!dragState.value) return
  const { date, roomId, subRoomId, start, current } = dragState.value
  const startHour = Math.min(start, current)
  const endHour = Math.max(start, current) + 1
  dragState.value = null
  emit('select-slot', {
    roomId,
    date,
    startHour,
    endHour,
    subRooms: subRoomId ? [subRoomId] : []
  })
}

function cancelDrag() {
  dragState.value = null
}
</script>

<style scoped>
.toolbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
  margin-bottom: 12px;
}
.date-nav, .span-switch {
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
  margin-bottom: 10px;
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
.strip-day.in-range {
  border-color: var(--accent);
  background: rgba(255, 204, 113, 0.14);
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
.hint {
  font-size: 13px;
  color: var(--ink-soft);
}
.timeline-wrap {
  overflow: visible;
  border: 1px solid var(--line);
  border-radius: 8px;
}
.timeline-table {
  width: 100%;
  border-collapse: separate;
  border-spacing: 0;
  table-layout: fixed;
}
th, td {
  border-right: 1px solid var(--line);
  border-bottom: 1px solid var(--line);
  padding: 6px 4px;
  text-align: center;
  font-size: 12.5px;
}
thead th {
  position: sticky;
  top: var(--topbar-height, 73px);
  z-index: 20;
  background: var(--surface-elevated);
  color: var(--accent);
  font-weight: 700;
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.25);
}
thead th:first-child {
  border-top-left-radius: 7px;
}
thead th:last-child {
  border-top-right-radius: 7px;
}
@media (max-width: 1199px) {
  .timeline-wrap {
    overflow: auto;
    max-height: 72vh;
  }
  .timeline-table {
    min-width: 1120px;
  }
  thead th {
    top: 0;
    z-index: 5;
  }
}
.date-divider-cell {
  text-align: left;
  padding: 7px 12px;
  background: var(--surface-elevated);
  color: var(--accent);
  font-size: 13.5px;
  border-top: 2px solid var(--accent);
}
.date-divider-cell.is-hol {
  color: var(--danger);
}
.room-col {
  width: 175px;
  text-align: left;
  padding: 8px 10px;
  background: var(--surface);
  font-weight: 700;
}
.sticky-col {
  position: sticky;
  left: 0;
  z-index: 3;
  box-shadow: 2px 0 6px rgba(0, 0, 0, 0.6);
}
thead .sticky-col {
  z-index: 21;
  background: var(--surface-elevated);
}
.expand-btn {
  margin-top: 4px;
  background: transparent;
  border: none;
  color: var(--accent);
  font-size: 12px;
  padding: 0;
  cursor: pointer;
}
.sub-row .room-col {
  padding-left: 20px;
  font-weight: 500;
  color: var(--ink-soft);
}
.sub-closed {
  font-size: 11px;
  color: var(--danger);
}
.slot-cell {
  height: 52px;
  cursor: crosshair;
  background: var(--bg);
}
.slot-cell:hover:not(.slot-disabled) {
  background: rgba(255, 204, 113, 0.14);
}
.slot-cell.slot-selected {
  background: rgba(255, 204, 113, 0.45);
}
.slot-cell.slot-disabled {
  background: repeating-linear-gradient(
    -45deg,
    var(--disabled-bg),
    var(--disabled-bg) 5px,
    var(--disabled-stripe) 5px,
    var(--disabled-stripe) 7px
  );
  cursor: not-allowed;
}
.closed-mini {
  font-size: 10px;
  color: var(--danger);
  font-weight: 700;
}
.bk-cell {
  background: var(--booked-bg);
  border-color: var(--booked-line);
  color: var(--booked-ink);
  padding: 4px 6px;
  line-height: 1.3;
  cursor: pointer;
}
.bk-cell:hover {
  filter: brightness(1.12);
}
.bk-cell.sp-cell {
  background: var(--sp-bg);
  border-color: var(--sp-line);
  color: var(--sp-ink);
}
.bk-cell.my-cell:not(.pending-stripe) {
  background: var(--my-bg);
  border-color: var(--my-line);
  color: var(--my-ink);
}
.bk-cell.my-cell.pending-stripe {
  box-shadow: inset 4px 0 0 var(--my-line);
}
.multi-badge {
  display: inline-block;
  background: var(--accent);
  color: var(--accent-ink);
  font-size: 11px;
  font-weight: 800;
  padding: 0 5px;
  border-radius: 4px;
  margin-right: 4px;
}
.bk-title {
  font-weight: 700;
  font-size: 12.5px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.bk-meta {
  font-size: 11px;
  opacity: 0.85;
}
.mobile-cards {
  display: none;
}
@media (max-width: 768px) {
  .mobile-cards {
    display: flex;
    flex-direction: column;
    gap: 14px;
  }
  .m-day-banner {
    font-weight: 800;
    color: var(--accent);
    margin-bottom: 6px;
  }
  .m-day-banner.is-hol {
    color: var(--danger);
  }
  .m-card {
    border: 1px solid var(--line);
    border-radius: 10px;
    overflow: hidden;
    margin-bottom: 8px;
  }
  .m-card-head {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 10px 12px;
    background: var(--surface-elevated);
    font-weight: 700;
  }
  .m-empty {
    padding: 12px;
    color: var(--ink-soft);
    font-size: 13px;
  }
  .m-item {
    padding: 10px 12px;
    border-top: 1px solid var(--line);
    cursor: pointer;
  }
  .m-time {
    font-size: 12px;
    color: var(--accent);
    font-weight: 700;
  }
  .m-sub {
    color: var(--ink-soft);
    font-weight: 500;
  }
  .m-title {
    font-weight: 700;
    margin: 2px 0;
  }
  .m-meta {
    font-size: 12px;
    color: var(--ink-soft);
  }
  .m-filter-bar {
    display: flex;
    gap: 8px;
    overflow-x: auto;
    padding-bottom: 4px;
  }
  .sm-chip {
    padding: 6px 12px;
    font-size: 12.5px;
    white-space: nowrap;
  }
  .m-room-title {
    font-size: 14px;
  }
  .offline-badge {
    background: var(--surface);
    color: var(--ink-soft);
    border: 1px solid var(--line);
  }
  .m-item-mine {
    border-left: 4px solid var(--my-line);
  }
  .m-card-foot {
    padding: 8px 12px;
    border-top: 1px solid var(--line);
    background: var(--surface);
  }
  .m-apply-btn {
    width: 100%;
    min-height: 40px;
    justify-content: center;
  }
}
</style>
