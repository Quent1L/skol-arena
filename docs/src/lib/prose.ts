const base =
  'prose prose-invert min-w-0 max-w-none prose-headings:font-bold prose-headings:text-white prose-a:text-primary prose-a:no-underline hover:prose-a:underline prose-pre:border prose-pre:border-outline-variant prose-th:text-slate-200 prose-strong:text-slate-100 max-sm:[&_table]:block max-sm:[&_table]:w-max max-sm:[&_table]:max-w-full max-sm:[&_table]:overflow-x-auto'

// Same prose configuration as DocsLayout: inverted palette, sectioned h2 rules, and
// the mobile table overflow guard. Used by the changelog.
export const articleProse = `${base} prose-h2:mt-12 prose-h2:border-b prose-h2:border-outline-variant prose-h2:pb-2`

// A post is read from top to bottom rather than scanned: larger text, which also brings
// the lines down to a comfortable length, and no rule cutting it at every heading.
export const blogProse = `${base} sm:prose-lg prose-h2:mt-14 prose-h2:mb-4 prose-h2:text-2xl sm:prose-h2:text-[1.75rem]`
