<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import {
  Building2,
  CalendarCheck2,
  ChevronDown,
  Heart,
  Home,
  Lock,
  LogOut,
  Map as MapIcon,
  MapPin,
  Menu,
  Pencil,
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
    icon: MapPin,
    permission: Permission.VIEW_PROVINCES,
  },
  {
    label: t('nav.business'),
    to: '/business',
    icon: Building2,
    permission: Permission.VIEW_BUSINESSES,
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

function handleScroll() {
  isScrolled.value = window.scrollY > 120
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
  return route.path.startsWith(to)
}
</script>

<template>
  <header
    class="relative z-30 w-full"
    :class="
      props.variant === 'solid'
        ? 'sticky top-0 border-b border-border/80 bg-background/90 backdrop-blur-md'
        : ''
    "
  >
    <nav
      class="mx-auto flex items-center justify-between px-5 py-4 sm:px-8 lg:px-10"
      :class="props.variant === 'solid' ? 'max-w-7xl' : ''"
      aria-label="Main navigation"
    >
      <!-- Brand -->
      <NuxtLink
        to="/"
        class="flex items-center gap-2.5"
        :class="props.variant === 'solid' ? 'text-foreground' : 'text-white'"
      >
        <img
          src="/icons/Rokmerl-Logo.png"
          alt="RokMerl"
          class="size-9 rounded-xl bg-white/95 object-contain p-0.5 shadow-sm"
        />
        <span class="text-lg font-semibold tracking-tight">RokMerl</span>
      </NuxtLink>

      <!-- Desktop Links -->
      <ul class="hidden items-center gap-7 md:flex">
        <li v-for="link in navLinks" :key="link.to">
          <NuxtLink
            v-if="hasLinkPermission(link.permission)"
            :to="link.to"
            class="inline-flex items-center gap-1.5 text-sm font-medium transition-colors"
            :class="[
              props.variant === 'solid'
                ? isActive(link.to)
                  ? 'font-semibold text-foreground underline decoration-brand-lime decoration-2 underline-offset-8'
                  : 'text-muted-foreground hover:text-foreground'
                : isActive(link.to)
                  ? 'font-semibold text-brand-lime'
                  : 'text-white/90 hover:text-brand-lime',
            ]"
          >
            {{ link.label }}
          </NuxtLink>
          <button
            v-else
            type="button"
            disabled
            :title="$t('nav.noPermission')"
            class="inline-flex cursor-not-allowed items-center gap-1.5 text-sm font-medium opacity-45"
            :class="
              props.variant === 'solid' ? 'text-muted-foreground' : 'text-white/70'
            "
          >
            {{ link.label }}
            <Lock class="size-3" />
          </button>
        </li>
      </ul>

      <!-- Right Actions (Desktop) -->
      <div class="hidden items-center gap-2.5 md:flex">
        <!-- Highlighted Planner CTA Badge -->
        <NuxtLink v-if="canAccessPlanner" to="/planner">
          <UiButton
            variant="brand"
            size="sm"
            class="gap-1.5 rounded-full px-4 font-semibold shadow-xs"
            :class="isActive('/planner') ? 'ring-2 ring-brand-lime/50 ring-offset-2 ring-offset-background' : ''"
          >
            <Pencil class="size-3.5" />
            {{ $t('nav.planner') }}
          </UiButton>
        </NuxtLink>
        <UiButton
          v-else
          type="button"
          variant="brand"
          size="sm"
          disabled
          :title="$t('nav.noPermission')"
          class="cursor-not-allowed gap-1.5 rounded-full px-4 font-semibold opacity-45"
        >
          <Pencil class="size-3.5" />
          {{ $t('nav.planner') }}
          <Lock class="size-3" />
        </UiButton>

        <UiDropdownMenu v-if="currentUser">
          <UiDropdownMenuTrigger as-child>
            <button
              type="button"
              class="inline-flex items-center gap-2 rounded-full border py-1 pr-3 pl-1 text-sm font-semibold transition-colors outline-none"
              :class="
                props.variant === 'solid'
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
            <UiDropdownMenuItem as-child>
              <NuxtLink to="/profile" class="flex cursor-pointer items-center gap-2">
                <User class="size-4" />
                <span>{{ $t('nav.profile') }}</span>
              </NuxtLink>
            </UiDropdownMenuItem>
            <UiDropdownMenuItem as-child>
              <NuxtLink to="/favorites" class="flex cursor-pointer items-center gap-2">
                <Heart class="size-4" />
                <span>{{ $t('favorites.title') }}</span>
              </NuxtLink>
            </UiDropdownMenuItem>
            <UiDropdownMenuItem as-child>
              <NuxtLink to="/bookings" class="flex cursor-pointer items-center gap-2">
                <CalendarCheck2 class="size-4" />
                <span>{{ $t('bookings.navLabel') }}</span>
              </NuxtLink>
            </UiDropdownMenuItem>
            <UiDropdownMenuItem as-child>
              <NuxtLink to="/settings" class="flex cursor-pointer items-center gap-2">
                <Settings class="size-4" />
                <span>{{ $t('nav.settings') }}</span>
              </NuxtLink>
            </UiDropdownMenuItem>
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
                  props.variant === 'solid'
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
              :variant="props.variant === 'solid' ? 'outline' : 'secondary'"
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
                props.variant === 'solid'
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
                    <Pencil class="size-4" />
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
                  <Pencil class="size-4" />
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
                <p class="mb-2 px-3 text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                  {{ $t('nav.account') }}
                </p>
                <ul class="flex flex-col gap-1">
                  <li>
                    <NuxtLink
                      to="/profile"
                      class="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors"
                      :class="
                        isActive('/profile')
                          ? 'bg-brand-lime font-semibold text-brand-lime-foreground shadow-2xs'
                          : 'text-foreground/85 hover:bg-muted'
                      "
                      @click="sidebarOpen = false"
                    >
                      <User class="size-4 shrink-0" />
                      <span>{{ $t('nav.profile') }}</span>
                    </NuxtLink>
                  </li>
                  <li>
                    <NuxtLink
                      to="/favorites"
                      class="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors"
                      :class="
                        isActive('/favorites')
                          ? 'bg-brand-lime font-semibold text-brand-lime-foreground shadow-2xs'
                          : 'text-foreground/85 hover:bg-muted'
                      "
                      @click="sidebarOpen = false"
                    >
                      <Heart class="size-4 shrink-0" />
                      <span>{{ $t('favorites.title') }}</span>
                    </NuxtLink>
                  </li>
                  <li>
                    <NuxtLink
                      to="/bookings"
                      class="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors"
                      :class="
                        isActive('/bookings')
                          ? 'bg-brand-lime font-semibold text-brand-lime-foreground shadow-2xs'
                          : 'text-foreground/85 hover:bg-muted'
                      "
                      @click="sidebarOpen = false"
                    >
                      <CalendarCheck2 class="size-4 shrink-0" />
                      <span>{{ $t('bookings.navLabel') }}</span>
                    </NuxtLink>
                  </li>
                  <li>
                    <NuxtLink
                      to="/settings"
                      class="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors"
                      :class="
                        isActive('/settings')
                          ? 'bg-brand-lime font-semibold text-brand-lime-foreground shadow-2xs'
                          : 'text-foreground/85 hover:bg-muted'
                      "
                      @click="sidebarOpen = false"
                    >
                      <Settings class="size-4 shrink-0" />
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

    <!-- Floating Mobile Menu Button when scrolling past transparent hero -->
    <Teleport to="body">
      <Transition
        enter-active-class="transition duration-200 ease-out"
        enter-from-class="opacity-0 scale-90 -translate-y-2"
        enter-to-class="opacity-100 scale-100 translate-y-0"
        leave-active-class="transition duration-150 ease-in"
        leave-from-class="opacity-100 scale-100 translate-y-0"
        leave-to-class="opacity-0 scale-90 -translate-y-2"
      >
        <button
          v-if="props.variant === 'transparent' && isScrolled && !sidebarOpen"
          type="button"
          class="fixed top-4 right-4 z-40 flex size-11 items-center justify-center rounded-full border border-border bg-background/95 text-foreground shadow-lg backdrop-blur-md transition-transform active:scale-95 md:hidden"
          aria-label="Open navigation sidebar"
          @click="sidebarOpen = true"
        >
          <Menu class="size-5" />
        </button>
      </Transition>
    </Teleport>
  </header>
</template>
