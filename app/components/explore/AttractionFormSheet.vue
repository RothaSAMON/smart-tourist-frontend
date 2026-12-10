<script setup lang="ts">
import { computed, onBeforeUnmount, reactive, ref, watch } from 'vue'
import { AlertCircle, ImagePlus, Loader2, X } from '@lucide/vue'
import { getAttractionImages } from '@/composables/useAttractionsApi'
import type {
  ApiAttraction,
  AttractionMutationPayload,
} from '@/types/attraction-api'

const open = defineModel<boolean>('open', { required: true })

const props = defineProps<{
  editingAttraction: ApiAttraction | null
  provinceOptions: { label: string; value: string }[]
  categoryOptions: { label: string; value: string }[]
  isSubmitting: boolean
  errorMessage: string
}>()

const emit = defineEmits<{
  submit: [payload: AttractionMutationPayload]
}>()

const isEditMode = computed(() => Boolean(props.editingAttraction))

const form = reactive({
  province_id: '1',
  category_id: '1',
  name: '',
  description: '',
  latitude: '13.4347222',
  longitude: '103.8891667',
  address: '',
  opening_hour: '07:30',
  closing_hour: '17:30',
  entrance_fee: '0',
  average_rating: '4.8',
})

interface PendingImagePreview {
  file: File
  url: string
}

const pendingImages = ref<PendingImagePreview[]>([])
const existingImages = ref<string[]>([])

function clearPendingImages() {
  for (const item of pendingImages.value) {
    URL.revokeObjectURL(item.url)
  }
  pendingImages.value = []
}

onBeforeUnmount(() => {
  clearPendingImages()
})

function normalizeHour(hour: string | null | undefined, fallback: string) {
  if (!hour) return fallback
  return hour.slice(0, 5)
}

watch(
  () => [open.value, props.editingAttraction] as const,
  ([isOpen, item]) => {
    if (!isOpen) return
    clearPendingImages()

    if (item) {
      form.province_id = String(item.province_id)
      form.category_id = String(item.category_id)
      form.name = item.name || ''
      form.description = item.description || ''
      form.latitude = String(item.latitude ?? '')
      form.longitude = String(item.longitude ?? '')
      form.address = item.address || ''
      form.opening_hour = normalizeHour(item.opening_hour, '07:30')
      form.closing_hour = normalizeHour(item.closing_hour, '17:30')
      form.entrance_fee = String(item.entrance_fee ?? 0)
      form.average_rating = String(item.average_rating ?? 4.5)
      existingImages.value = getAttractionImages(item)
    } else {
      form.province_id = props.provinceOptions[0]?.value || '1'
      form.category_id = props.categoryOptions[0]?.value || '1'
      form.name = ''
      form.description = ''
      form.latitude = '13.4347222'
      form.longitude = '103.8891667'
      form.address = ''
      form.opening_hour = '07:30'
      form.closing_hour = '17:30'
      form.entrance_fee = '0'
      form.average_rating = '4.8'
      existingImages.value = []
    }
  },
  { immediate: true },
)

function handleFileChange(event: Event) {
  const input = event.target as HTMLInputElement
  const files = Array.from(input.files ?? [])
  for (const file of files) {
    pendingImages.value.push({
      file,
      url: URL.createObjectURL(file),
    })
  }
  input.value = ''
}

function removePendingImage(index: number) {
  const target = pendingImages.value[index]
  if (target) {
    URL.revokeObjectURL(target.url)
    pendingImages.value.splice(index, 1)
  }
}

const localErrors = ref<Record<string, string>>({})

function clearLocalError(field: string) {
  if (localErrors.value[field]) {
    const next = { ...localErrors.value }
    delete next[field]
    localErrors.value = next
  }
}

