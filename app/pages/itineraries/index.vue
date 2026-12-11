<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import {
  AlertCircle,
  ArrowUpRight,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Loader2,
  Lock,
  MapPin,
  Pencil,
  RefreshCw,
  Search,
  Sparkles,
  Trash2,
  Wallet,
  X,
} from '@lucide/vue'
import { DEFAULT_ATTRACTION_IMAGE } from '@/composables/useAttractionsApi'
import { groupItineraryDays } from '@/composables/useItinerariesApi'
import { isForbiddenError } from '@/composables/usePermissions'
import type { ApiPaginationMeta } from '@/types/attraction-api'
import type {
  ApiItinerary,
  ApiItineraryItem,
  UpdateItineraryPayload,
} from '@/types/itinerary-api'

useHead({
  title: 'Planner — RokMerl',
})

const { t } = useI18n()
const { currentUser } = useTourismStore()
const { fetchItineraries, updateItinerary, deleteItinerary } = useItinerariesApi()
const { fetchAttractions } = useAttractionsApi()
const {
  canViewItineraries,
  canViewOrPublic,
  canEditRecord,
  canDeleteRecord,
} = usePermissions()

const itineraries = ref<ApiItinerary[]>([])
const paginationMeta = ref<ApiPaginationMeta | null>(null)
const currentPage = ref(1)
const searchQuery = ref('')
const isLoading = ref(true)
const errorMessage = ref('')
const actionBanner = ref('')

// Edit Sheet state
const editSheetOpen = ref(false)
const editingItinerary = ref<ApiItinerary | null>(null)
const isSavingEdit = ref(false)
const editFormError = ref('')
const attractionOptions = ref<{ label: string; value: string }[]>([])
const hasLoadedAttractions = ref(false)

async function loadAttractionOptions() {
  if (hasLoadedAttractions.value && attractionOptions.value.length > 0) return
  try {
    const first = await fetchAttractions(1)
    const allRaw = [...(first.raw ?? [])]
    const lastPage = Math.min(first.meta?.last_page ?? 1, 5)
    if (lastPage > 1) {
      const rest = await Promise.all(
        Array.from({ length: lastPage - 1 }, (_, i) => fetchAttractions(i + 2)),
      )
      for (const pageRes of rest) {
        allRaw.push(...(pageRes.raw ?? []))
      }
    }
    attractionOptions.value = allRaw.map((a) => ({
      value: String(a.id),
      label: a.province?.name ? `${a.name} (${a.province.name})` : a.name,
    }))
    hasLoadedAttractions.value = true
  } catch {
    // Keep existing options on transient error
  }
}

// Delete Confirmation state
const deleteDialogOpen = ref(false)
const deletingTarget = ref<ApiItinerary | null>(null)
const isDeleting = ref(false)

let searchTimer: ReturnType<typeof setTimeout> | null = null

const canBrowse = computed(
  () => canViewItineraries.value || canViewOrPublic('view itineraries' as any),
)

const defaultUserId = computed(() => {
  const num = Number(currentUser.value?.id ?? 0)
  return Number.isFinite(num) && num > 0 ? num : 1
})

const totalCount = computed(
  () => paginationMeta.value?.total ?? itineraries.value.length,
)

const formattedCount = computed(() =>
  totalCount.value < 10 ? `0${totalCount.value}` : String(totalCount.value),
)

const pageNumbers = computed(() => {
  const last = paginationMeta.value?.last_page ?? 1
  return Array.from({ length: last }, (_, idx) => idx + 1)
})

function showBanner(msg: string) {
  actionBanner.value = msg
  setTimeout(() => {
    if (actionBanner.value === msg) actionBanner.value = ''
  }, 3500)
}

function flattenItems(itinerary: ApiItinerary): ApiItineraryItem[] {
  return groupItineraryDays(itinerary).flatMap((g) => g.items)
}

function getCoverImage(itinerary: ApiItinerary): string {
  const items = flattenItems(itinerary)
  for (const item of items) {
    const img =
      item.attraction?.image_url?.trim() ||
      item.attraction?.image_urls?.[0]?.trim()
    if (img) return img
  }
  return DEFAULT_ATTRACTION_IMAGE
}

function getCategoryTag(itinerary: ApiItinerary): string {
  const items = flattenItems(itinerary)
  const cat = items.find((i) => i.attraction?.category?.name)?.attraction?.category?.name
  if (cat) return cat
  const days = Math.max(1, Number(itinerary.total_days) || 1)
  return `${days} ${days === 1 ? 'DAY' : 'DAYS'}`
}

