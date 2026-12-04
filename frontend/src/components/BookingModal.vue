<template>
  <div class="modal-backdrop" @click.self="onBackdropClick">
    <LoadingSpinner v-if="submitting" modal text="正在送出預約申請，請稍候..." />
    <div class="modal-panel">
      <div class="modal-head">
        <h2>線上空間借用申請</h2>
        <button class="btn secondary sm" :disabled="submitting" @click="$emit('close')">✕</button>
      </div>

      <div v-if="doneResult" class="done-box">
        <div class="badge ok">✅ 預約申請已成功送出（待審核）</div>
        <div class="apply-id">{{ doneResult.applyId }}</div>
        <p>申請單已送出並進入審核，表單資料已自動清除。您可至「進度查詢」輸入信箱查看所有預借教室狀態。</p>
        <div v-if="doneResult.keyRequired" class="key-alert">
          ⚠ 非上班時段提醒：本時段需提前向承辦單位領取鑰匙。
        </div>
        <button class="btn" style="margin-top: 14px" @click="$emit('close')">我已記下編號，完成關閉</button>
      </div>

      <form v-else @submit.prevent="submit">
        <div class="form-grid">
          <div class="fld">
            <label>空間 *</label>
            <select v-model="form.roomId" class="select" required>
              <option v-for="r in onlineRooms" :key="r.roomId" :value="r.roomId">{{ r.name }}</option>
            </select>
          </div>
          <div class="fld">
            <label>借用日期 * <span class="lead-hint">(最早可申請 {{ earliestDate }})</span></label>
            <input v-model="form.date" type="date" class="input" :min="earliestDate" required />
          </div>
        </div>

        <div v-if="isTooSoon" class="err-box">
          線上申請須於借用日前至少 {{ minLeadWorkdays }} 個上班日提出（最早可申請日為 {{ earliestDate }}）。
        </div>

        <!-- 快捷時段預設 -->
        <div class="preset-row">
          <span class="preset-lab">快捷時段：</span>
          <button type="button" class="btn secondary sm" @click="applyPreset(8, 12)">上午 08-12</button>
          <button type="button" class="btn secondary sm" @click="applyPreset(13, 17)">下午 13-17</button>
          <button type="button" class="btn secondary sm" @click="applyPreset(17, 21)">晚上 17-21</button>
        </div>

        <div class="form-grid">
          <div class="fld">
            <label>開始時間 *</label>
            <select v-model.number="form.startHour" class="select">
              <option v-for="h in startHours" :key="h" :value="h">{{ pad2(h) }}:00</option>
            </select>
          </div>
          <div class="fld">
            <label>結束時間 *</label>
            <select v-model.number="form.endHour" class="select">
              <option v-for="h in endHours" :key="h" :value="h">{{ pad2(h) }}:00</option>
            </select>
          </div>
        </div>

        <!-- OSCE 子空間多選 + 衝突即時標示 -->
        <div v-if="selectedRoom?.hasSubRooms" class="subroom-box">
          <div class="sub-head">
            <span class="sub-label">選擇子空間（可複選）：</span>
            <div class="sub-actions">
              <button type="button" class="btn secondary sm" @click="selectAllAvailableSubs">全選可用</button>
              <button type="button" class="btn secondary sm" @click="form.subRooms = []">清空</button>
            </div>
          </div>
          <div class="sub-grid">
            <button
              v-for="sub in parsedSubRooms"
              :key="sub.id"
              type="button"
              class="chip"
              :class="{ active: form.subRooms.includes(sub.id) }"
              :disabled="!sub.open || isSubOccupied(sub.id)"
              @click="toggleSub(sub.id)"
            >
              {{ sub.label || ('OSCE ' + pad2(sub.id)) }}
              <template v-if="!sub.open"> (關)</template>
              <template v-else-if="isSubOccupied(sub.id)"> (已借)</template>
            </button>
          </div>
        </div>

        <div v-if="hasRoomConflict" class="err-box">
          此時段與既有預約衝突，請調整時間或空間。
        </div>

        <div v-if="showKeyAlert" class="key-alert">
          ⚠ 非上班時段鑰匙提醒：您選擇的日期或時段（假日、07:00 起或 17:00 後結束）需提前申請領取鑰匙。
        </div>

        <div class="fld" style="margin-bottom: 10px">
          <label>內部人員信箱 * <span class="lead-hint">(姓名與員編將依信箱自動由系統帶入)</span></label>
          <div class="email-lookup-row">
            <input v-model="form.email" type="email" class="input" required placeholder="例：e1001@example.com" />
            <button
              type="button"
              class="btn secondary sm"
              :disabled="lookingUp || !form.email.trim()"
              @click="lookupProfile"
            >
              {{ lookingUp ? '查詢中...' : '帶入上次單位與分機' }}
            </button>
          </div>
          <div v-if="staffInfo" class="staff-verified">
            ✓ 內部人員：<strong>{{ staffInfo.name }}</strong>（{{ staffInfo.empId }}）
            <span v-if="lookupMsg">· {{ lookupMsg }}</span>
          </div>
        </div>

        <div class="form-grid">
          <div class="fld">
            <label>活動名稱 *</label>
            <input v-model="form.title" type="text" class="input" required placeholder="例：臨床技能教學會議" />
          </div>
          <div class="fld">
            <label>申請單位 *</label>
            <input v-model="form.unit" type="text" class="input" required placeholder="例：某教學單位" />
          </div>
          <div class="fld">
            <label>聯絡電話 / 分機 *</label>
            <input v-model="form.phone" type="text" class="input" required placeholder="例：2101 或 0912-345678" />
          </div>
        </div>

        <div class="fld">
          <label>備註</label>
          <textarea v-model="form.note" class="textarea" rows="2"></textarea>
        </div>

        <div v-if="errorMsg" class="err-box">{{ errorMsg }}</div>

        <div class="modal-actions">
          <button type="button" class="btn secondary" :disabled="submitting" @click="$emit('close')">取消</button>
          <button type="submit" class="btn" :disabled="submitting || isTooSoon || hasRoomConflict">
            {{ submitting ? '送出中...' : '送出申請' }}
          </button>
        </div>
      </form>
    </div>
  </div>
