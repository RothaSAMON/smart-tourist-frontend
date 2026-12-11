<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import {
  AlertCircle,
  ArrowUp,
  ArrowUpRight,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  DollarSign,
  Lightbulb,
  Loader2,
  Lock,
  LogIn,
  MapPin,
  MessageSquarePlus,
  PanelLeft,
  Pencil,
  Plus,
  RefreshCw,
  Save,
  Search,
  Sparkles,
  Star,
  Trash2,
} from '@lucide/vue'
import { DEFAULT_ATTRACTION_IMAGE } from '@/composables/useAttractionsApi'
import { isForbiddenError } from '@/composables/usePermissions'
import type { ApiAttraction, ApiPaginationMeta } from '@/types/attraction-api'
import type {
  AiGeneratedPlan,
  AiPlanDay,
  ApiItinerary,
  CreateItineraryItemInput,
  CreateItineraryPayload,
  UpdateItineraryPayload,
} from '@/types/itinerary-api'

interface ChatMessage {
  id: string
  role: 'user' | 'assistant'
  text?: string
  assistantMessage?: string
  matched?: boolean
  plan?: AiGeneratedPlan
  editableDays?: AiPlanDay[]
  savedItineraryId?: number | null
  isSaving?: boolean
  error?: string
}

useHead({
  title: 'AI Trip Planner — RokMerl',
})

const route = useRoute()
const router = useRouter()
const { t } = useI18n()
const { user: authUser, isAuthenticated } = useAuth()
const {
  isPrivilegedRole,
  canEditRecord,
  canDeleteRecord,
  canViewItineraries,
  canPreviewItineraries,
  canCreateItineraries,
  canEditItineraries,
  canDeleteItineraries,
} = usePermissions()
const { fetchAttractions } = useAttractionsApi()
const {
  fetchItineraries,
  createItinerary,
  updateItinerary,
  deleteItinerary,
  generateAiItinerary,
} = useItinerariesApi()

// Sidebar My Trips state
const apiAttractions = ref<ApiAttraction[]>([])
const itineraries = ref<ApiItinerary[]>([])
const paginationMeta = ref<ApiPaginationMeta | null>(null)
const currentPage = ref(1)
const searchQuery = ref('')
const isLoadingTrips = ref(true)
const tripsError = ref('')
const mobileTripsOpen = ref(false)
const selectedTripId = ref<number | null>(null)
const detailPanelRef = ref<{ reload: (id?: number) => Promise<void> } | null>(null)

function selectTrip(id: number) {
  selectedTripId.value = id
  mobileTripsOpen.value = false
}

function showAiChat() {
  selectedTripId.value = null
  mobileTripsOpen.value = false
}

// Banners
const actionBanner = ref('')
const permissionNotice = ref('')

// Manual Create / Edit Sheet
const formSheetOpen = ref(false)
const editingItinerary = ref<ApiItinerary | null>(null)
const isSavingManual = ref(false)
const formError = ref('')

// Delete Dialog
const deleteDialogOpen = ref(false)
const deletingTarget = ref<ApiItinerary | null>(null)
const isDeleting = ref(false)

// AI Chat State
const chatMessages = ref<ChatMessage[]>([])
const promptInput = ref('')
const autoSave = ref(false)
const isGenerating = ref(false)
const chatScrollRef = ref<HTMLElement | null>(null)

const suggestionChips = [
  {
    label: 'Siem Reap · 3 days · $150',
    prompt:
      'Plan a 3-day trip to Siem Reap with $150 budget, I love temples and street food',
  },
  {
    label: 'Kampot · 2 days · $100',
    prompt:
      'Plan a 2-day relaxing getaway in Kampot with $100 budget, nature and local cafes',
  },
  {
    label: 'Koh Rong · 3 days · $200',
    prompt:
      'Plan a 3-day beach escape to Koh Rong with $200 budget, snorkeling and sunsets',
  },
  {
    label: 'Phnom Penh · 2 days · $80',
    prompt:
      'Plan a 2-day cultural trip in Phnom Penh with $80 budget, palaces and night markets',
  },
]

const attractionOptions = computed(() =>
  apiAttractions.value.map((a) => ({
    value: String(a.id),
    label: a.province?.name ? `${a.name} (${a.province.name})` : a.name,
  })),
)

let searchTimer: ReturnType<typeof setTimeout> | null = null

function showBanner(message: string) {
  actionBanner.value = message
  setTimeout(() => {
    if (actionBanner.value === message) actionBanner.value = ''
  }, 3500)
}

function showPermissionNotice(msg: string) {
  permissionNotice.value = msg
  setTimeout(() => {
    if (permissionNotice.value === msg) permissionNotice.value = ''
  }, 4500)
}

function formatMoney(value?: number | string | null): string {
  const num = Number(value ?? 0)
  if (!Number.isFinite(num)) return '$0'
  return `$${num.toLocaleString('en-US', {
    minimumFractionDigits: num % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  })}`
}

function getStopsCount(item: ApiItinerary): number | null {
  if (typeof item.items_count === 'number') return item.items_count
  if (Array.isArray(item.items)) return item.items.length
  return null
}

function getDestImage(dest: AiPlanDay['destinations'][number]): string {
  return (
    dest.attraction?.image_urls?.[0] ||
    dest.attraction?.image_url ||
    DEFAULT_ATTRACTION_IMAGE
  )
}

async function scrollChatToBottom() {
  await nextTick()
  if (chatScrollRef.value) {
    chatScrollRef.value.scrollTo({
      top: chatScrollRef.value.scrollHeight,
      behavior: 'smooth',
    })
  }
}

// Fetch Saved Trips
async function loadAttractionsCatalog() {
  try {
    const first = await fetchAttractions(1)
    apiAttractions.value = Array.isArray(first?.raw) ? first.raw : []
  } catch {
    // Non-blocking
  }
}

