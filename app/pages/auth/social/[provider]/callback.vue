<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { AlertCircle, CheckCircle2, Loader2 } from '@lucide/vue'
import {
  isSocialProvider,
  parseSocialCallbackQuery,
  SOCIAL_PROVIDER_META,
} from '@/lib/social-auth'

type CallbackState =
  | { kind: 'exchanging'; providerLabel: string }
  | { kind: 'redirecting'; userName: string }
  | { kind: 'error'; title: string; message: string }

useHead({
  title: 'Signing in — RokMerl',
})

const route = useRoute()
const { completeSocialLogin, resolveRedirectPath, extractError } = useAuth()

const initialProviderLabel = isSocialProvider(route.params.provider)
  ? SOCIAL_PROVIDER_META[route.params.provider].label
  : 'your account'

const state = ref<CallbackState>({
  kind: 'exchanging',
  providerLabel: initialProviderLabel,
})

onMounted(async () => {
  const provider = route.params.provider
  if (!isSocialProvider(provider)) {
    state.value = {
      kind: 'error',
      title: 'Unsupported sign-in provider',
      message: 'The requested social sign-in provider is not supported.',
    }
    return
  }

  const providerLabel = SOCIAL_PROVIDER_META[provider].label
  const parsed = parseSocialCallbackQuery(route.query)

  switch (parsed.kind) {
    case 'provider_error': {
      if (parsed.error === 'access_denied') {
        state.value = {
          kind: 'error',
          title: 'Sign-in cancelled',
          message: `You cancelled the ${providerLabel} sign-in request.`,
        }
        return
      }

      state.value = {
        kind: 'error',
        title: `${providerLabel} sign-in failed`,
        message: parsed.description || parsed.error,
      }
      return
    }

    case 'missing_code': {
      state.value = {
        kind: 'error',
        title: 'Missing authorization code',
        message: `We did not receive an authorization code from ${providerLabel}. Please try signing in again.`,
      }
      return
    }

    case 'valid': {
      state.value = {
        kind: 'exchanging',
        providerLabel,
      }

      try {
        const response = await completeSocialLogin(provider, parsed.query)
        state.value = {
          kind: 'redirecting',
          userName: response.data.name,
        }
        await navigateTo(resolveRedirectPath(response.data), { replace: true })
      } catch (err) {
        const extracted = extractError(err)
        state.value = {
          kind: 'error',
          title: `Unable to complete ${providerLabel} sign-in`,
          message: extracted.message,
        }
      }
      return
    }

    default: {
      const _exhaustive: never = parsed
      return _exhaustive
    }
  }
})
</script>

<template>
  <div class="min-h-screen bg-background text-foreground">
    <LayoutAppNavbar variant="solid" />

    <main class="mx-auto max-w-md px-4 py-16 sm:px-6">
      <UiCard class="p-2 sm:p-4">
        <UiCardHeader>
          <UiCardTitle class="text-2xl">
            <template v-if="state.kind === 'exchanging'">
              Completing sign-in
            </template>
            <template v-else-if="state.kind === 'redirecting'">
              Welcome back
            </template>
            <template v-else>
              {{ state.title }}
            </template>
          </UiCardTitle>
          <UiCardDescription>
            <template v-if="state.kind === 'exchanging'">
              Verifying your {{ state.providerLabel }} account with RokMerl.
            </template>
            <template v-else-if="state.kind === 'redirecting'">
              Signed in as {{ state.userName }}. Redirecting you now.
            </template>
            <template v-else>
              We could not finish signing you in.
            </template>
          </UiCardDescription>
        </UiCardHeader>

        <UiCardContent>
          <div
            v-if="state.kind === 'exchanging'"
            class="flex items-center gap-3 rounded-xl border border-border bg-muted/40 px-4 py-4 text-sm text-muted-foreground"
          >
            <Loader2 class="size-5 shrink-0 animate-spin text-foreground" />
            <span>Signing you in with {{ state.providerLabel }}...</span>
          </div>

          <div
            v-else-if="state.kind === 'redirecting'"
            class="flex items-center gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-4 text-sm font-medium text-emerald-950"
          >
            <CheckCircle2 class="size-5 shrink-0 text-emerald-600" />
            <span>Signed in as {{ state.userName }}. Redirecting...</span>
          </div>

          <div v-else class="space-y-4">
            <div
              role="alert"
              class="flex items-start gap-2.5 rounded-xl border border-destructive/30 bg-destructive/10 px-3.5 py-3 text-xs font-medium text-destructive"
            >
              <AlertCircle class="mt-0.5 size-4 shrink-0" />
              <span>{{ state.message }}</span>
            </div>

            <div class="flex flex-wrap gap-2.5">
              <NuxtLink to="/auth/login">
                <UiButton variant="brand" size="sm" class="font-semibold">
                  Back to Log in
                </UiButton>
              </NuxtLink>
              <NuxtLink to="/">
                <UiButton variant="outline" size="sm">
                  Back to Home
                </UiButton>
              </NuxtLink>
            </div>
          </div>
        </UiCardContent>
      </UiCard>
    </main>
  </div>
</template>
