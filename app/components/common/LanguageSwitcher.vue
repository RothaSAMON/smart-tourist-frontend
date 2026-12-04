<script setup lang="ts">
import { Check } from '@lucide/vue'

type SupportedLocale = 'en' | 'km'

const props = withDefaults(
  defineProps<{
    variant?: 'transparent' | 'solid'
    mode?: 'dropdown' | 'segmented'
  }>(),
  {
    variant: 'solid',
    mode: 'dropdown',
  },
)

const { locale, setLocale } = useI18n()

const options: { code: SupportedLocale; short: string; label: string }[] = [
  { code: 'en', short: 'EN', label: 'English' },
  { code: 'km', short: 'ខ្មែរ', label: 'ភាសាខ្មែរ' },
]

const currentOption = computed(
  () => options.find((opt) => opt.code === locale.value) ?? options[0]!,
)

function selectLocale(code: SupportedLocale) {
  setLocale(code)
}
</script>

<template>
  <!-- Segmented mode (for mobile sidebar) -->
  <div
    v-if="props.mode === 'segmented'"
    class="grid grid-cols-2 gap-1 rounded-xl bg-muted/70 p-1"
    role="radiogroup"
    aria-label="Select language"
  >
    <button
      v-for="opt in options"
      :key="opt.code"
      type="button"
      role="radio"
      :aria-checked="locale === opt.code"
      class="flex items-center justify-center gap-2 rounded-lg py-1.5 text-xs font-semibold transition-all"
      :class="
        locale === opt.code
          ? 'bg-brand-lime text-brand-lime-foreground shadow-2xs'
          : 'text-muted-foreground hover:text-foreground'
      "
      @click="selectLocale(opt.code)"
    >
      <!-- UK Flag (EN) -->
      <svg
        v-if="opt.code === 'en'"
        viewBox="0 0 24 16"
        class="h-3.5 w-5 shrink-0 overflow-hidden rounded-[3px] ring-1 ring-black/10"
        aria-hidden="true"
      >
        <rect width="24" height="16" fill="#012169" />
        <path d="M0 0L24 16M24 0L0 16" stroke="#fff" stroke-width="3.2" />
        <path d="M0 0L24 16M24 0L0 16" stroke="#C8102E" stroke-width="1.6" />
        <path d="M12 0V16M0 8H24" stroke="#fff" stroke-width="5" />
        <path d="M12 0V16M0 8H24" stroke="#C8102E" stroke-width="2.8" />
      </svg>

      <!-- Cambodia Flag (KM) -->
      <svg
        v-else
        viewBox="0 0 24 16"
        class="h-3.5 w-5 shrink-0 overflow-hidden rounded-[3px] ring-1 ring-black/10"
        aria-hidden="true"
      >
        <rect width="24" height="16" fill="#032EA1" />
        <rect y="4" width="24" height="8" fill="#E00025" />
        <!-- Angkor Wat 3-tower silhouette -->
        <path
          d="M7.5 11H16.5V10.1H15.6V8.6H14.8V7.4L14.2 6.7L13.6 7.4V8.6H12.8V6.3L12 5.2L11.2 6.3V8.6H10.4V7.4L9.8 6.7L9.2 7.4V8.6H8.4V10.1H7.5V11Z"
          fill="#FFFFFF"
        />
      </svg>

      <span>{{ opt.label }}</span>
    </button>
  </div>

  <!-- Dropdown mode (for navbar) -->
  <UiDropdownMenu v-else>
    <UiDropdownMenuTrigger as-child>
      <button
        type="button"
        class="inline-flex h-9 items-center justify-center gap-2 rounded-full border px-3 text-xs font-semibold transition-colors outline-none"
        :class="
          props.variant === 'solid'
            ? 'border-border bg-background text-foreground hover:bg-muted'
            : 'border-white/25 bg-white/15 text-white backdrop-blur-md hover:bg-white/25'
        "
        aria-label="Switch language"
      >
        <!-- Active Flag Icon -->
        <svg
          v-if="currentOption.code === 'en'"
          viewBox="0 0 24 16"
          class="h-3.5 w-5 shrink-0 overflow-hidden rounded-[3px] ring-1 ring-black/15"
          aria-hidden="true"
        >
          <rect width="24" height="16" fill="#012169" />
          <path d="M0 0L24 16M24 0L0 16" stroke="#fff" stroke-width="3.2" />
          <path d="M0 0L24 16M24 0L0 16" stroke="#C8102E" stroke-width="1.6" />
          <path d="M12 0V16M0 8H24" stroke="#fff" stroke-width="5" />
          <path d="M12 0V16M0 8H24" stroke="#C8102E" stroke-width="2.8" />
        </svg>
        <svg
          v-else
          viewBox="0 0 24 16"
          class="h-3.5 w-5 shrink-0 overflow-hidden rounded-[3px] ring-1 ring-black/15"
          aria-hidden="true"
        >
          <rect width="24" height="16" fill="#032EA1" />
          <rect y="4" width="24" height="8" fill="#E00025" />
          <path
            d="M7.5 11H16.5V10.1H15.6V8.6H14.8V7.4L14.2 6.7L13.6 7.4V8.6H12.8V6.3L12 5.2L11.2 6.3V8.6H10.4V7.4L9.8 6.7L9.2 7.4V8.6H8.4V10.1H7.5V11Z"
            fill="#FFFFFF"
          />
        </svg>

        <span>{{ currentOption.short }}</span>
      </button>
    </UiDropdownMenuTrigger>

    <UiDropdownMenuContent align="end" class="w-44">
      <UiDropdownMenuItem
        v-for="opt in options"
        :key="opt.code"
        class="cursor-pointer gap-2.5"
        @select="selectLocale(opt.code)"
      >
        <svg
          v-if="opt.code === 'en'"
          viewBox="0 0 24 16"
          class="h-3.5 w-5 shrink-0 overflow-hidden rounded-[3px] ring-1 ring-black/10"
          aria-hidden="true"
        >
          <rect width="24" height="16" fill="#012169" />
          <path d="M0 0L24 16M24 0L0 16" stroke="#fff" stroke-width="3.2" />
          <path d="M0 0L24 16M24 0L0 16" stroke="#C8102E" stroke-width="1.6" />
          <path d="M12 0V16M0 8H24" stroke="#fff" stroke-width="5" />
          <path d="M12 0V16M0 8H24" stroke="#C8102E" stroke-width="2.8" />
        </svg>
        <svg
          v-else
          viewBox="0 0 24 16"
          class="h-3.5 w-5 shrink-0 overflow-hidden rounded-[3px] ring-1 ring-black/10"
          aria-hidden="true"
        >
          <rect width="24" height="16" fill="#032EA1" />
          <rect y="4" width="24" height="8" fill="#E00025" />
          <path
            d="M7.5 11H16.5V10.1H15.6V8.6H14.8V7.4L14.2 6.7L13.6 7.4V8.6H12.8V6.3L12 5.2L11.2 6.3V8.6H10.4V7.4L9.8 6.7L9.2 7.4V8.6H8.4V10.1H7.5V11Z"
            fill="#FFFFFF"
          />
        </svg>

        <span class="flex-1 text-sm">{{ opt.label }}</span>
        <Check v-if="locale === opt.code" class="size-3.5 text-foreground" />
      </UiDropdownMenuItem>
    </UiDropdownMenuContent>
  </UiDropdownMenu>
</template>
