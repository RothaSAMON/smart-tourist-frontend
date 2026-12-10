<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import {
  AlertCircle,
  ArrowUpRight,
  Building2,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Compass,
  DollarSign,
  Heart,
  Loader2,
  MapPin,
  MessageCircle,
  Pencil,
  Plus,
  RefreshCw,
  Sparkles,
  Trash2,
} from '@lucide/vue'
import {
  DEFAULT_ATTRACTION_IMAGE,
  getAttractionImages,
} from '@/composables/useAttractionsApi'
import { getBusinessCoverImage } from '@/composables/useBusinessesApi'
import { getPostImages } from '@/composables/usePostsApi'
import type {
  ApiAttraction,
  ApiPaginationMeta,
  AttractionMutationPayload,
} from '@/types/attraction-api'
import type { ApiBusiness, BusinessMutationPayload } from '@/types/business-api'
import type {
  ApiItinerary,
  CreateItineraryPayload,
  UpdateItineraryPayload,
} from '@/types/itinerary-api'
import type { ApiPost, PostMutationPayload } from '@/types/post-api'

type ContentTabKey = 'businesses' | 'attractions' | 'posts' | 'itineraries'

const { t } = useI18n()
const { user: authUser, isAuthenticated } = useAuth()
const {
  permissionsLoaded,
  isPrivilegedRole,
  isRecordOwner,
  canEditRecord,
  canDeleteRecord,
  canCreateBusinesses,
  canEditBusinesses,
  canDeleteBusinesses,
  canCreateAttractions,
  canEditAttractions,
  canDeleteAttractions,
  canCreatePosts,
  canEditPosts,
  canDeletePosts,
  canCreateItineraries,
  canEditItineraries,
  canDeleteItineraries,
} = usePermissions()

const { provinces: apiProvinces, fetchProvinces } = useProvincesApi()
const { categories: apiCategories, fetchCategories } = useCategoriesApi()
const {
  fetchBusinesses,
  createBusiness,
  updateBusiness,
  deleteBusiness,
} = useBusinessesApi()
const {
  fetchAttractions,
  createAttraction,
  updateAttraction,
  deleteAttraction,
} = useAttractionsApi()
const {
  fetchPosts,
  createPost,
  updatePost,
  deletePost,
} = usePostsApi()
const {
  fetchItineraries,
  createItinerary,
  updateItinerary,
  deleteItinerary,
} = useItinerariesApi()

// Only show tabs where the user can create, edit, or delete (or is Admin/Developer)
const visibleTabs = computed(() => {
  const tabs: { key: ContentTabKey; label: string; icon: typeof Building2 }[] = []

  if (
    canCreateBusinesses.value ||
    canEditBusinesses.value ||
    canDeleteBusinesses.value ||
    isPrivilegedRole.value
  ) {
    tabs.push({
      key: 'businesses',
      label: t('profile.myBusinesses'),
      icon: Building2,
    })
  }

  if (
    canCreateAttractions.value ||
    canEditAttractions.value ||
    canDeleteAttractions.value ||
    isPrivilegedRole.value
  ) {
    tabs.push({
      key: 'attractions',
      label: t('profile.myAttractions'),
      icon: Compass,
    })
  }

  if (
    canCreatePosts.value ||
    canEditPosts.value ||
    canDeletePosts.value ||
    isPrivilegedRole.value
  ) {
    tabs.push({
      key: 'posts',
      label: t('profile.myPosts'),
      icon: Sparkles,
    })
  }

  if (
    canCreateItineraries.value ||
    canEditItineraries.value ||
    canDeleteItineraries.value ||
    isPrivilegedRole.value
  ) {
    tabs.push({
      key: 'itineraries',
      label: t('profile.myTrips'),
      icon: Calendar,
    })
  }

  return tabs
})

const activeTab = ref<ContentTabKey>('businesses')

const PAGE_SIZE = 4

// Data stores
const myBusinesses = ref<ApiBusiness[]>([])
const myAttractions = ref<ApiAttraction[]>([])
const allAttractionsCatalog = ref<ApiAttraction[]>([])
const myPosts = ref<ApiPost[]>([])
const postsMeta = ref<ApiPaginationMeta | null>(null)
const myItineraries = ref<ApiItinerary[]>([])

// Pagination state per tab
const pageState = ref<Record<ContentTabKey, number>>({
  businesses: 1,
  attractions: 1,
  posts: 1,
  itineraries: 1,
})

const businessesTotalPages = computed(() =>
  Math.max(1, Math.ceil(myBusinesses.value.length / PAGE_SIZE)),
)
const paginatedBusinesses = computed(() => {
  const start = (pageState.value.businesses - 1) * PAGE_SIZE
  return myBusinesses.value.slice(start, start + PAGE_SIZE)
})

const attractionsTotalPages = computed(() =>
  Math.max(1, Math.ceil(myAttractions.value.length / PAGE_SIZE)),
)
const paginatedAttractions = computed(() => {
  const start = (pageState.value.attractions - 1) * PAGE_SIZE
  return myAttractions.value.slice(start, start + PAGE_SIZE)
})

const postsTotalPages = computed(() =>
  Math.max(1, postsMeta.value?.last_page ?? 1),
)

const itinerariesTotalPages = computed(() =>
  Math.max(1, Math.ceil(myItineraries.value.length / PAGE_SIZE)),
)
const paginatedItineraries = computed(() => {
  const start = (pageState.value.itineraries - 1) * PAGE_SIZE
  return myItineraries.value.slice(start, start + PAGE_SIZE)
})

const activeCurrentPage = computed(() => pageState.value[activeTab.value])
const activeTotalPages = computed(() => {
  if (activeTab.value === 'businesses') return businessesTotalPages.value
  if (activeTab.value === 'attractions') return attractionsTotalPages.value
  if (activeTab.value === 'posts') return postsTotalPages.value
  return itinerariesTotalPages.value
})
const activePageNumbers = computed(() =>
  Array.from({ length: activeTotalPages.value }, (_, i) => i + 1),
)

