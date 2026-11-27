# Where Stuff Lives

The frontend uses **Locality of Behavior** at every level. Everything specific to one screen lives together under
`src/pages/<PageName>/`, so each feature page has its own queries, mutations, requests and domain types. Reusable
pieces follow the same rule inside their own folders:

- **`src/components/Shared/`** holds reusable components that **do not** call the API. They are composed from shadcn
  primitives and get their data through props.
- **`src/components/Modules/`** holds small reusable components that **call the API themselves**, typically an input
  or a select that loads its own options. Each Module is a self-contained unit that does one thing (single
  responsibility), carries its own data layer, and can be dropped into any feature.

A page is composed of Modules and Shared components. Route paths are declared in `src/lib/utils/routes/`.
`src/router.tsx` maps those paths to lazy-loaded page components.

```text
public/locales/<Language>/     # Translation JSON files per namespace (common.json, feature.json)
src/
├── main.tsx / App.tsx         # Bootstrap: providers, query client, router
├── router.tsx                 # createBrowserRouter; maps route paths → lazy-loaded pages (nothing imports it)
├── router/                    # App shell: layout routes (navbar, sidebar, <Outlet />), route guards, error boundary
├── assets/                    # Static assets imported by code (SVGs, images)
├── components/
│   ├── ui/                    # Raw shadcn/ui primitives
│   ├── Shared/                # Reusable components composed from shadcn primitives, no API calls
│   │                          #   (Layout primitives, Alert, ErrorPage, Inputs, Filters, Modals)
│   └── Modules/               # Small reusable components that call the API (inputs, selects)
├── context/                   # App-wide React contexts and providers (auth, theme...)
├── domain/                    # App-wide constants, enums, and types shared between sibling pages/modules
├── hooks/                     # App-wide hooks (useDebounce, useInfiniteScroll...)
├── pages/                     # Feature pages (Locality of Behavior)
│   └── Feature/               # Feature page
│       ├── containers/        # Feature.page.tsx entrypoint + stateful views (Form/, Views/)
│       ├── components/        # Feature-scoped presentational UI reused across its views
│       ├── domain/            # types/ and constants/ for this feature
│       ├── queries/           # TanStack Query hooks (useLoad*) + cache helpers, grouped as FeatureQueries
│       ├── mutations/         # Mutation hooks, grouped as FeatureMutations
│       ├── requests/          # Raw API calls made with Axios
│       ├── hooks/             # Feature-specific hooks and context
│       └── utils/             # Feature-specific helpers
├── lib/                       # Infrastructure: Axios instance (base URL, interceptors), query-client,
│   │                          #   i18n (loads public/locales), error/toast/form utils
│   └── utils/                 # index.ts exports cn (shadcn's default @/lib/utils alias)
│                              #   date/, number/, array/, routes/ (path constants + URL builders), vite/ (dev/build helpers)
├── styles/                    # Additional global styles
├── index.css                  # Tailwind v4 entry + shadcn theme tokens
└── test/                      # Vitest setup (setup.ts); tests sit next to the file as *.test.ts(x)
```

## App Shell

The app shell is the part of the UI that loads data and wraps every page: navbar, sidebar and user menu. It lives in
`src/router/` as a **layout route**, a route element that renders the shell around an `<Outlet />`. Because it
belongs to the app layer, it may compose Modules and context. `components/Shared/` keeps only the presentational
layout primitives (page frame, panels, section legends) that pages and the shell both use.

## Lazy Loading

`router.tsx` lazy-loads every page so each one ships as its own chunk:

```text
{
  path: ROUTES.feature,
  lazy: async () => ({ Component: (await import('@/pages/Feature/containers/Feature.page')).default })
}
```

## Shared and Module Layout

Every Shared component and every Module keeps what it needs in its own folder. Its `index.tsx` is the only public
export, covering the component, its public types and, for Modules, its cache helpers. Consumers import from the
folder, never from files inside it.

A **Shared** component has no data layer:

```text
components/Shared/
└── ComponentName/
    ├── index.tsx              # Public export: component + public types
    ├── ComponentName.tsx      # Component(s)
    ├── types.ts               # Props/types
    ├── hooks/                 # Hooks used only by this component (no API calls)
    └── utils/                 # Helpers used only here
```

A **Module** brings its own data layer:

```text
components/Modules/
└── ModuleName/
    ├── index.tsx              # Public export: component + public types + cache helpers
    ├── ModuleName.tsx         # Component
    ├── domain/                # Types and constants
    ├── queries/               # TanStack Query hooks + cache helpers for its own data
    ├── mutations/             # Optional: mutation hooks (e.g. inline "create new")
    ├── requests/              # Raw API calls made with Axios
    ├── hooks/                 # Hooks used only by this module
    └── utils/                 # Helpers used only here
```

