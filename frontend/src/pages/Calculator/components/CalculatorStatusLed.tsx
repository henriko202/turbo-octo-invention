import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import { cn } from '@/lib/utils'

import type { CalculatorStatus } from '../domain'

export interface CalculatorStatusLedProps {
  /** Current server and calculation state for the hardware indicator LED. */
  readonly status: CalculatorStatus
}

const STATUS_TRANSLATION_KEYS = {
  checking: 'status.checking',
  healthy: 'status.healthy',
  calculating: 'status.calculating',
  down: 'status.down',
} as const satisfies Record<CalculatorStatus, string>

const LED_APPEARANCE: Record<CalculatorStatus, string> = {
  checking: 'bg-led-off ring-1 ring-led-bezel calc-led-unlit',
  healthy: 'bg-led-healthy calc-led-lit [--led-glow:var(--led-healthy-glow)]',
  calculating:
    'bg-led-calculating calc-led-lit calc-led-pulse [--led-glow:var(--led-calculating-glow)]',
  down: 'bg-led-down calc-led-lit [--led-glow:var(--led-down-glow)]',
}

type LiveAnnouncement = 'down' | 'healthy' | null

interface AnnouncementTracker {
  readonly lastStatus: CalculatorStatus
  readonly wasDown: boolean
  readonly announcement: LiveAnnouncement
}

function nextAnnouncementTracker(
  prev: AnnouncementTracker,
  status: CalculatorStatus,
): AnnouncementTracker {
  if (status === 'down') {
    return {
      lastStatus: status,
      wasDown: true,
      announcement: prev.wasDown ? prev.announcement : 'down',
    }
  }

  if (status === 'healthy' && prev.wasDown) {
    return {
      lastStatus: status,
      wasDown: false,
      announcement: 'healthy',
    }
  }

  return {
    lastStatus: status,
    wasDown: prev.wasDown,
    announcement: prev.wasDown ? prev.announcement : null,
  }
}

/**
 * Hardware-style status LED mounted on the calculator casing. Stays unlit before the first health
 * check, glows green when healthy, pulses amber while calculating, and turns red when unreachable.
 * Only transitions into and back out of `down` are announced politely to screen readers.
 */
export function CalculatorStatusLed({ status }: CalculatorStatusLedProps) {
  const { t } = useTranslation('calculator')
  const [tracker, setTracker] = useState<AnnouncementTracker>(() => ({
    lastStatus: status,
    wasDown: status === 'down',
    announcement: status === 'down' ? 'down' : null,
  }))

  if (status !== tracker.lastStatus) {
    setTracker(nextAnnouncementTracker(tracker, status))
  }

  const label = t(STATUS_TRANSLATION_KEYS[status])
  const announcement = tracker.announcement ? t(STATUS_TRANSLATION_KEYS[tracker.announcement]) : ''

  return (
    <div className="group relative inline-flex items-center">
      <span
        role="img"
        aria-label={label}
        data-status={status}
        className="relative -m-1.5 inline-flex items-center justify-center p-1.5"
      >
        <span
          aria-hidden="true"
          className={cn(
            'block size-2 rounded-full transition-[background-color,box-shadow] duration-200',
            LED_APPEARANCE[status],
          )}
        />
      </span>

      <span
        role="tooltip"
        className="pointer-events-none invisible absolute bottom-full left-0 z-10 mb-1.5 rounded-md border border-border/90 bg-popover px-2 py-1 text-xs font-medium whitespace-nowrap text-popover-foreground opacity-0 shadow-sm transition-opacity duration-150 group-hover:visible group-hover:opacity-100"
      >
        {label}
      </span>

      <span aria-live="polite" aria-atomic="true" className="sr-only">
        {announcement}
      </span>
    </div>
  )
}
