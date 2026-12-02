<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'

import { ApiError } from '@/api/client'
import ConfirmDialog from '@/components/ConfirmDialog.vue'
import ExercisePicker from '@/components/ExercisePicker.vue'
import SetForm from '@/components/SetForm.vue'
import TopBar from '@/components/TopBar.vue'
import { useNow } from '@/composables/useNow'
import type { Exercise } from '@/stores/exercises'
import { type SessionSet, type SetValues, type WorkoutSession, useSessionsStore } from '@/stores/sessions'
import { formatDuration, formatSet, formatTime } from '@/utils/format'
import { plural } from '@/utils/plural'

// `from` is the screen it was opened from: Back, Delete and the button under a finished workout lead there
const props = withDefaults(defineProps<{ id: string; from?: 'home' | 'history' }>(), { from: 'home' })

const sessions = useSessionsStore()
const router = useRouter()
const now = useNow()

const session = ref<WorkoutSession | null>(null)
const sets = ref<SessionSet[]>([])
// exercises outside the plan, in the order they first appeared
const extra = ref<Exercise[]>([])
const notes = ref('')
const state = ref<'loading' | 'ready' | 'missing'>('loading')

const editingSetId = ref<number | null>(null)
// the exercise or set whose request is running, so only that form is disabled
const busy = ref<string | null>(null)
const errors = reactive<Record<number, string>>({})
const pageError = ref('')
const notesState = ref<'saved' | 'saving' | 'failed'>('saved')

const picking = ref(false)
const confirmingFinish = ref(false)
const confirmingDelete = ref(false)

onMounted(async () => {
  try {
    const loaded = await sessions.fetchOne(Number(props.id))
    const planned = new Set(loaded.workout?.exercises?.map((item) => item.exercise.id))

    session.value = loaded
    sets.value = loaded.sets ?? []
    notes.value = loaded.notes ?? ''

    for (const set of sets.value) {
      if (set.exercise && !planned.has(set.exercise_id) && !extra.value.some((e) => e.id === set.exercise_id)) {
        extra.value.push(set.exercise)
      }
    }

    sessions.sync(loaded)
    state.value = 'ready'
  } catch {
    state.value = 'missing'
  }
})

const isFinished = computed(() => Boolean(session.value?.finished_at))
const title = computed(() => session.value?.workout?.name ?? 'Тренування без плану')

const duration = computed(() => {
  if (!session.value) return ''

  const end = session.value.finished_at ? Date.parse(session.value.finished_at) : now.value

  return formatDuration(Math.max(0, Math.floor((end - Date.parse(session.value.started_at)) / 1000)))
})

interface Lane {
  exercise: Exercise
  planned: number | null
  sets: SessionSet[]
}

// one card per exercise: the plan's exercises first, then the ones added on the go
const lanes = computed<Lane[]>(() => {
  const planned = (session.value?.workout?.exercises ?? []).map((item) => ({
    exercise: item.exercise,
    planned: item.planned_sets as number | null,
  }))
  const added = extra.value.map((exercise) => ({ exercise, planned: null }))

  return [...planned, ...added].map((lane) => ({
    ...lane,
    sets: sets.value.filter((set) => set.exercise_id === lane.exercise.id),
  }))
})

const laneIds = computed(() => lanes.value.map((lane) => lane.exercise.id))

function progress(lane: Lane) {
  const done = lane.sets.length

  if (lane.planned) return `${done} з ${lane.planned} ${plural(lane.planned, ['підходу', 'підходів', 'підходів'])}`

  return done ? `${done} ${plural(done, ['підхід', 'підходи', 'підходів'])}` : 'Ще без підходів'
}

function errorText(error: unknown) {
  if (!(error instanceof ApiError) || error.status === 0) {
    return 'Не вдалося зʼєднатися із сервером. Спробуйте ще раз.'
  }

  return error.status === 422 ? 'Сервер не прийняв ці значення. Перевірте їх.' : 'Щось пішло не так. Спробуйте ще раз.'
}

