import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { VitePWA } from 'vite-plugin-pwa'
import { fileURLToPath, URL } from 'node:url'
import ui from '@nuxt/ui/vite'
import vueDevTools from 'vite-plugin-vue-devtools'
import { existsSync, readFileSync } from 'node:fs'
import { adminPrecacheScope } from './build/admin-precache-scope.ts'
const version = readFileSync(new URL('../VERSION', import.meta.url), 'utf-8').trim()

// Lowest version a client is allowed to keep running. Written by the release
// pipeline (scripts/apply-force-update.ts), never by hand. Optional on purpose:
// a checkout predating the file must still build.
const minVersionPath = new URL('../MIN_VERSION', import.meta.url)
const minVersion = existsSync(minVersionPath)
  ? readFileSync(minVersionPath, 'utf-8').trim() || null
  : null

// Latest version that shipped functional release notes. Written by the release
// pipeline (scripts/apply-release-notes.ts), never by hand. Read from the repo root
// rather than from docs/: the Docker build context excludes docs/ and every *.md.
const notesVersionPath = new URL('../NOTES_VERSION', import.meta.url)
const notesVersion = existsSync(notesVersionPath)
  ? readFileSync(notesVersionPath, 'utf-8').trim()
  : ''

const ON_PRIMARY = 'text-on-primary-container'
const FLOATING = 'bg-surface-container shadow-none rounded-lg'
// Nuxt UI highlights an option with `bg-elevated`, which is the colour of our menus.
const OPTION = 'data-highlighted:not-data-disabled:before:bg-surface-container-highest'

const adminScope = adminPrecacheScope()

