<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import {
  AlertCircle,
  ArrowUpRight,
  Building2,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Compass,
  Heart,
  Loader2,
  MapPin,
  RefreshCw,
} from '@lucide/vue'
import {
  DEFAULT_ATTRACTION_IMAGE,
  getAttractionImages,
} from '@/composables/useAttractionsApi'
import { getBusinessCoverImage } from '@/composables/useBusinessesApi'
import { resolveFavoriteEntity } from '@/composables/useFavoritesApi'
import type { ApiAttraction, ApiPaginationMeta } from '@/types/attraction-api'
import type { ApiBusiness } from '@/types/business-api'
import type { ApiEvent } from '@/types/event-api'
import type { ApiFavoriteItem, FavoriteType } from '@/types/favorite-api'

const props = withDefaults(
  defineProps<{
    hideHeading?: boolean
  }>(),
  {
    hideHeading: false,
  },
)

const { t } = useI18n()
const { isAuthenticated } = useAuth()
const { fetchFavorites, deleteFavorite } = useFavoritesApi()

const activeType = ref<FavoriteType | ''>('')
const favorites = ref<ApiFavoriteItem[]>([])
const paginationMeta = ref<ApiPaginationMeta | null>(null)
const currentPage = ref(1)
const isLoading = ref(true)
const errorMessage = ref('')
const removingId = ref<number | null>(null)

const filterTabs = computed<{ value: FavoriteType | ''; label: string }[]>(() => [
  { value: '', label: t('favorites.all') },
  { value: 'attraction', label: t('favorites.attractions') },
  { value: 'business', label: t('favorites.businesses') },
  { value: 'event', label: t('favorites.events') },
])

const pageNumbers = computed(() => {
  const last = paginationMeta.value?.last_page ?? 1
  return Array.from({ length: last }, (_, idx) => idx + 1)
})

async function loadFavorites(page = currentPage.value) {
  if (!isAuthenticated.value) {
    favorites.value = []
    paginationMeta.value = null
    isLoading.value = false
    return
  }

  isLoading.value = true
  errorMessage.value = ''
  try {
    const res = await fetchFavorites({
      type: activeType.value || undefined,
      page,
      per_page: 6,
    })
    favorites.value = res.items
    paginationMeta.value = res.meta
    currentPage.value = res.meta?.current_page ?? page
  } catch (err) {
    const fetchErr = err as { data?: { message?: string }; message?: string }
    errorMessage.value =
      fetchErr?.data?.message ||
      fetchErr?.message ||
      'Unable to load saved favorites.'
  } finally {
    isLoading.value = false
  }
}

function goToPage(page: number) {
  if (
    !paginationMeta.value ||
    page < 1 ||
    page > paginationMeta.value.last_page ||
    page === currentPage.value
  ) {
    return
  }
  loadFavorites(page)
}

function getItemTitle(fav: ApiFavoriteItem): string {
  const entity = resolveFavoriteEntity(fav)
  if (!entity) return `${fav.type} #${fav.favoritable_id ?? fav.id}`
  if ('title' in entity && entity.title) return entity.title
  if ('name' in entity && entity.name) return entity.name
  return `${fav.type} #${entity.id}`
}

function getItemSubtitle(fav: ApiFavoriteItem): string {
  const entity = resolveFavoriteEntity(fav)
  if (!entity) return ''
  if (fav.type === 'attraction') {
    const attr = entity as ApiAttraction
    return attr.province?.name || attr.address || ''
  }
  if (fav.type === 'business') {
    const biz = entity as ApiBusiness
    return [biz.category, biz.province?.name].filter(Boolean).join(' · ')
  }
  const ev = entity as ApiEvent
  return [ev.province?.name, ev.location].filter(Boolean).join(' · ')
}

function getItemImage(fav: ApiFavoriteItem): string {
  const entity = resolveFavoriteEntity(fav)
  if (!entity) return DEFAULT_ATTRACTION_IMAGE
  if (fav.type === 'attraction') {
    return getAttractionImages(entity as ApiAttraction)[0] || DEFAULT_ATTRACTION_IMAGE
  }
  if (fav.type === 'business') {
    return getBusinessCoverImage(entity as ApiBusiness)
  }
  const ev = entity as ApiEvent
  return ev.image_url || ev.province?.image_url || DEFAULT_ATTRACTION_IMAGE
}

