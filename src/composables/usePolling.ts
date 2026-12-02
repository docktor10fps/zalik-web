import { onBeforeUnmount, onMounted } from 'vue'

// keeps data that other people change (friend requests now, notifications later) fresh without
// WebSockets: once on mount, then every `everyMs` while the tab is visible, and right away when
// the user comes back to the tab. A hidden tab sends nothing.
export function usePolling(refresh: () => Promise<unknown>, everyMs: number) {
  let timer: ReturnType<typeof setInterval> | undefined

  // the caller shows what it already has, so a failed refresh just waits for the next one
  const run = () => refresh().catch(() => {})

  function start() {
    stop()
    timer = setInterval(run, everyMs)
  }

  function stop() {
    clearInterval(timer)
    timer = undefined
  }

  function onVisibilityChange() {
    if (document.hidden) {
      stop()
    } else {
      run()
      start()
    }
  }

  onMounted(() => {
    run()
    if (!document.hidden) start()
    document.addEventListener('visibilitychange', onVisibilityChange)
  })

  onBeforeUnmount(() => {
    stop()
    document.removeEventListener('visibilitychange', onVisibilityChange)
  })
}
