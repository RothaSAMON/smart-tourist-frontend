import type { ApiPaginationMeta } from '@/types/attraction-api'

export interface ApiProvinceItem {
  id: number
  name: string
  khmer_name?: string | null
  capital?: string | null
  slug?: string | null
  code?: string | null
  description?: string | null
  status?: string | null
  image_url?: string | null
  attractions_count?: number | null
  events_count?: number | null
  businesses_count?: number | null
}

interface ApiProvincesListResponse {
  data?: ApiProvinceItem[]
  meta?: ApiPaginationMeta
  current_page?: number
  last_page?: number
  per_page?: number
  total?: number
}

interface ApiProvinceDetailResponse {
  data?: ApiProvinceItem
}

function extractMeta(
  response: ApiProvincesListResponse | ApiProvinceItem[],
  fallbackLen: number,
): ApiPaginationMeta {
  if (Array.isArray(response)) {
    return {
      current_page: 1,
      from: fallbackLen > 0 ? 1 : null,
      last_page: 1,
      links: [],
      path: '',
      per_page: fallbackLen || 15,
      to: fallbackLen > 0 ? fallbackLen : null,
      total: fallbackLen,
    }
  }
  if (response?.meta) {
    return response.meta
  }
  const current = response?.current_page ?? 1
  const last = response?.last_page ?? 1
  const total = response?.total ?? fallbackLen
  return {
    current_page: current,
    from: fallbackLen > 0 ? 1 : null,
    last_page: last,
    links: [],
    path: '',
    per_page: response?.per_page ?? (fallbackLen || 15),
    to: fallbackLen > 0 ? fallbackLen : null,
    total,
  }
}

export function useProvincesApi() {
  const config = useRuntimeConfig()
  const provinces = useState<ApiProvinceItem[]>('api-provinces', () => [])
  const provincesMeta = useState<ApiPaginationMeta | null>(
    'api-provinces-meta',
    () => null,
  )
  const isLoadingProvinces = useState<boolean>(
    'api-provinces-loading',
    () => false,
  )
  const isLoadingMoreProvinces = useState<boolean>(
    'api-provinces-loading-more',
    () => false,
  )

  const hasMoreProvinces = computed(() => {
    if (!provincesMeta.value) return false
    return provincesMeta.value.current_page < provincesMeta.value.last_page
  })

  const provincesTotal = computed(
    () => provincesMeta.value?.total ?? provinces.value.length,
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

  async function requestProvincesPage(page = 1) {
    const response = await $fetch<
      ApiProvincesListResponse | ApiProvinceItem[]
    >(`${getApiBase()}/provinces`, {
      method: 'GET',
      headers: getJsonHeaders(),
      query: page > 1 ? { page } : undefined,
    })

    const list = Array.isArray(response)
      ? response
      : Array.isArray(response?.data)
        ? response.data
        : []

    const meta = extractMeta(response, list.length)
    return { list, meta }
  }

  function mergeUniqueProvinces(
    existing: ApiProvinceItem[],
    incoming: ApiProvinceItem[],
  ): ApiProvinceItem[] {
    const byId = new Map<number, ApiProvinceItem>()
    for (const item of existing) byId.set(item.id, item)
    for (const item of incoming) byId.set(item.id, item)
    return Array.from(byId.values())
  }

  async function fetchProvinces(force = false): Promise<ApiProvinceItem[]> {
    if (!force && provinces.value.length > 0) {
      return provinces.value
    }

    isLoadingProvinces.value = true
    try {
      const { list, meta } = await requestProvincesPage(1)
      provinces.value = list
      provincesMeta.value = meta
      return list
    } finally {
      isLoadingProvinces.value = false
    }
  }

  async function loadMoreProvinces(): Promise<ApiProvinceItem[]> {
    if (
      isLoadingProvinces.value ||
      isLoadingMoreProvinces.value ||
      !hasMoreProvinces.value ||
      !provincesMeta.value
    ) {
      return provinces.value
    }

    const nextPage = provincesMeta.value.current_page + 1
    isLoadingMoreProvinces.value = true
    try {
      const { list, meta } = await requestProvincesPage(nextPage)
      provinces.value = mergeUniqueProvinces(provinces.value, list)
      provincesMeta.value = meta
      return provinces.value
    } finally {
      isLoadingMoreProvinces.value = false
    }
  }

  async function fetchAllProvinces(force = false): Promise<ApiProvinceItem[]> {
    await fetchProvinces(force)
    while (hasMoreProvinces.value) {
      await loadMoreProvinces()
    }
    return provinces.value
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
    provincesMeta,
    provincesTotal,
    hasMoreProvinces,
    isLoadingProvinces,
    isLoadingMoreProvinces,
    fetchProvinces,
    loadMoreProvinces,
    fetchAllProvinces,
    fetchProvinceById,
  }
}
