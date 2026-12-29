import { motion } from 'framer-motion'
import { useRef } from 'react'
import { spring } from '../lib/motion.js'

export function Tabs({ tabs, active, onChange }) {
  const refs = useRef({})

  function handleKeyDown(event) {
    const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key]
    if (!step) return
    const index = tabs.findIndex((tab) => tab.id === active)
    const next = tabs[(index + step + tabs.length) % tabs.length].id
    onChange(next)
    refs.current[next].focus()
  }

  return (
    <div role="tablist" aria-label="Views" className="flex border-b border-line">
      {tabs.map((tab) => (
        <button
          key={tab.id}
          ref={(node) => {
            refs.current[tab.id] = node
          }}
          type="button"
          role="tab"
          id={`tab-${tab.id}`}
          aria-selected={active === tab.id}
          aria-controls="view"
          tabIndex={active === tab.id ? 0 : -1}
          onClick={() => onChange(tab.id)}
          onKeyDown={handleKeyDown}
          className={`relative min-h-11 flex-1 px-2 text-sm font-semibold transition-colors sm:flex-none sm:px-5 ${active === tab.id ? 'text-ink' : 'text-muted hover:text-ink'}`}
        >
          {tab.label}
          {active === tab.id && (
            <motion.span
              layoutId="tab-marker"
              transition={spring}
              className="absolute inset-x-0 -bottom-px h-0.5 bg-signal"
            />
          )}
        </button>
      ))}
    </div>
  )
}
