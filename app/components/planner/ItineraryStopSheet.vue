<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import { Loader2 } from '@lucide/vue'
import type {
  AddItineraryStopPayload,
  ApiItineraryItem,
  UpdateItineraryStopPayload,
} from '@/types/itinerary-api'

interface SelectOption {
  label: string
  value: string
}

const open = defineModel<boolean>('open', { required: true })

const props = defineProps<{
  editingStop: ApiItineraryItem | null
  totalDays: number
  defaultDayNumber: number
  defaultVisitOrder: number
  attractionOptions: SelectOption[]
  isSubmitting: boolean
  errorMessage: string
}>()

const emit = defineEmits<{
  submitAdd: [payload: AddItineraryStopPayload]
  submitUpdate: [payload: UpdateItineraryStopPayload]
}>()

const isEditing = computed(() => Boolean(props.editingStop))

const form = reactive({
  attraction_id: '',
  day_number: 1,
  visit_order: 1,
})

const localError = ref('')

const dayOptions = computed(() => {
  const days = Math.max(1, Number(props.totalDays) || 1)
  return Array.from({ length: days }, (_, idx) => ({
    label: `Day ${idx + 1}`,
    value: String(idx + 1),
  }))
})

function populateForm() {
  localError.value = ''
  if (props.editingStop) {
    form.attraction_id = String(props.editingStop.attraction_id)
    form.day_number = Math.max(1, Number(props.editingStop.day_number) || 1)
    form.visit_order = Math.max(1, Number(props.editingStop.visit_order) || 1)
  } else {
    form.attraction_id = props.attractionOptions[0]?.value ?? ''
    form.day_number = Math.max(1, props.defaultDayNumber || 1)
    form.visit_order = Math.max(1, props.defaultVisitOrder || 1)
  }
}

watch(
  () =>
    [
      open.value,
      props.editingStop,
      props.defaultDayNumber,
      props.defaultVisitOrder,
    ] as const,
  ([isOpen]) => {
    if (isOpen) populateForm()
  },
  { immediate: true },
)

function handleSubmit() {
  localError.value = ''
  const dayNumber = Math.floor(Number(form.day_number))
  const visitOrder = Math.floor(Number(form.visit_order))

  if (dayNumber < 1) {
    localError.value = 'Day number must be at least 1.'
    return
  }
  if (visitOrder < 1) {
    localError.value = 'Visit order must be at least 1.'
    return
  }

  if (isEditing.value) {
    const payload: UpdateItineraryStopPayload = {
      day_number: dayNumber,
      visit_order: visitOrder,
    }
    if (form.attraction_id) {
      payload.attraction_id = Number(form.attraction_id)
    }
    emit('submitUpdate', payload)
  } else {
    const attractionId = Number(form.attraction_id)
    if (!attractionId) {
      localError.value = 'Please select an attraction.'
      return
    }
    emit('submitAdd', {
      attraction_id: attractionId,
      day_number: dayNumber,
      visit_order: visitOrder,
    })
  }
}
</script>

<template>
  <UiSheet v-model:open="open">
    <UiSheetContent side="right" class="w-full sm:max-w-md">
      <UiSheetHeader class="border-b border-border/70 pb-4">
        <UiSheetTitle>
          {{ isEditing ? 'Update Destination Stop' : 'Add Destination Stop' }}
        </UiSheetTitle>
        <UiSheetDescription>
          {{
            isEditing
              ? 'Change which day or order this stop appears in your schedule.'
              : 'Pick an attraction and place it on a day in your itinerary.'
          }}
        </UiSheetDescription>
      </UiSheetHeader>

      <form
        class="flex min-h-0 flex-1 flex-col"
        @submit.prevent="handleSubmit"
      >
        <div class="flex-1 space-y-4 overflow-y-auto px-5 py-4">
          <div
            v-if="localError || errorMessage"
            class="rounded-xl border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 text-xs font-medium text-destructive"
          >
            {{ localError || errorMessage }}
          </div>

          <div class="space-y-1.5">
            <UiLabel>Attraction</UiLabel>
            <CommonSearchableSelect
              v-model="form.attraction_id"
              :options="attractionOptions"
              placeholder="Choose an attraction"
              search-placeholder="Search attraction..."
              aria-label="Choose attraction"
            />
          </div>

          <div class="grid grid-cols-2 gap-3">
            <div class="space-y-1.5">
              <UiLabel>Day</UiLabel>
              <CommonSearchableSelect
                :model-value="String(form.day_number)"
                :options="dayOptions"
                placeholder="Day 1"
                search-placeholder="Search day..."
                aria-label="Select day"
                @update:model-value="form.day_number = Number($event) || 1"
              />
            </div>

            <div class="space-y-1.5">
              <UiLabel for="stop-visit-order">Visit Order</UiLabel>
              <UiInput
                id="stop-visit-order"
                v-model.number="form.visit_order"
                type="number"
                min="1"
                required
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
              {{
                isSubmitting
                  ? 'Saving...'
                  : isEditing
                    ? 'Update Stop'
                    : 'Add Stop'
              }}
            </UiButton>
          </div>
        </UiSheetFooter>
      </form>
    </UiSheetContent>
  </UiSheet>
</template>
