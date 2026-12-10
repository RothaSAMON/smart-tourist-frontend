<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { AlertCircle, ChevronLeft, ChevronRight, RefreshCw, Star } from '@lucide/vue'
import {
  getTestimonialInitials,
  getTestimonialPhoto,
} from '@/composables/useTestimonialsApi'
import type { ApiTestimonial } from '@/types/testimonial-api'

const props = withDefaults(
  defineProps<{
    testimonials?: ApiTestimonial[]
    isLoading?: boolean
    errorMessage?: string
  }>(),
  {
    testimonials: () => [],
    isLoading: false,
    errorMessage: '',
  },
)

const emit = defineEmits<{
  retry: []
}>()

const activeIndex = ref(0)

watch(
  () => props.testimonials.length,
  (len) => {
    if (len === 0) {
      activeIndex.value = 0
    } else if (activeIndex.value >= len) {
      activeIndex.value = 0
    }
  },
  { immediate: true },
)

const activeTestimonial = computed<ApiTestimonial | null>(() => {
  if (props.testimonials.length === 0) return null
  return props.testimonials[activeIndex.value] ?? props.testimonials[0] ?? null
})

const activeRating = computed(() => {
  const raw = Number(activeTestimonial.value?.rating ?? 5)
  if (!Number.isFinite(raw)) return 5
  return Math.min(5, Math.max(1, Math.round(raw)))
})

function prev() {
  if (props.testimonials.length <= 1) return
  activeIndex.value =
    (activeIndex.value - 1 + props.testimonials.length) %
    props.testimonials.length
}

function next() {
  if (props.testimonials.length <= 1) return
  activeIndex.value = (activeIndex.value + 1) % props.testimonials.length
}
</script>

