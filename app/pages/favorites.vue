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

    <main class="mx-auto max-w-6xl px-4 pt-10 pb-16 sm:px-6 sm:pt-12 lg:px-8">
      <!-- Clean Editorial Header (No Cover Banner) -->
      <header class="mb-8">
        <p class="text-xs font-semibold tracking-wide text-brand-forest dark:text-brand-lime">
          Your saved collection
        </p>
        <h1 class="mt-1.5 text-4xl font-black tracking-tight text-foreground sm:text-5xl">
          {{ $t('favorites.title') }}
        </h1>
        <p class="mt-3 max-w-xl text-sm leading-relaxed text-muted-foreground sm:text-base">
          {{ $t('favorites.subtitle') }}
        </p>
      </header>

      <!-- Guest Prompt -->
      <div
        v-if="!isAuthenticated"
        class="flex flex-col items-center justify-center rounded-3xl border border-border bg-card px-6 py-16 text-center"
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
      <ProfileFavorites v-else :hide-heading="true" layout="editorial" />
    </main>

    <LayoutAppFooter />
  </div>
</template>
