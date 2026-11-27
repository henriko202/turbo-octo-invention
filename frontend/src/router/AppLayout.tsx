import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { Outlet } from 'react-router'

import { LanguageSwitcher } from '@/components/Shared/LanguageSwitcher'

/**
 * Restrained single-purpose app shell: compact brand bar with language selection above a centered
 * workspace for the active route.
 */
export function AppLayout() {
  const { t } = useTranslation('common')
  const appTitle = t('app.title')

  useEffect(() => {
    document.title = appTitle
  }, [appTitle])

  return (
    <div className="flex min-h-dvh flex-col bg-background text-foreground">
      <header className="border-b border-border/60">
        <div className="mx-auto flex h-13 w-full max-w-md items-center justify-between gap-3 px-4">
          <div className="flex min-w-0 items-center gap-2.5">
            <span
              aria-hidden="true"
              className="inline-flex size-7 shrink-0 items-center justify-center rounded-lg border border-border/90 bg-card shadow-2xs"
            >
              <svg viewBox="0 0 20 20" className="size-4" fill="none">
                <rect
                  x="2"
                  y="2"
                  width="16"
                  height="4.5"
                  rx="1.5"
                  className="fill-muted-foreground/30"
                />
                <circle cx="5" cy="11" r="1.6" className="fill-muted-foreground" />
                <circle cx="10" cy="11" r="1.6" className="fill-muted-foreground" />
                <circle cx="15" cy="11" r="1.6" className="fill-primary" />
                <circle cx="5" cy="16" r="1.6" className="fill-muted-foreground" />
                <circle cx="10" cy="16" r="1.6" className="fill-muted-foreground" />
                <rect
                  x="13.4"
                  y="14.4"
                  width="3.2"
                  height="3.2"
                  rx="1.6"
                  className="fill-primary"
                />
              </svg>
            </span>
            <span className="truncate text-sm font-semibold tracking-tight">{appTitle}</span>
          </div>

          <LanguageSwitcher />
        </div>
      </header>

      <main className="flex flex-1 items-center justify-center px-3 py-3 sm:px-4 sm:py-8">
        <Outlet />
      </main>
    </div>
  )
}
