import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
  ],
  test: {
    environment: "jsdom",
    include: ["tests/**/*.test.{ts,tsx}"], // los tests van en tests/, como en el servidor
    coverage: {
      include: ["src/**/*.{ts,tsx}"],
      exclude: ["src/types.ts"],
      reporter: ["text", "html", "lcov"],
    },
  },
})