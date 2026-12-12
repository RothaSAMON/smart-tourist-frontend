import type {
  ApiBusiness,
  ApiBusinessDetailResponse,
  ApiBusinessesListResponse,
  BusinessMutationPayload,
} from '@/types/business-api'

export const DEFAULT_BUSINESS_IMAGE = '/images/attraction-placeholder.svg'

export function getBusinessImages(biz: ApiBusiness | null | undefined): string[] {
  if (!biz) return []
  const urls: string[] = []

  if (Array.isArray(biz.image_urls)) {
    for (const url of biz.image_urls) {
      if (typeof url === 'string' && url.trim()) {
        urls.push(url.trim())
      }
    }
  }

  if (urls.length === 0 && Array.isArray(biz.images)) {
    for (const img of biz.images) {
      if (typeof img === 'string' && img.trim()) {
        urls.push(img.trim())
      } else if (img && typeof img === 'object') {
        const candidate = img.image_url || img.url || img.image || img.path
        if (candidate && candidate.trim()) {
          urls.push(candidate.trim())
        }
      }
    }
  }

  if (urls.length === 0) {
    const single = biz.image_url || biz.image
    if (single && single.trim()) {
      urls.push(single.trim())
    }
  }

  return urls
}

export function getBusinessCoverImage(biz: ApiBusiness | null | undefined): string {
  return getBusinessImages(biz)[0] || DEFAULT_BUSINESS_IMAGE
}

export function useBusinessesApi() {
  const config = useRuntimeConfig()
  const { getAuthHeaders } = useAuth()

  function getApiBase() {
    return String(config.public.apiBase || '').replace(/\/+$/, '')
  }

  function getJsonHeaders(): Record<string, string> {
    return {
      Accept: 'application/json',
      'Content-Type': 'application/json',
    }
  }

  function getMultipartHeaders(): Record<string, string> {
    const headers = getAuthHeaders()
    // Let the browser set multipart/form-data boundary automatically
    const { 'Content-Type': _, ...rest } = headers
    return rest
  }

  function buildFormData(payload: BusinessMutationPayload): FormData {
    const fd = new FormData()
    if (payload.user_id !== '' && payload.user_id !== undefined && payload.user_id !== null) {
      fd.append('user_id', String(payload.user_id))
    }
    if (payload.province_id !== '' && payload.province_id !== undefined && payload.province_id !== null) {
      fd.append('province_id', String(payload.province_id))
    }
    fd.append('category', payload.category.trim())
    fd.append('name', payload.name.trim())
    fd.append('address', payload.address.trim())
    if (payload.latitude !== '' && payload.latitude !== undefined) {
      fd.append('latitude', String(payload.latitude))
    }
    if (payload.longitude !== '' && payload.longitude !== undefined) {
      fd.append('longitude', String(payload.longitude))
    }
    fd.append('phone', payload.phone.trim())
    fd.append('website', payload.website.trim())
    if (payload.status && payload.status.trim() !== '') {
      fd.append('status', payload.status.trim())
    }

    if (payload.images && payload.images.length > 0) {
      for (const file of payload.images) {
        fd.append('images[]', file)
      }
    }
    return fd
  }

  function formatJsonBody(payload: BusinessMutationPayload) {
    return {
      user_id: Number(payload.user_id),
      ...(payload.province_id ? { province_id: Number(payload.province_id) } : {}),
      category: payload.category.trim(),
      name: payload.name.trim(),
      address: payload.address.trim(),
      latitude: Number(payload.latitude),
      longitude: Number(payload.longitude),
      phone: payload.phone.trim(),
      website: payload.website.trim(),
      ...(payload.status?.trim() ? { status: payload.status.trim() } : {}),
    }
  }

  async function fetchBusinesses(
    page = 1,
    filters?: {
      user_id?: number | string
      status?: string
      province_id?: number | string
      category?: string
      search?: string
    },
  ) {
    const query: Record<string, string | number> = { page }
    if (filters?.user_id !== undefined && String(filters.user_id).trim() !== '') {
      query.user_id = filters.user_id
    }
    if (filters?.status && filters.status.trim() !== '') {
      query.status = filters.status.trim()
    }
    if (
      filters?.province_id !== undefined &&
      String(filters.province_id).trim() !== ''
    ) {
      query.province_id = filters.province_id
    }
    if (filters?.category && filters.category.trim() !== '') {
      query.category = filters.category.trim()
    }
    if (filters?.search && filters.search.trim() !== '') {
      query.search = filters.search.trim()
    }

    const response = await $fetch<ApiBusinessesListResponse>(
      `${getApiBase()}/businesses`,
      {
        method: 'GET',
        headers: getAuthHeaders(),
        query,
      },
    )

    const items: ApiBusiness[] = Array.isArray(response?.data)
      ? response.data
      : []

    return {
      items,
      meta: response?.meta ?? null,
      links: response?.links ?? null,
    }
  }

  async function fetchBusinessDetail(
    id: string | number,
    recommendationsLimit?: number,
  ): Promise<{
    business: ApiBusiness | null
    recommendations: ApiBusiness[]
  }> {
    const query: Record<string, number> = {}
    if (
      recommendationsLimit !== undefined &&
      Number.isFinite(recommendationsLimit)
    ) {
      query.recommendations_limit = Math.min(
        12,
        Math.max(1, Math.floor(recommendationsLimit)),
      )
    }

    const response = await $fetch<ApiBusinessDetailResponse>(
      `${getApiBase()}/businesses/${id}`,
      {
        method: 'GET',
        headers: getAuthHeaders(),
        query,
      },
    )

    return {
      business: response?.data ?? null,
      recommendations: Array.isArray(response?.recommendations)
        ? response.recommendations
        : [],
    }
  }

  async function fetchBusinessById(id: string | number) {
    const { business } = await fetchBusinessDetail(id)
    return business
  }

  async function createBusiness(payload: BusinessMutationPayload) {
    const formData = buildFormData(payload)
    const response = await $fetch<ApiBusinessDetailResponse>(
      `${getApiBase()}/businesses`,
      {
        method: 'POST',
        headers: getMultipartHeaders(),
        body: formData,
      },
    )
    return response?.data ?? null
  }

  async function updateBusiness(
    id: string | number,
    payload: BusinessMutationPayload,
  ) {
    if (payload.images && payload.images.length > 0) {
      const formData = buildFormData(payload)
      formData.append('_method', 'PUT')
      const response = await $fetch<ApiBusinessDetailResponse>(
        `${getApiBase()}/businesses/${id}`,
        {
          method: 'POST',
          headers: getMultipartHeaders(),
          body: formData,
        },
      )
      return response?.data ?? null
    }

    const response = await $fetch<ApiBusinessDetailResponse>(
      `${getApiBase()}/businesses/${id}`,
      {
        method: 'PUT',
        headers: getAuthHeaders(),
        body: formatJsonBody(payload),
      },
    )
    return response?.data ?? null
  }

  async function deleteBusiness(id: string | number) {
    await $fetch(`${getApiBase()}/businesses/${id}`, {
      method: 'DELETE',
      headers: getAuthHeaders(),
    })
  }

  return {
    fetchBusinesses,
    fetchBusinessDetail,
    fetchBusinessById,
    createBusiness,
    updateBusiness,
    deleteBusiness,
  }
}
