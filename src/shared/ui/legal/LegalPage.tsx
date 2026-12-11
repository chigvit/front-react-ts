import type { ReactNode } from 'react'

export const LegalPage = ({
  title,
  updated,
  children,
}: {
  title: string
  updated: string
  children: ReactNode
}) => (
  <article className="mx-auto max-w-3xl px-4 py-10 text-gray-700">
    <h1 className="text-3xl font-bold text-gray-900">{title}</h1>
    <p className="mt-1 text-sm text-gray-500">Last updated: {updated}</p>
    <div className="mt-8 space-y-4 leading-relaxed [&_a]:text-orange-600 [&_a]:underline [&_h2]:mt-8 [&_h2]:text-xl [&_h2]:font-semibold [&_h2]:text-gray-900 [&_li]:ml-5 [&_li]:list-disc [&_ul]:space-y-1">
      {children}
    </div>
  </article>
)
