<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue'
import {
  AlertCircle,
  CheckCircle2,
  KeyRound,
  Loader2,
  LogIn,
  Save,
  User,
} from '@lucide/vue'
import type { UpdateMeRequest, UpdatePasswordRequest } from '@/types/auth'

useHead({
  title: 'Account Settings — RokMerl',
})

const route = useRoute()
const {
  user: authUser,
  isAuthenticated,
  fetchMe,
  updateMe,
  updatePassword,
  extractError,
} = useAuth()

const activeTab = ref<'profile' | 'password'>(
  route.query.tab === 'password' ? 'password' : 'profile',
)

const isSaving = ref(false)
const errorMessage = ref('')
const photoError = ref('')
const fieldErrors = ref<Record<string, string>>({})
const successMessage = ref('')

// Profile Form (PUT /api/update-me)
const profileForm = reactive({
  name: '',
  email: '',
  phone: '',
  profile_picture: null as File | null,
  includePassword: false,
  auth_password: '',
  new_password: '',
  new_password_confirmation: '',
})

// Password Form (PUT /api/update-password)
const passwordForm = reactive({
  old_password: '',
  new_password: '',
  new_password_confirmation: '',
})

const currentUser = computed(() => authUser.value)

function syncProfileForm() {
  if (!authUser.value) return
  profileForm.name = authUser.value.name || ''
  profileForm.email = authUser.value.email || ''
  profileForm.phone = authUser.value.phone || ''
  profileForm.profile_picture = null
  photoError.value = ''
  profileForm.includePassword = false
  profileForm.auth_password = ''
  profileForm.new_password = ''
  profileForm.new_password_confirmation = ''
}

function handleProfilePictureChange(file: File | null) {
  photoError.value = ''
  if (fieldErrors.value.profile_picture) {
    const { profile_picture: _, ...rest } = fieldErrors.value
    fieldErrors.value = rest
  }
  profileForm.profile_picture = file
}

function handleProfilePictureError(message: string) {
  photoError.value = message
}

function showSuccess(msg: string) {
  successMessage.value = msg
  setTimeout(() => {
    if (successMessage.value === msg) successMessage.value = ''
  }, 4500)
}

function clearErrors() {
  errorMessage.value = ''
  photoError.value = ''
  fieldErrors.value = {}
}

watch(
  () => route.query.tab,
  (tab) => {
    activeTab.value = tab === 'password' ? 'password' : 'profile'
  },
)

onMounted(async () => {
  if (isAuthenticated.value) {
    await fetchMe()
    syncProfileForm()
  }
})

async function handleSaveProfile() {
  if (!authUser.value || isSaving.value) return
  clearErrors()

  const payload: UpdateMeRequest = {}
  const trimmedName = profileForm.name.trim()
  const trimmedEmail = profileForm.email.trim()
  const trimmedPhone = profileForm.phone.trim()

  if (trimmedName && trimmedName !== authUser.value.name) {
    payload.name = trimmedName
  }
  if (trimmedEmail && trimmedEmail !== authUser.value.email) {
    payload.email = trimmedEmail
  }
  if (trimmedPhone !== (authUser.value.phone ?? '').trim()) {
    payload.phone = trimmedPhone
  }
  if (profileForm.profile_picture) {
    payload.profile_picture = profileForm.profile_picture
  }

  if (profileForm.includePassword || profileForm.new_password) {
    if (!profileForm.auth_password) {
      errorMessage.value =
        'Current password is required when setting a new password.'
      return
    }
    if (!profileForm.new_password) {
      errorMessage.value = 'Please enter a new password.'
      return
    }
    if (profileForm.new_password !== profileForm.new_password_confirmation) {
      errorMessage.value = 'New password confirmation does not match.'
      return
    }
    payload.auth_password = profileForm.auth_password
    payload.new_password = profileForm.new_password
    payload.new_password_confirmation = profileForm.new_password_confirmation
  }

  if (Object.keys(payload).length === 0) {
    errorMessage.value = 'No changes to save.'
    return
  }

  isSaving.value = true
  try {
    await updateMe(payload)
    syncProfileForm()
    showSuccess('Profile information updated successfully.')
  } catch (err) {
    const parsed = extractError(err)
    errorMessage.value = parsed.message
    fieldErrors.value = parsed.fieldErrors
  } finally {
    isSaving.value = false
  }
}