async function loadItineraries(page = currentPage.value) {
  if (!isAuthenticated.value || !canViewItineraries.value) {
    itineraries.value = []
    paginationMeta.value = null
    isLoadingTrips.value = false
    return
  }

  isLoadingTrips.value = true
  tripsError.value = ''
  try {
    const res = await fetchItineraries({
      page,
      search: searchQuery.value,
    })
    itineraries.value = Array.isArray(res?.items) ? res.items : []
    paginationMeta.value = res?.meta ?? null
    currentPage.value = res?.meta?.current_page ?? page
  } catch (err) {
    const fetchErr = err as { data?: { message?: string }; message?: string }
    tripsError.value =
      fetchErr?.data?.message ||
      fetchErr?.message ||
      'Unable to load itineraries.'
  } finally {
    isLoadingTrips.value = false
  }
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
  loadItineraries(page)
}

// AI Chat Actions
function startNewChat() {
  selectedTripId.value = null
  chatMessages.value = []
  promptInput.value = ''
}

function parseAiError(err: unknown): string {
  const fetchErr = err as {
    statusCode?: number
    status?: number
    response?: { status?: number }
    data?: { message?: string; errors?: Record<string, string[]> }
    message?: string
  }
  const status =
    fetchErr?.statusCode ?? fetchErr?.status ?? fetchErr?.response?.status
  if (status === 401) return t('aiPlanner.errorUnauthorized')
  if (status === 429) return t('aiPlanner.errorRateLimit')
  if (status === 422 && fetchErr?.data?.errors) {
    const first = Object.values(fetchErr.data.errors)[0]?.[0]
    if (first) return first
  }
  return (
    fetchErr?.data?.message ||
    fetchErr?.message ||
    'Unable to generate trip plan. Please try again.'
  )
}

async function sendPrompt(customPrompt?: string) {
  const text = (customPrompt ?? promptInput.value).trim()
  if (!text || isGenerating.value) return
  if (!canCreateItineraries.value) {
    showPermissionNotice("You don't have permission to create itineraries.")
    return
  }

  promptInput.value = ''
  chatMessages.value.push({
    id: `u-${Date.now()}`,
    role: 'user',
    text,
  })
  await scrollChatToBottom()

  isGenerating.value = true
  try {
    const res = await generateAiItinerary({
      prompt: text,
      save: autoSave.value,
    })

    const editableDays: AiPlanDay[] = (res.plan?.days ?? []).map((day) => ({
      ...day,
      destinations: (day.destinations ?? []).map((dest) => ({ ...dest })),
    }))

    const hasDestinations = editableDays.some(
      (day) => Array.isArray(day.destinations) && day.destinations.length > 0,
    )
    const isMatched =
      res.matched !== false &&
      res.plan?.matched !== false &&
      hasDestinations

    chatMessages.value.push({
      id: `a-${Date.now()}`,
      role: 'assistant',
      assistantMessage: res.message || '',
      matched: isMatched,
      plan: res.plan,
      editableDays,
      savedItineraryId:
        isMatched && res.saved && res.data?.id ? res.data.id : null,
    })

    if (isMatched && res.saved && res.data?.id) {
      await loadItineraries(1)
    }
  } catch (err) {
    chatMessages.value.push({
      id: `e-${Date.now()}`,
      role: 'assistant',
      error: parseAiError(err),
    })
  } finally {
    isGenerating.value = false
    await scrollChatToBottom()
  }
}

function handlePromptKeydown(e: KeyboardEvent) {
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault()
    sendPrompt()
  }
}

function removeStopFromMessage(
  msg: ChatMessage,
  dayNumber: number,
  index: number,
) {
  if (!msg.editableDays || msg.savedItineraryId) return
  const day = msg.editableDays.find((d) => d.day_number === dayNumber)
  if (!day) return
  day.destinations.splice(index, 1)
  day.destinations.forEach((d, i) => {
    d.visit_order = i + 1
  })
}

async function saveMessagePlan(msg: ChatMessage) {
  if (!msg.plan || !msg.editableDays || msg.isSaving || msg.savedItineraryId) {
    return
  }

  const flatItems: CreateItineraryItemInput[] = []
  for (const day of msg.editableDays) {
    day.destinations.forEach((dest, idx) => {
      flatItems.push({
        attraction_id: dest.attraction_id,
        day_number: day.day_number,
        visit_order: idx + 1,
      })
    })
  }

  const totalDays =
    Number(msg.plan.total_days) > 0
      ? Number(msg.plan.total_days)
      : Math.max(1, msg.editableDays.length)
  const budget = Math.max(0, Number(msg.plan.budget ?? 0) || 0)

  msg.isSaving = true
  try {
    const created = await createItinerary({
      user_id: authUser.value?.id,
      title: msg.plan.title,
      total_days: totalDays,
      budget,
      items: flatItems,
    })
    if (created?.id) {
      msg.savedItineraryId = created.id
      showBanner(`Saved "${msg.plan.title}" to your trips!`)
      await loadItineraries(1)
    }
  } catch (err) {
    msg.error = parseAiError(err)
  } finally {
    msg.isSaving = false
  }
}

// Manual Trip CRUD
function openCreateForm() {
  if (!canCreateItineraries.value) return
  editingItinerary.value = null
  formError.value = ''
  formSheetOpen.value = true
}

function openEditForm(item: ApiItinerary) {
  if (!canEditRecord('itineraries', item)) {
    showPermissionNotice("You don't have permission to edit this record.")
    return
  }
  editingItinerary.value = item
  formError.value = ''
  formSheetOpen.value = true
}

