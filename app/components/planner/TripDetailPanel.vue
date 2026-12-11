<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import {
  AlertCircle,
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  ArrowUpRight,
  Calendar,
  CheckCircle2,
  DollarSign,
  Loader2,
  Lock,
  MapPin,
  PanelLeft,
  Pencil,
  Plus,
  RefreshCw,
  Star,
  Trash2,
} from '@lucide/vue'
import { DEFAULT_ATTRACTION_IMAGE } from '@/composables/useAttractionsApi'
import { groupItineraryDays } from '@/composables/useItinerariesApi'
import { isForbiddenError } from '@/composables/usePermissions'
import type { ApiAttraction } from '@/types/attraction-api'
import type {
  AddItineraryStopPayload,
  ApiItinerary,
  ApiItineraryItem,
  UpdateItineraryStopPayload,
} from '@/types/itinerary-api'

const props = defineProps<{
  itineraryId: number
  apiAttractions: ApiAttraction[]
  attractionOptions: { value: string; label: string }[]
}>()

const emit = defineEmits<{
  backToChat: []
  openTrips: []
  editTrip: [trip: ApiItinerary]
  deleteTrip: [trip: ApiItinerary]
  updated: []
}>()

const { canEditRecord, canDeleteRecord, canPreviewItineraries } = usePermissions()
const {
  fetchItineraryById,
  addItineraryStop,
  updateItineraryStop,
  deleteItineraryStop,
} = useItinerariesApi()

const itinerary = ref<ApiItinerary | null>(null)
const isLoading = ref(true)
const errorMessage = ref('')
const isForbiddenAccess = ref(false)
const actionBanner = ref('')
const permissionNotice = ref('')

// Add / Edit Stop Sheet
const stopSheetOpen = ref(false)
const editingStop = ref<ApiItineraryItem | null>(null)
const stopDefaultDay = ref(1)
const stopDefaultOrder = ref(1)
const isSavingStop = ref(false)
const stopFormError = ref('')
const busyStopId = ref<number | null>(null)

const canEditThisItinerary = computed(() =>
  canEditRecord('itineraries', itinerary.value),
)
const canDeleteThisItinerary = computed(() =>
  canDeleteRecord('itineraries', itinerary.value),
)

const attractionById = computed(() => {
  const map = new Map<number, ApiAttraction>()
  for (const attr of props.apiAttractions) {
    map.set(attr.id, attr)
  }
  return map
})

const groupedDays = computed(() => groupItineraryDays(itinerary.value))

const totalStopsCount = computed(() =>
  groupedDays.value.reduce((sum, day) => sum + day.items.length, 0),
)

const estimatedEntranceCost = computed(() =>
  groupedDays.value.reduce((sum, day) => {
    return (
      sum +
      day.items.reduce((daySum, stop) => {
        const raw =
          stop.attraction?.entrance_fee ??
          attractionById.value.get(stop.attraction_id)?.entrance_fee
        const fee = Number(raw ?? 0)
        return daySum + (Number.isFinite(fee) && fee > 0 ? fee : 0)
      }, 0)
    )
  }, 0),
)

function showBanner(msg: string) {
  actionBanner.value = msg
  setTimeout(() => {
    if (actionBanner.value === msg) actionBanner.value = ''
  }, 3500)
}

function showPermissionNotice(msg: string) {
  permissionNotice.value = msg
  setTimeout(() => {
    if (permissionNotice.value === msg) permissionNotice.value = ''
  }, 4500)
}

function formatBudget(value: number | string | null | undefined): string {
  const num = Number(value ?? 0)
  if (!Number.isFinite(num)) return '$0'
  return `$${num.toLocaleString('en-US', {
    minimumFractionDigits: num % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  })}`
}

function getStopName(stop: ApiItineraryItem): string {
  return (
    stop.attraction?.name ||
    attractionById.value.get(stop.attraction_id)?.name ||
    `Attraction #${stop.attraction_id}`
  )
}

