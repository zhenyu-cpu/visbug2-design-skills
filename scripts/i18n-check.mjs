import { DICT, REQUIRED_KEYS, SUPPORTED_LOCALES } from '../visbug2-workbench/i18n.js'

const issues = []
for (const locale of SUPPORTED_LOCALES) {
  if (!DICT[locale]) issues.push(`missing locale:${locale}`)
  for (const key of REQUIRED_KEYS) {
    if (!DICT[locale]?.[key]) issues.push(`${locale}:missing:${key}`)
  }
}
const identical = REQUIRED_KEYS.filter(key =>
  SUPPORTED_LOCALES.every(locale => DICT[locale]?.[key] === DICT[SUPPORTED_LOCALES[0]]?.[key]))
if (identical.length) issues.push(`identical:${identical.join(',')}`)

const coverage = SUPPORTED_LOCALES.length
  ? Math.round(REQUIRED_KEYS.filter(key =>
      SUPPORTED_LOCALES.every(locale => DICT[locale]?.[key])).length / REQUIRED_KEYS.length * 100)
  : 0

console.log(JSON.stringify({keys: REQUIRED_KEYS.length, locales: SUPPORTED_LOCALES.length, coverage, issues}))
if (issues.length || coverage !== 100) process.exit(1)
