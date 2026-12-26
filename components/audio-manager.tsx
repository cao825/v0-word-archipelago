"use client"

import { useEffect, useRef, useState } from "react"
import { useAppSelector } from "@/lib/hooks/hooks"

// Create a type for the global audio controls
declare global {
  interface Window {
    gameAudio?: {
      toggleAudio: (enabled: boolean) => void
      toggleAmbient: (enabled: boolean) => void
      isAudioEnabled: () => boolean
      isAmbientEnabled: () => boolean
    }
  }
}

// Audio player interface that works with both HTML Audio and Web Audio API
interface AudioPlayer {
  /** Step is how many letters the word has, for the sound of a pick. */
  play: (step?: number) => Promise<void>
  pause?: () => void
  currentTime?: number
  volume?: number
}

/** Each letter of a word sounds a step higher, on a scale where no two notes clash. */
const PICK_NOTES = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.51]
/** The first notes of the scale: a 3-letter word plays one, and each extra letter adds one, up to six. */
export function scoredWordNotes(length: number): number[] {
  return PICK_NOTES.slice(0, Math.min(Math.max(length - 2, 1), 6))
}

/** A word this long ends its rising notes with the combo sound. */
export function isLongWord(length: number): boolean {
  return length >= 6
}

/** The clock ticks as each of the last five seconds begins. */
export function countdownCue(previous: number, current: number): boolean {
  return current < previous && current >= 1 && current <= 5
}

/** G, E, C falling: the sound of the round closing, which no other moment uses. */
export const ROUND_END_NOTES = [783.99, 659.25, 523.25]
/** The combo sound, which a long word plays after its rising notes. */
const COMBO_NOTES = [440, 554.37, 659.25]
/** The time between the notes of a rising or falling run, in seconds. */
const NOTE_GAP = 0.1

/** A tick that a hand feels and an ear does not. Phones that can't do it ignore it. */
const PICK_BUZZ_MS = 8

/** Where the device keeps the player's sound choice: "on" or "off". */
export const SOUND_KEY = "wordArchipelago_sound"

/** The saved sound choice, or null when there is none, it is damaged, or storage can't be read. */
export function loadSoundChoice(): "on" | "off" | null {
  if (typeof window === "undefined") return null
  try {
    const saved = window.localStorage.getItem(SOUND_KEY)
    return saved === "on" || saved === "off" ? saved : null
  } catch {
    return null
  }
}

/** Keep the player's sound choice on this device. A failed write changes nothing else. */
export function saveSoundChoice(on: boolean): void {
  try {
    window.localStorage.setItem(SOUND_KEY, on ? "on" : "off")
  } catch (error) {
    console.error("Could not save the sound choice:", error)
  }
}

