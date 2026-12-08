<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import {
  AlertCircle,
  ArrowRight,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  DollarSign,
  Loader2,
  Lock,
  LogIn,
  MapPin,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  User,
} from '@lucide/vue'
import { isForbiddenError } from '@/composables/usePermissions'
import type { ApiAttraction, ApiPaginationMeta } from '@/types/attraction-api'
import type {
  ApiItinerary,
  CreateItineraryPayload,
  UpdateItineraryPayload,
} from '@/types/itinerary-api'

useHead({
  title: 'Trip Planner — RokMerl',
})

const router = useRouter()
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
} = useItinerariesApi()

// Attractions for optional initial stops in create/edit sheet
const apiAttractions = ref<ApiAttraction[]>([])

// Itineraries list state
const itineraries = ref<ApiItinerary[]>([])
const paginationMeta = ref<ApiPaginationMeta | null>(null)
const currentPage = ref(1)
const searchQuery = ref('')
const isLoading = ref(true)
const errorMessage = ref('')
const actionBanner = ref('')
const permissionNotice = ref('')

function showPermissionNotice(msg: string) {
  permissionNotice.value = msg
  setTimeout(() => {
    if (permissionNotice.value === msg) permissionNotice.value = ''
  }, 4500)
}

// Create / Edit Itinerary sheet state
const formSheetOpen = ref(false)
const editingItinerary = ref<ApiItinerary | null>(null)
const isSaving = ref(false)
const formError = ref('')

// Delete dialog state
const deleteDialogOpen = ref(false)
const deletingTarget = ref<ApiItinerary | null>(null)
const isDeleting = ref(false)

const attractionOptions = computed(() =>
  apiAttractions.value.map((a) => ({
    value: String(a.id),
    label: a.province?.name ? `${a.name} (${a.province.name})` : a.name,
  })),
)

const pageNumbers = computed(() => {
  const last = paginationMeta.value?.last_page ?? 1
  return Array.from({ length: last }, (_, idx) => idx + 1)
})

let searchTimer: ReturnType<typeof setTimeout> | null = null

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

function getStopsCount(item: ApiItinerary): number | null {
  if (typeof item.items_count === 'number') return item.items_count
  if (Array.isArray(item.items)) return item.items.length
  return null
}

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
    isLoading.value = false
    return
  }

  isLoading.value = true
  errorMessage.value = ''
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
    errorMessage.value =
      fetchErr?.data?.message ||
      fetchErr?.message ||
      'Unable to load itineraries from the server.'
  } finally {
    isLoading.value = false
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
  if (import.meta.client) {
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }
}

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

async function handleCreate(payload: CreateItineraryPayload) {
  if (!canCreateItineraries.value || isSaving.value) return
  isSaving.value = true
  formError.value = ''
  try {
    const created = await createItinerary(payload)
    formSheetOpen.value = false
    if (created?.id && canPreviewItineraries.value) {
      await router.push(`/planner/${created.id}`)
      return
    }
    showBanner(`Created "${payload.title}" successfully.`)
    await loadItineraries(1)
  } catch (err) {
    const fetchErr = err as { data?: { message?: string }; message?: string }
    formError.value =
      fetchErr?.data?.message ||
      fetchErr?.message ||
      'Failed to create itinerary.'
  } finally {
    isSaving.value = false
  }
}

async function handleUpdate(payload: UpdateItineraryPayload) {
  if (!editingItinerary.value || isSaving.value) {
    return
  }
  if (!canEditRecord('itineraries', editingItinerary.value)) {
    formError.value = "You don't have permission to edit this record."
    return
  }
  isSaving.value = true
  formError.value = ''
  try {
    await updateItinerary(editingItinerary.value.id, payload)
    formSheetOpen.value = false
    showBanner(`Updated "${payload.title || editingItinerary.value.title}" successfully.`)
    await loadItineraries(currentPage.value)
  } catch (err) {
    if (isForbiddenError(err)) {
      const msg = "You don't have permission to edit this itinerary."
      formError.value = msg
      showPermissionNotice(msg)
    } else {
      const fetchErr = err as { data?: { message?: string }; message?: string }
      formError.value =
        fetchErr?.data?.message ||
        fetchErr?.message ||
        'Failed to update itinerary.'
    }
  } finally {
    isSaving.value = false
  }
}

