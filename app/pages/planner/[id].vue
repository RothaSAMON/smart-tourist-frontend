<script setup lang="ts">
const route = useRoute()
const tripId = String(route.params.id ?? '')

await navigateTo(
  tripId ? `/planner?trip=${encodeURIComponent(tripId)}` : '/planner',
  { replace: true },
)
</script>

<template>
  <div class="min-h-screen bg-background" />
</template>