function validateForm(): boolean {
  const errors: Record<string, string> = {}
  if (!String(form.province_id ?? '').trim()) errors.province_id = 'Please select a province.'
  if (!String(form.category_id ?? '').trim()) errors.category_id = 'Please select a category.'
  if (!form.name.trim()) errors.name = 'Attraction name is required.'
  if (!form.description.trim()) errors.description = 'Description is required.'
  if (!form.address.trim()) errors.address = 'Address is required.'
  if (String(form.latitude ?? '').trim() === '' || Number.isNaN(Number(form.latitude))) {
    errors.latitude = 'Valid latitude is required.'
  }
  if (String(form.longitude ?? '').trim() === '' || Number.isNaN(Number(form.longitude))) {
    errors.longitude = 'Valid longitude is required.'
  }
  if (!form.opening_hour.trim()) errors.opening_hour = 'Opening hour is required.'
  if (!form.closing_hour.trim()) errors.closing_hour = 'Closing hour is required.'
  const fee = Number(form.entrance_fee)
  if (String(form.entrance_fee ?? '').trim() === '' || !Number.isFinite(fee) || fee < 0) {
    errors.entrance_fee = 'Entrance fee must be 0 or greater.'
  }
  const rating = Number(form.average_rating)
  if (
    String(form.average_rating ?? '').trim() === '' ||
    !Number.isFinite(rating) ||
    rating < 0 ||
    rating > 5
  ) {
    errors.average_rating = 'Rating must be between 0 and 5.'
  }

  localErrors.value = errors
  return Object.keys(errors).length === 0
}

function handleSubmit() {
  if (!validateForm()) return
  emit('submit', {
    province_id: form.province_id,
    category_id: form.category_id,
    name: form.name,
    description: form.description,
    latitude: form.latitude,
    longitude: form.longitude,
    address: form.address,
    opening_hour: form.opening_hour,
    closing_hour: form.closing_hour,
    entrance_fee: form.entrance_fee,
    average_rating: form.average_rating,
    images: pendingImages.value.map((p) => p.file),
  })
}
</script>