async function addSet(exercise: Exercise, values: SetValues) {
  busy.value = `exercise-${exercise.id}`
  errors[exercise.id] = ''

  try {
    const set = await sessions.addSet(session.value!.id, exercise.id, values)
    sets.value.push({ ...set, exercise })
  } catch (error) {
    errors[exercise.id] = errorText(error)
  } finally {
    busy.value = null
  }
}

async function updateSet(set: SessionSet, values: SetValues) {
  busy.value = `set-${set.id}`
  errors[set.exercise_id] = ''

  try {
    const updated = await sessions.updateSet(set.id, values)
    sets.value = sets.value.map((item) => (item.id === set.id ? { ...updated, exercise: set.exercise } : item))
    editingSetId.value = null
  } catch (error) {
    errors[set.exercise_id] = errorText(error)
  } finally {
    busy.value = null
  }
}

async function removeSet(set: SessionSet) {
  busy.value = `set-${set.id}`
  errors[set.exercise_id] = ''

  try {
    await sessions.removeSet(set.id)
    sets.value = sets.value.filter((item) => item.id !== set.id)
    editingSetId.value = null
  } catch (error) {
    errors[set.exercise_id] = errorText(error)
  } finally {
    busy.value = null
  }
}

function pick(exercises: Exercise[]) {
  extra.value.push(...exercises)
}

// saved when the field loses focus, if the text changed
async function saveNotes() {
  notesState.value = 'saving'

  try {
    await sessions.saveNotes(session.value!.id, notes.value.trim() || null)
    notesState.value = 'saved'
  } catch {
    notesState.value = 'failed'
  }
}

async function finish() {
  pageError.value = ''

  try {
    const finished = await sessions.finish(session.value!.id)
    session.value = { ...session.value!, finished_at: finished.finished_at }
    window.scrollTo({ top: 0, behavior: 'smooth' })
  } catch (error) {
    pageError.value = errorText(error)
  }
}

async function removeSession() {
  pageError.value = ''

  try {
    await sessions.remove(session.value!.id)
    await router.push({ name: props.from })
  } catch (error) {
    pageError.value = errorText(error)
  }
}
</script>

