<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import {
  AlertCircle,
  ArrowLeft,
  ArrowUpRight,
  Calendar,
  CalendarClock,
  ChevronLeft,
  ChevronRight,
  Clock,
  Compass,
  Loader2,
  Lock,
  MapPin,
  RefreshCw,
  RotateCcw,
  Search,
} from '@lucide/vue'
import type { ApiProvinceItem } from '@/composables/useProvincesApi'
import type { ApiPaginationMeta } from '@/types/attraction-api'
import type { ApiEvent } from '@/types/event-api'

const route = useRoute()
const { t } = useI18n()
const { fetchProvinceById } = useProvincesApi()
const { fetchEvents, fetchEventById } = useEventsApi()
const {
  canPreviewProvinces,
  canViewEvents,
  canPreviewEvents,
} = usePermissions()

const provinceId = computed(() => String(route.params.id ?? ''))

// Province detail state (GET /api/provinces/{province})
const province = ref<ApiProvinceItem | null>(null)
const isLoadingProvince = ref(true)
const provinceError = ref('')

// Events state (GET /api/events?province_id=...)
const events = ref<ApiEvent[]>([])
const paginationMeta = ref<ApiPaginationMeta | null>(null)
const currentPage = ref(1)
const eventSearch = ref('')
const upcomingOnly = ref(false)
const isLoadingEvents = ref(true)
const eventsError = ref('')

// Event detail sheet (GET /api/events/{event})
const detailSheetOpen = ref(false)
const selectedEventDetail = ref<ApiEvent | null>(null)
const isLoadingEventDetail = ref(false)
const eventDetailError = ref('')

useHead(() => ({
  title: province.value
    ? `${province.value.name} Events — RokMerl`
    : 'Province Events — RokMerl',
}))

const pageNumbers = computed(() => {
  const last = paginationMeta.value?.last_page ?? 1
  return Array.from({ length: last }, (_, idx) => idx + 1)
})

let searchDebounceTimer: ReturnType<typeof setTimeout> | null = null

async function loadProvince(id: string) {
  if (!id) return
  if (!canPreviewProvinces.value) {
    province.value = null
    isLoadingProvince.value = false
    return
  }

  isLoadingProvince.value = true
  provinceError.value = ''
  try {
    province.value = await fetchProvinceById(id)
  } catch (err) {
    const fetchErr = err as { data?: { message?: string }; message?: string }
    provinceError.value =
      fetchErr?.data?.message ||
      fetchErr?.message ||
      'Unable to load province details.'
  } finally {
    isLoadingProvince.value = false
  }
}

async function loadEvents(page = currentPage.value) {
  if (!provinceId.value) return
  if (!canViewEvents.value) {
    events.value = []
    paginationMeta.value = null
    isLoadingEvents.value = false
    return
  }

  isLoadingEvents.value = true
  eventsError.value = ''
  try {
    const result = await fetchEvents({
      page,
      province_id: provinceId.value,
      upcoming: upcomingOnly.value,
      search: eventSearch.value,
    })
    events.value = Array.isArray(result?.items) ? result.items : []
    paginationMeta.value = result?.meta ?? null
    currentPage.value = result?.meta?.current_page ?? page
  } catch (err) {
    const fetchErr = err as { data?: { message?: string }; message?: string }
    eventsError.value =
      fetchErr?.data?.message ||
      fetchErr?.message ||
      'Unable to load events for this province.'
  } finally {
    isLoadingEvents.value = false
  }
}

function resetFilters() {
  eventSearch.value = ''
  upcomingOnly.value = false
  currentPage.value = 1
  loadEvents(1)
}

function goToPage(page: number) {
  if (
    !paginationMeta.value ||
    page < 1 ||
    page > paginationMeta.value.last_page ||
    page === currentPage.value
  ) {
    return
  }
  loadEvents(page)
  if (import.meta.client) {
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }
}

async function openEventDetail(eventItem: ApiEvent) {
  if (!canPreviewEvents.value) return
  selectedEventDetail.value = eventItem
  eventDetailError.value = ''
  detailSheetOpen.value = true
  isLoadingEventDetail.value = true

  try {
    const fresh = await fetchEventById(eventItem.id)
    if (fresh) {
      selectedEventDetail.value = fresh
    }
  } catch (err) {
    const fetchErr = err as { data?: { message?: string }; message?: string }
    eventDetailError.value =
      fetchErr?.data?.message ||
      fetchErr?.message ||
      'Unable to refresh event details.'
  } finally {
    isLoadingEventDetail.value = false
  }
}

