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

    <main class="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <!-- Clean Header Banner -->
      <div
        class="flex flex-col justify-between gap-4 rounded-3xl bg-surface-sky p-6 sm:p-8 lg:flex-row lg:items-center"
      >
        <div>
          <UiBadge variant="brand" class="mb-2.5 font-semibold">
            <MapPin class="size-3.5" />
            25 Provinces · Cambodia
          </UiBadge>
          <h1 class="text-2xl font-bold tracking-tight sm:text-4xl">
            Explore Cambodia by Province
          </h1>
          <p class="mt-2 max-w-2xl text-sm text-muted-foreground sm:text-base">
            Select any province below to discover upcoming festivals, cultural celebrations, and local events happening there.
          </p>
        </div>

        <div class="flex shrink-0 items-center gap-2.5">
          <NuxtLink to="/explore">
            <UiButton variant="outline" size="sm" class="font-semibold">
              <Compass class="size-4" />
              Explore Attractions
            </UiButton>
          </NuxtLink>
        </div>
      </div>

      <!-- No View Provinces Permission -->
      <div
        v-if="!canViewProvinces"
        class="mt-8 flex flex-col items-center justify-center rounded-2xl border border-border bg-muted/30 px-6 py-16 text-center"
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
        <div class="mt-6 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div class="relative w-full sm:max-w-sm">
            <Search class="pointer-events-none absolute top-3 left-3.5 size-4 text-muted-foreground" />
            <UiInput
              v-model="searchQuery"
              placeholder="Search province (e.g. Siem Reap, Kampot)..."
              class="pl-10"
            />
          </div>

          <p class="text-sm text-muted-foreground">
            Showing
            <span class="font-semibold text-foreground">{{ filteredProvinces.length }}</span>
            of {{ apiProvinces.length }} provinces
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
            Try Again
          </UiButton>
        </div>

        <!-- Loading Skeleton -->
        <div
          v-else-if="isLoadingProvinces && apiProvinces.length === 0"
          class="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
        >
          <div
            v-for="n in 12"
            :key="n"
            class="h-36 animate-pulse rounded-2xl bg-muted"
          />
        </div>

        <!-- All Provinces Grid -->
        <div
          v-else-if="filteredProvinces.length > 0"
          class="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
        >
          <component
            :is="canPreviewProvinces ? NuxtLink : 'div'"
            v-for="province in filteredProvinces"
            :key="province.id"
            :to="canPreviewProvinces ? `/provinces/${province.id}` : undefined"
            class="group block"
          >
            <UiCard
              class="h-full justify-between transition-all duration-200"
              :class="
                canPreviewProvinces
                  ? 'cursor-pointer hover:-translate-y-0.5 hover:border-brand-lime hover:shadow-md'
                  : 'opacity-85'
              "
            >
              <UiCardHeader class="pb-2">
                <div class="flex items-start justify-between gap-2">
                  <span
                    class="flex size-10 shrink-0 items-center justify-center rounded-xl bg-surface-sky text-foreground transition-colors group-hover:bg-brand-lime group-hover:text-brand-lime-foreground"
                  >
                    <MapPin class="size-5" />
                  </span>
                  <UiBadge
                    v-if="province.code"
                    variant="secondary"
                    class="text-[11px] uppercase"
                  >
                    {{ province.code }}
                  </UiBadge>
                </div>

                <UiCardTitle class="mt-3 text-lg leading-snug">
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
                    province.attractions_count != null
                      ? `${province.attractions_count} attractions`
                      : 'View local events'
                  }}
                </span>
                <span
                  v-if="canPreviewProvinces"
                  class="inline-flex items-center gap-1 font-semibold text-foreground transition-transform group-hover:translate-x-0.5"
                >
                  Events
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
            Clear Search
          </UiButton>
        </div>
      </template>
    </main>

    <LayoutAppFooter />
  </div>
</template>
