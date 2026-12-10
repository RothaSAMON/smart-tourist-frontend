<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import {
  AlertCircle,
  CalendarCheck2,
  CheckCircle2,
  Loader2,
  MapPin,
  Phone,
  Send,
  Users,
} from '@lucide/vue'
import type { ApiBusiness } from '@/types/business-api'

const open = defineModel<boolean>('open', { required: true })

const props = defineProps<{
  business: ApiBusiness | null
}>()

const emit = defineEmits<{
  submitted: []
}>()

const { user: authUser } = useAuth()
const { createBooking } = useBookingsApi()

const todayStr = computed(() => {
  const now = new Date()
  const y = now.getFullYear()
  const m = String(now.getMonth() + 1).padStart(2, '0')
  const d = String(now.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
})

const form = reactive({
  booking_date: '',
  people: 2,
  contact_name: '',
  contact_phone: '',
  contact_email: '',
  notes: '',
})

const isSubmitting = ref(false)
const errorMessage = ref('')
const isSuccess = ref(false)

function resetForm() {
  form.booking_date = todayStr.value
  form.people = 2
  form.contact_name = authUser.value?.name || ''
  form.contact_phone = authUser.value?.phone || ''
  form.contact_email = authUser.value?.email || ''
  form.notes = ''
  errorMessage.value = ''
  fieldErrors.value = {}
  isSuccess.value = false
}

const fieldErrors = ref<Record<string, string>>({})

function clearFieldError(field: string) {
  if (fieldErrors.value[field]) {
    const next = { ...fieldErrors.value }
    delete next[field]
    fieldErrors.value = next
  }
}

watch(
  open,
  (isOpen) => {
    if (isOpen) {
      resetForm()
    }
  },
  { immediate: true },
)

async function handleSubmit() {
  if (!props.business || isSubmitting.value) return
  errorMessage.value = ''
  const errors: Record<string, string> = {}

  if (!form.booking_date) {
    errors.booking_date = 'Please select a booking date.'
  }
  const peopleNum = Number(form.people)
  if (!Number.isFinite(peopleNum) || peopleNum < 1) {
    errors.people = 'Please enter at least 1 person.'
  }
  if (form.contact_email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.contact_email.trim())) {
    errors.contact_email = 'Please enter a valid email address.'
  }

  if (Object.keys(errors).length > 0) {
    fieldErrors.value = errors
    return
  }

  fieldErrors.value = {}
  isSubmitting.value = true
  try {
    await createBooking({
      business_id: props.business.id,
      booking_date: form.booking_date,
      people: Math.floor(peopleNum),
      contact_name: form.contact_name,
      contact_phone: form.contact_phone,
      contact_email: form.contact_email,
      notes: form.notes,
    })
    isSuccess.value = true
    emit('submitted')
  } catch (err) {
    const fetchErr = err as {
      data?: { message?: string; errors?: Record<string, string[]> }
      message?: string
    }
    if (fetchErr?.data?.errors) {
      const next: Record<string, string> = {}
      for (const [k, v] of Object.entries(fetchErr.data.errors)) {
        if (v?.[0]) next[k] = v[0]
      }
      fieldErrors.value = next
    }
    const firstFieldError = fetchErr?.data?.errors
      ? Object.values(fetchErr.data.errors)[0]?.[0]
      : undefined
    errorMessage.value =
      firstFieldError ||
      fetchErr?.data?.message ||
      fetchErr?.message ||
      'Unable to submit booking request. Please try again.'
  } finally {
    isSubmitting.value = false
  }
}
</script>