<template>
  <section
    v-if="isLoading || errorMessage || testimonials.length > 0"
    id="testimonials"
    class="py-6 sm:py-10"
  >
    <div
      class="relative overflow-hidden rounded-3xl bg-brand-lime px-6 py-14 text-brand-lime-foreground sm:px-12 sm:py-20"
    >
      <!-- Subtle Decorative Line Art -->
      <svg
        class="pointer-events-none absolute -top-10 -left-16 h-64 w-64 text-black/10"
        viewBox="0 0 200 200"
        fill="none"
        aria-hidden="true"
      >
        <path
          d="M10 190 C 40 120, 90 90, 180 10"
          stroke="currentColor"
          stroke-width="1.2"
        />
      </svg>
      <svg
        class="pointer-events-none absolute -right-12 -bottom-12 h-64 w-64 text-black/10"
        viewBox="0 0 200 200"
        fill="none"
        aria-hidden="true"
      >
        <path
          d="M20 180 C 90 150, 140 90, 190 20"
          stroke="currentColor"
          stroke-width="1.2"
        />
      </svg>

      <div class="relative z-10 mx-auto max-w-3xl text-center">
        <h2 class="text-3xl font-bold tracking-tight sm:text-4xl">
          What Our Customers Say
        </h2>
        <p class="mt-2.5 text-sm text-brand-lime-foreground/75 sm:text-base">
          See why our travelers choose RokMerl for unforgettable travel experiences.
        </p>

        <!-- Loading Skeleton -->
        <div v-if="isLoading" class="mx-auto mt-10 max-w-2xl space-y-6">
          <div class="space-y-2.5">
            <div class="mx-auto h-5 w-11/12 animate-pulse rounded-lg bg-black/10" />
            <div class="mx-auto h-5 w-4/5 animate-pulse rounded-lg bg-black/10" />
          </div>
          <div class="flex items-center justify-center gap-3 pt-2">
            <div class="size-9 animate-pulse rounded-full bg-black/10" />
            <div class="size-12 animate-pulse rounded-full bg-black/15" />
            <div class="size-9 animate-pulse rounded-full bg-black/10" />
          </div>
          <div class="space-y-1.5">
            <div class="mx-auto h-4 w-32 animate-pulse rounded-md bg-black/10" />
            <div class="mx-auto h-3 w-40 animate-pulse rounded-md bg-black/10" />
          </div>
        </div>

        <!-- Error State -->
        <div
          v-else-if="errorMessage && testimonials.length === 0"
          class="mx-auto mt-8 flex max-w-md flex-col items-center rounded-2xl bg-black/5 px-6 py-6"
        >
          <AlertCircle class="size-6 text-brand-lime-foreground/80" />
          <p class="mt-2 text-xs font-medium text-brand-lime-foreground/85">
            {{ errorMessage }}
          </p>
          <UiButton
            variant="outline"
            size="sm"
            class="mt-3 border-brand-lime-foreground/30 bg-white/80 text-brand-lime-foreground hover:bg-white"
            @click="emit('retry')"
          >
            <RefreshCw class="size-3.5" />
            {{ $t('common.retry') }}
          </UiButton>
        </div>

        <!-- Live Testimonials Carousel -->
        <template v-else-if="activeTestimonial">
          <blockquote
            :key="activeTestimonial.id"
            class="animate-reveal mx-auto mt-8 max-w-2xl text-lg leading-relaxed font-semibold tracking-tight sm:mt-10 sm:text-2xl"
          >
            “{{ activeTestimonial.description }}”
          </blockquote>

          <!-- Avatar Switcher Carousel -->
          <div class="mt-9 flex items-center justify-center gap-3 sm:gap-5">
            <button
              v-if="testimonials.length > 1"
              type="button"
              class="flex size-9 shrink-0 items-center justify-center rounded-full border border-brand-lime-foreground/25 text-brand-lime-foreground transition-colors hover:bg-black/10"
              aria-label="Previous testimonial"
              @click="prev"
            >
              <ChevronLeft class="size-4" />
            </button>

            <div class="flex flex-wrap items-center justify-center gap-2.5 sm:gap-3.5">
              <button
                v-for="(item, index) in testimonials"
                :key="item.id"
                type="button"
                :aria-label="`Read review by ${item.name}`"
                :aria-pressed="index === activeIndex"
                class="rounded-full transition-all duration-200"
                :class="
                  index === activeIndex
                    ? 'scale-115 ring-3 ring-white shadow-md'
                    : 'opacity-70 hover:opacity-100'
                "
                @click="activeIndex = index"
              >
                <UiAvatar
                  :class="index === activeIndex ? 'size-12 sm:size-14' : 'size-9 sm:size-10'"
                >
                  <UiAvatarImage
                    v-if="getTestimonialPhoto(item)"
                    :src="getTestimonialPhoto(item)"
                    :alt="item.name"
                  />
                  <UiAvatarFallback
                    class="bg-brand-lime-foreground text-xs font-bold text-brand-lime"
                  >
                    {{ getTestimonialInitials(item.name) }}
                  </UiAvatarFallback>
                </UiAvatar>
              </button>
            </div>

            <button
              v-if="testimonials.length > 1"
              type="button"
              class="flex size-9 shrink-0 items-center justify-center rounded-full border border-brand-lime-foreground/25 text-brand-lime-foreground transition-colors hover:bg-black/10"
              aria-label="Next testimonial"
              @click="next"
            >
              <ChevronRight class="size-4" />
            </button>
          </div>

          <!-- Active Reviewer Info -->
          <div class="mt-5">
            <p class="text-sm font-bold">{{ activeTestimonial.name }}</p>
            <p
              v-if="activeTestimonial.address"
              class="text-xs text-brand-lime-foreground/75"
            >
              {{ activeTestimonial.address }}
            </p>
            <div
              class="mt-2 flex items-center justify-center gap-0.5"
              :aria-label="`${activeRating} out of 5 stars`"
            >
              <Star
                v-for="n in 5"
                :key="n"
                class="size-3.5"
                :class="
                  n <= activeRating
                    ? 'fill-brand-lime-foreground text-brand-lime-foreground'
                    : 'text-brand-lime-foreground/30'
                "
              />
            </div>
          </div>
        </template>
      </div>
    </div>
  </section>
</template>
