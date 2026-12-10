<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue'
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Loader2,
  Lock,
  RefreshCw,
} from '@lucide/vue'
import { isForbiddenError } from '@/composables/usePermissions'
import type { ApiAttraction } from '@/types/attraction-api'
import type { ApiPost, PostMutationPayload } from '@/types/post-api'

const route = useRoute()
const router = useRouter()
const { user: authUser, isAuthenticated } = useAuth()
const {
  isPrivilegedRole,
  canEditRecord,
  canDeleteRecord,
  canPreviewPosts,
  canEditPosts,
  canDeletePosts,
} = usePermissions()
const { provinces: apiProvinces, fetchProvinces } = useProvincesApi()
const { fetchAttractions } = useAttractionsApi()
const { fetchPostById, updatePost, deletePost, togglePostLike } = usePostsApi()

const postId = computed(() => String(route.params.id ?? ''))
const post = ref<ApiPost | null>(null)
const isLoading = ref(true)
const errorMessage = ref('')
const actionBanner = ref('')
const noticeMessage = ref('')
const isLiking = ref(false)

// Edit sheet
const editSheetOpen = ref(false)
const isSavingPost = ref(false)
const editError = ref('')

// Delete dialog
const deleteDialogOpen = ref(false)
const isDeletingPost = ref(false)

// Options for edit sheet
const apiAttractions = ref<ApiAttraction[]>([])

// Lightbox
const lightbox = reactive({
  open: false,
  images: [] as string[],
  index: 0,
  title: '',
})

useHead(() => ({
  title: post.value
    ? `${post.value.author?.name || 'Traveler'}'s Moment — RokMerl`
    : 'Community Moment — RokMerl',
}))

