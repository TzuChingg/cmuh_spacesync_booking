import { reactive, ref } from 'vue'
import { gasGet, getDemoPublicData } from '../services/api'

const CACHE_TTL_MS = 20000

const publicData = reactive({
  rev: '-',
  orgName: '某教學單位',
  openMonthsCount: 3,
  minLeadWorkdays: 3,
  rooms: [],
  bookings: [],
  holidays: []
})

const loading = ref(false)
const apiError = ref('')
let lastLoadedAt = 0
let inFlightPromise = null

export function usePublicData() {
  async function loadData({ silent = false, force = false } = {}) {
    const now = Date.now()
    if (!force && lastLoadedAt > 0 && now - lastLoadedAt < CACHE_TTL_MS && publicData.rooms.length > 0) {
      return
    }
    if (inFlightPromise) {
      return inFlightPromise
    }

    if (!silent) {
      loading.value = true
    }
    apiError.value = ''

    inFlightPromise = (async () => {
      try {
        const data = await gasGet('getPublicData')
        Object.assign(publicData, data)
        lastLoadedAt = Date.now()
      } catch (err) {
        apiError.value = err.message || '無法連線至 GAS API'
        if (publicData.rooms.length === 0) {
          Object.assign(publicData, getDemoPublicData())
        }
        lastLoadedAt = Date.now()
      } finally {
        if (!silent) {
          loading.value = false
        }
        inFlightPromise = null
      }
    })()

    return inFlightPromise
  }

  function useDemoData() {
    Object.assign(publicData, getDemoPublicData())
    lastLoadedAt = Date.now()
  }

  return {
    publicData,
    loading,
    apiError,
    loadData,
    useDemoData
  }
}
