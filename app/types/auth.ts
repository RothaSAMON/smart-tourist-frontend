import type { UserPermissions } from '@/enums/permission'
import type { RegisterUserType } from '@/enums/role'

export interface AuthUser {
  id: number
  name: string
  email: string
  phone?: string | null
  status?: string
  user_type?: string
  roles: string[]
  permissions?: UserPermissions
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
  auth_password?: string
  new_password?: string
  new_password_confirmation?: string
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
