import { computed } from 'vue'
import { Permission } from '@/enums/permission'

export function usePermissions() {
  const { isAuthenticated, permissions, permissionsLoaded } = useAuth()

  function can(permission: Permission): boolean {
    if (!isAuthenticated.value) return false
    return permissions.value[permission] === true
  }

  function canAny(list: Permission[]): boolean {
    return list.some((permission) => can(permission))
  }

  function canAll(list: Permission[]): boolean {
    return list.every((permission) => can(permission))
  }

  /**
   * Public read check:
   * - Unauthenticated visitors can browse public pages.
   * - Authenticated users are checked against their `/me` permissions once loaded.
   */
  function canViewOrPublic(permission: Permission): boolean {
    if (!isAuthenticated.value) return true
    if (!permissionsLoaded.value) return true
    return permissions.value[permission] === true
  }

  // Attractions permissions
  const canViewAttractions = computed(() =>
    canViewOrPublic(Permission.VIEW_ATTRACTIONS),
  )
  const canPreviewAttractions = computed(() =>
    canViewOrPublic(Permission.PREVIEW_ATTRACTIONS),
  )
  const canCreateAttractions = computed(() =>
    can(Permission.CREATE_ATTRACTIONS),
  )
  const canEditAttractions = computed(() => can(Permission.EDIT_ATTRACTIONS))
  const canDeleteAttractions = computed(() =>
    can(Permission.DELETE_ATTRACTIONS),
  )

  // Businesses permissions
  const canViewBusinesses = computed(() =>
    canViewOrPublic(Permission.VIEW_BUSINESSES),
  )
  const canPreviewBusinesses = computed(() =>
    canViewOrPublic(Permission.PREVIEW_BUSINESSES),
  )
  const canCreateBusinesses = computed(() => can(Permission.CREATE_BUSINESSES))
  const canEditBusinesses = computed(() => can(Permission.EDIT_BUSINESSES))
  const canDeleteBusinesses = computed(() => can(Permission.DELETE_BUSINESSES))

  // Provinces & Events permissions
  const canViewProvinces = computed(() =>
    canViewOrPublic(Permission.VIEW_PROVINCES),
  )
  const canPreviewProvinces = computed(() =>
    canViewOrPublic(Permission.PREVIEW_PROVINCES),
  )
  const canViewEvents = computed(() => canViewOrPublic(Permission.VIEW_EVENTS))
  const canPreviewEvents = computed(() =>
    canViewOrPublic(Permission.PREVIEW_EVENTS),
  )

  // Itineraries permissions
  const canViewItineraries = computed(() =>
    canViewOrPublic(Permission.VIEW_ITINERARIES),
  )
  const canPreviewItineraries = computed(() =>
    canViewOrPublic(Permission.PREVIEW_ITINERARIES),
  )
  const canCreateItineraries = computed(() =>
    can(Permission.CREATE_ITINERARIES),
  )
  const canEditItineraries = computed(() => can(Permission.EDIT_ITINERARIES))
  const canDeleteItineraries = computed(() =>
    can(Permission.DELETE_ITINERARIES),
  )

  return {
    permissions,
    permissionsLoaded,
    can,
    canAny,
    canAll,
    canViewOrPublic,
    canViewAttractions,
    canPreviewAttractions,
    canCreateAttractions,
    canEditAttractions,
    canDeleteAttractions,
    canViewBusinesses,
    canPreviewBusinesses,
    canCreateBusinesses,
    canEditBusinesses,
    canDeleteBusinesses,
    canViewProvinces,
    canPreviewProvinces,
    canViewEvents,
    canPreviewEvents,
    canViewItineraries,
    canPreviewItineraries,
    canCreateItineraries,
    canEditItineraries,
    canDeleteItineraries,
  }
}
