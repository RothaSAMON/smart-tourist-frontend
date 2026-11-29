<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import { AlertCircle, ImagePlus, Loader2, X } from '@lucide/vue'
import { getBusinessImages } from '@/composables/useBusinessesApi'
import { BUSINESS_TYPES } from '@/data/home'
import type { ApiBusiness, BusinessMutationPayload } from '@/types/business-api'

interface PendingImage {
  file: File
  previewUrl: string
}

const open = defineModel<boolean>('open', { required: true })

const props = defineProps<{
  editingBusiness: ApiBusiness | null
  provinceOptions: { label: string; value: string }[]
  defaultUserId?: number | string
  isSubmitting: boolean
  errorMessage: string
}>()

const emit = defineEmits<{
  submit: [payload: BusinessMutationPayload]
}>()

const isEditMode = computed(() => Boolean(props.editingBusiness))

const categoryOptions = BUSINESS_TYPES.map((type) => ({
  label: type,
  value: type,
}))

const form = reactive({
  user_id: '1',
  province_id: '1',
  category: 'Hotel',
  name: '',
  address: '',
  latitude: '13.3632533',
  longitude: '103.856403',
  phone: '',
  website: '',
})

const existingImageUrls = ref<string[]>([])
const selectedImages = ref<PendingImage[]>([])

function clearSelectedImages() {
  for (const item of selectedImages.value) {
    URL.revokeObjectURL(item.previewUrl)
  }
  selectedImages.value = []
}

watch(
  () => [open.value, props.editingBusiness] as const,
  ([isOpen, item]) => {
    if (!isOpen) {
      clearSelectedImages()
      return
    }
    clearSelectedImages()

    if (item) {
      form.user_id = String(item.user_id ?? props.defaultUserId ?? 1)
      form.province_id = String(
        item.province_id ?? item.province?.id ?? props.provinceOptions[0]?.value ?? 1,
      )
      form.category = item.category || 'Hotel'
      form.name = item.name || ''
      form.address = item.address || ''
      form.latitude = String(item.latitude ?? '')
      form.longitude = String(item.longitude ?? '')
      form.phone = item.phone || ''
      form.website = item.website || ''
      existingImageUrls.value = getBusinessImages(item)
    } else {
      form.user_id = String(props.defaultUserId ?? 1)
      form.province_id = props.provinceOptions[0]?.value || '1'
      form.category = 'Hotel'
      form.name = ''
      form.address = ''
      form.latitude = '13.3632533'
      form.longitude = '103.856403'
      form.phone = ''
      form.website = ''
      existingImageUrls.value = []
    }
  },
  { immediate: true },
)

function handleFilesChange(event: Event) {
  const input = event.target as HTMLInputElement
  const files = Array.from(input.files ?? [])
  for (const file of files) {
    selectedImages.value.push({
      file,
      previewUrl: URL.createObjectURL(file),
    })
  }
  // Reset input so selecting the same file again still fires change
  input.value = ''
}

function removeSelectedImage(index: number) {
  const removed = selectedImages.value[index]
  if (removed) {
    URL.revokeObjectURL(removed.previewUrl)
  }
  selectedImages.value.splice(index, 1)
}

function handleSubmit() {
  emit('submit', {
    user_id: form.user_id,
    province_id: form.province_id,
    category: form.category,
    name: form.name,
    address: form.address,
    latitude: form.latitude,
    longitude: form.longitude,
    phone: form.phone,
    website: form.website,
    images: selectedImages.value.map((item) => item.file),
  })
}
</script>

