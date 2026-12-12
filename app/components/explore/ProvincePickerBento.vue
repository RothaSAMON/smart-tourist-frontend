<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import {
  AlertCircle,
  ArrowUpRight,
  Building2,
  Calendar,
  CalendarDays,
  Loader2,
  MapPin,
  RefreshCw,
  Search,
  Sparkles,
  X,
} from '@lucide/vue'
import { DEFAULT_ATTRACTION_IMAGE } from '@/composables/useAttractionsApi'
import type { ApiProvinceItem } from '@/composables/useProvincesApi'

const props = withDefaults(
  defineProps<{
    provinces: ApiProvinceItem[]
    isLoading: boolean
    isLoadingMore?: boolean
    hasMore?: boolean
    totalCount?: number | null
    errorMessage?: string
    browseAllLabel?: string
    showAttractionCount?: boolean
    cardHintLabel?: string
    variant?: 'attractions' | 'businesses' | 'events'
  }>(),
  {
    isLoadingMore: false,
    hasMore: false,
    totalCount: null,
    errorMessage: '',
    browseAllLabel: 'Browse all attractions',
    showAttractionCount: true,
    cardHintLabel: '',
    variant: 'attractions',
  },
)

const emit = defineEmits<{
  selectProvince: [province: ApiProvinceItem]
  browseAll: []
  retry: []
  loadMore: []
}>()

const { t, locale } = useI18n()

const provinceSearch = ref('')
const onlyWithEvents = ref(false)
const sentinelRef = ref<HTMLElement | null>(null)

let observer: IntersectionObserver | null = null

const isEventsVariant = computed(() => props.variant === 'events')
const isBusinessesVariant = computed(() => props.variant === 'businesses')
const isAttractionsVariant = computed(
  () => props.variant === 'attractions' && props.showAttractionCount,
)

function getEventCount(item: ApiProvinceItem): number {
  const num = Number(item.events_count ?? 0)
  return Number.isFinite(num) && num > 0 ? num : 0
}

function getAttractionCount(item: ApiProvinceItem): number {
  const num = Number(item.attractions_count ?? 0)
  return Number.isFinite(num) && num > 0 ? num : 0
}

function getBusinessCount(item: ApiProvinceItem): number {
  const num = Number(item.businesses_count ?? 0)
  return Number.isFinite(num) && num > 0 ? num : 0
}

const totalEventsCount = computed(() =>
  props.provinces.reduce((sum, p) => sum + getEventCount(p), 0),
)

const totalAttractionsCount = computed(() =>
  props.provinces.reduce((sum, p) => sum + getAttractionCount(p), 0),
)

const totalBusinessesCount = computed(() =>
  props.provinces.reduce((sum, p) => sum + getBusinessCount(p), 0),
)

const provincesWithEventsCount = computed(
  () => props.provinces.filter((p) => getEventCount(p) > 0).length,
)

const orderedProvinces = computed(() => {
  if (!isEventsVariant.value) return props.provinces
  return [...props.provinces].sort((a, b) => getEventCount(b) - getEventCount(a))
})

const filteredProvinces = computed(() => {
  const q = provinceSearch.value.trim().toLowerCase()
  return orderedProvinces.value.filter((p) => {
    if (isEventsVariant.value && onlyWithEvents.value && getEventCount(p) === 0) {
      return false
    }
    if (!q) return true
    return (
      p.name.toLowerCase().includes(q) ||
      (p.khmer_name && p.khmer_name.toLowerCase().includes(q)) ||
      (p.capital && p.capital.toLowerCase().includes(q)) ||
      (p.code && p.code.toLowerCase().includes(q)) ||
      (p.description && p.description.toLowerCase().includes(q))
    )
  })
})

const displayedTotalCount = computed(() => {
  if (provinceSearch.value.trim() || onlyWithEvents.value) {
    return filteredProvinces.value.length
  }
  return props.totalCount ?? filteredProvinces.value.length
})

const useBentoLayout = computed(
  () =>
    !provinceSearch.value.trim() &&
    !onlyWithEvents.value &&
    filteredProvinces.value.length >= 5,
)

const heroProvince = computed(() =>
  useBentoLayout.value ? filteredProvinces.value[0] ?? null : null,
)
const bentoRightProvinces = computed(() =>
  useBentoLayout.value ? filteredProvinces.value.slice(1, 5) : [],
)
const remainingProvinces = computed(() =>
  useBentoLayout.value
    ? filteredProvinces.value.slice(5)
    : filteredProvinces.value,
)

