import type {
  ApiFavoriteItem,
  ApiFavoritesListResponse,
  ApiFavoriteTogglePayload,
  ApiFavoriteToggleResponse,
  FavoriteType,
  FetchFavoritesParams,
} from '@/types/favorite-api'

interface FavoriteRecordInput {
  id: number | string
  is_favorited?: boolean
  favorites_count?: number
}

function makeKey(type: FavoriteType, id: number | string): string {
  return `${type}:${String(id)}`
}

export function resolveFavoriteEntity(fav: ApiFavoriteItem) {
  return fav.favoritable ?? fav.item ?? fav.attraction ?? fav.business ?? fav.event ?? null
}

export function useFavoritesApi() {
  const config = useRuntimeConfig()
  const router = useRouter()
  const { accessToken, tokenType, isAuthenticated } = useAuth()

  // Global reactive maps so toggling a favorite syncs instantly across all pages
  const favoritedMap = useState<Record<string, boolean>>(
    'favorites_status_map',
    () => ({}),
  )
  const countsMap = useState<Record<string, number>>(
    'favorites_counts_map',
    () => ({}),
  )
  const pendingMap = useState<Record<string, boolean>>(
    'favorites_pending_map',
    () => ({}),
  )

  function getApiBase() {
    return String(config.public.apiBase || '').replace(/\/+$/, '')
  }

  function getAuthHeaders(): Record<string, string> {
    const headers: Record<string, string> = {
      Accept: 'application/json',
    }
    if (accessToken.value) {
      headers.Authorization = `${tokenType.value || 'Bearer'} ${accessToken.value}`
    }
    return headers
  }

  function getJsonHeaders(): Record<string, string> {
    return {
      ...getAuthHeaders(),
      'Content-Type': 'application/json',
    }
  }

  function syncItem(type: FavoriteType, item?: FavoriteRecordInput | null) {
    if (!item || item.id === undefined || item.id === null) return
    const key = makeKey(type, item.id)
    if (typeof item.is_favorited === 'boolean') {
      favoritedMap.value[key] = item.is_favorited
    }
    if (typeof item.favorites_count === 'number' && Number.isFinite(item.favorites_count)) {
      countsMap.value[key] = item.favorites_count
    }
  }

  function syncList(type: FavoriteType, items?: FavoriteRecordInput[] | null) {
    if (!Array.isArray(items)) return
    for (const item of items) {
      syncItem(type, item)
    }
  }

  function isFavorited(
    type: FavoriteType,
    id: number | string,
    fallback = false,
  ): boolean {
    const key = makeKey(type, id)
    if (key in favoritedMap.value) {
      return Boolean(favoritedMap.value[key])
    }
    return Boolean(fallback)
  }

  function getFavoritesCount(
    type: FavoriteType,
    id: number | string,
    fallback = 0,
  ): number {
    const key = makeKey(type, id)
    if (key in countsMap.value) {
      return countsMap.value[key] ?? 0
    }
    return Number.isFinite(fallback) ? fallback : 0
  }

  function isPending(type: FavoriteType, id: number | string): boolean {
    return Boolean(pendingMap.value[makeKey(type, id)])
  }

  async function fetchFavorites(params: FetchFavoritesParams = {}) {
    const query: Record<string, string | number> = {}
    if (params.type) query.type = params.type
    if (params.page) query.page = params.page
    if (params.per_page) query.per_page = params.per_page

    const response = await $fetch<ApiFavoritesListResponse>(
      `${getApiBase()}/favorites`,
      {
        method: 'GET',
        headers: getAuthHeaders(),
        query,
      },
    )

    const items = Array.isArray(response?.data) ? response.data : []
    for (const fav of items) {
      const entity = resolveFavoriteEntity(fav)
      const entityId = fav.favoritable_id ?? entity?.id
      if (fav.type && entityId !== undefined && entityId !== null) {
        favoritedMap.value[makeKey(fav.type, entityId)] = true
        if (
          entity &&
          'favorites_count' in entity &&
          typeof entity.favorites_count === 'number'
        ) {
          countsMap.value[makeKey(fav.type, entityId)] = entity.favorites_count
        }
      }
    }

    return {
      items,
      meta: response?.meta ?? null,
      links: response?.links ?? null,
    }
  }

  async function toggleFavorite(
    type: FavoriteType,
    id: number | string,
  ): Promise<ApiFavoriteTogglePayload | null> {
    if (!isAuthenticated.value) {
      await router.push('/auth/login')
      return null
    }

    const numericId = Number(id)
    if (!Number.isFinite(numericId)) return null

    const key = makeKey(type, numericId)
    if (pendingMap.value[key]) return null

    pendingMap.value[key] = true
    try {
      const response = await $fetch<ApiFavoriteToggleResponse>(
        `${getApiBase()}/favorites/toggle`,
        {
          method: 'POST',
          headers: getJsonHeaders(),
          body: { type, id: numericId },
        },
      )

      const inner = response?.data ?? response
      const result: ApiFavoriteTogglePayload = {
        is_favorited: Boolean(inner?.is_favorited),
        favorites_count: Number(inner?.favorites_count ?? 0),
        type: (inner?.type as FavoriteType) || type,
        id: Number(inner?.id ?? numericId),
      }

      favoritedMap.value[key] = result.is_favorited
      countsMap.value[key] = result.favorites_count
      return result
    } finally {
      pendingMap.value[key] = false
    }
  }

  async function deleteFavorite(
    favoriteId: number | string,
    itemMeta?: { type?: FavoriteType; id?: number | string },
  ): Promise<void> {
    await $fetch(`${getApiBase()}/favorites/${favoriteId}`, {
      method: 'DELETE',
      headers: getAuthHeaders(),
    })

    if (itemMeta?.type && itemMeta?.id !== undefined && itemMeta?.id !== null) {
      const key = makeKey(itemMeta.type, itemMeta.id)
      favoritedMap.value[key] = false
      if (typeof countsMap.value[key] === 'number') {
        countsMap.value[key] = Math.max(0, countsMap.value[key]! - 1)
      }
    }
  }

  return {
    favoritedMap,
    countsMap,
    syncItem,
    syncList,
    isFavorited,
    getFavoritesCount,
    isPending,
    fetchFavorites,
    toggleFavorite,
    deleteFavorite,
  }
}
