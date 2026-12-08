import type { ApiPaginationMeta } from '@/types/attraction-api'
import type {
  AddItineraryStopPayload,
  AiGenerateItineraryPayload,
  AiGenerateItineraryResponse,
  ApiItinerariesListResponse,
  ApiItinerary,
  ApiItineraryDayGroup,
  ApiItineraryDetailResponse,
  ApiItineraryItem,
  ApiItineraryItemResponse,
  CreateItineraryPayload,
  FetchItinerariesParams,
  UpdateItineraryPayload,
  UpdateItineraryStopPayload,
} from '@/types/itinerary-api'

export function groupItineraryDays(
  itinerary: ApiItinerary | null,
): ApiItineraryDayGroup[] {
  if (!itinerary) return []

  const byDay = new Map<number, ApiItineraryItem[]>()
  const totalDays = Math.max(1, Number(itinerary.total_days) || 1)

  for (let d = 1; d <= totalDays; d++) {
    byDay.set(d, [])
  }

  const addItem = (item: ApiItineraryItem) => {
    const dayNum = Math.max(1, Number(item.day_number) || 1)
    if (!byDay.has(dayNum)) {
      byDay.set(dayNum, [])
    }
    byDay.get(dayNum)!.push(item)
  }

  if (Array.isArray(itinerary.items) && itinerary.items.length > 0) {
    for (const item of itinerary.items) {
      addItem(item)
    }
  } else if (Array.isArray(itinerary.days)) {
    for (const group of itinerary.days) {
      for (const item of group.items ?? []) {
        addItem(item)
      }
    }
  } else if (itinerary.days && typeof itinerary.days === 'object') {
    for (const [dayKey, dayItems] of Object.entries(itinerary.days)) {
      if (Array.isArray(dayItems)) {
        for (const item of dayItems) {
          addItem({
            ...item,
            day_number: item.day_number || Number(dayKey) || 1,
          })
        }
      }
    }
  }

  return Array.from(byDay.entries())
    .sort((a, b) => a[0] - b[0])
    .map(([day_number, items]) => ({
      day_number,
      items: [...items].sort((a, b) => a.visit_order - b.visit_order),
    }))
}

