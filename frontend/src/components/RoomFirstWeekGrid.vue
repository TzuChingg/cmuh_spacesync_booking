<template>
  <section class="card">
    <div class="room-tabs">
      <button
        v-for="r in rooms"
        :key="r.roomId"
        class="chip"
        :class="{ active: r.roomId === activeRoomId }"
        @click="selectRoom(r.roomId)"
      >
        {{ r.name }}
      </button>
    </div>

    <div v-if="activeRoom?.hasSubRooms" class="sub-filter">
      <span class="sub-flab">子空間篩選：</span>
      <button class="chip sm-chip" :class="{ active: activeSubRoomId === null }" @click="activeSubRoomId = null">全部</button>
      <button
        v-for="sub in parsedSubRooms"
        :key="sub.id"
        class="chip sm-chip"
        :class="{ active: activeSubRoomId === sub.id }"
        @click="activeSubRoomId = sub.id"
      >
        {{ sub.label }}
      </button>
    </div>

    <div class="week-nav">
      <button class="btn secondary sm" :disabled="anchorDate <= todayStr" @click="shiftWeek(-7)">◀ 前 7 天</button>
      <span class="week-label">{{ weekDays[0].date }} ～ {{ weekDays[6].date }}</span>
      <button class="btn secondary sm" @click="resetToThisWeek">今天起 7 天</button>
      <button class="btn secondary sm" @click="shiftWeek(7)">後 7 天 ▶</button>
    </div>

    <div class="week-wrap">
      <table class="week-table">
        <thead>
          <tr>
            <th class="hour-hd">時段</th>
            <th v-for="day in weekDays" :key="day.date" :class="{ weekend: day.isWeekend }">
              {{ day.date.slice(5) }} ({{ day.weekdayLabel }})
            </th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="h in hours" :key="h">
            <td class="hour-hd">{{ pad2(h) }}:00</td>
            <template v-for="day in weekDays" :key="day.date + '-' + h">
              <template v-if="cellInfo(day.date, h).render">
                <td
                  v-if="cellInfo(day.date, h).booking"
                  :rowspan="cellInfo(day.date, h).rowspan"
                  class="week-cell bk-merged"
                  :class="cellInfo(day.date, h).booking.status === 'PENDING' ? 'pending-stripe' : 'bk-approved'"
                  @click="$emit('view-booking', cellInfo(day.date, h).booking)"
                >
                  <div class="wk-title">{{ cellInfo(day.date, h).booking.title }}</div>
                  <div class="wk-meta">
                    {{ pad2(cellInfo(day.date, h).booking.startHour) }}:00-{{ pad2(cellInfo(day.date, h).booking.endHour) }}:00
                  </div>
                </td>
                <td
                  v-else
                  class="week-cell"
                  :class="activeRoom?.allowOnline ? 'slot-open' : 'slot-closed'"
                  @click="handleEmptyClick(day.date, h)"
                />
              </template>
            </template>
          </tr>
        </tbody>
      </table>
    </div>
  </section>
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import { addDaysLocal, getTodayStr } from '../utils/date'

const props = defineProps({
  rooms: { type: Array, required: true },
  bookings: { type: Array, required: true },
  selectedDate: { type: String, required: true }
})

const emit = defineEmits(['select-slot', 'view-booking'])

const hours = Array.from({ length: 17 }, (_, i) => i + 7)
const todayStr = getTodayStr()
const activeRoomId = ref(props.rooms[0]?.roomId || '')
const activeSubRoomId = ref(null)
const anchorDate = ref(props.selectedDate >= todayStr ? props.selectedDate : todayStr)

watch(() => props.rooms, (list) => {
  if (!activeRoomId.value && list.length > 0) activeRoomId.value = list[0].roomId
})

const activeRoom = computed(() => props.rooms.find((r) => r.roomId === activeRoomId.value))
const parsedSubRooms = computed(() => {
  try { return JSON.parse(activeRoom.value?.subRoomsJson || '[]') } catch { return [] }
})

