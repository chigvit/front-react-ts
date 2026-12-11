'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useAuthStore } from '@/entities/user/model/userStore'
import { completeSocialLogin, saveSession, socialErrorMessage } from '@/features/auth/social'

// Сюди Facebook і Microsoft повертають користувача після входу.
export default function SocialAuthCallbackPage() {
  const router = useRouter()
  const { setAuth } = useAuthStore()
  const [error, setError] = useState<string | null>(null)
  const started = useRef(false)

  useEffect(() => {
    // StrictMode у dev викликає ефект двічі, а запит одноразовий.
    if (started.current) return
    started.current = true

    completeSocialLogin()
      .then(async ({ auth, redirectTo }) => {
        await saveSession(auth, setAuth)
        router.replace(redirectTo)
      })
      .catch((err) => setError(socialErrorMessage(err)))
  }, [router, setAuth])

  return (
    <div className="flex min-h-[60vh] items-center justify-center px-4">
      <div className="w-full max-w-md rounded-2xl bg-white p-8 text-center shadow-sm">
        {error ? (
          <>
            <h1 className="mb-2 text-xl font-bold text-gray-800">Couldn&apos;t sign you in</h1>
            <p className="mb-6 text-sm text-gray-600">{error}</p>
            <Link href="/login" className="font-medium text-orange-600 hover:underline">
              Back to log in
            </Link>
          </>
        ) : (
          <p className="text-gray-600">Signing you in…</p>
        )}
      </div>
    </div>
  )
}
