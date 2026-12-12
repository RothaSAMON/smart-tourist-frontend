<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import {
  Check,
  Compass,
  Globe,
  Heart,
  Link2,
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
  () =>
    props.post.author?.profile_url ||
    props.post.author?.avatar_url ||
    '/icons/profile.png',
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
    comment.author?.profile_url ||
    comment.author?.avatar_url ||
    comment.user?.profile_url ||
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

const shareFeedback = ref('')

function getShareUrl(): string {
  if (!import.meta.client) return `/community/${props.post.id}`
  return `${window.location.origin}/community/${props.post.id}`
}

function getShareHashtags(): string[] {
  const tags = Array.isArray(props.post.hashtags)
    ? props.post.hashtags
        .map((t) => String(t).trim().replace(/^#+/, ''))
        .filter(Boolean)
    : []
  if (!tags.some((t) => t.toLowerCase() === 'rokmerl')) {
    tags.push('RokMerl')
  }
  return tags.slice(0, 4)
}

function getShareText(includeUrl = false): string {
  const snippet = (props.post.caption || '').trim().slice(0, 160)
  const place = props.post.attraction?.name || props.post.province?.name || 'Cambodia'
  const base = snippet
    ? `${snippet} — ${place}`
    : `Check out this travel moment in ${place} on RokMerl!`
  const hashtags = getShareHashtags()
    .map((t) => `#${t}`)
    .join(' ')
  const parts = [base, hashtags]
  if (includeUrl) parts.push(getShareUrl())
  return parts.filter(Boolean).join('\n')
}

function showShareFeedback(label: string) {
  shareFeedback.value = label
  copiedShare.value = true
  setTimeout(() => {
    copiedShare.value = false
    shareFeedback.value = ''
  }, 2600)
}

async function copyText(value: string, feedbackLabel?: string) {
  if (!import.meta.client) return
  try {
    if (navigator.clipboard) {
      await navigator.clipboard.writeText(value)
    } else {
      const textarea = document.createElement('textarea')
      textarea.value = value
      textarea.style.position = 'fixed'
      textarea.style.opacity = '0'
      document.body.appendChild(textarea)
      textarea.select()
      document.execCommand('copy')
      document.body.removeChild(textarea)
    }
    if (feedbackLabel) showShareFeedback(feedbackLabel)
  } catch {
    // Ignore clipboard failure
  }
}

async function copyShareLink(feedbackLabel?: string) {
  await copyText(getShareUrl(), feedbackLabel || 'Copied!')
}

function openSocialShare(platform: 'facebook' | 'linkedin' | 'x' | 'telegram' | 'instagram') {
  if (!import.meta.client) return
  const rawUrl = getShareUrl()
  const url = encodeURIComponent(rawUrl)
  const text = encodeURIComponent(getShareText(false))
  const textWithUrl = getShareText(true)
  const primaryHashtag = encodeURIComponent(`#${getShareHashtags()[0] || 'RokMerl'}`)

  if (platform === 'instagram') {
    copyText(textWithUrl, 'Copied for Instagram')
    window.open('https://www.instagram.com/', '_blank', 'noopener,noreferrer')
    return
  }

  if (platform === 'facebook') {
    // Copy caption + hashtags + link as backup (Facebook ignores localhost URLs and sometimes strips quote)
    copyText(textWithUrl, 'Copied post for Facebook')
    const fbUrl = `https://www.facebook.com/sharer/sharer.php?u=${url}&quote=${encodeURIComponent(textWithUrl)}&hashtag=${primaryHashtag}`
    window.open(fbUrl, '_blank', 'noopener,noreferrer,width=640,height=580')
    return
  }

  const shareUrls: Record<'linkedin' | 'x' | 'telegram', string> = {
    linkedin: `https://www.linkedin.com/sharing/share-offsite/?url=${url}`,
    x: `https://twitter.com/intent/tweet?url=${url}&text=${text}`,
    telegram: `https://t.me/share/url?url=${url}&text=${text}`,
  }

  window.open(shareUrls[platform], '_blank', 'noopener,noreferrer,width=640,height=580')
}

const supportsNativeShare = computed(
  () => import.meta.client && typeof navigator !== 'undefined' && typeof navigator.share === 'function',
)

async function handleNativeShare() {
  if (!import.meta.client || typeof navigator.share !== 'function') return
  try {
    await navigator.share({
      title: props.post.attraction?.name || `${authorName.value} on RokMerl`,
      text: getShareText(),
      url: getShareUrl(),
    })
  } catch {
    // User dismissed native share sheet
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

              <!-- Non-Active Post Status Pill (Creator / Admin only) -->
              <span
                v-if="post.status && post.status.toLowerCase() !== 'active'"
                class="inline-flex items-center gap-1 rounded-full border border-amber-300/80 bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold capitalize text-amber-800 dark:border-amber-700/60 dark:bg-amber-950/50 dark:text-amber-300"
              >
                {{ post.status }}
              </span>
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

        <UiDropdownMenu>
          <UiDropdownMenuTrigger as-child>
            <button
              type="button"
              class="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
              <Check v-if="copiedShare" class="size-4 text-emerald-600" />
              <Share2 v-else class="size-4" />
              <span class="hidden sm:inline">
                {{ copiedShare ? (shareFeedback || $t('community.copied')) : $t('community.share') }}
              </span>
            </button>
          </UiDropdownMenuTrigger>

          <UiDropdownMenuContent align="start" class="w-52 rounded-2xl p-1.5">
            <UiDropdownMenuItem
              class="cursor-pointer gap-2.5 rounded-xl py-2 text-xs font-medium"
              @select="copyShareLink($t('community.copied'))"
            >
              <Link2 class="size-4 text-muted-foreground" />
              <span>Copy link</span>
            </UiDropdownMenuItem>

            <UiDropdownMenuSeparator class="my-1" />

            <UiDropdownMenuItem
              class="cursor-pointer gap-2.5 rounded-xl py-2 text-xs font-medium"
              @select="openSocialShare('facebook')"
            >
              <svg class="size-4 shrink-0 text-[#1877F2]" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
              </svg>
              <span>Facebook</span>
            </UiDropdownMenuItem>

            <UiDropdownMenuItem
              class="cursor-pointer gap-2.5 rounded-xl py-2 text-xs font-medium"
              @select="openSocialShare('telegram')"
            >
              <svg class="size-4 shrink-0 text-[#26A5E4]" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M11.944 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0a12 12 0 0 0-.056 0zm4.962 7.224c.1-.002.321.023.465.14a.506.506 0 0 1 .171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.48.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635z" />
              </svg>
              <span>Telegram</span>
            </UiDropdownMenuItem>

            <UiDropdownMenuItem
              class="cursor-pointer gap-2.5 rounded-xl py-2 text-xs font-medium"
              @select="openSocialShare('linkedin')"
            >
              <svg class="size-4 shrink-0 text-[#0A66C2]" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 0 1-2.063-2.065 2.064 2.064 0 1 1 2.063 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z" />
              </svg>
              <span>LinkedIn</span>
            </UiDropdownMenuItem>

            <UiDropdownMenuItem
              class="cursor-pointer gap-2.5 rounded-xl py-2 text-xs font-medium"
              @select="openSocialShare('instagram')"
            >
              <svg class="size-4 shrink-0 text-[#E4405F]" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zM12 0C8.741 0 8.333.014 7.053.072 2.695.272.273 2.69.073 7.052.014 8.333 0 8.741 0 12c0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98C8.333 23.986 8.741 24 12 24c3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98C15.668.014 15.259 0 12 0zm0 5.838a6.162 6.162 0 1 0 0 12.324 6.162 6.162 0 0 0 0-12.324zM12 16a4 4 0 1 1 0-8 4 4 0 0 1 0 8zm6.406-11.845a1.44 1.44 0 1 0 0 2.881 1.44 1.44 0 0 0 0-2.881z" />
              </svg>
              <span>Instagram</span>
            </UiDropdownMenuItem>

            <UiDropdownMenuItem
              class="cursor-pointer gap-2.5 rounded-xl py-2 text-xs font-medium"
              @select="openSocialShare('x')"
            >
              <svg class="size-3.5 shrink-0 text-foreground" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
              </svg>
              <span>X (Twitter)</span>
            </UiDropdownMenuItem>

            <template v-if="supportsNativeShare">
              <UiDropdownMenuSeparator class="my-1" />
              <UiDropdownMenuItem
                class="cursor-pointer gap-2.5 rounded-xl py-2 text-xs font-medium"
                @select="handleNativeShare"
              >
                <Share2 class="size-4 text-muted-foreground" />
                <span>More options…</span>
              </UiDropdownMenuItem>
            </template>
          </UiDropdownMenuContent>
        </UiDropdownMenu>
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