function getStopProvince(stop: ApiItineraryItem): string {
  return (
    stop.attraction?.province?.name ||
    attractionById.value.get(stop.attraction_id)?.province?.name ||
    ''
  )
}

function getStopAddress(stop: ApiItineraryItem): string {
  return (
    stop.attraction?.address ||
    attractionById.value.get(stop.attraction_id)?.address ||
    ''
  )
}

function getStopImage(stop: ApiItineraryItem): string {
  const fallback = attractionById.value.get(stop.attraction_id)
  return (
    stop.attraction?.image_urls?.[0] ||
    stop.attraction?.image_url ||
    fallback?.image_urls?.[0] ||
    fallback?.image_url ||
    DEFAULT_ATTRACTION_IMAGE
  )
}

function getStopFee(stop: ApiItineraryItem): string {
  const rawFee =
    stop.attraction?.entrance_fee ??
    attractionById.value.get(stop.attraction_id)?.entrance_fee
  const fee = Number(rawFee ?? 0)
  if (!Number.isFinite(fee) || fee <= 0) return 'Free'
  return formatBudget(fee)
}

function getStopRating(stop: ApiItineraryItem): string {
  const raw =
    stop.attraction?.average_rating ??
    attractionById.value.get(stop.attraction_id)?.average_rating
  const num = Number(raw ?? 0)
  if (!Number.isFinite(num) || num <= 0) return ''
  return num.toFixed(1)
}

function getStopSubtitle(stop: ApiItineraryItem): string {
  const province = getStopProvince(stop)
  const address = getStopAddress(stop)
  if (address) return address
  if (province) return province
  return `Visit ${getStopName(stop)}.`
}

function getDayHeadline(day: { day_number: number; items: ApiItineraryItem[] }): string {
  if (day.items.length === 0) return 'No stops yet'
  const provinces = Array.from(
    new Set(day.items.map((s) => getStopProvince(s)).filter(Boolean)),
  )
  if (provinces.length === 1) {
    return `Day ${day.day_number} Highlights in ${provinces[0]}`
  }
  return `Day ${day.day_number} Highlights in Cambodia`
}

async function loadItinerary(id = props.itineraryId) {
  if (!id || !canPreviewItineraries.value) {
    itinerary.value = null
    isLoading.value = false
    return
  }

  isLoading.value = true
  errorMessage.value = ''
  isForbiddenAccess.value = false
  try {
    itinerary.value = await fetchItineraryById(id)
  } catch (err) {
    if (isForbiddenError(err)) {
      itinerary.value = null
      isForbiddenAccess.value = true
    } else {
      const fetchErr = err as { data?: { message?: string }; message?: string }
      errorMessage.value =
        fetchErr?.data?.message ||
        fetchErr?.message ||
        'Unable to load itinerary details.'
    }
  } finally {
    isLoading.value = false
  }
}

function openAddStop(dayNumber = 1) {
  if (!itinerary.value || !canEditThisItinerary.value) return
  editingStop.value = null
  stopFormError.value = ''
  stopDefaultDay.value = dayNumber
  const existingInDay =
    groupedDays.value.find((d) => d.day_number === dayNumber)?.items ?? []
  const maxOrder = existingInDay.reduce(
    (max, item) => Math.max(max, item.visit_order),
    0,
  )
  stopDefaultOrder.value = maxOrder + 1
  stopSheetOpen.value = true
}

function openEditStop(stop: ApiItineraryItem) {
  if (!itinerary.value || !canEditThisItinerary.value) return
  editingStop.value = stop
  stopFormError.value = ''
  stopSheetOpen.value = true
}

async function handleAddStop(payload: AddItineraryStopPayload) {
  if (!itinerary.value || isSavingStop.value) return
  isSavingStop.value = true
  stopFormError.value = ''
  try {
    await addItineraryStop(itinerary.value.id, payload)
    stopSheetOpen.value = false
    showBanner(`Added stop to Day ${payload.day_number}.`)
    await loadItinerary()
    emit('updated')
  } catch (err) {
    const fetchErr = err as { data?: { message?: string }; message?: string }
    stopFormError.value =
      fetchErr?.data?.message || fetchErr?.message || 'Failed to add stop.'
  } finally {
    isSavingStop.value = false
  }
}

