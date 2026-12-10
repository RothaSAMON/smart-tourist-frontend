<script setup lang="ts">
import { computed, nextTick, reactive, ref, watch } from 'vue'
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
  fieldErrors?: Record<string, string[]>
}>()

const emit = defineEmits<{
  submit: [payload: BusinessMutationPayload]
}>()

const { user: authUser } = useAuth()
const { canEditStatus } = usePermissions()
const isEditMode = computed(() => Boolean(props.editingBusiness))

const statusOptions = [
  { label: 'Active', value: 'active' },
  { label: 'Pending', value: 'pending' },
  { label: 'Inactive', value: 'inactive' },
]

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
  status: 'active',
})

const scrollBodyRef = ref<HTMLElement | null>(null)
const localErrors = ref<Record<string, string>>({})

function clearLocalError(field: string) {
  if (localErrors.value[field]) {
    const next = { ...localErrors.value }
    delete next[field]
    localErrors.value = next
  }
}

function getFieldError(field: string): string {
  if (localErrors.value[field]) return localErrors.value[field]!
  const errs = props.fieldErrors?.[field]
  if (Array.isArray(errs) && errs.length > 0) return errs[0] || ''
  // Also match nested array keys like images.0
  if (field === 'images' && props.fieldErrors) {
    const imgKey = Object.keys(props.fieldErrors).find((k) => k.startsWith('images'))
    if (imgKey && props.fieldErrors[imgKey]?.[0]) return props.fieldErrors[imgKey][0]!
  }
  return ''
}

const allFieldErrorMessages = computed(() => {
  const local = Object.values(localErrors.value).filter(Boolean)
  const server = props.fieldErrors
    ? Object.values(props.fieldErrors)
        .flat()
        .filter((m): m is string => Boolean(m))
    : []
  return Array.from(new Set([...local, ...server]))
})

function scrollToFirstError(fields: string[]) {
  const fieldIdMap: Record<string, string> = {
    name: 'biz-form-name',
    address: 'biz-form-address',
    latitude: 'biz-form-lat',
    longitude: 'biz-form-lng',
    phone: 'biz-form-phone',
    website: 'biz-form-website',
    images: 'biz-images',
  }
  const firstField = fields[0] || ''
  const targetId = fieldIdMap[firstField.split('.')[0] || '']
  const el = targetId ? document.getElementById(targetId) : null
  if (el) {
    el.scrollIntoView({ behavior: 'smooth', block: 'center' })
  } else if (scrollBodyRef.value) {
    scrollBodyRef.value.scrollTo({ top: 0, behavior: 'smooth' })
  }
}

watch(
  () => [props.errorMessage, props.fieldErrors] as const,
  async ([msg, errs]) => {
    const hasErr = Boolean(msg) || Boolean(errs && Object.keys(errs).length > 0)
    if (!hasErr) return
    await nextTick()
    scrollToFirstError(errs ? Object.keys(errs) : [])
  },
  { deep: true },
)