// Create a Web Audio API based sound generator
const createWebAudioSound = (type: "success" | "error" | "objective" | "select" | "combo" | "tick" | "roundEnd" | "ambient"): AudioPlayer => {
  // Only create AudioContext when needed to avoid autoplay restrictions
  let audioCtx: AudioContext | null = null

  const getAudioContext = () => {
    if (!audioCtx) {
      const AudioContext = window.AudioContext || (window as any).webkitAudioContext
      if (!AudioContext) {
        console.warn("Web Audio API not supported")
        return null
      }
      audioCtx = new AudioContext()
    }
    return audioCtx
  }

  const play = async (step = 1): Promise<void> => {
    const ctx = getAudioContext()
    if (!ctx) return Promise.resolve()

    try {
      switch (type) {
        case "success":
          // Step is the scored word's length: a longer word plays more rising notes
          {
            const notes = scoredWordNotes(step)
            playAscending(ctx, notes, 0.15, 0.3)
            if (isLongWord(step)) playAscending(ctx, COMBO_NOTES, 0.15, 0.3, notes.length * NOTE_GAP)
          }
          break
        case "error":
          // Low-pitched error sound
          playTone(ctx, 220, 0.2, 0.3)
          break
        case "objective":
          // Chord for objective completion
          playChord(ctx, [523.25, 659.25, 783.99], 0.1, 1.0)
          break
        case "combo":
          // Ascending notes for combo
          playAscending(ctx, COMBO_NOTES, 0.15, 0.3)
          break
        case "tick":
          // One short, quiet tick for each of the last five seconds
          playTone(ctx, 1000, 0.05, 0.05)
          break
        case "roundEnd":
          // Falling notes for the end of the round
          playAscending(ctx, ROUND_END_NOTES, 0.2, 0.4)
          break
        case "select":
          playTone(ctx, PICK_NOTES[Math.min(step, PICK_NOTES.length) - 1], 0.08, 0.18)
          break
        case "ambient":
          // Ambient ocean noise
          playAmbient(ctx)
          break
      }
      return Promise.resolve()
    } catch (error) {
      console.warn(`Error playing ${type} sound:`, error)
      return Promise.resolve()
    }
  }

  // Simple tone generator
  const playTone = (ctx: AudioContext, frequency: number, volume: number, duration: number) => {
    const osc = ctx.createOscillator()
    osc.type = "sine"
    osc.frequency.setValueAtTime(frequency, ctx.currentTime)

    const gain = ctx.createGain()
    gain.gain.setValueAtTime(volume, ctx.currentTime)
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + duration)

    osc.connect(gain)
    gain.connect(ctx.destination)

    osc.start()
    osc.stop(ctx.currentTime + duration)
  }

  // Chord player
  const playChord = (ctx: AudioContext, frequencies: number[], volume: number, duration: number) => {
    frequencies.forEach((freq, i) => {
      const osc = ctx.createOscillator()
      osc.type = "sine"
      osc.frequency.setValueAtTime(freq, ctx.currentTime)

      const gain = ctx.createGain()
      gain.gain.setValueAtTime(volume, ctx.currentTime)
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + duration)

      osc.connect(gain)
      gain.connect(ctx.destination)

      osc.start(ctx.currentTime + i * 0.05)
      osc.stop(ctx.currentTime + duration)
    })
  }

  // Ascending notes player
  const playAscending = (ctx: AudioContext, frequencies: number[], volume: number, duration: number, delay = 0) => {
    frequencies.forEach((freq, i) => {
      const at = ctx.currentTime + delay + i * NOTE_GAP
      const osc = ctx.createOscillator()
      osc.type = "sine"
      osc.frequency.setValueAtTime(freq, at)

      const gain = ctx.createGain()
      gain.gain.setValueAtTime(volume, at)
      gain.gain.exponentialRampToValueAtTime(0.0001, at + duration)

      osc.connect(gain)
      gain.connect(ctx.destination)

      osc.start(at)
      osc.stop(at + duration)
    })
  }

  // Ambient sound generator
  let ambientSource: AudioBufferSourceNode | null = null
  let ambientGain: GainNode | null = null

  const playAmbient = (ctx: AudioContext) => {
    // Stop any existing ambient sound
    if (ambientSource) {
      try {
        ambientSource.stop()
      } catch (e) {
        // Ignore errors when stopping
      }
    }

    // Create white noise
    const bufferSize = 2 * ctx.sampleRate
    const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate)
    const output = noiseBuffer.getChannelData(0)

    for (let i = 0; i < bufferSize; i++) {
      output[i] = Math.random() * 2 - 1
    }

    ambientSource = ctx.createBufferSource()
    ambientSource.buffer = noiseBuffer
    ambientSource.loop = true

    const bandpass = ctx.createBiquadFilter()
    bandpass.type = "bandpass"
    bandpass.frequency.value = 500
    bandpass.Q.value = 0.5

    ambientGain = ctx.createGain()
    ambientGain.gain.value = 0.05

    ambientSource.connect(bandpass)
    bandpass.connect(ambientGain)
    ambientGain.connect(ctx.destination)

    ambientSource.start()
  }

  // Pause ambient sound
  const pause = () => {
    if (ambientSource) {
      try {
        ambientSource.stop()
        ambientSource = null
      } catch (e) {
        console.warn("Error stopping ambient sound:", e)
      }
    }
  }

  return {
    play,
    pause,
    currentTime: 0,
    volume: type === "select" ? 0.3 : 0.5,
  }
}

