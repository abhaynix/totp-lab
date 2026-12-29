import { AnimatePresence, motion } from 'framer-motion'
import { spring } from '../lib/motion.js'

export function OtpDigits({ code }) {
  return (
    <p className="flex font-mono text-[clamp(3rem,17vw,6rem)] leading-none font-semibold tabular-nums">
      <span className="sr-only">Current code {code.split('').join(' ')}</span>
      {code.split('').map((digit, index) => (
        <span
          key={index}
          aria-hidden="true"
          className={`relative inline-block h-[1em] w-[1ch] overflow-hidden ${index === 3 ? 'ml-[0.4ch]' : ''}`}
        >
          <AnimatePresence initial={false}>
            <motion.span
              key={digit}
              className="absolute inset-0"
              initial={{ y: '60%', opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: '-60%', opacity: 0 }}
              transition={{ ...spring, delay: index * 0.03 }}
            >
              {digit}
            </motion.span>
          </AnimatePresence>
        </span>
      ))}
    </p>
  )
}