function parseDateSafe(value?: string | null): Date | null {
  if (!value) return null
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? null : date
}

function getMonthShort(value?: string | null): string {
  const date = parseDateSafe(value)
  if (!date) return 'TBA'
  return date.toLocaleDateString('en-US', { month: 'short' }).toUpperCase()
}

function getDayNumber(value?: string | null): string {
  const date = parseDateSafe(value)
  if (!date) return '--'
  return String(date.getDate()).padStart(2, '0')
}

function formatDate(value?: string | null): string {
  const date = parseDateSafe(value)
  if (!date) return value || 'TBA'
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}

function formatDateRange(start?: string | null, end?: string | null): string {
  const startText = formatDate(start)
  if (!end) return startText
  const endText = formatDate(end)
  return startText === endText ? startText : `${startText} – ${endText}`
}

function formatTimestamp(value?: string | null): string {
  const date = parseDateSafe(value)
  if (!date) return '—'
  return date.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })
}

function getEventStatus(item: ApiEvent): {
  label: string
  badgeClass: string
} {
  const now = new Date()
  const start = parseDateSafe(item.start_date)
  const end = parseDateSafe(item.end_date) ?? start

  if (start && start > now) {
    return {
      label: t('provinces.statusUpcoming'),
      badgeClass:
        'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800/60 dark:bg-emerald-950/50 dark:text-emerald-300',
    }
  }
  if (end && end >= now) {
    return {
      label: t('provinces.statusOngoing'),
      badgeClass:
        'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-800/60 dark:bg-amber-950/50 dark:text-amber-300',
    }
  }
  return {
    label: t('provinces.statusPast'),
    badgeClass: 'border-border bg-muted text-muted-foreground',
  }
}

watch(eventSearch, () => {
  if (searchDebounceTimer) clearTimeout(searchDebounceTimer)
  searchDebounceTimer = setTimeout(() => {
    currentPage.value = 1
    loadEvents(1)
  }, 300)
})

watch(upcomingOnly, () => {
  currentPage.value = 1
  loadEvents(1)
})

watch(provinceId, (nextId) => {
  currentPage.value = 1
  loadProvince(nextId)
  loadEvents(1)
})

watch(canViewEvents, (allowed) => {
  if (allowed) {
    loadEvents(currentPage.value)
  } else {
    events.value = []
    paginationMeta.value = null
  }
})

onMounted(() => {
  Promise.allSettled([loadProvince(provinceId.value), loadEvents(1)])
})

onUnmounted(() => {
  if (searchDebounceTimer) clearTimeout(searchDebounceTimer)
})
</script>