function openDeleteDialog(item: ApiItinerary) {
  if (!canDeleteRecord('itineraries', item)) {
    showPermissionNotice("You don't have permission to delete this record.")
    return
  }
  deletingTarget.value = item
  deleteDialogOpen.value = true
}

async function handleCreateManual(payload: CreateItineraryPayload) {
  if (!canCreateItineraries.value || isSavingManual.value) return
  isSavingManual.value = true
  formError.value = ''
  try {
    const created = await createItinerary(payload)
    formSheetOpen.value = false
    showBanner(`Created "${payload.title}" successfully.`)
    await loadItineraries(1)
    if (created?.id) {
      selectedTripId.value = created.id
    }
  } catch (err) {
    const fetchErr = err as { data?: { message?: string }; message?: string }
    formError.value =
      fetchErr?.data?.message || fetchErr?.message || 'Failed to create itinerary.'
  } finally {
    isSavingManual.value = false
  }
}

async function handleUpdateManual(payload: UpdateItineraryPayload) {
  if (!editingItinerary.value || isSavingManual.value) return
  isSavingManual.value = true
  formError.value = ''
  try {
    await updateItinerary(editingItinerary.value.id, payload)
    formSheetOpen.value = false
    showBanner(`Updated "${payload.title || editingItinerary.value.title}" successfully.`)
    await loadItineraries(currentPage.value)
    if (selectedTripId.value === editingItinerary.value.id) {
      await detailPanelRef.value?.reload()
    }
  } catch (err) {
    if (isForbiddenError(err)) {
      formError.value = "You don't have permission to edit this itinerary."
    } else {
      const fetchErr = err as { data?: { message?: string }; message?: string }
      formError.value =
        fetchErr?.data?.message || fetchErr?.message || 'Failed to update itinerary.'
    }
  } finally {
    isSavingManual.value = false
  }
}

async function handleConfirmDelete() {
  if (!deletingTarget.value || isDeleting.value) return
  isDeleting.value = true
  try {
    const targetId = deletingTarget.value.id
    const targetName = deletingTarget.value.title
    await deleteItinerary(targetId)
    deleteDialogOpen.value = false
    deletingTarget.value = null
    if (selectedTripId.value === targetId) {
      selectedTripId.value = null
    }
    showBanner(`Deleted "${targetName}" successfully.`)
    await loadItineraries(currentPage.value)
  } catch (err) {
    deleteDialogOpen.value = false
    const fetchErr = err as { data?: { message?: string }; message?: string }
    showPermissionNotice(
      fetchErr?.data?.message || fetchErr?.message || 'Failed to delete itinerary.',
    )
  } finally {
    isDeleting.value = false
  }
}

watch(searchQuery, () => {
  if (searchTimer) clearTimeout(searchTimer)
  searchTimer = setTimeout(() => {
    currentPage.value = 1
    loadItineraries(1)
  }, 300)
})

watch([isAuthenticated, canViewItineraries], () => {
  loadItineraries(1)
})

watch([formSheetOpen, selectedTripId], ([isOpen, tripId]) => {
  if ((isOpen || tripId !== null) && apiAttractions.value.length === 0) {
    loadAttractionsCatalog()
  }
})

onMounted(() => {
  loadItineraries(1)
  const tripQuery = Number(route.query.trip ?? 0)
  if (tripQuery > 0 && Number.isFinite(tripQuery)) {
    selectedTripId.value = tripQuery
  }
  const provinceQuery = String(route.query.province ?? '').trim()
  if (provinceQuery) {
    promptInput.value = `Plan a 2-day trip to ${provinceQuery} with $150 budget, include top attractions and local food`
  }
})

onUnmounted(() => {
  if (searchTimer) clearTimeout(searchTimer)
})
</script>

