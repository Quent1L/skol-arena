<template>
  <SurfacePanel>
    <template #header>
      <SectionHeader :icon="icon" :title="title" />
    </template>
    <slot />
  </SurfacePanel>
</template>

<script setup lang="ts">
import SectionHeader from '@/components/ui/SectionHeader.vue'
import SurfacePanel from '@/components/ui/SurfacePanel.vue'

defineProps<{ title: string; icon: string }>()
</script>
