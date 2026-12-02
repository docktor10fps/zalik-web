<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'

import { ApiError } from '@/api/client'
import ActivityHeatmap from '@/components/ActivityHeatmap.vue'
import ConfirmDialog from '@/components/ConfirmDialog.vue'
import PersonalRecords from '@/components/PersonalRecords.vue'
import ProfileCard from '@/components/ProfileCard.vue'
import StatTiles from '@/components/StatTiles.vue'
import TopBar from '@/components/TopBar.vue'
import { useFriendsStore } from '@/stores/friends'
import type { Stats } from '@/stores/stats'
import { formatDate } from '@/utils/format'

// the route names the user; the friendship row (needed to unfriend) comes from my list
const props = defineProps<{ id: string }>()

const store = useFriendsStore()
const router = useRouter()

const userId = computed(() => Number(props.id))
const friendship = computed(() =>
  store.items.find((item) => item.status === 'accepted' && item.user.id === userId.value),
)

const stats = ref<Stats | null>(null)
const state = ref<'loading' | 'ready' | 'missing' | 'failed'>('loading')

async function load() {
  state.value = 'loading'

  try {
    await store.ensureLoaded()

    if (!friendship.value) {
      state.value = 'missing'
      return
    }

    stats.value = await store.statsOf(userId.value)
    state.value = 'ready'
  } catch (error) {
    // 403: the friendship ended between loading the list and asking for the stats
    state.value = error instanceof ApiError && error.status === 403 ? 'missing' : 'failed'
  }
}

onMounted(load)

const confirmingRemove = ref(false)
const removing = ref(false)
const removeError = ref('')

async function unfriend() {
  if (!friendship.value) return

  removeError.value = ''
  removing.value = true

  try {
    await store.remove(friendship.value.id)
    await router.push({ name: 'friends' })
  } catch {
    removeError.value = 'Не вдалося видалити з друзів. Спробуйте ще раз.'
  } finally {
    removing.value = false
  }
}
</script>

<template>
  <TopBar title="Профіль друга" :back="{ name: 'friends' }" />

  <p v-if="state === 'loading'" class="notice">Завантаження…</p>

  <div v-else-if="state === 'failed'" class="notice">
    <p>Не вдалося завантажити профіль.</p>
    <button class="btn btn-text" type="button" @click="load">Спробувати ще раз</button>
  </div>

  <p v-else-if="state === 'missing' || !friendship || !stats" class="notice">
    Цієї людини немає серед твоїх друзів.
  </p>

  <template v-else>
    <ProfileCard :name="friendship.user.name">
      <p>{{ friendship.user.email }}</p>
      <p>У друзях з {{ formatDate(friendship.accepted_at ?? friendship.created_at) }}</p>
    </ProfileCard>

    <section class="panel">
      <h2 class="panel-title">Активність</h2>
      <ActivityHeatmap v-bind="stats.activity" />
    </section>

    <h2 class="section-title">Цей місяць</h2>
    <StatTiles :totals="stats.totals.month" />

    <h2 class="section-title">За весь час</h2>
    <StatTiles :totals="stats.totals.all_time" />

    <h2 class="section-title">Рекорди</h2>
    <PersonalRecords :records="stats.records" :linked="false" />

    <p v-if="removeError" class="form-error" role="alert">{{ removeError }}</p>

    <button class="btn btn-text danger" type="button" :disabled="removing" @click="confirmingRemove = true">
      <span class="icon" aria-hidden="true">person_remove</span>
      Видалити з друзів
    </button>

    <ConfirmDialog
      v-model:open="confirmingRemove"
      title="Видалити з друзів?"
      :text="`${friendship.user.name} зникне з твоїх друзів, і ви більше не бачитимете статистику одне одного.`"
      confirm-label="Видалити"
      @confirm="unfriend"
    />
  </template>
</template>

<style scoped>
.form-error {
  margin-top: 24px;
}

.danger {
  width: 100%;
  min-height: 56px;
  margin-top: 24px;
  color: var(--error);
}
</style>
