import type { ApiPaginationLinks, ApiPaginationMeta } from '@/types/attraction-api'

export interface ApiTestimonial {
  id: number
  name: string
  address: string | null
  photo: string | null
  photo_url: string | null
  description: string
  rating: number
  status?: string | null
  created_at?: string | null
  updated_at?: string | null
}

export interface ApiTestimonialsListResponse {
  data: ApiTestimonial[]
  links?: ApiPaginationLinks
  meta?: ApiPaginationMeta
}

export interface ApiTestimonialDetailResponse {
  data: ApiTestimonial
}

export interface FetchTestimonialsParams {
  page?: number
  per_page?: number
  rating?: number
  search?: string
}
