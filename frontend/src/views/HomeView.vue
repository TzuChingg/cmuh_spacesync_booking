<template>
  <div>
    <LoadingSpinner v-if="loading" overlay />

    <!-- API 狀態與動作列 -->
    <div v-if="apiError" class="banner warn-banner">
      <div>
        <strong>{{ t('home.apiTip') }}</strong>{{ apiError }}
        <span class="sub-tip">{{ t('home.apiSubTip') }}</span>
      </div>
      <button class="btn sm" @click="useDemoData">{{ t('home.loadDemo') }}</button>
    </div>

    <!-- 今日使用中看板 -->
    <TodayStatusBar
      :rooms="publicData.rooms"
      :bookings="publicData.bookings"
      @view-booking="detailBooking = $event"
    />

    <div class="action-bar">
      <div class="view-switch">
        <button
          class="btn sm"
          :class="viewMode === 'date' ? '' : 'secondary'"
          @click="viewMode = 'date'"
        >
          {{ t('home.dateFirst') }}
        </button>
        <button
          class="btn sm"
          :class="viewMode === 'room' ? '' : 'secondary'"
          @click="viewMode = 'room'"
        >
          {{ t('home.roomFirst') }}
        </button>
        <button
          class="btn sm"
          :class="showQuickSearch ? '' : 'ghost'"
          @click="showQuickSearch = !showQuickSearch"
        >
          {{ t('home.quickSearch') }}
        </button>
      </div>

      <div class="right-actions">
        <button class="btn secondary sm" :disabled="loading" @click="loadData">
          {{ loading ? t('common.syncing') : t('common.refresh') }}
        </button>
        <button class="btn" @click="openApplyModal()">{{ t('home.applyBtn') }}</button>
      </div>
    </div>

    <!-- 圖例 -->
    <div class="legend-bar">
      <span><i class="sw sw-approved"></i> {{ t('home.legendApproved') }}</span>
      <span><i class="sw sw-pending pending-stripe"></i> {{ t('home.legendPending') }}</span>
      <span><i class="sw sw-sp"></i> {{ t('home.legendSp') }}</span>
      <span class="muted">{{ t('home.metaInfo', { rev: publicData.rev, months: publicData.openMonthsCount }) }}</span>
    </div>

    <!-- 快速查空檔引擎 -->
    <QuickSearchPanel
      v-if="showQuickSearch"
      :rooms="publicData.rooms"
      :bookings="publicData.bookings"
      @select-slot="openApplyModal"
    />

    <!-- 雙視圖降維切換 -->
    <DateFirstTimeline
      v-if="viewMode === 'date'"
      v-model:selectedDate="selectedDate"
      :rooms="publicData.rooms"
      :bookings="publicData.bookings"
      :holidays="publicData.holidays"
      @select-slot="openApplyModal"
      @view-booking="detailBooking = $event"
    />
    <RoomFirstWeekGrid
      v-else
      :rooms="publicData.rooms"
      :bookings="publicData.bookings"
      :selectedDate="selectedDate"
      @select-slot="openApplyModal"
      @view-booking="detailBooking = $event"
    />

    <!-- 線上申請彈窗 -->
    <BookingModal
      v-if="modalSlot"
      :rooms="publicData.rooms"
      :bookings="publicData.bookings"
      :holidays="publicData.holidays"
      :minLeadWorkdays="publicData.minLeadWorkdays"
      :initialSlot="modalSlot"
      @close="modalSlot = null"
      @submitted="loadData"
    />

    <!-- 預約詳情彈窗 -->
    <BookingDetailModal
      v-if="detailBooking"
      :booking="detailBooking"
      :rooms="publicData.rooms"
      @close="detailBooking = null"
    />
  </div>
</template>

<script setup>
import { onMounted, onUnmounted, reactive, ref } from 'vue'
import { gasGet, getDemoPublicData } from '../services/api'
import { getTodayStr } from '../utils/date'
import TodayStatusBar from '../components/TodayStatusBar.vue'
import DateFirstTimeline from '../components/DateFirstTimeline.vue'
import RoomFirstWeekGrid from '../components/RoomFirstWeekGrid.vue'
import QuickSearchPanel from '../components/QuickSearchPanel.vue'
import BookingModal from '../components/BookingModal.vue'
import BookingDetailModal from '../components/BookingDetailModal.vue'
import LoadingSpinner from '../components/LoadingSpinner.vue'
import { useI18n } from '../composables/useI18n'

const { t } = useI18n()

const viewMode = ref('date')
const showQuickSearch = ref(false)
const selectedDate = ref(getTodayStr())
const loading = ref(false)
const apiError = ref('')
const modalSlot = ref(null)
const detailBooking = ref(null)

const publicData = reactive({
  rev: '-',
  orgName: '某教學單位',
  openMonthsCount: 3,
  minLeadWorkdays: 3,
  rooms: [],
  bookings: [],
  holidays: []
})

let pollTimer = null

async function loadData(silent = false) {
  if (!silent) {
    loading.value = true
  }
  apiError.value = ''
  try {
    const data = await gasGet('getPublicData')
    Object.assign(publicData, data)
  } catch (err) {
    apiError.value = err.message || '無法連線至 GAS API'
    if (publicData.rooms.length === 0) {
      useDemoData()
    }
  } finally {
    if (!silent) {
      loading.value = false
    }
  }
}

function useDemoData() {
  Object.assign(publicData, getDemoPublicData())
}

function openApplyModal(slot = {}) {
  modalSlot.value = { date: selectedDate.value, ...slot }
}

onMounted(() => {
  loadData()
  pollTimer = setInterval(async () => {
    try {
      const info = await gasGet('getRev')
      if (info.rev && info.rev !== publicData.rev && publicData.rev !== 'DEMO') {
        loadData(true)
      }
    } catch {
      // 忽略背景輪詢失敗
    }
  }, 20000)
})

onUnmounted(() => {
  if (pollTimer) clearInterval(pollTimer)
})
</script>

<style scoped>
.banner {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
  padding: 10px 14px;
  border-radius: 10px;
  margin-bottom: 14px;
  font-size: 13.5px;
}
.warn-banner {
  background: rgba(255, 204, 113, 0.12);
  border: 1px solid var(--accent);
  color: var(--accent);
}
.sub-tip {
  color: var(--ink-soft);
  font-size: 12.5px;
}
.action-bar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
  margin-bottom: 12px;
}
.view-switch, .right-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.legend-bar {
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
  align-items: center;
  font-size: 13px;
  margin-bottom: 12px;
}
.sw {
  display: inline-block;
  width: 14px;
  height: 14px;
  border-radius: 3px;
  vertical-align: -2px;
  margin-right: 4px;
}
.sw-approved { background: var(--booked-bg); border: 1px solid var(--booked-line); }
.sw-sp { background: var(--sp-bg); border: 1px solid var(--sp-line); }
.muted { color: var(--ink-soft); margin-left: auto; font-size: 12.5px; }
</style>
