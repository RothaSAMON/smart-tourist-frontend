import type {
  ApiTestimonial,
  ApiTestimonialDetailResponse,
  ApiTestimonialsListResponse,
  FetchTestimonialsParams,
} from '@/types/testimonial-api'

export function getTestimonialPhoto(
  testimonial: ApiTestimonial | null | undefined,
): string {
  if (!testimonial) return ''
  const candidate = testimonial.photo_url || testimonial.photo || ''
  return typeof candidate === 'string' ? candidate.trim() : ''
}

export function getTestimonialInitials(name: string | null | undefined): string {
  const parts = String(name || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
  if (parts.length === 0) return 'RM'
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase()
  return `${parts[0]![0] ?? ''}${parts[parts.length - 1]![0] ?? ''}`.toUpperCase()
}

export function useTestimonialsApi() {
  const config = useRuntimeConfig()

  function getApiBase() {
    return String(config.public.apiBase || '').replace(/\/+$/, '')
  }

  function getHeaders(): Record<string, string> {
    return {
      Accept: 'application/json',
    }
  }

  async function fetchTestimonials(params: FetchTestimonialsParams = {}) {
    const query: Record<string, string | number> = {}
    if (params.page) query.page = params.page
    if (params.per_page) query.per_page = params.per_page
    if (params.rating) query.rating = params.rating
    if (params.search?.trim()) query.search = params.search.trim()

    const response = await $fetch<ApiTestimonialsListResponse>(
      `${getApiBase()}/testimonials`,
      {
        method: 'GET',
        headers: getHeaders(),
        query,
      },
    )

    return {
      items: Array.isArray(response?.data) ? response.data : [],
      meta: response?.meta ?? null,
      links: response?.links ?? null,
    }
  }

  async function fetchTestimonialById(
    id: string | number,
  ): Promise<ApiTestimonial | null> {
    const response = await $fetch<ApiTestimonialDetailResponse>(
      `${getApiBase()}/testimonials/${id}`,
      {
        method: 'GET',
        headers: getHeaders(),
      },
    )
    return response?.data ?? null
  }

  return {
    fetchTestimonials,
    fetchTestimonialById,
    getTestimonialPhoto,
    getTestimonialInitials,
  }
}