<template>
  <div class="min-h-screen bg-background text-foreground">
    <LayoutAppNavbar variant="solid" />

    <!-- No Preview Province Permission -->
    <main
      v-if="!canPreviewProvinces"
      class="mx-auto max-w-xl px-4 py-24 text-center"
    >
      <Lock class="mx-auto size-10 text-muted-foreground" />
      <h1 class="mt-3 text-xl font-bold">{{ $t('common.accessRestricted') }}</h1>
      <p class="mt-2 text-sm text-muted-foreground">
        Your account role does not currently have the
        <code class="rounded bg-muted px-1.5 py-0.5 text-xs">preview provinces</code>
        permission.
      </p>
      <div class="mt-6">
        <NuxtLink to="/provinces">
          <UiButton variant="outline" size="sm">Back to Provinces</UiButton>
        </NuxtLink>
      </div>
    </main>

    <template v-else>
      <CommonPageHeroBanner
        :title="$t('provinces.eventsIn')"
        :accent-word="province?.name || $t('provinces.province')"
        :subtitle="
          province?.description ||
          $t('provinces.eventsSubheading')
        "
        :background-image="province?.image_url || events[0]?.province?.image_url || null"
        back-to="/provinces"
        :back-label="$t('provinces.allProvinces')"
      >
        <template v-if="province" #actions>
          <NuxtLink
            :to="`/explore?province=${encodeURIComponent(province.name)}`"
          >
            <UiButton variant="brand" size="sm" class="font-semibold">
              <Compass class="size-4" />
              {{ $t('provinces.exploreAttractions') }}
              <ArrowUpRight class="size-4" />
            </UiButton>
          </NuxtLink>
        </template>
      </CommonPageHeroBanner>

      <main class="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <!-- Province Error -->
        <div
          v-if="provinceError && !province"
          class="mb-6 flex flex-col items-center justify-center rounded-3xl border border-destructive/30 bg-destructive/10 px-6 py-10 text-center"
        >
          <AlertCircle class="size-8 text-destructive" />
          <p class="mt-3 text-sm font-semibold text-destructive">
            {{ provinceError }}
          </p>
          <UiButton
            variant="brand"
            size="sm"
            class="mt-4"
            @click="loadProvince(provinceId)"
          >
            <RefreshCw class="size-3.5" />
            Retry
          </UiButton>
        </div>

        <!-- Events Section -->
        <section class="space-y-5">
        <div class="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
          <div>
            <h2 class="text-xl font-bold tracking-tight sm:text-2xl">
              {{ $t('provinces.eventsHeading', { name: province?.name || $t('provinces.province') }) }}
            </h2>
            <p class="mt-1 text-sm text-muted-foreground">
              {{ $t('provinces.eventsSubheading') }}
            </p>
          </div>

          <p v-if="canViewEvents" class="text-xs text-muted-foreground">
            {{ $t('provinces.showing') }}
            <span class="font-semibold text-foreground">{{ events.length }}</span>
            {{ $t('provinces.eventPlural') }}
            <span v-if="paginationMeta">
              ({{ paginationMeta.current_page }} / {{ paginationMeta.last_page }} ·
              {{ paginationMeta.total }})
            </span>
          </p>
        </div>

        <!-- No View Events Permission -->
        <div
          v-if="!canViewEvents"
          class="flex flex-col items-center justify-center rounded-2xl border border-border bg-muted/30 px-6 py-14 text-center"
        >
          <Lock class="size-8 text-muted-foreground" />
          <p class="mt-3 text-base font-semibold text-foreground">
            You don't have permission to view events
          </p>
          <p class="mt-1 max-w-sm text-sm text-muted-foreground">
            Your account role does not currently have the
            <code class="rounded bg-muted px-1.5 py-0.5 text-xs">view events</code>
            permission.
          </p>
        </div>

        <template v-else>
          <!-- Events Filter Bar -->
          <UiCard>
            <UiCardContent class="space-y-3">
              <div class="relative">
                <Search class="pointer-events-none absolute top-3 left-3.5 size-4 text-muted-foreground" />
                <UiInput
                  v-model="eventSearch"
                  :placeholder="$t('provinces.searchEventsPlaceholder')"
                  class="pl-10"
                />
              </div>

              <div class="flex flex-wrap items-center justify-between gap-2 border-t border-border/60 pt-3">
                <div class="flex flex-wrap items-center gap-2">
                  <UiButton
                    size="sm"
                    :variant="!upcomingOnly ? 'brand' : 'outline'"
                    @click="upcomingOnly = false"
                  >
                    {{ $t('provinces.allEvents') }}
                  </UiButton>
                  <UiButton
                    size="sm"
                    :variant="upcomingOnly ? 'brand' : 'outline'"
                    @click="upcomingOnly = true"
                  >
                    <CalendarClock class="size-3.5" />
                    {{ $t('provinces.upcomingOnly') }}
                  </UiButton>
                </div>

                <UiButton
                  v-if="eventSearch || upcomingOnly"
                  variant="ghost"
                  size="sm"
                  class="h-7 px-2 text-xs"
                  @click="resetFilters"
                >
                  <RotateCcw class="size-3" />
                  {{ $t('common.reset') }}
                </UiButton>
              </div>
            </UiCardContent>
          </UiCard>

          <!-- Events Error -->
          <div
            v-if="eventsError"
            class="flex flex-col items-center justify-center rounded-2xl border border-destructive/30 bg-destructive/10 px-6 py-10 text-center"
          >
            <AlertCircle class="size-8 text-destructive" />
            <p class="mt-3 text-sm font-semibold text-destructive">
              {{ eventsError }}
            </p>
            <UiButton
              variant="brand"
              size="sm"
              class="mt-4"
              @click="loadEvents(currentPage)"
            >
              <RefreshCw class="size-3.5" />
              Try Again
            </UiButton>
          </div>

          <!-- Loading Skeleton (2-Col Mobile, 3-Col Desktop) -->
          <div
            v-else-if="isLoadingEvents"
            class="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-3"
          >
            <UiCard
              v-for="n in 6"
              :key="n"
              class="gap-0 overflow-hidden rounded-2xl py-0 sm:rounded-3xl"
            >
              <div class="relative">
                <UiSkeleton class="h-32 w-full rounded-none sm:h-48" />
                <UiSkeleton class="absolute bottom-2.5 left-2.5 h-9 w-10 rounded-xl sm:bottom-3 sm:left-3 sm:h-11 sm:w-12" />
                <UiSkeleton class="absolute top-2.5 right-2.5 h-5 w-14 rounded-full sm:top-3 sm:right-3 sm:w-16" />
              </div>
              <div class="space-y-2 p-3 sm:p-5">
                <UiSkeleton class="h-4 w-4/5 rounded-lg sm:h-5" />
                <UiSkeleton class="h-3 w-full rounded-md" />
                <UiSkeleton class="h-3 w-2/3 rounded-md" />
              </div>
              <div class="border-t border-border/60 px-3 py-2.5 sm:px-5 sm:py-3.5">
                <UiSkeleton class="h-7 w-full rounded-full sm:h-8" />
              </div>
            </UiCard>
          </div>

          <!-- Events Grid (2-Col Mobile, 3-Col Desktop) -->
          <div
            v-else-if="events.length > 0"
            class="animate-stagger grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-3"
          >
            <UiCard
              v-for="eventItem in events"
              :key="eventItem.id"
              class="group flex h-full flex-col justify-between gap-0 overflow-hidden rounded-2xl py-0 transition-all duration-200 hover:-translate-y-0.5 hover:border-brand-lime hover:shadow-md sm:rounded-3xl"
              :class="canPreviewEvents ? 'cursor-pointer' : ''"
              @click="canPreviewEvents && openEventDetail(eventItem)"
            >
              <div>
                <!-- Event Cover Image (image_url) -->
                <div class="relative h-32 w-full overflow-hidden bg-muted sm:h-48">
                  <img
                    v-if="eventItem.image_url"
                    :src="eventItem.image_url"
                    :alt="eventItem.title"
                    loading="lazy"
                    class="size-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                  <div
                    v-else
                    class="flex size-full items-center justify-center bg-gradient-to-br from-[#0a3a26] via-[#155e25] to-[#2c921c] text-white/85"
                  >
                    <Calendar class="size-7 sm:size-8" />
                  </div>

                  <div
                    class="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/65 via-transparent to-black/15"
                  />

                  <!-- Date Badge Overlay -->
                  <div
                    class="absolute bottom-2.5 left-2.5 flex w-10 flex-col items-center justify-center rounded-xl bg-white/95 py-0.5 text-center text-neutral-900 shadow-sm backdrop-blur-xs sm:bottom-3 sm:left-3 sm:w-12 sm:py-1"
                  >
                    <span class="text-[8px] font-bold tracking-wider text-neutral-500 uppercase sm:text-[9px]">
                      {{ getMonthShort(eventItem.start_date) }}
                    </span>
                    <span class="text-sm leading-tight font-bold sm:text-base">
                      {{ getDayNumber(eventItem.start_date) }}
                    </span>
                  </div>

                  <!-- Favorite Toggle Overlay (Top-Left) -->
                  <div class="absolute top-2.5 left-2.5 z-10 sm:top-3 sm:left-3" @click.stop>
                    <CommonFavoriteButton
                      type="event"
                      :id="eventItem.id"
                      :initial-favorited="eventItem.is_favorited"
                      :initial-count="eventItem.favorites_count"
                      variant="overlay"
                      show-count
                    />
                  </div>

                  <!-- Status Pill Overlay -->
                  <span
                    class="absolute top-2.5 right-2.5 inline-flex items-center rounded-full border px-2 py-0.5 text-[9px] font-semibold backdrop-blur-xs sm:top-3 sm:right-3 sm:px-2.5 sm:text-[11px]"
                    :class="getEventStatus(eventItem).badgeClass"
                  >
                    {{ getEventStatus(eventItem).label }}
                  </span>
                </div>

                <!-- Modern Spaced Body -->
                <div class="space-y-2 p-3 sm:space-y-2.5 sm:p-5">
                  <h3 class="line-clamp-2 text-sm leading-snug font-bold tracking-tight text-foreground sm:text-base">
                    {{ eventItem.title }}
                  </h3>

                  <p
                    v-if="eventItem.description"
                    class="line-clamp-2 text-[11px] leading-relaxed text-muted-foreground sm:text-xs"
                  >
                    {{ eventItem.description }}
                  </p>

                  <div class="space-y-1 pt-0.5 text-[11px] text-muted-foreground sm:space-y-1.5 sm:text-xs">
                    <p class="flex items-center gap-1.5 text-foreground/85">
                      <Calendar class="size-3 shrink-0 text-muted-foreground sm:size-3.5" />
                      <span class="truncate">{{ formatDateRange(eventItem.start_date, eventItem.end_date) }}</span>
                    </p>
                    <p
                      v-if="eventItem.location"
                      class="flex items-center gap-1.5"
                    >
                      <MapPin class="size-3 shrink-0 sm:size-3.5" />
                      <span class="truncate">{{ eventItem.location }}</span>
                    </p>
                  </div>
                </div>
              </div>

              <div
                v-if="canPreviewEvents"
                class="flex items-center justify-between border-t border-border/60 px-3 py-2.5 text-[11px] font-semibold text-foreground sm:px-5 sm:py-3.5 sm:text-xs"
              >
                <span class="truncate">{{ $t('provinces.viewEventDetails') }}</span>
                <ArrowUpRight class="size-3.5 shrink-0 transition-transform group-hover:translate-x-0.5" />
              </div>
            </UiCard>
          </div>

          <!-- Empty State -->
          <div
            v-else
            class="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border py-16 text-center"
          >
            <Calendar class="size-8 text-muted-foreground/70" />
            <p class="mt-3 text-base font-semibold">
              {{ $t('provinces.noEventsFound', { name: province?.name || $t('provinces.province') }) }}
            </p>
            <p class="mt-1 max-w-sm text-sm text-muted-foreground">
              {{ $t('provinces.eventsSubheading') }}
            </p>
            <div class="mt-4 flex flex-wrap items-center justify-center gap-2">
              <UiButton
                v-if="eventSearch || upcomingOnly"
                variant="outline"
                size="sm"
                @click="resetFilters"
              >
                {{ $t('common.resetFilters') }}
              </UiButton>
              <NuxtLink to="/provinces">
                <UiButton variant="brand" size="sm">
                  {{ $t('provinces.browseOtherProvinces') }}
                </UiButton>
              </NuxtLink>
            </div>
          </div>

          <!-- Pagination -->
          <nav
            v-if="!isLoadingEvents && !eventsError && paginationMeta && paginationMeta.last_page > 1"
            aria-label="Province events pagination"
            class="flex items-center justify-center gap-2 pt-4"
          >
            <UiButton
              variant="outline"
              size="sm"
              :disabled="currentPage <= 1"
              @click="goToPage(currentPage - 1)"
            >
              <ChevronLeft class="size-4" />
              {{ $t('common.previous') }}
            </UiButton>

            <UiButton
              v-for="page in pageNumbers"
              :key="page"
              size="sm"
              :variant="page === currentPage ? 'brand' : 'outline'"
              class="min-w-9 px-3 font-semibold"
              @click="goToPage(page)"
            >
              {{ page }}
            </UiButton>

            <UiButton
              variant="outline"
              size="sm"
              :disabled="currentPage >= paginationMeta.last_page"
              @click="goToPage(currentPage + 1)"
            >
              {{ $t('common.next') }}
              <ChevronRight class="size-4" />
            </UiButton>
          </nav>
        </template>
      </section>

      <!-- Event Detail Sheet (GET /api/events/{event}) -->
      <UiSheet v-model:open="detailSheetOpen">
        <UiSheetContent side="right" class="w-full sm:max-w-lg">
          <UiSheetHeader class="border-b border-border/70 pb-4">
            <div class="flex flex-wrap items-center gap-1.5 pr-8">
              <span
                v-if="selectedEventDetail"
                class="inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold"
                :class="getEventStatus(selectedEventDetail).badgeClass"
              >
                {{ getEventStatus(selectedEventDetail).label }}
              </span>
              <UiBadge
                v-if="selectedEventDetail?.province?.name"
                variant="brand"
                class="font-semibold"
              >
                {{ selectedEventDetail.province.name }}
              </UiBadge>
            </div>
            <UiSheetTitle class="mt-2 text-lg leading-snug">
              {{ selectedEventDetail?.title || 'Event Details' }}
            </UiSheetTitle>
            <UiSheetDescription v-if="selectedEventDetail" class="flex flex-wrap items-center justify-between gap-2 pt-1">
              <span>
                {{ formatDateRange(selectedEventDetail.start_date, selectedEventDetail.end_date) }}
              </span>
              <CommonFavoriteButton
                type="event"
                :id="selectedEventDetail.id"
                :initial-favorited="selectedEventDetail.is_favorited"
                :initial-count="selectedEventDetail.favorites_count"
                variant="pill"
                show-label
                show-count
              />
            </UiSheetDescription>
          </UiSheetHeader>

          <div class="flex-1 space-y-5 overflow-y-auto px-5 py-4">
            <div
              v-if="isLoadingEventDetail"
              class="flex items-center gap-2 text-xs text-muted-foreground"
            >
              <Loader2 class="size-3.5 animate-spin" />
              Loading latest event details...
            </div>

            <div
              v-if="eventDetailError"
              class="rounded-xl border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 text-xs text-destructive"
            >
              {{ eventDetailError }}
            </div>

            <template v-if="selectedEventDetail">
              <!-- Event Cover Image (prioritizes event.image_url, falls back to province.image_url) -->
              <div
                v-if="
                  selectedEventDetail.image_url ||
                  selectedEventDetail.province?.image_url ||
                  province?.image_url
                "
                class="relative h-48 w-full overflow-hidden rounded-2xl border border-border/80 bg-muted"
              >
                <img
                  :src="
                    selectedEventDetail.image_url ||
                    selectedEventDetail.province?.image_url ||
                    province?.image_url ||
                    ''
                  "
                  :alt="selectedEventDetail.title"
                  class="size-full object-cover"
                />
                <div
                  class="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/65 via-transparent to-transparent"
                />
                <span
                  v-if="selectedEventDetail.province?.name || province?.name"
                  class="absolute bottom-2.5 left-3 inline-flex items-center gap-1 rounded-full bg-black/55 px-2.5 py-0.5 text-[11px] font-semibold text-white backdrop-blur-xs"
                >
                  <MapPin class="size-3" />
                  {{ selectedEventDetail.province?.name || province?.name }}
                </span>
              </div>

              <div class="space-y-3 rounded-2xl border border-border/80 bg-muted/30 p-4 text-sm">
                <div class="flex items-start gap-2.5">
                  <Calendar class="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                  <div>
                    <p class="text-xs font-semibold text-muted-foreground uppercase">
                      {{ $t('provinces.dates') }}
                    </p>
                    <p class="mt-0.5 font-medium text-foreground">
                      {{ formatDateRange(selectedEventDetail.start_date, selectedEventDetail.end_date) }}
                    </p>
                  </div>
                </div>

                <div
                  v-if="selectedEventDetail.location"
                  class="flex items-start gap-2.5"
                >
                  <MapPin class="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                  <div>
                    <p class="text-xs font-semibold text-muted-foreground uppercase">
                      {{ $t('provinces.location') }}
                    </p>
                    <p class="mt-0.5 font-medium text-foreground">
                      {{ selectedEventDetail.location }}
                    </p>
                  </div>
                </div>

                <div
                  v-if="selectedEventDetail.province?.name"
                  class="flex items-start gap-2.5"
                >
                  <Compass class="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                  <div>
                    <p class="text-xs font-semibold text-muted-foreground uppercase">
                      {{ $t('provinces.province') }}
                    </p>
                    <p class="mt-0.5 font-medium text-foreground">
                      {{ selectedEventDetail.province.name }}
                    </p>
                  </div>
                </div>
              </div>

              <div>
                <h3 class="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                  {{ $t('provinces.aboutEvent') }}
                </h3>
                <p class="mt-2 whitespace-pre-line text-sm leading-relaxed text-foreground/90">
                  {{ selectedEventDetail.description || 'No additional description provided for this event.' }}
                </p>
              </div>

              <UiSeparator />
              <div class="grid grid-cols-2 gap-3 text-xs text-muted-foreground">
                <div class="flex items-start gap-1.5">
                  <Clock class="mt-0.5 size-3.5 shrink-0" />
                  <div>
                    <p class="font-semibold text-foreground/80">{{ $t('provinces.created') }}</p>
                    <p>{{ formatTimestamp(selectedEventDetail.created_at) }}</p>
                  </div>
                </div>
                <div class="flex items-start gap-1.5">
                  <Clock class="mt-0.5 size-3.5 shrink-0" />
                  <div>
                    <p class="font-semibold text-foreground/80">{{ $t('provinces.updated') }}</p>
                    <p>{{ formatTimestamp(selectedEventDetail.updated_at) }}</p>
                  </div>
                </div>
              </div>
            </template>
          </div>
        </UiSheetContent>
      </UiSheet>
    </main>
    </template>

    <LayoutAppFooter />
  </div>
</template>
