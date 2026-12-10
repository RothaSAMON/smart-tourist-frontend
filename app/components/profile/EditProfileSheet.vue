<script setup lang="ts">
import { reactive, ref, watch } from 'vue'
import { AlertCircle, KeyRound, Loader2, User } from '@lucide/vue'
import type { UpdateMeRequest, UpdatePasswordRequest } from '@/types/auth'

const open = defineModel<boolean>('open', { required: true })

const props = withDefaults(
  defineProps<{
    initialTab?: 'profile' | 'password'
    currentProfile: {
      name: string
      email: string
      phone?: string | null
      avatarUrl?: string | null
    }
    isSubmitting: boolean
    errorMessage: string
    fieldErrors: Record<string, string>
  }>(),
  {
    initialTab: 'profile',
  },
)

const emit = defineEmits<{
  submitProfile: [payload: UpdateMeRequest]
  submitPassword: [payload: UpdatePasswordRequest]
}>()

const activeTab = ref<'profile' | 'password'>('profile')
const localError = ref('')
const photoError = ref('')

// Tab 1: Profile Info (+ optional password)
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

// Tab 2: Change Password Only
const passwordForm = reactive({
  old_password: '',
  new_password: '',
  new_password_confirmation: '',
})

function resetForms() {
  localError.value = ''
  photoError.value = ''
  activeTab.value = props.initialTab

  profileForm.name = props.currentProfile.name || ''
  profileForm.email = props.currentProfile.email || ''
  profileForm.phone = props.currentProfile.phone || ''
  profileForm.profile_picture = null
  profileForm.includePassword = false
  profileForm.auth_password = ''
  profileForm.new_password = ''
  profileForm.new_password_confirmation = ''

  passwordForm.old_password = ''
  passwordForm.new_password = ''
  passwordForm.new_password_confirmation = ''
}

function handleProfilePictureChange(file: File | null) {
  photoError.value = ''
  profileForm.profile_picture = file
}

function handleProfilePictureError(message: string) {
  photoError.value = message
}

watch(
  () => [open.value, props.initialTab] as const,
  ([isOpen]) => {
    if (isOpen) resetForms()
  },
  { immediate: true },
)

function handleProfileSubmit() {
  localError.value = ''
  photoError.value = ''

  const payload: UpdateMeRequest = {}
  const trimmedName = profileForm.name.trim()
  const trimmedEmail = profileForm.email.trim()
  const trimmedPhone = profileForm.phone.trim()

  if (trimmedName && trimmedName !== props.currentProfile.name) {
    payload.name = trimmedName
  }
  if (trimmedEmail && trimmedEmail !== props.currentProfile.email) {
    payload.email = trimmedEmail
  }
  if (trimmedPhone !== (props.currentProfile.phone ?? '').trim()) {
    payload.phone = trimmedPhone
  }
  if (profileForm.profile_picture) {
    payload.profile_picture = profileForm.profile_picture
  }

  if (profileForm.includePassword || profileForm.new_password) {
    if (!profileForm.auth_password) {
      localError.value = 'Current password is required when setting a new password.'
      return
    }
    if (!profileForm.new_password) {
      localError.value = 'Please enter a new password.'
      return
    }
    if (profileForm.new_password !== profileForm.new_password_confirmation) {
      localError.value = 'New password confirmation does not match.'
      return
    }
    payload.auth_password = profileForm.auth_password
    payload.new_password = profileForm.new_password
    payload.new_password_confirmation = profileForm.new_password_confirmation
  }

  if (Object.keys(payload).length === 0) {
    localError.value = 'No changes to save.'
    return
  }

  emit('submitProfile', payload)
}

function handlePasswordSubmit() {
  localError.value = ''

  if (!passwordForm.old_password) {
    localError.value = 'Please enter your current password.'
    return
  }
  if (!passwordForm.new_password) {
    localError.value = 'Please enter a new password.'
    return
  }
  if (passwordForm.new_password !== passwordForm.new_password_confirmation) {
    localError.value = 'New password confirmation does not match.'
    return
  }

  emit('submitPassword', {
    old_password: passwordForm.old_password,
    new_password: passwordForm.new_password,
    new_password_confirmation: passwordForm.new_password_confirmation,
  })
}
</script>

