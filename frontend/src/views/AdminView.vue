<template>
  <div>
    <LoadingSpinner v-if="loading" modal :text="loadingText" />

    <!-- 未登入畫面 -->
    <section v-if="!user" class="card login-box">
      <h2>{{ t('admin.loginTitle') }}</h2>
      <form class="form-col" @submit.prevent="login">
        <label>{{ t('admin.empId') }}</label>
        <input v-model="empId" type="text" class="input" required placeholder="admin01" />
        <label>{{ t('admin.password') }}</label>
        <input v-model="password" type="password" class="input" required placeholder="Admin1234!" />
        <div v-if="authError" class="err-text">{{ authError }}</div>
        <button class="btn" type="submit" :disabled="loading">{{ t('admin.loginBtn') }}</button>
      </form>
    </section>

    <!-- 已登入控制台 -->
    <section v-else class="card">
      <div class="admin-head">
        <div>
          <strong>{{ user.name }}</strong>（{{ user.role }}）
        </div>
        <div class="admin-tabs">
          <button class="btn sm" :class="tab === 'pending' ? '' : 'secondary'" @click="loadPending">{{ t('admin.pendingTab') }}</button>
          <button class="btn sm" :class="tab === 'schedule' ? '' : 'secondary'" @click="loadSchedule">{{ t('admin.scheduleTab') }}</button>
          <button class="btn sm" :class="tab === 'import' ? '' : 'secondary'" @click="tab = 'import'">{{ t('admin.importTab') }}</button>
          <button class="btn sm" :class="tab === 'closed' ? '' : 'secondary'" @click="loadClosed">{{ t('admin.closedTab') }}</button>
          <button class="btn sm" :class="tab === 'stats' ? '' : 'secondary'" @click="loadStats">{{ t('admin.statsTab') }}</button>
          <button class="btn sm" :class="tab === 'settings' ? '' : 'secondary'" @click="loadSettings">{{ t('admin.settingsTab') }}</button>
          <button class="btn sm ghost" @click="syncCalendar">{{ t('admin.syncCal') }}</button>
          <button class="btn sm danger" @click="logout">{{ t('admin.logout') }}</button>
        </div>
      </div>

      <div v-if="msg" class="badge ok" style="margin-bottom: 12px">{{ msg }}</div>
      <div v-if="errMsg" class="badge danger" style="margin-bottom: 12px">{{ errMsg }}</div>

      <!-- 1. 待審核案件 -->
      <div v-if="tab === 'pending'">
        <div v-if="expiredPendingCount > 0" class="expired-toolbar">
          <span class="muted">{{ t('admin.expiredCountText', { count: expiredPendingCount }) }}</span>
          <button class="btn danger sm" :disabled="loading" @click="rejectAllExpired">
            {{ t('admin.rejectAllExpired', { count: expiredPendingCount }) }}
          </button>
        </div>
        <div v-if="pendingList.length === 0" class="muted">{{ t('admin.noPending') }}</div>
        <div v-for="item in pendingList" :key="item.applyId" class="pending-row" :class="{ 'expired-row': isPendingExpired(item) }">
          <div>
            <strong>{{ item.applyId }}</strong>
            <span v-if="isPendingExpired(item)" class="badge danger" style="margin-left: 6px">{{ t('admin.expiredBadge') }}</span>
            · {{ item.title }}（{{ item.unit }}）
            <div class="muted">{{ item.date }} {{ item.startHour }}:00-{{ item.endHour }}:00 · {{ t('admin.spacePrefix') }}{{ item.roomId }}</div>
          </div>
          <div class="row-actions">
            <button class="btn sm" @click="approve(item.applyId)">{{ t('admin.approve') }}</button>
            <button class="btn sm danger" @click="reject(item.applyId)">{{ t('admin.reject') }}</button>
          </div>
        </div>
      </div>

      <!-- 2. 排程管理（管理員直接登記與維護） -->
      <div v-if="tab === 'schedule'">
        <form class="schedule-form-card" @submit.prevent="createDirectBooking">
          <div class="inline-form" style="margin-bottom: 10px; padding: 0; border: none; background: transparent">
            <select v-model="newBk.roomId" class="select sm-w" required>
              <option v-for="r in roomsList" :key="r.roomId" :value="r.roomId">{{ r.name }}</option>
            </select>
            <input v-model="newBk.date" type="date" class="input sm-w" required />
            <select v-model="newBk.startHour" class="select sm-w" aria-label="開始時間">
              <option :value="null" disabled>開始時間</option>
              <option v-for="h in HOURS" :key="h" :value="h" :disabled="!getHourStatus(h).clickable">{{ pad2(h) }}:00</option>
            </select>
            <span>～</span>
            <select v-model="newBk.endHour" class="select sm-w" aria-label="結束時間" :disabled="!Number.isInteger(newBk.startHour)">
              <option :value="null" disabled>結束時間</option>
              <option v-for="h in endHoursOptions" :key="h" :value="h" :disabled="isEndHourDisabled(h)">{{ pad2(h) }}:00</option>
            </select>
            <input v-model="newBk.title" type="text" class="input md-w" placeholder="活動名稱" required />
            <input v-model="newBk.unit" type="text" class="input sm-w" placeholder="單位" required />
            <input v-model="newBk.borrowerName" type="text" class="input sm-w" placeholder="借用人" required />
            <button class="btn sm" type="submit" :disabled="!canSubmitDirectBooking">＋ 直接登記</button>
          </div>

          <!-- 當日空間即時狀態條（07:00-23:00） -->
          <div class="strip-wrap">
            <div class="strip-meta">
              <span class="muted">
                <strong>{{ selectedScheduleRoom?.name || newBk.roomId }}</strong> · {{ newBk.date }} 即時狀態條（點選空白格設定起訖時間）
              </span>
              <span class="strip-legend">
                <span><i class="lg lg-free"></i> 可約</span>
                <span><i class="lg lg-approved"></i> 已借</span>
                <span><i class="lg lg-pending"></i> 審核中</span>
                <span><i class="lg lg-closed"></i> 休館</span>
              </span>
            </div>
            <div class="admin-hour-strip">
              <button
                v-for="h in HOURS"
                :key="h"
                type="button"
                class="ah-cell"
                :class="[
                  'st-' + getHourStatus(h).type,
                  { 'is-picked': hasScheduleTimePicked && h >= newBk.startHour && h < newBk.endHour }
                ]"
                :disabled="!getHourStatus(h).clickable"
                :title="getHourStatus(h).title || ''"
                @click="onAdminHourClick(h)"
              >
                <span class="ah-hour">{{ pad2(h) }}</span>
                <span class="ah-lbl">{{ getHourStatus(h).label }}</span>
              </button>
            </div>
            <div v-if="hasScheduleSlotConflict" class="muted" style="color: var(--danger); margin-top: 6px; font-weight: 700">
              所選時段包含已借出、審核中或休館時段，請重新點選可用時段。
            </div>
          </div>

          <!-- 子空間多選列 -->
          <div v-if="selectedScheduleRoom?.hasSubRooms" class="subroom-box">
            <div class="sub-head">
              <span class="muted"><strong>選擇子空間（可複選）：</strong></span>
              <div class="row-actions">
                <button type="button" class="btn secondary sm" @click="selectAllAvailableScheduleSubs">全選可用</button>
                <button type="button" class="btn secondary sm" @click="newBk.subRooms = []">清空</button>
              </div>
            </div>
            <div class="sub-grid">
              <button
                v-for="sub in parsedScheduleSubRooms"
                :key="sub.id"
                type="button"
                class="chip"
                :class="{ active: newBk.subRooms.includes(sub.id) }"
                :disabled="occupiedScheduleSubIds.has(sub.id)"
                @click="toggleScheduleSub(sub.id)"
              >
                {{ sub.label || ('分組室 ' + pad2(sub.id)) }}
                <template v-if="occupiedScheduleSubIds.has(sub.id)">（已借出）</template>
              </button>
            </div>
          </div>
        </form>

        <div class="filter-row">
          <label class="muted">篩選日期：</label>
          <input v-model="scheduleDateFilter" type="date" class="input sm-w" />
          <button class="btn secondary sm" @click="scheduleDateFilter = ''">顯示全部</button>
        </div>

        <div v-for="bk in filteredBookings" :key="bk.bookingId" class="pending-row">
          <div>
            <strong>{{ bk.date }} {{ bk.startHour }}:00-{{ bk.endHour }}:00</strong> · {{ bk.title }}
            <div class="muted">{{ bk.roomId }} · {{ bk.unit }} · {{ bk.borrowerName }}</div>
          </div>
          <div class="row-actions">
            <button class="btn sm secondary" @click="toggleUnused(bk)">
              {{ bk.isUnused ? '取消 No-show' : '標記未使用' }}
            </button>
            <button class="btn sm danger" @click="removeBooking(bk.bookingId)">刪除</button>
          </div>
        </div>
      </div>

      <!-- 3. 批次匯入 (CSV) -->
      <div v-if="tab === 'import'">
        <p class="muted">格式：<code>roomId,date,startHour,endHour,title,unit,borrowerName,subRooms</code>（每行一筆）</p>
        <textarea v-model="csvText" class="textarea" rows="5" placeholder="R01,2026-12-28,9,12,年終教學檢討會,某教學單位,王小明,"></textarea>
        <div class="row-actions" style="margin-top: 10px">
          <button class="btn secondary sm" @click="checkImport">衝突預檢</button>
          <button class="btn sm" :disabled="importRows.length === 0" @click="commitImport">確認批次寫入</button>
        </div>
        <div v-if="importChecks.length > 0" class="import-preview">
          <div v-for="c in importChecks" :key="c.index" class="pending-row">
            <span>第 {{ c.index + 1 }} 筆：{{ importRows[c.index]?.title }} ({{ importRows[c.index]?.date }})</span>
            <span class="badge" :class="c.ok ? 'ok' : 'danger'">{{ c.ok ? '可匯入' : c.message }}</span>
          </div>
        </div>
      </div>

      <!-- 4. 休館維護 -->
      <div v-if="tab === 'closed'">
        <form class="inline-form" @submit.prevent="addClosed">
          <select v-model="newClosed.roomId" class="select sm-w">
            <option value="*">全館 (*)</option>
            <option v-for="r in roomsList" :key="r.roomId" :value="r.roomId">{{ r.name }}</option>
          </select>
          <input v-model="newClosed.startDate" type="date" class="input sm-w" required />
          <input v-model="newClosed.endDate" type="date" class="input sm-w" required />
          <input v-model.number="newClosed.startHour" type="number" min="7" max="23" class="input xs-w" required />
          <input v-model.number="newClosed.endHour" type="number" min="8" max="24" class="input xs-w" required />
          <input v-model="newClosed.reason" type="text" class="input md-w" placeholder="維護／休館原因" required />
          <button class="btn sm" type="submit">新增休館</button>
        </form>
        <div v-for="c in closedList" :key="c.closedId" class="pending-row">
          <div>
            <strong>{{ c.roomId }}</strong> · {{ String(c.startDate).slice(0, 10) }} ～ {{ String(c.endDate).slice(0, 10) }} ({{ c.startHour }}:00-{{ c.endHour }}:00)
            <div class="muted">{{ c.reason }}</div>
          </div>
        </div>
      </div>

      <!-- 5. 使用率統計 -->
      <div v-if="tab === 'stats'">
        <div class="row-actions" style="margin-bottom: 10px">
          <button class="btn secondary sm" @click="exportStatsCsv">⬇ 匯出統計 CSV</button>
        </div>
        <div v-for="s in statsList" :key="s.roomId" class="pending-row">
          <strong>{{ s.roomId }}</strong>
          <span>場次：{{ s.count }} ｜ 總時數：{{ s.totalHours }} 小時 ｜ 未使用：{{ s.unusedCount }}</span>
        </div>
      </div>

      <!-- 6. 系統規則設定 -->
      <div v-if="tab === 'settings'">
        <form class="form-col" style="max-width: 520px" @submit.prevent="saveSystemSettings">
          <div class="fld">
            <label>{{ t('admin.leadDaysLabel') }}</label>
            <input
              v-model.number="settingsForm.minLeadWorkdays"
              type="number"
              min="0"
              max="30"
              class="input"
              required
            />
            <div class="muted" style="margin-top: 4px">
              {{ t('admin.leadDaysHint') }}
            </div>
          </div>

          <div class="fld">
            <label>{{ t('admin.contactExtLabel') }}</label>
            <input
              v-model="settingsForm.contactExt"
              type="text"
              class="input"
              :placeholder="t('admin.contactExtPlaceholder')"
            />
            <div class="muted" style="margin-top: 4px">
              {{ t('admin.contactExtHint') }}
            </div>
          </div>

          <div>
            <button class="btn" type="submit" :disabled="loading">{{ t('admin.saveSettings') }}</button>
          </div>
        </form>
      </div>
    </section>
  </div>