</template>

<script setup>
import { computed, reactive, ref, watch } from 'vue'
import { gasPost } from '../services/api'
import { addDaysLocal, getTodayStr } from '../utils/date'
import LoadingSpinner from './LoadingSpinner.vue'

const props = defineProps({
  rooms: { type: Array, required: true },
  bookings: { type: Array, default: () => [] },
  holidays: { type: Array, default: () => [] },
  minLeadWorkdays: { type: Number, default: 3 },
  initialSlot: { type: Object, default: () => ({}) }
})

const emit = defineEmits(['close', 'submitted'])

const onlineRooms = computed(() => props.rooms.filter((r) => r.allowOnline))
const startHours = Array.from({ length: 17 }, (_, i) => i + 7)
const endHours = computed(() => Array.from({ length: 24 - form.startHour }, (_, i) => form.startHour + i + 1))

const holMap = computed(() => {
  const m = {}
  props.holidays.forEach((h) => { m[String(h.date).slice(0, 10)] = h.isHoliday === true || String(h.isHoliday).toUpperCase() === 'TRUE' })
  return m
})

const earliestDate = computed(() => {
  let cursor = getTodayStr()
  let workdays = 0
  while (workdays < props.minLeadWorkdays) {
    cursor = addDaysLocal(cursor, 1)
    const day = new Date(cursor + 'T00:00:00').getDay()
    const isHol = Object.prototype.hasOwnProperty.call(holMap.value, cursor) ? holMap.value[cursor] : (day === 0 || day === 6)
    if (!isHol) workdays++
  }
  return addDaysLocal(cursor, 1)
})

const form = reactive({
  roomId: props.initialSlot.roomId || onlineRooms.value[0]?.roomId || '',
  date: props.initialSlot.date && props.initialSlot.date >= earliestDate.value ? props.initialSlot.date : earliestDate.value,
  startHour: props.initialSlot.startHour || 9,
  endHour: props.initialSlot.endHour || 11,
  subRooms: [...(props.initialSlot.subRooms || [])],
  title: '',
  unit: '',
  email: '',
  phone: '',
  note: ''
})

const lookingUp = ref(false)
const staffInfo = ref(null)
const lookupMsg = ref('')

watch(() => form.startHour, (sh) => {
  if (form.endHour <= sh) form.endHour = Math.min(24, sh + 1)
})

const submitting = ref(false)
const errorMsg = ref('')
const doneResult = ref(null)

const selectedRoom = computed(() => props.rooms.find((r) => r.roomId === form.roomId))
const parsedSubRooms = computed(() => {
  try { return JSON.parse(selectedRoom.value?.subRoomsJson || '[]') } catch { return [] }
})

const isTooSoon = computed(() => Boolean(form.date && form.date < earliestDate.value))

const showKeyAlert = computed(() => {
  if (!form.date) return false
  const day = new Date(form.date + 'T00:00:00').getDay()
  return day === 0 || day === 6 || Boolean(holMap.value[form.date]) || form.startHour === 7 || form.endHour > 17
})

const occupiedSubIds = computed(() => {
  if (!selectedRoom.value?.hasSubRooms) return new Set()
  const ids = new Set()
  props.bookings.forEach((b) => {
    if (b.roomId === form.roomId && b.date === form.date && b.startHour < form.endHour && b.endHour > form.startHour) {
      (b.subRooms || []).forEach((id) => ids.add(id))
    }
  })
  return ids
})

