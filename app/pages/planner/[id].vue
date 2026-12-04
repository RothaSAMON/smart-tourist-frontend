<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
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
  Pencil,
  Plus,
  RefreshCw,
  Trash2,
  User,
} from '@lucide/vue'
import { DEFAULT_ATTRACTION_IMAGE } from '@/composables/useAttractionsApi'
import { groupItineraryDays } from '@/composables/useItinerariesApi'
import { isForbiddenError } from '@/composables/usePermissions'
import type { ApiAttraction } from '@/types/attraction-api'
import type {
  AddItineraryStopPayload,
  ApiItinerary,
  ApiItineraryItem,
  UpdateItineraryPayload,
  UpdateItineraryStopPayload,
} from '@/types/itinerary-api'

const route = useRoute()
const router = useRouter()
const { user: authUser } = useAuth()
const {
  canEditRecord,
  canDeleteRecord,
  canPreviewItineraries,
} = usePermissions()
const { fetchAttractions } = useAttractionsApi()
const {
  fetchItineraryById,
  updateItinerary,
  deleteItinerary,
  addItineraryStop,
  updateItineraryStop,
  deleteItineraryStop,
} = useItinerariesApi()

const itineraryId = computed(() => String(route.params.id ?? ''))

const apiAttractions = ref<ApiAttraction[]>([])
const itinerary = ref<ApiItinerary | null>(null)
const isLoading = ref(true)
const errorMessage = ref('')
const isForbiddenAccess = ref(false)
const actionBanner = ref('')
const permissionNotice = ref('')

const canEditThisItinerary = computed(() =>
  canEditRecord('itineraries', itinerary.value),
)
const canDeleteThisItinerary = computed(() =>
  canDeleteRecord('itineraries', itinerary.value),
)

function showPermissionNotice(msg: string) {
  permissionNotice.value = msg
  setTimeout(() => {
    if (permissionNotice.value === msg) permissionNotice.value = ''
  }, 4500)
}

// Edit Itinerary Sheet
const editSheetOpen = ref(false)
const isSavingItinerary = ref(false)
const itineraryFormError = ref('')

// Delete Itinerary Dialog
const deleteDialogOpen = ref(false)
const isDeletingItinerary = ref(false)

// Add / Edit Stop Sheet
const stopSheetOpen = ref(false)
const editingStop = ref<ApiItineraryItem | null>(null)
const stopDefaultDay = ref(1)
const stopDefaultOrder = ref(1)
const isSavingStop = ref(false)
const stopFormError = ref('')
const busyStopId = ref<number | null>(null)

useHead(() => ({
  title: itinerary.value
    ? `${itinerary.value.title} — Planner · RokMerl`
    : 'Trip Schedule — Planner · RokMerl',
}))

const attractionOptions = computed(() =>
  apiAttractions.value.map((a) => ({
    value: String(a.id),
    label: a.province?.name ? `${a.name} (${a.province.name})` : a.name,
  })),
)

const attractionById = computed(() => {
  const map = new Map<number, ApiAttraction>()
  for (const attr of apiAttractions.value) {
    map.set(attr.id, attr)
  }
  return map
})

const groupedDays = computed(() => groupItineraryDays(itinerary.value))

const totalStopsCount = computed(() =>
  groupedDays.value.reduce((sum, day) => sum + day.items.length, 0),
)

function showBanner(message: string) {
  actionBanner.value = message
  setTimeout(() => {
    if (actionBanner.value === message) actionBanner.value = ''
  }, 3500)
}

function formatBudget(value: number | string | null | undefined): string {
  const num = Number(value ?? 0)
  if (!Number.isFinite(num)) return '$0'
  return `$${num.toLocaleString('en-US', {
    minimumFractionDigits: num % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  })}`
}

function getStopAttractionName(stop: ApiItineraryItem): string {
  return (
    stop.attraction?.name ||
    attractionById.value.get(stop.attraction_id)?.name ||
    `Attraction #${stop.attraction_id}`
  )
}

function getStopAttractionProvince(stop: ApiItineraryItem): string {
  return (
    stop.attraction?.province?.name ||
    attractionById.value.get(stop.attraction_id)?.province?.name ||
    ''
  )
}

