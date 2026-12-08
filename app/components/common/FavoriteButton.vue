<script setup lang="ts">
import { computed, watch } from 'vue'
import { Heart, Loader2 } from '@lucide/vue'
import type { FavoriteType } from '@/types/favorite-api'

const props = withDefaults(
  defineProps<{
    type: FavoriteType
    id: number | string
    initialFavorited?: boolean
    initialCount?: number
    variant?: 'overlay' | 'pill' | 'outline'
    showCount?: boolean
    showLabel?: boolean
  }>(),
  {
    initialFavorited: false,
    initialCount: 0,
    variant: 'overlay',
    showCount: false,
    showLabel: false,
  },
)

const { syncItem, isFavorited, getFavoritesCount, isPending, toggleFavorite } =
  useFavoritesApi()

watch(
  () => [props.id, props.initialFavorited, props.initialCount] as const,
  ([id, fav, count]) => {
    if (id !== undefined && id !== null && String(id) !== '') {
      syncItem(props.type, {
        id,
        is_favorited: typeof fav === 'boolean' ? fav : undefined,
        favorites_count: typeof count === 'number' ? count : undefined,
      })
    }
  },
  { immediate: true },
)

const favorited = computed(() =>
  isFavorited(props.type, props.id, props.initialFavorited),
)
const count = computed(() =>
  getFavoritesCount(props.type, props.id, props.initialCount),
)
const pending = computed(() => isPending(props.type, props.id))

async function handleClick() {
  await toggleFavorite(props.type, props.id)
}
</script>

<template>
  <!-- Overlay icon button (for image cards) -->
  <button
    v-if="variant === 'overlay'"
    type="button"
    :disabled="pending"
    :aria-pressed="favorited"
    :aria-label="favorited ? $t('favorites.remove') : $t('favorites.save')"
    :title="favorited ? $t('favorites.saved') : $t('favorites.save')"
    class="inline-flex items-center justify-center gap-1 rounded-full bg-black/50 text-white backdrop-blur-md transition-all hover:scale-105 hover:bg-black/65 disabled:opacity-60"
    :class="showCount && count > 0 ? 'h-8 px-2.5 text-[11px] font-semibold' : 'size-8'"
    @click.stop.prevent="handleClick"
  >
    <Loader2 v-if="pending" class="size-3.5 animate-spin" />
    <Heart
      v-else
      class="size-3.5 transition-colors"
      :class="favorited ? 'fill-rose-500 text-rose-500' : 'text-white'"
    />
    <span v-if="showCount && count > 0">{{ count }}</span>
  </button>

  <!-- Pill / Outline button (for detail headers & footers) -->
  <button
    v-else
    type="button"
    :disabled="pending"
    :aria-pressed="favorited"
    class="inline-flex items-center justify-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors disabled:opacity-60"
    :class="
      favorited
        ? 'border-rose-200 bg-rose-50 text-rose-600 hover:bg-rose-100 dark:border-rose-800/60 dark:bg-rose-950/40 dark:text-rose-400'
        : 'border-border bg-background text-foreground hover:bg-muted'
    "
    @click.stop.prevent="handleClick"
  >
    <Loader2 v-if="pending" class="size-3.5 animate-spin" />
    <Heart
      v-else
      class="size-3.5 transition-colors"
      :class="favorited ? 'fill-rose-500 text-rose-500' : ''"
    />
    <span v-if="showLabel">
      {{ favorited ? $t('favorites.saved') : $t('favorites.save') }}
    </span>
    <span
      v-if="showCount"
      class="rounded-full bg-black/5 px-1.5 py-0.5 text-[11px] dark:bg-white/10"
    >
      {{ count }}
    </span>
  </button>
</template>