<template>
  <TopBar :title="session ? title : 'Тренування'" :back="{ name: from }" />

  <p v-if="state === 'loading'" class="notice">Завантаження…</p>
  <p v-else-if="state === 'missing'" class="notice">Не вдалося відкрити це тренування.</p>

  <template v-else-if="session">
    <div class="meta">
      <span class="timer" :class="{ live: !isFinished }">
        <span class="icon" aria-hidden="true">timer</span>
        <span class="timer-value">{{ duration }}</span>
      </span>
      <span class="started">Почато о {{ formatTime(session.started_at) }}</span>
    </div>

    <section v-if="isFinished" class="finished" role="status">
      <span class="finished-icon"><span class="icon" aria-hidden="true">check</span></span>
      <span>
        <strong>Тренування завершено</strong>
        <small>
          {{ sets.length }} {{ plural(sets.length, ['підхід', 'підходи', 'підходів']) }} за {{ duration }}
        </small>
      </span>
    </section>

    <section
      v-for="lane in lanes"
      :key="lane.exercise.id"
      class="lane"
      :class="{ done: lane.planned !== null && lane.sets.length >= lane.planned }"
    >
      <header class="lane-head">
        <span class="lane-text">
          <strong>{{ lane.exercise.name }}</strong>
          <small>{{ progress(lane) }}</small>
        </span>
        <span class="lane-check" aria-hidden="true"><span class="icon">check</span></span>
      </header>

      <ol v-if="lane.sets.length" class="sets">
        <li v-for="(set, index) in lane.sets" :key="set.id">
          <!-- outlined, with its number, so it can't be mistaken for the form that adds a set -->
          <div v-if="editingSetId === set.id" class="set-edit">
            <span class="set-edit-title">Підхід {{ index + 1 }}</span>
            <SetForm
              :metrics="lane.exercise.metrics"
              :initial="set"
              editing
              :busy="busy === `set-${set.id}`"
              @submit="updateSet(set, $event)"
              @cancel="editingSetId = null"
              @remove="removeSet(set)"
            />
          </div>
          <button
            v-else
            class="set-row"
            type="button"
            :aria-label="`Підхід ${index + 1}: ${formatSet(set)}. Змінити`"
            @click="editingSetId = set.id"
          >
            <span class="set-number" aria-hidden="true">{{ index + 1 }}</span>
            <span class="set-value">{{ formatSet(set) }}</span>
            <span class="icon" aria-hidden="true">edit</span>
          </button>
        </li>
      </ol>

      <SetForm
        v-if="!isFinished"
        :metrics="lane.exercise.metrics"
        :initial="lane.sets.at(-1)"
        :busy="busy === `exercise-${lane.exercise.id}`"
        @submit="addSet(lane.exercise, $event)"
      />

      <p v-if="errors[lane.exercise.id]" class="form-error" role="alert">{{ errors[lane.exercise.id] }}</p>
    </section>

    <p v-if="!lanes.length" class="empty-hint">
      У тренуванні ще немає вправ. Додай першу й записуй підходи.
    </p>

    <button v-if="!isFinished" class="btn btn-tonal wide" type="button" @click="picking = true">
      <span class="icon" aria-hidden="true">add</span>
      Додати вправу
    </button>

    <label class="notes">
      <span>Нотатка</span>
      <textarea
        v-model="notes"
        rows="3"
        maxlength="5000"
        placeholder="Як пройшло тренування?"
        @change="saveNotes"
      />
      <small v-if="notesState === 'saving'">Зберігаю…</small>
      <small v-else-if="notesState === 'failed'" class="failed">Не вдалося зберегти нотатку.</small>
    </label>

    <p v-if="pageError" class="form-error" role="alert">{{ pageError }}</p>

    <button
      v-if="!isFinished"
      class="btn btn-filled wide"
      type="button"
      @click="confirmingFinish = true"
    >
      <span class="icon" aria-hidden="true">check</span>
      Завершити тренування
    </button>
    <RouterLink v-else class="btn btn-filled wide" :to="{ name: from }">
      {{ from === 'history' ? 'До історії' : 'На головну' }}
    </RouterLink>

    <button class="btn btn-text danger wide" type="button" @click="confirmingDelete = true">
      <span class="icon" aria-hidden="true">delete</span>
      Видалити тренування
    </button>
  </template>

  <ExercisePicker v-model:open="picking" :added="laneIds" added-label="Вже в тренуванні" @pick="pick" />

  <ConfirmDialog
    v-model:open="confirmingFinish"
    title="Завершити тренування?"
    :text="`Записано ${sets.length} ${plural(sets.length, ['підхід', 'підходи', 'підходів'])} за ${duration}.`"
    confirm-label="Завершити"
    @confirm="finish"
  />

  <ConfirmDialog
    v-model:open="confirmingDelete"
    title="Видалити тренування?"
    text="Усі записані підходи цього тренування зникнуть назавжди."
    confirm-label="Видалити"
    @confirm="removeSession"
  />
</template>

<style scoped>
.meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 12px;
  margin-top: 12px;
}

.timer {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 14px 6px 10px;
  border-radius: var(--shape-full);
  background: var(--surface-container-high);
  color: var(--on-surface-variant);
  font-weight: 700;
}

.timer.live {
  background: var(--primary-container);
  color: var(--on-primary-container);
}

.timer .icon {
  font-size: 20px;
}

.timer-value {
  font-variant-numeric: tabular-nums;
}

.started {
  color: var(--on-surface-variant);
  font-size: 14px;
}

.finished {
  display: flex;
  align-items: center;
  gap: 16px;
  margin-top: 16px;
  padding: 20px;
  border-radius: var(--shape-xl);
  background: var(--primary-container);
  color: var(--on-primary-container);
}

