<template>
  <div class="app-shell" :style="{ zoom: fontScale, '--topbar-height': `${topbarHeight}px` }">
    <header ref="topbarRef" class="topbar">
      <div class="brand-group">
        <div class="eyebrow">{{ t('app.eyebrow') }}</div>
        <h1 class="brand-title">{{ t('app.title') }}</h1>
      </div>

      <nav class="nav-group">
        <router-link to="/" class="nav-link" active-class="active">{{ t('app.navHome') }}</router-link>
        <router-link to="/status" class="nav-link" active-class="active">{{ t('app.navStatus') }}</router-link>
        <router-link to="/admin" class="nav-link" active-class="active">{{ t('app.navAdmin') }}</router-link>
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
      </nav>
    </header>

    <main>
      <router-view />
    </main>
  </div>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useTheme } from './composables/useTheme'
import { useI18n } from './composables/useI18n'

const { themeMode, cycleTheme } = useTheme()
const { t, toggleLocale } = useI18n()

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
</style>