function getProvinceImage(item: ApiProvinceItem): string {
  return item.image_url?.trim() || DEFAULT_ATTRACTION_IMAGE
}

function getProvinceBadgeLabel(item: ApiProvinceItem): string {
  if (item.code) return item.code
  if (item.capital && item.capital.toLowerCase() !== item.name.toLowerCase()) {
    return item.capital
  }
  return 'PROVINCE'
}

function getDisplayTitle(item: ApiProvinceItem): string {
  if (locale.value === 'km' && item.khmer_name) {
    return item.khmer_name
  }
  return item.name
}

function formatEventCountLabel(item: ApiProvinceItem): string {
  const num = getEventCount(item)
  return `${num} ${num === 1 ? t('provinces.eventSingular') : t('provinces.eventPlural')}`
}

function formatAttractionCountLabel(item: ApiProvinceItem): string {
  const num = getAttractionCount(item)
  return `${num} ${num === 1 ? 'attraction' : 'attractions'}`
}

function formatBusinessCountLabel(item: ApiProvinceItem): string {
  const num = getBusinessCount(item)
  return `${num} ${num === 1 ? 'business' : 'businesses'}`
}

function formatCardMeta(item: ApiProvinceItem): string {
  if (isEventsVariant.value) return formatEventCountLabel(item)
  if (isBusinessesVariant.value) return formatBusinessCountLabel(item)
  if (props.showAttractionCount) return formatAttractionCountLabel(item)
  return props.cardHintLabel || 'Explore local businesses'
}

function getEventStatusBadge(item: ApiProvinceItem): string | null {
  const count = getEventCount(item)
  if (count >= 3) return t('provinces.festivalHub')
  if (count >= 1) return t('provinces.liveEvents')
  return null
}

function padNumber(num: number): string {
  return num < 10 ? `0${num}` : String(num)
}

function setupIntersectionObserver() {
  if (!import.meta.client) return
  if (observer) {
    observer.disconnect()
    observer = null
  }
  if (!sentinelRef.value) return

  observer = new IntersectionObserver(
    (entries) => {
      const entry = entries[0]
      if (entry?.isIntersecting && props.hasMore && !props.isLoadingMore && !props.isLoading) {
        emit('loadMore')
      }
    },
    { rootMargin: '240px 0px' },
  )
  observer.observe(sentinelRef.value)
}

// If user searches while more pages exist on the server, load the remaining pages automatically
watch(provinceSearch, (val) => {
  if (val.trim() && props.hasMore && !props.isLoadingMore) {
    emit('loadMore')
  }
})

watch(sentinelRef, () => {
  setupIntersectionObserver()
})

watch(
  () => [props.hasMore, props.provinces.length],
  () => {
    setupIntersectionObserver()
  },
)

onMounted(() => {
  setupIntersectionObserver()
})

onBeforeUnmount(() => {
  observer?.disconnect()
  observer = null
})
</script>

