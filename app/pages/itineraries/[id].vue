<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Calendar,
  Clock,
  Images,
  ListOrdered,
  Map as MapIcon,
  MapPin,
  RefreshCw,
  Sparkles,
  Wallet,
} from '@lucide/vue'
import { DEFAULT_ATTRACTION_IMAGE } from '@/composables/useAttractionsApi'
import { groupItineraryDays } from '@/composables/useItinerariesApi'
import type { RouteMapStop } from '@/components/itinerary/ItineraryRouteMap.vue'
import type { DestinationAttraction } from '@/data/tourism'
import type { ApiItinerary, ApiItineraryItem } from '@/types/itinerary-api'

const route = useRoute()
const { fetchItineraryById } = useItinerariesApi()
const { fetchAttractionById } = useAttractionsApi()

const itineraryId = computed(() => String(route.params.id ?? ''))

const itinerary = ref<ApiItinerary | null>(null)
const isLoading = ref(true)
const errorMessage = ref('')

// Enriched attraction details (coordinates/description/photos from GET /api/attractions/{id})
const enrichedAttractions = ref<Record<number, DestinationAttraction>>({})

// UI State
const activeTab = ref<'itinerary' | 'map' | 'gallery'>('itinerary')
const activeDayFilter = ref<number | 'all'>('all')
const selectedStopId = ref<number | null>(null)

useHead(() => ({
  title: itinerary.value
    ? `${itinerary.value.title} — RokMerl`
    : 'Itinerary Detail — RokMerl',
}))

interface EnrichedStop {
  id: number
  attractionId: number
  dayNumber: number
  visitOrder: number
  globalOrder: number
  name: string
  categoryName: string
  provinceName: string
  address: string
  description: string
  imageUrl: string
  entranceFee: number
  lat: number | null
  lng: number | null
}

function parseCoord(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null
  const num = Number(value)
  return Number.isFinite(num) && num !== 0 ? num : null
}

function getEnrichedStop(
  item: ApiItineraryItem,
  globalOrder: number,
): EnrichedStop {
  const full = enrichedAttractions.value[item.attraction_id]
  const base = item.attraction

  const lat = parseCoord(base?.latitude ?? full?.coordinates?.lat)
  const lng = parseCoord(base?.longitude ?? full?.coordinates?.lng)
  const feeNum = Number(base?.entrance_fee ?? full?.ticketPriceUsd ?? 0)

  return {
    id: item.id,
    attractionId: item.attraction_id,
    dayNumber: item.day_number,
    visitOrder: item.visit_order,
    globalOrder,
    name: base?.name || full?.name || `Stop #${globalOrder}`,
    categoryName:
      base?.category?.name || full?.category || 'Attraction',
    provinceName: base?.province?.name || full?.province || '',
    address:
      base?.address ||
      full?.address ||
      base?.province?.name ||
      full?.province ||
      'Cambodia',
    description: base?.description || full?.description || '',
    imageUrl:
      base?.image_url?.trim() ||
      base?.image_urls?.[0]?.trim() ||
      full?.imageUrl?.trim() ||
      DEFAULT_ATTRACTION_IMAGE,
    entranceFee: Number.isFinite(feeNum) && feeNum > 0 ? feeNum : 0,
    lat,
    lng,
  }
}

const allDayGroups = computed(() => {
  const groups = groupItineraryDays(itinerary.value)
  let runningOrder = 0
  return groups.map((group) => {
    const stops = group.items.map((item) => {
      runningOrder += 1
      return getEnrichedStop(item, runningOrder)
    })
    const listedCost = stops.reduce((sum, s) => sum + s.entranceFee, 0)
    const primaryProvince =
      stops.find((s) => s.provinceName)?.provinceName || ''
    return {
      dayNumber: group.day_number,
      stops,
      listedCost,
      primaryProvince,
    }
  })
})

const displayedDayGroups = computed(() => {
  if (activeDayFilter.value === 'all') return allDayGroups.value
  return allDayGroups.value.filter((g) => g.dayNumber === activeDayFilter.value)
})

const allStops = computed(() => allDayGroups.value.flatMap((g) => g.stops))

const displayedStops = computed(() =>
  displayedDayGroups.value.flatMap((g) => g.stops),
)

