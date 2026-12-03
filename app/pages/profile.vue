<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import {
  ArrowRight,
  Building2,
  Calendar,
  CheckCircle2,
  Compass,
  KeyRound,
  Loader2,
  Lock,
  LogIn,
  LogOut,
  Mail,
  MapPin,
  Pencil,
  Phone,
  ShieldCheck,
} from '@lucide/vue'
import type { UpdateMeRequest, UpdatePasswordRequest } from '@/types/auth'

useHead({
  title: 'My Profile — RokMerl',
})

const {
  user: authUser,
  isAuthenticated,
  fetchMe,
  updateMe,
  updatePassword,
  logout,
  extractError,
} = useAuth()
const {
  canViewAttractions,
  canViewProvinces,
  canViewBusinesses,
  canViewItineraries,
} = usePermissions()

const isLoadingProfile = ref(false)
const logoutDialogOpen = ref(false)
const isLoggingOut = ref(false)

// Edit Profile / Change Password sheet state
const editSheetOpen = ref(false)
const editSheetTab = ref<'profile' | 'password'>('profile')
const isSavingProfile = ref(false)
const saveError = ref('')
const saveFieldErrors = ref<Record<string, string>>({})
const actionBanner = ref('')

function showBanner(msg: string) {
  actionBanner.value = msg
  setTimeout(() => {
    if (actionBanner.value === msg) actionBanner.value = ''
  }, 4000)
}

function openEditSheet(tab: 'profile' | 'password' = 'profile') {
  editSheetTab.value = tab
  saveError.value = ''
  saveFieldErrors.value = {}
  editSheetOpen.value = true
}

async function handleSaveProfile(payload: UpdateMeRequest) {
  if (isSavingProfile.value) return
  isSavingProfile.value = true
  saveError.value = ''
  saveFieldErrors.value = {}
  try {
    await updateMe(payload)
    editSheetOpen.value = false
    showBanner('Profile updated successfully.')
  } catch (err) {
    const parsed = extractError(err)
    saveError.value = parsed.message
    saveFieldErrors.value = parsed.fieldErrors
  } finally {
    isSavingProfile.value = false
  }
}

async function handleSavePassword(payload: UpdatePasswordRequest) {
  if (isSavingProfile.value) return
  isSavingProfile.value = true
  saveError.value = ''
  saveFieldErrors.value = {}
  try {
    await updatePassword(payload)
    editSheetOpen.value = false
    showBanner('Password updated successfully.')
  } catch (err) {
    const parsed = extractError(err)
    saveError.value = parsed.message
    saveFieldErrors.value = parsed.fieldErrors
  } finally {
    isSavingProfile.value = false
  }
}

const profile = computed(() => {
  if (!authUser.value) return null
  return {
    name: authUser.value.name,
    email: authUser.value.email,
    phone: authUser.value.phone,
    status: authUser.value.status,
    roles: authUser.value.roles ?? [],
    avatarUrl: authUser.value.avatarUrl || '/icons/profile.png',
  }
})

const quickLinks = computed(() => [
  {
    label: 'Explore Attractions',
    description: 'Browse temples, islands, and landmarks across Cambodia.',
    to: '/explore',
    icon: Compass,
    allowed: canViewAttractions.value,
  },
  {
    label: 'Provinces & Events',
    description: 'Check festivals and upcoming events in each province.',
    to: '/provinces',
    icon: MapPin,
    allowed: canViewProvinces.value,
  },
  {
    label: 'Trip Planner',
    description: 'Organize your vacation stops day by day.',
    to: '/planner',
    icon: Calendar,
    allowed: canViewItineraries.value,
  },
  {
    label: 'Local Businesses',
    description: 'Discover hotels, restaurants, cafes, and local services.',
    to: '/business',
    icon: Building2,
    allowed: canViewBusinesses.value,
  },
])

onMounted(async () => {
  if (isAuthenticated.value) {
    isLoadingProfile.value = true
    await fetchMe()
    isLoadingProfile.value = false
  }
})

async function handleConfirmLogout() {
  if (isLoggingOut.value) return
  isLoggingOut.value = true
  try {
    await logout()
    logoutDialogOpen.value = false
    await navigateTo('/auth/login')
  } finally {
    isLoggingOut.value = false
  }
}
</script>

