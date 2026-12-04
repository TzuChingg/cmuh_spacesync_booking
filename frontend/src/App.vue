<template>
  <div class="app-shell" :style="{ zoom: fontScale, '--topbar-height': `${topbarHeight}px` }">
    <header ref="topbarRef" class="topbar">
      <div class="brand-group">
        <div class="eyebrow">{{ t('app.eyebrow') }}</div>
        <h1 class="brand-title">{{ t('app.title') }}</h1>
      </div>

      <nav class="nav-group">
        <template v-if="isLoggedIn">
          <router-link to="/" class="nav-link" active-class="active">{{ t('app.navHome') }}</router-link>
          <router-link to="/status" class="nav-link" active-class="active">{{ t('app.navStatus') }}</router-link>
          <router-link to="/profile" class="nav-link" active-class="active">{{ t('app.navProfile') }}</router-link>
          <router-link v-if="isScheduler" to="/admin" class="nav-link" active-class="active">{{ t('app.navAdmin') }}</router-link>
        </template>
        <button class="btn secondary sm" @click="cycleTheme" :title="themeLabel">
          {{ themeIcon }} {{ themeLabel }}
        </button>
        <button class="btn secondary sm" @click="toggleLocale">
          🌐 {{ t('app.langLabel') }}
        </button>
        <div class="fs-controls" :aria-label="t('app.fontScaleLabel')">
          <button class="btn secondary sm" @click="adjustFont(-0.1)">A-</button>
          <span class="fs-label">{{ Math.round(fontScale * 100) }}%</span>
          <button class="btn secondary sm" @click="adjustFont(0.1)">A+</button>
        </div>
        <template v-if="isLoggedIn">
          <span class="user-pill">{{ user?.name }} ({{ roleLabel }})</span>
          <button class="btn danger sm" @click="handleLogout">{{ t('auth.logoutBtn') }}</button>
        </template>
      </nav>
    </header>

    <main>
      <section v-if="!isLoggedIn" class="card global-login-card">
        <LoadingSpinner v-if="loggingIn" modal :text="t('auth.loggingIn')" />
        <h2>{{ t('auth.loginTitle') }}</h2>
        <p class="login-desc">{{ t('auth.loginDesc') }}</p>
        <form class="login-form" @submit.prevent="submitGlobalLogin">
          <label>{{ t('auth.empIdLabel') }}</label>
          <input
            v-model="loginEmpId"
            type="text"
            class="input"
            required
            autocomplete="username"
            :placeholder="t('auth.empIdPlaceholder')"
          />
          <label>{{ t('auth.passwordLabel') }}</label>
          <input
            v-model="loginPassword"
            type="password"
            class="input"
            required
            autocomplete="current-password"
            :placeholder="t('auth.passwordPlaceholder')"
          />
          <div v-if="loginError || authMessage" class="login-err">{{ loginError || authMessage }}</div>
          <button class="btn" type="submit" :disabled="loggingIn">{{ t('auth.loginBtn') }}</button>
        </form>
      </section>
      <router-view v-else />
    </main>
  </div>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import LoadingSpinner from './components/LoadingSpinner.vue'
import { useAuth } from './composables/useAuth'
import { useTheme } from './composables/useTheme'
import { useI18n } from './composables/useI18n'

const router = useRouter()
const { themeMode, cycleTheme } = useTheme()
const { t, toggleLocale } = useI18n()
const { user, authMessage, isLoggedIn, isScheduler, login, logout, verifySession } = useAuth()

const loginEmpId = ref('')
const loginPassword = ref('')
const loginError = ref('')
const loggingIn = ref(false)

const roleLabel = computed(() => {
  const map = {
    user: t('auth.roleUser'),
    staff: t('auth.roleStaff'),
    admin: t('auth.roleAdmin'),
    superadmin: t('auth.roleSuperadmin')
  }
  return map[user.value?.role] || user.value?.role || ''
})

async function submitGlobalLogin() {
  loginError.value = ''
  loggingIn.value = true
  try {
    await login(loginEmpId.value, loginPassword.value)
    loginPassword.value = ''
  } catch (err) {
    loginError.value = err.message || '登入失敗'
  } finally {
    loggingIn.value = false
  }
}

async function handleLogout() {
  await logout()
  router.push('/')
}

const themeIcon = computed(() => {
  if (themeMode.value === 'light') return '☀️'
  if (themeMode.value === 'dark') return '🌙'
  return '🖥️'
})

const themeLabel = computed(() => {
  if (themeMode.value === 'light') return t('app.themeLight')
  if (themeMode.value === 'dark') return t('app.themeDark')
  return t('app.themeAuto')
})

const saved = Number(localStorage.getItem('ss_font_scale') || 1)
const fontScale = ref(saved >= 0.8 && saved <= 1.4 ? saved : 1)
const topbarRef = ref(null)
const topbarHeight = ref(73)
let topbarObserver = null

function updateTopbarHeight() {
  if (topbarRef.value) {
    topbarHeight.value = topbarRef.value.offsetHeight || 73
  }
}

onMounted(() => {
  updateTopbarHeight()
  verifySession()
  if (typeof ResizeObserver !== 'undefined' && topbarRef.value) {
    topbarObserver = new ResizeObserver(updateTopbarHeight)
    topbarObserver.observe(topbarRef.value)
  }
})

onBeforeUnmount(() => {
  if (topbarObserver) {
    topbarObserver.disconnect()
    topbarObserver = null
  }
})

function adjustFont(delta) {
  const next = Math.min(1.4, Math.max(0.8, Number((fontScale.value + delta).toFixed(1))))
  fontScale.value = next
  localStorage.setItem('ss_font_scale', String(next))
}
</script>

<style scoped>
.topbar {
  position: sticky;
  top: 0;
  z-index: 90;
  background: var(--bg);
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 14px;
  padding-top: 12px;
  padding-bottom: 14px;
  margin-bottom: 18px;
  border-bottom: 2px solid var(--accent);
}
.eyebrow {
  font-size: 11px;
  letter-spacing: 0.2em;
  color: var(--accent);
  font-weight: 700;
}
.brand-title {
  margin: 2px 0 0;
  font-size: 22px;
  font-weight: 800;
}
.nav-group {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}
.nav-link {
  text-decoration: none;
  color: var(--ink-soft);
  padding: 7px 14px;
  border-radius: 8px;
  border: 1px solid var(--line);
  font-size: 14px;
  font-weight: 600;
  background: var(--surface);
}
.nav-link.active {
  background: var(--accent);
  color: var(--accent-ink);
  border-color: var(--accent);
}
.fs-controls {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  margin-left: 6px;
}
.fs-label {
  font-size: 12px;
  color: var(--ink-soft);
  min-width: 40px;
  text-align: center;
}
.user-pill {
  font-size: 13px;
  font-weight: 700;
  color: var(--accent);
  padding: 5px 10px;
  border-radius: 8px;
  background: var(--surface-elevated);
  border: 1px solid var(--line);
}
.global-login-card {
  max-width: 440px;
  margin: 36px auto;
}
.global-login-card h2 {
  margin: 0 0 6px;
  color: var(--accent);
}
.login-desc {
  margin: 0 0 16px;
  font-size: 13.5px;
  color: var(--ink-soft);
}
.login-form {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.login-form label {
  font-size: 13px;
  font-weight: 700;
  color: var(--ink-soft);
}
.login-err {
  background: rgba(255, 123, 114, 0.14);
  border: 1px solid var(--danger);
  color: var(--danger);
  border-radius: 8px;
  padding: 8px 12px;
  font-size: 13px;
}
</style>