const hasRoomConflict = computed(() => {
  if (!form.roomId || !form.date || selectedRoom.value?.hasSubRooms) return false
  return props.bookings.some((b) =>
    b.roomId === form.roomId &&
    b.date === form.date &&
    b.startHour < form.endHour &&
    b.endHour > form.startHour
  )
})

function isSubOccupied(id) {
  return occupiedSubIds.value.has(id)
}

function selectAllAvailableSubs() {
  form.subRooms = parsedSubRooms.value
    .filter((s) => s.open && !isSubOccupied(s.id))
    .map((s) => s.id)
}

function applyPreset(start, end) {
  form.startHour = start
  form.endHour = end
}

function onBackdropClick() {
  if (submitting.value || doneResult.value) return
  emit('close')
}

function pad2(n) {
  return String(n).padStart(2, '0')
}

function toggleSub(id) {
  const idx = form.subRooms.indexOf(id)
  if (idx === -1) form.subRooms.push(id)
  else form.subRooms.splice(idx, 1)
}

async function lookupProfile() {
  errorMsg.value = ''
  lookupMsg.value = ''
  staffInfo.value = null
  const targetEmail = form.email.trim()
  if (!targetEmail) return

  lookingUp.value = true
  try {
    const res = await gasPost('lookupStaffProfile', { email: targetEmail })
    staffInfo.value = res
    if (res.lastUnit) form.unit = res.lastUnit
    if (res.lastPhone) form.phone = res.lastPhone
    lookupMsg.value = (res.lastUnit || res.lastPhone)
      ? '已帶入上次填寫的單位與分機'
      : '尚無歷史預約紀錄，請填寫單位與分機'
  } catch (err) {
    errorMsg.value = err.message || '查無此內部人員信箱'
  } finally {
    lookingUp.value = false
  }
}

function resetForm() {
  form.title = ''
  form.unit = ''
  form.email = ''
  form.phone = ''
  form.note = ''
  form.subRooms = []
  staffInfo.value = null
  lookupMsg.value = ''
  localStorage.removeItem('ss_apply_profile')
}

async function submit() {
  errorMsg.value = ''
  if (selectedRoom.value?.hasSubRooms && form.subRooms.length === 0) {
    errorMsg.value = '請至少選擇一間開放且尚未被借用的子空間。'
    return
  }
  submitting.value = true
  try {
    const res = await gasPost('submitApply', { ...form })
    doneResult.value = res
    resetForm()
    emit('submitted')
  } catch (err) {
    errorMsg.value = err.message || '送出失敗'
  } finally {
    submitting.value = false
  }
}
</script>

<style scoped>
.modal-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 14px;
}
.modal-head h2 {
  margin: 0;
  font-size: 20px;
  color: var(--accent);
}
.lead-hint {
  font-weight: 400;
  font-size: 12px;
  color: var(--accent);
}
.email-lookup-row {
  display: flex;
  gap: 8px;
  align-items: center;
}
.email-lookup-row .input {
  flex: 1;
}
.email-lookup-row .btn {
  white-space: nowrap;
}
.staff-verified {
  margin-top: 6px;
  font-size: 12.5px;
  color: var(--ok);
}
.preset-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  margin-bottom: 10px;
}
.preset-lab {
  font-size: 13px;
  color: var(--ink-soft);
  font-weight: 700;
}
.form-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
}
.fld {
  margin-bottom: 12px;
}
.fld label {
  display: block;
  font-size: 13px;
  font-weight: 700;
  margin-bottom: 4px;
  color: var(--ink-soft);
}
.subroom-box {
  border: 1px dashed var(--line);
  border-radius: 8px;
  padding: 10px;
  margin-bottom: 12px;
}
.sub-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 8px;
}
.sub-label {
  font-size: 13px;
  font-weight: 700;
}
.sub-actions {
  display: flex;
  gap: 6px;
}
.sub-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.key-alert {
  background: rgba(255, 204, 113, 0.14);
  border: 1px solid var(--accent);
  color: var(--accent);
  border-radius: 8px;
  padding: 9px 12px;
  font-size: 13px;
  font-weight: 600;
  margin-bottom: 12px;
}
.err-box {
  background: rgba(255, 123, 114, 0.14);
  border: 1px solid var(--danger);
  color: var(--danger);
  border-radius: 8px;
  padding: 9px 12px;
  font-size: 13px;
  margin-bottom: 12px;
}
.modal-actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}
.done-box {
  text-align: center;
  padding: 12px 0;
}
.apply-id {
  font-size: 24px;
  font-weight: 800;
  color: var(--accent);
  margin: 10px 0;
}
@media (max-width: 600px) {
  .form-grid {
    grid-template-columns: 1fr;
  }
}
</style>
