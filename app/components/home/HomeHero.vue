<script setup lang="ts">
import { computed } from 'vue'
import { Star } from '@lucide/vue'
import {
  getTestimonialInitials,
  getTestimonialPhoto,
} from '@/composables/useTestimonialsApi'
import type { ApiTestimonial } from '@/types/testimonial-api'
import type { SearchFilters } from '@/types/tourism'

const HERO_FOREST_IMAGE = '/images/hero-cambodia-forest.jpg'

const props = withDefaults(
  defineProps<{
    searchFilters: SearchFilters
    provinces: string[]
    testimonials?: ApiTestimonial[]
    testimonialsTotal?: number
  }>(),
  {
    testimonials: () => [],
    testimonialsTotal: 0,
  },
)

const emit = defineEmits<{
  search: [filters: SearchFilters]
}>()

const leftReviewers = computed(() => props.testimonials.slice(0, 2))
const rightReviewers = computed(() => props.testimonials.slice(2, 4))

const totalReviewsCount = computed(
  () => props.testimonialsTotal || props.testimonials.length,
)

const averageRating = computed(() => {
  if (props.testimonials.length === 0) return 0
  const sum = props.testimonials.reduce(
    (acc, item) => acc + (Number(item.rating) || 0),
    0,
  )
  return sum / props.testimonials.length
})

function scrollToTestimonials() {
  if (!import.meta.client) return
  document
    .getElementById('testimonials')
    ?.scrollIntoView({ behavior: 'smooth' })
}
</script>

<template>
  <section
    id="hero"
    class="relative flex min-h-[calc(100svh-4.5rem)] w-full items-center justify-center overflow-hidden bg-[#062b22]"
  >
    <!-- Background Nature Forest Image with Slow Ken Burns Motion -->
    <img
      :src="HERO_FOREST_IMAGE"
      alt="Lush emerald Cambodian tropical forest and misty green mountains"
      class="home-hero-zoom absolute inset-0 size-full object-cover object-center"
    />
    <!-- Atmospheric Emerald Scrim -->
    <div
      class="absolute inset-0 bg-gradient-to-b from-[#062b22]/60 via-[#062b22]/35 to-[#062b22]/75"
    />

    <!-- Centered Hero Content -->
    <div
      class="relative z-10 mx-auto flex w-full max-w-4xl flex-col items-center px-4 py-12 text-center sm:px-8 sm:py-16"
    >
        <!-- Dynamic Social Proof Pill (from live /api/testimonials) -->
        <button
          v-if="testimonials.length > 0"
          type="button"
          class="home-hero-enter mb-5 inline-flex items-center gap-3 rounded-full bg-black/30 px-3.5 py-1.5 backdrop-blur-md transition-colors hover:bg-black/45"
          @click="scrollToTestimonials"
        >
          <div v-if="leftReviewers.length > 0" class="flex -space-x-2">
            <UiAvatar
              v-for="reviewer in leftReviewers"
              :key="reviewer.id"
              class="size-6 border-2 border-white/90"
            >
              <UiAvatarImage
                v-if="getTestimonialPhoto(reviewer)"
                :src="getTestimonialPhoto(reviewer)"
                :alt="reviewer.name"
              />
              <UiAvatarFallback
                class="bg-brand-lime text-[10px] font-bold text-brand-lime-foreground"
              >
                {{ getTestimonialInitials(reviewer.name) }}
              </UiAvatarFallback>
            </UiAvatar>
          </div>

          <span class="inline-flex items-center gap-1.5 text-xs font-semibold tracking-wide text-brand-lime sm:text-sm">
            <Star class="size-3.5 fill-brand-lime text-brand-lime" />
            <span>{{ averageRating.toFixed(1) }}</span>
            <span class="text-white/50">·</span>
            <span>
              {{ totalReviewsCount.toLocaleString() }}
              {{ totalReviewsCount === 1 ? $t('home.happyTraveler') : $t('home.happyTravelers') }}
            </span>
          </span>

          <div v-if="rightReviewers.length > 0" class="flex -space-x-2">
            <UiAvatar
              v-for="reviewer in rightReviewers"
              :key="reviewer.id"
              class="size-6 border-2 border-white/90"
            >
              <UiAvatarImage
                v-if="getTestimonialPhoto(reviewer)"
                :src="getTestimonialPhoto(reviewer)"
                :alt="reviewer.name"
              />
              <UiAvatarFallback
                class="bg-brand-lime text-[10px] font-bold text-brand-lime-foreground"
              >
                {{ getTestimonialInitials(reviewer.name) }}
              </UiAvatarFallback>
            </UiAvatar>
          </div>
        </button>

        <!-- Headline -->
        <h1
          class="home-hero-enter home-hero-delay-1 max-w-3xl text-3xl leading-[1.12] font-bold tracking-tight text-white drop-shadow-xs sm:text-5xl lg:text-[3.5rem]"
        >
          {{ $t('home.heroTitleLine1') }}
          <br class="hidden sm:inline" />
          {{ $t('home.heroTitleLine2') }}
        </h1>

        <p class="home-hero-enter home-hero-delay-2 mt-4 max-w-xl text-sm text-white/90 sm:text-base">
          {{ $t('home.heroSubtitle') }}
        </p>

      <!-- Search Bar -->
      <div class="home-hero-enter home-hero-delay-3 mt-8 w-full sm:mt-10">
        <HomeHeroSearchBar
          :initial-filters="searchFilters"
          :provinces="provinces"
          @search="emit('search', $event)"
        />
      </div>
    </div>
  </section>
</template>

<style scoped>
@keyframes home-hero-zoom {
  0% {
    transform: scale(1) translate3d(0, 0, 0);
  }
  50% {
    transform: scale(1.07) translate3d(-1%, -1%, 0);
  }
  100% {
    transform: scale(1) translate3d(0, 0, 0);
  }
}

@keyframes home-hero-enter {
  0% {
    opacity: 0;
    transform: translateY(18px);
    filter: blur(4px);
  }
  100% {
    opacity: 1;
    transform: translateY(0);
    filter: blur(0);
  }
}

.home-hero-zoom {
  animation: home-hero-zoom 24s ease-in-out infinite;
  will-change: transform;
}

.home-hero-enter {
  animation: home-hero-enter 0.7s cubic-bezier(0.22, 1, 0.36, 1) both;
}

.home-hero-delay-1 {
  animation-delay: 100ms;
}

.home-hero-delay-2 {
  animation-delay: 220ms;
}

.home-hero-delay-3 {
  animation-delay: 340ms;
}

@media (prefers-reduced-motion: reduce) {
  .home-hero-zoom,
  .home-hero-enter {
    animation: none;
  }
}
</style>
