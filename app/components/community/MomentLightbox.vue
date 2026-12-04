<script setup lang="ts">
import { onMounted, onUnmounted } from 'vue'
import { ChevronLeft, ChevronRight, X } from '@lucide/vue'

const props = defineProps<{
  open: boolean
  images: string[]
  currentIndex: number
  title: string
}>()

const emit = defineEmits<{
  close: []
  'update:currentIndex': [index: number]
}>()

function prev() {
  if (props.images.length <= 1) return
  const nextIdx =
    (props.currentIndex - 1 + props.images.length) % props.images.length
  emit('update:currentIndex', nextIdx)
}

function next() {
  if (props.images.length <= 1) return
  const nextIdx = (props.currentIndex + 1) % props.images.length
  emit('update:currentIndex', nextIdx)
}

function handleKeydown(e: KeyboardEvent) {
  if (!props.open) return
  if (e.key === 'Escape') emit('close')
  if (e.key === 'ArrowLeft') prev()
  if (e.key === 'ArrowRight') next()
}

onMounted(() => {
  window.addEventListener('keydown', handleKeydown)
})

onUnmounted(() => {
  window.removeEventListener('keydown', handleKeydown)
})
</script>

<template>
  <Teleport to="body">
    <Transition
      enter-active-class="transition duration-150 ease-out"
      enter-from-class="opacity-0"
      enter-to-class="opacity-100"
      leave-active-class="transition duration-150 ease-in"
      leave-from-class="opacity-100"
      leave-to-class="opacity-0"
    >
      <div
        v-if="open && images.length > 0"
        class="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4 backdrop-blur-xs"
        role="dialog"
        aria-modal="true"
        @click.self="emit('close')"
      >
        <!-- Top Bar -->
        <div class="absolute top-4 right-4 left-4 flex items-center justify-between text-white">
          <div class="min-w-0 pr-4">
            <p class="truncate text-sm font-semibold">{{ title }}</p>
            <p class="text-xs text-white/70">
              {{ currentIndex + 1 }} / {{ images.length }}
            </p>
          </div>
          <button
            type="button"
            class="flex size-10 items-center justify-center rounded-full bg-white/15 text-white transition-colors hover:bg-white/25"
            aria-label="Close photo viewer"
            @click="emit('close')"
          >
            <X class="size-5" />
          </button>
        </div>

        <!-- Prev / Next -->
        <button
          v-if="images.length > 1"
          type="button"
          class="absolute left-3 z-10 flex size-11 items-center justify-center rounded-full bg-white/15 text-white transition-colors hover:bg-white/25 sm:left-6"
          aria-label="Previous photo"
          @click="prev"
        >
          <ChevronLeft class="size-6" />
        </button>

        <img
          :src="images[currentIndex]"
          :alt="`${title} photo ${currentIndex + 1}`"
          class="max-h-[82vh] max-w-[90vw] rounded-2xl object-contain shadow-2xl"
        />

        <button
          v-if="images.length > 1"
          type="button"
          class="absolute right-3 z-10 flex size-11 items-center justify-center rounded-full bg-white/15 text-white transition-colors hover:bg-white/25 sm:right-6"
          aria-label="Next photo"
          @click="next"
        >
          <ChevronRight class="size-6" />
        </button>
      </div>
    </Transition>
  </Teleport>
</template>
