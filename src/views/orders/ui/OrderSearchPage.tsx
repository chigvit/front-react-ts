'use client'

import { useState, useMemo } from 'react'
import { useSearchParams } from 'next/navigation'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { apiClient } from '@/shared/api/client'
import { useAuthStore } from '@/entities/user/model/userStore'
import { userApi } from '@/entities/user/api/userApi'
import { Spinner } from '@/shared/ui/Spinner'
import { Badge } from '@/shared/ui/Badge'
import { Input } from '@/shared/ui/Input'
import { Button } from '@/shared/ui/Button'
import { OrderChat } from '@/widgets/order-chat/ui/OrderChat'
import { guestFlowErrorMessage } from '@/shared/lib/authErrors'
import { GoogleSignInButton } from '@/features/auth/google'

const guestSchema = z.object({
  firstName: z.string().min(2, 'Minimum 2 characters'),
  lastName: z.string().min(2, 'Minimum 2 characters'),
  email: z.string().email('Invalid email'),
  phone: z.string().min(10, 'Invalid phone number'),
})

const loginSchema = z.object({
  email: z.string().email('Invalid email'),
  password: z.string().min(8, 'Minimum 8 characters'),
})

type GuestFormData = z.infer<typeof guestSchema>
type LoginFormData = z.infer<typeof loginSchema>

