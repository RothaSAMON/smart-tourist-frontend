<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import {
  Check,
  Compass,
  Globe,
  Heart,
  Loader2,
  MapPin,
  MessageCircle,
  MoreHorizontal,
  Pencil,
  Send,
  Share2,
  Trash2,
} from '@lucide/vue'
import { getPostImages } from '@/composables/usePostsApi'
import type { ApiPost, ApiPostComment } from '@/types/post-api'

const props = withDefaults(
  defineProps<{
    post: ApiPost
    activeHashtag?: string
    defaultShowComments?: boolean
    isAuthenticated?: boolean
    currentUserId?: number | null
    currentUserName?: string
    currentUserAvatar?: string
    canPreviewPost?: boolean
    canEditPost?: boolean
    canDeletePost?: boolean
    isPrivilegedRole?: boolean
    isLiking?: boolean
  }>(),
  {
    canPreviewPost: true,
    canEditPost: false,
    canDeletePost: false,
  },
)

const emit = defineEmits<{
  toggleLike: [postId: number]
  selectHashtag: [tag: string]
  edit: [post: ApiPost]
  delete: [post: ApiPost]
  commentsCountChange: [payload: { postId: number; delta: number }]
  openLightbox: [payload: { images: string[]; index: number; title: string }]
}>()

const { fetchPostComments, addPostComment, deletePostComment } = usePostsApi()

const images = computed(() => getPostImages(props.post))
const extraImagesCount = computed(() =>
  images.value.length > 5 ? images.value.length - 5 : 0,
)

const authorName = computed(() => props.post.author?.name || 'Traveler')
const authorAvatar = computed(
  () => props.post.author?.avatar_url || '/icons/profile.png',
)

const formattedDate = computed(() => {
  if (!props.post.created_at) return ''
  const date = new Date(props.post.created_at)
  if (Number.isNaN(date.getTime())) return props.post.created_at
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  })
})

const showComments = ref(Boolean(props.defaultShowComments))
const commentsLoaded = ref(Array.isArray(props.post.comments) && props.post.comments.length > 0)
const comments = ref<ApiPostComment[]>(
  Array.isArray(props.post.comments) ? [...props.post.comments] : [],
)
const isLoadingComments = ref(false)
const isSubmittingComment = ref(false)
const deletingCommentId = ref<number | null>(null)
const commentDraft = ref('')
const commentError = ref('')
const copiedShare = ref(false)

onMounted(() => {
  if (props.defaultShowComments && !commentsLoaded.value) {
    loadComments()
  }
})

async function toggleComments() {
  showComments.value = !showComments.value
  if (showComments.value && !commentsLoaded.value) {
    await loadComments()
  }
}

async function loadComments() {
  isLoadingComments.value = true
  commentError.value = ''
  try {
    comments.value = await fetchPostComments(props.post.id)
    commentsLoaded.value = true
  } catch (err) {
    const fetchErr = err as { data?: { message?: string }; message?: string }
    commentError.value =
      fetchErr?.data?.message ||
      fetchErr?.message ||
      'Unable to load comments.'
  } finally {
    isLoadingComments.value = false
  }
}

async function submitComment() {
  const body = commentDraft.value.trim()
  if (!body || isSubmittingComment.value) return
  isSubmittingComment.value = true
  commentError.value = ''
  try {
    const created = await addPostComment(props.post.id, body)
    comments.value.push(created)
    commentsLoaded.value = true
    commentDraft.value = ''
    emit('commentsCountChange', { postId: props.post.id, delta: 1 })
  } catch (err) {
    const fetchErr = err as { data?: { message?: string }; message?: string }
    commentError.value =
      fetchErr?.data?.message ||
      fetchErr?.message ||
      'Failed to post comment. Please make sure you are signed in.'
  } finally {
    isSubmittingComment.value = false
  }
}

