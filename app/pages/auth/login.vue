<script setup lang="ts">
import { computed, ref } from 'vue'
import { AlertCircle, Compass, Eye, EyeOff, Loader2 } from '@lucide/vue'

definePageMeta({
  alias: ['/login'],
})

useHead({
  title: 'Log in — RokMerl',
})

const { login, resolveRedirectPath, extractError } = useAuth()

const email = ref('')
const password = ref('')
const showPassword = ref(false)
const isSubmitting = ref(false)
const isSocialSubmitting = ref(false)
const errorMessage = ref('')
const fieldErrors = ref<Record<string, string>>({})

const isBusy = computed(() => isSubmitting.value || isSocialSubmitting.value)

function handleSocialError(message: string) {
  fieldErrors.value = {}
  errorMessage.value = message
}

function handleSocialPendingChange(pending: boolean) {
  isSocialSubmitting.value = pending
  if (pending) {
    errorMessage.value = ''
    fieldErrors.value = {}
  }
}

function clearFieldError(field: string) {
  if (fieldErrors.value[field]) {
    const next = { ...fieldErrors.value }
    delete next[field]
    fieldErrors.value = next
  }
}

async function handleLogin() {
  if (isBusy.value) return

  errorMessage.value = ''
  const errors: Record<string, string> = {}
  const trimmedEmail = email.value.trim()
  if (!trimmedEmail) {
    errors.email = 'Email address is required.'
  } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
    errors.email = 'Please enter a valid email address.'
  }
  if (!password.value) {
    errors.password = 'Password is required.'
  }

  if (Object.keys(errors).length > 0) {
    fieldErrors.value = errors
    return
  }

  fieldErrors.value = {}
  isSubmitting.value = true

  try {
    const response = await login({
      email: email.value,
      password: password.value,
    })
    await navigateTo(resolveRedirectPath(response.data))
  } catch (err) {
    const parsed = extractError(err)
    errorMessage.value = parsed.message
    fieldErrors.value = parsed.fieldErrors
  } finally {
    isSubmitting.value = false
  }
}
</script>

<template>
  <div class="min-h-screen bg-background text-foreground">
    <LayoutAppNavbar variant="solid" />

    <main class="mx-auto grid max-w-5xl grid-cols-1 gap-8 px-4 py-12 sm:px-6 lg:grid-cols-12 lg:items-center">
      <!-- Visual Side -->
      <div class="relative hidden overflow-hidden rounded-3xl bg-neutral-900 lg:col-span-6 lg:block">
        <img
          src="https://images.unsplash.com/photo-1569154941061-e231b4725ef1?auto=format&fit=crop&w=1000&q=80"
          alt="Angkor Wat Cambodia"
          class="h-[520px] w-full object-cover opacity-85"
        />
        <div class="absolute inset-0 flex flex-col justify-end bg-gradient-to-t from-black/80 via-black/25 to-transparent p-8 text-white">
          <UiBadge variant="brand" class="w-fit gap-1.5 font-bold">
            <img
              src="/icons/Rokmerl-Logo.png"
              alt="RokMerl"
              class="size-4 rounded-sm bg-white object-contain p-0.5"
            />
            RokMerl
          </UiBadge>
          <h2 class="mt-3 text-2xl font-bold leading-snug">
            Save favorites, build AI itineraries, or manage your local tourism business.
          </h2>
        </div>
      </div>

      <!-- Form Side -->
      <div class="lg:col-span-6">
        <UiCard class="p-2 sm:p-4">
          <UiCardHeader>
            <UiCardTitle class="text-2xl">Welcome back</UiCardTitle>
            <UiCardDescription>
              Sign in with your email and password to continue to RokMerl.
            </UiCardDescription>
          </UiCardHeader>

          <UiCardContent>
            <!-- Error Alert -->
            <div
              v-if="errorMessage"
              role="alert"
              class="mb-4 flex items-start gap-2.5 rounded-xl border border-destructive/30 bg-destructive/10 px-3.5 py-3 text-xs font-medium text-destructive"
            >
              <AlertCircle class="mt-0.5 size-4 shrink-0" />
              <span>{{ errorMessage }}</span>
            </div>

            <AuthSocialAuthButtons
              action-label="Continue with"
              :disabled="isBusy"
              @error="handleSocialError"
              @pending-change="handleSocialPendingChange"
            />

            <div class="my-5 flex items-center gap-3">
              <UiSeparator class="flex-1" />
              <span class="text-xs text-muted-foreground">or continue with email</span>
              <UiSeparator class="flex-1" />
            </div>

            <form class="space-y-4" novalidate @submit.prevent="handleLogin">
              <div class="space-y-1.5">
                <UiLabel for="login-email">
                  Email Address <span class="text-destructive">*</span>
                </UiLabel>
                <UiInput
                  id="login-email"
                  v-model="email"
                  type="email"
                  autocomplete="email"
                  :disabled="isBusy"
                  placeholder="test@three.com"
                  :class="fieldErrors.email ? 'border-destructive focus-visible:border-destructive' : ''"
                  @input="clearFieldError('email')"
                />
                <p v-if="fieldErrors.email" class="flex items-center gap-1 text-xs font-medium text-destructive">
                  <AlertCircle class="size-3.5 shrink-0" />
                  <span>{{ fieldErrors.email }}</span>
                </p>
              </div>

              <div class="space-y-1.5">
                <UiLabel for="login-password">
                  Password <span class="text-destructive">*</span>
                </UiLabel>
                <div class="relative">
                  <UiInput
                    id="login-password"
                    v-model="password"
                    :type="showPassword ? 'text' : 'password'"
                    autocomplete="current-password"
                    :disabled="isBusy"
                    placeholder="Enter your password"
                    class="pr-10"
                    :class="fieldErrors.password ? 'border-destructive focus-visible:border-destructive' : ''"
                    @input="clearFieldError('password')"
                  />
                  <button
                    type="button"
                    class="absolute top-1/2 right-3 -translate-y-1/2 text-muted-foreground transition-colors hover:text-foreground"
                    :aria-label="showPassword ? 'Hide password' : 'Show password'"
                    @click="showPassword = !showPassword"
                  >
                    <EyeOff v-if="showPassword" class="size-4" />
                    <Eye v-else class="size-4" />
                  </button>
                </div>
                <p v-if="fieldErrors.password" class="flex items-center gap-1 text-xs font-medium text-destructive">
                  <AlertCircle class="size-3.5 shrink-0" />
                  <span>{{ fieldErrors.password }}</span>
                </p>
              </div>

              <UiButton
                type="submit"
                variant="brand"
                size="lg"
                class="w-full font-semibold"
                :disabled="isBusy"
              >
                <Loader2 v-if="isSubmitting" class="size-4 animate-spin" />
                {{ isSubmitting ? 'Signing in...' : 'Log in' }}
              </UiButton>
            </form>

            <UiSeparator class="my-5" />

            <p class="text-center text-xs text-muted-foreground">
              New to RokMerl?
              <NuxtLink to="/auth/register" class="font-semibold text-foreground underline underline-offset-4">
                Create an account
              </NuxtLink>
            </p>
          </UiCardContent>
        </UiCard>
      </div>
    </main>
  </div>
</template>