function getPrimaryProvince(itinerary: ApiItinerary): string | null {
  const items = flattenItems(itinerary)
  return (
    items.find((i) => i.attraction?.province?.name)?.attraction?.province?.name ??
    null
  )
}

function getStopsCount(itinerary: ApiItinerary): number {
  if (typeof itinerary.items_count === 'number') return itinerary.items_count
  return flattenItems(itinerary).length
}

function getTravelerName(itinerary: ApiItinerary): string {
  return (
    itinerary.traveler?.name ||
    itinerary.user?.name ||
    currentUser.value?.name ||
    'Traveler'
  )
}

function getTravelerAvatar(itinerary: ApiItinerary): string {
  return (
    itinerary.traveler?.avatar_url ||
    itinerary.user?.avatar_url ||
    '/icons/profile.png'
  )
}

function formatBudget(budget: number | string | null | undefined): string {
  const num = Number(budget ?? 0)
  if (!Number.isFinite(num) || num <= 0) return '$0'
  return `$${Math.round(num)}`
}

async function loadItineraries(page = currentPage.value) {
  isLoading.value = true
  errorMessage.value = ''
  try {
    const result = await fetchItineraries({
      page,
      search: searchQuery.value,
      user_id: currentUser.value?.id || undefined,
      per_page: 12,
    })
    itineraries.value = Array.isArray(result?.items) ? result.items : []
    paginationMeta.value = result?.meta ?? null
    currentPage.value = result?.meta?.current_page ?? page
  } catch (err) {
    const fetchErr = err as { statusCode?: number; status?: number; data?: { message?: string }; message?: string }
    const status = fetchErr?.statusCode ?? fetchErr?.status
    if (status === 401) {
      errorMessage.value = t('itineraries.signInRequired')
    } else {
      errorMessage.value =
        fetchErr?.data?.message ||
        fetchErr?.message ||
        'Unable to load itineraries from the server.'
    }
  } finally {
    isLoading.value = false
  }
}

function openEditSheet(item: ApiItinerary) {
  if (!canEditRecord('itineraries', item)) return
  editingItinerary.value = item
  editFormError.value = ''
  editSheetOpen.value = true
}

function openDeleteDialog(item: ApiItinerary) {
  if (!canDeleteRecord('itineraries', item)) return
  deletingTarget.value = item
  deleteDialogOpen.value = true
}

async function handleSaveEdit(payload: UpdateItineraryPayload) {
  if (!editingItinerary.value || isSavingEdit.value) return
  isSavingEdit.value = true
  editFormError.value = ''
  try {
    await updateItinerary(editingItinerary.value.id, payload)
    editSheetOpen.value = false
    showBanner(`Updated "${payload.title || editingItinerary.value.title}" successfully.`)
    await loadItineraries(currentPage.value)
  } catch (err) {
    if (isForbiddenError(err)) {
      editFormError.value = "You don't have permission to edit this itinerary."
    } else {
      const fetchErr = err as { data?: { message?: string }; message?: string }
      editFormError.value =
        fetchErr?.data?.message || fetchErr?.message || 'Failed to update itinerary.'
    }
  } finally {
    isSavingEdit.value = false
  }
}

async function handleConfirmDelete() {
  if (!deletingTarget.value || isDeleting.value) return
  isDeleting.value = true
  try {
    const deletedTitle = deletingTarget.value.title
    await deleteItinerary(deletingTarget.value.id)
    deleteDialogOpen.value = false
    deletingTarget.value = null
    showBanner(`Deleted "${deletedTitle}" successfully.`)
    await loadItineraries(currentPage.value)
  } catch (err) {
    deleteDialogOpen.value = false
    const fetchErr = err as { data?: { message?: string }; message?: string }
    errorMessage.value =
      fetchErr?.data?.message || fetchErr?.message || 'Failed to delete itinerary.'
  } finally {
    isDeleting.value = false
  }
}

function goToPage(page: number) {
  const last = paginationMeta.value?.last_page ?? 1
  if (page < 1 || page > last || page === currentPage.value) return
  currentPage.value = page
  loadItineraries(page)
  if (import.meta.client) {
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }
}

watch(searchQuery, () => {
  if (searchTimer) clearTimeout(searchTimer)
  searchTimer = setTimeout(() => {
    currentPage.value = 1
    loadItineraries(1)
  }, 350)
})

onMounted(() => {
  loadItineraries(1)
})

onUnmounted(() => {
  if (searchTimer) clearTimeout(searchTimer)
})
</script>

