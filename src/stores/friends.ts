import { computed, ref, watch } from 'vue'
import { defineStore } from 'pinia'

import { api } from '@/api/client'
import { useAuthStore } from '@/stores/auth'
import type { Stats } from '@/stores/stats'

export interface Friend {
  id: number
  name: string
  email: string
}

export interface Friendship {
  id: number
  status: 'pending' | 'accepted'
  // true when the request came to me, false when I sent it
  incoming: boolean
  // the person on the other side
  user: Friend
  accepted_at: string | null
  created_at: string
}

export const useFriendsStore = defineStore('friends', () => {
  const auth = useAuthStore()
  const items = ref<Friendship[]>([])
  const loaded = ref(false)
  // bumped by every change I make, so a list fetched before it cannot bring the old state back
  let changes = 0

  // one list from the server, split the way the screen and the nav badge need it
  const incoming = computed(() => items.value.filter((item) => item.status === 'pending' && item.incoming))
  const friends = computed(() => items.value.filter((item) => item.status === 'accepted'))
  const outgoing = computed(() => items.value.filter((item) => item.status === 'pending' && !item.incoming))

  watch(
    () => auth.user?.id,
    () => {
      items.value = []
      loaded.value = false
      changes++
    },
  )

  async function load() {
    const startedAt = changes
    const { friendships } = await api.get<{ friendships: Friendship[] }>('/friendships')

    // e.g. a background refresh left before I accepted a request and came back after:
    // its answer is older than what I see, so ask again instead of showing it
    if (startedAt !== changes) return load()

    items.value = friendships
    loaded.value = true
  }

  async function ensureLoaded() {
    if (!loaded.value) await load()
  }

  // asking someone who already asked you accepts their request, so the answer may replace an item
  async function request(email: string) {
    const { friendship } = await api.post<{ friendship: Friendship }>('/friendships', { email })
    changes++
    items.value = [friendship, ...items.value.filter((item) => item.id !== friendship.id)]

    return friendship
  }

  async function accept(id: number) {
    const { friendship } = await api.post<{ friendship: Friendship }>(`/friendships/${id}/accept`)
    changes++
    items.value = items.value.map((item) => (item.id === id ? friendship : item))
  }

  // declines a request, cancels my own or unfriends: on the server all three end the same way
  async function remove(id: number) {
    await api.delete(`/friendships/${id}`)
    changes++
    items.value = items.value.filter((item) => item.id !== id)
  }

  async function statsOf(userId: number) {
    return (await api.get<{ stats: Stats }>(`/users/${userId}/stats`)).stats
  }

  return {
    items,
    loaded,
    incoming,
    friends,
    outgoing,
    load,
    ensureLoaded,
    request,
    accept,
    remove,
    statsOf,
  }
})
