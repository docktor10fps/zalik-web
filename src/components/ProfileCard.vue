<script setup lang="ts">
import UserAvatar from '@/components/UserAvatar.vue'

defineProps<{ name: string }>()
</script>

<template>
  <section class="card">
    <UserAvatar :name="name" size="large" />
    <div class="identity">
      <h2>{{ name }}</h2>
      <!-- the lines under the name differ: my email on my profile, "since when" on a friend's -->
      <slot />
    </div>
  </section>
</template>

<style scoped>
.card {
  display: flex;
  align-items: center;
  gap: 16px;
  margin-top: 24px;
  padding: 20px;
  border-radius: var(--shape-xl);
  background: var(--surface-container);
}

.identity {
  min-width: 0;
}

.identity h2 {
  font-size: 22px;
  font-weight: 700;
  overflow-wrap: anywhere;
}

.identity :slotted(p) {
  color: var(--on-surface-variant);
  overflow-wrap: anywhere;
}
</style>
