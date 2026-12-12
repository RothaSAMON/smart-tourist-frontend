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

// Business owners only manage Incoming Requests; Customers only see My Bookings; Admin/Developer see both
const isBusinessOwner = computed(
  () =>
    !isPrivilegedRole.value &&
    (canCreateBusinesses.value || canEditBusinesses.value),
)
const canSeeIncoming = computed(
  () => isPrivilegedRole.value || isBusinessOwner.value,
)
const canSeeMine = computed(() => !isBusinessOwner.value)
const showScopeSwitcher = computed(
  () => canSeeIncoming.value && canSeeMine.value,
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

// Detail Sheet
const detailSheetOpen = ref(false)
const selectedBooking = ref<ApiBooking | null>(null)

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

const scopeCounts = reactive<{ received: number | null; mine: number | null }>({
  received: null,
  mine: null,
})

const statusCounts = reactive<Record<'' | BookingStatus, number | null>>({
  '': null,
  pending: null,
  confirmed: null,
  cancelled: null,
})

async function fetchCountFor(
  scope: 'received' | 'mine',
  status?: BookingStatus,
): Promise<number> {
  const res =
    scope === 'received'
      ? await fetchOwnerBookings({ status, page: 1, per_page: 1 })
      : await fetchBookings({ scope: 'mine', status, page: 1, per_page: 1 })
  return res.meta?.total ?? res.items.length
}

async function loadTabCounts() {
  if (!isAuthenticated.value) return
  try {
    if (showScopeSwitcher.value) {
      const [receivedCount, mineCount] = await Promise.all([
        fetchCountFor('received'),
        fetchCountFor('mine'),
      ])
      scopeCounts.received = receivedCount
      scopeCounts.mine = mineCount
    } else {
      const scope = activeScope.value
      const [allCount, pendingCount, confirmedCount, cancelledCount] =
        await Promise.all([
          fetchCountFor(scope),
          fetchCountFor(scope, 'pending'),
          fetchCountFor(scope, 'confirmed'),
          fetchCountFor(scope, 'cancelled'),
        ])
      statusCounts[''] = allCount
      statusCounts.pending = pendingCount
      statusCounts.confirmed = confirmedCount
      statusCounts.cancelled = cancelledCount
    }
  } catch {
    // Ignore transient count refresh errors
  }
}

function openDetails(booking: ApiBooking) {
  selectedBooking.value = booking
  detailSheetOpen.value = true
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

    const total = res.meta?.total ?? res.items.length
    if (activeStatus.value === '') {
      scopeCounts[activeScope.value] = total
    }
    statusCounts[activeStatus.value] = total

    // Keep detail sheet in sync if open
    if (selectedBooking.value) {
      const updated = res.items.find((b) => b.id === selectedBooking.value?.id)
      if (updated) selectedBooking.value = updated
    }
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
    await Promise.all([loadBookings(currentPage.value), loadTabCounts()])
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
    await Promise.all([loadBookings(currentPage.value), loadTabCounts()])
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

watch([canSeeIncoming, canSeeMine], () => {
  if (canSeeIncoming.value && !canSeeMine.value) {
    activeScope.value = 'received'
  } else if (!canSeeIncoming.value && canSeeMine.value) {
    activeScope.value = 'mine'
  }
})

onMounted(() => {
  activeScope.value = canSeeIncoming.value ? 'received' : 'mine'
  loadBookings(1)
  void loadTabCounts()
})
</script>

<template>
  <div class="min-h-screen bg-background text-foreground">
    <LayoutAppNavbar variant="solid" />

    <main class="mx-auto max-w-5xl px-4 pt-10 pb-16 sm:px-6 sm:pt-12 lg:px-8">
      <!-- Clean Editorial Header (No Cover Banner) -->
      <header class="mb-8">
        <p class="text-xs font-semibold tracking-wide text-brand-forest dark:text-brand-lime">
          {{
            activeScope === 'received' && !showScopeSwitcher
              ? $t('bookings.incomingTab')
              : 'Reservations & requests'
          }}
        </p>
        <h1 class="mt-1.5 text-4xl font-black tracking-tight text-foreground sm:text-5xl">
          {{ $t('bookings.navLabel') }}
        </h1>
        <p class="mt-3 max-w-xl text-sm leading-relaxed text-muted-foreground sm:text-base">
          {{ $t('bookings.heroSubtitle') }}
        </p>
      </header>

      <!-- Guest Prompt -->
      <div
        v-if="!isAuthenticated"
        class="flex flex-col items-center justify-center rounded-3xl border border-border bg-card px-6 py-16 text-center"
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

        <!-- Minimal Underline Tab Bar + Status Filters -->
        <div class="space-y-4">
          <div class="no-scrollbar flex items-center justify-between gap-4 overflow-x-auto border-b border-border">
            <!-- Scope Underline Tabs (when user has both Incoming & My Bookings) -->
            <div v-if="showScopeSwitcher" class="flex items-center gap-6">
              <button
                type="button"
                class="relative inline-flex shrink-0 items-center gap-2 pb-3 text-sm transition-colors"
                :class="
                  activeScope === 'received'
                    ? 'font-semibold text-foreground'
                    : 'font-medium text-muted-foreground hover:text-foreground'
                "
                @click="activeScope = 'received'"
              >
                <Building2 class="size-4" />
                <span>{{ $t('bookings.incomingTab') }}</span>
                <span
                  v-if="scopeCounts.received !== null"
                  class="rounded-md bg-muted px-1.5 py-0.5 text-[11px] font-semibold"
                  :class="activeScope === 'received' ? 'text-foreground' : 'text-muted-foreground'"
                >
                  {{ scopeCounts.received }}
                </span>
                <span
                  v-if="activeScope === 'received'"
                  class="absolute right-0 bottom-0 left-0 h-0.5 rounded-full bg-brand-forest dark:bg-brand-lime"
                />
              </button>

              <button
                type="button"
                class="relative inline-flex shrink-0 items-center gap-2 pb-3 text-sm transition-colors"
                :class="
                  activeScope === 'mine'
                    ? 'font-semibold text-foreground'
                    : 'font-medium text-muted-foreground hover:text-foreground'
                "
                @click="activeScope = 'mine'"
              >
                <CalendarCheck2 class="size-4" />
                <span>{{ $t('bookings.myBookingsTab') }}</span>
                <span
                  v-if="scopeCounts.mine !== null"
                  class="rounded-md bg-muted px-1.5 py-0.5 text-[11px] font-semibold"
                  :class="activeScope === 'mine' ? 'text-foreground' : 'text-muted-foreground'"
                >
                  {{ scopeCounts.mine }}
                </span>
                <span
                  v-if="activeScope === 'mine'"
                  class="absolute right-0 bottom-0 left-0 h-0.5 rounded-full bg-brand-forest dark:bg-brand-lime"
                />
              </button>
            </div>

            <!-- Single-Scope: Status Underline Tabs directly on the bar -->
            <div v-else class="flex items-center gap-6">
              <button
                v-for="pill in statusFilters"
                :key="pill.value || 'all'"
                type="button"
                class="relative inline-flex shrink-0 items-center gap-2 pb-3 text-sm transition-colors"
                :class="
                  activeStatus === pill.value
                    ? 'font-semibold text-foreground'
                    : 'font-medium text-muted-foreground hover:text-foreground'
                "
                @click="activeStatus = pill.value"
              >
                <span>{{ pill.label }}</span>
                <span
                  v-if="statusCounts[pill.value] !== null"
                  class="rounded-md bg-muted px-1.5 py-0.5 text-[11px] font-semibold"
                  :class="activeStatus === pill.value ? 'text-foreground' : 'text-muted-foreground'"
                >
                  {{ statusCounts[pill.value] }}
                </span>
                <span
                  v-if="activeStatus === pill.value"
                  class="absolute right-0 bottom-0 left-0 h-0.5 rounded-full bg-brand-forest dark:bg-brand-lime"
                />
              </button>
            </div>
          </div>

          <!-- Status Filter Pills (when both scopes are shown) -->
          <div v-if="showScopeSwitcher" class="flex flex-wrap items-center gap-1.5">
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

        <!-- Minimal Row Loading Skeleton -->
        <div v-else-if="isLoading" class="space-y-2.5">
          <div
            v-for="n in 4"
            :key="n"
            class="flex items-center justify-between gap-4 rounded-2xl border border-border/80 bg-card px-4 py-3.5 sm:px-5"
          >
            <div class="min-w-0 flex-1 space-y-2">
              <div class="flex items-center gap-2">
                <UiSkeleton class="h-5 w-20 rounded-full" />
                <UiSkeleton class="h-4 w-44 rounded-md" />
              </div>
              <UiSkeleton class="h-3.5 w-60 rounded-md" />
            </div>
            <div class="flex items-center gap-2">
              <UiSkeleton class="h-5 w-14 rounded-md" />
              <UiSkeleton class="h-8 w-20 rounded-full" />
            </div>
          </div>
        </div>

        <!-- Minimal Clean Booking Rows -->
        <div v-else-if="bookings.length > 0" class="animate-stagger space-y-2.5">
          <div
            v-for="booking in bookings"
            :key="booking.id"
            role="button"
            tabindex="0"
            class="group flex flex-col justify-between gap-3 rounded-2xl border border-border/80 bg-card px-4 py-3.5 transition-all hover:border-brand-lime/70 hover:shadow-xs sm:flex-row sm:items-center sm:px-5"
            @click="openDetails(booking)"
            @keydown.enter.prevent="openDetails(booking)"
          >
            <!-- Left: Status + Primary Title + Compact Meta -->
            <div class="min-w-0 flex-1 space-y-1">
              <div class="flex flex-wrap items-center gap-2">
                <span
                  class="inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-semibold"
                  :class="getStatusBadgeClass(booking.status)"
                >
                  {{ getStatusLabel(booking.status) }}
                </span>

                <p class="truncate text-sm font-semibold text-foreground sm:text-[15px]">
                  <template v-if="activeScope === 'received'">
                    {{ getCustomerName(booking) }}
                    <span
                      v-if="booking.business?.name"
                      class="font-normal text-muted-foreground"
                    >
                      · {{ booking.business.name }}
                    </span>
                  </template>
                  <template v-else>
                    {{ booking.business?.name || `Business #${booking.business_id}` }}
                  </template>
                </p>
              </div>

              <div class="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                <span class="inline-flex items-center gap-1">
                  <Calendar class="size-3.5" />
                  {{ formatDate(booking.booking_date) }}
                </span>
                <span class="inline-flex items-center gap-1">
                  <Users class="size-3.5" />
                  {{ booking.people }}
                </span>
                <span
                  v-if="activeScope === 'received' && getCustomerPhone(booking)"
                  class="inline-flex items-center gap-1"
                >
                  <Phone class="size-3" />
                  {{ getCustomerPhone(booking) }}
                </span>
              </div>
            </div>

            <!-- Right: Price + Quick Confirm (pending owner) + View Details -->
            <div class="flex shrink-0 items-center justify-between gap-2.5 sm:justify-end">
              <span class="text-sm font-bold text-foreground">
                {{ formatPrice(booking.total_price) }}
              </span>

              <div class="flex items-center gap-1.5" @click.stop>
                <UiButton
                  v-if="activeScope === 'received' && booking.status === 'pending'"
                  variant="brand"
                  size="sm"
                  class="h-8 px-3 text-xs font-semibold"
                  @click="openConfirmModal(booking)"
                >
                  {{ $t('bookings.confirmBooking') }}
                </UiButton>

                <UiButton
                  variant="outline"
                  size="sm"
                  class="h-8 gap-1 px-3 text-xs font-medium"
                  @click="openDetails(booking)"
                >
                  {{ $t('common.viewDetails') }}
                  <ChevronRight class="size-3.5" />
                </UiButton>
              </div>
            </div>
          </div>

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

    <!-- Booking Detail Slide-Over Sheet -->
    <UiSheet v-model:open="detailSheetOpen">
      <UiSheetContent side="right" class="w-full sm:max-w-md">
        <template v-if="selectedBooking">
          <UiSheetHeader class="border-b border-border/70 pb-4">
            <div class="flex items-center gap-2 pr-8">
              <span
                class="inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold"
                :class="getStatusBadgeClass(selectedBooking.status)"
              >
                {{ getStatusLabel(selectedBooking.status) }}
              </span>
              <span class="text-xs text-muted-foreground">
                #{{ selectedBooking.id }}
              </span>
            </div>
            <UiSheetTitle class="mt-2 text-lg">
              <NuxtLink
                v-if="selectedBooking.business?.id"
                :to="`/businesses/${selectedBooking.business.id}`"
                class="inline-flex items-center gap-1.5 hover:underline"
              >
                <span>{{ selectedBooking.business.name }}</span>
                <ArrowUpRight class="size-4 text-muted-foreground" />
              </NuxtLink>
              <span v-else>Business #{{ selectedBooking.business_id }}</span>
            </UiSheetTitle>
            <UiSheetDescription>
              {{ formatDate(selectedBooking.booking_date) }} · {{ selectedBooking.people }} {{ $t('bookings.people') }}
            </UiSheetDescription>
          </UiSheetHeader>

          <div class="flex-1 space-y-5 overflow-y-auto px-5 py-4 text-sm">
            <!-- Summary Grid -->
            <div class="grid grid-cols-2 gap-3">
              <div class="rounded-xl bg-muted/40 px-3.5 py-3">
                <p class="text-[11px] text-muted-foreground">
                  {{ $t('bookings.bookingDate') }}
                </p>
                <p class="mt-0.5 font-semibold text-foreground">
                  {{ formatDate(selectedBooking.booking_date) }}
                </p>
              </div>
              <div class="rounded-xl bg-muted/40 px-3.5 py-3">
                <p class="text-[11px] text-muted-foreground">
                  {{ $t('bookings.agreedPrice') }}
                </p>
                <p class="mt-0.5 font-semibold text-foreground">
                  {{ formatPrice(selectedBooking.total_price) }}
                </p>
              </div>
            </div>

            <!-- Contact Info (Customer for Owner, Business for Customer) -->
            <div
              v-if="activeScope === 'received'"
              class="space-y-2.5 rounded-2xl border border-border/80 bg-surface-sky/50 p-4"
            >
              <p class="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                {{ $t('bookings.customerContact') }}
              </p>
              <div class="space-y-2 text-xs">
                <p class="flex items-center gap-2 font-semibold text-foreground">
                  <User class="size-3.5 text-muted-foreground" />
                  {{ getCustomerName(selectedBooking) }}
                </p>
                <a
                  v-if="getCustomerPhone(selectedBooking)"
                  :href="`tel:${getCustomerPhone(selectedBooking)}`"
                  class="flex items-center gap-2 font-semibold text-emerald-700 underline underline-offset-4 dark:text-emerald-400"
                >
                  <Phone class="size-3.5" />
                  {{ getCustomerPhone(selectedBooking) }}
                </a>
                <a
                  v-if="getCustomerEmail(selectedBooking)"
                  :href="`mailto:${getCustomerEmail(selectedBooking)}`"
                  class="flex items-center gap-2 text-foreground/85 underline underline-offset-4"
                >
                  <Mail class="size-3.5 text-muted-foreground" />
                  {{ getCustomerEmail(selectedBooking) }}
                </a>
              </div>
            </div>

            <div
              v-else-if="selectedBooking.business"
              class="space-y-2.5 rounded-2xl border border-border/80 bg-muted/30 p-4"
            >
              <p class="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                {{ $t('bookings.businessContact') }}
              </p>
              <div class="space-y-2 text-xs">
                <a
                  v-if="selectedBooking.business.phone"
                  :href="`tel:${selectedBooking.business.phone}`"
                  class="flex items-center gap-2 font-semibold text-emerald-700 underline underline-offset-4 dark:text-emerald-400"
                >
                  <Phone class="size-3.5" />
                  {{ selectedBooking.business.phone }}
                </a>
                <p
                  v-if="selectedBooking.business.address"
                  class="flex items-start gap-2 text-muted-foreground"
                >
                  <MapPin class="mt-0.5 size-3.5 shrink-0" />
                  <span>{{ selectedBooking.business.address }}</span>
                </p>
                <a
                  v-if="selectedBooking.business.website"
                  :href="selectedBooking.business.website"
                  target="_blank"
                  rel="noopener noreferrer"
                  class="inline-flex items-center gap-1.5 font-medium text-foreground underline underline-offset-4"
                >
                  <Globe class="size-3.5" />
                  {{ $t('home.visitWebsite') }}
                  <ExternalLink class="size-3" />
                </a>
                <p
                  v-if="selectedBooking.business.owner?.name"
                  class="flex items-center gap-2 text-muted-foreground"
                >
                  <User class="size-3.5 shrink-0" />
                  <span>
                    {{ selectedBooking.business.owner.name }}
                    <template v-if="selectedBooking.business.owner.phone">
                      · {{ selectedBooking.business.owner.phone }}
                    </template>
                  </span>
                </p>
              </div>
            </div>

            <!-- Notes -->
            <div v-if="selectedBooking.notes" class="space-y-1">
              <p class="flex items-center gap-1.5 text-xs font-semibold text-foreground">
                <MessageSquare class="size-3.5 text-muted-foreground" />
                {{ $t('bookings.customerNotes') }}
              </p>
              <p class="rounded-xl bg-muted/35 px-3.5 py-2.5 whitespace-pre-line text-xs leading-relaxed text-muted-foreground">
                {{ selectedBooking.notes }}
              </p>
            </div>

            <div v-if="selectedBooking.owner_notes" class="space-y-1">
              <p class="flex items-center gap-1.5 text-xs font-semibold text-foreground">
                <CheckCircle2 class="size-3.5 text-emerald-600" />
                {{ $t('bookings.ownerNotes') }}
              </p>
              <p class="rounded-xl border border-emerald-200/70 bg-emerald-50/60 px-3.5 py-2.5 whitespace-pre-line text-xs leading-relaxed text-muted-foreground dark:border-emerald-800/50 dark:bg-emerald-950/30">
                {{ selectedBooking.owner_notes }}
              </p>
            </div>
          </div>

          <UiSheetFooter
            v-if="selectedBooking.status !== 'cancelled'"
            class="flex-col gap-2 border-t border-border/70 px-5 py-4 sm:flex-row sm:justify-between"
          >
            <a
              v-if="activeScope === 'received' && getCustomerPhone(selectedBooking)"
              :href="`tel:${getCustomerPhone(selectedBooking)}`"
              class="w-full sm:w-auto"
            >
              <UiButton variant="outline" size="sm" class="w-full gap-1.5 text-xs font-semibold">
                <Phone class="size-3.5" />
                {{ $t('bookings.callCustomer') }}
              </UiButton>
            </a>

            <div class="flex w-full items-center justify-end gap-2 sm:w-auto">
              <UiButton
                v-if="activeScope === 'received' && selectedBooking.status === 'pending'"
                variant="brand"
                size="sm"
                class="flex-1 gap-1.5 text-xs font-semibold sm:flex-initial"
                @click="openConfirmModal(selectedBooking)"
              >
                <CheckCircle2 class="size-3.5" />
                {{ $t('bookings.confirmBooking') }}
              </UiButton>

              <UiButton
                v-if="selectedBooking.status === 'pending' || activeScope === 'received'"
                variant="outline"
                size="sm"
                class="flex-1 gap-1.5 text-xs font-semibold text-destructive hover:bg-destructive/10 hover:text-destructive sm:flex-initial"
                @click="openCancelModal(selectedBooking)"
              >
                <XCircle class="size-3.5" />
                {{ $t('bookings.cancelBooking') }}
              </UiButton>
            </div>
          </UiSheetFooter>
        </template>
      </UiSheetContent>
    </UiSheet>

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
