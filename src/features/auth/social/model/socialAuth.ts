import axios from 'axios'
import { userApi } from '@/entities/user/api/userApi'
import type { AuthResponse, UserProfile } from '@/entities/user/model/types'

// Вхід через Facebook і Microsoft — перенаправленням (без SDK і спливних
// вікон, які ламаються в PWA на iPhone): ідемо на сторінку провайдера, він
// повертає токен у #fragment на /auth/callback, звідти токен іде на бекенд,
// який сам перевіряє його у провайдера.

export type RedirectProvider = 'facebook' | 'microsoft'

const FACEBOOK_APP_ID = process.env.NEXT_PUBLIC_FACEBOOK_APP_ID
const MICROSOFT_CLIENT_ID = process.env.NEXT_PUBLIC_MICROSOFT_CLIENT_ID

export const isProviderEnabled = (provider: RedirectProvider) =>
  provider === 'facebook' ? !!FACEBOOK_APP_ID : !!MICROSOFT_CLIENT_ID

const STORAGE_KEY = 'social_auth_request'
const REQUEST_TTL_MS = 10 * 60 * 1000

interface PendingRequest {
  provider: RedirectProvider
  state: string
  nonce: string
  redirectTo: string
  createdAt: number
}

const callbackUrl = () => `${window.location.origin}/auth/callback`

const randomString = () => {
  const bytes = new Uint8Array(24)
  crypto.getRandomValues(bytes)
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
}

// Лише внутрішні шляхи — щоб після входу не можна було перекинути на чужий сайт.
export const safeRedirect = (path: string | null | undefined) =>
  path && path.startsWith('/') && !path.startsWith('//') && !path.startsWith('/\\') ? path : '/'

export function startSocialLogin(provider: RedirectProvider, redirectTo = '/') {
  const request: PendingRequest = {
    provider,
    state: randomString(),
    nonce: randomString(),
    redirectTo: safeRedirect(redirectTo),
    createdAt: Date.now(),
  }
  sessionStorage.setItem(STORAGE_KEY, JSON.stringify(request))

  let url: URL
  if (provider === 'facebook') {
    url = new URL('https://www.facebook.com/v24.0/dialog/oauth')
    url.search = new URLSearchParams({
      client_id: FACEBOOK_APP_ID ?? '',
      redirect_uri: callbackUrl(),
      response_type: 'token',
      scope: 'public_profile,email',
      state: request.state,
    }).toString()
  } else {
    url = new URL('https://login.microsoftonline.com/common/oauth2/v2.0/authorize')
    url.search = new URLSearchParams({
      client_id: MICROSOFT_CLIENT_ID ?? '',
      redirect_uri: callbackUrl(),
      response_type: 'id_token',
      response_mode: 'fragment',
      scope: 'openid profile email',
      prompt: 'select_account',
      state: request.state,
      nonce: request.nonce,
    }).toString()
  }
  window.location.assign(url.toString())
}

export class SocialAuthError extends Error {}

const decodeJwtPayload = (jwt: string): Record<string, unknown> => {
  const part = jwt.split('.')[1] ?? ''
  const base64 = part.replace(/-/g, '+').replace(/_/g, '/')
  return JSON.parse(atob(base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=')))
}

// Розбирає відповідь провайдера на /auth/callback і обмінює токен на наш JWT.
export async function completeSocialLogin(): Promise<{ auth: AuthResponse; redirectTo: string }> {
  const raw = sessionStorage.getItem(STORAGE_KEY)
  sessionStorage.removeItem(STORAGE_KEY)
  const request: PendingRequest | null = raw ? JSON.parse(raw) : null

  const params = new URLSearchParams(window.location.hash.slice(1))
  const query = new URLSearchParams(window.location.search)
  // Прибираємо токен з адресного рядка й історії.
  window.history.replaceState(null, '', window.location.pathname)

  const error = params.get('error') ?? query.get('error')
  if (error) {
    throw new SocialAuthError(
      error === 'access_denied' ? 'Sign-in was cancelled.' : 'Sign-in failed. Please try again.',
    )
  }

  if (!request || Date.now() - request.createdAt > REQUEST_TTL_MS) {
    throw new SocialAuthError('Sign-in session expired. Please try again.')
  }
  if (params.get('state') !== request.state) {
    throw new SocialAuthError('Sign-in could not be verified. Please try again.')
  }

  let token: string | null
  if (request.provider === 'facebook') {
    token = params.get('access_token')
  } else {
    token = params.get('id_token')
    if (token && decodeJwtPayload(token).nonce !== request.nonce) {
      throw new SocialAuthError('Sign-in could not be verified. Please try again.')
    }
  }
  if (!token) {
    throw new SocialAuthError('Sign-in failed. Please try again.')
  }

  const auth = await userApi.oauthLogin(request.provider, token)
  return { auth, redirectTo: request.redirectTo }
}

// Текст помилки для користувача: бекенд віддає зрозумілі повідомлення для
// 409 (email вже зайнятий / провайдер не дав email).
export function socialErrorMessage(err: unknown): string {
  if (err instanceof SocialAuthError) return err.message
  if (axios.isAxiosError(err) && err.response?.status === 409) {
    const message = (err.response.data as { error?: string } | undefined)?.error
    if (message) return message.charAt(0).toUpperCase() + message.slice(1) + '.'
  }
  return 'Sign-in failed. Please try again.'
}

type SetAuth = (profile: UserProfile, accessToken: string, refreshToken: string) => void

// Зберігає токени й профіль — так само, як після входу паролем.
export async function saveSession(auth: AuthResponse, setAuth: SetAuth) {
  localStorage.setItem('access_token', auth.accessToken)
  localStorage.setItem('refresh_token', auth.refreshToken)
  const profile = await userApi.getProfile(auth.accessToken)
  setAuth(profile, auth.accessToken, auth.refreshToken)
}
