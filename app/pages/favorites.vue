<script setup lang="ts">
import { LogIn } from '@lucide/vue'

useHead({
  title: 'Saved Favorites — RokMerl',
})

const { isAuthenticated } = useAuth()
</script>

<template>
  <div class="min-h-screen bg-background text-foreground">
    <LayoutAppNavbar variant="solid" />

    <CommonPageHeroBanner
      :title="$t('favorites.heroTitle')"
      :accent-word="$t('favorites.heroAccent')"
      :subtitle="$t('favorites.subtitle')"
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
        <h2 class="mt-3 text-lg font-bold">{{ $t('favorites.guestTitle') }}</h2>
        <p class="mt-1 max-w-sm text-sm text-muted-foreground">
          {{ $t('favorites.guestSubtitle') }}
        </p>
        <NuxtLink to="/auth/login" class="mt-5">
          <UiButton variant="brand" size="sm" class="px-6 font-semibold">
            {{ $t('nav.login') }}
          </UiButton>
        </NuxtLink>
      </div>

      <!-- Saved Favorites List -->
      <ProfileFavorites v-else :hide-heading="true" />
    </main>

    <LayoutAppFooter />
  </div>
</template>
