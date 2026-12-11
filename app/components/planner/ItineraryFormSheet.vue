<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import { Loader2, Plus, Trash2 } from '@lucide/vue'
import type {
  ApiItinerary,
  CreateItineraryItemInput,
  CreateItineraryPayload,
  UpdateItineraryPayload,
} from '@/types/itinerary-api'

interface SelectOption {
  label: string
  value: string
}

interface DraftStopRow {
  uid: number
  attraction_id: string
  day_number: number
  visit_order: number
}

const open = defineModel<boolean>('open', { required: true })

const props = defineProps<{
  editingItinerary: ApiItinerary | null
  attractionOptions: SelectOption[]
  loadAttractionOptions?: () => Promise<void>
  defaultUserId: number
  isSubmitting: boolean
  errorMessage: string
}>()

const emit = defineEmits<{
  submitCreate: [payload: CreateItineraryPayload]
  submitUpdate: [payload: UpdateItineraryPayload]
}>()

const isEditing = computed(() => Boolean(props.editingItinerary))

const mergedAttractionOptions = computed<SelectOption[]>(() => {
  const byVal = new Map<string, SelectOption>()
  for (const opt of props.attractionOptions) {
    byVal.set(opt.value, opt)
  }
  const existingItems = props.editingItinerary?.items ?? []
  for (const item of existingItems) {
    const val = String(item.attraction_id)
    if (!byVal.has(val) && item.attraction?.name) {
      const label = item.attraction.province?.name
        ? `${item.attraction.name} (${item.attraction.province.name})`
        : item.attraction.name
      byVal.set(val, { label, value: val })
    }
  }
  return Array.from(byVal.values())
})

let uidCounter = 1

const form = reactive({
  title: '',
  total_days: 3,
  budget: 0,
})

const draftStops = ref<DraftStopRow[]>([])
const includeStopsOnEdit = ref(false)
const localError = ref('')

const dayOptions = computed(() => {
  const days = Math.max(1, Number(form.total_days) || 1)
  return Array.from({ length: days }, (_, idx) => ({
    label: `Day ${idx + 1}`,
    value: String(idx + 1),
  }))
})

function populateForm() {
  localError.value = ''
  const item = props.editingItinerary
  if (item) {
    form.title = item.title ?? ''
    form.total_days = Math.max(1, Number(item.total_days) || 1)
    form.budget = Math.max(0, Number(item.budget) || 0)
    includeStopsOnEdit.value = false
    draftStops.value = (item.items ?? []).map((stop) => ({
      uid: uidCounter++,
      attraction_id: String(stop.attraction_id),
      day_number: Math.max(1, Number(stop.day_number) || 1),
      visit_order: Math.max(1, Number(stop.visit_order) || 1),
    }))
  } else {
    form.title = ''
    form.total_days = 3
    form.budget = 250
    includeStopsOnEdit.value = false
    draftStops.value = []
  }
}

watch(
  () => [open.value, props.editingItinerary] as const,
  ([isOpen]) => {
    if (isOpen) populateForm()
  },
  { immediate: true },
)

function addStopRow() {
  const defaultAttraction = props.attractionOptions[0]?.value ?? ''
  const day = 1
  const nextOrder =
    draftStops.value.filter((s) => s.day_number === day).length + 1
  draftStops.value.push({
    uid: uidCounter++,
    attraction_id: defaultAttraction,
    day_number: day,
    visit_order: nextOrder,
  })
}

function removeStopRow(uid: number) {
  draftStops.value = draftStops.value.filter((row) => row.uid !== uid)
}

function handleSubmit() {
  localError.value = ''
  const title = form.title.trim()
  const totalDays = Math.floor(Number(form.total_days))
  const budget = Number(form.budget)

  if (!title) {
    localError.value = 'Please enter a trip title.'
    return
  }
  if (!Number.isFinite(totalDays) || totalDays < 1) {
    localError.value = 'Total days must be at least 1.'
    return
  }
  if (!Number.isFinite(budget) || budget < 0) {
    localError.value = 'Budget must be 0 or greater.'
    return
  }

  const normalizedItems: CreateItineraryItemInput[] = []
  const shouldIncludeItems = !isEditing.value
    ? draftStops.value.length > 0
    : includeStopsOnEdit.value

  if (shouldIncludeItems) {
    for (const row of draftStops.value) {
      const attractionId = Number(row.attraction_id)
      const dayNumber = Math.floor(Number(row.day_number))
      const visitOrder = Math.floor(Number(row.visit_order))
      if (!attractionId || dayNumber < 1 || visitOrder < 1) {
        localError.value =
          'Each stop requires an attraction, day >= 1, and visit order >= 1.'
        return
      }
      normalizedItems.push({
        attraction_id: attractionId,
        day_number: dayNumber,
        visit_order: visitOrder,
      })
    }
  }

  if (isEditing.value) {
    const payload: UpdateItineraryPayload = {
      title,
      total_days: totalDays,
      budget,
    }
    if (includeStopsOnEdit.value) {
      payload.items = normalizedItems
    }
    emit('submitUpdate', payload)
  } else {
    const payload: CreateItineraryPayload = {
      title,
      total_days: totalDays,
      budget,
    }
    if (normalizedItems.length > 0) {
      payload.items = normalizedItems
    }
    emit('submitCreate', payload)
  }
}
</script>