function getNextDisplayedStop(stopId: number): EnrichedStop | null {
  const list = displayedStops.value
  const idx = list.findIndex((s) => s.id === stopId)
  if (idx === -1 || idx >= list.length - 1) return null
  return list[idx + 1] ?? null
}

const mapStops = computed<RouteMapStop[]>(() =>
  displayedStops.value.map((s) => ({
    id: s.id,
    orderNumber: s.globalOrder,
    name: s.name,
    subtitle: s.address,
    lat: s.lat,
    lng: s.lng,
  })),
)

const totalStopsCount = computed(() => allStops.value.length)

const totalListedCost = computed(() =>
  allStops.value.reduce((sum, s) => sum + s.entranceFee, 0),
)

const travelerName = computed(
  () =>
    itinerary.value?.traveler?.name ||
    itinerary.value?.user?.name ||
    'Traveler',
)

const travelerAvatar = computed(
  () =>
    itinerary.value?.traveler?.avatar_url ||
    itinerary.value?.user?.avatar_url ||
    '/icons/profile.png',
)

function padNumber(num: number): string {
  return num < 10 ? `0${num}` : String(num)
}

function formatPrice(amount: number): string {
  if (!Number.isFinite(amount) || amount <= 0) return 'Free'
  return `$${Math.round(amount)}`
}

function formatBudget(budget: number | string | null | undefined): string {
  const num = Number(budget ?? 0)
  if (!Number.isFinite(num) || num <= 0) return '$0'
  return `$${Math.round(num)}`
}

function calculateDistanceKm(a: EnrichedStop, b: EnrichedStop): string | null {
  if (a.lat === null || a.lng === null || b.lat === null || b.lng === null) {
    return null
  }
  const toRad = (deg: number) => (deg * Math.PI) / 180
  const R = 6371
  const dLat = toRad(b.lat - a.lat)
  const dLng = toRad(b.lng - a.lng)
  const lat1 = toRad(a.lat)
  const lat2 = toRad(b.lat)
  const sinDLat = Math.sin(dLat / 2)
  const sinDLng = Math.sin(dLng / 2)
  const h =
    sinDLat * sinDLat +
    Math.cos(lat1) * Math.cos(lat2) * sinDLng * sinDLng
  const km = 2 * R * Math.asin(Math.min(1, Math.sqrt(h)))
  if (!Number.isFinite(km)) return null
  return km < 1 ? `${Math.round(km * 1000)} m` : `~${km.toFixed(1)} km`
}

function getGoogleMapsUrl(stop: EnrichedStop): string {
  if (stop.lat !== null && stop.lng !== null) {
    return `https://www.google.com/maps/search/?api=1&query=${stop.lat},${stop.lng}`
  }
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${stop.name} ${stop.address}`)}`
}

function handleSelectStop(stopId: number) {
  selectedStopId.value = stopId
  if (import.meta.client && activeTab.value === 'itinerary') {
    const el = document.getElementById(`itinerary-stop-${stopId}`)
    el?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
  }
}

async function enrichMissingAttractions(data: ApiItinerary) {
  const items = groupItineraryDays(data).flatMap((g) => g.items)
  const missingIds = Array.from(
    new Set(
      items
        .filter((item) => {
          const lat = parseCoord(item.attraction?.latitude)
          const lng = parseCoord(item.attraction?.longitude)
          return (
            (lat === null || lng === null || !item.attraction?.description) &&
            !enrichedAttractions.value[item.attraction_id]
          )
        })
        .map((item) => item.attraction_id),
    ),
  )

  if (missingIds.length === 0) return

  const results = await Promise.allSettled(
    missingIds.map((id) => fetchAttractionById(id)),
  )

  const nextMap = { ...enrichedAttractions.value }
  results.forEach((res, idx) => {
    const id = missingIds[idx]
    if (res.status === 'fulfilled' && res.value && id !== undefined) {
      nextMap[id] = res.value
    }
  })
  enrichedAttractions.value = nextMap
}

async function loadItinerary() {
  if (!itineraryId.value) return
  isLoading.value = true
  errorMessage.value = ''
  try {
    const data = await fetchItineraryById(itineraryId.value)
    itinerary.value = data
    if (data) {
      const firstStop = groupItineraryDays(data).flatMap((g) => g.items)[0]
      selectedStopId.value = firstStop?.id ?? null
      void enrichMissingAttractions(data)
    }
  } catch (err) {
    const fetchErr = err as { data?: { message?: string }; message?: string }
    errorMessage.value =
      fetchErr?.data?.message ||
      fetchErr?.message ||
      'Unable to load itinerary details.'
  } finally {
    isLoading.value = false
  }
}

