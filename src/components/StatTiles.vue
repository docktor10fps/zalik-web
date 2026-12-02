<script setup lang="ts">
import { computed } from 'vue'

import type { Totals } from '@/stores/stats'
import { formatDistance, formatDurationWords, formatVolume } from '@/utils/format'
import { plural } from '@/utils/plural'

const props = defineProps<{ totals: Totals }>()

const tiles = computed(() => {
  const { sessions, volume_kg, distance_m, duration_seconds } = props.totals

  return [
    {
      icon: 'calendar_month',
      label: plural(sessions, ['Тренування', 'Тренування', 'Тренувань']),
      value: String(sessions),
    },
    { icon: 'fitness_center', label: 'Піднято', value: formatVolume(volume_kg) },
    { icon: 'route', label: 'Дистанція', value: formatDistance(distance_m) },
    // formatDurationWords rounds up to a minute, which would turn "nothing yet" into "1 хв"
    { icon: 'timer', label: 'Час', value: duration_seconds ? formatDurationWords(duration_seconds) : '0 хв' },
  ]
})
</script>

<template>
  <ul class="tiles">
    <li v-for="tile in tiles" :key="tile.icon" class="tile">
      <span class="icon" aria-hidden="true">{{ tile.icon }}</span>
      <span class="label">{{ tile.label }}</span>
      <strong class="value">{{ tile.value }}</strong>
    </li>
  </ul>
</template>

<style scoped>
.tiles {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
  margin: 0;
  padding: 0;
  list-style: none;
}

@media (min-width: 600px) {
  .tiles {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }
}

.tile {
  display: grid;
  gap: 2px;
  padding: 16px;
  border-radius: var(--shape-l);
  background: var(--surface-container);
}

.icon {
  margin-bottom: 8px;
  color: var(--primary);
}

.label {
  color: var(--on-surface-variant);
  font-size: 14px;
}

.value {
  font-size: 24px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  line-height: 1.2;
  overflow-wrap: anywhere;
}
</style>
