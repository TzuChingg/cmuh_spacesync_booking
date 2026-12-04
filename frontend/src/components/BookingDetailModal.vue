<template>
  <div class="modal-backdrop" @click.self="$emit('close')">
    <div class="modal-panel detail-panel">
      <div class="modal-head">
        <div>
          <span class="badge" :class="statusClass">{{ statusLabel }}</span>
          <h2>{{ booking.title }}</h2>
        </div>
        <button class="btn secondary sm" @click="$emit('close')">✕</button>
      </div>

      <div class="detail-grid">
        <div class="d-row">
          <span class="d-label">{{ t('detail.space') }}</span>
          <span>{{ roomName }}</span>
        </div>
        <div v-if="booking.subRooms && booking.subRooms.length" class="d-row">
          <span class="d-label">{{ t('detail.subRooms') }}</span>
          <span>{{ formatSubRooms(booking.subRooms) }}</span>
        </div>
        <div class="d-row">
          <span class="d-label">{{ t('detail.dateTime') }}</span>
          <span>{{ booking.date }} ｜ {{ pad2(booking.startHour) }}:00 - {{ pad2(booking.endHour) }}:00</span>
        </div>
        <div class="d-row">
          <span class="d-label">{{ t('detail.unit') }}</span>
          <span>{{ booking.unit || '—' }}</span>
        </div>
        <div class="d-row">
          <span class="d-label">{{ t('detail.borrower') }}</span>
          <span>{{ booking.borrowerName || '—' }}</span>
        </div>
      </div>

      <div v-if="booking.keyRequired" class="key-alert">
        {{ t('detail.keyAlert') }}
      </div>
      <div v-if="booking.isUnused" class="unused-alert">
        {{ t('detail.unusedAlert') }}
      </div>

      <div class="modal-actions">
        <button class="btn" @click="$emit('close')">{{ t('common.close') }}</button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import { useI18n } from '../composables/useI18n'

const { t } = useI18n()

const props = defineProps({
  booking: { type: Object, required: true },
  rooms: { type: Array, required: true }
})

defineEmits(['close'])

const roomName = computed(() =>
  props.rooms.find((r) => r.roomId === props.booking.roomId)?.name || props.booking.roomId
)

const statusLabel = computed(() => {
  const map = {
    APPROVED: t('status.stApproved'),
    PENDING: t('status.stPending'),
    REJECTED: t('status.stRejected'),
    CANCELLED: t('status.stCancelled')
  }
  return map[props.booking.status] || props.booking.status
})

const statusClass = computed(() => {
  if (props.booking.status === 'APPROVED') return 'ok'
  if (props.booking.status === 'PENDING') return 'warn'
  return 'danger'
})

function pad2(n) {
  return String(n).padStart(2, '0')
}

function formatSubRooms(ids) {
  return ids.map((id) => `${t('detail.subPrefix')}${pad2(id)}`).join(', ')
}
</script>

<style scoped>
.detail-panel {
  max-width: 500px;
}
.modal-head {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 12px;
  margin-bottom: 16px;
}
.modal-head h2 {
  margin: 6px 0 0;
  font-size: 20px;
  color: var(--accent);
}
.detail-grid {
  display: flex;
  flex-direction: column;
  gap: 10px;
  background: var(--bg);
  border: 1px solid var(--line);
  border-radius: 10px;
  padding: 14px;
  margin-bottom: 14px;
}
.d-row {
  display: grid;
  grid-template-columns: 88px 1fr;
  gap: 10px;
  font-size: 14px;
}
.d-label {
  color: var(--ink-soft);
  font-weight: 700;
}
.key-alert {
  background: rgba(255, 204, 113, 0.14);
  border: 1px solid var(--accent);
  color: var(--accent);
  border-radius: 8px;
  padding: 9px 12px;
  font-size: 13px;
  margin-bottom: 12px;
}
.unused-alert {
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
}
</style>
