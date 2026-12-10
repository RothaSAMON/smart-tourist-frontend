import type { ApiPaginationMeta, ApiProvince } from '@/types/attraction-api'

export interface ApiBusinessOwner {
  id: number
  name: string
  email?: string
}

export interface ApiBusinessImageObject {
  id?: number
  url?: string | null
  image_url?: string | null
  image?: string | null
  path?: string | null
}

export type ApiBusinessImage = string | ApiBusinessImageObject

export interface ApiBusiness {
  id: number
  user_id: number
  province_id?: number | null
  province?: ApiProvince | null
  user?: ApiBusinessOwner | null
  category: string
  name: string
  address: string | null
  latitude: number | null
  longitude: number | null
  phone: string | null
  website: string | null
  status?: string | null
  image?: string | null
  image_url?: string | null
  image_urls?: string[] | null
  images?: ApiBusinessImage[] | null
  favorites_count?: number
  is_favorited?: boolean
  created_at?: string
  updated_at?: string
}

export interface BusinessMutationPayload {
  user_id: number | string
  province_id?: number | string
  category: string
  name: string
  address: string
  latitude: number | string
  longitude: number | string
  phone: string
  website: string
  status?: string
  images?: File[]
}

export interface ApiBusinessesListResponse {
  data: ApiBusiness[]
  links?: {
    first: string | null
    last: string | null
    prev: string | null
    next: string | null
  }
  meta?: ApiPaginationMeta
}

export interface ApiBusinessDetailResponse {
  data: ApiBusiness
  recommendations?: ApiBusiness[]
}
