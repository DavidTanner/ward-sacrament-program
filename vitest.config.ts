import { defineConfig } from 'vitest/config'

// A test reads program.css. By default Vitest replaces CSS files with empty ones.
export default defineConfig({ test: { css: true } })