async function handleConfirmDelete() {
  if (!deletingTarget.value || isDeleting.value) {
    return
  }
  if (!canDeleteRecord('itineraries', deletingTarget.value)) {
    deleteDialogOpen.value = false
    showPermissionNotice("You don't have permission to delete this record.")
    return
  }
  isDeleting.value = true
  try {
    const targetName = deletingTarget.value.title
    await deleteItinerary(deletingTarget.value.id)
    deleteDialogOpen.value = false
    deletingTarget.value = null
    showBanner(`Deleted "${targetName}" successfully.`)
    await loadItineraries(currentPage.value)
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

onMounted(() => {
  Promise.allSettled([loadAttractionsCatalog(), loadItineraries(1)])
})

onUnmounted(() => {
  if (searchTimer) clearTimeout(searchTimer)
})
</script>

<template>
  <div class="min-h-screen bg-background text-foreground">
    <LayoutAppNavbar variant="solid" />

    <CommonPageHeroBanner
      :title="$t('planner.heroTitle')"
      :accent-word="$t('planner.heroAccent')"
      :subtitle="$t('planner.heroSubtitle')"
    />

    <main class="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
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

      <!-- Unauthenticated State -->
      <div
        v-if="!isAuthenticated"
        class="flex flex-col items-center justify-center rounded-2xl border border-border bg-muted/30 px-6 py-16 text-center"
      >
        <LogIn class="size-8 text-muted-foreground" />
        <h2 class="mt-3 text-lg font-bold">{{ $t('planner.signInTitle') }}</h2>
        <p class="mt-1 max-w-sm text-sm text-muted-foreground">
          {{ $t('planner.signInSubtitle') }}
        </p>
        <NuxtLink to="/auth/login" class="mt-5">
          <UiButton variant="brand" size="sm" class="px-6 font-semibold">
            {{ $t('nav.login') }}
          </UiButton>
        </NuxtLink>
      </div>

      <!-- No View Permission State -->
      <div
        v-else-if="!canViewItineraries"
        class="flex flex-col items-center justify-center rounded-2xl border border-border bg-muted/30 px-6 py-16 text-center"
      >
        <Lock class="size-8 text-muted-foreground" />
        <p class="mt-3 text-base font-semibold text-foreground">
          You don't have permission to view itineraries
        </p>
        <p class="mt-1 max-w-sm text-sm text-muted-foreground">
          Your account role does not currently have the
          <code class="rounded bg-muted px-1.5 py-0.5 text-xs">view itineraries</code>
          permission.
        </p>
      </div>

      <template v-else>
        <!-- Simple Search & Filter Row -->
        <div class="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div class="relative w-full sm:max-w-sm">
            <Search class="pointer-events-none absolute top-3 left-3.5 size-4 text-muted-foreground" />
            <UiInput
              v-model="searchQuery"
              :placeholder="$t('planner.searchPlaceholder')"
              class="pl-10"
            />
          </div>

          <div class="flex flex-wrap items-center gap-2.5">
            <p class="text-xs text-muted-foreground">
              {{ paginationMeta?.total ?? itineraries.length }}
              {{ (paginationMeta?.total ?? itineraries.length) === 1 ? 'trip' : 'trips' }}
            </p>

            <UiButton
              v-if="canCreateItineraries"
              variant="brand"
              size="sm"
              class="px-4 font-semibold"
              @click="openCreateForm"
            >
              <Plus class="size-4" />
              {{ $t('planner.newTrip') }}
            </UiButton>
          </div>
        </div>

        <!-- Error State -->
        <div
          v-if="errorMessage"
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
            @click="loadItineraries(currentPage)"
          >
            <RefreshCw class="size-3.5" />
            {{ $t('common.tryAgain') }}
          </UiButton>
        </div>

        <!-- Loading Skeleton -->
        <div
          v-else-if="isLoading"
          class="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3"
        >
          <UiCard v-for="n in 6" :key="n" class="justify-between">
            <UiCardHeader class="space-y-3 pb-3">
              <div class="flex items-center gap-1.5">
                <UiSkeleton class="h-5 w-16 rounded-full" />
                <UiSkeleton class="h-5 w-20 rounded-full" />
                <UiSkeleton class="h-5 w-16 rounded-full" />
              </div>
              <UiSkeleton class="h-5 w-3/4 rounded-lg" />
              <UiSkeleton class="h-3.5 w-1/2 rounded-md" />
            </UiCardHeader>
            <UiCardFooter class="justify-between border-t border-border/60 pt-3">
              <UiSkeleton class="h-8 w-28 rounded-full" />
              <div class="flex items-center gap-1">
                <UiSkeleton class="size-8 rounded-full" />
                <UiSkeleton class="size-8 rounded-full" />
              </div>
            </UiCardFooter>
          </UiCard>
        </div>

        <!-- Clean 3-Column Itineraries Grid -->
        <div
          v-else-if="itineraries.length > 0"
          class="animate-stagger mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3"
        >
          <UiCard
            v-for="trip in itineraries"
            :key="trip.id"
            class="justify-between transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md"
          >
            <UiCardHeader class="pb-3">
              <div class="flex flex-wrap items-center gap-1.5">
                <UiBadge variant="brand" class="font-semibold">
                  <Calendar class="size-3" />
                  {{ trip.total_days }} {{ trip.total_days === 1 ? $t('planner.day') : $t('planner.days') }}
                </UiBadge>
                <UiBadge variant="secondary">
                  <DollarSign class="size-3" />
                  {{ formatBudget(trip.budget) }}
                </UiBadge>
                <UiBadge
                  v-if="getStopsCount(trip) !== null"
                  variant="outline"
                >
                  <MapPin class="size-3" />
                  {{ getStopsCount(trip) }}
                  {{ getStopsCount(trip) === 1 ? $t('planner.stop') : $t('planner.stops') }}
                </UiBadge>
              </div>

              <UiCardTitle class="mt-3 line-clamp-2 text-lg leading-snug">
                {{ trip.title }}
              </UiCardTitle>

              <UiCardDescription
                v-if="trip.traveler?.name || trip.user?.name"
                class="mt-1 flex items-center gap-1.5 text-xs"
              >
                <User class="size-3.5 shrink-0" />
                <span>{{ trip.traveler?.name || trip.user?.name }}</span>
              </UiCardDescription>
            </UiCardHeader>

            <UiCardFooter class="justify-between gap-2 border-t border-border/60 pt-3">
              <NuxtLink
                v-if="canPreviewItineraries"
                :to="`/planner/${trip.id}`"
              >
                <UiButton variant="outline" size="sm" class="h-8 px-3 text-xs font-semibold">
                  {{ $t('planner.openPlan') }}
                  <ArrowRight class="size-3.5" />
                </UiButton>
              </NuxtLink>
              <span v-else />

              <div
                v-if="canEditRecord('itineraries', trip) || canDeleteRecord('itineraries', trip)"
                class="flex items-center gap-1"
              >
                <UiButton
                  v-if="canEditRecord('itineraries', trip)"
                  variant="ghost"
                  size="sm"
                  class="size-8 p-0"
                  title="Edit trip"
                  @click="openEditForm(trip)"
                >
                  <Pencil class="size-3.5" />
                </UiButton>
                <UiButton
                  v-if="canDeleteRecord('itineraries', trip)"
                  variant="ghost"
                  size="sm"
                  class="size-8 p-0 text-destructive hover:bg-destructive/10 hover:text-destructive"
                  title="Delete trip"
                  @click="openDeleteDialog(trip)"
                >
                  <Trash2 class="size-3.5" />
                </UiButton>
              </div>
            </UiCardFooter>
          </UiCard>
        </div>

        <!-- Empty State -->
        <div
          v-else
          class="mt-8 flex flex-col items-center justify-center rounded-2xl border border-dashed border-border py-16 text-center"
        >
          <Calendar class="size-9 text-muted-foreground/70" />
          <p class="mt-3 text-base font-semibold">{{ $t('planner.emptyTitle') }}</p>
          <p class="mt-1 max-w-sm text-sm text-muted-foreground">
            {{ $t('planner.emptySubtitle') }}
          </p>
          <UiButton
            v-if="canCreateItineraries"
            variant="brand"
            size="sm"
            class="mt-5 font-semibold"
            @click="openCreateForm"
          >
            <Plus class="size-4" />
            {{ $t('planner.newTrip') }}
          </UiButton>
        </div>

        <!-- Pagination -->
        <nav
          v-if="!isLoading && !errorMessage && paginationMeta && paginationMeta.last_page > 1"
          aria-label="Itineraries pagination"
          class="mt-10 flex items-center justify-center gap-2"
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

      <!-- Create / Edit Itinerary Sheet -->
      <PlannerItineraryFormSheet
        v-if="canCreateItineraries || canEditItineraries || isPrivilegedRole"
        v-model:open="formSheetOpen"
        :editing-itinerary="editingItinerary"
        :attraction-options="attractionOptions"
        :default-user-id="authUser?.id ?? 1"
        :is-submitting="isSaving"
        :error-message="formError"
        @submit-create="handleCreate"
        @submit-update="handleUpdate"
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
    </main>

    <LayoutAppFooter />
  </div>
</template>