export default defineConfig({
  define: {
    __APP_VERSION__: JSON.stringify(version),
    __NOTES_VERSION__: JSON.stringify(notesVersion),
    // The floor this bundle shipped with: after an update, tells a mandatory jump from
    // a routine one without waiting on the network.
    __MIN_VERSION__: JSON.stringify(minVersion),
  },
  plugins: [
    {
      // Exposes the current version over HTTP: the client compares it against
      // __APP_VERSION__ to detect a deployment without waiting on the service
      // worker lifecycle. Emitted at build time rather than kept in public/ so it
      // cannot drift from ../VERSION.
      // `minVersion` rides along in the same payload so deciding whether the update
      // is blocking costs no extra request.
      name: 'emit-version-json',
      generateBundle() {
        this.emitFile({
          type: 'asset',
          fileName: 'version.json',
          source: JSON.stringify({ version, minVersion }),
        })
      },
    },
    vue(),
    // Bundles Tailwind and the component auto-import.
    ui({
      // Explicit imports from '@nuxt/ui/composables', like every other composable here.
      autoImport: false,
      // The app is dark-only: main.ts sets the `dark` class, nothing should toggle it.
      colorMode: false,
      icon: {
        clientBundle: {
          // The default globs skip .ts files, where nav items and menu entries declare
          // their icons: those were left out of the bundle and rendered blank.
          scan: {
            globInclude: ['src/**/*.{vue,ts}'],
            globExclude: [
              'node_modules',
              'dist',
              'dist-e2e',
              'dev-dist',
              'coverage',
              '**/__tests__/**',
            ],
          },
        },
      },
      ui: {
        colors: { primary: 'violet', neutral: 'slate' },
        // Solid primary fills are the saturated violet (`--background-color-primary`), too
        // dark for Nuxt UI's inverted text.
        button: {
          slots: {
            // Gives way under the press, like the native buttons in main.css.
            base: 'rounded-full font-semibold transition duration-100 active:not-disabled:not-aria-disabled:scale-97 active:not-disabled:not-aria-disabled:brightness-85',
          },
          // Icon only: too small for 3% to show.
          variants: {
            square: { true: 'active:not-disabled:not-aria-disabled:scale-90' },
          },
          compoundVariants: [
            { color: 'primary', variant: 'solid', class: ON_PRIMARY },
            // The default hover is the colour of the menus and dialogs it sits on.
            {
              color: 'neutral',
              variant: 'ghost',
              class: 'hover:bg-surface-container-highest active:bg-surface-container-highest',
            },
          ],
        },
        badge: {
          compoundVariants: [
            // Every size sets its own radius, which would win over the slot.
            { class: 'rounded-full' },
            { color: 'primary', variant: 'solid', class: ON_PRIMARY },
          ],
        },
        chip: { variants: { color: { primary: ON_PRIMARY } } },
        checkbox: { variants: { color: { primary: { indicator: ON_PRIMARY } } } },
        calendar: {
          compoundVariants: [
            {
              color: 'primary',
              variant: 'solid',
              class: { cellTrigger: 'data-selected:text-on-primary-container' },
            },
          ],
        },
        tabs: {
          compoundVariants: [
            {
              color: 'primary',
              variant: 'pill',
              class: { trigger: 'data-[state=active]:text-on-primary-container' },
            },
          ],
        },
        // Floating layers sit one tonal step up instead of casting a heavy shadow.
        modal: { slots: { content: 'bg-surface-container sm:shadow-none' } },
        drawer: { slots: { content: 'bg-surface-container' } },
        slideover: { slots: { content: 'bg-surface-container' } },
        popover: { slots: { content: FLOATING } },
        dropdownMenu: {
          slots: { content: FLOATING },
          variants: {
            active: {
              true: { item: 'before:bg-surface-container-highest' },
              false: {
                item: 'data-highlighted:before:bg-surface-container-highest data-[state=open]:before:bg-surface-container-highest',
              },
            },
          },
        },
        select: { slots: { content: FLOATING, item: OPTION } },
        selectMenu: { slots: { content: FLOATING, item: OPTION } },
        inputMenu: { slots: { content: FLOATING, item: OPTION } },
        card: { slots: { root: 'rounded-2xl' } },
        toast: { slots: { root: 'bg-surface-container shadow-none' } },
        // Skeletons mostly sit inside slate-800 cards, close to the default bg-elevated:
        // one step lighter keeps them visible there and on the page background alike.
        skeleton: { base: 'animate-pulse rounded-md bg-accented/70' },
      },
    }),
    vueDevTools({ launchEditor: 'webstorm' }),
    adminScope.plugin,
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: 'auto',
      strategies: 'injectManifest',
      srcDir: 'src',
      filename: 'sw.ts',
      injectManifest: {
        // Fonts belong in the precache alongside the CSS that references them. Left out,
        // they are the only asset a page still served by the previous worker fetches from
        // the network — where their content-hashed filename no longer exists after a
        // deployment that changed the font bytes. Icons then render as tofu until reload.
        // woff2 only: every @font-face lists it before its woff fallback, and every
        // browser able to run a service worker reads woff2, so the woff files are never
        // requested — precaching them would only download them for nothing.
        globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2}'],
        // The admin screens are fetched on demand, see build/admin-precache-scope.ts.
        manifestTransforms: [adminScope.manifestTransform],
      },
      devOptions: {
        // Disabled during e2e runs: the dev service worker caches bundles and
        // interferes with Playwright.
        enabled: !process.env.VITE_E2E,
        type: 'module',
      },
      manifest: {
        name: 'Skol Arena',
        short_name: 'Skol Arena',
        description: 'Skill Or Luck ?',
        theme_color: '#000006',
        // The black the icons are cut out of. Android paints its own splash from
        // this colour plus the 512 icon, so matching it is what makes the native
        // splash, the pre-mount screen and SplashLoader one continuous surface.
        background_color: '#000006',
        display: 'standalone',
        // Chromium only ever reads these four. 192 is the Android launcher icon;
        // 512 drives the install prompt, the splash, and every intermediate size,
        // which the browser downscales itself. Listing 48/72/96/128/144/256/384
        // just ships bytes nobody reads, and 152 is an iOS size that Safari does
        // not take from the manifest at all — it uses the apple-touch-icon link
        // in index.html. An SVG entry would never beat the 512 PNG either.
        icons: [
          { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          // Maskable art keeps the mark inside the safe zone, so Android adaptive
          // icons can crop to any shape without clipping the logo.
          {
            src: '/icons/maskable-192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'maskable',
          },
          {
            src: '/icons/maskable-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
    }),
  ],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
    // Every prosemirror package depends on its siblings, and any lockfile that nests one
    // copy under another gets a *second* module instance in the bundle — the editor chunk
    // once shipped prosemirror-model five times and prosemirror-transform six times, which
    // was most of its 613 kB. Root `overrides` flatten node_modules; this keeps a future
    // install from silently re-nesting. It is also a correctness guard: prosemirror checks
    // Schema/Node identity with `instanceof`, which breaks across two copies.
    dedupe: [
      'prosemirror-model',
      'prosemirror-transform',
      'prosemirror-view',
      'prosemirror-state',
      '@tiptap/core',
      '@tiptap/pm',
    ],
  },
  server: {
    watch: {
      // The watcher only skips node_modules and .git by default, so it walks
      // generated artifacts too. Coverage reports alone are hundreds of HTML
      // files, and watching them makes Bun's fs.watch throw EINVAL, which kills
      // the dev server. None of these are ever served in dev.
      // shared/dist is deliberately NOT ignored: it is what @skol-arena/shared
      // resolves to, and watching it is what reloads the app after a shared rebuild.
      ignored: [
        '**/coverage/**',
        '**/playwright-report/**',
        '**/test-results/**',
        '**/dev-dist/**',
        '**/.code-review-graph/**',
      ],
    },
  },
  optimizeDeps: {
    // Also scans the router's lazy views: otherwise vite discovers their
    // dependencies on first navigation and triggers a full reload
    // ("optimized dependencies changed") that breaks the ongoing navigation.
    entries: ['index.html', 'src/views/**/*.vue'],
  },
})