async function handleUpdateStop(payload: UpdateItineraryStopPayload) {
  if (!itinerary.value || !editingStop.value || isSavingStop.value) return
  isSavingStop.value = true
  stopFormError.value = ''
  try {
    await updateItineraryStop(itinerary.value.id, editingStop.value.id, payload)
    stopSheetOpen.value = false
    showBanner('Updated destination stop.')
    await loadItinerary()
    emit('updated')
  } catch (err) {
    const fetchErr = err as { data?: { message?: string }; message?: string }
    stopFormError.value =
      fetchErr?.data?.message || fetchErr?.message || 'Failed to update stop.'
  } finally {
    isSavingStop.value = false
  }
}

async function handleDeleteStop(stop: ApiItineraryItem) {
  if (!itinerary.value || busyStopId.value) return
  busyStopId.value = stop.id
  try {
    await deleteItineraryStop(itinerary.value.id, stop.id)
    showBanner(`Removed "${getStopName(stop)}" from Day ${stop.day_number}.`)
    await loadItinerary()
    emit('updated')
  } catch (err) {
    if (isForbiddenError(err)) {
      showPermissionNotice("You don't have permission to edit this itinerary.")
    } else {
      const fetchErr = err as { data?: { message?: string }; message?: string }
      errorMessage.value =
        fetchErr?.data?.message || fetchErr?.message || 'Failed to remove stop.'
    }
  } finally {
    busyStopId.value = null
  }
}

async function handleReorderStop(
  dayItems: ApiItineraryItem[],
  index: number,
  direction: -1 | 1,
) {
  if (!itinerary.value || busyStopId.value) return
  const targetIndex = index + direction
  if (targetIndex < 0 || targetIndex >= dayItems.length) return

  const current = dayItems[index]!
  const neighbor = dayItems[targetIndex]!
  const id = itinerary.value.id

  busyStopId.value = current.id
  try {
    await Promise.all([
      updateItineraryStop(id, current.id, {
        day_number: current.day_number,
        visit_order: neighbor.visit_order,
      }),
      updateItineraryStop(id, neighbor.id, {
        day_number: neighbor.day_number,
        visit_order: current.visit_order,
      }),
    ])
    await loadItinerary()
  } catch (err) {
    const fetchErr = err as { data?: { message?: string }; message?: string }
    errorMessage.value =
      fetchErr?.data?.message || fetchErr?.message || 'Failed to reorder stops.'
  } finally {
    busyStopId.value = null
  }
}

watch(
  () => props.itineraryId,
  (nextId) => {
    loadItinerary(nextId)
  },
  { immediate: true },
)

defineExpose({ reload: loadItinerary })
</script>