</template>

<script setup>
import { computed, onMounted, onUnmounted, reactive, ref, watch } from 'vue'
import { gasGet, gasPost } from '../services/api'
import { getTodayStr } from '../utils/date'
import LoadingSpinner from '../components/LoadingSpinner.vue'
import { useI18n } from '../composables/useI18n'
import { usePublicData } from '../composables/usePublicData'

const { t } = useI18n()
const { publicData, loadData } = usePublicData()
const loading = ref(false)
const loadingText = ref('')

const token = ref(localStorage.getItem('ss_token') || '')
const user = ref((() => {
  try { return JSON.parse(localStorage.getItem('ss_user') || 'null') } catch { return null }
})())

const empId = ref('')
const password = ref('')
const authError = ref('')
const tab = ref('pending')
const pendingList = ref([])
const statsList = ref([])
const HOURS = Array.from({ length: 17 }, (_, i) => i + 7)
const roomsList = ref([])
const bookingsList = ref([])
const closedList = ref([])
const scheduleDateFilter = ref(getTodayStr())
const msg = ref('')
const errMsg = ref('')
const stripAnchorHour = ref(null)

const newBk = reactive({
  roomId: 'R01',
  date: getTodayStr(),
  startHour: null,
  endHour: null,
  subRooms: [],
  title: '',
  unit: '',
  borrowerName: ''
})

