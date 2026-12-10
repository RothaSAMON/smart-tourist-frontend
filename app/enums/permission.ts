export enum Permission {
  // Attractions
  VIEW_ATTRACTIONS = 'view attractions',
  PREVIEW_ATTRACTIONS = 'preview attractions',
  CREATE_ATTRACTIONS = 'create attractions',
  EDIT_ATTRACTIONS = 'edit attractions',
  DELETE_ATTRACTIONS = 'delete attractions',

  // Bookings
  VIEW_BOOKINGS = 'view bookings',
  PREVIEW_BOOKINGS = 'preview bookings',
  CREATE_BOOKINGS = 'create bookings',
  EDIT_BOOKINGS = 'edit bookings',
  DELETE_BOOKINGS = 'delete bookings',

  // Businesses
  VIEW_BUSINESSES = 'view businesses',
  PREVIEW_BUSINESSES = 'preview businesses',
  CREATE_BUSINESSES = 'create businesses',
  EDIT_BUSINESSES = 'edit businesses',
  DELETE_BUSINESSES = 'delete businesses',

  // Categories
  VIEW_CATEGORIES = 'view categories',
  PREVIEW_CATEGORIES = 'preview categories',
  CREATE_CATEGORIES = 'create categories',
  EDIT_CATEGORIES = 'edit categories',
  DELETE_CATEGORIES = 'delete categories',

  // Events
  VIEW_EVENTS = 'view events',
  PREVIEW_EVENTS = 'preview events',
  CREATE_EVENTS = 'create events',
  EDIT_EVENTS = 'edit events',
  DELETE_EVENTS = 'delete events',

  // Itineraries
  VIEW_ITINERARIES = 'view itineraries',
  PREVIEW_ITINERARIES = 'preview itineraries',
  CREATE_ITINERARIES = 'create itineraries',
  EDIT_ITINERARIES = 'edit itineraries',
  DELETE_ITINERARIES = 'delete itineraries',

  // Log Viewer
  VIEW_LOG_VIEWER = 'view log_viewer',

  // Permissions
  VIEW_PERMISSIONS = 'view permissions',
  PREVIEW_PERMISSIONS = 'preview permissions',
  CREATE_PERMISSIONS = 'create permissions',
  EDIT_PERMISSIONS = 'edit permissions',
  DELETE_PERMISSIONS = 'delete permissions',

  // Posts
  VIEW_POSTS = 'view posts',
  PREVIEW_POSTS = 'preview posts',
  CREATE_POSTS = 'create posts',
  EDIT_POSTS = 'edit posts',
  DELETE_POSTS = 'delete posts',

  // Provinces
  VIEW_PROVINCES = 'view provinces',
  PREVIEW_PROVINCES = 'preview provinces',
  CREATE_PROVINCES = 'create provinces',
  EDIT_PROVINCES = 'edit provinces',
  DELETE_PROVINCES = 'delete provinces',

  // Roles
  VIEW_ROLES = 'view roles',
  PREVIEW_ROLES = 'preview roles',
  CREATE_ROLES = 'create roles',
  EDIT_ROLES = 'edit roles',
  DELETE_ROLES = 'delete roles',

  // Status
  EDIT_STATUS = 'edit status',

  // Tags
  VIEW_TAGS = 'view tags',
  PREVIEW_TAGS = 'preview tags',
  CREATE_TAGS = 'create tags',
  EDIT_TAGS = 'edit tags',
  DELETE_TAGS = 'delete tags',

  // Users
  VIEW_USERS = 'view users',
  PREVIEW_USERS = 'preview users',
  CREATE_USERS = 'create users',
  EDIT_USERS = 'edit users',
  DELETE_USERS = 'delete users',
}

export type UserPermissions = Partial<Record<Permission, boolean>>