const weekdayNames = ['日', '一', '二', '三', '四', '五', '六']

const weekDays = computed(() => {
  const base = anchorDate.value >= todayStr ? anchorDate.value : todayStr
  return Array.from({ length: 7 }, (_, i) => {
    const ds = addDaysLocal(base, i)
    const wd = new Date(ds + 'T00:00:00').getDay()
    return {
      date: ds,
      weekdayLabel: weekdayNames[wd],
      isWeekend: wd === 0 || wd === 6
    }
  })
})

function selectRoom(roomId) {
  activeRoomId.value = roomId
  activeSubRoomId.value = null
}

function pad2(n) {
  return String(n).padStart(2, '0')
}

function shiftWeek(days) {
  const next = addDaysLocal(anchorDate.value, days)
  anchorDate.value = next < todayStr ? todayStr : next
}

function resetToThisWeek() {
  anchorDate.value = todayStr
}

function dayBookings(dateStr) {
  return props.bookings.filter((b) => {
    if (b.roomId !== activeRoomId.value || b.date !== dateStr) return false
    if (activeSubRoomId.value !== null && Array.isArray(b.subRooms) && b.subRooms.length > 0) {
      return b.subRooms.includes(activeSubRoomId.value)
    }
    return true
  })
}

function cellInfo(dateStr, hour) {
  const list = dayBookings(dateStr)
  const match = list.find((b) => b.startHour <= hour && b.endHour > hour)
  if (!match) return { render: true, booking: null, rowspan: 1 }
  if (match.startHour === hour) {
    return { render: true, booking: match, rowspan: Math.min(24, match.endHour) - hour }
  }
  return { render: false, booking: null, rowspan: 1 }
}

function handleEmptyClick(dateStr, hour) {
  if (!activeRoom.value?.allowOnline) return
  emit('select-slot', {
    roomId: activeRoomId.value,
    date: dateStr,
    startHour: hour,
    endHour: Math.min(24, hour + 2),
    subRooms: activeSubRoomId.value ? [activeSubRoomId.value] : []
  })
}
</script>

<style scoped>
.room-tabs, .sub-filter {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin-bottom: 12px;
}
.sub-flab {
  font-size: 13px;
  color: var(--ink-soft);
  font-weight: 700;
}
.sm-chip {
  padding: 4px 10px;
  font-size: 12px;
}
.week-nav {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
  margin-bottom: 12px;
}
.week-label {
  font-weight: 700;
  color: var(--accent);
}
.week-wrap {
  overflow-x: auto;
  border: 1px solid var(--line);
  border-radius: 8px;
}
.week-table {
  width: 100%;
  min-width: 780px;
  border-collapse: collapse;
  table-layout: fixed;
}
th, td {
  border: 1px solid var(--line);
  padding: 5px;
  text-align: center;
  font-size: 12.5px;
}
thead th {
  background: var(--surface-elevated);
  color: var(--ink);
}
thead th.weekend {
  color: var(--danger);
}
.hour-hd {
  width: 72px;
  background: var(--surface-elevated);
  color: var(--accent);
  font-weight: 700;
}
.week-cell {
  height: 34px;
}
.slot-open {
  cursor: pointer;
  background: var(--bg);
}
.slot-open:hover {
  background: rgba(255, 204, 113, 0.18);
}
.slot-closed {
  background: repeating-linear-gradient(
    -45deg,
    var(--disabled-bg),
    var(--disabled-bg) 5px,
    var(--disabled-stripe) 5px,
    var(--disabled-stripe) 7px
  );
  cursor: not-allowed;
}
.bk-merged {
  cursor: pointer;
  vertical-align: middle;
}
.bk-approved {
  background: var(--booked-bg);
  color: var(--booked-ink);
}
.wk-title {
  font-size: 12px;
  font-weight: 700;
}
.wk-meta {
  font-size: 11px;
  opacity: 0.85;
}
</style>
