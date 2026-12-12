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

definePageMeta({
  alias: ['/events'],
})

useHead({
  title: 'Events Across Cambodia — RokMerl',
})

const { t } = useI18n()
const {
  provinces: apiProvinces,
  provincesTotal,
  hasMoreProvinces,
  isLoadingProvinces,
  isLoadingMoreProvinces,
  fetchProvinces,
  loadMoreProvinces,
} = useProvincesApi()
const { fetchEvents, fetchEventById } = useEventsApi()
const {
  canViewProvinces,
  canPreviewProvinces,
  canViewEvents,
  canPreviewEvents,
} = usePermissions()

// Step 1: Province picker ('provinces') | Step 2: All Events inline ('events')
const viewMode = ref<'provinces' | 'events'>('provinces')
const provincesError = ref('')

// All Events explorer state
const events = ref<ApiEvent[]>([])
const paginationMeta = ref<ApiPaginationMeta | null>(null)
const currentPage = ref(1)
const eventSearch = ref('')
const upcomingOnly = ref(false)
const isLoadingEvents = ref(false)
const eventsError = ref('')

// Event detail dialog
const detailDialogOpen = ref(false)
const selectedEventDetail = ref<ApiEvent | null>(null)
const isLoadingEventDetail = ref(false)
const eventDetailError = ref('')

let searchDebounceTimer: ReturnType<typeof setTimeout> | null = null

const pageNumbers = computed(() => {
  const last = paginationMeta.value?.last_page ?? 1
  return Array.from({ length: last }, (_, idx) => idx + 1)
})

async function loadProvinces(force = false) {
  if (!canViewProvinces.value) return
  provincesError.value = ''
  try {
    await fetchProvinces(force)
  } catch (err) {
    const fetchErr = err as { data?: { message?: string }; message?: string }
    provincesError.value =
      fetchErr?.data?.message ||
      fetchErr?.message ||
      'Unable to load provinces from the server.'
  }
}

async function loadAllEvents(page = currentPage.value) {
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
      'Unable to load events from the server.'
  } finally {
    isLoadingEvents.value = false
  }
}

function handleSelectProvince(province: ApiProvinceItem) {
  if (canPreviewProvinces.value) {
    navigateTo(`/provinces/${province.id}`)
    return
  }
  handleBrowseAllEvents()
}

function handleBrowseAllEvents() {
  viewMode.value = 'events'
  currentPage.value = 1
  loadAllEvents(1)
  if (import.meta.client) {
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }
}

function backToProvinces() {
  viewMode.value = 'provinces'
  eventSearch.value = ''
  upcomingOnly.value = false
  if (import.meta.client) {
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }
}

function goToPage(page: number) {
  const last = paginationMeta.value?.last_page ?? 1
  if (page < 1 || page > last || page === currentPage.value) return
  currentPage.value = page
  loadAllEvents(page)
  if (import.meta.client) {
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }
}

function resetEventFilters() {
  eventSearch.value = ''
  upcomingOnly.value = false
  currentPage.value = 1
  loadAllEvents(1)
}

async function openEventDetail(eventItem: ApiEvent) {
  if (!canPreviewEvents.value) return
  selectedEventDetail.value = eventItem
  eventDetailError.value = ''
  detailDialogOpen.value = true
  isLoadingEventDetail.value = true

  try {
    const fresh = await fetchEventById(eventItem.id)
    if (fresh) selectedEventDetail.value = fresh
  } catch (err) {
    const fetchErr = err as { data?: { message?: string }; message?: string }
    eventDetailError.value =
      fetchErr?.data?.message ||
      fetchErr?.message ||
      'Unable to load full event details.'
  } finally {
    isLoadingEventDetail.value = false
  }
}

function formatDate(dateStr?: string | null): string {
  if (!dateStr) return 'TBA'
  const date = new Date(dateStr)
  if (Number.isNaN(date.getTime())) return dateStr
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}

