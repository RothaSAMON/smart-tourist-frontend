<script setup lang="ts">
import { ArrowLeft } from '@lucide/vue'

withDefaults(
  defineProps<{
    title: string
    accentWord?: string
    punctuation?: string
    subtitle?: string
    backTo?: string
    backLabel?: string
    backgroundImage?: string | null
  }>(),
  {
    accentWord: '',
    punctuation: '.',
    subtitle: '',
    backTo: '',
    backLabel: '',
    backgroundImage: null,
  },
)
</script>

<template>
  <section
    class="relative w-full overflow-hidden bg-[#062b22] text-white"
  >
    <!-- Optional Real Cover Photo Backdrop with Slow Ken Burns Motion -->
    <img
      v-if="backgroundImage"
      :src="backgroundImage"
      :alt="accentWord || title"
      class="hero-ken-burns pointer-events-none absolute inset-0 size-full object-cover select-none"
    />

    <!-- Layered Organic Forest-Green Hills SVG Backdrop with Parallax Sway -->
    <svg
      v-else
      aria-hidden="true"
      viewBox="0 0 1440 320"
      preserveAspectRatio="none"
      class="pointer-events-none absolute inset-0 size-full select-none"
    >
      <defs>
        <linearGradient id="rokmerl-hero-bg" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#052a25" />
          <stop offset="50%" stop-color="#0a3a26" />
          <stop offset="100%" stop-color="#143a25" />
        </linearGradient>

        <linearGradient id="rokmerl-hill-back" x1="0%" y1="0%" x2="100%" y2="85%">
          <stop offset="0%" stop-color="#0b4628" stop-opacity="0.95" />
          <stop offset="55%" stop-color="#155e25" stop-opacity="0.9" />
          <stop offset="100%" stop-color="#0b3822" stop-opacity="0.95" />
        </linearGradient>

        <linearGradient id="rokmerl-hill-mid" x1="10%" y1="0%" x2="90%" y2="100%">
          <stop offset="0%" stop-color="#176c21" />
          <stop offset="45%" stop-color="#2c921c" />
          <stop offset="100%" stop-color="#0c481c" />
        </linearGradient>

        <linearGradient id="rokmerl-hill-front-l" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#48b31e" />
          <stop offset="50%" stop-color="#237c19" />
          <stop offset="100%" stop-color="#0a3e16" />
        </linearGradient>

        <linearGradient id="rokmerl-hill-front-r" x1="100%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stop-color="#3da41c" />
          <stop offset="50%" stop-color="#1d741a" />
          <stop offset="100%" stop-color="#073114" />
        </linearGradient>

        <filter id="rokmerl-grain" x="0%" y="0%" width="100%" height="100%">
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.78"
            numOctaves="2"
            stitchTiles="stitch"
          />
          <feColorMatrix type="saturate" values="0" />
        </filter>
      </defs>

      <!-- Base Gradient -->
      <rect width="1440" height="320" fill="url(#rokmerl-hero-bg)" />

      <!-- Back Rolling Ridges -->
      <path
        class="hero-hill-back"
        d="M-80,190 C180,60 420,25 650,120 C880,215 1070,15 1290,55 C1370,70 1445,95 1520,120 L1520,340 L-80,340 Z"
        fill="url(#rokmerl-hill-back)"
      />

      <!-- Mid Swelling Hills -->
      <path
        class="hero-hill-mid"
        d="M-80,220 C120,105 260,75 450,180 C620,275 730,10 920,120 C1080,210 1240,145 1520,210 L1520,340 L-80,340 Z"
        fill="url(#rokmerl-hill-mid)"
        opacity="0.92"
      />

      <!-- Left Foreground Hill -->
      <path
        class="hero-hill-front-l"
        d="M-80,160 C95,65 245,85 375,215 C460,300 540,320 620,340 L-80,340 Z"
        fill="url(#rokmerl-hill-front-l)"
        opacity="0.9"
      />

      <!-- Right Foreground Hill -->
      <path
        class="hero-hill-front-r"
        d="M420,340 C580,165 760,120 965,240 C1140,340 1280,175 1520,195 L1520,340 Z"
        fill="url(#rokmerl-hill-front-r)"
        opacity="0.92"
      />

      <!-- Subtle Tactile Stipple Grain -->
      <rect
        width="1440"
        height="320"
        filter="url(#rokmerl-grain)"
        opacity="0.14"
        style="mix-blend-mode: overlay"
      />
    </svg>

    <!-- Soft Floating Atmospheric Glow Orbs -->
    <div
      aria-hidden="true"
      class="hero-orb-1 pointer-events-none absolute -top-16 left-1/4 size-64 rounded-full bg-brand-lime/15 blur-3xl"
    />
    <div
      aria-hidden="true"
      class="hero-orb-2 pointer-events-none absolute -bottom-20 right-1/4 size-72 rounded-full bg-emerald-400/15 blur-3xl"
    />

    <!-- Soft Contrast Vignette -->
    <div
      aria-hidden="true"
      class="pointer-events-none absolute inset-0"
      :class="
        backgroundImage
          ? 'bg-gradient-to-b from-[#062b22]/75 via-[#062b22]/60 to-[#062b22]/85'
          : 'bg-gradient-to-b from-black/20 via-black/15 to-black/30'
      "
    />

    <!-- Minimal Centered Content with Staggered Entrance -->
    <div
      class="relative z-10 mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8"
    >
      <div
        v-if="backTo && backLabel"
        class="hero-fade-up mb-4 flex justify-center sm:mb-0 sm:justify-start"
      >
        <NuxtLink
          :to="backTo"
          class="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-black/25 px-3 py-1 text-xs font-medium text-white/90 backdrop-blur-xs transition-colors hover:bg-black/40 hover:text-white"
        >
          <ArrowLeft class="size-3.5" />
          {{ backLabel }}
        </NuxtLink>
      </div>

      <div class="mx-auto max-w-2xl text-center">
        <h1
          class="hero-fade-up hero-delay-1 text-3xl leading-tight font-bold tracking-tight text-white drop-shadow-xs sm:text-4xl lg:text-[42px]"
        >
          <span>{{ title }}</span>
          <template v-if="accentWord">
            {{ ' ' }}<span class="hero-accent-shimmer italic text-brand-lime">{{ accentWord }}</span>
          </template>
          <span v-if="punctuation">{{ punctuation }}</span>
        </h1>

        <p
          v-if="subtitle"
          class="hero-fade-up hero-delay-2 mx-auto mt-3 max-w-xl text-sm leading-relaxed text-white/85 sm:text-base"
        >
          {{ subtitle }}
        </p>

        <div
          v-if="$slots.actions"
          class="hero-fade-up hero-delay-3 mt-5 flex flex-wrap items-center justify-center gap-2.5"
        >
          <slot name="actions" />
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
@keyframes hero-fade-up {
  0% {
    opacity: 0;
    transform: translateY(16px);
    filter: blur(4px);
  }
  100% {
    opacity: 1;
    transform: translateY(0);
    filter: blur(0);
  }
}