const endHoursOptions = computed(() => {
  if (!Number.isInteger(newBk.startHour)) return []
  return Array.from({ length: 24 - newBk.startHour }, (_, i) => newBk.startHour + i + 1)
})

const hasScheduleTimePicked = computed(() =>
  Number.isInteger(newBk.startHour) &&
  Number.isInteger(newBk.endHour) &&
  newBk.endHour > newBk.startHour
)

const hasScheduleSlotConflict = computed(() => {
  if (!hasScheduleTimePicked.value) return false
  for (let h = newBk.startHour; h < newBk.endHour; h++) {
    if (!getHourStatus(h).clickable) return true
  }
  return false
})

const canSubmitDirectBooking = computed(() => {
  if (loading.value || !hasScheduleTimePicked.value || hasScheduleSlotConflict.value) return false
  if (
    selectedScheduleRoom.value?.hasSubRooms &&
    parsedScheduleSubRooms.value.length > 0 &&
    occupiedScheduleSubIds.value.size >= parsedScheduleSubRooms.value.length
  ) {
    return false
  }
  return true
})

const selectedScheduleRoom = computed(() =>
  roomsList.value.find((r) => r.roomId === newBk.roomId) || null
)

const parsedScheduleSubRooms = computed(() => {
  try {
    return JSON.parse(selectedScheduleRoom.value?.subRoomsJson || '[]').filter((s) => s.open)
  } catch {
    return []
  }
})

