<script setup lang="ts">
import { computed, nextTick, onMounted, ref, watch } from 'vue'

import type { ActivityDay } from '@/stores/stats'
import { plural } from '@/utils/plural'

// `from` is the Monday of the first column, `today` the last real day; both "YYYY-MM-DD" in Kyiv time
const props = defineProps<{ from: string; today: string; days: ActivityDay[] }>()

const DAY_MS = 86_400_000
const WEEKDAYS = ['Пн', '', 'Ср', '', 'Пт', '', '']

// the server already decided which day is which; counting in UTC keeps the browser's own timezone out of it
function addDays(date: string, count: number) {
  return new Date(Date.parse(date) + count * DAY_MS).toISOString().slice(0, 10)
}

const monthFormat = new Intl.DateTimeFormat('uk-UA', { month: 'short', timeZone: 'UTC' })
const dayFormat = new Intl.DateTimeFormat('uk-UA', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' })

const byDate = computed(() => new Map(props.days.map((day) => [day.date, day])))

// any workout lights a day up, more sets make it darker
function level(day: ActivityDay | undefined) {
  if (!day) return 0
  if (day.sets <= 6) return 1
  if (day.sets <= 12) return 2
  if (day.sets <= 20) return 3

  return 4
}

interface Cell {
  date: string
  level: number
  future: boolean
}

// one column per week, Monday on top; the days after today stay as invisible placeholders
const weeks = computed(() => {
  const result: Cell[][] = []
  let date = props.from

  while (date <= props.today) {
    const week: Cell[] = []

    for (let weekday = 0; weekday < 7; weekday++) {
      week.push({ date, level: level(byDate.value.get(date)), future: date > props.today })
      date = addDays(date, 1)
    }

    result.push(week)
  }

  return result
})

// a short month name over the column where that month begins
const months = computed(() =>
  weeks.value.flatMap((week, index) => {
    const first = week.find((cell) => cell.date.endsWith('-01') && !cell.future)

    return first ? [{ column: index + 1, label: monthFormat.format(new Date(first.date)) }] : []
  }),
)

const yearTotal = computed(() => props.days.reduce((sum, day) => sum + day.sessions, 0))

function describe(date: string) {
  const day = byDate.value.get(date)
  const name = dayFormat.format(new Date(date))
  const title = name[0]!.toUpperCase() + name.slice(1)

  if (!day) return `${title}: без тренувань`

  const sessions = `${day.sessions} ${plural(day.sessions, ['тренування', 'тренування', 'тренувань'])}`
  const sets = `${day.sets} ${plural(day.sets, ['підхід', 'підходи', 'підходів'])}`

  return `${title}: ${sessions}, ${sets}`
}

const selected = ref<string | null>(null)

const caption = computed(() =>
  selected.value
    ? describe(selected.value)
    : `${yearTotal.value} ${plural(yearTotal.value, ['тренування', 'тренування', 'тренувань'])} за останній рік`,
)

// one listener for the whole grid instead of one per cell; a second tap on the same day clears it
function pick(event: MouseEvent) {
  const date = (event.target as HTMLElement).dataset.date

  if (date) selected.value = selected.value === date ? null : date
}

const scroller = ref<HTMLElement>()

// the newest weeks are on the right, so the grid opens scrolled to today
function scrollToToday() {
  if (scroller.value) scroller.value.scrollLeft = scroller.value.scrollWidth
}

onMounted(scrollToToday)
watch(() => props.from, () => nextTick(scrollToToday))
</script>

<template>
  <div class="activity-map">
    <div class="grid">
      <div class="weekdays" aria-hidden="true">
        <span v-for="(name, index) in WEEKDAYS" :key="index">{{ name }}</span>
      </div>

      <div ref="scroller" class="scroller">
        <div class="track" :style="{ '--weeks': weeks.length }">
          <div class="months" aria-hidden="true">
            <span v-for="month in months" :key="month.column" :style="{ gridColumn: month.column }">
              {{ month.label }}
            </span>
          </div>

          <div class="cells" role="img" :aria-label="`${yearTotal} тренувань за останній рік`" @click="pick">
            <template v-for="week in weeks" :key="week[0]!.date">
              <span
                v-for="cell in week"
                :key="cell.date"
                class="cell"
                :class="[`l${cell.level}`, { future: cell.future, today: cell.date === today, selected: cell.date === selected }]"
                :data-date="cell.future ? undefined : cell.date"
                :title="cell.future ? undefined : describe(cell.date)"
              />
            </template>
          </div>
        </div>
      </div>
    </div>

    <div class="footer">
      <p class="caption" aria-live="polite">{{ caption }}</p>
      <div class="legend" aria-hidden="true">
        <span>Менше</span>
        <span v-for="step in 5" :key="step" class="cell" :class="`l${step - 1}`" />
        <span>Більше</span>
      </div>
    </div>
  </div>
</template>

<style scoped>
/* on the root, so the legend below the grid gets the same cell size */
.activity-map {
  --cell: 12px;
  --gap: 3px;
}

.grid {
  display: flex;
  gap: 6px;
}

.weekdays {
  display: grid;
  flex: none;
  grid-template-rows: repeat(7, var(--cell));
  gap: var(--gap);
  margin-top: 20px;
  color: var(--on-surface-variant);
  font-size: 10px;
  line-height: var(--cell);
}

.scroller {
  min-width: 0;
  overflow-x: auto;
  padding-bottom: 6px;
  scrollbar-width: thin;
  scrollbar-color: var(--surface-container-highest) transparent;
}

/* room on the right for a month label that starts in the last column */
.track {
  width: max-content;
  padding-right: 24px;
}

.months {
  display: grid;
  grid-template-columns: repeat(var(--weeks), var(--cell));
  column-gap: var(--gap);
  height: 20px;
  /* lines labels up with the cells, which have 2px of room for the today outline */
  padding-left: 2px;
  color: var(--on-surface-variant);
  font-size: 11px;
}

.months span {
  grid-row: 1;
  white-space: nowrap;
}

.cells {
  display: grid;
  grid-auto-flow: column;
  grid-template-rows: repeat(7, var(--cell));
  grid-auto-columns: var(--cell);
  gap: var(--gap);
  padding: 2px;
  cursor: pointer;
}

.cell {
  display: block;
  width: var(--cell);
  height: var(--cell);
  border-radius: 3px;
}

.l0 {
  background: var(--surface-container-highest);
}

.l1 {
  background: color-mix(in srgb, var(--primary) 30%, var(--surface-container-highest));
}

.l2 {
  background: color-mix(in srgb, var(--primary) 55%, var(--surface-container-highest));
}

.l3 {
  background: color-mix(in srgb, var(--primary) 80%, var(--surface-container-highest));
}

.l4 {
  background: var(--primary);
}

.future {
  visibility: hidden;
}

.today {
  outline: 1.5px solid var(--outline);
  outline-offset: 1px;
}

.selected {
  outline: 2px solid var(--on-surface);
  outline-offset: 1px;
}

.footer {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px 16px;
  margin-top: 12px;
}

.caption {
  color: var(--on-surface-variant);
  font-size: 14px;
}

.legend {
  display: flex;
  align-items: center;
  gap: 3px;
  color: var(--on-surface-variant);
  font-size: 12px;
}

.legend span:first-child {
  margin-right: 4px;
}

.legend span:last-child {
  margin-left: 4px;
}
</style>
