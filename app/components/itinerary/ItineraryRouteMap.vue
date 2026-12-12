<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import {
  Loader2,
  MapPin,
  Maximize2,
  Minimize2,
  Minus,
  Plus,
  Scan,
} from '@lucide/vue'

export interface RouteMapStop {
  id: number
  orderNumber: number
  name: string
  subtitle?: string
  lat: number | null
  lng: number | null
}

const props = withDefaults(
  defineProps<{
    stops: RouteMapStop[]
    selectedStopId?: number | null
    heightClass?: string
    showHeader?: boolean
    showRouteLine?: boolean
    showFooter?: boolean
  }>(),
  {
    selectedStopId: null,
    heightClass: 'h-[420px] lg:h-[460px]',
    showHeader: true,
    showRouteLine: true,
    showFooter: true,
  },
)

const emit = defineEmits<{
  selectStop: [stopId: number]
}>()

const mapEl = ref<HTMLElement | null>(null)
const isLoadingMap = ref(true)
const mapError = ref('')
const isExpanded = ref(false)

let leafletLib: any = null
let mapInstance: any = null
let markersLayer: any = null
let polylineInstance: any = null

const plottedStops = computed(() =>
  props.stops.filter(
    (s) =>
      s.lat !== null &&
      s.lng !== null &&
      Number.isFinite(s.lat) &&
      Number.isFinite(s.lng),
  ),
)

function loadLeafletFromCdn(): Promise<any> {
  if (!import.meta.client) return Promise.resolve(null)
  const win = window as any
  if (win.L) return Promise.resolve(win.L)

  return new Promise((resolve, reject) => {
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
          reject(new Error('Unable to load map library.')),
        )
      }
      return
    }

    const script = document.createElement('script')
    script.id = 'leaflet-cdn-js'
    script.src = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js'
    script.async = true
    script.onload = () => resolve(win.L)
    script.onerror = () => reject(new Error('Unable to load map library.'))
    document.head.appendChild(script)
  })
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function buildMarkerIcon(L: any, stop: RouteMapStop, isSelected: boolean) {
  const safeName = escapeHtml(stop.name)
  const html = isSelected
    ? `<div class="itinerary-pin-wrap">
         <div class="itinerary-pin-label">${safeName}</div>
         <div class="itinerary-pin itinerary-pin--active">${stop.orderNumber}</div>
       </div>`
    : `<div class="itinerary-pin-wrap">
         <div class="itinerary-pin">${stop.orderNumber}</div>
       </div>`

  return L.divIcon({
    className: 'itinerary-leaflet-icon',
    html,
    iconSize: [36, 36],
    iconAnchor: [18, 18],
  })
}

function renderStopsOnMap(fitToBounds = false) {
  if (!leafletLib || !mapInstance || !markersLayer) return
  const L = leafletLib

  markersLayer.clearLayers()
  if (polylineInstance) {
    mapInstance.removeLayer(polylineInstance)
    polylineInstance = null
  }

  const coords: [number, number][] = []

  for (const stop of plottedStops.value) {
    const point: [number, number] = [stop.lat!, stop.lng!]
    coords.push(point)

    const isSelected = stop.id === props.selectedStopId
    const marker = L.marker(point, {
      icon: buildMarkerIcon(L, stop, isSelected),
      zIndexOffset: isSelected ? 1000 : 100 + stop.orderNumber,
    })

    marker.on('click', () => {
      emit('selectStop', stop.id)
    })

    marker.addTo(markersLayer)
  }

  if (props.showRouteLine && coords.length >= 2) {
    polylineInstance = L.polyline(coords, {
      color: '#9be02e',
      weight: 4,
      opacity: 0.9,
      lineJoin: 'round',
      lineCap: 'round',
    }).addTo(mapInstance)
  }

  if (fitToBounds && coords.length > 0) {
    fitAllBounds()
  }
}

