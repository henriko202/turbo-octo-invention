import { Outlet } from 'react-router'

/** App shell (layout route): wraps every page. PLACEHOLDER, no design yet. */
export function AppLayout() {
  return (
    <main>
      <Outlet />
    </main>
  )
}