async function handleSavePassword() {
  if (isSaving.value) return
  clearErrors()

  if (!passwordForm.old_password) {
    errorMessage.value = 'Please enter your current password.'
    return
  }
  if (!passwordForm.new_password) {
    errorMessage.value = 'Please enter a new password.'
    return
  }
  if (passwordForm.new_password !== passwordForm.new_password_confirmation) {
    errorMessage.value = 'New password confirmation does not match.'
    return
  }

  isSaving.value = true
  try {
    const payload: UpdatePasswordRequest = {
      old_password: passwordForm.old_password,
      new_password: passwordForm.new_password,
      new_password_confirmation: passwordForm.new_password_confirmation,
    }
    await updatePassword(payload)
    passwordForm.old_password = ''
    passwordForm.new_password = ''
    passwordForm.new_password_confirmation = ''
    showSuccess('Password updated successfully.')
  } catch (err) {
    const parsed = extractError(err)
    errorMessage.value = parsed.message
    fieldErrors.value = parsed.fieldErrors
  } finally {
    isSaving.value = false
  }
}
</script>

<template>
  <div class="min-h-screen bg-background text-foreground">
    <LayoutAppNavbar variant="solid" />

    <CommonPageHeroBanner
      :title="$t('settings.heroTitle')"
      :accent-word="$t('settings.heroAccent')"
      :subtitle="$t('settings.heroSubtitle')"
      back-to="/profile"
      :back-label="$t('settings.backToProfile')"
    />

    <main class="mx-auto max-w-3xl px-4 py-8 sm:px-6 lg:px-8">
      <!-- Unauthenticated State -->
      <div
        v-if="!isAuthenticated || !currentUser"
        class="flex flex-col items-center justify-center rounded-2xl border border-border bg-muted/30 px-6 py-16 text-center"
      >
        <LogIn class="size-9 text-muted-foreground" />
        <h2 class="mt-3 text-lg font-bold">Sign in to manage settings</h2>
        <p class="mt-1 max-w-sm text-sm text-muted-foreground">
          Please log in to edit your profile information or change your password.
        </p>
        <NuxtLink to="/auth/login" class="mt-5">
          <UiButton variant="brand" size="sm" class="px-6 font-semibold">
            {{ $t('nav.login') }}
          </UiButton>
        </NuxtLink>
      </div>

      <!-- Settings Tabs -->
      <div v-else class="space-y-5">
        <!-- Success Banner -->
        <div
          v-if="successMessage"
          class="flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-800 dark:border-emerald-800/60 dark:bg-emerald-950/40 dark:text-emerald-300"
        >
          <CheckCircle2 class="size-4 shrink-0" />
          <span>{{ successMessage }}</span>
        </div>

        <!-- Error Banner -->
        <div
          v-if="errorMessage"
          role="alert"
          class="flex items-start gap-2 rounded-2xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-xs font-medium text-destructive"
        >
          <AlertCircle class="mt-0.5 size-4 shrink-0" />
          <span>{{ errorMessage }}</span>
        </div>

        <UiTabs
          v-model="activeTab"
          class="space-y-5"
          @update:model-value="clearErrors"
        >
          <UiTabsList class="grid w-full max-w-md grid-cols-2">
            <UiTabsTrigger value="profile" class="gap-1.5 text-xs sm:text-sm">
              <User class="size-4" />
              {{ $t('settings.profileTab') }}
            </UiTabsTrigger>
            <UiTabsTrigger value="password" class="gap-1.5 text-xs sm:text-sm">
              <KeyRound class="size-4" />
              {{ $t('settings.passwordTab') }}
            </UiTabsTrigger>
          </UiTabsList>

          <!-- Tab 1: Profile Info (PUT /api/update-me) -->
          <UiTabsContent value="profile" class="mt-0">
            <UiCard>
              <UiCardHeader>
                <UiCardTitle class="text-lg">{{ $t('settings.personalInfoTitle') }}</UiCardTitle>
                <UiCardDescription>
                  {{ $t('settings.personalInfoSubtitle') }}
                </UiCardDescription>
              </UiCardHeader>

              <form @submit.prevent="handleSaveProfile">
                <UiCardContent class="space-y-4">
                  <ProfileAvatarPicker
                    :model-value="profileForm.profile_picture"
                    :current-avatar-url="currentUser.avatarUrl"
                    :display-name="profileForm.name || currentUser.name"
                    :error="photoError || fieldErrors.profile_picture"
                    :disabled="isSaving"
                    :label="$t('settings.profilePhoto')"
                    :upload-label="$t('settings.uploadPhoto')"
                    :change-label="$t('settings.changePhoto')"
                    :remove-label="$t('settings.removePhotoSelection')"
                    :hint="$t('settings.photoHint')"
                    @update:model-value="handleProfilePictureChange"
                    @validation-error="handleProfilePictureError"
                  />

                  <div class="space-y-1.5">
                    <UiLabel for="settings-name">{{ $t('settings.fullName') }}</UiLabel>
                    <UiInput
                      id="settings-name"
                      v-model="profileForm.name"
                      placeholder="e.g. Sokha Chan"
                    />
                    <p v-if="fieldErrors.name" class="text-xs text-destructive">
                      {{ fieldErrors.name }}
                    </p>
                  </div>

                  <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div class="space-y-1.5">
                      <UiLabel for="settings-email">{{ $t('settings.emailAddress') }}</UiLabel>
                      <UiInput
                        id="settings-email"
                        v-model="profileForm.email"
                        type="email"
                        placeholder="you@example.com"
                      />
                      <p v-if="fieldErrors.email" class="text-xs text-destructive">
                        {{ fieldErrors.email }}
                      </p>
                    </div>

                    <div class="space-y-1.5">
                      <UiLabel for="settings-phone">{{ $t('settings.phoneNumber') }}</UiLabel>
                      <UiInput
                        id="settings-phone"
                        v-model="profileForm.phone"
                        type="tel"
                        placeholder="+855 12 999 888"
                      />
                      <p v-if="fieldErrors.phone" class="text-xs text-destructive">
                        {{ fieldErrors.phone }}
                      </p>
                    </div>
                  </div>

                  <UiSeparator />

                  <!-- Optional Password Update -->
                  <label class="flex cursor-pointer items-center gap-2 text-xs font-medium text-foreground">
                    <input
                      v-model="profileForm.includePassword"
                      type="checkbox"
                      class="size-4 rounded border-border accent-brand-lime"
                    />
                    <span>{{ $t('settings.alsoUpdatePassword') }}</span>
                  </label>

                  <div
                    v-if="profileForm.includePassword"
                    class="space-y-3 rounded-2xl border border-border/80 bg-muted/25 p-4"
                  >
                    <div class="space-y-1.5">
                      <UiLabel for="settings-auth-pwd">{{ $t('settings.currentPassword') }}</UiLabel>
                      <UiInput
                        id="settings-auth-pwd"
                        v-model="profileForm.auth_password"
                        type="password"
                        autocomplete="current-password"
                        placeholder="••••••••"
                      />
                      <p
                        v-if="fieldErrors.auth_password"
                        class="text-xs text-destructive"
                      >
                        {{ fieldErrors.auth_password }}
                      </p>
                    </div>

                    <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div class="space-y-1.5">
                        <UiLabel for="settings-new-pwd">{{ $t('settings.newPassword') }}</UiLabel>
                        <UiInput
                          id="settings-new-pwd"
                          v-model="profileForm.new_password"
                          type="password"
                          autocomplete="new-password"
                          placeholder="••••••••"
                        />
                        <p
                          v-if="fieldErrors.new_password"
                          class="text-xs text-destructive"
                        >
                          {{ fieldErrors.new_password }}
                        </p>
                      </div>

                      <div class="space-y-1.5">
                        <UiLabel for="settings-new-pwd-confirm">
                          {{ $t('settings.confirmNewPassword') }}
                        </UiLabel>
                        <UiInput
                          id="settings-new-pwd-confirm"
                          v-model="profileForm.new_password_confirmation"
                          type="password"
                          autocomplete="new-password"
                          placeholder="••••••••"
                        />
                      </div>
                    </div>
                  </div>
                </UiCardContent>

                <UiCardFooter class="justify-end gap-2 border-t border-border/60 pt-4">
                  <NuxtLink to="/profile">
                    <UiButton type="button" variant="outline" :disabled="isSaving">
                      {{ $t('common.cancel') }}
                    </UiButton>
                  </NuxtLink>
                  <UiButton
                    type="submit"
                    variant="brand"
                    class="gap-1.5 font-semibold"
                    :disabled="isSaving"
                  >
                    <Loader2 v-if="isSaving" class="size-4 animate-spin" />
                    <Save v-else class="size-4" />
                    {{ isSaving ? $t('common.saving') : $t('common.saveChanges') }}
                  </UiButton>
                </UiCardFooter>
              </form>
            </UiCard>
          </UiTabsContent>

          <!-- Tab 2: Change Password Only (PUT /api/update-password) -->
          <UiTabsContent value="password" class="mt-0">
            <UiCard>
              <UiCardHeader>
                <UiCardTitle class="text-lg">{{ $t('settings.changePasswordTitle') }}</UiCardTitle>
                <UiCardDescription>
                  {{ $t('settings.changePasswordSubtitle') }}
                </UiCardDescription>
              </UiCardHeader>

              <form @submit.prevent="handleSavePassword">
                <UiCardContent class="space-y-4">
                  <div class="space-y-1.5">
                    <UiLabel for="pwd-old">{{ $t('settings.currentPassword') }}</UiLabel>
                    <UiInput
                      id="pwd-old"
                      v-model="passwordForm.old_password"
                      type="password"
                      autocomplete="current-password"
                      placeholder="••••••••"
                      required
                    />
                    <p
                      v-if="fieldErrors.old_password"
                      class="text-xs text-destructive"
                    >
                      {{ fieldErrors.old_password }}
                    </p>
                  </div>

                  <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div class="space-y-1.5">
                      <UiLabel for="pwd-new">{{ $t('settings.newPassword') }}</UiLabel>
                      <UiInput
                        id="pwd-new"
                        v-model="passwordForm.new_password"
                        type="password"
                        autocomplete="new-password"
                        placeholder="••••••••"
                        required
                      />
                      <p
                        v-if="fieldErrors.new_password"
                        class="text-xs text-destructive"
                      >
                        {{ fieldErrors.new_password }}
                      </p>
                    </div>

                    <div class="space-y-1.5">
                      <UiLabel for="pwd-confirm">{{ $t('settings.confirmNewPassword') }}</UiLabel>
                      <UiInput
                        id="pwd-confirm"
                        v-model="passwordForm.new_password_confirmation"
                        type="password"
                        autocomplete="new-password"
                        placeholder="••••••••"
                        required
                      />
                    </div>
                  </div>
                </UiCardContent>

                <UiCardFooter class="justify-end gap-2 border-t border-border/60 pt-4">
                  <NuxtLink to="/profile">
                    <UiButton type="button" variant="outline" :disabled="isSaving">
                      {{ $t('common.cancel') }}
                    </UiButton>
                  </NuxtLink>
                  <UiButton
                    type="submit"
                    variant="brand"
                    class="gap-1.5 font-semibold"
                    :disabled="isSaving"
                  >
                    <Loader2 v-if="isSaving" class="size-4 animate-spin" />
                    <KeyRound v-else class="size-4" />
                    {{ isSaving ? $t('settings.updating') : $t('settings.updatePassword') }}
                  </UiButton>
                </UiCardFooter>
              </form>
            </UiCard>
          </UiTabsContent>
        </UiTabs>
      </div>
    </main>

    <LayoutAppFooter />
  </div>
</template>
