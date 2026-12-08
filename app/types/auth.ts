import type { UserPermissions } from '@/enums/permission'
import type { RegisterUserType } from '@/enums/role'
import type { SOCIAL_PROVIDERS } from '@/lib/social-auth'

export interface AuthUser {
  id: number
  name: string
  email: string
  phone?: string | null
  status?: string
  user_type?: string
  roles: string[]
  permissions?: UserPermissions
  profile_path?: string | null
  profile_url?: string | null
  avatarUrl?: string
}

export interface MeResponse {
  status?: string
  message?: string
  data: AuthUser
  success?: boolean
}

export interface AuthToken {
  accessToken: string
  tokenType: string
}

export interface LoginRequest {
  email: string
  password: string
}

export interface RegisterRequest {
  name: string
  email: string
  password: string
  password_confirmation: string
  phone: string
  user_type: RegisterUserType
}

export interface LoginResponse {
  status: string
  message: string
  data: AuthUser
  token: AuthToken
  success: boolean
}

export type RegisterResponse = LoginResponse

export interface UpdateMeRequest {
  name?: string
  email?: string
  phone?: string | null
  profile_picture?: File | null
  auth_password?: string
  new_password?: string
  new_password_confirmation?: string
}

export interface UpdateMeResponse {
  status?: string
  message?: string
  data: AuthUser | { user: AuthUser }
  success?: boolean
}

export interface UpdatePasswordRequest {
  old_password: string
  new_password: string
  new_password_confirmation: string
}

export interface ApiErrorPayload {
  message?: string
  errors?: Record<string, string[]>
}

export type SocialProvider = (typeof SOCIAL_PROVIDERS)[number]

export interface SocialRedirectData {
  provider: SocialProvider
  url: string
}

export interface SocialRedirectResponse {
  status?: string
  message?: string
  data: SocialRedirectData
  success: boolean
}

export interface SocialTokenLoginRequest {
  token: string
}

export type SocialLoginResponse = LoginResponse

export type SocialCallbackParseResult =
  | { kind: 'valid'; code: string; query: Record<string, string> }
  | { kind: 'provider_error'; error: string; description?: string }
  | { kind: 'missing_code' }
