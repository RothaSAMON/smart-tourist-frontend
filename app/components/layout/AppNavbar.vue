<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import {
  ArrowUpRight,
  Building2,
  CalendarCheck2,
  CalendarDays,
  ChevronDown,
  Heart,
  Home,
  Lock,
  LogOut,
  Map as MapIcon,
  MapPin,
  Menu,
  Route,
  Settings,
  Sparkles,
  User,
} from '@lucide/vue'
import { Permission } from '@/enums/permission'

interface Props {
  variant?: 'transparent' | 'solid'
}

const props = withDefaults(defineProps<Props>(), {
  variant: 'transparent',
})

const route = useRoute()
const { t } = useI18n()
const { currentUser } = useTourismStore()
const { logout } = useAuth()
const { canViewOrPublic } = usePermissions()

async function handleNavbarLogout() {
  sidebarOpen.value = false
  await logout()
  await navigateTo('/auth/login')
}

const navLinks = computed(() => [
  { label: t('nav.home'), to: '/', icon: Home, permission: null },
  {
    label: t('nav.explore'),
    to: '/explore',
    icon: MapIcon,
    permission: Permission.VIEW_ATTRACTIONS,
  },
  {
    label: t('nav.provinces'),
    to: '/provinces',
    icon: CalendarDays,
    permission: Permission.VIEW_PROVINCES,
  },
  {
    label: t('nav.business'),
    to: '/business',
    icon: Building2,
    permission: Permission.VIEW_BUSINESSES,
  },
  {
    label: t('nav.itineraries'),
    to: '/itineraries',
    icon: Route,
    permission: Permission.VIEW_ITINERARIES,
  },
  {
    label: t('nav.community'),
    to: '/community',
    icon: Sparkles,
    permission: Permission.VIEW_POSTS,
  },
])

const canAccessPlanner = computed(() =>
  canViewOrPublic(Permission.VIEW_ITINERARIES),
)

function hasLinkPermission(permission: Permission | null): boolean {
  if (!permission) return true
  return canViewOrPublic(permission)
}

const sidebarOpen = ref(false)
const isScrolled = ref(false)
const isSolidSurface = computed(
  () => props.variant === 'solid' || isScrolled.value,
)

function handleScroll() {
  isScrolled.value = window.scrollY > 40
}

onMounted(() => {
  handleScroll()
  window.addEventListener('scroll', handleScroll, { passive: true })
})

onUnmounted(() => {
  window.removeEventListener('scroll', handleScroll)
})

function isActive(to: string) {
  if (to === '/') return route.path === '/'
  if (to === '/provinces') {
    return route.path.startsWith('/provinces') || route.path.startsWith('/events')
  }
  return route.path.startsWith(to)
}
</script>

