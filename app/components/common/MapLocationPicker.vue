<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import {
  Check,
  Crosshair,
  ExternalLink,
  Hash,
  Layers,
  Loader2,
  MapPin,
  Search,
} from '@lucide/vue'

const latitude = defineModel<string>('latitude', { required: true })
const longitude = defineModel<string>('longitude', { required: true })

const props = withDefaults(
  defineProps<{
    address?: string
    latError?: string
    lngError?: string
  }>(),
  {
    address: '',
    latError: '',
    lngError: '',
  },
)

const emit = defineEmits<{
  'update:address': [value: string]
  changed: []
}>()

interface NominatimResult {
  place_id: number
  display_name: string
  lat: string
  lon: string
}

const DEFAULT_LAT = 13.3632533
const DEFAULT_LNG = 103.856403

const inputMode = ref<'map' | 'manual'>('map')
const isMapOpen = computed(() => inputMode.value === 'map')
const mapContainerRef = ref<HTMLElement | null>(null)
const mapType = ref<'road' | 'satellite'>('road')
const isLoadingMap = ref(false)
const mapError = ref('')

// Place search & Google Maps link paste
const searchInput = ref('')
const isSearching = ref(false)
const searchResults = ref<NominatimResult[]>([])
const searchFeedback = ref('')
const isLocating = ref(false)

// Leaflet runtime references (loaded lazily from CDN only when user opens the map)
let leafletLib: any = null
let mapInstance: any = null
let markerInstance: any = null
let tileLayerInstance: any = null

const hasValidCoords = computed(() => {
  const latStr = String(latitude.value ?? '').trim()
  const lngStr = String(longitude.value ?? '').trim()
  if (!latStr || !lngStr) return false
  const lat = Number(latStr)
  const lng = Number(lngStr)
  return Number.isFinite(lat) && Number.isFinite(lng)
})

const parsedCoords = computed(() => {
  if (hasValidCoords.value) {
    return { lat: Number(latitude.value), lng: Number(longitude.value) }
  }
  return { lat: DEFAULT_LAT, lng: DEFAULT_LNG }
})

const googleMapsPreviewUrl = computed(
  () =>
    `https://www.google.com/maps/search/?api=1&query=${parsedCoords.value.lat},${parsedCoords.value.lng}`,
)

function loadLeafletFromCdn(): Promise<any> {
  if (!import.meta.client) return Promise.resolve(null)
  const win = window as any
  if (win.L) return Promise.resolve(win.L)

  return new Promise((resolve, reject) => {
    // Inject Leaflet CSS once
    if (!document.getElementById('leaflet-cdn-css')) {
      const link = document.createElement('link')
      link.id = 'leaflet-cdn-css'
      link.rel = 'stylesheet'
      link.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css'
      document.head.appendChild(link)
    }

    const existingScript = document.getElementById(
      'leaflet-cdn-js',
    ) as HTMLScriptElement | null
    if (existingScript) {
      if (win.L) {
        resolve(win.L)
      } else {
        existingScript.addEventListener('load', () => resolve(win.L))
        existingScript.addEventListener('error', () =>
          reject(new Error('Failed to load map library.')),
        )
      }
      return
    }

    const script = document.createElement('script')
    script.id = 'leaflet-cdn-js'
    script.src = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js'
    script.async = true
    script.onload = () => resolve(win.L)
    script.onerror = () => reject(new Error('Failed to load map library.'))
    document.head.appendChild(script)
  })
}

function getTileUrl(mode: 'road' | 'satellite'): string {
  // Google Maps tiles (road = m, hybrid satellite = y)
  const lyrs = mode === 'satellite' ? 'y' : 'm'
  return `https://mt1.google.com/vt/lyrs=${lyrs}&x={x}&y={y}&z={z}`
}

function setCoordinates(lat: number, lng: number, panMap = true) {
  latitude.value = lat.toFixed(7)
  longitude.value = lng.toFixed(7)
  emit('changed')

  if (markerInstance && mapInstance) {
    markerInstance.setLatLng([lat, lng])
    if (panMap) {
      mapInstance.setView([lat, lng], Math.max(mapInstance.getZoom(), 15), {
        animate: true,
      })
    }
  }
}