<template>
  <UiSheet v-model:open="open">
    <UiSheetContent side="right" class="w-full max-w-lg sm:max-w-lg">
      <UiSheetHeader class="border-b border-border/70 pb-4">
        <UiSheetTitle>
          {{ isEditMode ? 'Update Business' : 'Add New Business' }}
        </UiSheetTitle>
        <UiSheetDescription>
          {{
            isEditMode
              ? `Editing business #${editingBusiness?.id} (supports multi-image upload)`
              : 'Register a new Cambodia tourism business with multiple photos'
          }}
        </UiSheetDescription>
      </UiSheetHeader>

      <form
        class="flex flex-1 flex-col overflow-hidden"
        @submit.prevent="handleSubmit"
      >
        <div class="flex-1 space-y-4 overflow-y-auto px-5 py-3">
          <div
            v-if="errorMessage"
            role="alert"
            class="flex items-start gap-2 rounded-xl border border-destructive/30 bg-destructive/10 px-3 py-2.5 text-xs font-medium text-destructive"
          >
            <AlertCircle class="mt-0.5 size-4 shrink-0" />
            <span>{{ errorMessage }}</span>
          </div>

          <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div class="space-y-1.5">
              <UiLabel>Province</UiLabel>
              <CommonSearchableSelect
                v-model="form.province_id"
                :options="provinceOptions"
                placeholder="Select province"
                search-placeholder="Search province..."
                aria-label="Select business province"
              />
            </div>

            <div class="space-y-1.5">
              <UiLabel>Category</UiLabel>
              <CommonSearchableSelect
                v-model="form.category"
                :options="categoryOptions"
                placeholder="Select category"
                search-placeholder="Search category..."
                aria-label="Select business category"
              />
            </div>
          </div>

          <div class="space-y-1.5">
            <UiLabel for="biz-user-id">Owner User ID</UiLabel>
            <UiInput
              id="biz-user-id"
              v-model="form.user_id"
              type="number"
              min="1"
              required
            />
          </div>

          <div class="space-y-1.5">
            <UiLabel for="biz-form-name">Business Name</UiLabel>
            <UiInput
              id="biz-form-name"
              v-model="form.name"
              required
              placeholder="e.g. Angkor Riverside Boutique"
            />
          </div>

          <div class="space-y-1.5">
            <UiLabel for="biz-form-address">Address</UiLabel>
            <UiInput
              id="biz-form-address"
              v-model="form.address"
              required
              placeholder="Charles de Gaulle Blvd, Siem Reap"
            />
          </div>

          <div class="grid grid-cols-2 gap-3">
            <div class="space-y-1.5">
              <UiLabel for="biz-form-lat">Latitude</UiLabel>
              <UiInput
                id="biz-form-lat"
                v-model="form.latitude"
                type="number"
                step="any"
                required
              />
            </div>
            <div class="space-y-1.5">
              <UiLabel for="biz-form-lng">Longitude</UiLabel>
              <UiInput
                id="biz-form-lng"
                v-model="form.longitude"
                type="number"
                step="any"
                required
              />
            </div>
          </div>

          <div class="space-y-1.5">
            <UiLabel for="biz-form-phone">Phone Number</UiLabel>
            <UiInput
              id="biz-form-phone"
              v-model="form.phone"
              type="tel"
              required
              placeholder="+855 63 965 222"
            />
          </div>

          <div class="space-y-1.5">
            <UiLabel for="biz-form-website">Website</UiLabel>
            <UiInput
              id="biz-form-website"
              v-model="form.website"
              type="url"
              placeholder="https://angkorriverside.example.kh"
            />
          </div>

          <!-- Multi-Image Upload (images[]) -->
          <div class="space-y-2">
            <div class="flex items-center justify-between">
              <UiLabel for="biz-images">Business Photos (Multiple)</UiLabel>
              <span
                v-if="selectedImages.length > 0"
                class="text-[11px] font-medium text-muted-foreground"
              >
                {{ selectedImages.length }} new
                {{ selectedImages.length === 1 ? 'photo' : 'photos' }} selected
              </span>
            </div>

            <label
              for="biz-images"
              class="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-border bg-muted/30 p-4 text-center transition-colors hover:bg-muted/60"
            >
              <ImagePlus class="size-5 text-muted-foreground" />
              <div class="text-xs font-medium text-muted-foreground">
                Click to select one or multiple photos (PNG, JPG, WebP)
              </div>
              <input
                id="biz-images"
                type="file"
                accept="image/*"
                multiple
                class="sr-only"
                @change="handleFilesChange"
              />
            </label>

            <!-- Newly Selected Images Preview Grid -->
            <div
              v-if="selectedImages.length > 0"
              class="grid grid-cols-3 gap-2.5 pt-1"
            >
              <div
                v-for="(img, idx) in selectedImages"
                :key="img.previewUrl"
                class="group relative overflow-hidden rounded-xl border border-border"
              >
                <img
                  :src="img.previewUrl"
                  :alt="img.file.name"
                  class="h-20 w-full object-cover"
                />
                <button
                  type="button"
                  class="absolute top-1 right-1 flex size-5 items-center justify-center rounded-full bg-black/70 text-white transition-colors hover:bg-destructive"
                  :aria-label="`Remove ${img.file.name}`"
                  @click="removeSelectedImage(idx)"
                >
                  <X class="size-3" />
                </button>
              </div>
            </div>

            <!-- Existing Uploaded Photos (when editing) -->
            <div v-if="existingImageUrls.length > 0" class="space-y-1.5 pt-1">
              <p class="text-[11px] font-medium text-muted-foreground">
                Current Photos ({{ existingImageUrls.length }})
              </p>
              <div class="grid grid-cols-4 gap-2">
                <img
                  v-for="(url, idx) in existingImageUrls"
                  :key="`existing-${idx}`"
                  :src="url"
                  :alt="`Existing business photo ${idx + 1}`"
                  class="h-16 w-full rounded-lg border border-border object-cover"
                />
              </div>
            </div>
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
                  : 'Create Business'
            }}
          </UiButton>
        </UiSheetFooter>
      </form>
    </UiSheetContent>
  </UiSheet>
</template>
