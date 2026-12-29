import { AnimatePresence, motion } from 'framer-motion'
import { useRef, useState } from 'react'
import { Countdown } from '../components/Countdown.jsx'
import { OtpDigits } from '../components/OtpDigits.jsx'
import { EMPTY_CODE, OtpInput } from '../components/OtpInput.jsx'
import { Badge, Button, CopyButton, ErrorState, Section } from '../components/ui.jsx'
import { api } from '../lib/api.js'
import { fade, spring } from '../lib/motion.js'

const OFFSETS = [-1, 0, 1]
const label = (offset) => (offset > 0 ? `+${offset}` : String(offset))
const MATCH_TEXT = {
  '-1': 'Accepted. The code is from the previous step, so that clock is behind or typing was slow.',
  0: 'Accepted. The clocks agree.',
  1: 'Accepted. The code is from the next step, so that clock is ahead.',
}

export function LiveView({ secret, totp }) {
  const [code, setCode] = useState(EMPTY_CODE)
  const [result, setResult] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const request = useRef(0)

  function edit(next) {
    request.current += 1
    setCode(next)
    setResult(null)
    setError('')
    setBusy(false)
  }

  async function verify(value) {
    if (value.length !== 6) {
      setError('Enter all 6 digits.')
      return
    }
    const id = ++request.current
    setBusy(true)
    setError('')
    setResult(null)
    try {
      const response = await api.verify(secret, value)
      if (id === request.current) setResult(response)
    } catch (failure) {
      if (id === request.current) setError(failure.message)
    } finally {
      if (id === request.current) setBusy(false)
    }
  }

  const invalid = result?.valid === false

  return (
    <>
      <Section title="Current code">
        <div className="flex flex-wrap items-center justify-between gap-5">
          <OtpDigits code={totp.data.otp} />
          <Countdown deadline={totp.deadline} period={totp.data.period} />
        </div>
        <div className="mt-4">
          <CopyButton value={totp.data.otp} label="Copy code" />
        </div>
      </Section>

      <Section
        title="Verify a code"
        hint="Type or paste. The server accepts one step before or after now."
      >
        <form
          onSubmit={(event) => {
            event.preventDefault()
            verify(code.join(''))
          }}
        >
          <motion.div
            animate={invalid ? { x: [0, -8, 8, -4, 4, 0] } : { x: 0 }}
            transition={{ duration: 0.3 }}
          >
            <OtpInput
              value={code}
              onChange={edit}
              onComplete={verify}
              invalid={invalid || Boolean(error)}
            />
          </motion.div>
          <div className="mt-4 flex gap-2">
            <Button type="submit" disabled={busy}>
              {busy ? 'Checking' : 'Verify'}
            </Button>
            <Button variant="ghost" onClick={() => edit(EMPTY_CODE)}>
              Clear
            </Button>
          </div>
        </form>

        <div className="mt-4 flex items-center gap-2">
          <span className="text-sm text-muted">Step offset</span>
          {OFFSETS.map((offset) => (
            <motion.span
              key={offset}
              animate={{ scale: result?.matched_offset === offset ? 1.15 : 1 }}
              transition={spring}
            >
              <Badge tone={result?.matched_offset === offset ? 'ok' : invalid ? 'bad' : 'neutral'}>
                {label(offset)}
              </Badge>
            </motion.span>
          ))}
        </div>

        <div aria-live="polite" className="mt-3 min-h-12 text-sm font-medium">
          <AnimatePresence mode="wait">
            {result && (
              <motion.p
                key={`${result.valid}${result.matched_offset}`}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                transition={fade}
                className={result.valid ? 'text-ok' : 'text-bad'}
              >
                {result.valid
                  ? MATCH_TEXT[result.matched_offset]
                  : 'Rejected. The code is wrong or expired. Enter the newest one.'}
              </motion.p>
            )}
          </AnimatePresence>
          {error && <ErrorState message={error} />}
        </div>
      </Section>
    </>
  )
}
