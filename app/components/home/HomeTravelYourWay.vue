<script setup lang="ts">
import {
  ArrowDown,
  ArrowUpRight,
  Compass,
  Share2,
  SlidersHorizontal,
} from '@lucide/vue'

const steps = [
  {
    number: '01',
    title: 'Explore',
    description:
      'Start with a province or a travel vibe. Browse live attractions, local businesses, and cultural events across Cambodia.',
    icon: Compass,
    to: '/explore',
  },
  {
    number: '02',
    title: 'Customize',
    description:
      'Generate a smart itinerary with AI Planner, then tailor the days, stops, pace, and budget until it fits your trip.',
    icon: SlidersHorizontal,
    to: '/planner',
  },
  {
    number: '03',
    title: 'Share',
    description:
      'Publish your travel moments with photos and tips in the Community so the next traveler starts ahead.',
    icon: Share2,
    to: '/community',
  },
]
</script>

<template>
  <section
    id="travel-your-way"
    class="relative overflow-hidden bg-[#1a271f] py-16 text-white sm:py-24"
  >
    <!-- Ambient Forest Green Radial Glows -->
    <div
      class="pointer-events-none absolute -top-24 right-0 h-[440px] w-[520px] rounded-full bg-[#36533e]/45 blur-3xl"
      aria-hidden="true"
    />
    <div
      class="pointer-events-none absolute -bottom-24 -left-16 h-[360px] w-[420px] rounded-full bg-[#25362b]/80 blur-3xl"
      aria-hidden="true"
    />

    <!-- Subtle Angkor-inspired Architectural Silhouette (Bottom Right) -->
    <svg
      class="pointer-events-none absolute right-6 bottom-0 h-44 w-72 text-[#9be02e]/[0.07] sm:right-12 sm:h-56 sm:w-96"
      viewBox="0 0 360 200"
      fill="currentColor"
      aria-hidden="true"
    >
      <path
        d="M40 200V128l18-24 18 24v72H40zm56 0V92l24-36 24 36v108H96zm68 0V46l26-42 26 42v154h-52zm72 0V92l24-36 24 36v108h-48zm62 0v-68l16-22 16 22v68h-32z"
      />
    </svg>

    <div class="relative z-10 mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
      <!-- Top Header Row -->
      <div class="flex flex-col justify-between gap-6 md:flex-row md:items-end">
        <div class="max-w-2xl">
          <div class="inline-flex items-center gap-2 text-[11px] font-bold tracking-[0.2em] text-brand-lime uppercase">
            <span class="size-1.5 rounded-full bg-brand-lime" />
            <span>Plan, Customize, Share</span>
          </div>

          <h2 class="mt-4 text-4xl leading-[1.02] font-black tracking-tight uppercase sm:text-5xl lg:text-6xl">
            <span class="text-white">TRAVEL YOUR </span>
            <span class="travel-outline-text">WAY.</span>
          </h2>

          <p class="mt-4 max-w-lg text-sm leading-relaxed text-white/70 sm:text-base">
            A route is a starting point, not a rule book. Discover real places across Cambodia, shape them around your days, and share your story for the next traveler.
          </p>
        </div>

        <NuxtLink
          to="/planner"
          class="inline-flex w-fit items-center gap-2.5 rounded-full bg-brand-lime py-1.5 pr-2 pl-5 text-sm font-bold text-brand-lime-foreground shadow-lg shadow-black/25 transition-all hover:-translate-y-0.5 hover:bg-brand-lime-hover"
        >
          <span>How it works</span>
          <span class="flex size-8 items-center justify-center rounded-full bg-[#1a271f] text-brand-lime">
            <ArrowDown class="size-4" />
          </span>
        </NuxtLink>
      </div>

      <!-- 3-Step Cards with Dotted Connectors -->
      <div class="relative mt-12 grid grid-cols-1 gap-5 md:mt-14 md:grid-cols-3 md:gap-8">
        <div
          v-for="(step, idx) in steps"
          :key="step.number"
          class="relative flex"
        >
          <NuxtLink
            :to="step.to"
            class="group relative flex w-full flex-col justify-between rounded-3xl border border-white/10 bg-[#25362b]/75 p-7 backdrop-blur-sm transition-all duration-200 hover:-translate-y-1 hover:border-brand-lime/50 hover:bg-[#2a3e31]/90"
          >
            <div class="flex items-center justify-between">
              <span class="flex size-12 items-center justify-center rounded-full bg-brand-lime text-brand-lime-foreground shadow-sm transition-transform duration-200 group-hover:scale-105">
                <component :is="step.icon" class="size-5" />
              </span>
              <span class="font-mono text-xs font-bold tracking-widest text-brand-lime/80">
                {{ step.number }}
              </span>
            </div>

            <div class="mt-8">
              <h3 class="text-xl font-bold tracking-tight text-white">
                {{ step.title }}
              </h3>
              <p class="mt-2.5 text-sm leading-relaxed text-white/65">
                {{ step.description }}
              </p>
            </div>
          </NuxtLink>

          <!-- Dotted Curved Connector Arrow (Desktop between cards) -->
          <svg
            v-if="idx < steps.length - 1"
            class="pointer-events-none absolute top-1/2 -right-7 z-20 hidden h-8 w-8 -translate-y-1/2 text-brand-lime/65 md:block"
            viewBox="0 0 40 32"
            fill="none"
            aria-hidden="true"
          >
            <path
              d="M2 20 C 12 10, 24 22, 34 14"
              stroke="currentColor"
              stroke-width="1.6"
              stroke-dasharray="2.5 3.5"
              stroke-linecap="round"
            />
            <path
              d="M29 11 L35 14 L31 19"
              stroke="currentColor"
              stroke-width="1.6"
              stroke-linecap="round"
              stroke-linejoin="round"
            />
          </svg>
        </div>
      </div>

      <!-- Subtle Bottom Strip -->
      <div class="mt-12 flex flex-col items-start justify-between gap-4 border-t border-white/10 pt-6 text-xs text-white/55 sm:flex-row sm:items-center">
        <p class="max-w-md">
          Every itinerary, business listing, and community moment on RokMerl is powered by live Cambodia tourism data.
        </p>

        <NuxtLink
          to="/planner"
          class="inline-flex items-center gap-1 font-semibold text-brand-lime transition-colors hover:text-brand-lime-hover"
        >
          <span>Start from an AI trip plan</span>
          <ArrowUpRight class="size-3.5" />
        </NuxtLink>
      </div>
    </div>
  </section>
</template>

<style scoped>
.travel-outline-text {
  color: transparent;
  -webkit-text-stroke: 1.5px rgba(255, 255, 255, 0.88);
}
</style>