function getItemLink(fav: ApiFavoriteItem): string {
  const entity = resolveFavoriteEntity(fav)
  const entityId = fav.favoritable_id ?? entity?.id
  if (fav.type === 'attraction' && entityId) return `/attractions/${entityId}`
  if (fav.type === 'business' && entityId) return `/businesses/${entityId}`
  if (fav.type === 'event') {
    const ev = entity as ApiEvent | null
    if (ev?.province_id) return `/provinces/${ev.province_id}`
    return '/provinces'
  }
  return '/explore'
}

function getTypeLabel(type: FavoriteType): string {
  if (type === 'attraction') return t('favorites.typeAttraction')
  if (type === 'business') return t('favorites.typeBusiness')
  return t('favorites.typeEvent')
}

async function handleRemove(fav: ApiFavoriteItem) {
  if (removingId.value) return
  removingId.value = fav.id
  errorMessage.value = ''
  try {
    const entity = resolveFavoriteEntity(fav)
    await deleteFavorite(fav.id, {
      type: fav.type,
      id: fav.favoritable_id ?? entity?.id,
    })
    const nextPage =
      favorites.value.length <= 1 && currentPage.value > 1
        ? currentPage.value - 1
        : currentPage.value
    await loadFavorites(nextPage)
  } catch (err) {
    const fetchErr = err as { data?: { message?: string }; message?: string }
    errorMessage.value =
      fetchErr?.data?.message ||
      fetchErr?.message ||
      'Unable to remove favorite.'
  } finally {
    removingId.value = null
  }
}

watch(activeType, () => {
  currentPage.value = 1
  loadFavorites(1)
})

onMounted(() => {
  loadFavorites(1)
})
</script>

