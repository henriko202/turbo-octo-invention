import 'i18next'

import type calculator from '../../../public/locales/en/calculator.json'
import type common from '../../../public/locales/en/common.json'

// `en` is the source of truth for keys: `t()` rejects keys missing from these files.
declare module 'i18next' {
  interface CustomTypeOptions {
    defaultNS: 'common'
    resources: {
      common: typeof common
      calculator: typeof calculator
    }
  }
}