function getStopAttractionAddress(stop: ApiItineraryItem): string {
  return (
    stop.attraction?.address ||
    attractionById.value.get(stop.attraction_id)?.address ||
    ''
  )
}

function getStopAttractionImage(stop: ApiItineraryItem): string {
  const fallback = attractionById.value.get(stop.attraction_id)
  return (
    stop.attraction?.image_urls?.[0] ||
    stop.attraction?.image_url ||
    fallback?.image_urls?.[0] ||
    fallback?.image_url ||
    DEFAULT_ATTRACTION_IMAGE
  )
}

function getStopAttractionFee(stop: ApiItineraryItem): string {
  const rawFee =
    stop.attraction?.entrance_fee ??
    attractionById.value.get(stop.attraction_id)?.entrance_fee
  if (rawFee === null || rawFee === undefined || rawFee === '') return ''
  const fee = Number(rawFee)
  if (!Number.isFinite(fee) || fee <= 0) return 'Free'
  return `$${fee}`
}

async function loadAttractionsCatalog() {
  try {
    const first = await fetchAttractions(1)
    const all: ApiAttraction[] = Array.isArray(first?.raw) ? [...first.raw] : []
    const lastPage = Math.min(first?.meta?.last_page ?? 1, 5)
    if (lastPage > 1) {
      const rest = await Promise.allSettled(
        Array.from({ length: lastPage - 1 }, (_, i) => fetchAttractions(i + 2)),
      )
      for (const r of rest) {
        if (r.status === 'fulfilled' && Array.isArray(r.value?.raw)) {
          all.push(...r.value.raw)
        }
      }
    }
    apiAttractions.value = all
  } catch {
    // Non-blocking
  }
}

