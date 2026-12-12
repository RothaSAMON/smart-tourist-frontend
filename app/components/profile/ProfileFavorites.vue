<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import {
  AlertCircle,
  Bookmark,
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
    layout?: 'compact' | 'editorial'
  }>(),
  {
    hideHeading: false,
    layout: 'compact',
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
const tabCounts = ref<Record<'' | FavoriteType, number | null>>({
  '': null,
  attraction: null,
  business: null,
  event: null,
})

async function loadTabCounts() {
  if (!isAuthenticated.value) return
  try {
    const [allRes, attrRes, bizRes, evRes] = await Promise.all([
      fetchFavorites({ page: 1, per_page: 1 }),
      fetchFavorites({ type: 'attraction', page: 1, per_page: 1 }),
      fetchFavorites({ type: 'business', page: 1, per_page: 1 }),
      fetchFavorites({ type: 'event', page: 1, per_page: 1 }),
    ])
    tabCounts.value = {
      '': allRes.meta?.total ?? allRes.items.length,
      attraction: attrRes.meta?.total ?? attrRes.items.length,
      business: bizRes.meta?.total ?? bizRes.items.length,
      event: evRes.meta?.total ?? evRes.items.length,
    }
  } catch {
    // Ignore transient count errors
  }
}

const isEditorial = computed(() => props.layout === 'editorial')

const filterTabs = computed<
  { value: FavoriteType | ''; label: string; icon: typeof Bookmark }[]
>(() => [
  { value: '', label: t('favorites.all'), icon: Bookmark },
  { value: 'attraction', label: t('favorites.attractions'), icon: Compass },
  { value: 'business', label: t('favorites.businesses'), icon: Building2 },
  { value: 'event', label: t('favorites.events'), icon: Calendar },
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
      per_page: isEditorial.value ? 9 : 6,
    })
    favorites.value = res.items
    paginationMeta.value = res.meta
    currentPage.value = res.meta?.current_page ?? page
    tabCounts.value[activeType.value] = res.meta?.total ?? res.items.length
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

function getItemDescription(fav: ApiFavoriteItem): string {
  const entity = resolveFavoriteEntity(fav)
  if (!entity) return ''
  if ('description' in entity && entity.description) {
    return entity.description
  }
  return ''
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
    await Promise.all([loadFavorites(nextPage), loadTabCounts()])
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
  void loadTabCounts()
})
</script>