<template>
  <div class="flex min-h-0 flex-1 flex-col overflow-hidden">
    <!-- Detail Top Bar -->
    <div class="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-border/60 px-3 py-2.5 sm:px-6 sm:py-3">
      <div class="flex items-center gap-1.5">
        <UiButton
          variant="outline"
          size="sm"
          class="size-8 p-0 lg:hidden"
          :title="$t('profile.myTrips')"
          @click="emit('openTrips')"
        >
          <PanelLeft class="size-3.5" />
        </UiButton>
        <UiButton
          variant="ghost"
          size="sm"
          class="h-8 gap-1.5 px-2 text-xs font-semibold sm:px-2.5"
          @click="emit('backToChat')"
        >
          <ArrowLeft class="size-3.5" />
          AI Chat
        </UiButton>
      </div>

      <div v-if="itinerary" class="flex flex-wrap items-center gap-1.5">
        <NuxtLink :to="`/itineraries/${itinerary.id}`">
          <UiButton
            variant="outline"
            size="sm"
            class="h-8 gap-1 border-brand-lime/50 bg-brand-lime/10 text-xs font-semibold text-foreground hover:bg-brand-lime/20"
          >
            <span>{{ $t('itineraries.viewFullPlan') }}</span>
            <ArrowUpRight class="size-3.5" />
          </UiButton>
        </NuxtLink>
        <UiButton
          v-if="canEditThisItinerary"
          variant="brand"
          size="sm"
          class="h-8 gap-1 text-xs font-semibold"
          @click="openAddStop(1)"
        >
          <Plus class="size-3.5" />
          {{ $t('planner.addStop') }}
        </UiButton>
        <UiButton
          v-if="canEditThisItinerary"
          variant="outline"
          size="sm"
          class="h-8 gap-1 text-xs"
          @click="emit('editTrip', itinerary)"
        >
          <Pencil class="size-3.5" />
          {{ $t('common.edit') }}
        </UiButton>
        <UiButton
          v-if="canDeleteThisItinerary"
          variant="outline"
          size="sm"
          class="h-8 gap-1 text-xs text-destructive hover:bg-destructive/10 hover:text-destructive"
          @click="emit('deleteTrip', itinerary)"
        >
          <Trash2 class="size-3.5" />
          {{ $t('common.delete') }}
        </UiButton>
      </div>
    </div>

    <!-- Scrollable Detail Content -->
    <div class="min-h-0 flex-1 overflow-y-auto px-3.5 py-4 sm:px-6 sm:py-6">
      <div class="mx-auto max-w-3xl space-y-5">
        <!-- Banners -->
        <div
          v-if="actionBanner"
          class="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-semibold text-emerald-800 dark:border-emerald-800/60 dark:bg-emerald-950/40 dark:text-emerald-300"
        >
          <CheckCircle2 class="size-4 shrink-0" />
          <span>{{ actionBanner }}</span>
        </div>

        <div
          v-if="permissionNotice"
          role="alert"
          class="flex items-center gap-2 rounded-xl border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 text-xs font-semibold text-destructive"
        >
          <Lock class="size-4 shrink-0" />
          <span>{{ permissionNotice }}</span>
        </div>

        <!-- Loading Skeleton (Matches Airy AI Timeline) -->
        <div v-if="isLoading" class="space-y-5">
          <div class="space-y-2.5">
            <UiSkeleton class="h-7 w-2/3 rounded-lg" />
            <div class="flex gap-2">
              <UiSkeleton class="h-5 w-16 rounded-full" />
              <UiSkeleton class="h-5 w-20 rounded-full" />
              <UiSkeleton class="h-5 w-24 rounded-full" />
            </div>
          </div>
          <div class="space-y-5 rounded-2xl border border-border/80 bg-card/70 p-4 sm:p-5">
            <div v-for="d in 2" :key="d" class="space-y-2.5">
              <div class="flex items-center gap-2">
                <UiSkeleton class="h-6 w-14 rounded-md" />
                <UiSkeleton class="h-4 w-44 rounded-md" />
              </div>
              <div class="space-y-2 border-l-2 border-border/70 pl-3.5">
                <div v-for="s in 2" :key="s" class="flex items-center gap-3 rounded-xl p-2">
                  <UiSkeleton class="size-11 shrink-0 rounded-lg" />
                  <div class="flex-1 space-y-1.5">
                    <UiSkeleton class="h-4 w-1/2 rounded-md" />
                    <UiSkeleton class="h-3 w-3/4 rounded-md" />
                  </div>
                  <UiSkeleton class="h-4 w-10 rounded-md" />
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- 403 Forbidden -->
        <div
          v-else-if="isForbiddenAccess"
          class="flex flex-col items-center rounded-2xl border border-border bg-muted/30 px-6 py-14 text-center"
        >
          <Lock class="size-8 text-muted-foreground" />
          <p class="mt-3 text-base font-semibold">{{ $t('planner.forbiddenTitle') }}</p>
          <p class="mt-1 max-w-sm text-xs text-muted-foreground">
            {{ $t('planner.forbiddenSubtitle') }}
          </p>
        </div>

        <!-- Error State -->
        <div
          v-else-if="errorMessage && !itinerary"
          class="flex flex-col items-center rounded-2xl border border-destructive/30 bg-destructive/10 px-6 py-10 text-center"
        >
          <AlertCircle class="size-7 text-destructive" />
          <p class="mt-2.5 text-xs font-semibold text-destructive">{{ errorMessage }}</p>
          <UiButton variant="brand" size="sm" class="mt-3" @click="loadItinerary()">
            <RefreshCw class="size-3.5" />
            {{ $t('common.tryAgain') }}
          </UiButton>
        </div>

        <!-- Loaded Trip Schedule (AI Timeline Style) -->
        <template v-else-if="itinerary">
          <!-- Trip Title & Compact Summary Strip -->
          <div class="animate-reveal">
            <h1 class="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
              {{ itinerary.title }}
            </h1>
            <div class="mt-2.5 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
              <span class="inline-flex items-center gap-1 rounded-full bg-muted px-2.5 py-0.5 font-medium text-foreground">
                <Calendar class="size-3" />
                {{ itinerary.total_days }}
                {{ itinerary.total_days === 1 ? $t('planner.day') : $t('planner.days') }}
              </span>
              <span class="inline-flex items-center gap-1 rounded-full bg-muted px-2.5 py-0.5 font-medium text-foreground">
                <DollarSign class="size-3" />
                {{ formatBudget(itinerary.budget) }}
              </span>
              <span class="inline-flex items-center gap-1 rounded-full bg-muted px-2.5 py-0.5 font-medium text-foreground">
                <MapPin class="size-3" />
                {{ totalStopsCount }}
                {{ totalStopsCount === 1 ? $t('planner.stop') : $t('planner.stops') }}
              </span>
              <span class="inline-flex items-center gap-1 rounded-full bg-muted px-2.5 py-0.5">
                {{ $t('aiPlanner.estEntrance') }}:
                <strong class="text-foreground">{{ formatBudget(estimatedEntranceCost) }}</strong>
              </span>
            </div>
          </div>

          <!-- Clean Airy Timeline Card (Matches AI Plan UI) -->
          <div class="animate-stagger space-y-5 rounded-2xl border border-border/80 bg-card/70 p-4 sm:p-5">
            <div
              v-for="day in groupedDays"
              :key="day.day_number"
              class="space-y-2.5"
            >
              <!-- Day Header -->
              <div class="flex items-center justify-between gap-2">
                <div class="flex min-w-0 items-center gap-2">
                  <span class="inline-flex h-6 shrink-0 items-center rounded-md bg-brand-lime/25 px-2 text-xs font-bold text-foreground">
                    {{ $t('planner.day') }} {{ day.day_number }}
                  </span>
                  <span class="truncate text-xs font-semibold text-foreground">
                    {{ getDayHeadline(day) }}
                  </span>
                </div>

                <button
                  v-if="canEditThisItinerary"
                  type="button"
                  class="inline-flex h-7 shrink-0 items-center gap-1 rounded-lg px-2 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                  @click="openAddStop(day.day_number)"
                >
                  <Plus class="size-3.5" />
                  <span class="hidden sm:inline">{{ $t('planner.addStop') }}</span>
                </button>
              </div>

              <!-- Day Stops Vertical Timeline -->
              <div class="space-y-2 border-l-2 border-border/70 pl-3.5">
                <template v-if="day.items.length > 0">
                  <div
                    v-for="(stop, idx) in day.items"
                    :key="stop.id"
                    class="group flex items-center gap-3 rounded-xl bg-background/80 p-2 transition-colors hover:bg-muted/40"
                  >
                    <NuxtLink
                      :to="`/attractions/${stop.attraction_id}`"
                      class="block size-11 shrink-0 overflow-hidden rounded-lg bg-muted"
                    >
                      <img
                        :src="getStopImage(stop)"
                        :alt="getStopName(stop)"
                        class="size-full object-cover"
                      />
                    </NuxtLink>

                    <div class="min-w-0 flex-1">
                      <div class="flex items-center gap-1.5">
                        <NuxtLink
                          :to="`/attractions/${stop.attraction_id}`"
                          class="truncate text-sm font-semibold text-foreground hover:underline"
                        >
                          {{ getStopName(stop) }}
                        </NuxtLink>
                        <span
                          v-if="getStopRating(stop)"
                          class="inline-flex shrink-0 items-center gap-0.5 text-[11px] text-muted-foreground"
                        >
                          <Star class="size-3 fill-amber-400 text-amber-400" />
                          {{ getStopRating(stop) }}
                        </span>
                      </div>
                      <p class="line-clamp-1 text-xs text-muted-foreground">
                        {{ getStopSubtitle(stop) }}
                      </p>
                    </div>

                    <span class="shrink-0 text-xs font-medium text-muted-foreground">
                      {{ getStopFee(stop) }}
                    </span>

                    <div
                      v-if="canEditThisItinerary"
                      class="flex shrink-0 items-center gap-0.5"
                    >
                      <button
                        type="button"
                        class="flex size-7 items-center justify-center rounded-md text-muted-foreground opacity-70 transition-all hover:bg-muted hover:text-foreground disabled:opacity-20 sm:opacity-0 sm:group-hover:opacity-100 focus-visible:opacity-100"
                        :disabled="idx === 0 || busyStopId === stop.id"
                        title="Move up"
                        @click="handleReorderStop(day.items, idx, -1)"
                      >
                        <ArrowUp class="size-3.5" />
                      </button>
                      <button
                        type="button"
                        class="flex size-7 items-center justify-center rounded-md text-muted-foreground opacity-70 transition-all hover:bg-muted hover:text-foreground disabled:opacity-20 sm:opacity-0 sm:group-hover:opacity-100 focus-visible:opacity-100"
                        :disabled="idx === day.items.length - 1 || busyStopId === stop.id"
                        title="Move down"
                        @click="handleReorderStop(day.items, idx, 1)"
                      >
                        <ArrowDown class="size-3.5" />
                      </button>
                      <button
                        type="button"
                        class="flex size-7 items-center justify-center rounded-md text-muted-foreground opacity-70 transition-all hover:bg-muted hover:text-foreground sm:opacity-0 sm:group-hover:opacity-100 focus-visible:opacity-100"
                        :disabled="busyStopId === stop.id"
                        title="Edit stop"
                        @click="openEditStop(stop)"
                      >
                        <Pencil class="size-3.5" />
                      </button>
                      <button
                        type="button"
                        class="flex size-7 items-center justify-center rounded-md text-muted-foreground opacity-70 transition-all hover:bg-destructive/10 hover:text-destructive hover:opacity-100"
                        :disabled="busyStopId === stop.id"
                        title="Remove stop"
                        @click="handleDeleteStop(stop)"
                      >
                        <Loader2 v-if="busyStopId === stop.id" class="size-3.5 animate-spin" />
                        <Trash2 v-else class="size-3.5" />
                      </button>
                    </div>
                  </div>
                </template>

                <p v-else class="py-2 text-xs text-muted-foreground">
                  {{ $t('planner.noStopsDay', { day: day.day_number }) }}
                </p>
              </div>
            </div>
          </div>
        </template>
      </div>
    </div>

    <!-- Add / Edit Stop Sheet -->
    <PlannerItineraryStopSheet
      v-if="itinerary && canEditThisItinerary"
      v-model:open="stopSheetOpen"
      :editing-stop="editingStop"
      :total-days="itinerary.total_days"
      :default-day="stopDefaultDay"
      :default-order="stopDefaultOrder"
      :attraction-options="attractionOptions"
      :is-submitting="isSavingStop"
      :error-message="stopFormError"
      @submit-add="handleAddStop"
      @submit-update="handleUpdateStop"
    />
  </div>
</template>
