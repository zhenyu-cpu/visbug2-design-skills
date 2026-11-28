import { browserLocale, normalizeLocale, t as translate } from '../i18n.js'

export function createLocale(search = location.search) {
  const override = new URLSearchParams(search).get('locale')
  const locale = override ? normalizeLocale(override) : browserLocale()
  const t = key => translate(locale, key)

  const translateModel = model => Object.fromEntries(
    Object.entries(model).map(([key, entry]) => {
      const label = String(entry.label)
      const localized = /<u>(.)<\/u>/.test(label)
        ? label.replace(/^.*<u>(.)<\/u>.*<\/span>$/,
            (_, letter) => `<span><u>${letter}</u>${t(entry.tool)}</span>`)
        : t(entry.tool)
      return [key, {
        ...entry,
        label: localized,
        description: t(`${entry.tool}Description`),
        instruction: t(`${entry.tool}Instruction`),
      }]
    }))

  return { locale, t, translateModel }
}