<template>
  <section v-if="isAuthenticated" class="space-y-6">
    <!-- Optional Heading when embedded in Profile -->
    <div v-if="!props.hideHeading">
      <h2 class="flex items-center gap-2 text-xl font-bold tracking-tight">
        <Heart class="size-5 fill-rose-500 text-rose-500" />
        {{ $t('favorites.title') }}
      </h2>
      <p class="mt-0.5 text-sm text-muted-foreground">
        {{ $t('favorites.subtitle') }}
      </p>
    </div>

    <!-- Minimal Underline Tab Bar -->
    <div class="no-scrollbar flex items-center gap-5 overflow-x-auto border-b border-border sm:gap-7">
      <button
        v-for="tab in filterTabs"
        :key="tab.value || 'all'"
        type="button"
        class="relative inline-flex shrink-0 items-center gap-2 pb-3 text-sm transition-colors"
        :class="
          activeType === tab.value
            ? 'font-semibold text-foreground'
            : 'font-medium text-muted-foreground hover:text-foreground'
        "
        @click="activeType = tab.value"
      >
        <component :is="tab.icon" class="size-4" />
        <span>{{ tab.label }}</span>
        <span
          v-if="tabCounts[tab.value] !== null"
          class="rounded-md bg-muted px-1.5 py-0.5 text-[11px] font-semibold"
          :class="activeType === tab.value ? 'text-foreground' : 'text-muted-foreground'"
        >
          {{ tabCounts[tab.value] }}
        </span>
        <span
          v-if="activeType === tab.value"
          class="absolute right-0 bottom-0 left-0 h-0.5 rounded-full bg-brand-forest dark:bg-brand-lime"
        />
      </button>
    </div>

    <!-- Error State -->
    <div
      v-if="errorMessage"
      class="flex flex-col items-center rounded-3xl border border-destructive/30 bg-destructive/10 px-6 py-10 text-center"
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
      class="grid gap-4 sm:gap-6"
      :class="isEditorial ? 'grid-cols-2 lg:grid-cols-3' : 'grid-cols-1 sm:grid-cols-2'"
    >
      <div
        v-for="n in isEditorial ? 6 : 4"
        :key="n"
        class="overflow-hidden rounded-3xl border border-border bg-card"
      >
        <UiSkeleton class="aspect-[16/10] w-full rounded-none" />
        <div class="space-y-2.5 p-4 sm:p-5">
          <UiSkeleton class="h-3.5 w-1/2 rounded-md" />
          <UiSkeleton class="h-5 w-4/5 rounded-md" />
          <UiSkeleton class="h-3.5 w-full rounded-md" />
        </div>
      </div>
    </div>

    <!-- Saved Favorites Editorial Cards -->
    <div v-else-if="favorites.length > 0" class="space-y-6">
      <div
        class="animate-stagger grid gap-4 sm:gap-6"
        :class="isEditorial ? 'grid-cols-2 lg:grid-cols-3' : 'grid-cols-1 sm:grid-cols-2'"
      >
        <article
          v-for="fav in favorites"
          :key="fav.id"
          class="group flex flex-col overflow-hidden rounded-2xl border border-border/80 bg-card transition-all duration-200 hover:-translate-y-0.5 hover:border-brand-lime/70 hover:shadow-md sm:rounded-3xl"
        >
          <!-- Top Photo with Floating Bookmark/Remove Button -->
          <div class="relative aspect-[16/10] w-full overflow-hidden bg-muted">
            <NuxtLink :to="getItemLink(fav)" class="block size-full">
              <img
                :src="getItemImage(fav)"
                :alt="getItemTitle(fav)"
                loading="lazy"
                class="size-full object-cover transition-transform duration-500 group-hover:scale-105"
              />
            </NuxtLink>

            <button
              type="button"
              class="absolute top-2.5 right-2.5 flex size-8 items-center justify-center rounded-full bg-black/45 text-white backdrop-blur-md transition-all hover:scale-105 hover:bg-rose-500 sm:top-3 sm:right-3 sm:size-9"
              :title="$t('favorites.remove')"
              :aria-label="$t('favorites.remove')"
              :disabled="removingId === fav.id"
              @click.stop="handleRemove(fav)"
            >
              <Loader2 v-if="removingId === fav.id" class="size-3.5 animate-spin sm:size-4" />
              <Bookmark v-else class="size-3.5 fill-amber-400 text-amber-400 sm:size-4" />
            </button>
          </div>

          <!-- Clean Editorial Body -->
          <NuxtLink
            :to="getItemLink(fav)"
            class="flex flex-1 flex-col p-3.5 sm:p-5"
          >
            <!-- Compact Metadata Strip -->
            <div class="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted-foreground sm:text-xs">
              <span class="inline-flex items-center gap-1 font-medium text-foreground/80">
                <Compass v-if="fav.type === 'attraction'" class="size-3 text-brand-forest dark:text-brand-lime" />
                <Building2 v-else-if="fav.type === 'business'" class="size-3 text-brand-forest dark:text-brand-lime" />
                <Calendar v-else class="size-3 text-brand-forest dark:text-brand-lime" />
                {{ getTypeLabel(fav.type) }}
              </span>
              <span
                v-if="getItemSubtitle(fav)"
                class="inline-flex min-w-0 items-center gap-1 truncate"
              >
                <MapPin class="size-3 shrink-0" />
                <span class="truncate">{{ getItemSubtitle(fav) }}</span>
              </span>
            </div>

            <!-- Title -->
            <h3 class="mt-2 line-clamp-2 text-sm leading-snug font-bold tracking-tight text-foreground sm:text-lg">
              {{ getItemTitle(fav) }}
            </h3>

            <!-- Description -->
            <p
              v-if="getItemDescription(fav)"
              class="mt-1.5 line-clamp-2 text-xs leading-relaxed text-muted-foreground sm:text-sm"
            >
              {{ getItemDescription(fav) }}
            </p>
          </NuxtLink>
        </article>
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
      class="flex flex-col items-center rounded-3xl border border-dashed border-border bg-muted/15 py-14 text-center"
    >
      <Bookmark class="size-8 text-muted-foreground/60" />
      <p class="mt-3 text-base font-semibold text-foreground">{{ $t('favorites.emptyTitle') }}</p>
      <p class="mt-1 max-w-sm text-xs text-muted-foreground sm:text-sm">
        {{ $t('favorites.emptySubtitle') }}
      </p>
    </div>
  </section>
</template>
