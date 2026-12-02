import { onBeforeUnmount, ref } from 'vue'

// the current time as a ref that ticks every second, for live timers
export function useNow() {
  const now = ref(Date.now())
  const timer = setInterval(() => (now.value = Date.now()), 1000)

  onBeforeUnmount(() => clearInterval(timer))

  return now
}
