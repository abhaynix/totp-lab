import { motion } from 'framer-motion'
import { easeOut, rise, stagger } from '../lib/motion.js'

const bytes = (hex) => hex.match(/../g)

function Bytes({ hex, from, offsetByte }) {
  return (
    <ul className="flex flex-wrap gap-1 font-mono text-sm tabular-nums">
      {bytes(hex).map((byte, index) => {
        const picked = from !== undefined && index >= from && index < from + 4
        const tone = picked
          ? 'border-signal bg-signal text-white'
          : index === offsetByte
            ? 'border-ink bg-ink text-paper'
            : 'border-line bg-white'
        return (
          <li key={index} className={`rounded border px-1.5 py-0.5 ${tone}`}>
            {byte}
          </li>
        )
      })}
    </ul>
  )
}

function Step({ index, title, formula, children }) {
  return (
    <motion.li variants={rise} className="relative border-t border-line py-5 pl-9 first:border-t-0">
      <motion.span
        aria-hidden="true"
        className="absolute inset-y-3 left-0 w-1 rounded-full bg-signal"
        initial={{ opacity: 0 }}
        animate={{ opacity: [0, 1, 0] }}
        transition={{ duration: 0.6, delay: index * 0.12, ease: easeOut }}
      />
      <span aria-hidden="true" className="absolute top-5 left-3 font-mono text-sm text-muted">
        {index + 1}
      </span>
      <h3 className="text-sm font-semibold">{title}</h3>
      <p className="mt-0.5 mb-2 font-mono text-xs break-words text-muted">{formula}</p>
      {children}
    </motion.li>
  )
}

const value = 'font-mono text-xl font-semibold tabular-nums break-all'

export function InspectorView({ data }) {
  const { offset } = data
  const nibble = data.hmac_hex.slice(-1)

  return (
    // Keyed by counter so the pipeline replays when a new 30 second step starts.
    <motion.ol key={data.counter} variants={stagger} initial="hidden" animate="show">
      <Step index={0} title="Unix time to counter" formula={`floor(${data.unix_time} / ${data.period})`}>
        <p className={value}>{data.counter}</p>
      </Step>
      <Step index={1} title="Counter as 8 bytes" formula="big-endian, unsigned 64 bit">
        <Bytes hex={data.counter_hex} />
      </Step>
      <Step index={2} title="HMAC-SHA1" formula="HMAC(base32decode(secret), counter) = 20 bytes">
        <Bytes hex={data.hmac_hex} from={offset} offsetByte={19} />
      </Step>
      <Step
        index={3}
        title="Offset"
        formula={`last byte & 0x0f: low nibble 0x${nibble}`}
      >
        <p className={value}>{offset}</p>
      </Step>
      <Step
        index={4}
        title="Dynamic truncation"
        formula={`bytes ${offset} to ${offset + 3}, then & 0x7fffffff`}
      >
        <Bytes hex={data.truncated_hex} />
        <p className={`mt-2 ${value}`}>{data.binary_code}</p>
      </Step>
      <Step index={5} title="6 digits" formula={`${data.binary_code} mod 1000000, zero-padded`}>
        <p className={`${value} text-signal`}>{data.otp}</p>
      </Step>
    </motion.ol>
  )
}