<template>
  <div class="min-h-screen bg-background text-foreground">
    <LayoutAppNavbar variant="solid" />

    <CommonPageHeroBanner
      :title="$t('itineraries.heroTitle')"
      :accent-word="$t('itineraries.heroAccent')"
      :subtitle="$t('itineraries.heroSubtitle')"
    />

    <main class="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <!-- Action Banner -->
      <div
        v-if="actionBanner"
        class="mb-5 flex items-center gap-2 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-xs font-semibold text-emerald-700 dark:text-emerald-300"
      >
        <CheckCircle2 class="size-4 shrink-0" />
        <span>{{ actionBanner }}</span>
      </div>

      <!-- No Permission -->
      <div
        v-if="!canBrowse"
        class="flex flex-col items-center justify-center rounded-3xl border border-border bg-muted/30 px-6 py-16 text-center"
      >
        <Lock class="size-8 text-muted-foreground" />
        <p class="mt-3 text-base font-semibold text-foreground">
          {{ $t('nav.noPermission') }}
        </p>
      </div>

      <template v-else>
        <!-- Atlas Header Bar -->
        <div class="mb-7 space-y-4">
          <div class="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <p class="text-[11px] font-bold tracking-[0.16em] text-brand-forest uppercase dark:text-brand-lime">
                {{ $t('itineraries.eyebrow') }}
              </p>
              <div class="mt-1 flex items-baseline gap-2.5">
                <span class="text-3xl font-black tracking-tight text-foreground sm:text-4xl">
                  {{ formattedCount }}
                </span>
                <span class="text-base font-bold text-foreground sm:text-lg">
                  {{ $t('itineraries.countLabel') }}
                </span>
              </div>
              <p class="mt-1 text-sm text-muted-foreground">
                {{ $t('itineraries.listSubheading') }}
              </p>
            </div>

            <div class="flex flex-col items-start gap-2.5 sm:flex-row sm:items-center">
              <!-- Search Input -->
              <div class="relative w-full sm:w-64">
                <Search class="pointer-events-none absolute top-1/2 left-3.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
                <UiInput
                  v-model="searchQuery"
                  :placeholder="$t('itineraries.searchPlaceholder')"
                  class="h-9 rounded-full bg-card pr-8 pl-9 text-xs"
                />
                <button
                  v-if="searchQuery"
                  type="button"
                  class="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-full p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground"
                  aria-label="Clear search"
                  @click="searchQuery = ''"
                >
                  <X class="size-3.5" />
                </button>
              </div>

              <!-- AI Planner Shortcut -->
              <NuxtLink
                to="/planner"
                class="inline-flex shrink-0 items-center gap-2 rounded-full bg-brand-lime py-1 pr-1 pl-3.5 text-xs font-bold text-brand-lime-foreground shadow-xs transition-colors hover:bg-brand-lime-hover"
              >
                <Sparkles class="size-3.5" />
                <span>{{ $t('nav.planner') }}</span>
                <span class="flex size-6 items-center justify-center rounded-full bg-[#101d05] text-brand-lime">
                  <ArrowUpRight class="size-3.5" />
                </span>
              </NuxtLink>
            </div>
          </div>

          <div class="flex items-center justify-between border-t border-border/60 pt-3 text-xs text-muted-foreground">
            <span>{{ $t('itineraries.budgetEstimateNote') }}</span>
            <span v-if="paginationMeta && paginationMeta.last_page > 1">
              Page {{ currentPage }} / {{ paginationMeta.last_page }}
            </span>
          </div>
        </div>

        <!-- Error State -->
        <div
          v-if="errorMessage"
          class="flex flex-col items-center justify-center rounded-3xl border border-destructive/30 bg-destructive/10 px-6 py-14 text-center"
        >
          <AlertCircle class="size-8 text-destructive" />
          <p class="mt-3 text-sm font-semibold text-destructive">
            {{ errorMessage }}
          </p>
          <div class="mt-4 flex flex-wrap items-center justify-center gap-2">
            <UiButton variant="brand" size="sm" @click="loadItineraries(currentPage)">
              <RefreshCw class="size-3.5" />
              {{ $t('common.tryAgain') }}
            </UiButton>
            <NuxtLink v-if="!currentUser" to="/auth/login">
              <UiButton variant="outline" size="sm">
                {{ $t('nav.login') }}
              </UiButton>
            </NuxtLink>
          </div>
        </div>

        <!-- Loading Skeleton (2-Col Mobile, 4-Col Desktop Photo Cards) -->
        <div
          v-else-if="isLoading"
          class="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4"
        >
          <UiSkeleton
            v-for="n in 4"
            :key="n"
            class="h-[245px] w-full rounded-2xl sm:h-[340px] sm:rounded-3xl"
          />
        </div>

        <!-- Itinerary Photo Cards Grid (2-Col Mobile, 4-Col Desktop) -->
        <div
          v-else-if="itineraries.length > 0"
          class="animate-stagger grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4"
        >
          <NuxtLink
            v-for="item in itineraries"
            :key="item.id"
            :to="`/itineraries/${item.id}`"
            class="group relative flex h-[245px] flex-col justify-between overflow-hidden rounded-2xl bg-neutral-900 p-3 text-left shadow-sm transition-all duration-300 hover:-translate-y-1 hover:shadow-xl sm:h-[340px] sm:rounded-3xl sm:p-5"
          >
            <!-- Full-Bleed Cover Photo -->
            <img
              :src="getCoverImage(item)"
              :alt="item.title"
              loading="lazy"
              class="absolute inset-0 size-full object-cover transition-transform duration-500 group-hover:scale-105"
            />
            <div
              class="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/90 via-black/45 to-black/20"
            />

            <!-- Top Row: Category Pill + Edit & Delete Action Circles -->
            <div class="relative z-10 flex items-center justify-between gap-1.5 sm:gap-2">
              <span class="max-w-[55%] truncate rounded-full bg-white/95 px-2 py-0.5 text-[9px] font-extrabold tracking-wider text-neutral-900 uppercase shadow-xs sm:max-w-[60%] sm:px-3 sm:py-1 sm:text-[10px]">
                {{ getCategoryTag(item) }}
              </span>

              <div class="flex shrink-0 items-center gap-1 sm:gap-1.5">
                <button
                  v-if="canEditRecord('itineraries', item)"
                  type="button"
                  class="flex size-7 items-center justify-center rounded-full bg-white/95 text-neutral-900 shadow-xs transition-all hover:scale-105 hover:bg-brand-lime hover:text-brand-lime-foreground sm:size-8"
                  :title="$t('common.edit')"
                  :aria-label="$t('common.edit')"
                  @click.prevent.stop="openEditSheet(item)"
                >
                  <Pencil class="size-3 sm:size-3.5" />
                </button>
                <button
                  v-if="canDeleteRecord('itineraries', item)"
                  type="button"
                  class="flex size-7 items-center justify-center rounded-full bg-white/95 text-destructive shadow-xs transition-all hover:scale-105 hover:bg-destructive hover:text-white sm:size-8"
                  :title="$t('common.delete')"
                  :aria-label="$t('common.delete')"
                  @click.prevent.stop="openDeleteDialog(item)"
                >
                  <Trash2 class="size-3 sm:size-3.5" />
                </button>
              </div>
            </div>

            <!-- Bottom Content: Meta Pills + Title + Creator & Lime Arrow -->
            <div class="relative z-10 space-y-2 sm:space-y-3">
              <!-- Floating Metadata Pills -->
              <div class="flex flex-wrap items-center gap-1 sm:gap-1.5">
                <span
                  v-if="getPrimaryProvince(item)"
                  class="hidden items-center gap-1 rounded-full bg-black/55 px-2.5 py-1 text-[11px] font-semibold text-white backdrop-blur-md sm:inline-flex"
                >
                  <MapPin class="size-3 text-brand-lime" />
                  <span class="max-w-[110px] truncate">{{ getPrimaryProvince(item) }}</span>
                </span>
                <span class="inline-flex items-center gap-1 rounded-full bg-black/55 px-2 py-0.5 text-[10px] font-semibold text-white backdrop-blur-md sm:px-2.5 sm:py-1 sm:text-[11px]">
                  <Clock class="size-2.5 text-brand-lime sm:size-3" />
                  {{ item.total_days }}d
                </span>
                <span class="inline-flex items-center gap-1 rounded-full bg-black/55 px-2 py-0.5 text-[10px] font-semibold text-white backdrop-blur-md sm:px-2.5 sm:py-1 sm:text-[11px]">
                  <Wallet class="size-2.5 text-brand-lime sm:size-3" />
                  {{ formatBudget(item.budget) }}
                </span>
              </div>

              <!-- Title -->
              <h2 class="line-clamp-2 text-sm leading-snug font-bold tracking-tight text-white sm:text-xl">
                {{ item.title }}
              </h2>

              <!-- Footer Row: Traveler Avatar + Stops + Lime Arrow -->
              <div class="flex items-center justify-between gap-1.5 pt-0.5 sm:gap-2 sm:pt-1">
                <div class="flex min-w-0 items-center gap-1.5 sm:gap-2">
                  <UiAvatar class="size-6 shrink-0 border border-white/40 sm:size-7">
                    <UiAvatarImage
                      :src="getTravelerAvatar(item)"
                      :alt="getTravelerName(item)"
                    />
                    <UiAvatarFallback class="bg-white/20 text-[9px] font-bold text-white sm:text-[10px]">
                      {{ getTravelerName(item).slice(0, 2).toUpperCase() }}
                    </UiAvatarFallback>
                  </UiAvatar>
                  <div class="min-w-0">
                    <p class="truncate text-[10px] text-white/85 sm:text-xs">
                      <span class="hidden text-white/60 sm:inline">by </span>
                      <span class="font-semibold text-white">{{ getTravelerName(item) }}</span>
                    </p>
                    <p class="text-[9px] font-medium text-brand-lime sm:text-[10px]">
                      {{ getStopsCount(item) }} {{ getStopsCount(item) === 1 ? 'stop' : 'stops' }}
                    </p>
                  </div>
                </div>

                <span class="flex size-8 shrink-0 items-center justify-center rounded-full bg-brand-lime text-brand-lime-foreground shadow-md transition-transform duration-200 group-hover:scale-110 sm:size-10">
                  <ArrowUpRight class="size-3.5 sm:size-4.5" />
                </span>
              </div>
            </div>
          </NuxtLink>
        </div>

        <!-- Empty State -->
        <div
          v-else
          class="flex flex-col items-center justify-center rounded-3xl border border-dashed border-border bg-muted/20 px-6 py-16 text-center"
        >
          <Sparkles class="size-9 text-muted-foreground/70" />
          <p class="mt-3 text-base font-semibold text-foreground">
            {{ $t('itineraries.emptyTitle') }}
          </p>
          <p class="mt-1 max-w-sm text-xs text-muted-foreground">
            {{ $t('itineraries.emptySubtitle') }}
          </p>
          <div class="mt-5 flex flex-wrap items-center justify-center gap-2">
            <UiButton
              v-if="searchQuery"
              variant="outline"
              size="sm"
              @click="searchQuery = ''"
            >
              {{ $t('common.reset') }}
            </UiButton>
            <NuxtLink to="/planner">
              <UiButton variant="brand" size="sm">
                <Sparkles class="size-3.5" />
                {{ $t('itineraries.createWithAi') }}
              </UiButton>
            </NuxtLink>
          </div>
        </div>

        <!-- Pagination -->
        <div
          v-if="paginationMeta && paginationMeta.last_page > 1"
          class="mt-8 flex items-center justify-center gap-1.5"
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
      </template>
    </main>

    <!-- Edit Itinerary Sheet -->
    <PlannerItineraryFormSheet
      v-model:open="editSheetOpen"
      :editing-itinerary="editingItinerary"
      :attraction-options="attractionOptions"
      :load-attraction-options="loadAttractionOptions"
      :default-user-id="defaultUserId"
      :is-submitting="isSavingEdit"
      :error-message="editFormError"
      @submit-update="handleSaveEdit"
    />

    <!-- Delete Itinerary Confirmation -->
    <UiAlertDialog v-model:open="deleteDialogOpen">
      <UiAlertDialogContent>
        <UiAlertDialogHeader>
          <UiAlertDialogTitle>Delete itinerary?</UiAlertDialogTitle>
          <UiAlertDialogDescription>
            Are you sure you want to delete
            <span class="font-semibold text-foreground">"{{ deletingTarget?.title }}"</span>?
            This action cannot be undone.
          </UiAlertDialogDescription>
        </UiAlertDialogHeader>
        <UiAlertDialogFooter>
          <UiAlertDialogCancel :disabled="isDeleting">
            {{ $t('common.cancel') }}
          </UiAlertDialogCancel>
          <UiButton
            variant="destructive"
            :disabled="isDeleting"
            @click="handleConfirmDelete"
          >
            <Loader2 v-if="isDeleting" class="size-4 animate-spin" />
            <Trash2 v-else class="size-4" />
            {{ $t('common.delete') }}
          </UiButton>
        </UiAlertDialogFooter>
      </UiAlertDialogContent>
    </UiAlertDialog>

    <LayoutAppFooter />
  </div>
</template>
