import { Check } from "lucide-react"
import { OBJECTIVE_COMPLETION_BONUS } from "@/lib/constants"
import type { Objective } from "@/lib/utils/objectiveGenerator"

const HEADING = "mb-2 text-xs font-semibold uppercase tracking-wide text-sky-100"

/** The round's goals, in view while playing: in a row under the board, or beside it on a wide screen. */
export function RoundGoals({ objectives, completedIds }: { objectives: Objective[]; completedIds: string[] }) {
  return (
    <section aria-label="Goals" className="w-full sm:landscape:order-1 sm:landscape:max-w-60 sm:landscape:justify-self-end sm:landscape:pt-2">
      <h2 className={`${HEADING} sr-only sm:landscape:not-sr-only sm:landscape:mb-2`}>
        Goals <span className="font-normal normal-case tracking-normal">+{OBJECTIVE_COMPLETION_BONUS} points each</span>
      </h2>
      <ul role="list" className="flex gap-1.5 sm:landscape:flex-col">
        {objectives.map(({ id, description }) => {
          const isDone = completedIds.includes(id)
          return (
            <li
              key={id}
              className={`flex flex-1 items-center gap-1 rounded-lg px-2 py-1 text-xs leading-snug transition-colors duration-300 sm:landscape:gap-2 sm:landscape:px-3 sm:landscape:py-1.5 sm:landscape:text-sm ${
                isDone ? "bg-emerald-700 text-white" : "bg-sky-950/50 text-sky-50"
              }`}
            >
              <span
                aria-hidden="true"
                className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
                  isDone ? "border-white bg-white text-emerald-800" : "border-sky-200 max-sm:hidden"
                }`}
              >
                {isDone && <Check size={12} strokeWidth={3} />}
              </span>
              {description}
              {isDone && <span className="sr-only">, done</span>}
            </li>
          )
        })}
      </ul>
    </section>
  )
}

/** The words found so far, latest first. */
export function RoundWords({ words }: { words: string[] }) {
  return (
    <section aria-label="Words found" className="w-full sm:landscape:order-3 sm:landscape:max-w-60 sm:landscape:pt-2">
      <h2 className={HEADING}>Words</h2>
      {words.length === 0 ? (
        <p className="text-sm text-sky-100">Your words will show here.</p>
      ) : (
        <ul role="list" className="flex flex-wrap gap-1.5">
          {[...words].reverse().map((word) => (
            <li key={word} className="rounded-md bg-sky-950/50 px-2 py-0.5 text-sm font-medium text-sky-50">
              {word.toUpperCase()}
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
