<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import {
  AlertCircle,
  ArrowRight,
  Compass,
  Lock,
  MapPin,
  RefreshCw,
  Search,
} from '@lucide/vue'
import { NuxtLink } from '#components'

useHead({
  title: 'Provinces of Cambodia — RokMerl',
})

const {
  provinces: apiProvinces,
  isLoadingProvinces,
  fetchProvinces,
} = useProvincesApi()
const { canViewProvinces, canPreviewProvinces } = usePermissions()

const searchQuery = ref('')
const errorMessage = ref('')

const filteredProvinces = computed(() => {
  const q = searchQuery.value.trim().toLowerCase()
  if (!q) return apiProvinces.value
  return apiProvinces.value.filter(
    (p) =>
      p.name.toLowerCase().includes(q) ||
      (p.code ?? '').toLowerCase().includes(q) ||
      (p.description ?? '').toLowerCase().includes(q),
  )
})

async function loadProvinces(force = false) {
  if (!canViewProvinces.value) return
  errorMessage.value = ''
  try {
    await fetchProvinces(force)
  } catch (err) {
    const fetchErr = err as { data?: { message?: string }; message?: string }
    errorMessage.value =
      fetchErr?.data?.message ||
      fetchErr?.message ||
      'Unable to load provinces from the server.'
  }
}

onMounted(() => {
  loadProvinces()
})
</script>

