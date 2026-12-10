<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import {
  AlertCircle,
  ArrowUpRight,
  Building2,
  Globe,
  Heart,
  MapPin,
  Phone,
  RefreshCw,
} from '@lucide/vue'
import { NuxtLink } from '#components'
import {
  getBusinessCoverImage,
  getBusinessImages,
} from '@/composables/useBusinessesApi'
import type { ApiBusiness } from '@/types/business-api'

const props = withDefaults(
  defineProps<{
    businesses: ApiBusiness[]
    isLoading: boolean
    errorMessage: string
    canPreview?: boolean
    canCreate?: boolean
  }>(),
  {
    canPreview: true,
    canCreate: false,
  },
)

const emit = defineEmits<{
  retry: []
}>()

const selectedBusinessId = ref<number | null>(null)

watch(
  () => props.businesses,
  (list) => {
    if (list.length === 0) {
      selectedBusinessId.value = null
      return
    }
    if (!list.some((b) => b.id === selectedBusinessId.value)) {
      selectedBusinessId.value = list[0]!.id
    }
  },
  { immediate: true },
)

const featuredBusiness = computed<ApiBusiness | null>(() => {
  if (props.businesses.length === 0) return null
  return (
    props.businesses.find((b) => b.id === selectedBusinessId.value) ??
    props.businesses[0] ??
    null
  )
})

function selectBusiness(biz: ApiBusiness) {
  selectedBusinessId.value = biz.id
}

function getOwnerInitials(biz: ApiBusiness): string {
  const name = biz.user?.name || biz.name || 'RM'
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length <= 1) return name.slice(0, 2).toUpperCase()
  return `${parts[0]![0] ?? ''}${parts[parts.length - 1]![0] ?? ''}`.toUpperCase()
}
</script>

