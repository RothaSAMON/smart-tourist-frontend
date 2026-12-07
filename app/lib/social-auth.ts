import type { SocialCallbackParseResult, SocialProvider } from '@/types/auth'

export const SOCIAL_PROVIDERS = ['google'] as const

export const SOCIAL_PROVIDER_META: Record<SocialProvider, { label: string }> = {
  google: {
    label: 'Google',
  },
}

export function isSocialProvider(value: unknown): value is SocialProvider {
  if (typeof value !== 'string') {
    return false
  }
  return SOCIAL_PROVIDERS.some((provider) => provider === value)
}

function extractQueryString(value: unknown): string | null {
  if (typeof value === 'string') {
    return value.trim().length > 0 ? value : null
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      if (typeof item === 'string' && item.trim().length > 0) {
        return item
      }
    }
  }
  return null
}

export function parseSocialCallbackQuery(
  rawQuery: Readonly<Record<string, unknown>>,
): SocialCallbackParseResult {
  const query: Record<string, string> = {}

  for (const [key, rawValue] of Object.entries(rawQuery)) {
    const value = extractQueryString(rawValue)
    if (value !== null) {
      query[key] = value
    }
  }

  if (query.error) {
    return {
      kind: 'provider_error',
      error: query.error,
      ...(query.error_description
        ? { description: query.error_description }
        : {}),
    }
  }

  if (!query.code) {
    return { kind: 'missing_code' }
  }

  return {
    kind: 'valid',
    code: query.code,
    query,
  }
}

export function parseSafeRedirectUrl(url: unknown): string | null {
  if (typeof url !== 'string' || url.trim().length === 0) {
    return null
  }

  try {
    const parsed = new URL(url)
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return null
    }
    return parsed.toString()
  } catch {
    return null
  }
}
