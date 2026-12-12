<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Globe,
  Loader2,
  Lock,
  MapPin,
  Pencil,
  Phone,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Trash2,
  X,
} from '@lucide/vue'
import { NuxtLink } from '#components'
import {
  getBusinessCoverImage,
  getBusinessImages,
} from '@/composables/useBusinessesApi'
import { isForbiddenError } from '@/composables/usePermissions'
import { BUSINESS_TYPES } from '@/data/home'
import type { ApiPaginationMeta } from '@/types/attraction-api'
import type { ApiBusiness, BusinessMutationPayload } from '@/types/business-api'

useHead({
  title: 'Businesses & Local Services — RokMerl',
})

const route = useRoute()
const { user: authUser } = useAuth()
const {
  isPrivilegedRole,
  canEditRecord,
  canDeleteRecord,
  canViewBusinesses,
  canPreviewBusinesses,
  canCreateBusinesses,
  canEditBusinesses,
  canDeleteBusinesses,
} = usePermissions()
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
const browseMode = ref<'provinces' | 'businesses'>(
  hasInitialFilterQuery ? 'businesses' : 'provinces',
)
const hasLoadedBusinesses = ref(false)
const {
  fetchBusinesses,
  createBusiness,
  updateBusiness,
  deleteBusiness,
} = useBusinessesApi()

// Live Businesses CRUD state
const apiBusinesses = ref<ApiBusiness[]>([])
const paginationMeta = ref<ApiPaginationMeta | null>(null)
const currentPage = ref(1)
const isLoading = ref(true)
const errorMessage = ref('')
const searchQuery = ref(String(route.query.q ?? ''))
const selectedProvince = ref(String(route.query.province ?? ''))
const selectedCategory = ref(String(route.query.category ?? ''))

const formSheetOpen = ref(false)
const editingBusiness = ref<ApiBusiness | null>(null)
const isSavingBusiness = ref(false)
const formError = ref('')
const formFieldErrors = ref<Record<string, string[]>>({})
const actionBanner = ref('')
const permissionNotice = ref('')

function showPermissionNotice(msg: string) {
  permissionNotice.value = msg
  setTimeout(() => {
    if (permissionNotice.value === msg) permissionNotice.value = ''
  }, 4500)
}

const deletingTarget = ref<ApiBusiness | null>(null)
const deleteDialogOpen = ref(false)
const isDeletingBusiness = ref(false)

const allCategories = computed(() => {
  const unique = Array.from(
    new Set([
      ...BUSINESS_TYPES,
      ...(Array.isArray(apiBusinesses.value)
        ? apiBusinesses.value.map((b) => b.category).filter(Boolean)
        : []),
    ]),
  )
  return unique
})

const hasActiveFilters = computed(
  () => Boolean(searchQuery.value.trim() || selectedProvince.value || selectedCategory.value),
)

const provinceFilterOptions = computed(() => {
  if (apiProvinces.value.length > 0) {
    return apiProvinces.value.map((p) => ({ label: p.name, value: p.name }))
  }
  const unique = Array.from(
    new Set(
      apiBusinesses.value
        .map((b) => b.province?.name)
        .filter((n): n is string => Boolean(n)),
    ),
  ).sort()
  return unique.map((name) => ({ label: name, value: name }))
})

const formProvinceOptions = computed(() => {
  if (apiProvinces.value.length > 0) {
    return apiProvinces.value.map((p) => ({
      value: String(p.id),
      label: p.name,
    }))
  }
  const map = new Map<string, string>()
  for (const biz of apiBusinesses.value) {
    if (biz.province?.id && biz.province?.name) {
      map.set(String(biz.province.id), biz.province.name)
    }
  }
  return Array.from(map.entries()).map(([value, label]) => ({ value, label }))
})