const occupiedScheduleSubIds = computed(() => {
  const ids = new Set()
  if (!selectedScheduleRoom.value?.hasSubRooms || !hasScheduleTimePicked.value) return ids
  bookingsList.value.forEach((b) => {
    if (
      b.roomId === newBk.roomId &&
      b.date === newBk.date &&
      b.status !== 'CANCELLED' &&
      b.status !== 'REJECTED' &&
      b.startHour < newBk.endHour &&
      b.endHour > newBk.startHour
    ) {
      ;(b.subRooms || []).forEach((id) => ids.add(id))
    }
  })
  return ids
})

watch(() => newBk.startHour, (sh) => {
  if (!Number.isInteger(sh)) {
    newBk.endHour = null
    return
  }
  if (!Number.isInteger(newBk.endHour) || newBk.endHour <= sh) {
    newBk.endHour = Math.min(24, sh + 1)
  }
})

watch(() => newBk.roomId, () => {
  newBk.startHour = null
  newBk.endHour = null
  newBk.subRooms = []
  stripAnchorHour.value = null
})

watch(() => newBk.date, () => {
  newBk.startHour = null
  newBk.endHour = null
  newBk.subRooms = []
  stripAnchorHour.value = null
})

watch(occupiedScheduleSubIds, (occ) => {
  if (newBk.subRooms.length > 0) {
    newBk.subRooms = newBk.subRooms.filter((id) => !occ.has(id))
  }
})

const csvText = ref('')
const importRows = ref([])
const importChecks = ref([])

const newClosed = reactive({
  roomId: '*',
  startDate: getTodayStr(),
  endDate: getTodayStr(),
  startHour: 7,
  endHour: 24,
  reason: ''
})

