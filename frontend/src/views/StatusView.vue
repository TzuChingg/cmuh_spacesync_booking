<template>
  <div>
    <LoadingSpinner v-if="loading" overlay />
    <div class="status-grid">
      <!-- 單筆進度查詢 -->
      <section class="card">
        <h2>{{ t('status.title') }}</h2>
        <div v-if="tokenBanner" class="badge ok" style="margin-bottom: 12px">{{ tokenBanner }}</div>

        <form class="form-col" @submit.prevent="queryStatus">
          <label>{{ t('status.applyId') }}</label>
          <input v-model="applyId" type="text" class="input" required placeholder="例：A261203-1A2B3C" />
          <label>{{ t('status.email') }}</label>
          <input v-model="email" type="email" class="input" required placeholder="name@example.com" />
          <button class="btn" type="submit" :disabled="loading">{{ t('status.queryBtn') }}</button>
        </form>

        <div v-if="errorMsg" class="err-box">{{ errorMsg }}</div>

        <div v-if="result" class="result-card">
          <div><strong>{{ t('status.caseId') }}</strong>{{ result.applyId }}</div>
          <div><strong>{{ t('status.activity') }}</strong>{{ result.title }}</div>
          <div><strong>{{ t('status.dateTime') }}</strong>{{ result.date }} {{ result.startHour }}:00 - {{ result.endHour }}:00</div>
          <div><strong>{{ t('status.currentStatus') }}</strong><span class="badge warn">{{ result.status }}</span></div>
          <div v-if="result.note"><strong>{{ t('status.note') }}</strong>{{ result.note }}</div>
          <button
            v-if="result.status === 'PENDING' || result.status === 'APPROVED'"
            class="btn danger sm"
            style="margin-top: 10px"
            @click="requestCancel"
          >
            {{ t('status.cancelBtn') }}
          </button>
        </div>
      </section>

      <!-- 忘記申請編號 -->
      <section class="card">
        <h2>{{ t('status.forgotTitle') }}</h2>
        <p class="muted">{{ t('status.forgotDesc') }}</p>
        <form class="form-col" @submit.prevent="findApplies">
          <input v-model="forgotEmail" type="email" class="input" required placeholder="name@example.com" />
          <button class="btn ghost" type="submit" :disabled="loading">{{ t('status.resendBtn') }}</button>
        </form>
        <div v-if="forgotSent" class="badge ok" style="margin-top: 10px">{{ t('status.resentOk') }}</div>
      </section>
    </div>
  </div>
</template>

<script setup>
import { onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import { gasPost } from '../services/api'
import LoadingSpinner from '../components/LoadingSpinner.vue'
import { useI18n } from '../composables/useI18n'

const { t } = useI18n()

const route = useRoute()
const applyId = ref('')
const email = ref('')
const forgotEmail = ref('')
const loading = ref(false)
const errorMsg = ref('')
const result = ref(null)
const forgotSent = ref(false)
const tokenBanner = ref('')

onMounted(async () => {
  const { action, id, token } = route.query
  if (action && id && token) {
    try {
      if (action === 'confirm') {
        await gasPost('confirmApply', { applyId: id, token })
        tokenBanner.value = `申請單 ${id} 已完成信箱確認，正式進入審核流程！`
      } else if (action === 'cancel') {
        await gasPost('confirmCancel', { applyId: id, token })
        tokenBanner.value = `申請單 ${id} 已完成取消！`
      }
    } catch (err) {
      errorMsg.value = err.message
    }
  }
})

async function queryStatus() {
  errorMsg.value = ''
  result.value = null
  loading.value = true
  try {
    result.value = await gasPost('queryStatus', { applyId: applyId.value, email: email.value })
  } catch (err) {
    errorMsg.value = err.message
  } finally {
    loading.value = false
  }
}

async function requestCancel() {
  try {
    await gasPost('requestCancel', { applyId: applyId.value, email: email.value })
    tokenBanner.value = '取消確認信已寄出，請至信箱點擊確認連結。'
  } catch (err) {
    errorMsg.value = err.message
  }
}

async function findApplies() {
  forgotSent.value = false
  try {
    await gasPost('findApplies', { email: forgotEmail.value })
    forgotSent.value = true
  } catch (err) {
    errorMsg.value = err.message
  }
}
</script>

<style scoped>
.status-grid {
  display: grid;
  grid-template-columns: 1.2fr 1fr;
  gap: 16px;
}
.form-col {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.result-card {
  margin-top: 14px;
  padding: 12px;
  border: 1px solid var(--line);
  border-radius: 8px;
  line-height: 1.8;
}
.err-box {
  margin-top: 10px;
  color: var(--danger);
  font-size: 13.5px;
}
.muted {
  color: var(--ink-soft);
  font-size: 13.5px;
}
@media (max-width: 768px) {
  .status-grid {
    grid-template-columns: 1fr;
  }
}
</style>