<template>
  <UiSheet v-model:open="open">
    <UiSheetContent side="right" class="w-full sm:max-w-lg">
      <UiSheetHeader class="border-b border-border/70 pb-4">
        <UiSheetTitle>
          {{ isEditing ? 'Edit Itinerary' : 'Create New Itinerary' }}
        </UiSheetTitle>
        <UiSheetDescription>
          {{
            isEditing
              ? 'Update your trip title, total days, budget, or stops.'
              : 'Set up your trip container and optionally add initial attraction stops.'
          }}
        </UiSheetDescription>
      </UiSheetHeader>

      <form
        class="flex min-h-0 flex-1 flex-col"
        novalidate
        @submit.prevent="handleSubmit"
      >
        <div
          v-if="localError || errorMessage"
          role="alert"
          class="mx-5 mt-3 shrink-0 rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-xs font-medium text-amber-900 dark:border-amber-700/70 dark:bg-amber-950/50 dark:text-amber-200"
        >
          {{ localError || errorMessage }}
        </div>

        <div class="flex-1 space-y-4 overflow-y-auto px-5 py-4">
          <div class="space-y-1.5">
            <UiLabel for="itinerary-title">
              Trip Title <span class="text-destructive">*</span>
            </UiLabel>
            <UiInput
              id="itinerary-title"
              v-model="form.title"
              placeholder="e.g. My Siem Reap Vacation"
              :class="localError && !form.title.trim() ? 'border-destructive focus-visible:border-destructive' : ''"
              @input="localError = ''"
            />
          </div>

          <div class="grid grid-cols-2 gap-3">
            <div class="space-y-1.5">
              <UiLabel for="itinerary-days">
                Total Days <span class="text-destructive">*</span>
              </UiLabel>
              <UiInput
                id="itinerary-days"
                v-model.number="form.total_days"
                type="number"
                min="1"
                max="30"
                :class="localError && Number(form.total_days) < 1 ? 'border-destructive focus-visible:border-destructive' : ''"
                @input="localError = ''"
              />
            </div>

            <div class="space-y-1.5">
              <UiLabel for="itinerary-budget">Budget (USD)</UiLabel>
              <UiInput
                id="itinerary-budget"
                v-model.number="form.budget"
                type="number"
                min="0"
                step="0.01"
              />
            </div>
          </div>

          <UiSeparator />

          <!-- Optional Stops Builder -->
          <div class="space-y-3">
            <div class="flex items-center justify-between gap-2">
              <div>
                <p class="text-sm font-semibold text-foreground">
                  {{ isEditing ? 'Replace All Stops (Optional)' : 'Initial Stops (Optional)' }}
                </p>
                <p class="text-xs text-muted-foreground">
                  {{
                    isEditing
                      ? 'Leave unchecked to only update trip info without touching existing stops.'
                      : 'You can add stops now or build your day-by-day schedule after creating.'
                  }}
                </p>
              </div>
              <UiButton
                v-if="!isEditing || includeStopsOnEdit"
                type="button"
                variant="outline"
                size="sm"
                class="h-8 shrink-0 text-xs"
                @click="addStopRow"
              >
                <Plus class="size-3.5" />
                Add Stop
              </UiButton>
            </div>

            <label
              v-if="isEditing"
              class="flex cursor-pointer items-center gap-2 rounded-xl border border-border/80 bg-muted/30 px-3 py-2 text-xs font-medium text-foreground"
            >
              <input
                v-model="includeStopsOnEdit"
                type="checkbox"
                class="size-4 rounded border-border accent-brand-lime"
              />
              <span>Include and replace stops list on save</span>
            </label>

            <div
              v-if="(!isEditing || includeStopsOnEdit) && draftStops.length > 0"
              class="space-y-2.5"
            >
              <div
                v-for="(row, index) in draftStops"
                :key="row.uid"
                class="space-y-2.5 rounded-xl border border-border/80 bg-muted/20 p-3"
              >
                <div class="flex items-center justify-between">
                  <span class="text-xs font-semibold text-muted-foreground">
                    Stop #{{ index + 1 }}
                  </span>
                  <button
                    type="button"
                    class="rounded-lg p-1 text-destructive transition-colors hover:bg-destructive/10"
                    aria-label="Remove stop"
                    @click="removeStopRow(row.uid)"
                  >
                    <Trash2 class="size-3.5" />
                  </button>
                </div>

                <div class="space-y-1">
                  <UiLabel class="text-xs">Attraction</UiLabel>
                  <CommonSearchableSelect
                    v-model="row.attraction_id"
                    :options="mergedAttractionOptions"
                    :load-options="loadAttractionOptions"
                    placeholder="Select attraction"
                    search-placeholder="Search attraction..."
                    aria-label="Select attraction"
                  />
                </div>

                <div class="grid grid-cols-2 gap-2.5">
                  <div class="space-y-1">
                    <UiLabel class="text-xs">Day</UiLabel>
                    <CommonSearchableSelect
                      :model-value="String(row.day_number)"
                      :options="dayOptions"
                      placeholder="Day 1"
                      search-placeholder="Search day..."
                      aria-label="Select day number"
                      @update:model-value="row.day_number = Number($event) || 1"
                    />
                  </div>
                  <div class="space-y-1">
                    <UiLabel class="text-xs">Visit Order</UiLabel>
                    <UiInput
                      v-model.number="row.visit_order"
                      type="number"
                      min="1"
                      class="h-10"
                    />
                  </div>
                </div>
              </div>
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
              {{
                isSubmitting
                  ? 'Saving...'
                  : isEditing
                    ? 'Save Changes'
                    : 'Create Itinerary'
              }}
            </UiButton>
          </div>
        </UiSheetFooter>
      </form>
    </UiSheetContent>
  </UiSheet>
</template>
