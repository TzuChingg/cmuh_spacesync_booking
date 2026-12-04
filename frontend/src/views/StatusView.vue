<template>
  <div>
    <LoadingSpinner v-if="loading" modal />

    <section class="card status-card">
      <h2>{{ t('status.title') }}</h2>
      <p class="muted">{{ t('status.desc') }}</p>

      <form class="query-bar" @submit.prevent="queryByEmail">
        <input
          v-model="email"
          type="email"
          class="input email-input"
          required
          :placeholder="t('status.emailPlaceholder')"
        />
        <button class="btn" type="submit" :disabled="loading">
          {{ t('status.queryBtn') }}
        </button>
      </form>

      <div v-if="errorMsg" class="err-box">{{ errorMsg }}</div>
      <div v-if="actionMsg" class="badge ok" style="margin-top: 12px">{{ actionMsg }}</div>

      <div v-if="queried && !errorMsg" class="results-wrap">
        <div class="results-head">
          <strong>{{ t('status.resultCount', { count: bookings.length }) }}</strong>
        </div>

        <div v-if="bookings.length === 0" class="empty-msg">
          {{ t('status.empty') }}
        </div>

        <div v-else class="booking-list">
          <article v-for="bk in bookings" :key="bk.bookingId" class="booking-item">
            <div class="bk-main">
              <div class="bk-top">
                <span class="badge" :class="statusClass(bk.status)">{{ statusLabel(bk.status) }}</span>
                <strong class="bk-room">{{ bk.roomName || bk.roomId }}</strong>
                <span class="bk-time">{{ bk.date }} {{ pad2(bk.startHour) }}:00 - {{ pad2(bk.endHour) }}:00</span>
              </div>
              <div class="bk-title">{{ bk.title }}</div>
              <div class="bk-meta">
                <span>{{ t('status.caseId') }}{{ bk.applyId || bk.bookingId }}</span>
                <span v-if="bk.subRooms && bk.subRooms.length">· 子空間：{{ bk.subRooms.join(', ') }}</span>
                <span v-if="bk.note">· {{ t('status.note') }}{{ bk.note }}</span>
              </div>
            </div>

            <div class="bk-actions">
              <button
                v-if="bk.status === 'PENDING' || bk.status === 'APPROVED'"
                class="btn danger sm"
                :disabled="loading"
                @click="cancelBooking(bk)"
              >
                {{ t('status.cancelBtn') }}
              </button>
            </div>
          </article>
        </div>
      </div>
    </section>
  </div>
</template>

<script setup>
import { ref } from 'vue'
import { gasPost } from '../services/api'
import LoadingSpinner from '../components/LoadingSpinner.vue'
import { useI18n } from '../composables/useI18n'

const { t } = useI18n()

const email = ref('')
const loading = ref(false)
const errorMsg = ref('')
const actionMsg = ref('')
const queried = ref(false)
const bookings = ref([])

function pad2(n) {
  return String(n).padStart(2, '0')
}

function statusClass(status) {
  if (status === 'APPROVED') return 'ok'
  if (status === 'PENDING') return 'warn'
  return 'danger'
}

function statusLabel(status) {
  const map = {
    APPROVED: t('status.stApproved'),
    PENDING: t('status.stPending'),
    REJECTED: t('status.stRejected'),
    CANCELLED: t('status.stCancelled')
  }
  return map[status] || status
}

async function queryByEmail() {
  errorMsg.value = ''
  actionMsg.value = ''
  loading.value = true
  try {
    const res = await gasPost('findApplies', { email: email.value.trim() })
    bookings.value = res.list || []
    queried.value = true
  } catch (err) {
    errorMsg.value = err.message || '查詢失敗'
  } finally {
    loading.value = false
  }
}

async function cancelBooking(bk) {
  if (!confirm(t('status.confirmCancel', { title: bk.title, date: bk.date }))) return
  errorMsg.value = ''
  actionMsg.value = ''
  loading.value = true
  try {
    await gasPost('requestCancel', {
      applyId: bk.applyId || bk.bookingId,
      bookingId: bk.bookingId,
      email: email.value.trim()
    })
    actionMsg.value = t('status.cancelledOk', { id: bk.applyId || bk.bookingId })
    await queryByEmail()
  } catch (err) {
    errorMsg.value = err.message || '取消失敗'
  } finally {
    loading.value = false
  }
}
</script>

<style scoped>
.status-card {
  max-width: 860px;
  margin: 0 auto;
}
.status-card h2 {
  margin: 0 0 6px;
  color: var(--accent);
}
.muted {
  color: var(--ink-soft);
  font-size: 13.5px;
  margin: 0 0 14px;
}
.query-bar {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}
.email-input {
  flex: 1;
  min-width: 240px;
}
.err-box {
  margin-top: 12px;
  padding: 9px 12px;
  border-radius: 8px;
  border: 1px solid var(--danger);
  color: var(--danger);
  font-size: 13px;
}
.results-wrap {
  margin-top: 18px;
  padding-top: 14px;
  border-top: 1px solid var(--line);
}
.results-head {
  margin-bottom: 10px;
  font-size: 14px;
}
.empty-msg {
  color: var(--ink-soft);
  font-size: 13.5px;
  padding: 16px 0;
}
.booking-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.booking-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px;
  padding: 12px 14px;
  border: 1px solid var(--line);
  border-radius: 10px;
  background: var(--surface-elevated);
}
.bk-top {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 4px;
}
.bk-room {
  color: var(--accent);
}
.bk-time {
  font-size: 13px;
  color: var(--ink-soft);
}
.bk-title {
  font-weight: 700;
  font-size: 15px;
  margin-bottom: 2px;
}
.bk-meta {
  font-size: 12.5px;
  color: var(--ink-soft);
}
</style>
