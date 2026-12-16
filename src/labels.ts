import en from './languages/en'
import type { Labels } from './schema'

export type LabelKey = keyof typeof en

/**
 * A new language is one new file, such as languages/pt.ts or languages/pt-BR.ts:
 * `export default { ... } satisfies LanguageFile`. Labels it leaves out show in English.
 */
export type LanguageFile = Partial<Record<LabelKey, string>>

const languageFiles = import.meta.glob<LanguageFile>(['./languages/*.ts', '!./languages/en.ts'], { import: 'default' })

/** The file for the ward's language, such as `pt-BR`, or else for `pt`. Empty, so English shows, if there is none or it can't load. */
export async function loadLanguage(language: string, files = languageFiles): Promise<LanguageFile> {
  const { baseName, language: base } = new Intl.Locale(language)
  const load = files[`./languages/${baseName}.ts`] ?? files[`./languages/${base}.ts`]
  try {
    return await load?.() ?? {}
  }
  catch {
    return {}
  }
}

/**
 * Every label: the ward's own wording, then its language, then English. A blank override counts as none.
 * `notOfficial` is this site's own notice, so a ward can't change it.
 */
export function chooseLabels(overrides: Labels, language: LanguageFile): Record<LabelKey, string> {
  const labels = { ...en }
  // Only our own keys are read, so an unknown one in the ward's data, such as `constructor`, does nothing.
  for (const key of Object.keys(en) as LabelKey[]) {
    const override = key === 'notOfficial' ? '' : overrides[key]?.trim()
    labels[key] = override || language[key] || en[key]
  }
  return labels
}
