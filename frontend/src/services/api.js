import { getTodayStr } from '../utils/date'

const GAS_URL = import.meta.env.VITE_GAS_API_URL || '';

/**
 * 呼叫 GAS Web App GET 端點
 */
export async function gasGet(action, params = {}) {
  if (!GAS_URL) throw new Error('尚未設定 VITE_GAS_API_URL');
  const url = new URL(GAS_URL);
  url.searchParams.set('action', action);
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null) url.searchParams.set(k, String(v));
  });

  const res = await fetch(url.toString(), { method: 'GET' });
  const json = await res.json();
  if (!json.ok) {
    throw new Error(json.message || json.error || 'API 請求失敗');
  }
  return json.data;
}

/**
 * 呼叫 GAS Web App POST 端點（使用 text/plain 避開 CORS Preflight）
 */
export async function gasPost(action, payload = {}, token = '') {
  if (!GAS_URL) throw new Error('尚未設定 VITE_GAS_API_URL');
  const res = await fetch(GAS_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({ action, payload, token })
  });
  const json = await res.json();
  if (!json.ok) {
    const code = String(json.error || '');
    if (code === 'UNAUTHORIZED' || code === 'SESSION_EXPIRED') {
      localStorage.removeItem('ss_token');
      localStorage.removeItem('ss_user');
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('ss-auth-expired', {
          detail: { message: '登入已逾時，請重新登入' }
        }));
      }
    }
    const err = new Error(json.message || json.error || 'API 操作失敗');
    err.code = code;
    throw err;
  }
  return json.data;
}

/**
 * 產生離線／測試預覽用的去識別化示範資料（當 GAS /dev 尚未設為公開 /exec 時供 UI 預覽）
 */
export function getDemoPublicData() {
  const today = getTodayStr();
  const subRooms = Array.from({ length: 12 }, (_, idx) => ({
    id: idx + 1,
    label: `分組室 ${String(idx + 1).padStart(2, '0')}`,
    open: [3, 9, 10, 11, 12].includes(idx + 1)
  }));

  return {
    rev: 'DEMO',
    orgName: '某教學單位（離線預覽）',
    openMonthsCount: 3,
    minLeadWorkdays: 0,
    contactExt: '1234',
    rooms: [
      { roomId: 'R01', name: '大型階梯會議室 (78人)', capacity: 78, hasSubRooms: false, subRoomsJson: '[]', allowOnline: true, restrictedUnit: '' },
      { roomId: 'R02', name: '情境模擬室 A', capacity: 20, hasSubRooms: false, subRoomsJson: '[]', allowOnline: false, restrictedUnit: '' },
      { roomId: 'R03', name: '開放實作廣場', capacity: 40, hasSubRooms: false, subRoomsJson: '[]', allowOnline: false, restrictedUnit: '' },
      { roomId: 'R04_CLINIC', name: '分組評量教室', capacity: 36, hasSubRooms: true, subRoomsJson: JSON.stringify(subRooms), allowOnline: true, restrictedUnit: '' },
      { roomId: 'R05', name: '第二中型會議室 (21人)', capacity: 21, hasSubRooms: false, subRoomsJson: '[]', allowOnline: true, restrictedUnit: '' },
      { roomId: 'R06_SP', name: '專用討論室 (8人)', capacity: 8, hasSubRooms: false, subRoomsJson: '[]', allowOnline: false, restrictedUnit: 'SP_ONLY' },
      { roomId: 'R07_EBM', name: '數位研討室 (30人)', capacity: 30, hasSubRooms: false, subRoomsJson: '[]', allowOnline: true, restrictedUnit: '' }
    ],
    bookings: [
      {
        bookingId: 'BK-DEMO-1',
        roomId: 'R01',
        subRooms: [],
        date: today,
        startHour: 9,
        endHour: 12,
        title: '系統分析與設計期末報告討論',
        unit: '資訊教學組',
        borrowerName: '王小明',
        status: 'APPROVED',
        keyRequired: false,
        isUnused: false
      },
      {
        bookingId: 'BK-DEMO-2',
        roomId: 'R04_CLINIC',
        subRooms: [3, 9],
        date: today,
        startHour: 14,
        endHour: 17,
        title: '臨床技能模擬測驗',
        unit: '臨床技能中心',
        borrowerName: '林美華',
        status: 'PENDING',
        keyRequired: false,
        isUnused: false
      }
    ],
    holidays: [],
    closedPeriods: []
  };
}
