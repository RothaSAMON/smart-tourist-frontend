<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import {
  AlertCircle,
  ArrowLeft,
  Building2,
  CalendarCheck2,
  ExternalLink,
  Globe,
  Lock,
  MapPin,
  Phone,
  RefreshCw,
  Sparkles,
} from '@lucide/vue'
import {
  getBusinessCoverImage,
  getBusinessImages,
} from '@/composables/useBusinessesApi'
import type { ApiBusiness } from '@/types/business-api'

const route = useRoute()
const router = useRouter()
const { isAuthenticated } = useAuth()
const { fetchBusinessDetail } = useBusinessesApi()
const {
  isPrivilegedRole,
  canPreviewBusinesses,
  canCreateBusinesses,
  canEditBusinesses,
  canCreateBookings,
} = usePermissions()

const isBusinessOwner = computed(
  () =>
    !isPrivilegedRole.value &&
    (canCreateBusinesses.value || canEditBusinesses.value),
)
const canRequestBooking = computed(
  () => !isAuthenticated.value || (canCreateBookings.value && !isBusinessOwner.value),
)

const bookingSheetOpen = ref(false)

function openBookingRequest() {
  if (!isAuthenticated.value) {
    router.push('/auth/login')
    return
  }
  bookingSheetOpen.value = true
}

const businessId = computed(() => String(route.params.id ?? ''))
const business = ref<ApiBusiness | null>(null)
const recommendations = ref<ApiBusiness[]>([])
const isLoading = ref(true)
const errorMessage = ref('')

const galleryImages = computed(() => getBusinessImages(business.value))

useHead(() => ({
  title: business.value
    ? `${business.value.name} — RokMerl`
    : 'Business Details — RokMerl',
}))

const mapEmbedUrl = computed(() => {
  if (!business.value?.latitude || !business.value?.longitude) {
    return 'https://maps.google.com/maps?q=12.5657,104.9910&z=7&output=embed'
  }
  return `https://maps.google.com/maps?q=${business.value.latitude},${business.value.longitude}&z=15&output=embed`
})

async function loadBusiness(id: string) {
  if (!id) return
  if (!canPreviewBusinesses.value) {
    business.value = null
    recommendations.value = []
    isLoading.value = false
    return
  }
  isLoading.value = true
  errorMessage.value = ''
  try {
    const result = await fetchBusinessDetail(id, 4)
    business.value = result.business
    recommendations.value = result.recommendations
  } catch (err) {
    const fetchErr = err as { data?: { message?: string }; message?: string }
    errorMessage.value =
      fetchErr?.data?.message ||
      fetchErr?.message ||
      'Unable to load business details.'
  } finally {
    isLoading.value = false
  }
}

onMounted(() => {
  loadBusiness(businessId.value)
})

watch(businessId, (nextId) => {
  loadBusiness(nextId)
})

watch(canPreviewBusinesses, (allowed) => {
  if (allowed) {
    loadBusiness(businessId.value)
  } else {
    business.value = null
  }
})
</script>

