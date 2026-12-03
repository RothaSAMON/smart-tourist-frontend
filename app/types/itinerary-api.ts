import type { ApiPaginationMeta } from '@/types/attraction-api'

export interface ApiItineraryTraveler {
  id: number
  name: string
  email?: string | null
}

export interface ApiItineraryAttraction {
  id: number
  name: string
  address?: string | null
  image?: string | null
  image_url?: string | null
  image_urls?: string[] | null
  entrance_fee?: string | number | null
  average_rating?: string | number | null
  province?: {
    id: number
    name: string
  } | null
  category?: {
    id: number
    name: string
  } | null
}

export interface ApiItineraryItem {
  id: number
  itinerary_id?: number
  attraction_id: number
  day_number: number
  visit_order: number
  attraction?: ApiItineraryAttraction | null
  created_at?: string | null
  updated_at?: string | null
}

export interface ApiItineraryDayGroup {
  day_number: number
  items: ApiItineraryItem[]
}

export interface ApiItinerary {
  id: number
  user_id: number
  title: string
  total_days: number
  budget: number | string
  traveler?: ApiItineraryTraveler | null
  user?: ApiItineraryTraveler | null
  items?: ApiItineraryItem[]
  days?: Record<string, ApiItineraryItem[]> | ApiItineraryDayGroup[]
  items_count?: number
  created_at?: string | null
  updated_at?: string | null
}

export interface ApiItinerariesListResponse {
  data?: ApiItinerary[]
  meta?: ApiPaginationMeta
  current_page?: number
  last_page?: number
  per_page?: number
  total?: number
}

export interface ApiItineraryDetailResponse {
  data?: ApiItinerary
}

export interface ApiItineraryItemResponse {
  data?: ApiItineraryItem
}

export interface CreateItineraryItemInput {
  attraction_id: number
  day_number: number
  visit_order: number
}

export interface CreateItineraryPayload {
  user_id?: number
  title: string
  total_days: number
  budget?: number
  items?: CreateItineraryItemInput[]
}

export interface UpdateItineraryPayload {
  title?: string
  total_days?: number
  budget?: number
  items?: CreateItineraryItemInput[]
}

export interface AddItineraryStopPayload {
  attraction_id: number
  day_number: number
  visit_order: number
}

export interface UpdateItineraryStopPayload {
  attraction_id?: number
  day_number?: number
  visit_order?: number
}

export interface FetchItinerariesParams {
  page?: number
  user_id?: number | string | null
  search?: string
  per_page?: number
}