async function reverseGeocodeIfEmpty(lat: number, lng: number) {
  if (props.address.trim()) return
  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&accept-language=en`,
    )
    if (!res.ok) return
    const data = await res.json()
    if (data?.display_name && !props.address.trim()) {
      emit('update:address', String(data.display_name))
    }
  } catch {
    // Non-blocking
  }
}

async function initMap() {
  if (!import.meta.client || !mapContainerRef.value) return
  isLoadingMap.value = true
  mapError.value = ''

  try {
    leafletLib = await loadLeafletFromCdn()
    if (!leafletLib || !mapContainerRef.value) {
      mapError.value = 'Unable to initialize interactive map.'
      return
    }

    destroyMap()

    const { lat, lng } = parsedCoords.value
    mapInstance = leafletLib.map(mapContainerRef.value, {
      center: [lat, lng],
      zoom: 14,
      zoomControl: true,
    })

    tileLayerInstance = leafletLib
      .tileLayer(getTileUrl(mapType.value), {
        maxZoom: 20,
        attribution: 'Map data &copy; Google',
      })
      .addTo(mapInstance)

    // Custom high-contrast RokMerl pin marker (no broken CDN default icon paths)
    const pinIcon = leafletLib.divIcon({
      className: 'rokmerl-map-pin',
      html: `<div style="width:32px;height:32px;border-radius:50% 50% 50% 0;background:#9be02e;border:3px solid #101d05;transform:rotate(-45deg);box-shadow:0 4px 12px rgba(0,0,0,0.35);display:flex;align-items:center;justify-content:center;"><div style="width:9px;height:9px;border-radius:9999px;background:#101d05;"></div></div>`,
      iconSize: [32, 32],
      iconAnchor: [16, 32],
    })

    markerInstance = leafletLib
      .marker([lat, lng], { draggable: true, icon: pinIcon })
      .addTo(mapInstance)

    mapInstance.on('click', (e: any) => {
      const nextLat = Number(e.latlng.lat)
      const nextLng = Number(e.latlng.lng)
      setCoordinates(nextLat, nextLng, false)
      reverseGeocodeIfEmpty(nextLat, nextLng)
    })

    markerInstance.on('dragend', () => {
      const pos = markerInstance.getLatLng()
      setCoordinates(Number(pos.lat), Number(pos.lng), false)
      reverseGeocodeIfEmpty(Number(pos.lat), Number(pos.lng))
    })

    setTimeout(() => {
      mapInstance?.invalidateSize()
    }, 120)
  } catch {
    mapError.value =
      'Map could not load (check internet connection). You can still paste a Google Maps link or enter coordinates.'
  } finally {
    isLoadingMap.value = false
  }
}

function destroyMap() {
  if (mapInstance) {
    mapInstance.remove()
    mapInstance = null
    markerInstance = null
    tileLayerInstance = null
  }
}

function toggleMapType() {
  mapType.value = mapType.value === 'road' ? 'satellite' : 'road'
  if (tileLayerInstance && mapInstance && leafletLib) {
    mapInstance.removeLayer(tileLayerInstance)
    tileLayerInstance = leafletLib
      .tileLayer(getTileUrl(mapType.value), {
        maxZoom: 20,
        attribution: 'Map data &copy; Google',
      })
      .addTo(mapInstance)
  }
}

function parseGoogleMapsOrCoords(input: string): { lat: number; lng: number } | null {
  const trimmed = input.trim()
  if (!trimmed) return null

  // 1. Direct "lat, lng"
  const direct = trimmed.match(/^(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)$/)
  if (direct?.[1] && direct?.[2]) {
    const lat = Number(direct[1])
    const lng = Number(direct[2])
    if (Math.abs(lat) <= 90 && Math.abs(lng) <= 180) return { lat, lng }
  }

  // 2. Google Maps "!3dLAT!4dLNG"
  const bangMatch = trimmed.match(/!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/)
  if (bangMatch?.[1] && bangMatch?.[2]) {
    return { lat: Number(bangMatch[1]), lng: Number(bangMatch[2]) }
  }

  // 3. Google Maps "@LAT,LNG"
  const atMatch = trimmed.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/)
  if (atMatch?.[1] && atMatch?.[2]) {
    return { lat: Number(atMatch[1]), lng: Number(atMatch[2]) }
  }

  // 4. Query param "?q=LAT,LNG" or "&ll=LAT,LNG" or "query=LAT,LNG"
  const qMatch = trimmed.match(/[?&](?:q|ll|query)=(-?\d+\.\d+),(-?\d+\.\d+)/)
  if (qMatch?.[1] && qMatch?.[2]) {
    return { lat: Number(qMatch[1]), lng: Number(qMatch[2]) }
  }

  return null
}

async function handlePlaceSearch() {
  const raw = searchInput.value.trim()
  if (!raw) return

  searchFeedback.value = ''
  searchResults.value = []

  // First check if user pasted a Google Maps URL or raw coordinates
  const parsed = parseGoogleMapsOrCoords(raw)
  if (parsed) {
    setCoordinates(parsed.lat, parsed.lng, true)
    reverseGeocodeIfEmpty(parsed.lat, parsed.lng)
    searchFeedback.value = 'Pinned location from Google Maps coordinates!'
    setTimeout(() => {
      searchFeedback.value = ''
    }, 3000)
    return
  }

  // Otherwise search places in Cambodia via OpenStreetMap Nominatim
  isSearching.value = true
  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/search?format=json&limit=5&countrycodes=kh&accept-language=en&q=${encodeURIComponent(raw)}`,
    )
    if (!res.ok) throw new Error('Search failed')
    const data = (await res.json()) as NominatimResult[]
    searchResults.value = Array.isArray(data) ? data : []
    if (searchResults.value.length === 0) {
      searchFeedback.value =
        'No place found. Try a broader name or paste a Google Maps link.'
    }
  } catch {
    searchFeedback.value = 'Place search unavailable. Click directly on the map instead.'
  } finally {
    isSearching.value = false
  }
}