const settingsForm = reactive({
  minLeadWorkdays: Number(publicData.minLeadWorkdays ?? 0),
  contactExt: publicData.contactExt || ''
})

const filteredBookings = computed(() => {
  if (!scheduleDateFilter.value) return bookingsList.value.slice(0, 50)
  return bookingsList.value.filter((b) => b.date === scheduleDateFilter.value)
})

const expiredPendingCount = computed(() =>
  pendingList.value.filter(isPendingExpired).length
)

function clearAlerts() {
  msg.value = ''
  errMsg.value = ''
}

function isPendingExpired(item) {
  const ds = String(item.date || '').slice(0, 10)
  const today = getTodayStr()
  if (!ds) return false
  if (ds < today) return true
  if (ds === today) {
    const curHour = new Date().getHours()
    return Number(item.endHour) <= curHour
  }
  return false
}

async function runWithLoading(text, fn) {
  loadingText.value = text
  loading.value = true
  try {
    await fn()
  } finally {
    loading.value = false
    loadingText.value = ''
  }
}

function handleAuthExpired(e) {
  token.value = ''
  user.value = null
  errMsg.value = ''
  msg.value = ''
  authError.value = e?.detail?.message || '登入已逾時，請重新登入'
}

onMounted(() => {
  if (typeof window !== 'undefined') {
    window.addEventListener('ss-auth-expired', handleAuthExpired)
  }
  if (user.value && token.value) {
    loadPending()
  }
})

onUnmounted(() => {
  if (typeof window !== 'undefined') {
    window.removeEventListener('ss-auth-expired', handleAuthExpired)
  }
})

async function login() {
  authError.value = ''
  loadingText.value = t('admin.loggingIn')
  loading.value = true
  try {
    const res = await gasPost('login', { empId: empId.value, password: password.value })
    token.value = res.token
    user.value = res.user
    localStorage.setItem('ss_token', res.token)
    localStorage.setItem('ss_user', JSON.stringify(res.user))
    loadPending()
  } catch (err) {
    authError.value = err.message
  } finally {
    loading.value = false
  }
}

async function logout() {
  try { await gasPost('logout', {}, token.value) } catch {}
  token.value = ''
  user.value = null
  localStorage.removeItem('ss_token')
  localStorage.removeItem('ss_user')
}

async function loadPending() {
  clearAlerts()
  tab.value = 'pending'
  loading.value = true
  try {
    pendingList.value = await gasPost('listPendingApplies', {}, token.value)
  } catch (err) {
    errMsg.value = err.message
  } finally {
    loading.value = false
  }
}

async function approve(applyId) {
  clearAlerts()
  await runWithLoading('核准申請中...', async () => {
    try {
      await gasPost('approveApply', { applyId }, token.value)
      msg.value = `已核准 ${applyId}`
      await Promise.all([loadPending(), loadData({ silent: true, force: true })])
    } catch (err) {
      errMsg.value = err.message
    }
  })
}

async function reject(applyId) {
  const reason = prompt('請輸入駁回原因：', '時段衝突或不符合規定')
  if (!reason) return
  clearAlerts()
  await runWithLoading('駁回申請中...', async () => {
    try {
      await gasPost('rejectApply', { applyId, reason }, token.value)
      msg.value = `已駁回 ${applyId}`
      await Promise.all([loadPending(), loadData({ silent: true, force: true })])
    } catch (err) {
      errMsg.value = err.message
    }
  })
}

async function rejectAllExpired() {
  if (!confirm(`確定一次駁回所有 ${expiredPendingCount.value} 筆已過期的待審核申請嗎？`)) return
  clearAlerts()
  await runWithLoading('批次駁回過期申請中...', async () => {
    try {
      const res = await gasPost('rejectExpiredApplies', {}, token.value)
      msg.value = `已完成清理，共駁回 ${res.rejectedCount || 0} 筆過期申請`
      await Promise.all([loadPending(), loadData({ silent: true, force: true })])
    } catch (err) {
      errMsg.value = err.message
    }
  })
}

function pad2(n) {
  return String(n).padStart(2, '0')
}

function getClosedReasonAt(roomId, dateStr, hour) {
  const periods = closedList.value.length > 0 ? closedList.value : (publicData.closedPeriods || [])
  const hit = periods.find((c) =>
    (c.roomId === '*' || c.roomId === roomId) &&
    dateStr >= String(c.startDate).slice(0, 10) &&
    dateStr <= String(c.endDate).slice(0, 10) &&
    Number(c.startHour) <= hour &&
    Number(c.endHour) > hour
  )
  return hit ? (hit.reason || '休館維護') : ''
}

