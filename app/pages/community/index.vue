<script setup lang="ts">
import { computed, onMounted, onUnmounted, reactive, ref, watch } from 'vue'
import {
  AlertCircle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Hash,
  ImagePlus,
  Loader2,
  Lock,
  RefreshCw,
  Search,
  X,
} from '@lucide/vue'
import { isForbiddenError } from '@/composables/usePermissions'
import type { ApiAttraction, ApiPaginationMeta } from '@/types/attraction-api'
import type { ApiPost, PostMutationPayload } from '@/types/post-api'

useHead({
  title: 'Moments & Community — RokMerl',
})

const route = useRoute()
const router = useRouter()
const { user: authUser, isAuthenticated } = useAuth()
const {
  isPrivilegedRole,
  canEditRecord,
  canDeleteRecord,
  canViewPosts,
  canPreviewPosts,
  canCreatePosts,
  canEditPosts,
  canDeletePosts,
} = usePermissions()
const { provinces: apiProvinces, fetchProvinces } = useProvincesApi()
const { fetchAttractions } = useAttractionsApi()
const {
  fetchPosts,
  createPost,
  updatePost,
  deletePost,
  togglePostLike,
} = usePostsApi()

// Feed state
const posts = ref<ApiPost[]>([])
const paginationMeta = ref<ApiPaginationMeta | null>(null)
const currentPage = ref(1)
const isLoading = ref(true)
const errorMessage = ref('')
const actionBanner = ref('')
const noticeMessage = ref('')

// Filters (sent to GET /api/posts)
const searchQuery = ref('')
const activeHashtag = ref(String(route.query.hashtag ?? ''))
const selectedProvinceId = ref('')

// Composer / Edit state
const composerOpen = ref(false)
const editingPost = ref<ApiPost | null>(null)
const isSavingPost = ref(false)
const composerError = ref('')

// Delete confirmation state
const deleteDialogOpen = ref(false)
const deletingTarget = ref<ApiPost | null>(null)
const isDeletingPost = ref(false)

// Like busy state
const likingPostId = ref<number | null>(null)

// Attractions catalog for optional attraction_id dropdown
const apiAttractions = ref<ApiAttraction[]>([])

// Lightbox state
const lightbox = reactive({
  open: false,
  images: [] as string[],
  index: 0,
  title: '',
})

const provinceOptions = computed(() =>
  apiProvinces.value.map((p) => ({
    label: p.name,
    value: String(p.id),
  })),
)

const attractionOptions = computed(() =>
  apiAttractions.value.map((a) => ({
    label: a.province?.name ? `${a.name} (${a.province.name})` : a.name,
    value: String(a.id),
  })),
)

const trendingHashtags = computed(() => {
  const counts = new Map<string, number>()
  for (const post of posts.value) {
    if (!Array.isArray(post.hashtags)) continue
    for (const tag of post.hashtags) {
      const clean = tag.trim().replace(/^#/, '')
      if (!clean) continue
      counts.set(clean, (counts.get(clean) ?? 0) + 1)
    }
  }
  const sorted = Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([tag]) => tag)

  if (sorted.length > 0) return sorted
  return ['Cambodia', 'AngkorWat', 'SiemReap', 'KohRong', 'Kep', 'PhnomPenh']
})

const pageNumbers = computed(() => {
  const last = paginationMeta.value?.last_page ?? 1
  return Array.from({ length: last }, (_, idx) => idx + 1)
})

let searchDebounceTimer: ReturnType<typeof setTimeout> | null = null

function showBanner(msg: string) {
  actionBanner.value = msg
  setTimeout(() => {
    if (actionBanner.value === msg) actionBanner.value = ''
  }, 3500)
}

function showNotice(msg: string) {
  noticeMessage.value = msg
  setTimeout(() => {
    if (noticeMessage.value === msg) noticeMessage.value = ''
  }, 4000)
}

async function loadPosts(page = currentPage.value) {
  if (!canViewPosts.value) {
    posts.value = []
    paginationMeta.value = null
    isLoading.value = false
    return
  }
  isLoading.value = true
  errorMessage.value = ''
  try {
    const res = await fetchPosts({
      page,
      search: searchQuery.value,
      hashtag: activeHashtag.value,
      province_id: selectedProvinceId.value || undefined,
    })
    posts.value = res.items
    paginationMeta.value = res.meta
    currentPage.value = res.meta?.current_page ?? page
  } catch (err) {
    const fetchErr = err as { data?: { message?: string }; message?: string }
    errorMessage.value =
      fetchErr?.data?.message ||
      fetchErr?.message ||
      'Unable to load community posts from the server.'
  } finally {
    isLoading.value = false
  }
}

