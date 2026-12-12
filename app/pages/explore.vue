<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  LayoutGrid,
  Loader2,
  Lock,
  Map as MapIcon,
  Pencil,
  Plus,
  RefreshCw,
  SlidersHorizontal,
  Sparkles,
  Trash2,
} from '@lucide/vue'
import { isForbiddenError } from '@/composables/usePermissions'
import type {
  ApiAttraction,
  ApiPaginationMeta,
  AttractionMutationPayload,
} from '@/types/attraction-api'
import type { DestinationAttraction, VibeTag } from '@/types/tourism'

useHead({
  title: 'Explore Cambodia Attractions — RokMerl',
})

const route = useRoute()
const store = useTourismStore()
const {
  fetchAttractions,
  createAttraction,
  updateAttraction,
  deleteAttraction,
} = useAttractionsApi()
const { categories: apiCategories, fetchCategories } = useCategoriesApi()
const {
  provinces: apiProvinces,
  provincesTotal,
  hasMoreProvinces,
  isLoadingProvinces,
  isLoadingMoreProvinces,
  fetchProvinces,
  loadMoreProvinces,
  fetchAllProvinces,
} = useProvincesApi()
const provincesError = ref('')
const hasInitialFilterQuery = Boolean(
  String(route.query.q ?? '').trim() ||
    String(route.query.province ?? '').trim() ||
    String(route.query.category ?? '').trim() ||
    String(route.query.mode ?? '').trim() === 'all',
)
const browseMode = ref<'provinces' | 'attractions'>(
  hasInitialFilterQuery ? 'attractions' : 'provinces',
)
const hasLoadedAttractions = ref(false)
const {
  isPrivilegedRole,
  canEditRecord,
  canDeleteRecord,
  canViewAttractions,
  canPreviewAttractions,
  canCreateAttractions,
  canEditAttractions,
  canDeleteAttractions,
} = usePermissions()

const rawAttractions = ref<ApiAttraction[]>([])
const attractions = ref<DestinationAttraction[]>([])
const paginationMeta = ref<ApiPaginationMeta | null>(null)
const currentPage = ref(Number(route.query.page ?? 1) || 1)
const isLoading = ref(true)
const errorMessage = ref('')

// Mobile filters sheet
const mobileFiltersOpen = ref(false)

// Create / Edit / Delete state
const formSheetOpen = ref(false)
const editingAttraction = ref<ApiAttraction | null>(null)
const isSavingAttraction = ref(false)
const formError = ref('')
const actionBanner = ref('')
const permissionNotice = ref('')

function showPermissionNotice(msg: string) {
  permissionNotice.value = msg
  setTimeout(() => {
    if (permissionNotice.value === msg) permissionNotice.value = ''
  }, 4500)
}

const deletingTarget = ref<ApiAttraction | null>(null)
const deleteDialogOpen = ref(false)
const isDeletingAttraction = ref(false)

const searchQuery = ref(String(route.query.q ?? ''))
const selectedProvince = ref(String(route.query.province ?? ''))
const selectedCategory = ref<string>('')
const selectedTags = ref<VibeTag[]>([])
const budgetFilter = ref<'' | 'free' | 'under15' | 'under40'>('')
const minRating = ref<string>('')
const sortBy = ref<'' | 'popularity' | 'rating' | 'price'>('')
const viewMode = ref<'grid' | 'map'>('grid')
const selectedMapId = ref<string>('')

const provinceOptions = computed(() => {
  if (apiProvinces.value.length > 0) {
    return apiProvinces.value.map((p) => ({ label: p.name, value: p.name }))
  }
  const unique = Array.from(
    new Set(attractions.value.map((a) => a.province)),
  ).sort()
  return unique.map((p) => ({ label: p, value: p }))
})

const categoryList = computed(() => {
  if (apiCategories.value.length > 0) {
    return apiCategories.value.map((c) => c.name)
  }
  return Array.from(new Set(attractions.value.map((a) => a.category))).sort()
})

const formProvinceOptions = computed(() => {
  if (apiProvinces.value.length > 0) {
    return apiProvinces.value.map((p) => ({
      value: String(p.id),
      label: p.name,
    }))
  }
  const map = new Map<string, string>()
  for (const item of rawAttractions.value) {
    if (item.province?.id && item.province?.name) {
      map.set(String(item.province.id), item.province.name)
    }
  }
  return Array.from(map.entries()).map(([value, label]) => ({ value, label }))
})

