import { AlertTriangle, Compass, RotateCcw } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { isRouteErrorResponse, Link, useRouteError } from 'react-router'

import { LanguageSwitcher } from '@/components/Shared/LanguageSwitcher'
import { Button } from '@/components/ui/button'
import { ROUTES } from '@/lib/utils/routes'

/**
 * Error boundary of the layout route: handles unknown URLs (404) and errors thrown while rendering
 * or lazy-loading a page, styled to match the calculator shell.
 */
export function RouteErrorBoundary() {
  const error = useRouteError()
  const { t } = useTranslation('common')
  const isNotFound = isRouteErrorResponse(error) && error.status === 404

  return (
    <div className="flex min-h-dvh flex-col bg-background text-foreground">
      <header className="border-b border-border/60">
        <div className="mx-auto flex h-13 w-full max-w-md items-center justify-between gap-3 px-4">
          <span className="truncate text-sm font-semibold tracking-tight">{t('app.title')}</span>
          <LanguageSwitcher />
        </div>
      </header>

      <main className="flex flex-1 items-center justify-center px-4 py-8">
        <section
          aria-labelledby="route-error-title"
          className="w-full max-w-sm rounded-3xl border border-border/80 bg-card p-6 text-center shadow-sm sm:p-8"
        >
          <div className="mx-auto mb-4 flex size-12 items-center justify-center rounded-2xl bg-muted text-muted-foreground">
            {isNotFound ? (
              <Compass className="size-6" aria-hidden="true" />
            ) : (
              <AlertTriangle className="size-6 text-destructive" aria-hidden="true" />
            )}
          </div>

          {isNotFound && (
            <p className="mb-1 text-xs font-semibold tracking-widest text-muted-foreground uppercase tabular-nums">
              404
            </p>
          )}

          <h1 id="route-error-title" className="text-lg font-semibold tracking-tight">
            {t(isNotFound ? 'routeError.notFoundTitle' : 'routeError.unexpectedTitle')}
          </h1>

          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            {t(isNotFound ? 'routeError.notFoundDescription' : 'routeError.unexpectedDescription')}
          </p>

          <div className="mt-6 flex flex-col gap-2.5 sm:flex-row sm:justify-center">
            <Button asChild size="lg" className="h-11 rounded-xl px-5">
              <Link to={ROUTES.calculator}>{t('routeError.backHome')}</Link>
            </Button>

            {!isNotFound && (
              <Button
                type="button"
                variant="outline"
                size="lg"
                className="h-11 rounded-xl px-5"
                onClick={() => {
                  window.location.reload()
                }}
              >
                <RotateCcw className="size-4" aria-hidden="true" />
                {t('routeError.reload')}
              </Button>
            )}
          </div>
        </section>
      </main>
    </div>
  )
}
