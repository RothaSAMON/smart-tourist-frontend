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

  async function fetchCategories(force = false): Promise<ApiCategoryItem[]> {
    if (!force && categories.value.length > 0) {
      return categories.value
    }

    isLoadingCategories.value = true
    try {
      const response = await $fetch<
        ApiCategoriesListResponse | ApiCategoryItem[]
      >(`${getApiBase()}/categories`, {
        method: 'GET',
        headers: getJsonHeaders(),
      })

      const list = Array.isArray(response)
        ? response
        : Array.isArray(response?.data)
          ? response.data
          : []

      categories.value = list
      return list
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