<template>
  <section id="businesses" class="py-12 sm:py-16">
    <!-- Editorial Section Header -->
    <div class="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
      <div class="max-w-2xl">
        <div class="inline-flex items-center gap-2 text-[11px] font-bold tracking-[0.18em] text-muted-foreground uppercase">
          <span class="size-2 rounded-full bg-brand-lime" />
          <span>{{ $t('home.businessesBadge') }}</span>
        </div>

        <h2 class="mt-2.5 text-3xl font-black tracking-tight text-foreground uppercase sm:text-4xl lg:text-5xl">
          {{ $t('home.businessesTitle') }}
        </h2>

        <p class="mt-2.5 max-w-xl text-sm leading-relaxed text-muted-foreground sm:text-base">
          {{ $t('home.businessesSubtitle') }}
        </p>
      </div>

      <NuxtLink
        to="/business"
        class="inline-flex shrink-0 items-center gap-2.5 rounded-full border border-border bg-card py-1.5 pr-1.5 pl-4 text-xs font-semibold text-foreground shadow-2xs transition-all hover:border-foreground/30 hover:shadow-xs sm:text-sm"
      >
        <span>{{ $t('home.viewAllBusinesses') }}</span>
        <span class="flex size-7 items-center justify-center rounded-full bg-foreground text-background">
          <ArrowUpRight class="size-3.5" />
        </span>
      </NuxtLink>
    </div>

    <!-- Error State -->
    <div
      v-if="errorMessage"
      class="mt-8 flex flex-col items-center justify-center rounded-3xl border border-destructive/30 bg-destructive/10 px-6 py-10 text-center"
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

    <!-- Loading Skeleton (Matches 2-Column Editorial Split) -->
    <div
      v-else-if="isLoading"
      class="mt-8 grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)]"
    >
      <div class="grid overflow-hidden rounded-3xl border border-border/80 bg-card sm:grid-cols-2 lg:h-[430px]">
        <UiSkeleton class="h-64 w-full rounded-none sm:h-full" />
        <div class="flex flex-col justify-between p-6">
          <div class="space-y-3">
            <div class="flex items-center justify-between">
              <UiSkeleton class="h-3.5 w-32 rounded-md" />
              <UiSkeleton class="h-8 w-20 rounded-full" />
            </div>
            <UiSkeleton class="h-3.5 w-40 rounded-md" />
            <UiSkeleton class="h-8 w-4/5 rounded-lg" />
            <UiSkeleton class="h-4 w-full rounded-md" />
            <UiSkeleton class="h-4 w-3/4 rounded-md" />
          </div>
          <div class="mt-6 flex items-center justify-between border-t border-border/60 pt-4">
            <div class="flex items-center gap-2.5">
              <UiSkeleton class="size-9 rounded-full" />
              <div class="space-y-1">
                <UiSkeleton class="h-2.5 w-14 rounded-md" />
                <UiSkeleton class="h-3.5 w-24 rounded-md" />
              </div>
            </div>
            <UiSkeleton class="size-10 rounded-full" />
          </div>
        </div>
      </div>

      <div class="flex flex-col gap-3 lg:h-[430px]">
        <div class="flex-1 space-y-3 overflow-hidden">
          <div
            v-for="n in 3"
            :key="n"
            class="flex items-center gap-3.5 rounded-2xl border border-border/80 bg-card p-3"
          >
            <UiSkeleton class="size-16 shrink-0 rounded-2xl" />
            <div class="flex-1 space-y-1.5">
              <UiSkeleton class="h-3 w-20 rounded-md" />
              <UiSkeleton class="h-4 w-3/4 rounded-md" />
              <UiSkeleton class="h-3 w-1/2 rounded-md" />
            </div>
            <UiSkeleton class="size-9 rounded-full" />
          </div>
        </div>
        <UiSkeleton class="h-12 w-full rounded-full" />
      </div>
    </div>

    <!-- Main Split Showcase: Featured Card (Left) + Scrollable List (Right) -->
    <div
      v-else-if="featuredBusiness"
      class="animate-reveal mt-8 grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)]"
    >
      <!-- LEFT: Featured Business Spotlight Card -->
      <article
        :key="featuredBusiness.id"
        class="animate-reveal grid grid-cols-1 overflow-hidden rounded-3xl border border-border/80 bg-card shadow-xs sm:grid-cols-2 lg:h-[430px]"
      >
        <!-- Photo Half -->
        <div class="relative h-64 overflow-hidden bg-muted sm:h-full">
          <component
            :is="canPreview ? NuxtLink : 'div'"
            :to="canPreview ? `/businesses/${featuredBusiness.id}` : undefined"
            class="block size-full"
          >
            <img
              :src="getBusinessCoverImage(featuredBusiness)"
              :alt="featuredBusiness.name"
              class="size-full object-cover transition-transform duration-500 hover:scale-105"
            />
          </component>

          <!-- Top-left Category Pill -->
          <span class="pointer-events-none absolute top-4 left-4 rounded-full bg-white/95 px-3 py-1 text-[10px] font-bold tracking-wider text-neutral-900 uppercase shadow-xs">
            {{ featuredBusiness.category }}
          </span>

          <!-- Bottom-left Province Pill -->
          <span
            v-if="featuredBusiness.province?.name"
            class="pointer-events-none absolute bottom-4 left-4 inline-flex items-center gap-1.5 rounded-full bg-black/65 px-3 py-1 text-xs font-medium text-white backdrop-blur-md"
          >
            <MapPin class="size-3.5 text-brand-lime" />
            {{ featuredBusiness.province.name }}
          </span>

          <!-- Photo Count Pill -->
          <span
            v-if="getBusinessImages(featuredBusiness).length > 1"
            class="pointer-events-none absolute right-4 bottom-4 rounded-full bg-black/60 px-2.5 py-1 text-[11px] font-semibold text-white backdrop-blur-md"
          >
            {{ getBusinessImages(featuredBusiness).length }} {{ $t('common.photos') }}
          </span>
        </div>

        <!-- Details Half -->
        <div class="flex flex-col justify-between p-6 sm:p-7">
          <div>
            <!-- Micro Label + Save Pill -->
            <div class="flex items-center justify-between gap-2">
              <span class="text-[10px] font-bold tracking-[0.16em] text-muted-foreground uppercase">
                {{ $t('home.featuredLocalPartner') }}
              </span>
              <CommonFavoriteButton
                type="business"
                :id="featuredBusiness.id"
                :initial-favorited="featuredBusiness.is_favorited"
                :initial-count="featuredBusiness.favorites_count"
                variant="pill"
                show-label
              />
            </div>

            <!-- Compact Meta Strip -->
            <div class="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
              <span
                v-if="featuredBusiness.phone"
                class="inline-flex items-center gap-1"
              >
                <Phone class="size-3.5" />
                {{ featuredBusiness.phone }}
              </span>
              <span
                v-if="featuredBusiness.website"
                class="inline-flex items-center gap-1 truncate"
              >
                <Globe class="size-3.5 shrink-0" />
                <a
                  :href="featuredBusiness.website"
                  target="_blank"
                  rel="noopener noreferrer"
                  class="truncate hover:underline"
                >
                  {{ featuredBusiness.website.replace(/^https?:\/\//, '') }}
                </a>
              </span>
            </div>

            <!-- Business Title -->
            <component
              :is="canPreview ? NuxtLink : 'div'"
              :to="canPreview ? `/businesses/${featuredBusiness.id}` : undefined"
              class="mt-3 block"
            >
              <h3 class="line-clamp-2 text-2xl leading-tight font-bold tracking-tight text-foreground transition-colors hover:text-foreground/80 sm:text-3xl">
                {{ featuredBusiness.name }}
              </h3>
            </component>

            <!-- Address / Description -->
            <p
              v-if="featuredBusiness.address"
              class="mt-3 line-clamp-3 text-sm leading-relaxed text-muted-foreground"
            >
              {{ featuredBusiness.address }}
            </p>
          </div>

          <!-- Footer: Partner Info + Action Arrow -->
          <div class="mt-6 flex items-center justify-between gap-3 border-t border-border/60 pt-4">
            <div class="flex min-w-0 items-center gap-2.5">
              <span class="flex size-9 shrink-0 items-center justify-center rounded-full bg-brand-lime/25 text-xs font-bold text-foreground">
                {{ getOwnerInitials(featuredBusiness) }}
              </span>
              <div class="min-w-0">
                <p class="text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
                  {{ $t('home.listedBy') }}
                </p>
                <p class="truncate text-xs font-bold text-foreground">
                  {{ featuredBusiness.user?.name || $t('home.defaultPartnerName') }}
                </p>
              </div>
            </div>

            <div class="flex shrink-0 items-center gap-3">
              <span
                v-if="Number(featuredBusiness.favorites_count ?? 0) > 0"
                class="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground"
              >
                <Heart class="size-3.5 text-rose-500" />
                {{ featuredBusiness.favorites_count }}
              </span>

              <NuxtLink
                v-if="canPreview"
                :to="`/businesses/${featuredBusiness.id}`"
                class="flex size-10 items-center justify-center rounded-full bg-foreground text-background shadow-xs transition-transform hover:scale-105"
                :aria-label="`Explore ${featuredBusiness.name}`"
              >
                <ArrowUpRight class="size-4" />
              </NuxtLink>
            </div>
          </div>
        </div>
      </article>

      <!-- RIGHT: Scrollable Compact Business Cards + Bottom Pill -->
      <div class="flex flex-col gap-3 lg:h-[430px]">
        <div class="max-h-[340px] flex-1 space-y-3 overflow-y-auto pr-1 [scrollbar-width:thin] lg:max-h-none">
          <div
            v-for="biz in businesses"
            :key="biz.id"
            role="button"
            tabindex="0"
            class="group flex cursor-pointer items-center gap-3.5 rounded-2xl border bg-card p-3 transition-all hover:shadow-xs"
            :class="
              featuredBusiness.id === biz.id
                ? 'border-brand-lime bg-brand-lime/5 ring-1 ring-brand-lime/40'
                : 'border-border/80 hover:border-foreground/25'
            "
            @click="selectBusiness(biz)"
            @keydown.enter.prevent="selectBusiness(biz)"
          >
            <img
              :src="getBusinessCoverImage(biz)"
              :alt="biz.name"
              loading="lazy"
              class="size-16 shrink-0 rounded-2xl bg-muted object-cover transition-transform duration-300 group-hover:scale-105"
            />

            <div class="min-w-0 flex-1">
              <p class="truncate text-[10px] font-bold tracking-[0.14em] text-muted-foreground uppercase">
                {{ biz.province?.name || $t('home.cambodia') }}
              </p>
              <p class="mt-0.5 line-clamp-1 text-sm font-bold text-foreground">
                {{ biz.name }}
              </p>
              <p class="mt-0.5 truncate text-xs text-muted-foreground">
                {{ biz.category }}
                <template v-if="biz.phone"> · {{ biz.phone }}</template>
              </p>
            </div>

            <div class="shrink-0" @click.stop>
              <CommonFavoriteButton
                type="business"
                :id="biz.id"
                :initial-favorited="biz.is_favorited"
                :initial-count="biz.favorites_count"
                variant="icon"
              />
            </div>
          </div>
        </div>

        <!-- Bottom Browse All Pill -->
        <NuxtLink
          to="/business"
          class="flex shrink-0 items-center justify-between gap-3 rounded-full border border-border bg-card py-2 pr-2 pl-5 text-xs font-semibold text-foreground shadow-2xs transition-all hover:border-foreground/30 hover:shadow-xs sm:text-sm"
        >
          <span>{{ $t('home.viewAllBusinesses') }}</span>
          <span class="flex size-8 items-center justify-center rounded-full bg-foreground text-background">
            <ArrowUpRight class="size-4" />
          </span>
        </NuxtLink>
      </div>
    </div>

    <!-- Empty State -->
    <div
      v-else
      class="mt-8 flex flex-col items-center rounded-3xl border border-border bg-muted/40 px-6 py-12 text-center"
    >
      <Building2 class="size-8 text-muted-foreground" />
      <p class="mt-3 text-base font-semibold text-foreground">
        {{ $t('home.noBusinessesYet') }}
      </p>
      <NuxtLink v-if="canCreate" to="/business" class="mt-4">
        <UiButton variant="brand" size="sm" class="font-semibold">
          {{ $t('home.registerBusiness') }}
        </UiButton>
      </NuxtLink>
    </div>
  </section>
</template>
