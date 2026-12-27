import { h } from 'vue'
import type { Column } from '@tanstack/vue-table'
import UButton from '@nuxt/ui/components/Button.vue'

/**
 * Marks a header renderer built by `sortableHeader`: AdminTable reads it back to list the
 * column in its phone sort menu and to label the column in a row's details.
 */
export interface LabelledHeader {
  label: string
  sortable: boolean
}

/** Header cell that toggles the column's sorting, with the current direction as icon. */
export function sortableHeader<T>(label: string) {
  const render = ({ column }: { column: Column<T> }) => {
    const sorted = column.getIsSorted()
    let icon = 'i-fa7-solid:sort'
    if (sorted === 'asc') icon = 'i-fa7-solid:arrow-up-short-wide'
    else if (sorted === 'desc') icon = 'i-fa7-solid:arrow-down-wide-short'
    return h(UButton, {
      color: 'neutral',
      variant: 'ghost',
      label,
      trailingIcon: icon,
      class: '-mx-2.5',
      onClick: () => column.toggleSorting(sorted === 'asc'),
    })
  }
  return Object.assign(render, { label, sortable: true } satisfies LabelledHeader)
}

// Literal class strings so Tailwind picks them up.
const HIDDEN_BELOW = {
  sm: 'hidden sm:table-cell',
  md: 'hidden md:table-cell',
  lg: 'hidden lg:table-cell',
  xl: 'hidden xl:table-cell',
  '2xl': 'hidden 2xl:table-cell',
} as const

/** Column `meta` hiding a secondary column on narrow screens. */
export function hiddenBelow(breakpoint: keyof typeof HIDDEN_BELOW) {
  const cls = HIDDEN_BELOW[breakpoint]
  return { class: { th: cls, td: cls } }
}

// Opaque, or the cells scrolling underneath show through. The line is a pseudo-element
// because a collapsed table border does not follow a sticky cell. None on phones, where the
// secondary columns fold away and nothing scrolls underneath.
const FROZEN =
  'sticky z-1 bg-background before:absolute before:inset-y-0 before:left-0 before:bg-outline-variant md:before:w-px'

/**
 * Column `meta` for a narrow trailing actions column, frozen on the right so the actions
 * stay in reach when the table scrolls sideways. `right-11` leaves room for the row
 * toggle AdminTable may append after it.
 */
export const ACTIONS_COLUMN_META = {
  class: {
    th: `w-0 text-right right-0 not-last:right-11 ${FROZEN}`,
    td: `text-right right-0 not-last:right-11 ${FROZEN}`,
  },
}

/** Column `meta` for the row toggle, frozen too: 44px wide, matching `right-11` above. */
export const EXPAND_COLUMN_META = {
  class: {
    th: 'w-0 pl-0 sticky right-0 z-1 bg-background',
    td: 'w-0 pl-0 sticky right-0 z-1 bg-background',
  },
}
