import { Skeleton } from '@/components/ui/skeleton'

const KEY_SKELETON_ROWS = [
  ['c', 'bs'],
  ['pct', 'pow', 'sqrt', 'div'],
  ['7', '8', '9', 'mul'],
  ['4', '5', '6', 'sub'],
  ['1', '2', '3', 'add'],
  ['sign', '0', 'dec', 'eq'],
] as const

/**
 * Layout-matched loading placeholder rendered while translation namespaces or lazy route chunks
 * load. Renders no text so untranslated keys or wrong-language copy never flash.
 */
export function AppLoadingFallback() {
  return (
    <div
      role="status"
      aria-busy="true"
      className="flex min-h-dvh flex-col bg-background text-foreground"
    >
      <header className="border-b border-border/60">
        <div className="mx-auto flex h-13 w-full max-w-md items-center justify-between px-4">
          <div className="flex items-center gap-2.5">
            <Skeleton className="size-7 rounded-lg" />
            <Skeleton className="h-4 w-24 rounded-md" />
          </div>
          <Skeleton className="h-9 w-24 rounded-xl" />
        </div>
      </header>

      <main className="flex flex-1 items-center justify-center px-3 py-4 sm:px-4 sm:py-8">
        <div className="w-full max-w-[23.5rem] rounded-3xl border border-border/80 bg-card px-3.5 pt-2 pb-3.5 shadow-sm sm:px-5 sm:pt-2.5 sm:pb-5">
          <div className="mb-2 flex items-center pl-1.5 sm:mb-2.5">
            <Skeleton className="size-2 rounded-full" />
          </div>
          <div className="mb-3.5 rounded-2xl border border-display-border bg-display px-4 py-3.5 sm:mb-4 sm:px-5 sm:py-4">
            <div className="flex h-6 items-center justify-end">
              <Skeleton className="h-3.5 w-20 rounded-sm" />
            </div>
            <div className="mt-1 flex h-12 items-center justify-end sm:h-14">
              <Skeleton className="h-9 w-36 rounded-lg" />
            </div>
            <div className="mt-2 min-h-10" />
          </div>

          <div className="grid grid-cols-4 gap-2 sm:gap-2.5">
            {KEY_SKELETON_ROWS.flatMap((row, rowIndex) =>
              row.map((cell) => (
                <Skeleton
                  key={cell}
                  className={
                    rowIndex === 0
                      ? 'col-span-2 h-11 rounded-xl sm:h-12'
                      : 'h-12 rounded-xl sm:h-14'
                  }
                />
              )),
            )}
          </div>
        </div>
      </main>
    </div>
  )
}