function validateForm(): boolean {
  const errors: Record<string, string> = {}
  if (!String(form.province_id ?? '').trim()) {
    errors.province_id = 'Please select a province.'
  }
  if (!form.category.trim()) {
    errors.category = 'Please select a category.'
  }
  if (!form.name.trim()) {
    errors.name = 'Business name is required.'
  }
  if (!form.address.trim()) {
    errors.address = 'Address is required.'
  }
  if (String(form.latitude ?? '').trim() === '' || Number.isNaN(Number(form.latitude))) {
    errors.latitude = 'Valid latitude is required.'
  }
  if (String(form.longitude ?? '').trim() === '' || Number.isNaN(Number(form.longitude))) {
    errors.longitude = 'Valid longitude is required.'
  }
  if (!form.phone.trim()) {
    errors.phone = 'Phone number is required.'
  }
  const website = form.website.trim()
  if (!website) {
    errors.website = 'The website field is required.'
  } else {
    try {
      const parsed = new URL(website)
      if (!['http:', 'https:'].includes(parsed.protocol)) {
        errors.website = 'Website must start with http:// or https://'
      }
    } catch {
      errors.website = 'Please enter a valid URL (e.g. https://example.com).'
    }
  }

  localErrors.value = errors
  if (Object.keys(errors).length > 0) {
    nextTick(() => scrollToFirstError(Object.keys(errors)))
    return false
  }
  return true
}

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
      localErrors.value = {}
      return
    }
    clearSelectedImages()
    localErrors.value = {}

    if (item) {
      form.user_id = String(item.user_id ?? props.defaultUserId ?? authUser.value?.id ?? '')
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
      form.status = item.status || 'active'
      existingImageUrls.value = getBusinessImages(item)
    } else {
      form.user_id = String(props.defaultUserId ?? authUser.value?.id ?? '')
      form.province_id = props.provinceOptions[0]?.value || '1'
      form.category = 'Hotel'
      form.name = ''
      form.address = ''
      form.latitude = '13.3632533'
      form.longitude = '103.856403'
      form.phone = ''
      form.website = ''
      form.status = 'active'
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
  if (!validateForm()) return

  const resolvedUserId =
    props.editingBusiness?.user_id ??
    props.defaultUserId ??
    authUser.value?.id ??
    form.user_id

  emit('submit', {
    user_id: String(resolvedUserId),
    province_id: form.province_id,
    category: form.category,
    name: form.name,
    address: form.address,
    latitude: form.latitude,
    longitude: form.longitude,
    phone: form.phone,
    website: form.website,
    ...(canEditStatus.value ? { status: form.status } : {}),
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
        novalidate
        @submit.prevent="handleSubmit"
      >
        <!-- Sticky Validation Warning Banner (Always Visible) -->
        <div
          v-if="errorMessage"
          role="alert"
          class="mx-5 mt-3 flex shrink-0 items-start gap-2.5 rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-xs font-medium text-amber-900 dark:border-amber-700/70 dark:bg-amber-950/50 dark:text-amber-200"
        >
          <AlertCircle class="mt-0.5 size-4 shrink-0 text-amber-600 dark:text-amber-400" />
          <div class="min-w-0 space-y-1">
            <p class="font-semibold">{{ errorMessage }}</p>
            <ul
              v-if="allFieldErrorMessages.length > 1"
              class="list-disc space-y-0.5 pl-4 text-[11px] opacity-90"
            >
              <li v-for="(msg, idx) in allFieldErrorMessages" :key="idx">
                {{ msg }}
              </li>
            </ul>
          </div>
        </div>

        <div ref="scrollBodyRef" class="flex-1 space-y-4 overflow-y-auto px-5 py-3">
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
                aria-label="Select business province"
                :trigger-class="getFieldError('province_id') ? 'border-destructive' : ''"
                @update:model-value="clearLocalError('province_id')"
              />
              <p v-if="getFieldError('province_id')" class="flex items-center gap-1 text-xs font-medium text-destructive">
                <AlertCircle class="size-3.5 shrink-0" />
                <span>{{ getFieldError('province_id') }}</span>
              </p>
            </div>

            <div class="space-y-1.5">
              <UiLabel>
                Category <span class="text-destructive">*</span>
              </UiLabel>
              <CommonSearchableSelect
                v-model="form.category"
                :options="categoryOptions"
                placeholder="Select category"
                search-placeholder="Search category..."
                aria-label="Select business category"
                :trigger-class="getFieldError('category') ? 'border-destructive' : ''"
                @update:model-value="clearLocalError('category')"
              />
              <p v-if="getFieldError('category')" class="flex items-center gap-1 text-xs font-medium text-destructive">
                <AlertCircle class="size-3.5 shrink-0" />
                <span>{{ getFieldError('category') }}</span>
              </p>
            </div>
          </div>

          <div v-if="canEditStatus" class="space-y-1.5">
            <UiLabel>Status</UiLabel>
            <CommonSearchableSelect
              v-model="form.status"
              :options="statusOptions"
              placeholder="Select status"
              search-placeholder="Search status..."
              aria-label="Select business status"
            />
            <p v-if="getFieldError('status')" class="flex items-center gap-1 text-xs font-medium text-destructive">
              <AlertCircle class="size-3.5 shrink-0" />
              <span>{{ getFieldError('status') }}</span>
            </p>
          </div>

          <div class="space-y-1.5">
            <UiLabel for="biz-form-name">
              Business Name <span class="text-destructive">*</span>
            </UiLabel>
            <UiInput
              id="biz-form-name"
              v-model="form.name"
              placeholder="e.g. Angkor Riverside Boutique"
              :class="getFieldError('name') ? 'border-destructive focus-visible:border-destructive' : ''"
              @input="clearLocalError('name')"
            />
            <p v-if="getFieldError('name')" class="flex items-center gap-1 text-xs font-medium text-destructive">
              <AlertCircle class="size-3.5 shrink-0" />
              <span>{{ getFieldError('name') }}</span>
            </p>
          </div>

          <div class="space-y-1.5">
            <UiLabel for="biz-form-address">
              Address <span class="text-destructive">*</span>
            </UiLabel>
            <UiInput
              id="biz-form-address"
              v-model="form.address"
              placeholder="Charles de Gaulle Blvd, Siem Reap"
              :class="getFieldError('address') ? 'border-destructive focus-visible:border-destructive' : ''"
              @input="clearLocalError('address')"
            />
            <p v-if="getFieldError('address')" class="flex items-center gap-1 text-xs font-medium text-destructive">
              <AlertCircle class="size-3.5 shrink-0" />
              <span>{{ getFieldError('address') }}</span>
            </p>
          </div>

          <div class="grid grid-cols-2 gap-3">
            <div class="space-y-1.5">
              <UiLabel for="biz-form-lat">
                Latitude <span class="text-destructive">*</span>
              </UiLabel>
              <UiInput
                id="biz-form-lat"
                v-model="form.latitude"
                type="number"
                step="any"
                :class="getFieldError('latitude') ? 'border-destructive focus-visible:border-destructive' : ''"
                @input="clearLocalError('latitude')"
              />
              <p v-if="getFieldError('latitude')" class="flex items-center gap-1 text-xs font-medium text-destructive">
                <AlertCircle class="size-3.5 shrink-0" />
                <span>{{ getFieldError('latitude') }}</span>
              </p>
            </div>
            <div class="space-y-1.5">
              <UiLabel for="biz-form-lng">
                Longitude <span class="text-destructive">*</span>
              </UiLabel>
              <UiInput
                id="biz-form-lng"
                v-model="form.longitude"
                type="number"
                step="any"
                :class="getFieldError('longitude') ? 'border-destructive focus-visible:border-destructive' : ''"
                @input="clearLocalError('longitude')"
              />
              <p v-if="getFieldError('longitude')" class="flex items-center gap-1 text-xs font-medium text-destructive">
                <AlertCircle class="size-3.5 shrink-0" />
                <span>{{ getFieldError('longitude') }}</span>
              </p>
            </div>
          </div>

          <div class="space-y-1.5">
            <UiLabel for="biz-form-phone">
              Phone Number <span class="text-destructive">*</span>
            </UiLabel>
            <UiInput
              id="biz-form-phone"
              v-model="form.phone"
              type="tel"
              placeholder="+855 63 965 222"
              :class="getFieldError('phone') ? 'border-destructive focus-visible:border-destructive' : ''"
              @input="clearLocalError('phone')"
            />
            <p v-if="getFieldError('phone')" class="flex items-center gap-1 text-xs font-medium text-destructive">
              <AlertCircle class="size-3.5 shrink-0" />
              <span>{{ getFieldError('phone') }}</span>
            </p>
          </div>

          <div class="space-y-1.5">
            <UiLabel for="biz-form-website">
              Website <span class="text-destructive">*</span>
            </UiLabel>
            <UiInput
              id="biz-form-website"
              v-model="form.website"
              type="url"
              placeholder="https://angkorriverside.example.kh"
              :class="getFieldError('website') ? 'border-destructive focus-visible:border-destructive' : ''"
              @input="clearLocalError('website')"
            />
            <p v-if="getFieldError('website')" class="flex items-center gap-1 text-xs font-medium text-destructive">
              <AlertCircle class="size-3.5 shrink-0" />
              <span>{{ getFieldError('website') }}</span>
            </p>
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

            <p v-if="getFieldError('images')" class="flex items-center gap-1 text-xs font-medium text-destructive">
              <AlertCircle class="size-3.5 shrink-0" />
              <span>{{ getFieldError('images') }}</span>
            </p>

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
