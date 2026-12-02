import { ref, watch } from 'vue'
import { defineStore } from 'pinia'

import { type Paginated, api } from '@/api/client'
import { useAuthStore } from '@/stores/auth'
import type { Exercise, ExerciseMetric } from '@/stores/exercises'
import type { Workout } from '@/stores/workouts'

// a finished or ongoing workout is a "workout session" in the API

// only the metrics the exercise measures are sent; the rest stay null
export type SetValues = Partial<Record<ExerciseMetric, number>>

export interface SessionSet extends Record<ExerciseMetric, number | null> {
  id: number
  exercise_id: number
  exercise?: Exercise
}

export interface WorkoutSession {
  id: number
  workout_id: number | null
  // the list sends only id and name; one session also brings the plan's exercises
  workout?: (Pick<Workout, 'id' | 'name'> & Partial<Pick<Workout, 'exercises'>>) | null
  started_at: string
  finished_at: string | null
  notes: string | null
  sets_count?: number
  sets?: SessionSet[]
}

export const useSessionsStore = defineStore('sessions', () => {
  const auth = useAuthStore()
  // the workout that was started but not finished yet
  const active = ref<WorkoutSession | null>(null)
  const activeLoaded = ref(false)

  watch(
    () => auth.user?.id,
    () => {
      active.value = null
      activeLoaded.value = false
    },
  )

  // one page of the history, newest first
  async function list(page: number) {
    return api.get<Paginated<WorkoutSession>>(`/workout-sessions?page=${page}`)
  }

  // the API has no "unfinished" filter yet; an unfinished workout is the newest, so the first page is enough
  async function loadActive() {
    const page = await list(1)
    active.value = page.data.find((session) => session.finished_at === null) ?? null
    activeLoaded.value = true
  }

  async function ensureActive() {
    if (!activeLoaded.value) await loadActive()
  }

  // keeps `active` right after a screen loaded or changed a session
  function sync(session: WorkoutSession) {
    if (!session.finished_at) active.value = session
    else if (active.value?.id === session.id) active.value = null
  }

  async function start(workoutId: number | null) {
    const { workout_session } = await api.post<{ workout_session: WorkoutSession }>(
      '/workout-sessions',
      workoutId ? { workout_id: workoutId } : {},
    )
    active.value = workout_session

    return workout_session
  }

  async function fetchOne(id: number) {
    return (await api.get<{ workout_session: WorkoutSession }>(`/workout-sessions/${id}`)).workout_session
  }

  async function saveNotes(id: number, notes: string | null) {
    return (await api.put<{ workout_session: WorkoutSession }>(`/workout-sessions/${id}`, { notes }))
      .workout_session
  }

  async function finish(id: number) {
    const { workout_session } = await api.post<{ workout_session: WorkoutSession }>(
      `/workout-sessions/${id}/finish`,
    )
    sync(workout_session)

    return workout_session
  }

  async function remove(id: number) {
    await api.delete(`/workout-sessions/${id}`)

    if (active.value?.id === id) active.value = null
  }

  async function addSet(sessionId: number, exerciseId: number, values: SetValues) {
    return (
      await api.post<{ set: SessionSet }>(`/workout-sessions/${sessionId}/sets`, {
        exercise_id: exerciseId,
        ...values,
      })
    ).set
  }

  async function updateSet(id: number, values: SetValues) {
    return (await api.put<{ set: SessionSet }>(`/session-sets/${id}`, values)).set
  }

  async function removeSet(id: number) {
    await api.delete(`/session-sets/${id}`)
  }

  return {
    active,
    activeLoaded,
    list,
    loadActive,
    ensureActive,
    sync,
    start,
    fetchOne,
    saveNotes,
    finish,
    remove,
    addSet,
    updateSet,
    removeSet,
  }
})