function fitAllBounds() {
  if (!leafletLib || !mapInstance || plottedStops.value.length === 0) return
  const L = leafletLib
  if (plottedStops.value.length === 1) {
    const only = plottedStops.value[0]!
    mapInstance.setView([only.lat!, only.lng!], 14, { animate: true })
    return
  }
  const bounds = L.latLngBounds(
    plottedStops.value.map((s) => [s.lat!, s.lng!] as [number, number]),
  )
  mapInstance.fitBounds(bounds, { padding: [48, 48], maxZoom: 15 })
}

function zoomIn() {
  mapInstance?.zoomIn()
}

function zoomOut() {
  mapInstance?.zoomOut()
}

function toggleExpand() {
  isExpanded.value = !isExpanded.value
  nextTick(() => {
    setTimeout(() => {
      mapInstance?.invalidateSize()
      fitAllBounds()
    }, 180)
  })
}

async function initMap() {
  if (!import.meta.client || !mapEl.value) return
  isLoadingMap.value = true
  mapError.value = ''

  try {
    const L = await loadLeafletFromCdn()
    if (!L || !mapEl.value) return
    leafletLib = L

    if (mapInstance) {
      mapInstance.remove()
      mapInstance = null
    }

    const defaultCenter: [number, number] =
      plottedStops.value.length > 0
        ? [plottedStops.value[0]!.lat!, plottedStops.value[0]!.lng!]
        : [13.3632533, 103.856403]

    mapInstance = L.map(mapEl.value, {
      center: defaultCenter,
      zoom: 12,
      zoomControl: false,
      attributionControl: true,
    })

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(mapInstance)

    markersLayer = L.layerGroup().addTo(mapInstance)
    renderStopsOnMap(true)
  } catch (err) {
    mapError.value =
      err instanceof Error ? err.message : 'Unable to initialize route map.'
  } finally {
    isLoadingMap.value = false
  }
}

watch(
  () => props.stops,
  () => {
    renderStopsOnMap(true)
  },
  { deep: true },
)

watch(
  () => props.selectedStopId,
  (newId) => {
    renderStopsOnMap(false)
    if (!mapInstance || !newId) return
    const target = plottedStops.value.find((s) => s.id === newId)
    if (target) {
      const targetZoom = Math.max(mapInstance.getZoom() || 13, 14)
      mapInstance.setView([target.lat!, target.lng!], targetZoom, {
        animate: true,
      })
    }
  },
)

onMounted(() => {
  initMap()
})

onBeforeUnmount(() => {
  if (mapInstance) {
    mapInstance.remove()
    mapInstance = null
  }
})
</script>

