import { defineConfig } from '@hey-api/openapi-ts'

export default defineConfig({
  input: '../server/openapi.json',
  output: {
    path: 'src/api/generated',
    clean: true,
  },
  plugins: ['@hey-api/typescript'],
})
