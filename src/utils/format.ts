import type { ExerciseMetric } from '@/stores/exercises'

const decimal = new Intl.NumberFormat('uk-UA', { maximumFractionDigits: 2 })
const oneDecimal = new Intl.NumberFormat('uk-UA', { maximumFractionDigits: 1 })

// 75 → "1:15", 3725 → "1:02:05"
export function formatDuration(totalSeconds: number) {
  const hours = Math.floor(totalSeconds / 3600)
  const minutes = Math.floor((totalSeconds % 3600) / 60)
  const seconds = totalSeconds % 60
  const pad = (value: number) => String(value).padStart(2, '0')

  return hours ? `${hours}:${pad(minutes)}:${pad(seconds)}` : `${minutes}:${pad(seconds)}`
}

// for lists, where "41:00" next to a start time reads like a clock: 2460 → "41 хв", 3900 → "1 год 5 хв"
export function formatDurationWords(totalSeconds: number) {
  const totalMinutes = Math.max(1, Math.round(totalSeconds / 60))
  const hours = Math.floor(totalMinutes / 60)
  const minutes = totalMinutes % 60

  if (!hours) return `${minutes} хв`

  return minutes ? `${hours} год ${minutes} хв` : `${hours} год`
}

// 800 → "800 м", 5200 → "5,2 км"
export function formatDistance(metres: number) {
  return metres < 1000 ? `${metres} м` : `${decimal.format(metres / 1000)} км`
}

export function formatWeight(kilograms: number) {
  return `${decimal.format(kilograms)} кг`
}

// lifted weight over many sets: 850 → "850 кг", 2430 → "2,4 т"
export function formatVolume(kilograms: number) {
  return kilograms < 1000 ? formatWeight(Math.round(kilograms)) : `${oneDecimal.format(kilograms / 1000)} т`
}

// one set in one line, in the METRICS order: "8 повт · 60 кг", "5,2 км · 25:00"
export function formatSet(set: Partial<Record<ExerciseMetric, number | null>>) {
  const parts: string[] = []

  if (set.reps != null) parts.push(`${set.reps} повт`)
  if (set.weight_kg != null) parts.push(formatWeight(set.weight_kg))
  if (set.distance_m != null) parts.push(formatDistance(set.distance_m))
  if (set.duration_seconds != null) parts.push(formatDuration(set.duration_seconds))

  return parts.join(' · ')
}

// "2 грудня" for this year, "2 грудня 2025" for earlier ones
export function formatDate(iso: string) {
  const date = new Date(iso)
  const sameYear = date.getFullYear() === new Date().getFullYear()

  return new Intl.DateTimeFormat('uk-UA', {
    day: 'numeric',
    month: 'long',
    year: sameYear ? undefined : 'numeric',
  }).format(date)
}

// "17:02"
export function formatTime(iso: string) {
  return new Intl.DateTimeFormat('uk-UA', { hour: '2-digit', minute: '2-digit' }).format(new Date(iso))
}