async function loadItinerary(id = itineraryId.value) {
  if (!id) return
  if (!canPreviewItineraries.value) {
    itinerary.value = null
    isLoading.value = false
    return
  }

  isLoading.value = true
  errorMessage.value = ''
  isForbiddenAccess.value = false
  try {
    itinerary.value = await fetchItineraryById(id)
    if (route.query.edit && itinerary.value && !canEditThisItinerary.value) {
      showPermissionNotice("You don't have permission to edit this record.")
      await router.replace(`/planner/${itinerary.value.id}`)
    }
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

function openEditItinerary() {
  if (!itinerary.value) return
  if (!canEditThisItinerary.value) {
    showPermissionNotice("You don't have permission to edit this record.")
    return
  }
  itineraryFormError.value = ''
  editSheetOpen.value = true
}

async function handleUpdateItinerary(payload: UpdateItineraryPayload) {
  if (!itinerary.value || isSavingItinerary.value) {
    return
  }
  if (!canEditThisItinerary.value) {
    itineraryFormError.value = "You don't have permission to edit this record."
    return
  }
  isSavingItinerary.value = true
  itineraryFormError.value = ''
  try {
    await updateItinerary(itinerary.value.id, payload)
    editSheetOpen.value = false
    showBanner(`Updated "${payload.title || itinerary.value.title}" successfully.`)
    await loadItinerary()
  } catch (err) {
    if (isForbiddenError(err)) {
      const msg = "You don't have permission to edit this itinerary."
      itineraryFormError.value = msg
      showPermissionNotice(msg)
    } else {
      const fetchErr = err as { data?: { message?: string }; message?: string }
      itineraryFormError.value =
        fetchErr?.data?.message ||
        fetchErr?.message ||
        'Failed to update itinerary.'
    }
  } finally {
    isSavingItinerary.value = false
  }
}

async function handleConfirmDeleteItinerary() {
  if (!itinerary.value || isDeletingItinerary.value) {
    return
  }
  if (!canDeleteThisItinerary.value) {
    deleteDialogOpen.value = false
    showPermissionNotice("You don't have permission to delete this record.")
    return
  }
  isDeletingItinerary.value = true
  try {
    await deleteItinerary(itinerary.value.id)
    deleteDialogOpen.value = false
    await router.push('/planner')
  } catch (err) {
    deleteDialogOpen.value = false
    if (isForbiddenError(err)) {
      showPermissionNotice("You don't have permission to delete this itinerary.")
    } else {
      const fetchErr = err as { data?: { message?: string }; message?: string }
      errorMessage.value =
        fetchErr?.data?.message ||
        fetchErr?.message ||
        'Failed to delete itinerary.'
    }
  } finally {
    isDeletingItinerary.value = false
  }
}

function openAddStop(dayNumber = 1) {
  if (!itinerary.value) return
  if (!canEditThisItinerary.value) {
    showPermissionNotice("You don't have permission to edit this record.")
    return
  }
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
  if (!itinerary.value) return
  if (!canEditThisItinerary.value) {
    showPermissionNotice("You don't have permission to edit this record.")
    return
  }
  editingStop.value = stop
  stopFormError.value = ''
  stopSheetOpen.value = true
}

async function handleAddStop(payload: AddItineraryStopPayload) {
  if (!itinerary.value || isSavingStop.value) {
    return
  }
  if (!canEditThisItinerary.value) {
    stopFormError.value = "You don't have permission to edit this record."
    return
  }
  isSavingStop.value = true
  stopFormError.value = ''
  try {
    await addItineraryStop(itinerary.value.id, payload)
    stopSheetOpen.value = false
    showBanner(`Added stop to Day ${payload.day_number}.`)
    await loadItinerary()
  } catch (err) {
    if (isForbiddenError(err)) {
      const msg = "You don't have permission to edit this itinerary."
      stopFormError.value = msg
      showPermissionNotice(msg)
    } else {
      const fetchErr = err as { data?: { message?: string }; message?: string }
      stopFormError.value =
        fetchErr?.data?.message ||
        fetchErr?.message ||
        'Failed to add destination stop.'
    }
  } finally {
    isSavingStop.value = false
  }
}

async function handleUpdateStop(payload: UpdateItineraryStopPayload) {
  if (!itinerary.value || !editingStop.value || isSavingStop.value) {
    return
  }
  if (!canEditThisItinerary.value) {
    stopFormError.value = "You don't have permission to edit this record."
    return
  }
  isSavingStop.value = true
  stopFormError.value = ''
  try {
    await updateItineraryStop(itinerary.value.id, editingStop.value.id, payload)
    stopSheetOpen.value = false
    showBanner('Updated destination stop.')
    await loadItinerary()
  } catch (err) {
    if (isForbiddenError(err)) {
      const msg = "You don't have permission to edit this itinerary."
      stopFormError.value = msg
      showPermissionNotice(msg)
    } else {
      const fetchErr = err as { data?: { message?: string }; message?: string }
      stopFormError.value =
        fetchErr?.data?.message ||
        fetchErr?.message ||
        'Failed to update destination stop.'
    }
  } finally {
    isSavingStop.value = false
  }
}

async function handleDeleteStop(stop: ApiItineraryItem) {
  if (!itinerary.value || busyStopId.value) return
  if (!canEditThisItinerary.value) {
    showPermissionNotice("You don't have permission to edit this record.")
    return
  }
  busyStopId.value = stop.id
  try {
    await deleteItineraryStop(itinerary.value.id, stop.id)
    showBanner(`Removed "${getStopAttractionName(stop)}" from Day ${stop.day_number}.`)
    await loadItinerary()
  } catch (err) {
    if (isForbiddenError(err)) {
      showPermissionNotice("You don't have permission to edit this itinerary.")
    } else {
      const fetchErr = err as { data?: { message?: string }; message?: string }
      errorMessage.value =
        fetchErr?.data?.message ||
        fetchErr?.message ||
        'Failed to remove destination stop.'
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
  if (!canEditThisItinerary.value) {
    showPermissionNotice("You don't have permission to edit this record.")
    return
  }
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
    if (isForbiddenError(err)) {
      showPermissionNotice("You don't have permission to edit this itinerary.")
    } else {
      const fetchErr = err as { data?: { message?: string }; message?: string }
      errorMessage.value =
        fetchErr?.data?.message ||
        fetchErr?.message ||
        'Failed to reorder stops.'
    }
  } finally {
    busyStopId.value = null
  }
}

watch(itineraryId, (nextId) => {
  loadItinerary(nextId)
})

watch(canPreviewItineraries, (allowed) => {
  if (allowed) {
    loadItinerary()
  } else {
    itinerary.value = null
  }
})

onMounted(() => {
  Promise.allSettled([loadAttractionsCatalog(), loadItinerary()])
})
</script>

<template>
  <div class="min-h-screen bg-background text-foreground">
    <LayoutAppNavbar variant="solid" />

    <!-- No Preview Permission -->
    <main
      v-if="!canPreviewItineraries"
      class="mx-auto max-w-xl px-4 py-24 text-center"
    >
      <Lock class="mx-auto size-10 text-muted-foreground" />
      <h1 class="mt-3 text-xl font-bold">{{ $t('common.accessRestricted') }}</h1>
      <p class="mt-2 text-sm text-muted-foreground">
        Your account role does not currently have the
        <code class="rounded bg-muted px-1.5 py-0.5 text-xs">preview itineraries</code>
        permission.
      </p>
      <div class="mt-6">
        <NuxtLink to="/planner">
          <UiButton variant="outline" size="sm">Back to Planner</UiButton>
        </NuxtLink>
      </div>
    </main>

    <template v-else>
      <CommonPageHeroBanner
        :title="itinerary?.title || $t('nav.planner')"
        punctuation=""
        :subtitle="
          itinerary
            ? `${itinerary.total_days} ${itinerary.total_days === 1 ? $t('planner.day') : $t('planner.days')} · ${formatBudget(itinerary.budget)} ${$t('planner.budget')} · ${totalStopsCount} ${totalStopsCount === 1 ? $t('planner.stop') : $t('planner.stops')}`
            : $t('planner.heroSubtitle')
        "
        back-to="/planner"
        :back-label="$t('planner.allTrips')"
      />

      <main class="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
        <!-- Success Action Banner -->
        <div
          v-if="actionBanner"
          class="mb-5 flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-800 dark:border-emerald-800/60 dark:bg-emerald-950/40 dark:text-emerald-300"
        >
          <CheckCircle2 class="size-4 shrink-0" />
          <span>{{ actionBanner }}</span>
        </div>

        <!-- Permission Denied Notice (403) -->
        <div
          v-if="permissionNotice"
          role="alert"
          class="mb-5 flex items-center gap-2 rounded-2xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-xs font-semibold text-destructive"
        >
          <Lock class="size-4 shrink-0" />
          <span>{{ permissionNotice }}</span>
        </div>

        <!-- Loading Skeleton -->
        <div v-if="isLoading" class="space-y-6">
          <div class="flex items-center justify-between gap-3">
            <UiSkeleton class="h-4 w-36 rounded-md" />
            <div class="flex items-center gap-2">
              <UiSkeleton class="h-8 w-24 rounded-full" />
              <UiSkeleton class="h-8 w-16 rounded-full" />
              <UiSkeleton class="h-8 w-20 rounded-full" />
            </div>
          </div>

          <UiCard v-for="d in 2" :key="d">
            <UiCardHeader class="flex-row items-center justify-between border-b border-border/60 pb-3">
              <div class="flex items-center gap-2.5">
                <UiSkeleton class="size-8 rounded-xl" />
                <div class="space-y-1.5">
                  <UiSkeleton class="h-4 w-20 rounded-md" />
                  <UiSkeleton class="h-3 w-28 rounded-md" />
                </div>
              </div>
              <UiSkeleton class="h-8 w-24 rounded-full" />
            </UiCardHeader>
            <UiCardContent class="space-y-3 pt-4">
              <div
                v-for="s in 2"
                :key="s"
                class="flex items-center gap-3 rounded-2xl border border-border/70 p-3"
              >
                <UiSkeleton class="size-7 shrink-0 rounded-full" />
                <UiSkeleton class="size-14 shrink-0 rounded-xl" />
                <div class="flex-1 space-y-2">
                  <UiSkeleton class="h-4 w-1/2 rounded-md" />
                  <UiSkeleton class="h-3 w-2/3 rounded-md" />
                </div>
                <div class="hidden items-center gap-1 sm:flex">
                  <UiSkeleton class="size-8 rounded-full" />
                  <UiSkeleton class="size-8 rounded-full" />
                </div>
              </div>
            </UiCardContent>
          </UiCard>
        </div>

        <!-- 403 Forbidden State (Another User's Itinerary) -->
        <div
          v-else-if="isForbiddenAccess"
          class="flex flex-col items-center justify-center rounded-2xl border border-border bg-muted/30 px-6 py-16 text-center"
        >
          <Lock class="size-9 text-muted-foreground" />
          <h2 class="mt-3 text-lg font-bold text-foreground">
            {{ $t('planner.forbiddenTitle') }}
          </h2>
          <p class="mt-1 max-w-sm text-sm text-muted-foreground">
            {{ $t('planner.forbiddenSubtitle') }}
          </p>
          <NuxtLink to="/planner" class="mt-5">
            <UiButton variant="brand" size="sm" class="font-semibold">
              {{ $t('planner.backToMyTrips') }}
            </UiButton>
          </NuxtLink>
        </div>

        <!-- Error State -->
        <div
          v-else-if="errorMessage && !itinerary"
          class="flex flex-col items-center justify-center rounded-2xl border border-destructive/30 bg-destructive/10 px-6 py-12 text-center"
        >
          <AlertCircle class="size-8 text-destructive" />
          <p class="mt-3 text-sm font-semibold text-destructive">
            {{ errorMessage }}
          </p>
          <UiButton
            variant="brand"
            size="sm"
            class="mt-4"
            @click="loadItinerary()"
          >
            <RefreshCw class="size-3.5" />
            {{ $t('common.tryAgain') }}
          </UiButton>
        </div>

        <!-- Active Itinerary Schedule -->
        <template v-else-if="itinerary">
          <!-- Inline Error -->
          <div
            v-if="errorMessage"
            class="mb-4 flex items-center gap-2 rounded-2xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-xs font-medium text-destructive"
          >
            <AlertCircle class="size-4 shrink-0" />
            <span>{{ errorMessage }}</span>
          </div>

          <!-- Compact Trip Action Bar -->
          <div class="flex flex-wrap items-center justify-between gap-3">
            <div class="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
              <span
                v-if="itinerary.traveler?.name || itinerary.user?.name"
                class="inline-flex items-center gap-1.5"
              >
                <User class="size-3.5" />
                {{ $t('planner.traveler') }}:
                <span class="font-semibold text-foreground">
                  {{ itinerary.traveler?.name || itinerary.user?.name }}
                </span>
              </span>
            </div>

            <div class="flex shrink-0 flex-wrap items-center gap-2">
              <UiButton
                v-if="canEditThisItinerary"
                variant="brand"
                size="sm"
                class="font-semibold"
                @click="openAddStop(1)"
              >
                <Plus class="size-4" />
                {{ $t('planner.addStop') }}
              </UiButton>
              <UiButton
                v-if="canEditThisItinerary"
                variant="outline"
                size="sm"
                @click="openEditItinerary"
              >
                <Pencil class="size-3.5" />
                {{ $t('common.edit') }}
              </UiButton>
              <UiButton
                v-if="canDeleteThisItinerary"
                variant="outline"
                size="sm"
                class="text-destructive hover:bg-destructive/10 hover:text-destructive"
                @click="deleteDialogOpen = true"
              >
                <Trash2 class="size-3.5" />
                {{ $t('common.delete') }}
              </UiButton>
            </div>
          </div>

        <!-- Day-by-Day Schedule -->
        <div class="mt-6 space-y-4">
          <UiCard v-for="day in groupedDays" :key="day.day_number">
            <UiCardHeader class="flex-row items-center justify-between gap-3 border-b border-border/60 pb-3">
              <div class="flex items-center gap-2.5">
                <span
                  class="flex size-8 items-center justify-center rounded-xl bg-brand-lime text-xs font-bold text-brand-lime-foreground"
                >
                  D{{ day.day_number }}
                </span>
                <div>
                  <UiCardTitle class="text-base">
                    {{ $t('planner.day') }} {{ day.day_number }}
                  </UiCardTitle>
                  <UiCardDescription class="text-xs">
                    {{ day.items.length }}
                    {{ day.items.length === 1 ? $t('planner.stop') : $t('planner.stops') }}
                  </UiCardDescription>
                </div>
              </div>

              <UiButton
                v-if="canEditThisItinerary"
                variant="outline"
                size="sm"
                class="h-8 text-xs font-semibold"
                @click="openAddStop(day.day_number)"
              >
                <Plus class="size-3.5" />
                {{ $t('planner.addStop') }}
              </UiButton>
            </UiCardHeader>

            <UiCardContent class="pt-4">
              <div v-if="day.items.length > 0" class="space-y-3">
                <div
                  v-for="(stop, idx) in day.items"
                  :key="stop.id"
                  class="flex flex-col gap-3 rounded-2xl border border-border/80 bg-muted/20 p-3 sm:flex-row sm:items-center"
                >
                  <div class="flex items-center gap-3">
                    <span
                      class="flex size-7 shrink-0 items-center justify-center rounded-full bg-surface-sky text-xs font-bold text-foreground"
                    >
                      {{ stop.visit_order }}
                    </span>

                    <NuxtLink
                      :to="`/attractions/${stop.attraction_id}`"
                      class="block size-14 shrink-0 overflow-hidden rounded-xl bg-muted"
                    >
                      <img
                        :src="getStopAttractionImage(stop)"
                        :alt="getStopAttractionName(stop)"
                        class="size-full object-cover"
                      />
                    </NuxtLink>

                    <div class="min-w-0 flex-1 sm:hidden">
                      <NuxtLink
                        :to="`/attractions/${stop.attraction_id}`"
                        class="inline-flex items-center gap-1 text-sm font-semibold hover:underline"
                      >
                        <span class="truncate">{{ getStopAttractionName(stop) }}</span>
                        <ArrowUpRight class="size-3.5 shrink-0" />
                      </NuxtLink>
                      <p
                        v-if="getStopAttractionProvince(stop)"
                        class="text-xs text-muted-foreground"
                      >
                        {{ getStopAttractionProvince(stop) }}
                      </p>
                    </div>
                  </div>

                  <div class="hidden min-w-0 flex-1 sm:block">
                    <div class="flex flex-wrap items-center gap-2">
                      <NuxtLink
                        :to="`/attractions/${stop.attraction_id}`"
                        class="inline-flex items-center gap-1 text-sm font-semibold text-foreground hover:underline"
                      >
                        <span>{{ getStopAttractionName(stop) }}</span>
                        <ArrowUpRight class="size-3.5 shrink-0 text-muted-foreground" />
                      </NuxtLink>
                      <UiBadge
                        v-if="getStopAttractionProvince(stop)"
                        variant="secondary"
                        class="text-[11px]"
                      >
                        {{ getStopAttractionProvince(stop) }}
                      </UiBadge>
                      <UiBadge
                        v-if="getStopAttractionFee(stop)"
                        variant="outline"
                        class="text-[11px]"
                      >
                        {{ getStopAttractionFee(stop) }}
                      </UiBadge>
                    </div>

                    <p
                      v-if="getStopAttractionAddress(stop)"
                      class="mt-1 flex items-center gap-1 text-xs text-muted-foreground"
                    >
                      <MapPin class="size-3 shrink-0" />
                      <span class="truncate">{{ getStopAttractionAddress(stop) }}</span>
                    </p>
                  </div>

                  <div
                    v-if="canEditThisItinerary"
                    class="flex shrink-0 items-center justify-end gap-1"
                  >
                    <UiButton
                      variant="ghost"
                      size="sm"
                      class="size-8 p-0"
                      title="Move up"
                      :disabled="idx === 0 || busyStopId !== null"
                      @click="handleReorderStop(day.items, idx, -1)"
                    >
                      <ArrowUp class="size-3.5" />
                    </UiButton>
                    <UiButton
                      variant="ghost"
                      size="sm"
                      class="size-8 p-0"
                      title="Move down"
                      :disabled="idx === day.items.length - 1 || busyStopId !== null"
                      @click="handleReorderStop(day.items, idx, 1)"
                    >
                      <ArrowDown class="size-3.5" />
                    </UiButton>
                    <UiButton
                      variant="ghost"
                      size="sm"
                      class="size-8 p-0"
                      title="Edit stop"
                      :disabled="busyStopId !== null"
                      @click="openEditStop(stop)"
                    >
                      <Pencil class="size-3.5" />
                    </UiButton>
                    <UiButton
                      variant="ghost"
                      size="sm"
                      class="size-8 p-0 text-destructive hover:bg-destructive/10 hover:text-destructive"
                      title="Remove stop"
                      :disabled="busyStopId !== null"
                      @click="handleDeleteStop(stop)"
                    >
                      <Loader2
                        v-if="busyStopId === stop.id"
                        class="size-3.5 animate-spin"
                      />
                      <Trash2 v-else class="size-3.5" />
                    </UiButton>
                  </div>
                </div>
              </div>

              <div
                v-else
                class="flex flex-col items-center justify-center rounded-xl border border-dashed border-border py-6 text-center"
              >
                <p class="text-xs text-muted-foreground">
                  No stops planned for Day {{ day.day_number }} yet.
                </p>
                <UiButton
                  v-if="canEditThisItinerary"
                  variant="outline"
                  size="sm"
                  class="mt-2.5 h-8 text-xs"
                  @click="openAddStop(day.day_number)"
                >
                  <Plus class="size-3.5" />
                  Add First Stop
                </UiButton>
              </div>
            </UiCardContent>
          </UiCard>
        </div>
      </template>

      <!-- Edit Itinerary Sheet -->
      <PlannerItineraryFormSheet
        v-if="canEditThisItinerary && itinerary"
        v-model:open="editSheetOpen"
        :editing-itinerary="itinerary"
        :attraction-options="attractionOptions"
        :default-user-id="authUser?.id ?? 1"
        :is-submitting="isSavingItinerary"
        :error-message="itineraryFormError"
        @submit-create="() => {}"
        @submit-update="handleUpdateItinerary"
      />

      <!-- Add / Edit Stop Sheet -->
      <PlannerItineraryStopSheet
        v-if="canEditThisItinerary && itinerary"
        v-model:open="stopSheetOpen"
        :editing-stop="editingStop"
        :total-days="itinerary.total_days"
        :default-day-number="stopDefaultDay"
        :default-visit-order="stopDefaultOrder"
        :attraction-options="attractionOptions"
        :is-submitting="isSavingStop"
        :error-message="stopFormError"
        @submit-add="handleAddStop"
        @submit-update="handleUpdateStop"
      />

      <!-- Delete Itinerary Confirmation Modal -->
      <UiAlertDialog
        v-if="canDeleteThisItinerary && itinerary"
        v-model:open="deleteDialogOpen"
      >
        <UiAlertDialogContent>
          <UiAlertDialogHeader>
            <UiAlertDialogTitle>Delete itinerary?</UiAlertDialogTitle>
            <UiAlertDialogDescription>
              This will permanently delete
              <span class="font-semibold text-foreground">
                {{ itinerary.title }}
              </span>
              and all of its scheduled stops. This action cannot be undone.
            </UiAlertDialogDescription>
          </UiAlertDialogHeader>
          <UiAlertDialogFooter>
            <UiAlertDialogCancel :disabled="isDeletingItinerary">
              Cancel
            </UiAlertDialogCancel>
            <UiButton
              variant="default"
              class="bg-destructive text-white hover:bg-destructive/90"
              :disabled="isDeletingItinerary"
              @click="handleConfirmDeleteItinerary"
            >
              <Loader2 v-if="isDeletingItinerary" class="size-4 animate-spin" />
              {{ isDeletingItinerary ? 'Deleting...' : 'Delete' }}
            </UiButton>
          </UiAlertDialogFooter>
        </UiAlertDialogContent>
      </UiAlertDialog>
    </main>
    </template>

    <LayoutAppFooter />
  </div>
</template>
