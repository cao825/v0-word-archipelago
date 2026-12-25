"use client"

import { useEffect, useState } from "react"
import { Lock } from "lucide-react"
import { Label } from "@/components/ui/label"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { isUnlocked, THEMES, type GameTheme, type ThemeProgress } from "@/lib/services/themes"
import { loadThemeProgress } from "@/lib/utils/themeStorage"
import ThemePreview from "./theme-preview"
import { roundsLeft } from "./theme-progress"

interface ThemePickerProps {
  /** Whether the settings are on screen. The progress is read again each time they open. */
  isOpen: boolean
  current: GameTheme
  onChoose: (theme: GameTheme) => void
}

/** The themes, with those to unlock and what it takes. */
export default function ThemePicker({ isOpen, current, onChoose }: ThemePickerProps) {
  const [progress, setProgress] = useState<ThemeProgress | null>(null)

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- Reads what is saved on the device, which another round may have changed since the settings were last open.
    if (isOpen) setProgress(loadThemeProgress())
  }, [isOpen])

  if (!progress) return null

  return (
    <div>
      <h3 id="theme-picker-title" className="text-sm font-medium text-sky-100">
        Theme
      </h3>
      <p className="mb-3 mt-1 text-xs text-sky-200">
        Play rounds to unlock more. Every round with a score counts. Saved on this device.
      </p>
      <RadioGroup
        value={current}
        onValueChange={(value) => onChoose(value as GameTheme)}
        aria-labelledby="theme-picker-title"
        className="grid grid-cols-2 gap-3"
      >
        {THEMES.map((theme) => {
          const unlocked = isUnlocked(theme, progress)
          return (
            <Label
              key={theme.id}
              htmlFor={`theme-${theme.id}`}
              className={`flex items-center gap-2 rounded-lg bg-sky-700/50 p-2 text-white ${
                unlocked ? "cursor-pointer" : "cursor-not-allowed"
              } ${current === theme.id ? "ring-2 ring-amber-400" : ""}`}
            >
              <ThemePreview theme={theme.id} />
              <span className="min-w-0 flex-1">
                {theme.name}
                {!unlocked && (
                  <span className="mt-1 block text-xs font-normal text-sky-200">
                    <Lock size={12} aria-hidden="true" className="mr-1 inline" />
                    {roundsLeft(theme, progress.rounds)}
                  </span>
                )}
              </span>
              <RadioGroupItem value={theme.id} id={`theme-${theme.id}`} disabled={!unlocked} className="shrink-0" />
            </Label>
          )
        })}
      </RadioGroup>
    </div>
  )
}
