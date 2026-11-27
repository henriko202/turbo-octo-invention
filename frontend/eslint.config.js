import js from '@eslint/js'
import pluginQuery from '@tanstack/eslint-plugin-query'
import eslintConfigPrettier from 'eslint-config-prettier/flat'
import boundaries from 'eslint-plugin-boundaries'
import jsxA11y from 'eslint-plugin-jsx-a11y'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import { defineConfig, globalIgnores } from 'eslint/config'
import globals from 'globals'
import tseslint from 'typescript-eslint'

/** Layers every other layer may build on (see FRONTEND_ARCHITECTURE.md, "Import Rules"). */
const BASE = ['hooks', 'context', 'lib', 'domain', 'assets']

/** `{ to: { element: { type } } }` for each type: one allow-entry per target element type. */
const toTypes = (...types) => types.map((type) => ({ to: { element: { type } } }))

export default defineConfig([
  globalIgnores(['dist', 'coverage']),

  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      js.configs.recommended,
      tseslint.configs.strictTypeChecked,
      tseslint.configs.stylisticTypeChecked,
      reactHooks.configs.flat.recommended,
      reactRefresh.configs.vite,
      pluginQuery.configs['flat/recommended'],
      jsxA11y.flatConfigs.recommended,
    ],
    languageOptions: {
      globals: globals.browser,
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      '@typescript-eslint/consistent-type-imports': ['error', { fixStyle: 'inline-type-imports' }],
      '@typescript-eslint/restrict-template-expressions': ['error', { allowNumber: true }],
      '@typescript-eslint/no-confusing-void-expression': ['error', { ignoreArrowShorthand: true }],
    },
  },

  // Import rules of FRONTEND_ARCHITECTURE.md. Imports inside one element (e.g. within
  // `pages/Calculator`) are not checked; only imports that cross element boundaries are.
  {
    files: ['src/**/*.{ts,tsx}'],
    plugins: { boundaries },
    settings: {
      'import/resolver': { typescript: { alwaysTryTypes: true, project: './tsconfig.app.json' } },
      'boundaries/elements': [
        // Shell layout routes; `main.tsx`, `App.tsx`, `router.tsx` are matched by `src` below.
        { type: 'app', pattern: 'src/router', partialMatch: false },
        { type: 'page', pattern: 'src/pages/*', capture: ['pageName'], partialMatch: false },
        {
          type: 'module',
          pattern: 'src/components/Modules/*',
          capture: ['moduleName'],
          partialMatch: false,
        },
        { type: 'shared', pattern: 'src/components/Shared/*', partialMatch: false },
        { type: 'ui', pattern: 'src/components/ui', partialMatch: false },
        { type: 'hooks', pattern: 'src/hooks', partialMatch: false },
        { type: 'context', pattern: 'src/context', partialMatch: false },
        { type: 'lib', pattern: 'src/lib', partialMatch: false },
        { type: 'domain', pattern: 'src/domain', partialMatch: false },
        { type: 'assets', pattern: 'src/assets', partialMatch: false },
        { type: 'test', pattern: 'src/test', partialMatch: false },
        // Files directly in `src/` (bootstrap). Last, so every folder above takes precedence.
        { type: 'app', pattern: 'src', partialMatch: false },
      ],
      'boundaries/files': [{ category: 'test', pattern: 'src/**/*.test.{ts,tsx}' }],
    },
    rules: {
      'boundaries/dependencies': [
        'error',
        {
          default: 'disallow',
          message:
            '{{ from.element.types.[0] }} must not import {{ to.element.types.[0] }} ' +
            '({{ to.file.path }}). See FRONTEND_ARCHITECTURE.md, "Import Rules".',
          policies: [
            // App layer: pages only through their `containers/*.page.tsx` entrypoint.
            {
              from: { element: { type: 'app' } },
              allow: [
                ...toTypes('app', 'ui', ...BASE),
                { to: { element: { type: ['module', 'shared'], fileInternalPath: 'index.tsx' } } },
                { to: { element: { type: 'page', fileInternalPath: 'containers/*.page.tsx' } } },
              ],
            },
            // A page never imports another page (imports within the page are internal).
            {
              from: { element: { type: 'page' } },
              allow: [
                ...toTypes('ui', ...BASE),
                { to: { element: { type: ['module', 'shared'], fileInternalPath: 'index.tsx' } } },
              ],
            },
            // A Module never imports another Module.
            {
              from: { element: { type: 'module' } },
              allow: [
                ...toTypes('ui', ...BASE),
                { to: { element: { type: 'shared', fileInternalPath: 'index.tsx' } } },
              ],
            },
            {
              from: { element: { type: 'shared' } },
              allow: [
                ...toTypes('ui', ...BASE),
                { to: { element: { type: 'shared', fileInternalPath: 'index.tsx' } } },
              ],
            },
            { from: { element: { type: 'ui' } }, allow: toTypes('lib') },
            { from: { element: { type: ['hooks', 'context'] } }, allow: toTypes(...BASE) },
            { from: { element: { type: 'lib' } }, allow: toTypes('domain', 'assets') },
            // Test support (`src/test`) builds on lib only, so every test can use it.
            { from: { element: { type: 'test' } }, allow: toTypes('lib', 'domain', 'assets') },
            // Test files may additionally use the test support. Production code never can.
            { from: { file: { categories: 'test' } }, allow: toTypes('test') },
          ],
        },
      ],
    },
  },

  // Vendor shadcn/ui primitives keep the generator's code as-is.
  {
    files: ['src/components/ui/**/*.tsx'],
    rules: {
      '@typescript-eslint/consistent-type-imports': 'off',
      'react-refresh/only-export-components': 'off',
    },
  },

  // Tests: allow the patterns idiomatic in test code only.
  {
    files: ['src/**/*.test.{ts,tsx}', 'src/test/**/*.{ts,tsx}'],
    rules: {
      '@typescript-eslint/no-non-null-assertion': 'off',
      'react-refresh/only-export-components': 'off',
    },
  },

  {
    files: ['**/*.js'],
    extends: [js.configs.recommended],
    languageOptions: { globals: globals.node },
  },

  eslintConfigPrettier,
])
