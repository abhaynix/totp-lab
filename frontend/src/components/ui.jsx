import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, useState } from 'react'
import { fade, spring } from '../lib/motion.js'

const buttonVariants = {
  primary: 'bg-ink text-paper hover:bg-ink/85',
  secondary: 'border border-ink/25 hover:border-ink',
  ghost: 'text-muted hover:text-ink',
}

export function Button({ variant = 'primary', className = '', ...props }) {
  return (
    <motion.button
      type="button"
      whileTap={props.disabled ? undefined : { scale: 0.97 }}
      transition={spring}
      className={`min-h-11 shrink-0 rounded-md px-4 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-45 ${buttonVariants[variant]} ${className}`}
      {...props}
    />
  )
}

const badgeTones = {
  neutral: 'border-line text-muted',
  ok: 'border-ok bg-ok text-white',
  bad: 'border-bad bg-bad text-white',
}

export function Badge({ tone = 'neutral', children }) {
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 font-mono text-xs tabular-nums transition-colors ${badgeTones[tone]}`}
    >
      {children}
    </span>
  )
}

export function Section({ title, hint, children }) {
  return (
    <section className="border-t border-line py-6 first:border-t-0 first:pt-0">
      <h2 className="text-base font-semibold">{title}</h2>
      {hint && <p className="mt-1 max-w-prose text-sm text-muted">{hint}</p>}
      <div className="mt-4">{children}</div>
    </section>
  )
}

export function CopyButton({ value, label }) {
  const [status, setStatus] = useState('')

  useEffect(() => {
    if (!status) return undefined
    const timer = setTimeout(() => setStatus(''), 1600)
    return () => clearTimeout(timer)
  }, [status])

  async function copy() {
    try {
      await navigator.clipboard.writeText(value)
      setStatus('Copied')
    } catch {
      setStatus('Copy failed')
    }
  }

  return (
    <Button variant="secondary" onClick={copy} className="min-w-32">
      <span aria-live="polite">
        <AnimatePresence mode="wait" initial={false}>
          <motion.span
            key={status || label}
            className="block"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ ...fade, duration: 0.12 }}
          >
            {status || label}
          </motion.span>
        </AnimatePresence>
      </span>
    </Button>
  )
}

export function EmptyState({ onSetup }) {
  return (
    <div className="border-b border-line py-10">
      <p className="text-lg font-semibold">No secret yet</p>
      <p className="mt-1 text-sm text-muted">Generate or paste one to see live codes.</p>
      <Button className="mt-4" onClick={onSetup}>
        Go to Setup
      </Button>
    </div>
  )
}

export function ErrorState({ message, onRetry }) {
  return (
    <div role="alert" className="border-l-4 border-bad py-2 pl-4">
      <p className="text-sm font-medium break-words text-bad">{message}</p>
      {onRetry && (
        <Button variant="secondary" className="mt-3" onClick={onRetry}>
          Retry
        </Button>
      )}
    </div>
  )
}

export function Loading({ label }) {
  return (
    <div role="status" className="py-12">
      <div className="h-14 w-full max-w-xs animate-pulse rounded-md bg-line motion-reduce:animate-none" />
      <p className="mt-3 text-sm text-muted">{label}</p>
    </div>
  )
}
