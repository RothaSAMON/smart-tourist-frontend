<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue'
import {
  AlertCircle,
  ArrowUpRight,
  Building2,
  Calendar,
  CalendarCheck2,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  DollarSign,
  ExternalLink,
  Globe,
  Loader2,
  LogIn,
  Mail,
  MapPin,
  MessageSquare,
  Phone,
  RefreshCw,
  User,
  Users,
  XCircle,
} from '@lucide/vue'
import { isForbiddenError } from '@/composables/usePermissions'
import type { ApiPaginationMeta } from '@/types/attraction-api'
import type { ApiBooking, BookingScope, BookingStatus } from '@/types/booking-api'

useHead({
  title: 'Bookings — RokMerl',
})

const { t } = useI18n()
const { isAuthenticated } = useAuth()
const {
  isPrivilegedRole,
  canCreateBusinesses,
  canEditBusinesses,
} = usePermissions()
const {
  fetchBookings,
  fetchOwnerBookings,
  confirmBooking,
  cancelBooking,
} = useBookingsApi()

const isBusinessOwnerOrAdmin = computed(
  () =>
    canCreateBusinesses.value ||
    canEditBusinesses.value ||
    isPrivilegedRole.value,
)

const activeScope = ref<BookingScope>('mine')
const activeStatus = ref<BookingStatus | ''>('')
const bookings = ref<ApiBooking[]>([])
const paginationMeta = ref<ApiPaginationMeta | null>(null)
const currentPage = ref(1)
const isLoading = ref(true)
const errorMessage = ref('')
const actionBanner = ref('')
const noticeMessage = ref('')

// Confirm modal (Owner / Admin)
const confirmDialogOpen = ref(false)
const confirmingTarget = ref<ApiBooking | null>(null)
const isConfirming = ref(false)
const confirmForm = reactive({
  total_price: '',
  owner_notes: '',
})

// Cancel modal (Customer or Owner)
const cancelDialogOpen = ref(false)
const cancellingTarget = ref<ApiBooking | null>(null)
const isCancelling = ref(false)
const cancelOwnerNotes = ref('')

const statusFilters = computed<{ value: BookingStatus | ''; label: string }[]>(() => [
  { value: '', label: t('favorites.all') },
  { value: 'pending', label: t('bookings.statusPending') },
  { value: 'confirmed', label: t('bookings.statusConfirmed') },
  { value: 'cancelled', label: t('bookings.statusCancelled') },
])

const pageNumbers = computed(() => {
  const last = paginationMeta.value?.last_page ?? 1
  return Array.from({ length: last }, (_, idx) => idx + 1)
})

function showBanner(msg: string) {
  actionBanner.value = msg
  setTimeout(() => {
    if (actionBanner.value === msg) actionBanner.value = ''
  }, 4000)
}

function showNotice(msg: string) {
  noticeMessage.value = msg
  setTimeout(() => {
    if (noticeMessage.value === msg) noticeMessage.value = ''
  }, 4500)
}

async function loadBookings(page = currentPage.value) {
  if (!isAuthenticated.value) {
    bookings.value = []
    paginationMeta.value = null
    isLoading.value = false
    return
  }

  isLoading.value = true
  errorMessage.value = ''
  try {
    const res =
      activeScope.value === 'received'
        ? await fetchOwnerBookings({
            status: activeStatus.value || undefined,
            page,
            per_page: 10,
          })
        : await fetchBookings({
            scope: 'mine',
            status: activeStatus.value || undefined,
            page,
            per_page: 10,
          })
    bookings.value = res.items
    paginationMeta.value = res.meta
    currentPage.value = res.meta?.current_page ?? page
  } catch (err) {
    const fetchErr = err as { data?: { message?: string }; message?: string }
    errorMessage.value =
      fetchErr?.data?.message ||
      fetchErr?.message ||
      'Unable to load bookings from the server.'
  } finally {
    isLoading.value = false
  }
}

