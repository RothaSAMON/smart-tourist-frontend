import type {
  ApiBooking,
  ApiBookingDetailResponse,
  ApiBookingsListResponse,
  CancelBookingPayload,
  ConfirmBookingPayload,
  CreateBookingPayload,
  FetchBookingsParams,
} from '@/types/booking-api'

export function useBookingsApi() {
  const config = useRuntimeConfig()
  const { accessToken, tokenType } = useAuth()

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

  async function fetchBookings(params: FetchBookingsParams = {}) {
    const query: Record<string, string | number> = {}
    if (params.scope) query.scope = params.scope
    if (params.status) query.status = params.status
    if (params.page) query.page = params.page
    if (params.per_page) query.per_page = params.per_page

    const response = await $fetch<ApiBookingsListResponse>(
      `${getApiBase()}/bookings`,
      {
        method: 'GET',
        headers: getAuthHeaders(),
        query,
      },
    )

    return {
      items: Array.isArray(response?.data) ? response.data : [],
      meta: response?.meta ?? null,
      links: response?.links ?? null,
    }
  }

  async function fetchOwnerBookings(params: Omit<FetchBookingsParams, 'scope'> = {}) {
    const query: Record<string, string | number> = {}
    if (params.status) query.status = params.status
    if (params.page) query.page = params.page
    if (params.per_page) query.per_page = params.per_page

    const response = await $fetch<ApiBookingsListResponse>(
      `${getApiBase()}/owner/bookings`,
      {
        method: 'GET',
        headers: getAuthHeaders(),
        query,
      },
    )

    return {
      items: Array.isArray(response?.data) ? response.data : [],
      meta: response?.meta ?? null,
      links: response?.links ?? null,
    }
  }

  async function createBooking(payload: CreateBookingPayload): Promise<ApiBooking> {
    const body: Record<string, string | number> = {
      business_id: payload.business_id,
      booking_date: payload.booking_date,
      people: payload.people,
    }
    if (payload.contact_name?.trim()) body.contact_name = payload.contact_name.trim()
    if (payload.contact_phone?.trim()) body.contact_phone = payload.contact_phone.trim()
    if (payload.contact_email?.trim()) body.contact_email = payload.contact_email.trim()
    if (payload.notes?.trim()) body.notes = payload.notes.trim()
    if (payload.total_price !== undefined && Number.isFinite(payload.total_price)) {
      body.total_price = payload.total_price
    }

    const response = await $fetch<ApiBookingDetailResponse | ApiBooking>(
      `${getApiBase()}/bookings`,
      {
        method: 'POST',
        headers: getJsonHeaders(),
        body,
      },
    )

    return 'data' in response && response.data
      ? response.data
      : (response as ApiBooking)
  }

  async function confirmBooking(
    bookingId: number | string,
    payload: ConfirmBookingPayload = {},
  ): Promise<ApiBooking> {
    const body: Record<string, string | number> = {}
    if (payload.total_price !== undefined && Number.isFinite(payload.total_price)) {
      body.total_price = payload.total_price
    }
    if (payload.owner_notes?.trim()) {
      body.owner_notes = payload.owner_notes.trim()
    }

    const response = await $fetch<ApiBookingDetailResponse | ApiBooking>(
      `${getApiBase()}/bookings/${bookingId}/confirm`,
      {
        method: 'POST',
        headers: getJsonHeaders(),
        body,
      },
    )

    return 'data' in response && response.data
      ? response.data
      : (response as ApiBooking)
  }

  async function cancelBooking(
    bookingId: number | string,
    payload: CancelBookingPayload = {},
  ): Promise<ApiBooking> {
    const body: Record<string, string> = {}
    if (payload.owner_notes?.trim()) {
      body.owner_notes = payload.owner_notes.trim()
    }

    const response = await $fetch<ApiBookingDetailResponse | ApiBooking>(
      `${getApiBase()}/bookings/${bookingId}/cancel`,
      {
        method: 'POST',
        headers: getJsonHeaders(),
        body,
      },
    )

    return 'data' in response && response.data
      ? response.data
      : (response as ApiBooking)
  }

  return {
    fetchBookings,
    fetchOwnerBookings,
    createBooking,
    confirmBooking,
    cancelBooking,
  }
}
