<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'

import { usePolling } from '@/composables/usePolling'
import { useFriendsStore } from '@/stores/friends'

// requests come from other people, so the nav checks for them in the background
const FRIENDS_REFRESH_MS = 60_000

const items = [
  { name: 'home', label: 'Головна', icon: 'home' },
  { name: 'plans', label: 'Тренування', icon: 'checklist' },
  { name: 'history', label: 'Історія', icon: 'history' },
  { name: 'friends', label: 'Друзі', icon: 'group' },
  { name: 'profile', label: 'Профіль', icon: 'person' },
]

const route = useRoute()

// nested screens like plans/exercises keep their parent tab highlighted
const activeTab = computed(() => route.meta.tab ?? route.name)

const friends = useFriendsStore()

usePolling(friends.load, FRIENDS_REFRESH_MS)

// a number on a tab's icon, keyed by the tab's route name; another badge is one more line here
const badges = computed<Partial<Record<string, number>>>(() => ({
  friends: friends.incoming.length,
}))

function badgeText(count: number) {
  return count > 99 ? '99+' : String(count)
}
</script>

<template>
  <div class="app">
    <main class="page">
      <!-- keyed by path: /workout/6 → /workout/8 mounts a fresh screen instead of reusing the old one with its data -->
      <RouterView :key="route.path" />
    </main>

    <nav class="nav" aria-label="Основна навігація">
      <RouterLink
        v-for="item in items"
        :key="item.name"
        :to="{ name: item.name }"
        class="nav-item"
        :class="{ active: activeTab === item.name }"
        :aria-label="badges[item.name] ? `${item.label}, нових: ${badges[item.name]}` : undefined"
      >
        <span class="indicator">
          <span class="icon" aria-hidden="true">{{ item.icon }}</span>
          <span v-if="badges[item.name]" class="badge" aria-hidden="true">
            {{ badgeText(badges[item.name]!) }}
          </span>
        </span>
        <span class="label">{{ item.label }}</span>
      </RouterLink>
    </nav>
  </div>
</template>

<style scoped>
.page {
  width: 100%;
  max-width: 720px;
  margin: 0 auto;
  padding: 24px 16px calc(112px + env(safe-area-inset-bottom));
}

.nav {
  position: fixed;
  inset: auto 0 0;
  display: grid;
  /* one equal column per item, however many tabs there are */
  grid-auto-columns: 1fr;
  grid-auto-flow: column;
  padding: 12px 8px calc(16px + env(safe-area-inset-bottom));
  background: var(--surface-container);
}

.nav-item {
  display: grid;
  justify-items: center;
  gap: 4px;
  color: var(--on-surface-variant);
  font-size: 12px;
  font-weight: 500;
  text-decoration: none;
}

.indicator {
  position: relative;
  display: grid;
  place-items: center;
  width: 64px;
  height: 32px;
  border-radius: var(--shape-full);
  transition:
    background-color 200ms var(--emphasized),
    width 300ms var(--spring);
}

/* the M3 large badge: hangs off the icon's top-right corner and widens to the right for "12", "99+" */
.badge {
  position: absolute;
  top: 0;
  left: calc(50% + 4px);
  min-width: 16px;
  height: 16px;
  padding: 0 4px;
  border-radius: var(--shape-full);
  background: var(--error);
  color: var(--on-error);
  font-size: 11px;
  font-weight: 600;
  line-height: 16px;
  text-align: center;
}

.active {
  color: var(--on-surface);
  font-weight: 700;
}

.active .indicator {
  background: var(--secondary-container);
  color: var(--on-secondary-container);
  --icon-fill: 1;
}

@media (min-width: 840px) {
  .page {
    padding: 40px 32px;
  }

  .app {
    padding-left: 96px;
  }

  .nav {
    inset: 0 auto 0 0;
    grid-template-columns: 96px;
    grid-auto-flow: row;
    align-content: center;
    gap: 16px;
    padding: 16px 0;
  }
}
</style>
