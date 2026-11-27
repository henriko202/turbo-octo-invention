import { QueryClientProvider } from '@tanstack/react-query'
import { Suspense } from 'react'
import { RouterProvider } from 'react-router/dom'

import { queryClient } from '@/lib/query-client'
import { router } from '@/router'

/** Providers around the router. i18n needs none: `initReactI18next` registers the instance. */
export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      {/* Components suspend while their translation namespaces load. */}
      <Suspense fallback={null}>
        <RouterProvider router={router} />
      </Suspense>
    </QueryClientProvider>
  )
}
