"use client"

import type React from "react"

import { MotionConfig } from "framer-motion"
import { Provider } from "react-redux"
import { store } from "@/lib/store"

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <Provider store={store}>
      {/* Drop movement animations for players who ask their device for less motion */}
      <MotionConfig reducedMotion="user">{children}</MotionConfig>
    </Provider>
  )
}
