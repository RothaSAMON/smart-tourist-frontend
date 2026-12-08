<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import {
  AlertCircle,
  ArrowLeft,
  ArrowUpRight,
  Calendar,
  CheckCircle2,
  DollarSign,
  Lightbulb,
  Loader2,
  Save,
  Sparkles,
  Star,
  Trash2,
} from '@lucide/vue'
import { DEFAULT_ATTRACTION_IMAGE } from '@/composables/useAttractionsApi'
import type {
  AiGeneratedPlan,
  AiPlanDay,
  CreateItineraryItemInput,
} from '@/types/itinerary-api'

const open = defineModel<boolean>('open', { required: true })

const props = withDefaults(
  defineProps<{
    initialProvinceName?: string
  }>(),
  {
    initialProvinceName: '',
  },
)

const emit = defineEmits<{
  saved: [itineraryId: number]
}>()

const { t } = useI18n()
const router = useRouter()
const { user: authUser } = useAuth()
const { generateAiItinerary, createItinerary } = useItinerariesApi()

const promptText = ref('')
const isGenerating = ref(false)
const isSavingPreview = ref(false)
const errorMessage = ref('')
const isUnauthorized = ref(false)

// Generated plan state (preview or instant-saved)
const generatedPlan = ref<AiGeneratedPlan | null>(null)
const savedItineraryId = ref<number | null>(null)
const editableDays = ref<AiPlanDay[]>([])

const suggestionPrompts = [
  'Plan a 3-day trip to Siem Reap with $150 budget, I love temples and street food',
  '2-day relaxing getaway in Kampot with $100 budget, nature and local cafes',
  '3-day beach escape to Koh Rong with $200 budget, snorkeling and sunsets',
  '2-day cultural trip in Phnom Penh with $80 budget, palaces and night markets',
]

const totalPreviewStops = computed(() =>
  editableDays.value.reduce((sum, d) => sum + d.destinations.length, 0),
)

const resolvedTotalDays = computed(() => {
  const fromPlan = Number(generatedPlan.value?.total_days ?? 0)
  if (Number.isFinite(fromPlan) && fromPlan > 0) return fromPlan
  return Math.max(1, editableDays.value.length)
})

const resolvedBudget = computed(() => {
  const fromPlan = Number(generatedPlan.value?.budget ?? 0)
  return Number.isFinite(fromPlan) && fromPlan >= 0 ? fromPlan : 0
})

watch(
  open,
  (isOpen) => {
    if (isOpen && props.initialProvinceName && !promptText.value.trim()) {
      promptText.value = `Plan a 2-day trip to ${props.initialProvinceName} with $150 budget, include top attractions and local food`
    }
  },
  { immediate: true },
)

function clearErrors() {
  errorMessage.value = ''
  isUnauthorized.value = false
}

function useSuggestion(text: string) {
  promptText.value = text
  clearErrors()
}

function removePreviewDestination(dayNumber: number, index: number) {
  const day = editableDays.value.find((d) => d.day_number === dayNumber)
  if (!day) return
  day.destinations.splice(index, 1)
  day.destinations.forEach((dest, idx) => {
    dest.visit_order = idx + 1
  })
}

function backToPrompt() {
  generatedPlan.value = null
  savedItineraryId.value = null
  editableDays.value = []
  clearErrors()
}

function parseApiError(err: unknown) {
  const fetchErr = err as {
    statusCode?: number
    status?: number
    response?: { status?: number }
    data?: { message?: string; errors?: Record<string, string[]> }
    message?: string
  }
  const status =
    fetchErr?.statusCode ?? fetchErr?.status ?? fetchErr?.response?.status

  if (status === 401) {
    isUnauthorized.value = true
    errorMessage.value = t('aiPlanner.errorUnauthorized')
    return
  }
  if (status === 429) {
    errorMessage.value = t('aiPlanner.errorRateLimit')
    return
  }
  if (status === 422 && fetchErr?.data?.errors) {
    const firstErr = Object.values(fetchErr.data.errors)[0]?.[0]
    errorMessage.value =
      firstErr || fetchErr.data.message || t('aiPlanner.errorValidation')
    return
  }

  errorMessage.value =
    fetchErr?.data?.message ||
    fetchErr?.message ||
    'Unable to generate trip plan. Please try again.'
}