function selectSearchResult(result: NominatimResult) {
  const lat = Number(result.lat)
  const lng = Number(result.lon)
  if (Number.isFinite(lat) && Number.isFinite(lng)) {
    setCoordinates(lat, lng, true)
    if (!props.address.trim() && result.display_name) {
      emit('update:address', result.display_name)
    }
  }
  searchResults.value = []
  searchInput.value = result.display_name
}

function useCurrentLocation() {
  if (!import.meta.client || !navigator.geolocation) {
    searchFeedback.value = 'Geolocation is not supported by your browser.'
    return
  }
  isLocating.value = true
  searchFeedback.value = ''
  navigator.geolocation.getCurrentPosition(
    (pos) => {
      isLocating.value = false
      setCoordinates(pos.coords.latitude, pos.coords.longitude, true)
      reverseGeocodeIfEmpty(pos.coords.latitude, pos.coords.longitude)
      searchFeedback.value = 'Updated to your current location!'
      setTimeout(() => {
        searchFeedback.value = ''
      }, 2800)
    },
    () => {
      isLocating.value = false
      searchFeedback.value =
        'Location permission denied. Click on the map to place the pin.'
    },
    { enableHighAccuracy: true, timeout: 10000 },
  )
}

onMounted(async () => {
  if (isMapOpen.value) {
    await nextTick()
    await initMap()
  }
})

watch(isMapOpen, async (open) => {
  if (open) {
    await nextTick()
    await initMap()
  } else {
    destroyMap()
  }
})

// Sync manual lat/lng typing back onto the open map marker
watch([latitude, longitude], () => {
  if (!mapInstance || !markerInstance) return
  const lat = Number(latitude.value)
  const lng = Number(longitude.value)
  if (Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180) {
    markerInstance.setLatLng([lat, lng])
  }
})

onBeforeUnmount(() => {
  destroyMap()
})
</script>

