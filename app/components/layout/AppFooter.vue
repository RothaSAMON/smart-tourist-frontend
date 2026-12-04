<script setup lang="ts">
import { Compass } from '@lucide/vue'
import { Permission } from '@/enums/permission'

const currentYear = new Date().getFullYear()
const { t } = useI18n()
const { canViewOrPublic } = usePermissions()

const footerLinks = computed(() => [
  { label: t('footer.explore'), to: '/explore', permission: Permission.VIEW_ATTRACTIONS },
  {
    label: t('footer.provincesEvents'),
    to: '/provinces',
    permission: Permission.VIEW_PROVINCES,
  },
  {
    label: t('footer.planner'),
    to: '/planner',
    permission: Permission.VIEW_ITINERARIES,
  },
  { label: t('footer.profile'), to: '/profile', permission: null },
  {
    label: t('footer.business'),
    to: '/business',
    permission: Permission.VIEW_BUSINESSES,
  },
  {
    label: t('footer.community'),
    to: '/community',
    permission: Permission.VIEW_POSTS,
  },
])
</script>

<template>
  <footer class="mt-16 border-t border-border/70 py-10">
    <div
      class="mx-auto flex max-w-7xl flex-col items-center justify-between gap-6 px-4 sm:flex-row sm:px-6 lg:px-8"
    >
      <NuxtLink to="/" class="flex items-center gap-2.5">
        <span
          class="flex size-8 items-center justify-center rounded-lg bg-brand-lime text-brand-lime-foreground"
        >
          <Compass class="size-4" />
        </span>
        <span class="text-base font-semibold tracking-tight text-foreground">
          RokMerl
        </span>
      </NuxtLink>

      <p class="text-center text-xs text-muted-foreground sm:text-left">
        {{ $t('footer.copyright', { year: currentYear }) }}
      </p>

      <div class="flex flex-wrap items-center justify-center gap-5 text-xs font-medium text-muted-foreground">
        <template v-for="link in footerLinks" :key="link.to">
          <NuxtLink
            v-if="!link.permission || canViewOrPublic(link.permission)"
            :to="link.to"
            class="transition-colors hover:text-foreground"
          >
            {{ link.label }}
          </NuxtLink>
          <button
            v-else
            type="button"
            disabled
            :title="$t('nav.noPermission')"
            class="cursor-not-allowed opacity-45"
          >
            {{ link.label }}
          </button>
        </template>
      </div>
    </div>
  </footer>
</template>
