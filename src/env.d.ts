// Makes a misspelled import.meta.env name a type error.
interface ViteTypeOptions {
  strictImportMetaEnv: unknown
}

interface ImportMetaEnv {
  readonly VITE_GOOGLE_CLIENT_ID?: string
  readonly VITE_GOOGLE_API_KEY?: string
  readonly VITE_GOOGLE_PROJECT_NUMBER?: string
  /** For src/ward-files.test.ts. Set by checks.yml. */
  readonly CHANGED_WARDS?: string
}
