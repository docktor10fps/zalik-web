import { ref } from 'vue'
import { useRouter } from 'vue-router'

import { useSessionsStore } from '@/stores/sessions'

// starting a workout from Home or from a plan card works the same way
export function useStartWorkout() {
  const sessions = useSessionsStore()
  const router = useRouter()

  const starting = ref(false)
  const error = ref('')
  // an unfinished workout already exists: offer to continue it instead of starting a second one
  const askContinue = ref(false)

  async function start(workoutId: number | null) {
    error.value = ''
    starting.value = true

    try {
      await sessions.ensureActive()

      if (sessions.active) {
        askContinue.value = true
        return
      }

      const session = await sessions.start(workoutId)
      await router.push({ name: 'workout', params: { id: session.id } })
    } catch {
      error.value = 'Не вдалося почати тренування. Спробуйте ще раз.'
    } finally {
      starting.value = false
    }
  }

  function continueActive() {
    if (sessions.active) router.push({ name: 'workout', params: { id: sessions.active.id } })
  }

  return { starting, error, askContinue, start, continueActive }
}