<template>
  <section v-if="isAuthenticated" class="space-y-4">
    <div class="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
      <div v-if="!props.hideHeading">
        <h2 class="flex items-center gap-2 text-xl font-bold tracking-tight">
          <Heart class="size-5 fill-rose-500 text-rose-500" />
          {{ $t('favorites.title') }}
        </h2>
        <p class="mt-0.5 text-sm text-muted-foreground">
          {{ $t('favorites.subtitle') }}
        </p>
      </div>

      <!-- Type Filter Pills -->
      <div class="flex flex-wrap items-center gap-1.5">
        <UiButton
          v-for="tab in filterTabs"
          :key="tab.value || 'all'"
          size="sm"
          :variant="activeType === tab.value ? 'brand' : 'outline'"
          class="h-8 rounded-full px-3.5 text-xs font-semibold"
          @click="activeType = tab.value"
        >
          {{ tab.label }}
        </UiButton>
      </div>
    </div>

    <!-- Error State -->
    <div
      v-if="errorMessage"
      class="flex flex-col items-center rounded-2xl border border-destructive/30 bg-destructive/10 px-6 py-8 text-center"
    >
      <AlertCircle class="size-6 text-destructive" />
      <p class="mt-2 text-xs font-semibold text-destructive">
        {{ errorMessage }}
      </p>
      <UiButton variant="brand" size="sm" class="mt-3" @click="loadFavorites(currentPage)">
        <RefreshCw class="size-3.5" />
        {{ $t('common.retry') }}
      </UiButton>
    </div>

    <!-- Loading Skeleton -->
    <div
      v-else-if="isLoading"
      class="grid grid-cols-1 gap-4 sm:grid-cols-2"
    >
      <UiCard v-for="n in 4" :key="n" class="overflow-hidden pt-0">
        <UiSkeleton class="h-36 w-full rounded-none" />
        <UiCardHeader class="space-y-2 pb-2">
          <UiSkeleton class="h-5 w-20 rounded-full" />
          <UiSkeleton class="h-5 w-3/4 rounded-md" />
          <UiSkeleton class="h-3.5 w-1/2 rounded-md" />
        </UiCardHeader>
        <UiCardFooter class="justify-between border-t border-border/60 pt-3">
          <UiSkeleton class="h-8 w-24 rounded-full" />
          <UiSkeleton class="h-8 w-20 rounded-full" />
        </UiCardFooter>
      </UiCard>
    </div>

    <!-- Saved Favorites Grid -->
    <div
      v-else-if="favorites.length > 0"
      class="space-y-4"
    >
      <div class="animate-stagger grid grid-cols-1 gap-4 sm:grid-cols-2">
        <UiCard
          v-for="fav in favorites"
          :key="fav.id"
          class="justify-between overflow-hidden pt-0"
        >
          <NuxtLink
            :to="getItemLink(fav)"
            class="block h-36 w-full overflow-hidden bg-muted"
          >
            <img
              :src="getItemImage(fav)"
              :alt="getItemTitle(fav)"
              loading="lazy"
              class="size-full object-cover transition-transform duration-300 hover:scale-105"
            />
          </NuxtLink>

          <UiCardHeader class="pb-2">
            <div class="flex items-center gap-1.5">
              <UiBadge variant="brand" class="gap-1 text-[11px] font-semibold">
                <Compass v-if="fav.type === 'attraction'" class="size-3" />
                <Building2 v-else-if="fav.type === 'business'" class="size-3" />
                <Calendar v-else class="size-3" />
                {{ getTypeLabel(fav.type) }}
              </UiBadge>
            </div>
            <UiCardTitle class="mt-1.5 line-clamp-1 text-base">
              {{ getItemTitle(fav) }}
            </UiCardTitle>
            <UiCardDescription
              v-if="getItemSubtitle(fav)"
              class="flex items-center gap-1 text-xs"
            >
              <MapPin class="size-3 shrink-0" />
              <span class="truncate">{{ getItemSubtitle(fav) }}</span>
            </UiCardDescription>
          </UiCardHeader>

          <UiCardFooter class="justify-between border-t border-border/60 pt-3">
            <NuxtLink :to="getItemLink(fav)">
              <UiButton variant="outline" size="sm" class="h-8 gap-1 text-xs font-semibold">
                {{ $t('common.viewDetails') }}
                <ArrowUpRight class="size-3.5" />
              </UiButton>
            </NuxtLink>

            <UiButton
              variant="ghost"
              size="sm"
              class="size-8 rounded-full p-0 text-rose-500 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40"
              :title="$t('favorites.remove')"
              :aria-label="$t('favorites.remove')"
              :disabled="removingId === fav.id"
              @click="handleRemove(fav)"
            >
              <Loader2 v-if="removingId === fav.id" class="size-4 animate-spin" />
              <Heart v-else class="size-4 fill-rose-500 text-rose-500" />
            </UiButton>
          </UiCardFooter>
        </UiCard>
      </div>

      <!-- Pagination -->
      <nav
        v-if="paginationMeta && paginationMeta.last_page > 1"
        aria-label="Favorites pagination"
        class="flex items-center justify-center gap-2 pt-2"
      >
        <UiButton
          variant="outline"
          size="sm"
          :disabled="currentPage <= 1"
          @click="goToPage(currentPage - 1)"
        >
          <ChevronLeft class="size-4" />
          {{ $t('common.previous') }}
        </UiButton>

        <UiButton
          v-for="page in pageNumbers"
          :key="page"
          size="sm"
          :variant="page === currentPage ? 'brand' : 'outline'"
          class="min-w-9 px-3 font-semibold"
          @click="goToPage(page)"
        >
          {{ page }}
        </UiButton>

        <UiButton
          variant="outline"
          size="sm"
          :disabled="currentPage >= paginationMeta.last_page"
          @click="goToPage(currentPage + 1)"
        >
          {{ $t('common.next') }}
          <ChevronRight class="size-4" />
        </UiButton>
      </nav>
    </div>

    <!-- Empty State -->
    <div
      v-else
      class="flex flex-col items-center rounded-2xl border border-dashed border-border py-12 text-center"
    >
      <Heart class="size-7 text-muted-foreground/60" />
      <p class="mt-2.5 text-sm font-semibold">{{ $t('favorites.emptyTitle') }}</p>
      <p class="mt-1 max-w-sm text-xs text-muted-foreground">
        {{ $t('favorites.emptySubtitle') }}
      </p>
    </div>
  </section>
</template>