function goToTabPage(page: number) {
  const tab = activeTab.value
  if (page < 1 || page > activeTotalPages.value || page === pageState.value[tab]) {
    return
  }
  pageState.value[tab] = page
  if (tab === 'posts') {
    loadMyPosts(true, page)
  }
}

// Loading & loaded flags per tab
const loadingState = ref<Record<ContentTabKey, boolean>>({
  businesses: false,
  attractions: false,
  posts: false,
  itineraries: false,
})
const loadedState = ref<Record<ContentTabKey, boolean>>({
  businesses: false,
  attractions: false,
  posts: false,
  itineraries: false,
})
const errorState = ref<Record<ContentTabKey, string>>({
  businesses: '',
  attractions: '',
  posts: '',
  itineraries: '',
})

const actionBanner = ref('')
function showBanner(msg: string) {
  actionBanner.value = msg
  setTimeout(() => {
    if (actionBanner.value === msg) actionBanner.value = ''
  }, 3500)
}

// Form sheets
const businessSheetOpen = ref(false)
const editingBusiness = ref<ApiBusiness | null>(null)
const isSavingBusiness = ref(false)
const businessFormError = ref('')
const businessFieldErrors = ref<Record<string, string[]>>({})

const attractionSheetOpen = ref(false)
const editingAttraction = ref<ApiAttraction | null>(null)
const isSavingAttraction = ref(false)
const attractionFormError = ref('')

const postSheetOpen = ref(false)
const editingPost = ref<ApiPost | null>(null)
const isSavingPost = ref(false)
const postFormError = ref('')

const itinerarySheetOpen = ref(false)
const editingItinerary = ref<ApiItinerary | null>(null)
const isSavingItinerary = ref(false)
const itineraryFormError = ref('')

// Unified delete dialog
const deleteDialogOpen = ref(false)
const isDeleting = ref(false)
const deleteTarget = ref<{
  type: ContentTabKey
  id: number
  label: string
} | null>(null)

// Select options for sheets
const provinceOptions = computed(() =>
  apiProvinces.value.map((p) => ({ value: String(p.id), label: p.name })),
)
const categoryOptions = computed(() =>
  apiCategories.value.map((c) => ({ value: String(c.id), label: c.name })),
)
const attractionOptions = computed(() =>
  allAttractionsCatalog.value.map((a) => ({
    value: String(a.id),
    label: a.province?.name ? `${a.name} (${a.province.name})` : a.name,
  })),
)

// Fetchers
async function loadMyBusinesses(force = false) {
  if (!isAuthenticated.value || !authUser.value) return
  if (loadedState.value.businesses && !force) return
  loadingState.value.businesses = true
  errorState.value.businesses = ''
  try {
    const userId = authUser.value.id
    const first = await fetchBusinesses(1, { user_id: userId })
    const all: ApiBusiness[] = Array.isArray(first?.items) ? [...first.items] : []
    const lastPage = Math.min(first?.meta?.last_page ?? 1, 5)
    if (lastPage > 1) {
      const rest = await Promise.allSettled(
        Array.from({ length: lastPage - 1 }, (_, i) =>
          fetchBusinesses(i + 2, { user_id: userId }),
        ),
      )
      for (const r of rest) {
        if (r.status === 'fulfilled' && Array.isArray(r.value?.items)) {
          all.push(...r.value.items)
        }
      }
    }
    myBusinesses.value = all.filter((b) => isRecordOwner(b))
    loadedState.value.businesses = true
  } catch (err) {
    const fetchErr = err as { data?: { message?: string }; message?: string }
    errorState.value.businesses =
      fetchErr?.data?.message || fetchErr?.message || 'Unable to load your businesses.'
  } finally {
    loadingState.value.businesses = false
  }
}

async function loadMyAttractions(force = false) {
  if (!isAuthenticated.value || !authUser.value) return
  if (loadedState.value.attractions && !force) return
  loadingState.value.attractions = true
  errorState.value.attractions = ''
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
    allAttractionsCatalog.value = all
    myAttractions.value = all.filter((a) => isRecordOwner(a))
    loadedState.value.attractions = true
  } catch (err) {
    const fetchErr = err as { data?: { message?: string }; message?: string }
    errorState.value.attractions =
      fetchErr?.data?.message || fetchErr?.message || 'Unable to load your attractions.'
  } finally {
    loadingState.value.attractions = false
  }
}

async function loadMyPosts(force = false, page = pageState.value.posts) {
  if (!isAuthenticated.value || !authUser.value?.id) return
  if (loadedState.value.posts && !force) return
  loadingState.value.posts = true
  errorState.value.posts = ''
  try {
    const res = await fetchPosts({
      user_id: authUser.value.id,
      page,
      per_page: PAGE_SIZE,
    })
    myPosts.value = Array.isArray(res?.items) ? res.items : []
    postsMeta.value = res?.meta ?? null
    pageState.value.posts = res?.meta?.current_page ?? page
    loadedState.value.posts = true
  } catch (err) {
    const fetchErr = err as { data?: { message?: string }; message?: string }
    errorState.value.posts =
      fetchErr?.data?.message || fetchErr?.message || 'Unable to load your posts.'
  } finally {
    loadingState.value.posts = false
  }
}

async function loadMyItineraries(force = false) {
  if (!isAuthenticated.value || !authUser.value) return
  if (loadedState.value.itineraries && !force) return
  loadingState.value.itineraries = true
  errorState.value.itineraries = ''
  try {
    const res = await fetchItineraries({ page: 1 })
    const items = Array.isArray(res?.items) ? res.items : []
    myItineraries.value = items.filter((trip) => isRecordOwner(trip))
    loadedState.value.itineraries = true
  } catch (err) {
    const fetchErr = err as { data?: { message?: string }; message?: string }
    errorState.value.itineraries =
      fetchErr?.data?.message || fetchErr?.message || 'Unable to load your trips.'
  } finally {
    loadingState.value.itineraries = false
  }
}

async function ensureCatalogOptions() {
  await Promise.allSettled([
    fetchProvinces(),
    fetchCategories(),
    allAttractionsCatalog.value.length === 0
      ? fetchAttractions(1).then((r) => {
          if (Array.isArray(r?.raw)) allAttractionsCatalog.value = r.raw
        })
      : Promise.resolve(),
  ])
}

