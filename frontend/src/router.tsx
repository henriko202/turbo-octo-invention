import { createBrowserRouter } from 'react-router'

import { ROUTES } from '@/lib/utils/routes'
import { AppLayout } from '@/router/AppLayout'
import { AppLoadingFallback } from '@/router/AppLoadingFallback'
import { RouteErrorBoundary } from '@/router/RouteErrorBoundary'

/** Route table. Every page is lazy-loaded into its own chunk. Only `App.tsx` imports this. */
export const router = createBrowserRouter([
  {
    Component: AppLayout,
    ErrorBoundary: RouteErrorBoundary,
    HydrateFallback: AppLoadingFallback,
    children: [
      {
        path: ROUTES.calculator,
        lazy: async () => ({
          Component: (await import('@/pages/Calculator/containers/Calculator.page')).default,
        }),
      },
    ],
  },
])