useSeoMeta({
  ogTitle: () =>
    post.value
      ? `${post.value.author?.name || 'Traveler'}'s Moment — RokMerl`
      : 'Community Moment — RokMerl',
  ogDescription: () =>
    post.value?.caption?.slice(0, 180) ||
    'Discover real travel moments across Cambodia on RokMerl.',
  ogImage: () =>
    post.value?.image_urls?.[0] || post.value?.image_url || '/icons/Rokmerl-Logo.png',
  ogType: 'article',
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

const canEditThisPost = computed(() => canEditRecord('posts', post.value))
const canDeleteThisPost = computed(() => canDeleteRecord('posts', post.value))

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

async function loadPost(id = postId.value) {
  if (!id) return
  if (!canPreviewPosts.value) {
    post.value = null
    isLoading.value = false
    return
  }
  isLoading.value = true
  errorMessage.value = ''
  try {
    post.value = await fetchPostById(id)
  } catch (err) {
    const fetchErr = err as { data?: { message?: string }; message?: string }
    errorMessage.value =
      fetchErr?.data?.message ||
      fetchErr?.message ||
      'Unable to load this community post.'
  } finally {
    isLoading.value = false
  }
}

async function loadOptions() {
  try {
    const [, attrRes] = await Promise.allSettled([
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

async function handleToggleLike() {
  if (!post.value) return
  if (!isAuthenticated.value) {
    showNotice('Please log in to like posts.')
    return
  }
  if (isLiking.value) return
  isLiking.value = true
  try {
    const res = await togglePostLike(post.value.id)
    post.value.is_liked = res.liked
    post.value.likes_count = res.likes_count
  } catch (err) {
    const fetchErr = err as { data?: { message?: string }; message?: string }
    showNotice(
      fetchErr?.data?.message || fetchErr?.message || 'Unable to update like.',
    )
  } finally {
    isLiking.value = false
  }
}

async function handleSavePost(payload: PostMutationPayload) {
  if (!post.value || isSavingPost.value) return
  isSavingPost.value = true
  editError.value = ''
  try {
    const updated = await updatePost(post.value.id, payload)
    post.value = { ...post.value, ...updated }
    editSheetOpen.value = false
    showBanner('Post updated successfully.')
  } catch (err) {
    if (isForbiddenError(err)) {
      editError.value = "You don't have permission to edit this post."
    } else {
      const fetchErr = err as { data?: { message?: string }; message?: string }
      editError.value =
        fetchErr?.data?.message ||
        fetchErr?.message ||
        'Failed to update post.'
    }
  } finally {
    isSavingPost.value = false
  }
}

async function handleConfirmDelete() {
  if (!post.value || isDeletingPost.value) return
  isDeletingPost.value = true
  try {
    await deletePost(post.value.id)
    deleteDialogOpen.value = false
    await router.push('/community')
  } catch (err) {
    deleteDialogOpen.value = false
    const fetchErr = err as { data?: { message?: string }; message?: string }
    showNotice(
      fetchErr?.data?.message ||
        fetchErr?.message ||
        'Failed to delete post.',
    )
  } finally {
    isDeletingPost.value = false
  }
}

function handleCommentsCountChange(payload: { postId: number; delta: number }) {
  if (!post.value || post.value.id !== payload.postId) return
  post.value.comments_count = Math.max(
    0,
    (post.value.comments_count ?? 0) + payload.delta,
  )
}

function handleSelectHashtag(tag: string) {
  router.push({ path: '/community', query: { hashtag: tag } })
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

watch(postId, (nextId) => {
  loadPost(nextId)
})

watch(canPreviewPosts, (allowed) => {
  if (allowed) {
    loadPost()
  } else {
    post.value = null
  }
})

watch(editSheetOpen, (isOpen) => {
  if (isOpen) {
    loadOptions()
  }
})

onMounted(() => {
  loadPost()
})
</script>

<template>
  <div class="min-h-screen bg-background text-foreground">
    <LayoutAppNavbar variant="solid" />

    <main class="mx-auto max-w-3xl px-4 py-8 sm:px-6 sm:py-10">
      <div class="mb-6">
        <NuxtLink
          to="/community"
          class="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft class="size-4" />
          {{ $t('community.title') }}
        </NuxtLink>
      </div>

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

      <!-- No Preview Posts Permission -->
      <div
        v-if="!canPreviewPosts"
        class="flex flex-col items-center justify-center rounded-3xl border border-border bg-muted/30 px-6 py-16 text-center"
      >
        <Lock class="size-8 text-muted-foreground" />
        <p class="mt-3 text-base font-semibold text-foreground">
          {{ $t('common.accessRestricted') }}
        </p>
        <p class="mt-1 max-w-sm text-sm text-muted-foreground">
          Your account role does not currently have the
          <code class="rounded bg-muted px-1.5 py-0.5 text-xs">preview posts</code>
          permission.
        </p>
      </div>

      <!-- Loading Skeleton -->
      <div
        v-else-if="isLoading"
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
          </div>
        </div>
        <UiSkeleton class="h-80 w-full rounded-none" />
      </div>

      <!-- Error State -->
      <div
        v-else-if="errorMessage && !post"
        class="flex flex-col items-center justify-center rounded-3xl border border-destructive/30 bg-destructive/10 px-6 py-12 text-center"
      >
        <AlertCircle class="size-8 text-destructive" />
        <p class="mt-3 text-sm font-semibold text-destructive">
          {{ errorMessage }}
        </p>
        <div class="mt-4 flex items-center gap-2">
          <UiButton variant="brand" size="sm" @click="loadPost()">
            <RefreshCw class="size-3.5" />
            {{ $t('common.tryAgain') }}
          </UiButton>
          <NuxtLink to="/community">
            <UiButton variant="outline" size="sm">
              {{ $t('community.title') }}
            </UiButton>
          </NuxtLink>
        </div>
      </div>

      <!-- Single Post View (Comments expanded by default) -->
      <CommunityMomentCard
        v-else-if="post"
        :post="post"
        :default-show-comments="true"
        :is-authenticated="isAuthenticated"
        :current-user-id="authUser?.id ?? null"
        :current-user-name="authUser?.name"
        :current-user-avatar="authUser?.avatarUrl"
        :can-preview-post="canPreviewPosts"
        :can-edit-post="canEditThisPost"
        :can-delete-post="canDeleteThisPost"
        :is-privileged-role="isPrivilegedRole"
        :is-liking="isLiking"
        @toggle-like="handleToggleLike"
        @select-hashtag="handleSelectHashtag"
        @edit="editSheetOpen = true"
        @delete="deleteDialogOpen = true"
        @comments-count-change="handleCommentsCountChange"
        @open-lightbox="openLightbox"
      />
    </main>

    <!-- Edit Sheet -->
    <CommunityMomentComposerDialog
      v-if="canEditPosts || isPrivilegedRole"
      v-model:open="editSheetOpen"
      :editing-post="post"
      :province-options="provinceOptions"
      :attraction-options="attractionOptions"
      :is-submitting="isSavingPost"
      :error-message="editError"
      @submit="handleSavePost"
    />

    <!-- Delete Confirmation Modal -->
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
