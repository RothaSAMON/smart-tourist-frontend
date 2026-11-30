import type { ApiPaginationMeta } from '@/types/attraction-api'
import type {
  ApiEvent,
  ApiEventDetailResponse,
  ApiEventsListResponse,
  FetchEventsParams,
} from '@/types/event-api'

export function useEventsApi() {
  const config = useRuntimeConfig()
  const { getAuthHeaders } = useAuth()

  function getApiBase() {
    return String(config.public.apiBase || '').replace(/\/+$/, '')
  }

  async function fetchEvents(params: FetchEventsParams = {}): Promise<{
    items: ApiEvent[]
    meta: ApiPaginationMeta | null
  }> {
    const query: Record<string, string | number> = {}

    if (params.page && params.page > 1) {
      query.page = params.page
    }
    if (params.province_id !== undefined && params.province_id !== null && params.province_id !== '') {
      query.province_id = params.province_id
    }
    if (params.upcoming) {
      query.upcoming = 1
    }
    if (params.search && params.search.trim()) {
      query.search = params.search.trim()
    }
    if (params.per_page) {
      query.per_page = params.per_page
    }

    const response = await $fetch<ApiEventsListResponse | ApiEvent[]>(
      `${getApiBase()}/events`,
      {
        method: 'GET',
        headers: getAuthHeaders(),
        query,
      },
    )

    if (Array.isArray(response)) {
      return {
        items: response,
        meta: null,
      }
    }

    const items = Array.isArray(response?.data) ? response.data : []
    const meta: ApiPaginationMeta | null =
      response?.meta ??
      (response?.current_page
        ? {
            current_page: response.current_page,
            last_page: response.last_page ?? 1,
            per_page: response.per_page ?? (items.length || 12),
            total: response.total ?? items.length,
          }
        : null)

    return { items, meta }
  }

  async function fetchEventById(id: string | number): Promise<ApiEvent | null> {
    const response = await $fetch<ApiEventDetailResponse | ApiEvent>(
      `${getApiBase()}/events/${id}`,
      {
        method: 'GET',
        headers: getAuthHeaders(),
      },
    )

    if (response && 'data' in response) {
      return response.data ?? null
    }
    return (response as ApiEvent) ?? null
  }

  return {
    fetchEvents,
    fetchEventById,
  }
}