@keyframes hero-ken-burns {
  0% {
    transform: scale(1) translate3d(0, 0, 0);
  }
  50% {
    transform: scale(1.08) translate3d(-1.5%, -1%, 0);
  }
  100% {
    transform: scale(1) translate3d(0, 0, 0);
  }
}

@keyframes hero-hill-drift-a {
  0%, 100% {
    transform: translate3d(0, 0, 0);
  }
  50% {
    transform: translate3d(22px, 5px, 0);
  }
}

@keyframes hero-hill-drift-b {
  0%, 100% {
    transform: translate3d(0, 0, 0);
  }
  50% {
    transform: translate3d(-24px, 6px, 0);
  }
}

@keyframes hero-orb-float {
  0%, 100% {
    transform: translate3d(0, 0, 0) scale(1);
    opacity: 0.45;
  }
  50% {
    transform: translate3d(32px, -16px, 0) scale(1.15);
    opacity: 0.75;
  }
}

@keyframes hero-accent-glow {
  0%, 100% {
    text-shadow: 0 0 12px rgba(155, 224, 46, 0.25);
  }
  50% {
    text-shadow: 0 0 26px rgba(155, 224, 46, 0.55);
  }
}

.hero-fade-up {
  animation: hero-fade-up 0.65s cubic-bezier(0.22, 1, 0.36, 1) both;
}

.hero-delay-1 {
  animation-delay: 60ms;
}

.hero-delay-2 {
  animation-delay: 180ms;
}

.hero-delay-3 {
  animation-delay: 280ms;
}

.hero-ken-burns {
  animation: hero-ken-burns 22s ease-in-out infinite;
  will-change: transform;
}

.hero-hill-back {
  animation: hero-hill-drift-a 18s ease-in-out infinite;
  will-change: transform;
}

.hero-hill-mid {
  animation: hero-hill-drift-b 14s ease-in-out infinite;
  will-change: transform;
}

.hero-hill-front-l {
  animation: hero-hill-drift-a 12s ease-in-out infinite;
  will-change: transform;
}

.hero-hill-front-r {
  animation: hero-hill-drift-b 16s ease-in-out infinite;
  will-change: transform;
}

.hero-orb-1 {
  animation: hero-orb-float 11s ease-in-out infinite;
}

.hero-orb-2 {
  animation: hero-orb-float 14s ease-in-out infinite reverse;
}

.hero-accent-shimmer {
  display: inline-block;
  animation: hero-accent-glow 4s ease-in-out infinite;
}

@media (prefers-reduced-motion: reduce) {
  .hero-fade-up,
  .hero-ken-burns,
  .hero-hill-back,
  .hero-hill-mid,
  .hero-hill-front-l,
  .hero-hill-front-r,
  .hero-orb-1,
  .hero-orb-2,
  .hero-accent-shimmer {
    animation: none;
  }
}
</style>