async function handleGenerate(saveImmediately: boolean) {
  if (isGenerating.value) return
  clearErrors()

  const prompt = promptText.value.trim()
  if (!prompt) {
    errorMessage.value = 'Please describe your trip idea first.'
    return
  }

  isGenerating.value = true
  try {
    const res = await generateAiItinerary({
      prompt,
      save: saveImmediately,
    })

    generatedPlan.value = res.plan
    editableDays.value = (res.plan?.days ?? []).map((day) => ({
      ...day,
      destinations: (day.destinations ?? []).map((dest) => ({ ...dest })),
    }))

    if (res.saved && res.data?.id) {
      savedItineraryId.value = res.data.id
      emit('saved', res.data.id)
    } else {
      savedItineraryId.value = null
    }
  } catch (err) {
    parseApiError(err)
  } finally {
    isGenerating.value = false
  }
}

async function handleSavePreviewPlan() {
  if (!generatedPlan.value || isSavingPreview.value) return
  clearErrors()

  const flatItems: CreateItineraryItemInput[] = []
  for (const day of editableDays.value) {
    day.destinations.forEach((dest, idx) => {
      flatItems.push({
        attraction_id: dest.attraction_id,
        day_number: day.day_number,
        visit_order: idx + 1,
      })
    })
  }

  isSavingPreview.value = true
  try {
    const created = await createItinerary({
      user_id: authUser.value?.id,
      title: generatedPlan.value.title,
      total_days: resolvedTotalDays.value,
      budget: resolvedBudget.value,
      items: flatItems,
    })

    if (created?.id) {
      savedItineraryId.value = created.id
      emit('saved', created.id)
      open.value = false
      await router.push(`/planner/${created.id}`)
    }
  } catch (err) {
    parseApiError(err)
  } finally {
    isSavingPreview.value = false
  }
}

function getDestImage(dest: AiPlanDay['destinations'][number]): string {
  return (
    dest.attraction?.image_urls?.[0] ||
    dest.attraction?.image_url ||
    DEFAULT_ATTRACTION_IMAGE
  )
}

function formatMoney(val?: number | string | null): string {
  const num = Number(val ?? 0)
  if (!Number.isFinite(num)) return '$0'
  return `$${num.toLocaleString('en-US', {
    minimumFractionDigits: num % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  })}`
}
</script>

