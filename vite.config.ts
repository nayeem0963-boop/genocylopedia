import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  if (mode !== 'owner-review') return { plugins: [react()] }
  // This build contains real, unpublished records. It must never be made on a host.
  if (process.env.NETLIFY || process.env.CI) throw new Error('The owner review build is for the owner\u2019s own computer only.')
  return {
    plugins: [react()],
    base: './',
    publicDir: false,
    build: { outDir: 'data/historical/review/owner-review', emptyOutDir: true, rolldownOptions: { output: { codeSplitting: false } } },
  }
})
