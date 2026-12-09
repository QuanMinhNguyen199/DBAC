import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { fileURLToPath } from 'node:url'

// base: './' để bản build mở được khi đặt trong thư mục con bất kỳ.
export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss()],
  build: {
    rollupOptions: {
      input: {
        dashboard: fileURLToPath(new URL('./index.html', import.meta.url)),
        designSystem: fileURLToPath(new URL('./design-system/index.html', import.meta.url)),
        // bản "bìa hồ sơ" chuyển sang React + Mantine (đợt 1, 08/12/2026)
        banHo: fileURLToPath(new URL('./ban-ho-react/index.html', import.meta.url)),
      },
    },
  },
})
