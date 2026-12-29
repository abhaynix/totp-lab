import { motion } from 'framer-motion'
import { useState } from 'react'
import { Button, CopyButton, ErrorState, Section } from '../components/ui.jsx'
import { api } from '../lib/api.js'
import { fade, rise, stagger } from '../lib/motion.js'

const field =
  'min-h-11 w-full min-w-0 rounded-md border border-ink/25 bg-white px-3 text-base focus:border-ink'

export function SetupView({ account, onAccount, onSecret, onContinue }) {
  const [name, setName] = useState('')
  const [pasted, setPasted] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [pasteError, setPasteError] = useState('')

  async function generate(event) {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      const created = await api.setup(name.trim())
      onAccount(created)
      onSecret(created.secret)
    } catch (failure) {
      setError(failure.message)
    } finally {
      setBusy(false)
    }
  }

  async function usePasted(event) {
    event.preventDefault()
    const secret = pasted.replace(/[\s-]/g, '').toUpperCase()
    if (!secret) {
      setPasteError('Paste a Base32 secret first.')
      return
    }
    setBusy(true)
    setPasteError('')
    try {
      await api.current(secret)
      onAccount(null)
      onSecret(secret)
      onContinue()
    } catch (failure) {
      setPasteError(failure.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <Section title="Generate a secret" hint="It stays in this tab. A reload removes it.">
        <form onSubmit={generate} className="flex flex-col gap-2 sm:flex-row">
          <label className="min-w-0 flex-1">
            <span className="sr-only">Account name (optional)</span>
            <input
              value={name}
              onChange={(event) => setName(event.target.value)}
              maxLength={64}
              pattern="[^:]*"
              title="The account name cannot contain a colon."
              placeholder="Account name (optional)"
              className={field}
            />
          </label>
          <Button type="submit" disabled={busy}>
            {account ? 'Replace secret' : 'Generate secret'}
          </Button>
        </form>
        {error && (
          <div className="mt-3">
            <ErrorState message={error} />
          </div>
        )}
      </Section>

      {account && (
        <motion.div key={account.secret} variants={stagger} initial="hidden" animate="show">
          <Section
            title="Scan with your authenticator"
            hint="Google Authenticator or Microsoft Authenticator: add an account, then scan."
          >
            <div className="grid gap-5 sm:grid-cols-[13rem_1fr]">
              <motion.img
                variants={rise}
                src={account.qr_data_url}
                alt="QR code for the otpauth URI"
                className="w-full max-w-52 rounded-md bg-white p-2"
              />
              <motion.div variants={rise} className="min-w-0 space-y-4">
                <div>
                  <p className="text-sm text-muted">Secret</p>
                  <p className="font-mono text-base break-all">{account.secret}</p>
                </div>
                <div>
                  <p className="text-sm text-muted">otpauth URI</p>
                  <p className="font-mono text-xs break-all">{account.otpauth_uri}</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <CopyButton value={account.secret} label="Copy secret" />
                  <CopyButton value={account.otpauth_uri} label="Copy URI" />
                  <Button onClick={onContinue}>See live code</Button>
                </div>
              </motion.div>
            </div>
          </Section>
          <Section title="Prove it works offline">
            <ol className="list-decimal space-y-1 pl-5 text-sm">
              <li>Scan the QR code.</li>
              <li>Turn on airplane mode on the phone.</li>
              <li>Open the authenticator. The code still changes every 30 seconds.</li>
              <li>Type it in Live OTP. The server accepts it without contact with the phone.</li>
            </ol>
          </Section>
        </motion.div>
      )}

      <Section title="Use an existing secret">
        <motion.form
          onSubmit={usePasted}
          animate={pasteError ? { x: [0, -6, 6, -3, 3, 0] } : { x: 0 }}
          transition={fade}
          className="flex flex-col gap-2 sm:flex-row"
        >
          <label className="min-w-0 flex-1">
            <span className="sr-only">Base32 secret</span>
            <input
              value={pasted}
              onChange={(event) => {
                setPasted(event.target.value)
                setPasteError('')
              }}
              maxLength={128}
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              placeholder="Base32 secret"
              aria-invalid={Boolean(pasteError)}
              className={`${field} font-mono`}
            />
          </label>
          <Button type="submit" variant="secondary" disabled={busy}>
            Use secret
          </Button>
        </motion.form>
        {pasteError && (
          <div className="mt-3">
            <ErrorState message={pasteError} />
          </div>
        )}
      </Section>
    </>
  )
}
