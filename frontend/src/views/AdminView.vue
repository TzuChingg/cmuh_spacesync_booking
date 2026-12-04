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
          <button class="btn sm" :class="tab === 'pending' ? '' : 'secondary'" @click="loadPending">待審核案件</button>
          <button class="btn sm" :class="tab === 'schedule' ? '' : 'secondary'" @click="loadSchedule">排程管理</button>
          <button class="btn sm" :class="tab === 'import' ? '' : 'secondary'" @click="tab = 'import'">批次匯入</button>
          <button class="btn sm" :class="tab === 'closed' ? '' : 'secondary'" @click="loadClosed">休館維護</button>
          <button class="btn sm" :class="tab === 'stats' ? '' : 'secondary'" @click="loadStats">使用率統計</button>
          <button class="btn sm ghost" @click="syncCalendar">同步日曆</button>
          <button class="btn sm danger" @click="logout">登出</button>
        </div>
      </div>

      <div v-if="msg" class="badge ok" style="margin-bottom: 12px">{{ msg }}</div>
      <div v-if="errMsg" class="badge danger" style="margin-bottom: 12px">{{ errMsg }}</div>

      <!-- 1. 待審核案件 -->
      <div v-if="tab === 'pending'">
        <div v-if="pendingList.length === 0" class="muted">目前無待審核案件。</div>
        <div v-for="item in pendingList" :key="item.applyId" class="pending-row">
          <div>
            <strong>{{ item.applyId }}</strong> · {{ item.title }}（{{ item.unit }}）
            <div class="muted">{{ item.date }} {{ item.startHour }}:00-{{ item.endHour }}:00 · 空間 {{ item.roomId }}</div>
          </div>
          <div class="row-actions">
            <button class="btn sm" @click="approve(item.applyId)">核准</button>
            <button class="btn sm danger" @click="reject(item.applyId)">駁回</button>
          </div>
        </div>
      </div>

      <!-- 2. 排程管理（管理員直接登記與維護） -->
      <div v-if="tab === 'schedule'">
        <form class="inline-form" @submit.prevent="createDirectBooking">
          <select v-model="newBk.roomId" class="select sm-w" required>
            <option v-for="r in roomsList" :key="r.roomId" :value="r.roomId">{{ r.name }}</option>
          </select>
          <input v-model="newBk.date" type="date" class="input sm-w" required />
          <input v-model.number="newBk.startHour" type="number" min="7" max="23" class="input xs-w" placeholder="起" required />
          <input v-model.number="newBk.endHour" type="number" min="8" max="24" class="input xs-w" placeholder="訖" required />
          <input v-model="newBk.title" type="text" class="input md-w" placeholder="活動名稱" required />
          <input v-model="newBk.unit" type="text" class="input sm-w" placeholder="單位" required />
          <input v-model="newBk.borrowerName" type="text" class="input sm-w" placeholder="借用人" required />
          <button class="btn sm" type="submit">＋ 直接登記</button>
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
    </section>
  </div>
</template>

<script setup>
import { computed, reactive, ref } from 'vue'
import { gasGet, gasPost } from '../services/api'
import { getTodayStr } from '../utils/date'
import LoadingSpinner from '../components/LoadingSpinner.vue'
import { useI18n } from '../composables/useI18n'

const { t } = useI18n()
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
const roomsList = ref([])
const bookingsList = ref([])
const closedList = ref([])
const scheduleDateFilter = ref(getTodayStr())
const msg = ref('')
const errMsg = ref('')

const newBk = reactive({
  roomId: 'R01',
  date: getTodayStr(),
  startHour: 9,
  endHour: 11,
  title: '',
  unit: '',
  borrowerName: ''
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

const filteredBookings = computed(() => {
  if (!scheduleDateFilter.value) return bookingsList.value.slice(0, 50)
  return bookingsList.value.filter((b) => b.date === scheduleDateFilter.value)
})

function clearAlerts() {
  msg.value = ''
  errMsg.value = ''
}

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
  try {
    await gasPost('approveApply', { applyId }, token.value)
    msg.value = `已核准 ${applyId}`
    loadPending()
  } catch (err) {
    errMsg.value = err.message
  }
}

async function reject(applyId) {
  const reason = prompt('請輸入駁回原因：', '時段衝突或不符合規定')
  if (!reason) return
  clearAlerts()
  try {
    await gasPost('rejectApply', { applyId, reason }, token.value)
    msg.value = `已駁回 ${applyId}`
    loadPending()
  } catch (err) {
    errMsg.value = err.message
  }
}

async function loadSchedule() {
  clearAlerts()
  tab.value = 'schedule'
  try {
    const pub = await gasGet('getPublicData')
    roomsList.value = pub.rooms || []
    bookingsList.value = pub.bookings || []
  } catch (err) {
    errMsg.value = err.message
  }
}

async function createDirectBooking() {
  clearAlerts()
  try {
    await gasPost('saveBooking', { ...newBk }, token.value)
    msg.value = `已直接登記「${newBk.title}」`
    newBk.title = ''
    loadSchedule()
  } catch (err) {
    errMsg.value = err.message
  }
}

async function toggleUnused(bk) {
  clearAlerts()
  try {
    await gasPost('markUnused', { bookingId: bk.bookingId, isUnused: !bk.isUnused }, token.value)
    msg.value = '已更新使用狀態'
    loadSchedule()
  } catch (err) {
    errMsg.value = err.message
  }
}

async function removeBooking(bookingId) {
  if (!confirm('確定刪除此筆排程？')) return
  clearAlerts()
  try {
    await gasPost('deleteBooking', { bookingId }, token.value)
    msg.value = '已移至回收桶'
    loadSchedule()
  } catch (err) {
    errMsg.value = err.message
  }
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
    loadClosed()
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
.import-preview {
  margin-top: 12px;
}
.muted {
  color: var(--ink-soft);
  font-size: 13px;
}
</style>
