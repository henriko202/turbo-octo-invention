import { describe, expect, it } from 'vitest'

import { testResources } from '@/test'

import { FALLBACK_LANGUAGE, NAMESPACES, SUPPORTED_LANGUAGES } from './config'

/** Every leaf key path of a translation file (`errors.timeout`...). */
function keyPaths(value: unknown, prefix = ''): string[] {
  if (typeof value !== 'object' || value === null) return [prefix]
  return Object.entries(value).flatMap(([key, child]) =>
    keyPaths(child, prefix ? `${prefix}.${key}` : key),
  )
}

describe('translation files', () => {
  it('exist for every supported language and namespace', () => {
    expect(Object.keys(testResources).sort()).toEqual([...SUPPORTED_LANGUAGES].sort())
    for (const language of SUPPORTED_LANGUAGES) {
      expect(Object.keys(testResources[language]).sort()).toEqual([...NAMESPACES].sort())
    }
  })

  it.each(SUPPORTED_LANGUAGES.filter((language) => language !== FALLBACK_LANGUAGE))(
    '%s has exactly the keys of the fallback language',
    (language) => {
      for (const namespace of NAMESPACES) {
        expect(keyPaths(testResources[language][namespace]).sort()).toEqual(
          keyPaths(testResources[FALLBACK_LANGUAGE][namespace]).sort(),
        )
      }
    },
  )

  it('has no empty values', () => {
    for (const language of SUPPORTED_LANGUAGES) {
      for (const namespace of NAMESPACES) {
        const resources: unknown = testResources[language][namespace]
        const empty = keyPaths(resources).filter((path) => {
          const value = path
            .split('.')
            .reduce<unknown>((node, key) => (node as Record<string, unknown>)[key], resources)
          return typeof value !== 'string' || value.trim() === ''
        })
        expect(empty, `${language}/${namespace}`).toEqual([])
      }
    }
  })
})
