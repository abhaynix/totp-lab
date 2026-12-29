import { useRef } from 'react'

export const EMPTY_CODE = ['', '', '', '', '', '']

export function OtpInput({ value, onChange, onComplete, invalid }) {
  const boxes = useRef([])
  const focus = (index) => boxes.current[Math.max(0, Math.min(5, index))]?.focus()

  function fill(start, text) {
    const digits = text.replace(/\D/g, '')
    if (!digits) return
    // A full code (paste or one-time-code autofill) always starts at the first box.
    const from = digits.length >= 6 ? 0 : start
    const next = [...value]
    digits.slice(0, 6 - from).split('').forEach((digit, offset) => {
      next[from + offset] = digit
    })
    onChange(next)
    focus(from + digits.length)
    if (next.every(Boolean)) onComplete(next.join(''))
  }

  function handleChange(index, raw) {
    if (!raw) {
      onChange(value.map((digit, position) => (position === index ? '' : digit)))
      return
    }
    // Typing into a filled box yields two characters; keep only the new one.
    const previous = value[index]
    const typed = previous && raw.length === 2 ? raw.replace(previous, '') : raw
    fill(index, typed)
  }

  function handleKeyDown(index, event) {
    if (event.key === 'Backspace' && !value[index] && index > 0) {
      event.preventDefault()
      onChange(value.map((digit, position) => (position === index - 1 ? '' : digit)))
      focus(index - 1)
    }
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault()
      focus(index + (event.key === 'ArrowLeft' ? -1 : 1))
    }
  }

  return (
    <fieldset className="flex max-w-sm gap-1.5 sm:gap-2">
      <legend className="sr-only">6 digit code</legend>
      {value.map((digit, index) => (
        <input
          key={index}
          ref={(node) => {
            boxes.current[index] = node
          }}
          value={digit}
          inputMode="numeric"
          autoComplete={index === 0 ? 'one-time-code' : 'off'}
          aria-label={`Digit ${index + 1}`}
          aria-invalid={invalid}
          onChange={(event) => handleChange(index, event.target.value)}
          onKeyDown={(event) => handleKeyDown(index, event)}
          onFocus={(event) => event.target.select()}
          onPaste={(event) => {
            event.preventDefault()
            fill(index, event.clipboardData.getData('text'))
          }}
          className={`h-14 w-full min-w-0 rounded-md border bg-white text-center font-mono text-2xl tabular-nums transition-colors ${invalid ? 'border-bad' : 'border-ink/25 focus:border-ink'}`}
        />
      ))}
    </fieldset>
  )
}
