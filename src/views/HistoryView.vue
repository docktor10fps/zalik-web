<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'

import { type WorkoutSession, useSessionsStore } from '@/stores/sessions'
import { formatDurationWords, formatTime } from '@/utils/format'
import { plural } from '@/utils/plural'

const sessions = useSessionsStore()

const items = ref<WorkoutSession[]>([])
const page = ref(0)
const lastPage = ref(1)
const total = ref(0)
const state = ref<'loading' | 'ready' | 'failed'>('loading')
const loadingMore = ref(false)
const moreFailed = ref(false)

const hasMore = computed(() => page.value < lastPage.value)

async function loadPage(next: number) {
  const result = await sessions.list(next)
  // a workout started in the meantime shifts the pages by one: skip rows that are already shown
  const shown = new Set(items.value.map((item) => item.id))

  items.value.push(...result.data.filter((item) => !shown.has(item.id)))
  page.value = result.meta.current_page
  lastPage.value = result.meta.last_page
  total.value = result.meta.total
}

async function loadFirst() {
  state.value = 'loading'

  try {
    await loadPage(1)
    state.value = 'ready'
  } catch {
    state.value = 'failed'
  }
}

async function loadMore() {
  loadingMore.value = true
  moreFailed.value = false

  try {
    await loadPage(page.value + 1)
  } catch {
    moreFailed.value = true
  } finally {
    loadingMore.value = false
  }
}

onMounted(loadFirst)

const monthFormat = new Intl.DateTimeFormat('uk-UA', { month: 'long' })
const weekdayFormat = new Intl.DateTimeFormat('uk-UA', { weekday: 'short' })
const thisYear = new Date().getFullYear()

// "Листопад" for this year, "Листопад 2025" for earlier ones
function monthTitle(date: Date) {
  const month = monthFormat.format(date)
  const title = month[0]!.toUpperCase() + month.slice(1)

  return date.getFullYear() === thisYear ? title : `${title} ${date.getFullYear()}`
}

interface MonthGroup {
  key: string
  title: string
  items: WorkoutSession[]
}

// the list comes newest first, so a month's workouts always sit next to each other
const groups = computed(() => {
  const result: MonthGroup[] = []

  for (const item of items.value) {
    const date = new Date(item.started_at)
    const key = `${date.getFullYear()}-${date.getMonth()}`
    const last = result.at(-1)

    if (last?.key === key) last.items.push(item)
    else result.push({ key, title: monthTitle(date), items: [item] })
  }

  return result
})

// "16:44 · 41 хв · 6 підходів"; a workout that is still going has no duration yet
function details(session: WorkoutSession) {
  const parts = [formatTime(session.started_at)]
  const sets = session.sets_count ?? 0

  if (session.finished_at) {
    parts.push(formatDurationWords((Date.parse(session.finished_at) - Date.parse(session.started_at)) / 1000))
  }

  parts.push(sets ? `${sets} ${plural(sets, ['підхід', 'підходи', 'підходів'])}` : 'без підходів')

  return parts.join(' · ')
}
</script>

