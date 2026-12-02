<script setup lang="ts">
import { computed, onMounted } from 'vue'
import { storeToRefs } from 'pinia'

import ActivityHeatmap from '@/components/ActivityHeatmap.vue'
import ConfirmDialog from '@/components/ConfirmDialog.vue'
import StatTiles from '@/components/StatTiles.vue'
import { useNow } from '@/composables/useNow'
import { useStartWorkout } from '@/composables/useStartWorkout'
import { useAuthStore } from '@/stores/auth'
import { useSessionsStore } from '@/stores/sessions'
import { useStatsStore } from '@/stores/stats'
import { formatDuration } from '@/utils/format'

const auth = useAuthStore()
const sessions = useSessionsStore()
const { active } = storeToRefs(sessions)
const statsStore = useStatsStore()
const { stats } = storeToRefs(statsStore)
const { starting, error: startError, askContinue, start, continueActive } = useStartWorkout()
const now = useNow()

const elapsed = computed(() =>
  active.value
    ? formatDuration(Math.max(0, Math.floor((now.value - Date.parse(active.value.started_at)) / 1000)))
    : '',
)

// checked on every visit: the workout may have been finished somewhere else; stats are optional extras
onMounted(() => {
  sessions.loadActive().catch(() => {})
  statsStore.load().catch(() => {})
})

const today = new Intl.DateTimeFormat('uk-UA', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
}).format(new Date())

const firstName = computed(() => auth.user?.name.split(' ')[0] ?? '')
</script>

<template>
  <p class="date">{{ today }}</p>
  <h1>Привіт, {{ firstName }}</h1>

  <section v-if="active" class="hero">
    <span class="live"><span class="dot" aria-hidden="true" />Тренування триває</span>
    <h2>{{ active.workout?.name ?? 'Вільне тренування' }}</h2>
    <p class="elapsed">{{ elapsed }}</p>
    <RouterLink class="btn btn-filled" :to="{ name: 'workout', params: { id: active.id } }">
      <span class="icon" aria-hidden="true">play_arrow</span>
      Продовжити
    </RouterLink>
  </section>

  <section v-else class="hero">
    <h2>Час тренуватися</h2>
    <p>Вибери тренування й записуй кожен підхід.</p>
    <div class="hero-actions">
      <RouterLink class="btn btn-filled" :to="{ name: 'plans' }">
        <span class="icon" aria-hidden="true">checklist</span>
        До тренувань
      </RouterLink>
      <button class="btn btn-text on-hero" type="button" :disabled="starting" @click="start(null)">
        Вільне тренування
      </button>
    </div>
    <p v-if="startError" class="form-error" role="alert">{{ startError }}</p>
  </section>

  <ConfirmDialog
    v-model:open="askContinue"
    title="Тренування вже триває"
    text="Спершу заверши почате тренування, а потім починай нове."
    confirm-label="Продовжити його"
    @confirm="continueActive"
  />

  <template v-if="stats">
    <section class="activity">
      <h2>Активність</h2>
      <ActivityHeatmap v-bind="stats.activity" />
    </section>

    <h2 class="section-title">Цей місяць</h2>
    <StatTiles :totals="stats.totals.month" />
  </template>

  <RouterLink class="tile" :to="{ name: 'history' }">
    <span class="tile-icon"><span class="icon" aria-hidden="true">history</span></span>
    <span>
      <strong>Історія</strong>
      <small>Усі твої тренування</small>
    </span>
  </RouterLink>
</template>

<style scoped>
.date {
  color: var(--on-surface-variant);
}

.date::first-letter {
  text-transform: uppercase;
}

h1 {
  font-size: 40px;
  font-weight: 700;
  font-stretch: 110%;
  line-height: 1.15;
  letter-spacing: -0.01em;
  overflow-wrap: anywhere;
}

.hero {
  margin-top: 24px;
  padding: 28px 24px;
  border-radius: var(--shape-xl);
  background: var(--primary-container);
  color: var(--on-primary-container);
}

.hero h2 {
  font-size: 28px;
  font-weight: 700;
  line-height: 1.2;
}

.hero p {
  margin: 8px 0 24px;
}

.hero-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.on-hero {
  min-height: 56px;
  color: var(--on-primary-container);
}

.hero .form-error {
  margin: 16px 0 0;
}

/* a softly pulsing dot says "this is happening now" */
.live {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 8px;
  font-size: 14px;
  font-weight: 600;
}

.dot {
  width: 10px;
  height: 10px;
  border-radius: var(--shape-full);
  background: var(--primary);
  animation: pulse 1.6s ease-in-out infinite;
}

.hero .elapsed {
  margin: 4px 0 24px;
  font-size: 48px;
  font-weight: 700;
  font-stretch: 110%;
  font-variant-numeric: tabular-nums;
  line-height: 1.1;
}

@keyframes pulse {
  50% {
    opacity: 0.35;
    transform: scale(0.8);
  }
}

.activity {
  margin-top: 12px;
  padding: 20px 16px 16px;
  border-radius: var(--shape-xl);
  background: var(--surface-container-low);
}

.activity h2 {
  margin: 0 4px 12px;
  font-size: 18px;
  font-weight: 700;
}

.tile {
  display: flex;
  align-items: center;
  gap: 16px;
  margin-top: 12px;
  padding: 16px;
  border-radius: var(--shape-l);
  background: var(--surface-container);
  text-decoration: none;
}

.tile-icon {
  display: grid;
  flex: none;
  place-items: center;
  width: 56px;
  height: 56px;
  border-radius: var(--shape-m);
  background: var(--tertiary-container);
  color: var(--on-tertiary-container);
}

.tile strong,
.tile small {
  display: block;
}

.tile small {
  color: var(--on-surface-variant);
  font-size: 14px;
}
</style>