<template>
  <div
    class="flex flex-col bg-background text-foreground"
    :class="isAuthenticated && canViewItineraries ? 'h-dvh overflow-hidden' : 'min-h-dvh'"
  >
    <LayoutAppNavbar variant="solid" />

    <!-- Unauthenticated State -->
    <main
      v-if="!isAuthenticated"
      class="mx-auto flex w-full max-w-xl flex-1 flex-col items-center justify-center px-4 py-20 text-center"
    >
      <div class="flex size-14 items-center justify-center rounded-2xl bg-brand-lime text-brand-lime-foreground shadow-sm">
        <Sparkles class="size-7" />
      </div>
      <h1 class="mt-4 text-2xl font-bold tracking-tight">
        {{ $t('planner.signInTitle') }}
      </h1>
      <p class="mt-2 text-sm text-muted-foreground">
        {{ $t('planner.signInSubtitle') }}
      </p>
      <NuxtLink to="/auth/login" class="mt-6">
        <UiButton variant="brand" size="sm" class="px-6 font-semibold">
          <LogIn class="size-4" />
          {{ $t('nav.login') }}
        </UiButton>
      </NuxtLink>
    </main>

    <!-- No View Permission -->
    <main
      v-else-if="!canViewItineraries"
      class="mx-auto flex w-full max-w-xl flex-1 flex-col items-center justify-center px-4 py-20 text-center"
    >
      <Lock class="size-9 text-muted-foreground" />
      <h1 class="mt-3 text-lg font-bold">{{ $t('common.accessRestricted') }}</h1>
      <p class="mt-1 text-sm text-muted-foreground">
        Your account role does not currently have the
        <code class="rounded bg-muted px-1.5 py-0.5 text-xs">view itineraries</code>
        permission.
      </p>
    </main>

    <!-- Main AI Chat + My Trips Workspace -->
    <div
      v-else
      class="mx-auto flex min-h-0 w-full max-w-7xl flex-1 overflow-hidden border-x border-border/50"
    >
      <!-- LEFT SIDEBAR: MY TRIPS (Desktop) -->
      <aside class="hidden w-[300px] shrink-0 flex-col border-r border-border/70 bg-muted/20 lg:flex">
        <!-- Sidebar Top Actions -->
        <div class="space-y-2.5 border-b border-border/60 p-4">
          <div class="flex items-center justify-between gap-2">
            <div class="flex items-center gap-2">
              <h2 class="text-sm font-bold tracking-tight text-foreground">
                {{ $t('profile.myTrips') }}
              </h2>
              <span class="rounded-full bg-muted px-2 py-0.5 text-[11px] font-semibold text-muted-foreground">
                {{ paginationMeta?.total ?? itineraries.length }}
              </span>
            </div>
            <NuxtLink
              to="/itineraries"
              class="inline-flex items-center gap-1 rounded-full border border-border bg-background px-2.5 py-0.5 text-[11px] font-semibold text-foreground transition-colors hover:border-brand-lime hover:bg-brand-lime/10"
            >
              <span>{{ $t('itineraries.allPlans') }}</span>
              <ArrowUpRight class="size-3" />
            </NuxtLink>
          </div>

          <div class="flex items-center gap-1.5">
            <UiButton
              variant="brand"
              size="sm"
              class="h-8 flex-1 gap-1.5 text-xs font-semibold"
              @click="startNewChat"
            >
              <MessageSquarePlus class="size-3.5" />
              New AI Chat
            </UiButton>
            <UiButton
              v-if="canCreateItineraries"
              variant="outline"
              size="sm"
              class="h-8 px-2.5 text-xs"
              :title="$t('planner.newTrip')"
              @click="openCreateForm"
            >
              <Plus class="size-3.5" />
            </UiButton>
          </div>

          <div class="relative">
            <Search class="pointer-events-none absolute top-2.5 left-3 size-3.5 text-muted-foreground" />
            <UiInput
              v-model="searchQuery"
              :placeholder="$t('planner.searchPlaceholder')"
              class="h-8 rounded-lg bg-background pl-8 text-xs"
            />
          </div>
        </div>

        <!-- Trips List -->
        <div class="flex-1 overflow-y-auto p-3">
          <div v-if="tripsError" class="rounded-xl bg-destructive/10 p-3 text-center text-xs text-destructive">
            <p>{{ tripsError }}</p>
            <UiButton variant="outline" size="sm" class="mt-2 h-7 text-xs" @click="loadItineraries(1)">
              <RefreshCw class="size-3" />
              {{ $t('common.retry') }}
            </UiButton>
          </div>

          <div v-else-if="isLoadingTrips" class="space-y-2">
            <div v-for="n in 5" :key="n" class="space-y-1.5 rounded-xl border border-border/60 bg-card p-3">
              <UiSkeleton class="h-4 w-4/5 rounded-md" />
              <UiSkeleton class="h-3 w-1/2 rounded-md" />
            </div>
          </div>

          <div v-else-if="itineraries.length > 0" class="animate-stagger space-y-1.5">
            <div
              v-for="trip in itineraries"
              :key="trip.id"
              class="group flex items-start justify-between gap-2 rounded-xl border p-2.5 transition-all hover:shadow-2xs"
              :class="
                selectedTripId === trip.id
                  ? 'border-brand-lime bg-brand-lime/15'
                  : 'border-transparent bg-card/80 hover:border-brand-lime/60 hover:bg-card'
              "
            >
              <button
                type="button"
                class="min-w-0 flex-1 text-left"
                @click="selectTrip(trip.id)"
              >
                <p class="truncate text-xs font-semibold text-foreground group-hover:text-emerald-700 dark:group-hover:text-brand-lime">
                  {{ trip.title }}
                </p>
                <div class="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-muted-foreground">
                  <span class="inline-flex items-center gap-0.5">
                    <Calendar class="size-3" />
                    {{ trip.total_days }}d
                  </span>
                  <span>·</span>
                  <span>{{ formatMoney(trip.budget) }}</span>
                  <template v-if="getStopsCount(trip) !== null">
                    <span>·</span>
                    <span>{{ getStopsCount(trip) }} {{ $t('planner.stops') }}</span>
                  </template>
                </div>
              </button>

              <div
                v-if="canEditRecord('itineraries', trip) || canDeleteRecord('itineraries', trip)"
                class="flex shrink-0 items-center gap-0.5 opacity-0 transition-opacity group-hover:opacity-100"
              >
                <button
                  v-if="canEditRecord('itineraries', trip)"
                  type="button"
                  class="flex size-6 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
                  title="Edit trip"
                  @click.stop="openEditForm(trip)"
                >
                  <Pencil class="size-3" />
                </button>
                <button
                  v-if="canDeleteRecord('itineraries', trip)"
                  type="button"
                  class="flex size-6 items-center justify-center rounded-md text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                  title="Delete trip"
                  @click.stop="openDeleteDialog(trip)"
                >
                  <Trash2 class="size-3" />
                </button>
              </div>
            </div>
          </div>

          <div v-else class="py-10 text-center text-xs text-muted-foreground">
            {{ $t('planner.emptyTitle') }}
          </div>
        </div>

        <!-- Compact Sidebar Pagination -->
        <div
          v-if="paginationMeta && paginationMeta.last_page > 1"
          class="flex items-center justify-between border-t border-border/60 px-3 py-2 text-xs"
        >
          <UiButton
            variant="ghost"
            size="sm"
            class="h-7 px-2 text-xs"
            :disabled="currentPage <= 1"
            @click="goToPage(currentPage - 1)"
          >
            <ChevronLeft class="size-3.5" />
          </UiButton>
          <span class="text-muted-foreground">
            {{ currentPage }} / {{ paginationMeta.last_page }}
          </span>
          <UiButton
            variant="ghost"
            size="sm"
            class="h-7 px-2 text-xs"
            :disabled="currentPage >= paginationMeta.last_page"
            @click="goToPage(currentPage + 1)"
          >
            <ChevronRight class="size-3.5" />
          </UiButton>
        </div>
      </aside>

      <!-- MAIN STAGE: INLINE TRIP DETAIL OR AI CHAT WORKSPACE -->
      <section class="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-background">
        <!-- INLINE TRIP DETAIL VIEW (hides chat when a trip is selected) -->
        <PlannerTripDetailPanel
          v-if="selectedTripId !== null"
          ref="detailPanelRef"
          :itinerary-id="selectedTripId"
          :api-attractions="apiAttractions"
          :attraction-options="attractionOptions"
          @back-to-chat="showAiChat"
          @open-trips="mobileTripsOpen = true"
          @edit-trip="openEditForm"
          @delete-trip="openDeleteDialog"
          @updated="loadItineraries(currentPage)"
        />

        <!-- AI CHAT VIEW (when no trip is selected) -->
        <template v-else>
        <!-- Compact Top Bar (Mobile Trips Drawer Trigger + Banners) -->
        <div class="flex shrink-0 items-center justify-between gap-2 border-b border-border/60 px-3 py-2 sm:px-6 sm:py-2.5">
          <div class="flex items-center gap-2">
            <UiButton
              variant="outline"
              size="sm"
              class="h-8 gap-1.5 text-xs lg:hidden"
              @click="mobileTripsOpen = true"
            >
              <PanelLeft class="size-3.5" />
              {{ $t('profile.myTrips') }} ({{ paginationMeta?.total ?? itineraries.length }})
            </UiButton>

            <NuxtLink
              to="/itineraries"
              class="inline-flex h-8 items-center gap-1 rounded-full border border-brand-lime/50 bg-brand-lime/10 px-3 text-xs font-semibold text-foreground transition-colors hover:bg-brand-lime/20 lg:hidden"
            >
              <span>{{ $t('itineraries.allPlans') }}</span>
              <ArrowUpRight class="size-3.5" />
            </NuxtLink>

            <div class="hidden items-center gap-2 lg:flex">
              <span class="flex size-6 items-center justify-center rounded-lg bg-brand-lime text-brand-lime-foreground">
                <Sparkles class="size-3.5" />
              </span>
              <span class="text-sm font-semibold text-foreground">
                {{ $t('aiPlanner.title') }}
              </span>
            </div>
          </div>

          <div class="flex items-center gap-2">
            <label class="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-border bg-muted/40 px-3 py-1 text-[11px] font-medium text-muted-foreground transition-colors hover:text-foreground">
              <input
                v-model="autoSave"
                type="checkbox"
                class="size-3.5 rounded accent-brand-lime"
              />
              <span>Auto-save</span>
            </label>

            <UiButton
              v-if="chatMessages.length > 0"
              variant="ghost"
              size="sm"
              class="h-8 gap-1 px-2.5 text-xs"
              @click="startNewChat"
            >
              <MessageSquarePlus class="size-3.5" />
              <span class="hidden sm:inline">New Chat</span>
            </UiButton>
          </div>
        </div>

        <!-- Inline Notifications -->
        <div v-if="actionBanner || permissionNotice" class="px-4 pt-3 sm:px-6">
          <div
            v-if="actionBanner"
            class="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-800 dark:border-emerald-800/60 dark:bg-emerald-950/40 dark:text-emerald-300"
          >
            <CheckCircle2 class="size-4 shrink-0" />
            <span>{{ actionBanner }}</span>
          </div>
          <div
            v-if="permissionNotice"
            role="alert"
            class="flex items-center gap-2 rounded-xl border border-destructive/30 bg-destructive/10 px-3.5 py-2 text-xs font-semibold text-destructive"
          >
            <AlertCircle class="size-4 shrink-0" />
            <span>{{ permissionNotice }}</span>
          </div>
        </div>

        <!-- Scrollable Chat Messages Area -->
        <div
          ref="chatScrollRef"
          class="min-h-0 flex-1 overflow-y-auto px-3.5 py-4 sm:px-6 sm:py-6"
        >
          <!-- WELCOME EMPTY STATE (Centered AI Chat Feel) -->
          <div
            v-if="chatMessages.length === 0 && !isGenerating"
            class="mx-auto flex min-h-full max-w-2xl flex-col items-center justify-center py-2 text-center sm:py-8"
          >
            <div class="flex size-10 items-center justify-center rounded-2xl bg-brand-lime text-brand-lime-foreground shadow-sm sm:size-12">
              <Sparkles class="size-5 sm:size-6" />
            </div>

            <h1 class="mt-3 text-xl font-bold tracking-tight text-foreground sm:mt-4 sm:text-3xl">
              Where in Cambodia would you like to go?
            </h1>
            <p class="mt-1.5 max-w-md text-xs text-muted-foreground sm:mt-2 sm:text-sm">
              {{ $t('aiPlanner.subtitle') }}
            </p>

            <!-- Suggestion Chips Grid -->
            <div class="mt-5 grid w-full grid-cols-2 gap-2 sm:mt-7">
              <button
                v-for="chip in suggestionChips"
                :key="chip.label"
                type="button"
                class="group flex flex-col items-start rounded-2xl border border-border/80 bg-card p-2.5 text-left transition-all hover:-translate-y-0.5 hover:border-brand-lime/80 hover:shadow-xs sm:p-3.5"
                @click="sendPrompt(chip.prompt)"
              >
                <span class="inline-flex w-full items-center gap-1 text-[11px] font-bold text-foreground sm:gap-1.5 sm:text-xs">
                  <Sparkles class="size-3 shrink-0 text-emerald-600 dark:text-brand-lime" />
                  <span class="truncate">{{ chip.label }}</span>
                </span>
                <span class="mt-1 line-clamp-2 text-[11px] leading-snug text-muted-foreground sm:text-xs">
                  {{ chip.prompt }}
                </span>
              </button>
            </div>
          </div>

          <!-- CONVERSATION THREAD -->
          <div v-else class="mx-auto max-w-3xl space-y-6 pb-4">
            <template v-for="msg in chatMessages" :key="msg.id">
              <!-- User Message Bubble (Right) -->
              <div v-if="msg.role === 'user'" class="flex justify-end">
                <div class="max-w-[85%] rounded-3xl rounded-br-md bg-foreground px-4 py-2.5 text-sm leading-relaxed text-background shadow-2xs sm:max-w-[75%]">
                  {{ msg.text }}
                </div>
              </div>

              <!-- AI Response Bubble (Left) -->
              <div v-else class="animate-reveal flex items-start gap-3">
                <span class="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-xl bg-brand-lime text-brand-lime-foreground shadow-2xs">
                  <Sparkles class="size-4" />
                </span>

                <div class="min-w-0 flex-1 space-y-4">
                  <!-- Error Message -->
                  <div
                    v-if="msg.error"
                    class="flex items-start gap-2 rounded-2xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-xs font-medium text-destructive"
                  >
                    <AlertCircle class="mt-0.5 size-4 shrink-0" />
                    <span>{{ msg.error }}</span>
                  </div>

                  <!-- Generated Plan Timeline or Unmatched Notice -->
                  <template v-if="msg.plan && msg.editableDays">
                    <!-- Unmatched / No Attractions Found State -->
                    <template v-if="msg.matched === false">
                      <div class="space-y-3">
                        <div class="flex flex-wrap items-center gap-1.5">
                          <h3 class="text-base font-bold tracking-tight text-foreground sm:text-lg">
                            {{ msg.plan.title }}
                          </h3>
                          <UiBadge variant="secondary" class="text-[10px]">
                            {{ msg.plan.source === 'gemini' ? 'Gemini AI' : $t('aiPlanner.smartPlan') }}
                          </UiBadge>
                          <UiBadge
                            variant="outline"
                            class="border-amber-500/40 bg-amber-500/15 text-[10px] font-semibold text-amber-700 dark:text-amber-300"
                          >
                            Not enough data
                          </UiBadge>
                        </div>

                        <div class="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm leading-relaxed text-foreground">
                          <div class="flex items-start gap-2.5">
                            <AlertCircle class="mt-0.5 size-4 shrink-0 text-amber-600 dark:text-amber-400" />
                            <div class="space-y-1.5">
                              <p>{{ msg.assistantMessage || msg.plan.summary }}</p>
                              <p
                                v-if="msg.assistantMessage && msg.plan.summary && msg.assistantMessage !== msg.plan.summary"
                                class="text-xs text-muted-foreground"
                              >
                                {{ msg.plan.summary }}
                              </p>
                            </div>
                          </div>
                        </div>

                        <!-- Quick Alternative Suggestions -->
                        <div class="flex flex-wrap items-center gap-1.5">
                          <span class="text-[11px] font-medium text-muted-foreground">Try instead:</span>
                          <button
                            v-for="chip in [
                              { label: 'Siem Reap · 3 days', prompt: 'Plan a 3-day trip to Siem Reap with $150 budget, temples and local food' },
                              { label: 'Phnom Penh · 2 days', prompt: 'Plan a 2-day cultural trip in Phnom Penh with $80 budget, palaces and markets' },
                              { label: 'Battambang · 2 days', prompt: 'Plan a 2-day trip in Battambang with $100 budget, heritage and countryside' },
                            ]"
                            :key="chip.label"
                            type="button"
                            class="inline-flex items-center gap-1 rounded-full border border-border bg-card px-3 py-1 text-xs font-semibold text-foreground transition-colors hover:border-brand-lime hover:bg-brand-lime/10"
                            @click="sendPrompt(chip.prompt)"
                          >
                            <Sparkles class="size-3 text-brand-forest dark:text-brand-lime" />
                            <span>{{ chip.label }}</span>
                          </button>
                        </div>
                      </div>
                    </template>

                    <!-- Matched Plan Timeline -->
                    <template v-else>
                    <!-- Conversational Intro -->
                    <div>
                      <div class="flex flex-wrap items-center gap-1.5">
                        <h3 class="text-base font-bold tracking-tight text-foreground sm:text-lg">
                          {{ msg.plan.title }}
                        </h3>
                        <UiBadge variant="secondary" class="text-[10px]">
                          {{ msg.plan.source === 'gemini' ? 'Gemini AI' : $t('aiPlanner.smartPlan') }}
                        </UiBadge>
                      </div>
                      <p
                        v-if="msg.plan.summary"
                        class="mt-1 text-sm leading-relaxed text-muted-foreground"
                      >
                        {{ msg.plan.summary }}
                      </p>

                      <!-- Compact Summary Strip -->
                      <div class="mt-2.5 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                        <span class="inline-flex items-center gap-1 rounded-full bg-muted px-2.5 py-0.5 font-medium text-foreground">
                          <Calendar class="size-3" />
                          {{ msg.plan.total_days || msg.editableDays.length }}
                          {{ (msg.plan.total_days || msg.editableDays.length) === 1 ? $t('planner.day') : $t('planner.days') }}
                        </span>
                        <span
                          v-if="Number(msg.plan.budget) > 0"
                          class="inline-flex items-center gap-1 rounded-full bg-muted px-2.5 py-0.5 font-medium text-foreground"
                        >
                          <DollarSign class="size-3" />
                          {{ formatMoney(msg.plan.budget) }}
                        </span>
                        <span class="inline-flex items-center gap-1 rounded-full bg-muted px-2.5 py-0.5">
                          {{ $t('aiPlanner.estEntrance') }}:
                          <strong class="text-foreground">{{ formatMoney(msg.plan.estimated_entrance_cost) }}</strong>
                        </span>
                      </div>
                    </div>

                    <!-- Clean Airy Timeline (no heavy nested cards) -->
                    <div class="space-y-4 rounded-2xl border border-border/80 bg-card/70 p-4 sm:p-5">
                      <div
                        v-for="day in msg.editableDays"
                        :key="day.day_number"
                        class="space-y-2.5"
                      >
                        <div class="flex items-center gap-2">
                          <span class="inline-flex h-6 items-center rounded-md bg-brand-lime/25 px-2 text-xs font-bold text-foreground">
                            {{ $t('planner.day') }} {{ day.day_number }}
                          </span>
                          <span v-if="day.theme" class="text-xs font-semibold text-foreground">
                            {{ day.theme }}
                          </span>
                        </div>

                        <p
                          v-if="day.tip"
                          class="flex items-center gap-1.5 text-xs text-muted-foreground"
                        >
                          <Lightbulb class="size-3.5 shrink-0 text-amber-500" />
                          <span>{{ day.tip }}</span>
                        </p>

                        <div class="space-y-2 border-l-2 border-border/70 pl-3.5">
                          <div
                            v-for="(dest, idx) in day.destinations"
                            :key="`${day.day_number}-${dest.attraction_id}-${idx}`"
                            class="group flex items-center gap-3 rounded-xl bg-background/80 p-2 transition-colors hover:bg-muted/40"
                          >
                            <img
                              :src="getDestImage(dest)"
                              :alt="dest.attraction?.name || `Attraction #${dest.attraction_id}`"
                              class="size-11 shrink-0 rounded-lg bg-muted object-cover"
                            />
                            <div class="min-w-0 flex-1">
                              <div class="flex items-center gap-1.5">
                                <NuxtLink
                                  :to="`/attractions/${dest.attraction_id}`"
                                  target="_blank"
                                  class="truncate text-sm font-semibold text-foreground hover:underline"
                                >
                                  {{ dest.attraction?.name || `Attraction #${dest.attraction_id}` }}
                                </NuxtLink>
                                <span
                                  v-if="dest.attraction?.average_rating"
                                  class="inline-flex shrink-0 items-center gap-0.5 text-[11px] text-muted-foreground"
                                >
                                  <Star class="size-3 fill-amber-400 text-amber-400" />
                                  {{ Number(dest.attraction.average_rating).toFixed(1) }}
                                </span>
                              </div>
                              <p
                                v-if="dest.note"
                                class="line-clamp-1 text-xs text-muted-foreground"
                              >
                                {{ dest.note }}
                              </p>
                            </div>

                            <span class="shrink-0 text-xs font-medium text-muted-foreground">
                              {{
                                Number(dest.attraction?.entrance_fee ?? 0) > 0
                                  ? formatMoney(dest.attraction?.entrance_fee)
                                  : 'Free'
                              }}
                            </span>

                            <button
                              v-if="!msg.savedItineraryId"
                              type="button"
                              class="flex size-7 shrink-0 items-center justify-center rounded-md text-muted-foreground opacity-70 transition-all hover:bg-destructive/10 hover:text-destructive hover:opacity-100"
                              title="Remove stop"
                              @click="removeStopFromMessage(msg, day.day_number, idx)"
                            >
                              <Trash2 class="size-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>

                    <!-- Inline Save / Open Action Bar -->
                    <div class="flex flex-wrap items-center gap-2">
                      <UiButton
                        v-if="msg.savedItineraryId"
                        variant="brand"
                        size="sm"
                        class="h-8 gap-1.5 text-xs font-semibold"
                        @click="selectTrip(msg.savedItineraryId)"
                      >
                        <CheckCircle2 class="size-3.5" />
                        {{ $t('planner.openPlan') }}
                        <ArrowUpRight class="size-3.5" />
                      </UiButton>

                      <UiButton
                        v-else
                        variant="brand"
                        size="sm"
                        class="h-8 gap-1.5 text-xs font-semibold"
                        :disabled="msg.isSaving"
                        @click="saveMessagePlan(msg)"
                      >
                        <Loader2 v-if="msg.isSaving" class="size-3.5 animate-spin" />
                        <Save v-else class="size-3.5" />
                        {{ msg.isSaving ? $t('common.saving') : $t('aiPlanner.saveThisPlan') }}
                      </UiButton>
                    </div>
                    </template>
                  </template>
                </div>
              </div>
            </template>

            <!-- AI Typing / Generating Bubble -->
            <div v-if="isGenerating" class="flex items-start gap-3">
              <span class="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-xl bg-brand-lime text-brand-lime-foreground">
                <Loader2 class="size-4 animate-spin" />
              </span>
              <div class="space-y-2.5 rounded-2xl border border-border/70 bg-card px-4 py-3">
                <p class="text-xs font-semibold text-foreground">
                  {{ $t('aiPlanner.generatingTitle') }}
                </p>
                <div class="flex items-center gap-1.5">
                  <span class="size-2 animate-bounce rounded-full bg-brand-lime [animation-delay:-0.3s]" />
                  <span class="size-2 animate-bounce rounded-full bg-brand-lime [animation-delay:-0.15s]" />
                  <span class="size-2 animate-bounce rounded-full bg-brand-lime" />
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- Bottom Docked Chat Input Bar -->
        <div class="shrink-0 border-t border-border/60 bg-background/95 px-3 py-2.5 pb-[max(0.625rem,env(safe-area-inset-bottom))] backdrop-blur-xs sm:px-6 sm:py-4">
          <form
            class="mx-auto flex max-w-3xl items-end gap-2 rounded-3xl border border-border bg-card p-1.5 pl-3.5 shadow-xs transition-colors focus-within:border-brand-lime sm:p-2 sm:pl-4"
            @submit.prevent="sendPrompt()"
          >
            <textarea
              v-model="promptInput"
              rows="1"
              :disabled="isGenerating || !canCreateItineraries"
              placeholder="Ask AI to plan a trip... e.g. 3 days in Siem Reap ($150)"
              class="max-h-28 min-h-[36px] flex-1 resize-none bg-transparent py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none disabled:opacity-50"
              @keydown="handlePromptKeydown"
            />
            <UiButton
              type="submit"
              variant="brand"
              size="sm"
              class="size-9 shrink-0 rounded-full p-0"
              :disabled="!promptInput.trim() || isGenerating || !canCreateItineraries"
              aria-label="Send prompt"
            >
              <Loader2 v-if="isGenerating" class="size-4 animate-spin" />
              <ArrowUp v-else class="size-4" />
            </UiButton>
          </form>
        </div>
        </template>
      </section>
    </div>

    <!-- Mobile My Trips Drawer -->
    <UiSheet v-model:open="mobileTripsOpen">
      <UiSheetContent side="left" class="w-full max-w-xs p-0">
        <UiSheetHeader class="border-b border-border/70 px-4 py-4">
          <UiSheetTitle class="pr-8">{{ $t('profile.myTrips') }}</UiSheetTitle>
          <div class="mt-1 flex items-center justify-between gap-2">
            <UiSheetDescription>
              {{ paginationMeta?.total ?? itineraries.length }} saved trips
            </UiSheetDescription>
            <NuxtLink
              to="/itineraries"
              class="inline-flex items-center gap-1 rounded-full border border-brand-lime/50 bg-brand-lime/10 px-2.5 py-0.5 text-[11px] font-semibold text-foreground transition-colors hover:bg-brand-lime/20"
              @click="mobileTripsOpen = false"
            >
              <span>{{ $t('itineraries.allPlans') }}</span>
              <ArrowUpRight class="size-3" />
            </NuxtLink>
          </div>
        </UiSheetHeader>

        <div class="space-y-2.5 border-b border-border/60 p-3">
          <div class="flex items-center gap-1.5">
            <UiButton
              variant="brand"
              size="sm"
              class="h-8 flex-1 gap-1.5 text-xs font-semibold"
              @click="startNewChat(); mobileTripsOpen = false"
            >
              <MessageSquarePlus class="size-3.5" />
              New AI Chat
            </UiButton>
            <UiButton
              v-if="canCreateItineraries"
              variant="outline"
              size="sm"
              class="h-8 px-2.5 text-xs"
              @click="openCreateForm(); mobileTripsOpen = false"
            >
              <Plus class="size-3.5" />
            </UiButton>
          </div>
          <div class="relative">
            <Search class="pointer-events-none absolute top-2.5 left-3 size-3.5 text-muted-foreground" />
            <UiInput
              v-model="searchQuery"
              :placeholder="$t('planner.searchPlaceholder')"
              class="h-8 rounded-lg pl-8 text-xs"
            />
          </div>
        </div>

        <div class="flex-1 space-y-1.5 overflow-y-auto p-3">
          <button
            v-for="trip in itineraries"
            :key="trip.id"
            type="button"
            class="block w-full rounded-xl border p-3 text-left transition-colors"
            :class="
              selectedTripId === trip.id
                ? 'border-brand-lime bg-brand-lime/15'
                : 'border-border/60 bg-card hover:border-brand-lime'
            "
            @click="selectTrip(trip.id)"
          >
            <p class="truncate text-xs font-semibold text-foreground">
              {{ trip.title }}
            </p>
            <p class="mt-1 text-[11px] text-muted-foreground">
              {{ trip.total_days }}d · {{ formatMoney(trip.budget) }}
            </p>
          </button>
          <p v-if="!isLoadingTrips && itineraries.length === 0" class="py-8 text-center text-xs text-muted-foreground">
            {{ $t('planner.emptyTitle') }}
          </p>
        </div>
      </UiSheetContent>
    </UiSheet>

    <!-- Manual Create / Edit Trip Sheet -->
    <PlannerItineraryFormSheet
      v-if="canCreateItineraries || canEditItineraries || isPrivilegedRole"
      v-model:open="formSheetOpen"
      :editing-itinerary="editingItinerary"
      :attraction-options="attractionOptions"
      :default-user-id="authUser?.id ?? 1"
      :is-submitting="isSavingManual"
      :error-message="formError"
      @submit-create="handleCreateManual"
      @submit-update="handleUpdateManual"
    />

    <!-- Delete Confirmation Modal -->
    <UiAlertDialog
      v-if="canDeleteItineraries || isPrivilegedRole"
      v-model:open="deleteDialogOpen"
    >
      <UiAlertDialogContent>
        <UiAlertDialogHeader>
          <UiAlertDialogTitle>{{ $t('planner.deleteTitle') }}</UiAlertDialogTitle>
          <UiAlertDialogDescription>
            This will permanently delete
            <span class="font-semibold text-foreground">
              {{ deletingTarget?.title }}
            </span>
            and all of its scheduled stops. This action cannot be undone.
          </UiAlertDialogDescription>
        </UiAlertDialogHeader>
        <UiAlertDialogFooter>
          <UiAlertDialogCancel :disabled="isDeleting">
            {{ $t('common.cancel') }}
          </UiAlertDialogCancel>
          <UiButton
            variant="default"
            class="bg-destructive text-white hover:bg-destructive/90"
            :disabled="isDeleting"
            @click="handleConfirmDelete"
          >
            <Loader2 v-if="isDeleting" class="size-4 animate-spin" />
            {{ isDeleting ? $t('common.deleting') : $t('common.delete') }}
          </UiButton>
        </UiAlertDialogFooter>
      </UiAlertDialogContent>
    </UiAlertDialog>
  </div>
</template>