<template>
  <div class="min-h-screen bg-background text-foreground">
    <LayoutAppNavbar variant="solid" />

    <CommonPageHeroBanner
      title="Your"
      accent-word="Profile"
      :subtitle="
        profile
          ? `Signed in as ${profile.name} · Manage your account and trip schedules.`
          : 'Sign in to view your account details and organize your Cambodia trips.'
      "
    />

    <main class="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
      <!-- Guest Prompt (when not signed in) -->
      <div
        v-if="!isAuthenticated || !profile"
        class="flex flex-col items-center justify-center rounded-2xl border border-border bg-muted/30 px-6 py-16 text-center"
      >
        <LogIn class="size-9 text-muted-foreground" />
        <h2 class="mt-3 text-lg font-bold">Sign in to your RokMerl account</h2>
        <p class="mt-1 max-w-sm text-sm text-muted-foreground">
          Access your account details, roles, and personal day-by-day travel itineraries.
        </p>
        <div class="mt-5 flex items-center gap-2.5">
          <NuxtLink to="/auth/login">
            <UiButton variant="brand" size="sm" class="px-6 font-semibold">
              Log in
            </UiButton>
          </NuxtLink>
          <NuxtLink to="/auth/register">
            <UiButton variant="outline" size="sm" class="px-5">
              Create Account
            </UiButton>
          </NuxtLink>
        </div>
      </div>

      <!-- Signed-in Account View -->
      <div v-else class="space-y-8">
        <!-- Success Banner -->
        <div
          v-if="actionBanner"
          class="flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-800 dark:border-emerald-800/60 dark:bg-emerald-950/40 dark:text-emerald-300"
        >
          <CheckCircle2 class="size-4 shrink-0" />
          <span>{{ actionBanner }}</span>
        </div>

        <!-- Account Card -->
        <UiCard>
          <UiCardContent class="space-y-6">
            <div class="flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
              <div class="flex items-center gap-4">
                <UiAvatar class="size-16 border-2 border-border shadow-xs">
                  <UiAvatarImage
                    :src="profile.avatarUrl"
                    :alt="profile.name"
                  />
                  <UiAvatarFallback>
                    {{ (profile.name || 'U').slice(0, 2).toUpperCase() }}
                  </UiAvatarFallback>
                </UiAvatar>

                <div class="min-w-0">
                  <div class="mb-1.5 flex flex-wrap items-center gap-1.5">
                    <UiBadge
                      v-for="roleName in profile.roles.length ? profile.roles : ['User']"
                      :key="roleName"
                      variant="brand"
                      class="font-semibold"
                    >
                      {{ roleName }}
                    </UiBadge>
                    <UiBadge
                      v-if="profile.status"
                      variant="outline"
                      class="gap-1.5 capitalize"
                    >
                      <span
                        class="size-2 rounded-full"
                        :class="
                          profile.status.toLowerCase() === 'active'
                            ? 'bg-emerald-500'
                            : 'bg-amber-500'
                        "
                      />
                      {{ profile.status }}
                    </UiBadge>
                  </div>
                  <h2 class="truncate text-xl font-bold tracking-tight sm:text-2xl">
                    {{ profile.name }}
                  </h2>
                  <p class="truncate text-sm text-muted-foreground">
                    {{ profile.email }}
                  </p>
                </div>
              </div>

              <div class="flex flex-wrap items-center gap-2">
                <UiButton
                  variant="brand"
                  size="sm"
                  class="gap-1.5 font-semibold"
                  @click="openEditSheet('profile')"
                >
                  <Pencil class="size-3.5" />
                  Edit Profile
                </UiButton>

                <UiButton
                  variant="outline"
                  size="sm"
                  class="gap-1.5"
                  @click="openEditSheet('password')"
                >
                  <KeyRound class="size-3.5" />
                  Password
                </UiButton>

                <UiAlertDialog v-model:open="logoutDialogOpen">
                  <UiAlertDialogTrigger as-child>
                    <UiButton variant="outline" size="sm">
                      <LogOut class="size-4" />
                      Log out
                    </UiButton>
                  </UiAlertDialogTrigger>
                  <UiAlertDialogContent>
                    <UiAlertDialogHeader>
                      <UiAlertDialogTitle>Log out of RokMerl?</UiAlertDialogTitle>
                      <UiAlertDialogDescription>
                        You will be signed out of your account
                        <span class="underline">{{ profile.email }}</span> from RokMerl.
                      </UiAlertDialogDescription>
                    </UiAlertDialogHeader>
                    <UiAlertDialogFooter>
                      <UiAlertDialogCancel :disabled="isLoggingOut">
                        Cancel
                      </UiAlertDialogCancel>
                      <UiButton
                        variant="default"
                        class="bg-destructive text-white hover:bg-destructive/90"
                        :disabled="isLoggingOut"
                        @click="handleConfirmLogout"
                      >
                        <Loader2 v-if="isLoggingOut" class="size-4 animate-spin" />
                        {{ isLoggingOut ? 'Logging out...' : 'Log out' }}
                      </UiButton>
                    </UiAlertDialogFooter>
                  </UiAlertDialogContent>
                </UiAlertDialog>
              </div>
            </div>

            <!-- Pending Approval Notice -->
            <div
              v-if="profile.status && profile.status.toLowerCase() === 'pending'"
              class="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-medium text-amber-800 dark:border-amber-800/60 dark:bg-amber-950/40 dark:text-amber-300"
            >
              Your account status is currently <strong>pending</strong>. Some actions may remain restricted until an administrator approves your account.
            </div>

            <!-- Account Info Strip -->
            <div class="grid grid-cols-1 gap-3 border-t border-border/70 pt-5 sm:grid-cols-3">
              <div class="flex items-center gap-3 rounded-xl bg-muted/40 px-4 py-3">
                <Mail class="size-4 shrink-0 text-muted-foreground" />
                <div class="min-w-0">
                  <p class="text-[11px] font-medium text-muted-foreground">Email</p>
                  <p class="truncate text-sm font-semibold text-foreground">
                    {{ profile.email }}
                  </p>
                </div>
              </div>

              <div class="flex items-center gap-3 rounded-xl bg-muted/40 px-4 py-3">
                <Phone class="size-4 shrink-0 text-muted-foreground" />
                <div class="min-w-0">
                  <p class="text-[11px] font-medium text-muted-foreground">Phone</p>
                  <p class="truncate text-sm font-semibold text-foreground">
                    {{ profile.phone || 'Not provided' }}
                  </p>
                </div>
              </div>

              <div class="flex items-center gap-3 rounded-xl bg-muted/40 px-4 py-3">
                <ShieldCheck class="size-4 shrink-0 text-muted-foreground" />
                <div class="min-w-0">
                  <p class="text-[11px] font-medium text-muted-foreground">Status &amp; Roles</p>
                  <p class="truncate text-sm font-semibold capitalize text-foreground">
                    {{ profile.status || 'active' }} · {{ profile.roles.join(', ') || 'User' }}
                  </p>
                </div>
              </div>
            </div>

            <p v-if="isLoadingProfile" class="text-xs text-muted-foreground">
              Syncing latest profile from server...
            </p>
          </UiCardContent>
        </UiCard>

        <!-- Quick Shortcuts -->
        <section class="space-y-4">
          <h2 class="text-xl font-bold tracking-tight">Quick Access</h2>
          <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <template v-for="item in quickLinks" :key="item.to">
              <NuxtLink
                v-if="item.allowed"
                :to="item.to"
                class="group block"
              >
                <UiCard
                  class="h-full transition-all duration-200 hover:-translate-y-0.5 hover:ring-2 hover:ring-brand-lime hover:shadow-md"
                >
                  <UiCardContent class="flex items-start gap-3.5">
                    <span
                      class="flex size-10 shrink-0 items-center justify-center rounded-xl bg-surface-sky text-foreground transition-colors group-hover:bg-brand-lime group-hover:text-brand-lime-foreground"
                    >
                      <component :is="item.icon" class="size-5" />
                    </span>
                    <div class="min-w-0 flex-1">
                      <div class="flex items-center justify-between gap-2">
                        <p class="text-sm font-semibold text-foreground">
                          {{ item.label }}
                        </p>
                        <ArrowRight class="size-3.5 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
                      </div>
                      <p class="mt-1 text-xs text-muted-foreground">
                        {{ item.description }}
                      </p>
                    </div>
                  </UiCardContent>
                </UiCard>
              </NuxtLink>

              <div
                v-else
                class="cursor-not-allowed opacity-50"
                title="You don't have permission to access this section"
              >
                <UiCard class="h-full">
                  <UiCardContent class="flex items-start gap-3.5">
                    <span
                      class="flex size-10 shrink-0 items-center justify-center rounded-xl bg-muted text-muted-foreground"
                    >
                      <component :is="item.icon" class="size-5" />
                    </span>
                    <div class="min-w-0 flex-1">
                      <div class="flex items-center justify-between gap-2">
                        <p class="text-sm font-semibold text-muted-foreground">
                          {{ item.label }}
                        </p>
                        <Lock class="size-3.5 text-muted-foreground" />
                      </div>
                      <p class="mt-1 text-xs text-muted-foreground">
                        {{ item.description }}
                      </p>
                    </div>
                  </UiCardContent>
                </UiCard>
              </div>
            </template>
          </div>
        </section>

        <!-- Edit Profile & Change Password Sheet -->
        <ProfileEditProfileSheet
          v-model:open="editSheetOpen"
          :initial-tab="editSheetTab"
          :current-profile="profile"
          :is-submitting="isSavingProfile"
          :error-message="saveError"
          :field-errors="saveFieldErrors"
          @submit-profile="handleSaveProfile"
          @submit-password="handleSavePassword"
        />
      </div>
    </main>

    <LayoutAppFooter />
  </div>
</template>
