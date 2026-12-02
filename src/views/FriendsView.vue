<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { storeToRefs } from 'pinia'

import { ApiError } from '@/api/client'
import TextField from '@/components/TextField.vue'
import UserAvatar from '@/components/UserAvatar.vue'
import { useAuthStore } from '@/stores/auth'
import { useFriendsStore } from '@/stores/friends'
import { formatDate } from '@/utils/format'

const auth = useAuthStore()
const store = useFriendsStore()
const { items, loaded, incoming, friends, outgoing } = storeToRefs(store)

const failed = ref(false)

async function load() {
  failed.value = false

  try {
    await store.load()
  } catch {
    failed.value = true
  }
}

// requests arrive while I am elsewhere, so the tab asks the server afresh every time
onMounted(load)

const email = ref('')
const emailError = ref('')
const formError = ref('')
const sentNote = ref('')
const sending = ref(false)
// the row whose button was pressed, so only its buttons wait
const busyId = ref<number | null>(null)

function networkText(error: unknown) {
  return error instanceof ApiError && error.status !== 0
    ? 'Щось пішло не так. Спробуйте ще раз.'
    : 'Не вдалося зʼєднатися із сервером. Спробуйте ще раз.'
}

function validate(value: string) {
  if (!/^\S+@\S+\.\S+$/.test(value)) return 'Введіть коректний email'
  if (value.toLowerCase() === auth.user?.email.toLowerCase()) return 'Це ваш власний email'

  return ''
}

// 409 means the pair already exists; my list says which way, if it is fresh enough to know
function conflictText(value: string) {
  const existing = items.value.find((item) => item.user.email.toLowerCase() === value.toLowerCase())

  if (!existing) return 'Ви вже друзі або запит уже надіслано'

  return existing.status === 'accepted' ? 'Ви вже друзі' : 'Запит уже надіслано'
}

async function add() {
  const value = email.value.trim()

  sentNote.value = ''
  formError.value = ''
  emailError.value = validate(value)

  if (emailError.value) return

  sending.value = true

  try {
    const friendship = await store.request(value)

    email.value = ''
    // asking someone who already asked me makes us friends at once
    sentNote.value =
      friendship.status === 'accepted'
        ? `${friendship.user.name} тепер у твоїх друзях`
        : `Запит надіслано: ${friendship.user.name}`
  } catch (error) {
    if (error instanceof ApiError && error.status === 422) emailError.value = 'Користувача з таким email немає'
    else if (error instanceof ApiError && error.status === 409) emailError.value = conflictText(value)
    else formError.value = networkText(error)
  } finally {
    sending.value = false
  }
}

// accept, decline and cancel all work on one row and fail the same way
async function act(id: number, action: (id: number) => Promise<void>) {
  sentNote.value = ''
  formError.value = ''
  busyId.value = id

  try {
    await action(id)
  } catch (error) {
    // the other side may have cancelled or answered meanwhile; a fresh list shows what is left
    if (error instanceof ApiError && (error.status === 403 || error.status === 404)) {
      formError.value = 'Цей запит уже неактуальний.'
      await load()
    } else {
      formError.value = networkText(error)
    }
  } finally {
    busyId.value = null
  }
}
</script>

<template>
  <h1>Друзі</h1>

  <form class="add" novalidate @submit.prevent="add">
    <TextField
      v-model="email"
      label="Email друга"
      type="email"
      inputmode="email"
      autocomplete="off"
      :error="emailError"
    />
    <button class="btn btn-filled" type="submit" :disabled="sending">
      <span class="icon" aria-hidden="true">person_add</span>
      Додати
    </button>
  </form>

  <p v-if="sentNote" class="sent" role="status">
    <span class="icon" aria-hidden="true">check</span>
    {{ sentNote }}
  </p>
  <p v-if="formError" class="form-error" role="alert">{{ formError }}</p>

  <div v-if="failed && !loaded" class="notice">
    <p>Не вдалося завантажити друзів.</p>
    <button class="btn btn-text" type="button" @click="load">Спробувати ще раз</button>
  </div>

  <p v-else-if="!loaded" class="notice">Завантаження…</p>

  <template v-else>
    <template v-if="incoming.length">
      <h2 class="section-title">Запити в друзі</h2>
      <ul class="group">
        <li v-for="item in incoming" :key="item.id">
          <div class="group-row person">
            <UserAvatar :name="item.user.name" />
            <span class="group-row-text">
              <strong>{{ item.user.name }}</strong>
              <small>{{ item.user.email }}</small>
            </span>
            <button
              class="icon-btn accept"
              type="button"
              :disabled="busyId === item.id"
              :aria-label="`Прийняти запит: ${item.user.name}`"
              @click="act(item.id, store.accept)"
            >
              <span class="icon" aria-hidden="true">check</span>
            </button>
            <button
              class="icon-btn"
              type="button"
              :disabled="busyId === item.id"
              :aria-label="`Відхилити запит: ${item.user.name}`"
              @click="act(item.id, store.remove)"
            >
              <span class="icon" aria-hidden="true">close</span>
            </button>
          </div>
        </li>
      </ul>
    </template>

    <h2 class="section-title">Мої друзі</h2>
    <ul v-if="friends.length" class="group">
      <li v-for="item in friends" :key="item.id">
        <RouterLink class="group-row person" :to="{ name: 'friend', params: { id: item.user.id } }">
          <UserAvatar :name="item.user.name" />
          <span class="group-row-text">
            <strong>{{ item.user.name }}</strong>
            <small>У друзях з {{ formatDate(item.accepted_at ?? item.created_at) }}</small>
          </span>
          <span class="icon chevron" aria-hidden="true">chevron_right</span>
        </RouterLink>
      </li>
    </ul>
    <p v-else class="empty-hint">
      Додай друга за email — і ви бачитимете активність, підсумки та рекорди одне одного.
    </p>

    <template v-if="outgoing.length">
      <h2 class="section-title">Надіслані запити</h2>
      <ul class="group">
        <li v-for="item in outgoing" :key="item.id">
          <div class="group-row person">
            <UserAvatar :name="item.user.name" />
            <span class="group-row-text">
              <strong>{{ item.user.name }}</strong>
              <small>{{ item.user.email }}</small>
            </span>
            <button
              class="icon-btn"
              type="button"
              :disabled="busyId === item.id"
              :aria-label="`Скасувати запит: ${item.user.name}`"
              @click="act(item.id, store.remove)"
            >
              <span class="icon" aria-hidden="true">close</span>
            </button>
          </div>
        </li>
      </ul>
    </template>
  </template>
</template>

<style scoped>
h1 {
  font-size: 40px;
  font-weight: 700;
  font-stretch: 110%;
  line-height: 1.15;
  letter-spacing: -0.01em;
}

/* the field takes the room, the button keeps its size and stays level with the field's top */
.add {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: start;
  gap: 8px;
  margin-top: 24px;
}

.add .btn {
  min-height: 60px;
  padding: 0 20px 0 16px;
}

.sent {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 12px 4px 0;
  color: var(--primary);
  font-size: 14px;
  font-weight: 600;
}

.form-error {
  margin-top: 12px;
}

.person {
  padding-left: 16px;
}

.accept,
.accept:hover:not(:disabled) {
  background: var(--primary-container);
  color: var(--on-primary-container);
}

.chevron {
  color: var(--on-surface-variant);
}
</style>