function goToPage(page: number) {
  if (
    !paginationMeta.value ||
    page < 1 ||
    page > paginationMeta.value.last_page ||
    page === currentPage.value
  ) {
    return
  }
  loadBookings(page)
  if (import.meta.client) {
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }
}

function openConfirmModal(booking: ApiBooking) {
  confirmingTarget.value = booking
  const existingPrice = Number(booking.total_price ?? 0)
  confirmForm.total_price = existingPrice > 0 ? String(existingPrice) : ''
  confirmForm.owner_notes = booking.owner_notes || ''
  confirmDialogOpen.value = true
}

async function handleConfirmBooking() {
  if (!confirmingTarget.value || isConfirming.value) return
  isConfirming.value = true
  try {
    const rawPrice = String(confirmForm.total_price ?? '').trim()
    const parsedPrice = rawPrice !== '' ? Number(rawPrice) : undefined
    await confirmBooking(confirmingTarget.value.id, {
      total_price:
        parsedPrice !== undefined && Number.isFinite(parsedPrice)
          ? parsedPrice
          : undefined,
      owner_notes: String(confirmForm.owner_notes ?? ''),
    })
    confirmDialogOpen.value = false
    confirmingTarget.value = null
    showBanner(t('bookings.confirmedBanner'))
    await loadBookings(currentPage.value)
  } catch (err) {
    confirmDialogOpen.value = false
    if (isForbiddenError(err)) {
      showNotice("You don't have permission to confirm this booking.")
    } else {
      const fetchErr = err as { data?: { message?: string }; message?: string }
      showNotice(
        fetchErr?.data?.message ||
          fetchErr?.message ||
          'Failed to confirm booking.',
      )
    }
  } finally {
    isConfirming.value = false
  }
}

function openCancelModal(booking: ApiBooking) {
  cancellingTarget.value = booking
  cancelOwnerNotes.value = ''
  cancelDialogOpen.value = true
}

async function handleCancelBooking() {
  if (!cancellingTarget.value || isCancelling.value) return
  isCancelling.value = true
  try {
    await cancelBooking(cancellingTarget.value.id, {
      owner_notes:
        activeScope.value === 'received' ? cancelOwnerNotes.value : undefined,
    })
    cancelDialogOpen.value = false
    cancellingTarget.value = null
    showBanner(t('bookings.cancelledBanner'))
    await loadBookings(currentPage.value)
  } catch (err) {
    cancelDialogOpen.value = false
    const fetchErr = err as { data?: { message?: string }; message?: string }
    showNotice(
      fetchErr?.data?.message ||
        fetchErr?.message ||
        'Failed to cancel booking.',
    )
  } finally {
    isCancelling.value = false
  }
}

function formatDate(value?: string | null): string {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return date.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}

function formatPrice(value?: number | string | null): string {
  const num = Number(value ?? 0)
  if (!Number.isFinite(num) || num <= 0) return t('bookings.priceTbd')
  return `$${num.toLocaleString('en-US', {
    minimumFractionDigits: num % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  })}`
}

function getStatusBadgeClass(status: BookingStatus): string {
  if (status === 'confirmed') {
    return 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800/60 dark:bg-emerald-950/50 dark:text-emerald-300'
  }
  if (status === 'cancelled') {
    return 'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-800/60 dark:bg-rose-950/50 dark:text-rose-300'
  }
  return 'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-800/60 dark:bg-amber-950/50 dark:text-amber-300'
}

function getStatusLabel(status: BookingStatus): string {
  if (status === 'confirmed') return t('bookings.statusConfirmed')
  if (status === 'cancelled') return t('bookings.statusCancelled')
  return t('bookings.statusPending')
}

function getCustomerName(b: ApiBooking): string {
  return b.contact_name || b.user?.name || b.customer?.name || 'Customer'
}

function getCustomerPhone(b: ApiBooking): string {
  return b.contact_phone || b.user?.phone || b.customer?.phone || ''
}

function getCustomerEmail(b: ApiBooking): string {
  return b.contact_email || b.user?.email || b.customer?.email || ''
}

watch([activeScope, activeStatus], () => {
  currentPage.value = 1
  loadBookings(1)
})

