import type { KeyboardEvent, MouseEvent } from 'react'
import { useTranslation } from 'react-i18next'

import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { FALLBACK_LANGUAGE, SUPPORTED_LANGUAGES, type SupportedLanguage } from '@/lib/i18n/config'
import { cn } from '@/lib/utils'

import type { LanguageSwitcherProps } from './types'

function isSupportedLanguage(value: string): value is SupportedLanguage {
  return (SUPPORTED_LANGUAGES as readonly string[]).includes(value)
}

/**
 * Segmented language selector for switching between the app's supported locales (`en` and `pt-BR`).
 * Blurs pointer clicks so keyboard input stays available to the active page, while keeping `Enter`
 * working for keyboard-only navigation.
 */
export function LanguageSwitcher({ className }: LanguageSwitcherProps) {
  const { t, i18n } = useTranslation('common')
  const rawLanguage = i18n.resolvedLanguage ?? i18n.language
  const currentLanguage: SupportedLanguage = isSupportedLanguage(rawLanguage)
    ? rawLanguage
    : FALLBACK_LANGUAGE

  function handleValueChange(nextValue: string) {
    if (!isSupportedLanguage(nextValue) || nextValue === currentLanguage) return
    void i18n.changeLanguage(nextValue)
  }

  function handleItemClick(event: MouseEvent<HTMLButtonElement>) {
    if (event.detail > 0) {
      event.currentTarget.blur()
    }
  }

  function handleItemKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    if (event.key === 'Enter') {
      event.stopPropagation()
    }
  }

  return (
    <ToggleGroup
      type="single"
      value={currentLanguage}
      onValueChange={handleValueChange}
      spacing={0}
      aria-label={t('language.label')}
      className={cn(
        'inline-flex rounded-xl border border-border/90 bg-muted/85 p-0.5 shadow-2xs',
        className,
      )}
    >
      {SUPPORTED_LANGUAGES.map((code) => (
        <ToggleGroupItem
          key={code}
          value={code}
          size="sm"
          aria-label={t(`language.options.${code}`)}
          onClick={handleItemClick}
          onKeyDown={handleItemKeyDown}
          className={cn(
            'h-8 min-w-10 rounded-[0.6rem] px-2.5 text-xs font-semibold tracking-wide text-muted-foreground transition-colors hover:text-foreground',
            'data-[state=on]:bg-card data-[state=on]:text-foreground data-[state=on]:shadow-xs',
            'focus-visible:ring-2 focus-visible:ring-ring/60',
          )}
        >
          {t(`language.codes.${code}`)}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  )
}
