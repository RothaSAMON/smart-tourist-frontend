<script setup lang="ts">
import { computed } from 'vue'
import { ArrowUpRight, MapPin, Navigation, Star } from '@lucide/vue'
import type { RouteMapStop } from '@/components/itinerary/ItineraryRouteMap.vue'
import type { DestinationAttraction } from '@/types/tourism'

const props = defineProps<{
  attractions: DestinationAttraction[]
  selectedId?: string
}>()

const emit = defineEmits<{
  select: [id: string]
}>()

const activeAttraction = computed(() => {
  if (props.selectedId) {
    const found = props.attractions.find((a) => a.id === props.selectedId)
    if (found) return found
  }
  return props.attractions[0]
})

const mapStops = computed<RouteMapStop[]>(() =>
  props.attractions.map((item, idx) => ({
    id: Number(item.id) || idx + 1,
    orderNumber: idx + 1,
    name: item.name,
    subtitle: item.province,
    lat: Number.isFinite(item.coordinates?.lat) ? item.coordinates.lat : null,
    lng: Number.isFinite(item.coordinates?.lng) ? item.coordinates.lng : null,
  })),
)

const selectedNumericId = computed<number | null>(() => {
  if (!activeAttraction.value) return null
  const idx = props.attractions.findIndex((a) => a.id === activeAttraction.value?.id)
  if (idx === -1) return null
  return Number(activeAttraction.value.id) || idx + 1
})

function handleSelectPin(stopId: number) {
  const match = props.attractions.find(
    (a, idx) => (Number(a.id) || idx + 1) === stopId,
  )
  if (match) {
    emit('select', match.id)
  }
}

const googleMapsUrl = computed(() => {
  const item = activeAttraction.value
  if (!item) return 'https://www.google.com/maps/search/?api=1&query=Cambodia'
  return `https://www.google.com/maps/search/?api=1&query=${item.coordinates.lat},${item.coordinates.lng}`
})
</script>

<template>
  <div class="flex flex-col overflow-hidden rounded-3xl border border-border bg-card shadow-2xs">
    <!-- Map Header -->
    <div class="flex flex-wrap items-center justify-between gap-2 border-b border-border/70 px-4 py-3.5">
      <div class="flex items-center gap-2">
        <span class="flex size-7 items-center justify-center rounded-xl bg-brand-lime text-brand-lime-foreground">
          <MapPin class="size-4" />
        </span>
        <div>
          <p class="text-xs font-bold tracking-tight text-foreground">
            Interactive Cambodia Map
          </p>
          <p class="text-[11px] text-muted-foreground">
            {{ attractions.length }} {{ attractions.length === 1 ? 'destination' : 'destinations' }} plotted
          </p>
        </div>
      </div>

      <a
        v-if="activeAttraction"
        :href="googleMapsUrl"
        target="_blank"
        rel="noopener noreferrer"
        class="inline-flex items-center gap-1 rounded-full border border-border bg-background px-3 py-1 text-[11px] font-semibold text-foreground transition-colors hover:border-brand-lime hover:bg-brand-lime/10"
      >
        <Navigation class="size-3 text-brand-forest dark:text-brand-lime" />
        <span>Directions</span>
        <ArrowUpRight class="size-3" />
      </a>
    </div>

    <!-- Interactive Leaflet Map -->
    <div class="p-3">
      <ItineraryRouteMap
        :stops="mapStops"
        :selected-stop-id="selectedNumericId"
        height-class="h-[340px] sm:h-[400px]"
        :show-header="false"
        :show-route-line="false"
        :show-footer="false"
        class="!border-0 !bg-transparent !p-0 !shadow-none"
        @select-stop="handleSelectPin"
      />
    </div>

    <!-- Quick Pin Switcher -->
    <div v-if="attractions.length > 1" class="border-t border-border/70 bg-muted/20 px-4 py-3">
      <p class="mb-2 text-[10px] font-bold tracking-wider text-muted-foreground uppercase">
        Select a destination pin ({{ attractions.length }})
      </p>
      <div class="flex flex-wrap gap-1.5">
        <button
          v-for="(item, idx) in attractions"
          :key="item.id"
          type="button"
          class="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold transition-all"
          :class="
            activeAttraction?.id === item.id
              ? 'border-transparent bg-brand-lime text-brand-lime-foreground shadow-2xs'
              : 'border-border bg-card text-card-foreground hover:border-brand-lime/60'
          "
          @click="emit('select', item.id)"
        >
          <span
            class="flex size-4 items-center justify-center rounded-full text-[9px] font-extrabold"
            :class="
              activeAttraction?.id === item.id
                ? 'bg-black/15 text-brand-lime-foreground'
                : 'bg-muted text-muted-foreground'
            "
          >
            {{ idx + 1 }}
          </span>
          <span class="max-w-[130px] truncate">{{ item.name }}</span>
        </button>
      </div>
    </div>

    <!-- Selected Attraction Preview Footer -->
    <div
      v-if="activeAttraction"
      class="flex items-center justify-between gap-3 border-t border-border/70 bg-card px-4 py-3.5"
    >
      <div class="min-w-0">
        <p class="truncate text-sm font-bold text-foreground">
          {{ activeAttraction.name }}
        </p>
        <p class="mt-0.5 text-xs text-muted-foreground">
          {{ activeAttraction.province }} · {{ activeAttraction.entryFee }} ·
          <span class="inline-flex items-center gap-0.5 font-semibold text-foreground">
            <Star class="size-3 fill-amber-400 text-amber-400" />
            {{ activeAttraction.rating.toFixed(1) }}
          </span>
        </p>
      </div>
      <NuxtLink :to="`/attractions/${activeAttraction.id}`" class="shrink-0">
        <UiButton variant="brand" size="sm" class="gap-1 font-semibold">
          <span>View Details</span>
          <ArrowUpRight class="size-3.5" />
        </UiButton>
      </NuxtLink>
    </div>
  </div>
</template>
