"use client"

import { useEffect, type RefObject } from "react"

const FOCUSABLE = "button:not([disabled]), a[href], input:not([disabled]), [tabindex]:not([tabindex='-1'])"

/**
 * Keyboard focus for a dialog: move into it when it opens, keep Tab inside it,
 * and return to where the player was when it closes. The dialog element needs
 * `tabIndex={-1}` so it can hold focus itself.
 */
export function useDialogFocus(dialogRef: RefObject<HTMLElement | null>, isOpen: boolean) {
  useEffect(() => {
    const dialog = dialogRef.current
    if (!isOpen || !dialog) return

    const previouslyFocused = document.activeElement as HTMLElement | null
    // Leave focus alone if something inside, like the initials box, already took it
    if (!dialog.contains(previouslyFocused)) dialog.focus()

    const keepFocusInside = (event: KeyboardEvent) => {
      if (event.key !== "Tab") return

      const items = [...dialog.querySelectorAll<HTMLElement>(FOCUSABLE)]
      if (items.length === 0) return event.preventDefault()

      const first = items[0]
      const last = items[items.length - 1]
      const active = document.activeElement
      const outside = !dialog.contains(active) || active === dialog
      if (event.shiftKey && (outside || active === first)) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && (outside || active === last)) {
        event.preventDefault()
        first.focus()
      }
    }

    document.addEventListener("keydown", keepFocusInside)
    return () => {
      document.removeEventListener("keydown", keepFocusInside)
      if (previouslyFocused?.isConnected) previouslyFocused.focus()
    }
  }, [dialogRef, isOpen])
}