function loadActiveTab(force = false) {
  if (activeTab.value === 'businesses') loadMyBusinesses(force)
  else if (activeTab.value === 'attractions') loadMyAttractions(force)
  else if (activeTab.value === 'posts') loadMyPosts(force)
  else if (activeTab.value === 'itineraries') loadMyItineraries(force)
}

// Sync activeTab when visibleTabs updates (e.g. after /me permissions load)
watch(
  visibleTabs,
  (tabs) => {
    if (tabs.length === 0) return
    if (!tabs.some((t) => t.key === activeTab.value)) {
      activeTab.value = tabs[0]!.key
    }
    loadActiveTab()
  },
  { immediate: true },
)

watch(activeTab, () => {
  loadActiveTab()
})

onMounted(() => {
  if (visibleTabs.value.length > 0) {
    loadActiveTab()
  }
})

// Business handlers
async function openCreateBusiness() {
  await ensureCatalogOptions()
  editingBusiness.value = null
  businessFormError.value = ''
  businessFieldErrors.value = {}
  businessSheetOpen.value = true
}

async function openEditBusiness(biz: ApiBusiness) {
  await ensureCatalogOptions()
  editingBusiness.value = biz
  businessFormError.value = ''
  businessFieldErrors.value = {}
  businessSheetOpen.value = true
}

async function handleSaveBusiness(payload: BusinessMutationPayload) {
  if (isSavingBusiness.value) return
  isSavingBusiness.value = true
  businessFormError.value = ''
  businessFieldErrors.value = {}
  try {
    if (editingBusiness.value) {
      await updateBusiness(editingBusiness.value.id, payload)
      showBanner(`Updated "${payload.name}" successfully.`)
    } else {
      await createBusiness(payload)
      showBanner(`Created "${payload.name}" successfully.`)
    }
    businessSheetOpen.value = false
    await loadMyBusinesses(true)
  } catch (err) {
    const fetchErr = err as {
      data?: { message?: string; errors?: Record<string, string[]> }
      response?: { _data?: { message?: string; errors?: Record<string, string[]> } }
      message?: string
    }
    const responseData = fetchErr?.data ?? fetchErr?.response?._data
    if (responseData?.errors && typeof responseData.errors === 'object') {
      businessFieldErrors.value = responseData.errors
    }
    const firstFieldErr = responseData?.errors
      ? Object.values(responseData.errors).flat()[0]
      : ''
    businessFormError.value =
      responseData?.message ||
      firstFieldErr ||
      fetchErr?.message ||
      'Failed to save business.'
  } finally {
    isSavingBusiness.value = false
  }
}

// Attraction handlers
async function openCreateAttraction() {
  await ensureCatalogOptions()
  editingAttraction.value = null
  attractionFormError.value = ''
  attractionSheetOpen.value = true
}

async function openEditAttraction(attr: ApiAttraction) {
  await ensureCatalogOptions()
  editingAttraction.value = attr
  attractionFormError.value = ''
  attractionSheetOpen.value = true
}

async function handleSaveAttraction(payload: AttractionMutationPayload) {
  if (isSavingAttraction.value) return
  isSavingAttraction.value = true
  attractionFormError.value = ''
  try {
    if (editingAttraction.value) {
      await updateAttraction(editingAttraction.value.id, payload)
      showBanner(`Updated "${payload.name}" successfully.`)
    } else {
      await createAttraction(payload)
      showBanner(`Created "${payload.name}" successfully.`)
    }
    attractionSheetOpen.value = false
    await loadMyAttractions(true)
  } catch (err) {
    const fetchErr = err as { data?: { message?: string }; message?: string }
    attractionFormError.value =
      fetchErr?.data?.message || fetchErr?.message || 'Failed to save attraction.'
  } finally {
    isSavingAttraction.value = false
  }
}

// Post handlers
async function openCreatePost() {
  await ensureCatalogOptions()
  editingPost.value = null
  postFormError.value = ''
  postSheetOpen.value = true
}

async function openEditPost(post: ApiPost) {
  await ensureCatalogOptions()
  editingPost.value = post
  postFormError.value = ''
  postSheetOpen.value = true
}

async function handleSavePost(payload: PostMutationPayload) {
  if (isSavingPost.value) return
  isSavingPost.value = true
  postFormError.value = ''
  try {
    if (editingPost.value) {
      await updatePost(editingPost.value.id, payload)
      showBanner('Post updated successfully.')
    } else {
      await createPost(payload)
      showBanner('Post published successfully.')
    }
    postSheetOpen.value = false
    await loadMyPosts(true)
  } catch (err) {
    const fetchErr = err as { data?: { message?: string }; message?: string }
    postFormError.value =
      fetchErr?.data?.message || fetchErr?.message || 'Failed to save post.'
  } finally {
    isSavingPost.value = false
  }
}

// Itinerary handlers
async function openCreateItinerary() {
  await ensureCatalogOptions()
  editingItinerary.value = null
  itineraryFormError.value = ''
  itinerarySheetOpen.value = true
}

async function openEditItinerary(trip: ApiItinerary) {
  await ensureCatalogOptions()
  editingItinerary.value = trip
  itineraryFormError.value = ''
  itinerarySheetOpen.value = true
}

async function handleCreateItinerary(payload: CreateItineraryPayload) {
  if (isSavingItinerary.value) return
  isSavingItinerary.value = true
  itineraryFormError.value = ''
  try {
    await createItinerary(payload)
    itinerarySheetOpen.value = false
    showBanner(`Created "${payload.title}" successfully.`)
    await loadMyItineraries(true)
  } catch (err) {
    const fetchErr = err as { data?: { message?: string }; message?: string }
    itineraryFormError.value =
      fetchErr?.data?.message || fetchErr?.message || 'Failed to create trip.'
  } finally {
    isSavingItinerary.value = false
  }
}