<template>
  <UiSheet v-model:open="open">
    <UiSheetContent side="right" class="w-full max-w-lg sm:max-w-lg">
      <UiSheetHeader class="border-b border-border/70 pb-4">
        <UiSheetTitle>
          {{ isEditMode ? 'Update Attraction' : 'Add New Attraction' }}
        </UiSheetTitle>
        <UiSheetDescription>
          {{
            isEditMode
              ? `Editing attraction #${editingAttraction?.id}`
              : 'Add a new Cambodia destination to RokMerl'
          }}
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
          class="mx-5 mt-3 flex shrink-0 items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-xs font-medium text-amber-900 dark:border-amber-700/70 dark:bg-amber-950/50 dark:text-amber-200"
        >
          <AlertCircle class="mt-0.5 size-4 shrink-0 text-amber-600 dark:text-amber-400" />
          <span>{{ errorMessage }}</span>
        </div>

        <div class="flex-1 space-y-4 overflow-y-auto px-5 py-3">
          <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div class="space-y-1.5">
              <UiLabel>
                Province <span class="text-destructive">*</span>
              </UiLabel>
              <CommonSearchableSelect
                v-model="form.province_id"
                :options="provinceOptions"
                placeholder="Select province"
                search-placeholder="Search province..."
                aria-label="Select province"
                :trigger-class="localErrors.province_id ? 'border-destructive' : ''"
                @update:model-value="clearLocalError('province_id')"
              />
              <p v-if="localErrors.province_id" class="flex items-center gap-1 text-xs font-medium text-destructive">
                <AlertCircle class="size-3.5 shrink-0" />
                <span>{{ localErrors.province_id }}</span>
              </p>
            </div>

            <div class="space-y-1.5">
              <UiLabel>
                Category <span class="text-destructive">*</span>
              </UiLabel>
              <CommonSearchableSelect
                v-model="form.category_id"
                :options="categoryOptions"
                placeholder="Select category"
                search-placeholder="Search category..."
                aria-label="Select category"
                :trigger-class="localErrors.category_id ? 'border-destructive' : ''"
                @update:model-value="clearLocalError('category_id')"
              />
              <p v-if="localErrors.category_id" class="flex items-center gap-1 text-xs font-medium text-destructive">
                <AlertCircle class="size-3.5 shrink-0" />
                <span>{{ localErrors.category_id }}</span>
              </p>
            </div>
          </div>

          <div class="space-y-1.5">
            <UiLabel for="attr-name">
              Attraction Name <span class="text-destructive">*</span>
            </UiLabel>
            <UiInput
              id="attr-name"
              v-model="form.name"
              placeholder="e.g. Ta Prohm Temple"
              :class="localErrors.name ? 'border-destructive focus-visible:border-destructive' : ''"
              @input="clearLocalError('name')"
            />
            <p v-if="localErrors.name" class="flex items-center gap-1 text-xs font-medium text-destructive">
              <AlertCircle class="size-3.5 shrink-0" />
              <span>{{ localErrors.name }}</span>
            </p>
          </div>

          <div class="space-y-1.5">
            <UiLabel for="attr-desc">
              Description <span class="text-destructive">*</span>
            </UiLabel>
            <UiTextarea
              id="attr-desc"
              v-model="form.description"
              placeholder="Famous jungle temple entwined with giant silk-cotton tree roots."
              :class="localErrors.description ? 'border-destructive focus-visible:border-destructive' : ''"
              @input="clearLocalError('description')"
            />
            <p v-if="localErrors.description" class="flex items-center gap-1 text-xs font-medium text-destructive">
              <AlertCircle class="size-3.5 shrink-0" />
              <span>{{ localErrors.description }}</span>
            </p>
          </div>

          <div class="space-y-1.5">
            <UiLabel for="attr-address">
              Address <span class="text-destructive">*</span>
            </UiLabel>
            <UiInput
              id="attr-address"
              v-model="form.address"
              placeholder="Angkor Archaeological Park, Siem Reap, Cambodia"
              :class="localErrors.address ? 'border-destructive focus-visible:border-destructive' : ''"
              @input="clearLocalError('address')"
            />
            <p v-if="localErrors.address" class="flex items-center gap-1 text-xs font-medium text-destructive">
              <AlertCircle class="size-3.5 shrink-0" />
              <span>{{ localErrors.address }}</span>
            </p>
          </div>

          <div class="grid grid-cols-2 gap-3">
            <div class="space-y-1.5">
              <UiLabel for="attr-lat">
                Latitude <span class="text-destructive">*</span>
              </UiLabel>
              <UiInput
                id="attr-lat"
                v-model="form.latitude"
                type="number"
                step="any"
                :class="localErrors.latitude ? 'border-destructive focus-visible:border-destructive' : ''"
                @input="clearLocalError('latitude')"
              />
              <p v-if="localErrors.latitude" class="flex items-center gap-1 text-xs font-medium text-destructive">
                <AlertCircle class="size-3.5 shrink-0" />
                <span>{{ localErrors.latitude }}</span>
              </p>
            </div>
            <div class="space-y-1.5">
              <UiLabel for="attr-lng">
                Longitude <span class="text-destructive">*</span>
              </UiLabel>
              <UiInput
                id="attr-lng"
                v-model="form.longitude"
                type="number"
                step="any"
                :class="localErrors.longitude ? 'border-destructive focus-visible:border-destructive' : ''"
                @input="clearLocalError('longitude')"
              />
              <p v-if="localErrors.longitude" class="flex items-center gap-1 text-xs font-medium text-destructive">
                <AlertCircle class="size-3.5 shrink-0" />
                <span>{{ localErrors.longitude }}</span>
              </p>
            </div>
          </div>

          <div class="grid grid-cols-2 gap-3">
            <div class="space-y-1.5">
              <UiLabel for="attr-open">
                Opening Hour <span class="text-destructive">*</span>
              </UiLabel>
              <UiInput
                id="attr-open"
                v-model="form.opening_hour"
                type="time"
                :class="localErrors.opening_hour ? 'border-destructive focus-visible:border-destructive' : ''"
                @input="clearLocalError('opening_hour')"
              />
              <p v-if="localErrors.opening_hour" class="flex items-center gap-1 text-xs font-medium text-destructive">
                <AlertCircle class="size-3.5 shrink-0" />
                <span>{{ localErrors.opening_hour }}</span>
              </p>
            </div>
            <div class="space-y-1.5">
              <UiLabel for="attr-close">
                Closing Hour <span class="text-destructive">*</span>
              </UiLabel>
              <UiInput
                id="attr-close"
                v-model="form.closing_hour"
                type="time"
                :class="localErrors.closing_hour ? 'border-destructive focus-visible:border-destructive' : ''"
                @input="clearLocalError('closing_hour')"
              />
              <p v-if="localErrors.closing_hour" class="flex items-center gap-1 text-xs font-medium text-destructive">
                <AlertCircle class="size-3.5 shrink-0" />
                <span>{{ localErrors.closing_hour }}</span>
              </p>
            </div>
          </div>

          <div class="grid grid-cols-2 gap-3">
            <div class="space-y-1.5">
              <UiLabel for="attr-fee">
                Entrance Fee ($ USD) <span class="text-destructive">*</span>
              </UiLabel>
              <UiInput
                id="attr-fee"
                v-model="form.entrance_fee"
                type="number"
                min="0"
                step="0.01"
                :class="localErrors.entrance_fee ? 'border-destructive focus-visible:border-destructive' : ''"
                @input="clearLocalError('entrance_fee')"
              />
              <p v-if="localErrors.entrance_fee" class="flex items-center gap-1 text-xs font-medium text-destructive">
                <AlertCircle class="size-3.5 shrink-0" />
                <span>{{ localErrors.entrance_fee }}</span>
              </p>
            </div>
            <div class="space-y-1.5">
              <UiLabel for="attr-rating">
                Average Rating (0–5) <span class="text-destructive">*</span>
              </UiLabel>
              <UiInput
                id="attr-rating"
                v-model="form.average_rating"
                type="number"
                min="0"
                max="5"
                step="0.01"
                :class="localErrors.average_rating ? 'border-destructive focus-visible:border-destructive' : ''"
                @input="clearLocalError('average_rating')"
              />
              <p v-if="localErrors.average_rating" class="flex items-center gap-1 text-xs font-medium text-destructive">
                <AlertCircle class="size-3.5 shrink-0" />
                <span>{{ localErrors.average_rating }}</span>
              </p>
            </div>
          </div>

          <!-- Multi-Image File Upload (images[]) -->
          <div class="space-y-2">
            <div class="flex items-center justify-between">
              <UiLabel for="attr-images">Attraction Images (Multiple)</UiLabel>
              <span
                v-if="pendingImages.length > 0"
                class="text-[11px] font-medium text-muted-foreground"
              >
                {{ pendingImages.length }} new
                {{ pendingImages.length === 1 ? 'file' : 'files' }} selected
              </span>
            </div>

            <!-- Existing Photos (Edit Mode) -->
            <div v-if="existingImages.length > 0" class="space-y-1.5">
              <p class="text-[11px] font-medium text-muted-foreground">
                Current photos ({{ existingImages.length }})
              </p>
              <div class="grid grid-cols-3 gap-2">
                <div
                  v-for="(url, idx) in existingImages"
                  :key="`${url}-${idx}`"
                  class="relative h-20 overflow-hidden rounded-lg border border-border bg-muted"
                >
                  <img
                    :src="url"
                    :alt="`Existing attraction photo ${idx + 1}`"
                    class="size-full object-cover"
                  />
                </div>
              </div>
            </div>

            <!-- Newly Selected Photos Preview -->
            <div v-if="pendingImages.length > 0" class="space-y-1.5">
              <p class="text-[11px] font-medium text-muted-foreground">
                Ready to upload
              </p>
              <div class="grid grid-cols-3 gap-2">
                <div
                  v-for="(item, idx) in pendingImages"
                  :key="item.url"
                  class="group relative h-20 overflow-hidden rounded-lg border border-brand-lime bg-muted"
                >
                  <img
                    :src="item.url"
                    :alt="item.file.name"
                    class="size-full object-cover"
                  />
                  <button
                    type="button"
                    class="absolute top-1 right-1 flex size-5 items-center justify-center rounded-full bg-black/70 text-white transition-colors hover:bg-destructive"
                    :aria-label="`Remove ${item.file.name}`"
                    @click="removePendingImage(idx)"
                  >
                    <X class="size-3" />
                  </button>
                </div>
              </div>
            </div>

            <label
              for="attr-images"
              class="flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed border-border bg-muted/30 p-4 text-center transition-colors hover:bg-muted/60"
            >
              <ImagePlus class="size-5 text-muted-foreground" />
              <span class="text-xs font-medium text-foreground">
                Click to select one or more images
              </span>
              <span class="text-[11px] text-muted-foreground">
                PNG, JPG, WebP — uploaded as images[]
              </span>
              <input
                id="attr-images"
                type="file"
                accept="image/*"
                multiple
                class="sr-only"
                @change="handleFileChange"
              />
            </label>
          </div>
        </div>

        <UiSheetFooter class="flex-row justify-end gap-2">
          <UiButton
            type="button"
            variant="outline"
            :disabled="isSubmitting"
            @click="open = false"
          >
            Cancel
          </UiButton>
          <UiButton
            type="submit"
            variant="brand"
            class="font-semibold"
            :disabled="isSubmitting"
          >
            <Loader2 v-if="isSubmitting" class="size-4 animate-spin" />
            {{
              isSubmitting
                ? 'Saving...'
                : isEditMode
                  ? 'Save Changes'
                  : 'Create Attraction'
            }}
          </UiButton>
        </UiSheetFooter>
      </form>
    </UiSheetContent>
  </UiSheet>
</template>