function formatDateRange(start?: string | null, end?: string | null): string {
  const startLabel = formatDate(start)
  if (!end) return startLabel
  const endLabel = formatDate(end)
  return startLabel === endLabel ? startLabel : `${startLabel} – ${endLabel}`
}

function getEventStatus(eventItem: ApiEvent): {
  label: string
  badgeClass: string
} {
  const now = new Date()
  now.setHours(0, 0, 0, 0)
  const start = new Date(eventItem.start_date)
  const end = eventItem.end_date ? new Date(eventItem.end_date) : start

  if (!Number.isNaN(end.getTime()) && end < now) {
    return {
      label: t('provinces.statusPast'),
      badgeClass: 'bg-black/60 text-white/85',
    }
  }
  if (!Number.isNaN(start.getTime()) && start <= now && end >= now) {
    return {
      label: t('provinces.statusOngoing'),
      badgeClass: 'bg-brand-lime text-brand-lime-foreground',
    }
  }
  return {
    label: t('provinces.statusUpcoming'),
    badgeClass: 'bg-emerald-500 text-white',
  }
}

function syncEventFavoriteState(
  eventId: number,
  state: { favorited: boolean; count: number },
) {
  events.value = events.value.map((item) =>
    item.id === eventId
      ? { ...item, is_favorited: state.favorited, favorites_count: state.count }
      : item,
  )
  if (selectedEventDetail.value?.id === eventId) {
    selectedEventDetail.value = {
      ...selectedEventDetail.value,
      is_favorited: state.favorited,
      favorites_count: state.count,
    }
  }
}

watch(upcomingOnly, () => {
  if (viewMode.value !== 'events') return
  currentPage.value = 1
  loadAllEvents(1)
})

watch(eventSearch, () => {
  if (viewMode.value !== 'events') return
  if (searchDebounceTimer) clearTimeout(searchDebounceTimer)
  searchDebounceTimer = setTimeout(() => {
    currentPage.value = 1
    loadAllEvents(1)
  }, 350)
})

onMounted(() => {
  loadProvinces()
})

onUnmounted(() => {
  if (searchDebounceTimer) clearTimeout(searchDebounceTimer)
})
</script>