<template>
  <UiSheet v-model:open="open">
    <UiSheetContent side="right" class="w-full sm:max-w-2xl">
      <UiSheetHeader class="border-b border-border/70 pb-4">
        <UiSheetTitle class="flex items-center gap-2">
          <span
            class="flex size-7 items-center justify-center rounded-lg bg-brand-lime text-brand-lime-foreground"
          >
            <Sparkles class="size-4" />
          </span>
          <span>{{ $t('aiPlanner.title') }}</span>
        </UiSheetTitle>
        <UiSheetDescription>
          {{ $t('aiPlanner.subtitle') }}
        </UiSheetDescription>
      </UiSheetHeader>

      <!-- LOADING STATE -->
      <div
        v-if="isGenerating"
        class="flex flex-1 flex-col gap-5 overflow-y-auto px-5 py-6"
      >
        <div
          class="flex items-center gap-3 rounded-2xl border border-brand-lime/40 bg-brand-lime/10 px-4 py-3.5"
        >
          <Loader2 class="size-5 shrink-0 animate-spin text-foreground" />
          <div>
            <p class="text-sm font-semibold text-foreground">
              {{ $t('aiPlanner.generatingTitle') }}
            </p>
            <p class="text-xs text-muted-foreground">
              {{ $t('aiPlanner.generatingSubtitle') }}
            </p>
          </div>
        </div>

        <div class="space-y-4">
          <UiCard v-for="n in 2" :key="n">
            <UiCardHeader class="space-y-2 pb-3">
              <div class="flex items-center gap-2">
                <UiSkeleton class="size-8 rounded-xl" />
                <div class="space-y-1.5">
                  <UiSkeleton class="h-4 w-36 rounded-md" />
                  <UiSkeleton class="h-3 w-52 rounded-md" />
                </div>
              </div>
            </UiCardHeader>
            <UiCardContent class="space-y-2.5">
              <div
                v-for="s in 2"
                :key="s"
                class="flex items-center gap-3 rounded-xl border border-border/70 p-2.5"
              >
                <UiSkeleton class="size-12 shrink-0 rounded-lg" />
                <div class="flex-1 space-y-1.5">
                  <UiSkeleton class="h-4 w-2/3 rounded-md" />
                  <UiSkeleton class="h-3 w-5/6 rounded-md" />
                </div>
              </div>
            </UiCardContent>
          </UiCard>
        </div>
      </div>

      <!-- GENERATED PLAN PREVIEW / SAVED VIEW -->
      <div
        v-else-if="generatedPlan"
        class="flex flex-1 flex-col overflow-hidden"
      >
        <div class="flex-1 space-y-5 overflow-y-auto px-5 py-4">
          <div
            v-if="errorMessage"
            role="alert"
            class="flex items-start gap-2 rounded-xl border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 text-xs font-medium text-destructive"
          >
            <AlertCircle class="mt-0.5 size-4 shrink-0" />
            <span>{{ errorMessage }}</span>
          </div>

          <div
            v-if="savedItineraryId"
            class="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-800 dark:border-emerald-800/60 dark:bg-emerald-950/40 dark:text-emerald-300"
          >
            <span class="flex items-center gap-2">
              <CheckCircle2 class="size-4 shrink-0" />
              {{ $t('aiPlanner.savedNotice') }}
            </span>
            <NuxtLink
              :to="`/planner/${savedItineraryId}`"
              class="inline-flex items-center gap-1 underline underline-offset-4"
              @click="open = false"
            >
              {{ $t('planner.openPlan') }}
              <ArrowUpRight class="size-3.5" />
            </NuxtLink>
          </div>

          <!-- Plan Summary Header -->
          <div class="rounded-2xl border border-border/80 bg-surface-sky/50 p-4">
            <div class="flex flex-wrap items-center gap-2">
              <UiBadge variant="brand" class="gap-1 text-[11px] font-semibold">
                <Sparkles class="size-3" />
                {{
                  generatedPlan.source === 'gemini'
                    ? 'Gemini AI'
                    : $t('aiPlanner.smartPlan')
                }}
              </UiBadge>
              <UiBadge variant="secondary" class="text-[11px]">
                <Calendar class="size-3" />
                {{ resolvedTotalDays }}
                {{ resolvedTotalDays === 1 ? $t('planner.day') : $t('planner.days') }}
              </UiBadge>
              <UiBadge v-if="resolvedBudget > 0" variant="secondary" class="text-[11px]">
                <DollarSign class="size-3" />
                {{ formatMoney(resolvedBudget) }} {{ $t('planner.budget') }}
              </UiBadge>
              <UiBadge variant="outline" class="text-[11px]">
                {{ $t('aiPlanner.estEntrance') }}:
                {{ formatMoney(generatedPlan.estimated_entrance_cost) }}
              </UiBadge>
            </div>

            <h3 class="mt-2.5 text-lg font-bold tracking-tight text-foreground">
              {{ generatedPlan.title }}
            </h3>
            <p
              v-if="generatedPlan.summary"
              class="mt-1 text-xs leading-relaxed text-muted-foreground sm:text-sm"
            >
              {{ generatedPlan.summary }}
            </p>
          </div>

          <!-- Day-by-Day Cards -->
          <div class="animate-stagger space-y-4">
            <UiCard v-for="day in editableDays" :key="day.day_number">
              <UiCardHeader class="border-b border-border/60 pb-3">
                <div class="flex items-center gap-2.5">
                  <span
                    class="flex size-8 shrink-0 items-center justify-center rounded-xl bg-brand-lime text-xs font-bold text-brand-lime-foreground"
                  >
                    D{{ day.day_number }}
                  </span>
                  <div class="min-w-0">
                    <UiCardTitle class="text-sm sm:text-base">
                      {{ $t('planner.day') }} {{ day.day_number }}
                      <span v-if="day.theme" class="font-normal text-muted-foreground">
                        · {{ day.theme }}
                      </span>
                    </UiCardTitle>
                    <p
                      v-if="day.tip"
                      class="mt-0.5 flex items-center gap-1 text-xs text-muted-foreground"
                    >
                      <Lightbulb class="size-3 shrink-0 text-amber-500" />
                      <span>{{ day.tip }}</span>
                    </p>
                  </div>
                </div>
              </UiCardHeader>

              <UiCardContent class="space-y-2.5 pt-3.5">
                <div
                  v-for="(dest, idx) in day.destinations"
                  :key="`${day.day_number}-${dest.attraction_id}-${idx}`"
                  class="flex items-start gap-3 rounded-xl border border-border/75 bg-muted/20 p-2.5"
                >
                  <img
                    :src="getDestImage(dest)"
                    :alt="dest.attraction?.name || `Attraction #${dest.attraction_id}`"
                    class="size-14 shrink-0 rounded-lg bg-muted object-cover"
                  />

                  <div class="min-w-0 flex-1">
                    <div class="flex flex-wrap items-center gap-1.5">
                      <span class="text-xs font-bold text-muted-foreground">
                        #{{ idx + 1 }}
                      </span>
                      <NuxtLink
                        :to="`/attractions/${dest.attraction_id}`"
                        target="_blank"
                        class="truncate text-sm font-semibold text-foreground hover:underline"
                      >
                        {{ dest.attraction?.name || `Attraction #${dest.attraction_id}` }}
                      </NuxtLink>
                    </div>

                    <p
                      v-if="dest.note"
                      class="mt-0.5 text-xs leading-relaxed text-muted-foreground"
                    >
                      {{ dest.note }}
                    </p>

                    <div class="mt-1.5 flex flex-wrap items-center gap-2.5 text-[11px] text-muted-foreground">
                      <span v-if="dest.attraction?.entrance_fee != null">
                        {{
                          Number(dest.attraction.entrance_fee) > 0
                            ? formatMoney(dest.attraction.entrance_fee)
                            : 'Free'
                        }}
                      </span>
                      <span
                        v-if="dest.attraction?.average_rating"
                        class="inline-flex items-center gap-0.5"
                      >
                        <Star class="size-3 fill-amber-400 text-amber-400" />
                        {{ Number(dest.attraction.average_rating).toFixed(1) }}
                      </span>
                    </div>
                  </div>

                  <button
                    v-if="!savedItineraryId"
                    type="button"
                    class="flex size-7 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
                    title="Remove stop"
                    aria-label="Remove stop"
                    @click="removePreviewDestination(day.day_number, idx)"
                  >
                    <Trash2 class="size-3.5" />
                  </button>
                </div>

                <p
                  v-if="day.destinations.length === 0"
                  class="py-3 text-center text-xs text-muted-foreground"
                >
                  {{ $t('planner.noStopsDay', { day: day.day_number }) }}
                </p>
              </UiCardContent>
            </UiCard>
          </div>
        </div>

        <!-- Preview / Saved Footer -->
        <UiSheetFooter class="flex-col gap-2 border-t border-border/70 px-5 py-4 sm:flex-row sm:justify-between">
          <UiButton
            type="button"
            variant="outline"
            size="sm"
            class="gap-1.5"
            @click="backToPrompt"
          >
            <ArrowLeft class="size-3.5" />
            {{ $t('aiPlanner.editInputs') }}
          </UiButton>

          <div class="flex items-center gap-2">
            <NuxtLink
              v-if="savedItineraryId"
              :to="`/planner/${savedItineraryId}`"
              @click="open = false"
            >
              <UiButton variant="brand" size="sm" class="gap-1.5 font-semibold">
                {{ $t('planner.openPlan') }}
                <ArrowUpRight class="size-4" />
              </UiButton>
            </NuxtLink>

            <UiButton
              v-else
              type="button"
              variant="brand"
              size="sm"
              class="gap-1.5 font-semibold"
              :disabled="isSavingPreview || totalPreviewStops === 0"
              @click="handleSavePreviewPlan"
            >
              <Loader2 v-if="isSavingPreview" class="size-4 animate-spin" />
              <Save v-else class="size-4" />
              {{
                isSavingPreview
                  ? $t('common.saving')
                  : $t('aiPlanner.saveThisPlan')
              }}
            </UiButton>
          </div>
        </UiSheetFooter>
      </div>

      <!-- PROMPT-ONLY INPUT FORM -->
      <form
        v-else
        class="flex flex-1 flex-col overflow-hidden"
        @submit.prevent="handleGenerate(false)"
      >
        <div class="flex-1 space-y-5 overflow-y-auto px-5 py-5">
          <!-- Error Alert -->
          <div
            v-if="errorMessage"
            role="alert"
            class="flex flex-col gap-2 rounded-xl border border-destructive/30 bg-destructive/10 px-3.5 py-3 text-xs font-medium text-destructive"
          >
            <div class="flex items-start gap-2">
              <AlertCircle class="mt-0.5 size-4 shrink-0" />
              <span>{{ errorMessage }}</span>
            </div>
            <NuxtLink v-if="isUnauthorized" to="/auth/login" class="w-fit">
              <UiButton variant="brand" size="sm" class="h-7 text-xs font-semibold">
                {{ $t('nav.login') }}
              </UiButton>
            </NuxtLink>
          </div>

          <!-- Single Prompt Box -->
          <div class="space-y-2">
            <UiLabel for="ai-prompt" class="text-sm font-semibold">
              Describe your dream Cambodia trip
            </UiLabel>
            <UiTextarea
              id="ai-prompt"
              v-model="promptText"
              rows="5"
              placeholder="e.g. Plan a 3-day trip to Siem Reap with $150 budget, I love temples and street food"
              class="resize-none rounded-2xl text-sm leading-relaxed"
              required
            />
          </div>

          <!-- Quick Suggestion Chips -->
          <div class="space-y-2.5">
            <p class="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
              Try an example
            </p>
            <div class="flex flex-col gap-2">
              <button
                v-for="suggestion in suggestionPrompts"
                :key="suggestion"
                type="button"
                class="flex items-start gap-2.5 rounded-2xl border border-border/80 bg-muted/30 px-3.5 py-2.5 text-left text-xs leading-relaxed text-foreground/85 transition-colors hover:border-brand-lime/70 hover:bg-brand-lime/10"
                @click="useSuggestion(suggestion)"
              >
                <Sparkles class="mt-0.5 size-3.5 shrink-0 text-emerald-600 dark:text-brand-lime" />
                <span>{{ suggestion }}</span>
              </button>
            </div>
          </div>
        </div>

        <UiSheetFooter class="flex-col gap-2 border-t border-border/70 px-5 py-4 sm:flex-row sm:justify-end">
          <UiButton
            type="button"
            variant="outline"
            class="gap-1.5 font-semibold"
            :disabled="!promptText.trim()"
            @click="handleGenerate(true)"
          >
            <Save class="size-4" />
            {{ $t('aiPlanner.generateAndSave') }}
          </UiButton>
          <UiButton
            type="submit"
            variant="brand"
            class="gap-1.5 font-semibold"
            :disabled="!promptText.trim()"
          >
            <Sparkles class="size-4" />
            {{ $t('aiPlanner.generatePreview') }}
          </UiButton>
        </UiSheetFooter>
      </form>
    </UiSheetContent>
  </UiSheet>
</template>
