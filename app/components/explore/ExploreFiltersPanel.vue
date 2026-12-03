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
          Filters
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
        Reset
      </UiButton>
    </div>

    <!-- Search -->
    <div class="space-y-1.5">
      <UiLabel>Search</UiLabel>
      <div class="relative">
        <Search class="pointer-events-none absolute top-3 left-3 size-4 text-muted-foreground" />
        <UiInput
          v-model="searchQuery"
          placeholder="Angkor Wat, waterfall..."
          class="pl-9"
        />
      </div>
    </div>

    <!-- Province -->
    <div class="space-y-1.5">
      <UiLabel>Province</UiLabel>
      <CommonSearchableSelect
        v-model="selectedProvince"
        :options="provinceOptions"
        placeholder="Select province..."
        search-placeholder="Search province..."
        aria-label="Filter by province"
        clearable
      />
    </div>

    <!-- Sort -->
    <div class="space-y-1.5">
      <UiLabel>Sort By</UiLabel>
      <CommonSearchableSelect
        v-model="sortBy"
        :options="sortOptions"
        placeholder="Select sort..."
        search-placeholder="Search sort..."
        aria-label="Sort attractions"
        clearable
      />
    </div>

    <!-- Budget -->
    <div class="space-y-1.5">
      <UiLabel>Budget</UiLabel>
      <CommonSearchableSelect
        v-model="budgetFilter"
        :options="budgetOptions"
        placeholder="Select budget..."
        search-placeholder="Search budget..."
        aria-label="Filter by budget"
        clearable
      />
    </div>

    <!-- Minimum Rating -->
    <div class="space-y-1.5">
      <UiLabel>Minimum Rating</UiLabel>
      <CommonSearchableSelect
        v-model="minRating"
        :options="ratingOptions"
        placeholder="Select rating..."
        search-placeholder="Search rating..."
        aria-label="Filter by minimum rating"
        clearable
      />
    </div>

    <UiSeparator />

    <!-- Categories -->
    <div class="space-y-1.5">
      <UiLabel>Category</UiLabel>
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
      <UiLabel>Travel Vibe</UiLabel>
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
