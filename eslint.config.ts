import js from '@eslint/js'
import stylistic from '@stylistic/eslint-plugin'
import { defineConfig } from 'eslint/config'
import tseslint from 'typescript-eslint'

export default defineConfig(
  { ignores: ['dist'] },
  js.configs.recommended,
  tseslint.configs.strictTypeChecked,
  stylistic.configs.recommended,
  {
    languageOptions: {
      parserOptions: {
        // shortcut: experimental TS 7.1 backend from typescript-eslint canary; drop when stable typescript-eslint supports TS 7.
        projectService: { EXPERIMENTAL_backend: 'tsgo' },
        tsconfigRootDir: import.meta.dirname,
      },
    },
  },
)