const formCategoryOptions = computed(() => {
  if (apiCategories.value.length > 0) {
    return apiCategories.value.map((c) => ({
      value: String(c.id),
      label: c.name,
    }))
  }
  const map = new Map<string, string>()
  for (const item of rawAttractions.value) {
    if (item.category?.id && item.category?.name) {
      map.set(String(item.category.id), item.category.name)
    }
  }
  return Array.from(map.entries()).map(([value, label]) => ({ value, label }))
})

const budgetOptions = [
  { label: 'Free Entry', value: 'free' },
  { label: 'Under $15', value: 'under15' },
  { label: 'Under $40', value: 'under40' },
]
const ratingOptions = [
  { label: '4.5+ Stars', value: '4.5' },
  { label: '4.8+ Stars', value: '4.8' },
]
const sortOptions = [
  { label: 'Most Popular', value: 'popularity' },
  { label: 'Highest Rated', value: 'rating' },
  { label: 'Lowest Ticket Price', value: 'price' },
]

const activeFilterCount = computed(() => {
  let count = 0
  if (searchQuery.value.trim()) count++
  if (selectedProvince.value) count++
  if (selectedCategory.value) count++
  if (budgetFilter.value) count++
  if (minRating.value) count++
  if (sortBy.value) count++
  count += selectedTags.value.length
  return count
})

const selectedProvinceId = computed<number | undefined>(() => {
  if (!selectedProvince.value) return undefined
  const match = apiProvinces.value.find(
    (p) => p.name.toLowerCase() === selectedProvince.value.toLowerCase(),
  )
  return match?.id
})

const selectedCategoryId = computed<number | undefined>(() => {
  if (!selectedCategory.value) return undefined
  const match = apiCategories.value.find(
    (c) => c.name.toLowerCase() === selectedCategory.value.toLowerCase(),
  )
  return match?.id
})

let searchDebounceTimer: ReturnType<typeof setTimeout> | null = null

async function loadAttractions(
  page = currentPage.value,
  overrideProvinceId?: number,
) {
  if (!canViewAttractions.value) {
    rawAttractions.value = []
    attractions.value = []
    paginationMeta.value = null
    isLoading.value = false
    return
  }

  isLoading.value = true
  errorMessage.value = ''

  try {
    const provinceId = overrideProvinceId ?? selectedProvinceId.value
    const result = await fetchAttractions(page, {
      province_id: provinceId,
      category_id: selectedCategoryId.value,
      search: searchQuery.value.trim() || undefined,
    })
    rawAttractions.value = Array.isArray(result?.raw) ? result.raw : []
    attractions.value = Array.isArray(result?.items) ? result.items : []
    paginationMeta.value = result?.meta ?? null
    currentPage.value = result?.meta?.current_page ?? page
    if (attractions.value.length > 0 && !selectedMapId.value) {
      selectedMapId.value = attractions.value[0]!.id
    }
  } catch (err) {
    const fetchErr = err as { data?: { message?: string }; message?: string }
    errorMessage.value =
      fetchErr?.data?.message ||
      fetchErr?.message ||
      'Unable to load attractions from the server.'
  } finally {
    isLoading.value = false
  }
}

