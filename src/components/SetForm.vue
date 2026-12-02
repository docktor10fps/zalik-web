<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'

import type { ExerciseMetric } from '@/stores/exercises'
import type { SetValues } from '@/stores/sessions'

const props = withDefaults(
  defineProps<{
    metrics: ExerciseMetric[]
    // values to start from: the previous set when adding, the set itself when editing
    initial?: Partial<Record<ExerciseMetric, number | null>>
    editing?: boolean
    busy?: boolean
  }>(),
  { initial: () => ({}), editing: false, busy: false },
)

const emit = defineEmits<{ submit: [values: SetValues]; cancel: []; remove: [] }>()

// inputs are text, so a comma works as a decimal separator on any phone keyboard
const fields = reactive({ reps: '', weight: '', distance: '', minutes: '', seconds: '' })
const error = ref('')

const has = (metric: ExerciseMetric) => props.metrics.includes(metric)
const hasDuration = computed(() => has('duration_seconds'))

function fill(values: Partial<Record<ExerciseMetric, number | null>>) {
  const duration = values.duration_seconds

  fields.reps = values.reps != null ? String(values.reps) : ''
  fields.weight = values.weight_kg != null ? String(values.weight_kg).replace('.', ',') : ''
  fields.distance = values.distance_m != null ? String(values.distance_m / 1000).replace('.', ',') : ''
  fields.minutes = duration != null ? String(Math.floor(duration / 60)) : ''
  fields.seconds = duration != null ? String(duration % 60) : ''
}

watch(() => props.initial, fill, { immediate: true })

function parse(text: string) {
  const value = Number(text.trim().replace(',', '.'))

  return text.trim() !== '' && Number.isFinite(value) ? value : null
}

// returns the values for the API, or a message about the first wrong field
function read(): SetValues | string {
  const values: SetValues = {}

  if (has('reps')) {
    const reps = parse(fields.reps)
    if (reps === null || !Number.isInteger(reps) || reps < 1) return 'Вкажіть кількість повторів'
    values.reps = reps
  }

  if (has('weight_kg')) {
    const weight = parse(fields.weight)
    if (weight === null || weight < 0 || weight > 9999.99) return 'Вкажіть вагу в кілограмах'
    values.weight_kg = Math.round(weight * 100) / 100
  }

  if (has('distance_m')) {
    const kilometres = parse(fields.distance)
    const metres = kilometres === null ? 0 : Math.round(kilometres * 1000)
    if (metres < 1) return 'Вкажіть дистанцію в кілометрах'
    values.distance_m = metres
  }

  if (hasDuration.value) {
    const minutes = parse(fields.minutes || '0')
    const seconds = parse(fields.seconds || '0')
    const valid = minutes !== null && seconds !== null && Number.isInteger(minutes) && Number.isInteger(seconds)
    const total = valid ? minutes * 60 + seconds : 0
    if (!valid || minutes < 0 || seconds < 0 || seconds > 59 || total < 1) return 'Вкажіть час: хвилини й секунди'
    values.duration_seconds = total
  }

  return values
}

function submit() {
  const result = read()

  if (typeof result === 'string') {
    error.value = result
    return
  }

  error.value = ''
  emit('submit', result)
}
</script>

<template>
  <form class="set-form" :class="{ editing }" novalidate @submit.prevent="submit">
    <div class="fields">
      <label v-if="has('reps')" class="field">
        <span>Повтори</span>
        <input v-model="fields.reps" inputmode="numeric" autocomplete="off" placeholder="0">
      </label>
      <label v-if="has('weight_kg')" class="field">
        <span>Вага, кг</span>
        <input v-model="fields.weight" inputmode="decimal" autocomplete="off" placeholder="0">
      </label>
      <label v-if="has('distance_m')" class="field">
        <span>Дист., км</span>
        <input v-model="fields.distance" inputmode="decimal" autocomplete="off" placeholder="0">
      </label>
      <template v-if="hasDuration">
        <label class="field">
          <span>Хв</span>
          <input v-model="fields.minutes" inputmode="numeric" autocomplete="off" placeholder="0">
        </label>
        <label class="field">
          <span>Сек</span>
          <input v-model="fields.seconds" inputmode="numeric" autocomplete="off" placeholder="0">
        </label>
      </template>

      <button
        class="submit"
        type="submit"
        :disabled="busy"
        :aria-label="editing ? 'Зберегти підхід' : 'Записати підхід'"
      >
        <span class="icon" aria-hidden="true">{{ editing ? 'check' : 'add' }}</span>
      </button>
    </div>

    <p v-if="error" class="error" role="alert">{{ error }}</p>

    <div v-if="editing" class="edit-actions">
      <button class="btn btn-text danger" type="button" :disabled="busy" @click="emit('remove')">
        <span class="icon" aria-hidden="true">delete</span>
        Видалити
      </button>
      <button class="btn btn-text" type="button" :disabled="busy" @click="emit('cancel')">Скасувати</button>
    </div>
  </form>
</template>

<style scoped>
.fields {
  display: flex;
  align-items: stretch;
  gap: 8px;
}

/* compact filled fields: the label stays on top, the number is big and centered */
.field {
  display: grid;
  flex: 1;
  min-width: 0;
  padding: 6px 4px 4px;
  border-radius: var(--shape-m);
  background: var(--surface-container-highest);
  outline: 2px solid transparent;
  outline-offset: -2px;
  text-align: center;
  transition: outline-color 150ms linear;
}

.field:focus-within {
  outline-color: var(--primary);
}

.field span {
  color: var(--on-surface-variant);
  font-size: 12px;
  font-weight: 600;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.field input {
  width: 100%;
  min-width: 0;
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--on-surface);
  font: inherit;
  font-size: 22px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  text-align: center;
  outline: 0;
}

.field input::placeholder {
  color: var(--outline);
  opacity: 0.6;
}

.submit {
  display: grid;
  flex: none;
  place-items: center;
  width: 56px;
  padding: 0;
  border: 0;
  border-radius: var(--shape-m);
  background: var(--primary);
  color: var(--on-primary);
  cursor: pointer;
  transition:
    border-radius 240ms var(--spring),
    opacity 150ms linear;
}

.submit:active:not(:disabled) {
  border-radius: var(--shape-l);
}

.submit:disabled {
  opacity: 0.6;
  cursor: default;
}

.error {
  margin: 6px 4px 0;
  color: var(--error);
  font-size: 13px;
}

.edit-actions {
  display: flex;
  justify-content: space-between;
  margin-top: 4px;
}

.danger {
  color: var(--error);
}
</style>
