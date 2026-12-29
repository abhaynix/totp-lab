import { AnimatePresence, MotionConfig, motion } from 'framer-motion'
import { useState } from 'react'
import { Tabs } from './components/Tabs.jsx'
import { EmptyState, ErrorState, Loading } from './components/ui.jsx'
import { fade, rise, stagger } from './lib/motion.js'
import { useTotp } from './lib/useTotp.js'
import { InspectorView } from './views/InspectorView.jsx'
import { LiveView } from './views/LiveView.jsx'
import { SetupView } from './views/SetupView.jsx'

const TABS = [
  { id: 'setup', label: 'Setup' },
  { id: 'live', label: 'Live OTP' },
  { id: 'math', label: 'Math Inspector' },
]

export default function App() {
  const [tab, setTab] = useState('setup')
  const [secret, setSecret] = useState('')
  const [account, setAccount] = useState(null)
  const totp = useTotp(secret)

  function renderView() {
    if (tab === 'setup') {
      return (
        <SetupView
          account={account}
          onAccount={setAccount}
          onSecret={setSecret}
          onContinue={() => setTab('live')}
        />
      )
    }
    if (!secret) return <EmptyState onSetup={() => setTab('setup')} />
    if (totp.error) return <ErrorState message={totp.error} onRetry={totp.retry} />
    if (!totp.data) return <Loading label="Computing the current code" />
    if (tab === 'live') return <LiveView key={secret} secret={secret} totp={totp} />
    return <InspectorView data={totp.data} />
  }

  return (
    <MotionConfig reducedMotion="user">
      <motion.div
        variants={stagger}
        initial="hidden"
        animate="show"
        className="mx-auto w-full max-w-2xl px-4 py-6 sm:py-10"
      >
        <motion.header variants={rise}>
          <h1 className="text-2xl font-bold tracking-tight">TOTP Lab</h1>
          <p className="mt-1 text-sm text-muted">
            RFC 6238 one-time codes, with every byte visible.
          </p>
        </motion.header>
        <motion.div variants={rise} className="mt-5">
          <Tabs tabs={TABS} active={tab} onChange={setTab} />
        </motion.div>
        <motion.main variants={rise} id="view" role="tabpanel" aria-labelledby={`tab-${tab}`}>
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={tab}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ ...fade, duration: 0.16 }}
              className="pt-6"
            >
              {renderView()}
            </motion.div>
          </AnimatePresence>
        </motion.main>
      </motion.div>
    </MotionConfig>
  )
}