export const OrderSearchPage = () => {
  const queryClient = useQueryClient()
  const searchParams = useSearchParams()
  const { isAuthenticated, _hasHydrated, user, setAuth } = useAuthStore()
  const [expandedId, setExpandedId] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [selectedCategoryId, setSelectedCategoryId] = useState<number>(
    Number(searchParams?.get('category_id')) || 0
  )
  // orderId → { message, price }
  const [responseForm, setResponseForm] = useState<Record<string, { message: string; price: string }>>({})
  const [responseError, setResponseError] = useState<Record<string, string>>({})

  // ─── Guest flow for unauthenticated users (respond without an account) ───
  const [authOrderId, setAuthOrderId] = useState<string | null>(null)
  const [authMode, setAuthMode] = useState<'guest' | 'login'>('guest')
  const [authStep, setAuthStep] = useState<'form' | 'verify'>('form')
  const [pendingResponse, setPendingResponse] = useState<{ orderId: string; message: string; price: number } | null>(null)
  const [guestUserId, setGuestUserId] = useState<string | null>(null)
  const [devCode, setDevCode] = useState<string | null>(null)
  const [smsCode, setSmsCode] = useState('')
  const [savedGuestPhone, setSavedGuestPhone] = useState<string | null>(null)
  const [authError, setAuthError] = useState<string | null>(null)
  const [isAuthPending, setIsAuthPending] = useState(false)
  const [isResending, setIsResending] = useState(false)
  const [resendMessage, setResendMessage] = useState<string | null>(null)

  const guestForm = useForm<GuestFormData>({ resolver: zodResolver(guestSchema) })
  const loginForm = useForm<LoginFormData>({ resolver: zodResolver(loginSchema) })

  const { data: ordersData, isLoading } = useQuery({
    queryKey: ['orders-search'],
    queryFn: async () => {
      const res = await apiClient.get('/api/v1/orders')
      return res.data.orders ?? []
    },
    enabled: _hasHydrated,
    refetchInterval: 60_000,
  })

  // My response to each order (from the server, not just local state) —
  // needed to see my response and the customer's answer after a page refresh.
  const { data: myResponsesData } = useQuery({
    queryKey: ['my-responses', user?.id],
    queryFn: async () => {
      const res = await apiClient.get('/api/v1/responses/my')
      const map: Record<string, any> = {}
      for (const r of res.data.responses ?? []) map[r.order_id] = r
      return map
    },
    enabled: !!user?.id,
  })

  const myResponseByOrder: Record<string, any> = myResponsesData ?? {}

  const { data: workTypesData } = useQuery({
    queryKey: ['work-types'],
    queryFn: async () => {
      const res = await apiClient.get('/api/v1/work-types')
      return res.data.work_types ?? []
    },
    staleTime: Infinity,
  })

  const { data: categoriesData } = useQuery({
    queryKey: ['categories'],
    queryFn: async () => {
      const res = await apiClient.get('/api/v1/categories')
      return res.data.categories ?? []
    },
    staleTime: Infinity,
  })

  const workTypeMap: Record<number, string> = {}
  const workTypeCategoryMap: Record<number, number> = {}
  for (const wt of workTypesData ?? []) {
    workTypeMap[wt.id] = wt.name
    workTypeCategoryMap[wt.id] = wt.category_id
  }

  const respondMutation = useMutation({
    mutationFn: ({ orderId, message, price }: { orderId: string; message: string; price: number }) =>
      apiClient.post(`/api/v1/orders/${orderId}/responses`, { message, price }),
    onSuccess: (_data, { orderId }) => {
      setResponseForm(prev => ({ ...prev, [orderId]: { message: '', price: '' } }))
      setResponseError(prev => ({ ...prev, [orderId]: '' }))
      queryClient.invalidateQueries({ queryKey: ['my-responses'] })
    },
    onError: (error: any, { orderId }) => {
      const message = error?.response?.data?.error ?? 'Failed to submit response. Please try again.'
      setResponseError(prev => ({ ...prev, [orderId]: message }))
    },
  })

  const closeAuthFlow = () => {
    setAuthOrderId(null)
    setAuthStep('form')
    setPendingResponse(null)
    setGuestUserId(null)
    setDevCode(null)
    setSmsCode('')
    setAuthError(null)
    guestForm.reset()
    loginForm.reset()
  }

  const handleRespondClick = (order: any) => {
    const form = responseForm[order.id] ?? { message: '', price: '' }
    if (!form.message.trim()) return

    if (_hasHydrated && isAuthenticated()) {
      respondMutation.mutate({ orderId: order.id, message: form.message, price: Number(form.price) || 0 })
      return
    }

    // Unauthenticated — save the response draft and show the login/register form
    setPendingResponse({ orderId: order.id, message: form.message, price: Number(form.price) || 0 })
    setAuthOrderId(order.id)
    setAuthMode('guest')
    setAuthStep('form')
    setAuthError(null)
  }

  const handleGuestSubmit = async () => {
    const valid = await guestForm.trigger()
    if (!valid) return

    const data = guestForm.getValues()
    setIsAuthPending(true)
    setAuthError(null)
    try {
      const res = await apiClient.post('/api/v1/auth/register-guest', {
        first_name: data.firstName,
        last_name: data.lastName,
        email: data.email,
        phone: data.phone,
      })
      setGuestUserId(res.data.user_id)
      setDevCode(res.data.dev_code)
      setSavedGuestPhone(data.phone)
      setAuthStep('verify')
    } catch (err: any) {
      setAuthError(guestFlowErrorMessage(err, 'Failed to register. Please try again.'))
    } finally {
      setIsAuthPending(false)
    }
  }

  const handleGoogleSuccess = () => {
    if (pendingResponse) respondMutation.mutate(pendingResponse)
    closeAuthFlow()
  }

  const handleLoginSubmit = async () => {
    const valid = await loginForm.trigger()
    if (!valid || !pendingResponse) return

    const data = loginForm.getValues()
    setIsAuthPending(true)
    setAuthError(null)
    try {
      const authData = await userApi.login({ email: data.email, password: data.password })
      const profile = await userApi.getProfile(authData.accessToken)
      setAuth(profile, authData.accessToken, authData.refreshToken)
      respondMutation.mutate(pendingResponse)
      closeAuthFlow()
    } catch {
      setAuthError('Invalid email or password.')
    } finally {
      setIsAuthPending(false)
    }
  }

  const handleVerifyCode = async () => {
    if (!guestUserId || !smsCode || !pendingResponse) return

    setIsAuthPending(true)
    setAuthError(null)
    try {
      const verifyRes = await apiClient.post('/api/v1/auth/verify-phone-code', {
        user_id: guestUserId,
        code: smsCode,
      })
      const { access_token, refresh_token } = verifyRes.data
      if (access_token) {
        localStorage.setItem('access_token', access_token)
        localStorage.setItem('refresh_token', refresh_token)
        const profile = await userApi.getProfile(access_token)
        setAuth(profile, access_token, refresh_token)
      }
      respondMutation.mutate(pendingResponse)
      closeAuthFlow()
    } catch (err: any) {
      const msg = err.response?.data?.error ?? ''
      setAuthError(msg.includes('expired') ? 'Code expired.' : guestFlowErrorMessage(err, 'Incorrect code. Please try again.'))
    } finally {
      setIsAuthPending(false)
    }
  }

  const handleResendCode = async () => {
    if (!guestUserId || !savedGuestPhone) return
    setIsResending(true)
    setAuthError(null)
    setResendMessage(null)
    try {
      const res = await apiClient.post('/api/v1/auth/send-phone-code', {
        user_id: guestUserId,
        phone: savedGuestPhone,
      })
      setDevCode(res.data.dev_code)
      setSmsCode('')
      setResendMessage('A new code has been sent.')
    } catch (err: any) {
      setAuthError(guestFlowErrorMessage(err, 'Failed to resend code. Please try again.'))
    } finally {
      setIsResending(false)
    }
  }

  const filtered = useMemo(() => {
    if (!ordersData) return []
    return ordersData.filter((o: any) => {
      const q = search.toLowerCase()
      const matchesText =
        !q ||
        o.title?.toLowerCase().includes(q) ||
        o.description?.toLowerCase().includes(q) ||
        o.address?.toLowerCase().includes(q)
      const matchesType = !selectedCategoryId || workTypeCategoryMap[o.work_type_id] === selectedCategoryId
      return matchesText && matchesType
    })
  }, [ordersData, search, selectedCategoryId, workTypesData])

  if (!_hasHydrated || isLoading) {
    return (
      <div className="flex min-h-[calc(100vh-64px)] items-center justify-center">
        <Spinner size="lg" />
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      <h1 className="mb-6 text-2xl font-bold text-gray-800">Order Search</h1>

      {/* Filters */}
      <div className="mb-6 flex flex-col gap-3 sm:flex-row">
        <input
          type="text"
          placeholder="Search by title, description, address..."
          value={search}
          onChange={e => setSearch(e.target.value)}
          className="flex-1 rounded-xl border border-gray-300 bg-white px-4 py-2.5 text-sm text-gray-900 placeholder:text-gray-400 focus:border-orange-500 focus:outline-none focus:ring-1 focus:ring-orange-500"
        />
        <select
          value={selectedCategoryId}
          onChange={e => setSelectedCategoryId(Number(e.target.value))}
          className="rounded-xl border border-gray-300 bg-white px-4 py-2.5 text-sm text-gray-700 focus:border-orange-500 focus:outline-none focus:ring-1 focus:ring-orange-500"
        >
          <option value={0}>All Categories</option>
          {(categoriesData ?? []).map((cat: any) => (
            <option key={cat.id} value={cat.id}>{cat.icon ? `${cat.icon} ` : ''}{cat.name_en || cat.name}</option>
          ))}
        </select>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-xl border border-gray-200 bg-white p-12 text-center">
          <div className="mb-4 text-5xl">🔍</div>
          <p className="text-gray-500">No orders found.</p>
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          <p className="text-sm text-gray-400">{filtered.length} orders</p>
          {filtered.map((order: any) => {
            const isExpanded = expandedId === order.id
            const form = responseForm[order.id] ?? { message: '', price: '' }
            const myResponse = myResponseByOrder[order.id]
            const last = myResponse?.message
            const error = responseError[order.id]
            const showAuthFlow = authOrderId === order.id

            return (
              <div
                key={order.id}
                className="rounded-xl border border-gray-200 bg-white shadow-sm transition-shadow hover:shadow-md"
              >
                {/* Header */}
                <div className="p-5">
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <div className="mb-1 flex flex-wrap items-center gap-2">
                        <h2 className="text-lg font-semibold text-gray-800">{order.title}</h2>
                        <Badge variant="info">Open</Badge>
                        {last && (
                          <span className="rounded-full bg-green-50 px-2 py-0.5 text-xs font-medium text-green-600">
                            ✓ Sent
                          </span>
                        )}
                      </div>
                      <p className={`text-sm text-gray-600 ${isExpanded ? '' : 'line-clamp-2'}`}>
                        {order.description}
                      </p>
                      <div className="mt-3 flex flex-wrap items-center gap-3 text-sm text-gray-400">
                        {order.work_type_id > 0 && workTypeMap[order.work_type_id] && (
                          <span className="rounded-md bg-orange-50 px-2 py-0.5 text-xs font-medium text-orange-600">
                            🔧 {workTypeMap[order.work_type_id]}
                          </span>
                        )}
                        {order.address && <span>📍 {order.address}</span>}
                        {order.budget > 0 && <span>💰 £{order.budget}</span>}
                        <span>🕐 {new Date(order.created_at).toLocaleDateString('en-GB')}</span>
                      </div>
                    </div>
                    <button
                      onClick={() => setExpandedId(isExpanded ? null : order.id)}
                      className="ml-4 shrink-0 rounded-lg border border-gray-200 px-3 py-1.5 text-sm text-gray-500 transition-colors hover:bg-gray-50"
                    >
                      {isExpanded ? '▲ Collapse' : '▼ Details'}
                    </button>
                  </div>
                </div>

                {/* Details + response form */}
                {isExpanded && (
                  <div className="border-t border-gray-100 px-5 pb-5">
                    <div className="pt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 text-sm">
                      {order.work_type_id > 0 && (
                        <div className="flex items-center gap-2 text-gray-600">
                          <span>🔧</span>
                          <span>Service: <span className="font-medium text-gray-800">
                            {workTypeMap[order.work_type_id] ?? `#${order.work_type_id}`}
                          </span></span>
                        </div>
                      )}
                      {order.budget > 0 && (
                        <div className="flex items-center gap-2 text-gray-600">
                          <span>💰</span>
                          <span>Budget: <span className="font-medium text-gray-800">£{order.budget}</span></span>
                        </div>
                      )}
                      <div className="flex items-center gap-2 text-gray-600">
                        <span>🕐</span>
                        <span>Created: <span className="font-medium text-gray-800">
                          {new Date(order.created_at).toLocaleString('en-GB')}
                        </span></span>
                      </div>
                      {order.scheduled_at && (
                        <div className="flex items-center gap-2 text-gray-600">
                          <span>📅</span>
                          <span>Date: <span className="font-medium text-gray-800">
                            {new Date(order.scheduled_at.slice(0, 10) + 'T12:00:00').toLocaleDateString('en-GB')}
                            {order.scheduled_to && (
                              <> — {new Date(order.scheduled_to.slice(0, 10) + 'T12:00:00').toLocaleDateString('en-GB')}</>
                            )}
                          </span></span>
                        </div>
                      )}
                      {order.address && (
                        <div className="flex items-center gap-2 text-gray-600 sm:col-span-2">
                          <span>📍</span>
                          <span>Address: <span className="font-medium text-gray-800">{order.address}</span></span>
                        </div>
                      )}
                    </div>

                    {/* Response form */}
                    <div className="mt-4 border-t border-gray-100 pt-4 space-y-3">
                      {last ? (
                        <>
                          <p className="text-sm text-gray-500">✓ You have already responded to this order:</p>
                          <OrderChat orderId={order.id} myRole="master" leadingMessage={last} />
                        </>
                      ) : showAuthFlow ? (
                        <div className="rounded-lg border border-orange-200 bg-orange-50 p-4">
                          {authStep === 'verify' ? (
                            <div className="flex flex-col gap-3">
                              <p className="text-sm font-medium text-gray-700">Enter SMS Code</p>
                              <p className="text-xs text-gray-500">We sent a 6-digit code to your phone number.</p>
                              {devCode && (
                                <div className="rounded-lg border border-yellow-200 bg-yellow-50 p-2">
                                  <p className="text-xs text-yellow-700">🧪 DEV — code: <strong>{devCode}</strong></p>
                                </div>
                              )}
                              <input
                                type="text"
                                maxLength={6}
                                placeholder="000000"
                                value={smsCode}
                                onChange={e => { setSmsCode(e.target.value.replace(/\D/g, '')); setAuthError(null) }}
                                className="w-full rounded-lg border border-gray-300 px-4 py-3 text-center text-xl font-bold tracking-widest text-gray-900 focus:border-orange-500 focus:outline-none"
                              />
                              {authError && <p className="text-sm text-red-500">{authError}</p>}
                              {resendMessage && !authError && <p className="text-sm text-green-600">{resendMessage}</p>}
                              <div className="flex gap-2">
                                <Button onClick={handleVerifyCode} loading={isAuthPending} disabled={smsCode.length !== 6} className="flex-1">
                                  Confirm & Respond
                                </Button>
                                <Button variant="outline" onClick={closeAuthFlow}>Cancel</Button>
                              </div>
                              <button
                                onClick={handleResendCode}
                                disabled={isResending}
                                className="text-sm text-orange-600 hover:underline disabled:opacity-50"
                              >
                                {isResending ? 'Sending...' : "Didn't get a code? Resend"}
                              </button>
                            </div>
                          ) : (
                            <div className="flex flex-col gap-3">
                              <GoogleSignInButton onSuccess={handleGoogleSuccess} />
                              <div className="flex items-center gap-3 text-xs text-gray-400">
                                <span className="h-px flex-1 bg-gray-200" />
                                or
                                <span className="h-px flex-1 bg-gray-200" />
                              </div>
                              <div className="flex rounded-lg border border-gray-200 overflow-hidden">
                                <button
                                  type="button"
                                  onClick={() => setAuthMode('guest')}
                                  className={`flex-1 py-2 text-sm font-medium transition-colors ${authMode === 'guest' ? 'bg-orange-500 text-white' : 'bg-white text-gray-600 hover:bg-gray-50'}`}
                                >
                                  New User
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setAuthMode('login')}
                                  className={`flex-1 py-2 text-sm font-medium transition-colors ${authMode === 'login' ? 'bg-orange-500 text-white' : 'bg-white text-gray-600 hover:bg-gray-50'}`}
                                >
                                  Already Have an Account
                                </button>
                              </div>

                              {authMode === 'guest' ? (
                                <div className="flex flex-col gap-3">
                                  <div className="grid grid-cols-2 gap-3">
                                    <Input label="First Name" error={guestForm.formState.errors.firstName?.message} {...guestForm.register('firstName')} />
                                    <Input label="Last Name" error={guestForm.formState.errors.lastName?.message} {...guestForm.register('lastName')} />
                                  </div>
                                  <Input label="Email" type="email" placeholder="your@email.com" error={guestForm.formState.errors.email?.message} {...guestForm.register('email')} />
                                  <Input label="Phone" placeholder="e.g. +447911123456" error={guestForm.formState.errors.phone?.message} {...guestForm.register('phone')} />
                                  {authError && <p className="text-sm text-red-500">{authError}</p>}
                                  <div className="flex gap-2">
                                    <Button onClick={handleGuestSubmit} loading={isAuthPending} className="flex-1">Next →</Button>
                                    <Button variant="outline" onClick={closeAuthFlow}>Cancel</Button>
                                  </div>
                                </div>
                              ) : (
                                <div className="flex flex-col gap-3">
                                  <Input label="Email" type="email" placeholder="your@email.com" error={loginForm.formState.errors.email?.message} {...loginForm.register('email')} />
                                  <Input label="Password" type="password" placeholder="••••••••" error={loginForm.formState.errors.password?.message} {...loginForm.register('password')} />
                                  {authError && <p className="text-sm text-red-500">{authError}</p>}
                                  <div className="flex gap-2">
                                    <Button onClick={handleLoginSubmit} loading={isAuthPending} className="flex-1">Log In & Respond</Button>
                                    <Button variant="outline" onClick={closeAuthFlow}>Cancel</Button>
                                  </div>
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      ) : (
                        <>
                          <textarea
                            rows={3}
                            placeholder="Write a message to the customer..."
                            value={form.message}
                            onChange={e => setResponseForm(prev => ({
                              ...prev,
                              [order.id]: { ...form, message: e.target.value }
                            }))}
                            className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm text-gray-900 placeholder:text-gray-400 focus:border-orange-500 focus:outline-none focus:ring-1 focus:ring-orange-500 resize-none"
                          />
                          {error && (
                            <p className="text-sm text-red-500">{error}</p>
                          )}
                          <div className="flex items-center gap-3">
                            <div className="relative">
                              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-gray-400">£</span>
                              <input
                                type="number"
                                min="0"
                                placeholder="Price"
                                value={form.price}
                                onChange={e => setResponseForm(prev => ({
                                  ...prev,
                                  [order.id]: { ...form, price: e.target.value }
                                }))}
                                className="w-32 rounded-lg border border-gray-200 py-2 pl-7 pr-3 text-sm text-gray-900 placeholder:text-gray-400 focus:border-orange-500 focus:outline-none focus:ring-1 focus:ring-orange-500"
                              />
                            </div>
                            <button
                              onClick={() => handleRespondClick(order)}
                              disabled={!form.message.trim() || respondMutation.isPending}
                              className="rounded-lg bg-orange-500 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-orange-600 disabled:opacity-50"
                            >
                              {respondMutation.isPending ? 'Sending...' : 'Respond'}
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
