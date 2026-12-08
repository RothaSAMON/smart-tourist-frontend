<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import {
  AlertCircle,
  ArrowLeft,
  Clock,
  CloudSun,
  Droplets,
  MapPin,
  Play,
  RefreshCw,
  Sparkles,
  Star,
  Ticket,
} from '@lucide/vue'
import type { DestinationAttraction } from '@/types/tourism'

const route = useRoute()
const store = useTourismStore()
const { fetchAttractionDetail } = useAttractionsApi()
const { canPreviewAttractions } = usePermissions()

const attractionId = computed(() => String(route.params.id ?? ''))
const apiAttraction = ref<DestinationAttraction | null>(null)
const recommendations = ref<DestinationAttraction[]>([])
const isLoading = ref(false)
const loadError = ref('')

const attraction = computed(() => {
  return apiAttraction.value ?? store.getAttractionById(attractionId.value)
})

async function loadAttraction(id: string) {
  if (!id) return
  // Fetch from Laravel API for numeric IDs (or whenever not found in local fixed data)
  const isNumericId = /^\d+$/.test(id)
  if (!isNumericId && store.getAttractionById(id)) {
    apiAttraction.value = null
    recommendations.value = []
    loadError.value = ''
    return
  }

  isLoading.value = true
  loadError.value = ''
  try {
    const result = await fetchAttractionDetail(id, 4)
    apiAttraction.value = result.attraction
    recommendations.value = result.recommendations
  } catch (err) {
    const fetchErr = err as { data?: { message?: string }; message?: string }
    loadError.value =
      fetchErr?.data?.message ||
      fetchErr?.message ||
      'Unable to load attraction details.'
  } finally {
    isLoading.value = false
  }
}

onMounted(() => {
  loadAttraction(attractionId.value)
})

watch(attractionId, (nextId) => {
  loadAttraction(nextId)
})

useHead(() => ({
  title: attraction.value
    ? `${attraction.value.name} (${attraction.value.province}) — RokMerl`
    : 'Attraction Not Found — RokMerl',
}))

const showVideo = ref(false)

const galleryImages = computed(() => {
  if (!attraction.value) return []
  return attraction.value.gallery.length > 0
    ? attraction.value.gallery
    : [attraction.value.imageUrl]
})
</script>

