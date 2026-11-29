import { DICT, REQUIRED_KEYS, SUPPORTED_LOCALES, normalizeLocale, DEFAULT_LOCALE, browserLocale } from '../skills/visbug2-workbench/i18n.js'

const check = () => {
  const issues = []
  const locales = SUPPORTED_LOCALES

  for (const locale of locales) {
    if (!DICT[locale]) issues.push(`missing locale:${locale}`)
  }

  const sets = locales.map(locale => new Set(Object.keys(DICT[locale] ?? {})))
  const union = new Set(REQUIRED_KEYS)
  for (const set of sets) for (const key of set) union.add(key)

  for (const locale of locales) {
    const missing = [...union].filter(key => !DICT[locale]?.[key])
    if (missing.length) issues.push(`${locale}:missing:${missing.join(',')}`)
    const empty = [...union].filter(key => DICT[locale]?.[key] === '')
    if (empty.length) issues.push(`${locale}:empty:${empty.join(',')}`)
  }

  const identical = [...union].filter(key =>
    locales.every(l => DICT[l]?.[key] === DICT[DEFAULT_LOCALE]?.[key]))
  if (identical.length) issues.push(`identical-translations:${identical.join(',')}`)

  const cases = {
    'zh-CN': 'zh-CN', 'zh-Hans-CN': 'zh-CN', 'zh_TW': 'zh-CN',
    'en-US': 'en', 'en-GB': 'en', 'fr-FR': DEFAULT_LOCALE, '': DEFAULT_LOCALE,
  }
  for (const [input, expected] of Object.entries(cases)) {
    const actual = normalizeLocale(input)
    if (actual !== expected) issues.push(`locale-map:${input}:${actual}:expected:${expected}`)
  }

  const present = locales.reduce((sum, locale) =>
    sum + [...union].filter(key => DICT[locale]?.[key]).length, 0)
  const coverage = Math.round(present / (locales.length * union.size) * 1000) / 10

  return {
    keyCount: union.size,
    localeCount: locales.length,
    coverage,
    browserLocale: typeof navigator === 'undefined' ? 'n/a' : browserLocale(),
    issues,
    passed: issues.length === 0 && coverage === 100,
  }
}

const result = check()
console.log(JSON.stringify(result, null, 2))
if (!result.passed) process.exitCode = 1