<template>
  <UiSheet v-model:open="open">
    <UiSheetContent side="right" class="w-full sm:max-w-md">
      <UiSheetHeader class="border-b border-border/70 pb-4">
        <UiSheetTitle>Account Settings</UiSheetTitle>
        <UiSheetDescription>
          Update your profile details or change your password
        </UiSheetDescription>
      </UiSheetHeader>

      <div class="flex min-h-0 flex-1 flex-col">
        <UiTabs
          v-model="activeTab"
          class="flex min-h-0 flex-1 flex-col"
          @update:model-value="localError = ''"
        >
          <div class="px-5 pt-4">
            <UiTabsList class="grid w-full grid-cols-2">
              <UiTabsTrigger value="profile" class="gap-1.5 text-xs">
                <User class="size-3.5" />
                Edit Profile
              </UiTabsTrigger>
              <UiTabsTrigger value="password" class="gap-1.5 text-xs">
                <KeyRound class="size-3.5" />
                Change Password
              </UiTabsTrigger>
            </UiTabsList>
          </div>

          <!-- Shared Error Alert -->
          <div v-if="localError || errorMessage" class="px-5 pt-3">
            <div
              role="alert"
              class="flex items-start gap-2 rounded-xl border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 text-xs font-medium text-destructive"
            >
              <AlertCircle class="mt-0.5 size-4 shrink-0" />
              <span>{{ localError || errorMessage }}</span>
            </div>
          </div>

          <!-- Tab 1: Edit Profile (PUT /api/update-me) -->
          <UiTabsContent
            value="profile"
            class="mt-0 flex min-h-0 flex-1 flex-col"
          >
            <form
              class="flex min-h-0 flex-1 flex-col"
              novalidate
              @submit.prevent="handleProfileSubmit"
            >
              <div class="flex-1 space-y-4 overflow-y-auto px-5 py-4">
                <ProfileAvatarPicker
                  :model-value="profileForm.profile_picture"
                  :current-avatar-url="props.currentProfile.avatarUrl"
                  :display-name="profileForm.name || props.currentProfile.name"
                  :error="photoError || fieldErrors.profile_picture"
                  :disabled="isSubmitting"
                  @update:model-value="handleProfilePictureChange"
                  @validation-error="handleProfilePictureError"
                />

                <div class="space-y-1.5">
                  <UiLabel for="profile-name">Full Name</UiLabel>
                  <UiInput
                    id="profile-name"
                    v-model="profileForm.name"
                    placeholder="e.g. Sokha Chan"
                  />
                  <p v-if="fieldErrors.name" class="text-xs text-destructive">
                    {{ fieldErrors.name }}
                  </p>
                </div>

                <div class="space-y-1.5">
                  <UiLabel for="profile-email">Email Address</UiLabel>
                  <UiInput
                    id="profile-email"
                    v-model="profileForm.email"
                    type="email"
                    placeholder="you@example.com"
                  />
                  <p v-if="fieldErrors.email" class="text-xs text-destructive">
                    {{ fieldErrors.email }}
                  </p>
                </div>

                <div class="space-y-1.5">
                  <UiLabel for="profile-phone">Phone Number</UiLabel>
                  <UiInput
                    id="profile-phone"
                    v-model="profileForm.phone"
                    type="tel"
                    placeholder="+855 12 999 888"
                  />
                  <p v-if="fieldErrors.phone" class="text-xs text-destructive">
                    {{ fieldErrors.phone }}
                  </p>
                </div>

                <UiSeparator />

                <!-- Optional Password Update with Profile -->
                <label class="flex cursor-pointer items-center gap-2 text-xs font-medium text-foreground">
                  <input
                    v-model="profileForm.includePassword"
                    type="checkbox"
                    class="size-4 rounded border-border accent-brand-lime"
                  />
                  <span>Also update password</span>
                </label>

                <div
                  v-if="profileForm.includePassword"
                  class="space-y-3 rounded-xl border border-border/80 bg-muted/25 p-3.5"
                >
                  <div class="space-y-1.5">
                    <UiLabel for="profile-auth-password">Current Password</UiLabel>
                    <UiInput
                      id="profile-auth-password"
                      v-model="profileForm.auth_password"
                      type="password"
                      autocomplete="current-password"
                      placeholder="Enter current password"
                    />
                    <p
                      v-if="fieldErrors.auth_password"
                      class="text-xs text-destructive"
                    >
                      {{ fieldErrors.auth_password }}
                    </p>
                  </div>

                  <div class="space-y-1.5">
                    <UiLabel for="profile-new-password">New Password</UiLabel>
                    <UiInput
                      id="profile-new-password"
                      v-model="profileForm.new_password"
                      type="password"
                      autocomplete="new-password"
                      placeholder="Enter new password"
                    />
                    <p
                      v-if="fieldErrors.new_password"
                      class="text-xs text-destructive"
                    >
                      {{ fieldErrors.new_password }}
                    </p>
                  </div>

                  <div class="space-y-1.5">
                    <UiLabel for="profile-new-password-confirm">
                      Confirm New Password
                    </UiLabel>
                    <UiInput
                      id="profile-new-password-confirm"
                      v-model="profileForm.new_password_confirmation"
                      type="password"
                      autocomplete="new-password"
                      placeholder="Re-enter new password"
                    />
                  </div>
                </div>
              </div>

              <UiSheetFooter class="border-t border-border/70 pt-3">
                <div class="flex w-full items-center justify-end gap-2">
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
                    {{ isSubmitting ? 'Saving...' : 'Save Changes' }}
                  </UiButton>
                </div>
              </UiSheetFooter>
            </form>
          </UiTabsContent>

          <!-- Tab 2: Change Password Only (PUT /api/update-password) -->
          <UiTabsContent
            value="password"
            class="mt-0 flex min-h-0 flex-1 flex-col"
          >
            <form
              class="flex min-h-0 flex-1 flex-col"
              novalidate
              @submit.prevent="handlePasswordSubmit"
            >
              <div class="flex-1 space-y-4 overflow-y-auto px-5 py-4">
                <div class="space-y-1.5">
                  <UiLabel for="pwd-old">
                    Current Password <span class="text-destructive">*</span>
                  </UiLabel>
                  <UiInput
                    id="pwd-old"
                    v-model="passwordForm.old_password"
                    type="password"
                    autocomplete="current-password"
                    placeholder="Enter current password"
                    :class="fieldErrors.old_password ? 'border-destructive focus-visible:border-destructive' : ''"
                  />
                  <p
                    v-if="fieldErrors.old_password"
                    class="flex items-center gap-1 text-xs font-medium text-destructive"
                  >
                    <AlertCircle class="size-3.5 shrink-0" />
                    <span>{{ fieldErrors.old_password }}</span>
                  </p>
                </div>

                <div class="space-y-1.5">
                  <UiLabel for="pwd-new">
                    New Password <span class="text-destructive">*</span>
                  </UiLabel>
                  <UiInput
                    id="pwd-new"
                    v-model="passwordForm.new_password"
                    type="password"
                    autocomplete="new-password"
                    placeholder="Enter new password"
                    :class="fieldErrors.new_password ? 'border-destructive focus-visible:border-destructive' : ''"
                  />
                  <p
                    v-if="fieldErrors.new_password"
                    class="flex items-center gap-1 text-xs font-medium text-destructive"
                  >
                    <AlertCircle class="size-3.5 shrink-0" />
                    <span>{{ fieldErrors.new_password }}</span>
                  </p>
                </div>

                <div class="space-y-1.5">
                  <UiLabel for="pwd-confirm">
                    Confirm New Password <span class="text-destructive">*</span>
                  </UiLabel>
                  <UiInput
                    id="pwd-confirm"
                    v-model="passwordForm.new_password_confirmation"
                    type="password"
                    autocomplete="new-password"
                    placeholder="Re-enter new password"
                  />
                </div>
              </div>

              <UiSheetFooter class="border-t border-border/70 pt-3">
                <div class="flex w-full items-center justify-end gap-2">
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
                    {{ isSubmitting ? 'Updating...' : 'Update Password' }}
                  </UiButton>
                </div>
              </UiSheetFooter>
            </form>
          </UiTabsContent>
        </UiTabs>
      </div>
    </UiSheetContent>
  </UiSheet>
</template>
