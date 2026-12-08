<script setup lang="ts">
import { computed } from 'vue'
import {
  AlertCircle,
  ArrowRight,
  Building2,
  ExternalLink,
  Globe,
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

const visibleBusinesses = computed(() => props.businesses.slice(0, 6))
</script>

<template>
  <section id="businesses" class="py-10 sm:py-16">
    <!-- Section Header -->
    <div class="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
      <div>
        <UiBadge variant="brand" class="mb-2.5 font-semibold">
          <Building2 class="size-3.5" />
          {{ $t('home.businessesBadge') }}
        </UiBadge>
        <h2 class="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
          {{ $t('home.businessesTitle') }}
        </h2>
        <p class="mt-2 max-w-2xl text-sm text-muted-foreground sm:text-base">
          {{ $t('home.businessesSubtitle') }}
        </p>
      </div>

      <NuxtLink
        to="/business"
        class="inline-flex items-center gap-1.5 text-sm font-semibold text-foreground transition-colors hover:text-muted-foreground"
      >
        {{ $t('home.viewAllBusinesses') }}
        <ArrowRight class="size-4" />
      </NuxtLink>
    </div>

    <!-- Error State -->
    <div
      v-if="errorMessage"
      class="mt-7 flex flex-col items-center justify-center rounded-2xl border border-destructive/30 bg-destructive/10 px-6 py-10 text-center"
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

    <!-- Loading Skeleton -->
    <div
      v-else-if="isLoading"
      class="mt-7 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3"
    >
      <UiCard
        v-for="n in 3"
        :key="n"
        class="overflow-hidden pt-0"
      >
        <UiSkeleton class="h-44 w-full rounded-none" />
        <UiCardHeader class="space-y-2.5">
          <div class="flex items-center gap-2">
            <UiSkeleton class="h-5 w-20 rounded-full" />
            <UiSkeleton class="h-5 w-24 rounded-full" />
          </div>
          <UiSkeleton class="h-5 w-3/4 rounded-lg" />
          <UiSkeleton class="h-3.5 w-5/6 rounded-md" />
        </UiCardHeader>
        <UiCardContent class="space-y-2">
          <UiSkeleton class="h-3.5 w-1/2 rounded-md" />
          <UiSkeleton class="h-3.5 w-1/3 rounded-md" />
        </UiCardContent>
        <UiCardFooter class="border-t border-border/60 pt-3">
          <UiSkeleton class="h-8 w-full rounded-full" />
        </UiCardFooter>
      </UiCard>
    </div>

    <!-- Businesses Grid -->
    <div
      v-else-if="visibleBusinesses.length > 0"
      class="animate-stagger mt-7 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3"
    >
      <UiCard
        v-for="biz in visibleBusinesses"
        :key="biz.id"
        class="justify-between overflow-hidden pt-0 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md"
      >
        <div class="relative h-44 w-full overflow-hidden bg-muted">
          <component
            :is="canPreview ? NuxtLink : 'div'"
            :to="canPreview ? `/businesses/${biz.id}` : undefined"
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
            <UiBadge v-if="biz.status" variant="outline" class="capitalize">
              {{ biz.status }}
            </UiBadge>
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
          v-if="canPreview"
          class="justify-end border-t border-border/60 pt-3"
        >
          <NuxtLink :to="`/businesses/${biz.id}`" class="w-full">
            <UiButton variant="outline" size="sm" class="w-full font-semibold">
              {{ $t('home.exploreBusiness') }}
            </UiButton>
          </NuxtLink>
        </UiCardFooter>
      </UiCard>
    </div>

    <!-- Empty State -->
    <div
      v-else
      class="mt-7 rounded-2xl border border-dashed border-border py-12 text-center"
    >
      <p class="text-sm font-semibold text-foreground">
        {{ $t('home.noBusinessesYet') }}
      </p>
      <NuxtLink v-if="canCreate" to="/business" class="mt-3 inline-block">
        <UiButton variant="brand" size="sm">{{ $t('home.registerBusiness') }}</UiButton>
      </NuxtLink>
    </div>
  </section>
</template>