<template>
  <div class="min-h-screen bg-background text-foreground">
    <LayoutAppNavbar variant="solid" />

    <CommonPageHeroBanner
      :title="$t('provinces.heroTitle')"
      :accent-word="$t('provinces.heroAccent')"
      :subtitle="$t('provinces.heroSubtitle')"
    />

    <main class="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <!-- No View Permission -->
      <div
        v-if="!canViewProvinces && !canViewEvents"
        class="flex flex-col items-center justify-center rounded-2xl border border-border bg-muted/30 px-6 py-16 text-center"
      >
        <Lock class="size-8 text-muted-foreground" />
        <p class="mt-3 text-base font-semibold text-foreground">
          You don't have permission to view events
        </p>
        <p class="mt-1 max-w-sm text-sm text-muted-foreground">
          Your account role does not currently have the required permission to browse provinces or events.
        </p>
      </div>

      <!-- STEP 1: Province-First Bento Picker with Rich Event Badges -->
      <ExploreProvincePickerBento
        v-else-if="viewMode === 'provinces'"
        variant="events"
        :provinces="apiProvinces"
        :total-count="provincesTotal"
        :has-more="hasMoreProvinces"
        :is-loading="isLoadingProvinces && apiProvinces.length === 0"
        :is-loading-more="isLoadingMoreProvinces"
        :error-message="provincesError"
        :browse-all-label="$t('provinces.browseAllEvents')"
        @select-province="handleSelectProvince"
        @browse-all="handleBrowseAllEvents"
        @load-more="loadMoreProvinces()"
        @retry="loadProvinces(true)"
      />

      <!-- STEP 2: All Events Explorer Across Cambodia -->
      <div v-else class="space-y-6">
        <!-- Back to Provinces + Heading -->
        <div class="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div class="space-y-2">
            <button
              type="button"
              class="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-3.5 py-1.5 text-xs font-semibold text-foreground shadow-2xs transition-colors hover:bg-muted"
              @click="backToProvinces"
            >
              <ArrowLeft class="size-3.5" />
              {{ $t('provinces.allProvinces') }}
            </button>

            <div>
              <h2 class="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
                {{ $t('provinces.allEventsHeading') }}
              </h2>
              <p class="mt-1 text-sm text-muted-foreground">
                {{ $t('provinces.allEventsSubheading') }}
              </p>
            </div>
          </div>

          <p v-if="paginationMeta" class="text-xs font-medium text-muted-foreground">
            {{ $t('provinces.showing') }}
            <span class="font-semibold text-foreground">{{ events.length }}</span>
            {{ $t('provinces.of') }} {{ paginationMeta.total }} {{ $t('provinces.eventPlural') }}
          </p>
        </div>

        <!-- Compact Search & Upcoming Toggle Bar -->
        <div class="flex flex-col gap-3 rounded-2xl border border-border bg-card p-3 sm:flex-row sm:items-center sm:justify-between">
          <div class="relative flex-1 sm:max-w-md">
            <Search class="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" />
            <UiInput
              v-model="eventSearch"
              :placeholder="$t('provinces.searchAllEventsPlaceholder')"
              class="h-10 rounded-full pl-10"
            />
          </div>

          <div class="flex flex-wrap items-center gap-2">
            <div class="inline-flex items-center rounded-full border border-border bg-muted/50 p-1 text-xs">
              <button
                type="button"
                class="rounded-full px-3.5 py-1.5 font-semibold transition-colors"
                :class="
                  !upcomingOnly
                    ? 'bg-foreground text-background shadow-2xs'
                    : 'text-muted-foreground hover:text-foreground'
                "
                @click="upcomingOnly = false"
              >
                {{ $t('provinces.allEvents') }}
              </button>
              <button
                type="button"
                class="inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 font-semibold transition-colors"
                :class="
                  upcomingOnly
                    ? 'bg-brand-lime text-brand-lime-foreground shadow-2xs'
                    : 'text-muted-foreground hover:text-foreground'
                "
                @click="upcomingOnly = true"
              >
                <CalendarClock class="size-3.5" />
                {{ $t('provinces.upcomingOnly') }}
              </button>
            </div>

            <UiButton
              v-if="eventSearch || upcomingOnly"
              variant="ghost"
              size="sm"
              class="rounded-full"
              @click="resetEventFilters"
            >
              <RotateCcw class="size-3.5" />
              {{ $t('common.reset') }}
            </UiButton>
          </div>
        </div>

        <!-- Events Error State -->
        <div
          v-if="eventsError"
          class="flex flex-col items-center justify-center rounded-2xl border border-destructive/30 bg-destructive/10 px-6 py-12 text-center"
        >
          <AlertCircle class="size-8 text-destructive" />
          <p class="mt-3 text-sm font-semibold text-destructive">
            {{ eventsError }}
          </p>
          <UiButton variant="brand" size="sm" class="mt-4" @click="loadAllEvents(currentPage)">
            <RefreshCw class="size-3.5" />
            {{ $t('common.tryAgain') }}
          </UiButton>
        </div>

        <!-- Events Loading Skeleton (2-Col Mobile, 3-Col Desktop) -->
        <div
          v-else-if="isLoadingEvents"
          class="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-3"
        >
          <UiCard v-for="n in 6" :key="n" class="gap-0 overflow-hidden rounded-2xl py-0 sm:rounded-3xl">
            <UiSkeleton class="h-32 w-full rounded-none sm:h-48" />
            <div class="space-y-2 p-3 sm:p-5">
              <UiSkeleton class="h-4 w-3/4 rounded-lg sm:h-5" />
              <UiSkeleton class="h-3 w-full rounded-md" />
              <UiSkeleton class="h-3 w-2/3 rounded-md" />
            </div>
            <div class="flex items-center justify-between border-t border-border/60 px-3 py-2.5 sm:px-5 sm:py-3.5">
              <UiSkeleton class="h-3.5 w-20 rounded-md sm:w-28" />
              <UiSkeleton class="h-3.5 w-6 rounded-md sm:w-20" />
            </div>
          </UiCard>
        </div>

        <!-- Events Grid (2-Col Mobile, 3-Col Desktop) -->
        <div
          v-else-if="events.length > 0"
          class="animate-stagger grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-3"
        >
          <UiCard
            v-for="item in events"
            :key="item.id"
            class="group flex h-full flex-col justify-between gap-0 overflow-hidden rounded-2xl py-0 transition-all duration-200 sm:rounded-3xl"
            :class="
              canPreviewEvents
                ? 'cursor-pointer hover:-translate-y-0.5 hover:border-brand-lime hover:shadow-md'
                : ''
            "
            @click="openEventDetail(item)"
          >
            <div>
              <!-- Event Image & Badges -->
              <div class="relative h-32 w-full overflow-hidden bg-muted sm:h-48">
                <img
                  v-if="item.image_url"
                  :src="item.image_url"
                  :alt="item.title"
                  loading="lazy"
                  class="size-full object-cover transition-transform duration-500 group-hover:scale-105"
                />
                <div
                  v-else
                  class="flex size-full items-center justify-center bg-gradient-to-br from-[#0a3a26] via-[#155e25] to-[#2c921c] text-white/90"
                >
                  <Calendar class="size-7 sm:size-9" />
                </div>
                <div class="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-transparent" />

                <!-- Top Left: Status + Province Badge -->
                <div class="absolute top-2.5 left-2.5 flex max-w-[calc(100%-4rem)] flex-wrap items-center gap-1 sm:top-3 sm:left-3 sm:gap-1.5">
                  <span
                    class="rounded-full px-2 py-0.5 text-[9px] font-bold tracking-wide uppercase shadow-xs sm:px-2.5 sm:text-[10px]"
                    :class="getEventStatus(item).badgeClass"
                  >
                    {{ getEventStatus(item).label }}
                  </span>
                  <span
                    v-if="item.province?.name"
                    class="hidden items-center gap-1 rounded-full bg-white/95 px-2.5 py-0.5 text-[10px] font-bold text-neutral-900 shadow-xs sm:inline-flex"
                  >
                    <MapPin class="size-2.5 text-brand-forest" />
                    {{ item.province.name }}
                  </span>
                </div>

                <!-- Top Right: Favorite -->
                <div class="absolute top-2.5 right-2.5 sm:top-3 sm:right-3" @click.stop>
                  <CommonFavoriteButton
                    type="event"
                    :id="item.id"
                    :initial-favorited="Boolean(item.is_favorited)"
                    :initial-count="item.favorites_count ?? 0"
                    variant="overlay"
                    show-count
                  />
                </div>

                <!-- Bottom Left: Date Pill -->
                <div class="absolute right-2.5 bottom-2.5 left-2.5 sm:right-3 sm:bottom-3 sm:left-3">
                  <span class="inline-flex max-w-full items-center gap-1 rounded-full bg-black/65 px-2 py-0.5 text-[10px] font-semibold text-white backdrop-blur-md sm:gap-1.5 sm:px-2.5 sm:py-1 sm:text-[11px]">
                    <Calendar class="size-2.5 shrink-0 text-brand-lime sm:size-3" />
                    <span class="truncate">{{ formatDateRange(item.start_date, item.end_date) }}</span>
                  </span>
                </div>
              </div>

              <!-- Modern Spaced Body -->
              <div class="space-y-1.5 p-3 sm:space-y-2 sm:p-5">
                <p
                  v-if="item.province?.name"
                  class="text-[10px] font-bold tracking-wider text-brand-forest uppercase sm:hidden dark:text-brand-lime"
                >
                  {{ item.province.name }}
                </p>
                <h3 class="line-clamp-2 text-sm leading-snug font-bold tracking-tight text-foreground sm:text-lg">
                  {{ item.title }}
                </h3>
                <p
                  v-if="item.description"
                  class="line-clamp-2 text-[11px] leading-relaxed text-muted-foreground sm:text-xs"
                >
                  {{ item.description }}
                </p>
              </div>
            </div>

            <!-- Clean Footer Bar -->
            <div class="flex items-center justify-between gap-2 border-t border-border/60 px-3 py-2.5 text-[11px] sm:px-5 sm:py-3.5 sm:text-xs">
              <span class="inline-flex min-w-0 items-center gap-1 truncate text-muted-foreground">
                <MapPin class="size-3 shrink-0 sm:size-3.5" />
                <span class="truncate">{{ item.location || item.province?.name || 'Cambodia' }}</span>
              </span>

              <span
                v-if="canPreviewEvents"
                class="inline-flex shrink-0 items-center gap-1 font-semibold text-foreground transition-transform group-hover:translate-x-0.5"
              >
                <span class="hidden sm:inline">{{ $t('provinces.viewEventDetails') }}</span>
                <ArrowUpRight class="size-3.5" />
              </span>
            </div>
          </UiCard>
        </div>

        <!-- Empty State -->
        <div
          v-else
          class="flex flex-col items-center justify-center rounded-3xl border border-dashed border-border bg-muted/20 px-6 py-16 text-center"
        >
          <Calendar class="size-9 text-muted-foreground/70" />
          <p class="mt-3 text-base font-semibold text-foreground">
            {{ $t('provinces.noAllEventsFound') }}
          </p>
          <div class="mt-4 flex flex-wrap items-center justify-center gap-2">
            <UiButton
              v-if="eventSearch || upcomingOnly"
              variant="outline"
              size="sm"
              @click="resetEventFilters"
            >
              {{ $t('common.reset') }}
            </UiButton>
            <UiButton variant="brand" size="sm" @click="backToProvinces">
              {{ $t('provinces.allProvinces') }}
            </UiButton>
          </div>
        </div>

        <!-- Pagination -->
        <div
          v-if="paginationMeta && paginationMeta.last_page > 1"
          class="flex items-center justify-center gap-1.5 pt-2"
        >
          <UiButton
            variant="outline"
            size="sm"
            class="rounded-full"
            :disabled="currentPage <= 1"
            @click="goToPage(currentPage - 1)"
          >
            <ChevronLeft class="size-4" />
          </UiButton>

          <UiButton
            v-for="page in pageNumbers"
            :key="page"
            :variant="page === currentPage ? 'brand' : 'outline'"
            size="sm"
            class="size-8 rounded-full p-0 text-xs"
            @click="goToPage(page)"
          >
            {{ page }}
          </UiButton>

          <UiButton
            variant="outline"
            size="sm"
            class="rounded-full"
            :disabled="currentPage >= paginationMeta.last_page"
            @click="goToPage(currentPage + 1)"
          >
            <ChevronRight class="size-4" />
          </UiButton>
        </div>
      </div>
    </main>

    <!-- Event Detail Sheet -->
    <UiSheet v-model:open="detailDialogOpen">
      <UiSheetContent side="right" class="w-full overflow-y-auto p-0 sm:max-w-xl">
        <template v-if="selectedEventDetail">
          <div class="relative h-56 w-full overflow-hidden bg-muted">
            <img
              v-if="selectedEventDetail.image_url"
              :src="selectedEventDetail.image_url"
              :alt="selectedEventDetail.title"
              class="size-full object-cover"
            />
            <div
              v-else
              class="flex size-full items-center justify-center bg-gradient-to-br from-[#0a3a26] via-[#155e25] to-[#2c921c] text-white"
            >
              <Calendar class="size-10" />
            </div>
            <div class="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent" />
            <div class="absolute bottom-3 left-4 flex flex-wrap items-center gap-2">
              <span
                class="rounded-full px-2.5 py-0.5 text-[10px] font-bold tracking-wide uppercase"
                :class="getEventStatus(selectedEventDetail).badgeClass"
              >
                {{ getEventStatus(selectedEventDetail).label }}
              </span>
              <span
                v-if="selectedEventDetail.province?.name"
                class="inline-flex items-center gap-1 rounded-full bg-white/95 px-2.5 py-0.5 text-[10px] font-bold text-neutral-900"
              >
                <MapPin class="size-2.5" />
                {{ selectedEventDetail.province.name }}
              </span>
            </div>
          </div>

          <div class="space-y-4 p-6">
            <UiSheetHeader class="p-0 text-left">
              <UiSheetTitle class="text-xl leading-snug">
                {{ selectedEventDetail.title }}
              </UiSheetTitle>
              <UiSheetDescription v-if="isLoadingEventDetail" class="flex items-center gap-1.5 text-xs">
                <Loader2 class="size-3.5 animate-spin" />
                Loading details...
              </UiSheetDescription>
            </UiSheetHeader>

            <p v-if="eventDetailError" class="text-xs text-destructive">
              {{ eventDetailError }}
            </p>

            <div class="grid grid-cols-1 gap-3 rounded-2xl border border-border bg-muted/40 p-3.5 text-xs sm:grid-cols-2">
              <div class="flex items-start gap-2">
                <Calendar class="mt-0.5 size-4 shrink-0 text-primary" />
                <div>
                  <p class="font-semibold text-foreground">{{ $t('provinces.dates') }}</p>
                  <p class="text-muted-foreground">
                    {{ formatDateRange(selectedEventDetail.start_date, selectedEventDetail.end_date) }}
                  </p>
                </div>
              </div>
              <div class="flex items-start gap-2">
                <MapPin class="mt-0.5 size-4 shrink-0 text-primary" />
                <div>
                  <p class="font-semibold text-foreground">{{ $t('provinces.location') }}</p>
                  <p class="text-muted-foreground">
                    {{ selectedEventDetail.location || selectedEventDetail.province?.name || 'Cambodia' }}
                  </p>
                </div>
              </div>
            </div>

            <div v-if="selectedEventDetail.description" class="space-y-1.5">
              <h4 class="text-xs font-bold tracking-wider text-muted-foreground uppercase">
                {{ $t('provinces.aboutEvent') }}
              </h4>
              <p class="text-sm leading-relaxed whitespace-pre-line text-foreground/90">
                {{ selectedEventDetail.description }}
              </p>
            </div>

            <div class="flex flex-wrap items-center justify-between gap-2 border-t border-border/70 pt-4">
              <CommonFavoriteButton
                type="event"
                :id="selectedEventDetail.id"
                :initial-favorited="Boolean(selectedEventDetail.is_favorited)"
                :initial-count="selectedEventDetail.favorites_count ?? 0"
                variant="outline"
                show-count
                show-label
              />

              <NuxtLink
                v-if="selectedEventDetail.province?.id && canPreviewProvinces"
                :to="`/provinces/${selectedEventDetail.province.id}`"
                class="inline-flex items-center gap-1.5 rounded-full bg-brand-lime px-4 py-2 text-xs font-bold text-brand-lime-foreground transition-opacity hover:opacity-90"
                @click="detailDialogOpen = false"
              >
                <span>{{ $t('provinces.eventsIn') }} {{ selectedEventDetail.province.name }}</span>
                <ArrowUpRight class="size-3.5" />
              </NuxtLink>
            </div>
          </div>
        </template>
      </UiSheetContent>
    </UiSheet>

    <LayoutAppFooter />
  </div>
</template>
