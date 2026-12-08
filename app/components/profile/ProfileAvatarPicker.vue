<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { Camera, X } from '@lucide/vue'

const MAX_FILE_SIZE_BYTES = 4 * 1024 * 1024
const DEFAULT_AVATAR = '/icons/profile.png'

const props = withDefaults(
  defineProps<{
    modelValue: File | null
    currentAvatarUrl?: string | null
    displayName?: string
    error?: string
    disabled?: boolean
    label?: string
    uploadLabel?: string
    changeLabel?: string
    removeLabel?: string
    hint?: string
  }>(),
  {
    currentAvatarUrl: null,
    displayName: '',
    error: '',
    disabled: false,
    label: 'Profile Photo',
    uploadLabel: 'Upload Photo',
    changeLabel: 'Change Photo',
    removeLabel: 'Remove',
    hint: 'JPG, PNG, or WebP up to 4MB.',
  },
)

const emit = defineEmits<{
  'update:modelValue': [file: File | null]
  validationError: [message: string]
}>()

const fileInputRef = ref<HTMLInputElement | null>(null)
const previewObjectUrl = ref<string | null>(null)

function revokePreviewUrl() {
  if (previewObjectUrl.value) {
    URL.revokeObjectURL(previewObjectUrl.value)
    previewObjectUrl.value = null
  }
}

watch(
  () => props.modelValue,
  (file) => {
    revokePreviewUrl()
    if (file && import.meta.client) {
      previewObjectUrl.value = URL.createObjectURL(file)
    }
    if (!file && fileInputRef.value) {
      fileInputRef.value.value = ''
    }
  },
  { immediate: true },
)

onBeforeUnmount(() => {
  revokePreviewUrl()
})

const previewSrc = computed(
  () => previewObjectUrl.value || props.currentAvatarUrl || DEFAULT_AVATAR,
)

const fallbackInitials = computed(() => {
  const trimmed = props.displayName.trim()
  return (trimmed || 'U').slice(0, 2).toUpperCase()
})

const actionLabel = computed(() =>
  props.modelValue || props.currentAvatarUrl
    ? props.changeLabel
    : props.uploadLabel,
)

function triggerFilePicker() {
  if (props.disabled) return
  fileInputRef.value?.click()
}

function handleFileChange(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0] ?? null
  if (!file) return

  if (!file.type.startsWith('image/')) {
    input.value = ''
    emit('validationError', 'Please select a valid image file.')
    return
  }

  if (file.size > MAX_FILE_SIZE_BYTES) {
    input.value = ''
    emit('validationError', 'Profile photo must be 4MB or smaller.')
    return
  }

  emit('update:modelValue', file)
}

function clearSelection() {
  if (props.disabled) return
  if (fileInputRef.value) {
    fileInputRef.value.value = ''
  }
  emit('update:modelValue', null)
}
</script>

<template>
  <div class="space-y-2">
    <UiLabel>{{ label }}</UiLabel>

    <div
      class="flex flex-col gap-3 rounded-xl border border-border/70 bg-muted/25 p-3.5 sm:flex-row sm:items-center"
    >
      <button
        type="button"
        :disabled="disabled"
        :aria-label="actionLabel"
        :title="actionLabel"
        class="group relative shrink-0 self-start rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 sm:self-center"
        @click="triggerFilePicker"
      >
        <UiAvatar class="size-16 border-2 border-border shadow-xs">
          <UiAvatarImage :src="previewSrc" :alt="displayName || label" />
          <UiAvatarFallback>{{ fallbackInitials }}</UiAvatarFallback>
        </UiAvatar>

        <span
          class="absolute inset-0 flex items-center justify-center rounded-full bg-black/50 text-white opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus-visible:opacity-100"
        >
          <span
            class="flex size-8 items-center justify-center rounded-full bg-background/20 backdrop-blur-[1px]"
          >
            <Camera class="size-4" />
          </span>
        </span>
      </button>

      <div class="min-w-0 flex-1 space-y-1.5">
        <input
          ref="fileInputRef"
          type="file"
          accept="image/*"
          class="hidden"
          :disabled="disabled"
          @change="handleFileChange"
        />

        <div v-if="modelValue" class="flex flex-wrap items-center gap-2">
          <p class="truncate text-xs font-medium text-foreground">
            {{ modelValue.name }}
          </p>

          <UiButton
            type="button"
            variant="ghost"
            size="sm"
            class="h-7 gap-1 px-2 text-muted-foreground hover:text-destructive"
            :disabled="disabled"
            @click="clearSelection"
          >
            <X class="size-3.5" />
            <span>{{ removeLabel }}</span>
          </UiButton>
        </div>

        <p class="text-[11px] text-muted-foreground">
          {{ hint }}
        </p>
      </div>
    </div>

    <p v-if="error" class="text-xs text-destructive">
      {{ error }}
    </p>
  </div>
</template>
