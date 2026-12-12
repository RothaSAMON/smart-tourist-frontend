import type { ApiPaginationMeta } from '@/types/attraction-api'

export interface ApiCategoryItem {
  id: number
  name: string
  slug?: string | null
  description?: string | null
  icon?: string | null
  attractions_count?: number | null
}

interface ApiCategoriesListResponse {
  data?: ApiCategoryItem[]
  meta?: ApiPaginationMeta
  current_page?: number
  last_page?: number
}

interface ApiCategoryDetailResponse {
  data?: ApiCategoryItem
}

export function useCategoriesApi() {
  const config = useRuntimeConfig()
  const categories = useState<ApiCategoryItem[]>('api-categories', () => [])
  const isLoadingCategories = useState<boolean>(
    'api-categories-loading',
    () => false,
  )

  function getApiBase() {
    return String(config.public.apiBase || '').replace(/\/+$/, '')
  }

  function getJsonHeaders(): Record<string, string> {
    return {
      Accept: 'application/json',
      'Content-Type': 'application/json',
    }
  }

  async function requestCategoriesPage(page = 1) {
    const response = await $fetch<
      ApiCategoriesListResponse | ApiCategoryItem[]
    >(`${getApiBase()}/categories`, {
      method: 'GET',
      headers: getJsonHeaders(),
      query: page > 1 ? { page } : undefined,
    })

    const list = Array.isArray(response)
      ? response
      : Array.isArray(response?.data)
        ? response.data
        : []

    const lastPage = Array.isArray(response)
      ? 1
      : (response?.meta?.last_page ?? response?.last_page ?? 1)

    return { list, lastPage }
  }

  async function fetchCategories(force = false): Promise<ApiCategoryItem[]> {
    if (!force && categories.value.length > 0) {
      return categories.value
    }

    isLoadingCategories.value = true
    try {
      const first = await requestCategoriesPage(1)
      const byId = new Map<number, ApiCategoryItem>()
      for (const item of first.list) byId.set(item.id, item)

      if (first.lastPage > 1) {
        const rest = await Promise.all(
          Array.from({ length: first.lastPage - 1 }, (_, i) =>
            requestCategoriesPage(i + 2),
          ),
        )
        for (const pageRes of rest) {
          for (const item of pageRes.list) byId.set(item.id, item)
        }
      }

      const merged = Array.from(byId.values())
      categories.value = merged
      return merged
    } finally {
      isLoadingCategories.value = false
    }
  }

  async function fetchCategoryById(
    category: string | number,
  ): Promise<ApiCategoryItem | null> {
    const response = await $fetch<ApiCategoryDetailResponse | ApiCategoryItem>(
      `${getApiBase()}/categories/${category}`,
      {
        method: 'GET',
        headers: getJsonHeaders(),
      },
    )

    if (response && 'data' in response) {
      return response.data ?? null
    }
    return (response as ApiCategoryItem) ?? null
  }

  return {
    categories,
    isLoadingCategories,
    fetchCategories,
    fetchCategoryById,
  }
}
