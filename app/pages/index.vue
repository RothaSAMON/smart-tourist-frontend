<script setup lang="ts">
import { onMounted } from 'vue'
import type { SearchFilters } from '@/types/tourism'

useHead({
  title: 'RokMerl — Cambodia Smart Tourism Recommendations Platform',
  meta: [
    {
      name: 'description',
      content:
        'Discover smart tourism recommendations across Cambodia — from Angkor Wat and Phnom Penh Royal Palace to Koh Rong islands and Bokor National Park.',
    },
  ],
})

const {
  businesses,
  testimonials,
  testimonialsTotal,
  isLoadingAttractions,
  isLoadingBusinesses,
  isLoadingTestimonials,
  attractionsError,
  businessesError,
  testimonialsError,
  provinces,
  categories,
  activeCategory,
  searchFilters,
  filteredAttractions,
  topRatedAttractions,
  loadHomeData,
  loadAttractions,
  loadBusinesses,
  loadTestimonials,
  setCategory,
  applySearch,
  resetFilters,
  isFavorite,
  toggleFavorite,
} = useTourismRecommendations()

const {
  canViewAttractions,
  canPreviewAttractions,
  canViewBusinesses,
  canPreviewBusinesses,
  canCreateBusinesses,
} = usePermissions()

onMounted(() => {
  loadHomeData()
})

function handleHeroSearch(filters: SearchFilters) {
  applySearch(filters)
  if (import.meta.client) {
    document
      .getElementById('recommendations')
      ?.scrollIntoView({ behavior: 'smooth' })
  }
}
</script>

<template>
  <div class="relative min-h-screen bg-background text-foreground">
    <LayoutAppNavbar variant="transparent" />

    <!-- 1. Full-Width Nature Forest Hero & Search -->
    <HomeHero
      :search-filters="searchFilters"
      :provinces="provinces"
      :testimonials="testimonials"
      :testimonials-total="testimonialsTotal"
      @search="handleHeroSearch"
    />

    <main class="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
      <!-- 2. Live Recommended Attractions Grid (/attractions) -->
      <HomeRecommendations
        v-if="canViewAttractions"
        :attractions="filteredAttractions"
        :categories="categories"
        :active-category="activeCategory"
        :search-filters="searchFilters"
        :is-loading="isLoadingAttractions"
        :error-message="attractionsError"
        :is-favorite="isFavorite"
        :can-preview="canPreviewAttractions"
        @select-category="setCategory"
        @reset-filters="resetFilters"
        @toggle-favorite="toggleFavorite"
        @retry="loadAttractions"
      />

      <!-- 3. Live Local Businesses & Services (/businesses) -->
      <HomeBusinesses
        v-if="canViewBusinesses"
        :businesses="businesses"
        :is-loading="isLoadingBusinesses"
        :error-message="businessesError"
        :can-preview="canPreviewBusinesses"
        :can-create="canCreateBusinesses"
        @retry="loadBusinesses"
      />
    </main>

    <!-- 4. Full-Bleed Travel Your Way 3-Step Showcase -->
    <HomeTravelYourWay />

    <main class="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
      <!-- 5. What Makes RokMerl Unique -->
      <HomeFeatures />

      <!-- 6. Top-Rated Live Spotlight Showcase -->
      <HomeAwardShowcase
        v-if="canViewAttractions"
        :attractions="topRatedAttractions"
        :is-loading="isLoadingAttractions"
        :is-favorite="isFavorite"
        :can-preview="canPreviewAttractions"
        @toggle-favorite="toggleFavorite"
      />

      <!-- 7. Live Customer Testimonials (/testimonials) -->
      <HomeTestimonials
        :testimonials="testimonials"
        :is-loading="isLoadingTestimonials"
        :error-message="testimonialsError"
        @retry="loadTestimonials"
      />
    </main>

    <LayoutAppFooter />
  </div>
</template>