const selectedProvinceId = computed<number | undefined>(() => {
  if (!selectedProvince.value) return undefined
  const match = apiProvinces.value.find(
    (p) => p.name.toLowerCase() === selectedProvince.value.toLowerCase(),
  )
  return match?.id
})

let businessSearchTimer: ReturnType<typeof setTimeout> | null = null

async function loadBusinesses(
  page = currentPage.value,
  overrideProvinceId?: number,
) {
  if (!canViewBusinesses.value) {
    apiBusinesses.value = []
    paginationMeta.value = null
    isLoading.value = false
    return
  }

  isLoading.value = true
  errorMessage.value = ''
  try {
    const provinceId = overrideProvinceId ?? selectedProvinceId.value
    const res = await fetchBusinesses(page, {
      province_id: provinceId,
      category: selectedCategory.value || undefined,
      search: searchQuery.value.trim() || undefined,
    })
    apiBusinesses.value = Array.isArray(res?.items) ? res.items : []
    paginationMeta.value = res?.meta ?? null
    currentPage.value = res?.meta?.current_page ?? page
  } catch (err) {
    const fetchErr = err as { data?: { message?: string }; message?: string }
    errorMessage.value =
      fetchErr?.data?.message ||
      fetchErr?.message ||
      'Unable to fetch businesses from server.'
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

async function ensureBusinessesLoaded(overrideProvinceId?: number) {
  suppressFilterWatch = true
  hasLoadedBusinesses.value = true
  currentPage.value = 1
  await loadBusinesses(1, overrideProvinceId)
  suppressFilterWatch = false
}

function handleSelectProvince(province: { id: number; name: string }) {
  selectedProvince.value = province.name
  browseMode.value = 'businesses'
  ensureBusinessesLoaded(province.id)
  if (import.meta.client) {
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }
}

function handleBrowseAllBusinesses() {
  selectedProvince.value = ''
  browseMode.value = 'businesses'
  ensureBusinessesLoaded()
  if (import.meta.client) {
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }
}

watch([selectedProvince, selectedCategory], () => {
  if (
    suppressFilterWatch ||
    browseMode.value !== 'businesses' ||
    !hasLoadedBusinesses.value
  ) {
    return
  }
  currentPage.value = 1
  loadBusinesses(1)
})

watch(searchQuery, () => {
  if (browseMode.value !== 'businesses' || !hasLoadedBusinesses.value) return
  if (businessSearchTimer) clearTimeout(businessSearchTimer)
  businessSearchTimer = setTimeout(() => {
    currentPage.value = 1
    loadBusinesses(1)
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
    ensureBusinessesLoaded()
  }
})

watch(canViewBusinesses, (allowed) => {
  if (allowed) {
    if (browseMode.value === 'businesses') {
      loadBusinesses(currentPage.value)
    }
  } else {
    apiBusinesses.value = []
    paginationMeta.value = null
  }
})

const filteredBusinesses = computed(() => {
  const list = Array.isArray(apiBusinesses.value) ? apiBusinesses.value : []
  const q = searchQuery.value.trim().toLowerCase()
  return list.filter((b) => {
    const matchesProvince =
      !selectedProvince.value ||
      b.province?.name?.toLowerCase() === selectedProvince.value.toLowerCase()
    const matchesCat =
      !selectedCategory.value ||
      b.category?.toLowerCase() === selectedCategory.value.toLowerCase()
    const matchesQuery =
      !q ||
      b.name.toLowerCase().includes(q) ||
      (b.address ?? '').toLowerCase().includes(q) ||
      (b.province?.name ?? '').toLowerCase().includes(q) ||
      (b.category ?? '').toLowerCase().includes(q)
    return matchesProvince && matchesCat && matchesQuery
  })
})

function resetFilters() {
  searchQuery.value = ''
  selectedProvince.value = ''
  selectedCategory.value = ''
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
  loadBusinesses(page)
  if (import.meta.client) {
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }
}

const pageNumbers = computed(() => {
  const last = paginationMeta.value?.last_page ?? 1
  return Array.from({ length: last }, (_, idx) => idx + 1)
})

function openCreateForm() {
  if (!canCreateBusinesses.value) return
  editingBusiness.value = null
  formError.value = ''
  formFieldErrors.value = {}
  formSheetOpen.value = true
}

function openEditForm(item: ApiBusiness) {
  if (!canEditRecord('businesses', item)) {
    showPermissionNotice("You don't have permission to edit this record.")
    return
  }
  editingBusiness.value = item
  formError.value = ''
  formFieldErrors.value = {}
  formSheetOpen.value = true
}

function openDeleteDialog(item: ApiBusiness) {
  if (!canDeleteRecord('businesses', item)) {
    showPermissionNotice("You don't have permission to delete this record.")
    return
  }
  deletingTarget.value = item
  deleteDialogOpen.value = true
}

async function handleSaveBusiness(payload: BusinessMutationPayload) {
  if (isSavingBusiness.value) return
  if (editingBusiness.value && !canEditRecord('businesses', editingBusiness.value)) {
    formError.value = "You don't have permission to edit this record."
    return
  }
  if (!editingBusiness.value && !canCreateBusinesses.value) return
  isSavingBusiness.value = true
  formError.value = ''
  formFieldErrors.value = {}
  try {
    if (editingBusiness.value) {
      await updateBusiness(editingBusiness.value.id, payload)
      actionBanner.value = `Updated "${payload.name}" successfully.`
    } else {
      await createBusiness(payload)
      actionBanner.value = `Created "${payload.name}" successfully.`
    }
    formSheetOpen.value = false
    await loadBusinesses(currentPage.value)
    setTimeout(() => {
      actionBanner.value = ''
    }, 3500)
  } catch (err) {
    if (isForbiddenError(err)) {
      const msg = "You don't have permission to edit this business."
      formError.value = msg
      showPermissionNotice(msg)
    } else {
      const fetchErr = err as {
        data?: { message?: string; errors?: Record<string, string[]> }
        response?: { _data?: { message?: string; errors?: Record<string, string[]> } }
        message?: string
      }
      const responseData = fetchErr?.data ?? fetchErr?.response?._data
      if (responseData?.errors && typeof responseData.errors === 'object') {
        formFieldErrors.value = responseData.errors
      }
      const firstFieldErr = responseData?.errors
        ? Object.values(responseData.errors).flat()[0]
        : ''
      formError.value =
        responseData?.message ||
        firstFieldErr ||
        fetchErr?.message ||
        'Failed to save business. Make sure you are logged in.'
    }
  } finally {
    isSavingBusiness.value = false
  }
}

async function handleConfirmDelete() {
  if (!deletingTarget.value || isDeletingBusiness.value) return
  if (!canDeleteRecord('businesses', deletingTarget.value)) {
    deleteDialogOpen.value = false
    showPermissionNotice("You don't have permission to delete this record.")
    return
  }
  isDeletingBusiness.value = true
  try {
    const targetName = deletingTarget.value.name
    await deleteBusiness(deletingTarget.value.id)
    deleteDialogOpen.value = false
    deletingTarget.value = null
    actionBanner.value = `Deleted "${targetName}" successfully.`
    await loadBusinesses(currentPage.value)
    setTimeout(() => {
      actionBanner.value = ''
    }, 3500)
  } catch (err) {
    deleteDialogOpen.value = false
    if (isForbiddenError(err)) {
      showPermissionNotice("You don't have permission to delete this business.")
    } else {
      const fetchErr = err as { data?: { message?: string }; message?: string }
      errorMessage.value =
        fetchErr?.data?.message ||
        fetchErr?.message ||
        'Failed to delete business.'
    }
  } finally {
    isDeletingBusiness.value = false
  }
}
</script>

<template>
  <div class="min-h-screen bg-background text-foreground">
    <LayoutAppNavbar variant="solid" />

    <CommonPageHeroBanner
      :title="$t('business.heroTitle')"
      :accent-word="$t('business.heroAccent')"
      :subtitle="$t('business.heroSubtitle')"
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

      <!-- STEP 1: PROVINCE PICKER BENTO GRID (Default landing on /business) -->
      <ExploreProvincePickerBento
        v-if="browseMode === 'provinces'"
        variant="businesses"
        :provinces="apiProvinces"
        :total-count="provincesTotal"
        :has-more="hasMoreProvinces"
        :is-loading="isLoadingProvinces && apiProvinces.length === 0"
        :is-loading-more="isLoadingMoreProvinces"
        :error-message="provincesError"
        browse-all-label="Browse all businesses"
        :show-attraction-count="false"
        card-hint-label="Explore local businesses"
        @select-province="handleSelectProvince"
        @browse-all="handleBrowseAllBusinesses"
        @load-more="loadMoreProvinces()"
        @retry="loadProvincesList(true)"
      />

      <!-- STEP 2: BUSINESSES EXPLORER (Filters + Business Cards + Pagination) -->
      <template v-else>
      <!-- Compact Filter Bar -->
      <div class="space-y-3">
        <!-- Row 1: Search + Province + Reset -->
        <div class="flex flex-col gap-2.5 sm:flex-row sm:items-center">
          <div class="relative flex-1">
            <Search class="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" />
            <UiInput
              v-model="searchQuery"
              :placeholder="$t('business.searchPlaceholder')"
              class="h-10 rounded-full bg-card pr-9 pl-10"
            />
            <button
              v-if="searchQuery"
              type="button"
              class="absolute top-1/2 right-3 -translate-y-1/2 rounded-full p-0.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              aria-label="Clear search"
              @click="searchQuery = ''"
            >
              <X class="size-3.5" />
            </button>
          </div>

          <div class="flex items-center gap-2">
            <div class="flex-1 sm:w-52 sm:flex-none">
              <CommonSearchableSelect
                v-model="selectedProvince"
                :options="provinceFilterOptions"
                :load-options="() => fetchAllProvinces()"
                :placeholder="$t('business.provincePlaceholder')"
                :search-placeholder="$t('business.provincePlaceholder')"
                aria-label="Filter businesses by province"
                clearable
              />
            </div>

            <UiButton
              v-if="hasActiveFilters"
              variant="ghost"
              size="sm"
              class="h-10 shrink-0 gap-1.5 rounded-full px-3 text-xs text-muted-foreground hover:text-foreground"
              @click="resetFilters"
            >
              <RotateCcw class="size-3.5" />
              {{ $t('common.reset') }}
            </UiButton>
          </div>
        </div>

        <!-- Row 2: Single-line Category Pills -->
        <div class="flex items-center justify-between gap-3">
          <div class="flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
            <button
              type="button"
              class="h-8 shrink-0 rounded-full px-3.5 text-xs font-medium transition-colors"
              :class="
                !selectedCategory
                  ? 'bg-brand-lime font-semibold text-brand-lime-foreground shadow-2xs'
                  : 'border border-border/80 bg-card text-muted-foreground hover:border-foreground/30 hover:text-foreground'
              "
              @click="selectedCategory = ''"
            >
              {{ $t('common.all') }}
            </button>

            <button
              v-for="cat in allCategories"
              :key="cat"
              type="button"
              class="h-8 shrink-0 rounded-full px-3.5 text-xs font-medium transition-colors"
              :class="
                selectedCategory === cat
                  ? 'bg-brand-lime font-semibold text-brand-lime-foreground shadow-2xs'
                  : 'border border-border/80 bg-card text-muted-foreground hover:border-foreground/30 hover:text-foreground'
              "
              @click="selectedCategory = selectedCategory === cat ? '' : cat"
            >
              {{ cat }}
            </button>
          </div>
        </div>
      </div>

      <!-- Results Toolbar -->
      <div class="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-border/60 pt-4">
        <div class="flex flex-wrap items-center gap-2.5">
          <UiButton
            variant="outline"
            size="sm"
            class="h-8 gap-1.5 rounded-full px-3 text-xs font-semibold"
            @click="handleBackToProvinces"
          >
            <ArrowLeft class="size-3.5" />
            <span>All Provinces</span>
          </UiButton>

          <p class="text-xs text-muted-foreground sm:text-sm">
            {{ $t('business.showing') }}
            <span class="font-semibold text-foreground">{{ filteredBusinesses.length }}</span>
            {{ $t('business.businesses') }}
            <span v-if="paginationMeta">
              ({{ paginationMeta.current_page }} / {{ paginationMeta.last_page }} ·
              {{ paginationMeta.total }})
            </span>
          </p>
        </div>

        <UiButton
          v-if="canCreateBusinesses"
          variant="brand"
          size="sm"
          class="h-8 rounded-full px-3.5 text-xs font-semibold"
          @click="openCreateForm"
        >
          <Plus class="size-3.5" />
          {{ $t('business.addBusiness') }}
        </UiButton>
      </div>

      <!-- No View Permission State -->
      <div
        v-if="!canViewBusinesses"
        class="mt-6 flex flex-col items-center justify-center rounded-2xl border border-border bg-muted/30 px-6 py-14 text-center"
      >
        <Lock class="size-8 text-muted-foreground" />
        <p class="mt-3 text-base font-semibold text-foreground">
          {{ $t('business.noViewPermission') }}
        </p>
        <p class="mt-1 max-w-sm text-sm text-muted-foreground">
          Your account role does not currently have the <code class="rounded bg-muted px-1.5 py-0.5 text-xs">view businesses</code> permission.
        </p>
      </div>

      <!-- Error State -->
      <div
        v-else-if="errorMessage"
        class="mt-6 flex flex-col items-center justify-center rounded-2xl border border-destructive/30 bg-destructive/10 px-6 py-10 text-center"
      >
        <AlertCircle class="size-8 text-destructive" />
        <p class="mt-3 text-sm font-semibold text-destructive">
          {{ errorMessage }}
        </p>
        <UiButton
          variant="brand"
          size="sm"
          class="mt-4"
          @click="loadBusinesses(currentPage)"
        >
          <RefreshCw class="size-3.5" />
          {{ $t('common.tryAgain') }}
        </UiButton>
      </div>

      <!-- Loading Skeleton -->
      <div
        v-else-if="isLoading"
        class="mt-5 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3"
      >
        <UiCard
          v-for="n in 6"
          :key="n"
          class="overflow-hidden pt-0"
        >
          <UiSkeleton class="h-44 w-full rounded-none" />
          <UiCardHeader class="space-y-2.5">
            <div class="flex items-center justify-between gap-2">
              <div class="flex items-center gap-1.5">
                <UiSkeleton class="h-5 w-20 rounded-full" />
                <UiSkeleton class="h-5 w-24 rounded-full" />
              </div>
              <UiSkeleton class="h-5 w-14 rounded-full" />
            </div>
            <UiSkeleton class="h-5 w-3/4 rounded-lg" />
            <UiSkeleton class="h-3.5 w-5/6 rounded-md" />
          </UiCardHeader>
          <UiCardContent class="space-y-2">
            <UiSkeleton class="h-3.5 w-1/2 rounded-md" />
            <UiSkeleton class="h-3.5 w-1/3 rounded-md" />
          </UiCardContent>
          <UiCardFooter class="justify-between border-t border-border/60 pt-3">
            <UiSkeleton class="h-8 w-24 rounded-full" />
            <div class="flex items-center gap-1.5">
              <UiSkeleton class="h-8 w-14 rounded-full" />
              <UiSkeleton class="h-8 w-16 rounded-full" />
            </div>
          </UiCardFooter>
        </UiCard>
      </div>

      <!-- Clean 3-Column Business Cards Grid -->
      <div
        v-else-if="filteredBusinesses.length > 0"
        class="animate-stagger mt-5 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3"
      >
        <UiCard
          v-for="biz in filteredBusinesses"
          :key="biz.id"
          class="justify-between overflow-hidden pt-0 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md"
        >
          <!-- Business Cover Photo -->
          <div class="relative h-44 w-full overflow-hidden bg-muted">
            <component
              :is="canPreviewBusinesses ? NuxtLink : 'div'"
              :to="canPreviewBusinesses ? `/businesses/${biz.id}` : undefined"
              class="block size-full"
            >
              <img
                :src="getBusinessCoverImage(biz)"
                :alt="biz.name"
                loading="lazy"
                class="size-full object-cover transition-transform duration-300 hover:scale-105"
              />
            </component>
            <div class="absolute top-2.5 right-2.5 z-10">
              <CommonFavoriteButton
                type="business"
                :id="biz.id"
                :initial-favorited="biz.is_favorited"
                :initial-count="biz.favorites_count"
                variant="overlay"
                show-count
              />
            </div>
            <span
              v-if="getBusinessImages(biz).length > 1"
              class="pointer-events-none absolute right-2.5 bottom-2.5 rounded-full bg-black/60 px-2.5 py-0.5 text-[11px] font-semibold text-white backdrop-blur-xs"
            >
              {{ getBusinessImages(biz).length }} {{ $t('common.photos') }}
            </span>
          </div>

          <UiCardHeader>
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div class="flex flex-wrap items-center gap-1.5">
                <UiBadge variant="brand" class="font-semibold">
                  {{ biz.category }}
                </UiBadge>
                <UiBadge v-if="biz.province?.name" variant="secondary">
                  {{ biz.province.name }}
                </UiBadge>
              </div>
              <span
                v-if="biz.status"
                class="inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold capitalize"
                :class="
                  biz.status.toLowerCase() === 'active'
                    ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                    : biz.status.toLowerCase() === 'pending'
                      ? 'border border-amber-300/80 bg-amber-50 text-amber-800 dark:border-amber-700/60 dark:bg-amber-950/50 dark:text-amber-300'
                      : 'border border-border bg-muted text-muted-foreground'
                "
              >
                {{ biz.status }}
              </span>
            </div>

            <UiCardTitle class="mt-2 text-lg">
              {{ biz.name }}
            </UiCardTitle>

            <UiCardDescription
              v-if="biz.address"
              class="flex items-start gap-1.5 text-xs"
            >
              <MapPin class="mt-0.5 size-3.5 shrink-0" />
              <span>{{ biz.address }}</span>
            </UiCardDescription>
          </UiCardHeader>

          <UiCardContent class="space-y-2 text-xs text-muted-foreground">
            <p v-if="biz.phone" class="flex items-center gap-1.5">
              <Phone class="size-3.5 shrink-0" />
              <span>{{ biz.phone }}</span>
            </p>
            <a
              v-if="biz.website"
              :href="biz.website"
              target="_blank"
              rel="noopener noreferrer"
              class="inline-flex items-center gap-1.5 font-medium text-foreground underline underline-offset-4 hover:text-muted-foreground"
            >
              <Globe class="size-3.5 shrink-0" />
              <span class="truncate">{{ $t('home.visitWebsite') }}</span>
              <ExternalLink class="size-3 shrink-0" />
            </a>
          </UiCardContent>

          <UiCardFooter
            v-if="canPreviewBusinesses || canEditRecord('businesses', biz) || canDeleteRecord('businesses', biz)"
            class="justify-between gap-2 border-t border-border/60 pt-3"
          >
            <NuxtLink v-if="canPreviewBusinesses" :to="`/businesses/${biz.id}`">
              <UiButton variant="outline" size="sm" class="h-8 px-3 text-xs font-semibold">
                {{ $t('common.viewDetails') }}
              </UiButton>
            </NuxtLink>
            <span v-else />

            <div
              v-if="canEditRecord('businesses', biz) || canDeleteRecord('businesses', biz)"
              class="flex items-center gap-1.5"
            >
              <UiButton
                v-if="canEditRecord('businesses', biz)"
                variant="ghost"
                size="sm"
                class="h-8 px-2.5 text-xs"
                @click="openEditForm(biz)"
              >
                <Pencil class="size-3.5" />
                {{ $t('common.edit') }}
              </UiButton>
              <UiButton
                v-if="canDeleteRecord('businesses', biz)"
                variant="ghost"
                size="sm"
                class="h-8 px-2.5 text-xs text-destructive hover:bg-destructive/10 hover:text-destructive"
                @click="openDeleteDialog(biz)"
              >
                <Trash2 class="size-3.5" />
                {{ $t('common.delete') }}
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
        <p class="text-base font-semibold">{{ $t('business.emptyTitle') }}</p>
        <p class="mt-1 text-sm text-muted-foreground">
          {{ $t('business.emptySubtitle') }}
        </p>
        <div class="mt-4 flex items-center gap-2">
          <UiButton variant="outline" size="sm" @click="resetFilters">
            {{ $t('common.resetFilters') }}
          </UiButton>
          <UiButton
            v-if="canCreateBusinesses"
            variant="brand"
            size="sm"
            @click="openCreateForm"
          >
            <Plus class="size-4" />
            {{ $t('business.addBusiness') }}
          </UiButton>
        </div>
      </div>

      <!-- Pagination -->
      <nav
        v-if="canViewBusinesses && !isLoading && !errorMessage && paginationMeta && paginationMeta.last_page > 1"
        aria-label="Businesses pagination"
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

      <!-- Create / Edit Business Sheet -->
      <BusinessFormSheet
        v-if="canCreateBusinesses || canEditBusinesses || isPrivilegedRole"
        v-model:open="formSheetOpen"
        :editing-business="editingBusiness"
        :province-options="formProvinceOptions"
        :default-user-id="authUser?.id ?? 1"
        :is-submitting="isSavingBusiness"
        :error-message="formError"
        :field-errors="formFieldErrors"
        @submit="handleSaveBusiness"
      />

      <!-- Delete Confirmation Modal -->
      <UiAlertDialog
        v-if="canDeleteBusinesses || isPrivilegedRole"
        v-model:open="deleteDialogOpen"
      >
        <UiAlertDialogContent>
          <UiAlertDialogHeader>
            <UiAlertDialogTitle>{{ $t('business.deleteTitle') }}</UiAlertDialogTitle>
            <UiAlertDialogDescription>
              This will permanently delete
              <span class="font-semibold text-foreground">
                {{ deletingTarget?.name }}
              </span>
              via DELETE /businesses/{{ deletingTarget?.id }}. This action cannot be undone.
            </UiAlertDialogDescription>
          </UiAlertDialogHeader>
          <UiAlertDialogFooter>
            <UiAlertDialogCancel :disabled="isDeletingBusiness">
              {{ $t('common.cancel') }}
            </UiAlertDialogCancel>
            <UiButton
              variant="default"
              class="bg-destructive text-white hover:bg-destructive/90"
              :disabled="isDeletingBusiness"
              @click="handleConfirmDelete"
            >
              <Loader2 v-if="isDeletingBusiness" class="size-4 animate-spin" />
              {{ isDeletingBusiness ? $t('common.deleting') : $t('common.delete') }}
            </UiButton>
          </UiAlertDialogFooter>
        </UiAlertDialogContent>
      </UiAlertDialog>
    </main>

    <LayoutAppFooter />
  </div>
</template>