function canDeleteComment(comment: ApiPostComment): boolean {
  if (!props.isAuthenticated) return false
  if (props.isPrivilegedRole) return true
  if (props.currentUserId && props.post.user_id === props.currentUserId) return true
  const commentAuthorId =
    comment.user_id ?? comment.author?.id ?? comment.user?.id ?? null
  return Boolean(props.currentUserId && commentAuthorId === props.currentUserId)
}

async function handleDeleteComment(comment: ApiPostComment) {
  if (deletingCommentId.value) return
  deletingCommentId.value = comment.id
  commentError.value = ''
  try {
    await deletePostComment(props.post.id, comment.id)
    comments.value = comments.value.filter((c) => c.id !== comment.id)
    emit('commentsCountChange', { postId: props.post.id, delta: -1 })
  } catch (err) {
    const fetchErr = err as { data?: { message?: string }; message?: string }
    commentError.value =
      fetchErr?.data?.message ||
      fetchErr?.message ||
      'Failed to delete comment.'
  } finally {
    deletingCommentId.value = null
  }
}

function getCommentAuthorName(comment: ApiPostComment): string {
  return comment.author?.name || comment.user?.name || 'Traveler'
}

function getCommentAuthorAvatar(comment: ApiPostComment): string {
  return (
    comment.author?.avatar_url ||
    comment.user?.avatar_url ||
    '/icons/profile.png'
  )
}

function formatCommentTime(value?: string | null): string {
  if (!value) return 'Just now'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  })
}

async function handleShare() {
  if (import.meta.client && navigator.clipboard) {
    try {
      await navigator.clipboard.writeText(
        `${window.location.origin}/community/${props.post.id}`,
      )
      copiedShare.value = true
      setTimeout(() => {
        copiedShare.value = false
      }, 2000)
    } catch {
      // Ignore clipboard failure
    }
  }
}

function openPhoto(index: number) {
  emit('openLightbox', {
    images: images.value,
    index,
    title: props.post.attraction?.name || authorName.value,
  })
}
</script>

