<script setup lang="ts">
import { HERO_AVATARS } from '@/data/home'
import type { SearchFilters } from '@/types/tourism'

const HERO_FOREST_IMAGE = '/images/hero-cambodia-forest.jpg'

defineProps<{
  searchFilters: SearchFilters
  provinces: string[]
}>()

const emit = defineEmits<{
  search: [filters: SearchFilters]
}>()
</script>

<template>
  <section
    id="hero"
    class="relative flex min-h-[calc(100svh-4.5rem)] w-full items-center justify-center overflow-hidden bg-[#062b22]"
  >
    <!-- Background Nature Forest Image -->
    <img
      :src="HERO_FOREST_IMAGE"
      alt="Lush emerald Cambodian tropical forest and misty green mountains"
      class="absolute inset-0 size-full object-cover object-center"
    />
    <!-- Atmospheric Emerald Scrim -->
    <div
      class="absolute inset-0 bg-gradient-to-b from-[#062b22]/60 via-[#062b22]/35 to-[#062b22]/75"
    />

    <!-- Centered Hero Content -->
    <div
      class="relative z-10 mx-auto flex w-full max-w-4xl flex-col items-center px-4 py-12 text-center sm:px-8 sm:py-16"
    >
        <!-- Social Proof Pill -->
        <div
          class="mb-5 inline-flex items-center gap-3 rounded-full bg-black/25 px-3.5 py-1.5 backdrop-blur-md"
        >
          <div class="flex -space-x-2">
            <UiAvatar
              v-for="avatar in HERO_AVATARS.slice(0, 2)"
              :key="avatar.name"
              class="size-6 border-2 border-white/90"
            >
              <UiAvatarImage :src="avatar.src" :alt="avatar.name" />
              <UiAvatarFallback>{{ avatar.name.slice(0, 2) }}</UiAvatarFallback>
            </UiAvatar>
          </div>

          <span class="text-xs font-semibold tracking-wide text-brand-lime sm:text-sm">
            124.8K+ Happy Travelers
          </span>

          <div class="flex -space-x-2">
            <UiAvatar
              v-for="avatar in HERO_AVATARS.slice(2, 4)"
              :key="avatar.name"
              class="size-6 border-2 border-white/90"
            >
              <UiAvatarImage :src="avatar.src" :alt="avatar.name" />
              <UiAvatarFallback>{{ avatar.name.slice(0, 2) }}</UiAvatarFallback>
            </UiAvatar>
          </div>
        </div>

        <!-- Headline -->
        <h1
          class="max-w-3xl text-3xl leading-[1.12] font-bold tracking-tight text-white drop-shadow-xs sm:text-5xl lg:text-[3.5rem]"
        >
          Discover Iconic Temples,
          <br class="hidden sm:inline" />
          Explore Hidden Cambodia.
        </h1>

        <p class="mt-4 max-w-xl text-sm text-white/90 sm:text-base">
          Smart tourism recommendations for unforgettable attractions across every province in Cambodia
        </p>

      <!-- Search Bar -->
      <div class="mt-8 w-full sm:mt-10">
        <HomeHeroSearchBar
          :initial-filters="searchFilters"
          :provinces="provinces"
          @search="emit('search', $event)"
        />
      </div>
    </div>
  </section>
</template>
