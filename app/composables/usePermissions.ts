import { computed } from 'vue'
import { Permission } from '@/enums/permission'

export type OwnedResource = 'attractions' | 'businesses' | 'itineraries' | 'posts'

export interface OwnedRecord {
  user_id?: number | string | null
  user?: { id?: number | string | null } | null
}

const PRIVILEGED_ROLES = new Set(['developer', 'admin'])

export function isForbiddenError(err: unknown): boolean {
  const fetchErr = err as {
    statusCode?: number
    status?: number
    response?: { status?: number }
  }
  return (
    fetchErr?.statusCode === 403 ||
    fetchErr?.status === 403 ||
    fetchErr?.response?.status === 403
  )
}

export function usePermissions() {
  const { user, isAuthenticated, permissions, permissionsLoaded } = useAuth()

  const isPrivilegedRole = computed(() => {
    if (!isAuthenticated.value || !user.value) return false
    const roles = Array.isArray(user.value.roles) ? user.value.roles : []
    return roles.some((role) =>
      PRIVILEGED_ROLES.has(String(role).trim().toLowerCase()),
    )
  })

  function isRecordOwner(record?: OwnedRecord | null): boolean {
    if (!isAuthenticated.value || !user.value?.id || !record) return false
    const ownerId = record.user_id ?? record.user?.id
    if (ownerId === null || ownerId === undefined || ownerId === '') {
      return false
    }
    return Number(ownerId) === Number(user.value.id)
  }

  function can(permission: Permission): boolean {
    if (!isAuthenticated.value) return false
    return permissions.value[permission] === true
  }

  function canEditRecord(
    resource: OwnedResource,
    record?: OwnedRecord | null,
  ): boolean {
    if (!isAuthenticated.value || !user.value) return false
    if (isPrivilegedRole.value) return true
    if (!isRecordOwner(record)) return false
    return can(`edit ${resource}` as Permission)
  }

  function canDeleteRecord(
    resource: OwnedResource,
    record?: OwnedRecord | null,
  ): boolean {
    if (!isAuthenticated.value || !user.value) return false
    if (isPrivilegedRole.value) return true
    if (!isRecordOwner(record)) return false
    return can(`delete ${resource}` as Permission)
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

  // Posts (Community) permissions
  const canViewPosts = computed(() => canViewOrPublic(Permission.VIEW_POSTS))
  const canPreviewPosts = computed(() =>
    canViewOrPublic(Permission.PREVIEW_POSTS),
  )
  const canCreatePosts = computed(() => can(Permission.CREATE_POSTS))
  const canEditPosts = computed(() => can(Permission.EDIT_POSTS))
  const canDeletePosts = computed(() => can(Permission.DELETE_POSTS))

  // Bookings permissions
  const canViewBookings = computed(() => can(Permission.VIEW_BOOKINGS))
  const canPreviewBookings = computed(() => can(Permission.PREVIEW_BOOKINGS))
  const canCreateBookings = computed(() => can(Permission.CREATE_BOOKINGS))
  const canEditBookings = computed(() => can(Permission.EDIT_BOOKINGS))
  const canDeleteBookings = computed(() => can(Permission.DELETE_BOOKINGS))

  // Global Status permission
  const canEditStatus = computed(() => can(Permission.EDIT_STATUS))

  return {
    permissions,
    permissionsLoaded,
    isPrivilegedRole,
    isRecordOwner,
    can,
    canAny,
    canAll,
    canViewOrPublic,
    canEditRecord,
    canDeleteRecord,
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
    canViewPosts,
    canPreviewPosts,
    canCreatePosts,
    canEditPosts,
    canDeletePosts,
    canViewBookings,
    canPreviewBookings,
    canCreateBookings,
    canEditBookings,
    canDeleteBookings,
    canEditStatus,
  }
}
