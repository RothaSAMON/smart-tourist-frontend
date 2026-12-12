<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import {
  AlertCircle,
  ArrowLeft,
  ArrowUpRight,
  Building2,
  CalendarCheck2,
  Check,
  Copy,
  ExternalLink,
  Globe,
  Lock,
  MapPin,
  Navigation,
  Phone,
  RefreshCw,
  Sparkles,
} from '@lucide/vue'
import {
  getBusinessCoverImage,
  getBusinessImages,
} from '@/composables/useBusinessesApi'
import type { RouteMapStop } from '@/components/itinerary/ItineraryRouteMap.vue'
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
const copiedPhone = ref(false)

function openBookingRequest() {
  if (!isAuthenticated.value) {
    router.push('/auth/login')
    return
  }
  bookingSheetOpen.value = true
}

async function copyPhone(phone: string) {
  if (!import.meta.client || !phone) return
  try {
    await navigator.clipboard.writeText(phone)
    copiedPhone.value = true
    setTimeout(() => {
      copiedPhone.value = false
    }, 1800)
  } catch {
    // Ignore clipboard error
  }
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

function parseCoord(val: unknown): number | null {
  if (val === null || val === undefined || val === '') return null
  const num = Number(val)
  return Number.isFinite(num) && num !== 0 ? num : null
}

const parsedLat = computed(() => parseCoord(business.value?.latitude))
const parsedLng = computed(() => parseCoord(business.value?.longitude))

const mapStops = computed<RouteMapStop[]>(() => {
  if (!business.value) return []
  return [
    {
      id: business.value.id,
      orderNumber: 1,
      name: business.value.name,
      subtitle: business.value.address || business.value.province?.name || '',
      lat: parsedLat.value,
      lng: parsedLng.value,
    },
  ]
})

const googleMapsDirectionsUrl = computed(() => {
  if (parsedLat.value !== null && parsedLng.value !== null) {
    return `https://www.google.com/maps/search/?api=1&query=${parsedLat.value},${parsedLng.value}`
  }
  const query = [business.value?.name, business.value?.address, business.value?.province?.name]
    .filter(Boolean)
    .join(', ')
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query || 'Cambodia')}`
})

const formattedWebsite = computed(() => {
  const url = business.value?.website?.trim()
  if (!url) return ''
  return url.replace(/^https?:\/\/(www\.)?/i, '').replace(/\/+$/, '')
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

    <!-- Restricted Permission -->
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

    <!-- Loading Skeleton -->
    <main v-else-if="isLoading" class="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
      <UiSkeleton class="h-8 w-40 rounded-full" />
      <div class="mt-6 grid grid-cols-1 gap-7 lg:grid-cols-12">
        <div class="space-y-5 lg:col-span-7">
          <UiSkeleton class="h-10 w-3/4 rounded-xl" />
          <UiSkeleton class="h-[340px] w-full rounded-3xl" />
          <UiSkeleton class="h-[360px] w-full rounded-3xl" />
        </div>
        <div class="lg:col-span-5">
          <UiSkeleton class="h-[380px] w-full rounded-3xl" />
        </div>
      </div>
    </main>

    <!-- Error State -->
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

    <!-- Loaded Business Detail -->
    <main
      v-else-if="business"
      class="mx-auto max-w-6xl px-4 py-7 sm:px-6 sm:py-9 lg:px-8"
    >
      <!-- Top Back & Favorite Bar -->
      <div class="flex flex-wrap items-center justify-between gap-3">
        <NuxtLink
          to="/business"
          class="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-3.5 py-1.5 text-xs font-semibold text-foreground shadow-2xs transition-colors hover:bg-muted"
        >
          <ArrowLeft class="size-3.5" />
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

      <!-- Clean Editorial Header -->
      <header class="mt-6 space-y-2.5">
        <div class="flex flex-wrap items-center gap-2">
          <span class="inline-flex items-center gap-1.5 rounded-full bg-brand-lime px-3 py-1 text-xs font-bold text-brand-lime-foreground">
            <Building2 class="size-3.5" />
            {{ business.category }}
          </span>
          <span
            v-if="business.province?.name"
            class="inline-flex items-center gap-1 rounded-full border border-border bg-card px-3 py-1 text-xs font-semibold text-foreground"
          >
            <MapPin class="size-3 text-brand-forest dark:text-brand-lime" />
            {{ business.province.name }}
          </span>
          <span
            v-if="business.status"
            class="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold capitalize"
            :class="
              business.status.toLowerCase() === 'active'
                ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                : business.status.toLowerCase() === 'pending'
                  ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                  : 'bg-muted text-muted-foreground'
            "
          >
            <span
              class="size-1.5 rounded-full"
              :class="
                business.status.toLowerCase() === 'active'
                  ? 'bg-emerald-500'
                  : business.status.toLowerCase() === 'pending'
                    ? 'bg-amber-500'
                    : 'bg-muted-foreground'
              "
            />
            {{ business.status }}
          </span>
        </div>

        <h1 class="text-3xl font-black tracking-tight text-foreground sm:text-4xl">
          {{ business.name }}
        </h1>

        <p
          v-if="business.address"
          class="flex items-center gap-1.5 text-sm text-muted-foreground"
        >
          <MapPin class="size-4 shrink-0 text-brand-forest dark:text-brand-lime" />
          <span>{{ business.address }}</span>
        </p>
      </header>

      <!-- Main 2-Column Content: Left (Gallery + Interactive Map) / Right (Sticky Info & Actions) -->
      <div class="mt-6 grid grid-cols-1 items-start gap-7 lg:grid-cols-12">
        <!-- Left Column -->
        <div class="space-y-6 lg:col-span-7">
          <!-- Photo Gallery Carousel -->
          <div v-if="galleryImages.length > 0">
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
                      class="h-[280px] w-full object-cover sm:h-[400px]"
                    />
                  </UiCarouselItem>
                </UiCarouselContent>

                <UiCarouselPrevious v-if="galleryImages.length > 1" />
                <UiCarouselNext v-if="galleryImages.length > 1" />

                <span
                  v-if="galleryImages.length > 1"
                  class="absolute bottom-4 left-4 rounded-full bg-black/60 px-3 py-1 text-xs font-semibold text-white backdrop-blur-md"
                >
                  {{ currentIndex + 1 }} / {{ galleryImages.length }}
                </span>
              </div>

              <div
                v-if="galleryImages.length > 1"
                class="mt-3 flex flex-wrap items-center gap-2"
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
                    class="h-14 w-20 object-cover sm:h-16 sm:w-24"
                  />
                </button>
              </div>
            </UiCarousel>
          </div>

          <!-- Modern Interactive Leaflet Location Map -->
          <div class="space-y-2.5">
            <div class="flex items-center justify-between gap-2">
              <div class="flex items-center gap-2">
                <span class="size-2 rounded-full bg-brand-lime" />
                <h2 class="text-xs font-bold tracking-[0.14em] text-muted-foreground uppercase">
                  Location Map
                </h2>
              </div>

              <a
                :href="googleMapsDirectionsUrl"
                target="_blank"
                rel="noopener noreferrer"
                class="inline-flex items-center gap-1 rounded-full border border-border bg-card px-3 py-1 text-xs font-semibold text-foreground transition-colors hover:border-brand-lime hover:bg-brand-lime/10"
              >
                <Navigation class="size-3 text-brand-forest dark:text-brand-lime" />
                <span>Directions</span>
                <ArrowUpRight class="size-3" />
              </a>
            </div>

            <ItineraryRouteMap
              :stops="mapStops"
              :selected-stop-id="business.id"
              height-class="h-[340px] sm:h-[380px]"
              :show-header="false"
            />
          </div>
        </div>

        <!-- Right Column: Sticky Modern Business Info Card -->
        <aside class="space-y-5 lg:sticky lg:top-24 lg:col-span-5">
          <div class="rounded-3xl border border-border bg-card p-5 shadow-2xs sm:p-6">
            <div class="flex items-center justify-between gap-2">
              <p class="text-[11px] font-bold tracking-[0.14em] text-muted-foreground uppercase">
                Business Details
              </p>
              <span class="rounded-full bg-muted px-2.5 py-0.5 text-[11px] font-semibold text-muted-foreground">
                {{ business.category }}
              </span>
            </div>

            <!-- Structured Info Rows -->
            <div class="mt-4 divide-y divide-border/70">
              <!-- Phone Row -->
              <div v-if="business.phone" class="flex items-center justify-between gap-3 py-3.5 first:pt-0">
                <a
                  :href="`tel:${business.phone}`"
                  class="flex min-w-0 flex-1 items-center gap-3 group"
                >
                  <span class="flex size-9 shrink-0 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                    <Phone class="size-4" />
                  </span>
                  <div class="min-w-0">
                    <p class="text-[11px] font-medium text-muted-foreground">Phone</p>
                    <p class="truncate text-sm font-semibold text-foreground group-hover:underline">
                      {{ business.phone }}
                    </p>
                  </div>
                </a>
                <button
                  type="button"
                  class="flex size-8 shrink-0 items-center justify-center rounded-full border border-border bg-background text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                  :title="copiedPhone ? 'Copied!' : 'Copy phone'"
                  @click="copyPhone(business.phone)"
                >
                  <Check v-if="copiedPhone" class="size-3.5 text-emerald-500" />
                  <Copy v-else class="size-3.5" />
                </button>
              </div>

              <!-- Website Row -->
              <a
                v-if="business.website"
                :href="business.website"
                target="_blank"
                rel="noopener noreferrer"
                class="group flex items-center justify-between gap-3 py-3.5 first:pt-0"
              >
                <div class="flex min-w-0 items-center gap-3">
                  <span class="flex size-9 shrink-0 items-center justify-center rounded-xl bg-sky-500/10 text-sky-600 dark:text-sky-400">
                    <Globe class="size-4" />
                  </span>
                  <div class="min-w-0">
                    <p class="text-[11px] font-medium text-muted-foreground">Website</p>
                    <p class="truncate text-sm font-semibold text-foreground group-hover:underline">
                      {{ formattedWebsite }}
                    </p>
                  </div>
                </div>
                <ExternalLink class="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
              </a>

              <!-- Address Row -->
              <div v-if="business.address" class="flex items-start gap-3 py-3.5 first:pt-0">
                <span class="flex size-9 shrink-0 items-center justify-center rounded-xl bg-brand-lime/20 text-brand-forest dark:text-brand-lime">
                  <MapPin class="size-4" />
                </span>
                <div class="min-w-0">
                  <p class="text-[11px] font-medium text-muted-foreground">Address</p>
                  <p class="text-sm leading-snug font-medium text-foreground">
                    {{ business.address }}
                  </p>
                  <p v-if="business.province?.name" class="mt-0.5 text-xs text-muted-foreground">
                    {{ business.province.name }}, Cambodia
                  </p>
                </div>
              </div>
            </div>

            <!-- Action CTAs -->
            <div class="mt-5 space-y-2.5 border-t border-border/70 pt-5">
              <UiButton
                v-if="canRequestBooking && (!business.status || business.status.toLowerCase() === 'active')"
                variant="brand"
                class="w-full gap-2 font-bold"
                @click="openBookingRequest"
              >
                <CalendarCheck2 class="size-4" />
                {{ $t('bookings.requestBooking') }}
              </UiButton>

              <a
                :href="googleMapsDirectionsUrl"
                target="_blank"
                rel="noopener noreferrer"
                class="block w-full"
              >
                <UiButton variant="outline" class="w-full gap-2 font-semibold">
                  <Navigation class="size-4" />
                  Open in Google Maps
                  <ExternalLink class="size-3.5" />
                </UiButton>
              </a>
            </div>
          </div>
        </aside>
      </div>

      <!-- Related Business Recommendations -->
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

        <div class="mt-6 grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
          <NuxtLink
            v-for="item in recommendations"
            :key="item.id"
            :to="`/businesses/${item.id}`"
            class="group block"
          >
            <UiCard
              class="flex h-full flex-col justify-between gap-0 overflow-hidden rounded-2xl py-0 transition-all duration-200 hover:-translate-y-0.5 hover:border-brand-lime hover:shadow-md sm:rounded-3xl"
            >
              <div class="relative h-32 w-full overflow-hidden bg-muted sm:h-40">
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

              <div class="space-y-1.5 p-3 sm:p-4">
                <div class="flex flex-wrap items-center gap-1">
                  <UiBadge variant="brand" class="text-[10px] font-semibold">
                    {{ item.category }}
                  </UiBadge>
                  <UiBadge
                    v-if="item.province?.name"
                    variant="secondary"
                    class="hidden text-[10px] sm:inline-flex"
                  >
                    {{ item.province.name }}
                  </UiBadge>
                </div>

                <h3 class="line-clamp-1 text-sm font-bold text-foreground sm:text-base">
                  {{ item.name }}
                </h3>

                <p
                  v-if="item.address"
                  class="flex items-center gap-1 text-[11px] text-muted-foreground sm:text-xs"
                >
                  <MapPin class="size-3 shrink-0" />
                  <span class="truncate">{{ item.address }}</span>
                </p>
              </div>
            </UiCard>
          </NuxtLink>
        </div>
      </section>
    </main>

    <!-- Not Found -->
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
