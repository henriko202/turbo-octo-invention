import { createBrowserRouter } from 'react-router'

import { ROUTES } from '@/lib/utils/routes'
import { AppLayout, RouteErrorBoundary } from '@/router/index'

/** Route table. Every page is lazy-loaded into its own chunk. Only `App.tsx` imports this. */
export const router = createBrowserRouter([
  {
    Component: AppLayout,
    ErrorBoundary: RouteErrorBoundary,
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
