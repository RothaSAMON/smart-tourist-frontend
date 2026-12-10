import { computed } from 'vue'
import type { UserPermissions } from '@/enums/permission'
import { UserType } from '@/enums/role'
import { parseSafeRedirectUrl } from '@/lib/social-auth'
import type {
  ApiErrorPayload,
  AuthUser,
  LoginRequest,
  LoginResponse,
  MeResponse,
  RegisterRequest,
  RegisterResponse,
  SocialLoginResponse,
  SocialProvider,
  SocialRedirectResponse,
  SocialTokenLoginRequest,
  UpdateMeRequest,
  UpdateMeResponse,
  UpdatePasswordRequest,
} from '@/types/auth'

function normalizeAuthUser(user: AuthUser): AuthUser {
  const avatarUrl =
    'profile_url' in user
      ? user.profile_url || undefined
      : user.avatarUrl || undefined

  return {
    ...user,
    avatarUrl,
  }
}

function stripPermissionsForCookie(user: AuthUser): AuthUser {
  const { permissions: _, ...cookieSafeUser } = user
  return cookieSafeUser
}

function extractUpdatedUser(
  data: UpdateMeResponse['data'] | undefined,
): AuthUser | null {
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    return null
  }
  const candidate = 'user' in data ? data.user : data
  if (
    candidate &&
    typeof candidate === 'object' &&
    !Array.isArray(candidate) &&
    typeof candidate.name === 'string' &&
    candidate.name.length > 0
  ) {
    return candidate
  }
  return null
}

let inFlightFetchMe: Promise<AuthUser | null> | null = null

