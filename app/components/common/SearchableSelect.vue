<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { Check, ChevronsUpDown, Loader2, X } from '@lucide/vue'
import { cn } from '@/lib/utils'

export interface ComboboxOption {
  label: string
  value: string
}

const modelValue = defineModel<string>({ required: true })

const props = withDefaults(
  defineProps<{
    options: ComboboxOption[]
    placeholder?: string
    searchPlaceholder?: string
    emptyText?: string
    ariaLabel?: string
    triggerClass?: string
    clearable?: boolean
    loading?: boolean
    loadOptions?: () => Promise<unknown> | unknown
  }>(),
  {
    placeholder: 'Select option...',
    searchPlaceholder: 'Search...',
    emptyText: 'No match found.',
    ariaLabel: 'Select option',
    triggerClass: '',
    clearable: false,
    loading: false,
    loadOptions: undefined,
  },
)

const emit = defineEmits<{
  open: []
}>()

const open = ref(false)
const searchTerm = ref('')
const isLoadingInternal = ref(false)
const hasLoadedOnce = ref(false)

const isLoading = computed(() => props.loading || isLoadingInternal.value)

const shouldAutoFocusSearch = computed(() => {
  if (!import.meta.client || typeof window === 'undefined') return false
  return window.matchMedia('(pointer: fine)').matches
})

watch(open, async (isOpen) => {
  searchTerm.value = ''
  if (!isOpen) return

  emit('open')
  if (props.loadOptions && !hasLoadedOnce.value) {
    isLoadingInternal.value = true
    try {
      await props.loadOptions()
      hasLoadedOnce.value = true
    } catch {
      // Allow retry on next open if fetch failed
    } finally {
      isLoadingInternal.value = false
    }
  }
})

const selectedOption = computed(() =>
  props.options.find((opt) => opt.value === modelValue.value),
)

const filteredOptions = computed(() => {
  const q = searchTerm.value.trim().toLowerCase()
  if (!q) return props.options
  return props.options.filter((opt) => opt.label.toLowerCase().includes(q))
})

function handleSelect(val: string) {
  modelValue.value = val
  searchTerm.value = ''
  open.value = false
}
</script>

<template>
  <UiCombobox
    v-model:open="open"
    :model-value="modelValue"
    :ignore-filter="true"
    @update:model-value="(val) => typeof val === 'string' && handleSelect(val)"
  >
    <UiComboboxAnchor>
      <UiComboboxTrigger as-child>
        <button
          type="button"
          :aria-label="ariaLabel"
          :class="
            cn(
              'border-input bg-background focus-visible:border-ring focus-visible:ring-ring/40 flex h-10 w-full items-center justify-between gap-2 rounded-xl border px-3.5 py-2 text-sm font-medium whitespace-nowrap shadow-2xs transition-colors outline-none focus-visible:ring-2',
              triggerClass,
            )
          "
        >
          <span
            class="truncate"
            :class="!selectedOption ? 'font-normal text-muted-foreground' : ''"
          >
            {{ selectedOption?.label ?? placeholder }}
          </span>
          <span class="flex shrink-0 items-center gap-1">
            <span
              v-if="clearable && selectedOption"
              role="button"
              tabindex="-1"
              aria-label="Clear selection"
              class="rounded-full p-0.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              @click.stop.prevent="modelValue = ''"
            >
              <X class="size-3" />
            </span>
            <ChevronsUpDown class="size-3.5 opacity-60" />
          </span>
        </button>
      </UiComboboxTrigger>
    </UiComboboxAnchor>

    <UiComboboxList>
      <UiComboboxInput
        v-model="searchTerm"
        :display-value="() => ''"
        :placeholder="searchPlaceholder"
        :auto-focus="shouldAutoFocusSearch"
      />
      <div
        v-if="isLoading"
        class="flex items-center justify-center gap-2 py-6 text-xs text-muted-foreground"
      >
        <Loader2 class="size-4 animate-spin" />
        <span>Loading options...</span>
      </div>
      <UiComboboxEmpty v-else-if="filteredOptions.length === 0">
        {{ emptyText }}
      </UiComboboxEmpty>
      <UiComboboxGroup v-else>
        <UiComboboxItem
          v-for="option in filteredOptions"
          :key="option.value"
          :value="option.value"
        >
          <span class="truncate">{{ option.label }}</span>
          <UiComboboxItemIndicator>
            <Check class="size-4" />
          </UiComboboxItemIndicator>
        </UiComboboxItem>
      </UiComboboxGroup>
    </UiComboboxList>
  </UiCombobox>
</template>
