<script setup lang="ts">
import { RouterLink } from 'vue-router'

import type { ExerciseMetric } from '@/stores/exercises'
import type { PersonalRecord } from '@/stores/stats'
import { formatSet } from '@/utils/format'

// a friend's records are not links: their workouts are not mine to open
withDefaults(defineProps<{ records: PersonalRecord[]; linked?: boolean }>(), { linked: true })

// typed by ExerciseMetric, so a new metric does not compile until it gets its own wording here
const TITLES: Record<ExerciseMetric, string> = {
  reps: 'Найбільше повторів',
  weight_kg: 'Найбільша вага',
  distance_m: 'Найдовша дистанція',
  duration_seconds: 'Найдовший час',
}

const thisYear = new Date().getFullYear()
const shortDate = new Intl.DateTimeFormat('uk-UA', { day: 'numeric', month: 'short' })

// "4 лист." for this year, "4 лист. 2025" for earlier ones
function achieved(iso: string) {
  const date = new Date(iso)
  const day = shortDate.format(date)

  return date.getFullYear() === thisYear ? day : `${day} ${date.getFullYear()}`
}
</script>

<template>
  <ul v-if="records.length" class="group">
    <li v-for="record in records" :key="record.set.exercise_id">
      <component
        :is="linked ? RouterLink : 'div'"
        class="group-row record"
        :to="linked ? { name: 'history-workout', params: { id: record.workout_session_id } } : undefined"
      >
        <span class="badge" aria-hidden="true"><span class="icon">emoji_events</span></span>
        <span class="group-row-text">
          <strong>{{ record.set.exercise?.name }}</strong>
          <span class="value">{{ formatSet(record.set) }}</span>
          <small>{{ TITLES[record.metric] }}</small>
        </span>
        <small class="date">{{ achieved(record.achieved_at) }}</small>
      </component>
    </li>
  </ul>

  <p v-else class="empty-hint">Рекорди зʼявляться після перших записаних підходів.</p>
</template>

<style scoped>
.record {
  padding-left: 12px;
}

.badge {
  display: grid;
  flex: none;
  place-items: center;
  width: 48px;
  height: 48px;
  border-radius: var(--shape-full);
  background: var(--tertiary-container);
  color: var(--on-tertiary-container);
  --icon-fill: 1;
}

.value {
  display: block;
  color: var(--primary);
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}

.date {
  flex: none;
  align-self: flex-start;
  margin-top: 2px;
}
</style>