watch(itineraryId, () => {
  activeDayFilter.value = 'all'
  loadItinerary()
})

watch(displayedStops, (stops) => {
  if (
    stops.length > 0 &&
    !stops.some((s) => s.id === selectedStopId.value)
  ) {
    selectedStopId.value = stops[0]!.id
  }
})

onMounted(() => {
  loadItinerary()
})
</script>

<template>
  <div class="min-h-screen bg-background text-foreground">
    <LayoutAppNavbar variant="solid" />

    <main class="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
      <!-- Top Back & Quick Actions Row -->
      <div class="mb-6 flex flex-wrap items-center justify-between gap-3">
        <NuxtLink
          to="/itineraries"
          class="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-3.5 py-1.5 text-xs font-semibold text-foreground shadow-2xs transition-colors hover:bg-muted"
        >
          <ArrowLeft class="size-3.5" />
          {{ $t('itineraries.backToList') }}
        </NuxtLink>

        <NuxtLink
          to="/planner"
          class="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-3.5 py-1.5 text-xs font-semibold text-foreground shadow-2xs transition-colors hover:border-brand-lime hover:bg-brand-lime/10"
        >
          <Sparkles class="size-3.5 text-brand-forest dark:text-brand-lime" />
          <span>{{ $t('itineraries.openInAiPlanner') }}</span>
        </NuxtLink>
      </div>

      <!-- Loading Skeleton -->
      <div v-if="isLoading" class="space-y-6">
        <UiSkeleton class="h-12 w-72 rounded-full" />
        <UiSkeleton class="h-10 w-96 rounded-2xl" />
        <div class="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div class="space-y-4 lg:col-span-7">
            <UiSkeleton class="h-28 w-full rounded-3xl" />
            <UiSkeleton class="h-44 w-full rounded-3xl" />
            <UiSkeleton class="h-44 w-full rounded-3xl" />
          </div>
          <UiSkeleton class="h-[460px] w-full rounded-3xl lg:col-span-5" />
        </div>
      </div>

      <!-- Error State -->
      <div
        v-else-if="errorMessage || !itinerary"
        class="flex flex-col items-center justify-center rounded-3xl border border-destructive/30 bg-destructive/10 px-6 py-16 text-center"
      >
        <AlertCircle class="size-8 text-destructive" />
        <p class="mt-3 text-sm font-semibold text-destructive">
          {{ errorMessage || 'Itinerary not found.' }}
        </p>
        <div class="mt-4 flex items-center gap-2">
          <UiButton variant="brand" size="sm" @click="loadItinerary">
            <RefreshCw class="size-3.5" />
            {{ $t('common.tryAgain') }}
          </UiButton>
          <NuxtLink to="/itineraries">
            <UiButton variant="outline" size="sm">
              {{ $t('itineraries.backToList') }}
            </UiButton>
          </NuxtLink>
        </div>
      </div>

      <!-- Loaded Itinerary Detail -->
      <div v-else class="space-y-7">
        <!-- Segmented Pill Switcher (Matches Reference Image 2 Top Tabs) -->
        <div class="flex flex-col gap-4 border-b border-border/70 pb-6 sm:flex-row sm:items-center sm:justify-between">
          <div
            class="inline-flex w-fit items-center gap-1 rounded-full border border-border/80 bg-muted/60 p-1.5 shadow-2xs"
            role="tablist"
          >
            <button
              type="button"
              role="tab"
              :aria-selected="activeTab === 'itinerary'"
              class="inline-flex items-center gap-2 rounded-full px-5 py-2 text-xs font-bold transition-all sm:text-sm"
              :class="
                activeTab === 'itinerary'
                  ? 'bg-[#1a2e23] text-white shadow-sm dark:bg-brand-lime dark:text-brand-lime-foreground'
                  : 'text-muted-foreground hover:text-foreground'
              "
              @click="activeTab = 'itinerary'"
            >
              <ListOrdered class="size-4" />
              <span>{{ $t('itineraries.tabItinerary') }}</span>
            </button>

            <button
              type="button"
              role="tab"
              :aria-selected="activeTab === 'map'"
              class="inline-flex items-center gap-2 rounded-full px-5 py-2 text-xs font-bold transition-all sm:text-sm"
              :class="
                activeTab === 'map'
                  ? 'bg-[#1a2e23] text-white shadow-sm dark:bg-brand-lime dark:text-brand-lime-foreground'
                  : 'text-muted-foreground hover:text-foreground'
              "
              @click="activeTab = 'map'"
            >
              <MapIcon class="size-4" />
              <span>{{ $t('itineraries.tabMap') }}</span>
            </button>

            <button
              type="button"
              role="tab"
              :aria-selected="activeTab === 'gallery'"
              class="inline-flex items-center gap-2 rounded-full px-5 py-2 text-xs font-bold transition-all sm:text-sm"
              :class="
                activeTab === 'gallery'
                  ? 'bg-[#1a2e23] text-white shadow-sm dark:bg-brand-lime dark:text-brand-lime-foreground'
                  : 'text-muted-foreground hover:text-foreground'
              "
              @click="activeTab = 'gallery'"
            >
              <Images class="size-4" />
              <span>{{ $t('itineraries.tabGallery') }}</span>
            </button>
          </div>

          <!-- Compact Trip Meta Summary Pills -->
          <div class="flex flex-wrap items-center gap-2 text-xs">
            <span class="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1.5 font-semibold text-foreground">
              <UiAvatar class="size-5">
                <UiAvatarImage :src="travelerAvatar" :alt="travelerName" />
                <UiAvatarFallback class="text-[9px]">
                  {{ travelerName.slice(0, 2).toUpperCase() }}
                </UiAvatarFallback>
              </UiAvatar>
              <span>{{ travelerName }}</span>
            </span>
            <span class="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1.5 font-semibold text-foreground">
              <Calendar class="size-3.5 text-brand-forest dark:text-brand-lime" />
              {{ itinerary.total_days }} {{ Number(itinerary.total_days) === 1 ? 'day' : 'days' }}
            </span>
            <span class="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1.5 font-semibold text-foreground">
              <Wallet class="size-3.5 text-brand-forest dark:text-brand-lime" />
              {{ formatBudget(itinerary.budget) }}
            </span>
          </div>
        </div>

        <!-- Section Heading (Matches "• DAY BY DAY / The Itinerary.") -->
        <div class="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div class="inline-flex items-center gap-2 text-[11px] font-bold tracking-[0.16em] text-muted-foreground uppercase">
              <span class="size-2 rounded-full bg-brand-lime" />
              <span>{{ $t('itineraries.dayByDay') }}</span>
            </div>
            <h1 class="mt-1.5 text-3xl font-black tracking-tight text-foreground sm:text-4xl">
              {{ itinerary.title }}
            </h1>
            <p class="mt-1.5 text-sm text-muted-foreground">
              {{
                $t('itineraries.routeSummary', {
                  days: itinerary.total_days,
                  stops: totalStopsCount,
                })
              }}
              <span v-if="totalListedCost > 0" class="font-semibold text-foreground">
                · listed ${{ Math.round(totalListedCost) }}
              </span>
            </p>
          </div>

          <!-- Multi-day Filter Pills -->
          <div
            v-if="allDayGroups.length > 1"
            class="flex flex-wrap items-center gap-1.5"
          >
            <button
              type="button"
              class="rounded-full px-3.5 py-1.5 text-xs font-bold transition-colors"
              :class="
                activeDayFilter === 'all'
                  ? 'bg-[#1a2e23] text-white dark:bg-brand-lime dark:text-brand-lime-foreground'
                  : 'border border-border bg-card text-muted-foreground hover:text-foreground'
              "
              @click="activeDayFilter = 'all'"
            >
              {{ $t('itineraries.allDays') }}
            </button>
            <button
              v-for="group in allDayGroups"
              :key="group.dayNumber"
              type="button"
              class="rounded-full px-3.5 py-1.5 text-xs font-bold transition-colors"
              :class="
                activeDayFilter === group.dayNumber
                  ? 'bg-[#1a2e23] text-white dark:bg-brand-lime dark:text-brand-lime-foreground'
                  : 'border border-border bg-card text-muted-foreground hover:text-foreground'
              "
              @click="activeDayFilter = group.dayNumber"
            >
              Day {{ group.dayNumber }}
            </button>
          </div>
        </div>

        <!-- TAB 1: ITINERARY TIMELINE + STICKY ROUTE MAP -->
        <div
          v-if="activeTab === 'itinerary'"
          class="grid grid-cols-1 items-start gap-7 lg:grid-cols-12"
        >
          <!-- Left Column: Day Cards & Continuous Vertical Lime Timeline -->
          <div class="lg:col-span-7">
            <section
              v-for="(day, dayIdx) in displayedDayGroups"
              :key="day.dayNumber"
            >
              <!-- Day Summary Card (aligned with continuous timeline rail) -->
              <div class="flex gap-3.5 pb-5 sm:gap-4">
                <!-- Left Timeline Rail Continuation for Day 2+ -->
                <div class="flex w-9 shrink-0 flex-col items-center sm:w-10">
                  <div
                    v-if="dayIdx > 0"
                    class="w-0.5 flex-1 bg-brand-lime/75"
                  />
                  <span
                    v-if="dayIdx > 0"
                    class="my-1 size-2.5 shrink-0 rounded-full border-2 border-brand-lime bg-background"
                  />
                  <div
                    v-if="dayIdx > 0 && day.stops.length > 0"
                    class="w-0.5 flex-1 bg-brand-lime/75"
                  />
                </div>

                <div class="flex min-w-0 flex-1 items-start justify-between gap-4 rounded-3xl border border-border bg-card p-5 shadow-2xs">
                  <div class="min-w-0">
                    <p class="text-[11px] font-bold tracking-[0.14em] text-muted-foreground uppercase">
                      DAY {{ day.dayNumber }}
                    </p>
                    <h2 class="mt-1 text-xl font-bold tracking-tight text-foreground">
                      {{
                        day.primaryProvince
                          ? `${day.primaryProvince} Highlights`
                          : `Day ${day.dayNumber} Route`
                      }}
                    </h2>
                    <p class="mt-1 text-xs leading-relaxed text-muted-foreground sm:text-sm">
                      {{ $t('itineraries.dayCardHint') }}
                    </p>
                  </div>

                  <div class="shrink-0 text-right">
                    <p class="text-sm font-extrabold text-foreground">
                      {{ day.stops.length }} {{ day.stops.length === 1 ? 'stop' : 'stops' }}
                    </p>
                    <p class="mt-0.5 text-xs font-medium text-muted-foreground">
                      listed ${{ Math.round(day.listedCost) }}
                    </p>
                  </div>
                </div>
              </div>

              <!-- Empty Day State -->
              <div
                v-if="day.stops.length === 0"
                class="mb-5 ml-12 rounded-3xl border border-dashed border-border bg-muted/20 p-8 text-center text-xs text-muted-foreground sm:ml-14"
              >
                No stops scheduled for Day {{ day.dayNumber }} yet.
              </div>

              <!-- Vertical Lime Timeline of Stops -->
              <div v-else>
                <div
                  v-for="stop in day.stops"
                  :key="stop.id"
                  :id="`itinerary-stop-${stop.id}`"
                  class="relative flex gap-3.5 sm:gap-4"
                >
                  <!-- Timeline Track & Numbered Circle -->
                  <div class="flex w-9 shrink-0 flex-col items-center sm:w-10">
                    <button
                      type="button"
                      class="relative z-10 flex size-9 shrink-0 items-center justify-center rounded-full font-mono text-xs font-extrabold transition-all sm:size-10"
                      :class="
                        selectedStopId === stop.id
                          ? 'bg-brand-lime text-brand-lime-foreground ring-2 ring-[#101d05] shadow-sm dark:ring-white'
                          : 'bg-[#14221a] text-white hover:bg-brand-lime hover:text-brand-lime-foreground dark:bg-card dark:ring-1 dark:ring-border'
                      "
                      @click="handleSelectStop(stop.id)"
                    >
                      {{ padNumber(stop.globalOrder) }}
                    </button>

                    <!-- Continuous Vertical Lime Connector Line (connects 01 -> 02 -> 03 across all days) -->
                    <div
                      v-if="getNextDisplayedStop(stop.id)"
                      class="relative flex w-0.5 flex-1 flex-col items-center justify-center bg-brand-lime/75"
                    >
                      <span class="size-2 rounded-full bg-foreground ring-4 ring-background" />
                    </div>
                  </div>

                  <!-- Stop Card + Next-Stop Distance Pill -->
                  <div
                    class="min-w-0 flex-1 space-y-3"
                    :class="getNextDisplayedStop(stop.id) ? 'pb-6' : 'pb-1'"
                  >
                    <div
                      role="button"
                      tabindex="0"
                      class="group rounded-3xl border p-4 transition-all duration-200 sm:p-5"
                      :class="
                        selectedStopId === stop.id
                          ? 'border-brand-lime/70 bg-brand-lime/15 shadow-xs dark:bg-brand-lime/10'
                          : 'border-border bg-card hover:border-brand-lime/50 hover:shadow-2xs'
                      "
                      @click="handleSelectStop(stop.id)"
                      @keydown.enter.prevent="handleSelectStop(stop.id)"
                    >
                      <div class="flex items-start gap-3.5 sm:gap-4">
                        <!-- Thumbnail -->
                        <div class="size-16 shrink-0 overflow-hidden rounded-2xl bg-muted sm:size-20">
                          <img
                            :src="stop.imageUrl"
                            :alt="stop.name"
                            loading="lazy"
                            class="size-full object-cover transition-transform duration-300 group-hover:scale-105"
                          />
                        </div>

                        <!-- Stop Details -->
                        <div class="min-w-0 flex-1">
                          <div class="flex flex-wrap items-center justify-between gap-2">
                            <div class="flex flex-wrap items-center gap-1.5">
                              <span class="inline-flex items-center gap-1 rounded-full bg-[#14221a] px-2.5 py-1 text-[11px] font-bold text-white dark:bg-foreground dark:text-background">
                                <Clock class="size-3 text-brand-lime dark:text-background" />
                                Day {{ stop.dayNumber }} · Stop {{ stop.visitOrder }}
                              </span>
                              <span class="rounded-full bg-muted px-2.5 py-1 text-[11px] font-semibold text-muted-foreground">
                                {{ stop.categoryName }}
                              </span>
                            </div>

                            <div class="flex items-center gap-1.5">
                              <span class="rounded-full bg-brand-lime px-2.5 py-1 text-xs font-extrabold text-brand-lime-foreground">
                                {{ formatPrice(stop.entranceFee) }}
                              </span>
                              <a
                                :href="getGoogleMapsUrl(stop)"
                                target="_blank"
                                rel="noopener noreferrer"
                                class="flex size-7 items-center justify-center rounded-full border border-border bg-background/80 text-foreground transition-colors hover:bg-foreground hover:text-background"
                                aria-label="Open stop in Google Maps"
                                @click.stop
                              >
                                <ArrowUpRight class="size-3.5" />
                              </a>
                            </div>
                          </div>

                          <h3 class="mt-2.5 text-base font-bold tracking-tight text-foreground sm:text-lg">
                            {{ stop.name }}
                          </h3>

                          <p class="mt-1 inline-flex items-center gap-1 text-xs font-medium text-muted-foreground">
                            <MapPin class="size-3.5 shrink-0" />
                            <span class="truncate">{{ stop.address }}</span>
                          </p>

                          <p
                            v-if="stop.description"
                            class="mt-2 line-clamp-3 text-xs leading-relaxed text-muted-foreground sm:text-sm"
                          >
                            {{ stop.description }}
                          </p>

                          <div class="mt-2.5 flex items-center gap-4">
                            <a
                              :href="getGoogleMapsUrl(stop)"
                              target="_blank"
                              rel="noopener noreferrer"
                              class="text-xs font-bold text-foreground underline underline-offset-4 transition-colors hover:text-brand-forest dark:hover:text-brand-lime"
                              @click.stop
                            >
                              {{ $t('itineraries.openMap') }}
                            </a>
                          </div>
                        </div>
                      </div>
                    </div>

                    <!-- Travel Distance Pill to Next Stop -->
                    <div
                      v-if="getNextDisplayedStop(stop.id)"
                      class="inline-flex items-center gap-1.5 rounded-full border border-border/80 bg-card px-3 py-1 text-[11px] font-medium text-muted-foreground shadow-2xs"
                    >
                      <ArrowRight class="size-3 text-foreground" />
                      <span>
                        {{ $t('itineraries.travelToNext') }}
                        <template v-if="calculateDistanceKm(stop, getNextDisplayedStop(stop.id)!)">
                          · {{ calculateDistanceKm(stop, getNextDisplayedStop(stop.id)!) }} straight line
                        </template>
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </section>
          </div>

          <!-- Right Column: Sticky Interactive Route Map -->
          <div class="lg:sticky lg:top-24 lg:col-span-5">
            <ItineraryRouteMap
              :stops="mapStops"
              :selected-stop-id="selectedStopId"
              @select-stop="handleSelectStop"
            />
          </div>
        </div>

        <!-- TAB 2: FULL-WIDTH INTERACTIVE MAP -->
        <div v-else-if="activeTab === 'map'" class="space-y-5">
          <ItineraryRouteMap
            :stops="mapStops"
            :selected-stop-id="selectedStopId"
            height-class="h-[460px] sm:h-[560px]"
            @select-stop="handleSelectStop"
          />

          <div
            v-if="displayedStops.length > 0"
            class="flex gap-3 overflow-x-auto pb-2"
          >
            <button
              v-for="stop in displayedStops"
              :key="`map-chip-${stop.id}`"
              type="button"
              class="flex w-64 shrink-0 items-center gap-3 rounded-2xl border p-3 text-left transition-all"
              :class="
                selectedStopId === stop.id
                  ? 'border-brand-lime bg-brand-lime/15 shadow-xs'
                  : 'border-border bg-card hover:border-brand-lime/50'
              "
              @click="selectedStopId = stop.id"
            >
              <span
                class="flex size-8 shrink-0 items-center justify-center rounded-full font-mono text-xs font-extrabold"
                :class="
                  selectedStopId === stop.id
                    ? 'bg-brand-lime text-brand-lime-foreground'
                    : 'bg-[#14221a] text-white'
                "
              >
                {{ padNumber(stop.globalOrder) }}
              </span>
              <div class="min-w-0">
                <p class="truncate text-xs font-bold text-foreground">
                  {{ stop.name }}
                </p>
                <p class="truncate text-[11px] text-muted-foreground">
                  Day {{ stop.dayNumber }} · {{ formatPrice(stop.entranceFee) }}
                </p>
              </div>
            </button>
          </div>
        </div>

        <!-- TAB 3: PHOTO GALLERY -->
        <div v-else class="space-y-4">
          <div
            v-if="displayedStops.length > 0"
            class="animate-stagger grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3"
          >
            <div
              v-for="stop in displayedStops"
              :key="`gallery-${stop.id}`"
              class="group relative h-44 overflow-hidden rounded-2xl bg-neutral-900 shadow-xs sm:h-64 sm:rounded-3xl"
            >
              <img
                :src="stop.imageUrl"
                :alt="stop.name"
                loading="lazy"
                class="size-full object-cover transition-transform duration-500 group-hover:scale-105"
              />
              <div class="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-transparent" />

              <div class="absolute top-3 left-3 flex items-center gap-1.5">
                <span class="rounded-full bg-brand-lime px-2.5 py-0.5 font-mono text-[11px] font-extrabold text-brand-lime-foreground">
                  {{ padNumber(stop.globalOrder) }}
                </span>
                <span class="rounded-full bg-black/55 px-2.5 py-0.5 text-[10px] font-semibold text-white backdrop-blur-md">
                  Day {{ stop.dayNumber }}
                </span>
              </div>

              <div class="absolute right-4 bottom-4 left-4">
                <h3 class="line-clamp-1 text-base font-bold text-white">
                  {{ stop.name }}
                </h3>
                <p class="mt-0.5 flex items-center justify-between gap-2 text-xs text-white/80">
                  <span class="truncate">{{ stop.address }}</span>
                  <span class="shrink-0 font-bold text-brand-lime">
                    {{ formatPrice(stop.entranceFee) }}
                  </span>
                </p>
              </div>
            </div>
          </div>

          <div
            v-else
            class="rounded-3xl border border-dashed border-border bg-muted/20 p-12 text-center text-sm text-muted-foreground"
          >
            No photos available in this itinerary yet.
          </div>
        </div>
      </div>
    </main>

    <LayoutAppFooter />
  </div>
</template>
