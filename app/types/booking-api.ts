import type { ApiPaginationLinks, ApiPaginationMeta } from '@/types/attraction-api'

export type BookingStatus = 'pending' | 'confirmed' | 'cancelled'
export type BookingScope = 'mine' | 'received'

export interface ApiBookingUser {
  id: number
  name: string
  email?: string | null
  phone?: string | null
}

export interface ApiBookingBusiness {
  id: number
  name: string
  category?: string | null
  phone?: string | null
  address?: string | null
  website?: string | null
  image_url?: string | null
  image_urls?: string[] | null
  owner?: ApiBookingUser | null
  user?: ApiBookingUser | null
}

export interface ApiBooking {
  id: number
  user_id: number
  business_id: number
  booking_date: string
  people: number
  total_price: number | string
  status: BookingStatus
  contact_name?: string | null
  contact_phone?: string | null
  contact_email?: string | null
  notes?: string | null
  owner_notes?: string | null
  user?: ApiBookingUser | null
  customer?: ApiBookingUser | null
  business?: ApiBookingBusiness | null
  created_at?: string | null
  updated_at?: string | null
}

export interface ApiBookingsListResponse {
  data: ApiBooking[]
  links?: ApiPaginationLinks
  meta?: ApiPaginationMeta
}

export interface ApiBookingDetailResponse {
  data: ApiBooking
}

export interface FetchBookingsParams {
  scope?: BookingScope
  status?: BookingStatus | ''
  page?: number
  per_page?: number
}

export interface CreateBookingPayload {
  business_id: number
  booking_date: string
  people: number
  contact_name?: string
  contact_phone?: string
  contact_email?: string
  notes?: string
  total_price?: number
}

export interface ConfirmBookingPayload {
  total_price?: number
  owner_notes?: string
}

export interface CancelBookingPayload {
  owner_notes?: string
}
