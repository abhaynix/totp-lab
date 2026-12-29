export const easeOut = [0.23, 1, 0.32, 1]

export const spring = { type: 'spring', duration: 0.4, bounce: 0.15 }

export const fade = { duration: 0.2, ease: easeOut }

export const stagger = {
  hidden: {},
  show: { transition: { staggerChildren: 0.06 } },
}

export const rise = {
  hidden: { opacity: 0, y: 8 },
  show: { opacity: 1, y: 0, transition: { duration: 0.25, ease: easeOut } },
}
