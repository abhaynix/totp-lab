import { useReducedMotion } from 'framer-motion'
import { useEffect, useState } from 'react'

const secondsLeft = (deadline) => Math.max(0, Math.ceil((deadline - performance.now()) / 1000))

/** One tick per second of the step. Ticks fade out as time passes (opacity only). */
export function Countdown({ deadline, period }) {
  const reduced = useReducedMotion()
  const [left, setLeft] = useState(() => secondsLeft(deadline))

  useEffect(() => {
    const update = () => setLeft(secondsLeft(deadline))
    update()
    const timer = setInterval(update, 200)
    return () => clearInterval(timer)
  }, [deadline])

  const ending = left <= 5

  return (
    <div
      role="timer"
      aria-label={`${left} seconds left`}
      className={`relative size-24 shrink-0 ${ending ? 'text-signal' : 'text-ink'}`}
    >
      <svg viewBox="0 0 100 100" className="size-full" aria-hidden="true">
        {Array.from({ length: period }, (_, index) => (
          <line
            key={index}
            x1="50"
            y1="4"
            x2="50"
            y2="15"
            stroke="currentColor"
            strokeWidth="3"
            strokeLinecap="round"
            transform={`rotate(${(index * 360) / period} 50 50)`}
            className="transition-opacity duration-300"
            opacity={index >= period - left ? 1 : 0.14}
          />
        ))}
        {!reduced && <Sweep key={deadline} deadline={deadline} period={period} />}
      </svg>
      <span
        aria-hidden="true"
        className="absolute inset-0 grid place-items-center font-mono text-2xl font-semibold tabular-nums"
      >
        {left}
      </span>
    </div>
  )
}

function Sweep({ deadline, period }) {
  const [elapsed] = useState(() => period - (deadline - performance.now()) / 1000)
  return (
    <g
      className="origin-center animate-[spin_linear_forwards]"
      style={{ animationDuration: `${period}s`, animationDelay: `${-elapsed}s` }}
    >
      <circle cx="50" cy="21" r="2.5" fill="currentColor" />
    </g>
  )
}
