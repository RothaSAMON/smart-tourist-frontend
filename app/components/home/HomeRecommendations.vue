<script setup lang="ts">
import { computed } from 'vue'
import { AlertCircle, ArrowUpRight, RefreshCw, Star } from '@lucide/vue'
import { NuxtLink } from '#components'
import type { DestinationAttraction, SearchFilters } from '@/types/tourism'

const props = withDefaults(
  defineProps<{
    attractions: DestinationAttraction[]
    categories: string[]
    activeCategory: string
    searchFilters: SearchFilters
    isLoading: boolean
    errorMessage: string
    isFavorite: (id: string) => boolean
    canPreview?: boolean
  }>(),
  {
    canPreview: true,
  },
)

const emit = defineEmits<{
  selectCategory: [category: string]
  resetFilters: []
  toggleFavorite: [id: string]
  retry: []
}>()

const visibleAttractions = computed(() => props.attractions.slice(0, 6))
const heroCard = computed(() => visibleAttractions.value[0] ?? null)
const topRightCards = computed(() => visibleAttractions.value.slice(1, 3))
const bottomRightCards = computed(() => visibleAttractions.value.slice(3, 6))

const activeSearchLabel = computed(() => {
  const parts: string[] = []
  if (props.searchFilters.province.trim()) {
    parts.push(`Province: ${props.searchFilters.province.trim()}`)
  }
  if (props.searchFilters.attraction.trim()) {
    parts.push(`Attraction: "${props.searchFilters.attraction.trim()}"`)
  }
  return parts.join(' · ')
})
</script>

