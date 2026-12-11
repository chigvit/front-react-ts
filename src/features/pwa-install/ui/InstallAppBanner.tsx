'use client'

import { useEffect, useState } from 'react'

// Пропозиція встановити сайт як застосунок (PWA). Android/Chrome дають
// системне вікно встановлення (beforeinstallprompt); iPhone такого API не має,
// тож там показуємо, де в Safari кнопка «На початковий екран».

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

const DISMISS_KEY = 'pwa_install_dismissed_until'
const DISMISS_DAYS = 30

const isStandalone = () =>
  window.matchMedia('(display-mode: standalone)').matches ||
  (navigator as Navigator & { standalone?: boolean }).standalone === true

const isNativeShell = () => 'Capacitor' in window

const isIOS = () =>
  /iPhone|iPad|iPod/.test(navigator.userAgent) ||
  (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)

const dismissedRecently = () => {
  try {
    return Number(localStorage.getItem(DISMISS_KEY) ?? 0) > Date.now()
  } catch {
    return false
  }
}

const ShareIcon = () => (
  <svg viewBox="0 0 24 24" className="inline h-4 w-4 align-text-bottom" fill="none" stroke="currentColor" strokeWidth="2" aria-label="Share">
    <path d="M12 3v12M8 7l4-4 4 4M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
)

export function InstallAppBanner() {
  const [mode, setMode] = useState<'prompt' | 'ios' | null>(null)
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null)

  useEffect(() => {
    if (isStandalone() || isNativeShell() || dismissedRecently()) return

    if (isIOS()) {
      // Невелика затримка — щоб не вискакувати одразу при відкритті сторінки.
      const t = setTimeout(() => setMode('ios'), 4000)
      return () => clearTimeout(t)
    }

    const onPrompt = (e: Event) => {
      e.preventDefault()
      setDeferred(e as BeforeInstallPromptEvent)
      setMode('prompt')
    }
    const onInstalled = () => setMode(null)
    window.addEventListener('beforeinstallprompt', onPrompt)
    window.addEventListener('appinstalled', onInstalled)
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt)
      window.removeEventListener('appinstalled', onInstalled)
    }
  }, [])

  const dismiss = () => {
    try {
      localStorage.setItem(DISMISS_KEY, String(Date.now() + DISMISS_DAYS * 24 * 60 * 60 * 1000))
    } catch {
      // приватний режим — просто ховаємо до перезавантаження
    }
    setMode(null)
  }

  const install = async () => {
    if (!deferred) return
    await deferred.prompt()
    const { outcome } = await deferred.userChoice
    setDeferred(null)
    if (outcome === 'accepted') setMode(null)
    else dismiss()
  }

  if (!mode) return null

  return (
    <div
      role="dialog"
      aria-label="Install the app"
      className="fixed bottom-4 left-4 right-20 z-40 rounded-xl border border-gray-200 bg-white p-4 shadow-lg sm:bottom-6 sm:left-6 sm:right-auto sm:max-w-sm"
    >
      <div className="flex items-start gap-3">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/icon-192.png" alt="" className="h-10 w-10 shrink-0 rounded-lg" />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-gray-800">Get the Pop To The Work app</p>
          {mode === 'ios' ? (
            <p className="mt-1 text-xs text-gray-600">
              Tap <ShareIcon /> <b>Share</b> in Safari, then <b>Add to Home Screen</b>.
            </p>
          ) : (
            <p className="mt-1 text-xs text-gray-600">Install it on your device — quick access, full screen.</p>
          )}
          <div className="mt-3 flex gap-2">
            {mode === 'prompt' && (
              <button
                type="button"
                onClick={install}
                className="rounded-md bg-orange-500 px-3 py-1.5 text-xs font-semibold text-white hover:bg-orange-600"
              >
                Install
              </button>
            )}
            <button
              type="button"
              onClick={dismiss}
              className="rounded-md px-3 py-1.5 text-xs font-medium text-gray-500 hover:bg-gray-100"
            >
              {mode === 'ios' ? 'Got it' : 'Not now'}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