export function useAuth() {
  const config = useRuntimeConfig()
  const store = useTourismStore()

  const accessToken = useCookie<string | null>('access_token', {
    sameSite: 'lax',
    default: () => null,
  })
  const tokenType = useCookie<string>('token_type', {
    sameSite: 'lax',
    default: () => 'Bearer',
  })
  const userCookie = useCookie<AuthUser | null>('auth_user', {
    sameSite: 'lax',
    default: () => null,
  })

  const permissions = useState<UserPermissions>('auth_permissions', () => ({}))
  const permissionsLoaded = useState<boolean>(
    'auth_permissions_loaded',
    () => false,
  )

  // Hydrate store from persisted cookie if present
  if (userCookie.value) {
    const normalizedCookieUser = normalizeAuthUser(userCookie.value)
    if (normalizedCookieUser.avatarUrl !== userCookie.value.avatarUrl) {
      userCookie.value = stripPermissionsForCookie(normalizedCookieUser)
      store.setAuthUser(normalizedCookieUser)
    } else if (!store.currentUser.value) {
      store.setAuthUser(normalizedCookieUser)
    }
  }

  const isAuthenticated = computed(() => Boolean(accessToken.value))

  function getApiBase() {
    return String(config.public.apiBase || '').replace(/\/+$/, '')
  }

  function getAuthHeaders(): Record<string, string> {
    const headers: Record<string, string> = {
      Accept: 'application/json',
      'Content-Type': 'application/json',
    }
    if (accessToken.value) {
      headers.Authorization = `${tokenType.value || 'Bearer'} ${accessToken.value}`
    }
    return headers
  }

  function getMultipartAuthHeaders(): Record<string, string> {
    const headers: Record<string, string> = {
      Accept: 'application/json',
    }
    if (accessToken.value) {
      headers.Authorization = `${tokenType.value || 'Bearer'} ${accessToken.value}`
    }
    return headers
  }

  async function persistAuthSession(
    response: LoginResponse,
  ): Promise<LoginResponse> {
    const normalizedUser = normalizeAuthUser(response.data)
    accessToken.value = response.token.accessToken
    tokenType.value = response.token.tokenType || 'Bearer'
    userCookie.value = stripPermissionsForCookie(normalizedUser)
    store.setAuthUser(normalizedUser)

    if (normalizedUser.permissions) {
      permissions.value = normalizedUser.permissions
      permissionsLoaded.value = true
    } else {
      await fetchMe()
    }

    return {
      ...response,
      data: normalizedUser,
    }
  }

  async function login(payload: LoginRequest): Promise<LoginResponse> {
    const response = await $fetch<LoginResponse>(`${getApiBase()}/auth/login`, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
      },
      body: {
        email: payload.email.trim(),
        password: payload.password,
      },
    })

    if (!response.success || !response.token?.accessToken) {
      throw new Error(response.message || 'Login failed. Please try again.')
    }

    return await persistAuthSession(response)
  }

  async function getSocialRedirectUrl(
    provider: SocialProvider,
  ): Promise<string> {
    const response = await $fetch<SocialRedirectResponse>(
      `${getApiBase()}/auth/social/${provider}/redirect`,
      {
        method: 'GET',
        headers: {
          Accept: 'application/json',
        },
      },
    )

    const redirectUrl = response.success
      ? parseSafeRedirectUrl(response.data?.url)
      : null

    if (!redirectUrl) {
      throw new Error(response.message || 'Unable to initialize social login.')
    }

    return redirectUrl
  }

  async function startSocialLogin(provider: SocialProvider): Promise<void> {
    const redirectUrl = await getSocialRedirectUrl(provider)
    if (import.meta.client) {
      window.location.assign(redirectUrl)
    }
  }

  async function completeSocialLogin(
    provider: SocialProvider,
    query: Record<string, string>,
  ): Promise<SocialLoginResponse> {
    const response = await $fetch<SocialLoginResponse>(
      `${getApiBase()}/auth/social/${provider}/callback`,
      {
        method: 'GET',
        headers: {
          Accept: 'application/json',
        },
        query,
      },
    )

    if (!response.success || !response.token?.accessToken) {
      throw new Error(
        response.message || 'Social login failed. Please try again.',
      )
    }

    return await persistAuthSession(response)
  }

  async function loginWithSocialToken(
    provider: SocialProvider,
    payload: SocialTokenLoginRequest,
  ): Promise<SocialLoginResponse> {
    const response = await $fetch<SocialLoginResponse>(
      `${getApiBase()}/auth/social/${provider}/token`,
      {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json',
        },
        body: {
          token: payload.token.trim(),
        },
      },
    )

    if (!response.success || !response.token?.accessToken) {
      throw new Error(
        response.message || 'Social login failed. Please try again.',
      )
    }

    return await persistAuthSession(response)
  }

  async function register(payload: RegisterRequest): Promise<RegisterResponse> {
    const response = await $fetch<RegisterResponse>(
      `${getApiBase()}/auth/register`,
      {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json',
        },
        body: {
          name: payload.name.trim(),
          email: payload.email.trim(),
          password: payload.password,
          password_confirmation: payload.password_confirmation,
          phone: payload.phone.trim(),
          user_type: payload.user_type,
        },
      },
    )

    if (!response.success) {
      throw new Error(response.message || 'Registration failed. Please try again.')
    }

    if (response.token?.accessToken) {
      accessToken.value = response.token.accessToken
      tokenType.value = response.token.tokenType || 'Bearer'
    }
    if (response.data) {
      const normalizedUser = normalizeAuthUser(response.data)
      userCookie.value = stripPermissionsForCookie(normalizedUser)
      store.setAuthUser(normalizedUser)
      if (normalizedUser.permissions) {
        permissions.value = normalizedUser.permissions
        permissionsLoaded.value = true
      } else if (response.token?.accessToken) {
        await fetchMe()
      }
      return {
        ...response,
        data: normalizedUser,
      }
    }

    return response
  }

  async function fetchMe(): Promise<AuthUser | null> {
    if (!accessToken.value) return null
    if (inFlightFetchMe) return inFlightFetchMe

    inFlightFetchMe = (async () => {
      try {
        const response = await $fetch<MeResponse>(`${getApiBase()}/me`, {
          method: 'GET',
          headers: getAuthHeaders(),
        })

        if (response?.data) {
          const normalizedUser = normalizeAuthUser(response.data)
          userCookie.value = stripPermissionsForCookie(normalizedUser)
          permissions.value = normalizedUser.permissions ?? {}
          permissionsLoaded.value = true
          store.setAuthUser(normalizedUser)
          return normalizedUser
        }
        return userCookie.value ? normalizeAuthUser(userCookie.value) : null
      } catch (err) {
        const status = (err as { statusCode?: number; status?: number })
        if (status?.statusCode === 401 || status?.status === 401) {
          clearSession()
        }
        return userCookie.value ? normalizeAuthUser(userCookie.value) : null
      } finally {
        inFlightFetchMe = null
      }
    })()

    return inFlightFetchMe
  }

  async function updateMe(payload: UpdateMeRequest): Promise<AuthUser | null> {
    let response: UpdateMeResponse

    if (payload.profile_picture instanceof File) {
      const formData = new FormData()
      formData.append('_method', 'PUT')
      formData.append('profile_picture', payload.profile_picture)

      const textFields = [
        'name',
        'email',
        'phone',
        'auth_password',
        'new_password',
        'new_password_confirmation',
      ] as const

      for (const field of textFields) {
        const value = payload[field]
        if (value !== undefined) {
          formData.append(field, value ?? '')
        }
      }

      response = await $fetch<UpdateMeResponse>(`${getApiBase()}/update-me`, {
        method: 'POST',
        headers: getMultipartAuthHeaders(),
        body: formData,
      })
    } else {
      const { profile_picture: _, ...jsonPayload } = payload
      response = await $fetch<UpdateMeResponse>(`${getApiBase()}/update-me`, {
        method: 'PUT',
        headers: getAuthHeaders(),
        body: jsonPayload,
      })
    }

    const returnedUser = extractUpdatedUser(response?.data)
    if (returnedUser) {
      const merged = normalizeAuthUser({
        ...(userCookie.value ?? ({} as AuthUser)),
        ...returnedUser,
      })
      userCookie.value = stripPermissionsForCookie(merged)
      if (returnedUser.permissions) {
        permissions.value = returnedUser.permissions
        permissionsLoaded.value = true
      }
      store.setAuthUser(merged)
      return merged
    }

    return await fetchMe()
  }

  async function updatePassword(payload: UpdatePasswordRequest): Promise<void> {
    await $fetch(`${getApiBase()}/update-password`, {
      method: 'PUT',
      headers: getAuthHeaders(),
      body: payload,
    })
  }

  function clearSession() {
    accessToken.value = null
    tokenType.value = 'Bearer'
    userCookie.value = null
    permissions.value = {}
    permissionsLoaded.value = false
    store.logoutMock()
  }

  async function logout(): Promise<void> {
    try {
      if (accessToken.value) {
        await $fetch(`${getApiBase()}/logout`, {
          method: 'GET',
          headers: getAuthHeaders(),  
        })
      }
    } finally {
      clearSession()
    }
  }

  function resolveRedirectPath(user: AuthUser): string {
    const normalizedType = user.user_type?.toLowerCase()
    const normalizedRoles = (user.roles ?? []).map((r) => r.toLowerCase())

    if (
      normalizedType === UserType.ADMIN ||
      normalizedRoles.includes('admin')
    ) {
      return '/explore'
    }
    if (
      normalizedType === UserType.BUSINESS_OWNER ||
      normalizedType === 'business' ||
      normalizedRoles.includes('business') ||
      normalizedRoles.includes('business owner')
    ) {
      return '/business'
    }
    return '/profile'
  }

  function extractError(err: unknown): {
    message: string
    fieldErrors: Record<string, string>
  } {
    const fetchErr = err as {
      data?: ApiErrorPayload
      statusMessage?: string
      message?: string
    }
    const payload = fetchErr?.data
    const fieldErrors: Record<string, string> = {}

    if (payload?.errors) {
      for (const [key, messages] of Object.entries(payload.errors)) {
        if (messages?.[0]) {
          fieldErrors[key] = messages[0]
        }
      }
    }

    const message =
      payload?.message ||
      fetchErr?.message ||
      fetchErr?.statusMessage ||
      'Unable to sign in. Please check your credentials and try again.'

    return { message, fieldErrors }
  }

  return {
    accessToken,
    tokenType,
    user: userCookie,
    permissions,
    permissionsLoaded,
    isAuthenticated,
    getAuthHeaders,
    getMultipartAuthHeaders,
    login,
    getSocialRedirectUrl,
    startSocialLogin,
    completeSocialLogin,
    loginWithSocialToken,
    register,
    fetchMe,
    updateMe,
    updatePassword,
    logout,
    resolveRedirectPath,
    extractError,
  }
}
