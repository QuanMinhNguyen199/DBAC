import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// base: './' để bản build mở được khi đặt trong thư mục con bất kỳ.
export default defineConfig({ base: './', plugins: [react(), tailwindcss()] })
