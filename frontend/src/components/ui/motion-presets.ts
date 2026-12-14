import type { Transition } from 'motion-v'

/**
 * A row gliding to its new rank after a live refresh: quick and settled, no overshoot,
 * so the eye follows who moved without the table looking like it bounces.
 */
export const REORDER: Transition = { type: 'spring', stiffness: 520, damping: 44, mass: 0.9 }

/** Short ease-out for a row coming in or folding away: present, never in the way. */
export const SETTLE: Transition = { duration: 0.28, ease: [0.23, 1, 0.32, 1] }