function getHourStatus(hour) {
  const closedReason = getClosedReasonAt(newBk.roomId, newBk.date, hour)
  if (closedReason) {
    return { type: 'closed', label: '休館', clickable: false, title: `休館維護：${closedReason}` }
  }

  const hits = bookingsList.value.filter(
    (b) =>
      b.roomId === newBk.roomId &&
      b.date === newBk.date &&
      b.status !== 'CANCELLED' &&
      b.status !== 'REJECTED' &&
      b.startHour <= hour &&
      b.endHour > hour
  )

  if (hits.length === 0) {
    return { type: 'free', label: '可約', clickable: true, title: `${pad2(hour)}:00-${pad2(hour + 1)}:00 可登記` }
  }

  if (selectedScheduleRoom.value?.hasSubRooms) {
    const openSubs = parsedScheduleSubRooms.value
    const occSet = new Set()
    let hasWholeRoom = false
    hits.forEach((b) => {
      if (!b.subRooms || b.subRooms.length === 0) hasWholeRoom = true
      else b.subRooms.forEach((id) => occSet.add(id))
    })
    const allBusy = hasWholeRoom || (openSubs.length > 0 && openSubs.every((s) => occSet.has(s.id)))
    if (!allBusy) {
      return { type: 'partial', label: '部分已借', clickable: true, title: '部分已借（可選剩餘子空間）' }
    }
  }

  const hasPending = hits.some((b) => b.status === 'PENDING')
  if (hasPending) {
    return { type: 'pending', label: '審核中', clickable: false, title: `${hits[0].title}（審核中，請至待審核分頁處理）` }
  }
  return { type: 'approved', label: hits[0].title.slice(0, 4), clickable: false, title: `${hits[0].title}（已核准）` }
}

function isEndHourDisabled(endH) {
  if (!Number.isInteger(newBk.startHour)) return true
  for (let h = newBk.startHour; h < endH; h++) {
    if (!getHourStatus(h).clickable) return true
  }
  return false
}

function onAdminHourClick(hour) {
  if (!getHourStatus(hour).clickable) return
  if (stripAnchorHour.value === null) {
    stripAnchorHour.value = hour
    newBk.startHour = hour
    newBk.endHour = hour + 1
    return
  }
  const s = Math.min(stripAnchorHour.value, hour)
  const e = Math.max(stripAnchorHour.value, hour) + 1
  for (let h = s; h < e; h++) {
    if (!getHourStatus(h).clickable) {
      stripAnchorHour.value = hour
      newBk.startHour = hour
      newBk.endHour = hour + 1
      return
    }
  }
  newBk.startHour = s
  newBk.endHour = e
  stripAnchorHour.value = null
}

function toggleScheduleSub(id) {
  const idx = newBk.subRooms.indexOf(id)
  if (idx === -1) newBk.subRooms.push(id)
  else newBk.subRooms.splice(idx, 1)
}

function selectAllAvailableScheduleSubs() {
  newBk.subRooms = parsedScheduleSubRooms.value
    .filter((s) => !occupiedScheduleSubIds.value.has(s.id))
    .map((s) => s.id)
}

async function loadSchedule() {
  clearAlerts()
  tab.value = 'schedule'
  await runWithLoading('載入排程資料中...', async () => {
    try {
      const pub = await gasGet('getPublicData')
      roomsList.value = pub.rooms || []
      bookingsList.value = pub.bookings || []
      closedList.value = pub.closedPeriods || []
    } catch (err) {
      errMsg.value = err.message
    }
  })
}

async function createDirectBooking() {
  clearAlerts()
  if (!hasScheduleTimePicked.value) {
    errMsg.value = '請先選擇借用時段。'
    return
  }
  if (hasScheduleSlotConflict.value) {
    errMsg.value = '所選時段包含已借出、審核中或休館時段，請重新選擇。'
    return
  }
  if (selectedScheduleRoom.value?.hasSubRooms && newBk.subRooms.length === 0) {
    errMsg.value = '請至少選擇一間開放且尚未被借用的子空間。'
    return
  }
  await runWithLoading('登記排程中...', async () => {
    try {
      await gasPost('saveBooking', { ...newBk }, token.value)
      msg.value = `已直接登記「${newBk.title}」`
      newBk.title = ''
      newBk.startHour = null
      newBk.endHour = null
      newBk.subRooms = []
      stripAnchorHour.value = null
      await Promise.all([loadSchedule(), loadData({ silent: true, force: true })])
    } catch (err) {
      errMsg.value = err.message
    }
  })
}