<template>
  <div class="min-h-screen bg-background text-foreground">
    <LayoutAppNavbar variant="solid" />

    <!-- Loading State -->
    <main v-if="isLoading" class="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div class="mb-6 flex items-center justify-between gap-3">
        <UiSkeleton class="h-5 w-32 rounded-md" />
        <UiSkeleton class="h-9 w-44 rounded-full" />
      </div>

      <div class="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div class="space-y-3">
          <div class="flex items-center gap-2">
            <UiSkeleton class="h-6 w-28 rounded-full" />
            <UiSkeleton class="h-6 w-20 rounded-full" />
          </div>
          <UiSkeleton class="h-9 w-72 rounded-lg" />
          <UiSkeleton class="h-4 w-56 rounded-md" />
        </div>
        <UiSkeleton class="h-11 w-28 rounded-2xl" />
      </div>

      <UiSkeleton class="mt-6 h-[340px] w-full rounded-3xl sm:h-[480px]" />

      <div class="mt-8 grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        <div class="space-y-6 lg:col-span-7">
          <UiCard>
            <UiCardHeader>
              <UiSkeleton class="h-6 w-48 rounded-lg" />
            </UiCardHeader>
            <UiCardContent class="space-y-3">
              <UiSkeleton class="h-4 w-full rounded-md" />
              <UiSkeleton class="h-4 w-5/6 rounded-md" />
              <UiSkeleton class="h-4 w-2/3 rounded-md" />
              <UiSeparator class="my-4" />
              <UiSkeleton class="h-5 w-52 rounded-md" />
              <UiSkeleton class="h-4 w-full rounded-md" />
              <UiSkeleton class="h-4 w-4/5 rounded-md" />
            </UiCardContent>
          </UiCard>
          <UiSkeleton class="h-80 w-full rounded-2xl" />
        </div>

        <div class="space-y-6 lg:col-span-5">
          <UiCard>
            <UiCardHeader>
              <UiSkeleton class="h-5 w-40 rounded-md" />
            </UiCardHeader>
            <UiCardContent class="space-y-4">
              <UiSkeleton v-for="n in 3" :key="n" class="h-10 w-full rounded-lg" />
            </UiCardContent>
          </UiCard>
          <UiSkeleton class="h-36 w-full rounded-2xl" />
        </div>
      </div>
    </main>

    <!-- Error State -->
    <main
      v-else-if="loadError && !attraction"
      class="mx-auto max-w-xl px-4 py-24 text-center"
    >
      <AlertCircle class="mx-auto size-10 text-destructive" />
      <h1 class="mt-3 text-xl font-bold">Failed to Load Attraction</h1>
      <p class="mt-2 text-sm text-muted-foreground">{{ loadError }}</p>
      <div class="mt-6 flex items-center justify-center gap-3">
        <UiButton variant="brand" size="sm" @click="loadAttraction(attractionId)">
          <RefreshCw class="size-4" />
          {{ $t('common.retry') }}
        </UiButton>
        <NuxtLink to="/explore">
          <UiButton variant="outline" size="sm">{{ $t('explore.backToExplore') }}</UiButton>
        </NuxtLink>
      </div>
    </main>

    <main v-else-if="attraction" class="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <!-- Breadcrumb & Actions -->
      <div class="mb-6 flex flex-wrap items-center justify-between gap-3">
        <NuxtLink
          to="/explore"
          class="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft class="size-4" />
          {{ $t('explore.backToExplore') }}
        </NuxtLink>

        <div class="flex flex-wrap items-center gap-2.5">
          <CommonFavoriteButton
            type="attraction"
            :id="attraction.id"
            :initial-favorited="attraction.isFavorited"
            :initial-count="attraction.favoritesCount"
            variant="pill"
            show-label
            show-count
          />
          <NuxtLink :to="`/planner?province=${encodeURIComponent(attraction.province)}`">
            <UiButton variant="brand" size="sm" class="font-semibold">
              <Sparkles class="size-4" />
              {{ $t('explore.planTripIn', { province: attraction.province }) }}
            </UiButton>
          </NuxtLink>
        </div>
      </div>

      <!-- Title Header -->
      <div class="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div class="flex flex-wrap items-center gap-2">
            <UiBadge variant="brand">{{ attraction.category }}</UiBadge>
            <UiBadge
              v-for="tag in attraction.tags"
              :key="tag"
              variant="secondary"
            >
              {{ tag }}
            </UiBadge>
          </div>
          <h1 class="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">
            {{ attraction.name }}
          </h1>
          <p class="mt-1.5 flex items-center gap-1.5 text-sm text-muted-foreground">
            <MapPin class="size-4 text-foreground" />
            {{ attraction.location }} · {{ attraction.distanceFromCenterKm }} km from center
          </p>
        </div>

        <div class="flex items-center gap-2 rounded-2xl bg-muted/60 px-4 py-2.5">
          <Star class="size-5 fill-amber-400 text-amber-400" />
          <span class="text-lg font-bold">{{ attraction.rating.toFixed(1) }}</span>
          <span class="text-xs text-muted-foreground">/ 5.0</span>
        </div>
      </div>

      <!-- Media Gallery (shadcn-vue Carousel) + Video Preview -->
      <div class="mt-6">
        <div
          v-if="showVideo"
          class="relative overflow-hidden rounded-3xl bg-neutral-900"
        >
          <iframe
            :src="attraction.videoPreviewUrl"
            :title="`${attraction.name} video tour`"
            class="h-[340px] w-full border-0 sm:h-[480px]"
            allowfullscreen
          />
          <UiButton
            variant="outline"
            size="sm"
            class="absolute right-4 bottom-4 rounded-full bg-white/95 text-xs font-semibold text-neutral-900 shadow-lg hover:bg-white"
            @click="showVideo = false"
          >
            Back to Photo Carousel
          </UiButton>
        </div>

        <UiCarousel v-else v-slot="{ currentIndex, scrollTo }" :loop="true">
          <div class="relative overflow-hidden rounded-3xl bg-neutral-900 shadow-sm">
            <UiCarouselContent>
              <UiCarouselItem
                v-for="(img, idx) in galleryImages"
                :key="`${img}-${idx}`"
              >
                <img
                  :src="img"
                  :alt="`${attraction.name} photo ${idx + 1}`"
                  class="h-[340px] w-full object-cover sm:h-[480px]"
                />
              </UiCarouselItem>
            </UiCarouselContent>

            <UiCarouselPrevious v-if="galleryImages.length > 1" />
            <UiCarouselNext v-if="galleryImages.length > 1" />

            <!-- Slide Counter Pill -->
            <span
              v-if="galleryImages.length > 1"
              class="absolute bottom-4 left-4 rounded-full bg-black/55 px-3 py-1 text-xs font-semibold text-white backdrop-blur-md"
            >
              {{ currentIndex + 1 }} / {{ galleryImages.length }}
            </span>

            <!-- Video Preview Toggle -->
            <button
              type="button"
              class="absolute right-4 bottom-4 inline-flex items-center gap-2 rounded-full bg-white/95 px-4 py-2 text-xs font-semibold text-neutral-900 shadow-lg transition-transform hover:scale-105"
              @click="showVideo = true"
            >
              <Play class="size-3.5 fill-neutral-900" />
              Watch Video Preview
            </button>
          </div>

          <!-- Synced Thumbnail Strip -->
          <div
            v-if="galleryImages.length > 1"
            class="mt-3 flex flex-wrap items-center gap-2.5"
          >
            <button
              v-for="(img, idx) in galleryImages"
              :key="`thumb-${idx}`"
              type="button"
              class="overflow-hidden rounded-xl border-2 transition-all"
              :class="
                currentIndex === idx
                  ? 'border-brand-lime ring-2 ring-brand-lime/60'
                  : 'border-transparent opacity-70 hover:opacity-100'
              "
              @click="scrollTo(idx)"
            >
              <img
                :src="img"
                :alt="`${attraction.name} thumbnail ${idx + 1}`"
                class="h-16 w-24 object-cover sm:h-20 sm:w-28"
              />
            </button>
          </div>
        </UiCarousel>
      </div>

      <!-- Balanced 2-Column Details & Practical Info -->
      <div class="mt-8 grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        <!-- Left Column: Overview, History & Location Map -->
        <div class="space-y-6 lg:col-span-7">
          <UiCard>
            <UiCardHeader>
              <UiCardTitle class="text-xl">{{ $t('explore.aboutTitle', { name: attraction.name }) }}</UiCardTitle>
            </UiCardHeader>
            <UiCardContent class="space-y-5 text-sm leading-relaxed text-muted-foreground">
              <p class="text-foreground/90">{{ attraction.description }}</p>
              <UiSeparator />
              <div>
                <h4 class="mb-1.5 text-base font-semibold text-foreground">
                  {{ $t('explore.historyTitle') }}
                </h4>
                <p>{{ attraction.history }}</p>
              </div>
            </UiCardContent>
          </UiCard>

          <!-- Location Map -->
          <ExploreInteractiveMapPanel
            :attractions="[attraction]"
            :selected-id="attraction.id"
          />
        </div>

        <!-- Right Sidebar: Visitor Info & Weather -->
        <div class="space-y-6 lg:sticky lg:top-24 lg:col-span-5">
          <!-- Essential Info Card -->
          <UiCard>
            <UiCardHeader>
              <UiCardTitle>{{ $t('explore.visitorInfo') }}</UiCardTitle>
            </UiCardHeader>
            <UiCardContent class="space-y-3.5 text-sm">
              <div class="flex items-start gap-3">
                <Ticket class="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                <div>
                  <p class="text-xs text-muted-foreground">{{ $t('explore.ticketPrice') }}</p>
                  <p class="font-semibold text-foreground">{{ attraction.entryFee }}</p>
                </div>
              </div>
              <UiSeparator />
              <div class="flex items-start gap-3">
                <Clock class="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                <div>
                  <p class="text-xs text-muted-foreground">{{ $t('explore.openingHours') }}</p>
                  <p class="font-semibold text-foreground">{{ attraction.openingHours }}</p>
                </div>
              </div>
              <UiSeparator />
              <div class="flex items-start gap-3">
                <Sparkles class="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                <div>
                  <p class="text-xs text-muted-foreground">{{ $t('explore.durationBestTime') }}</p>
                  <p class="font-semibold text-foreground">
                    {{ attraction.duration }} · {{ attraction.bestTime }}
                  </p>
                </div>
              </div>
            </UiCardContent>
          </UiCard>

          <!-- Weather Card -->
          <div class="rounded-2xl bg-surface-sky p-5">
            <div class="flex items-center justify-between">
              <div>
                <p class="text-xs font-medium text-muted-foreground">{{ $t('explore.currentWeather') }}</p>
                <p class="mt-1 text-3xl font-bold text-foreground">
                  {{ attraction.weather.tempC }}°C
                </p>
                <p class="text-sm font-medium text-foreground">
                  {{ attraction.weather.condition }}
                </p>
              </div>
              <CloudSun class="size-12 text-amber-500" />
            </div>
            <div class="mt-4 flex items-center justify-between border-t border-border/60 pt-3 text-xs text-muted-foreground">
              <span class="inline-flex items-center gap-1">
                <Droplets class="size-3.5" />
                Humidity: {{ attraction.weather.humidity }}%
              </span>
              <span>Best: {{ attraction.weather.bestSeason }}</span>
            </div>
          </div>
        </div>
      </div>

      <!-- Related Recommendations (GET /api/attractions/{id} -> recommendations) -->
      <section
        v-if="recommendations.length > 0"
        class="mt-14 border-t border-border/70 pt-10"
      >
        <div class="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
          <div>
            <UiBadge variant="brand" class="mb-2 font-semibold">
              <Sparkles class="size-3.5" />
              {{ $t('explore.relatedBadge') }}
            </UiBadge>
            <h2 class="text-2xl font-bold tracking-tight text-foreground">
              {{ $t('explore.relatedTitle') }}
            </h2>
            <p class="mt-1 text-sm text-muted-foreground">
              {{ $t('explore.relatedSubtitle', { name: attraction.name }) }}
            </p>
          </div>

          <NuxtLink
            to="/explore"
            class="text-sm font-semibold text-foreground transition-colors hover:text-muted-foreground"
          >
            {{ $t('common.exploreAll') }} →
          </NuxtLink>
        </div>

        <div class="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          <HomeDestinationCard
            v-for="item in recommendations"
            :key="item.id"
            :attraction="item"
            :is-favorite="store.isFavorite(item.id)"
            :can-preview="canPreviewAttractions"
            @toggle-favorite="store.toggleFavorite"
          />
        </div>
      </section>
    </main>

    <!-- Not Found -->
    <main v-else class="mx-auto max-w-xl px-4 py-24 text-center">
      <h1 class="text-2xl font-bold">Attraction Not Found</h1>
      <p class="mt-2 text-sm text-muted-foreground">
        The destination you are looking for does not exist in our Cambodia catalog yet.
      </p>
      <NuxtLink to="/explore" class="mt-6 inline-block">
        <UiButton variant="brand">Browse All Attractions</UiButton>
      </NuxtLink>
    </main>

    <LayoutAppFooter />
  </div>
</template>