If a reusable component calls the API, it is a Module. If it doesn't, it belongs in `Shared/`. Strings for both
Shared components and Modules live in `common.json`.

## Cache Helpers

Query keys never leave the file that defines the query or mutation. To invalidate or update cached data, call the
query's **cache helpers**. A Module always exports its cache helpers from `index.tsx`, so when a page mutation
changes data a Module shows, the page calls that Module's helper instead of rebuilding its key.

## Import Rules

Imports only flow one way, from higher layers to lower ones:

```text
app (main.tsx, App.tsx, router.tsx, router/)
  ↓
pages/*  →  components/Modules/*  →  components/Shared/*  →  components/ui/*
  └──────────────┴──────────────────────┴──→  hooks/, context/  →  lib/, domain/, assets/
                                               (ui/ → lib/ only)
```

- **The app layer** may import pages (through `containers/Feature.page.tsx` only), Modules, Shared, ui and everything
  below. Nothing imports `router.tsx` except `main.tsx`/`App.tsx`.
- **Pages** never import from other pages. A page may import Modules and Shared components, including their public
  types. When two pages need the same code, move it by kind:
    - a component that calls the API goes to `components/Modules/`
    - a component that doesn't call the API goes to `components/Shared/`
    - a hook goes to `hooks/`
    - a helper goes to `lib/utils/`
    - a type or constant goes to `domain/`
- **Modules** never import from `pages/` or from other Modules. Compose several Modules in the page instead.
- **Shared** may import other Shared components, never `components/Modules/` or `pages/`.
- **ui** imports only from `lib/`.
- **hooks/** and **context/** may import from `lib/`, `domain/`, `assets/` and each other, never from `components/`
  or `pages/`.
- **lib/** may import only `domain/` and `assets/`.
- **Types** belong to their owner and are exported from its `index.tsx`. A type moves to the global `domain/` only when
  siblings that can't import each other need it: two pages, or two Modules.
- **Public entrypoints:** import Shared components and Modules from their `index.tsx` only.
- **Routes:** pages get paths and URL builders from `lib/utils/routes/`, never from the router.

## Enforcing the Rules

The import rules are enforced with [`eslint-plugin-boundaries`](https://github.com/javierbrea/eslint-plugin-boundaries).
It understands element instances, so "a page never imports another page" and "Modules never import each other" need
no per-folder configuration.

```shell
npm i -D eslint-plugin-boundaries eslint-import-resolver-typescript
```

```js
// eslint.config.js
import boundaries from 'eslint-plugin-boundaries'

const BASE = ['hooks', 'context', 'lib', 'domain', 'assets']

export default [
    // ...existing config
    {
        files: ['src/**/*.{ts,tsx}'],
        plugins: {boundaries},
        settings: {
            'import/resolver': {typescript: {alwaysTryTypes: true}},
            'boundaries/elements': [
                {
                    type: 'app',
                    mode: 'full',
                    pattern: ['src/main.tsx', 'src/App.tsx', 'src/router.tsx', 'src/router/**/*']
                },
                {type: 'page', pattern: 'src/pages/*', capture: ['pageName']},
                {type: 'module', pattern: 'src/components/Modules/*', capture: ['moduleName']},
                {type: 'shared', pattern: 'src/components/Shared/*', capture: ['componentName']},
                {type: 'ui', pattern: 'src/components/ui'},
                {type: 'hooks', pattern: 'src/hooks'},
                {type: 'context', pattern: 'src/context'},
                {type: 'lib', pattern: 'src/lib'},
                {type: 'domain', pattern: 'src/domain'},
                {type: 'assets', pattern: 'src/assets'}
            ]
        },
        rules: {
            'boundaries/element-types': [
                'error',
                {
                    default: 'disallow',
                    rules: [
                        {from: 'app', allow: ['page', 'module', 'shared', 'ui', ...BASE]},
                        {
                            from: 'page',
                            allow: [['page', {pageName: '${from.pageName}'}], 'module', 'shared', 'ui', ...BASE]
                        },
                        {
                            from: 'module',
                            allow: [['module', {moduleName: '${from.moduleName}'}], 'shared', 'ui', ...BASE]
                        },
                        {from: 'shared', allow: ['shared', 'ui', ...BASE]},
                        {from: 'ui', allow: ['ui', 'lib']},
                        {from: ['hooks', 'context'], allow: BASE},
                        {from: 'lib', allow: ['lib', 'domain', 'assets']},
                        {from: 'domain', allow: ['domain']}
                    ]
                }
            ],
            'boundaries/entry-point': [
                'error',
                {
                    default: 'allow',
                    rules: [
                        {target: ['module', 'shared'], disallow: '**'},
                        {target: ['module', 'shared'], allow: 'index.tsx'},
                        {target: ['page'], disallow: '**'},
                        {target: ['page'], allow: 'containers/*.page.tsx'}
                    ]
                }
            ]
        }
    }
]
```
