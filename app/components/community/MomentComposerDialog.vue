<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import { ImagePlus, Loader2, Send, X } from '@lucide/vue'
import { getPostImages } from '@/composables/usePostsApi'
import type { ApiPost, PostMutationPayload } from '@/types/post-api'

const open = defineModel<boolean>('open', { required: true })

const props = defineProps<{
  editingPost: ApiPost | null
  provinceOptions: { label: string; value: string }[]
  attractionOptions: { label: string; value: string }[]
  isSubmitting: boolean
  errorMessage: string
}>()

const emit = defineEmits<{
  submit: [payload: PostMutationPayload]
}>()

const { canEditStatus } = usePermissions()
const { fetchAllProvinces } = useProvincesApi()
const { fetchAttractions } = useAttractionsApi()
const isEditMode = computed(() => Boolean(props.editingPost))

const loadedAttractions = ref<{ label: string; value: string }[]>([])

async function loadAttractionOptions() {
  const res = await fetchAttractions(1)
  if (Array.isArray(res?.raw)) {
    loadedAttractions.value = res.raw.map((a) => ({
      value: String(a.id),
      label: a.province?.name ? `${a.name} (${a.province.name})` : a.name,
    }))
  }
}

const resolvedProvinceOptions = computed(() => {
  const list = [...props.provinceOptions]
  const editingProv = props.editingPost?.province
  if (
    editingProv?.id &&
    editingProv?.name &&
    !list.some((opt) => opt.value === String(editingProv.id))
  ) {
    list.unshift({ value: String(editingProv.id), label: editingProv.name })
  }
  return list
})

const resolvedAttractionOptions = computed(() => {
  const base =
    props.attractionOptions.length > 0
      ? [...props.attractionOptions]
      : [...loadedAttractions.value]
  const editingAttr = props.editingPost?.attraction
  if (
    editingAttr?.id &&
    editingAttr?.name &&
    !base.some((opt) => opt.value === String(editingAttr.id))
  ) {
    base.unshift({ value: String(editingAttr.id), label: editingAttr.name })
  }
  return base
})

const postStatusOptions = [
  { label: 'Active', value: 'active' },
  { label: 'Hidden', value: 'hidden' },
]

const form = reactive({
  caption: '',
  provinceId: '',
  attractionId: '',
  tagsInput: '',
  status: 'active',
})

const selectedFiles = ref<File[]>([])
const newPreviewUrls = ref<string[]>([])
const existingImages = ref<string[]>([])
const fileInputRef = ref<HTMLInputElement | null>(null)
const localError = ref('')

function resetForm() {
  localError.value = ''
  selectedFiles.value = []
  newPreviewUrls.value = []

  if (props.editingPost) {
    form.caption = props.editingPost.caption || ''
    form.provinceId = props.editingPost.province_id
      ? String(props.editingPost.province_id)
      : ''
    form.attractionId = props.editingPost.attraction_id
      ? String(props.editingPost.attraction_id)
      : ''
    form.tagsInput = Array.isArray(props.editingPost.hashtags)
      ? props.editingPost.hashtags.join(', ')
      : ''
    form.status = props.editingPost.status || 'active'
    existingImages.value = getPostImages(props.editingPost)
  } else {
    form.caption = ''
    form.provinceId = ''
    form.attractionId = ''
    form.tagsInput = ''
    form.status = 'active'
    existingImages.value = []
  }
}

watch(
  [open, () => props.editingPost],
  ([isOpen]) => {
    if (isOpen) {
      resetForm()
    }
  },
  { immediate: true },
)

function triggerFilePicker() {
  fileInputRef.value?.click()
}

function handleFileSelect(event: Event) {
  const input = event.target as HTMLInputElement
  const files = input.files
  if (!files || files.length === 0) return

  for (const file of Array.from(files)) {
    if (!file.type.startsWith('image/')) continue
    if (selectedFiles.value.length >= 10) break
    selectedFiles.value.push(file)
    newPreviewUrls.value.push(URL.createObjectURL(file))
  }
  input.value = ''
}

function removeNewFile(index: number) {
  selectedFiles.value.splice(index, 1)
  newPreviewUrls.value.splice(index, 1)
}