<template>
  <div class="min-h-screen bg-background text-foreground">
    <LayoutAppNavbar variant="solid" />

    <main
      v-if="!canPreviewBusinesses"
      class="mx-auto max-w-xl px-4 py-24 text-center"
    >
      <Lock class="mx-auto size-10 text-muted-foreground" />
      <h1 class="mt-3 text-xl font-bold">{{ $t('common.accessRestricted') }}</h1>
      <p class="mt-2 text-sm text-muted-foreground">
        Your account role does not currently have the
        <code class="rounded bg-muted px-1.5 py-0.5 text-xs">preview businesses</code>
        permission.
      </p>
      <div class="mt-6">
        <NuxtLink to="/">
          <UiButton variant="outline" size="sm">{{ $t('common.backToHome') }}</UiButton>
        </NuxtLink>
      </div>
    </main>

    <main v-else-if="isLoading" class="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
      <UiSkeleton class="h-5 w-36 rounded-md" />

      <div class="mt-6 space-y-4 rounded-3xl border border-border/70 bg-card p-6 sm:p-8">
        <div class="flex items-center gap-2">
          <UiSkeleton class="h-6 w-24 rounded-full" />
          <UiSkeleton class="h-6 w-28 rounded-full" />
          <UiSkeleton class="h-6 w-16 rounded-full" />
        </div>
        <UiSkeleton class="h-8 w-2/3 rounded-lg" />
        <UiSkeleton class="h-4 w-1/2 rounded-md" />
        <div class="flex flex-wrap gap-3 pt-2">
          <UiSkeleton class="h-9 w-36 rounded-full" />
          <UiSkeleton class="h-9 w-32 rounded-full" />
        </div>
      </div>

      <UiSkeleton class="mt-6 h-[320px] w-full rounded-3xl sm:h-[420px]" />

      <UiCard class="mt-6 overflow-hidden p-0">
        <div class="flex items-center justify-between border-b border-border/70 px-5 py-3.5">
          <UiSkeleton class="h-4 w-44 rounded-md" />
          <UiSkeleton class="h-4 w-28 rounded-md" />
        </div>
        <UiSkeleton class="h-[340px] w-full rounded-none" />
      </UiCard>
    </main>

    <main
      v-else-if="errorMessage && !business"
      class="mx-auto max-w-xl px-4 py-24 text-center"
    >
      <AlertCircle class="mx-auto size-10 text-destructive" />
      <h1 class="mt-3 text-xl font-bold">Failed to Load Business</h1>
      <p class="mt-2 text-sm text-muted-foreground">{{ errorMessage }}</p>
      <div class="mt-6 flex items-center justify-center gap-3">
        <UiButton variant="brand" size="sm" @click="loadBusiness(businessId)">
          <RefreshCw class="size-4" />
          {{ $t('common.retry') }}
        </UiButton>
        <NuxtLink to="/business">
          <UiButton variant="outline" size="sm">{{ $t('business.backToBusinesses') }}</UiButton>
        </NuxtLink>
      </div>
    </main>

    <main
      v-else-if="business"
      class="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8"
    >
      <div class="flex flex-wrap items-center justify-between gap-3">
        <NuxtLink
          to="/business"
          class="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft class="size-4" />
          {{ $t('business.backToBusinesses') }}
        </NuxtLink>

        <div class="flex flex-wrap items-center gap-2.5">
          <CommonFavoriteButton
            type="business"
            :id="business.id"
            :initial-favorited="business.is_favorited"
            :initial-count="business.favorites_count"
            variant="pill"
            show-label
            show-count
          />
          <UiButton
            v-if="canRequestBooking && (!business.status || business.status.toLowerCase() === 'active')"
            variant="brand"
            size="sm"
            class="gap-1.5 font-semibold"
            @click="openBookingRequest"
          >
            <CalendarCheck2 class="size-4" />
            {{ $t('bookings.requestBooking') }}
          </UiButton>
        </div>
      </div>

      <!-- Non-Active Visibility Banner (Creator / Admin only) -->
      <div
        v-if="business.status && business.status.toLowerCase() !== 'active'"
        class="mt-5 flex items-start gap-2.5 rounded-2xl border border-amber-300/80 bg-amber-50 px-4 py-3 text-xs font-medium text-amber-900 dark:border-amber-700/60 dark:bg-amber-950/40 dark:text-amber-200"
      >
        <AlertCircle class="mt-0.5 size-4 shrink-0 text-amber-600 dark:text-amber-400" />
        <span>
          This business is currently <strong class="capitalize">{{ business.status }}</strong> and is not visible to guests or other users. Only you and administrators can view it.
        </span>
      </div>

      <!-- Business Header Card -->
      <div class="mt-6 rounded-3xl bg-surface-sky p-6 sm:p-8">
        <div class="flex flex-wrap items-center gap-2">
          <UiBadge variant="brand" class="font-semibold">
            <Building2 class="size-3.5" />
            {{ business.category }}
          </UiBadge>
          <UiBadge v-if="business.province?.name" variant="secondary">
            <MapPin class="size-3" />
            {{ business.province.name }}
          </UiBadge>
          <span
            v-if="business.status"
            class="inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize"
            :class="
              business.status.toLowerCase() === 'active'
                ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                : business.status.toLowerCase() === 'pending'
                  ? 'border border-amber-300 bg-amber-100 text-amber-900 dark:border-amber-700/60 dark:bg-amber-950/60 dark:text-amber-300'
                  : 'border border-border bg-muted text-muted-foreground'
            "
          >
            {{ business.status }}
          </span>
        </div>

        <h1 class="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">
          {{ business.name }}
        </h1>

        <p
          v-if="business.address"
          class="mt-2 flex items-center gap-1.5 text-sm text-muted-foreground"
        >
          <MapPin class="size-4 shrink-0 text-foreground" />
          {{ business.address }}
        </p>

        <!-- Contact Strip -->
        <div class="mt-6 grid grid-cols-1 gap-3 border-t border-border/70 pt-5 sm:grid-cols-2">
          <a
            v-if="business.phone"
            :href="`tel:${business.phone}`"
            class="flex items-center gap-3 rounded-2xl bg-card/90 px-4 py-3 transition-colors hover:bg-card"
          >
            <Phone class="size-4 shrink-0 text-muted-foreground" />
            <div class="min-w-0">
              <p class="text-[11px] font-medium text-muted-foreground">Phone</p>
              <p class="truncate text-sm font-semibold text-foreground">
                {{ business.phone }}
              </p>
            </div>
          </a>

          <a
            v-if="business.website"
            :href="business.website"
            target="_blank"
            rel="noopener noreferrer"
            class="flex items-center justify-between gap-3 rounded-2xl bg-card/90 px-4 py-3 transition-colors hover:bg-card"
          >
            <div class="flex min-w-0 items-center gap-3">
              <Globe class="size-4 shrink-0 text-muted-foreground" />
              <div class="min-w-0">
                <p class="text-[11px] font-medium text-muted-foreground">Website</p>
                <p class="truncate text-sm font-semibold text-foreground">
                  {{ business.website }}
                </p>
              </div>
            </div>
            <ExternalLink class="size-4 shrink-0 text-muted-foreground" />
          </a>
        </div>
      </div>

      <!-- Business Photo Carousel (when photos exist) -->
      <div v-if="galleryImages.length > 0" class="mt-6">
        <UiCarousel v-slot="{ currentIndex, scrollTo }" :loop="true">
          <div class="relative overflow-hidden rounded-3xl bg-neutral-900 shadow-sm">
            <UiCarouselContent>
              <UiCarouselItem
                v-for="(img, idx) in galleryImages"
                :key="`${img}-${idx}`"
              >
                <img
                  :src="img"
                  :alt="`${business.name} photo ${idx + 1}`"
                  class="h-[320px] w-full object-cover sm:h-[420px]"
                />
              </UiCarouselItem>
            </UiCarouselContent>

            <UiCarouselPrevious v-if="galleryImages.length > 1" />
            <UiCarouselNext v-if="galleryImages.length > 1" />

            <span
              v-if="galleryImages.length > 1"
              class="absolute bottom-4 left-4 rounded-full bg-black/55 px-3 py-1 text-xs font-semibold text-white backdrop-blur-md"
            >
              {{ currentIndex + 1 }} / {{ galleryImages.length }}
            </span>
          </div>

          <div
            v-if="galleryImages.length > 1"
            class="mt-3 flex flex-wrap items-center gap-2.5"
          >
            <button
              v-for="(img, idx) in galleryImages"
              :key="`biz-thumb-${idx}`"
              type="button"
              class="overflow-hidden rounded-xl border-2 transition-all"
              :class="
                currentIndex === idx
                  ? 'border-brand-lime ring-2 ring-brand-lime/60'
                  : 'border-transparent opacity-70 hover:opacity-100'
              "
              @click="scrollTo(idx)"
            >
              <img
                :src="img"
                :alt="`${business.name} thumbnail ${idx + 1}`"
                class="h-16 w-24 object-cover"
              />
            </button>
          </div>
        </UiCarousel>
      </div>

      <!-- Location Map -->
      <UiCard class="mt-6 overflow-hidden p-0">
        <div class="flex items-center justify-between border-b border-border/70 px-5 py-3.5">
          <div class="flex items-center gap-2">
            <MapPin class="size-4 text-foreground" />
            <p class="text-sm font-semibold">Location on Google Maps</p>
          </div>
          <a
            v-if="business.latitude && business.longitude"
            :href="`https://www.google.com/maps/search/?api=1&query=${business.latitude},${business.longitude}`"
            target="_blank"
            rel="noopener noreferrer"
            class="inline-flex items-center gap-1 text-xs font-medium underline underline-offset-4"
          >
            Open in Google Maps
            <ExternalLink class="size-3" />
          </a>
        </div>
        <iframe
          :src="mapEmbedUrl"
          :title="`${business.name} map location`"
          loading="lazy"
          referrerpolicy="no-referrer-when-downgrade"
          class="h-[380px] w-full border-0"
        />
      </UiCard>

      <!-- Related Business Recommendations (GET /api/businesses/{id} -> recommendations) -->
      <section
        v-if="recommendations.length > 0"
        class="mt-14 border-t border-border/70 pt-10"
      >
        <div class="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
          <div>
            <UiBadge variant="brand" class="mb-2 font-semibold">
              <Sparkles class="size-3.5" />
              {{ $t('business.similarBadge') }}
            </UiBadge>
            <h2 class="text-2xl font-bold tracking-tight text-foreground">
              {{ $t('business.similarTitle') }}
            </h2>
            <p class="mt-1 text-sm text-muted-foreground">
              {{ $t('business.similarSubtitle', { name: business.name }) }}
            </p>
          </div>

          <NuxtLink
            to="/business"
            class="text-sm font-semibold text-foreground transition-colors hover:text-muted-foreground"
          >
            {{ $t('common.viewAll') }} →
          </NuxtLink>
        </div>

        <div class="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          <NuxtLink
            v-for="item in recommendations"
            :key="item.id"
            :to="`/businesses/${item.id}`"
            class="group block"
          >
            <UiCard
              class="h-full justify-between overflow-hidden pt-0 transition-all duration-200 hover:-translate-y-0.5 hover:ring-2 hover:ring-brand-lime hover:shadow-md"
            >
              <div class="relative h-36 w-full overflow-hidden bg-muted">
                <img
                  :src="getBusinessCoverImage(item)"
                  :alt="item.name"
                  loading="lazy"
                  class="size-full object-cover transition-transform duration-300 group-hover:scale-105"
                />
                <span
                  v-if="getBusinessImages(item).length > 1"
                  class="absolute right-2.5 bottom-2.5 rounded-full bg-black/60 px-2 py-0.5 text-[10px] font-semibold text-white backdrop-blur-xs"
                >
                  {{ getBusinessImages(item).length }} {{ $t('common.photos') }}
                </span>
              </div>

              <UiCardHeader class="pb-3">
                <div class="flex flex-wrap items-center gap-1.5">
                  <UiBadge variant="brand" class="text-[11px] font-semibold">
                    {{ item.category }}
                  </UiBadge>
                  <UiBadge
                    v-if="item.province?.name"
                    variant="secondary"
                    class="text-[11px]"
                  >
                    {{ item.province.name }}
                  </UiBadge>
                </div>

                <UiCardTitle class="mt-2 line-clamp-1 text-base">
                  {{ item.name }}
                </UiCardTitle>

                <UiCardDescription
                  v-if="item.address"
                  class="line-clamp-1 flex items-center gap-1 text-xs"
                >
                  <MapPin class="size-3 shrink-0" />
                  <span class="truncate">{{ item.address }}</span>
                </UiCardDescription>
              </UiCardHeader>
            </UiCard>
          </NuxtLink>
        </div>
      </section>
    </main>

    <main v-else class="mx-auto max-w-xl px-4 py-24 text-center">
      <h1 class="text-2xl font-bold">Business Not Found</h1>
      <NuxtLink to="/business" class="mt-6 inline-block">
        <UiButton variant="brand">{{ $t('business.backToBusinesses') }}</UiButton>
      </NuxtLink>
    </main>

    <!-- Customer Booking Request Sheet -->
    <BusinessBookingRequestSheet
      v-model:open="bookingSheetOpen"
      :business="business"
    />

    <LayoutAppFooter />
  </div>
</template>
