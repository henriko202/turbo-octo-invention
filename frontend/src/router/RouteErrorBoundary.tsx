import { useTranslation } from 'react-i18next'
import { isRouteErrorResponse, Link, useRouteError } from 'react-router'

import { ROUTES } from '@/lib/utils/routes'

/**
 * Error boundary of the layout route: unknown URLs (404) and errors thrown while rendering or
 * lazy-loading a page. PLACEHOLDER, no design yet.
 */
export function RouteErrorBoundary() {
  const error = useRouteError()
  const { t } = useTranslation('common')
  const isNotFound = isRouteErrorResponse(error) && error.status === 404

  return (
    <main>
      <h1>{t(isNotFound ? 'routeError.notFoundTitle' : 'routeError.unexpectedTitle')}</h1>
      <p>
        {t(isNotFound ? 'routeError.notFoundDescription' : 'routeError.unexpectedDescription')}
      </p>
      <Link to={ROUTES.calculator}>{t('routeError.backHome')}</Link>
    </main>
  )
}
