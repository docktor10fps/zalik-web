<script setup lang="ts">
import { computed } from 'vue'

// one place for avatars: when photos come, only this component changes
const props = withDefaults(defineProps<{ name: string; size?: 'small' | 'large' }>(), { size: 'small' })

const initial = computed(() => props.name.trim().charAt(0).toUpperCase())
</script>

<template>
  <span class="avatar" :class="size" aria-hidden="true">{{ initial }}</span>
</template>

<style scoped>
.avatar {
  display: grid;
  flex: none;
  place-items: center;
  border-radius: var(--shape-full);
  background: var(--primary-container);
  color: var(--on-primary-container);
  font-weight: 700;
}

.small {
  width: 40px;
  height: 40px;
  font-size: 18px;
}

.large {
  width: 72px;
  height: 72px;
  font-size: 32px;
}
</style>