<template>
  <UiSheet v-model:open="open">
    <UiSheetContent side="right" class="w-full sm:max-w-lg">
      <UiSheetHeader class="border-b border-border/70 pb-4">
        <UiSheetTitle class="flex items-center gap-2">
          <CalendarCheck2 class="size-5 text-foreground" />
          {{ $t('bookings.requestTitle') }}
        </UiSheetTitle>
        <UiSheetDescription>
          {{ $t('bookings.requestSubtitle') }}
        </UiSheetDescription>
      </UiSheetHeader>

      <!-- Success State -->
      <div
        v-if="isSuccess"
        class="flex flex-1 flex-col items-center justify-center px-6 py-12 text-center"
      >
        <span
          class="flex size-14 items-center justify-center rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
        >
          <CheckCircle2 class="size-8" />
        </span>
        <h3 class="mt-4 text-lg font-bold text-foreground">
          {{ $t('bookings.requestSentTitle') }}
        </h3>
        <p class="mt-1.5 max-w-sm text-sm text-muted-foreground">
          {{ $t('bookings.requestSentSubtitle', { name: business?.name || '' }) }}
        </p>

        <div class="mt-6 flex flex-wrap items-center justify-center gap-2.5">
          <NuxtLink to="/bookings" @click="open = false">
            <UiButton variant="brand" size="sm" class="px-5 font-semibold">
              {{ $t('bookings.viewMyBookings') }}
            </UiButton>
          </NuxtLink>
          <UiButton variant="outline" size="sm" @click="open = false">
            {{ $t('common.cancel') }}
          </UiButton>
        </div>
      </div>

      <!-- Booking Request Form -->
      <form
        v-else
        class="flex flex-1 flex-col overflow-hidden"
        novalidate
        @submit.prevent="handleSubmit"
      >
        <div class="flex-1 space-y-4 overflow-y-auto px-5 py-4">
          <!-- Business Summary Pill -->
          <div
            v-if="business"
            class="rounded-2xl border border-border/80 bg-muted/35 p-3.5"
          >
            <div class="flex items-center gap-2">
              <UiBadge variant="brand" class="text-[11px] font-semibold">
                {{ business.category }}
              </UiBadge>
              <UiBadge v-if="business.province?.name" variant="secondary" class="text-[11px]">
                {{ business.province.name }}
              </UiBadge>
            </div>
            <p class="mt-1.5 text-sm font-bold text-foreground">
              {{ business.name }}
            </p>
            <div class="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
              <span v-if="business.phone" class="inline-flex items-center gap-1">
                <Phone class="size-3" />
                {{ business.phone }}
              </span>
              <span v-if="business.address" class="inline-flex items-center gap-1">
                <MapPin class="size-3" />
                <span class="truncate">{{ business.address }}</span>
              </span>
            </div>
          </div>

          <!-- Error Alert -->
          <div
            v-if="errorMessage"
            role="alert"
            class="flex items-start gap-2 rounded-xl border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 text-xs font-medium text-destructive"
          >
            <AlertCircle class="mt-0.5 size-4 shrink-0" />
            <span>{{ errorMessage }}</span>
          </div>

          <!-- Date & People -->
          <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div class="space-y-1.5">
              <UiLabel for="booking-date">
                {{ $t('bookings.bookingDate') }} <span class="text-destructive">*</span>
              </UiLabel>
              <UiInput
                id="booking-date"
                v-model="form.booking_date"
                type="date"
                :min="todayStr"
                :class="fieldErrors.booking_date ? 'border-destructive focus-visible:border-destructive' : ''"
                @input="clearFieldError('booking_date')"
              />
              <p v-if="fieldErrors.booking_date" class="flex items-center gap-1 text-xs font-medium text-destructive">
                <AlertCircle class="size-3.5 shrink-0" />
                <span>{{ fieldErrors.booking_date }}</span>
              </p>
            </div>

            <div class="space-y-1.5">
              <UiLabel for="booking-people">
                {{ $t('bookings.people') }} <span class="text-destructive">*</span>
              </UiLabel>
              <div class="relative">
                <Users class="pointer-events-none absolute top-3 left-3 size-4 text-muted-foreground" />
                <UiInput
                  id="booking-people"
                  v-model.number="form.people"
                  type="number"
                  min="1"
                  max="200"
                  class="pl-9"
                  :class="fieldErrors.people ? 'border-destructive focus-visible:border-destructive' : ''"
                  @input="clearFieldError('people')"
                />
              </div>
              <p v-if="fieldErrors.people" class="flex items-center gap-1 text-xs font-medium text-destructive">
                <AlertCircle class="size-3.5 shrink-0" />
                <span>{{ fieldErrors.people }}</span>
              </p>
            </div>
          </div>

          <UiSeparator />

          <!-- Contact Details (for owner follow-up by phone/email) -->
          <p class="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
            {{ $t('bookings.contactDetails') }}
          </p>

          <div class="space-y-1.5">
            <UiLabel for="booking-contact-name">{{ $t('settings.fullName') }}</UiLabel>
            <UiInput
              id="booking-contact-name"
              v-model="form.contact_name"
              placeholder="e.g. Sokha Chan"
            />
          </div>

          <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div class="space-y-1.5">
              <UiLabel for="booking-contact-phone">{{ $t('settings.phoneNumber') }}</UiLabel>
              <UiInput
                id="booking-contact-phone"
                v-model="form.contact_phone"
                type="tel"
                placeholder="+855 12 999 888"
              />
            </div>

            <div class="space-y-1.5">
              <UiLabel for="booking-contact-email">{{ $t('settings.emailAddress') }}</UiLabel>
              <UiInput
                id="booking-contact-email"
                v-model="form.contact_email"
                type="email"
                placeholder="you@example.com"
                :class="fieldErrors.contact_email ? 'border-destructive focus-visible:border-destructive' : ''"
                @input="clearFieldError('contact_email')"
              />
              <p v-if="fieldErrors.contact_email" class="flex items-center gap-1 text-xs font-medium text-destructive">
                <AlertCircle class="size-3.5 shrink-0" />
                <span>{{ fieldErrors.contact_email }}</span>
              </p>
            </div>
          </div>

          <div class="space-y-1.5">
            <UiLabel for="booking-notes">{{ $t('bookings.notesLabel') }}</UiLabel>
            <UiTextarea
              id="booking-notes"
              v-model="form.notes"
              rows="3"
              :placeholder="$t('bookings.notesPlaceholder')"
            />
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
            {{ isSubmitting ? $t('common.saving') : $t('bookings.submitRequest') }}
          </UiButton>
        </UiSheetFooter>
      </form>
    </UiSheetContent>
  </UiSheet>
</template>
