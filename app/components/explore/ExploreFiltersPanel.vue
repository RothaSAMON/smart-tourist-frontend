<script setup lang="ts">
import { RotateCcw, Search } from '@lucide/vue'
import { VIBE_TAGS } from '@/data/home'
import type { VibeTag } from '@/types/tourism'

const searchQuery = defineModel<string>('searchQuery', { required: true })
const selectedProvince = defineModel<string>('selectedProvince', {
  required: true,
})
const selectedCategory = defineModel<string>('selectedCategory', {
  required: true,
})
const budgetFilter = defineModel<'' | 'free' | 'under15' | 'under40'>(
  'budgetFilter',
  { required: true },
)
const minRating = defineModel<string>('minRating', { required: true })
const sortBy = defineModel<'' | 'popularity' | 'rating' | 'price'>('sortBy', {
  required: true,
})

defineProps<{
  provinceOptions: { label: string; value: string }[]
  loadProvinces?: () => Promise<unknown> | unknown
  categoryList: string[]
  budgetOptions: { label: string; value: string }[]
  ratingOptions: { label: string; value: string }[]
  sortOptions: { label: string; value: string }[]
  selectedTags: VibeTag[]
  activeFilterCount: number
}>()

const emit = defineEmits<{
  toggleTag: [tag: VibeTag]
  reset: []
}>()
</script>

<template>
  <div class="flex flex-col gap-2">
    <!-- Header -->
    <div class="flex items-center justify-between">
      <div class="flex items-center gap-2">
        <h2 class="text-sm font-bold tracking-tight text-foreground">
          {{ $t('common.filters') }}
        </h2>
        <UiBadge
          v-if="activeFilterCount > 0"
          variant="brand"
          class="px-2 py-0.5 text-[11px] font-bold"
        >
          {{ activeFilterCount }}
        </UiBadge>
      </div>
      <UiButton
        variant="ghost"
        size="sm"
        class="h-7 px-2 text-xs"
        @click="emit('reset')"
      >
        <RotateCcw class="size-3" />
        {{ $t('common.reset') }}
      </UiButton>
    </div>

    <!-- Search -->
    <div class="space-y-1.5">
      <UiLabel>{{ $t('explore.searchLabel') }}</UiLabel>
      <div class="relative">
        <Search class="pointer-events-none absolute top-3 left-3 size-4 text-muted-foreground" />
        <UiInput
          v-model="searchQuery"
          :placeholder="$t('explore.searchPlaceholder')"
          class="pl-9"
        />
      </div>
    </div>

    <!-- Province -->
    <div class="space-y-1.5">
      <UiLabel>{{ $t('explore.provinceLabel') }}</UiLabel>
      <CommonSearchableSelect
        v-model="selectedProvince"
        :options="provinceOptions"
        :load-options="loadProvinces"
        :placeholder="$t('explore.provincePlaceholder')"
        :search-placeholder="$t('explore.provincePlaceholder')"
        aria-label="Filter by province"
        clearable
      />
    </div>

    <!-- Sort -->
    <div class="space-y-1.5">
      <UiLabel>{{ $t('explore.sortLabel') }}</UiLabel>
      <CommonSearchableSelect
        v-model="sortBy"
        :options="sortOptions"
        :placeholder="$t('explore.sortPlaceholder')"
        :search-placeholder="$t('explore.sortPlaceholder')"
        aria-label="Sort attractions"
        clearable
      />
    </div>

    <!-- Budget -->
    <div class="space-y-1.5">
      <UiLabel>{{ $t('explore.budgetLabel') }}</UiLabel>
      <CommonSearchableSelect
        v-model="budgetFilter"
        :options="budgetOptions"
        :placeholder="$t('explore.budgetPlaceholder')"
        :search-placeholder="$t('explore.budgetPlaceholder')"
        aria-label="Filter by budget"
        clearable
      />
    </div>

    <!-- Minimum Rating -->
    <div class="space-y-1.5">
      <UiLabel>{{ $t('explore.ratingLabel') }}</UiLabel>
      <CommonSearchableSelect
        v-model="minRating"
        :options="ratingOptions"
        :placeholder="$t('explore.ratingPlaceholder')"
        :search-placeholder="$t('explore.ratingPlaceholder')"
        aria-label="Filter by minimum rating"
        clearable
      />
    </div>

    <UiSeparator />

    <!-- Categories -->
    <div class="space-y-1.5">
      <UiLabel>{{ $t('explore.categoryLabel') }}</UiLabel>
      <div class="flex flex-wrap gap-1.5">
        <button
          v-for="cat in categoryList"
          :key="cat"
          type="button"
          class="rounded-full border px-3 py-1 text-xs font-medium transition-colors"
          :class="
            selectedCategory === cat
              ? 'border-transparent bg-brand-lime font-semibold text-brand-lime-foreground'
              : 'border-border bg-background text-foreground hover:bg-muted'
          "
          @click="selectedCategory = selectedCategory === cat ? '' : cat"
        >
          {{ cat }}
        </button>
      </div>
    </div>

    <UiSeparator />

    <!-- Vibe Tags -->
    <div class="space-y-1.5">
      <UiLabel>{{ $t('explore.vibeLabel') }}</UiLabel>
      <div class="flex flex-wrap gap-1.5">
        <button
          v-for="tag in VIBE_TAGS"
          :key="tag"
          type="button"
          class="rounded-full border px-2.5 py-1 text-xs font-medium transition-colors"
          :class="
            selectedTags.includes(tag)
              ? 'border-primary bg-primary text-primary-foreground'
              : 'border-border bg-muted/40 text-foreground hover:bg-muted'
          "
          @click="emit('toggleTag', tag)"
        >
          {{ tag }}
        </button>
      </div>
    </div>
  </div>
</template>
