<script setup lang="ts">
import { computed, useAttrs, type HTMLAttributes } from 'vue'
import { cn } from '@/lib/utils'

const PICKER_TYPES = new Set(['date', 'time', 'datetime-local', 'month', 'week'])

const modelValue = defineModel<string | number>()

const props = defineProps<{
  class?: HTMLAttributes['class']
}>()

const attrs = useAttrs()

const isPickerInput = computed(() =>
  PICKER_TYPES.has(String(attrs.type ?? '').toLowerCase()),
)

const resolvedInputMode = computed(() => {
  if (attrs.inputmode !== undefined) return attrs.inputmode as any
  return isPickerInput.value ? 'none' : undefined
})

function handleClick(event: MouseEvent) {
  if (!isPickerInput.value) return
  const el = event.currentTarget as HTMLInputElement | null
  if (!el || el.disabled || el.readOnly) return
  try {
    el.showPicker?.()
  } catch {
    // Ignore browsers that restrict or lack showPicker()
  }
}
</script>

<template>
  <input
    v-model="modelValue"
    data-slot="input"
    :inputmode="resolvedInputMode"
    :class="
      cn(
        'border-input bg-background placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-ring/40 flex h-10 w-full rounded-xl border px-3.5 py-2 text-base shadow-2xs transition-colors outline-none focus-visible:ring-2 disabled:cursor-not-allowed disabled:opacity-50 md:text-sm',
        isPickerInput && 'cursor-pointer',
        props.class,
      )
    "
    @click="handleClick"
  />
</template>