<template>
  <header
    class="z-30 w-full transition-all duration-300"
    :class="
      props.variant === 'solid'
        ? 'sticky top-0 border-b border-border/80 bg-background/90 backdrop-blur-md'
        : isScrolled
          ? 'fixed top-0 right-0 left-0 border-b border-border/70 bg-background/85 shadow-2xs backdrop-blur-md'
          : 'fixed top-0 right-0 left-0 bg-transparent'
    "
  >
    <nav
      class="mx-auto flex max-w-7xl items-center justify-between px-4 py-3.5 sm:px-6 lg:px-8"
      aria-label="Main navigation"
    >
      <!-- Brand -->
      <NuxtLink
        to="/"
        class="flex shrink-0 items-center gap-2.5 transition-colors"
        :class="isSolidSurface ? 'text-foreground' : 'text-white'"
      >
        <img
          src="/icons/Rokmerl-Logo.png"
          alt="RokMerl"
          class="size-9 rounded-xl bg-white/95 object-contain p-0.5 shadow-sm"
        />
        <span class="font-display text-xl leading-none font-bold tracking-tight uppercase">
          <span>ROK</span><span class="brand-outline-text">MERL</span>
        </span>
      </NuxtLink>

      <!-- Desktop Glassmorphic Pill Navigation -->
      <ul
        class="hidden items-center gap-1 rounded-full border p-1.5 backdrop-blur-md transition-colors md:flex"
        :class="
          isSolidSurface
            ? 'border-border bg-neutral-100/90 shadow-2xs dark:border-white/15 dark:bg-white/[0.06]'
            : 'border-white/25 bg-black/30 shadow-sm'
        "
      >
        <li v-for="link in navLinks" :key="link.to">
          <NuxtLink
            v-if="hasLinkPermission(link.permission)"
            :to="link.to"
            class="inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-sm font-medium transition-all duration-200"
            :class="[
              isSolidSurface
                ? isActive(link.to)
                  ? 'bg-[#14221a] font-semibold text-white shadow-xs dark:bg-white dark:text-[#101d05]'
                  : 'text-neutral-600 hover:bg-neutral-200/70 hover:text-neutral-950 dark:text-white/80 dark:hover:bg-white/10 dark:hover:text-white'
                : isActive(link.to)
                  ? 'bg-white font-semibold text-[#101d05] shadow-xs'
                  : 'text-white/85 hover:bg-white/10 hover:text-white',
            ]"
          >
            {{ link.label }}
          </NuxtLink>
          <button
            v-else
            type="button"
            disabled
            :title="$t('nav.noPermission')"
            class="inline-flex cursor-not-allowed items-center gap-1.5 rounded-full px-4 py-1.5 text-sm font-medium opacity-45"
            :class="
              isSolidSurface ? 'text-muted-foreground' : 'text-white/70'
            "
          >
            {{ link.label }}
            <Lock class="size-3" />
          </button>
        </li>
      </ul>

      <!-- Right Actions (Desktop) -->
      <div class="hidden items-center gap-2.5 md:flex">
        <!-- Highlighted AI Planner CTA Pill (with circular icon badge) -->
        <NuxtLink
          v-if="canAccessPlanner"
          to="/planner"
          class="group inline-flex items-center gap-2.5 rounded-full bg-brand-lime py-1 pr-1 pl-4 text-sm font-bold text-brand-lime-foreground shadow-sm transition-all duration-200 hover:bg-brand-lime-hover"
          :class="isActive('/planner') ? 'ring-2 ring-brand-lime/60 ring-offset-2 ring-offset-background' : ''"
        >
          <span>{{ $t('nav.planner') }}</span>
          <span class="flex size-7 items-center justify-center rounded-full bg-[#101d05] text-brand-lime transition-transform duration-200 group-hover:scale-105">
            <ArrowUpRight class="size-3.5" />
          </span>
        </NuxtLink>
        <button
          v-else
          type="button"
          disabled
          :title="$t('nav.noPermission')"
          class="inline-flex cursor-not-allowed items-center gap-2 rounded-full bg-brand-lime py-1 pr-2 pl-4 text-sm font-bold text-brand-lime-foreground opacity-45"
        >
          <span>{{ $t('nav.planner') }}</span>
          <Lock class="size-3.5" />
        </button>

        <UiDropdownMenu v-if="currentUser">
          <UiDropdownMenuTrigger as-child>
            <button
              type="button"
              class="inline-flex items-center gap-2 rounded-full border py-1 pr-3 pl-1 text-sm font-semibold transition-colors outline-none"
              :class="
                isSolidSurface
                  ? 'border-border bg-background text-foreground hover:bg-muted'
                  : 'border-white/25 bg-white/15 text-white backdrop-blur-md hover:bg-white/25'
              "
              aria-label="Open account menu"
            >
              <UiAvatar class="size-7 border border-border/60">
                <UiAvatarImage
                  :src="currentUser.avatarUrl || '/icons/profile.png'"
                  :alt="currentUser.name || 'User'"
                />
                <UiAvatarFallback class="text-[10px]">
                  {{ (currentUser.name || 'U').slice(0, 2).toUpperCase() }}
                </UiAvatarFallback>
              </UiAvatar>
              <span>{{ (currentUser.name || 'Profile').split(' ')[0] }}</span>
              <ChevronDown class="size-3.5 opacity-60" />
            </button>
          </UiDropdownMenuTrigger>

          <UiDropdownMenuContent align="end" class="w-64">
            <div class="flex items-center justify-between gap-2 px-2.5 py-2">
              <div class="min-w-0 flex-1">
                <p class="truncate text-sm font-semibold text-foreground">
                  {{ currentUser.name }}
                </p>
                <p class="truncate text-xs text-muted-foreground">
                  {{ currentUser.email }}
                </p>
              </div>
              <button
                type="button"
                class="flex size-8 shrink-0 items-center justify-center rounded-lg text-destructive transition-colors bg-destructive/10 hover:bg-destructive/20"
                :title="$t('nav.logout')"
                :aria-label="$t('nav.logout')"
                @click="handleNavbarLogout"
              >
                <LogOut class="size-4" />
              </button>
            </div>
            <UiDropdownMenuSeparator />

            <!-- Group 1: My Activity -->
            <div class="px-1 py-1">
              <p class="px-2 pb-1 text-[10px] font-bold tracking-wider text-muted-foreground uppercase">
                My Activity
              </p>
              <UiDropdownMenuItem as-child>
                <NuxtLink to="/itineraries" class="flex cursor-pointer items-center gap-2.5 rounded-xl py-2">
                  <span class="flex size-7 items-center justify-center rounded-lg bg-brand-lime/20 text-brand-forest dark:text-brand-lime">
                    <Route class="size-3.5" />
                  </span>
                  <span class="font-medium">{{ $t('nav.itineraries') }}</span>
                </NuxtLink>
              </UiDropdownMenuItem>
              <UiDropdownMenuItem as-child>
                <NuxtLink to="/favorites" class="flex cursor-pointer items-center gap-2.5 rounded-xl py-2">
                  <span class="flex size-7 items-center justify-center rounded-lg bg-rose-500/10 text-rose-500">
                    <Heart class="size-3.5" />
                  </span>
                  <span class="font-medium">{{ $t('favorites.title') }}</span>
                </NuxtLink>
              </UiDropdownMenuItem>
              <UiDropdownMenuItem as-child>
                <NuxtLink to="/bookings" class="flex cursor-pointer items-center gap-2.5 rounded-xl py-2">
                  <span class="flex size-7 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                    <CalendarCheck2 class="size-3.5" />
                  </span>
                  <span class="font-medium">{{ $t('bookings.navLabel') }}</span>
                </NuxtLink>
              </UiDropdownMenuItem>
            </div>

            <UiDropdownMenuSeparator />

            <!-- Group 2: Account -->
            <div class="px-1 py-1">
              <p class="px-2 pb-1 text-[10px] font-bold tracking-wider text-muted-foreground uppercase">
                {{ $t('nav.account') }}
              </p>
              <UiDropdownMenuItem as-child>
                <NuxtLink to="/profile" class="flex cursor-pointer items-center gap-2.5 rounded-xl py-2">
                  <span class="flex size-7 items-center justify-center rounded-lg bg-muted text-foreground">
                    <User class="size-3.5" />
                  </span>
                  <span class="font-medium">{{ $t('nav.profile') }}</span>
                </NuxtLink>
              </UiDropdownMenuItem>
              <UiDropdownMenuItem as-child>
                <NuxtLink to="/settings" class="flex cursor-pointer items-center gap-2.5 rounded-xl py-2">
                  <span class="flex size-7 items-center justify-center rounded-lg bg-muted text-foreground">
                    <Settings class="size-3.5" />
                  </span>
                  <span class="font-medium">{{ $t('nav.settings') }}</span>
                </NuxtLink>
              </UiDropdownMenuItem>
            </div>

            <UiDropdownMenuSeparator />
            <div class="space-y-3 px-2 py-2" @click.stop>
              <div>
                <p class="mb-1.5 px-1 text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                  {{ $t('nav.language') }}
                </p>
                <CommonLanguageSwitcher mode="segmented" />
              </div>
              <div>
                <p class="mb-1.5 px-1 text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                  {{ $t('nav.appearance') }}
                </p>
                <CommonThemeToggle mode="segmented" />
              </div>
            </div>
          </UiDropdownMenuContent>
        </UiDropdownMenu>

        <template v-else>
          <UiDropdownMenu>
            <UiDropdownMenuTrigger as-child>
              <button
                type="button"
                class="flex size-9 items-center justify-center rounded-full border transition-colors outline-none"
                :class="
                  isSolidSurface
                    ? 'border-border bg-background text-foreground hover:bg-muted'
                    : 'border-white/25 bg-white/15 text-white backdrop-blur-md hover:bg-white/25'
                "
                aria-label="Language and theme options"
              >
                <Settings class="size-4" />
              </button>
            </UiDropdownMenuTrigger>
            <UiDropdownMenuContent align="end" class="w-64">
              <div class="space-y-3 p-2" @click.stop>
                <div>
                  <p class="mb-1.5 px-1 text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                    {{ $t('nav.language') }}
                  </p>
                  <CommonLanguageSwitcher mode="segmented" />
                </div>
                <div>
                  <p class="mb-1.5 px-1 text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                    {{ $t('nav.appearance') }}
                  </p>
                  <CommonThemeToggle mode="segmented" />
                </div>
              </div>
            </UiDropdownMenuContent>
          </UiDropdownMenu>

          <NuxtLink to="/auth/login">
            <UiButton
              :variant="isSolidSurface ? 'outline' : 'secondary'"
              size="sm"
              class="rounded-full px-4 font-semibold"
            >
              {{ $t('nav.login') }}
            </UiButton>
          </NuxtLink>
        </template>
      </div>

      <!-- Mobile Sidebar Trigger (shadcn-vue Sheet) -->
      <div class="md:hidden">
        <UiSheet v-model:open="sidebarOpen">
          <UiSheetTrigger as-child>
            <button
              type="button"
              class="flex size-10 items-center justify-center rounded-full transition-colors"
              :class="
                isSolidSurface
                  ? 'border border-border bg-background text-foreground hover:bg-muted'
                  : 'bg-white/15 text-white backdrop-blur-md hover:bg-white/25'
              "
              aria-label="Open navigation sidebar"
            >
              <Menu class="size-5" />
            </button>
          </UiSheetTrigger>

          <UiSheetContent side="right">
            <UiSheetHeader class="border-b border-border/70 pb-4">
              <div class="flex items-center gap-2.5">
                <img
                  src="/icons/Rokmerl-Logo.png"
                  alt="RokMerl"
                  class="size-9 rounded-xl bg-white/95 object-contain p-0.5 shadow-xs"
                />
                <div>
                  <UiSheetTitle>RokMerl</UiSheetTitle>
                  <UiSheetDescription>
                    {{ $t('nav.tagline') }}
                  </UiSheetDescription>
                </div>
              </div>
            </UiSheetHeader>

            <!-- User Summary Pill (when signed in) -->
            <div v-if="currentUser" class="px-5 pt-2">
              <NuxtLink
                to="/profile"
                class="flex items-center gap-3 rounded-2xl bg-surface-sky/80 p-3 transition-colors hover:bg-surface-sky"
                @click="sidebarOpen = false"
              >
                <UiAvatar class="size-10 border border-white shadow-xs">
                  <UiAvatarImage
                    :src="currentUser.avatarUrl || '/icons/profile.png'"
                    :alt="currentUser.name || 'User'"
                  />
                  <UiAvatarFallback>
                    {{ (currentUser.name || 'U').slice(0, 2).toUpperCase() }}
                  </UiAvatarFallback>
                </UiAvatar>
                <div class="min-w-0 flex-1">
                  <p class="truncate text-sm font-semibold text-foreground">
                    {{ currentUser.name }}
                  </p>
                  <p class="truncate text-xs text-muted-foreground">
                    {{ currentUser.email }}
                  </p>
                </div>
              </NuxtLink>
            </div>

            <!-- Sidebar Navigation Links -->
            <div class="flex-1 overflow-y-auto px-4 py-2">
              <!-- Highlighted Planner CTA -->
              <div class="mb-4 px-1">
                <NuxtLink
                  v-if="canAccessPlanner"
                  to="/planner"
                  class="block"
                  @click="sidebarOpen = false"
                >
                  <UiButton
                    variant="brand"
                    class="w-full gap-2 rounded-full font-semibold shadow-xs"
                  >
                    <Sparkles class="size-4" />
                    {{ $t('nav.planner') }}
                  </UiButton>
                </NuxtLink>
                <UiButton
                  v-else
                  type="button"
                  variant="brand"
                  disabled
                  :title="$t('nav.noPermission')"
                  class="w-full cursor-not-allowed gap-2 rounded-full font-semibold opacity-45"
                >
                  <Sparkles class="size-4" />
                  {{ $t('nav.planner') }}
                  <Lock class="size-3.5" />
                </UiButton>
              </div>

              <p class="mb-2 px-3 text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                {{ $t('nav.navigation') }}
              </p>
              <ul class="flex flex-col gap-1">
                <li v-for="link in navLinks" :key="link.to">
                  <NuxtLink
                    v-if="hasLinkPermission(link.permission)"
                    :to="link.to"
                    class="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors"
                    :class="
                      isActive(link.to)
                        ? 'bg-brand-lime font-semibold text-brand-lime-foreground shadow-2xs'
                        : 'text-foreground/85 hover:bg-muted'
                    "
                    @click="sidebarOpen = false"
                  >
                    <component :is="link.icon" class="size-4 shrink-0" />
                    <span>{{ link.label }}</span>
                  </NuxtLink>
                  <button
                    v-else
                    type="button"
                    disabled
                    :title="$t('nav.noPermission')"
                    class="flex w-full cursor-not-allowed items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-muted-foreground opacity-50"
                  >
                    <component :is="link.icon" class="size-4 shrink-0" />
                    <span>{{ link.label }}</span>
                    <Lock class="ml-auto size-3.5 shrink-0" />
                  </button>
                </li>
              </ul>

              <template v-if="currentUser">
                <UiSeparator class="my-4" />

                <!-- Group 1: My Activity -->
                <p class="mb-2 px-3 text-[11px] font-bold tracking-wider text-muted-foreground uppercase">
                  My Activity
                </p>
                <ul class="flex flex-col gap-1">
                  <li>
                    <NuxtLink
                      to="/itineraries"
                      class="flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-sm font-medium transition-colors"
                      :class="
                        isActive('/itineraries')
                          ? 'bg-brand-lime font-semibold text-brand-lime-foreground shadow-2xs'
                          : 'text-foreground/85 hover:bg-muted'
                      "
                      @click="sidebarOpen = false"
                    >
                      <span
                        class="flex size-7 shrink-0 items-center justify-center rounded-lg"
                        :class="
                          isActive('/itineraries')
                            ? 'bg-black/15 text-brand-lime-foreground'
                            : 'bg-brand-lime/20 text-brand-forest dark:text-brand-lime'
                        "
                      >
                        <Route class="size-3.5" />
                      </span>
                      <span>{{ $t('nav.itineraries') }}</span>
                    </NuxtLink>
                  </li>
                  <li>
                    <NuxtLink
                      to="/favorites"
                      class="flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-sm font-medium transition-colors"
                      :class="
                        isActive('/favorites')
                          ? 'bg-brand-lime font-semibold text-brand-lime-foreground shadow-2xs'
                          : 'text-foreground/85 hover:bg-muted'
                      "
                      @click="sidebarOpen = false"
                    >
                      <span
                        class="flex size-7 shrink-0 items-center justify-center rounded-lg"
                        :class="
                          isActive('/favorites')
                            ? 'bg-black/15 text-brand-lime-foreground'
                            : 'bg-rose-500/10 text-rose-500'
                        "
                      >
                        <Heart class="size-3.5" />
                      </span>
                      <span>{{ $t('favorites.title') }}</span>
                    </NuxtLink>
                  </li>
                  <li>
                    <NuxtLink
                      to="/bookings"
                      class="flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-sm font-medium transition-colors"
                      :class="
                        isActive('/bookings')
                          ? 'bg-brand-lime font-semibold text-brand-lime-foreground shadow-2xs'
                          : 'text-foreground/85 hover:bg-muted'
                      "
                      @click="sidebarOpen = false"
                    >
                      <span
                        class="flex size-7 shrink-0 items-center justify-center rounded-lg"
                        :class="
                          isActive('/bookings')
                            ? 'bg-black/15 text-brand-lime-foreground'
                            : 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                        "
                      >
                        <CalendarCheck2 class="size-3.5" />
                      </span>
                      <span>{{ $t('bookings.navLabel') }}</span>
                    </NuxtLink>
                  </li>
                </ul>

                <UiSeparator class="my-4" />

                <!-- Group 2: Account -->
                <p class="mb-2 px-3 text-[11px] font-bold tracking-wider text-muted-foreground uppercase">
                  {{ $t('nav.account') }}
                </p>
                <ul class="flex flex-col gap-1">
                  <li>
                    <NuxtLink
                      to="/profile"
                      class="flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-sm font-medium transition-colors"
                      :class="
                        isActive('/profile')
                          ? 'bg-brand-lime font-semibold text-brand-lime-foreground shadow-2xs'
                          : 'text-foreground/85 hover:bg-muted'
                      "
                      @click="sidebarOpen = false"
                    >
                      <span
                        class="flex size-7 shrink-0 items-center justify-center rounded-lg"
                        :class="
                          isActive('/profile')
                            ? 'bg-black/15 text-brand-lime-foreground'
                            : 'bg-muted text-foreground'
                        "
                      >
                        <User class="size-3.5" />
                      </span>
                      <span>{{ $t('nav.profile') }}</span>
                    </NuxtLink>
                  </li>
                  <li>
                    <NuxtLink
                      to="/settings"
                      class="flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-sm font-medium transition-colors"
                      :class="
                        isActive('/settings')
                          ? 'bg-brand-lime font-semibold text-brand-lime-foreground shadow-2xs'
                          : 'text-foreground/85 hover:bg-muted'
                      "
                      @click="sidebarOpen = false"
                    >
                      <span
                        class="flex size-7 shrink-0 items-center justify-center rounded-lg"
                        :class="
                          isActive('/settings')
                            ? 'bg-black/15 text-brand-lime-foreground'
                            : 'bg-muted text-foreground'
                        "
                      >
                        <Settings class="size-3.5" />
                      </span>
                      <span>{{ $t('nav.settings') }}</span>
                    </NuxtLink>
                  </li>
                </ul>
              </template>

              <UiSeparator class="my-4" />

              <div class="space-y-4 px-2">
                <div>
                  <p class="mb-2 px-1 text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                    {{ $t('nav.language') }}
                  </p>
                  <CommonLanguageSwitcher mode="segmented" />
                </div>

                <div>
                  <p class="mb-2 px-1 text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                    {{ $t('nav.appearance') }}
                  </p>
                  <CommonThemeToggle mode="segmented" />
                </div>
              </div>
            </div>

            <!-- Sidebar Footer CTA -->
            <UiSheetFooter>
              <NuxtLink
                v-if="currentUser"
                to="/profile"
                class="w-full"
                @click="sidebarOpen = false"
              >
                <UiButton variant="brand" class="w-full font-semibold">
                  <User class="size-4" />
                  {{ $t('nav.profile') }}
                </UiButton>
              </NuxtLink>
              <template v-else>
                <NuxtLink
                  to="/auth/login"
                  class="w-full"
                  @click="sidebarOpen = false"
                >
                  <UiButton variant="brand" class="w-full font-semibold">
                    {{ $t('nav.login') }}
                  </UiButton>
                </NuxtLink>
                <NuxtLink
                  to="/auth/register"
                  class="w-full"
                  @click="sidebarOpen = false"
                >
                  <UiButton variant="outline" class="w-full font-medium">
                    {{ $t('profile.createAccount') }}
                  </UiButton>
                </NuxtLink>
              </template>
            </UiSheetFooter>
          </UiSheetContent>
        </UiSheet>
      </div>
    </nav>
  </header>
</template>

<style scoped>
.brand-outline-text {
  -webkit-text-fill-color: transparent;
  -webkit-text-stroke: 1.25px currentColor;
}
</style>