<template>
  <section id="recommendations" class="py-12 sm:py-16">
    <!-- Editorial Header -->
    <div class="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
      <div class="max-w-2xl">
        <div class="inline-flex items-center gap-2 text-[11px] font-bold tracking-[0.18em] text-muted-foreground uppercase">
          <span class="size-2 rounded-full bg-brand-lime" />
          <span>{{ $t('home.featuredDestinations') }}</span>
        </div>

        <h2 class="mt-2.5 text-3xl font-black tracking-tight text-foreground uppercase sm:text-4xl lg:text-5xl">
          {{ $t('home.recommendationsTitle') }}
        </h2>

        <p class="mt-2.5 max-w-xl text-sm leading-relaxed text-muted-foreground sm:text-base">
          {{ $t('home.recommendationsSubtitle') }}
        </p>
      </div>

      <NuxtLink
        to="/explore"
        class="inline-flex shrink-0 items-center gap-2.5 rounded-full border border-border bg-card py-1.5 pr-1.5 pl-4 text-xs font-semibold text-foreground shadow-2xs transition-all hover:border-foreground/30 hover:shadow-xs sm:text-sm"
      >
        <span>{{ $t('common.exploreAll') }}</span>
        <span class="flex size-7 items-center justify-center rounded-full bg-foreground text-background">
          <ArrowUpRight class="size-3.5" />
        </span>
      </NuxtLink>
    </div>

    <!-- Compact Single-Line Category Pills -->
    <div
      class="mt-6 flex items-center gap-1.5 overflow-x-auto [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden"
      role="tablist"
      aria-label="Filter Cambodian attractions by category"
    >
      <button
        v-for="category in categories"
        :key="category"
        type="button"
        role="tab"
        :aria-selected="activeCategory === category"
        class="h-8 shrink-0 rounded-full px-4 text-xs font-medium transition-colors"
        :class="
          activeCategory === category
            ? 'bg-brand-lime font-semibold text-brand-lime-foreground shadow-2xs'
            : 'border border-border/80 bg-card text-muted-foreground hover:border-foreground/30 hover:text-foreground'
        "
        @click="emit('selectCategory', category)"
      >
        {{ category === 'All' ? $t('common.all') : category }}
      </button>
    </div>

    <!-- Active Search Notice -->
    <div
      v-if="activeSearchLabel"
      class="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-border/70 bg-muted/40 px-4 py-2.5 text-xs"
    >
      <span class="font-medium text-foreground">
        {{ $t('home.activeSearch') }}: {{ activeSearchLabel }}
      </span>
      <button
        type="button"
        class="font-semibold text-foreground underline underline-offset-4 hover:text-muted-foreground"
        @click="emit('resetFilters')"
      >
        {{ $t('common.resetFilters') }}
      </button>
    </div>

    <!-- Error State -->
    <div
      v-if="errorMessage"
      class="mt-6 flex flex-col items-center justify-center rounded-3xl border border-destructive/30 bg-destructive/10 px-6 py-12 text-center"
    >
      <AlertCircle class="size-7 text-destructive" />
      <p class="mt-2.5 text-sm font-semibold text-destructive">
        {{ errorMessage }}
      </p>
      <UiButton variant="brand" size="sm" class="mt-4" @click="emit('retry')">
        <RefreshCw class="size-3.5" />
        {{ $t('common.retry') }}
      </UiButton>
    </div>

    <!-- Loading Skeleton (Horizontal Strip on Mobile, 6-Card Bento Grid on Desktop) -->
    <template v-else-if="isLoading">
      <div class="-mx-4 mt-6 flex gap-3.5 overflow-hidden px-4 sm:-mx-6 sm:px-6 lg:hidden">
        <UiSkeleton
          v-for="n in 3"
          :key="n"
          class="h-[360px] w-[80vw] max-w-[310px] shrink-0 rounded-3xl"
        />
      </div>
      <div class="mt-6 hidden grid-cols-12 gap-4 lg:grid">
        <UiSkeleton class="col-span-6 h-[520px] w-full rounded-3xl" />
        <div class="col-span-6 flex h-[520px] flex-col gap-4">
          <div class="grid flex-1 grid-cols-2 gap-4">
            <UiSkeleton class="h-full w-full rounded-3xl" />
            <UiSkeleton class="h-full w-full rounded-3xl" />
          </div>
          <div class="grid flex-1 grid-cols-3 gap-4">
            <UiSkeleton class="h-full w-full rounded-3xl" />
            <UiSkeleton class="h-full w-full rounded-3xl" />
            <UiSkeleton class="h-full w-full rounded-3xl" />
          </div>
        </div>
      </div>
    </template>

    <!-- Responsive Attractions Showcase -->
    <template v-else-if="heroCard">
      <!-- MOBILE / TABLET (< lg): Horizontal Snap-Scroll Carousel -->
      <div
        class="-mx-4 mt-6 flex snap-x snap-mandatory gap-3.5 overflow-x-auto px-4 pb-1 sm:-mx-6 sm:px-6 lg:hidden [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden"
      >
        <component
          :is="canPreview ? NuxtLink : 'div'"
          v-for="item in visibleAttractions"
          :key="`mob-${item.id}`"
          :to="canPreview ? `/attractions/${item.id}` : undefined"
          class="group relative flex h-[360px] w-[80vw] max-w-[310px] shrink-0 snap-start flex-col justify-between overflow-hidden rounded-3xl bg-neutral-900 p-4 shadow-xs sm:w-[300px]"
        >
          <img
            :src="item.imageUrl"
            :alt="item.name"
            loading="lazy"
            class="absolute inset-0 size-full object-cover transition-transform duration-500 group-hover:scale-105"
          />
          <div
            class="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-black/15"
          />

          <!-- Top Row: Category + Favorite -->
          <div class="relative z-10 flex items-center justify-between gap-2">
            <span class="truncate rounded-full bg-white/95 px-3 py-1 text-[10px] font-bold tracking-wider text-neutral-900 uppercase shadow-xs">
              {{ item.category }}
            </span>
            <div @click.stop.prevent>
              <CommonFavoriteButton
                type="attraction"
                :id="item.id"
                :initial-favorited="item.isFavorited"
                :initial-count="item.favoritesCount"
                variant="overlay"
              />
            </div>
          </div>

          <!-- Bottom Content -->
          <div class="relative z-10 flex items-end justify-between gap-3">
            <div class="min-w-0">
              <h3 class="line-clamp-2 text-xl leading-snug font-bold tracking-tight text-white">
                {{ item.name }}
              </h3>
              <p
                v-if="item.description"
                class="mt-1 line-clamp-2 text-xs leading-relaxed text-white/80"
              >
                {{ item.description }}
              </p>
              <div class="mt-2.5 flex flex-wrap items-center gap-1.5 text-[11px] text-white/75">
                <span class="truncate">{{ item.province }}</span>
                <span>·</span>
                <span class="inline-flex items-center gap-0.5 font-semibold text-white">
                  <Star class="size-3 fill-brand-lime text-brand-lime" />
                  {{ item.rating.toFixed(1) }}
                </span>
                <span>·</span>
                <span>{{ item.entryFee }}</span>
              </div>
            </div>

            <span class="flex size-10 shrink-0 items-center justify-center rounded-full bg-brand-lime text-brand-lime-foreground shadow-md transition-transform duration-200 group-hover:scale-110">
              <ArrowUpRight class="size-4" />
            </span>
          </div>
        </component>
      </div>

      <!-- DESKTOP (lg+): 6-Card Bento Grid -->
      <div class="animate-stagger mt-6 hidden grid-cols-12 gap-4 lg:grid">
      <!-- CARD 01: Featured Large Left Tile -->
      <component
        :is="canPreview ? NuxtLink : 'div'"
        :to="canPreview ? `/attractions/${heroCard.id}` : undefined"
        class="group relative flex min-h-[380px] flex-col justify-between overflow-hidden rounded-3xl bg-neutral-900 p-5 shadow-xs sm:p-6 lg:h-[520px]"
        :class="topRightCards.length > 0 ? 'lg:col-span-6' : 'lg:col-span-12'"
      >
        <img
          :src="heroCard.imageUrl"
          :alt="heroCard.name"
          class="absolute inset-0 size-full object-cover transition-transform duration-500 group-hover:scale-105"
        />
        <div
          class="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-black/15"
        />

        <!-- Top Row: Category Pill + Favorite Button -->
        <div class="relative z-10 flex items-center justify-between gap-2">
          <span class="rounded-full bg-white/95 px-3 py-1 text-[10px] font-bold tracking-wider text-neutral-900 uppercase shadow-xs">
            {{ heroCard.category }}
          </span>
          <div @click.stop.prevent>
            <CommonFavoriteButton
              type="attraction"
              :id="heroCard.id"
              :initial-favorited="heroCard.isFavorited"
              :initial-count="heroCard.favoritesCount"
              variant="overlay"
            />
          </div>
        </div>

        <!-- Bottom Content -->
        <div class="relative z-10 flex items-end justify-between gap-4">
          <div class="min-w-0 max-w-md">
            <h3 class="text-3xl leading-tight font-bold tracking-tight text-white sm:text-4xl">
              {{ heroCard.name }}
            </h3>
            <p
              v-if="heroCard.description"
              class="mt-2 line-clamp-2 text-xs leading-relaxed text-white/80 sm:text-sm"
            >
              {{ heroCard.description }}
            </p>
            <div class="mt-3 flex flex-wrap items-center gap-2.5 text-xs text-white/75">
              <span>{{ heroCard.province }}</span>
              <span>·</span>
              <span class="inline-flex items-center gap-1 font-semibold text-white">
                <Star class="size-3.5 fill-brand-lime text-brand-lime" />
                {{ heroCard.rating.toFixed(1) }}
              </span>
              <!-- <span>·</span> -->
              <!-- <span>{{ heroCard.entryFee }}</span> -->
            </div>
          </div>

          <span class="flex size-11 shrink-0 items-center justify-center rounded-full bg-brand-lime text-brand-lime-foreground shadow-md transition-transform duration-200 group-hover:scale-110">
            <ArrowUpRight class="size-5" />
          </span>
        </div>
      </component>

      <!-- RIGHT HALF: Top Row (02, 03) + Bottom Row (04, 05, 06) -->
      <div
        v-if="topRightCards.length > 0"
        class="flex flex-col gap-4 lg:col-span-6 lg:h-[520px]"
      >
        <!-- Top Row: Cards 02 & 03 -->
        <div
          class="grid flex-1 grid-cols-1 gap-4"
          :class="topRightCards.length > 1 ? 'sm:grid-cols-2' : ''"
        >
          <component
            :is="canPreview ? NuxtLink : 'div'"
            v-for="item in topRightCards"
            :key="item.id"
            :to="canPreview ? `/attractions/${item.id}` : undefined"
            class="group relative flex min-h-[220px] flex-col justify-between overflow-hidden rounded-3xl bg-neutral-900 p-4 shadow-xs sm:p-5 lg:min-h-0"
          >
            <img
              :src="item.imageUrl"
              :alt="item.name"
              loading="lazy"
              class="absolute inset-0 size-full object-cover transition-transform duration-500 group-hover:scale-105"
            />
            <div
              class="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-black/15"
            />

            <div class="relative z-10 flex items-center justify-between gap-2">
              <span class="truncate rounded-full bg-white/95 px-2.5 py-0.5 text-[10px] font-bold tracking-wider text-neutral-900 uppercase shadow-xs">
                {{ item.category }}
              </span>
            </div>

            <div class="relative z-10 flex items-end justify-between gap-2">
              <div class="min-w-0">
                <h3 class="line-clamp-2 text-lg leading-snug font-bold tracking-tight text-white sm:text-xl">
                  {{ item.name }}
                </h3>
                <p class="mt-1 flex items-center gap-1.5 text-[11px] text-white/75">
                  <span class="truncate">{{ item.province }}</span>
                  <span>·</span>
                  <span class="inline-flex items-center gap-0.5 font-semibold text-white">
                    <Star class="size-3 fill-brand-lime text-brand-lime" />
                    {{ item.rating.toFixed(1) }}
                  </span>
                </p>
              </div>

              <span class="flex size-9 shrink-0 items-center justify-center rounded-full bg-brand-lime text-brand-lime-foreground shadow-sm transition-transform duration-200 group-hover:scale-110">
                <ArrowUpRight class="size-4" />
              </span>
            </div>
          </component>
        </div>

        <!-- Bottom Row: Cards 04, 05, 06 -->
        <div
          v-if="bottomRightCards.length > 0"
          class="grid flex-1 grid-cols-1 gap-4"
          :class="
            bottomRightCards.length === 1
              ? ''
              : bottomRightCards.length === 2
                ? 'sm:grid-cols-2'
                : 'sm:grid-cols-3'
          "
        >
          <component
            :is="canPreview ? NuxtLink : 'div'"
            v-for="item in bottomRightCards"
            :key="item.id"
            :to="canPreview ? `/attractions/${item.id}` : undefined"
            class="group relative flex min-h-[190px] flex-col justify-between overflow-hidden rounded-3xl bg-neutral-900 p-3.5 shadow-xs sm:p-4 lg:min-h-0"
          >
            <img
              :src="item.imageUrl"
              :alt="item.name"
              loading="lazy"
              class="absolute inset-0 size-full object-cover transition-transform duration-500 group-hover:scale-105"
            />
            <div
              class="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-black/15"
            />

            <div class="relative z-10 flex items-center justify-between gap-1.5">
              <span class="truncate rounded-full bg-white/95 px-2.5 py-0.5 text-[9px] font-bold tracking-wider text-neutral-900 uppercase shadow-xs">
                {{ item.category }}
              </span>
            </div>

            <div class="relative z-10 flex items-end justify-between gap-2">
              <div class="min-w-0">
                <h3 class="line-clamp-2 text-sm leading-snug font-bold tracking-tight text-white sm:text-base">
                  {{ item.name }}
                </h3>
                <p class="mt-0.5 truncate text-[11px] text-white/75">
                  {{ item.province }}
                </p>
              </div>

              <span class="flex size-8 shrink-0 items-center justify-center rounded-full bg-brand-lime text-brand-lime-foreground shadow-sm transition-transform duration-200 group-hover:scale-110">
                <ArrowUpRight class="size-3.5" />
              </span>
            </div>
          </component>
        </div>
      </div>
      </div>
    </template>

    <!-- Empty State -->
    <div
      v-else
      class="mt-6 flex flex-col items-center justify-center rounded-3xl border border-dashed border-border bg-muted/30 px-6 py-14 text-center"
    >
      <p class="text-base font-semibold text-foreground">
        {{ $t('home.noMatchingAttractions') }}
      </p>
      <p class="mt-1 text-sm text-muted-foreground">
        {{ $t('home.noMatchingAttractionsHint') }}
      </p>
      <UiButton
        variant="brand"
        size="sm"
        class="mt-5 font-semibold"
        @click="emit('resetFilters')"
      >
        {{ $t('common.resetFilters') }}
      </UiButton>
    </div>
  </section>
</template>