<template>
  <div class="space-y-2.5">
    <!-- Location Header & Quick Actions -->
    <div class="flex flex-wrap items-center justify-between gap-2">
      <div class="flex items-center gap-1.5">
        <MapPin class="size-3.5 text-emerald-600 dark:text-brand-lime" />
        <span class="text-xs font-semibold text-foreground">
          Map Location <span class="text-destructive">*</span>
        </span>
      </div>

      <div class="flex items-center gap-1.5">
        <button
          v-if="isMapOpen"
          type="button"
          class="inline-flex h-7 items-center gap-1 rounded-full border border-border bg-card px-2.5 text-[11px] font-medium text-muted-foreground transition-colors hover:border-foreground/30 hover:text-foreground disabled:opacity-50"
          :disabled="isLocating"
          @click="useCurrentLocation"
        >
          <Loader2 v-if="isLocating" class="size-3 animate-spin" />
          <Crosshair v-else class="size-3" />
          <span>My Location</span>
        </button>

        <button
          type="button"
          class="inline-flex h-7 items-center gap-1 rounded-full px-3 text-[11px] font-semibold transition-colors"
          :class="
            isMapOpen
              ? 'border border-border bg-card text-muted-foreground hover:border-foreground/30 hover:text-foreground'
              : 'bg-brand-lime text-brand-lime-foreground hover:bg-brand-lime-hover'
          "
          @click="inputMode = isMapOpen ? 'manual' : 'map'"
        >
          <Hash v-if="isMapOpen" class="size-3" />
          <MapPin v-else class="size-3" />
          <span>{{ isMapOpen ? 'Enter Coordinates' : 'Pick on Map' }}</span>
        </button>
      </div>
    </div>

    <!-- Interactive Map Picker (Default Mode) -->
    <div
      v-if="isMapOpen"
      class="space-y-2.5 rounded-2xl border border-border/80 bg-muted/25 p-3"
    >
      <!-- Search Place or Paste Google Maps Link -->
      <div class="flex items-center gap-1.5">
        <div class="relative flex-1">
          <Search class="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-muted-foreground" />
          <UiInput
            v-model="searchInput"
            placeholder="Search place or paste Google Maps link..."
            class="h-9 rounded-xl bg-background pl-8 text-xs"
            @keydown.enter.prevent="handlePlaceSearch"
          />
        </div>
        <UiButton
          type="button"
          variant="outline"
          size="sm"
          class="h-9 shrink-0 rounded-xl px-3 text-xs font-semibold"
          :disabled="isSearching || !searchInput.trim()"
          @click="handlePlaceSearch"
        >
          <Loader2 v-if="isSearching" class="size-3.5 animate-spin" />
          <span v-else>Find</span>
        </UiButton>
      </div>

      <!-- Search Results Dropdown -->
      <div
        v-if="searchResults.length > 0"
        class="max-h-40 divide-y divide-border/60 overflow-y-auto rounded-xl border border-border bg-background shadow-xs"
      >
        <button
          v-for="item in searchResults"
          :key="item.place_id"
          type="button"
          class="flex w-full items-start gap-2 px-3 py-2 text-left text-xs transition-colors hover:bg-muted"
          @click="selectSearchResult(item)"
        >
          <MapPin class="mt-0.5 size-3.5 shrink-0 text-emerald-600 dark:text-brand-lime" />
          <span class="line-clamp-2 text-foreground">{{ item.display_name }}</span>
        </button>
      </div>

      <!-- Feedback Message -->
      <p
        v-if="searchFeedback"
        class="flex items-center gap-1.5 text-[11px] font-medium text-emerald-700 dark:text-brand-lime"
      >
        <Check class="size-3.5 shrink-0" />
        <span>{{ searchFeedback }}</span>
      </p>

      <!-- Map Canvas -->
      <div class="relative h-56 w-full overflow-hidden rounded-xl border border-border bg-muted sm:h-64">
        <div
          v-if="isLoadingMap"
          class="absolute inset-0 z-20 flex items-center justify-center gap-2 bg-muted/80 text-xs font-medium text-muted-foreground"
        >
          <Loader2 class="size-4 animate-spin" />
          <span>Loading interactive map...</span>
        </div>

        <div
          v-if="mapError"
          class="absolute inset-0 z-20 flex items-center justify-center p-4 text-center text-xs text-muted-foreground"
        >
          {{ mapError }}
        </div>

        <div ref="mapContainerRef" class="size-full z-10" />

        <!-- Satellite / Road Toggle -->
        <button
          v-if="!isLoadingMap && !mapError"
          type="button"
          class="absolute top-2.5 right-2.5 z-[400] inline-flex items-center gap-1 rounded-lg border border-border/80 bg-background/95 px-2.5 py-1 text-[11px] font-semibold text-foreground shadow-sm backdrop-blur-xs transition-colors hover:bg-background"
          @click="toggleMapType"
        >
          <Layers class="size-3" />
          <span>{{ mapType === 'road' ? 'Satellite' : 'Map' }}</span>
        </button>
      </div>

      <!-- Helper Footer -->
      <div class="flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted-foreground">
        <span class="inline-flex items-center gap-1 font-mono text-[10px]">
          <MapPin class="size-3 text-emerald-600 dark:text-brand-lime" />
          {{
            hasValidCoords
              ? `${parsedCoords.lat.toFixed(6)}, ${parsedCoords.lng.toFixed(6)}`
              : 'Click map or drag pin to select location'
          }}
        </span>
        <a
          :href="googleMapsPreviewUrl"
          target="_blank"
          rel="noopener noreferrer"
          class="inline-flex items-center gap-1 font-medium text-foreground underline underline-offset-2 hover:text-muted-foreground"
        >
          Open in Google Maps
          <ExternalLink class="size-3" />
        </a>
      </div>

      <p
        v-if="latError || lngError"
        class="text-xs font-medium text-destructive"
      >
        {{ latError || lngError }}
      </p>
    </div>

    <!-- Manual Coordinate Inputs (Shown only when user chooses "Enter Coordinates") -->
    <div v-else class="grid grid-cols-2 gap-3">
      <div class="space-y-1">
        <UiLabel class="text-xs text-muted-foreground">
          Latitude <span class="text-destructive">*</span>
        </UiLabel>
        <UiInput
          v-model="latitude"
          type="number"
          step="any"
          placeholder="13.3632533"
          :class="latError ? 'border-destructive focus-visible:border-destructive' : ''"
          @input="emit('changed')"
        />
        <p v-if="latError" class="text-xs font-medium text-destructive">
          {{ latError }}
        </p>
      </div>
      <div class="space-y-1">
        <UiLabel class="text-xs text-muted-foreground">
          Longitude <span class="text-destructive">*</span>
        </UiLabel>
        <UiInput
          v-model="longitude"
          type="number"
          step="any"
          placeholder="103.856403"
          :class="lngError ? 'border-destructive focus-visible:border-destructive' : ''"
          @input="emit('changed')"
        />
        <p v-if="lngError" class="text-xs font-medium text-destructive">
          {{ lngError }}
        </p>
      </div>
    </div>
  </div>
</template>
