<script setup lang="ts">
import type { ComboboxInputEmits, ComboboxInputProps } from 'reka-ui'
import type { HTMLAttributes } from 'vue'
import { Search } from '@lucide/vue'
import { ComboboxInput, useForwardPropsEmits } from 'reka-ui'
import { computed } from 'vue'
import { cn } from '@/lib/utils'

defineOptions({
  inheritAttrs: false,
})

const props = defineProps<
  ComboboxInputProps & { class?: HTMLAttributes['class'] }
>()
const emits = defineEmits<ComboboxInputEmits>()

const delegatedProps = computed(() => {
  const { class: _, ...delegated } = props
  return delegated
})

const forwarded = useForwardPropsEmits(delegatedProps, emits)
</script>

<template>
  <div
    data-slot="command-input-wrapper"
    class="flex h-9 items-center gap-2 border-b border-border px-3"
  >
    <Search class="size-4 shrink-0 opacity-50" />
    <ComboboxInput
      data-slot="combobox-input"
      v-bind="{ ...forwarded, ...$attrs }"
      :class="
        cn(
          'placeholder:text-muted-foreground flex h-9 w-full rounded-md bg-transparent py-2 text-base outline-none disabled:cursor-not-allowed disabled:opacity-50 md:text-sm',
          props.class,
        )
      "
    />
  </div>
</template>