function handleSubmit() {
  localError.value = ''
  const caption = form.caption.trim()
  if (!caption) {
    localError.value = 'Please write a caption for your travel moment.'
    return
  }

  const parsedTags = form.tagsInput
    .split(',')
    .map((t) => t.trim().replace(/^#/, ''))
    .filter(Boolean)

  emit('submit', {
    caption,
    hashtags: parsedTags,
    province_id: form.provinceId || null,
    attraction_id: form.attractionId || null,
    ...(canEditStatus.value ? { status: form.status } : {}),
    images: selectedFiles.value.length > 0 ? selectedFiles.value : undefined,
  })
}
</script>

<template>
  <UiSheet v-model:open="open">
    <UiSheetContent side="right" class="w-full sm:max-w-lg">
      <UiSheetHeader class="border-b border-border/70 pb-4">
        <UiSheetTitle>
          {{ isEditMode ? $t('common.edit') : $t('community.shareStoryTitle') }}
        </UiSheetTitle>
        <UiSheetDescription>
          {{ $t('community.shareStorySubtitle') }}
        </UiSheetDescription>
      </UiSheetHeader>

      <form
        class="flex flex-1 flex-col overflow-hidden"
        novalidate
        @submit.prevent="handleSubmit"
      >
        <div
          v-if="errorMessage"
          role="alert"
          class="mx-5 mt-3 shrink-0 rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-xs font-medium text-amber-900 dark:border-amber-700/70 dark:bg-amber-950/50 dark:text-amber-200"
        >
          {{ errorMessage }}
        </div>

        <div class="flex-1 space-y-4 overflow-y-auto px-5 py-4">
          <div class="space-y-1.5">
            <UiLabel for="moment-caption">
              {{ $t('community.storyBodyLabel') }} <span class="text-destructive">*</span>
            </UiLabel>
            <UiTextarea
              id="moment-caption"
              v-model="form.caption"
              rows="4"
              :placeholder="$t('community.storyBodyPlaceholder')"
              :class="localError ? 'border-destructive focus-visible:border-destructive' : ''"
              @input="localError = ''"
            />
            <p v-if="localError" class="text-xs font-medium text-destructive">
              {{ localError }}
            </p>
            <p class="text-[11px] text-muted-foreground">
              Tip: Inline #hashtags written in your story are automatically extracted.
            </p>
          </div>

          <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div class="space-y-1.5">
              <UiLabel>{{ $t('explore.provinceLabel') }}</UiLabel>
              <CommonSearchableSelect
                v-model="form.provinceId"
                :options="resolvedProvinceOptions"
                :load-options="() => fetchAllProvinces()"
                :placeholder="$t('explore.provincePlaceholder')"
                :search-placeholder="$t('explore.provincePlaceholder')"
                clearable
              />
            </div>

            <div class="space-y-1.5">
              <UiLabel>Attraction</UiLabel>
              <CommonSearchableSelect
                v-model="form.attractionId"
                :options="resolvedAttractionOptions"
                :load-options="loadAttractionOptions"
                placeholder="Select attraction..."
                search-placeholder="Search attraction..."
                clearable
              />
            </div>
          </div>

          <div v-if="canEditStatus && isEditMode" class="space-y-1.5">
            <UiLabel>Status</UiLabel>
            <CommonSearchableSelect
              v-model="form.status"
              :options="postStatusOptions"
              placeholder="Select status"
              search-placeholder="Search status..."
              aria-label="Select post status"
            />
          </div>

          <div class="space-y-1.5">
            <UiLabel for="moment-tags">{{ $t('community.tagsLabel') }}</UiLabel>
            <UiInput
              id="moment-tags"
              v-model="form.tagsInput"
              placeholder="AngkorWat, SiemReap, Sunrise"
            />
          </div>

          <!-- Multi-Photo Upload (images[]) -->
          <div class="space-y-2">
            <div class="flex items-center justify-between">
              <UiLabel>{{ $t('community.photosLabel') }}</UiLabel>
              <span class="text-[11px] text-muted-foreground">
                {{ selectedFiles.length }} / 10
              </span>
            </div>

            <input
              ref="fileInputRef"
              type="file"
              accept="image/*"
              multiple
              class="hidden"
              @change="handleFileSelect"
            />

            <button
              type="button"
              class="flex w-full items-center justify-center gap-2 rounded-2xl border border-dashed border-border bg-muted/30 px-4 py-5 text-xs font-semibold text-muted-foreground transition-colors hover:border-brand-lime hover:bg-muted/60 hover:text-foreground"
              @click="triggerFilePicker"
            >
              <ImagePlus class="size-4" />
              <span>{{ $t('community.addPhotos') }}</span>
            </button>

            <!-- Newly Selected Files -->
            <div
              v-if="newPreviewUrls.length > 0"
              class="grid grid-cols-3 gap-2 pt-1"
            >
              <div
                v-for="(src, idx) in newPreviewUrls"
                :key="`${src}-${idx}`"
                class="group relative h-24 overflow-hidden rounded-xl border border-border/70 bg-muted"
              >
                <img :src="src" alt="Preview" class="size-full object-cover" />
                <button
                  type="button"
                  class="absolute top-1.5 right-1.5 flex size-6 items-center justify-center rounded-full bg-black/65 text-white transition-transform hover:scale-105"
                  aria-label="Remove photo"
                  @click="removeNewFile(idx)"
                >
                  <X class="size-3.5" />
                </button>
              </div>
            </div>

            <!-- Existing Images (Edit Mode Info) -->
            <div
              v-if="isEditMode && existingImages.length > 0 && newPreviewUrls.length === 0"
              class="space-y-1.5 pt-1"
            >
              <p class="text-[11px] text-muted-foreground">
                Current photos ({{ existingImages.length }}). Upload new photos to replace or add.
              </p>
              <div class="grid grid-cols-3 gap-2">
                <div
                  v-for="(src, idx) in existingImages"
                  :key="`existing-${idx}`"
                  class="h-20 overflow-hidden rounded-xl border border-border/70 bg-muted"
                >
                  <img :src="src" alt="Current photo" class="size-full object-cover" />
                </div>
              </div>
            </div>
          </div>
        </div>

        <UiSheetFooter class="border-t border-border/70 px-5 py-4">
          <UiButton
            type="button"
            variant="outline"
            :disabled="isSubmitting"
            @click="open = false"
          >
            {{ $t('common.cancel') }}
          </UiButton>
          <UiButton
            type="submit"
            variant="brand"
            class="gap-1.5 font-semibold"
            :disabled="isSubmitting"
          >
            <Loader2 v-if="isSubmitting" class="size-4 animate-spin" />
            <Send v-else class="size-4" />
            {{
              isSubmitting
                ? $t('common.saving')
                : isEditMode
                  ? $t('common.saveChanges')
                  : $t('community.publishMoment')
            }}
          </UiButton>
        </UiSheetFooter>
      </form>
    </UiSheetContent>
  </UiSheet>
</template>