<template>
  <article
    :id="`post-${post.id}`"
    class="overflow-hidden rounded-3xl border border-border/80 bg-card shadow-2xs transition-shadow hover:shadow-sm"
  >
    <!-- Header + Text Content -->
    <div class="p-5 pb-4 sm:p-6 sm:pb-4">
      <!-- Author Row -->
      <div class="flex items-start justify-between gap-3">
        <div class="flex items-center gap-3">
          <UiAvatar class="size-11 border border-border/70">
            <UiAvatarImage :src="authorAvatar" :alt="authorName" />
            <UiAvatarFallback>
              {{ authorName.slice(0, 2).toUpperCase() }}
            </UiAvatarFallback>
          </UiAvatar>

          <div class="min-w-0">
            <div class="flex flex-wrap items-center gap-2">
              <h3 class="text-[15px] font-bold tracking-tight text-foreground">
                {{ authorName }}
              </h3>

              <!-- Linked Attraction Pill -->
              <NuxtLink
                v-if="post.attraction?.name"
                :to="`/attractions/${post.attraction.id}`"
                class="inline-flex items-center gap-1 rounded-full border border-amber-300/80 bg-amber-50/90 px-2.5 py-0.5 text-[11px] font-semibold text-amber-700 transition-colors hover:bg-amber-100 dark:border-amber-700/60 dark:bg-amber-950/50 dark:text-amber-300"
              >
                <Compass class="size-3" />
                {{ post.attraction.name }}
              </NuxtLink>
            </div>

            <div class="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
              <NuxtLink
                v-if="formattedDate && canPreviewPost"
                :to="`/community/${post.id}`"
                class="hover:underline"
              >
                {{ formattedDate }}
              </NuxtLink>
              <span v-else-if="formattedDate">{{ formattedDate }}</span>
              <span v-if="formattedDate">·</span>
              <Globe class="size-3.5" />
              <template v-if="post.province?.name">
                <span>·</span>
                <span class="inline-flex items-center gap-1">
                  <MapPin class="size-3" />
                  {{ post.province.name }}
                </span>
              </template>
            </div>
          </div>
        </div>

        <!-- Edit / Delete Menu (Creator with permission or Admin/Developer) -->
        <UiDropdownMenu v-if="canEditPost || canDeletePost">
          <UiDropdownMenuTrigger as-child>
            <button
              type="button"
              class="flex size-8 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              aria-label="Post options"
            >
              <MoreHorizontal class="size-4" />
            </button>
          </UiDropdownMenuTrigger>
          <UiDropdownMenuContent align="end" class="w-40">
            <UiDropdownMenuItem
              v-if="canEditPost"
              class="cursor-pointer"
              @select="emit('edit', post)"
            >
              <Pencil class="size-3.5" />
              <span>{{ $t('common.edit') }}</span>
            </UiDropdownMenuItem>
            <UiDropdownMenuItem
              v-if="canDeletePost"
              class="cursor-pointer text-destructive focus:text-destructive"
              @select="emit('delete', post)"
            >
              <Trash2 class="size-3.5" />
              <span>{{ $t('common.delete') }}</span>
            </UiDropdownMenuItem>
          </UiDropdownMenuContent>
        </UiDropdownMenu>
      </div>

      <!-- Caption -->
      <p class="mt-4 whitespace-pre-line text-sm leading-relaxed text-foreground/90 sm:text-[15px]">
        {{ post.caption }}
      </p>

      <!-- Hashtag Chips -->
      <div
        v-if="Array.isArray(post.hashtags) && post.hashtags.length > 0"
        class="mt-3.5 flex flex-wrap gap-1.5"
      >
        <button
          v-for="tag in post.hashtags"
          :key="tag"
          type="button"
          class="rounded-full px-3 py-1 text-xs font-medium transition-colors"
          :class="
            activeHashtag?.toLowerCase() === tag.toLowerCase()
              ? 'bg-brand-lime font-semibold text-brand-lime-foreground'
              : 'bg-surface-sky/85 text-foreground/85 hover:bg-surface-sky'
          "
          @click="emit('selectHashtag', tag)"
        >
          #{{ tag }}
        </button>
      </div>
    </div>

    <!-- Adaptive Multi-Photo Collage Grid -->
    <div v-if="images.length > 0" class="w-full overflow-hidden">
      <!-- 1 Photo -->
      <button
        v-if="images.length === 1"
        type="button"
        class="group relative block max-h-[460px] w-full overflow-hidden bg-muted"
        @click="openPhoto(0)"
      >
        <img
          :src="images[0]"
          :alt="post.caption"
          loading="lazy"
          class="h-[340px] w-full object-cover transition-transform duration-300 group-hover:scale-[1.02] sm:h-[420px]"
        />
      </button>

      <!-- 2 Photos -->
      <div
        v-else-if="images.length === 2"
        class="grid grid-cols-2 gap-1 bg-background"
      >
        <button
          v-for="(img, idx) in images"
          :key="`${img}-${idx}`"
          type="button"
          class="group relative block h-64 overflow-hidden bg-muted sm:h-72"
          @click="openPhoto(idx)"
        >
          <img
            :src="img"
            :alt="`${authorName} photo ${idx + 1}`"
            loading="lazy"
            class="size-full object-cover transition-transform duration-300 group-hover:scale-105"
          />
        </button>
      </div>

      <!-- 3 Photos -->
      <div
        v-else-if="images.length === 3"
        class="grid grid-cols-2 gap-1 bg-background"
      >
        <button
          type="button"
          class="group relative col-span-2 block h-60 overflow-hidden bg-muted sm:h-72"
          @click="openPhoto(0)"
        >
          <img
            :src="images[0]"
            :alt="`${authorName} photo 1`"
            loading="lazy"
            class="size-full object-cover transition-transform duration-300 group-hover:scale-105"
          />
        </button>
        <button
          v-for="(img, idx) in images.slice(1, 3)"
          :key="`${img}-${idx + 1}`"
          type="button"
          class="group relative block h-48 overflow-hidden bg-muted sm:h-52"
          @click="openPhoto(idx + 1)"
        >
          <img
            :src="img"
            :alt="`${authorName} photo ${idx + 2}`"
            loading="lazy"
            class="size-full object-cover transition-transform duration-300 group-hover:scale-105"
          />
        </button>
      </div>

      <!-- 4 Photos (2x2) -->
      <div
        v-else-if="images.length === 4"
        class="grid grid-cols-2 gap-1 bg-background"
      >
        <button
          v-for="(img, idx) in images"
          :key="`${img}-${idx}`"
          type="button"
          class="group relative block h-48 overflow-hidden bg-muted sm:h-56"
          @click="openPhoto(idx)"
        >
          <img
            :src="img"
            :alt="`${authorName} photo ${idx + 1}`"
            loading="lazy"
            class="size-full object-cover transition-transform duration-300 group-hover:scale-105"
          />
        </button>
      </div>

      <!-- 5+ Photos: 2 top + 3 bottom with +N overlay -->
      <div v-else class="space-y-1 bg-background">
        <div class="grid grid-cols-2 gap-1">
          <button
            v-for="(img, idx) in images.slice(0, 2)"
            :key="`${img}-${idx}`"
            type="button"
            class="group relative block h-52 overflow-hidden bg-muted sm:h-64"
            @click="openPhoto(idx)"
          >
            <img
              :src="img"
              :alt="`${authorName} photo ${idx + 1}`"
              loading="lazy"
              class="size-full object-cover transition-transform duration-300 group-hover:scale-105"
            />
          </button>
        </div>

        <div class="grid grid-cols-3 gap-1">
          <button
            v-for="(img, idx) in images.slice(2, 5)"
            :key="`${img}-${idx + 2}`"
            type="button"
            class="group relative block h-36 overflow-hidden bg-muted sm:h-48"
            @click="openPhoto(idx + 2)"
          >
            <img
              :src="img"
              :alt="`${authorName} photo ${idx + 3}`"
              loading="lazy"
              class="size-full object-cover transition-transform duration-300 group-hover:scale-105"
            />
            <div
              v-if="idx === 2 && extraImagesCount > 0"
              class="absolute inset-0 flex items-center justify-center bg-black/55 backdrop-blur-[1px] transition-colors group-hover:bg-black/45"
            >
              <span class="text-2xl font-bold tracking-tight text-white sm:text-3xl">
                +{{ extraImagesCount }}
              </span>
            </div>
          </button>
        </div>
      </div>
    </div>

    <!-- Action Bar -->
    <div class="flex items-center justify-between border-t border-border/60 px-5 py-3 sm:px-6">
      <div class="flex items-center gap-1 sm:gap-2">
        <button
          type="button"
          :disabled="isLiking"
          class="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors disabled:opacity-60"
          :class="
            post.is_liked
              ? 'bg-rose-50 text-rose-600 dark:bg-rose-950/40 dark:text-rose-400'
              : 'text-muted-foreground hover:bg-muted hover:text-foreground'
          "
          @click="emit('toggleLike', post.id)"
        >
          <Heart
            class="size-4"
            :class="post.is_liked ? 'fill-rose-500 text-rose-500' : ''"
          />
          <span>{{ post.likes_count }}</span>
        </button>

        <button
          type="button"
          class="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors"
          :class="
            showComments
              ? 'bg-muted text-foreground'
              : 'text-muted-foreground hover:bg-muted hover:text-foreground'
          "
          @click="toggleComments"
        >
          <MessageCircle class="size-4" />
          <span>{{ post.comments_count }}</span>
        </button>

        <button
          type="button"
          class="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          @click="handleShare"
        >
          <Check v-if="copiedShare" class="size-4 text-emerald-600" />
          <Share2 v-else class="size-4" />
          <span class="hidden sm:inline">
            {{ copiedShare ? $t('community.copied') : $t('community.share') }}
          </span>
        </button>
      </div>
    </div>

    <!-- Expandable Live Comments Section -->
    <div
      v-if="showComments"
      class="space-y-3 border-t border-border/60 bg-muted/20 px-5 py-4 sm:px-6"
    >
      <p v-if="commentError" class="text-xs font-medium text-destructive">
        {{ commentError }}
      </p>

      <!-- Comments Loading Skeleton -->
      <div v-if="isLoadingComments" class="space-y-2.5">
        <div v-for="n in 2" :key="n" class="flex items-start gap-2.5">
          <UiSkeleton class="size-7 shrink-0 rounded-full" />
          <UiSkeleton class="h-12 flex-1 rounded-2xl" />
        </div>
      </div>

      <!-- Comments List -->
      <div v-else-if="comments.length > 0" class="space-y-2.5">
        <div
          v-for="comment in comments"
          :key="comment.id"
          class="group flex items-start gap-2.5"
        >
          <UiAvatar class="size-7 shrink-0 border border-border/60">
            <UiAvatarImage
              :src="getCommentAuthorAvatar(comment)"
              :alt="getCommentAuthorName(comment)"
            />
            <UiAvatarFallback class="text-[10px]">
              {{ getCommentAuthorName(comment).slice(0, 2).toUpperCase() }}
            </UiAvatarFallback>
          </UiAvatar>
          <div class="min-w-0 flex-1 rounded-2xl bg-card px-3.5 py-2 text-xs shadow-2xs">
            <div class="flex items-center justify-between gap-2">
              <span class="font-semibold text-foreground">
                {{ getCommentAuthorName(comment) }}
              </span>
              <div class="flex items-center gap-2">
                <span class="text-[11px] text-muted-foreground">
                  {{ formatCommentTime(comment.created_at) }}
                </span>
                <button
                  v-if="canDeleteComment(comment)"
                  type="button"
                  :disabled="deletingCommentId === comment.id"
                  class="text-muted-foreground transition-colors hover:text-destructive disabled:opacity-50"
                  aria-label="Delete comment"
                  @click="handleDeleteComment(comment)"
                >
                  <Loader2
                    v-if="deletingCommentId === comment.id"
                    class="size-3 animate-spin"
                  />
                  <Trash2 v-else class="size-3" />
                </button>
              </div>
            </div>
            <p class="mt-0.5 whitespace-pre-line leading-relaxed text-muted-foreground">
              {{ comment.body || comment.content }}
            </p>
          </div>
        </div>
      </div>

      <p v-else class="text-xs text-muted-foreground">
        {{ $t('community.noCommentsYet') }}
      </p>

      <!-- Add Comment Input -->
      <form
        v-if="isAuthenticated"
        class="flex items-center gap-2 pt-1"
        @submit.prevent="submitComment"
      >
        <UiAvatar class="size-7 shrink-0 border border-border/60">
          <UiAvatarImage
            :src="currentUserAvatar || '/icons/profile.png'"
            :alt="currentUserName || 'You'"
          />
          <UiAvatarFallback class="text-[10px]">
            {{ (currentUserName || 'U').slice(0, 2).toUpperCase() }}
          </UiAvatarFallback>
        </UiAvatar>
        <UiInput
          v-model="commentDraft"
          :placeholder="$t('community.writeComment')"
          :disabled="isSubmittingComment"
          class="h-9 flex-1 rounded-full bg-background text-xs"
        />
        <UiButton
          type="submit"
          variant="brand"
          size="sm"
          class="h-9 rounded-full px-3.5"
          :disabled="!commentDraft.trim() || isSubmittingComment"
        >
          <Loader2 v-if="isSubmittingComment" class="size-3.5 animate-spin" />
          <Send v-else class="size-3.5" />
        </UiButton>
      </form>

      <div v-else class="pt-1 text-xs text-muted-foreground">
        <NuxtLink
          to="/auth/login"
          class="font-semibold text-foreground underline underline-offset-4"
        >
          {{ $t('nav.login') }}
        </NuxtLink>
        to leave a comment.
      </div>
    </div>
  </article>
</template>
