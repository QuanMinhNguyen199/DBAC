import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { MantineProvider } from '@mantine/core'
// Source Sans 3 cho toàn bộ giao diện, kể cả tài khoản, ID, phiên bản, KPI.
// IBM Plex Mono chỉ cho editor, log, đoạn code và đường dẫn kỹ thuật.
// File theo weight gồm mọi bộ ký tự (có tiếng Việt) chia theo unicode-range, phục vụ tại chỗ; trình duyệt chỉ tải phần cần.
import '@fontsource/source-sans-3/400.css'
import '@fontsource/source-sans-3/500.css'
import '@fontsource/source-sans-3/600.css'
import '@fontsource/ibm-plex-mono/400.css'
import '@fontsource/ibm-plex-mono/500.css'
import './app.css'
import './mantine.css'
import { cssVariablesResolver, theme } from './theme.js'

// giao diện sáng/tối do người dùng chọn trong hồ sơ, lưu trên trình duyệt; index.html đặt sẵn trước khi vẽ để không nháy
// Khoá 'aoc-theme' dùng chung với bản chính, giá trị light | dark | system; Mantine gọi "theo hệ thống" là auto.
const THEME_KEY = 'aoc-theme'
const colorSchemeManager = {
  get: fallback => { try { const v = localStorage.getItem(THEME_KEY); return v === 'system' ? 'auto' : v === 'dark' || v === 'light' ? v : fallback } catch { return fallback } },
  set: v => { try { localStorage.setItem(THEME_KEY, v === 'auto' ? 'system' : v) } catch { /* chặn lưu: chỉ đổi trong phiên */ } },
  subscribe: () => {}, unsubscribe: () => {}, clear: () => { try { localStorage.removeItem(THEME_KEY) } catch { /* bỏ qua */ } },
}

const root = createRoot(document.getElementById('root'))

// data.js (window.AOC) do collect.py sinh, nằm ngoài git: thiếu file thì báo rõ thay vì trang trắng.
if (!window.AOC) {
  root.render(
    <main style={{ padding: 32 }}>
      <h1>Chưa có dữ liệu</h1>
      <p>Không tìm thấy <code>public/ban-ho/data.js</code>. Chép file dữ liệu vào đó rồi tải lại trang.</p>
    </main>,
  )
} else {
  import('./App.jsx').then(({ default: App }) => root.render(
    <StrictMode>
      <MantineProvider theme={theme} cssVariablesResolver={cssVariablesResolver} colorSchemeManager={colorSchemeManager} defaultColorScheme="light">
        <App />
      </MantineProvider>
    </StrictMode>,
  ))
}
