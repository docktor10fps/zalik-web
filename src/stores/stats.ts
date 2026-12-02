import { ref, watch } from 'vue'
import { defineStore } from 'pinia'

import { api } from '@/api/client'
import { useAuthStore } from '@/stores/auth'

export interface Totals {
  sessions: number
  sets: number
  // reps × weight over every set that has both
  volume_kg: number
  distance_m: number
  // finished workouts only
  duration_seconds: number
}

// a day with at least one workout; days are counted in Kyiv time on the server
export interface ActivityDay {
  date: string
  sessions: number
  sets: number
}

export interface Activity {
  // the Monday the heatmap starts on, and today; both "YYYY-MM-DD"
  from: string
  today: string
  days: ActivityDay[]
}

// one block per section on the server; a new section there is a new field here
export interface Stats {
  activity: Activity
  totals: Record<'month' | 'all_time', Totals>
}

export const useStatsStore = defineStore('stats', () => {
  const auth = useAuthStore()
  const stats = ref<Stats | null>(null)

  watch(
    () => auth.user?.id,
    () => {
      stats.value = null
    },
  )

  // the previous numbers stay on screen while fresh ones load, so Home does not blink on every visit
  async function load() {
    stats.value = (await api.get<{ stats: Stats }>('/stats')).stats
  }

  return { stats, load }
})
