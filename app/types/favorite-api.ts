import type { ApiAttraction, ApiPaginationLinks, ApiPaginationMeta } from '@/types/attraction-api'
import type { ApiBusiness } from '@/types/business-api'
import type { ApiEvent } from '@/types/event-api'

export type FavoriteType = 'attraction' | 'business' | 'event'

export interface ApiFavoriteItem {
  id: number
  user_id?: number
  type: FavoriteType
  favoritable_id?: number
  favoritable_type?: string
  item?: ApiAttraction | ApiBusiness | ApiEvent | null
  favoritable?: ApiAttraction | ApiBusiness | ApiEvent | null
  attraction?: ApiAttraction | null
  business?: ApiBusiness | null
  event?: ApiEvent | null
  created_at?: string | null
  updated_at?: string | null
}

export interface ApiFavoritesListResponse {
  data: ApiFavoriteItem[]
  links?: ApiPaginationLinks
  meta?: ApiPaginationMeta
}

export interface ApiFavoriteTogglePayload {
  is_favorited: boolean
  favorites_count: number
  type: FavoriteType
  id: number
}

export interface ApiFavoriteToggleResponse {
  is_favorited?: boolean
  favorites_count?: number
  type?: FavoriteType
  id?: number
  data?: ApiFavoriteTogglePayload
}

export interface FetchFavoritesParams {
  type?: FavoriteType | ''
  page?: number
  per_page?: number
}
