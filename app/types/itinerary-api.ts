import type { ApiPaginationMeta } from '@/types/attraction-api'

export interface ApiItineraryTraveler {
  id: number
  name: string
  email?: string | null
  avatar?: string | null
  avatar_url?: string | null
}

export interface ApiItineraryAttraction {
  id: number
  name: string
  description?: string | null
  address?: string | null
  latitude?: string | number | null
  longitude?: string | number | null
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

export type AiTravelStyle = 'relaxed' | 'balanced' | 'packed'

export interface AiGenerateItineraryPayload {
  prompt?: string
  province_id?: number
  total_days?: number
  budget?: number
  interests?: string[]
  travel_style?: AiTravelStyle
  notes?: string
  save?: boolean
}

export interface AiPlanDestination {
  attraction_id: number
  day_number: number
  visit_order: number
  note?: string | null
  attraction?: {
    id: number
    name: string
    entrance_fee?: number | string | null
    average_rating?: number | string | null
    image_url?: string | null
    image_urls?: string[] | null
  } | null
}

export interface AiPlanDay {
  day_number: number
  theme?: string | null
  tip?: string | null
  destinations: AiPlanDestination[]
}

export interface AiGeneratedPlan {
  source: 'gemini' | 'fallback' | string
  matched?: boolean
  title: string
  summary?: string | null
  total_days?: number | null
  budget?: number | string | null
  estimated_entrance_cost?: number | string | null
  days: AiPlanDay[]
}

export interface AiGenerateItineraryResponse {
  message?: string
  matched?: boolean
  saved: boolean
  data?: ApiItinerary | null
  plan: AiGeneratedPlan
}