async function handleUpdateItinerary(payload: UpdateItineraryPayload) {
  if (!editingItinerary.value || isSavingItinerary.value) return
  isSavingItinerary.value = true
  itineraryFormError.value = ''
  try {
    await updateItinerary(editingItinerary.value.id, payload)
    itinerarySheetOpen.value = false
    showBanner(`Updated "${payload.title || editingItinerary.value.title}" successfully.`)
    await loadMyItineraries(true)
  } catch (err) {
    const fetchErr = err as { data?: { message?: string }; message?: string }
    itineraryFormError.value =
      fetchErr?.data?.message || fetchErr?.message || 'Failed to update trip.'
  } finally {
    isSavingItinerary.value = false
  }
}

// Delete handler
function askDelete(type: ContentTabKey, id: number, label: string) {
  deleteTarget.value = { type, id, label }
  deleteDialogOpen.value = true
}

async function handleConfirmDelete() {
  if (!deleteTarget.value || isDeleting.value) return
  isDeleting.value = true
  try {
    const { type, id, label } = deleteTarget.value
    if (type === 'businesses') {
      await deleteBusiness(id)
      myBusinesses.value = myBusinesses.value.filter((b) => b.id !== id)
      pageState.value.businesses = Math.min(
        pageState.value.businesses,
        businessesTotalPages.value,
      )
    } else if (type === 'attractions') {
      await deleteAttraction(id)
      myAttractions.value = myAttractions.value.filter((a) => a.id !== id)
      pageState.value.attractions = Math.min(
        pageState.value.attractions,
        attractionsTotalPages.value,
      )
    } else if (type === 'posts') {
      await deletePost(id)
      const nextPage =
        myPosts.value.length <= 1 && pageState.value.posts > 1
          ? pageState.value.posts - 1
          : pageState.value.posts
      await loadMyPosts(true, nextPage)
    } else if (type === 'itineraries') {
      await deleteItinerary(id)
      myItineraries.value = myItineraries.value.filter((i) => i.id !== id)
      pageState.value.itineraries = Math.min(
        pageState.value.itineraries,
        itinerariesTotalPages.value,
      )
    }
    deleteDialogOpen.value = false
    deleteTarget.value = null
    showBanner(`Deleted "${label}" successfully.`)
  } catch (err) {
    deleteDialogOpen.value = false
    const fetchErr = err as { data?: { message?: string }; message?: string }
    errorState.value[activeTab.value] =
      fetchErr?.data?.message || fetchErr?.message || 'Failed to delete item.'
  } finally {
    isDeleting.value = false
  }
}

function formatBudget(value: number | string | null | undefined): string {
  const num = Number(value ?? 0)
  if (!Number.isFinite(num)) return '$0'
  return `$${num.toLocaleString('en-US', {
    minimumFractionDigits: num % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  })}`
}
</script>