onMounted(() => {
  if (isBusinessOwnerOrAdmin.value) {
    activeScope.value = 'received'
  }
  loadBookings(1)
})
</script>

<template>
  <div class="min-h-screen bg-background text-foreground">
    <LayoutAppNavbar variant="solid" />

    <CommonPageHeroBanner
      :title="$t('bookings.heroTitle')"
      :accent-word="$t('bookings.heroAccent')"
      :subtitle="$t('bookings.heroSubtitle')"
      back-to="/profile"
      :back-label="$t('settings.backToProfile')"
    />

    <main class="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
      <!-- Guest Prompt -->
      <div
        v-if="!isAuthenticated"
        class="flex flex-col items-center justify-center rounded-2xl border border-border bg-muted/30 px-6 py-16 text-center"
      >
        <LogIn class="size-9 text-muted-foreground" />
        <h2 class="mt-3 text-lg font-bold">{{ $t('bookings.guestTitle') }}</h2>
        <p class="mt-1 max-w-sm text-sm text-muted-foreground">
          {{ $t('bookings.guestSubtitle') }}
        </p>
        <NuxtLink to="/auth/login" class="mt-5">
          <UiButton variant="brand" size="sm" class="px-6 font-semibold">
            {{ $t('nav.login') }}
          </UiButton>
        </NuxtLink>
      </div>

      <div v-else class="space-y-6">
        <!-- Banners -->
        <div
          v-if="actionBanner"
          class="flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-800 dark:border-emerald-800/60 dark:bg-emerald-950/40 dark:text-emerald-300"
        >
          <CheckCircle2 class="size-4 shrink-0" />
          <span>{{ actionBanner }}</span>
        </div>

        <div
          v-if="noticeMessage"
          role="alert"
          class="flex items-center gap-2 rounded-2xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-xs font-semibold text-destructive"
        >
          <AlertCircle class="size-4 shrink-0" />
          <span>{{ noticeMessage }}</span>
        </div>

        <!-- Scope Switcher + Status Filters -->
        <div class="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div
            v-if="isBusinessOwnerOrAdmin"
            class="inline-flex rounded-xl bg-muted/70 p-1"
          >
            <button
              type="button"
              class="inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-all sm:text-sm"
              :class="
                activeScope === 'received'
                  ? 'bg-brand-lime text-brand-lime-foreground shadow-2xs'
                  : 'text-muted-foreground hover:text-foreground'
              "
              @click="activeScope = 'received'"
            >
              <Building2 class="size-3.5" />
              {{ $t('bookings.incomingTab') }}
            </button>
            <button
              type="button"
              class="inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-all sm:text-sm"
              :class="
                activeScope === 'mine'
                  ? 'bg-brand-lime text-brand-lime-foreground shadow-2xs'
                  : 'text-muted-foreground hover:text-foreground'
              "
              @click="activeScope = 'mine'"
            >
              <CalendarCheck2 class="size-3.5" />
              {{ $t('bookings.myBookingsTab') }}
            </button>
          </div>
          <h2 v-else class="text-lg font-bold tracking-tight">
            {{ $t('bookings.myBookingsTab') }}
          </h2>

          <!-- Status Filter Pills -->
          <div class="flex flex-wrap items-center gap-1.5">
            <UiButton
              v-for="pill in statusFilters"
              :key="pill.value || 'all'"
              size="sm"
              :variant="activeStatus === pill.value ? 'brand' : 'outline'"
              class="h-8 rounded-full px-3.5 text-xs font-semibold"
              @click="activeStatus = pill.value"
            >
              {{ pill.label }}
            </UiButton>
          </div>
        </div>

        <!-- Error State -->
        <div
          v-if="errorMessage"
          class="flex flex-col items-center rounded-2xl border border-destructive/30 bg-destructive/10 px-6 py-10 text-center"
        >
          <AlertCircle class="size-7 text-destructive" />
          <p class="mt-2.5 text-sm font-semibold text-destructive">
            {{ errorMessage }}
          </p>
          <UiButton variant="brand" size="sm" class="mt-4" @click="loadBookings(currentPage)">
            <RefreshCw class="size-3.5" />
            {{ $t('common.retry') }}
          </UiButton>
        </div>

        <!-- Loading Skeleton -->
        <div v-else-if="isLoading" class="space-y-4">
          <UiCard v-for="n in 3" :key="n">
            <UiCardHeader class="space-y-3 pb-3">
              <div class="flex items-center justify-between gap-2">
                <div class="flex items-center gap-2">
                  <UiSkeleton class="h-5 w-20 rounded-full" />
                  <UiSkeleton class="h-5 w-28 rounded-full" />
                </div>
                <UiSkeleton class="h-5 w-20 rounded-md" />
              </div>
              <UiSkeleton class="h-6 w-2/3 rounded-md" />
            </UiCardHeader>
            <UiCardContent class="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <UiSkeleton class="h-14 rounded-xl" />
              <UiSkeleton class="h-14 rounded-xl" />
              <UiSkeleton class="h-14 rounded-xl" />
            </UiCardContent>
            <UiCardFooter class="justify-end gap-2 border-t border-border/60 pt-3">
              <UiSkeleton class="h-8 w-24 rounded-full" />
              <UiSkeleton class="h-8 w-28 rounded-full" />
            </UiCardFooter>
          </UiCard>
        </div>

        <!-- Bookings List -->
        <div v-else-if="bookings.length > 0" class="space-y-4">
          <UiCard v-for="booking in bookings" :key="booking.id">
            <UiCardHeader class="pb-3">
              <div class="flex flex-wrap items-start justify-between gap-3">
                <div class="space-y-1.5">
                  <div class="flex flex-wrap items-center gap-2">
                    <span
                      class="inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold"
                      :class="getStatusBadgeClass(booking.status)"
                    >
                      {{ getStatusLabel(booking.status) }}
                    </span>
                    <span class="text-xs font-medium text-muted-foreground">
                      #{{ booking.id }}
                    </span>
                  </div>

                  <div class="flex flex-wrap items-center gap-2">
                    <NuxtLink
                      v-if="booking.business?.id"
                      :to="`/businesses/${booking.business.id}`"
                      class="inline-flex items-center gap-1.5 text-lg font-bold tracking-tight text-foreground hover:underline"
                    >
                      <span>{{ booking.business.name }}</span>
                      <ArrowUpRight class="size-4 text-muted-foreground" />
                    </NuxtLink>
                    <span v-else class="text-lg font-bold tracking-tight">
                      Business #{{ booking.business_id }}
                    </span>
                  </div>
                </div>

                <!-- Agreed Price Pill -->
                <div class="rounded-2xl bg-muted/60 px-3.5 py-2 text-right">
                  <p class="text-[11px] font-medium text-muted-foreground">
                    {{ $t('bookings.agreedPrice') }}
                  </p>
                  <p class="text-sm font-bold text-foreground">
                    {{ formatPrice(booking.total_price) }}
                  </p>
                </div>
              </div>
            </UiCardHeader>

            <UiCardContent class="space-y-4">
              <!-- Key Booking Info -->
              <div class="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div class="flex items-center gap-2.5 rounded-xl bg-muted/40 px-3.5 py-2.5">
                  <Calendar class="size-4 shrink-0 text-muted-foreground" />
                  <div class="min-w-0">
                    <p class="text-[11px] text-muted-foreground">
                      {{ $t('bookings.bookingDate') }}
                    </p>
                    <p class="truncate text-xs font-semibold text-foreground">
                      {{ formatDate(booking.booking_date) }}
                    </p>
                  </div>
                </div>

                <div class="flex items-center gap-2.5 rounded-xl bg-muted/40 px-3.5 py-2.5">
                  <Users class="size-4 shrink-0 text-muted-foreground" />
                  <div class="min-w-0">
                    <p class="text-[11px] text-muted-foreground">
                      {{ $t('bookings.people') }}
                    </p>
                    <p class="truncate text-xs font-semibold text-foreground">
                      {{ booking.people }}
                    </p>
                  </div>
                </div>

                <div class="flex items-center gap-2.5 rounded-xl bg-muted/40 px-3.5 py-2.5">
                  <DollarSign class="size-4 shrink-0 text-muted-foreground" />
                  <div class="min-w-0">
                    <p class="text-[11px] text-muted-foreground">
                      {{ $t('bookings.totalPrice') }}
                    </p>
                    <p class="truncate text-xs font-semibold text-foreground">
                      {{ formatPrice(booking.total_price) }}
                    </p>
                  </div>
                </div>
              </div>

              <!-- Owner View: Customer Contact Box (for phone/email follow-up) -->
              <div
                v-if="activeScope === 'received'"
                class="rounded-2xl border border-border/80 bg-surface-sky/50 p-4"
              >
                <p class="mb-2.5 text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                  {{ $t('bookings.customerContact') }}
                </p>
                <div class="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs">
                  <span class="inline-flex items-center gap-1.5 font-semibold text-foreground">
                    <User class="size-3.5 text-muted-foreground" />
                    {{ getCustomerName(booking) }}
                  </span>
                  <a
                    v-if="getCustomerPhone(booking)"
                    :href="`tel:${getCustomerPhone(booking)}`"
                    class="inline-flex items-center gap-1.5 font-semibold text-emerald-700 underline underline-offset-4 hover:text-emerald-800 dark:text-emerald-400"
                  >
                    <Phone class="size-3.5" />
                    {{ getCustomerPhone(booking) }}
                  </a>
                  <a
                    v-if="getCustomerEmail(booking)"
                    :href="`mailto:${getCustomerEmail(booking)}`"
                    class="inline-flex items-center gap-1.5 text-foreground/85 underline underline-offset-4 hover:text-foreground"
                  >
                    <Mail class="size-3.5 text-muted-foreground" />
                    {{ getCustomerEmail(booking) }}
                  </a>
                </div>
              </div>

              <!-- Customer View: Business & Owner Contact Box -->
              <div
                v-else-if="booking.business"
                class="rounded-2xl border border-border/80 bg-muted/25 p-4"
              >
                <p class="mb-2.5 text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                  {{ $t('bookings.businessContact') }}
                </p>
                <div class="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs">
                  <a
                    v-if="booking.business.phone"
                    :href="`tel:${booking.business.phone}`"
                    class="inline-flex items-center gap-1.5 font-semibold text-emerald-700 underline underline-offset-4 hover:text-emerald-800 dark:text-emerald-400"
                  >
                    <Phone class="size-3.5" />
                    {{ booking.business.phone }}
                  </a>
                  <span
                    v-if="booking.business.address"
                    class="inline-flex items-center gap-1.5 text-muted-foreground"
                  >
                    <MapPin class="size-3.5 shrink-0" />
                    {{ booking.business.address }}
                  </span>
                  <a
                    v-if="booking.business.website"
                    :href="booking.business.website"
                    target="_blank"
                    rel="noopener noreferrer"
                    class="inline-flex items-center gap-1 font-medium text-foreground underline underline-offset-4"
                  >
                    <Globe class="size-3.5" />
                    {{ $t('home.visitWebsite') }}
                    <ExternalLink class="size-3" />
                  </a>
                  <span
                    v-if="booking.business.owner?.name"
                    class="inline-flex items-center gap-1.5 text-muted-foreground"
                  >
                    <User class="size-3.5" />
                    {{ booking.business.owner.name }}
                    <template v-if="booking.business.owner.phone">
                      · {{ booking.business.owner.phone }}
                    </template>
                  </span>
                </div>
              </div>

              <!-- Customer Notes & Owner Notes -->
              <div v-if="booking.notes || booking.owner_notes" class="space-y-2 text-xs">
                <div
                  v-if="booking.notes"
                  class="flex items-start gap-2 rounded-xl bg-muted/35 px-3.5 py-2.5"
                >
                  <MessageSquare class="mt-0.5 size-3.5 shrink-0 text-muted-foreground" />
                  <div>
                    <p class="font-semibold text-foreground">
                      {{ $t('bookings.customerNotes') }}
                    </p>
                    <p class="mt-0.5 whitespace-pre-line text-muted-foreground">
                      {{ booking.notes }}
                    </p>
                  </div>
                </div>

                <div
                  v-if="booking.owner_notes"
                  class="flex items-start gap-2 rounded-xl border border-emerald-200/70 bg-emerald-50/60 px-3.5 py-2.5 dark:border-emerald-800/50 dark:bg-emerald-950/30"
                >
                  <CheckCircle2 class="mt-0.5 size-3.5 shrink-0 text-emerald-600" />
                  <div>
                    <p class="font-semibold text-foreground">
                      {{ $t('bookings.ownerNotes') }}
                    </p>
                    <p class="mt-0.5 whitespace-pre-line text-muted-foreground">
                      {{ booking.owner_notes }}
                    </p>
                  </div>
                </div>
              </div>
            </UiCardContent>

            <!-- Action Footer -->
            <UiCardFooter
              v-if="booking.status !== 'cancelled'"
              class="flex-wrap justify-between gap-2 border-t border-border/60 pt-3"
            >
              <a
                v-if="activeScope === 'received' && getCustomerPhone(booking)"
                :href="`tel:${getCustomerPhone(booking)}`"
              >
                <UiButton variant="outline" size="sm" class="h-8 gap-1.5 text-xs font-semibold">
                  <Phone class="size-3.5" />
                  {{ $t('bookings.callCustomer') }}
                </UiButton>
              </a>
              <span v-else />

              <div class="flex items-center gap-2">
                <!-- Owner Confirm Button (Pending only) -->
                <UiButton
                  v-if="activeScope === 'received' && booking.status === 'pending'"
                  variant="brand"
                  size="sm"
                  class="h-8 gap-1.5 text-xs font-semibold"
                  @click="openConfirmModal(booking)"
                >
                  <CheckCircle2 class="size-3.5" />
                  {{ $t('bookings.confirmBooking') }}
                </UiButton>

                <!-- Cancel Button (Customer while pending, or Owner while pending/confirmed) -->
                <UiButton
                  v-if="booking.status === 'pending' || activeScope === 'received'"
                  variant="outline"
                  size="sm"
                  class="h-8 gap-1.5 text-xs font-semibold text-destructive hover:bg-destructive/10 hover:text-destructive"
                  @click="openCancelModal(booking)"
                >
                  <XCircle class="size-3.5" />
                  {{ $t('bookings.cancelBooking') }}
                </UiButton>
              </div>
            </UiCardFooter>
          </UiCard>

          <!-- Pagination -->
          <nav
            v-if="paginationMeta && paginationMeta.last_page > 1"
            aria-label="Bookings pagination"
            class="flex items-center justify-center gap-2 pt-4"
          >
            <UiButton
              variant="outline"
              size="sm"
              :disabled="currentPage <= 1"
              @click="goToPage(currentPage - 1)"
            >
              <ChevronLeft class="size-4" />
              {{ $t('common.previous') }}
            </UiButton>

            <UiButton
              v-for="page in pageNumbers"
              :key="page"
              size="sm"
              :variant="page === currentPage ? 'brand' : 'outline'"
              class="min-w-9 px-3 font-semibold"
              @click="goToPage(page)"
            >
              {{ page }}
            </UiButton>

            <UiButton
              variant="outline"
              size="sm"
              :disabled="currentPage >= paginationMeta.last_page"
              @click="goToPage(currentPage + 1)"
            >
              {{ $t('common.next') }}
              <ChevronRight class="size-4" />
            </UiButton>
          </nav>
        </div>

        <!-- Empty State -->
        <div
          v-else
          class="flex flex-col items-center rounded-2xl border border-dashed border-border py-16 text-center"
        >
          <CalendarCheck2 class="size-8 text-muted-foreground/60" />
          <p class="mt-3 text-base font-semibold">
            {{
              activeScope === 'received'
                ? $t('bookings.emptyIncomingTitle')
                : $t('bookings.emptyMineTitle')
            }}
          </p>
          <p class="mt-1 max-w-sm text-sm text-muted-foreground">
            {{
              activeScope === 'received'
                ? $t('bookings.emptyIncomingSubtitle')
                : $t('bookings.emptyMineSubtitle')
            }}
          </p>
          <NuxtLink v-if="activeScope === 'mine'" to="/business" class="mt-5">
            <UiButton variant="brand" size="sm" class="font-semibold">
              {{ $t('home.viewAllBusinesses') }}
            </UiButton>
          </NuxtLink>
        </div>
      </div>
    </main>

    <!-- Owner Confirm Booking Dialog -->
    <UiAlertDialog v-model:open="confirmDialogOpen">
      <UiAlertDialogContent>
        <UiAlertDialogHeader>
          <UiAlertDialogTitle>{{ $t('bookings.confirmDialogTitle') }}</UiAlertDialogTitle>
          <UiAlertDialogDescription>
            {{ $t('bookings.confirmDialogSubtitle') }}
          </UiAlertDialogDescription>
        </UiAlertDialogHeader>

        <div class="space-y-3 py-2">
          <div class="space-y-1.5">
            <UiLabel for="confirm-price">{{ $t('bookings.agreedPriceUsd') }}</UiLabel>
            <UiInput
              id="confirm-price"
              v-model="confirmForm.total_price"
              type="number"
              min="0"
              step="0.01"
              placeholder="e.g. 45.00"
            />
          </div>

          <div class="space-y-1.5">
            <UiLabel for="confirm-notes">{{ $t('bookings.ownerNotes') }}</UiLabel>
            <UiTextarea
              id="confirm-notes"
              v-model="confirmForm.owner_notes"
              rows="3"
              :placeholder="$t('bookings.ownerNotesPlaceholder')"
            />
          </div>
        </div>

        <UiAlertDialogFooter>
          <UiAlertDialogCancel :disabled="isConfirming">
            {{ $t('common.cancel') }}
          </UiAlertDialogCancel>
          <UiButton
            variant="brand"
            class="gap-1.5 font-semibold"
            :disabled="isConfirming"
            @click="handleConfirmBooking"
          >
            <Loader2 v-if="isConfirming" class="size-4 animate-spin" />
            <CheckCircle2 v-else class="size-4" />
            {{ $t('bookings.confirmBooking') }}
          </UiButton>
        </UiAlertDialogFooter>
      </UiAlertDialogContent>
    </UiAlertDialog>

    <!-- Cancel Booking Dialog -->
    <UiAlertDialog v-model:open="cancelDialogOpen">
      <UiAlertDialogContent>
        <UiAlertDialogHeader>
          <UiAlertDialogTitle>{{ $t('bookings.cancelDialogTitle') }}</UiAlertDialogTitle>
          <UiAlertDialogDescription>
            {{ $t('bookings.cancelDialogSubtitle') }}
          </UiAlertDialogDescription>
        </UiAlertDialogHeader>

        <div v-if="activeScope === 'received'" class="space-y-1.5 py-2">
          <UiLabel for="cancel-notes">{{ $t('bookings.ownerNotes') }}</UiLabel>
          <UiTextarea
            id="cancel-notes"
            v-model="cancelOwnerNotes"
            rows="2"
            :placeholder="$t('bookings.cancelNotesPlaceholder')"
          />
        </div>

        <UiAlertDialogFooter>
          <UiAlertDialogCancel :disabled="isCancelling">
            {{ $t('common.cancel') }}
          </UiAlertDialogCancel>
          <UiButton
            variant="default"
            class="bg-destructive text-white hover:bg-destructive/90"
            :disabled="isCancelling"
            @click="handleCancelBooking"
          >
            <Loader2 v-if="isCancelling" class="size-4 animate-spin" />
            {{ $t('bookings.cancelBooking') }}
          </UiButton>
        </UiAlertDialogFooter>
      </UiAlertDialogContent>
    </UiAlertDialog>

    <LayoutAppFooter />
  </div>
</template>