.finished-icon {
  display: grid;
  flex: none;
  place-items: center;
  width: 48px;
  height: 48px;
  border-radius: var(--shape-full);
  background: var(--primary);
  color: var(--on-primary);
  --icon-fill: 1;
}

.finished strong,
.finished small {
  display: block;
}

.finished strong {
  font-size: 18px;
}

.lane {
  display: grid;
  gap: 8px;
  margin-top: 12px;
  padding: 16px;
  border-radius: var(--shape-l);
  background: var(--surface-container);
}

.lane-head {
  display: flex;
  align-items: center;
  gap: 12px;
}

.lane-text {
  flex: 1;
  min-width: 0;
}

.lane-text strong,
.lane-text small {
  display: block;
  overflow-wrap: anywhere;
}

.lane-text strong {
  font-size: 18px;
  font-weight: 700;
}

.lane-text small {
  color: var(--on-surface-variant);
  font-size: 14px;
}

/* the check pops in once the planned number of sets is reached */
.lane-check {
  display: grid;
  flex: none;
  place-items: center;
  width: 32px;
  height: 32px;
  border-radius: var(--shape-full);
  background: var(--primary);
  color: var(--on-primary);
  opacity: 0;
  transform: scale(0.4);
  transition:
    opacity 150ms linear,
    transform 300ms var(--spring);
}

.lane-check .icon {
  font-size: 20px;
}

.lane.done .lane-check {
  opacity: 1;
  transform: none;
}

.lane.done .lane-text small {
  color: var(--primary);
  font-weight: 600;
}

.sets {
  display: grid;
  gap: 4px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.set-row {
  display: flex;
  align-items: center;
  gap: 12px;
  width: 100%;
  min-height: 48px;
  padding: 0 12px 0 8px;
  border: 0;
  border-radius: var(--shape-m);
  background: var(--surface-container-low);
  color: var(--on-surface);
  font: inherit;
  text-align: start;
  cursor: pointer;
  transition: background-color 150ms linear;
}

.set-row:hover {
  background: var(--surface-container-highest);
}

.set-row .icon {
  color: var(--on-surface-variant);
  font-size: 20px;
}

.set-number {
  display: grid;
  flex: none;
  place-items: center;
  width: 28px;
  height: 28px;
  border-radius: var(--shape-full);
  background: var(--secondary-container);
  color: var(--on-secondary-container);
  font-size: 13px;
  font-weight: 700;
}

.set-edit {
  display: grid;
  gap: 8px;
  padding: 10px 8px 4px;
  border-radius: var(--shape-m);
  background: var(--surface-container-low);
  outline: 2px solid var(--primary);
  outline-offset: -2px;
}

.set-edit-title {
  padding: 0 4px;
  color: var(--primary);
  font-size: 13px;
  font-weight: 700;
}

.set-value {
  flex: 1;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}

.empty-hint {
  margin-top: 16px;
}

.wide {
  width: 100%;
  margin-top: 12px;
}

.notes {
  display: grid;
  gap: 6px;
  margin-top: 24px;
}

.notes span {
  padding: 0 4px;
  color: var(--on-surface-variant);
  font-size: 14px;
  font-weight: 600;
}

.notes textarea {
  width: 100%;
  padding: 14px 16px;
  border: 0;
  border-radius: var(--shape-m);
  background: var(--surface-container-highest);
  color: var(--on-surface);
  font: inherit;
  resize: vertical;
  outline: 2px solid transparent;
  outline-offset: -2px;
  transition: outline-color 150ms linear;
}

.notes textarea:focus {
  outline-color: var(--primary);
}

.notes small {
  padding: 0 4px;
  color: var(--on-surface-variant);
  font-size: 13px;
}

.notes .failed {
  color: var(--error);
}

.form-error {
  margin-top: 4px;
}

.danger {
  min-height: 56px;
  color: var(--error);
}
</style>