async function toggleUnused(bk) {
  clearAlerts()
  await runWithLoading('更新狀態中...', async () => {
    try {
      await gasPost('markUnused', { bookingId: bk.bookingId, isUnused: !bk.isUnused }, token.value)
      msg.value = '已更新使用狀態'
      await Promise.all([loadSchedule(), loadData({ silent: true, force: true })])
    } catch (err) {
      errMsg.value = err.message
    }
  })
}

async function removeBooking(bookingId) {
  if (!confirm('確定刪除此筆排程？')) return
  clearAlerts()
  await runWithLoading('刪除排程中...', async () => {
    try {
      await gasPost('deleteBooking', { bookingId }, token.value)
      msg.value = '已移至回收桶'
      await Promise.all([loadSchedule(), loadData({ silent: true, force: true })])
    } catch (err) {
      errMsg.value = err.message
    }
  })
}

function parseCsvRows() {
  return csvText.value
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
    .map((line) => {
      const [roomId, date, sh, eh, title, unit, borrowerName, subs] = line.split(',').map((s) => (s || '').trim())
      return {
        roomId,
        date,
        startHour: Number(sh),
        endHour: Number(eh),
        title,
        unit,
        borrowerName,
        subRooms: subs ? subs.split(';').map(Number).filter(Boolean) : []
      }
    })
}

async function checkImport() {
  clearAlerts()
  importRows.value = parseCsvRows()
  try {
    importChecks.value = await gasPost('checkImportConflicts', { rows: importRows.value }, token.value)
  } catch (err) {
    errMsg.value = err.message
  }
}

async function commitImport() {
  clearAlerts()
  try {
    const res = await gasPost('commitImport', { rows: importRows.value }, token.value)
    msg.value = `批次匯入完成，共寫入 ${res.createdCount} 筆`
    csvText.value = ''
    importRows.value = []
    importChecks.value = []
    await loadData({ silent: true, force: true })
  } catch (err) {
    errMsg.value = err.message
  }
}

async function loadClosed() {
  clearAlerts()
  tab.value = 'closed'
  try {
    const pub = await gasGet('getPublicData')
    roomsList.value = pub.rooms || []
    closedList.value = await gasPost('manageClosedPeriods', { op: 'list' }, token.value)
  } catch (err) {
    errMsg.value = err.message
  }
}

async function addClosed() {
  clearAlerts()
  try {
    await gasPost('manageClosedPeriods', { op: 'add', ...newClosed }, token.value)
    msg.value = '已新增休館／維護時段'
    newClosed.reason = ''
    await Promise.all([loadClosed(), loadData({ silent: true, force: true })])
  } catch (err) {
    errMsg.value = err.message
  }
}

async function loadStats() {
  clearAlerts()
  tab.value = 'stats'
  try {
    statsList.value = await gasPost('getUsageStats', {}, token.value)
  } catch (err) {
    errMsg.value = err.message
  }
}

