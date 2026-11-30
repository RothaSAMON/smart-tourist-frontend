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
  canPreviewItineraries,
  canEditItineraries,
  canDeleteItineraries,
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
const actionBanner = ref('')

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
    stop.attraction?.image_url ||
    stop.attraction?.image ||
    fallback?.image_url ||
    fallback?.image ||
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
  try {
    itinerary.value = await fetchItineraryById(id)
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

function openEditItinerary() {
  if (!canEditItineraries.value || !itinerary.value) return
  itineraryFormError.value = ''
  editSheetOpen.value = true
}

async function handleUpdateItinerary(payload: UpdateItineraryPayload) {
  if (!canEditItineraries.value || !itinerary.value || isSavingItinerary.value) {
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
    const fetchErr = err as { data?: { message?: string }; message?: string }
    itineraryFormError.value =
      fetchErr?.data?.message ||
      fetchErr?.message ||
      'Failed to update itinerary.'
  } finally {
    isSavingItinerary.value = false
  }
}

async function handleConfirmDeleteItinerary() {
  if (!canDeleteItineraries.value || !itinerary.value || isDeletingItinerary.value) {
    return
  }
  isDeletingItinerary.value = true
  try {
    await deleteItinerary(itinerary.value.id)
    deleteDialogOpen.value = false
    await router.push('/planner')
  } catch (err) {
    const fetchErr = err as { data?: { message?: string }; message?: string }
    errorMessage.value =
      fetchErr?.data?.message ||
      fetchErr?.message ||
      'Failed to delete itinerary.'
  } finally {
    isDeletingItinerary.value = false
  }
}

function openAddStop(dayNumber = 1) {
  if (!canEditItineraries.value || !itinerary.value) return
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
  if (!canEditItineraries.value || !itinerary.value) return
  editingStop.value = stop
  stopFormError.value = ''
  stopSheetOpen.value = true
}

async function handleAddStop(payload: AddItineraryStopPayload) {
  if (!canEditItineraries.value || !itinerary.value || isSavingStop.value) {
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
    const fetchErr = err as { data?: { message?: string }; message?: string }
    stopFormError.value =
      fetchErr?.data?.message ||
      fetchErr?.message ||
      'Failed to add destination stop.'
  } finally {
    isSavingStop.value = false
  }
}

async function handleUpdateStop(payload: UpdateItineraryStopPayload) {
  if (
    !canEditItineraries.value ||
    !itinerary.value ||
    !editingStop.value ||
    isSavingStop.value
  ) {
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
    const fetchErr = err as { data?: { message?: string }; message?: string }
    stopFormError.value =
      fetchErr?.data?.message ||
      fetchErr?.message ||
      'Failed to update destination stop.'
  } finally {
    isSavingStop.value = false
  }
}

async function handleDeleteStop(stop: ApiItineraryItem) {
  if (!canEditItineraries.value || !itinerary.value || busyStopId.value) return
  busyStopId.value = stop.id
  try {
    await deleteItineraryStop(itinerary.value.id, stop.id)
    showBanner(`Removed "${getStopAttractionName(stop)}" from Day ${stop.day_number}.`)
    await loadItinerary()
  } catch (err) {
    const fetchErr = err as { data?: { message?: string }; message?: string }
    errorMessage.value =
      fetchErr?.data?.message ||
      fetchErr?.message ||
      'Failed to remove destination stop.'
  } finally {
    busyStopId.value = null
  }
}

async function handleReorderStop(
  dayItems: ApiItineraryItem[],
  index: number,
  direction: -1 | 1,
) {
  if (!canEditItineraries.value || !itinerary.value || busyStopId.value) return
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
      fetchErr?.data?.message ||
      fetchErr?.message ||
      'Failed to reorder stops.'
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
      <h1 class="mt-3 text-xl font-bold">Access Restricted</h1>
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

    <main v-else class="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
      <!-- Back Link -->
      <NuxtLink
        to="/planner"
        class="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft class="size-4" />
        Back to All Trips
      </NuxtLink>

      <!-- Success Action Banner -->
      <div
        v-if="actionBanner"
        class="mt-4 flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-800 dark:border-emerald-800/60 dark:bg-emerald-950/40 dark:text-emerald-300"
      >
        <CheckCircle2 class="size-4 shrink-0" />
        <span>{{ actionBanner }}</span>
      </div>

      <!-- Loading Skeleton -->
      <div v-if="isLoading" class="mt-5 space-y-4">
        <div class="h-40 animate-pulse rounded-3xl bg-muted" />
        <div class="h-52 animate-pulse rounded-2xl bg-muted" />
      </div>

      <!-- Error State -->
      <div
        v-else-if="errorMessage && !itinerary"
        class="mt-6 flex flex-col items-center justify-center rounded-2xl border border-destructive/30 bg-destructive/10 px-6 py-12 text-center"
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
          Try Again
        </UiButton>
      </div>

      <!-- Active Itinerary Schedule -->
      <template v-else-if="itinerary">
        <!-- Inline Error -->
        <div
          v-if="errorMessage"
          class="mt-4 flex items-center gap-2 rounded-2xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-xs font-medium text-destructive"
        >
          <AlertCircle class="size-4 shrink-0" />
          <span>{{ errorMessage }}</span>
        </div>

        <!-- Trip Header -->
        <div
          class="mt-5 flex flex-col justify-between gap-4 rounded-3xl bg-surface-sky p-6 sm:p-8 lg:flex-row lg:items-center"
        >
          <div class="min-w-0">
            <div class="flex flex-wrap items-center gap-2">
              <UiBadge variant="brand" class="font-semibold">
                <Calendar class="size-3" />
                {{ itinerary.total_days }}
                {{ itinerary.total_days === 1 ? 'Day' : 'Days' }}
              </UiBadge>
              <UiBadge variant="secondary">
                <DollarSign class="size-3" />
                {{ formatBudget(itinerary.budget) }} Budget
              </UiBadge>
              <UiBadge variant="outline">
                {{ totalStopsCount }}
                {{ totalStopsCount === 1 ? 'Stop' : 'Stops' }}
              </UiBadge>
            </div>

            <h1 class="mt-3 text-2xl font-bold tracking-tight sm:text-3xl">
              {{ itinerary.title }}
            </h1>

            <p
              v-if="itinerary.traveler?.name || itinerary.user?.name"
              class="mt-1.5 inline-flex items-center gap-1.5 text-xs text-muted-foreground"
            >
              <User class="size-3.5" />
              Traveler:
              <span class="font-medium text-foreground">
                {{ itinerary.traveler?.name || itinerary.user?.name }}
              </span>
            </p>
          </div>

          <div class="flex shrink-0 flex-wrap items-center gap-2">
            <UiButton
              v-if="canEditItineraries"
              variant="brand"
              size="sm"
              class="font-semibold"
              @click="openAddStop(1)"
            >
              <Plus class="size-4" />
              Add Stop
            </UiButton>
            <UiButton
              v-if="canEditItineraries"
              variant="outline"
              size="sm"
              @click="openEditItinerary"
            >
              <Pencil class="size-3.5" />
              Edit
            </UiButton>
            <UiButton
              v-if="canDeleteItineraries"
              variant="outline"
              size="sm"
              class="text-destructive hover:bg-destructive/10 hover:text-destructive"
              @click="deleteDialogOpen = true"
            >
              <Trash2 class="size-3.5" />
              Delete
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
                    Day {{ day.day_number }}
                  </UiCardTitle>
                  <UiCardDescription class="text-xs">
                    {{ day.items.length }}
                    {{ day.items.length === 1 ? 'stop scheduled' : 'stops scheduled' }}
                  </UiCardDescription>
                </div>
              </div>

              <UiButton
                v-if="canEditItineraries"
                variant="outline"
                size="sm"
                class="h-8 text-xs font-semibold"
                @click="openAddStop(day.day_number)"
              >
                <Plus class="size-3.5" />
                Add Stop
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
                    v-if="canEditItineraries"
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
                  v-if="canEditItineraries"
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
        v-if="canEditItineraries && itinerary"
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
        v-if="canEditItineraries && itinerary"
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
        v-if="canDeleteItineraries && itinerary"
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

    <LayoutAppFooter />
  </div>
</template>
