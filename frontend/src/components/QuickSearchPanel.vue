<template>
  <section class="card qs-panel">
    <div class="qs-row">
      <label class="qs-label">起訖日期</label>
      <input v-model="startDate" type="date" class="input sm-w" />
      <span>～</span>
      <input v-model="endDate" type="date" class="input sm-w" />
      <label class="qs-label">時段</label>
      <select v-model="periodPreset" class="select sm-w">
        <option value="morning">上午 (08:00-12:00)</option>
        <option value="afternoon">下午 (13:00-17:00)</option>
        <option value="evening">晚上 (17:00-21:00)</option>
        <option value="allday">整天 (07:00-24:00)</option>
      </select>
    </div>

    <div class="qs-row">
      <label class="qs-label">找活動</label>
      <input v-model="keyword" type="text" class="input kw-input" placeholder="輸入活動名稱或單位關鍵字即時搜尋..." />
    </div>

    <div v-if="keyword.trim()" class="qs-results">
      <div class="res-head">活動搜尋結果（{{ matchedBookings.length }} 筆）</div>
      <div v-if="matchedBookings.length === 0" class="empty-msg">查無符合「{{ keyword }}」的活動</div>
      <div v-for="bk in matchedBookings" :key="bk.bookingId" class="hit-item">
        <span>{{ bk.date }}</span>
        <span>{{ pad2(bk.startHour) }}:00-{{ pad2(bk.endHour) }}:00</span>
        <strong>{{ bk.title }}</strong>
        <span class="muted">{{ roomName(bk.roomId) }} · {{ bk.unit }}</span>
      </div>
    </div>

    <div v-else class="qs-results">
      <div class="res-head">空檔查詢結果（{{ startDate }} ～ {{ endDate }}）</div>
      <div v-for="day in availableResults" :key="day.date" class="day-row">
        <div class="day-col">{{ day.date.slice(5) }}</div>
        <div class="rooms-col">
          <button
            v-for="item in day.freeRooms"
            :key="item.roomId"
            class="btn sm"
            @click="$emit('select-slot', { roomId: item.roomId, date: day.date, startHour: rangeHours.start, endHour: rangeHours.end, subRooms: [] })"
          >
            {{ item.name }}（可申請）
          </button>
          <span v-if="day.freeRooms.length === 0" class="muted">無完全空檔</span>
        </div>
      </div>
    </div>
  </section>
</template>

<script setup>
import { computed, ref } from 'vue'
import { addDaysLocal, getTodayStr } from '../utils/date'

const props = defineProps({
  rooms: { type: Array, required: true },
  bookings: { type: Array, required: true }
})

defineEmits(['select-slot'])

const todayStr = getTodayStr()
const startDate = ref(addDaysLocal(todayStr, 3))
const endDate = ref(addDaysLocal(todayStr, 7))
const periodPreset = ref('morning')
const keyword = ref('')

const rangeHours = computed(() => {
  const map = {
    morning: { start: 8, end: 12 },
    afternoon: { start: 13, end: 17 },
    evening: { start: 17, end: 21 },
    allday: { start: 7, end: 24 }
  }
  return map[periodPreset.value]
})

const matchedBookings = computed(() => {
  const kw = keyword.value.trim().toLowerCase()
  if (!kw) return []
  return props.bookings.filter((b) =>
    b.title.toLowerCase().includes(kw) || b.unit.toLowerCase().includes(kw)
  )
})

const availableResults = computed(() => {
  const res = []
  const openRooms = props.rooms.filter((r) => r.allowOnline)

  for (let idx = 0; idx < 14; idx++) {
    const ds = addDaysLocal(startDate.value, idx)
    if (ds > endDate.value) break
    const freeRooms = openRooms.filter((r) => {
      const hasConflict = props.bookings.some((b) =>
        b.roomId === r.roomId &&
        b.date === ds &&
        b.startHour < rangeHours.value.end &&
        b.endHour > rangeHours.value.start
      )
      return !hasConflict
    })
    res.push({ date: ds, freeRooms })
  }
  return res
})

function roomName(roomId) {
  return props.rooms.find((r) => r.roomId === roomId)?.name || roomId
}

function pad2(n) {
  return String(n).padStart(2, '0')
}
</script>

<style scoped>
.qs-panel {
  margin-bottom: 16px;
}
.qs-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin-bottom: 10px;
}
.qs-label {
  font-size: 13px;
  font-weight: 700;
  color: var(--accent);
}
.sm-w {
  width: auto;
}
.kw-input {
  flex: 1;
  min-width: 220px;
}
.qs-results {
  border-top: 1px solid var(--line);
  padding-top: 12px;
  margin-top: 8px;
}
.res-head {
  font-size: 13px;
  font-weight: 700;
  color: var(--ink-soft);
  margin-bottom: 8px;
}
.day-row {
  display: flex;
  gap: 12px;
  padding: 8px 0;
  border-bottom: 1px dashed var(--line);
  align-items: center;
}
.day-col {
  width: 64px;
  font-weight: 700;
  color: var(--accent);
}
.rooms-col {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.hit-item {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  padding: 6px 0;
  border-bottom: 1px dashed var(--line);
  font-size: 13.5px;
}
.muted, .empty-msg {
  color: var(--ink-soft);
  font-size: 13px;
}
</style>