function exportStatsCsv() {
  const header = 'roomId,count,totalHours,unusedCount\n'
  const body = statsList.value.map((s) => `${s.roomId},${s.count},${s.totalHours},${s.unusedCount}`).join('\n')
  const blob = new Blob(['\uFEFF' + header + body], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = 'spacesync_usage_stats.csv'
  a.click()
  URL.revokeObjectURL(url)
}

async function loadSettings() {
  clearAlerts()
  tab.value = 'settings'
  await runWithLoading('載入系統設定中...', async () => {
    try {
      await loadData({ silent: true, force: true })
      settingsForm.minLeadWorkdays = Number(publicData.minLeadWorkdays ?? 0)
      settingsForm.contactExt = publicData.contactExt || ''
    } catch (err) {
      errMsg.value = err.message
    }
  })
}

async function saveSystemSettings() {
  clearAlerts()
  await runWithLoading('儲存系統規則設定中...', async () => {
    try {
      await gasPost('updateSystemSettings', {
        minLeadWorkdays: Number(settingsForm.minLeadWorkdays),
        contactExt: settingsForm.contactExt.trim()
      }, token.value)
      await loadData({ silent: true, force: true })
      msg.value = '已更新系統規則設定'
    } catch (err) {
      errMsg.value = err.message
    }
  })
}

async function syncCalendar() {
  clearAlerts()
  try {
    const res = await gasPost('syncCalendar', {}, token.value)
    msg.value = `Google Calendar 同步完成，共更新 ${res.synced} 筆。`
  } catch (err) {
    errMsg.value = err.message
  }
}
</script>

<style scoped>
.login-box {
  max-width: 420px;
  margin: 24px auto;
}
.form-col {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.err-text {
  color: var(--danger);
  font-size: 13px;
}
.admin-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
  padding-bottom: 12px;
  border-bottom: 1px solid var(--line);
  margin-bottom: 14px;
}
.admin-tabs, .row-actions, .inline-form, .filter-row {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
}
.inline-form {
  padding: 12px;
  background: var(--bg);
  border: 1px solid var(--line);
  border-radius: 8px;
  margin-bottom: 12px;
}
.schedule-form-card {
  padding: 12px;
  background: var(--bg);
  border: 1px solid var(--line);
  border-radius: 10px;
  margin-bottom: 14px;
}
.strip-wrap {
  margin-bottom: 10px;
}
.strip-meta {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 6px;
}
.strip-legend {
  display: flex;
  gap: 10px;
  font-size: 12px;
  color: var(--ink-soft);
}
.lg {
  display: inline-block;
  width: 10px;
  height: 10px;
  border-radius: 2px;
  vertical-align: -1px;
  margin-right: 3px;
}
.lg-free { background: var(--surface); border: 1px solid var(--line); }
.lg-approved { background: var(--booked-bg); border: 1px solid var(--booked-line); }
.lg-pending { background: var(--pending-bg); border: 1px solid var(--pending-line); }
.lg-closed { background: var(--disabled-stripe); border: 1px solid var(--line); }
.admin-hour-strip {
  display: grid;
  grid-template-columns: repeat(17, minmax(0, 1fr));
  gap: 4px;
}
.ah-cell {
  border: 1px solid var(--line);
  border-radius: 6px;
  padding: 5px 2px;
  background: var(--surface);
  color: var(--ink);
  cursor: pointer;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
}
.ah-cell.st-free:hover,
.ah-cell.st-partial:hover {
  border-color: var(--accent);
}
.ah-cell.st-approved {
  background: var(--booked-bg);
  border-color: var(--booked-line);
  color: var(--booked-ink);
  cursor: not-allowed;
}
.ah-cell.st-pending {
  background: var(--pending-bg);
  border-color: var(--pending-line);
  color: var(--pending-ink);
  cursor: not-allowed;
}
.ah-cell.st-closed {
  background: repeating-linear-gradient(
    -45deg,
    var(--disabled-bg),
    var(--disabled-bg) 5px,
    var(--disabled-stripe) 5px,
    var(--disabled-stripe) 7px
  );
  color: var(--danger);
  cursor: not-allowed;
}
.ah-cell.st-partial {
  border-style: dashed;
  border-color: var(--booked-line);
}
.ah-cell.is-picked {
  outline: 2px solid var(--accent);
  background: rgba(255, 204, 113, 0.2);
}
.ah-hour {
  font-size: 11.5px;
  font-weight: 700;
}
.ah-lbl {
  font-size: 9.5px;
  white-space: nowrap;
  overflow: hidden;
  max-width: 100%;
}
.subroom-box {
  border: 1px dashed var(--line);
  border-radius: 8px;
  padding: 10px 12px;
  margin-top: 8px;
}
.sub-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 8px;
}
.sub-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
@media (max-width: 900px) {
  .admin-hour-strip {
    grid-template-columns: repeat(6, minmax(0, 1fr));
  }
}
.filter-row {
  margin-bottom: 10px;
}
.xs-w { width: 74px; }
.sm-w { width: auto; min-width: 120px; }
.md-w { flex: 1; min-width: 160px; }
.pending-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
  padding: 10px 0;
  border-bottom: 1px dashed var(--line);
}
.expired-row {
  border-left: 3px solid var(--danger);
  padding-left: 10px;
  background: rgba(255, 123, 114, 0.06);
}
.expired-toolbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
  padding: 10px 12px;
  margin-bottom: 10px;
  border: 1px solid var(--danger);
  border-radius: 8px;
  background: rgba(255, 123, 114, 0.08);
}
.import-preview {
  margin-top: 12px;
}
.muted {
  color: var(--ink-soft);
  font-size: 13px;
}
</style>