<template>
  <div class="space-y-6">
    <!-- Top Toolbar: Count + Summary Badge + Search + Browse All Pill -->
    <div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div class="flex flex-wrap items-center gap-2.5">
        <div class="flex items-baseline gap-1.5">
          <span class="text-xl font-black tracking-tight text-foreground sm:text-2xl">
            {{ displayedTotalCount }}
          </span>
          <span class="text-sm font-medium text-muted-foreground">
            {{ isEventsVariant ? $t('provinces.provinces') : 'destinations' }}
          </span>
        </div>

        <!-- Attractions-mode Summary Badge -->
        <span
          v-if="isAttractionsVariant && !isLoading"
          class="inline-flex items-center gap-1.5 rounded-full bg-brand-lime/20 px-3 py-1 text-xs font-semibold text-foreground ring-1 ring-brand-lime/50"
        >
          <MapPin class="size-3.5 text-brand-forest dark:text-brand-lime" />
          <span>
            {{ totalAttractionsCount }}
            {{ totalAttractionsCount === 1 ? 'attraction' : 'attractions' }}
          </span>
        </span>

        <!-- Businesses-mode Summary Badge -->
        <span
          v-if="isBusinessesVariant && !isLoading"
          class="inline-flex items-center gap-1.5 rounded-full bg-brand-lime/20 px-3 py-1 text-xs font-semibold text-foreground ring-1 ring-brand-lime/50"
        >
          <Building2 class="size-3.5 text-brand-forest dark:text-brand-lime" />
          <span>
            {{ totalBusinessesCount }}
            {{ totalBusinessesCount === 1 ? 'business' : 'businesses' }}
          </span>
        </span>

        <!-- Event-mode Summary Badge & Quick Filter -->
        <template v-if="isEventsVariant && !isLoading">
          <span
            class="inline-flex items-center gap-1.5 rounded-full bg-brand-lime/20 px-3 py-1 text-xs font-semibold text-foreground ring-1 ring-brand-lime/50"
          >
            <CalendarDays class="size-3.5 text-brand-forest dark:text-brand-lime" />
            <span>
              {{ totalEventsCount }}
              {{ totalEventsCount === 1 ? $t('provinces.eventSingular') : $t('provinces.eventPlural') }}
            </span>
          </span>

          <div class="inline-flex items-center rounded-full border border-border bg-card p-0.5 text-xs">
            <button
              type="button"
              class="rounded-full px-2.5 py-1 font-semibold transition-colors"
              :class="
                !onlyWithEvents
                  ? 'bg-foreground text-background'
                  : 'text-muted-foreground hover:text-foreground'
              "
              @click="onlyWithEvents = false"
            >
              {{ $t('common.all') }}
            </button>
            <button
              type="button"
              class="inline-flex items-center gap-1 rounded-full px-2.5 py-1 font-semibold transition-colors"
              :class="
                onlyWithEvents
                  ? 'bg-brand-lime text-brand-lime-foreground'
                  : 'text-muted-foreground hover:text-foreground'
              "
              @click="onlyWithEvents = true"
            >
              <span>{{ $t('provinces.withEventsOnly') }}</span>
              <span
                class="rounded-full px-1.5 py-0.2 text-[10px] font-bold"
                :class="
                  onlyWithEvents
                    ? 'bg-black/15 text-brand-lime-foreground'
                    : 'bg-muted text-muted-foreground'
                "
              >
                {{ provincesWithEventsCount }}
              </span>
            </button>
          </div>
        </template>
      </div>

      <div class="flex flex-wrap items-center gap-2.5">
        <!-- Quick Province Search -->
        <div class="relative flex-1 sm:w-60 sm:flex-none">
          <Search class="pointer-events-none absolute top-1/2 left-3.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
          <UiInput
            v-model="provinceSearch"
            :placeholder="$t('provinces.searchPlaceholder')"
            class="h-9 rounded-full bg-card pr-8 pl-9 text-xs"
          />
          <button
            v-if="provinceSearch"
            type="button"
            class="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-full p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground"
            aria-label="Clear province search"
            @click="provinceSearch = ''"
          >
            <X class="size-3.5" />
          </button>
        </div>

        <!-- Browse All CTA -->
        <button
          type="button"
          class="inline-flex shrink-0 items-center gap-2 rounded-full border border-border bg-card py-1 pr-1 pl-4 text-xs font-semibold text-foreground shadow-2xs transition-all hover:border-foreground/30 hover:shadow-xs sm:text-sm"
          @click="emit('browseAll')"
        >
          <span>{{ browseAllLabel }}</span>
          <span class="flex size-7 items-center justify-center rounded-full bg-foreground text-background">
            <ArrowUpRight class="size-3.5" />
          </span>
        </button>
      </div>
    </div>

    <!-- Error State -->
    <div
      v-if="errorMessage"
      class="flex flex-col items-center rounded-3xl border border-destructive/30 bg-destructive/10 px-6 py-12 text-center"
    >
      <AlertCircle class="size-7 text-destructive" />
      <p class="mt-2.5 text-sm font-semibold text-destructive">
        {{ errorMessage }}
      </p>
      <UiButton variant="brand" size="sm" class="mt-4" @click="emit('retry')">
        <RefreshCw class="size-3.5" />
        {{ $t('common.retry') }}
      </UiButton>
    </div>

    <!-- Loading Skeleton (Matches 5-Card Bento + 2-Col Mobile / 4-Col Desktop Grid) -->
    <div v-else-if="isLoading" class="space-y-3 sm:space-y-4">
      <div class="grid grid-cols-1 gap-3 sm:gap-4 lg:grid-cols-12">
        <UiSkeleton class="h-[280px] w-full rounded-2xl sm:h-[360px] sm:rounded-3xl lg:col-span-6 lg:h-[520px]" />
        <div class="grid grid-cols-2 gap-3 sm:gap-4 lg:col-span-6 lg:h-[520px]">
          <UiSkeleton v-for="n in 4" :key="n" class="h-44 w-full rounded-2xl sm:h-52 sm:rounded-3xl lg:h-full" />
        </div>
      </div>
      <div class="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <UiSkeleton v-for="n in 4" :key="`sub-${n}`" class="h-44 w-full rounded-2xl sm:h-48 sm:rounded-3xl" />
      </div>
    </div>

    <!-- Loaded Provinces -->
    <template v-else-if="filteredProvinces.length > 0">
      <!-- Top 5 Bento Grid (1 Large Left + 2x2 Right) -->
      <div
        v-if="useBentoLayout && heroProvince"
        class="animate-stagger grid grid-cols-1 gap-3 sm:gap-4 lg:grid-cols-12"
      >
        <!-- Featured #01 Large Left Card -->
        <button
          type="button"
          class="group relative flex min-h-[260px] flex-col justify-between overflow-hidden rounded-2xl bg-neutral-900 p-4 text-left shadow-xs sm:min-h-[340px] sm:rounded-3xl sm:p-6 lg:col-span-6 lg:h-[520px]"
          @click="emit('selectProvince', heroProvince)"
        >
          <img
            :src="getProvinceImage(heroProvince)"
            :alt="heroProvince.name"
            class="absolute inset-0 size-full object-cover transition-transform duration-500 group-hover:scale-105"
          />
          <div
            class="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-black/15"
          />

          <div class="relative z-10 flex w-full flex-wrap items-center justify-between gap-2">
            <div class="flex flex-wrap items-center gap-1.5">
              <span class="rounded-full bg-white/95 px-3 py-1 text-[10px] font-bold tracking-wider text-neutral-900 uppercase shadow-xs">
                {{ getProvinceBadgeLabel(heroProvince) }}
              </span>

              <template v-if="isEventsVariant">
                <span
                  v-if="getEventStatusBadge(heroProvince)"
                  class="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/90 px-3 py-1 text-[10px] font-bold tracking-wide text-white uppercase shadow-xs backdrop-blur-md"
                >
                  <span class="size-1.5 animate-pulse rounded-full bg-brand-lime" />
                  {{ getEventStatusBadge(heroProvince) }}
                </span>
                <span class="inline-flex items-center gap-1 rounded-full bg-black/45 px-2.5 py-1 text-[10px] font-semibold text-white/95 backdrop-blur-md">
                  <Sparkles class="size-3 text-brand-lime" />
                  {{ $t('provinces.festivalsCulture') }}
                </span>
              </template>
            </div>

            <span
              v-if="isEventsVariant"
              class="inline-flex h-7 items-center gap-1.5 rounded-full px-3 text-[11px] font-bold shadow-xs"
              :class="
                getEventCount(heroProvince) > 0
                  ? 'bg-brand-lime text-brand-lime-foreground'
                  : 'bg-black/55 text-white/80 backdrop-blur-md'
              "
            >
              <Calendar class="size-3.5" />
              {{ formatEventCountLabel(heroProvince) }}
            </span>
            <span
              v-else-if="isBusinessesVariant"
              class="inline-flex h-7 items-center gap-1.5 rounded-full px-3 text-[11px] font-bold shadow-xs"
              :class="
                getBusinessCount(heroProvince) > 0
                  ? 'bg-brand-lime text-brand-lime-foreground'
                  : 'bg-black/55 text-white/80 backdrop-blur-md'
              "
            >
              <Building2 class="size-3.5" />
              {{ formatBusinessCountLabel(heroProvince) }}
            </span>
            <span
              v-else-if="isAttractionsVariant"
              class="inline-flex h-7 items-center gap-1.5 rounded-full px-3 text-[11px] font-bold shadow-xs"
              :class="
                getAttractionCount(heroProvince) > 0
                  ? 'bg-brand-lime text-brand-lime-foreground'
                  : 'bg-black/55 text-white/80 backdrop-blur-md'
              "
            >
              <MapPin class="size-3.5" />
              {{ formatAttractionCountLabel(heroProvince) }}
            </span>
            <span
              v-else
              class="inline-flex h-7 items-center rounded-full bg-black/50 px-2.5 font-mono text-[11px] font-semibold text-white backdrop-blur-md"
            >
              01
            </span>
          </div>

          <div class="relative z-10 flex w-full items-end justify-between gap-4">
            <div class="min-w-0 max-w-md">
              <h2 class="text-3xl leading-tight font-bold tracking-tight text-white sm:text-4xl">
                {{ getDisplayTitle(heroProvince) }}
              </h2>
              <p
                v-if="heroProvince.description"
                class="mt-1.5 line-clamp-2 text-xs leading-relaxed text-white/80 sm:text-sm"
              >
                {{ heroProvince.description }}
              </p>

              <!-- Rich bottom badges -->
              <div v-if="isEventsVariant" class="mt-3 flex flex-wrap items-center gap-1.5">
                <span class="inline-flex items-center gap-1 rounded-full bg-white/15 px-2.5 py-1 text-[11px] font-semibold text-white backdrop-blur-md">
                  <CalendarDays class="size-3 text-brand-lime" />
                  {{ formatEventCountLabel(heroProvince) }}
                </span>
                <span
                  v-if="getAttractionCount(heroProvince) > 0"
                  class="inline-flex items-center gap-1 rounded-full bg-white/15 px-2.5 py-1 text-[11px] font-medium text-white/90 backdrop-blur-md"
                >
                  <MapPin class="size-3 text-white/75" />
                  {{ getAttractionCount(heroProvince) }} places
                </span>
              </div>
              <div v-else-if="isBusinessesVariant" class="mt-3 flex flex-wrap items-center gap-1.5">
                <span
                  class="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold backdrop-blur-md"
                  :class="
                    getBusinessCount(heroProvince) > 0
                      ? 'bg-white/20 text-white'
                      : 'bg-black/45 text-white/75'
                  "
                >
                  <Building2 class="size-3 text-brand-lime" />
                  {{ formatBusinessCountLabel(heroProvince) }}
                </span>
              </div>
              <div v-else-if="isAttractionsVariant" class="mt-3 flex flex-wrap items-center gap-1.5">
                <span
                  class="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold backdrop-blur-md"
                  :class="
                    getAttractionCount(heroProvince) > 0
                      ? 'bg-white/20 text-white'
                      : 'bg-black/45 text-white/75'
                  "
                >
                  <MapPin class="size-3 text-brand-lime" />
                  {{ formatAttractionCountLabel(heroProvince) }}
                </span>
              </div>
              <p v-else class="mt-2.5 text-xs font-medium text-white/75">
                {{ formatCardMeta(heroProvince) }}
              </p>
            </div>

            <span class="flex size-11 shrink-0 items-center justify-center rounded-full bg-brand-lime text-brand-lime-foreground shadow-md transition-transform duration-200 group-hover:scale-110">
              <ArrowUpRight class="size-5" />
            </span>
          </div>
        </button>

        <!-- Right 2x2 Grid (#02 - #05) -->
        <div class="grid grid-cols-2 gap-3 sm:gap-4 lg:col-span-6 lg:h-[520px]">
          <button
            v-for="(item, idx) in bentoRightProvinces"
            :key="item.id"
            type="button"
            class="group relative flex min-h-[168px] flex-col justify-between overflow-hidden rounded-2xl bg-neutral-900 p-3 text-left shadow-xs sm:min-h-[210px] sm:rounded-3xl sm:p-5 lg:min-h-0"
            @click="emit('selectProvince', item)"
          >
            <img
              :src="getProvinceImage(item)"
              :alt="item.name"
              loading="lazy"
              class="absolute inset-0 size-full object-cover transition-transform duration-500 group-hover:scale-105"
            />
            <div
              class="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-black/15"
            />

            <div class="relative z-10 flex w-full items-center justify-between gap-1">
              <div class="flex min-w-0 flex-wrap items-center gap-1 sm:gap-1.5">
                <span
                  class="truncate rounded-full bg-white/95 px-2 py-0.5 text-[9px] font-bold tracking-wider text-neutral-900 uppercase shadow-xs sm:px-2.5 sm:text-[10px]"
                  :class="isEventsVariant && getEventStatusBadge(item) ? 'hidden sm:inline-flex' : ''"
                >
                  {{ getProvinceBadgeLabel(item) }}
                </span>
                <span
                  v-if="isEventsVariant && getEventStatusBadge(item)"
                  class="inline-flex items-center gap-1 rounded-full bg-emerald-500/90 px-2 py-0.5 text-[9px] font-bold tracking-wide text-white uppercase shadow-xs backdrop-blur-md"
                >
                  <span class="size-1.5 rounded-full bg-brand-lime" />
                  <span class="truncate">{{ getEventStatusBadge(item) }}</span>
                </span>
              </div>

              <span
                v-if="isEventsVariant"
                class="inline-flex h-5 shrink-0 items-center gap-1 rounded-full px-1.5 text-[10px] font-bold shadow-xs sm:h-6 sm:px-2"
                :class="
                  getEventCount(item) > 0
                    ? 'bg-brand-lime text-brand-lime-foreground'
                    : 'bg-black/55 text-white/75 backdrop-blur-md'
                "
              >
                <Calendar class="size-2.5 sm:size-3" />
                {{ getEventCount(item) }}
              </span>
              <span
                v-else-if="isBusinessesVariant"
                class="inline-flex h-5 shrink-0 items-center gap-1 rounded-full px-1.5 text-[10px] font-bold shadow-xs sm:h-6 sm:px-2"
                :class="
                  getBusinessCount(item) > 0
                    ? 'bg-brand-lime text-brand-lime-foreground'
                    : 'bg-black/55 text-white/75 backdrop-blur-md'
                "
              >
                <Building2 class="size-2.5 sm:size-3" />
                {{ getBusinessCount(item) }}
              </span>
              <span
                v-else-if="isAttractionsVariant"
                class="inline-flex h-5 shrink-0 items-center gap-1 rounded-full px-1.5 text-[10px] font-bold shadow-xs sm:h-6 sm:px-2"
                :class="
                  getAttractionCount(item) > 0
                    ? 'bg-brand-lime text-brand-lime-foreground'
                    : 'bg-black/55 text-white/75 backdrop-blur-md'
                "
              >
                <MapPin class="size-2.5 sm:size-3" />
                {{ getAttractionCount(item) }}
              </span>
              <span
                v-else
                class="inline-flex h-5 shrink-0 items-center rounded-full bg-black/50 px-1.5 font-mono text-[9px] font-semibold text-white backdrop-blur-md sm:h-6 sm:px-2 sm:text-[10px]"
              >
                {{ padNumber(idx + 2) }}
              </span>
            </div>

            <div class="relative z-10 flex w-full items-end justify-between gap-1.5 sm:gap-2">
              <div class="min-w-0">
                <h3 class="line-clamp-2 text-sm leading-snug font-bold tracking-tight text-white sm:text-lg lg:text-xl">
                  {{ getDisplayTitle(item) }}
                </h3>
                <div v-if="isEventsVariant" class="mt-1 flex flex-wrap items-center gap-1 sm:mt-1.5">
                  <span
                    class="inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 text-[9px] font-semibold backdrop-blur-md sm:px-2 sm:text-[10px]"
                    :class="
                      getEventCount(item) > 0
                        ? 'bg-white/20 text-white'
                        : 'bg-black/45 text-white/70'
                    "
                  >
                    <CalendarDays class="size-2.5 text-brand-lime" />
                    {{
                      getEventCount(item) > 0
                        ? formatEventCountLabel(item)
                        : $t('provinces.noEventsYet')
                    }}
                  </span>
                </div>
                <div v-else-if="isBusinessesVariant" class="mt-1 flex flex-wrap items-center gap-1 sm:mt-1.5">
                  <span
                    class="inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 text-[9px] font-semibold backdrop-blur-md sm:px-2 sm:text-[10px]"
                    :class="
                      getBusinessCount(item) > 0
                        ? 'bg-white/20 text-white'
                        : 'bg-black/45 text-white/70'
                    "
                  >
                    <Building2 class="size-2.5 text-brand-lime" />
                    {{ formatBusinessCountLabel(item) }}
                  </span>
                </div>
                <div v-else-if="isAttractionsVariant" class="mt-1 flex flex-wrap items-center gap-1 sm:mt-1.5">
                  <span
                    class="inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 text-[9px] font-semibold backdrop-blur-md sm:px-2 sm:text-[10px]"
                    :class="
                      getAttractionCount(item) > 0
                        ? 'bg-white/20 text-white'
                        : 'bg-black/45 text-white/70'
                    "
                  >
                    <MapPin class="size-2.5 text-brand-lime" />
                    {{ formatAttractionCountLabel(item) }}
                  </span>
                </div>
                <p v-else class="mt-0.5 truncate text-[10px] font-medium text-white/75 sm:text-[11px]">
                  {{ formatCardMeta(item) }}
                </p>
              </div>

              <span class="flex size-7 shrink-0 items-center justify-center rounded-full bg-brand-lime text-brand-lime-foreground shadow-sm transition-transform duration-200 group-hover:scale-110 sm:size-9">
                <ArrowUpRight class="size-3.5 sm:size-4" />
              </span>
            </div>
          </button>
        </div>
      </div>

      <!-- Remaining Provinces Grid (2 Columns on Mobile, 4 Columns on Desktop) -->
      <div
        v-if="remainingProvinces.length > 0"
        class="animate-stagger grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4"
      >
        <button
          v-for="(item, idx) in remainingProvinces"
          :key="item.id"
          type="button"
          class="group relative flex h-44 flex-col justify-between overflow-hidden rounded-2xl bg-neutral-900 p-3 text-left shadow-xs sm:h-52 sm:rounded-3xl sm:p-4"
          @click="emit('selectProvince', item)"
        >
          <img
            :src="getProvinceImage(item)"
            :alt="item.name"
            loading="lazy"
            class="absolute inset-0 size-full object-cover transition-transform duration-500 group-hover:scale-105"
          />
          <div
            class="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-black/15"
          />

          <div class="relative z-10 flex w-full items-center justify-between gap-1">
            <div class="flex min-w-0 flex-wrap items-center gap-1">
              <span
                class="truncate rounded-full bg-white/95 px-2 py-0.5 text-[9px] font-bold tracking-wider text-neutral-900 uppercase shadow-xs sm:px-2.5 sm:text-[10px]"
                :class="isEventsVariant && getEventStatusBadge(item) ? 'hidden sm:inline-flex' : ''"
              >
                {{ getProvinceBadgeLabel(item) }}
              </span>
              <span
                v-if="isEventsVariant && getEventStatusBadge(item)"
                class="inline-flex items-center gap-1 rounded-full bg-emerald-500/90 px-2 py-0.5 text-[9px] font-bold tracking-wide text-white uppercase shadow-xs backdrop-blur-md"
              >
                <span class="size-1.5 rounded-full bg-brand-lime" />
                <span class="truncate">{{ getEventStatusBadge(item) }}</span>
              </span>
            </div>

            <span
              v-if="isEventsVariant"
              class="inline-flex h-5 shrink-0 items-center gap-1 rounded-full px-1.5 text-[10px] font-bold shadow-xs sm:h-6 sm:px-2"
              :class="
                getEventCount(item) > 0
                  ? 'bg-brand-lime text-brand-lime-foreground'
                  : 'bg-black/55 text-white/75 backdrop-blur-md'
              "
            >
              <Calendar class="size-2.5 sm:size-3" />
              {{ getEventCount(item) }}
            </span>
            <span
              v-else-if="isBusinessesVariant"
              class="inline-flex h-5 shrink-0 items-center gap-1 rounded-full px-1.5 text-[10px] font-bold shadow-xs sm:h-6 sm:px-2"
              :class="
                getBusinessCount(item) > 0
                  ? 'bg-brand-lime text-brand-lime-foreground'
                  : 'bg-black/55 text-white/75 backdrop-blur-md'
              "
            >
              <Building2 class="size-2.5 sm:size-3" />
              {{ getBusinessCount(item) }}
            </span>
            <span
              v-else-if="isAttractionsVariant"
              class="inline-flex h-5 shrink-0 items-center gap-1 rounded-full px-1.5 text-[10px] font-bold shadow-xs sm:h-6 sm:px-2"
              :class="
                getAttractionCount(item) > 0
                  ? 'bg-brand-lime text-brand-lime-foreground'
                  : 'bg-black/55 text-white/75 backdrop-blur-md'
              "
            >
              <MapPin class="size-2.5 sm:size-3" />
              {{ getAttractionCount(item) }}
            </span>
            <span
              v-else-if="useBentoLayout"
              class="inline-flex h-5 shrink-0 items-center rounded-full bg-black/50 px-1.5 font-mono text-[9px] font-semibold text-white backdrop-blur-md sm:h-6 sm:px-2 sm:text-[10px]"
            >
              {{ padNumber(idx + 6) }}
            </span>
          </div>

          <div class="relative z-10 flex w-full items-end justify-between gap-1.5 sm:gap-2">
            <div class="min-w-0">
              <h3 class="line-clamp-2 text-sm leading-snug font-bold tracking-tight text-white sm:text-base">
                {{ getDisplayTitle(item) }}
              </h3>
              <div v-if="isEventsVariant" class="mt-1 flex flex-wrap items-center gap-1 sm:mt-1.5">
                <span
                  class="inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 text-[9px] font-semibold backdrop-blur-md sm:px-2 sm:text-[10px]"
                  :class="
                    getEventCount(item) > 0
                      ? 'bg-white/20 text-white'
                      : 'bg-black/45 text-white/70'
                  "
                >
                  <CalendarDays class="size-2.5 text-brand-lime" />
                  {{
                    getEventCount(item) > 0
                      ? formatEventCountLabel(item)
                      : $t('provinces.noEventsYet')
                  }}
                </span>
              </div>
              <div v-else-if="isBusinessesVariant" class="mt-1 flex flex-wrap items-center gap-1 sm:mt-1.5">
                <span
                  class="inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 text-[9px] font-semibold backdrop-blur-md sm:px-2 sm:text-[10px]"
                  :class="
                    getBusinessCount(item) > 0
                      ? 'bg-white/20 text-white'
                      : 'bg-black/45 text-white/70'
                  "
                >
                  <Building2 class="size-2.5 text-brand-lime" />
                  {{ formatBusinessCountLabel(item) }}
                </span>
              </div>
              <div v-else-if="isAttractionsVariant" class="mt-1 flex flex-wrap items-center gap-1 sm:mt-1.5">
                <span
                  class="inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 text-[9px] font-semibold backdrop-blur-md sm:px-2 sm:text-[10px]"
                  :class="
                    getAttractionCount(item) > 0
                      ? 'bg-white/20 text-white'
                      : 'bg-black/45 text-white/70'
                  "
                >
                  <MapPin class="size-2.5 text-brand-lime" />
                  {{ formatAttractionCountLabel(item) }}
                </span>
              </div>
              <p v-else class="mt-0.5 truncate text-[10px] font-medium text-white/75 sm:text-[11px]">
                {{ formatCardMeta(item) }}
              </p>
            </div>

            <span class="flex size-7 shrink-0 items-center justify-center rounded-full bg-brand-lime text-brand-lime-foreground shadow-sm transition-transform duration-200 group-hover:scale-110 sm:size-8">
              <ArrowUpRight class="size-3.5" />
            </span>
          </div>
        </button>
      </div>

      <!-- Infinite Scroll Sentinel + Loading More Indicator / Fallback Button -->
      <div
        v-if="hasMore || isLoadingMore"
        ref="sentinelRef"
        class="flex flex-col items-center justify-center gap-2 pt-3"
      >
        <div
          v-if="isLoadingMore"
          class="inline-flex items-center gap-2 rounded-full border border-border bg-card px-4 py-2 text-xs font-semibold text-muted-foreground shadow-2xs"
        >
          <Loader2 class="size-3.5 animate-spin text-brand-forest dark:text-brand-lime" />
          <span>Loading more provinces...</span>
        </div>
        <UiButton
          v-else-if="hasMore"
          variant="outline"
          size="sm"
          class="rounded-full text-xs font-semibold"
          @click="emit('loadMore')"
        >
          Load more provinces ({{ provinces.length }} / {{ totalCount ?? provinces.length }})
        </UiButton>
      </div>
    </template>

    <!-- Empty Search State -->
    <div
      v-else
      class="flex flex-col items-center rounded-3xl border border-dashed border-border bg-muted/30 px-6 py-14 text-center"
    >
      <MapPin class="size-8 text-muted-foreground" />
      <p class="mt-3 text-base font-semibold text-foreground">
        No matching provinces found
      </p>
      <p class="mt-1 text-xs text-muted-foreground">
        Try a different province name or browse everything directly.
      </p>
      <div class="mt-4 flex flex-wrap items-center justify-center gap-2">
        <UiButton
          v-if="provinceSearch || onlyWithEvents"
          variant="outline"
          size="sm"
          @click="provinceSearch = ''; onlyWithEvents = false"
        >
          {{ $t('common.reset') }}
        </UiButton>
        <UiButton variant="brand" size="sm" @click="emit('browseAll')">
          {{ browseAllLabel }}
        </UiButton>
      </div>
    </div>
  </div>
</template>