<template>
  <!-- Initial Permissions Loading Skeleton -->
  <section v-if="isAuthenticated && !permissionsLoaded" class="space-y-4">
    <div class="space-y-1.5">
      <UiSkeleton class="h-7 w-40 rounded-lg" />
      <UiSkeleton class="h-4 w-72 rounded-md" />
    </div>
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div class="flex items-center gap-1.5 rounded-xl bg-muted/60 p-1">
        <UiSkeleton class="h-8 w-28 rounded-lg" />
        <UiSkeleton class="h-8 w-24 rounded-lg" />
      </div>
      <UiSkeleton class="h-9 w-28 rounded-full" />
    </div>
    <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <UiCard v-for="n in 2" :key="n" class="overflow-hidden pt-0">
        <UiSkeleton class="h-36 w-full rounded-none" />
        <UiCardHeader class="space-y-2 pb-2">
          <div class="flex items-center gap-1.5">
            <UiSkeleton class="h-5 w-20 rounded-full" />
            <UiSkeleton class="h-5 w-24 rounded-full" />
          </div>
          <UiSkeleton class="h-5 w-3/4 rounded-md" />
          <UiSkeleton class="h-3.5 w-5/6 rounded-md" />
        </UiCardHeader>
        <UiCardFooter class="justify-between border-t border-border/60 pt-3">
          <UiSkeleton class="h-8 w-24 rounded-full" />
          <div class="flex items-center gap-1.5">
            <UiSkeleton class="h-8 w-14 rounded-full" />
            <UiSkeleton class="h-8 w-16 rounded-full" />
          </div>
        </UiCardFooter>
      </UiCard>
    </div>
  </section>

  <section v-else-if="visibleTabs.length > 0" class="space-y-4">
    <div class="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
      <div>
        <h2 class="text-xl font-bold tracking-tight">
          {{ $t('profile.myContentTitle') }}
        </h2>
        <p class="mt-0.5 text-sm text-muted-foreground">
          {{ $t('profile.myContentSubtitle') }}
        </p>
      </div>
    </div>

    <!-- Action Success Banner -->
    <div
      v-if="actionBanner"
      class="flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-800 dark:border-emerald-800/60 dark:bg-emerald-950/40 dark:text-emerald-300"
    >
      <CheckCircle2 class="size-4 shrink-0" />
      <span>{{ actionBanner }}</span>
    </div>

    <UiTabs v-model="activeTab" class="space-y-4">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <UiTabsList class="flex h-auto flex-wrap gap-1 p-1">
          <UiTabsTrigger
            v-for="tab in visibleTabs"
            :key="tab.key"
            :value="tab.key"
            class="gap-1.5 text-xs sm:text-sm"
          >
            <component :is="tab.icon" class="size-3.5" />
            <span>{{ tab.label }}</span>
          </UiTabsTrigger>
        </UiTabsList>

        <!-- Contextual Create Button -->
        <UiButton
          v-if="activeTab === 'businesses' && canCreateBusinesses"
          variant="brand"
          size="sm"
          class="font-semibold"
          @click="openCreateBusiness"
        >
          <Plus class="size-4" />
          {{ $t('business.addBusiness') }}
        </UiButton>
        <UiButton
          v-else-if="activeTab === 'attractions' && canCreateAttractions"
          variant="brand"
          size="sm"
          class="font-semibold"
          @click="openCreateAttraction"
        >
          <Plus class="size-4" />
          {{ $t('explore.addAttraction') }}
        </UiButton>
        <UiButton
          v-else-if="activeTab === 'posts' && canCreatePosts"
          variant="brand"
          size="sm"
          class="font-semibold"
          @click="openCreatePost"
        >
          <Plus class="size-4" />
          {{ $t('community.publishMoment') }}
        </UiButton>
        <UiButton
          v-else-if="activeTab === 'itineraries' && canCreateItineraries"
          variant="brand"
          size="sm"
          class="font-semibold"
          @click="openCreateItinerary"
        >
          <Plus class="size-4" />
          {{ $t('planner.newTrip') }}
        </UiButton>
      </div>

      <!-- TAB 1: MY BUSINESSES -->
      <UiTabsContent value="businesses" class="mt-0">
        <div
          v-if="errorState.businesses"
          class="flex flex-col items-center rounded-2xl border border-destructive/30 bg-destructive/10 px-6 py-8 text-center"
        >
          <AlertCircle class="size-6 text-destructive" />
          <p class="mt-2 text-xs font-semibold text-destructive">
            {{ errorState.businesses }}
          </p>
          <UiButton variant="brand" size="sm" class="mt-3" @click="loadMyBusinesses(true)">
            <RefreshCw class="size-3.5" />
            {{ $t('common.retry') }}
          </UiButton>
        </div>

        <div
          v-else-if="loadingState.businesses || !loadedState.businesses"
          class="grid grid-cols-1 gap-4 sm:grid-cols-2"
        >
          <UiCard v-for="n in 4" :key="n" class="overflow-hidden pt-0">
            <UiSkeleton class="h-36 w-full rounded-none" />
            <UiCardHeader class="space-y-2 pb-2">
              <div class="flex items-center gap-1.5">
                <UiSkeleton class="h-5 w-20 rounded-full" />
                <UiSkeleton class="h-5 w-24 rounded-full" />
              </div>
              <UiSkeleton class="h-5 w-3/4 rounded-md" />
              <UiSkeleton class="h-3.5 w-5/6 rounded-md" />
            </UiCardHeader>
            <UiCardFooter class="justify-between border-t border-border/60 pt-3">
              <UiSkeleton class="h-8 w-24 rounded-full" />
              <div class="flex items-center gap-1.5">
                <UiSkeleton class="h-8 w-14 rounded-full" />
                <UiSkeleton class="h-8 w-16 rounded-full" />
              </div>
            </UiCardFooter>
          </UiCard>
        </div>

        <div
          v-else-if="myBusinesses.length > 0"
          class="animate-stagger grid grid-cols-1 gap-4 sm:grid-cols-2"
        >
          <UiCard
            v-for="biz in paginatedBusinesses"
            :key="biz.id"
            class="justify-between overflow-hidden pt-0"
          >
            <NuxtLink
              :to="`/businesses/${biz.id}`"
              class="block h-36 w-full overflow-hidden bg-muted"
            >
              <img
                :src="getBusinessCoverImage(biz)"
                :alt="biz.name"
                loading="lazy"
                class="size-full object-cover transition-transform duration-300 hover:scale-105"
              />
            </NuxtLink>
            <UiCardHeader class="pb-2">
              <div class="flex flex-wrap items-center justify-between gap-1.5">
                <div class="flex flex-wrap items-center gap-1.5">
                  <UiBadge variant="brand" class="text-[11px] font-semibold">
                    {{ biz.category }}
                  </UiBadge>
                  <UiBadge v-if="biz.province?.name" variant="secondary" class="text-[11px]">
                    {{ biz.province.name }}
                  </UiBadge>
                </div>
                <span
                  v-if="biz.status"
                  class="inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold capitalize"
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
              <UiCardTitle class="mt-1.5 line-clamp-1 text-base">
                {{ biz.name }}
              </UiCardTitle>
              <UiCardDescription v-if="biz.address" class="line-clamp-1 text-xs">
                {{ biz.address }}
              </UiCardDescription>
            </UiCardHeader>
            <UiCardFooter class="justify-between border-t border-border/60 pt-3">
              <NuxtLink :to="`/businesses/${biz.id}`">
                <UiButton variant="outline" size="sm" class="h-8 gap-1 text-xs font-semibold">
                  {{ $t('common.viewDetails') }}
                  <ArrowUpRight class="size-3.5" />
                </UiButton>
              </NuxtLink>
              <div class="flex items-center gap-1">
                <UiButton
                  v-if="canEditRecord('businesses', biz)"
                  variant="ghost"
                  size="sm"
                  class="h-8 px-2.5 text-xs"
                  @click="openEditBusiness(biz)"
                >
                  <Pencil class="size-3.5" />
                  {{ $t('common.edit') }}
                </UiButton>
                <UiButton
                  v-if="canDeleteRecord('businesses', biz)"
                  variant="ghost"
                  size="sm"
                  class="h-8 px-2.5 text-xs text-destructive hover:bg-destructive/10 hover:text-destructive"
                  @click="askDelete('businesses', biz.id, biz.name)"
                >
                  <Trash2 class="size-3.5" />
                  {{ $t('common.delete') }}
                </UiButton>
              </div>
            </UiCardFooter>
          </UiCard>
        </div>

        <div
          v-else
          class="flex flex-col items-center rounded-2xl border border-dashed border-border py-12 text-center"
        >
          <Building2 class="size-7 text-muted-foreground/70" />
          <p class="mt-2.5 text-sm font-semibold">{{ $t('profile.noBusinessesYet') }}</p>
          <UiButton
            v-if="canCreateBusinesses"
            variant="brand"
            size="sm"
            class="mt-4 font-semibold"
            @click="openCreateBusiness"
          >
            <Plus class="size-4" />
            {{ $t('business.addBusiness') }}
          </UiButton>
        </div>
      </UiTabsContent>

      <!-- TAB 2: MY ATTRACTIONS -->
      <UiTabsContent value="attractions" class="mt-0">
        <div
          v-if="errorState.attractions"
          class="flex flex-col items-center rounded-2xl border border-destructive/30 bg-destructive/10 px-6 py-8 text-center"
        >
          <AlertCircle class="size-6 text-destructive" />
          <p class="mt-2 text-xs font-semibold text-destructive">
            {{ errorState.attractions }}
          </p>
          <UiButton variant="brand" size="sm" class="mt-3" @click="loadMyAttractions(true)">
            <RefreshCw class="size-3.5" />
            {{ $t('common.retry') }}
          </UiButton>
        </div>

        <div
          v-else-if="loadingState.attractions || !loadedState.attractions"
          class="grid grid-cols-1 gap-4 sm:grid-cols-2"
        >
          <UiCard v-for="n in 4" :key="n" class="overflow-hidden pt-0">
            <UiSkeleton class="h-36 w-full rounded-none" />
            <UiCardHeader class="space-y-2 pb-2">
              <div class="flex items-center gap-1.5">
                <UiSkeleton class="h-5 w-20 rounded-full" />
                <UiSkeleton class="h-5 w-24 rounded-full" />
              </div>
              <UiSkeleton class="h-5 w-3/4 rounded-md" />
              <UiSkeleton class="h-3.5 w-full rounded-md" />
              <UiSkeleton class="h-3.5 w-2/3 rounded-md" />
            </UiCardHeader>
            <UiCardFooter class="justify-between border-t border-border/60 pt-3">
              <UiSkeleton class="h-8 w-24 rounded-full" />
              <div class="flex items-center gap-1.5">
                <UiSkeleton class="h-8 w-14 rounded-full" />
                <UiSkeleton class="h-8 w-16 rounded-full" />
              </div>
            </UiCardFooter>
          </UiCard>
        </div>

        <div
          v-else-if="myAttractions.length > 0"
          class="animate-stagger grid grid-cols-1 gap-4 sm:grid-cols-2"
        >
          <UiCard
            v-for="attr in paginatedAttractions"
            :key="attr.id"
            class="justify-between overflow-hidden pt-0"
          >
            <NuxtLink
              :to="`/attractions/${attr.id}`"
              class="block h-36 w-full overflow-hidden bg-muted"
            >
              <img
                :src="getAttractionImages(attr)[0] || DEFAULT_ATTRACTION_IMAGE"
                :alt="attr.name"
                loading="lazy"
                class="size-full object-cover transition-transform duration-300 hover:scale-105"
              />
            </NuxtLink>
            <UiCardHeader class="pb-2">
              <div class="flex flex-wrap items-center gap-1.5">
                <UiBadge v-if="attr.category?.name" variant="brand" class="text-[11px] font-semibold">
                  {{ attr.category.name }}
                </UiBadge>
                <UiBadge v-if="attr.province?.name" variant="secondary" class="text-[11px]">
                  {{ attr.province.name }}
                </UiBadge>
              </div>
              <UiCardTitle class="mt-1.5 line-clamp-1 text-base">
                {{ attr.name }}
              </UiCardTitle>
              <UiCardDescription v-if="attr.description" class="line-clamp-2 text-xs">
                {{ attr.description }}
              </UiCardDescription>
            </UiCardHeader>
            <UiCardFooter class="justify-between border-t border-border/60 pt-3">
              <NuxtLink :to="`/attractions/${attr.id}`">
                <UiButton variant="outline" size="sm" class="h-8 gap-1 text-xs font-semibold">
                  {{ $t('common.viewDetails') }}
                  <ArrowUpRight class="size-3.5" />
                </UiButton>
              </NuxtLink>
              <div class="flex items-center gap-1">
                <UiButton
                  v-if="canEditRecord('attractions', attr)"
                  variant="ghost"
                  size="sm"
                  class="h-8 px-2.5 text-xs"
                  @click="openEditAttraction(attr)"
                >
                  <Pencil class="size-3.5" />
                  {{ $t('common.edit') }}
                </UiButton>
                <UiButton
                  v-if="canDeleteRecord('attractions', attr)"
                  variant="ghost"
                  size="sm"
                  class="h-8 px-2.5 text-xs text-destructive hover:bg-destructive/10 hover:text-destructive"
                  @click="askDelete('attractions', attr.id, attr.name)"
                >
                  <Trash2 class="size-3.5" />
                  {{ $t('common.delete') }}
                </UiButton>
              </div>
            </UiCardFooter>
          </UiCard>
        </div>

        <div
          v-else
          class="flex flex-col items-center rounded-2xl border border-dashed border-border py-12 text-center"
        >
          <Compass class="size-7 text-muted-foreground/70" />
          <p class="mt-2.5 text-sm font-semibold">{{ $t('profile.noAttractionsYet') }}</p>
          <UiButton
            v-if="canCreateAttractions"
            variant="brand"
            size="sm"
            class="mt-4 font-semibold"
            @click="openCreateAttraction"
          >
            <Plus class="size-4" />
            {{ $t('explore.addAttraction') }}
          </UiButton>
        </div>
      </UiTabsContent>

      <!-- TAB 3: MY POSTS -->
      <UiTabsContent value="posts" class="mt-0">
        <div
          v-if="errorState.posts"
          class="flex flex-col items-center rounded-2xl border border-destructive/30 bg-destructive/10 px-6 py-8 text-center"
        >
          <AlertCircle class="size-6 text-destructive" />
          <p class="mt-2 text-xs font-semibold text-destructive">
            {{ errorState.posts }}
          </p>
          <UiButton variant="brand" size="sm" class="mt-3" @click="loadMyPosts(true)">
            <RefreshCw class="size-3.5" />
            {{ $t('common.retry') }}
          </UiButton>
        </div>

        <div
          v-else-if="loadingState.posts || !loadedState.posts"
          class="grid grid-cols-1 gap-4 sm:grid-cols-2"
        >
          <UiCard v-for="n in 4" :key="n" class="overflow-hidden pt-0">
            <UiSkeleton class="h-36 w-full rounded-none" />
            <UiCardHeader class="space-y-2 pb-2">
              <div class="flex items-center gap-1.5">
                <UiSkeleton class="h-5 w-24 rounded-full" />
                <UiSkeleton class="h-5 w-28 rounded-full" />
              </div>
              <UiSkeleton class="h-4 w-full rounded-md" />
              <UiSkeleton class="h-4 w-3/4 rounded-md" />
              <div class="flex items-center gap-3 pt-1">
                <UiSkeleton class="h-3.5 w-10 rounded-md" />
                <UiSkeleton class="h-3.5 w-10 rounded-md" />
              </div>
            </UiCardHeader>
            <UiCardFooter class="justify-between border-t border-border/60 pt-3">
              <UiSkeleton class="h-8 w-24 rounded-full" />
              <div class="flex items-center gap-1.5">
                <UiSkeleton class="h-8 w-14 rounded-full" />
                <UiSkeleton class="h-8 w-16 rounded-full" />
              </div>
            </UiCardFooter>
          </UiCard>
        </div>

        <div
          v-else-if="myPosts.length > 0"
          class="animate-stagger grid grid-cols-1 gap-4 sm:grid-cols-2"
        >
          <UiCard
            v-for="post in myPosts"
            :key="post.id"
            class="justify-between overflow-hidden pt-0"
          >
            <NuxtLink
              v-if="getPostImages(post)[0]"
              :to="`/community/${post.id}`"
              class="block h-36 w-full overflow-hidden bg-muted"
            >
              <img
                :src="getPostImages(post)[0]"
                :alt="post.caption"
                loading="lazy"
                class="size-full object-cover transition-transform duration-300 hover:scale-105"
              />
            </NuxtLink>
            <UiCardHeader class="pb-2">
              <div class="flex flex-wrap items-center gap-1.5">
                <UiBadge v-if="post.province?.name" variant="secondary" class="text-[11px]">
                  <MapPin class="size-3" />
                  {{ post.province.name }}
                </UiBadge>
                <UiBadge v-if="post.attraction?.name" variant="brand" class="text-[11px]">
                  {{ post.attraction.name }}
                </UiBadge>
                <span
                  v-if="post.status && post.status.toLowerCase() !== 'active'"
                  class="inline-flex items-center rounded-full border border-amber-300/80 bg-amber-50 px-2 py-0.5 text-[10px] font-semibold capitalize text-amber-800 dark:border-amber-700/60 dark:bg-amber-950/50 dark:text-amber-300"
                >
                  {{ post.status }}
                </span>
              </div>
              <p class="mt-2 line-clamp-2 text-sm text-foreground/90">
                {{ post.caption }}
              </p>
              <div class="mt-2 flex items-center gap-3 text-xs text-muted-foreground">
                <span class="inline-flex items-center gap-1">
                  <Heart class="size-3.5" />
                  {{ post.likes_count }}
                </span>
                <span class="inline-flex items-center gap-1">
                  <MessageCircle class="size-3.5" />
                  {{ post.comments_count }}
                </span>
              </div>
            </UiCardHeader>
            <UiCardFooter class="justify-between border-t border-border/60 pt-3">
              <NuxtLink :to="`/community/${post.id}`">
                <UiButton variant="outline" size="sm" class="h-8 gap-1 text-xs font-semibold">
                  {{ $t('common.viewDetails') }}
                  <ArrowUpRight class="size-3.5" />
                </UiButton>
              </NuxtLink>
              <div class="flex items-center gap-1">
                <UiButton
                  v-if="canEditRecord('posts', post)"
                  variant="ghost"
                  size="sm"
                  class="h-8 px-2.5 text-xs"
                  @click="openEditPost(post)"
                >
                  <Pencil class="size-3.5" />
                  {{ $t('common.edit') }}
                </UiButton>
                <UiButton
                  v-if="canDeleteRecord('posts', post)"
                  variant="ghost"
                  size="sm"
                  class="h-8 px-2.5 text-xs text-destructive hover:bg-destructive/10 hover:text-destructive"
                  @click="askDelete('posts', post.id, post.caption.slice(0, 36))"
                >
                  <Trash2 class="size-3.5" />
                  {{ $t('common.delete') }}
                </UiButton>
              </div>
            </UiCardFooter>
          </UiCard>
        </div>

        <div
          v-else
          class="flex flex-col items-center rounded-2xl border border-dashed border-border py-12 text-center"
        >
          <Sparkles class="size-7 text-muted-foreground/70" />
          <p class="mt-2.5 text-sm font-semibold">{{ $t('profile.noPostsYet') }}</p>
          <UiButton
            v-if="canCreatePosts"
            variant="brand"
            size="sm"
            class="mt-4 font-semibold"
            @click="openCreatePost"
          >
            <Plus class="size-4" />
            {{ $t('community.publishMoment') }}
          </UiButton>
        </div>
      </UiTabsContent>

      <!-- TAB 4: MY TRIPS -->
      <UiTabsContent value="itineraries" class="mt-0">
        <div
          v-if="errorState.itineraries"
          class="flex flex-col items-center rounded-2xl border border-destructive/30 bg-destructive/10 px-6 py-8 text-center"
        >
          <AlertCircle class="size-6 text-destructive" />
          <p class="mt-2 text-xs font-semibold text-destructive">
            {{ errorState.itineraries }}
          </p>
          <UiButton variant="brand" size="sm" class="mt-3" @click="loadMyItineraries(true)">
            <RefreshCw class="size-3.5" />
            {{ $t('common.retry') }}
          </UiButton>
        </div>

        <div
          v-else-if="loadingState.itineraries || !loadedState.itineraries"
          class="grid grid-cols-1 gap-4 sm:grid-cols-2"
        >
          <UiCard v-for="n in 4" :key="n" class="justify-between">
            <UiCardHeader class="space-y-2.5 pb-3">
              <div class="flex items-center gap-1.5">
                <UiSkeleton class="h-5 w-16 rounded-full" />
                <UiSkeleton class="h-5 w-20 rounded-full" />
              </div>
              <UiSkeleton class="h-5 w-3/4 rounded-md" />
            </UiCardHeader>
            <UiCardFooter class="justify-between border-t border-border/60 pt-3">
              <UiSkeleton class="h-8 w-24 rounded-full" />
              <div class="flex items-center gap-1.5">
                <UiSkeleton class="h-8 w-14 rounded-full" />
                <UiSkeleton class="h-8 w-16 rounded-full" />
              </div>
            </UiCardFooter>
          </UiCard>
        </div>

        <div
          v-else-if="myItineraries.length > 0"
          class="animate-stagger grid grid-cols-1 gap-4 sm:grid-cols-2"
        >
          <UiCard
            v-for="trip in paginatedItineraries"
            :key="trip.id"
            class="justify-between"
          >
            <UiCardHeader class="pb-3">
              <div class="flex flex-wrap items-center gap-1.5">
                <UiBadge variant="brand" class="text-[11px] font-semibold">
                  <Calendar class="size-3" />
                  {{ trip.total_days }}
                  {{ trip.total_days === 1 ? $t('planner.day') : $t('planner.days') }}
                </UiBadge>
                <UiBadge variant="secondary" class="text-[11px]">
                  <DollarSign class="size-3" />
                  {{ formatBudget(trip.budget) }}
                </UiBadge>
              </div>
              <UiCardTitle class="mt-2 line-clamp-1 text-base">
                {{ trip.title }}
              </UiCardTitle>
            </UiCardHeader>
            <UiCardFooter class="justify-between border-t border-border/60 pt-3">
              <NuxtLink :to="`/planner/${trip.id}`">
                <UiButton variant="outline" size="sm" class="h-8 gap-1 text-xs font-semibold">
                  {{ $t('planner.openPlan') }}
                  <ArrowUpRight class="size-3.5" />
                </UiButton>
              </NuxtLink>
              <div class="flex items-center gap-1">
                <UiButton
                  v-if="canEditRecord('itineraries', trip)"
                  variant="ghost"
                  size="sm"
                  class="h-8 px-2.5 text-xs"
                  @click="openEditItinerary(trip)"
                >
                  <Pencil class="size-3.5" />
                  {{ $t('common.edit') }}
                </UiButton>
                <UiButton
                  v-if="canDeleteRecord('itineraries', trip)"
                  variant="ghost"
                  size="sm"
                  class="h-8 px-2.5 text-xs text-destructive hover:bg-destructive/10 hover:text-destructive"
                  @click="askDelete('itineraries', trip.id, trip.title)"
                >
                  <Trash2 class="size-3.5" />
                  {{ $t('common.delete') }}
                </UiButton>
              </div>
            </UiCardFooter>
          </UiCard>
        </div>

        <div
          v-else
          class="flex flex-col items-center rounded-2xl border border-dashed border-border py-12 text-center"
        >
          <Calendar class="size-7 text-muted-foreground/70" />
          <p class="mt-2.5 text-sm font-semibold">{{ $t('profile.noTripsYet') }}</p>
          <UiButton
            v-if="canCreateItineraries"
            variant="brand"
            size="sm"
            class="mt-4 font-semibold"
            @click="openCreateItinerary"
          >
            <Plus class="size-4" />
            {{ $t('planner.newTrip') }}
          </UiButton>
        </div>
      </UiTabsContent>

      <!-- Shared Tab Pagination -->
      <nav
        v-if="!loadingState[activeTab] && !errorState[activeTab] && activeTotalPages > 1"
        aria-label="My content pagination"
        class="flex items-center justify-center gap-2 pt-2"
      >
        <UiButton
          variant="outline"
          size="sm"
          :disabled="activeCurrentPage <= 1"
          @click="goToTabPage(activeCurrentPage - 1)"
        >
          <ChevronLeft class="size-4" />
          {{ $t('common.previous') }}
        </UiButton>

        <UiButton
          v-for="page in activePageNumbers"
          :key="page"
          size="sm"
          :variant="page === activeCurrentPage ? 'brand' : 'outline'"
          class="min-w-9 px-3 font-semibold"
          @click="goToTabPage(page)"
        >
          {{ page }}
        </UiButton>

        <UiButton
          variant="outline"
          size="sm"
          :disabled="activeCurrentPage >= activeTotalPages"
          @click="goToTabPage(activeCurrentPage + 1)"
        >
          {{ $t('common.next') }}
          <ChevronRight class="size-4" />
        </UiButton>
      </nav>
    </UiTabs>

    <!-- Reusable Form Sheets -->
    <BusinessFormSheet
      v-if="canCreateBusinesses || canEditBusinesses || isPrivilegedRole"
      v-model:open="businessSheetOpen"
      :editing-business="editingBusiness"
      :province-options="provinceOptions"
      :default-user-id="authUser?.id ?? 1"
      :is-submitting="isSavingBusiness"
      :error-message="businessFormError"
      :field-errors="businessFieldErrors"
      @submit="handleSaveBusiness"
    />

    <ExploreAttractionFormSheet
      v-if="canCreateAttractions || canEditAttractions || isPrivilegedRole"
      v-model:open="attractionSheetOpen"
      :editing-attraction="editingAttraction"
      :province-options="provinceOptions"
      :category-options="categoryOptions"
      :is-submitting="isSavingAttraction"
      :error-message="attractionFormError"
      @submit="handleSaveAttraction"
    />

    <CommunityMomentComposerDialog
      v-if="canCreatePosts || canEditPosts || isPrivilegedRole"
      v-model:open="postSheetOpen"
      :editing-post="editingPost"
      :province-options="provinceOptions"
      :attraction-options="attractionOptions"
      :is-submitting="isSavingPost"
      :error-message="postFormError"
      @submit="handleSavePost"
    />

    <PlannerItineraryFormSheet
      v-if="canCreateItineraries || canEditItineraries || isPrivilegedRole"
      v-model:open="itinerarySheetOpen"
      :editing-itinerary="editingItinerary"
      :attraction-options="attractionOptions"
      :default-user-id="authUser?.id ?? 1"
      :is-submitting="isSavingItinerary"
      :error-message="itineraryFormError"
      @submit-create="handleCreateItinerary"
      @submit-update="handleUpdateItinerary"
    />

    <!-- Unified Delete Confirmation Modal -->
    <UiAlertDialog v-model:open="deleteDialogOpen">
      <UiAlertDialogContent>
        <UiAlertDialogHeader>
          <UiAlertDialogTitle>{{ $t('common.delete') }}?</UiAlertDialogTitle>
          <UiAlertDialogDescription>
            This will permanently delete
            <span class="font-semibold text-foreground">
              {{ deleteTarget?.label }}
            </span>. This action cannot be undone.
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
  </section>
</template>