<template>
  <div class="min-h-screen bg-background text-foreground">
    <LayoutAppNavbar variant="solid" />

    <CommonPageHeroBanner
      :title="$t('provinces.heroTitle')"
      :accent-word="$t('provinces.heroAccent')"
      :subtitle="$t('provinces.heroSubtitle')"
    />

    <main class="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <!-- No View Provinces Permission -->
      <div
        v-if="!canViewProvinces"
        class="flex flex-col items-center justify-center rounded-2xl border border-border bg-muted/30 px-6 py-16 text-center"
      >
        <Lock class="size-8 text-muted-foreground" />
        <p class="mt-3 text-base font-semibold text-foreground">
          You don't have permission to view provinces
        </p>
        <p class="mt-1 max-w-sm text-sm text-muted-foreground">
          Your account role does not currently have the
          <code class="rounded bg-muted px-1.5 py-0.5 text-xs">view provinces</code>
          permission.
        </p>
      </div>

      <template v-else>
        <!-- Simple Search & Count Bar -->
        <div class="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div class="relative w-full sm:max-w-sm">
            <Search class="pointer-events-none absolute top-3 left-3.5 size-4 text-muted-foreground" />
            <UiInput
              v-model="searchQuery"
              :placeholder="$t('provinces.searchPlaceholder')"
              class="pl-10"
            />
          </div>

          <p class="text-sm text-muted-foreground">
            {{ $t('provinces.showing') }}
            <span class="font-semibold text-foreground">{{ filteredProvinces.length }}</span>
            {{ $t('provinces.of') }} {{ apiProvinces.length }} {{ $t('provinces.provinces') }}
          </p>
        </div>

        <!-- Error State -->
        <div
          v-if="errorMessage"
          class="mt-6 flex flex-col items-center justify-center rounded-2xl border border-destructive/30 bg-destructive/10 px-6 py-12 text-center"
        >
          <AlertCircle class="size-8 text-destructive" />
          <p class="mt-3 text-sm font-semibold text-destructive">
            {{ errorMessage }}
          </p>
          <UiButton
            variant="brand"
            size="sm"
            class="mt-4"
            @click="loadProvinces(true)"
          >
            <RefreshCw class="size-3.5" />
            {{ $t('common.tryAgain') }}
          </UiButton>
        </div>

        <!-- Loading Skeleton -->
        <div
          v-else-if="isLoadingProvinces && apiProvinces.length === 0"
          class="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
        >
          <UiCard
            v-for="n in 8"
            :key="n"
            class="overflow-hidden pt-0"
          >
            <UiSkeleton class="h-36 w-full rounded-none" />
            <UiCardHeader class="space-y-2 pb-2">
              <UiSkeleton class="h-5 w-2/3 rounded-lg" />
              <UiSkeleton class="h-3.5 w-full rounded-md" />
              <UiSkeleton class="h-3.5 w-4/5 rounded-md" />
            </UiCardHeader>
            <UiCardFooter class="justify-between border-t border-border/60 pt-3">
              <UiSkeleton class="h-3.5 w-16 rounded-md" />
              <UiSkeleton class="h-3.5 w-14 rounded-md" />
            </UiCardFooter>
          </UiCard>
        </div>

        <!-- All Provinces Grid -->
        <div
          v-else-if="filteredProvinces.length > 0"
          class="animate-stagger mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
        >
          <component
            :is="canPreviewProvinces ? NuxtLink : 'div'"
            v-for="province in filteredProvinces"
            :key="province.id"
            :to="canPreviewProvinces ? `/provinces/${province.id}` : undefined"
            class="group block"
          >
            <UiCard
              class="h-full justify-between overflow-hidden pt-0 transition-all duration-200"
              :class="
                canPreviewProvinces
                  ? 'cursor-pointer hover:-translate-y-0.5 hover:border-brand-lime hover:shadow-md'
                  : 'opacity-85'
              "
            >
              <!-- Province Cover Photo (image_url) -->
              <div class="relative h-36 w-full overflow-hidden bg-surface-sky">
                <img
                  v-if="province.image_url"
                  :src="province.image_url"
                  :alt="province.name"
                  loading="lazy"
                  class="size-full object-cover transition-transform duration-300 group-hover:scale-105"
                />
                <div
                  v-else
                  class="flex size-full items-center justify-center bg-gradient-to-br from-[#0a3a26] via-[#155e25] to-[#2c921c] text-white/90"
                >
                  <MapPin class="size-7" />
                </div>

                <UiBadge
                  v-if="province.code"
                  variant="secondary"
                  class="absolute top-2.5 right-2.5 bg-black/55 text-[11px] text-white uppercase backdrop-blur-xs"
                >
                  {{ province.code }}
                </UiBadge>
              </div>

              <UiCardHeader class="pb-2">
                <UiCardTitle class="text-lg leading-snug">
                  {{ province.name }}
                </UiCardTitle>

                <UiCardDescription
                  v-if="province.description"
                  class="line-clamp-2 text-xs leading-relaxed"
                >
                  {{ province.description }}
                </UiCardDescription>
              </UiCardHeader>

              <UiCardFooter class="justify-between border-t border-border/60 pt-3 text-xs">
                <span class="text-muted-foreground">
                  {{
                    province.events_count != null
                      ? `${province.events_count} ${province.events_count === 1 ? $t('provinces.eventSingular') : $t('provinces.eventPlural')}`
                      : `0 ${$t('provinces.eventPlural')}`
                  }}
                </span>
                <span
                  v-if="canPreviewProvinces"
                  class="inline-flex items-center gap-1 font-semibold text-foreground transition-transform group-hover:translate-x-0.5"
                >
                  {{ $t('provinces.events') }}
                  <ArrowRight class="size-3.5" />
                </span>
              </UiCardFooter>
            </UiCard>
          </component>
        </div>

        <!-- Empty Search State -->
        <div
          v-else
          class="mt-8 flex flex-col items-center justify-center rounded-2xl border border-dashed border-border py-16 text-center"
        >
          <MapPin class="size-8 text-muted-foreground/70" />
          <p class="mt-3 text-base font-semibold">
            No province matches "{{ searchQuery }}"
          </p>
          <UiButton
            variant="outline"
            size="sm"
            class="mt-4"
            @click="searchQuery = ''"
          >
            {{ $t('common.reset') }}
          </UiButton>
        </div>
      </template>
    </main>

    <LayoutAppFooter />
  </div>
</template>