export function useItinerariesApi() {
  const config = useRuntimeConfig()
  const { getAuthHeaders } = useAuth()

  function getApiBase() {
    return String(config.public.apiBase || '').replace(/\/+$/, '')
  }

  async function fetchItineraries(
    params: FetchItinerariesParams = {},
  ): Promise<{
    items: ApiItinerary[]
    meta: ApiPaginationMeta | null
  }> {
    const query: Record<string, string | number> = {}

    if (params.page && params.page > 1) {
      query.page = params.page
    }
    if (
      params.user_id !== undefined &&
      params.user_id !== null &&
      params.user_id !== ''
    ) {
      query.user_id = params.user_id
    }
    if (params.search && params.search.trim()) {
      query.search = params.search.trim()
    }
    if (params.per_page) {
      query.per_page = params.per_page
    }

    const response = await $fetch<ApiItinerariesListResponse | ApiItinerary[]>(
      `${getApiBase()}/itineraries`,
      {
        method: 'GET',
        headers: getAuthHeaders(),
        query,
      },
    )

    if (Array.isArray(response)) {
      return { items: response, meta: null }
    }

    const items = Array.isArray(response?.data) ? response.data : []
    const meta: ApiPaginationMeta | null =
      response?.meta ??
      (response?.current_page
        ? {
            current_page: response.current_page,
            last_page: response.last_page ?? 1,
            per_page: response.per_page ?? (items.length || 15),
            total: response.total ?? items.length,
          }
        : null)

    return { items, meta }
  }

  async function fetchItineraryById(
    id: string | number,
  ): Promise<ApiItinerary | null> {
    const response = await $fetch<ApiItineraryDetailResponse | ApiItinerary>(
      `${getApiBase()}/itineraries/${id}`,
      {
        method: 'GET',
        headers: getAuthHeaders(),
      },
    )

    if (response && 'data' in response) {
      return response.data ?? null
    }
    return (response as ApiItinerary) ?? null
  }

  async function createItinerary(
    payload: CreateItineraryPayload,
  ): Promise<ApiItinerary | null> {
    const response = await $fetch<ApiItineraryDetailResponse | ApiItinerary>(
      `${getApiBase()}/itineraries`,
      {
        method: 'POST',
        headers: getAuthHeaders(),
        body: payload,
      },
    )

    if (response && 'data' in response) {
      return response.data ?? null
    }
    return (response as ApiItinerary) ?? null
  }

  async function updateItinerary(
    id: string | number,
    payload: UpdateItineraryPayload,
  ): Promise<ApiItinerary | null> {
    const response = await $fetch<ApiItineraryDetailResponse | ApiItinerary>(
      `${getApiBase()}/itineraries/${id}`,
      {
        method: 'PUT',
        headers: getAuthHeaders(),
        body: payload,
      },
    )

    if (response && 'data' in response) {
      return response.data ?? null
    }
    return (response as ApiItinerary) ?? null
  }

  async function deleteItinerary(id: string | number): Promise<void> {
    await $fetch(`${getApiBase()}/itineraries/${id}`, {
      method: 'DELETE',
      headers: getAuthHeaders(),
    })
  }

  async function addItineraryStop(
    itineraryId: string | number,
    payload: AddItineraryStopPayload,
  ): Promise<ApiItineraryItem | null> {
    const response = await $fetch<ApiItineraryItemResponse | ApiItineraryItem>(
      `${getApiBase()}/itineraries/${itineraryId}/items`,
      {
        method: 'POST',
        headers: getAuthHeaders(),
        body: payload,
      },
    )

    if (response && 'data' in response) {
      return response.data ?? null
    }
    return (response as ApiItineraryItem) ?? null
  }

  async function updateItineraryStop(
    itineraryId: string | number,
    itemId: string | number,
    payload: UpdateItineraryStopPayload,
  ): Promise<ApiItineraryItem | null> {
    const response = await $fetch<ApiItineraryItemResponse | ApiItineraryItem>(
      `${getApiBase()}/itineraries/${itineraryId}/items/${itemId}`,
      {
        method: 'PUT',
        headers: getAuthHeaders(),
        body: payload,
      },
    )

    if (response && 'data' in response) {
      return response.data ?? null
    }
    return (response as ApiItineraryItem) ?? null
  }

  async function deleteItineraryStop(
    itineraryId: string | number,
    itemId: string | number,
  ): Promise<void> {
    await $fetch(`${getApiBase()}/itineraries/${itineraryId}/items/${itemId}`, {
      method: 'DELETE',
      headers: getAuthHeaders(),
    })
  }

  async function generateAiItinerary(
    payload: AiGenerateItineraryPayload,
  ): Promise<AiGenerateItineraryResponse> {
    const body: Record<string, unknown> = {
      save: payload.save ?? true,
    }

    if (payload.prompt?.trim()) {
      body.prompt = payload.prompt.trim()
    } else {
      if (payload.province_id !== undefined) body.province_id = payload.province_id
      if (payload.total_days !== undefined) body.total_days = payload.total_days
      if (payload.budget !== undefined) body.budget = payload.budget
      if (Array.isArray(payload.interests) && payload.interests.length > 0) {
        body.interests = payload.interests.slice(0, 10)
      }
      if (payload.travel_style) body.travel_style = payload.travel_style
      if (payload.notes?.trim()) body.notes = payload.notes.trim().slice(0, 500)
    }

    return await $fetch<AiGenerateItineraryResponse>(
      `${getApiBase()}/itineraries/generate`,
      {
        method: 'POST',
        headers: getAuthHeaders(),
        body,
      },
    )
  }

  return {
    fetchItineraries,
    fetchItineraryById,
    createItinerary,
    updateItinerary,
    deleteItinerary,
    addItineraryStop,
    updateItineraryStop,
    deleteItineraryStop,
    generateAiItinerary,
  }
}