<template>
  <h1>Історія</h1>
  <p v-if="state === 'ready' && total" class="total">
    Усього {{ total }} {{ plural(total, ['тренування', 'тренування', 'тренувань']) }}
  </p>

  <div v-if="state === 'failed'" class="notice">
    <p>Не вдалося завантажити історію.</p>
    <button class="btn btn-text" type="button" @click="loadFirst">Спробувати ще раз</button>
  </div>

  <p v-else-if="state === 'loading'" class="notice">Завантаження…</p>

  <section v-else-if="!items.length" class="empty">
    <span class="badge"><span class="icon" aria-hidden="true">history</span></span>
    <p>Тут зʼявлятимуться всі твої тренування.</p>
    <RouterLink class="btn btn-tonal" :to="{ name: 'home' }">На головну</RouterLink>
  </section>

  <template v-else>
    <section v-for="group in groups" :key="group.key">
      <h2 class="section-title">{{ group.title }}</h2>

      <ul class="group">
        <li v-for="session in group.items" :key="session.id">
          <RouterLink
            class="group-row session"
            :class="{ live: !session.finished_at }"
            :to="{ name: 'history-workout', params: { id: session.id } }"
          >
            <time class="day" :datetime="session.started_at">
              <strong>{{ new Date(session.started_at).getDate() }}</strong>
              <small>{{ weekdayFormat.format(new Date(session.started_at)) }}</small>
            </time>
            <span class="group-row-text">
              <strong>{{ session.workout?.name ?? 'Тренування без плану' }}</strong>
              <small>{{ details(session) }}</small>
              <small v-if="session.notes" class="note">{{ session.notes }}</small>
            </span>
            <span v-if="!session.finished_at" class="live-chip">
              <span class="dot" aria-hidden="true" />
              Триває
            </span>
            <span v-else class="icon" aria-hidden="true">chevron_right</span>
          </RouterLink>
        </li>
      </ul>
    </section>

    <p v-if="moreFailed" class="form-error" role="alert">Не вдалося завантажити ще. Спробуйте ще раз.</p>

    <button v-if="hasMore" class="btn btn-tonal more" type="button" :disabled="loadingMore" @click="loadMore">
      {{ loadingMore ? 'Завантаження…' : 'Показати ще' }}
    </button>
  </template>
</template>

<style scoped>
h1 {
  font-size: 40px;
  font-weight: 700;
  font-stretch: 110%;
  line-height: 1.15;
  letter-spacing: -0.01em;
}

.total {
  margin-top: 4px;
  color: var(--on-surface-variant);
}

/* without it a long note on one line widens the whole list past the screen */
.group > li {
  min-width: 0;
}

.session {
  min-height: 76px;
  padding-left: 12px;
}

/* a small calendar sheet: the day number over the weekday */
.day {
  display: grid;
  flex: none;
  place-content: center;
  justify-items: center;
  width: 52px;
  height: 52px;
  border-radius: var(--shape-m);
  background: var(--secondary-container);
  color: var(--on-secondary-container);
  line-height: 1.1;
}

.group-row .day strong {
  font-size: 20px;
  font-weight: 700;
}

.group-row .day small {
  color: inherit;
  font-size: 12px;
  font-weight: 600;
}

.group-row .note {
  overflow: hidden;
  font-style: italic;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.session > .icon {
  color: var(--on-surface-variant);
}

/* the workout that is still going stands out the same way as on Home */
.session.live {
  background: var(--primary-container);
  color: var(--on-primary-container);
}

.session.live:hover {
  background: color-mix(in srgb, var(--primary-container) 90%, var(--on-primary-container));
}

.session.live small {
  color: inherit;
}

.session.live .day {
  background: var(--primary);
  color: var(--on-primary);
}

.live-chip {
  display: inline-flex;
  flex: none;
  align-items: center;
  gap: 6px;
  padding: 4px 12px 4px 10px;
  border-radius: var(--shape-full);
  background: var(--primary);
  color: var(--on-primary);
  font-size: 13px;
  font-weight: 600;
}

.dot {
  width: 8px;
  height: 8px;
  border-radius: var(--shape-full);
  background: currentColor;
  animation: pulse 1.6s ease-in-out infinite;
}

@keyframes pulse {
  50% {
    opacity: 0.35;
    transform: scale(0.8);
  }
}

.form-error {
  margin-top: 16px;
}

.more {
  width: 100%;
  margin-top: 16px;
}

.empty {
  display: grid;
  justify-items: center;
  gap: 16px;
  margin-top: 24px;
  padding: 48px 24px;
  border-radius: var(--shape-xl);
  background: var(--surface-container-low);
  color: var(--on-surface-variant);
  text-align: center;
}

.badge {
  display: grid;
  place-items: center;
  width: 72px;
  height: 72px;
  border-radius: var(--shape-l);
  background: var(--secondary-container);
  color: var(--on-secondary-container);
}

.badge .icon {
  font-size: 32px;
}
</style>
