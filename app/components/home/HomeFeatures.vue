<script setup lang="ts">
import {
  ArrowUpRight,
  Building2,
  Compass,
  Landmark,
  MapPin,
  Mountain,
  Sparkles,
  Trees,
  Utensils,
  Waves,
} from '@lucide/vue'

const moodChips = [
  { label: 'Temples', query: 'Temples', icon: Landmark },
  { label: 'Beaches', query: 'Beach', icon: Waves },
  { label: 'Mountains', query: 'Mountain', icon: Mountain },
  { label: 'Nature', query: 'Nature', icon: Trees },
  { label: 'Culture', query: 'Culture', icon: Sparkles },
  { label: 'Food', query: 'Food', icon: Utensils },
  { label: 'City', query: 'City', icon: Building2 },
  { label: 'Adventure', query: 'Adventure', icon: Compass },
]

const POLAROID_IMAGE = '/images/hero-cambodia-forest.jpg'
</script>

<template>
  <section id="unique" class="py-12 sm:py-16">
    <!-- Top Editorial Header -->
    <div class="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
      <div>
        <div class="inline-flex items-center gap-2 text-[11px] font-bold tracking-[0.18em] text-muted-foreground uppercase">
          <span class="size-2 rounded-full bg-brand-lime" />
          <span>Plan By Style</span>
        </div>

        <h2 class="mt-2.5 text-3xl leading-[0.98] font-black tracking-tight text-foreground uppercase sm:text-4xl lg:text-5xl">
          PLAN BY PEOPLE
          <br />
          AND MOOD.
        </h2>
      </div>

      <NuxtLink
        to="/explore"
        class="inline-flex shrink-0 items-center gap-2.5 rounded-full border border-border bg-card py-1.5 pr-1.5 pl-4 text-xs font-semibold text-foreground shadow-2xs transition-all hover:border-foreground/30 hover:shadow-xs sm:text-sm"
      >
        <span>Find more ideas</span>
        <span class="flex size-7 items-center justify-center rounded-full bg-foreground text-background">
          <ArrowUpRight class="size-3.5" />
        </span>
      </NuxtLink>
    </div>

    <!-- 3-Column Editorial Showcase -->
    <div class="mt-8 grid grid-cols-1 items-stretch gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.28fr)_minmax(0,0.82fr)]">
      <!-- 1. Left Vibrant Lime Community Card -->
      <NuxtLink
        to="/community"
        class="group relative flex min-h-[340px] flex-col justify-between overflow-hidden rounded-3xl bg-brand-lime p-6 text-brand-lime-foreground shadow-xs transition-transform duration-300 hover:-translate-y-0.5 sm:p-7"
      >
        <!-- Decorative Background Rings -->
        <span
          class="pointer-events-none absolute -top-12 -right-12 size-44 rounded-full border-[18px] border-black/[0.06]"
          aria-hidden="true"
        />
        <span
          class="pointer-events-none absolute -bottom-16 -left-12 size-44 rounded-full bg-white/25"
          aria-hidden="true"
        />

        <div class="relative z-10">
          <span class="inline-flex items-center gap-1.5 rounded-full bg-[#18251d] px-3 py-1 text-[10px] font-bold tracking-[0.14em] text-brand-lime uppercase">
            <Sparkles class="size-3" />
            Community Picks
          </span>

          <h3 class="mt-5 text-3xl leading-[0.98] font-black tracking-tight uppercase sm:text-4xl">
            GO WHERE
            <br />
            THE
            <br />
            COMMUNITY
            <br />
            WENT.
          </h3>

          <p class="mt-4 max-w-xs text-xs leading-relaxed text-brand-lime-foreground/80 sm:text-sm">
            No guesswork, no filler. Real Cambodian places, smart AI itineraries, and moments travelers saved and shared most.
          </p>
        </div>

        <div class="relative z-10 mt-6 flex items-end justify-between gap-3">
          <div>
            <p class="text-3xl leading-none font-black tracking-tight">25</p>
            <p class="mt-1 text-[10px] font-bold tracking-[0.16em] text-brand-lime-foreground/75 uppercase">
              Provinces &amp; Routes
            </p>
          </div>

          <span class="flex size-10 items-center justify-center rounded-full bg-[#18251d] text-brand-lime shadow-sm transition-transform duration-200 group-hover:scale-110">
            <ArrowUpRight class="size-4" />
          </span>
        </div>
      </NuxtLink>

      <!-- 2. Middle Neutral Card: Choose a Mood -->
      <div class="flex flex-col justify-center rounded-3xl border border-border/80 bg-card/85 p-6 shadow-2xs sm:p-8">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <span class="text-[11px] font-bold tracking-[0.16em] text-foreground uppercase">
            Choose a Mood
          </span>
          <span class="text-xs font-medium text-muted-foreground">
            រីករាយក្នុងការធ្វើដំណើរកម្សាន្ត
          </span>
        </div>

        <p class="mt-3 max-w-md text-xs leading-relaxed text-muted-foreground sm:text-sm">
          Eight ways into Cambodia. Every mood opens curated attractions, local stays, and trips already filed under it.
        </p>

        <div class="mt-6 flex flex-wrap gap-2.5">
          <NuxtLink
            v-for="mood in moodChips"
            :key="mood.label"
            :to="{ path: '/explore', query: { q: mood.query } }"
            class="inline-flex items-center gap-2 rounded-full border border-border/90 bg-background px-4 py-2 text-xs font-semibold text-foreground shadow-2xs transition-all hover:-translate-y-0.5 hover:border-brand-lime hover:bg-brand-lime/15 sm:text-sm"
          >
            <component
              :is="mood.icon"
              class="size-3.5 text-emerald-700 dark:text-brand-lime"
            />
            <span>{{ mood.label }}</span>
          </NuxtLink>
        </div>
      </div>

      <!-- 3. Right Tilted Polaroid Card with Pastel Washi Tape -->
      <div class="flex items-center justify-center py-3 lg:py-0">
        <NuxtLink
          to="/explore"
          class="group relative block w-full max-w-[280px] rotate-[2deg] rounded-xl bg-white p-3 pb-5 text-neutral-900 shadow-lg ring-1 ring-black/8 transition-transform duration-300 hover:rotate-0 dark:bg-[#f4f7f4]"
        >
          <!-- Pastel Washi Tape -->
          <span
            class="pointer-events-none absolute -top-3 left-1/2 h-6 w-16 -translate-x-1/2 -rotate-2 rounded-xs bg-violet-300/80 shadow-2xs backdrop-blur-xs"
            aria-hidden="true"
          />

          <div class="relative aspect-[4/4.3] w-full overflow-hidden rounded-lg bg-neutral-200">
            <img
              :src="POLAROID_IMAGE"
              alt="Cambodia emerald mountains and countryside"
              loading="lazy"
              class="size-full object-cover transition-transform duration-500 group-hover:scale-105"
            />
            <span class="absolute top-2.5 left-2.5 flex size-8 items-center justify-center rounded-full bg-brand-lime text-brand-lime-foreground shadow-sm">
              <MapPin class="size-4" />
            </span>
          </div>

          <div class="mt-3.5 px-1">
            <p class="text-sm font-bold tracking-tight text-neutral-900">
              Take the long way.
            </p>
            <p class="mt-0.5 text-xs text-neutral-500">
              Cambodia, beyond the temples.
            </p>
          </div>
        </NuxtLink>
      </div>
    </div>
  </section>
</template>