async function loadOptions() {
  try {
    const [_, attrRes] = await Promise.allSettled([
      fetchProvinces(),
      fetchAttractions(1),
    ])
    if (attrRes.status === 'fulfilled' && Array.isArray(attrRes.value?.raw)) {
      apiAttractions.value = attrRes.value.raw
    }
  } catch {
    // Non-blocking
  }
}

function toggleHashtag(tag: string) {
  const clean = tag.trim().replace(/^#/, '')
  activeHashtag.value =
    activeHashtag.value.toLowerCase() === clean.toLowerCase() ? '' : clean
}

function clearFilters() {
  searchQuery.value = ''
  activeHashtag.value = ''
  selectedProvinceId.value = ''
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
  loadPosts(page)
  if (import.meta.client) {
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }
}

function openCreateComposer() {
  if (!isAuthenticated.value) {
    router.push('/auth/login')
    return
  }
  if (!canCreatePosts.value) {
    showNotice("You don't have permission to create posts.")
    return
  }
  editingPost.value = null
  composerError.value = ''
  composerOpen.value = true
  loadOptions()
}

function openEditComposer(post: ApiPost) {
  if (!canEditRecord('posts', post)) {
    showNotice("You don't have permission to edit this post.")
    return
  }
  editingPost.value = post
  composerError.value = ''
  composerOpen.value = true
}

function openDeleteDialog(post: ApiPost) {
  if (!canDeleteRecord('posts', post)) {
    showNotice("You don't have permission to delete this post.")
    return
  }
  deletingTarget.value = post
  deleteDialogOpen.value = true
}

async function handleSavePost(payload: PostMutationPayload) {
  if (isSavingPost.value) return
  isSavingPost.value = true
  composerError.value = ''
  try {
    if (editingPost.value) {
      const updated = await updatePost(editingPost.value.id, payload)
      posts.value = posts.value.map((p) =>
        p.id === updated.id ? { ...p, ...updated } : p,
      )
      composerOpen.value = false
      showBanner('Post updated successfully.')
    } else {
      await createPost(payload)
      composerOpen.value = false
      showBanner('Your travel moment has been posted!')
      await loadPosts(1)
    }
  } catch (err) {
    if (isForbiddenError(err)) {
      composerError.value = "You don't have permission to modify this post."
    } else {
      const fetchErr = err as { data?: { message?: string }; message?: string }
      composerError.value =
        fetchErr?.data?.message ||
        fetchErr?.message ||
        'Failed to save post. Please try again.'
    }
  } finally {
    isSavingPost.value = false
  }
}

async function handleConfirmDelete() {
  if (!deletingTarget.value || isDeletingPost.value) return
  isDeletingPost.value = true
  try {
    const id = deletingTarget.value.id
    await deletePost(id)
    posts.value = posts.value.filter((p) => p.id !== id)
    deleteDialogOpen.value = false
    deletingTarget.value = null
    showBanner('Post deleted successfully.')
  } catch (err) {
    deleteDialogOpen.value = false
    if (isForbiddenError(err)) {
      showNotice("You don't have permission to delete this post.")
    } else {
      const fetchErr = err as { data?: { message?: string }; message?: string }
      showNotice(
        fetchErr?.data?.message ||
          fetchErr?.message ||
          'Failed to delete post.',
      )
    }
  } finally {
    isDeletingPost.value = false
  }
}

async function handleToggleLike(postId: number) {
  if (!isAuthenticated.value) {
    showNotice('Please log in to like posts.')
    return
  }
  if (likingPostId.value === postId) return
  const target = posts.value.find((p) => p.id === postId)
  if (!target) return

  likingPostId.value = postId
  try {
    const result = await togglePostLike(postId)
    target.is_liked = result.liked
    target.likes_count = result.likes_count
  } catch (err) {
    const fetchErr = err as { data?: { message?: string }; message?: string }
    showNotice(
      fetchErr?.data?.message || fetchErr?.message || 'Unable to update like.',
    )
  } finally {
    likingPostId.value = null
  }
}

function handleCommentsCountChange(payload: { postId: number; delta: number }) {
  const target = posts.value.find((p) => p.id === payload.postId)
  if (!target) return
  target.comments_count = Math.max(0, (target.comments_count ?? 0) + payload.delta)
}

function openLightbox(payload: {
  images: string[]
  index: number
  title: string
}) {
  lightbox.images = payload.images
  lightbox.index = payload.index
  lightbox.title = payload.title
  lightbox.open = true
}

watch(searchQuery, () => {
  if (searchDebounceTimer) clearTimeout(searchDebounceTimer)
  searchDebounceTimer = setTimeout(() => {
    currentPage.value = 1
    loadPosts(1)
  }, 300)
})

watch([activeHashtag, selectedProvinceId], () => {
  currentPage.value = 1
  loadPosts(1)
})

watch(canViewPosts, (allowed) => {
  if (allowed) {
    loadPosts(currentPage.value)
  } else {
    posts.value = []
    paginationMeta.value = null
  }
})

watch(composerOpen, (isOpen) => {
  if (isOpen) {
    loadOptions()
  }
})

onMounted(() => {
  const hashMatch = /^#post-(\d+)$/.exec(route.hash || '')
  if (hashMatch?.[1]) {
    router.replace(`/community/${hashMatch[1]}`)
    return
  }
  loadPosts(1)
})

onUnmounted(() => {
  if (searchDebounceTimer) clearTimeout(searchDebounceTimer)
})
</script>

<template>
  <div class="min-h-screen bg-background text-foreground">
    <LayoutAppNavbar variant="solid" />

    <main class="mx-auto max-w-3xl px-4 py-6 sm:px-6 sm:py-8">
      <!-- Action / Notice Banners -->
      <div
        v-if="actionBanner"
        class="mb-5 flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-800 dark:border-emerald-800/60 dark:bg-emerald-950/40 dark:text-emerald-300"
      >
        <CheckCircle2 class="size-4 shrink-0" />
        <span>{{ actionBanner }}</span>
      </div>

      <div
        v-if="noticeMessage"
        role="alert"
        class="mb-5 flex items-center gap-2 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-semibold text-amber-800 dark:border-amber-800/60 dark:bg-amber-950/40 dark:text-amber-300"
      >
        <AlertCircle class="size-4 shrink-0" />
        <span>{{ noticeMessage }}</span>
      </div>

      <!-- No View Posts Permission State -->
      <div
        v-if="!canViewPosts"
        class="flex flex-col items-center justify-center rounded-3xl border border-border bg-muted/30 px-6 py-16 text-center"
      >
        <Lock class="size-8 text-muted-foreground" />
        <p class="mt-3 text-base font-semibold text-foreground">
          {{ $t('common.accessRestricted') }}
        </p>
        <p class="mt-1 max-w-sm text-sm text-muted-foreground">
          Your account role does not currently have the
          <code class="rounded bg-muted px-1.5 py-0.5 text-xs">view posts</code>
          permission.
        </p>
      </div>

      <template v-else>
      <!-- Share Story Composer Pill (only when user can create posts) -->
      <div
        v-if="canCreatePosts"
        role="button"
        tabindex="0"
        class="mb-6 flex cursor-pointer items-center gap-3.5 rounded-full border border-border/80 bg-card px-4 py-3 shadow-xs transition-all hover:border-brand-lime/70 hover:shadow-sm sm:px-5"
        @click="openCreateComposer"
        @keydown.enter.prevent="openCreateComposer"
      >
        <UiAvatar class="size-10 shrink-0 border border-border/70">
          <UiAvatarImage
            :src="authUser?.avatarUrl || '/icons/profile.png'"
            :alt="authUser?.name || 'Traveler'"
          />
          <UiAvatarFallback>
            {{ (authUser?.name || 'U').slice(0, 2).toUpperCase() }}
          </UiAvatarFallback>
        </UiAvatar>

        <span class="flex-1 text-left text-sm text-muted-foreground sm:text-[15px]">
          {{ $t('community.composerPlaceholder') }}
        </span>

        <button
          type="button"
          class="flex size-10 shrink-0 items-center justify-center rounded-full bg-surface-sky/80 text-foreground transition-colors hover:bg-brand-lime hover:text-brand-lime-foreground"
          :aria-label="$t('community.addPhotos')"
          @click.stop="openCreateComposer"
        >
          <ImagePlus class="size-5" />
        </button>
      </div>

      <!-- Search, Province Filter & Trending Hashtags -->
      <div class="mb-6 space-y-3">
        <div class="grid grid-cols-1 gap-2.5 sm:grid-cols-[minmax(0,1fr)_200px]">
          <div class="relative">
            <Search class="pointer-events-none absolute top-2.5 left-3.5 size-4 text-muted-foreground" />
            <UiInput
              v-model="searchQuery"
              :placeholder="$t('community.searchPlaceholder')"
              class="h-9 rounded-full bg-card pl-10 text-xs sm:text-sm"
            />
          </div>

          <CommonSearchableSelect
            v-model="selectedProvinceId"
            :options="provinceOptions"
            :load-options="() => fetchProvinces()"
            :placeholder="$t('explore.provincePlaceholder')"
            :search-placeholder="$t('explore.provincePlaceholder')"
            aria-label="Filter posts by province"
            clearable
          />
        </div>

        <div class="flex flex-wrap items-center gap-1.5">
          <span class="mr-1 inline-flex items-center gap-1 text-xs font-medium text-muted-foreground">
            <Hash class="size-3.5" />
            {{ $t('community.trending') }}:
          </span>
          <button
            v-for="tag in trendingHashtags"
            :key="tag"
            type="button"
            class="rounded-full px-3 py-1 text-xs font-medium transition-colors"
            :class="
              activeHashtag.toLowerCase() === tag.toLowerCase()
                ? 'bg-brand-lime font-semibold text-brand-lime-foreground'
                : 'bg-surface-sky/75 text-foreground/80 hover:bg-surface-sky'
            "
            @click="toggleHashtag(tag)"
          >
            #{{ tag }}
          </button>

          <button
            v-if="activeHashtag || searchQuery || selectedProvinceId"
            type="button"
            class="ml-1 inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold text-muted-foreground hover:bg-muted hover:text-foreground"
            @click="clearFilters"
          >
            <X class="size-3" />
            {{ $t('common.reset') }}
          </button>
        </div>
      </div>

      <!-- Error State -->
      <div
        v-if="errorMessage"
        class="flex flex-col items-center justify-center rounded-3xl border border-destructive/30 bg-destructive/10 px-6 py-12 text-center"
      >
        <AlertCircle class="size-8 text-destructive" />
        <p class="mt-3 text-sm font-semibold text-destructive">
          {{ errorMessage }}
        </p>
        <UiButton
          variant="brand"
          size="sm"
          class="mt-4"
          @click="loadPosts(currentPage)"
        >
          <RefreshCw class="size-3.5" />
          {{ $t('common.tryAgain') }}
        </UiButton>
      </div>

      <!-- Loading Skeleton -->
      <div v-else-if="isLoading" class="space-y-6">
        <div
          v-for="n in 3"
          :key="n"
          class="overflow-hidden rounded-3xl border border-border/80 bg-card"
        >
          <div class="space-y-4 p-5 sm:p-6">
            <div class="flex items-center gap-3">
              <UiSkeleton class="size-11 rounded-full" />
              <div class="space-y-2">
                <UiSkeleton class="h-4 w-36 rounded-md" />
                <UiSkeleton class="h-3 w-28 rounded-md" />
              </div>
            </div>
            <div class="space-y-2">
              <UiSkeleton class="h-4 w-full rounded-md" />
              <UiSkeleton class="h-4 w-4/5 rounded-md" />
            </div>
            <div class="flex gap-1.5">
              <UiSkeleton class="h-6 w-20 rounded-full" />
              <UiSkeleton class="h-6 w-24 rounded-full" />
              <UiSkeleton class="h-6 w-16 rounded-full" />
            </div>
          </div>
          <div class="grid grid-cols-2 gap-1">
            <UiSkeleton class="h-56 w-full rounded-none" />
            <UiSkeleton class="h-56 w-full rounded-none" />
          </div>
          <div class="flex items-center gap-3 px-6 py-3.5">
            <UiSkeleton class="h-7 w-14 rounded-full" />
            <UiSkeleton class="h-7 w-14 rounded-full" />
            <UiSkeleton class="h-7 w-16 rounded-full" />
          </div>
        </div>
      </div>

      <!-- Live Posts Feed -->
      <section v-else-if="posts.length > 0" class="animate-stagger space-y-6">
        <CommunityMomentCard
          v-for="post in posts"
          :key="post.id"
          :post="post"
          :active-hashtag="activeHashtag"
          :is-authenticated="isAuthenticated"
          :current-user-id="authUser?.id ?? null"
          :current-user-name="authUser?.name"
          :current-user-avatar="authUser?.avatarUrl"
          :can-preview-post="canPreviewPosts"
          :can-edit-post="canEditRecord('posts', post)"
          :can-delete-post="canDeleteRecord('posts', post)"
          :is-privileged-role="isPrivilegedRole"
          :is-liking="likingPostId === post.id"
          @toggle-like="handleToggleLike"
          @select-hashtag="toggleHashtag"
          @edit="openEditComposer"
          @delete="openDeleteDialog"
          @comments-count-change="handleCommentsCountChange"
          @open-lightbox="openLightbox"
        />

        <!-- Pagination -->
        <nav
          v-if="paginationMeta && paginationMeta.last_page > 1"
          aria-label="Community posts pagination"
          class="flex items-center justify-center gap-2 pt-4"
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
      </section>

      <!-- Empty State -->
      <div
        v-else
        class="flex flex-col items-center justify-center rounded-3xl border border-dashed border-border py-16 text-center"
      >
        <p class="text-base font-semibold text-foreground">
          {{ $t('community.emptyTitle') }}
        </p>
        <p class="mt-1 text-sm text-muted-foreground">
          {{ $t('community.emptySubtitle') }}
        </p>
        <div class="mt-4 flex items-center gap-2">
          <UiButton
            v-if="activeHashtag || searchQuery || selectedProvinceId"
            variant="outline"
            size="sm"
            @click="clearFilters"
          >
            {{ $t('common.resetFilters') }}
          </UiButton>
          <UiButton
            v-if="canCreatePosts"
            variant="brand"
            size="sm"
            class="font-semibold"
            @click="openCreateComposer"
          >
            {{ $t('community.publishMoment') }}
          </UiButton>
        </div>
      </div>
      </template>
    </main>

    <!-- Create / Edit Post Sheet -->
    <CommunityMomentComposerDialog
      v-if="canCreatePosts || canEditPosts || isPrivilegedRole"
      v-model:open="composerOpen"
      :editing-post="editingPost"
      :province-options="provinceOptions"
      :attraction-options="attractionOptions"
      :is-submitting="isSavingPost"
      :error-message="composerError"
      @submit="handleSavePost"
    />

    <!-- Delete Post Confirmation Modal -->
    <UiAlertDialog
      v-if="canDeletePosts || isPrivilegedRole"
      v-model:open="deleteDialogOpen"
    >
      <UiAlertDialogContent>
        <UiAlertDialogHeader>
          <UiAlertDialogTitle>Delete this post?</UiAlertDialogTitle>
          <UiAlertDialogDescription>
            This will permanently remove the post and its comments. This action cannot be undone.
          </UiAlertDialogDescription>
        </UiAlertDialogHeader>
        <UiAlertDialogFooter>
          <UiAlertDialogCancel :disabled="isDeletingPost">
            {{ $t('common.cancel') }}
          </UiAlertDialogCancel>
          <UiButton
            variant="default"
            class="bg-destructive text-white hover:bg-destructive/90"
            :disabled="isDeletingPost"
            @click="handleConfirmDelete"
          >
            <Loader2 v-if="isDeletingPost" class="size-4 animate-spin" />
            {{ isDeletingPost ? $t('common.deleting') : $t('common.delete') }}
          </UiButton>
        </UiAlertDialogFooter>
      </UiAlertDialogContent>
    </UiAlertDialog>

    <!-- Photo Lightbox -->
    <CommunityMomentLightbox
      :open="lightbox.open"
      :images="lightbox.images"
      :current-index="lightbox.index"
      :title="lightbox.title"
      @close="lightbox.open = false"
      @update:current-index="lightbox.index = $event"
    />

    <LayoutAppFooter />
  </div>
</template>