<template>
  <div
    class="rounded-3xl border border-border bg-card p-4 shadow-2xs sm:p-5"
    :class="isExpanded ? 'fixed inset-4 z-50 flex flex-col bg-card shadow-2xl' : ''"
  >
    <!-- Header -->
    <div v-if="showHeader" class="mb-3.5 flex items-center justify-between gap-2">
      <span class="text-[11px] font-bold tracking-[0.14em] text-muted-foreground uppercase">
        {{ $t('itineraries.routeMap') }}
      </span>

      <span class="rounded-full bg-muted px-3 py-1 text-[11px] font-semibold text-muted-foreground">
        {{ plottedStops.length }} of {{ stops.length }} {{ $t('itineraries.plotted') }}
      </span>
    </div>

    <!-- Map Canvas -->
    <div
      class="relative w-full overflow-hidden rounded-2xl border border-border/70 bg-muted/40"
      :class="isExpanded ? 'min-h-0 flex-1' : heightClass"
    >
      <div ref="mapEl" class="size-full z-0" />

      <!-- Loading Overlay -->
      <div
        v-if="isLoadingMap"
        class="absolute inset-0 z-10 flex items-center justify-center bg-card/80 backdrop-blur-xs"
      >
        <div class="flex items-center gap-2 rounded-full border border-border bg-card px-4 py-2 text-xs font-semibold text-foreground shadow-xs">
          <Loader2 class="size-3.5 animate-spin text-primary" />
          <span>Loading route map...</span>
        </div>
      </div>

      <!-- Empty Coordinates Fallback -->
      <div
        v-else-if="plottedStops.length === 0"
        class="pointer-events-none absolute inset-0 z-10 flex flex-col items-center justify-center bg-background/70 p-6 text-center backdrop-blur-[2px]"
      >
        <div class="flex size-11 items-center justify-center rounded-2xl bg-muted text-muted-foreground">
          <MapPin class="size-5" />
        </div>
        <p class="mt-2.5 text-sm font-semibold text-foreground">
          {{ $t('itineraries.noCoordinatesTitle') }}
        </p>
        <p class="mt-1 max-w-xs text-xs text-muted-foreground">
          {{ $t('itineraries.noCoordinatesDesc') }}
        </p>
      </div>

      <!-- Custom Floating Right Controls (+, -, Fit, Fullscreen) -->
      <div
        v-if="!isLoadingMap && !mapError"
        class="absolute top-3 right-3 z-[400] flex flex-col gap-2"
      >
        <button
          type="button"
          class="flex size-9 items-center justify-center rounded-full border border-border/80 bg-white text-neutral-900 shadow-md transition-transform hover:scale-105 active:scale-95"
          aria-label="Zoom in"
          @click="zoomIn"
        >
          <Plus class="size-4" />
        </button>
        <button
          type="button"
          class="flex size-9 items-center justify-center rounded-full border border-border/80 bg-white text-neutral-900 shadow-md transition-transform hover:scale-105 active:scale-95"
          aria-label="Zoom out"
          @click="zoomOut"
        >
          <Minus class="size-4" />
        </button>
        <button
          type="button"
          class="flex size-9 items-center justify-center rounded-full border border-border/80 bg-white text-neutral-900 shadow-md transition-transform hover:scale-105 active:scale-95"
          aria-label="Fit all stops"
          @click="fitAllBounds"
        >
          <Scan class="size-4" />
        </button>
        <button
          type="button"
          class="flex size-9 items-center justify-center rounded-full border border-border/80 bg-white text-neutral-900 shadow-md transition-transform hover:scale-105 active:scale-95"
          :aria-label="isExpanded ? 'Exit fullscreen' : 'Expand map'"
          @click="toggleExpand"
        >
          <Minimize2 v-if="isExpanded" class="size-4" />
          <Maximize2 v-else class="size-4" />
        </button>
      </div>
    </div>

    <!-- Footer Disclaimer -->
    <p v-if="showFooter" class="mt-3 text-xs leading-relaxed text-muted-foreground">
      {{ $t('itineraries.mapDisclaimer') }}
    </p>
  </div>
</template>

<style>
.itinerary-leaflet-icon {
  background: transparent;
  border: none;
}

.itinerary-pin-wrap {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
}

.itinerary-pin {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  border-radius: 9999px;
  background: #14221a;
  color: #ffffff;
  font-size: 13px;
  font-weight: 800;
  border: 2.5px solid #ffffff;
  box-shadow: 0 6px 14px rgba(0, 0, 0, 0.28);
  transition: transform 0.2s ease, background-color 0.2s ease;
  cursor: pointer;
}

.itinerary-pin:hover {
  transform: scale(1.08);
}

.itinerary-pin--active {
  width: 38px;
  height: 38px;
  background: #9be02e;
  color: #101d05;
  border: 3px solid #ffffff;
  box-shadow: 0 0 0 4px rgba(155, 224, 46, 0.35), 0 8px 18px rgba(0, 0, 0, 0.25);
}

.itinerary-pin-label {
  position: absolute;
  right: 44px;
  top: 50%;
  transform: translateY(-50%);
  white-space: nowrap;
  max-width: 180px;
  overflow: hidden;
  text-overflow: ellipsis;
  background: #9be02e;
  color: #101d05;
  font-size: 11px;
  font-weight: 800;
  padding: 4px 10px;
  border-radius: 9999px;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.2);
  pointer-events: none;
}
</style>
