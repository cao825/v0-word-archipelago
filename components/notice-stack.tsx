import type { ReactNode } from "react"

/** Short notices at the top of the screen, one under the other so that none hides another. */
export default function NoticeStack({ children }: { children: ReactNode }) {
  return (
    <div className="pointer-events-none fixed inset-x-0 top-12 z-50 flex flex-col items-center gap-2 px-4">
      {children}
    </div>
  )
}
