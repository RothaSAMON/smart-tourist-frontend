import type { ApiPaginationMeta } from '@/types/attraction-api'

export interface ApiEventProvince {
  id: number
  name: string
  image_url?: string | null
}

export interface ApiEvent {
  id: number
  province_id: number
  province?: ApiEventProvince | null
  title: string
  description?: string | null
  start_date: string
  end_date?: string | null
  location?: string | null
  image_url?: string | null
  favorites_count?: number
  is_favorited?: boolean
  created_at?: string | null
  updated_at?: string | null
}

export interface ApiEventsListResponse {
  data?: ApiEvent[]
  meta?: ApiPaginationMeta
  current_page?: number
  last_page?: number
  per_page?: number
  total?: number
}

export interface ApiEventDetailResponse {
  data?: ApiEvent
}

export interface FetchEventsParams {
  page?: number
  province_id?: number | string | null
  upcoming?: boolean
  search?: string
  per_page?: number
}
