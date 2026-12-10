import { computed, ref } from 'vue'
import type { ApiBusiness } from '@/types/business-api'
import type { ApiTestimonial } from '@/types/testimonial-api'
import type { DestinationAttraction, SearchFilters } from '@/types/tourism'

export function useTourismRecommendations() {
  const store = useTourismStore()
  const { fetchAttractions } = useAttractionsApi()
  const { fetchBusinesses } = useBusinessesApi()
  const { fetchTestimonials } = useTestimonialsApi()
  const { categories: apiCategories, fetchCategories } = useCategoriesApi()
  const { provinces: apiProvinces, fetchProvinces } = useProvincesApi()

  const attractions = ref<DestinationAttraction[]>([])
  const businesses = ref<ApiBusiness[]>([])
  const testimonials = ref<ApiTestimonial[]>([])
  const testimonialsTotal = ref(0)

  const isLoadingAttractions = ref(true)
  const isLoadingBusinesses = ref(true)
  const isLoadingTestimonials = ref(true)
  const attractionsError = ref('')
  const businessesError = ref('')
  const testimonialsError = ref('')

  const activeCategory = ref<string>('All')
  const searchFilters = ref<SearchFilters>({
    province: '',
    attraction: '',
  })

  async function loadAttractions() {
    isLoadingAttractions.value = true
    attractionsError.value = ''
    try {
      const res = await fetchAttractions(1)
      attractions.value = Array.isArray(res?.items) ? res.items : []
    } catch (err) {
      const fetchErr = err as { data?: { message?: string }; message?: string }
      attractionsError.value =
        fetchErr?.data?.message ||
        fetchErr?.message ||
        'Unable to load attractions from server.'
    } finally {
      isLoadingAttractions.value = false
    }
  }

  async function loadBusinesses() {
    isLoadingBusinesses.value = true
    businessesError.value = ''
    try {
      const res = await fetchBusinesses(1)
      businesses.value = Array.isArray(res?.items) ? res.items : []
    } catch (err) {
      const fetchErr = err as { data?: { message?: string }; message?: string }
      businessesError.value =
        fetchErr?.data?.message ||
        fetchErr?.message ||
        'Unable to load businesses from server.'
    } finally {
      isLoadingBusinesses.value = false
    }
  }

  async function loadTestimonials() {
    isLoadingTestimonials.value = true
    testimonialsError.value = ''
    try {
      const res = await fetchTestimonials({ per_page: 15 })
      testimonials.value = Array.isArray(res?.items) ? res.items : []
      testimonialsTotal.value = res?.meta?.total ?? testimonials.value.length
    } catch (err) {
      const fetchErr = err as { data?: { message?: string }; message?: string }
      testimonialsError.value =
        fetchErr?.data?.message ||
        fetchErr?.message ||
        'Unable to load customer testimonials.'
    } finally {
      isLoadingTestimonials.value = false
    }
  }

  async function loadHomeData() {
    await Promise.allSettled([
      fetchCategories(),
      loadAttractions(),
      loadBusinesses(),
      loadTestimonials(),
    ])
  }

  const provinces = computed(() => {
    if (apiProvinces.value.length > 0) {
      return apiProvinces.value.map((p) => p.name)
    }
    return Array.from(
      new Set(attractions.value.map((item) => item.province)),
    ).sort()
  })

  const categories = computed(() => {
    if (apiCategories.value.length > 0) {
      return ['All', ...apiCategories.value.map((c) => c.name)]
    }
    const unique = Array.from(
      new Set(attractions.value.map((item) => item.category)),
    ).sort()
    return ['All', ...unique]
  })

  const filteredAttractions = computed(() => {
    const normalizedProvince = searchFilters.value.province.trim().toLowerCase()
    const normalizedAttraction = searchFilters.value.attraction.trim().toLowerCase()

    return attractions.value.filter((item) => {
      const matchesCategory =
        activeCategory.value === 'All' || item.category === activeCategory.value

      const matchesProvince =
        !normalizedProvince ||
        item.province.toLowerCase() === normalizedProvince

      const matchesAttraction =
        !normalizedAttraction ||
        item.name.toLowerCase().includes(normalizedAttraction) ||
        item.location.toLowerCase().includes(normalizedAttraction) ||
        item.highlight.toLowerCase().includes(normalizedAttraction)

      return matchesCategory && matchesProvince && matchesAttraction
    })
  })

  const topRatedAttractions = computed(() =>
    [...attractions.value]
      .sort((a, b) => b.rating - a.rating)
      .slice(0, 5),
  )

  function setCategory(category: string) {
    activeCategory.value = category
  }

  function applySearch(filters: SearchFilters) {
    searchFilters.value = { ...filters }
  }

  function resetFilters() {
    activeCategory.value = 'All'
    searchFilters.value = {
      province: '',
      attraction: '',
    }
  }

  return {
    attractions,
    businesses,
    testimonials,
    testimonialsTotal,
    isLoadingAttractions,
    isLoadingBusinesses,
    isLoadingTestimonials,
    attractionsError,
    businessesError,
    testimonialsError,
    provinces,
    categories,
    activeCategory,
    searchFilters,
    filteredAttractions,
    topRatedAttractions,
    loadHomeData,
    loadAttractions,
    loadBusinesses,
    loadTestimonials,
    setCategory,
    applySearch,
    resetFilters,
    isFavorite: store.isFavorite,
    toggleFavorite: store.toggleFavorite,
  }
}
