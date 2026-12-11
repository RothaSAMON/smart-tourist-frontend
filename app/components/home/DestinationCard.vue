<script setup lang="ts">
import { Pencil, Trash2 } from '@lucide/vue'
import { NuxtLink } from '#components'
import type { DestinationAttraction } from '@/types/tourism'

const props = withDefaults(
  defineProps<{
    attraction: DestinationAttraction
    isFavorite?: boolean
    canPreview?: boolean
    canEdit?: boolean
    canDelete?: boolean
  }>(),
  {
    isFavorite: false,
    canPreview: true,
    canEdit: false,
    canDelete: false,
  },
)

const emit = defineEmits<{
  toggleFavorite: [id: string]
  edit: [id: string]
  delete: [id: string]
}>()
</script>

<template>
  <article
    class="group relative h-[300px] overflow-hidden rounded-2xl bg-neutral-900 shadow-sm transition-all duration-300 hover:-translate-y-1 hover:ring-2 hover:ring-brand-lime hover:shadow-xl sm:h-[320px]"
  >
    <component
      :is="props.canPreview ? NuxtLink : 'div'"
      :to="props.canPreview ? `/attractions/${attraction.id}` : undefined"
      class="block size-full"
    >
      <!-- Full-Bleed Image -->
      <img
        :src="attraction.imageUrl"
        :alt="`${attraction.name} in ${attraction.location}`"
        loading="lazy"
        class="size-full object-cover transition-transform duration-500 group-hover:scale-105"
      />

      <!-- Bottom Gradient Scrim -->
      <div
        class="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-transparent"
      />

      <!-- Top-Left Category & Photo Count Pills (stacked cleanly to never collide with top-right actions) -->
      <div
        class="pointer-events-none absolute top-3.5 left-3.5 flex flex-col items-start gap-1.5"
        :class="
          props.canEdit || props.canDelete
            ? 'max-w-[calc(100%-9.75rem)]'
            : 'max-w-[calc(100%-5.5rem)]'
        "
      >
        <span
          class="max-w-full truncate rounded-full bg-black/45 px-3 py-1 text-[11px] font-medium text-white backdrop-blur-md"
        >
          {{ attraction.category }}
        </span>
        <span
          v-if="attraction.gallery.length > 1"
          class="rounded-full bg-black/55 px-2.5 py-0.5 text-[10px] font-semibold text-white/95 backdrop-blur-md"
        >
          {{ attraction.gallery.length }} photos
        </span>
      </div>

      <!-- Minimal Bottom Content: Name & Description -->
      <div class="absolute inset-x-0 bottom-0 p-4 text-white sm:p-5">
        <h3 class="truncate text-lg font-semibold leading-snug tracking-tight">
          {{ attraction.name }}
        </h3>
        <p class="mt-1 line-clamp-2 text-xs leading-relaxed text-white/80 sm:text-sm">
          {{ attraction.description }}
        </p>
      </div>
    </component>

    <!-- Top-Right Icon Actions (Favorite / Edit / Delete) -->
    <div class="absolute top-3.5 right-3.5 z-10 flex items-center gap-1.5">
      <CommonFavoriteButton
        type="attraction"
        :id="attraction.id"
        :initial-favorited="attraction.isFavorited"
        :initial-count="attraction.favoritesCount"
        variant="overlay"
        show-count
      />
      <button
        v-if="props.canEdit"
        type="button"
        title="Edit attraction"
        :aria-label="`Edit ${attraction.name}`"
        class="flex size-8 items-center justify-center rounded-full bg-black/50 text-white backdrop-blur-md transition-colors hover:bg-brand-lime hover:text-brand-lime-foreground"
        @click.stop.prevent="emit('edit', attraction.id)"
      >
        <Pencil class="size-3.5" />
      </button>
      <button
        v-if="props.canDelete"
        type="button"
        title="Delete attraction"
        :aria-label="`Delete ${attraction.name}`"
        class="flex size-8 items-center justify-center rounded-full bg-black/50 text-white backdrop-blur-md transition-colors hover:bg-destructive hover:text-white"
        @click.stop.prevent="emit('delete', attraction.id)"
      >
        <Trash2 class="size-3.5" />
      </button>
    </div>
  </article>
</template>