async function loadProvincesList(force = false) {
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

let suppressFilterWatch = false

async function ensureAttractionsLoaded(overrideProvinceId?: number) {
  suppressFilterWatch = true
  hasLoadedAttractions.value = true
  currentPage.value = 1
  await Promise.allSettled([
    apiCategories.value.length === 0 ? fetchCategories() : Promise.resolve(),
    loadAttractions(1, overrideProvinceId),
  ])
  suppressFilterWatch = false
}

function handleSelectProvince(province: { id: number; name: string }) {
  selectedProvince.value = province.name
  browseMode.value = 'attractions'
  ensureAttractionsLoaded(province.id)
  if (import.meta.client) {
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }
}

function handleBrowseAllAttractions() {
  selectedProvince.value = ''
  browseMode.value = 'attractions'
  ensureAttractionsLoaded()
  if (import.meta.client) {
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }
}

watch([selectedProvince, selectedCategory], () => {
  if (
    suppressFilterWatch ||
    browseMode.value !== 'attractions' ||
    !hasLoadedAttractions.value
  ) {
    return
  }
  currentPage.value = 1
  loadAttractions(1)
})

watch(searchQuery, () => {
  if (browseMode.value !== 'attractions' || !hasLoadedAttractions.value) return
  if (searchDebounceTimer) clearTimeout(searchDebounceTimer)
  searchDebounceTimer = setTimeout(() => {
    currentPage.value = 1
    loadAttractions(1)
  }, 350)
})

function handleBackToProvinces() {
  browseMode.value = 'provinces'
  loadProvincesList()
  if (import.meta.client) {
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }
}

onMounted(() => {
  if (browseMode.value === 'provinces') {
    loadProvincesList()
  } else {
    ensureAttractionsLoaded()
  }
})

watch(canViewAttractions, (allowed) => {
  if (allowed) {
    if (browseMode.value === 'attractions') {
      loadAttractions(currentPage.value)
    }
  } else {
    rawAttractions.value = []
    attractions.value = []
    paginationMeta.value = null
  }
})

function findRawById(id: string): ApiAttraction | null {
  return rawAttractions.value.find((r) => String(r.id) === id) ?? null
}

function canEditAttractionById(id: string): boolean {
  return canEditRecord('attractions', findRawById(id))
}

function canDeleteAttractionById(id: string): boolean {
  return canDeleteRecord('attractions', findRawById(id))
}

function openCreateForm() {
  if (!canCreateAttractions.value) return
  editingAttraction.value = null
  formError.value = ''
  formSheetOpen.value = true
}

function openEditFormById(id: string) {
  const raw = findRawById(id)
  if (!raw) return
  if (!canEditRecord('attractions', raw)) {
    showPermissionNotice("You don't have permission to edit this record.")
    return
  }
  editingAttraction.value = raw
  formError.value = ''
  formSheetOpen.value = true
}

function openDeleteDialogById(id: string) {
  const raw = findRawById(id)
  if (!raw) return
  if (!canDeleteRecord('attractions', raw)) {
    showPermissionNotice("You don't have permission to delete this record.")
    return
  }
  deletingTarget.value = raw
  deleteDialogOpen.value = true
}

async function handleSaveAttraction(payload: AttractionMutationPayload) {
  if (isSavingAttraction.value) return
  if (editingAttraction.value && !canEditRecord('attractions', editingAttraction.value)) {
    formError.value = "You don't have permission to edit this record."
    return
  }
  if (!editingAttraction.value && !canCreateAttractions.value) return
  isSavingAttraction.value = true
  formError.value = ''
  try {
    if (editingAttraction.value) {
      await updateAttraction(editingAttraction.value.id, payload)
      actionBanner.value = `Updated "${payload.name}" successfully.`
    } else {
      await createAttraction(payload)
      actionBanner.value = `Created "${payload.name}" successfully.`
    }
    formSheetOpen.value = false
    await loadAttractions(currentPage.value)
    setTimeout(() => {
      actionBanner.value = ''
    }, 3500)
  } catch (err) {
    if (isForbiddenError(err)) {
      const msg = "You don't have permission to edit this attraction."
      formError.value = msg
      showPermissionNotice(msg)
    } else {
      const fetchErr = err as { data?: { message?: string }; message?: string }
      formError.value =
        fetchErr?.data?.message ||
        fetchErr?.message ||
        'Failed to save attraction. Make sure you are logged in.'
    }
  } finally {
    isSavingAttraction.value = false
  }
}

async function handleConfirmDelete() {
  if (!deletingTarget.value || isDeletingAttraction.value) return
  if (!canDeleteRecord('attractions', deletingTarget.value)) {
    deleteDialogOpen.value = false
    showPermissionNotice("You don't have permission to delete this record.")
    return
  }
  isDeletingAttraction.value = true
  try {
    const targetName = deletingTarget.value.name
    await deleteAttraction(deletingTarget.value.id)
    deleteDialogOpen.value = false
    deletingTarget.value = null
    actionBanner.value = `Deleted "${targetName}" successfully.`
    await loadAttractions(currentPage.value)
    setTimeout(() => {
      actionBanner.value = ''
    }, 3500)
  } catch (err) {
    deleteDialogOpen.value = false
    if (isForbiddenError(err)) {
      showPermissionNotice("You don't have permission to delete this attraction.")
    } else {
      const fetchErr = err as { data?: { message?: string }; message?: string }
      errorMessage.value =
        fetchErr?.data?.message ||
        fetchErr?.message ||
        'Failed to delete attraction.'
    }
  } finally {
    isDeletingAttraction.value = false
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
  loadAttractions(page)
  if (import.meta.client) {
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }
}

function toggleTag(tag: VibeTag) {
  if (selectedTags.value.includes(tag)) {
    selectedTags.value = selectedTags.value.filter((t) => t !== tag)
  } else {
    selectedTags.value = [...selectedTags.value, tag]
  }
}

function resetAll() {
  searchQuery.value = ''
  selectedProvince.value = ''
  selectedCategory.value = ''
  selectedTags.value = []
  budgetFilter.value = ''
  minRating.value = ''
  sortBy.value = ''
}

const filteredAttractions = computed(() => {
  const q = searchQuery.value.trim().toLowerCase()
  const minRatingNum = minRating.value ? Number(minRating.value) : 0

  const list = attractions.value.filter((item) => {
    const matchesQuery =
      !q ||
      item.name.toLowerCase().includes(q) ||
      item.province.toLowerCase().includes(q) ||
      item.category.toLowerCase().includes(q) ||
      item.description.toLowerCase().includes(q)

    const matchesProvince =
      !selectedProvince.value || item.province === selectedProvince.value

    const matchesCategory =
      !selectedCategory.value || item.category === selectedCategory.value

    const matchesTags =
      selectedTags.value.length === 0 ||
      selectedTags.value.every((tag) => item.tags.includes(tag))

    const matchesBudget =
      !budgetFilter.value ||
      (budgetFilter.value === 'free' && item.ticketPriceUsd === 0) ||
      (budgetFilter.value === 'under15' && item.ticketPriceUsd <= 15) ||
      (budgetFilter.value === 'under40' && item.ticketPriceUsd <= 40)

    const matchesRating = !minRatingNum || item.rating >= minRatingNum

    return (
      matchesQuery &&
      matchesProvince &&
      matchesCategory &&
      matchesTags &&
      matchesBudget &&
      matchesRating
    )
  })

  if (!sortBy.value) return list

  return [...list].sort((a, b) => {
    if (sortBy.value === 'rating') return b.rating - a.rating
    if (sortBy.value === 'price') return a.ticketPriceUsd - b.ticketPriceUsd
    return b.popularityScore - a.popularityScore
  })
})

watch(filteredAttractions, (list) => {
  if (list.length > 0 && !list.some((item) => item.id === selectedMapId.value)) {
    selectedMapId.value = list[0]!.id
  }
})

const pageNumbers = computed(() => {
  const last = paginationMeta.value?.last_page ?? 1
  return Array.from({ length: last }, (_, idx) => idx + 1)
})
</script>

<template>
  <div class="min-h-screen bg-background text-foreground">
    <LayoutAppNavbar variant="solid" />

    <CommonPageHeroBanner
      :title="$t('explore.heroTitle')"
      :accent-word="$t('explore.heroAccent')"
      :subtitle="$t('explore.heroSubtitle')"
    />

    <main class="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <!-- Success Action Banner -->
      <div
        v-if="actionBanner"
        class="mb-5 flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-800"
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

      <!-- STEP 1: PROVINCE PICKER BENTO GRID (Default landing on /explore) -->
      <ExploreProvincePickerBento
        v-if="browseMode === 'provinces'"
        :provinces="apiProvinces"
        :total-count="provincesTotal"
        :has-more="hasMoreProvinces"
        :is-loading="isLoadingProvinces && apiProvinces.length === 0"
        :is-loading-more="isLoadingMoreProvinces"
        :error-message="provincesError"
        @select-province="handleSelectProvince"
        @browse-all="handleBrowseAllAttractions"
        @load-more="loadMoreProvinces()"
        @retry="loadProvincesList(true)"
      />

      <!-- STEP 2: ATTRACTIONS EXPLORER (2-Column Filters + Results / Map) -->
      <div
        v-else
        class="mt-2 grid grid-cols-1 items-start gap-6 lg:grid-cols-[280px_minmax(0,1fr)]"
      >
        <!-- Left Sticky Filter Sidebar (Desktop) -->
        <aside class="hidden lg:sticky lg:top-24 lg:block">
          <UiCard class="max-h-[calc(100vh-7.5rem)] overflow-hidden py-0">
            <UiCardContent class="min-h-0 flex-1 overflow-y-auto overscroll-contain py-5">
              <ExploreFiltersPanel
                v-model:search-query="searchQuery"
                v-model:selected-province="selectedProvince"
                v-model:selected-category="selectedCategory"
                v-model:budget-filter="budgetFilter"
                v-model:min-rating="minRating"
                v-model:sort-by="sortBy"
                :province-options="provinceOptions"
                :load-provinces="() => fetchAllProvinces()"
                :category-list="categoryList"
                :budget-options="budgetOptions"
                :rating-options="ratingOptions"
                :sort-options="sortOptions"
                :selected-tags="selectedTags"
                :active-filter-count="activeFilterCount"
                @toggle-tag="toggleTag"
                @reset="resetAll"
              />
            </UiCardContent>
          </UiCard>
        </aside>

        <!-- Right Main Content -->
        <div class="min-w-0">
          <!-- Results Toolbar -->
          <div class="flex flex-wrap items-center justify-between gap-3">
            <div class="flex flex-wrap items-center gap-2.5">
              <!-- Back to All Provinces Picker -->
              <UiButton
                variant="outline"
                size="sm"
                class="h-8 gap-1.5 rounded-full px-3 text-xs font-semibold"
                @click="handleBackToProvinces"
              >
                <ArrowLeft class="size-3.5" />
                <span>All Provinces</span>
              </UiButton>

              <!-- Mobile Filters Trigger -->
              <UiSheet v-model:open="mobileFiltersOpen">
                <UiSheetTrigger as-child>
                  <UiButton
                    variant="outline"
                    size="sm"
                    class="lg:hidden"
                  >
                    <SlidersHorizontal class="size-3.5" />
                    {{ $t('common.filters') }}
                    <UiBadge
                      v-if="activeFilterCount > 0"
                      variant="brand"
                      class="ml-0.5 px-1.5 py-0 text-[10px]"
                    >
                      {{ activeFilterCount }}
                    </UiBadge>
                  </UiButton>
                </UiSheetTrigger>
                <UiSheetContent
                  side="bottom"
                  class="max-h-[85vh] gap-0 overflow-hidden rounded-t-3xl"
                >
                  <div
                    class="mx-auto mt-3 h-1.5 w-12 shrink-0 rounded-full bg-muted-foreground/25"
                  />
                  <UiSheetHeader class="border-b border-border/70 pt-3 pb-3">
                    <UiSheetTitle>{{ $t('explore.filterAttractions') }}</UiSheetTitle>
                    <UiSheetDescription>
                      {{ $t('explore.filterSubtitle') }}
                    </UiSheetDescription>
                  </UiSheetHeader>
                  <div class="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-4">
                    <ExploreFiltersPanel
                      v-model:search-query="searchQuery"
                      v-model:selected-province="selectedProvince"
                      v-model:selected-category="selectedCategory"
                      v-model:budget-filter="budgetFilter"
                      v-model:min-rating="minRating"
                      v-model:sort-by="sortBy"
                      :province-options="provinceOptions"
                      :load-provinces="() => fetchAllProvinces()"
                      :category-list="categoryList"
                      :budget-options="budgetOptions"
                      :rating-options="ratingOptions"
                      :sort-options="sortOptions"
                      :selected-tags="selectedTags"
                      :active-filter-count="activeFilterCount"
                      @toggle-tag="toggleTag"
                      @reset="resetAll"
                    />
                  </div>
                  <UiSheetFooter class="border-t border-border/70 bg-background/95 pt-3 pb-5">
                    <UiButton
                      variant="brand"
                      class="w-full font-semibold"
                      @click="mobileFiltersOpen = false"
                    >
                      {{ $t('common.showResults', { count: filteredAttractions.length }) }}
                    </UiButton>
                  </UiSheetFooter>
                </UiSheetContent>
              </UiSheet>

              <p class="text-sm text-muted-foreground">
                {{ $t('explore.showing') }}
                <span class="font-semibold text-foreground">{{ filteredAttractions.length }}</span>
                {{ $t('explore.attractions') }}
                <span v-if="paginationMeta" class="hidden sm:inline">
                  ({{ paginationMeta.current_page }} / {{ paginationMeta.last_page }} ·
                  {{ paginationMeta.total }})
                </span>
              </p>
            </div>

            <div class="flex flex-wrap items-center gap-2">
              <div class="inline-flex rounded-full border border-border bg-card p-0.5">
                <button
                  type="button"
                  class="inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold transition-colors"
                  :class="
                    viewMode === 'grid'
                      ? 'bg-primary text-primary-foreground'
                      : 'text-muted-foreground hover:text-foreground'
                  "
                  @click="viewMode = 'grid'"
                >
                  <LayoutGrid class="size-3.5" />
                  {{ $t('common.grid') }}
                </button>
                <button
                  type="button"
                  class="inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold transition-colors"
                  :class="
                    viewMode === 'map'
                      ? 'bg-primary text-primary-foreground'
                      : 'text-muted-foreground hover:text-foreground'
                  "
                  @click="viewMode = 'map'"
                >
                  <MapIcon class="size-3.5" />
                  {{ $t('common.map') }}
                </button>
              </div>

              <UiButton
                v-if="canCreateAttractions"
                variant="brand"
                size="sm"
                class="font-semibold"
                @click="openCreateForm"
              >
                <Plus class="size-4" />
                {{ $t('explore.addAttraction') }}
              </UiButton>
            </div>
          </div>

          <!-- No View Permission State -->
          <div
            v-if="!canViewAttractions"
            class="mt-5 flex flex-col items-center justify-center rounded-2xl border border-border bg-muted/30 px-6 py-14 text-center"
          >
            <Lock class="size-8 text-muted-foreground" />
            <p class="mt-3 text-base font-semibold text-foreground">
              {{ $t('explore.noViewPermission') }}
            </p>
            <p class="mt-1 max-w-sm text-sm text-muted-foreground">
              Your account role does not currently have the <code class="rounded bg-muted px-1.5 py-0.5 text-xs">view attractions</code> permission.
            </p>
          </div>

          <!-- Error State -->
          <div
            v-else-if="errorMessage"
            class="mt-5 flex flex-col items-center justify-center rounded-2xl border border-destructive/30 bg-destructive/10 px-6 py-10 text-center"
          >
            <AlertCircle class="size-8 text-destructive" />
            <p class="mt-3 text-sm font-semibold text-destructive">
              {{ errorMessage }}
            </p>
            <div class="mt-4 flex flex-wrap items-center gap-2.5">
              <UiButton variant="brand" size="sm" @click="loadAttractions(currentPage)">
                <RefreshCw class="size-3.5" />
                {{ $t('common.tryAgain') }}
              </UiButton>
              <NuxtLink to="/auth/login">
                <UiButton variant="outline" size="sm">{{ $t('nav.login') }}</UiButton>
              </NuxtLink>
            </div>
          </div>

          <!-- Loading Skeleton -->
          <div
            v-else-if="isLoading"
            class="mt-4 grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3"
          >
            <div
              v-for="n in 6"
              :key="n"
              class="relative h-[300px] overflow-hidden rounded-2xl border border-border/70 bg-card p-4 sm:h-[320px] sm:p-5"
            >
              <UiSkeleton class="absolute inset-0 rounded-none opacity-45" />
              <div class="relative z-10 flex h-full flex-col justify-between">
                <div class="flex items-center gap-1.5">
                  <UiSkeleton class="h-6 w-28 rounded-full" />
                  <UiSkeleton class="h-6 w-16 rounded-full" />
                </div>
                <div class="space-y-2">
                  <UiSkeleton class="h-5 w-3/4 rounded-lg" />
                  <UiSkeleton class="h-3.5 w-full rounded-md" />
                  <UiSkeleton class="h-3.5 w-2/3 rounded-md" />
                </div>
              </div>
            </div>
          </div>

          <!-- Content Area -->
          <div
            v-else-if="filteredAttractions.length > 0"
            class="mt-4"
            :class="
              viewMode === 'map'
                ? 'grid grid-cols-1 gap-5 xl:grid-cols-12'
                : ''
            "
          >
            <!-- Cards Grid -->
            <div
              class="animate-stagger"
              :class="
                viewMode === 'map'
                  ? 'grid grid-cols-1 gap-5 sm:grid-cols-2 xl:col-span-7'
                  : 'grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3'
              "
            >
              <div
                v-for="attraction in filteredAttractions"
                :key="attraction.id"
                @mouseenter="selectedMapId = attraction.id"
              >
                <HomeDestinationCard
                  :attraction="attraction"
                  :is-favorite="store.isFavorite(attraction.id)"
                  :can-preview="canPreviewAttractions"
                  :can-edit="canEditAttractionById(attraction.id)"
                  :can-delete="canDeleteAttractionById(attraction.id)"
                  @toggle-favorite="store.toggleFavorite"
                  @edit="openEditFormById"
                  @delete="openDeleteDialogById"
                />
              </div>
            </div>

            <!-- Sticky Map Panel -->
            <div v-if="viewMode === 'map'" class="xl:col-span-5">
              <div class="xl:sticky xl:top-24">
                <ExploreInteractiveMapPanel
                  :attractions="filteredAttractions"
                  :selected-id="selectedMapId"
                  @select="selectedMapId = $event"
                />
              </div>
            </div>
          </div>

          <!-- Empty State -->
          <div
            v-else
            class="mt-5 flex flex-col items-center justify-center rounded-2xl border border-dashed border-border py-16 text-center"
          >
            <p class="text-base font-semibold">{{ $t('explore.emptyTitle') }}</p>
            <p class="mt-1 text-sm text-muted-foreground">
              {{ $t('explore.emptySubtitle') }}
            </p>
            <div class="mt-4 flex items-center gap-2">
              <UiButton variant="outline" size="sm" @click="resetAll">
                {{ $t('common.resetFilters') }}
              </UiButton>
              <UiButton
                v-if="canCreateAttractions"
                variant="brand"
                size="sm"
                @click="openCreateForm"
              >
                <Plus class="size-4" />
                {{ $t('explore.addAttraction') }}
              </UiButton>
            </div>
          </div>

          <!-- Pagination Controls -->
          <nav
            v-if="canViewAttractions && !isLoading && !errorMessage && paginationMeta && paginationMeta.last_page > 1"
            aria-label="Attractions pagination"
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
        </div>
      </div>

      <!-- Create / Edit Attraction Sheet -->
      <ExploreAttractionFormSheet
        v-if="canCreateAttractions || canEditAttractions || isPrivilegedRole"
        v-model:open="formSheetOpen"
        :editing-attraction="editingAttraction"
        :province-options="formProvinceOptions"
        :category-options="formCategoryOptions"
        :is-submitting="isSavingAttraction"
        :error-message="formError"
        @submit="handleSaveAttraction"
      />

      <!-- Delete Confirmation Modal -->
      <UiAlertDialog
        v-if="canDeleteAttractions || isPrivilegedRole"
        v-model:open="deleteDialogOpen"
      >
        <UiAlertDialogContent>
          <UiAlertDialogHeader>
            <UiAlertDialogTitle>{{ $t('explore.deleteTitle') }}</UiAlertDialogTitle>
            <UiAlertDialogDescription>
              This will permanently delete
              <span class="font-semibold text-foreground">
                {{ deletingTarget?.name }}
              </span>. This action cannot be undone.
            </UiAlertDialogDescription>
          </UiAlertDialogHeader>
          <UiAlertDialogFooter>
            <UiAlertDialogCancel :disabled="isDeletingAttraction">
              Cancel
            </UiAlertDialogCancel>
            <UiButton
              variant="default"
              class="bg-destructive text-white hover:bg-destructive/90"
              :disabled="isDeletingAttraction"
              @click="handleConfirmDelete"
            >
              <Loader2 v-if="isDeletingAttraction" class="size-4 animate-spin" />
              {{ isDeletingAttraction ? 'Deleting...' : 'Delete' }}
            </UiButton>
          </UiAlertDialogFooter>
        </UiAlertDialogContent>
      </UiAlertDialog>
    </main>

    <LayoutAppFooter />
  </div>
</template>
