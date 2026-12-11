'use client'

import { useState } from 'react'
import Link from 'next/link'
import { GoogleSignInButton } from '@/features/auth/google'
import { isProviderEnabled, startSocialLogin, type RedirectProvider } from '../model/socialAuth'

const FacebookIcon = () => (
  <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden="true">
    <path
      fill="#1877F2"
      d="M24 12.07C24 5.41 18.63 0 12 0S0 5.4 0 12.07C0 18.1 4.39 23.1 10.13 24v-8.44H7.08v-3.49h3.04V9.41c0-3.02 1.8-4.7 4.54-4.7 1.31 0 2.68.24 2.68.24v2.97h-1.5c-1.5 0-1.96.93-1.96 1.89v2.26h3.32l-.53 3.5h-2.8V24C19.62 23.1 24 18.1 24 12.07"
    />
  </svg>
)

const MicrosoftIcon = () => (
  <svg viewBox="0 0 23 23" className="h-5 w-5" aria-hidden="true">
    <path fill="#f25022" d="M1 1h10v10H1z" />
    <path fill="#7fba00" d="M12 1h10v10H12z" />
    <path fill="#00a4ef" d="M1 12h10v10H1z" />
    <path fill="#ffb900" d="M12 12h10v10H12z" />
  </svg>
)

const PROVIDERS: { id: RedirectProvider; label: string; Icon: () => React.JSX.Element }[] = [
  { id: 'facebook', label: 'Continue with Facebook', Icon: FacebookIcon },
  { id: 'microsoft', label: 'Continue with Microsoft', Icon: MicrosoftIcon },
]

interface SocialSignInButtonsProps {
  redirectTo?: string
}

// Google (через Google Identity Services) + Facebook і Microsoft
// (перенаправленням). Кнопка ховається, якщо провайдер не налаштований.
export const SocialSignInButtons = ({ redirectTo = '/' }: SocialSignInButtonsProps) => {
  const [pending, setPending] = useState<RedirectProvider | null>(null)
  const enabled = PROVIDERS.filter((p) => isProviderEnabled(p.id))

  return (
    <div className="flex flex-col gap-3">
      <GoogleSignInButton redirectTo={redirectTo} />
      {enabled.map(({ id, label, Icon }) => (
        <button
          key={id}
          type="button"
          disabled={pending !== null}
          onClick={() => {
            setPending(id)
            startSocialLogin(id, redirectTo)
          }}
          className="flex h-10 w-full items-center justify-center gap-3 rounded-md border border-gray-300 bg-white px-4 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-50 disabled:opacity-60"
        >
          <Icon />
          {pending === id ? 'Redirecting…' : label}
        </button>
      ))}
      <p className="text-center text-xs text-gray-500">
        By continuing you agree to our{' '}
        <Link href="/privacy" className="underline hover:text-orange-500">Privacy Policy</Link>.
      </p>
    </div>
  )
}
