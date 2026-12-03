export interface ApiProvinceItem {
  id: number
  name: string
  slug?: string | null
  code?: string | null
  description?: string | null
  image_url?: string | null
  attractions_count?: number | null
  events_count?: number | null
}

interface ApiProvincesListResponse {
  data?: ApiProvinceItem[]
}

interface ApiProvinceDetailResponse {
  data?: ApiProvinceItem
}

export function useProvincesApi() {
  const config = useRuntimeConfig()
  const provinces = useState<ApiProvinceItem[]>('api-provinces', () => [])
  const isLoadingProvinces = useState<boolean>(
    'api-provinces-loading',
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

  async function fetchProvinces(force = false): Promise<ApiProvinceItem[]> {
    if (!force && provinces.value.length > 0) {
      return provinces.value
    }

    isLoadingProvinces.value = true
    try {
      const response = await $fetch<
        ApiProvincesListResponse | ApiProvinceItem[]
      >(`${getApiBase()}/provinces`, {
        method: 'GET',
        headers: getJsonHeaders(),
      })

      const list = Array.isArray(response)
        ? response
        : Array.isArray(response?.data)
          ? response.data
          : []

      provinces.value = list
      return list
    } finally {
      isLoadingProvinces.value = false
    }
  }

  async function fetchProvinceById(
    province: string | number,
  ): Promise<ApiProvinceItem | null> {
    const response = await $fetch<ApiProvinceDetailResponse | ApiProvinceItem>(
      `${getApiBase()}/provinces/${province}`,
      {
        method: 'GET',
        headers: getJsonHeaders(),
      },
    )

    if (response && 'data' in response) {
      return response.data ?? null
    }
    return (response as ApiProvinceItem) ?? null
  }

  return {
    provinces,
    isLoadingProvinces,
    fetchProvinces,
    fetchProvinceById,
  }
}