export default function AudioManager() {
  const {
    successfulSubmission,
    invalidSubmission,
    completedObjectives,
    selectedIslands,
    foundWords,
    timeLeft,
    gameActive,
    gameOver,
  } = useAppSelector((state) => state.game)
  const [audioEnabled, setAudioEnabled] = useState(false)
  const [ambientEnabled, setAmbientEnabled] = useState(false)
  const prevSelectedLength = useRef(0)
  const prevCompletedObjectives = useRef<string[]>([])
  const prevFoundCount = useRef(foundWords.length)
  const prevTimeLeft = useRef(timeLeft)
  const prevGameActive = useRef(gameActive)

  // Audio players
  const successSoundRef = useRef<AudioPlayer | null>(null)
  const errorSoundRef = useRef<AudioPlayer | null>(null)
  const objectiveSoundRef = useRef<AudioPlayer | null>(null)
  const comboSoundRef = useRef<AudioPlayer | null>(null)
  const tickSoundRef = useRef<AudioPlayer | null>(null)
  const roundEndSoundRef = useRef<AudioPlayer | null>(null)
  const selectSoundRef = useRef<AudioPlayer | null>(null)
  const ambientSoundRef = useRef<AudioPlayer | null>(null)

  // Initialize audio on first user interaction
  useEffect(() => {
    // A player who turned sound off stays silent until they turn it on again
    if (loadSoundChoice() === "off") return

    const handleFirstInteraction = () => {
      setAudioEnabled(true)
      document.removeEventListener("click", handleFirstInteraction)
    }

    document.addEventListener("click", handleFirstInteraction)

    return () => {
      document.removeEventListener("click", handleFirstInteraction)
    }
  }, [])

  // Set up audio players
  useEffect(() => {
    if (audioEnabled && typeof window !== "undefined") {
      // Create Web Audio API based sounds
      successSoundRef.current = createWebAudioSound("success")
      errorSoundRef.current = createWebAudioSound("error")
      objectiveSoundRef.current = createWebAudioSound("objective")
      comboSoundRef.current = createWebAudioSound("combo")
      tickSoundRef.current = createWebAudioSound("tick")
      roundEndSoundRef.current = createWebAudioSound("roundEnd")
      selectSoundRef.current = createWebAudioSound("select")
      ambientSoundRef.current = createWebAudioSound("ambient")
    }

    return () => {
      // Clean up ambient sound
      if (ambientSoundRef.current && ambientSoundRef.current.pause) {
        try {
          ambientSoundRef.current.pause()
        } catch (error) {
          console.warn("Error pausing ambient sound during cleanup:", error)
        }
      }
    }
  }, [audioEnabled])

  // Toggle ambient sound based on settings
  useEffect(() => {
    if (audioEnabled && ambientSoundRef.current) {
      if (ambientEnabled) {
        try {
          ambientSoundRef.current.play().catch((err) => console.warn("Error playing ambient sound:", err))
        } catch (error) {
          console.warn("Error playing ambient sound:", error)
        }
      } else if (ambientSoundRef.current.pause) {
        try {
          ambientSoundRef.current.pause()
        } catch (error) {
          console.warn("Error pausing ambient sound:", error)
        }
      }
    }
  }, [audioEnabled, ambientEnabled])

  // A scored word sounds as big as it is long. A round restored from a save adds many words at once: no sound.
  useEffect(() => {
    const grewByOne = foundWords.length === prevFoundCount.current + 1
    prevFoundCount.current = foundWords.length
    if (!audioEnabled || !grewByOne || !successfulSubmission || !successSoundRef.current) return

    try {
      successSoundRef.current
        .play(foundWords[foundWords.length - 1].length)
        .catch((err) => console.warn("Error playing success sound:", err))
    } catch (error) {
      console.warn("Error playing success sound:", error)
    }
  }, [foundWords, successfulSubmission, audioEnabled])

  // The clock ticks for each of the last five seconds
  useEffect(() => {
    const cue = gameActive && countdownCue(prevTimeLeft.current, timeLeft)
    prevTimeLeft.current = timeLeft
    if (!audioEnabled || !cue || !tickSoundRef.current) return

    try {
      tickSoundRef.current.play().catch((err) => console.warn("Error playing tick sound:", err))
    } catch (error) {
      console.warn("Error playing tick sound:", error)
    }
  }, [timeLeft, gameActive, audioEnabled])

  // The round closing has its own sound; a page opened on a finished round never saw it running
  useEffect(() => {
    const ended = prevGameActive.current && !gameActive && gameOver
    prevGameActive.current = gameActive
    if (!audioEnabled || !ended || !roundEndSoundRef.current) return

    try {
      roundEndSoundRef.current.play().catch((err) => console.warn("Error playing round end sound:", err))
    } catch (error) {
      console.warn("Error playing round end sound:", error)
    }
  }, [gameActive, gameOver, audioEnabled])

  useEffect(() => {
    if (!audioEnabled) return

    if (invalidSubmission && errorSoundRef.current) {
      try {
        errorSoundRef.current.play().catch((err) => console.warn("Error playing error sound:", err))
      } catch (error) {
        console.warn("Error playing error sound:", error)
      }
    }
  }, [invalidSubmission, audioEnabled])

  // Track completedObjectives to detect when new objectives are completed
  useEffect(() => {
    if (!audioEnabled || !objectiveSoundRef.current) return

    // Check if any new objectives were completed
    const newCompletedObjectives = completedObjectives.filter((id) => !prevCompletedObjectives.current.includes(id))

    if (newCompletedObjectives.length > 0) {
      try {
        objectiveSoundRef.current.play().catch((err) => console.warn("Error playing objective sound:", err))

        // Update the ref to the current completed objectives
        prevCompletedObjectives.current = [...completedObjectives]
      } catch (error) {
        console.warn("Error playing objective sound:", error)
      }
    }
  }, [completedObjectives, audioEnabled])

  // Play a sound when an island is selected
  useEffect(() => {
    if (!audioEnabled || !selectSoundRef.current) return

    // Only play sound when a new island is selected (length increases)
    if (selectedIslands.length > prevSelectedLength.current) {
      navigator.vibrate?.(PICK_BUZZ_MS)
      try {
        selectSoundRef.current
          .play(selectedIslands.length)
          .catch((err) => console.warn("Error playing select sound:", err))
      } catch (error) {
        console.warn("Error playing select sound:", error)
      }
    }

    // Update the previous length reference
    prevSelectedLength.current = selectedIslands.length
  }, [selectedIslands.length, audioEnabled])

  // Expose methods to control audio settings
  useEffect(() => {
    if (typeof window !== "undefined") {
      window.gameAudio = {
        toggleAudio: (enabled: boolean) => {
          setAudioEnabled(enabled)
          saveSoundChoice(enabled)
        },
        toggleAmbient: (enabled: boolean) => {
          setAmbientEnabled(enabled)
        },
        isAudioEnabled: () => audioEnabled,
        isAmbientEnabled: () => ambientEnabled,
      }
    }

    return () => {
      if (typeof window !== "undefined") {
        window.gameAudio = undefined
      }
    }
  }, [audioEnabled, ambientEnabled])

  return null // This component doesn't render anything
}
